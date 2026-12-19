/**
 * Codegen de cena MonoGame: SceneDocument (.scene.json) -> classe C# <Nome>Scene + runtime comum
 * (Scenes/GameIdeScene.g.cs, ver scene-runtime.ts). Lê na geração os arquivos referenciados
 * (.atlas.json, .anim.json, .tilemap.json, .particles.json) e embute os dados no C#, para que o
 * código gerado não precise ler JSON em runtime (funciona igual no MonoGame real e no preview web).
 */
import { colliderFilters } from '../../tools/scene-editor/collider-filters';
import { resolveSceneClip } from '../../tools/scene-editor/scene-animation';
import type { FileTemplate, ProjectContext, SceneCodegen, SceneDocument, SceneObject } from '../../core/types';
import { SCENE_RUNTIME_PATH, sceneRuntimeCs } from './scene-runtime';

const ident = (s: string) => {
  const c = s.replace(/[^\w]+/g, ' ').trim().split(/\s+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join('') || 'Main';
  return /^\d/.test(c) ? '_' + c : c;
};
const field = (s: string) => '_' + (s.replace(/[^\w]+/g, '_').replace(/^(\d)/, '_$1') || 'obj');
const f = (n: number) => `${+(+n || 0).toFixed(3)}f`;
const i = (n: number) => String(Math.round(+n || 0));
const str = (s: string) => JSON.stringify(s);
const rad = (deg: number) => f((deg || 0) * Math.PI / 180);

/** "#rrggbb[aa]" -> new Color(r, g, b, a), com opacidade multiplicada (pré-multiplicado como o MonoGame) */
function color(hex: string | undefined, opacity = 1): string {
  const m = /^#?([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(hex ?? '');
  if (!m) return opacity < 1 ? `Color.White * ${f(opacity)}` : 'Color.White';
  const n = parseInt(m[1], 16);
  const a = (m[2] ? parseInt(m[2], 16) : 255) / 255 * opacity;
  const c = `new Color(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
  return a >= 0.999 ? c : `${c} * ${f(a)}`;
}
function rgba01(hex: string): number[] {
  const m = /^#?([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(hex ?? '');
  if (!m) return [1, 1, 1, 1];
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, m[2] ? parseInt(m[2], 16) / 255 : 1];
}

const isContent = (p: string) => /^Content\//i.test(p.replace(/\\/g, '/').replace(/^\.?\//, ''));
/** caminho do asset no projeto -> nome para Content.Load (sem extensão, relativo a Content/) */
export function contentName(asset: string): string {
  return asset.replace(/\\/g, '/').replace(/^\.?\/?/, '').replace(/^Content\//i, '').replace(/\.[^./]+$/, '');
}

interface Placed { o: SceneObject; x: number; y: number; rot: number; sx: number; sy: number; alpha: number }

/** compõe a transformação dos filhos (x/y/rot/escala relativos ao pai) */
function flatten(objs: SceneObject[], parent: Placed | null, layerAlpha: number): Placed[] {
  const out: Placed[] = [];
  for (const o of objs) {
    let p: Placed;
    if (!parent) p = { o, x: o.x, y: o.y, rot: o.rotation, sx: o.scaleX, sy: o.scaleY, alpha: o.opacity * layerAlpha };
    else {
      const r = parent.rot * Math.PI / 180;
      const lx = o.x * parent.sx, ly = o.y * parent.sy;
      p = { o, x: parent.x + lx * Math.cos(r) - ly * Math.sin(r), y: parent.y + lx * Math.sin(r) + ly * Math.cos(r), rot: parent.rot + o.rotation, sx: parent.sx * o.scaleX, sy: parent.sy * o.scaleY, alpha: parent.alpha * o.opacity };
    }
    if (o.visible) out.push(p);
    if (o.children?.length && o.visible) out.push(...flatten(o.children, p, layerAlpha));
  }
  return out;
}

interface AtlasFrame { name: string; x: number; y: number; w: number; h: number }
interface AtlasJson { image: string; frames: AtlasFrame[] }
interface AnimJson { atlas: string; clips: { name: string; frames: string[]; fps: number; mode: string }[] }
interface Tileset { image: string; tileWidth: number; tileHeight: number; margin: number; spacing: number; columns: number; tileCount: number; firstGid: number }
interface TilemapJson { width: number; height: number; tileWidth: number; tileHeight: number; tilesets: Tileset[]; layers: { type: string; visible: boolean; opacity: number; collision?: boolean; data?: number[] }[] }

/** estado de uma geração: assets carregados, avisos, leitura de arquivos do projeto */
class Gen {
  warnings: string[] = [];
  textures = new Map<string, string>(); // caminho -> campo
  fonts = new Map<string, string>();
  sounds = new Map<string, string>();
  files: string[] = [];
  mgcb = new Set<string>();
  private json = new Map<string, unknown>();
  constructor(public project: ProjectContext) {}

  async init() {
    try { this.files = await this.project.listFiles(); } catch { this.files = []; }
    for (const m of this.files.filter((x) => x.endsWith('.mgcb'))) {
      try { for (const b of (await this.project.readText(m)).matchAll(/^\s*\/(?:build|copy):([^\r\n;]+)/gm)) this.mgcb.add(b[1].trim().replace(/\\/g, '/').replace(/\.[^./]+$/, '')); } catch { /* ignore */ }
    }
  }

  async read<T>(path: string): Promise<T | null> {
    if (this.json.has(path)) return this.json.get(path) as T | null;
    let v: T | null = null;
    try { v = JSON.parse(await this.project.readText(path)) as T; } catch { this.warnings.push(`não foi possível ler ${path}`); }
    this.json.set(path, v);
    return v;
  }

  /** checa o asset e devolve a expressão de carga (pipeline ou arquivo cru) */
  private assetArgs(path: string, kind: string): { content: string; raw: string } {
    const p = path.replace(/\\/g, '/').replace(/^\.?\//, '');
    if (isContent(p)) {
      const name = contentName(p);
      if (this.mgcb.size && !this.mgcb.has(name)) this.warnings.push(`${p} não está no Content.mgcb: adicione (comando "MonoGame: adicionar asset ao Content.mgcb") ou o Content.Load falha no build real.`);
      return { content: str(name), raw: 'null' };
    }
    this.warnings.push(`${kind} ${p} está fora de Content/: carregado com FromFile (sem pipeline). No build real, copie o arquivo para a saída (<None Update="${p}" CopyToOutputDirectory="PreserveNewest" /> no .csproj) ou mova-o para Content/.`);
    return { content: 'null', raw: str(p) };
  }

  texture(path: string): string {
    let v = this.textures.get(path);
    if (!v) {
      v = field('tex_' + contentName(path).split('/').pop()!) + (this.textures.size ? '_' + this.textures.size : '');
      this.textures.set(path, v);
      const a = this.assetArgs(path, 'imagem');
      this.loads.push(`${v} = SceneAssets.Texture(content, graphicsDevice, ${a.content}, ${a.raw});`);
    }
    return v;
  }
  font(path: string | undefined): string {
    const p = path && /\.spritefont$/i.test(path) ? path : null;
    const name = p ? contentName(p) : 'Font';
    let v = this.fonts.get(name);
    if (!v) {
      v = field('font_' + name.split('/').pop()!);
      this.fonts.set(name, v);
      if (p && !isContent(p)) this.warnings.push(`fonte ${p} está fora de Content/: SpriteFont só carrega pelo pipeline; mova-a para Content/.`);
      if (!p && !this.files.some((x) => /^Content\/Font\.spritefont$/i.test(x))) this.warnings.push(`texto usa a SpriteFont "Font", mas Content/Font.spritefont não existe: crie-a (o preview web usa Arial).`);
      this.loads.push(`${v} = content.Load<SpriteFont>(${str(name)});`);
    }
    return v;
  }
  sound(path: string): string {
    let v = this.sounds.get(path);
    if (!v) {
      v = field('sfx_' + contentName(path).split('/').pop()!);
      this.sounds.set(path, v);
      const a = this.assetArgs(path, 'som');
      this.loads.push(`${v} = SceneAssets.Sound(content, ${a.content}, ${a.raw});`);
    }
    return v;
  }
  loads: string[] = [];
}

/** mescla tiles sólidos vizinhos da mesma linha em retângulos */
function solidRuns(data: number[], w: number, h: number): { x: number; y: number; len: number }[] {
  const out: { x: number; y: number; len: number }[] = [];
  for (let y = 0; y < h; y++) {
    let start = -1;
    for (let x = 0; x <= w; x++) {
      const solid = x < w && (data[y * w + x] & 0x1fffffff) !== 0;
      if (solid && start < 0) start = x;
      if (!solid && start >= 0) { out.push({ x: start, y, len: x - start }); start = -1; }
    }
  }
  return out;
}

async function generate(scene: SceneDocument, ns: string, project: ProjectContext): Promise<{ code: string; warnings: string[] }> {
  const g = new Gen(project);
  await g.init();
  const cls = ident(scene.name) + 'Scene';
  const layers = scene.layers.filter((l) => l.visible).map((l) => ({ layer: l, items: flatten(l.objects, null, l.opacity) }));
  const all = layers.flatMap((l) => l.items);
  const layerOf = new Map(layers.flatMap((l) => l.items.map((it) => [it.o, l.layer] as const)));
  const key = (o: SceneObject) => str(o.id);
  const ids = new Set<string>();
  const counts = new Map<string, number>();
  for (const { o } of all) {
    if (!o.id || ids.has(o.id)) throw Error(`Objeto "${o.name}" sem ID de cena exclusivo.`);
    ids.add(o.id);
    counts.set(o.name, (counts.get(o.name) ?? 0) + 1);
  }
  const named = (name: string) => !!name && counts.get(name) === 1;
  const follow = scene.camera.follow
    ? all.find(({ o }) => o.id === scene.camera.follow)?.o
      ?? (named(scene.camera.follow) ? all.find(({ o }) => o.name === scene.camera.follow)?.o : undefined)
    : undefined;
  if (!follow && scene.camera.follow) g.warnings.push('A câmera não segue um objeto válido e exclusivo desta cena.');
  const names = new Set<string>();
  const uniqueField = (stem: string) => {
    let name = stem;
    let suffix = 2;
    while (names.has(name)) name = stem + '_' + suffix++;
    names.add(name);
    return name;
  };
  const anims: AnimJson[] = [];
  for (const p of g.files.filter((x) => x.endsWith('.anim.json'))) { const a = await g.read<AnimJson>(p); if (a?.clips) anims.push(a); }

  const nodeInit: string[] = [];   // criação dos nós
  const after: string[] = [];      // tilemaps, emissores, corpos, sons
  const draw = new Map<SceneObject, string[]>();
  const extraFields: string[] = [];
  const emitterVars: string[] = [];
  let needCircle = false;

  for (const it of all) {
    const o = it.o;
    const k = key(o);
    const tags = o.tags.length ? `, Tags = new[] { ${o.tags.map(str).join(', ')} }` : '';
    let w = o.width ?? 32, h = o.type === 'circle' ? (o.width ?? 32) : (o.height ?? 32);
    let tex = '';
    let src = '';
    const d: string[] = [];
    switch (o.type) {
      case 'rect': tex = '_pixel'; d.push(`NodesById[${k}].DrawShape(spriteBatch);`); break;
      case 'circle': tex = '_circle'; needCircle = true; d.push(`NodesById[${k}].DrawShape(spriteBatch);`); break;
      case 'sprite': {
        const asset = o.sprite?.asset ?? '';
        if (!asset) { d.push(`// ${o.name}: sprite sem imagem`); break; }
        if (asset.endsWith('.atlas.json')) {
          const atlas = await g.read<AtlasJson>(asset);
          if (!atlas?.image || !atlas.frames?.length) { g.warnings.push(`atlas ${asset} sem imagem ou sem frames`); d.push(`// ${o.name}: atlas inválido`); break; }
          tex = g.texture(atlas.image);
          const fr = o.sprite!.frame;
          const frame = (typeof fr === 'number' ? atlas.frames[fr] : atlas.frames.find((x) => x.name === fr)) ?? atlas.frames[0];
          src = `new Rectangle(${frame.x}, ${frame.y}, ${frame.w}, ${frame.h})`;
          w = frame.w; h = frame.h;
          if (o.sprite!.animation) {
            const clips = anims.filter(a => a.atlas === asset).flatMap(a => a.clips);
            const result = resolveSceneClip(clips, o.sprite!.animation, atlas.frames);
            const clip = result.clip;
            const rects = result.frames.map(x => `new Rectangle(${x.x}, ${x.y}, ${x.w}, ${x.h})`);
            if (rects.length) after.push(`NodesById[${k}].Play(new Rectangle[] { ${rects.join(', ')} }, ${f(clip.fps)}, ${clip.mode === 'once' ? 1 : clip.mode === 'pingpong' ? 2 : 0});`);
          }
        } else tex = g.texture(asset);
        if (o.sprite!.flipX || o.sprite!.flipY) after.push(`NodesById[${k}].Effects = ${o.sprite!.flipX ? 'SpriteEffects.FlipHorizontally' : 'SpriteEffects.FlipVertically'};`);
        d.push(`NodesById[${k}].DrawSprite(spriteBatch);`);
        break;
      }
      case 'text': {
        const font = g.font(o.text?.font);
        d.push(`{ var n = NodesById[${k}]; if (n.Visible) { var t = ${str(o.text?.value ?? '')}; spriteBatch.DrawString(${font}, t, n.Position, n.Tint, n.Rotation, ${font}.MeasureString(t) * n.Origin, n.Scale, SpriteEffects.None, 0f); } }`);
        break;
      }
      case 'tilemap': {
        const asset = o.tilemap?.asset ?? '';
        const map = asset ? await g.read<TilemapJson>(asset) : null;
        if (!map) { d.push(`// ${o.name}: tilemap sem arquivo`); break; }
        const prop = uniqueField('Map' + ident(o.name || o.id));
        extraFields.push(`    public SceneTilemap ${prop};`);
        after.push(`${prop} = new SceneTilemap { Node = NodesById[${k}], Width = ${map.width}, Height = ${map.height}, TileW = ${map.tileWidth}, TileH = ${map.tileHeight} };`);
        for (const ts of map.tilesets ?? []) {
          if (!ts.image) continue;
          after.push(`${prop}.Tilesets.Add(new SceneTileset { Texture = ${g.texture(ts.image)}, FirstGid = ${ts.firstGid}, Columns = ${Math.max(1, ts.columns)}, TileCount = ${ts.tileCount}, TileW = ${ts.tileWidth}, TileH = ${ts.tileHeight}, Margin = ${ts.margin ?? 0}, Spacing = ${ts.spacing ?? 0} });`);
        }
        const tw = map.tileWidth * Math.abs(it.sx), th = map.tileHeight * Math.abs(it.sy);
        const left = it.x - map.width * tw * o.originX, top = it.y - map.height * th * o.originY;
        for (const l of map.layers ?? []) {
          if (l.type !== 'tile' || !l.data) continue;
          if (l.visible !== false) after.push(`${prop}.Layers.Add(new SceneTileLayer { Opacity = ${f(l.opacity ?? 1)}, Data = SceneTilemap.Parse(${str(l.data.join(','))}) });`);
          if (l.collision && (layerOf.get(o)?.parallaxX ?? 1) !== 1 || l.collision && (layerOf.get(o)?.parallaxY ?? 1) !== 1) g.warnings.push(`tilemap ${o.name}: colisão em camada com parallax diferente de 1 — o desenho se desloca com o parallax, as colisões não`);
          if (l.collision) for (const r of solidRuns(l.data, map.width, map.height)) after.push(`Physics.AddStaticBox(${f(left + r.x * tw)}, ${f(top + r.y * th)}, ${f(r.len * tw)}, ${f(th)});`);
        }
        if (it.rot) g.warnings.push(`tilemap ${o.name}: rotação é ignorada no desenho e nas colisões`);
        w = map.width * map.tileWidth; h = map.height * map.tileHeight;
        d.push(`${prop}.Draw(spriteBatch, View(vp, ${'{px}'}, ${'{py}'}));`);
        break;
      }
      case 'emitter': {
        const asset = o.emitter?.asset ?? '';
        const p = asset ? await g.read<Record<string, any>>(asset) : null;
        if (!p) { d.push(`// ${o.name}: emissor sem arquivo`); break; }
        const v = uniqueField('Fx' + ident(o.name || o.id));
        extraFields.push(`    public SceneEmitter ${v};`);
        emitterVars.push(v);
        const r2 = (x: unknown, dflt: [number, number]) => (Array.isArray(x) ? x : dflt) as [number, number];
        const texExpr = p.texture ? g.texture(String(p.texture)) : `SceneAssets.Particle(graphicsDevice, ${p.pixelTexture === true ? 'true' : 'false'})`;
        const cols = ((p.colors as string[]) ?? ['#ffffffff']).flatMap(rgba01);
        const area = { none: 0, uniform: 1, normal: 2, ellipse: 3 }[String(p.area?.distribution ?? 'none')] ?? 0;
        const [lmin, lmax] = r2(p.lifetime, [1, 1]), [smin, smax] = r2(p.speed, [50, 100]), [rmin, rmax] = r2(p.radialAcceleration, [0, 0]), [tmin, tmax] = r2(p.tangentialAcceleration, [0, 0]), [romin, romax] = r2(p.rotation, [0, 0]), [spmin, spmax] = r2(p.spin, [0, 0]);
        after.push(`${v} = new SceneEmitter { Node = NodesById[${k}], Texture = ${texExpr}, Additive = ${p.blend === 'add'}, MaxParticles = ${i(p.maxParticles ?? 400)}, EmissionRate = ${f(p.emissionRate ?? 60)}, EmitterLifetime = ${f(p.emitterLifetime ?? -1)}, LifeMin = ${f(lmin)}, LifeMax = ${f(lmax)}, SpeedMin = ${f(smin)}, SpeedMax = ${f(smax)}, Direction = ${f(p.direction ?? -90)}, Spread = ${f(p.spread ?? 0)}, Gravity = new Vector2(${f(p.gravity?.x ?? 0)}, ${f(p.gravity?.y ?? 0)}), RadMin = ${f(rmin)}, RadMax = ${f(rmax)}, TanMin = ${f(tmin)}, TanMax = ${f(tmax)}, Damping = ${f(p.linearDamping ?? 0)}, SizeVariation = ${f(p.sizeVariation ?? 0)}, RotMin = ${f(romin)}, RotMax = ${f(romax)}, SpinMin = ${f(spmin)}, SpinMax = ${f(spmax)}, Area = ${area}, AreaX = ${f(p.area?.dx ?? 0)}, AreaY = ${f(p.area?.dy ?? 0)}, Sizes = new float[] { ${((p.sizes as number[]) ?? [1]).map(f).join(', ')} }, Colors = new float[] { ${cols.map(f).join(', ')} } };`);
        if (p.blend === 'add') d.push(`spriteBatch.End(); spriteBatch.Begin(blendState: BlendState.Additive, samplerState: SamplerState.PointClamp, transformMatrix: Transform(vp, {px}, {py})); ${v}.Draw(spriteBatch); spriteBatch.End(); spriteBatch.Begin(samplerState: SamplerState.PointClamp, transformMatrix: Transform(vp, {px}, {py}));`);
        else d.push(`${v}.Draw(spriteBatch);`);
        break;
      }
      case 'sound': {
        const a = typeof o.props.asset === 'string' ? o.props.asset : '';
        if (a && o.props.autoplay) after.push(`{ var s = ${g.sound(a)}.CreateInstance(); s.IsLooped = ${!!o.props.loop}; s.Volume = ${f(Number(o.props.volume ?? 1))}; s.Play(); }`);
        else if (a) g.sound(a);
        break;
      }
      default: d.push(`// ${o.name || o.id} (${o.type}): sem desenho`);
    }
    nodeInit.push(`NodesById[${k}] = new SceneNode { Id = ${k}, Name = ${str(o.name)}, Position = new Vector2(${f(it.x)}, ${f(it.y)}), Scale = new Vector2(${f(it.sx)}, ${f(it.sy)}), Rotation = ${rad(it.rot)}, Origin = new Vector2(${f(o.originX)}, ${f(o.originY)}), Tint = ${color(o.color, it.alpha)}, Size = new Vector2(${f(w)}, ${f(h)})${tex ? `, Texture = ${tex}` : ''}${src ? `, Source = ${src}` : ''}${tags} };`);
    if (named(o.name)) nodeInit.push(`Nodes[${str(o.name)}] = NodesById[${k}];`);
    for (const [name, value] of Object.entries(o.props ?? {})) {
      if (typeof value !== 'string' && typeof value !== 'boolean' && !(typeof value === 'number' && Number.isFinite(value))) {
        throw Error(`Propriedade "${name}" inválida em "${o.name}". Use texto, número ou booleano.`);
      }
      const data = typeof value === 'string' ? str(value) : typeof value === 'number' ? String(value) + 'd' : String(value);
      nodeInit.push(`NodesById[${k}].Props[${str(name)}] = ${data};`);
    }
    if (o.script) g.warnings.push(`${o.name}: o script associado ${o.script} não é chamado pelo gerador MonoGame; conecte o comportamento no jogo.`);
    // colisor: geometria local antes da escala, centrada no pivô + offset
    const c = o.collider;
    if (c) {
      const ax = Math.abs(it.sx), ay = Math.abs(it.sy);
      let hw = (c.width ?? w) / 2, hh = (c.height ?? h) / 2;
      const circle = c.shape === 'circle';
      if (c.shape === 'polygon' || c.shape === 'edge') {
        const pts = c.points ?? [];
        const xs = pts.filter((_, j) => j % 2 === 0), ys = pts.filter((_, j) => j % 2 === 1);
        if (xs.length) { hw = Math.max(1, (Math.max(...xs) - Math.min(...xs)) / 2); hh = Math.max(1, (Math.max(...ys) - Math.min(...ys)) / 2); }
        g.warnings.push(`${o.name}: colisor ${c.shape} aproximado por uma caixa`);
      }
      const r = (c.radius ?? Math.max(w, h) / 2) * Math.max(ax, ay);
      const { category, mask } = colliderFilters(c, o.name);
      if (c.density !== undefined && c.density !== 1) g.warnings.push(`${o.name}: densidade não é simulada pelo gerador MonoGame.`);
      const kind = c.body === 'static' ? 0 : c.body === 'kinematic' ? 2 : 1;
      after.push(`Physics.AddFiltered(NodesById[${k}], ${kind}, ${!!c.sensor}, ${circle}, ${f(hw * ax)}, ${f(hh * ay)}, ${f(r)}, ${f((c.offsetX ?? 0) * it.sx)}, ${f((c.offsetY ?? 0) * it.sy)}, ${f(c.restitution ?? 0)}, ${f(c.friction ?? 0.5)}, ${category}, ${mask});`);
    }
    draw.set(o, d);
  }

  const L: string[] = [];
  const P = (s = '') => L.push(s);
  P(`// Gerado pela GameIDE a partir da cena "${scene.name}". Não edite: será sobrescrito.`);
  P(`// Depende de ${SCENE_RUNTIME_PATH} (gerado junto).`);
  const warns = [...new Set(g.warnings.map(w => w.replace(/[\r\n\u0085\u2028\u2029]+/g, ' ')))];
  for (const w2 of warns) P(`// AVISO: ${w2}`);
  for (const w2 of warns) P(`#warning ${w2.replace(/[\r\n]+/g, ' ')}`);
  P('using System.Collections.Generic;');
  P('using Microsoft.Xna.Framework;');
  P('using Microsoft.Xna.Framework.Audio;');
  P('using Microsoft.Xna.Framework.Content;');
  P('using Microsoft.Xna.Framework.Graphics;');
  P();
  P(`namespace ${ns};`);
  P();
  P(`public class ${cls}`);
  P('{');
  P(`    public const int Width = ${i(scene.width)};`);
  P(`    public const int Height = ${i(scene.height)};`);
  P(`    public Color Background = ${color(scene.background)};`);
  P('    /// <summary>Ponto do mundo no centro da tela.</summary>');
  P(`    public Vector2 Camera = new Vector2(${f(scene.camera.x)}, ${f(scene.camera.y)});`);
  P(`    public float Zoom = ${f(scene.camera.zoom || 1)};`);
  P(`    public float CameraRotation = ${rad(scene.camera.rotation)};`);
  P(`    public bool CameraBounds = ${!!scene.camera.bounds};`);
  P('    /// <summary>Nó seguido pela câmera (null = câmera livre).</summary>');
  P('    public SceneNode CameraFollow;');
  P('    public ScenePhysics Physics = new ScenePhysics();');
  P('    /// <summary>Índice autoritativo; chaves são IDs da cena.</summary>');
  P('    public Dictionary<string, SceneNode> NodesById = new Dictionary<string, SceneNode>();');
  P('    /// <summary>Atalho retrocompatível: só objetos com nomes exclusivos.</summary>');
  P('    public Dictionary<string, SceneNode> Nodes = new Dictionary<string, SceneNode>();');
  for (const x of extraFields) P(x);
  P('    private Vector2 _view = new Vector2(800, 480);');
  P('    private Texture2D _pixel;');
  if (needCircle) P('    private Texture2D _circle;');
  for (const v of g.textures.values()) P(`    private Texture2D ${v};`);
  for (const v of g.fonts.values()) P(`    private SpriteFont ${v};`);
  for (const v of g.sounds.values()) P(`    private SoundEffect ${v};`);
  P();
  P('    public SceneNode NodeById(string id) => NodesById[id];');
  P('    public SceneNode Node(string name) => Nodes[name];');
  P('    public SceneBody Body(string name) => Nodes[name].Body;');
  P();
  P('    public void LoadContent(ContentManager content, GraphicsDevice graphicsDevice)');
  P('    {');
  P('        _view = new Vector2(graphicsDevice.Viewport.Width, graphicsDevice.Viewport.Height);');
  P(`        Physics.Gravity = new Vector2(${f(scene.gravity?.x ?? 0)}, ${f(scene.gravity?.y ?? 980)});`);
  P('        _pixel = SceneAssets.Pixel(graphicsDevice);');
  if (needCircle) P('        _circle = SceneAssets.Circle(graphicsDevice, 64);');
  for (const x of g.loads) P('        ' + x);
  for (const x of nodeInit) P('        ' + x);
  for (const x of after) P('        ' + x);
  if (follow) P(`        CameraFollow = NodesById[${key(follow)}];`);
  P('    }');
  P();
  P('    /// <summary>Matriz da câmera para uma camada (parallax 1 = acompanha a câmera).</summary>');
  P('    public Matrix Transform(Viewport viewport, float parallaxX = 1f, float parallaxY = 1f) =>');
  P('        Matrix.CreateTranslation(-Camera.X * parallaxX, -Camera.Y * parallaxY, 0) * Matrix.CreateRotationZ(-CameraRotation) * Matrix.CreateScale(Zoom) *');
  P('        Matrix.CreateTranslation(viewport.Width / 2f, viewport.Height / 2f, 0);');
  P();
  P('    /// <summary>Área visível de uma camada em coordenadas do mundo.</summary>');
  P('    public Rectangle View(Viewport viewport, float parallaxX = 1f, float parallaxY = 1f)');
  P('    {');
  P('        float hw = viewport.Width / 2f / Zoom, hh = viewport.Height / 2f / Zoom;');
  P('        if (CameraRotation != 0) { float m = (float)System.Math.Sqrt(hw * hw + hh * hh); hw = m; hh = m; }');
  P('        return new Rectangle((int)(Camera.X * parallaxX - hw) - 1, (int)(Camera.Y * parallaxY - hh) - 1, (int)(hw * 2) + 2, (int)(hh * 2) + 2);');
  P('    }');
  P();
  P('    public void Update(GameTime gameTime)');
  P('    {');
  P('        float dt = (float)gameTime.ElapsedGameTime.TotalSeconds;');
  P('        Physics.Step(dt);');
  P('        foreach (var n in Nodes.Values) n.UpdateAnimation(dt);');
  for (const v of emitterVars) P(`        ${v}.Update(dt);`);
  P('        if (CameraFollow != null) Camera = CameraFollow.Position;');
  P('        if (CameraBounds)');
  P('        {');
  P('            // mantém a VISTA dentro da cena (centro entre meia-tela e tamanho - meia-tela)');
  P('            float hw = _view.X / 2f / Zoom, hh = _view.Y / 2f / Zoom;');
  P('            Camera.X = Width <= hw * 2 ? Width / 2f : MathHelper.Clamp(Camera.X, hw, Width - hw);');
  P('            Camera.Y = Height <= hh * 2 ? Height / 2f : MathHelper.Clamp(Camera.Y, hh, Height - hh);');
  P('        }');
  P('    }');
  P();
  P('    /// <summary>Desenha a cena. Não chame entre Begin/End: este método faz o próprio Begin/End por camada.</summary>');
  P('    public void Draw(SpriteBatch spriteBatch)');
  P('    {');
  P('        var vp = spriteBatch.GraphicsDevice.Viewport;');
  P('        _view = new Vector2(vp.Width, vp.Height);');
  for (const { layer, items } of layers) {
    const px = f(layer.parallaxX ?? 1), py = f(layer.parallaxY ?? 1);
    P(`        // camada "${layer.name.replace(/"/g, '')}"`);
    P(`        spriteBatch.Begin(samplerState: SamplerState.PointClamp, transformMatrix: Transform(vp, ${px}, ${py}));`);
    for (const { o } of items) for (const line of draw.get(o) ?? []) P('        ' + line.replace(/\{px\}/g, px).replace(/\{py\}/g, py));
    P('        spriteBatch.End();');
  }
  P('    }');
  P('}');
  return { code: L.join('\n') + '\n', warnings: warns };
}

async function namespaceOf(project: ProjectContext): Promise<string> {
  const fromManifest = project.manifest.settings?.namespace;
  if (typeof fromManifest === 'string' && fromManifest) return fromManifest;
  try {
    const m = /^\s*namespace\s+([\w.]+)/m.exec(await project.readText(project.manifest.entry || 'Game1.cs'));
    if (m) return m[1];
  } catch { /* ignore */ }
  return 'MeuJogo';
}

export const sceneCodegen: SceneCodegen = {
  async generate(scene, scenePath, project): Promise<FileTemplate[]> {
    const ns = await namespaceOf(project);
    const dir = scenePath.includes('/') ? scenePath.slice(0, scenePath.lastIndexOf('/') + 1) : '';
    const outDir = dir.startsWith('Content/') ? 'Scenes/' : dir;
    const { code, warnings } = await generate(scene, ns, project);
    for (const w of warnings) console.warn(`[MonoGame codegen] ${scene.name}: ${w}`);
    return [
      { path: SCENE_RUNTIME_PATH, content: sceneRuntimeCs(ns) },
      { path: `${outDir}${ident(scene.name)}Scene.cs`, content: code },
    ];
  },
  usage(scene) {
    const cls = ident(scene.name) + 'Scene';
    const v = '_' + cls[0].toLowerCase() + cls.slice(1);
    return `// Game1.cs
private ${cls} ${v} = new ${cls}();

// LoadContent()
${v}.LoadContent(Content, GraphicsDevice);
// Quando o nome não for exclusivo, use NodeById. Campos exportados: SceneNode.Props.

// Update(GameTime gameTime) — física, animações, partículas e câmera
${v}.Update(gameTime);
// exemplo: ${v}.Body("jogador").Velocity.X = 200; if (${v}.Body("jogador").Grounded) ...

// Draw(GameTime gameTime) — o método faz Begin/End por conta própria (não envolva em Begin/End)
GraphicsDevice.Clear(${v}.Background);
${v}.Draw(_spriteBatch);`;
  },
};

/**
 * SceneDocument (.scene.json) -> cena Composer (Lua).
 *
 *   scenes/fase1.scene.json  ->  scenes/fase1.lua   (módulo "scenes.fase1")
 *
 * camadas -> display groups dentro de um grupo "câmera" centralizado na tela;
 * sprites -> newImageRect / image sheet (atlas) / newSprite (animação);
 * colisores -> physics.addBody; câmera (follow/bounds/zoom/parallax) atualizada
 * em enterFrame; sons -> audio.loadSound/loadStream (autoplay em show "did").
 */
import { colliderFilters } from '../../tools/scene-editor/collider-filters';
import { resolveSceneClip } from '../../tools/scene-editor/scene-animation';
import type { FileTemplate, ProjectContext, SceneCodegen, SceneDocument, SceneObject } from '../../core/types';

const q = (s: string) => JSON.stringify(s);

/* Optional tool exporters (tilemap / particles). Loaded through import.meta.glob so
   the extension keeps working if those tools are not installed. */
interface TilemapModel { normalizeTilemap(m: any): any; toSolarModule(map: any, src: string): string }
interface ParticlesModel { normalizeParticles(p: any): any; exportSolar(p: any, texRel: string, texSize?: number): Record<string, unknown>; defaultTexture(size?: number, pixel?: boolean): HTMLCanvasElement }
const tilemapLoader = Object.values(import.meta.glob<TilemapModel>('../../tools/tilemap/model.ts'))[0];
const particlesLoader = Object.values(import.meta.glob<ParticlesModel>('../../tools/particles/model.ts'))[0];

/** same naming as the asset tools: <dir>/<name up to the first dot><suffix> */
export function siblingExport(rel: string, suffix: string): string {
  const i = rel.lastIndexOf('/');
  const dir = i >= 0 ? rel.slice(0, i + 1) : '';
  const base = rel.slice(i + 1);
  const dot = base.indexOf('.');
  return dir + (dot > 0 ? base.slice(0, dot) : base) + suffix;
}
const luaModule = (path: string) => path.replace(/\.lua$/, '').replace(/\//g, '.');
const n = (v: number | undefined, d = 0) => {
  const x = Number.isFinite(v as number) ? (v as number) : d;
  return Number.isInteger(x) ? String(x) : String(Math.round(x * 1000) / 1000);
};
const ident = (s: string) => /^[A-Za-z_]\w*$/.test(s) && !LUA_KEYWORDS.has(s);
const LUA_KEYWORDS = new Set('and break do else elseif end false for function goto if in local nil not or repeat return then true until while'.split(' '));

function color(hex: string | undefined, fallback = '#ffffffff'): [number, number, number, number] {
  const h = (hex ?? fallback).replace('#', '');
  const full = h.length === 3 || h.length === 4 ? h.split('').map((c) => c + c).join('') : h;
  const v = (i: number) => (full.length >= i + 2 ? parseInt(full.slice(i, i + 2), 16) / 255 : 1);
  return [v(0), v(2), v(4), full.length >= 8 ? v(6) : 1];
}
const col = (c: [number, number, number, number]) => c.map((x) => n(x)).join(', ');

export function sceneModulePath(scenePath: string): string {
  return scenePath.replace(/\.scene\.json$/i, '').replace(/\.json$/i, '') + '.lua';
}
export function sceneModuleName(scenePath: string): string {
  return sceneModulePath(scenePath).replace(/\.lua$/, '').replace(/\//g, '.');
}

interface AtlasInfo { image: string; frames: { name: string; x: number; y: number; w: number; h: number }[] }
interface AnimInfo { atlas: string; clips: { name: string; frames: string[]; fps: number; mode: string }[] }

class Gen {
  lines: string[] = [];
  sheets = new Map<string, string>(); // atlas path -> lua var
  atlases = new Map<string, AtlasInfo | null>();
  anims: AnimInfo[] = [];
  usesPhysics = false;
  usesJson = false;
  sounds: { v: string; obj: SceneObject }[] = [];
  counter = 0;
  warnings: string[] = [];
  /** extra files generated alongside the scene (tilemap module, emitter params, default texture) */
  extra = new Map<string, string | Uint8Array>();
  constructor(public project: ProjectContext, public files: string[]) {}

  /** <map>_solar.lua from the .tilemap.json; returns module name + map size in px */
  async tilemapModule(asset: string): Promise<{ mod: string; w: number; h: number } | null> {
    if (!tilemapLoader) { this.warnings.push('ferramenta de tilemap não instalada: tilemap ignorado'); return null; }
    try {
      const m = await tilemapLoader();
      const map = m.normalizeTilemap(JSON.parse(await this.project.readText(asset)));
      const out = siblingExport(asset, '_solar.lua');
      this.extra.set(out, m.toSolarModule(map, asset));
      return { mod: luaModule(out), w: map.width * map.tileWidth, h: map.height * map.tileHeight };
    } catch (e: any) {
      this.warnings.push(`tilemap ${asset} não pôde ser lido (${e?.message ?? e})`);
      return null;
    }
  }

  /** <name>_emitter.json (display.newEmitter params) from the .particles.json */
  async emitterParams(asset: string): Promise<string | null> {
    if (!particlesLoader) { this.warnings.push('ferramenta de partículas não instalada: emissor ignorado'); return null; }
    try {
      const m = await particlesLoader();
      const cfg = m.normalizeParticles(JSON.parse(await this.project.readText(asset)));
      let tex = String(cfg.texture || '');
      let size = 32;
      if (tex) {
        try { const bmp = await createImageBitmap(new Blob([(await this.project.readBinary(tex)) as BlobPart])); size = bmp.width; bmp.close(); } catch { /* keep 32 */ }
      } else {
        tex = siblingExport(asset, '').replace(/[^/]*$/, '') + (cfg.pixelTexture ? 'particle-pixel.png' : 'particle.png');
        if (!this.files.includes(tex) && !this.extra.has(tex)) {
          const canvas = m.defaultTexture(32, !!cfg.pixelTexture);
          const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
          if (blob) this.extra.set(tex, new Uint8Array(await blob.arrayBuffer()));
        }
      }
      const out = siblingExport(asset, '_emitter.json');
      this.extra.set(out, JSON.stringify(m.exportSolar(cfg, tex, size), null, 2));
      return out;
    } catch (e: any) {
      this.warnings.push(`partículas ${asset} não puderam ser lidas (${e?.message ?? e})`);
      return null;
    }
  }

  async atlas(path: string): Promise<AtlasInfo | null> {
    if (this.atlases.has(path)) return this.atlases.get(path)!;
    let info: AtlasInfo | null = null;
    try {
      const a = JSON.parse(await this.project.readText(path));
      info = { image: String(a.image ?? ''), frames: (a.frames ?? []).map((f: any) => ({ name: String(f.name), x: +f.x, y: +f.y, w: +f.w, h: +f.h })) };
    } catch { this.warnings.push(`atlas ${path} não pôde ser lido`); }
    this.atlases.set(path, info);
    return info;
  }

  async loadAnims() {
    for (const f of this.files.filter((p) => p.endsWith('.anim.json'))) {
      try {
        const a = JSON.parse(await this.project.readText(f));
        if (a?.format === 'gameide-anim') this.anims.push({ atlas: String(a.atlas), clips: a.clips ?? [] });
      } catch { /* ignore */ }
    }
  }

  emit(indent: number, s: string) { this.lines.push('\t'.repeat(indent) + s); }
  v(prefix: string) { return `${prefix}${++this.counter}`; }

  /** emits code creating `obj` inside lua group `parent`; returns the lua variable */
  async object(obj: SceneObject, parent: string, ind: number): Promise<string | null> {
    const w = obj.width ?? 0, h = obj.height ?? 0;
    const kids = obj.children ?? [];
    const v = this.v('o');
    this.emit(ind, `-- ${obj.type} "${obj.name.replace(/\n/g, ' ')}"`);
    let anchors = true;
    let tintable = true;
    switch (obj.type) {
      case 'rect':
        this.emit(ind, `local ${v} = display.newRect( ${parent}, 0, 0, ${n(w, 32)}, ${n(h, 32)} )`);
        break;
      case 'circle':
        this.emit(ind, `local ${v} = display.newCircle( ${parent}, 0, 0, ${n((w || h || 32) / 2)} )`);
        break;
      case 'text': {
        const t = obj.text ?? { value: '' };
        const font = t.font ? q(t.font) : 'native.systemFont';
        this.emit(ind, `local ${v} = display.newText( { parent = ${parent}, text = ${q(t.value ?? '')}, x = 0, y = 0, font = ${font}, fontSize = ${n(t.size, 16)}, align = ${q(t.align ?? 'left')} } )`);
        break;
      }
      case 'sprite': {
        const s = obj.sprite;
        if (!s?.asset) { this.emit(ind, `local ${v} = display.newRect( ${parent}, 0, 0, ${n(w, 32)}, ${n(h, 32)} ) -- sprite sem imagem`); break; }
        if (s.asset.endsWith('.atlas.json')) {
          const info = await this.atlas(s.asset);
          if (!info) { this.emit(ind, `local ${v} = display.newRect( ${parent}, 0, 0, ${n(w, 32)}, ${n(h, 32)} ) -- atlas inválido: ${s.asset}`); break; }
          const sheet = this.sheetVar(s.asset);
          if (s.animation) {
            const clips = this.anims.filter(a => a.atlas === s.asset).flatMap(a => a.clips);
            const result = resolveSceneClip(clips, s.animation, info.frames);
            const clip = result.clip;
            const frames = result.frames.map(frame => info.frames.indexOf(frame) + 1);
            const time = Math.round((frames.length / Math.max(1, clip.fps)) * 1000);
            const loop = clip.mode === 'once' ? 1 : 0;
            const dir = clip.mode === 'pingpong' ? 'bounce' : 'forward';
            this.emit(ind, `local ${v} = display.newSprite( ${parent}, ${sheet}, { name = ${q(clip.name)}, frames = { ${frames.join(', ')} }, time = ${time}, loopCount = ${loop}, loopDirection = ${q(dir)} } )`);
            this.emit(ind, `${v}:play()`);
          } else {
            let idx = typeof s.frame === 'number' ? s.frame + 1 : info.frames.findIndex((f) => f.name === s.frame) + 1;
            if (idx <= 0) idx = 1;
            const fr = info.frames[idx - 1];
            this.emit(ind, `local ${v} = display.newImageRect( ${parent}, ${sheet}, ${idx}, ${n(w || fr?.w, 32)}, ${n(h || fr?.h, 32)} )`);
          }
        } else {
          const size = w && h ? `, ${n(w)}, ${n(h)}` : '';
          if (size) this.emit(ind, `local ${v} = display.newImageRect( ${parent}, ${q(s.asset)}${size} )`);
          else this.emit(ind, `local ${v} = display.newImage( ${parent}, ${q(s.asset)} )`);
          this.emit(ind, `if not ${v} then ${v} = display.newRect( ${parent}, 0, 0, 32, 32 ) end -- imagem não encontrada`);
        }
        if (s.flipX) this.emit(ind, `${v}.xScale = -1`);
        if (s.flipY) this.emit(ind, `${v}.yScale = -1`);
        break;
      }
      case 'emitter': {
        const asset = obj.emitter?.asset;
        const params = asset ? await this.emitterParams(asset) : null;
        this.usesJson = true;
        this.emit(ind, `local ${v}`);
        this.emit(ind, `do`);
        this.emit(ind + 1, `local p = ${params ? `system.pathForFile( ${q(params)} )` : 'nil'}`);
        this.emit(ind + 1, `local params = p and json.decodeFile( p )`);
        this.emit(ind + 1, `if params then ${v} = display.newEmitter( params ); ${parent}:insert( ${v} ) else ${v} = display.newGroup(); ${parent}:insert( ${v} ); print( "aviso: emissor ${asset ?? '(sem arquivo)'} indisponível" ) end`);
        this.emit(ind, `end`);
        anchors = false; tintable = false;
        break;
      }
      case 'tilemap': {
        const asset = obj.tilemap?.asset;
        const info = asset ? await this.tilemapModule(asset) : null;
        this.emit(ind, `local ${v} = display.newGroup(); ${parent}:insert( ${v} )`);
        if (info) {
          // the map draws from its top-left corner; the pivot is at originX/Y of the map size
          this.emit(ind, `do`);
          this.emit(ind + 1, `local ok, mapa = pcall( require, ${q(info.mod)} )`);
          this.emit(ind + 1, `if ok then`);
          this.emit(ind + 2, `local g = mapa.new( ${v} )`);
          this.emit(ind + 2, `g.x, g.y = ${n(-(obj.originX ?? 0) * info.w)}, ${n(-(obj.originY ?? 0) * info.h)}`);
          this.emit(ind + 2, `${v}.map = mapa`);
          this.emit(ind + 1, `else print( "aviso: tilemap ${info.mod}: " .. tostring( mapa ) ) end`);
          this.emit(ind, `end`);
        }
        anchors = false; tintable = false;
        break;
      }
      case 'sound': {
        const asset = String(obj.props.asset ?? '');
        if (!asset) return null;
        const sv = this.v('snd');
        this.emit(ind, `local ${sv} = audio.${obj.props.loop ? 'loadStream' : 'loadSound'}( ${q(asset)} )`);
        this.emit(ind, `scene.sounds[ ${q(obj.name)} ] = ${sv}`);
        this.sounds.push({ v: sv, obj });
        return null;
      }
      case 'camera':
        return null;
      default:
        this.emit(ind, `local ${v} = display.newGroup(); ${parent}:insert( ${v} )`);
        anchors = false; tintable = false;
    }
    // with children, the visual is wrapped in a group carrying the transform
    let node = v;
    if (kids.length && anchors) {
      const g = this.v('g');
      this.emit(ind, `local ${g} = display.newGroup(); ${parent}:insert( ${g} ); ${g}:insert( ${v} )`);
      node = g;
    }
    if (anchors) this.emit(ind, `${v}.anchorX, ${v}.anchorY = ${n(obj.originX, 0.5)}, ${n(obj.originY, 0.5)}`);
    const c = color(obj.color);
    if (tintable && obj.color && (obj.type !== 'sprite' || obj.color.toLowerCase() !== '#ffffffff')) {
      this.emit(ind, `${v}:setFillColor( ${col(c)} )`);
    }
    this.emit(ind, `${node}.x, ${node}.y = ${n(obj.x)}, ${n(obj.y)}`);
    if (obj.rotation) this.emit(ind, `${node}.rotation = ${n(obj.rotation)}`);
    if (obj.scaleX !== 1 || obj.scaleY !== 1) this.emit(ind, `${node}.xScale, ${node}.yScale = ${node}.xScale * ${n(obj.scaleX, 1)}, ${node}.yScale * ${n(obj.scaleY, 1)}`);
    if (obj.opacity !== 1) this.emit(ind, `${node}.alpha = ${n(obj.opacity, 1)}`);
    if (!obj.visible) this.emit(ind, `${node}.isVisible = false`);
    this.emit(ind, `${node}.name, ${node}.id = ${q(obj.name)}, ${q(obj.id)}`);
    if (obj.tags.length) this.emit(ind, `${node}.tags = { ${obj.tags.map(q).join(', ')} }`);
    const props = Object.entries(obj.props ?? {});
    if (props.length) this.emit(ind, `${node}.props = { ${props.map(([k, val]) => `${ident(k) ? k : `[${q(k)}]`} = ${typeof val === 'string' ? q(val) : String(val)}`).join(', ')} }`);
    this.emit(ind, `scene.objects[ ${q(obj.name)} ] = scene.objects[ ${q(obj.name)} ] or ${node}`);
    this.emit(ind, `scene.byId[ ${q(obj.id)} ] = ${node}`);
    if (obj.collider) this.collider(obj, node, ind);
    if (obj.script) {
      const mod = obj.script.replace(/\.lua$/, '').replace(/\//g, '.');
      this.emit(ind, `attachScript( ${node}, ${q(mod)} )`);
    }
    for (const k of kids) await this.object(k, node, ind);
    return node;
  }

  collider(obj: SceneObject, v: string, ind: number) {
    const c = obj.collider!;
    this.usesPhysics = true;
    const sx = Math.abs(obj.scaleX || 1), sy = Math.abs(obj.scaleY || 1);
    const parts = [`density = ${n(c.density, 1)}`, `friction = ${n(c.friction, 0.3)}`, `bounce = ${n(c.restitution, 0)}`];
    if (c.sensor) parts.push('isSensor = true');
    const { category, mask } = colliderFilters(c, obj.name);
    parts.push(`filter = { categoryBits = ${category}, maskBits = ${mask} }`);
    const ox = (c.offsetX ?? 0) * sx, oy = (c.offsetY ?? 0) * sy;
    if (c.shape === 'circle') {
      if (ox || oy) this.warnings.push(`colisor circular com offset em "${obj.name}": Solar2D centraliza círculos no objeto`);
      parts.push(`radius = ${n((c.radius ?? (obj.width ?? 32) / 2) * Math.max(sx, sy))}`);
    } else if ((c.shape === 'polygon' || c.shape === 'edge') && c.points?.length) {
      const pts = c.points.map((p, i) => (i % 2 === 0 ? p * sx + ox : p * sy + oy));
      if (c.shape === 'edge') parts.push(`chain = { ${pts.map((p) => n(p)).join(', ')} }`);
      else parts.push(`shape = { ${pts.map((p) => n(p)).join(', ')} }`);
    } else {
      const bw = (c.width ?? obj.width ?? 32) * sx, bh = (c.height ?? obj.height ?? 32) * sy;
      parts.push(`box = { halfWidth = ${n(bw / 2)}, halfHeight = ${n(bh / 2)}, x = ${n(ox)}, y = ${n(oy)} }`);
    }
    this.emit(ind, `physics.addBody( ${v}, ${q(c.body)}, { ${parts.join(', ')} } )`);
    if (c.fixedRotation) this.emit(ind, `${v}.isFixedRotation = true`);
  }

  sheetVar(atlasPath: string): string {
    let s = this.sheets.get(atlasPath);
    if (!s) { s = `sheet${this.sheets.size + 1}`; this.sheets.set(atlasPath, s); }
    return s;
  }
}

export const sceneCodegen: SceneCodegen = {
  async generate(scene: SceneDocument, scenePath: string, project: ProjectContext): Promise<FileTemplate[]> {
    const files = await project.listFiles().catch(() => [] as string[]);
    const g = new Gen(project, files);
    await g.loadAnims();
    const body = new Gen(project, files);
    body.anims = g.anims;
    // objects first (into a separate buffer) to learn which features are used
    for (let li = 0; li < scene.layers.length; li++) {
      const layer = scene.layers[li];
      const lv = `layer${li + 1}`;
      body.emit(1, '');
      body.emit(1, `-- camada "${layer.name}"`);
      body.emit(1, `local ${lv} = display.newGroup(); camera:insert( ${lv} )`);
      body.emit(1, `${lv}.name, ${lv}.parallaxX, ${lv}.parallaxY = ${q(layer.name)}, ${n(layer.parallaxX, 1)}, ${n(layer.parallaxY, 1)}`);
      if (!layer.visible) body.emit(1, `${lv}.isVisible = false`);
      if (layer.opacity !== 1) body.emit(1, `${lv}.alpha = ${n(layer.opacity, 1)}`);
      body.emit(1, `scene.layers[ #scene.layers + 1 ] = ${lv}`);
      body.emit(1, `scene.layers[ ${q(layer.name)} ] = ${lv}`);
      for (const obj of layer.objects) await body.object(obj, lv, 1);
    }

    const mod = sceneModuleName(scenePath);
    const out = g;
    const bg = color(scene.background, '#000000ff');
    const cam = scene.camera ?? { x: scene.width / 2, y: scene.height / 2, zoom: 1, rotation: 0 };
    const grav = scene.gravity ?? { x: 0, y: 980 };
    const L = (s = '') => out.lines.push(s);
    L(`-----------------------------------------------------------------------------------------`);
    L(`-- ${sceneModulePath(scenePath)} — GERADO pelo GameIDE a partir de ${scenePath}`);
    L(`-- Não edite: este arquivo é sobrescrito ao salvar a cena. Coloque sua lógica em outro`);
    L(`-- módulo (veja "usage") ou em scripts associados aos objetos.`);
    L(`-----------------------------------------------------------------------------------------`);
    L(`local composer = require( "composer" )`);
    if (body.usesPhysics) L(`local physics = require( "physics" )`);
    if (body.usesJson) L(`local json = require( "json" )`);
    L('');
    L(`local scene = composer.newScene()`);
    L(`scene.objects = {}   -- por nome`);
    L(`scene.byId = {}      -- por id`);
    L(`scene.layers = {}    -- por índice e por nome`);
    L(`scene.sounds = {}`);
    L(`scene.size = { width = ${n(scene.width)}, height = ${n(scene.height)} }`);
    L(`-- câmera: (x, y) = ponto do mundo no centro da tela. follow = objeto seguido (ou nil)`);
    L(`scene.cam = { x = ${n(cam.x)}, y = ${n(cam.y)}, zoom = ${n(cam.zoom, 1)}, rotation = ${n(cam.rotation)}, bounds = ${cam.bounds ? 'true' : 'false'}, follow = nil }`);
    L('');
    L(`-- comportamento: o módulo pode ser uma função( obj, scene ) ou uma tabela com attach( obj, scene )`);
    L(`local function attachScript( obj, moduleName )`);
    L(`\tlocal ok, behaviour = pcall( require, moduleName )`);
    L(`\tif not ok then print( "aviso: script " .. moduleName .. ": " .. tostring( behaviour ) ) return end`);
    L(`\tif type( behaviour ) == "function" then behaviour( obj, scene )`);
    L(`\telseif type( behaviour ) == "table" and behaviour.attach then behaviour.attach( obj, scene ) end`);
    L(`end`);
    L('');
    L(`local function updateCamera()`);
    L(`\tlocal cam, camera = scene.cam, scene.camera`);
    L(`\tif not camera or not camera.removeSelf then return end`);
    L(`\tlocal f = cam.follow`);
    L(`\tif f and f.removeSelf then cam.x, cam.y = f.x, f.y end`);
    L(`\tif cam.bounds then`);
    L(`\t\tlocal hw, hh = display.actualContentWidth / cam.zoom / 2, display.actualContentHeight / cam.zoom / 2`);
    L(`\t\tlocal W, H = scene.size.width, scene.size.height`);
    L(`\t\tcam.x = ( W <= hw * 2 ) and W / 2 or math.max( hw, math.min( W - hw, cam.x ) )`);
    L(`\t\tcam.y = ( H <= hh * 2 ) and H / 2 or math.max( hh, math.min( H - hh, cam.y ) )`);
    L(`\tend`);
    L(`\tcamera.x, camera.y = display.contentCenterX, display.contentCenterY`);
    L(`\tcamera.xScale, camera.yScale, camera.rotation = cam.zoom, cam.zoom, -cam.rotation`);
    L(`\tfor i = 1, #scene.layers do`);
    L(`\t\tlocal l = scene.layers[ i ]`);
    L(`\t\tl.x, l.y = -cam.x * l.parallaxX, -cam.y * l.parallaxY`);
    L(`\tend`);
    L(`end`);
    L(`scene.updateCamera = updateCamera`);
    L('');
    L(`function scene:create( event )`);
    L(`\tlocal sceneGroup = self.view`);
    L(`\tlocal bg = display.newRect( sceneGroup, display.contentCenterX, display.contentCenterY, display.actualContentWidth, display.actualContentHeight )`);
    L(`\tbg:setFillColor( ${col(bg)} )`);
    L(`\tlocal camera = display.newGroup(); sceneGroup:insert( camera )`);
    L(`\tself.camera = camera`);
    if (body.usesPhysics) {
      L(`\tphysics.start()`);
      L(`\tphysics.setGravity( ${n(grav.x / 30)}, ${n(grav.y / 30)} )  -- cena: ${n(grav.x)}, ${n(grav.y)} px/s² (escala 30 px/m)`);
      L(`\tphysics.pause()`);
    }
    for (const [atlas, sv] of body.sheets) {
      const info = body.atlases.get(atlas)!;
      L(`\tlocal ${sv} = graphics.newImageSheet( ${q(info.image)}, { frames = {`);
      for (const f of info.frames) L(`\t\t{ x = ${n(f.x)}, y = ${n(f.y)}, width = ${n(f.w)}, height = ${n(f.h)} }, -- ${f.name}`);
      L(`\t} } )`);
    }
    out.lines.push(...body.lines);
    if (cam.follow) {
      L(`\tself.cam.follow = self.byId[ ${q(cam.follow)} ]`);
    }
    L(`\tupdateCamera()`);
    L(`end`);
    L('');
    L(`function scene:show( event )`);
    L(`\tif event.phase == "did" then`);
    if (body.usesPhysics) L(`\t\tphysics.start()`);
    for (const s of body.sounds) {
      if (s.obj.props.autoplay) {
        L(`\t\tself.channel_${s.v} = audio.play( ${s.v}_handle or self.sounds[ ${q(s.obj.name)} ], { loops = ${s.obj.props.loop ? -1 : 0} } )`);
        if (s.obj.props.volume != null) L(`\t\tif self.channel_${s.v} and self.channel_${s.v} > 0 then audio.setVolume( ${n(Number(s.obj.props.volume))}, { channel = self.channel_${s.v} } ) end`);
      }
    }
    L(`\t\tRuntime:addEventListener( "enterFrame", updateCamera )`);
    L(`\tend`);
    L(`end`);
    L('');
    L(`function scene:hide( event )`);
    L(`\tif event.phase == "will" then`);
    L(`\t\tRuntime:removeEventListener( "enterFrame", updateCamera )`);
    if (body.usesPhysics) L(`\t\tphysics.pause()`);
    for (const s of body.sounds) if (s.obj.props.autoplay) L(`\t\tif self.channel_${s.v} then audio.stop( self.channel_${s.v} ) end`);
    L(`\tend`);
    L(`end`);
    L('');
    L(`function scene:destroy( event )`);
    L(`\tRuntime:removeEventListener( "enterFrame", updateCamera )`);
    L(`\tfor _, h in pairs( self.sounds ) do audio.dispose( h ) end`);
    L(`\tself.sounds = {}`);
    L(`end`);
    L('');
    L(`scene:addEventListener( "create", scene )`);
    L(`scene:addEventListener( "show", scene )`);
    L(`scene:addEventListener( "hide", scene )`);
    L(`scene:addEventListener( "destroy", scene )`);
    L('');
    L(`return scene`);
    const content = out.lines.join('\n').replace(/\b(snd\d+)_handle or /g, '') + '\n';
    const warn = [...g.warnings, ...body.warnings];
    const header = warn.length ? warn.map((w) => `-- aviso: ${w}`).join('\n') + '\n' : '';
    void mod;
    const extra: FileTemplate[] = [...body.extra].map(([path, c]) => ({ path, content: c }));
    return [{ path: sceneModulePath(scenePath), content: header + content }, ...extra];
  },

  usage(scene: SceneDocument, scenePath: string): string {
    const mod = sceneModuleName(scenePath);
    return `local composer = require( "composer" )

-- abrir a cena gerada (${sceneModulePath(scenePath)})
composer.gotoScene( "${mod}", { effect = "fade", time = 300 } )

-- Exemplo (opcional): lógica própria sem editar o arquivo gerado.
-- Descomente e adapte; adicione os listeners antes do gotoScene.
-- local cena = require( "${mod}" )
-- cena:addEventListener( "show", function( event )
-- \tif event.phase == "did" then
-- \t\tlocal obj = cena.objects[ "${firstName(scene) ?? 'nome_do_objeto'}" ]   -- objetos por nome (ou cena.byId[id])
-- \t\t-- cena.cam.follow = obj      -- câmera segue o objeto
-- \t\t-- cena.cam.zoom = 1.5
-- \tend
-- end )`;
  },
};

function firstName(scene: SceneDocument): string | undefined {
  for (const l of scene.layers) for (const o of l.objects) if (o.type !== 'camera' && o.type !== 'sound') return o.name;
  return undefined;
}

import type { ApiDoc, CompletionItem, Diagnostic, LanguageService } from '../../core/types';
import { maskLua } from '../../editor/text-utils';
import { luajitIssues } from './luajit';

/**
 * LÖVE-aware checks on top of the core Lua service:
 *  - callbacks with a wrong name (function love.updat) -> suggestion + quick fix
 *  - calls to API that does not exist in LÖVE 11.5 (love.graphics.foo)
 *  - APIs removed/changed in 11.x (0..255 colors, love.filesystem.exists, newSource without type...)
 *  - completion of callback skeletons after "function love."
 */

let docsP: Promise<ApiDoc[]> | null = null;
const docs = () => (docsP ??= import('./docs').then((m) => m.loadDocs()));

interface Index { names: Set<string>; callbacks: ApiDoc[]; modules: Set<string>; byModule: Map<string, string[]> }
let indexP: Promise<Index> | null = null;
function index(): Promise<Index> {
  return (indexP ??= docs().then((list) => {
    const names = new Set<string>();
    const modules = new Set<string>();
    const byModule = new Map<string, string[]>();
    const callbacks: ApiDoc[] = [];
    for (const d of list) {
      names.add(d.name);
      if (d.isCallback) callbacks.push(d);
      const parts = d.name.split('.');
      if (parts[0] === 'love' && parts.length === 3 && !d.name.includes(':')) {
        modules.add(parts[1]);
        const l = byModule.get(parts[1]) ?? [];
        l.push(parts[2]);
        byModule.set(parts[1], l);
      }
      if (d.kind === 'module') modules.add(d.name.replace(/^love\./, ''));
    }
    return { names, callbacks, modules, byModule };
  }));
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1].toLowerCase() === b[j - 1].toLowerCase() ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

function closest(word: string, list: Iterable<string>, max = 2): string | null {
  let best: string | null = null, bd = max + 1;
  for (const c of list) {
    const d = levenshtein(word, c);
    if (d < bd) { bd = d; best = c; }
  }
  return bd <= max ? best : null;
}

/** love.* fields users legitimately set that are not callbacks */
const USER_FIELDS = new Set(['handlers', 'arg', 'conf', 'run', 'errorhandler', 'errhand']);
const REMOVED: Record<string, string> = {
  'love.filesystem.exists': 'love.filesystem.exists foi removido no LÖVE 11. Use love.filesystem.getInfo(caminho) ~= nil.',
  'love.filesystem.isFile': 'love.filesystem.isFile foi removido no LÖVE 11. Use love.filesystem.getInfo(caminho, "file").',
  'love.filesystem.isDirectory': 'love.filesystem.isDirectory foi removido no LÖVE 11. Use love.filesystem.getInfo(caminho, "directory").',
  'love.filesystem.getLastModified': 'Removido no LÖVE 11. Use love.filesystem.getInfo(caminho).modtime.',
  'love.filesystem.getSize': 'Removido no LÖVE 11. Use love.filesystem.getInfo(caminho).size.',
  'love.graphics.setDefaultImageFilter': 'Renomeado para love.graphics.setDefaultFilter.',
  'love.graphics.newStencil': 'Removido. Use love.graphics.stencil(função).',
  'love.graphics.setStencil': 'Removido. Use love.graphics.stencil + love.graphics.setStencilTest.',
  'love.graphics.setInvertedStencil': 'Removido. Use love.graphics.stencil + setStencilTest("equal", 0).',
  'love.graphics.point': 'Removido. Use love.graphics.points.',
  'love.graphics.quad': 'Removido. Use love.graphics.polygon.',
  'love.graphics.triangle': 'Removido. Use love.graphics.polygon.',
  'love.graphics.setPoint': 'Removido. Use setPointSize.',
  'love.graphics.newScreenshot': 'Substituído por love.graphics.captureScreenshot(callback).',
  'love.graphics.setCaption': 'Use love.window.setTitle.',
  'love.graphics.setMode': 'Use love.window.setMode.',
  'love.mouse.setGrab': 'Use love.mouse.setGrabbed.',
  'love.audio.rewind': 'Use Source:seek(0).',
  'love.timer.getMicroTime': 'Use love.timer.getTime.',
  'love.image.newEncodedImageData': 'Use ImageData:encode.',
};

const LOVE_CALLBACK_FALLBACK = ['load', 'update', 'draw', 'quit', 'focus', 'mousefocus', 'visible', 'resize', 'keypressed', 'keyreleased', 'textinput', 'textedited',
  'mousemoved', 'mousepressed', 'mousereleased', 'wheelmoved', 'touchpressed', 'touchreleased', 'touchmoved', 'joystickpressed', 'joystickreleased',
  'joystickaxis', 'joystickhat', 'gamepadpressed', 'gamepadreleased', 'gamepadaxis', 'joystickadded', 'joystickremoved', 'filedropped', 'directorydropped',
  'lowmemory', 'threaderror', 'displayrotated', 'errorhandler', 'run', 'conf'];

/** LÖVE type hierarchy (for methods inherited from Texture, Drawable, Shape, Joint, Data, Object) */
const SUPER: Record<string, string> = {
  Image: 'Texture', Canvas: 'Texture', Texture: 'Drawable', SpriteBatch: 'Drawable', Text: 'Drawable', Mesh: 'Drawable',
  ParticleSystem: 'Drawable', Video: 'Drawable', Drawable: 'Object',
  CircleShape: 'Shape', PolygonShape: 'Shape', EdgeShape: 'Shape', ChainShape: 'Shape', Shape: 'Object',
  DistanceJoint: 'Joint', RevoluteJoint: 'Joint', WeldJoint: 'Joint', RopeJoint: 'Joint', MouseJoint: 'Joint', PrismaticJoint: 'Joint',
  PulleyJoint: 'Joint', GearJoint: 'Joint', WheelJoint: 'Joint', FrictionJoint: 'Joint', MotorJoint: 'Joint', Joint: 'Object',
  ImageData: 'Data', ByteData: 'Data', FileData: 'Data', SoundData: 'Data', CompressedData: 'Data', Data: 'Object',
};
function lineage(t: string): string[] { const out = [t]; let x = t; while (SUPER[x]) { x = SUPER[x]; out.push(x); } if (!out.includes('Object')) out.push('Object'); return out; }

/** type of `recv` from an assignment like `recv = love.graphics.newImage(...)` in the file */
async function inferType(text: string, recv: string): Promise<string | null> {
  const esc = recv.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(?:^|[^\\w.:])${esc}\\s*=\\s*(love\\.[\\w.]+)\\s*\\(`, 'g');
  let fn: string | null = null;
  for (const m of maskLua(text).matchAll(re)) fn = m[1];
  if (!fn) return null;
  const d = (await docs()).find((x) => x.name === fn);
  const t = d?.returns?.[0]?.type;
  return t && /^[A-Z]\w+$/.test(t) ? t : null;
}

async function typedMethods(type: string): Promise<ApiDoc[]> {
  const chain = lineage(type);
  const rank = (d: ApiDoc) => chain.indexOf(d.name.split(':')[0]);
  return (await docs()).filter((d) => d.kind === 'method' && rank(d) >= 0).sort((a, b) => rank(a) - rank(b));
}

export const loveLanguageService: LanguageService = {
  id: 'love2d.lint',
  language: 'lua',
  framework: 'love2d',

  async hover(ctx) {
    // obj:method with a known receiver type
    const before = ctx.text.slice(0, ctx.offset);
    const after = /^\w*/.exec(ctx.text.slice(ctx.offset))![0];
    const m = /([A-Za-z_][\w.]*)\s*:\s*(\w*)$/.exec(before);
    if (!m) return null;
    const type = await inferType(ctx.text, m[1]);
    if (!type) return null;
    const name = m[2] + after;
    return (await typedMethods(type)).find((d) => d.name.endsWith(':' + name)) ?? null;
  },

  async complete(ctx) {
    const recv = /([A-Za-z_][\w.]*)\s*:$/.exec(ctx.chain);
    if (recv) {
      const type = await inferType(ctx.text, recv[1]);
      if (!type) return [];
      return (await typedMethods(type)).map<CompletionItem>((d) => ({
        label: d.name.split(':')[1], kind: 'method', detail: d.signature ?? d.name, documentation: d.description, boost: 30 - lineage(type).indexOf(d.name.split(':')[0]) * 3,
      }));
    }
    if (!/\bfunction\s+love\.\w*$/.test(ctx.linePrefix)) return [];
    const idx = await index();
    return idx.callbacks.map<CompletionItem>((d) => {
      const short = d.name.replace(/^love\./, '');
      const params = (d.params ?? []).map((p) => p.name).join(', ');
      return { label: short, kind: 'event', detail: d.signature ?? d.name, documentation: d.description, insertText: `${short}(${params})\n\t\${1}\nend`, boost: 20 };
    });
  },

  async diagnose(file, text) {
    if (!file.endsWith('.lua')) return [];
    const out: Diagnostic[] = [];
    let idx: Index;
    try { idx = await index(); } catch { return out; }
    const masked = maskLua(text);
    // 0. LuaJIT (the VM of real LÖVE) refuses Lua 5.3/5.4-only syntax and library
    for (const i of luajitIssues(text)) {
      out.push({ file, from: i.from, to: i.to, severity: 'error', source: 'luajit', message: i.message, fixes: i.fix ? [{ title: i.fix.title, edits: [{ from: i.fix.from, to: i.fix.to, insert: i.fix.insert }] }] : undefined });
    }
    const callbackNames = new Set(idx.callbacks.map((d) => d.name.replace(/^love\./, '')));
    if (!callbackNames.size) LOVE_CALLBACK_FALLBACK.forEach((c) => callbackNames.add(c));

    // 1. callbacks: function love.X( / love.X = function
    for (const m of masked.matchAll(/\bfunction\s+love\.([A-Za-z_]\w*)\s*\(|\blove\.([A-Za-z_]\w*)\s*=\s*function\b/g)) {
      const name = m[1] ?? m[2];
      if (callbackNames.has(name) || USER_FIELDS.has(name) || idx.modules.has(name)) continue;
      const from = m.index! + m[0].indexOf(name);
      const sug = closest(name, callbackNames, Math.max(2, Math.floor(name.length / 3)));
      out.push({
        file, from, to: from + name.length, severity: 'warning', source: 'love',
        message: sug ? `love.${name} não é um callback do LÖVE — o LÖVE nunca vai chamá-lo. Você quis dizer love.${sug}?` : `love.${name} não é um callback do LÖVE 11.5 e não será chamado automaticamente.`,
        fixes: sug ? [{ title: `Renomear para love.${sug}`, edits: [{ from, to: from + name.length, insert: sug }] }] : undefined,
      });
    }
    // methods defined with ':' on love (function love:draw) are a classic mistake
    for (const m of masked.matchAll(/\bfunction\s+love:([A-Za-z_]\w*)/g)) {
      const from = m.index! + m[0].indexOf(':');
      out.push({ file, from, to: from + 1, severity: 'warning', source: 'love', message: `Use "love.${m[1]}" (ponto), não "love:${m[1]}": com ":" o primeiro parâmetro vira self.`, fixes: [{ title: 'Trocar ":" por "."', edits: [{ from, to: from + 1, insert: '.' }] }] });
    }

    // 2. love.module.function that does not exist / was removed
    for (const m of masked.matchAll(/\blove\.([A-Za-z_]\w*)\.([A-Za-z_]\w*)(\s*=(?!=))?/g)) {
      const [, mod, fn, assign] = m;
      const full = `love.${mod}.${fn}`;
      const modFrom = m.index! + 5;
      if (assign) continue; // monkey patching is allowed
      if (!idx.modules.has(mod)) {
        const sug = closest(mod, idx.modules);
        out.push({ file, from: modFrom, to: modFrom + mod.length, severity: 'error', source: 'love', message: sug ? `love.${mod} não existe. Você quis dizer love.${sug}?` : `Módulo love.${mod} não existe no LÖVE 11.5.`, fixes: sug ? [{ title: `Trocar por love.${sug}`, edits: [{ from: modFrom, to: modFrom + mod.length, insert: sug }] }] : undefined });
        continue;
      }
      if (idx.names.has(full)) continue;
      const from = modFrom + mod.length + 1;
      if (REMOVED[full]) { out.push({ file, from: m.index!, to: from + fn.length, severity: 'warning', source: 'love', message: REMOVED[full] }); continue; }
      const sug = closest(fn, idx.byModule.get(mod) ?? []);
      out.push({
        file, from, to: from + fn.length, severity: 'error', source: 'love',
        message: sug ? `${full} não existe no LÖVE 11.5. Você quis dizer love.${mod}.${sug}?` : `${full} não existe no LÖVE 11.5.`,
        fixes: sug ? [{ title: `Trocar por ${sug}`, edits: [{ from, to: from + fn.length, insert: sug }] }] : undefined,
      });
    }

    // 3. LÖVE 11 behaviour changes
    for (const m of masked.matchAll(/\blove\.graphics\.(setColor|setBackgroundColor|clear)\s*\(\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)/g)) {
      const vals = [m[2], m[3], m[4]].map(Number);
      if (vals.some((v) => v > 1)) {
        const from = m.index!;
        const args = m[0].slice(m[0].indexOf('(') + 1);
        const argFrom = from + m[0].indexOf('(') + 1;
        out.push({
          file, from, to: from + m[0].length, severity: 'warning', source: 'love',
          message: 'No LÖVE 11 as cores vão de 0 a 1 (não 0 a 255). Valores acima de 1 ficam saturados.',
          fixes: [{ title: 'Converter para 0..1 (love.math.colorFromBytes)', edits: [{ from: argFrom, to: argFrom + args.length, insert: vals.map((v) => String(Math.round((v / 255) * 1000) / 1000)).join(', ') }] }],
        });
      }
    }
    for (const m of masked.matchAll(/\blove\.audio\.newSource\s*\(([^(),]*(?:\([^)]*\))?[^(),]*)\)/g)) {
      const from = m.index! + m[0].length - 1;
      out.push({ file, from: m.index!, to: m.index! + m[0].length, severity: 'warning', source: 'love', message: 'No LÖVE 11 newSource exige o tipo: "static" (efeitos curtos) ou "stream" (música).', fixes: [{ title: 'Adicionar "static"', edits: [{ from, to: from, insert: ', "static"' }] }, { title: 'Adicionar "stream"', edits: [{ from, to: from, insert: ', "stream"' }] }] });
    }
    // drawing in love.update / love.load has no effect (canvas is cleared before love.draw)
    const fnRe = /\bfunction\s+love\.(update|load)\s*\(/g;
    for (const m of masked.matchAll(fnRe)) {
      const start = m.index!;
      const end = findEnd(masked, start);
      const body = masked.slice(start, end);
      const draw = /\blove\.graphics\.(rectangle|circle|draw|print|printf|line|polygon|ellipse|points)\s*\(/.exec(body);
      if (draw && !/setCanvas/.test(body)) {
        const from = start + draw.index;
        out.push({ file, from, to: from + draw[0].length - 1, severity: 'info', source: 'love', message: `Desenhar em love.${m[1]} não aparece na tela: a tela é limpa antes de love.draw. Mova para love.draw (ou desenhe num Canvas).` });
      }
    }
    return out;
  },
};

/** naive matching "end" for the function starting at `start` (masked text) */
function findEnd(masked: string, start: number): number {
  const re = /\b(function|if|do|repeat|end|until)\b/g;
  re.lastIndex = start;
  let depth = 0, m: RegExpExecArray | null;
  while ((m = re.exec(masked))) {
    const w = m[1];
    // while/for are closed by the "end" of their "do"
    if (w === 'function' || w === 'if' || w === 'repeat' || w === 'do') depth++;
    else if (w === 'end' || w === 'until') { depth--; if (depth === 0) return m.index + w.length; }
  }
  return masked.length;
}

/**
 * Solar2D-specific language service (runs alongside the core Lua service and
 * the ApiDoc-driven completion):
 *   - lint de eventos: listener de touch/tap sem `return true`, `event.phase`
 *     comparado com fase inexistente, nome de evento com caixa errada,
 *     `onComplete = f()` chamando a função em vez de passá-la, física antes de
 *     physics.start(), propriedade de forma/texto atribuída a grupo,
 *     `setFocus(obj, nil)`, divisão "/" que vira float (Lua 5.4) em texto da UI,
 *     sintaxe que o Lua 5.1 do Solar2D real recusa (`//`, bit a bit, goto...) como erro
 *   - completion de propriedades de DisplayObject para receptores desconhecidos
 *     ("player." → x, y, alpha, rotation...)
 */
import type { CompletionItem, Diagnostic, LanguageService, TextEdit } from '../../core/types';
import { maskLua } from '../../editor/text-utils';
import { displayObjectProps } from './docs/objects';
import { lua51Issues } from './lua51';

const VALID_PHASES = ['began', 'moved', 'ended', 'cancelled', 'will', 'did', 'down', 'up', 'next', 'loop', 'bounce', 'stopped', 'submitted', 'editing', 'progress'];
const PHASE_FIX: Record<string, string> = {
  begin: 'began', begun: 'began', start: 'began', started: 'began', touch: 'began', pressed: 'began', down_: 'down',
  move: 'moved', moving: 'moved', drag: 'moved', dragged: 'moved',
  end: 'ended', finish: 'ended', finished: 'ended', released: 'ended', up_: 'up',
  cancel: 'cancelled', canceled: 'cancelled', cancelled_: 'cancelled',
  willshow: 'will', didshow: 'did', before: 'will', after: 'did',
};
const KNOWN_EVENTS = ['touch', 'tap', 'enterFrame', 'key', 'mouse', 'accelerometer', 'gyroscope', 'system', 'resize', 'orientation', 'collision',
  'preCollision', 'postCollision', 'sprite', 'finalize', 'timer', 'create', 'show', 'hide', 'destroy', 'location', 'heading', 'memoryWarning',
  'unhandledError', 'axis', 'inputDeviceStatus', 'notification', 'urlRequest', 'userInput', 'completion', 'networkRequest', 'particleSystem', 'relativeTouch', 'lateUpdate'];
const KNOWN_LOWER = new Map(KNOWN_EVENTS.map((e) => [e.toLowerCase(), e]));

const MODULES = new Set(['display', 'graphics', 'transition', 'easing', 'timer', 'physics', 'audio', 'media', 'system', 'native', 'network', 'composer',
  'widget', 'json', 'Runtime', 'event', 'scene', 'string', 'table', 'math', 'os', 'io', 'coroutine', 'debug', 'utf8', 'package', 'bit', 'love']);

function levenshtein(a: string, b: string): number {
  const d: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0]; d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return d[b.length];
}

/** offset just after the `end` that closes the block opened at `from` (a `function` keyword) */
export function blockEnd(masked: string, from: number): number {
  const re = /\b(function|if|do|repeat|end|until)\b/g;
  re.lastIndex = from;
  let depth = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(masked))) {
    const w = m[1];
    if (w === 'end' || w === 'until') { depth--; if (depth === 0) return m.index + w.length; }
    else if (w === 'do') {
      // `for ... do` / `while ... do` count once (only `do` opens the block)
      depth++;
    } else depth++;
  }
  return masked.length;
}

/** position of the ")" closing a call whose arguments start at `from` (masked text) */
function callEnd(masked: string, from: number): number {
  let depth = 1;
  for (let i = from; i < masked.length; i++) {
    const ch = masked[i];
    if (ch === '(' || ch === '{' || ch === '[') depth++;
    else if (ch === ')' || ch === '}' || ch === ']') { if (--depth === 0) return i; }
  }
  return masked.length;
}

function stringAt(text: string, at: number): { value: string; from: number; to: number } | null {
  const m = /^\s*(["'])([^"'\n]*)\1/.exec(text.slice(at, at + 200));
  if (!m) return null;
  const from = at + m[0].indexOf(m[1]) + 1;
  return { value: m[2], from, to: from + m[2].length };
}

/**
 * Quick-fix "a // b" ou "a / b" → "math.floor(a / b)". Operandos: expressões primárias
 * (nome, campo, índice, chamada, parênteses, número). Sem correção quando a precedência mudaria o
 * resultado (ex.: "x * a // b", "a // b ^ 2", "-a // b").
 */
function floorFix(text: string, masked: string, opFrom: number, opTo: number): TextEdit | null {
  const open: Record<string, string> = { ')': '(', ']': '[' };
  const close: Record<string, string> = { '(': ')', '[': ']' };
  let i = opFrom - 1;
  while (i >= 0 && /[ \t]/.test(masked[i])) i--;
  const leftEnd = i + 1;
  while (i >= 0) {
    const ch = masked[i];
    if (open[ch]) {
      let depth = 0, j = i;
      for (; j >= 0; j--) { if (masked[j] === ch) depth++; else if (masked[j] === open[ch]) { if (--depth === 0) break; } }
      if (j < 0) return null;
      i = j - 1;
    } else if (/[\w.:]/.test(ch)) i--;
    else break;
  }
  const leftFrom = i + 1;
  let p = i;
  while (p >= 0 && /[ \t]/.test(masked[p])) p--;
  if (/[*/%^#]/.test(masked[p] ?? '')) return null;
  if (masked[p] === '-') { let q = p - 1; while (q >= 0 && /[ \t]/.test(masked[q])) q--; if (!/[\w)\]]/.test(masked[q] ?? '')) return null; }
  let k = opTo;
  while (k < masked.length && /[ \t]/.test(masked[k])) k++;
  const rightFrom = k;
  while (k < masked.length) {
    const ch = masked[k];
    if (close[ch]) {
      let depth = 0, j = k;
      for (; j < masked.length; j++) { if (masked[j] === ch) depth++; else if (masked[j] === close[ch]) { if (--depth === 0) break; } }
      if (j >= masked.length) return null;
      k = j + 1;
    } else if (/[\w.:]/.test(ch)) k++;
    else break;
  }
  const rightTo = k;
  let q = k;
  while (q < masked.length && /[ \t]/.test(masked[q])) q++;
  if (masked[q] === '^') return null;
  if (leftFrom >= leftEnd || rightFrom >= rightTo) return null;
  const a = text.slice(leftFrom, leftEnd), b = text.slice(rightFrom, rightTo);
  return { from: leftFrom, to: rightTo, insert: `math.floor(${a} / ${b})` };
}

export function lintSolar(file: string, text: string): Diagnostic[] {
  if (!file.endsWith('.lua')) return [];
  const masked = maskLua(text);
  const out: Diagnostic[] = [];
  const diag = (from: number, to: number, severity: Diagnostic['severity'], message: string, fixes?: { title: string; edits: TextEdit[] }[]) =>
    out.push({ file, from, to, severity, message, source: 'solar2d', fixes });

  // functions defined in the file: name -> [start of `function`, end]
  const fns = new Map<string, { at: number; end: number }>();
  for (const m of masked.matchAll(/\b(?:local\s+)?function\s+([A-Za-z_][\w.:]*)\s*\(/g)) {
    const at = m.index! + m[0].indexOf('function');
    fns.set(m[1], { at, end: blockEnd(masked, at) });
  }
  for (const m of masked.matchAll(/\blocal\s+([A-Za-z_]\w*)\s*=\s*function\s*\(/g)) {
    const at = m.index! + m[0].lastIndexOf('function');
    fns.set(m[1], { at, end: blockEnd(masked, at) });
  }

  // addEventListener( "name", listener )
  for (const m of masked.matchAll(/(\b[\w.\]\[]+)\s*:\s*addEventListener\s*\(/g)) {
    const argAt = m.index! + m[0].length;
    const s = stringAt(text, argAt);
    if (!s) continue;
    const name = s.value;
    const known = KNOWN_LOWER.get(name.toLowerCase());
    if (known && known !== name) {
      diag(s.from, s.to, 'warning', `Evento "${name}" não existe — o nome correto é "${known}" (diferencia maiúsculas).`, [{ title: `Trocar por "${known}"`, edits: [{ from: s.from, to: s.to, insert: known }] }]);
      continue;
    }
    if (m[1] === 'Runtime' && !known) {
      const near = KNOWN_EVENTS.map((e) => [e, levenshtein(e.toLowerCase(), name.toLowerCase())] as const).sort((a, b) => a[1] - b[1])[0];
      if (near && near[1] <= 2) {
        diag(s.from, s.to, 'warning', `Runtime não dispara "${name}". Você quis dizer "${near[0]}"?`, [{ title: `Trocar por "${near[0]}"`, edits: [{ from: s.from, to: s.to, insert: near[0] }] }]);
      }
    }
    if (name !== 'touch' && name !== 'tap') continue;
    // listener argument
    const rest = masked.slice(s.to + 1, s.to + 400);
    const lm = /^\s*,\s*(function\b|[A-Za-z_][\w.:]*)/.exec(rest);
    if (!lm) continue;
    let body: { at: number; end: number } | undefined;
    if (lm[1] === 'function') {
      const at = s.to + 1 + lm.index + lm[0].lastIndexOf('function');
      body = { at, end: blockEnd(masked, at) };
    } else {
      body = fns.get(lm[1]);
    }
    if (!body) continue;
    const src = masked.slice(body.at, body.end);
    if (!/\breturn\s+true\b/.test(src)) {
      const header = masked.indexOf(')', body.at);
      diag(body.at, Math.max(body.at + 8, header + 1), 'warning',
        `Listener de "${name}" sem \`return true\`: o evento continua propagando para os objetos abaixo (e para Runtime). Retorne true quando tratar o toque.`);
    }
  }

  // event.phase == "xxx"
  for (const m of masked.matchAll(/\b(\w+)\.phase\s*(?:==|~=)\s*/g)) {
    const s = stringAt(text, m.index! + m[0].length);
    if (!s || VALID_PHASES.includes(s.value)) continue;
    const fix = PHASE_FIX[s.value.toLowerCase()] ?? VALID_PHASES.map((p) => [p, levenshtein(p, s.value.toLowerCase())] as const).sort((a, b) => a[1] - b[1])[0]?.[0];
    diag(s.from, s.to, 'warning', `event.phase nunca vale "${s.value}". Fases válidas: touch began/moved/ended/cancelled; colisão began/ended; key down/up; cena will/did; sprite began/next/loop/bounce/ended.`,
      fix ? [{ title: `Trocar por "${fix}"`, edits: [{ from: s.from, to: s.to, insert: fix }] }] : undefined);
  }

  // onComplete = minhaFuncao()  (chama em vez de passar)
  for (const m of masked.matchAll(/\b(onComplete|onStart|onCancel|onRepeat|onRelease|onPress|onEvent|listener)\s*=\s*([A-Za-z_][\w.:]*)\s*\(\s*\)/g)) {
    const callFrom = m.index! + m[0].indexOf(m[2]);
    const callTo = m.index! + m[0].length;
    diag(callFrom, callTo, 'warning', `${m[1]} recebe o resultado de ${m[2]}() (a função é chamada agora). Passe a função sem parênteses.`,
      [{ title: `Passar ${m[2]} sem chamar`, edits: [{ from: callFrom, to: callTo, insert: m[2] }] }]);
  }

  // propriedades de forma/texto atribuídas a grupos (o grupo não tem fill/stroke/path/text)
  const groups = new Set<string>();
  for (const m of masked.matchAll(/(?:\blocal\s+)?([A-Za-z_][\w.]*)\s*=\s*display\s*\.\s*(newGroup|newContainer)\s*\(/g)) groups.add(m[1]);
  for (const m of masked.matchAll(/\b([A-Za-z_][\w.]*)\s*\.\s*(fill|stroke|path|text|size|font|strokeWidth)\s*=(?!=)/g)) {
    if (!groups.has(m[1])) continue;
    const at = m.index! + m[0].lastIndexOf(m[2]);
    diag(at, at + m[2].length, 'warning',
      `"${m[1]}" é um grupo: "${m[2]}" é propriedade reservada de forma/texto no Solar2D. Em grupo ela não desenha nada, e guardar dados com esse nome confunde (ex.: depois chamar ${m[1]}.${m[2]}:setFillColor). Use outro nome de campo ou aplique no objeto filho.`);
  }

  // stage:setFocus(obj, nil) foca obj em todos os toques em vez de soltar o foco
  for (const m of masked.matchAll(/:\s*setFocus\s*\(\s*([^,()]+?)\s*,\s*nil\s*\)/g)) {
    if (m[1] === 'nil') continue;
    const from = m.index! + m[0].indexOf('setFocus');
    const to = m.index! + m[0].length;
    diag(from, to, 'warning',
      `setFocus(${m[1]}, nil) dá o foco a ${m[1]} para todos os toques, não solta o foco. Para soltar, use setFocus(nil) (ou setFocus(nil, event.id) com multitoque).`,
      [{ title: 'Trocar por setFocus(nil)', edits: [{ from, to, insert: 'setFocus(nil)' }] }]);
  }

  // Lua 5.1 (motor real) x Lua 5.4 (preview): construções que o build real recusa são erro
  for (const it of lua51Issues(text)) {
    const fix = it.kind === 'idiv' ? floorFix(text, masked, it.from, it.to) : null;
    diag(it.from, it.to, 'error', it.message, fix ? [{ title: 'Trocar por math.floor(a / b)', edits: [fix] }] : undefined);
  }

  // "/" em texto da UI: o preview (Lua 5.4) mostra "4.0" onde o Solar2D real (Lua 5.1) mostra "4"
  const divIn = (exprFrom: number, exprTo: number, where: string) => {
    const expr = masked.slice(exprFrom, exprTo);
    if (/\b(?:math\s*\.\s*(?:floor|ceil|round)|string\s*\.\s*format)\s*\(/.test(expr) || /%[\d.]*f/.test(text.slice(exprFrom, exprTo))) return;
    for (const d of expr.matchAll(/[\w)\]]\s*\/(?!\/)\s*[\w(]/g)) {
      const at = exprFrom + d.index! + d[0].indexOf('/');
      if (masked[at - 1] === '/') continue;
      const fix = floorFix(text, masked, at, at + 1);
      diag(at, at + 1, 'info',
        `Divisão "/" ${where}: no preview (Lua 5.4) 8 / 2 aparece como "4.0", e no Solar2D real (Lua 5.1) como "4". Para o texto sair igual nos dois, use math.floor(a / b) ou string.format. Não use "//": o Solar2D real não tem esse operador.`,
        fix ? [{ title: 'Trocar por math.floor(a / b)', edits: [fix] }] : undefined);
    }
  };
  for (const m of masked.matchAll(/\.\s*text\s*=(?!=)/g)) {
    const from = m.index! + m[0].length;
    const nl = masked.indexOf('\n', from);
    divIn(from, nl < 0 ? masked.length : nl, 'em texto da UI');
  }
  for (const m of masked.matchAll(/\bdisplay\s*\.\s*newText\s*\(/g)) {
    const from = m.index! + m[0].length;
    const end = callEnd(masked, from);
    divIn(from, end, 'em display.newText');
  }
  // string.format("%d", a / b): no preview (Lua 5.4) dá erro quando a divisão não é exata (no 5.1 trunca)
  for (const m of masked.matchAll(/\bstring\s*\.\s*format\s*\(/g)) {
    const from = m.index! + m[0].length;
    const s = stringAt(text, from);
    if (!s || !/%[-\d]*d/.test(s.value)) continue;
    const end = callEnd(masked, from);
    const args = masked.slice(s.to + 1, end);
    const d = /[\w)\]]\s*\/(?!\/)\s*[\w(]/.exec(args);
    if (!d || /math\s*\.\s*(floor|ceil)/.test(args)) continue;
    const at = s.to + 1 + d.index + d[0].indexOf('/');
    const fix = floorFix(text, masked, at, at + 1);
    diag(at, at + 1, 'warning', 'string.format com %d e divisão "/": no preview (Lua 5.4) dá erro "number has no integer representation" quando a divisão não é exata (o Solar2D real trunca). Use math.floor(a / b).',
      fix ? [{ title: 'Trocar por math.floor(a / b)', edits: [fix] }] : undefined);
  }

  // physics.addBody antes de physics.start (mesmo arquivo)
  const start = masked.search(/\bphysics\s*\.\s*start\s*\(/);
  const add = masked.search(/\bphysics\s*\.\s*addBody\s*\(/);
  if (add >= 0 && start > add) diag(add, add + 15, 'info', 'physics.addBody aparece antes de physics.start() neste arquivo — garanta que start() rode primeiro.');

  // Runtime enterFrame sem remoção em cenas Composer
  if (/composer\s*\.\s*newScene/.test(masked) && /Runtime\s*:\s*addEventListener\s*\(\s*["']enterFrame/.test(text) && !/Runtime\s*:\s*removeEventListener\s*\(\s*["']enterFrame/.test(text)) {
    const at = text.search(/Runtime\s*:\s*addEventListener\s*\(\s*["']enterFrame/);
    diag(at, at + 25, 'info', 'Cena Composer adiciona "enterFrame" em Runtime mas nunca remove: o listener continua rodando após trocar de cena. Remova-o em scene:hide (phase "will").');
  }
  return out;
}

export const solarLanguageService: LanguageService = {
  id: 'solar2d.lint',
  language: 'lua',
  framework: 'solar2d',
  diagnose: (file, text) => lintSolar(file, text),
  complete(ctx) {
    const chain = ctx.chain;
    if (!chain || !chain.endsWith('.')) return [];
    const root = chain.split(/[.:]/)[0];
    if (MODULES.has(root)) return [];
    const items: CompletionItem[] = displayObjectProps.map(([name, type, doc]) => ({ label: name, kind: 'property', detail: `${type} (DisplayObject)`, documentation: doc, boost: -20 }));
    return items;
  },
};

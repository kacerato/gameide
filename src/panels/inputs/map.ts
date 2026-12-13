export interface Action {
  id: string;
  keys: string[];
  buttons: number[];
  gestures: string[];
}
export interface Bindings { version: 1; actions: Action[] }

export const file = 'input-map.json';
export const gamepad = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Voltar', 'Início', 'L3', 'R3', 'Cima', 'Baixo', 'Esquerda', 'Direita'];
export const gestures: Record<string, string> = {
  tap: 'Toque', hold: 'Segurar', up: 'Deslizar para cima', down: 'Deslizar para baixo',
  left: 'Deslizar à esquerda', right: 'Deslizar à direita',
};
const labels: Record<string, string> = {
  ArrowUp: 'Cima', ArrowDown: 'Baixo', ArrowLeft: 'Esquerda', ArrowRight: 'Direita', Space: 'Espaço', Enter: 'Enter',
  Escape: 'Esc', Backspace: 'Apagar', Tab: 'Tab', Delete: 'Del', ShiftLeft: 'Shift E', ShiftRight: 'Shift D',
  ControlLeft: 'Ctrl E', ControlRight: 'Ctrl D', AltLeft: 'Alt E', AltRight: 'Alt D', Home: 'Início', End: 'Fim',
  Insert: 'Ins', PageUp: 'PgUp', PageDown: 'PgDn',
};
export const keyCodes = Object.keys(labels).concat(
  Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ', c => 'Key' + c),
  Array.from({ length: 10 }, (_, i) => 'Digit' + i),
  Array.from({ length: 12 }, (_, i) => 'F' + (i + 1)));
export const keyLabel = (key: string) => labels[key] ?? key.replace(/^(Key|Digit)/, '');
export const validId = (s: string) => /^[\p{L}_][\p{L}\d_-]{0,47}$/u.test(s);
export function starter(): Bindings {
  return { version: 1, actions: [
    { id: 'mover', keys: ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'], buttons: [12,13,14,15], gestures: ['left','right','up','down'] },
    { id: 'pular', keys: ['Space'], buttons: [0], gestures: ['tap'] },
    { id: 'atacar', keys: ['KeyX'], buttons: [1], gestures: ['hold'] },
    { id: 'interagir', keys: ['KeyE'], buttons: [2], gestures: [] },
    { id: 'pausar', keys: ['KeyP'], buttons: [9], gestures: [] },
  ] };
}

export function decode(text: string): Bindings {
  const data: Bindings = JSON.parse(text);
  const ids = new Set<string>();
  if (data?.version !== 1 || !Array.isArray(data.actions)) throw new Error('Formato de mapa inválido. Esperada a versão 1.');
  for (const a of data.actions) {
    if (!a || typeof a.id !== 'string' || !validId(a.id) || ids.has(a.id) ||
        !Array.isArray(a.keys) || a.keys.some(k => !keyCodes.includes(k)) ||
        !Array.isArray(a.buttons) || a.buttons.some(b => !Number.isInteger(b) || b < 0 || b >= gamepad.length) ||
        !Array.isArray(a.gestures) || a.gestures.some(g => !Object.hasOwn(gestures, g))) {
      throw new Error('Ações repetidas ou controles incompatíveis. Revise input-map.json.');
    }
    ids.add(a.id);
  }
  return data;
}

export function detect(dx: number, dy: number, ms: number) {
  if (Math.hypot(dx, dy) < 32) return ms >= 450 ? 'hold' : 'tap';
  return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
}

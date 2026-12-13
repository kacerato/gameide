/**
 * Keyboard / mouse / touch / gamepad for love.keyboard, love.mouse,
 * love.touch, love.joystick. Events are queued and handed to Lua by
 * love.event.pump() (same order as SDL in real LÖVE). Touches also emit
 * emulated mouse events with istouch=true, like LÖVE on Android/iOS.
 */
const KEYMAP: Record<string, string> = {
  ' ': 'space', Enter: 'return', Escape: 'escape', Backspace: 'backspace', Tab: 'tab', Delete: 'delete', Insert: 'insert',
  Home: 'home', End: 'end', PageUp: 'pageup', PageDown: 'pagedown', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  CapsLock: 'capslock', NumLock: 'numlock', ScrollLock: 'scrolllock', Pause: 'pause', PrintScreen: 'printscreen', ContextMenu: 'menu',
  AudioVolumeUp: 'volumeup', AudioVolumeDown: 'volumedown', AudioVolumeMute: 'mute', Clear: 'clear', Help: 'help',
};
const CODEMAP: Record<string, string> = {
  Space: 'space', Enter: 'return', Escape: 'escape', Backspace: 'backspace', Tab: 'tab', Delete: 'delete', Insert: 'insert',
  Home: 'home', End: 'end', PageUp: 'pageup', PageDown: 'pagedown', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  ShiftLeft: 'lshift', ShiftRight: 'rshift', ControlLeft: 'lctrl', ControlRight: 'rctrl', AltLeft: 'lalt', AltRight: 'ralt',
  MetaLeft: 'lgui', MetaRight: 'rgui', CapsLock: 'capslock', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']',
  Backslash: '\\', Semicolon: ';', Quote: "'", Backquote: '`', Comma: ',', Period: '.', Slash: '/', NumLock: 'numlock',
  NumpadEnter: 'kpenter', NumpadAdd: 'kp+', NumpadSubtract: 'kp-', NumpadMultiply: 'kp*', NumpadDivide: 'kp/', NumpadDecimal: 'kp.', NumpadEqual: 'kp=',
  IntlBackslash: 'nonusbackslash', ContextMenu: 'application',
};

export function loveKey(e: { key: string; code: string; location?: number }): string {
  const code = e.code || '';
  if (code.startsWith('Numpad') && CODEMAP[code]) return CODEMAP[code];
  if (/^Numpad\d$/.test(code)) return 'kp' + code.slice(6);
  if (e.key === 'Shift') return code === 'ShiftRight' || e.location === 2 ? 'rshift' : 'lshift';
  if (e.key === 'Control') return code === 'ControlRight' || e.location === 2 ? 'rctrl' : 'lctrl';
  if (e.key === 'Alt' || e.key === 'AltGraph') return code === 'AltRight' || e.location === 2 ? 'ralt' : 'lalt';
  if (e.key === 'Meta' || e.key === 'OS') return code === 'MetaRight' || e.location === 2 ? 'rgui' : 'lgui';
  if (KEYMAP[e.key]) return KEYMAP[e.key];
  if (/^F\d{1,2}$/.test(e.key)) return e.key.toLowerCase();
  if (e.key.length === 1) return e.key.toLowerCase();
  return loveScancode(e) || 'unknown';
}
export function loveScancode(e: { code: string; key: string }): string {
  const c = e.code || '';
  if (/^Key[A-Z]$/.test(c)) return c.slice(3).toLowerCase();
  if (/^Digit\d$/.test(c)) return c.slice(5);
  if (/^Numpad\d$/.test(c)) return 'kp' + c.slice(6);
  if (/^F\d{1,2}$/.test(c)) return c.toLowerCase();
  if (CODEMAP[c]) return CODEMAP[c];
  if (!c && e.key) return loveKey({ key: e.key, code: 'x' });
  return 'unknown';
}

const PAD_BUTTONS = ['a', 'b', 'x', 'y', 'leftshoulder', 'rightshoulder', '', '', 'back', 'start', 'leftstick', 'rightstick', 'dpup', 'dpdown', 'dpleft', 'dpright', 'guide'];
const PAD_AXES = ['leftx', 'lefty', 'rightx', 'righty'];

export interface Touch { id: number; x: number; y: number; pressure: number }

export class Input {
  queue: unknown[][] = [];
  keys = new Set<string>();
  scancodes = new Set<string>();
  mouse = { x: 0, y: 0, buttons: new Set<number>(), visible: true, relative: false };
  touches = new Map<number, Touch>();
  keyRepeat = false;
  textInput = true;
  focus = true;
  private primaryTouch: number | null = null;
  private lastClick = { t: 0, b: 0, n: 0, x: 0, y: 0 };
  private pads = new Map<number, { buttons: boolean[]; axes: number[]; name: string }>();
  private off: (() => void)[] = [];
  onGesture: () => void = () => {};

  constructor(private canvas: HTMLCanvasElement) {}

  private toGame(clientX: number, clientY: number): [number, number] {
    const r = this.canvas.getBoundingClientRect();
    const x = (clientX - r.left) * (this.canvas.width / (r.width || 1));
    const y = (clientY - r.top) * (this.canvas.height / (r.height || 1));
    return [x, y];
  }

  attach() {
    const on = <K extends keyof WindowEventMap>(t: EventTarget, type: K | string, fn: (e: any) => void, opts?: AddEventListenerOptions) => {
      t.addEventListener(type, fn, opts);
      this.off.push(() => t.removeEventListener(type, fn, opts));
    };
    on(window, 'keydown', (e: KeyboardEvent) => {
      this.onGesture();
      const key = loveKey(e), sc = loveScancode(e);
      if (e.repeat && !this.keyRepeat) { this.textFor(e); return; }
      this.keys.add(key); this.scancodes.add(sc);
      this.queue.push(['keypressed', key, sc, e.repeat]);
      this.textFor(e);
      if (['space', 'up', 'down', 'left', 'right', 'tab', 'backspace'].includes(key)) e.preventDefault();
    });
    on(window, 'keyup', (e: KeyboardEvent) => {
      const key = loveKey(e), sc = loveScancode(e);
      this.keys.delete(key); this.scancodes.delete(sc);
      this.queue.push(['keyreleased', key, sc]);
    });
    on(window, 'blur', () => {
      for (const k of this.keys) this.queue.push(['keyreleased', k, k]);
      this.keys.clear(); this.scancodes.clear();
      this.focus = false;
      this.queue.push(['focus', false]);
    });
    on(window, 'focus', () => { this.focus = true; this.queue.push(['focus', true]); });
    const c = this.canvas;
    on(c, 'pointerdown', (e: PointerEvent) => {
      this.onGesture();
      c.focus();
      const [x, y] = this.toGame(e.clientX, e.clientY);
      try { c.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        this.touches.set(e.pointerId, { id: e.pointerId, x, y, pressure: e.pressure || 1 });
        this.queue.push(['touchpressed', e.pointerId, x, y, 0, 0, e.pressure || 1]);
        if (this.primaryTouch == null) {
          this.primaryTouch = e.pointerId;
          this.mouseMove(x, y, true);
          this.mouseDown(1, x, y, true);
        }
        e.preventDefault();
        return;
      }
      this.mouseMove(x, y, false);
      this.mouseDown(e.button === 1 ? 3 : e.button === 2 ? 2 : e.button + 1, x, y, false);
    });
    on(c, 'pointermove', (e: PointerEvent) => {
      const [x, y] = this.toGame(e.clientX, e.clientY);
      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        const t = this.touches.get(e.pointerId);
        if (!t) return;
        const dx = x - t.x, dy = y - t.y;
        t.x = x; t.y = y; t.pressure = e.pressure || 1;
        this.queue.push(['touchmoved', e.pointerId, x, y, dx, dy, t.pressure]);
        if (this.primaryTouch === e.pointerId) this.mouseMove(x, y, true);
        return;
      }
      this.mouseMove(x, y, false);
    });
    const up = (e: PointerEvent) => {
      const [x, y] = this.toGame(e.clientX, e.clientY);
      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        const t = this.touches.get(e.pointerId);
        if (!t) return;
        this.touches.delete(e.pointerId);
        this.queue.push(['touchreleased', e.pointerId, x, y, x - t.x, y - t.y, e.pressure || 0]);
        if (this.primaryTouch === e.pointerId) { this.mouseUp(1, x, y, true); this.primaryTouch = null; }
        return;
      }
      this.mouseUp(e.button === 1 ? 3 : e.button === 2 ? 2 : e.button + 1, x, y, false);
    };
    on(c, 'pointerup', up);
    on(c, 'pointercancel', up);
    on(c, 'contextmenu', (e: Event) => e.preventDefault());
    on(c, 'wheel', (e: WheelEvent) => {
      const s = e.deltaMode === 1 ? 1 : 1 / 100;
      this.queue.push(['wheelmoved', -e.deltaX * s, -e.deltaY * s]);
      e.preventDefault();
    }, { passive: false });
    on(window, 'gamepadconnected', (e: GamepadEvent) => this.queue.push(['joystickadded', e.gamepad.index + 1]));
    on(window, 'gamepaddisconnected', (e: GamepadEvent) => { this.pads.delete(e.gamepad.index); this.queue.push(['joystickremoved', e.gamepad.index + 1]); });
  }

  private textFor(e: KeyboardEvent) {
    if (this.textInput && e.key.length === 1 && !e.ctrlKey && !e.metaKey) this.queue.push(['textinput', e.key]);
  }

  private mouseMove(x: number, y: number, istouch: boolean) {
    const dx = x - this.mouse.x, dy = y - this.mouse.y;
    this.mouse.x = x; this.mouse.y = y;
    if (dx || dy) this.queue.push(['mousemoved', x, y, dx, dy, istouch]);
  }
  private mouseDown(b: number, x: number, y: number, istouch: boolean) {
    this.mouse.buttons.add(b);
    const now = performance.now();
    const lc = this.lastClick;
    lc.n = now - lc.t < 400 && lc.b === b && Math.hypot(x - lc.x, y - lc.y) < 8 ? lc.n + 1 : 1;
    lc.t = now; lc.b = b; lc.x = x; lc.y = y;
    this.queue.push(['mousepressed', x, y, b, istouch, lc.n]);
  }
  private mouseUp(b: number, x: number, y: number, istouch: boolean) {
    this.mouse.buttons.delete(b);
    this.queue.push(['mousereleased', x, y, b, istouch, this.lastClick.n]);
  }

  /** gamepad polling (called once per frame before pump) */
  pollPads() {
    const list = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of list) {
      if (!gp) continue;
      let st = this.pads.get(gp.index);
      if (!st) { st = { buttons: [], axes: [], name: gp.id }; this.pads.set(gp.index, st); }
      const jid = gp.index + 1;
      gp.buttons.forEach((b, i) => {
        const down = b.pressed;
        if (down !== !!st!.buttons[i]) {
          st!.buttons[i] = down;
          this.queue.push([down ? 'joystickpressed' : 'joystickreleased', jid, i + 1]);
          const name = gp.mapping === 'standard' ? PAD_BUTTONS[i] : '';
          if (name) this.queue.push([down ? 'gamepadpressed' : 'gamepadreleased', jid, name]);
        }
      });
      const axes = [...gp.axes];
      if (gp.mapping === 'standard') axes.push(gp.buttons[6]?.value ?? 0, gp.buttons[7]?.value ?? 0);
      axes.forEach((v, i) => {
        if (Math.abs(v - (st!.axes[i] ?? 0)) > 0.01) {
          st!.axes[i] = v;
          this.queue.push(['joystickaxis', jid, i + 1, v]);
          const name = gp.mapping === 'standard' ? (PAD_AXES[i] ?? (i === 4 ? 'triggerleft' : i === 5 ? 'triggerright' : '')) : '';
          if (name) this.queue.push(['gamepadaxis', jid, name, v]);
        }
      });
    }
  }

  gamepad(jid: number): Gamepad | null {
    const list = navigator.getGamepads ? navigator.getGamepads() : [];
    return list[jid - 1] ?? null;
  }
  joysticks(): number[] {
    const list = navigator.getGamepads ? navigator.getGamepads() : [];
    const out: number[] = [];
    for (const g of list) if (g) out.push(g.index + 1);
    return out;
  }
  gamepadDown(jid: number, names: string[]): boolean {
    const g = this.gamepad(jid);
    if (!g) return false;
    return names.some((n) => { const i = PAD_BUTTONS.indexOf(n); return i >= 0 && !!g.buttons[i]?.pressed; });
  }
  gamepadAxis(jid: number, name: string): number {
    const g = this.gamepad(jid);
    if (!g) return 0;
    const i = PAD_AXES.indexOf(name);
    if (i >= 0) return g.axes[i] ?? 0;
    if (name === 'triggerleft') return g.buttons[6]?.value ?? 0;
    if (name === 'triggerright') return g.buttons[7]?.value ?? 0;
    return 0;
  }

  takeEvents(): unknown[][] { const q = this.queue; this.queue = []; return q; }

  detach() { for (const f of this.off) f(); this.off = []; }
}

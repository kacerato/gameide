import { settings } from '../core/settings';
import { events } from '../core/events';
import { project } from '../core/project';
import { h, icon } from './dom';
import tokens from './tokens.json';

const root = document.documentElement;
const light = () => settings.get('ui.theme') === 'light';
const prefs = window.matchMedia('(prefers-reduced-motion: reduce)');

function luminance(rgb: number[]) {
  const v = rgb.map(c => c / 255).map(c => c <= 0.04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
  return .2126 * v[0] + .7152 * v[1] + .0722 * v[2];
}
const rgb = (hex: string) => hex.slice(1).match(/../g)!.map(c => parseInt(c, 16));
const ratio = (a: number, b: number) => (Math.max(a,b) + .05) / (Math.min(a,b) + .05);

export function accent(element: HTMLElement, raw?: string) {
  const colors = light() ? tokens.light : tokens.dark;
  const hex = raw?.replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3');
  const base = rgb(hex && /^#[\da-f]{6}$/i.test(hex) ? hex : colors.brand);
  const bg = luminance(rgb(colors.raised));
  let result = base;
  for (let n = 1; n <= 100 && ratio(luminance(result), bg) < 4.5; n++) {
    result = base.map(c => Math.round(c + ((light() ? 0 : 255) - c) * n / 100));
  }
  const on = ratio(luminance(result), luminance(rgb('#0e1624'))) >= 4.5 ? '#0e1624' : '#ffffff';
  element.style.setProperty('--fw', '#' + result.map(c => c.toString(16).padStart(2,'0')).join(''));
  element.style.setProperty('--on-fw', on);
}

function apply() {
  const colors = light() ? tokens.light : tokens.dark;
  root.dataset.theme = light() ? 'light' : 'dark';
  root.style.colorScheme = root.dataset.theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', colors.ink);
  for (const [k,v] of Object.entries(colors)) root.style.setProperty('--' + k, v);
  root.style.setProperty('--ligatures', settings.get('editor.ligatures') ? 'normal' : 'none');
  accent(root, project.framework?.color);
  document.querySelectorAll<HTMLElement>('[data-accent]').forEach(el => accent(el, el.dataset.accent));
  document.querySelectorAll('.theme-toggle').forEach(el => {
    el.setAttribute('title', light() ? 'Usar tema escuro' : 'Usar tema claro');
    el.replaceChildren(icon(light() ? 'moon' : 'sun'));
  });
}

export function initTheme() {
  const { bars, motion, touch, radius, typography } = tokens;
  for (const [k,v] of Object.entries({tb: bars.top, nav: bars.nav, tab: bars.tab, key: bars.accessory, touch, r: radius.control, sheet: radius.sheet}))
    root.style.setProperty('--' + k, v + 'px');
  for (const [k,v] of Object.entries(motion)) root.style.setProperty(k === 'sheet' ? '--sheet-time' : '--' + k, typeof v === 'number' ? v + 'ms' : v);
  root.style.setProperty('--overlay-shadow', tokens.shadow.overlay);
  root.style.setProperty('--ui', '"' + typography.ui.family + '", system-ui, sans-serif');
  root.style.setProperty('--mono', '"' + typography.code.family + '", monospace');
  apply();
  events.on('settings:changed', ({ key }: {key:string}) => { if (key === 'ui.theme' || key === 'editor.ligatures') apply(); });
  for (const name of ['project:opened','project:closed','project:manifest']) events.on(name, apply);
}

export function themeToggle() {
  return h('button', { class: 'tb-btn theme-toggle', title: light() ? 'Usar tema escuro' : 'Usar tema claro',
    onclick: () => settings.set('ui.theme', light() ? 'dark' : 'light') }, icon(light() ? 'moon' : 'sun'));
}
export function feedback() {
  if (!prefs.matches && settings.get('ui.haptics', true)) navigator.vibrate?.(12);
}

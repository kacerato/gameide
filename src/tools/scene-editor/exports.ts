import type { SceneObject } from '../../core/types';
import { h, icon } from '../../ui/dom';
import type { SceneEditor } from './editor';
import { joinColor, splitColor } from './model';
import { btn, type Fields, row, section } from './ui';

type Kind = 'number' | 'boolean' | 'asset' | 'color' | 'enum' | 'string';
export interface ExportField {
  key: string; kind: Kind; value: string | number | boolean;
  min?: number; max?: number; step?: number; options?: string[];
}

const kinds: Record<string, Kind> = {
  number: 'number', int: 'number', float: 'number', double: 'number', decimal: 'number',
  boolean: 'boolean', bool: 'boolean', color: 'color', asset: 'asset', string: 'string', enum: 'enum',
};
const unquote = (s: string) => s.trim().replace(/^["']|["']$/g, '');
function numeric(s?: string) {
  if (s === undefined || s.trim() === '') return;
  const n = Number(s.replace(/[fFdDmM]$/, ''));
  return Number.isFinite(n) ? n : undefined;
}

// Parse declarations as text. Scripts must never execute inside the editor.
export function parseExports(source: string): ExportField[] {
  const fields = new Map<string, ExportField>();
  const enums = new Map<string, string[]>();
  for (const [, name, body] of source.matchAll(/\benum\s+(\w+)\s*\{([^}]*)\}/g)) {
    enums.set(name, body.split(',').map(v => v.trim().split(/\s*=/)[0]).filter(Boolean));
  }
  const push = (key: string, type: string, opts: string, value?: string) => {
    if (!/^[A-Za-z_]\w*$/.test(key) || key in Object.prototype) return;
    const hint = /\b(color|asset|enum)\b/i.exec(opts)?.[1];
    const kind = enums.has(type) ? 'enum' : kinds[(hint ?? type).toLowerCase()];
    if (!kind) return;
    const named = (k: string) => new RegExp('\\b' + k + '\\s*[:=]\\s*("[^"]*"|[^,\\s)]+)', 'i').exec(opts)?.[1];
    const raw = unquote(value ?? named('default') ?? '');
    if (kind === 'number') {
      const pair = /(?:Range\s*\(|\[|^)\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)/i.exec(opts);
      const min = numeric(named('min') ?? pair?.[1]), max = numeric(named('max') ?? pair?.[2]);
      if (min != null && max != null && min > max) return;
      const step = numeric(named('step')) ?? (type === 'int' ? 1 : .1);
      fields.set(key, { key, kind, value: Math.max(min ?? -Infinity, Math.min(max ?? Infinity, numeric(raw) ?? 0)),
        min, max, step: step > 0 ? step : 1 });
    } else if (kind === 'enum') {
      const choices = named('options') ?? /(?:enum)?\s*[\[(]([^\])]+)[\])]/i.exec(opts)?.[1] ?? opts;
      const options = enums.get(type) ?? unquote(choices).split(/[|,]/).map(unquote).filter(Boolean);
      if (!options.length) return;
      const selected = raw.split('.').at(-1)!;
      fields.set(key, { key, kind, options, value: options.includes(selected) ? selected : options[0] });
    } else {
      fields.set(key, { key, kind, value: kind === 'boolean' ? raw.toLowerCase() === 'true' : kind === 'color' && !raw ? '#ffffff' : raw });
    }
  };
  for (const line of source.split(/\r?\n/)) {
    const match = /^\s*---\s*@export\s+(\w+)\s*:?\s+(\w+)(.*)$/.exec(line);
    if (!match) continue;
    const [, a, b, tail] = match;
    const [key, type] = Object.hasOwn(kinds, a.toLowerCase()) ? [b, a] : [a, b];
    const value = /^\s*(?:=\s*)?("[^"]*"|'[^']*'|[^,=\s[(]+)(?=\s|$)/.exec(tail)?.[1];
    push(key, type, tail, value);
  }
  for (const match of source.matchAll(/(?:^|\n)\s*(?:\/\/\s*)?\[Export(?:Attribute)?(?:\(([^)\n]*)\))?\]\s*(?:\[(Range\([^)]+\))\]\s*)?(?:(?:public|private|internal|protected|readonly|static)\s+)*(\w+)\s+(\w+)\s*(?:\{[^}]*\}\s*)?(?:=\s*([^;\n]+))?/gi)) {
    const [, opts, range, type, key, value] = match;
    push(key, type, (opts ?? '') + ' ' + (range ?? ''), value);
  }
  return [...fields.values()];
}

export function exportedSection(ed: SceneEditor, o: SceneObject, f: Fields, fields: ExportField[] | null | undefined) {
  const title = o.script!.split('/').at(-1)!;
  const group = (content: HTMLElement[]) => section(title, true, ...content);
  if (!fields) return group([h('small', { class: fields === null ? 'err' : 'muted' }, fields === null ? 'Não foi possível ler o script.' : 'Lendo propriedades…')]);
  if (!fields.length) return group([h('p', { class: 'se-note' }, 'Para expor um campo, declare no script'),
    h('code', { class: 'se-code' }, o.script!.endsWith('.cs') ? '[Export(Min=0, Max=500)] public float Velocidade = 120;' : '---@export velocidade number 120 min=0 max=500')]);
  const list = fields.map(field => {
    const key = field.key;
    const get = () => o.props[key] ?? field.value;
    const set = (v: string | number | boolean) => { o.props[key] = v; };
    switch (field.kind) {
      case 'boolean': return f.check(key, () => !!get(), set);
      case 'number': return f.num(key, () => Number(get()), set, field);
      case 'color': return f.color(key, () => splitColor(String(get())), (hex, alpha) => set(joinColor(hex, alpha)));
      case 'enum': return f.select(key, field.options!.map(value => ({ value, label: value })), () => String(get()), set, 'values');
      case 'asset': return row(h('span', { class: 'se-lab' }, key),
        btn(String(get()) || 'Escolher arquivo', async () => {
          const file = await ed.pickAsset(/^(?!gameide\.json$|\.git)/, 'Arquivo de ' + key);
          if (file != null) ed.store.edit(() => set(file), 'structure');
        }, 'Escolher arquivo de ' + key, 'se-value', 'folder'));
      default: return f.text(key, () => String(get()), set);
    }
  });
  const el = group(list);
  el.classList.add('se-export');
  el.querySelector('summary')!.append(icon('export-field'));
  return el;
}

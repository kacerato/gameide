/** Resolução básica de conflitos: escolhe "nosso", "deles" ou "ambos" para cada bloco. */
import { h } from '../../ui/dom';

export type Segment = { kind: 'text'; text: string } | { kind: 'conflict'; ours: string; theirs: string; oursLabel: string; theirsLabel: string; choice?: 'ours' | 'theirs' | 'both' };

export function parseConflicts(text: string): Segment[] {
  const lines = text.split('\n');
  const out: Segment[] = [];
  let buf: string[] = [];
  let i = 0;
  const flush = () => { if (buf.length) out.push({ kind: 'text', text: buf.join('\n') }); buf = []; };
  while (i < lines.length) {
    const l = lines[i];
    if (l.startsWith('<<<<<<<')) {
      const oursLabel = l.slice(7).trim();
      const ours: string[] = [], theirs: string[] = [];
      let j = i + 1;
      while (j < lines.length && !lines[j].startsWith('=======')) {
        if (!lines[j].startsWith('|||||||')) ours.push(lines[j]);
        else { while (j < lines.length && !lines[j].startsWith('=======')) j++; break; } // ignora base diff3
        j++;
      }
      j++;
      while (j < lines.length && !lines[j].startsWith('>>>>>>>')) theirs.push(lines[j++]);
      if (j >= lines.length) { buf.push(l); i++; continue; } // marcador quebrado: trata como texto
      flush();
      out.push({ kind: 'conflict', ours: ours.join('\n'), theirs: theirs.join('\n'), oursLabel, theirsLabel: lines[j].slice(7).trim() });
      i = j + 1;
      continue;
    }
    buf.push(l);
    i++;
  }
  flush();
  return out;
}

export function joinSegments(segs: Segment[]): string {
  return segs.map((s) => {
    if (s.kind === 'text') return s.text;
    if (s.choice === 'ours') return s.ours;
    if (s.choice === 'theirs') return s.theirs;
    if (s.choice === 'both') return [s.ours, s.theirs].filter(Boolean).join('\n');
    return `<<<<<<< ${s.oursLabel}\n${s.ours}\n=======\n${s.theirs}\n>>>>>>> ${s.theirsLabel}`;
  }).join('\n');
}

/** UI do resolvedor; onDone recebe o texto final (sem marcadores) */
export function conflictResolver(text: string, onSave: (text: string) => void, onOpenEditor: () => void): HTMLElement {
  const segs = parseConflicts(text);
  const conflicts = segs.filter((s): s is Extract<Segment, { kind: 'conflict' }> => s.kind === 'conflict');
  const el = h('div', { class: 'gc' });
  const render = () => {
    const pending = conflicts.filter((c) => !c.choice).length;
    el.replaceChildren(
      h('p', { class: 'muted' }, conflicts.length ? `${conflicts.length} conflito(s), ${pending} pendente(s).` : 'Nenhum marcador de conflito encontrado.'),
      ...conflicts.map((c, n) => h('div', { class: 'card gc-block' + (c.choice ? ' done' : '') },
        h('b', null, `Conflito ${n + 1}`, c.choice ? `: ${({ ours: 'nosso', theirs: 'deles', both: 'ambos' })[c.choice]}` : ''),
        h('div', { class: 'gc-side ours' }, h('small', null, 'Nosso (', c.oursLabel || 'HEAD', ')'), h('pre', null, c.ours || '(vazio)')),
        h('div', { class: 'gc-side theirs' }, h('small', null, 'Deles (', c.theirsLabel || 'remoto', ')'), h('pre', null, c.theirs || '(vazio)')),
        h('div', { class: 'row gap' },
          ...(['ours', 'theirs', 'both'] as const).map((k) => h('button', { class: 'btn small' + (c.choice === k ? ' primary' : ''), onclick: () => { c.choice = k; render(); } },
            ({ ours: 'Usar nosso', theirs: 'Usar deles', both: 'Manter ambos' })[k]))))),
      h('div', { class: 'row gap' },
        h('button', { class: 'btn', onclick: onOpenEditor }, 'Editar à mão'),
        h('button', { class: 'btn primary', disabled: pending > 0, onclick: () => onSave(joinSegments(segs)) }, 'Salvar e marcar resolvido')),
    );
  };
  render();
  return el;
}

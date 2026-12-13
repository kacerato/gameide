/** Diff de linhas (Myers O(ND)) e renderização unificada / lado a lado. */
import { h } from '../../ui/dom';

export type DiffOp = { kind: 'eq' | 'del' | 'add'; a?: number; b?: number; text: string };

function splitLines(s: string): string[] {
  if (!s) return [];
  const lines = s.split(/\r?\n/);
  if (lines[lines.length - 1] === '') lines.pop();
  return lines;
}

/** Diferença linha a linha entre a e b. */
export function diffLines(aText: string, bText: string): DiffOp[] {
  const a = splitLines(aText), b = splitLines(bText);
  // corta prefixo/sufixo iguais (rápido e reduz a área do Myers)
  let pre = 0;
  while (pre < a.length && pre < b.length && a[pre] === b[pre]) pre++;
  let suf = 0;
  while (suf < a.length - pre && suf < b.length - pre && a[a.length - 1 - suf] === b[b.length - 1 - suf]) suf++;
  const A = a.slice(pre, a.length - suf), B = b.slice(pre, b.length - suf);
  const mid = myers(A, B, pre);
  const out: DiffOp[] = [];
  for (let i = 0; i < pre; i++) out.push({ kind: 'eq', a: i, b: i, text: a[i] });
  out.push(...mid);
  for (let i = 0; i < suf; i++) {
    const ai = a.length - suf + i, bi = b.length - suf + i;
    out.push({ kind: 'eq', a: ai, b: bi, text: a[ai] });
  }
  return out;
}

function myers(a: string[], b: string[], off: number): DiffOp[] {
  const n = a.length, m = b.length;
  if (!n) return b.map((t, j) => ({ kind: 'add', b: off + j, text: t }));
  if (!m) return a.map((t, i) => ({ kind: 'del', a: off + i, text: t }));
  const max = n + m;
  // arquivos gigantes: diff grosseiro (tudo removido / tudo adicionado)
  if (n * m > 25_000_000) return [...a.map((t, i) => ({ kind: 'del' as const, a: off + i, text: t })), ...b.map((t, j) => ({ kind: 'add' as const, b: off + j, text: t }))];
  const v = new Int32Array(2 * max + 2);
  const trace: Int32Array[] = [];
  outer: for (let d = 0; d <= max; d++) {
    trace.push(v.slice());
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[k - 1 + max] < v[k + 1 + max]) ? v[k + 1 + max] : v[k - 1 + max] + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) { x++; y++; }
      v[k + max] = x;
      if (x >= n && y >= m) { trace.push(v.slice()); break outer; }
    }
  }
  // backtrack
  const ops: DiffOp[] = [];
  let x = n, y = m;
  for (let d = trace.length - 2; d >= 0 && (x > 0 || y > 0); d--) {
    const vv = trace[d];
    const k = x - y;
    const prevK = k === -d || (k !== d && vv[k - 1 + max] < vv[k + 1 + max]) ? k + 1 : k - 1;
    const prevX = vv[prevK + max];
    const prevY = prevX - prevK;
    while (x > prevX && y > prevY) { x--; y--; ops.push({ kind: 'eq', a: off + x, b: off + y, text: a[x] }); }
    if (d > 0) {
      if (x === prevX) { y--; ops.push({ kind: 'add', b: off + y, text: b[y] }); }
      else { x--; ops.push({ kind: 'del', a: off + x, text: a[x] }); }
    }
  }
  while (x > 0 && y > 0) { x--; y--; ops.push({ kind: 'eq', a: off + x, b: off + y, text: a[x] }); }
  return ops.reverse();
}

export interface Hunk { aStart: number; bStart: number; ops: DiffOp[] }

/** agrupa em blocos com `context` linhas de contexto */
export function hunks(ops: DiffOp[], context = 3): Hunk[] {
  const ranges: [number, number][] = [];
  ops.forEach((o, i) => {
    if (o.kind === 'eq') return;
    const s = Math.max(0, i - context), e = Math.min(ops.length, i + context + 1);
    const last = ranges[ranges.length - 1];
    if (last && s <= last[1]) last[1] = Math.max(last[1], e); else ranges.push([s, e]);
  });
  return ranges.map(([s, e]) => {
    const slice = ops.slice(s, e);
    return { aStart: slice.find((o) => o.a != null)?.a ?? 0, bStart: slice.find((o) => o.b != null)?.b ?? 0, ops: slice };
  });
}

export function diffStats(ops: DiffOp[]): { add: number; del: number } {
  let add = 0, del = 0;
  for (const o of ops) { if (o.kind === 'add') add++; else if (o.kind === 'del') del++; }
  return { add, del };
}

export function isBinary(data: Uint8Array | null): boolean {
  if (!data) return false;
  const n = Math.min(data.length, 8000);
  for (let i = 0; i < n; i++) if (data[i] === 0) return true;
  return false;
}

const IMG = /\.(png|jpe?g|gif|webp|bmp|svg)$/i;

/** Renderiza a diferença entre duas versões de um arquivo. */
export function renderDiff(path: string, a: Uint8Array | null, b: Uint8Array | null, mode: 'unified' | 'split'): HTMLElement {
  if (isBinary(a) || isBinary(b) || IMG.test(path)) {
    if (IMG.test(path)) {
      const img = (d: Uint8Array | null, label: string) => h('figure', { class: 'gd-img' },
        d ? h('img', { src: URL.createObjectURL(new Blob([d as BlobPart])) }) : h('div', { class: 'muted' }, '(não existe)'),
        h('figcaption', null, label, d ? ` • ${d.length} bytes` : ''));
      return h('div', { class: 'gd-imgs' }, img(a, 'Antes'), img(b, 'Depois'));
    }
    return h('p', { class: 'muted' }, `Arquivo binário: ${a?.length ?? 0} → ${b?.length ?? 0} bytes`);
  }
  const dec = new TextDecoder();
  const ops = diffLines(a ? dec.decode(a) : '', b ? dec.decode(b) : '');
  const hs = hunks(ops);
  if (!hs.length) return h('p', { class: 'muted' }, 'Sem diferenças de conteúdo (talvez só permissões ou fim de linha).');
  const num = (n?: number) => (n == null ? '' : String(n + 1));
  if (mode === 'unified') {
    return h('div', { class: 'gd gd-unified' }, ...hs.map((hk) => h('div', { class: 'gd-hunk' },
      h('div', { class: 'gd-hh' }, `@@ -${hk.aStart + 1} +${hk.bStart + 1} @@`),
      ...hk.ops.map((o) => h('div', { class: `gd-line ${o.kind}` },
        h('span', { class: 'gd-n' }, num(o.a)), h('span', { class: 'gd-n' }, num(o.b)),
        h('span', { class: 'gd-t' }, (o.kind === 'add' ? '+' : o.kind === 'del' ? '-' : ' ') + o.text))))));
  }
  // lado a lado: emparelha blocos de remoção/adição
  return h('div', { class: 'gd gd-split' }, ...hs.map((hk) => {
    const rows: HTMLElement[] = [];
    let i = 0;
    while (i < hk.ops.length) {
      const o = hk.ops[i];
      if (o.kind === 'eq') { rows.push(splitRow(o, o)); i++; continue; }
      const dels: DiffOp[] = [], adds: DiffOp[] = [];
      while (i < hk.ops.length && hk.ops[i].kind === 'del') dels.push(hk.ops[i++]);
      while (i < hk.ops.length && hk.ops[i].kind === 'add') adds.push(hk.ops[i++]);
      for (let k = 0; k < Math.max(dels.length, adds.length); k++) rows.push(splitRow(dels[k], adds[k]));
    }
    return h('div', { class: 'gd-hunk' }, h('div', { class: 'gd-hh' }, `@@ -${hk.aStart + 1} +${hk.bStart + 1} @@`), ...rows);
  }));
}

function splitRow(l?: DiffOp, r?: DiffOp): HTMLElement {
  const cell = (o: DiffOp | undefined, side: 'a' | 'b') => h('div', { class: `gd-cell ${o ? o.kind : 'empty'}` },
    h('span', { class: 'gd-n' }, o ? String((side === 'a' ? o.a : o.b)! + 1) : ''), h('span', { class: 'gd-t' }, o?.text ?? ''));
  return h('div', { class: 'gd-row' }, cell(l, 'a'), cell(r, 'b'));
}

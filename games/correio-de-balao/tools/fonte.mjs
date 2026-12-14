// Fonte bitmap original do Correio de Balão ("Carimbo 7"), CC0.
// Grade de 11 linhas: 0-1 acento de maiúscula, 2-8 maiúsculas/dígitos, 4-8 altura-x, 9-10 descendentes.
// Gera assets/fonte.png (só o miolo, branco, para tingir) e assets/fonte_contorno.png (miolo branco +
// contorno de tinta) e assets/fonte.lua (métricas por caractere UTF-8).
import { Pixels } from './px.mjs';
import { writeFileSync } from 'node:fs';

const G = {}; // char -> { top, rows }
const def = (ch, top, rows) => { G[ch] = { top, rows: rows.trim().split(/\s+/) }; };

// ---------------------------------------------------------------- maiúsculas
def('A', 2, '.###. #...# #...# ##### #...# #...# #...#');
def('B', 2, '####. #...# #...# ####. #...# #...# ####.');
def('C', 2, '.###. #...# #.... #.... #.... #...# .###.');
def('D', 2, '####. #...# #...# #...# #...# #...# ####.');
def('E', 2, '##### #.... #.... ####. #.... #.... #####');
def('F', 2, '##### #.... #.... ####. #.... #.... #....');
def('G', 2, '.###. #...# #.... #.### #...# #...# .####');
def('H', 2, '#...# #...# #...# ##### #...# #...# #...#');
def('I', 2, '### .#. .#. .#. .#. .#. ###');
def('J', 2, '..### ...#. ...#. ...#. #..#. #..#. .##..');
def('K', 2, '#...# #..#. #.#.. ##... #.#.. #..#. #...#');
def('L', 2, '#.... #.... #.... #.... #.... #.... #####');
def('M', 2, '#...# ##.## #.#.# #.#.# #...# #...# #...#');
def('N', 2, '#...# ##..# #.#.# #..## #...# #...# #...#');
def('O', 2, '.###. #...# #...# #...# #...# #...# .###.');
def('P', 2, '####. #...# #...# ####. #.... #.... #....');
def('Q', 2, '.###. #...# #...# #...# #.#.# #..#. .##.#');
def('R', 2, '####. #...# #...# ####. #.#.. #..#. #...#');
def('S', 2, '.#### #.... #.... .###. ....# ....# ####.');
def('T', 2, '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..');
def('U', 2, '#...# #...# #...# #...# #...# #...# .###.');
def('V', 2, '#...# #...# #...# #...# #...# .#.#. ..#..');
def('W', 2, '#...# #...# #...# #.#.# #.#.# ##.## #...#');
def('X', 2, '#...# #...# .#.#. ..#.. .#.#. #...# #...#');
def('Y', 2, '#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..');
def('Z', 2, '##### ....# ...#. ..#.. .#... #.... #####');
// ---------------------------------------------------------------- minúsculas
def('a', 4, '.###. ....# .#### #...# .####');
def('b', 2, '#.... #.... ####. #...# #...# #...# ####.');
def('c', 4, '.### #... #... #... .###');
def('d', 2, '....# ....# .#### #...# #...# #...# .####');
def('e', 4, '.###. #...# ##### #.... .###.');
def('f', 2, '..## .#.. #### .#.. .#.. .#.. .#..');
def('g', 4, '.#### #...# #...# #...# .#### ....# .###.');
def('h', 2, '#.... #.... ####. #...# #...# #...# #...#');
def('i', 2, '# . # # # # #');
def('j', 2, '..# ... ..# ..# ..# ..# ..# ..# ##.');
def('k', 2, '#... #... #..# #.#. ##.. #.#. #..#');
def('l', 2, '#. #. #. #. #. #. .#');
def('m', 4, '##.#. #.#.# #.#.# #.#.# #.#.#');
def('n', 4, '####. #...# #...# #...# #...#');
def('o', 4, '.###. #...# #...# #...# .###.');
def('p', 4, '####. #...# #...# #...# ####. #.... #....');
def('q', 4, '.#### #...# #...# #...# .#### ....# ....#');
def('r', 4, '#.## ##.. #... #... #...');
def('s', 4, '.#### #.... .###. ....# ####.');
def('t', 3, '.#.. #### .#.. .#.. .#.. ..##');
def('u', 4, '#...# #...# #...# #...# .####');
def('v', 4, '#...# #...# #...# .#.#. ..#..');
def('w', 4, '#...# #.#.# #.#.# #.#.# .#.#.');
def('x', 4, '#...# .#.#. ..#.. .#.#. #...#');
def('y', 4, '#...# #...# #...# #...# .#### ....# .###.');
def('z', 4, '##### ...#. ..#.. .#... #####');
// ---------------------------------------------------------------- dígitos
def('0', 2, '.###. #...# #..## #.#.# ##..# #...# .###.');
def('1', 2, '.#. ##. .#. .#. .#. .#. ###');
def('2', 2, '.###. #...# ....# ...#. ..#.. .#... #####');
def('3', 2, '####. ....# ....# .###. ....# ....# ####.');
def('4', 2, '...#. ..##. .#.#. #..#. ##### ...#. ...#.');
def('5', 2, '##### #.... ####. ....# ....# #...# .###.');
def('6', 2, '.###. #.... #.... ####. #...# #...# .###.');
def('7', 2, '##### ....# ...#. ..#.. ..#.. ..#.. ..#..');
def('8', 2, '.###. #...# #...# .###. #...# #...# .###.');
def('9', 2, '.###. #...# #...# .#### ....# ....# .###.');
// ---------------------------------------------------------------- pontuação
def('.', 8, '#');
def(',', 8, '.# #.');
def(':', 5, '# . . #');
def(';', 5, '.# .. .. .# #.');
def('!', 2, '# # # # # . #');
def('?', 2, '.###. #...# ....# ...#. ..#.. ..... ..#..');
def('-', 5, '###');
def('+', 4, '.#. ### .#.');
def('=', 4, '#### .... ####');
def('/', 2, '..# ..# .#. .#. .#. #.. #..');
def('(', 2, '.# #. #. #. #. #. .#');
def(')', 2, '#. .# .# .# .# .# #.');
def('%', 2, '##..# ##.#. ...#. ..#.. .#... .#.## #..##');
def('×', 4, '#.# .#. #.#');
def('"', 2, '#.# #.#');
def("'", 2, '# #');
def('<', 3, '..# .#. #.. .#. ..#');
def('>', 3, '#.. .#. ..# .#. #..');
def('·', 5, '#');
def('…', 8, '#.#.#');
def('—', 5, '#####');
def('_', 8, '#####');
def('º', 2, '### #.# ###');
def('ª', 2, '### #.# ###');
def('→', 4, '...#. ....# ##### ....# ...#.');
def('#', 3, '.#.#. ##### .#.#. ##### .#.#.');
G[' '] = { top: 0, rows: ['...'] };

// ---------------------------------------------------------------- acentos (compostos)
const MARCAS = {
  agudo: ['..#', '.#.'], grave: ['#..', '.#.'], circ: ['.#.', '#.#'], til: ['.#.#', '#.#.'], trema: ['#.#'],
};
function acentuar(novo, base, marca) {
  const b = G[base], m = MARCAS[marca];
  const w = b.rows[0].length, mw = m[0].length;
  const top = base === base.toUpperCase() && base !== 'i' ? 0 : 2;
  const off = Math.max(0, Math.floor((w - mw) / 2));
  const W = Math.max(w, mw);
  const rows = [];
  // linhas do acento logo acima do topo da letra
  const linhasAcima = b.top - top;
  for (let j = 0; j < linhasAcima; j++) {
    const mr = m[j - (linhasAcima - m.length)] ?? '';
    let r = '.'.repeat(W).split('');
    [...mr].forEach((c, i) => { if (c === '#') r[off + i] = '#'; });
    rows.push(r.join(''));
  }
  for (const r of b.rows) rows.push(r.padEnd(W, '.'));
  G[novo] = { top, rows };
}
for (const [n, b, m] of [['á', 'a', 'agudo'], ['à', 'a', 'grave'], ['â', 'a', 'circ'], ['ã', 'a', 'til'], ['é', 'e', 'agudo'], ['ê', 'e', 'circ'],
  ['ó', 'o', 'agudo'], ['ô', 'o', 'circ'], ['õ', 'o', 'til'], ['ú', 'u', 'agudo'], ['ü', 'u', 'trema'],
  ['Á', 'A', 'agudo'], ['À', 'A', 'grave'], ['Â', 'A', 'circ'], ['Ã', 'A', 'til'], ['É', 'E', 'agudo'], ['Ê', 'E', 'circ'],
  ['Í', 'I', 'agudo'], ['Ó', 'O', 'agudo'], ['Ô', 'O', 'circ'], ['Õ', 'O', 'til'], ['Ú', 'U', 'agudo']]) acentuar(n, b, m);
G['í'] = { top: 2, rows: ['.#', '#.', '#.', '#.', '#.', '#.', '#.'] };
G['ç'] = { top: 4, rows: [...G['c'].rows, '..#.', '.##.'] };
G['Ç'] = { top: 2, rows: [...G['C'].rows, '..#..', '.##..'] };

// ---------------------------------------------------------------- folhas
const ALTURA = 11;
const chars = Object.keys(G);
function render(contorno) {
  const pad = contorno ? 1 : 0;
  const CH = ALTURA + pad * 2;
  const cols = 16;
  const cellW = 5 + pad * 2 + 1;
  const img = new Pixels(cols * cellW, Math.ceil(chars.length / cols) * (CH + 1));
  const meta = {};
  chars.forEach((ch, k) => {
    const g = G[ch];
    const w = Math.max(...g.rows.map((r) => r.length));
    const x0 = (k % cols) * cellW, y0 = Math.floor(k / cols) * (CH + 1);
    const cel = new Pixels(w + pad * 2, CH);
    if (ch !== ' ') g.rows.forEach((r, j) => [...r].forEach((c, i) => { if (c === '#') cel.set(pad + i, pad + g.top + j, 0xffffff); }));
    if (contorno) cel.outline(0x2b1d34, true);
    img.stamp(cel, x0, y0);
    meta[ch] = [x0, y0, w + pad * 2];
  });
  return { img, meta, CH };
}
const out = new URL('../assets/', import.meta.url);
const a = render(false), b = render(true);
a.img.save(new URL('fonte.png', out).pathname.replace(/^\/(\w:)/, '$1'));
b.img.save(new URL('fonte_contorno.png', out).pathname.replace(/^\/(\w:)/, '$1'));
const luaStr = (s) => '"' + [...Buffer.from(s, 'utf8')].map((c) => (c >= 32 && c < 127 && c !== 34 && c !== 92) ? String.fromCharCode(c) : '\\' + c).join('') + '"';
const linhas = (m) => chars.map((ch) => `\t\t[${luaStr(ch)}] = { ${m[ch].join(', ')} },`).join('\n');
writeFileSync(new URL('fonte.lua', out), `-- Gerado por tools/fonte.mjs (fonte bitmap "Carimbo 7", CC0). Não editar à mão.
-- glifo = { x, y, largura } na folha; altura fixa por folha.
return {
\tsimples = { imagem = "assets/fonte.png", altura = ${a.CH}, glifos = {
${linhas(a.meta)}
\t} },
\tcontorno = { imagem = "assets/fonte_contorno.png", altura = ${b.CH}, glifos = {
${linhas(b.meta)}
\t} },
}
`);
console.log(`fonte: ${chars.length} glifos`);

// Semente das salas de Coroa de Ferrugem: desenho em ASCII -> arquivos da IDE.
//   node games/coroa-de-ferrugem/tools/gerar-salas.mjs [--force] [sala03 ...]
// Gera rooms/<id>.tilemap.json (editor de tilemap: camadas "Fundo" e "Sólido") e
// rooms/<id>.scene.json (editor de cena: entidades com props.tipo). Depois de gerado,
// o lugar de editar é a IDE; sem --force este script NÃO sobrescreve salas existentes.
//
// Legenda (camada Sólido): # pedra  T pedra com topo  B tijolo  m pedra com ferrugem  I ferro
//   = plataforma de madeira (atravessável)  - plataforma de ferro  H escada  M espinhos  W espinhos no teto
//   % pedra rachada (só explosão/bala)  X caixa (martelo, explosão, bala)
// Fundo: w janela  t tocha  n estandarte  | corrente  r ferrugem  y viga  a arco  . sem parede (céu)
// Entidades: @ início  e entrada  p porco  b bombardeiro  C canhão p/ esquerda  c canhão p/ direita
//   v corvo  $ moeda  + coração  k chave  F bandeira  D porta  L porta trancada  E saída da ala
//   O barril de bombas  o bomba  ? placa
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'rooms');
const T = 16;

// propriedades por tile do editor de tilemap (solid/platform/ladder/spike) + as do jogo (breakable, ceiling)
const TILE_PROPS = {
  1: { solid: true }, 2: { solid: true }, 3: { solid: true }, 16: { solid: true }, 22: { solid: true }, 25: { solid: true },
  4: { platform: true }, 19: { platform: true }, 20: { platform: true }, 24: { platform: true },
  5: { ladder: true }, 18: { ladder: true, platform: true },
  6: { spike: true }, 17: { spike: true, ceiling: true },
  7: { solid: true, breakable: 'explosao' }, 8: { solid: true, breakable: 'martelo' },
};
// posição de cada sala no mapa do castelo (células de 1 "tela")
const MAPA = {
  sala01: [0, 1, 2, 1], sala02: [2, 1, 2, 1], sala03: [4, 1, 2, 1], sala04: [6, 0, 1, 2], sala05: [7, 0, 2, 1],
  sala06: [9, 0, 2, 1], sala07: [11, 0, 2, 1], sala08: [13, 0, 2, 1], sala09: [15, 0, 1, 3], sala10: [13, 2, 2, 1],
  sala11: [11, 2, 2, 1], sala12: [10, 1, 1, 2], sala13: [7, 1, 3, 1], sala14: [7, 2, 3, 1], sala15: [3, 2, 4, 1],
};

const SOLID = { '#': 1, T: 2, B: 3, '=': 4, H: 5, M: 6, '%': 7, X: 8, I: 16, W: 17, m: 22, '-': 24 };
const BG = { w: 11, t: 13, n: 14, '|': 12, r: 15, y: 21, a: 23 };

const salas = {
  sala01: {
    nome: 'PORTÃO DOS FUNDOS',
    fala: 'MEU CASTELO... TOMADO POR PORCOS. VOU RETOMÁ-LO SALA POR SALA.',
    mapa: [
      '##################################',
      '#   w       w        w       w   #',
      '#                                #',
      '#  t     n      t      n      t  #',
      '#                       $ $ $    #',
      '#                      =====     #',
      '#            $ $ $               #',
      '#           =======              #',
      '#                          ?     #',
      '# @   ?  $ $        p   BBBB   D #',
      'TTTTTTTTTTTTTMMMTTTTTTTTBBBBTTTTTT',
      '##################################',
    ],
    placas: ['SETAS OU A/D ANDAM. ESPAÇO PULA: SEGURE PARA IR MAIS ALTO.', 'X DÁ MARTELADA. PORCO NENHUM AGUENTA TRÊS.'],
    portas: [{ nome: 'porta', destino: 'sala02', alvo: 'inicio' }],
  },
  sala02: {
    nome: 'DESPENSA',
    fala: 'A DESPENSA! AINDA TEM PÓLVORA AQUI.',
    mapa: [
      '######################################',
      '#   w        w        ##     w       #',
      '#                     ##             #',
      '#  t      n      t    ##    n     t  #',
      '#                     ##             #',
      '#              XX     ##  $ $ $      #',
      '#      $ $    XXXX    ##  =====      #',
      '#     =====  ======   %%              ',
      '#                     %%        $     ',
      '# e  O  ?     X  $    %%   F     ?    ',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
      '######################################',
    ],
    entradas: ['inicio'],
    placas: ['C PEGA A BOMBA. C DE NOVO ARREMESSA (CIMA: MAIS ALTO). EXPLOSÃO QUEBRA PEDRA RACHADA.', 'CAIXAS QUEBRAM NA MARTELADA. BOMBAS TAMBÉM PODEM SER REBATIDAS!'],
    passagens: [{ col: 37, row: 7, w: 1, h: 3, destino: 'sala03', alvo: 'inicio' }],
  },
  sala03: {
    nome: 'CORREDOR DOS CANHÕES',
    fala: 'OUÇO CANHÕES. MEU PRÓPRIO ARSENAL CONTRA MIM!',
    mapa: [
      '########################################',
      '#   w        w        w        w       #',
      '#                                      #',
      '#  t       n        t       n      t   #',
      '#                $ $ $                 #',
      '#               =======       $ $      #',
      '#  e    ?                    =====     #',
      'TTTTTTTTTTTH############################',
      '#          H        XX                 #',
      '#          H   +    XX    ?        C D #',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
      '########################################',
    ],
    entradas: ['inicio'],
    placas: ['DESÇA PELA ESCADA SEGURANDO BAIXO. LÁ EMBAIXO SÓ CABE ABAIXADO.', 'O CANHÃO É DE FERRO. SÓ A PRÓPRIA BALA, REBATIDA COM O MARTELO, DERRUBA ELE.'],
    canhoes: [{ intervalo: 1.6 }],
    portas: [{ nome: 'porta', destino: 'sala04', alvo: 'baixo' }],
  },
  sala04: {
    nome: 'TORRE DO VIGIA',
    fala: 'A TORRE DO VIGIA. LÁ EM CIMA DEVE ESTAR A CHAVE DO ARSENAL.',
    mapa: [
      '######################',
      '#   w          w     #',
      '#                     ',
      '#  k     b          e ',
      '# TTTTTTTTH   ==TTTTTT',
      '#         H          #',
      '#  n      H     t    #',
      '#      $  H   $ $    #',
      '#   =======  =====   #',
      '#                 H  #',
      '#   v             H  #',
      '#  $ $        F   H  #',
      '# =====   TTTTTTTTTT #',
      '#      H             #',
      '#  t   H      v   t  #',
      '#      H    $  $     #',
      '#   ====   =====     #',
      '#                H   #',
      '#   n            H   #',
      '#        $ $     H   #',
      '#      ======  TTTT  #',
      '#                    #',
      '#   ===              #',
      '# D  ?     $ $ $   + #',
      'TTTTTTTTTTTTTTTTTTTTTT',
      '######################',
    ],
    entradas: ['topo'],
    placas: ['CORVOS DE LATA MERGULHAM EM QUEM PASSA. UMA MARTELADA BASTA.'],
    corvos: [{ raio: 44 }, { raio: 36 }],
    portas: [{ nome: 'baixo', destino: 'sala03', alvo: 'porta' }],
    passagens: [{ col: 21, row: 2, w: 1, h: 2, destino: 'sala05', alvo: 'esq' }],
  },
  sala05: {
    nome: 'ARSENAL',
    fala: 'O ARSENAL. ESSES PORCOS ADORAM UMA BOMBA...',
    mapa: [
      '##########################################',
      '#   w        w         w         w       #',
      '#                                        #',
      '#  t      n       t         n        t   #',
      '#                              b         #',
      '#              $ $           TTTTT       #',
      '              =====        % #####       #',
      '                           %             #',
      '                       p   %     $ $     #',
      ' e    ?   F    p           %     p    L  #',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
      '##########################################',
    ],
    entradas: ['esq'],
    placas: ['O BOMBARDEIRO JOGA BOMBAS ACESAS. PEGUE UMA COM C E DEVOLVA NA PAREDE RACHADA!'],
    portas: [{ nome: 'porta', destino: 'sala06', alvo: 'inicio', porta: 'trancada' }],
    passagens: [{ col: 0, row: 6, w: 1, h: 4, destino: 'sala04', alvo: 'topo' }],
  },
  sala06: {
    nome: 'SALÃO DA GUARDA',
    fala: 'O SALÃO DA GUARDA. A ALA OESTE É QUASE MINHA.',
    mapa: [
      '########################################',
      '#   w        w        w        w       #',
      '#                                      #',
      '#  t      n       t       n        t   #',
      '#                                      #',
      '#             $     $     $            #',
      '#                   v                  #',
      '#            $ $   $ $   $ $           #',
      '#                                  C   #',
      '# e  F  ?   ===   ===   ===   p   TTT D#',
      'TTTTTTTTTTMMMMMMMMMMMMMMMMMMMMTTTTTTTTTT',
      '########################################',
    ],
    entradas: ['inicio'],
    placas: ['A BALA VOA NA ALTURA DO PEITO: PULE NA HORA CERTA OU REBATA.'],
    canhoes: [{ intervalo: 2.2, sempre: true }],
    corvos: [{ raio: 70 }],
    portas: [{ nome: 'porta', destino: 'sala07', alvo: 'inicio' }],
  },
  sala07: {
    nome: 'PÁTIO DAS CORRENTES',
    fala: 'A ALA OESTE É MINHA DE NOVO. AGORA, O PÁTIO.',
    mapa: [
      '#..................................#',
      '#.........v........................#',
      '#..................................#',
      '#..........$.$.$...........G.......#',
      '#.........=======.......======.....#',
      '#   |                |             #',
      '#   |   n        t   |      n      #',
      '#      ===           ===            ',
      '#                                   ',
      '# e   $ $     j      ?       BBB p  ',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
      '####################################',
    ],
    entradas: ['inicio'],
    placas: ['JAVALI DE FERRO: A FRENTE É BLINDADA. FAÇA ELE BATER NA PAREDE E MARTELE ENQUANTO ESTÁ TONTO (OU PELAS COSTAS).'],
    passagens: [{ col: 35, row: 7, w: 1, h: 3, destino: 'sala08', alvo: 'inicio' }],
  },
  sala08: {
    nome: 'FORJA',
    fala: 'A FORJA AINDA ESTÁ QUENTE...',
    mapa: [
      '########################################',
      '#   w       w       w       w       w  #',
      '#                                      #',
      '#  t     n       t      n       t      #',
      '#                                      #',
      '#           $ $       $ $         %%%%#',
      '#          =====     =====        %G %#',
      '#   ?                             %%%%#',
      '#  ===             b                   ',
      '# e   O   XX    TTTTT       F       e  ',
      'TTTTTTTTTTTTMMMMTTTTTMMMMTTTTTTTTTTTTTTT',
      '########################################',
    ],
    entradas: ['inicio', 'dir'],
    placas: ['UMA JOIA DA COROA ATRÁS DA PEDRA RACHADA! LEVE UMA BOMBA DO BARRIL ATÉ LÁ.'],
    passagens: [{ col: 39, row: 8, w: 1, h: 2, destino: 'sala09', alvo: 'topo' }],
  },
  sala09: {
    nome: 'CISTERNA',
    fala: 'A CISTERNA. DESÇA COM CUIDADO, MAJESTADE.',
    mapa: [
      '######################',
      '                     #',
      '                     #',
      ' e    $ $     v      #',
      'TTTTTTTTTTTTTTTTTTHTTT',
      '#                 H  #',
      '#  t    $ $       H  #',
      '#        ===      H  #',
      '#   p             H  #',
      'TTTHTTTTTTMMMMTTTTTTTT',
      '#  H                 #',
      '#  H     v     $     #',
      '#  H         ====    #',
      '#  H   ?             #',
      'TTTTTTTTTTTTTTTTTTHTTT',
      '#                 H  #',
      '#   V             H  #',
      '#  ===   $ $      H  #',
      '#                 H  #',
      'TTTHTTTTTTTTTTTTTTTTTT',
      '   H                 #',
      '   H    $ $          #',
      ' e H         n       #',
      '   H                 #',
      'TTTTTTTTTTTTTTTTTTTTTT',
      '######################',
    ],
    entradas: ['topo', 'fundo'],
    placas: ['ESPINHOS NO CHÃO: PULE POR CIMA. ESCADAS: CIMA E BAIXO.'],
    corvos: [{ raio: 50 }, { raio: 40 }],
    passagens: [{ col: 0, row: 1, w: 1, h: 3, destino: 'sala08', alvo: 'dir' }, { col: 0, row: 20, w: 1, h: 4, destino: 'sala10', alvo: 'dir' }],
  },
  sala10: {
    nome: 'GALERIA DOS RETRATOS',
    fala: 'MEUS RETRATOS! RISCARAM BIGODES EM TODOS.',
    mapa: [
      '########################################',
      '#   w      w       w        w       w  #',
      '#                   G                  #',
      '#  t    n     t   =====    n     t     #',
      '#                                      #',
      '#            ===                       #',
      '#                                      #',
      '#       ===                             ',
      '#                                       ',
      '# D   ?     N         j      j     e    ',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
      '########################################',
    ],
    entradas: ['dir'],
    placas: ['AS CINCO JOIAS DA COROA FORAM ESPALHADAS PELO CASTELO. ACHE TODAS!'],
    npcs: [{ nome: 'BENTO', falas: 'MAJESTADE! O REGENTE DA FORNALHA PÔS A SUA COROA NA CABEÇA DE FERRO DELE.|ELE ESTÁ NO SALÃO DO TRONO, DEPOIS DA PONTE LEVADIÇA.|A PONTE ESTÁ TRANCADA. A CHAVE FICA NO QUARTEL, AQUI AO LADO.|DICA DE COZINHA: FERRO QUENTE AMOLECE QUANDO BATE NA PAREDE.' }],
    portas: [{ nome: 'porta', destino: 'sala11', alvo: 'porta' }],
    passagens: [{ col: 39, row: 7, w: 1, h: 3, destino: 'sala09', alvo: 'fundo' }],
  },
  sala11: {
    nome: 'QUARTEL',
    fala: 'O QUARTEL. A CHAVE DA PONTE DEVE ESTAR AQUI.',
    mapa: [
      '####################################',
      '#   w        w        w        w   #',
      '#                                  #',
      '#  t    n     k    t      n     t  #',
      '#         =====                    #',
      '#                   b              #',
      '#     ===         TTTTT    ===     #',
      '                  #####            #',
      '  ===  p                 p         #',
      ' e        p    F            V  D   #',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
      '####################################',
    ],
    entradas: ['esq'],
    portas: [{ nome: 'porta', destino: 'sala10', alvo: 'porta' }],
    passagens: [{ col: 0, row: 7, w: 1, h: 3, destino: 'sala12', alvo: 'fundo' }],
  },
  sala12: {
    nome: 'TORRE DO SINO',
    fala: 'A TORRE DO SINO. LÁ EM CIMA FICA A PONTE.',
    mapa: [
      '######################',
      '                     #',
      '                     #',
      ' e     $ $   G       #',
      'TTTTTTTTTTTTTTTTTTHTTT',
      '#                 H  #',
      '#   v       n     H  #',
      '#    $ $          H  #',
      '#        c        H  #',
      'TTTHTTTTTTTTTTTTTTTTTT',
      '#  H                 #',
      '#  H   $ $     +     #',
      '#  H       ===       #',
      '#  H    p            #',
      'TTTTTTTTTTTTTTTTTTHTTT',
      '#                 H  #',
      '#  n     v        H  #',
      '#      $ $ $      H  #',
      '#   ?             H  #',
      'TTTHTTTTTTTTTTTTTTTTTT',
      '#  H                  ',
      '#  H     $ $          ',
      '#  H           t   e  ',
      '#  H                  ',
      'TTTTTTTTTTTTTTTTTTTTTT',
      '######################',
    ],
    entradas: ['topo', 'fundo'],
    placas: ['O CANHÃO VIGIA A ESCADA. SUBA ENTRE UM TIRO E OUTRO.'],
    canhoes: [{ intervalo: 2.6 }],
    corvos: [{ raio: 50 }, { raio: 50 }],
    passagens: [{ col: 0, row: 1, w: 1, h: 3, destino: 'sala13', alvo: 'dir' }, { col: 21, row: 20, w: 1, h: 4, destino: 'sala11', alvo: 'esq' }],
  },
  sala13: {
    nome: 'PONTE LEVADIÇA',
    fala: 'A PONTE LEVADIÇA. MELHOR NÃO OLHAR PARA BAIXO.',
    mapa: [
      '################################################',
      '#..............................................#',
      '#..............................................#',
      '#...........v......................v...........#',
      '#..............................................#',
      '#.......$.$...........$.$...........$.G........#',
      '#......=====.........=====.........=====.......#',
      '#...............................................',
      '#........--............--............--.........',
      '#L..c.........................................e.',
      'TTTTTTT----..----..----..----..----..----TTTTTTT',
      '#######MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM#######',
    ],
    entradas: ['dir'],
    canhoes: [{ intervalo: 2.0 }],
    corvos: [{ raio: 60 }, { raio: 60 }],
    portas: [{ nome: 'porta', destino: 'sala14', alvo: 'porta' }],
    passagens: [{ col: 47, row: 7, w: 1, h: 3, destino: 'sala12', alvo: 'topo' }],
  },
  sala14: {
    nome: 'ANTESSALA DO TRONO',
    fala: 'A ANTESSALA. SINTO CHEIRO DE FORNALHA.',
    mapa: [
      '################################',
      '#   w      w        w      w   #',
      '#                              #',
      '#  n    t      n       t    n  #',
      '#                              #',
      '#                              #',
      '#         $ $ $ $ $            #',
      '         ===========           #',
      '                               #',
      ' e    ?      N        F    D   #',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
      '################################',
    ],
    entradas: ['esq'],
    placas: ['NO SALÃO DO TRONO HÁ BARRIS DE PÓLVORA. EXPLOSÃO SEMPRE FERE O REGENTE.'],
    npcs: [{ nome: 'CLARA', falas: 'O REGENTE TEM TRÊS FÚRIAS, MAJESTADE.|PRIMEIRO ELE INVESTE. DEPOIS SALTA E SOLTA BRASAS PELO CHÃO: PULE!|NO FIM ELE JOGA BOMBAS. DEVOLVA CADA UMA NAQUELA CARA DE FERRO.' }],
    portas: [{ nome: 'porta', destino: 'sala13', alvo: 'porta' }],
    passagens: [{ col: 0, row: 7, w: 1, h: 3, destino: 'sala15', alvo: 'dir' }],
  },
  sala15: {
    nome: 'SALÃO DO TRONO',
    fala: '',
    mapa: [
      '########################################',
      '#   w        w        w        w       #',
      '#                                      #',
      '#  n     t      n       t      n       #',
      '#                                      #',
      '#                                      #',
      '#                                      #',
      '#       ====              ====         #',
      '#                                      #',
      '#                                   g  #',
      '#              ======               g   ',
      '#  R                                g   ',
      '#      O                 O          g e ',
      'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
    ],
    entradas: ['dir'],
    passagens: [{ col: 39, row: 10, w: 1, h: 3, destino: 'sala14', alvo: 'esq' }],
  },
};

const SHEETS = {
  rei: [32, 32, 16, 30], porco: [32, 32, 15, 30], porco_bomba: [32, 32, 15, 30], canhao: [32, 32, 16, 30], corvo: [24, 24, 12, 12],
  bomba: [16, 16, 8, 10], itens: [16, 16, 8, 8], javali: [32, 32, 16, 30], joia: [16, 16, 8, 8], vida: [16, 16, 8, 8], servo: [32, 32, 16, 30], chefe: [48, 48, 24, 46], bandeira: [16, 32, 4, 31], porta: [32, 48, 16, 47], objetos: [16, 16, 8, 15],
};
let nid = 1;
const sprite = (name, tipo, x, y, sheet, frame, props = {}, flip = false) => {
  const [w, h, ox, oy] = SHEETS[sheet];
  return {
    id: 'o' + nid++, name, type: 'sprite', x, y, rotation: 0, scaleX: 1, scaleY: 1, originX: ox / w, originY: oy / h, width: w, height: h,
    opacity: 1, visible: true, sprite: { asset: `assets/tmp/${sheet}.atlas.json`, frame: `${sheet}_${frame}`, flipX: flip }, tags: [], props: { tipo, ...props },
  };
};
const rect = (name, tipo, x, y, w, h, color, props = {}, ox = 0.5, oy = 0.5) => ({
  id: 'o' + nid++, name, type: 'rect', x, y, rotation: 0, scaleX: 1, scaleY: 1, originX: ox, originY: oy, width: w, height: h,
  opacity: 1, visible: true, color, tags: [], props: { tipo, ...props },
});

function gerar(id, def) {
  const H = def.mapa.length, W = Math.max(...def.mapa.map((l) => l.length));
  def.mapa = def.mapa.map((l, i) => {
    if (l.length > W) throw new Error(`${id}: linha ${i} tem ${l.length} colunas (máximo ${W})`);
    if (l.length < W) { console.warn(`  ${id}: linha ${i} completada (${l.length} -> ${W})`); return l.slice(0, -1) + ' '.repeat(W - l.length) + l.slice(-1); }
    return l;
  });
  const at = (c, r) => (r < 0 || r >= H || c < 0 || c >= W ? ' ' : def.mapa[r][c]);
  const solid = new Array(W * H).fill(0), fundo = new Array(W * H).fill(0);
  const objs = [];
  const fila = (k) => (def[k] ?? []).slice();
  const npcs = fila('npcs');
  const placas = fila('placas'), portas = fila('portas'), entradas = fila('entradas'), canhoes = fila('canhoes'), corvos = fila('corvos');
  let nBand = 0, nMoeda = 0;
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const ch = at(c, r), i = r * W + c;
    const x = c * T + 8, y = (r + 1) * T;
    // fundo: parede de tijolos escuros em tudo, exceto '.'; decorações substituem
    if (ch !== '.') fundo[i] = 1 + (BG[ch] ?? (r < 3 ? 9 : 10));
    if (ch in SOLID) {
      let t = SOLID[ch];
      if (ch === '#' && !(at(c, r - 1) in SOLID && SOLID[at(c, r - 1)] !== 4)) t = 2;
      if (ch === '=') { const l = at(c - 1, r) === '=', rr = at(c + 1, r) === '='; t = l && rr ? 4 : !l && rr ? 19 : l && !rr ? 20 : 4; }
      if (ch === 'H' && at(c, r - 1) !== 'H') t = 18;
      solid[i] = t + 1;
      continue;
    }
    switch (ch) {
      case '@': objs.push(rect('inicio', 'inicio', x, y, 12, 18, '#4fa3ff80', {}, 0.5, 1)); break;
      case 'e': objs.push(rect(entradas.shift() ?? 'entrada', 'entrada', x, y, 12, 18, '#4fa3ff80', {}, 0.5, 1)); break;
      case 'p': objs.push(sprite('porco', 'porco', x, y, 'porco', 0, { dir: -1 }, true)); break;
      case 'b': objs.push(sprite('bombardeiro', 'bombardeiro', x, y, 'porco_bomba', 0, { dir: -1 }, true)); break;
      case 'C': case 'c': { const o = canhoes.shift() ?? {}; objs.push(sprite('canhao', 'canhao', x, y, 'canhao', 0, { dir: ch === 'C' ? -1 : 1, intervalo: o.intervalo ?? 2.4, sempre: !!o.sempre }, ch === 'C')); break; }
      case 'v': { const o = corvos.shift() ?? {}; objs.push(sprite('corvo', 'corvo', x, y - 4, 'corvo', 0, { raio: o.raio ?? 40 })); break; }
      case '$': objs.push(sprite('moeda' + ++nMoeda, 'moeda', x, y - 2, 'itens', 0)); break;
      case '+': objs.push(sprite('coracao', 'coracao', x, y - 2, 'itens', 6)); break;
      case 'k': objs.push(sprite('chave', 'chave', x, y - 2, 'itens', 8)); break;
      case 'F': objs.push(sprite('bandeira' + ++nBand, 'bandeira', x, y, 'bandeira', 0)); break;
      case 'D': case 'L': case 'E': {
        const o = portas.shift() ?? {};
        const tipo = ch === 'L' ? 'trancada' : ch === 'E' ? 'saida' : o.porta ?? 'normal';
        objs.push(sprite(o.nome ?? 'porta', 'porta', x, y, 'porta', tipo === 'trancada' ? 2 : tipo === 'saida' ? 3 : 0, { destino: o.destino ?? '', alvo: o.alvo ?? '', porta: tipo }));
        break;
      }
      case 'O': objs.push(sprite('barril', 'barril', x, y, 'bomba', 0)); break;
      case 'o': objs.push(sprite('bomba', 'bomba', x, y, 'bomba', 0)); break;
      case '?': objs.push(sprite('placa', 'placa', x, y, 'objetos', 0, { texto: placas.shift() ?? '...' })); break;
      case 'j': objs.push(sprite('javali', 'javali', x, y, 'javali', 0, { dir: -1 }, true)); break;
      case 'G': objs.push(sprite('joia', 'joia', x, y - 2, 'joia', 0)); break;
      case 'V': objs.push(sprite('vida', 'vida', x, y - 2, 'vida', 0)); break;
      case 'N': { const o = npcs.shift() ?? {}; objs.push(sprite(o.nome ?? 'servo', 'npc', x, y, 'servo', 0, { nome: o.nome ?? 'SERVO', falas: o.falas ?? '...', dir: -1 })); break; }
      case 'R': objs.push(sprite('regente', 'chefe', x, y, 'chefe', 0, { dir: 1 })); break;
      case 'g': objs.push(rect('grade', 'grade', x, y - 8, 16, 16, '#8a92a880')); break;
    }
  }
  for (const p of def.passagens ?? []) {
    objs.push(rect('passagem-' + p.destino, 'passagem', p.col * T + (p.w * T) / 2, p.row * T + (p.h * T) / 2, p.w * T, p.h * T, '#f2b43a60', { destino: p.destino, alvo: p.alvo }));
  }
  const tilemap = {
    format: 'gameide-tilemap', version: 1, width: W, height: H, tileWidth: T, tileHeight: T, background: '#1b1424',
    tilesets: [{ name: 'castelo', image: 'assets/tmp/tiles.png', imageWidth: 128, imageHeight: 64, tileWidth: 16, tileHeight: 16, margin: 0, spacing: 0, columns: 8, tileCount: 32, firstGid: 1, tileProperties: TILE_PROPS }],
    layers: [
      { id: 1, name: 'Fundo', type: 'tile', visible: true, opacity: 1, collision: false, data: fundo },
      { id: 2, name: 'Sólido', type: 'tile', visible: true, opacity: 1, collision: true, data: solid },
    ],
    nextLayerId: 3, nextObjectId: 1, properties: { nome: def.nome, fala: def.fala ?? '' },
  };
  const scene = {
    format: 'gameide-scene', version: 1, name: id, width: W * T, height: H * T, background: '#1b1424ff', gravity: { x: 0, y: 900 },
    camera: { x: 160, y: 90, zoom: 1, rotation: 0, bounds: true },
    layers: [
      { id: 'mapa', name: 'Mapa', visible: true, locked: true, opacity: 1, parallaxX: 1, parallaxY: 1, objects: [{ id: 'mapa', name: 'tilemap', type: 'tilemap', x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, originX: 0, originY: 0, width: W * T, height: H * T, opacity: 1, visible: true, tilemap: { asset: `rooms/${id}.tilemap.json` }, tags: [], props: {} }] },
      { id: 'entidades', name: 'Entidades', visible: true, locked: false, opacity: 1, parallaxX: 1, parallaxY: 1, objects: objs },
    ],
  };
  // tilemap compacto (uma linha por fileira), legível no editor de texto e no git
  const tm = JSON.stringify(tilemap, null, 1).replace(/"data": \[([\s\d,]*)\]/g, (_m, body) => {
    const nums = body.split(',').map((s) => s.trim()).filter(Boolean);
    const rows = [];
    for (let i = 0; i < nums.length; i += W) rows.push('   ' + nums.slice(i, i + W).join(','));
    return '"data": [\n' + rows.join(',\n') + '\n  ]';
  });
  return { tm, scene: JSON.stringify(scene, null, 1) };
}

function contar(def, ch) { return def.mapa.join('').split(ch).length - 1; }
function escreverMapa() {
  const lista = Object.entries(salas).map(([id, def]) => {
    const [x, y, w, h] = MAPA[id] ?? [0, 0, 1, 1];
    return { id, nome: def.nome, x, y, w, h, chefe: def.mapa.join('').includes('R') };
  });
  const totais = { moedas: Object.values(salas).reduce((a, d) => a + contar(d, '$'), 0), joias: Object.values(salas).reduce((a, d) => a + contar(d, 'G'), 0) };
  writeFileSync(join(OUT, 'mapa.json'), JSON.stringify({ salas: lista, totais }, null, 1));
  console.log('mapa.json:', lista.length, 'salas', JSON.stringify(totais));
}

mkdirSync(OUT, { recursive: true });
const force = process.argv.includes('--force');
const so = process.argv.slice(2).filter((a) => !a.startsWith('--'));
for (const [id, def] of Object.entries(salas)) {
  if (so.length && !so.includes(id)) continue;
  const a = join(OUT, id + '.tilemap.json'), b = join(OUT, id + '.scene.json');
  if (!force && (existsSync(a) || existsSync(b))) { console.log('mantida (já existe, use --force):', id); continue; }
  nid = 1;
  const { tm, scene } = gerar(id, def);
  writeFileSync(a, tm); writeFileSync(b, scene);
  console.log('gerada', id);
}

escreverMapa();

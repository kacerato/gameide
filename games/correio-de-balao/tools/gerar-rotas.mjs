// Rascunho das 20 rotas da campanha como cenas do EDITOR DE CENA DA IDE (rotas/r<regiao>-<n>.scene.json).
//   node games/correio-de-balao/tools/gerar-rotas.mjs [--force]
// As cenas são "só dados" (generateCode: false): o jogo as lê com lib/gameide_scene.lua.
// Só escreve rotas que ainda não existem: depois do rascunho, o lugar de ajustar é o editor de cena.
// Camadas: Cenário (vilas), Ventos (retângulos com props.vx/vy), Rota (cartas, selos, caixas, pássaros...), Dicas.
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { rng } from './px.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'rotas');
mkdirSync(DIR, { recursive: true });
const force = process.argv.includes('--force');
// rotas ajustadas à mão no editor de cena da IDE: nunca são reescritas pelo rascunho
const EDITADAS = new Set(['r1-2']);

const REGIOES = [
  { id: 'amanhecer', fundo: '#f6a6a0ff', rotas: ['Primeira Carta', 'Ladeira do Vento', 'Varal de Nuvens', 'Pomar Suspenso', 'Sino da Manhã'] },
  { id: 'tarde', fundo: '#7fbdeaff', rotas: ['Rua das Gaivotas', 'Corrente Morna', 'Feira no Céu', 'Ponte de Algodão', 'Torre do Relógio'] },
  { id: 'crepusculo', fundo: '#a64a73ff', rotas: ['Lanternas Acesas', 'Poente Dourado', 'Vila das Telhas', 'Primeiro Trovão', 'Farol Rosa'] },
  { id: 'tempestade', fundo: '#1f2648ff', rotas: ['Chuva de Cartas', 'Corvos à Espreita', 'Olho do Temporal', 'Raios e Remendos', 'Última Entrega'] },
];
const ATLAS = 'assets/objetos.atlas.json';
const TAM = { carta_0: [14, 11], selo_0: [13, 15], combustivel: [12, 15], caixa_0: [18, 26], ilha: [70, 34], gaivota_0: [18, 14], corvo_0: [18, 14], tempestade_0: [72, 42], vila_0: [150, 96], vila_1: [150, 96] };

let uid = 1;
const id = () => 'o' + (uid++).toString(36);
function obj(name, x, y, extra = {}) {
  return { id: id(), name, type: 'empty', x: Math.round(x), y: Math.round(y), rotation: 0, scaleX: 1, scaleY: 1, originX: 0.5, originY: 0.5, opacity: 1, visible: true, tags: [], props: {}, ...extra };
}
function sprite(name, frame, x, y, props, originY = 0.5) {
  const [w, h] = TAM[frame];
  return obj(name, x, y, { type: 'sprite', sprite: { asset: ATLAS, frame }, width: w, height: h, originY, tags: [props.tipo], props });
}

function rota(r, n) {
  const R = REGIOES[r];
  const d = r * 5 + n + 1; // 1..20
  const rand = rng(7000 + d * 131);
  const L = 2400 + d * 130;
  const cenario = [], ventos = [], itens = [], dicas = [];
  cenario.push(sprite('Vila de partida', 'vila_0', 90, 238, { tipo: 'vila', papel: 'partida' }, 1));
  cenario.push(sprite('Vila de chegada', 'vila_1', L - 90, 238, { tipo: 'vila', papel: 'chegada' }, 1));

  // caixas de correio em ilhas, espaçadas pela rota
  const M = 3 + Math.floor(d / 5);
  const caixas = [];
  for (let i = 0; i < M; i++) {
    const x = 520 + ((L - 900) * (i + 0.5)) / M + (rand() - 0.5) * 120;
    const y = 150 + rand() * 62; // topo da ilha
    caixas.push([x, y]);
    itens.push(sprite(`Ilha ${i + 1}`, 'ilha', x, y + 13, { tipo: 'ilha' }));
    itens.push(sprite(`Caixa ${i + 1}`, 'caixa_0', x + 6, y + 6, { tipo: 'caixa' }, 1));
  }
  // cartas: arcos de 2-3 antes de cada caixa
  let cartas = 0;
  caixas.forEach(([cx], i) => {
    const x0 = cx - 260 - rand() * 60, y0 = 60 + rand() * 90;
    const k = i === 0 ? 2 : 1 + Math.round(rand());
    for (let j = 0; j < k; j++) { itens.push(sprite(`Carta ${++cartas}`, 'carta_0', x0 + j * 34, y0 + Math.sin(j) * 14, { tipo: 'carta' })); }
  });
  // selos em fileiras onduladas entre as caixas
  const fileiras = 4 + Math.floor(d / 3);
  for (let f = 0; f < fileiras; f++) {
    const x0 = 380 + ((L - 700) * f) / fileiras + rand() * 80;
    const y0 = 50 + rand() * 140, amp = 10 + rand() * 22;
    for (let j = 0; j < 5; j++) itens.push(sprite(`Selo ${f + 1}.${j + 1}`, 'selo_0', x0 + j * 20, y0 + Math.sin(j * 0.8) * amp, { tipo: 'selo' }));
  }
  // combustível
  const latas = 1 + Math.floor(d / 7);
  for (let i = 0; i < latas; i++) itens.push(sprite(`Combustível ${i + 1}`, 'combustivel', 700 + ((L - 1200) * (i + 0.6)) / latas, 40 + rand() * 60, { tipo: 'combustivel' }));

  // ventos (a partir da rota 2)
  if (d >= 2) {
    const nv = Math.min(6, 1 + Math.floor(d / 3));
    for (let i = 0; i < nv; i++) {
      const w = 260 + rand() * 260, h = 50 + rand() * 40;
      const x = 450 + rand() * (L - 1000), y = 30 + rand() * (200 - h);
      const tipo = rand();
      let vx = 0, vy = 0, nome;
      if (tipo < 0.45) { vx = 55 + rand() * 30; nome = 'Vento a favor'; }
      else if (tipo < 0.7) { vx = -(28 + rand() * 16); nome = 'Vento contra'; }
      else if (tipo < 0.85 || d < 6) { vy = -(55 + rand() * 30); nome = 'Corrente quente'; }
      else { vy = 50 + rand() * 25; nome = 'Corrente fria'; }
      ventos.push(obj(nome, x + w / 2, y + h / 2, { type: 'rect', width: Math.round(w), height: Math.round(h), color: vx > 0 ? '#bfe8ff44' : vx < 0 ? '#ffd0c044' : vy < 0 ? '#ffe39044' : '#a8b8ff44', tags: ['vento'], props: { tipo: 'vento', vx: Math.round(vx), vy: Math.round(vy) } }));
    }
  }
  // pássaros
  const especie = r === 3 ? 'corvo' : 'gaivota';
  const np = d === 1 ? 2 : Math.round(2 + d * 0.72);
  for (let i = 0; i < np; i++) {
    const x = 700 + ((L - 1100) * (i + rand() * 0.6)) / np;
    const y = 50 + rand() * 150;
    itens.push(sprite(`Pássaro ${i + 1}`, `${especie}_0`, x, y, { tipo: 'passaro', especie, vel: Math.round(30 + rand() * (20 + d * 2)), amp: Math.round(rand() * (10 + d)) }));
  }
  // tempestades (crepúsculo 4+ e toda a noite)
  const nt = r === 2 ? (n >= 3 ? n - 2 : 0) : r === 3 ? 2 + n : 0;
  for (let i = 0; i < nt; i++) {
    const x = 900 + ((L - 1400) * (i + 0.5)) / nt + (rand() - 0.5) * 100;
    itens.push(sprite(`Tempestade ${i + 1}`, 'tempestade_0', x, 26 + rand() * 30, { tipo: 'tempestade', periodo: Math.round(28 + rand() * 14) / 10, atraso: Math.round(rand() * 20) / 10 }));
  }
  // dicas da primeira rota de cada região
  const dica = (x, y, texto) => dicas.push(obj('Dica', x, y, { type: 'text', text: { value: texto, size: 11, align: 'center' }, tags: ['dica'], props: { tipo: 'dica', texto } }));
  if (d === 1) {
    dica(330, 84, 'Segure a tela para aquecer o balão e subir.');
    dica(610, 150, 'Solte para esfriar e descer.');
    dica(caixas[0][0] - 330, 84, 'Pegue cartas: elas vão para a bolsa.');
    dica(caixas[0][0] - 20, 84, 'Sobre a caixa, toque em SOLTAR.');
  }
  if (d === 2) dica(520, 84, 'Ventos empurram o balão: mude de altura para trocar de corrente.');
  if (d === 6) dica(420, 84, 'Correntes quentes sobem, frias descem.');
  if (d === 11) dica(420, 84, 'Fique longe das gaivotas: cada bicada rasga um remendo.');
  if (d === 14) dica(700, 84, 'Nuvem piscando? Lá vem raio: desça e passe por baixo dele!');
  if (d === 16) dica(420, 84, 'À noite, os corvos voam em ondas. Calma e altura certa.');

  const meta = obj('Rota', 40, 20, { props: { tipo: 'rota', nome: R.rotas[n], regiao: R.id, numero: n + 1, objetivo: Math.max(2, Math.ceil(M * 0.6)), caixas: M } });
  return {
    format: 'gameide-scene', version: 1, name: `r${r + 1}-${n + 1}`, generateCode: false,
    width: L, height: 270, background: R.fundo, gravity: { x: 0, y: 300 },
    camera: { x: 240, y: 135, zoom: 1, rotation: 0, bounds: true },
    layers: [
      { id: 'lc', name: 'Cenário', visible: true, locked: false, opacity: 1, parallaxX: 1, parallaxY: 1, objects: cenario },
      { id: 'lv', name: 'Ventos', visible: true, locked: false, opacity: 1, parallaxX: 1, parallaxY: 1, objects: ventos },
      { id: 'lr', name: 'Rota', visible: true, locked: false, opacity: 1, parallaxX: 1, parallaxY: 1, objects: [meta, ...itens] },
      { id: 'ld', name: 'Dicas', visible: true, locked: false, opacity: 1, parallaxX: 1, parallaxY: 1, objects: dicas },
    ],
  };
}

let n = 0;
for (let r = 0; r < 4; r++) for (let k = 0; k < 5; k++) {
  const f = join(DIR, `r${r + 1}-${k + 1}.scene.json`);
  if ((!force || EDITADAS.has(`r${r + 1}-${k + 1}`)) && existsSync(f)) continue;
  uid = 1;
  writeFileSync(f, JSON.stringify(rota(r, k), null, 2) + '\n');
  n++;
}
console.log(`${n} rotas escritas em rotas/`);

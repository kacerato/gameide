// Escreve data/ondas.json a partir de uma notação curta (ajuste de balanço fica aqui ou direto no JSON).
//   node games/guardioes-do-moinho/tools/gerar-ondas.mjs
// "tipo x qtd @ intervalo + atraso [s spawn]"  ·  vida = multiplicador de vida da onda
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const MAPAS = {
  primavera: { farinha: 220, vidas: 20, base: 1.0, passo: 0.1, ondas: [
    'besouro x8 @1.2',
    'besouro x10 @1.0 | grilo x4 @0.8 +7',
    'grilo x10 @0.65 | besouro x6 @1.1 +4',
    'besouro x12 @0.8 | libelula x4 @1.3 +6',
    'tatu x3 @2.2 | besouro x10 @0.75 +3',
    'libelula x8 @0.9 | grilo x10 @0.55 +5',
    'lagarta x4 @2.2 | besouro x12 @0.65 +3',
    'tatu x6 @1.6 | grilo x12 @0.5 +6 | libelula x6 @1 +10',
    'lagarta x6 @1.7 | tatu x5 @1.9 +4 | besouro x14 @0.5 +7',
    'gorgulho x1 @1 +2 | besouro x10 @0.9 | grilo x10 @0.55 +12 | tatu x4 @2 +18',
  ] },
  outono: { farinha: 280, vidas: 20, base: 1.0, passo: 0.1, ondas: [
    'besouro x8 @1.3 s0 | grilo x4 @1 +8 s1',
    'grilo x10 @0.7 s0 | besouro x6 @1.1 +4 s1',
    'libelula x4 @1.3 | besouro x10 @0.8 +3 s0',
    'tatu x3 @2.2 s0 | lagarta x3 @2.4 +4 s1',
    'besouro x14 @0.6 | grilo x8 @0.5 +6 s1 | libelula x4 @1.2 +9',
    'lagarta x5 @1.8 s0 | tatu x4 @2 +3 s1',
    'grilo x16 @0.45 | libelula x7 @1 +5',
    'tatu x6 @1.5 s0 | lagarta x5 @1.7 +4 s1 | besouro x10 @0.6 +8',
    'libelula x10 @0.9 | tatu x7 @1.4 +3 | grilo x14 @0.45 +10 s1',
    'colheitadeira x1 @1 +3 s0 | besouro x14 @0.65 s1 | lagarta x5 @1.6 +8 | tatu x5 @1.6 +16 | libelula x5 @1.1 +22',
  ] },
  inverno: { farinha: 300, vidas: 20, base: 1.35, passo: 0.13, ondas: [
    'besouro x10 @1 s0 | besouro x8 @1.2 +3 s1',
    'grilo x12 @0.6 s1 | libelula x6 @1.2 +4',
    'tatu x5 @1.8 s0 | grilo x10 @0.55 +3 s1',
    'lagarta x6 @1.6 | libelula x8 @0.9 +5',
    'besouro x18 @0.5 | tatu x6 @1.5 +6 s1',
    'libelula x14 @0.7 | grilo x16 @0.45 +4 s0',
    'lagarta x8 @1.3 s0 | tatu x8 @1.3 +2 s1 | besouro x10 @0.6 +9',
    'grilo x20 @0.35 | libelula x12 @0.7 +6 | tatu x6 @1.4 +10',
    'tatu x12 @1.1 | lagarta x10 @1.2 +4 | libelula x12 @0.7 +12',
    'arado x1 @1 +3 s1 | tatu x10 @1.2 s0 | grilo x18 @0.4 +8 | lagarta x8 @1.3 +14 | libelula x14 @0.7 +20',
  ] },
};

const out = { _sobre: 'Gerado por tools/gerar-ondas.mjs. spawn -1 = alterna entre todos os spawns do mapa. vida = multiplicador de vida dos inimigos.' };
for (const [id, m] of Object.entries(MAPAS)) {
  out[id] = { farinha: m.farinha, vidas: m.vidas, ondas: m.ondas.map((txt, i) => ({
    vida: +(m.base + m.passo * i).toFixed(2),
    bonus: 30 + i * 6,
    grupos: txt.split('|').map((g) => {
      const t = g.trim().split(/\s+/);
      const gr = { tipo: t[0], qtd: 1, intervalo: 1, atraso: 0, spawn: -1 };
      for (const p of t.slice(1)) { if (p[0] === 'x') gr.qtd = +p.slice(1); if (p[0] === '@') gr.intervalo = +p.slice(1); if (p[0] === '+') gr.atraso = +p.slice(1); if (p[0] === 's') gr.spawn = +p.slice(1); }
      return gr;
    }),
  })) };
}
writeFileSync(join(ROOT, 'data', 'ondas.json'), JSON.stringify(out, null, 1));
console.log('data/ondas.json escrito');

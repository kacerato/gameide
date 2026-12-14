// Partículas do Correio de Balão no formato do EDITOR DE PARTÍCULAS DA IDE (fx/*.particles.json).
//   node games/correio-de-balao/tools/gerar-particulas.mjs [--force]
// 1) escreve fx/<nome>.particles.json só se não existir (depois, o lugar de ajustar é o editor da IDE);
// 2) exporta fx/<nome>_emitter.json (display.newEmitter) com a mesma conversão do botão "Exportar" do editor
//    (src/tools/particles/model.ts → exportSolar), para o build não depender da IDE aberta.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'fx');
mkdirSync(DIR, { recursive: true });

const base = {
  format: 'gameide-particles', version: 1, pixelTexture: false, maxParticles: 60, emissionRate: 30, emitterLifetime: -1,
  lifetime: [0.6, 1.2], speed: [20, 40], direction: -90, spread: 30, gravity: { x: 0, y: 0 },
  radialAcceleration: [0, 0], tangentialAcceleration: [0, 0], linearDamping: 0, sizes: [1, 0.5], sizeVariation: 0.2,
  rotation: [0, 0], spin: [0, 0], colors: ['#ffffffff', '#ffffff00'], blend: 'alpha', area: { distribution: 'uniform', dx: 2, dy: 2 },
};
const FX = {
  fumaca: { texture: 'assets/fx/fumaca.png', maxParticles: 40, lifetime: [0.6, 1.1], speed: [18, 34], direction: 160, spread: 30, gravity: { x: -10, y: -18 }, sizes: [0.35, 0.8, 1.1], colors: ['#fff3e0c8', '#d8c8d070', '#b0a0b800'], area: { distribution: 'uniform', dx: 3, dy: 1 } },
  chuva: { texture: 'assets/fx/gota.png', maxParticles: 160, emissionRate: 140, lifetime: [0.7, 0.9], speed: [380, 460], direction: 108, spread: 4, gravity: { x: 0, y: 120 }, sizes: [1, 1], sizeVariation: 0.25, colors: ['#9fb4ffb0', '#7088d060'], area: { distribution: 'uniform', dx: 340, dy: 4 } },
  faiscas: { texture: 'assets/fx/faisca.png', maxParticles: 18, emissionRate: 200, emitterLifetime: 0.09, lifetime: [0.3, 0.6], speed: [50, 110], direction: -90, spread: 360, gravity: { x: 0, y: 90 }, sizes: [0.9, 0.2], colors: ['#fff6c0ff', '#ffc85700'], blend: 'add', area: { distribution: 'none', dx: 0, dy: 0 } },
  penas: { texture: 'assets/fx/pena.png', maxParticles: 12, emissionRate: 160, emitterLifetime: 0.08, lifetime: [0.6, 1.0], speed: [30, 80], direction: -90, spread: 360, gravity: { x: 0, y: 70 }, sizes: [1.1, 0.8], rotation: [0, 360], spin: [-180, 180], colors: ['#fffcf5ff', '#c9cfe000'], area: { distribution: 'uniform', dx: 4, dy: 3 } },
  confete: { texture: 'assets/fx/faisca.png', maxParticles: 30, emissionRate: 400, emitterLifetime: 0.08, lifetime: [0.6, 1.1], speed: [70, 140], direction: -90, spread: 120, gravity: { x: 0, y: 160 }, sizes: [0.7, 0.4], colors: ['#ffc857ff', '#ef6f5c00'], blend: 'alpha', area: { distribution: 'uniform', dx: 6, dy: 2 } },
};

const f3 = (v) => Math.round(v * 1000) / 1000;
const hexToRgba = (h) => { const s = h.replace('#', ''); return [0, 2, 4, 6].map((i) => (i < s.length ? parseInt(s.slice(i, i + 2), 16) : 255)); };
const mid = (r) => (r[0] + r[1]) / 2, vari = (r) => (r[1] - r[0]) / 2;
const TEX = { 'assets/fx/fumaca.png': 16, 'assets/fx/gota.png': 10, 'assets/fx/faisca.png': 9, 'assets/fx/pena.png': 8 };
function exportSolar(p, texRel, texSize) {
  const c0 = hexToRgba(p.colors[0]).map((v) => f3(v / 255));
  const c1 = hexToRgba(p.colors[p.colors.length - 1]).map((v) => f3(v / 255));
  const life = Math.max(p.lifetime[0], p.lifetime[1]);
  return {
    textureFileName: texRel, emitterType: 0, maxParticles: p.maxParticles, duration: p.emitterLifetime,
    angle: f3(p.direction), angleVariance: f3(p.spread / 2),
    speed: f3(mid(p.speed)), speedVariance: f3(vari(p.speed)),
    particleLifespan: f3(mid(p.lifetime)), particleLifespanVariance: f3(vari(p.lifetime)),
    gravityx: f3(p.gravity.x), gravityy: f3(p.gravity.y),
    radialAcceleration: f3(mid(p.radialAcceleration)), radialAccelVariance: f3(vari(p.radialAcceleration)),
    tangentialAcceleration: f3(mid(p.tangentialAcceleration)), tangentialAccelVariance: f3(vari(p.tangentialAcceleration)),
    sourcePositionVariancex: f3(p.area.distribution === 'none' ? 0 : p.area.dx), sourcePositionVariancey: f3(p.area.distribution === 'none' ? 0 : p.area.dy),
    startParticleSize: f3(p.sizes[0] * texSize), startParticleSizeVariance: f3(p.sizes[0] * texSize * p.sizeVariation),
    finishParticleSize: f3(p.sizes[p.sizes.length - 1] * texSize), finishParticleSizeVariance: 0,
    rotationStart: f3(mid(p.rotation)), rotationStartVariance: f3(vari(p.rotation)),
    rotationEnd: f3(mid(p.rotation) + mid(p.spin) * life), rotationEndVariance: f3(vari(p.spin) * life),
    startColorRed: c0[0], startColorGreen: c0[1], startColorBlue: c0[2], startColorAlpha: c0[3],
    startColorVarianceRed: 0, startColorVarianceGreen: 0, startColorVarianceBlue: 0, startColorVarianceAlpha: 0,
    finishColorRed: c1[0], finishColorGreen: c1[1], finishColorBlue: c1[2], finishColorAlpha: c1[3],
    finishColorVarianceRed: 0, finishColorVarianceGreen: 0, finishColorVarianceBlue: 0, finishColorVarianceAlpha: 0,
    blendFuncSource: 770, blendFuncDestination: p.blend === 'add' ? 1 : 771,
  };
}

const force = process.argv.includes('--force');
for (const [nome, p] of Object.entries(FX)) {
  const f = join(DIR, `${nome}.particles.json`);
  if (force || !existsSync(f)) writeFileSync(f, JSON.stringify({ ...base, ...p }, null, 2) + '\n');
}
for (const f of readdirSync(DIR).filter((x) => x.endsWith('.particles.json'))) {
  const p = { ...base, ...JSON.parse(readFileSync(join(DIR, f), 'utf8')) };
  writeFileSync(join(DIR, f.replace('.particles.json', '_emitter.json')), JSON.stringify(exportSolar(p, p.texture, TEX[p.texture] ?? 16), null, 2));
}
console.log('partículas exportadas em fx/');

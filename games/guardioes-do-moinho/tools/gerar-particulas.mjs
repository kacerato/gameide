// Semeia os emissores de partículas no formato do EDITOR DE PARTÍCULAS da IDE (gameide-particles).
//   node games/guardioes-do-moinho/tools/gerar-particulas.mjs [--force]
// Sem --force não sobrescreve: os ajustes finos são feitos no editor de partículas da IDE.
import { writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets', 'fx');
const base = {
  format: 'gameide-particles', version: 1, pixelTexture: true, texture: 'assets/fx/pixel.png', maxParticles: 200, emissionRate: 30, emitterLifetime: 0.1,
  lifetime: [0.4, 0.8], speed: [30, 80], direction: -90, spread: 360, gravity: { x: 0, y: 0 }, radialAcceleration: [0, 0], tangentialAcceleration: [0, 0],
  linearDamping: 0, sizes: [0.5, 0.25], sizeVariation: 0.2, rotation: [0, 0], spin: [0, 0], colors: ['#ffffffff', '#ffffff00'], blend: 'alpha', area: { distribution: 'none', dx: 0, dy: 0 },
};
const FX = {
  // clima (contínuos, cobrem a largura da tela)
  petalas: { texture: 'assets/fx/petala.png', emitterLifetime: -1, emissionRate: 7, lifetime: [5, 8], speed: [10, 24], direction: 110, spread: 30, gravity: { x: 6, y: 8 }, sizes: [1, 1, 0.8], spin: [-120, 120], rotation: [0, 360], colors: ['#ffc4d8ff', '#ffb0c8ee', '#ffd8e400'], area: { distribution: 'uniform', dx: 260, dy: 4 } },
  folhas: { texture: 'assets/fx/folha.png', emitterLifetime: -1, emissionRate: 6, lifetime: [5, 8], speed: [14, 30], direction: 120, spread: 30, gravity: { x: 10, y: 10 }, sizes: [1, 1, 0.9], spin: [-180, 180], rotation: [0, 360], colors: ['#f0903aff', '#d8602aff', '#c8502a00'], area: { distribution: 'uniform', dx: 260, dy: 4 } },
  neve: { texture: 'assets/fx/floco.png', emitterLifetime: -1, emissionRate: 22, lifetime: [6, 10], speed: [12, 22], direction: 100, spread: 20, gravity: { x: 3, y: 4 }, sizes: [0.6, 0.8, 0.5], sizeVariation: 0.4, spin: [-60, 60], colors: ['#ffffffee', '#f2f8ffee', '#ffffff00'], area: { distribution: 'uniform', dx: 260, dy: 4 } },
  // impactos
  palha: { texture: 'assets/fx/palha.png', speed: [30, 80], spread: 120, direction: -90, gravity: { x: 0, y: 160 }, lifetime: [0.35, 0.7], sizes: [1, 0.8], rotation: [0, 360], spin: [-400, 400], colors: ['#ffe8a8ff', '#e8b860ff', '#d8a04800'] },
  faiscas: { texture: 'assets/fx/pixel.png', blend: 'add', speed: [60, 140], spread: 140, gravity: { x: 0, y: 220 }, lifetime: [0.2, 0.45], linearDamping: 2, sizes: [0.5, 0.25], colors: ['#ffffffff', '#ffd75eff', '#ff803000'] },
  engrenagens: { texture: 'assets/fx/pixel.png', speed: [40, 90], spread: 160, direction: -90, gravity: { x: 0, y: 260 }, lifetime: [0.4, 0.8], sizes: [0.75, 0.5], colors: ['#c3ced8ff', '#8494a3ff', '#4f5c6a00'] },
  abobora: { texture: 'assets/fx/pixel.png', speed: [50, 120], spread: 360, gravity: { x: 0, y: 240 }, lifetime: [0.3, 0.6], linearDamping: 1, sizes: [0.75, 0.4], colors: ['#ffd06aff', '#f39a2cff', '#c4621a00'] },
  brilho: { texture: 'assets/fx/floco.png', blend: 'add', speed: [20, 60], spread: 360, gravity: { x: 0, y: -30 }, lifetime: [0.5, 0.9], sizes: [0.4, 0.8, 0], spin: [-90, 90], colors: ['#ffffffff', '#ffe890ff', '#ffd75e00'] },
  vento: { texture: 'assets/fx/pixel.png', speed: [10, 30], spread: 360, lifetime: [0.3, 0.5], sizes: [0.5, 0.25], colors: ['#ffffffcc', '#e8f4ff00'] },
};
mkdirSync(OUT, { recursive: true });
const force = process.argv.includes('--force');
let n = 0;
for (const [nome, cfg] of Object.entries(FX)) {
  const f = join(OUT, nome + '.particles.json');
  if (!force && existsSync(f)) continue;
  writeFileSync(f, JSON.stringify({ ...base, ...cfg }, null, 2));
  n++;
}
console.log(`${n} emissores escritos em assets/fx/`);

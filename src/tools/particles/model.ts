import { hexToRgba } from '../asset-kit/ui';

export type Blend = 'alpha' | 'add';
export type AreaDist = 'none' | 'uniform' | 'normal' | 'ellipse';
export type Range = [number, number];

/**
 * Emitter parameters. Angles are in degrees in screen space (y down):
 * 0 = right, -90 = up. Sizes are multipliers of the texture size (LÖVE style).
 */
export interface ParticlesFile {
  format: 'gameide-particles';
  version: 1;
  /** Empty texture uses a pixel sprite for new effects and a soft circle for older files. */
  pixelTexture?: boolean;
  texture: string;
  maxParticles: number;
  emissionRate: number;
  /** seconds, -1 = forever */
  emitterLifetime: number;
  lifetime: Range;
  speed: Range;
  direction: number;
  spread: number;
  gravity: { x: number; y: number };
  radialAcceleration: Range;
  tangentialAcceleration: Range;
  linearDamping: number;
  sizes: number[];
  sizeVariation: number;
  rotation: Range;
  spin: Range;
  colors: string[];
  blend: Blend;
  area: { distribution: AreaDist; dx: number; dy: number };
}

export function newParticles(): ParticlesFile {
  return {
    format: 'gameide-particles', version: 1, texture: '', pixelTexture: true, maxParticles: 400, emissionRate: 60, emitterLifetime: -1,
    lifetime: [0.6, 1.4], speed: [60, 140], direction: -90, spread: 40, gravity: { x: 0, y: 60 },
    radialAcceleration: [0, 0], tangentialAcceleration: [0, 0], linearDamping: 0,
    sizes: [1, 0.6, 0.2], sizeVariation: 0.3, rotation: [0, 0], spin: [0, 0],
    colors: ['#fff3a8ff', '#f0783cff', '#c23b3b00'], blend: 'add', area: { distribution: 'uniform', dx: 8, dy: 2 },
  };
}

export const PRESETS: Record<string, Partial<ParticlesFile>> = {
  'Fogo': {},
  'Fumaça': { blend: 'alpha', colors: ['#8b90a8aa', '#4a4e6366', '#1d1f2b00'], sizes: [0.6, 1.6, 2.4], speed: [20, 50], gravity: { x: 10, y: -20 }, lifetime: [1.5, 3], emissionRate: 25, spread: 30 },
  'Faíscas': { colors: ['#ffffffff', '#f7c548ff', '#f0783c00'], sizes: [0.4, 0.1], speed: [150, 320], spread: 360, gravity: { x: 0, y: 300 }, lifetime: [0.3, 0.8], emissionRate: 120, linearDamping: 1 },
  'Chuva': { blend: 'alpha', colors: ['#7cc6f2cc', '#3f7fe0aa'], sizes: [0.25, 0.25], direction: 100, spread: 4, speed: [400, 500], gravity: { x: 0, y: 200 }, lifetime: [0.8, 1.2], emissionRate: 150, area: { distribution: 'uniform', dx: 200, dy: 4 } },
  'Explosão': { emitterLifetime: 0.15, emissionRate: 2000, spread: 360, speed: [80, 260], linearDamping: 3, colors: ['#ffffffff', '#f7c548ff', '#c23b3b88', '#1d1f2b00'], sizes: [1.4, 0.8, 0.1], lifetime: [0.4, 1], gravity: { x: 0, y: 0 } },
  'Magia': { colors: ['#b3f0ffff', '#a05ad8cc', '#5c3d8f00'], sizes: [0.5, 0.8, 0], tangentialAcceleration: [60, 120], radialAcceleration: [-30, -10], spread: 360, speed: [30, 60], gravity: { x: 0, y: 0 }, area: { distribution: 'ellipse', dx: 30, dy: 30 } },
};

export function normalizeParticles(p: Partial<ParticlesFile>): ParticlesFile {
  const d = newParticles();
  return { ...d, ...p, pixelTexture: p.pixelTexture ?? false, gravity: { ...d.gravity, ...(p.gravity ?? {}) }, area: { ...d.area, ...(p.area ?? {}) }, colors: p.colors?.length ? p.colors : d.colors, sizes: p.sizes?.length ? p.sizes : d.sizes, format: 'gameide-particles', version: 1 };
}

/* ------------------------------------------------------------ simulation */

interface P { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; rot: number; spin: number; rad: number; tan: number }

const rnd = (r: Range) => r[0] + Math.random() * (r[1] - r[0]);
function gauss(): number { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

export class ParticleSim {
  ps: P[] = [];
  private acc = 0;
  private t = 0;
  constructor(public cfg: ParticlesFile) {}
  reset() { this.ps = []; this.acc = 0; this.t = 0; }
  get count() { return this.ps.length; }

  private spawn(ox: number, oy: number) {
    const c = this.cfg;
    let x = ox, y = oy;
    const a = c.area;
    if (a.distribution === 'uniform') { x += (Math.random() * 2 - 1) * a.dx; y += (Math.random() * 2 - 1) * a.dy; }
    else if (a.distribution === 'normal') { x += gauss() * a.dx; y += gauss() * a.dy; }
    else if (a.distribution === 'ellipse') { const t = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()); x += Math.cos(t) * a.dx * r; y += Math.sin(t) * a.dy * r; }
    const ang = (c.direction + (Math.random() - 0.5) * c.spread) * Math.PI / 180;
    const sp = rnd(c.speed);
    this.ps.push({
      x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, age: 0, life: Math.max(0.01, rnd(c.lifetime)),
      size: 1 - Math.random() * c.sizeVariation, rot: rnd(c.rotation) * Math.PI / 180, spin: rnd(c.spin) * Math.PI / 180,
      rad: rnd(c.radialAcceleration), tan: rnd(c.tangentialAcceleration),
    });
  }

  /** emitter at (ox, oy) */
  update(dt: number, ox: number, oy: number, emitting = true) {
    const c = this.cfg;
    this.t += dt;
    const alive = c.emitterLifetime < 0 || this.t <= c.emitterLifetime;
    if (emitting && alive) {
      this.acc += dt * c.emissionRate;
      while (this.acc >= 1) { this.acc -= 1; if (this.ps.length < c.maxParticles) this.spawn(ox, oy); }
    }
    const damp = 1 / (1 + dt * c.linearDamping);
    for (const p of this.ps) {
      p.age += dt;
      let dx = p.x - ox, dy = p.y - oy;
      const len = Math.hypot(dx, dy) || 1;
      dx /= len; dy /= len;
      p.vx += (c.gravity.x + dx * p.rad - dy * p.tan) * dt;
      p.vy += (c.gravity.y + dy * p.rad + dx * p.tan) * dt;
      p.vx *= damp; p.vy *= damp;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.rot += p.spin * dt;
    }
    this.ps = this.ps.filter((p) => p.age < p.life);
  }

  /** finished = emitter expired and no particles left (for one-shot effects) */
  get finished() { return this.cfg.emitterLifetime >= 0 && this.t > this.cfg.emitterLifetime && !this.ps.length; }

  draw(g: CanvasRenderingContext2D, tex: CanvasImageSource & { width: number; height: number }) {
    const c = this.cfg;
    const cols = c.colors.map(hexToRgba);
    g.globalCompositeOperation = c.blend === 'add' ? 'lighter' : 'source-over';
    for (const p of this.ps) {
      const t = p.age / p.life;
      const col = lerpList(cols, t);
      const s = lerpScalar(c.sizes, t) * p.size;
      g.globalAlpha = Math.max(0, Math.min(1, col[3] / 255));
      const w = tex.width * s, hh = tex.height * s;
      g.save();
      g.translate(p.x, p.y);
      if (p.rot) g.rotate(p.rot);
      g.drawImage(tintedTexture(tex, col), -w / 2, -hh / 2, w, hh);
      g.restore();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
}

function lerpScalar(v: number[], t: number): number {
  if (v.length === 1) return v[0];
  const f = t * (v.length - 1), i = Math.min(v.length - 2, Math.floor(f));
  return v[i] + (v[i + 1] - v[i]) * (f - i);
}
function lerpList(v: number[][], t: number): number[] {
  if (v.length === 1) return v[0];
  const f = t * (v.length - 1), i = Math.min(v.length - 2, Math.floor(f)), k = f - i;
  return v[i].map((x, j) => x + (v[i + 1][j] - x) * k);
}

/* tinted copies of the texture, quantised so the cache stays small */
const tintCache = new WeakMap<object, Map<number, HTMLCanvasElement>>();
function tintedTexture(tex: CanvasImageSource & { width: number; height: number }, col: number[]): HTMLCanvasElement {
  let m = tintCache.get(tex as object);
  if (!m) tintCache.set(tex as object, (m = new Map()));
  const q = (v: number) => Math.min(15, Math.max(0, Math.round(v / 17)));
  const key = (q(col[0]) << 8) | (q(col[1]) << 4) | q(col[2]);
  let c = m.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = tex.width; c.height = tex.height;
    const g = c.getContext('2d')!;
    g.drawImage(tex, 0, 0);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = `rgb(${q(col[0]) * 17},${q(col[1]) * 17},${q(col[2]) * 17})`;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(tex, 0, 0);
    m.set(key, c);
  }
  return c;
}

export function defaultTexture(size = 32, pixel = false): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  if (pixel) {
    g.fillStyle = '#ffffff';
    g.fillRect(size/4, size/4, size/2, size/2);
    return c;
  }
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.5, 'rgba(255,255,255,0.6)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  return c;
}

/* --------------------------------------------------------------- exporters */

const f3 = (n: number) => +n.toFixed(3);

export function exportLove(p: ParticlesFile, src: string, texRel: string): string {
  const cols = p.colors.map(hexToRgba).flatMap((c) => c.map((v) => f3(v / 255)));
  const rad = (d: number) => `math.rad(${f3(d)})`;
  return `-- Gerado pelo GameIDE a partir de ${src}. Edite o .particles.json, não este arquivo.
local M = { blend = "${p.blend === 'add' ? 'add' : 'alpha'}" }

function M.new(image)
  image = image or love.graphics.newImage(${JSON.stringify(texRel)})
  local ps = love.graphics.newParticleSystem(image, ${p.maxParticles})
  ps:setEmissionRate(${f3(p.emissionRate)})
  ps:setEmitterLifetime(${f3(p.emitterLifetime)})
  ps:setParticleLifetime(${f3(p.lifetime[0])}, ${f3(p.lifetime[1])})
  ps:setDirection(${rad(p.direction)})
  ps:setSpread(${rad(p.spread)})
  ps:setSpeed(${f3(p.speed[0])}, ${f3(p.speed[1])})
  ps:setLinearAcceleration(${f3(p.gravity.x)}, ${f3(p.gravity.y)}, ${f3(p.gravity.x)}, ${f3(p.gravity.y)})
  ps:setRadialAcceleration(${f3(p.radialAcceleration[0])}, ${f3(p.radialAcceleration[1])})
  ps:setTangentialAcceleration(${f3(p.tangentialAcceleration[0])}, ${f3(p.tangentialAcceleration[1])})
  ps:setLinearDamping(${f3(p.linearDamping)}, ${f3(p.linearDamping)})
  ps:setSizes(${p.sizes.slice(0, 8).map(f3).join(', ')})
  ps:setSizeVariation(${f3(p.sizeVariation)})
  ps:setRotation(${rad(p.rotation[0])}, ${rad(p.rotation[1])})
  ps:setSpin(${rad(p.spin[0])}, ${rad(p.spin[1])})
  ps:setColors(${cols.slice(0, 32).join(', ')})
  ps:setEmissionArea("${p.area.distribution === 'ellipse' ? 'ellipse' : p.area.distribution}", ${f3(p.area.dx)}, ${f3(p.area.dy)})
  ps:start()
  return ps
end

-- desenha respeitando o modo de mistura do efeito
function M.draw(ps, x, y)
  local mode, alpha = love.graphics.getBlendMode()
  love.graphics.setBlendMode(M.blend)
  love.graphics.draw(ps, x or 0, y or 0)
  love.graphics.setBlendMode(mode, alpha)
end

return M
`;
}

/** Solar2D display.newEmitter() parameters (Particle Designer keys). */
export function exportSolar(p: ParticlesFile, texRel: string, texSize = 32): Record<string, unknown> {
  const c0 = hexToRgba(p.colors[0]).map((v) => f3(v / 255));
  const c1 = hexToRgba(p.colors[p.colors.length - 1]).map((v) => f3(v / 255));
  const mid = (r: Range) => (r[0] + r[1]) / 2, vari = (r: Range) => (r[1] - r[0]) / 2;
  const life = Math.max(p.lifetime[0], p.lifetime[1]);
  return {
    textureFileName: texRel,
    emitterType: 0,
    maxParticles: p.maxParticles,
    duration: p.emitterLifetime,
    // Solar2D: angle in screen space, -90 = up (same convention as this editor)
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
    blendFuncSource: 770, // GL_SRC_ALPHA
    blendFuncDestination: p.blend === 'add' ? 1 : 771, // GL_ONE (aditivo) / GL_ONE_MINUS_SRC_ALPHA
  };
}

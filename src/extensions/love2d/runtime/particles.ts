import { multi, arr } from './common';

interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; maxLife: number;
  ax: number; ay: number; radial: number; tangential: number; damping: number;
  sizeStart: number; size: number; sizeVar: number;
  rotation: number; spin: number; angle: number;
  originX: number; originY: number;
  color: number[]; quad: number;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** love.graphics.ParticleSystem (CPU simulation, drawn by Graphics) */
export class ParticleSystem {
  tex: number;
  bufferSize: number;
  private ps: Particle[] = [];
  // LÖVE: a new ParticleSystem is already active (emits as soon as it has an emission rate)
  private active = true;
  private paused = false;
  private emitAcc = 0;
  private emitterLife = -1;
  private emitterAge = 0;
  rate = 0;
  lifeMin = 0; lifeMax = 0;
  px = 0; py = 0; prevX = 0; prevY = 0;
  direction = 0; spread = 0;
  speedMin = 0; speedMax = 0;
  laxMin = 0; layMin = 0; laxMax = 0; layMax = 0;
  radialMin = 0; radialMax = 0;
  tanMin = 0; tanMax = 0;
  dampMin = 0; dampMax = 0;
  sizes = [1]; sizeVariation = 0;
  rotMin = 0; rotMax = 0; spinMin = 0; spinMax = 0; spinVariation = 0;
  relativeRotation = false;
  offsetX: number | undefined; offsetY: number | undefined;
  colors: number[][] = [[1, 1, 1, 1]];
  quads: number[] = [];
  insertMode = 'top';
  area = { dist: 'none', dx: 0, dy: 0, angle: 0, relative: false };

  constructor(tex: number, size: number) { this.tex = tex; this.bufferSize = Math.max(1, size); }

  clone(): ParticleSystem {
    const c = new ParticleSystem(this.tex, this.bufferSize);
    for (const k of Object.keys(this) as (keyof this)[]) {
      if (k === 'ps' as any) continue;
      const v = this[k];
      (c as any)[k] = Array.isArray(v) ? JSON.parse(JSON.stringify(v)) : (v && typeof v === 'object') ? { ...v } : v;
    }
    (c as any).ps = [];
    c.active = false;
    return c;
  }

  live() { return this.ps; }

  private spawn() {
    if (this.ps.length >= this.bufferSize) return;
    const life = rand(this.lifeMin, this.lifeMax || this.lifeMin);
    const dir = this.direction + rand(-this.spread / 2, this.spread / 2);
    const speed = rand(this.speedMin, this.speedMax);
    let x = this.px, y = this.py;
    const a = this.area;
    if (a.dist !== 'none') {
      let ox = 0, oy = 0;
      if (a.dist === 'uniform') { ox = rand(-a.dx, a.dx); oy = rand(-a.dy, a.dy); }
      else if (a.dist === 'normal') { ox = gauss() * a.dx; oy = gauss() * a.dy; }
      else if (a.dist === 'ellipse') { const t = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()); ox = Math.cos(t) * a.dx * r; oy = Math.sin(t) * a.dy * r; }
      else if (a.dist === 'borderellipse') { const t = Math.random() * Math.PI * 2; ox = Math.cos(t) * a.dx; oy = Math.sin(t) * a.dy; }
      else if (a.dist === 'borderrectangle') { const per = 4 * (a.dx + a.dy); let p = Math.random() * per; if (p < 2 * a.dx) { ox = p - a.dx; oy = -a.dy; } else if ((p -= 2 * a.dx) < 2 * a.dy) { ox = a.dx; oy = p - a.dy; } else if ((p -= 2 * a.dy) < 2 * a.dx) { ox = a.dx - p; oy = a.dy; } else { p -= 2 * a.dx; ox = -a.dx; oy = a.dy - p; } }
      const c = Math.cos(a.angle), s = Math.sin(a.angle);
      x += ox * c - oy * s; y += ox * s + oy * c;
    }
    const sizeStart = this.sizes[0] ?? 1;
    const rot = rand(this.rotMin, this.rotMax);
    const p: Particle = {
      x, y, vx: Math.cos(dir) * speed, vy: Math.sin(dir) * speed,
      life, maxLife: life,
      ax: rand(this.laxMin, this.laxMax), ay: rand(this.layMin, this.layMax),
      radial: rand(this.radialMin, this.radialMax), tangential: rand(this.tanMin, this.tanMax), damping: rand(this.dampMin, this.dampMax),
      sizeStart, size: sizeStart, sizeVar: rand(-this.sizeVariation, this.sizeVariation),
      rotation: rot, angle: rot, spin: rand(this.spinMin, this.spinMax) * (1 - Math.random() * this.spinVariation),
      originX: this.px, originY: this.py,
      color: [...this.colors[0]], quad: this.quads[0] ?? 0,
    };
    if (this.relativeRotation) p.rotation = dir + rot;
    if (this.insertMode === 'bottom') this.ps.unshift(p);
    else if (this.insertMode === 'random') this.ps.splice(Math.floor(Math.random() * (this.ps.length + 1)), 0, p);
    else this.ps.push(p);
  }

  update(dt: number) {
    if (dt <= 0 || this.paused) return;
    for (let i = this.ps.length - 1; i >= 0; i--) {
      const p = this.ps[i];
      p.life -= dt;
      if (p.life <= 0) { this.ps.splice(i, 1); continue; }
      const rx = p.x - p.originX, ry = p.y - p.originY;
      const rl = Math.hypot(rx, ry) || 1;
      const nx = rx / rl, ny = ry / rl;
      let ax = p.ax + nx * p.radial - ny * p.tangential;
      let ay = p.ay + ny * p.radial + nx * p.tangential;
      p.vx += ax * dt; p.vy += ay * dt;
      const damp = 1 / (1 + p.damping * dt);
      p.vx *= damp; p.vy *= damp;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.angle += p.spin * dt;
      const t = 1 - p.life / p.maxLife;
      // sizes interpolation
      const ns = this.sizes.length;
      if (ns > 1) {
        const s = t * (ns - 1), k = Math.min(ns - 2, Math.floor(s)), f = s - k;
        p.size = this.sizes[k] + (this.sizes[k + 1] - this.sizes[k]) * f;
      } else p.size = this.sizes[0] ?? 1;
      p.size *= 1 + p.sizeVar;
      // colors interpolation
      const nc = this.colors.length;
      if (nc > 1) {
        const s = t * (nc - 1), k = Math.min(nc - 2, Math.floor(s)), f = s - k;
        const a = this.colors[k], b = this.colors[k + 1];
        for (let j = 0; j < 4; j++) p.color[j] = a[j] + (b[j] - a[j]) * f;
      }
      if (this.quads.length > 1) p.quad = this.quads[Math.min(this.quads.length - 1, Math.floor(t * this.quads.length))];
      p.rotation = this.relativeRotation ? Math.atan2(p.vy, p.vx) + p.angle : p.angle;
    }
    if (this.active) {
      if (this.rate > 0) {
        this.emitAcc += dt * this.rate;
        const n = Math.floor(this.emitAcc);
        this.emitAcc -= n;
        for (let i = 0; i < n; i++) {
          // spread spawn positions along the emitter's movement
          const f = n > 1 ? i / n : 1;
          const sx = this.px, sy = this.py;
          this.px = this.prevX + (sx - this.prevX) * f; this.py = this.prevY + (sy - this.prevY) * f;
          this.spawn();
          this.px = sx; this.py = sy;
        }
      }
      if (this.emitterLife >= 0) {
        this.emitterAge += dt;
        if (this.emitterAge >= this.emitterLife) { this.active = false; this.emitterAge = 0; }
      }
    }
    this.prevX = this.px; this.prevY = this.py;
  }

  /** generic method dispatcher used by the Lua binding */
  call(name: string, a: any[]): unknown {
    const n = (i: number, d = 0) => (typeof a[i] === 'number' ? a[i] : d);
    switch (name) {
      case 'start': this.active = true; this.paused = false; this.emitterAge = 0; return;
      case 'stop': this.active = false; this.emitterAge = 0; return;
      case 'pause': this.paused = true; return;
      case 'reset': this.ps = []; this.emitAcc = 0; this.emitterAge = 0; return;
      case 'emit': for (let i = 0; i < n(0); i++) this.spawn(); return;
      case 'update': this.update(n(0)); return;
      case 'isActive': return this.active && !this.paused;
      case 'isPaused': return this.paused;
      case 'isStopped': return !this.active && !this.paused;
      case 'isEmpty': return this.ps.length === 0;
      case 'isFull': return this.ps.length >= this.bufferSize;
      case 'getCount': return this.ps.length;
      case 'setEmissionRate': this.rate = n(0); return;
      case 'getEmissionRate': return this.rate;
      case 'setEmitterLifetime': this.emitterLife = n(0, -1); return;
      case 'getEmitterLifetime': return this.emitterLife;
      case 'setParticleLifetime': this.lifeMin = n(0); this.lifeMax = n(1, this.lifeMin); return;
      case 'getParticleLifetime': return multi(this.lifeMin, this.lifeMax);
      case 'setPosition': this.px = n(0); this.py = n(1); this.prevX = this.px; this.prevY = this.py; return;
      case 'moveTo': this.px = n(0); this.py = n(1); return;
      case 'getPosition': return multi(this.px, this.py);
      case 'setDirection': this.direction = n(0); return;
      case 'getDirection': return this.direction;
      case 'setSpread': this.spread = n(0); return;
      case 'getSpread': return this.spread;
      case 'setSpeed': this.speedMin = n(0); this.speedMax = n(1, this.speedMin); return;
      case 'getSpeed': return multi(this.speedMin, this.speedMax);
      case 'setLinearAcceleration': this.laxMin = n(0); this.layMin = n(1); this.laxMax = n(2, this.laxMin); this.layMax = n(3, this.layMin); return;
      case 'getLinearAcceleration': return multi(this.laxMin, this.layMin, this.laxMax, this.layMax);
      case 'setRadialAcceleration': this.radialMin = n(0); this.radialMax = n(1, this.radialMin); return;
      case 'getRadialAcceleration': return multi(this.radialMin, this.radialMax);
      case 'setTangentialAcceleration': this.tanMin = n(0); this.tanMax = n(1, this.tanMin); return;
      case 'getTangentialAcceleration': return multi(this.tanMin, this.tanMax);
      case 'setLinearDamping': this.dampMin = n(0); this.dampMax = n(1, this.dampMin); return;
      case 'getLinearDamping': return multi(this.dampMin, this.dampMax);
      case 'setSizes': this.sizes = a.filter((x) => typeof x === 'number').slice(0, 8); if (!this.sizes.length) this.sizes = [1]; return;
      case 'getSizes': return multi(...this.sizes);
      case 'setSizeVariation': this.sizeVariation = n(0); return;
      case 'getSizeVariation': return this.sizeVariation;
      case 'setRotation': this.rotMin = n(0); this.rotMax = n(1, this.rotMin); return;
      case 'getRotation': return multi(this.rotMin, this.rotMax);
      case 'setSpin': this.spinMin = n(0); this.spinMax = n(1, this.spinMin); return;
      case 'getSpin': return multi(this.spinMin, this.spinMax);
      case 'setSpinVariation': this.spinVariation = n(0); return;
      case 'getSpinVariation': return this.spinVariation;
      case 'setRelativeRotation': this.relativeRotation = !!a[0]; return;
      case 'hasRelativeRotation': return this.relativeRotation;
      case 'setOffset': this.offsetX = n(0); this.offsetY = n(1); return;
      case 'getOffset': return multi(this.offsetX ?? 0, this.offsetY ?? 0);
      case 'setBufferSize': this.bufferSize = Math.max(1, n(0)); this.ps.length = Math.min(this.ps.length, this.bufferSize); return;
      case 'getBufferSize': return this.bufferSize;
      case 'setInsertMode': this.insertMode = String(a[0]); return;
      case 'getInsertMode': return this.insertMode;
      case 'setEmissionArea': case 'setAreaSpread':
        this.area = { dist: String(a[0] ?? 'none'), dx: n(1), dy: n(2), angle: n(3), relative: !!a[4] }; return;
      case 'getEmissionArea': case 'getAreaSpread': return multi(this.area.dist, this.area.dx, this.area.dy, this.area.angle, this.area.relative);
      case 'setColors': {
        const f = arr<number>(a[0]);
        const cols: number[][] = [];
        for (let i = 0; i + 2 < f.length; i += 4) cols.push([f[i], f[i + 1], f[i + 2], f[i + 3] ?? 1]);
        this.colors = cols.length ? cols.slice(0, 8) : [[1, 1, 1, 1]];
        return;
      }
      case 'getColors': return this.colors;
      case 'setQuads': this.quads = arr<number>(a[0]); return;
      case 'setTexture': this.tex = n(0); return;
    }
    throw new Error(`ParticleSystem:${name} não é suportado no preview web`);
  }
}

function gauss() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

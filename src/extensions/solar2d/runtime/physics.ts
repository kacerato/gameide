/**
 * 2D rigid-body physics for the Solar2D web preview (no Box2D available).
 *
 * Supported: static/dynamic/kinematic bodies with rotation (angular velocity,
 * inertia, torque, contact-induced spin), convex polygon fixtures (rect/box
 * with angle, `shape` up to any vertex count — concave input becomes its
 * convex hull), circles, chains/edges (thin segments), several fixtures per
 * body, gravity/gravityScale, damping, restitution, Coulomb friction, sensors,
 * collision filters, forces/impulses/torque, collision began/ended events and
 * hybrid/debug drawing. Narrow phase: SAT with reference-face clipping
 * (up to 2 contact points), sequential impulses.
 * Not supported: joints, preCollision/postCollision, sleeping, continuous
 * collision (very fast bodies may tunnel through thin shapes).
 *
 * Units: positions px, velocities px/s, rotation degrees (clockwise, y down),
 * angular velocity internally rad/s (API in deg/s), mass kg (density × m²),
 * inertia kg·px².
 */

type BodyType = 'static' | 'dynamic' | 'kinematic';
type Vec = { x: number; y: number };

interface Fixture {
  uid: number;
  index: number; // 1-based element index
  kind: 'poly' | 'circle';
  /** local vertices (poly) relative to body origin, CCW in y-down screen space after normalization */
  verts: Vec[];
  normals: Vec[];
  /** circle: local center + radius */
  cx: number; cy: number; r: number;
  density: number; friction: number; bounce: number;
  sensor: boolean;
  cat: number; mask: number; group: number;
  // world cache
  wv: Vec[]; wn: Vec[]; wcx: number; wcy: number;
  minX: number; minY: number; maxX: number; maxY: number;
}

interface Body {
  id: number;
  type: BodyType;
  x: number; y: number; rot: number; // rot degrees
  vx: number; vy: number; w: number; // w rad/s
  fx: number; fy: number; torque: number;
  fixtures: Fixture[];
  mass: number; invMass: number; inertia: number; invI: number;
  gravityScale: number; linearDamping: number; angularDamping: number;
  fixedRotation: boolean; sensor: boolean; active: boolean; bullet: boolean; awake: boolean; sleepingAllowed: boolean;
}

interface Contact { rax: number; ray: number; rbx: number; rby: number; depth: number; px: number; py: number; nMass: number; tMass: number; bias: number; jn: number; jt: number }
interface Manifold { a: Body; b: Body; fa: Fixture; fb: Fixture; nx: number; ny: number; points: { x: number; y: number; depth: number }[] }

const DEG = Math.PI / 180;

export class Physics {
  private bodies = new Map<number, Body>();
  private nextBody = 1;
  private nextFix = 1;
  gx = 0; gy = 9.8;
  ppm = 30;
  private contacts = new Map<string, { a: number; b: number; ea: number; eb: number }>();
  events: string[] = [];
  private pendingEnded: string[] = [];

  reset() { this.bodies.clear(); this.contacts.clear(); this.events = []; this.pendingEnded = []; this.gx = 0; this.gy = 9.8; this.ppm = 30; }

  add(type: string, x: number, y: number, rot: number): number {
    const id = this.nextBody++;
    this.bodies.set(id, {
      id, type: normType(type), x, y, rot, vx: 0, vy: 0, w: 0, fx: 0, fy: 0, torque: 0, fixtures: [],
      mass: 0, invMass: 0, inertia: 1, invI: 0, gravityScale: 1, linearDamping: 0, angularDamping: 0,
      fixedRotation: false, sensor: false, active: true, bullet: false, awake: true, sleepingAllowed: true,
    });
    return id;
  }

  private addFixture(b: Body, f: Omit<Fixture, 'uid' | 'index' | 'wv' | 'wn' | 'wcx' | 'wcy' | 'minX' | 'minY' | 'maxX' | 'maxY'>) {
    b.fixtures.push({ ...f, uid: this.nextFix++, index: 0, wv: [], wn: [], wcx: 0, wcy: 0, minX: 0, minY: 0, maxX: 0, maxY: 0 });
  }

  /** rect (w×h centered at ox,oy rotated by angle°) or circle (r at ox,oy) */
  shape(id: number, shape: string, w: number, h: number, r: number, ox: number, oy: number, density: number, friction: number, bounce: number, sensor: boolean, cat: number, mask: number, group: number, angle = 0, index = 0) {
    const b = this.bodies.get(id);
    if (!b) return;
    const base = { density, friction, bounce, sensor: !!sensor, cat, mask, group };
    if (shape === 'circle') {
      this.addFixture(b, { ...base, kind: 'circle', verts: [], normals: [], cx: ox, cy: oy, r: Math.abs(r) });
    } else {
      const hw = Math.abs(w) / 2, hh = Math.abs(h) / 2;
      const c = Math.cos(angle * DEG), s = Math.sin(angle * DEG);
      const pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => ({ x: ox + x * c - y * s, y: oy + x * s + y * c }));
      this.addPoly(b, pts, base);
    }
    this.finishShape(b, index);
  }

  /** convex polygon from a flat "x1,y1,x2,y2,..." list (concave input -> convex hull) */
  poly(id: number, flat: string, density: number, friction: number, bounce: number, sensor: boolean, cat: number, mask: number, group: number, index = 0) {
    const b = this.bodies.get(id);
    if (!b) return;
    const pts = parsePts(flat);
    if (pts.length < 3) return;
    this.addPoly(b, hull(pts), { density, friction, bounce, sensor: !!sensor, cat, mask, group });
    this.finishShape(b, index);
  }

  /** chain/edge: each segment becomes a thin box (all share the same element index) */
  chain(id: number, flat: string, loop: boolean, density: number, friction: number, bounce: number, sensor: boolean, cat: number, mask: number, group: number, index = 0) {
    const b = this.bodies.get(id);
    if (!b) return;
    const pts = parsePts(flat);
    if (loop && pts.length > 2) pts.push(pts[0]);
    const base = { density, friction, bounce, sensor: !!sensor, cat, mask, group };
    const n0 = b.fixtures.length;
    for (let i = 0; i + 1 < pts.length; i++) {
      const p = pts[i], q = pts[i + 1];
      const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy);
      if (len < 1e-6) continue;
      const nx = (-dy / len) * 0.5, ny = (dx / len) * 0.5; // 1 px thick
      this.addPoly(b, [{ x: p.x - nx, y: p.y - ny }, { x: q.x - nx, y: q.y - ny }, { x: q.x + nx, y: q.y + ny }, { x: p.x + nx, y: p.y + ny }], base);
    }
    const idx = index || this.elementCount(b, n0) + 1;
    for (let i = n0; i < b.fixtures.length; i++) b.fixtures[i].index = idx;
    this.updateMass(b);
  }

  private elementCount(b: Body, upto: number): number {
    let m = 0;
    for (let i = 0; i < upto; i++) m = Math.max(m, b.fixtures[i].index);
    return m;
  }

  private finishShape(b: Body, index: number) {
    const f = b.fixtures[b.fixtures.length - 1];
    f.index = index || this.elementCount(b, b.fixtures.length - 1) + 1;
    this.updateMass(b);
  }

  private addPoly(b: Body, pts: Vec[], base: Pick<Fixture, 'density' | 'friction' | 'bounce' | 'sensor' | 'cat' | 'mask' | 'group'>) {
    // orientation: make the signed area positive (clockwise on screen with y down) so edge normals point outward
    if (signedArea(pts) < 0) pts.reverse();
    const normals = pts.map((p, i) => {
      const q = pts[(i + 1) % pts.length];
      const ex = q.x - p.x, ey = q.y - p.y, l = Math.hypot(ex, ey) || 1;
      return { x: ey / l, y: -ex / l };
    });
    this.addFixture(b, { ...base, kind: 'poly', verts: pts, normals, cx: 0, cy: 0, r: 0 });
  }

  remove(id: number) {
    if (!this.bodies.delete(id)) return;
    for (const [k, c] of this.contacts) {
      if (c.a === id || c.b === id) {
        this.contacts.delete(k);
        this.pendingEnded.push(`ended|${c.a}|${c.b}|${c.ea}|${c.eb}|0|0`);
      }
    }
  }

  private updateMass(b: Body) {
    const s2 = this.ppm * this.ppm;
    let m = 0, I = 0;
    for (const f of b.fixtures) {
      if (f.kind === 'circle') {
        const fm = (f.density * Math.PI * f.r * f.r) / s2;
        m += fm;
        I += fm * (f.r * f.r / 2 + f.cx * f.cx + f.cy * f.cy);
      } else {
        const { area, inertia } = polyMass(f.verts);
        const fm = (f.density * area) / s2;
        m += fm;
        I += area > 0 ? (fm * inertia) / area : 0;
      }
    }
    b.mass = m > 0 ? m : 1;
    b.inertia = I > 0 ? I : b.mass * 100;
    const dyn = b.type === 'dynamic';
    b.invMass = dyn ? 1 / b.mass : 0;
    b.invI = dyn && !b.fixedRotation ? 1 / b.inertia : 0;
  }

  teleport(id: number, x: number, y: number, rot: number) {
    const b = this.bodies.get(id);
    if (b) { b.x = x; b.y = y; b.rot = rot; }
  }

  set(id: number, key: string, v: unknown) {
    const b = this.bodies.get(id);
    if (!b) return;
    const n = Number(v);
    switch (key) {
      case 'vx': b.vx = n; break;
      case 'vy': b.vy = n; break;
      case 'angularVelocity': b.w = n * DEG; break;
      case 'bodyType': b.type = normType(String(v)); this.updateMass(b); if (b.type === 'static') { b.vx = b.vy = b.w = 0; } break;
      case 'isSensor': b.sensor = !!v; for (const f of b.fixtures) f.sensor = !!v; break;
      case 'gravityScale': b.gravityScale = n; break;
      case 'linearDamping': b.linearDamping = n; break;
      case 'angularDamping': b.angularDamping = n; break;
      case 'isFixedRotation': b.fixedRotation = !!v; if (v) b.w = 0; this.updateMass(b); break;
      case 'isAwake': b.awake = !!v; break;
      case 'isBullet': b.bullet = !!v; break;
      case 'isBodyActive': b.active = !!v; break;
      case 'isSleepingAllowed': b.sleepingAllowed = !!v; break;
    }
  }

  get(id: number, key: string): unknown {
    const b = this.bodies.get(id);
    if (!b) return undefined;
    switch (key) {
      case 'x': return b.x;
      case 'y': return b.y;
      case 'rotation': return b.rot;
      case 'vx': return b.vx;
      case 'vy': return b.vy;
      case 'angularVelocity': return b.w / DEG;
      case 'bodyType': return b.type;
      case 'isSensor': return b.sensor;
      case 'gravityScale': return b.gravityScale;
      case 'linearDamping': return b.linearDamping;
      case 'angularDamping': return b.angularDamping;
      case 'isFixedRotation': return b.fixedRotation;
      case 'isAwake': return b.awake;
      case 'isBullet': return b.bullet;
      case 'isBodyActive': return b.active;
      case 'isSleepingAllowed': return b.sleepingAllowed;
      case 'mass': return b.mass;
    }
    return undefined;
  }

  force(id: number, fx: number, fy: number, px?: number, py?: number) {
    const b = this.bodies.get(id);
    if (!b) return;
    b.fx += fx; b.fy += fy;
    if (px != null && py != null) b.torque += ((px - b.x) * fy - (py - b.y) * fx) / this.ppm;
  }
  impulse(id: number, ix: number, iy: number, px?: number, py?: number) {
    const b = this.bodies.get(id);
    if (!b || b.type !== 'dynamic') return;
    const jx = ix * this.ppm, jy = iy * this.ppm; // N·s -> kg·px/s
    b.vx += jx * b.invMass;
    b.vy += jy * b.invMass;
    if (px != null && py != null) b.w += b.invI * ((px - b.x) * jy - (py - b.y) * jx);
  }
  torque(id: number, t: number) { const b = this.bodies.get(id); if (b) b.torque += t; }
  angularImpulse(id: number, t: number) {
    const b = this.bodies.get(id);
    if (!b || b.type !== 'dynamic') return;
    b.w += t * this.ppm * this.ppm * b.invI;
  }

  /** advance the simulation by dtMs; returns the number of queued collision events */
  step(dtMs: number): number {
    this.events = this.pendingEnded;
    this.pendingEnded = [];
    const dt = Math.min(Math.max(dtMs, 0), 50) / 1000;
    if (dt > 0) {
      const sub = Math.max(1, Math.ceil(dt / (1 / 120)));
      const h = dt / sub;
      const touching = new Map<string, Manifold>();
      for (let i = 0; i < sub; i++) this.substep(h, touching);
      for (const b of this.bodies.values()) { b.fx = b.fy = b.torque = 0; }
      for (const [k, m] of touching) {
        if (!this.contacts.has(k)) {
          this.contacts.set(k, { a: m.a.id, b: m.b.id, ea: m.fa.index, eb: m.fb.index });
          const p = m.points[0] ?? { x: 0, y: 0 };
          this.events.push(`began|${m.a.id}|${m.b.id}|${m.fa.index}|${m.fb.index}|${fmt(p.x)}|${fmt(p.y)}`);
        }
      }
      for (const [k, c] of this.contacts) {
        if (!touching.has(k)) {
          this.contacts.delete(k);
          this.events.push(`ended|${c.a}|${c.b}|${c.ea}|${c.eb}|0|0`);
        }
      }
    }
    return this.events.length;
  }

  takeEvent(i: number): string { return this.events[i] ?? ''; }

  private syncFixtures(b: Body) {
    const c = Math.cos(b.rot * DEG), s = Math.sin(b.rot * DEG);
    for (const f of b.fixtures) {
      if (f.kind === 'circle') {
        f.wcx = b.x + f.cx * c - f.cy * s;
        f.wcy = b.y + f.cx * s + f.cy * c;
        f.minX = f.wcx - f.r; f.maxX = f.wcx + f.r; f.minY = f.wcy - f.r; f.maxY = f.wcy + f.r;
      } else {
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        f.wv = f.verts.map((v) => {
          const x = b.x + v.x * c - v.y * s, y = b.y + v.x * s + v.y * c;
          if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
          return { x, y };
        });
        f.wn = f.normals.map((n) => ({ x: n.x * c - n.y * s, y: n.x * s + n.y * c }));
        f.minX = minX; f.maxX = maxX; f.minY = minY; f.maxY = maxY;
      }
    }
  }

  private substep(h: number, touching: Map<string, Manifold>) {
    const ppm = this.ppm;
    const list = [...this.bodies.values()].filter((b) => b.active);
    // integrate velocities
    for (const b of list) {
      if (b.type !== 'dynamic' || !b.awake) continue;
      b.vx += (this.gx * ppm * b.gravityScale + b.fx * ppm * b.invMass) * h;
      b.vy += (this.gy * ppm * b.gravityScale + b.fy * ppm * b.invMass) * h;
      b.w += b.torque * ppm * ppm * b.invI * h;
      if (b.linearDamping > 0) { const d = 1 / (1 + h * b.linearDamping); b.vx *= d; b.vy *= d; }
      if (b.angularDamping > 0) b.w *= 1 / (1 + h * b.angularDamping);
    }
    for (const b of list) this.syncFixtures(b);
    // collide
    const manifolds: Manifold[] = [];
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (a.type !== 'dynamic' && b.type !== 'dynamic') continue;
        for (const fa of a.fixtures) for (const fb of b.fixtures) {
          if (fa.maxX < fb.minX || fb.maxX < fa.minX || fa.maxY < fb.minY || fb.maxY < fa.minY) continue;
          if (!filterOk(fa, fb)) continue;
          const m = collide(a, fa, b, fb);
          if (!m || !m.points.length) continue;
          const key = fa.uid < fb.uid ? `${fa.uid}:${fb.uid}` : `${fb.uid}:${fa.uid}`;
          touching.set(key, m);
          if (!fa.sensor && !fb.sensor) manifolds.push(m);
        }
      }
    }
    // prepare contacts
    const threshold = 1 * ppm;
    const prepared = manifolds.map((m) => {
      const { a, b, nx, ny } = m;
      const tx = -ny, ty = nx;
      const e = Math.max(m.fa.bounce, m.fb.bounce);
      const mu = Math.sqrt(m.fa.friction * m.fb.friction);
      const cs: Contact[] = m.points.map((p) => {
        const rax = p.x - a.x, ray = p.y - a.y, rbx = p.x - b.x, rby = p.y - b.y;
        const rnA = rax * ny - ray * nx, rnB = rbx * ny - rby * nx;
        const kN = a.invMass + b.invMass + a.invI * rnA * rnA + b.invI * rnB * rnB;
        const rtA = rax * ty - ray * tx, rtB = rbx * ty - rby * tx;
        const kT = a.invMass + b.invMass + a.invI * rtA * rtA + b.invI * rtB * rtB;
        // relative normal velocity for restitution
        const vrx = b.vx - b.w * rby - (a.vx - a.w * ray);
        const vry = b.vy + b.w * rbx - (a.vy + a.w * rax);
        const vn = vrx * nx + vry * ny;
        return { rax, ray, rbx, rby, depth: p.depth, px: p.x, py: p.y, nMass: kN > 0 ? 1 / kN : 0, tMass: kT > 0 ? 1 / kT : 0, bias: vn < -threshold ? -e * vn : 0, jn: 0, jt: 0 };
      });
      return { m, cs, tx, ty, mu };
    });
    // sequential impulses
    for (let it = 0; it < 10; it++) {
      for (const { m, cs, tx, ty, mu } of prepared) {
        const { a, b, nx, ny } = m;
        for (const c of cs) {
          let vrx = b.vx - b.w * c.rby - (a.vx - a.w * c.ray);
          let vry = b.vy + b.w * c.rbx - (a.vy + a.w * c.rax);
          const vn = vrx * nx + vry * ny;
          let dj = c.nMass * (-vn + c.bias);
          const jn0 = c.jn;
          c.jn = Math.max(jn0 + dj, 0);
          dj = c.jn - jn0;
          applyImpulse(a, b, c, dj * nx, dj * ny);
          // friction
          vrx = b.vx - b.w * c.rby - (a.vx - a.w * c.ray);
          vry = b.vy + b.w * c.rbx - (a.vy + a.w * c.rax);
          const vt = vrx * tx + vry * ty;
          let dt = c.tMass * -vt;
          const maxF = mu * c.jn;
          const jt0 = c.jt;
          c.jt = Math.max(-maxF, Math.min(maxF, jt0 + dt));
          dt = c.jt - jt0;
          applyImpulse(a, b, c, dt * tx, dt * ty);
        }
      }
    }
    // integrate positions
    for (const b of list) {
      if (b.type === 'static') continue;
      b.x += b.vx * h;
      b.y += b.vy * h;
      if (!b.fixedRotation) b.rot += (b.w / DEG) * h;
    }
    // positional correction at each contact point (linear + angular, so resting bodies settle flat)
    for (const { m, cs } of prepared) {
      const { a, b, nx, ny } = m;
      for (const c of cs) {
        const corr = Math.max(c.depth - 0.2, 0) * 0.3;
        if (corr <= 0 || c.nMass <= 0) continue;
        const k = corr * c.nMass;
        const px = nx * k, py = ny * k;
        a.x -= px * a.invMass; a.y -= py * a.invMass;
        b.x += px * b.invMass; b.y += py * b.invMass;
        if (a.invI) a.rot -= (a.invI * (c.rax * py - c.ray * px)) / DEG;
        if (b.invI) b.rot += (b.invI * (c.rbx * py - c.rby * px)) / DEG;
      }
    }
  }

  /** outlines for setDrawMode("hybrid"/"debug"), in the body's parent space */
  debugShapes(id: number): { type: BodyType; sensor: boolean; shapes: ({ shape: 'circle'; x: number; y: number; r: number; ax: number; ay: number } | { shape: 'poly'; pts: number[] })[] } | null {
    const b = this.bodies.get(id);
    if (!b) return null;
    this.syncFixtures(b);
    const c = Math.cos(b.rot * DEG), s = Math.sin(b.rot * DEG);
    return {
      type: b.type, sensor: b.sensor,
      shapes: b.fixtures.map((f) => f.kind === 'circle'
        ? { shape: 'circle' as const, x: f.wcx, y: f.wcy, r: f.r, ax: f.wcx + c * f.r, ay: f.wcy + s * f.r }
        : { shape: 'poly' as const, pts: f.wv.flatMap((v) => [v.x, v.y]) }),
    };
  }
}

/* ------------------------------------------------------------- helpers */

function applyImpulse(a: Body, b: Body, c: Contact, px: number, py: number) {
  a.vx -= px * a.invMass; a.vy -= py * a.invMass;
  a.w -= a.invI * (c.rax * py - c.ray * px);
  b.vx += px * b.invMass; b.vy += py * b.invMass;
  b.w += b.invI * (c.rbx * py - c.rby * px);
}

function normType(t: string): BodyType { return t === 'static' || t === 'kinematic' ? t : 'dynamic'; }
function fmt(n: number) { return Number.isFinite(n) ? n.toFixed(2) : '0'; }

function parsePts(flat: string): Vec[] {
  const n = String(flat).split(',').map(Number).filter((v) => Number.isFinite(v));
  const out: Vec[] = [];
  for (let i = 0; i + 1 < n.length; i += 2) out.push({ x: n[i], y: n[i + 1] });
  return out;
}

function signedArea(p: Vec[]): number {
  let a = 0;
  for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i].x * q.y - q.x * p[i].y; }
  return a / 2;
}

/** area and second moment about the origin (px^4 / px^2 -> divide by area for per-mass inertia) */
function polyMass(p: Vec[]): { area: number; inertia: number } {
  let area = 0, I = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length];
    const cr = a.x * b.y - b.x * a.y;
    area += cr / 2;
    I += (cr / 12) * (a.x * a.x + a.x * b.x + b.x * b.x + a.y * a.y + a.y * b.y + b.y * b.y);
  }
  return { area: Math.abs(area), inertia: Math.abs(I) };
}

/** convex hull (monotone chain) */
function hull(pts: Vec[]): Vec[] {
  const p = [...pts].sort((a, b) => a.x - b.x || a.y - b.y);
  if (p.length < 3) return p;
  const cross = (o: Vec, a: Vec, b: Vec) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: Vec[] = [];
  for (const q of p) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q); }
  const upper: Vec[] = [];
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q); }
  upper.pop(); lower.pop();
  return lower.concat(upper);
}

function filterOk(a: Fixture, b: Fixture): boolean {
  if (a.group !== 0 && a.group === b.group) return a.group > 0;
  return (a.cat & b.mask) !== 0 && (b.cat & a.mask) !== 0;
}

function collide(a: Body, fa: Fixture, b: Body, fb: Fixture): Manifold | null {
  if (fa.kind === 'circle' && fb.kind === 'circle') {
    const dx = fb.wcx - fa.wcx, dy = fb.wcy - fa.wcy;
    const d = Math.hypot(dx, dy), rs = fa.r + fb.r;
    if (d >= rs) return null;
    const nx = d > 1e-6 ? dx / d : 0, ny = d > 1e-6 ? dy / d : 1;
    return { a, b, fa, fb, nx, ny, points: [{ x: fa.wcx + nx * fa.r, y: fa.wcy + ny * fa.r, depth: rs - d }] };
  }
  if (fa.kind === 'poly' && fb.kind === 'poly') return polyPoly(a, fa, b, fb);
  if (fa.kind === 'poly') {
    const m = polyCircle(fa, fb);
    return m && { a, b, fa, fb, nx: m.nx, ny: m.ny, points: [m.p] };
  }
  const m = polyCircle(fb, fa);
  return m && { a, b, fa, fb, nx: -m.nx, ny: -m.ny, points: [m.p] };
}

/** normal points from the polygon to the circle */
function polyCircle(p: Fixture, c: Fixture): { nx: number; ny: number; p: { x: number; y: number; depth: number } } | null {
  const v = p.wv, n = p.wn;
  let best = -Infinity, bi = 0;
  for (let i = 0; i < v.length; i++) {
    const s = n[i].x * (c.wcx - v[i].x) + n[i].y * (c.wcy - v[i].y);
    if (s > c.r) return null;
    if (s > best) { best = s; bi = i; }
  }
  const v1 = v[bi], v2 = v[(bi + 1) % v.length];
  if (best < 1e-6) {
    // center inside the polygon
    const nx = n[bi].x, ny = n[bi].y;
    return { nx, ny, p: { x: c.wcx - nx * c.r, y: c.wcy - ny * c.r, depth: c.r - best } };
  }
  const ex = v2.x - v1.x, ey = v2.y - v1.y;
  const len2 = ex * ex + ey * ey || 1;
  const t = Math.max(0, Math.min(1, ((c.wcx - v1.x) * ex + (c.wcy - v1.y) * ey) / len2));
  const qx = v1.x + ex * t, qy = v1.y + ey * t;
  const dx = c.wcx - qx, dy = c.wcy - qy, d = Math.hypot(dx, dy);
  if (d > c.r) return null;
  const nx = d > 1e-6 ? dx / d : n[bi].x, ny = d > 1e-6 ? dy / d : n[bi].y;
  return { nx, ny, p: { x: qx, y: qy, depth: c.r - d } };
}

function maxSeparation(A: Fixture, B: Fixture): { sep: number; edge: number } {
  let best = -Infinity, edge = 0;
  for (let i = 0; i < A.wv.length; i++) {
    const n = A.wn[i], v = A.wv[i];
    let min = Infinity;
    for (const w of B.wv) { const s = n.x * (w.x - v.x) + n.y * (w.y - v.y); if (s < min) min = s; }
    if (min > best) { best = min; edge = i; }
  }
  return { sep: best, edge };
}

function polyPoly(a: Body, fa: Fixture, b: Body, fb: Fixture): Manifold | null {
  const sa = maxSeparation(fa, fb);
  if (sa.sep > 0) return null;
  const sb = maxSeparation(fb, fa);
  if (sb.sep > 0) return null;
  let ref = fa, inc = fb, edge = sa.edge, flip = false;
  if (sb.sep > sa.sep + 0.1) { ref = fb; inc = fa; edge = sb.edge; flip = true; }
  const rn = ref.wn[edge];
  // incident edge: most anti-parallel normal
  let ie = 0, minDot = Infinity;
  for (let i = 0; i < inc.wn.length; i++) { const d = inc.wn[i].x * rn.x + inc.wn[i].y * rn.y; if (d < minDot) { minDot = d; ie = i; } }
  let p1 = inc.wv[ie], p2 = inc.wv[(ie + 1) % inc.wv.length];
  const r1 = ref.wv[edge], r2 = ref.wv[(edge + 1) % ref.wv.length];
  const tx = r2.x - r1.x, ty = r2.y - r1.y, tl = Math.hypot(tx, ty) || 1;
  const ux = tx / tl, uy = ty / tl;
  // clip against the side planes of the reference edge
  const clip = (q1: Vec, q2: Vec, ox: number, oy: number, off: number): Vec[] | null => {
    const d1 = ox * q1.x + oy * q1.y - off, d2 = ox * q2.x + oy * q2.y - off;
    const out: Vec[] = [];
    if (d1 <= 0) out.push(q1);
    if (d2 <= 0) out.push(q2);
    if (d1 * d2 < 0) { const t = d1 / (d1 - d2); out.push({ x: q1.x + (q2.x - q1.x) * t, y: q1.y + (q2.y - q1.y) * t }); }
    return out.length >= 2 ? out : null;
  };
  let pts = clip(p1, p2, -ux, -uy, -(ux * r1.x + uy * r1.y));
  if (!pts) return null;
  [p1, p2] = pts;
  pts = clip(p1, p2, ux, uy, ux * r2.x + uy * r2.y);
  if (!pts) return null;
  const points: { x: number; y: number; depth: number }[] = [];
  for (const p of pts.slice(0, 2)) {
    const sep = rn.x * (p.x - r1.x) + rn.y * (p.y - r1.y);
    if (sep <= 0) points.push({ x: p.x, y: p.y, depth: -sep });
  }
  if (!points.length) return null;
  const nx = flip ? -rn.x : rn.x, ny = flip ? -rn.y : rn.y;
  return { a, b, fa, fb, nx, ny, points };
}

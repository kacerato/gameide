import { Handles, multi, arr } from './common';

/**
 * love.physics subset: a compact rigid body engine (Box2D-lite style:
 * SAT + clipping manifolds, sequential impulses, Baumgarte stabilization).
 * Shapes: circle, convex polygon/rectangle, edge, chain. Joints: distance,
 * revolute, weld, rope, mouse. Callbacks: beginContact, endContact,
 * preSolve (contact:setEnabled works), postSolve. API units are pixels;
 * internally meters (love.physics.setMeter, default 30).
 */

type V = { x: number; y: number };
const v = (x: number, y: number): V => ({ x, y });
const dot = (a: V, b: V) => a.x * b.x + a.y * b.y;
const cross = (a: V, b: V) => a.x * b.y - a.y * b.x;
const crossSV = (s: number, a: V): V => v(-s * a.y, s * a.x);
const sub = (a: V, b: V) => v(a.x - b.x, a.y - b.y);
const add = (a: V, b: V) => v(a.x + b.x, a.y + b.y);
const scale = (a: V, s: number) => v(a.x * s, a.y * s);
const len = (a: V) => Math.hypot(a.x, a.y);
const rot = (a: V, c: number, s: number) => v(c * a.x - s * a.y, s * a.x + c * a.y);
const rotT = (a: V, c: number, s: number) => v(c * a.x + s * a.y, -s * a.x + c * a.y);

interface Shape {
  id: number;
  type: 'circle' | 'polygon' | 'edge' | 'chain';
  radius: number;
  p: V; // circle center
  verts: V[]; normals: V[]; // polygon/edge (local)
  chain?: V[]; loop?: boolean;
}

interface Fixture {
  id: number; body: Body; shape: Shape;
  density: number; friction: number; restitution: number; sensor: boolean;
  category: number; mask: number; group: number;
  aabb: [number, number, number, number];
  destroyed: boolean;
}

interface Body {
  id: number; world: World; type: 'static' | 'dynamic' | 'kinematic';
  pos: V; angle: number; c: number; s: number;
  vel: V; w: number; force: V; torque: number;
  mass: number; invMass: number; I: number; invI: number; localCenter: V;
  linDamp: number; angDamp: number; gravityScale: number;
  fixedRotation: boolean; bullet: boolean; awake: boolean; active: boolean; sleepAllowed: boolean; sleepTime: number;
  fixtures: Fixture[]; joints: Joint[];
  destroyed: boolean; massOverride: boolean;
}

interface Contact {
  key: string; fa: Fixture; fb: Fixture;
  normal: V; points: { p: V; depth: number; Pn: number; Pt: number }[];
  enabled: boolean; touching: boolean; friction: number; restitution: number; sensor: boolean;
}

interface Joint {
  id: number; kind: string; a: Body; b: Body | null;
  la: V; lb: V; // local anchors (relative to body origin)
  length: number; maxLength: number; freq: number; damping: number;
  target: V; maxForce: number; refAngle: number; collide: boolean; destroyed: boolean;
  limits: boolean; lower: number; upper: number; motor: boolean; motorSpeed: number; maxMotorTorque: number;
  P: V; Pa: number;
}

interface World {
  id: number; gravity: V; bodies: Body[]; joints: Joint[]; contacts: Map<string, Contact>;
  sleep: boolean; destroyed: boolean; wantPre: boolean; pendingDt: number;
}

export class Physics {
  meter = 30;
  private h: Handles;
  constructor(h: Handles) { this.h = h; }

  private down = (x: number) => x / this.meter;
  private up = (x: number) => x * this.meter;

  /* --------------------------------------------------------------- shapes */

  private newShape(type: Shape['type'], radius: number, p: V, verts: V[] = []): number {
    const s: Shape = { id: 0, type, radius, p, verts, normals: [] };
    if (verts.length) setPolygon(s, verts);
    const id = this.h.add({ kind: 'shape', s });
    s.id = id;
    return id;
  }
  private shape(id: number): Shape { return this.h.must<{ s: Shape }>(id, 'Shape').s; }

  circle(x: number, y: number, r: number) { return this.newShape('circle', this.down(r), v(this.down(x), this.down(y))); }
  rect(x: number, y: number, w: number, h: number, angle: number) {
    const hw = this.down(w) / 2, hh = this.down(h) / 2, cx = this.down(x), cy = this.down(y);
    const c = Math.cos(angle), s = Math.sin(angle);
    const pts = [v(-hw, -hh), v(hw, -hh), v(hw, hh), v(-hw, hh)].map((p) => add(rot(p, c, s), v(cx, cy)));
    return this.newShape('polygon', 0, v(0, 0), pts);
  }
  polygon(flat: unknown) {
    const f = arr<number>(flat);
    if (f.length < 6) throw new Error('newPolygonShape precisa de pelo menos 3 vértices');
    if (f.length > 16) throw new Error('newPolygonShape aceita no máximo 8 vértices');
    const pts: V[] = [];
    for (let i = 0; i + 1 < f.length; i += 2) pts.push(v(this.down(f[i]), this.down(f[i + 1])));
    return this.newShape('polygon', 0, v(0, 0), convexHull(pts));
  }
  edge(x1: number, y1: number, x2: number, y2: number) {
    return this.newShape('edge', 0, v(0, 0), [v(this.down(x1), this.down(y1)), v(this.down(x2), this.down(y2))]);
  }
  chain(loop: boolean, flat: unknown) {
    const f = arr<number>(flat);
    const pts: V[] = [];
    for (let i = 0; i + 1 < f.length; i += 2) pts.push(v(this.down(f[i]), this.down(f[i + 1])));
    if (pts.length < 2) throw new Error('newChainShape precisa de pelo menos 2 vértices');
    const id = this.newShape('chain', 0, v(0, 0));
    const s = this.shape(id);
    s.chain = pts; s.loop = loop;
    return id;
  }
  shapeType(id: number) { return this.shape(id).type; }

  shapeCall(id: number, name: string, a: any[]): unknown {
    const s = this.shape(id);
    switch (name) {
      case 'getRadius': return this.up(s.radius);
      case 'setRadius': s.radius = this.down(a[0]); return;
      case 'getPoint': return multi(this.up(s.p.x), this.up(s.p.y));
      case 'setPoint': s.p = v(this.down(a[0]), this.down(a[1])); return;
      case 'getPoints': return (s.chain ?? s.verts).flatMap((p) => [this.up(p.x), this.up(p.y)]);
      case 'getVertexCount': return (s.chain ?? s.verts).length;
      case 'getChildCount': return s.chain ? s.chain.length - (s.loop ? 0 : 1) : 1;
      case 'getVertex': { const p = (s.chain ?? s.verts)[a[0] - 1]; return p ? multi(this.up(p.x), this.up(p.y)) : undefined; }
      case 'validate': return true;
      case 'clone': return this.cloneShape(s);
      case 'testPoint': {
        const [x, y, r, px, py] = a.map(Number);
        const c = Math.cos(r || 0), sn = Math.sin(r || 0);
        const lp = rotT(sub(v(this.down(px), this.down(py)), v(this.down(x), this.down(y))), c, sn);
        return testPointLocal(s, lp);
      }
      case 'computeAABB': {
        const [x, y, r] = a.map(Number);
        const fake = { pos: v(this.down(x), this.down(y)), c: Math.cos(r || 0), s: Math.sin(r || 0) } as Body;
        const bb = shapeAABB(s, fake);
        return multi(this.up(bb[0]), this.up(bb[1]), this.up(bb[2]), this.up(bb[3]));
      }
      case 'computeMass': {
        const m = massOf(s, a[0] ?? 1);
        return multi(this.up(m.center.x), this.up(m.center.y), m.mass, m.I * this.meter * this.meter);
      }
      case 'setNextVertex': case 'setPreviousVertex': return;
    }
    throw new Error(`Shape:${name} não é suportado no preview web`);
  }

  private cloneShape(s: Shape): number {
    const id = this.newShape(s.type, s.radius, { ...s.p }, s.verts.map((p) => ({ ...p })));
    const c = this.shape(id);
    if (s.chain) { c.chain = s.chain.map((p) => ({ ...p })); c.loop = s.loop; }
    return id;
  }

  /* ---------------------------------------------------------------- world */

  newWorld(gx: number, gy: number, sleep: boolean) {
    const w: World = { id: 0, gravity: v(this.down(gx), this.down(gy)), bodies: [], joints: [], contacts: new Map(), sleep, destroyed: false, wantPre: false, pendingDt: 0 };
    w.id = this.h.add({ kind: 'world', w });
    return w.id;
  }
  private world(id: number): World { const w = this.h.must<{ w: World }>(id, 'World').w; if (w.destroyed) throw new Error('World foi destruído'); return w; }
  private body(id: number): Body { const b = this.h.must<{ b: Body }>(id, 'Body').b; return b; }
  private fixture(id: number): Fixture { return this.h.must<{ f: Fixture }>(id, 'Fixture').f; }

  setGravity(id: number, x: number, y: number) { const w = this.world(id); w.gravity = v(this.down(x), this.down(y)); for (const b of w.bodies) b.awake = true; }
  getGravity(id: number) { const g = this.world(id).gravity; return multi(this.up(g.x), this.up(g.y)); }
  bodies(id: number) { return this.world(id).bodies.map((b) => b.id); }
  joints(id: number) { return this.world(id).joints.map((j) => j.id); }
  contactsList(id: number) { const out: number[] = []; for (const c of this.world(id).contacts.values()) if (c.touching) out.push(c.fa.id, c.fb.id); return out; }
  setSleep(id: number, s: boolean) { this.world(id).sleep = s; }
  getSleep(id: number) { return this.world(id).sleep; }
  setCallbacks(id: number, pre: boolean) { this.world(id).wantPre = pre; }
  destroyWorld(id: number) {
    const w = this.h.must<{ w: World }>(id, 'World').w;
    for (const b of [...w.bodies]) this.destroyBody(b);
    w.destroyed = true;
  }
  isDestroyed(id: number) { return this.h.must<{ w: World }>(id, 'World').w.destroyed; }
  translateOrigin(id: number, x: number, y: number) {
    const w = this.world(id);
    const o = v(this.down(x), this.down(y));
    for (const b of w.bodies) b.pos = sub(b.pos, o);
  }

  newBody(wid: number, x: number, y: number, type: string) {
    const w = this.world(wid);
    if (!['static', 'dynamic', 'kinematic'].includes(type)) throw new Error(`Tipo de corpo inválido: '${type}'`);
    const b: Body = {
      id: 0, world: w, type: type as Body['type'], pos: v(this.down(x), this.down(y)), angle: 0, c: 1, s: 0,
      vel: v(0, 0), w: 0, force: v(0, 0), torque: 0, mass: 0, invMass: 0, I: 0, invI: 0, localCenter: v(0, 0),
      linDamp: 0, angDamp: 0, gravityScale: 1, fixedRotation: false, bullet: false, awake: true, active: true, sleepAllowed: true, sleepTime: 0,
      fixtures: [], joints: [], destroyed: false, massOverride: false,
    };
    b.id = this.h.add({ kind: 'body', b });
    w.bodies.push(b);
    this.resetMass(b);
    return b.id;
  }

  newFixture(bid: number, sid: number, density: number) {
    const b = this.body(bid);
    if (b.destroyed) throw new Error('Body foi destruído');
    const shape = this.shape(this.cloneShape(this.shape(sid)));
    const f: Fixture = { id: 0, body: b, shape, density, friction: 0.2, restitution: 0, sensor: false, category: 1, mask: 0xffff, group: 0, aabb: [0, 0, 0, 0], destroyed: false };
    f.id = this.h.add({ kind: 'fixture', f });
    b.fixtures.push(f);
    if (!b.massOverride) this.resetMass(b);
    b.awake = true;
    return f.id;
  }

  private resetMass(b: Body) {
    b.mass = 0; b.I = 0; b.localCenter = v(0, 0);
    if (b.type !== 'dynamic') { b.invMass = 0; b.invI = 0; return; }
    let cx = 0, cy = 0, I = 0;
    for (const f of b.fixtures) {
      if (f.density === 0) continue;
      const m = massOf(f.shape, f.density);
      b.mass += m.mass; cx += m.center.x * m.mass; cy += m.center.y * m.mass; I += m.I;
    }
    if (b.mass > 0) {
      b.localCenter = v(cx / b.mass, cy / b.mass);
      b.I = I - b.mass * dot(b.localCenter, b.localCenter);
    } else { b.mass = 1; }
    b.invMass = 1 / b.mass;
    b.invI = b.I > 0 && !b.fixedRotation ? 1 / b.I : 0;
  }

  private destroyBody(b: Body) {
    if (b.destroyed) return;
    b.destroyed = true;
    const w = b.world;
    w.bodies.splice(w.bodies.indexOf(b), 1);
    for (const j of [...b.joints]) this.destroyJoint(j);
    for (const [k, c] of w.contacts) if (c.fa.body === b || c.fb.body === b) w.contacts.delete(k);
    for (const f of b.fixtures) f.destroyed = true;
  }
  private destroyJoint(j: Joint) {
    if (j.destroyed) return;
    j.destroyed = true;
    const w = j.a.world;
    w.joints.splice(w.joints.indexOf(j), 1);
    j.a.joints.splice(j.a.joints.indexOf(j), 1);
    if (j.b) j.b.joints.splice(j.b.joints.indexOf(j), 1);
  }

  private center(b: Body): V { return add(b.pos, rot(b.localCenter, b.c, b.s)); }
  private setCenter(b: Body, c: V) { b.pos = sub(c, rot(b.localCenter, b.c, b.s)); }
  private setCenterAngle(b: Body, c: V, a: number) { setAngle(b, a); this.setCenter(b, c); }

  bodyCall(id: number, name: string, a: any[]): unknown {
    const b = this.body(id);
    const n = (i: number, d = 0) => (typeof a[i] === 'number' ? a[i] : d);
    const wake = () => { b.awake = true; b.sleepTime = 0; };
    if (b.destroyed && name !== 'isDestroyed') throw new Error('Body foi destruído');
    switch (name) {
      case 'getPosition': return multi(this.up(b.pos.x), this.up(b.pos.y));
      case 'setPosition': b.pos = v(this.down(n(0)), this.down(n(1))); wake(); return;
      case 'getX': return this.up(b.pos.x);
      case 'getY': return this.up(b.pos.y);
      case 'setX': b.pos = v(this.down(n(0)), b.pos.y); wake(); return;
      case 'setY': b.pos = v(b.pos.x, this.down(n(0))); wake(); return;
      case 'getAngle': return b.angle;
      case 'setAngle': setAngle(b, n(0)); wake(); return;
      case 'getTransform': return multi(this.up(b.pos.x), this.up(b.pos.y), b.angle);
      case 'setTransform': b.pos = v(this.down(n(0)), this.down(n(1))); setAngle(b, n(2)); wake(); return;
      case 'getLinearVelocity': return multi(this.up(b.vel.x), this.up(b.vel.y));
      case 'setLinearVelocity': if (b.type !== 'static') { b.vel = v(this.down(n(0)), this.down(n(1))); if (n(0) || n(1)) wake(); } return;
      case 'getAngularVelocity': return b.w;
      case 'setAngularVelocity': if (b.type !== 'static') { b.w = n(0); if (n(0)) wake(); } return;
      case 'applyForce': {
        if (b.type !== 'dynamic') return;
        const f = v(this.down(n(0)), this.down(n(1)));
        b.force = add(b.force, f);
        if (a.length >= 4) b.torque += cross(sub(v(this.down(n(2)), this.down(n(3))), this.center(b)), f);
        wake(); return;
      }
      case 'applyLinearImpulse': {
        if (b.type !== 'dynamic') return;
        const p = v(this.down(n(0)), this.down(n(1)));
        b.vel = add(b.vel, scale(p, b.invMass));
        if (a.length >= 4) b.w += b.invI * cross(sub(v(this.down(n(2)), this.down(n(3))), this.center(b)), p);
        wake(); return;
      }
      case 'applyTorque': if (b.type === 'dynamic') { b.torque += this.down(this.down(n(0))); wake(); } return;
      case 'applyAngularImpulse': if (b.type === 'dynamic') { b.w += b.invI * this.down(this.down(n(0))); wake(); } return;
      case 'getMass': return b.type === 'dynamic' ? b.mass : 0;
      case 'setMass': if (b.type === 'dynamic') { const m = Math.max(n(0), 1e-6); const r = m / (b.mass || 1); b.mass = m; b.invMass = 1 / m; b.I *= r; b.invI = b.I > 0 && !b.fixedRotation ? 1 / b.I : 0; b.massOverride = true; } return;
      case 'getInertia': return b.I * this.meter * this.meter;
      case 'setInertia': b.I = n(0) / (this.meter * this.meter); b.invI = b.I > 0 && !b.fixedRotation ? 1 / b.I : 0; return;
      case 'getMassData': return multi(this.up(b.localCenter.x), this.up(b.localCenter.y), b.mass, b.I * this.meter * this.meter);
      case 'setMassData': b.localCenter = v(this.down(n(0)), this.down(n(1))); b.mass = n(2); b.invMass = b.mass ? 1 / b.mass : 0; b.I = n(3) / (this.meter * this.meter); b.invI = b.I && !b.fixedRotation ? 1 / b.I : 0; b.massOverride = true; return;
      case 'resetMassData': b.massOverride = false; this.resetMass(b); return;
      case 'getType': return b.type;
      case 'setType': b.type = a[0]; if (b.type === 'static') { b.vel = v(0, 0); b.w = 0; } this.resetMass(b); wake(); return;
      case 'isBullet': return b.bullet;
      case 'setBullet': b.bullet = !!a[0]; return;
      case 'isFixedRotation': return b.fixedRotation;
      case 'setFixedRotation': b.fixedRotation = !!a[0]; if (b.fixedRotation) b.w = 0; this.resetMass(b); return;
      case 'getLinearDamping': return b.linDamp;
      case 'setLinearDamping': b.linDamp = n(0); return;
      case 'getAngularDamping': return b.angDamp;
      case 'setAngularDamping': b.angDamp = n(0); return;
      case 'getGravityScale': return b.gravityScale;
      case 'setGravityScale': b.gravityScale = n(0); return;
      case 'isAwake': return b.awake;
      case 'setAwake': b.awake = !!a[0]; b.sleepTime = 0; if (!b.awake) { b.vel = v(0, 0); b.w = 0; } return;
      case 'isActive': return b.active;
      case 'setActive': b.active = !!a[0]; return;
      case 'isSleepingAllowed': return b.sleepAllowed;
      case 'setSleepingAllowed': b.sleepAllowed = !!a[0]; if (!b.sleepAllowed) wake(); return;
      case 'getWorldCenter': { const c = this.center(b); return multi(this.up(c.x), this.up(c.y)); }
      case 'getLocalCenter': return multi(this.up(b.localCenter.x), this.up(b.localCenter.y));
      case 'getWorldPoint': { const p = add(b.pos, rot(v(this.down(n(0)), this.down(n(1))), b.c, b.s)); return multi(this.up(p.x), this.up(p.y)); }
      case 'getWorldPoints': {
        const out: number[] = [];
        for (let i = 0; i + 1 < a.length; i += 2) { const p = add(b.pos, rot(v(this.down(n(i)), this.down(n(i + 1))), b.c, b.s)); out.push(this.up(p.x), this.up(p.y)); }
        return multi(...out);
      }
      case 'getLocalPoint': { const p = rotT(sub(v(this.down(n(0)), this.down(n(1))), b.pos), b.c, b.s); return multi(this.up(p.x), this.up(p.y)); }
      case 'getWorldVector': { const p = rot(v(n(0), n(1)), b.c, b.s); return multi(p.x, p.y); }
      case 'getLocalVector': { const p = rotT(v(n(0), n(1)), b.c, b.s); return multi(p.x, p.y); }
      case 'getLinearVelocityFromWorldPoint': {
        const r = sub(v(this.down(n(0)), this.down(n(1))), this.center(b));
        const vv = add(b.vel, crossSV(b.w, r)); return multi(this.up(vv.x), this.up(vv.y));
      }
      case 'getLinearVelocityFromLocalPoint': {
        const r = sub(rot(v(this.down(n(0)), this.down(n(1))), b.c, b.s), rot(b.localCenter, b.c, b.s));
        const vv = add(b.vel, crossSV(b.w, r)); return multi(this.up(vv.x), this.up(vv.y));
      }
      case 'isDestroyed': return b.destroyed;
      case 'destroy': this.destroyBody(b); return;
      case 'getFixtures': return b.fixtures.map((f) => f.id);
      case 'getJoints': return b.joints.map((j) => j.id);
      case 'getWorld': return b.world.id;
      case 'isTouching': {
        const o = this.body(n(0));
        for (const c of b.world.contacts.values()) if (c.touching && ((c.fa.body === b && c.fb.body === o) || (c.fb.body === b && c.fa.body === o))) return true;
        return false;
      }
      case 'getKinematicState': return multi(this.up(b.pos.x), this.up(b.pos.y), b.angle, this.up(b.vel.x), this.up(b.vel.y), b.w);
      case 'setKinematicState': b.pos = v(this.down(n(0)), this.down(n(1))); setAngle(b, n(2)); b.vel = v(this.down(n(3)), this.down(n(4))); b.w = n(5); return;
    }
    throw new Error(`Body:${name} não é suportado no preview web`);
  }

  fixtureCall(id: number, name: string, a: any[]): unknown {
    const f = this.fixture(id);
    const n = (i: number, d = 0) => (typeof a[i] === 'number' ? a[i] : d);
    switch (name) {
      case 'getDensity': return f.density;
      case 'setDensity': f.density = n(0); return;
      case 'getFriction': return f.friction;
      case 'setFriction': f.friction = n(0); return;
      case 'getRestitution': return f.restitution;
      case 'setRestitution': f.restitution = n(0); return;
      case 'isSensor': return f.sensor;
      case 'setSensor': f.sensor = !!a[0]; return;
      case 'getCategory': { const out: number[] = []; for (let i = 0; i < 16; i++) if (f.category & (1 << i)) out.push(i + 1); return multi(...out); }
      case 'setCategory': f.category = 0; for (const c of a) if (typeof c === 'number') f.category |= 1 << (c - 1); return;
      case 'getMask': { const out: number[] = []; for (let i = 0; i < 16; i++) if (!(f.mask & (1 << i))) out.push(i + 1); return multi(...out); }
      case 'setMask': f.mask = 0xffff; for (const c of a) if (typeof c === 'number') f.mask &= ~(1 << (c - 1)); return;
      case 'getGroupIndex': return f.group;
      case 'setGroupIndex': f.group = n(0); return;
      case 'getFilterData': return multi(f.category, f.mask, f.group);
      case 'setFilterData': f.category = n(0, 1); f.mask = n(1, 0xffff); f.group = n(2); return;
      case 'getBody': return f.body.id;
      case 'getShape': return f.shape.id;
      case 'isDestroyed': return f.destroyed;
      case 'destroy': {
        f.destroyed = true;
        const b = f.body;
        b.fixtures.splice(b.fixtures.indexOf(f), 1);
        for (const [k, c] of b.world.contacts) if (c.fa === f || c.fb === f) b.world.contacts.delete(k);
        if (!b.massOverride) this.resetMass(b);
        return;
      }
      case 'testPoint': return testPointLocal(f.shape, rotT(sub(v(this.down(n(0)), this.down(n(1))), f.body.pos), f.body.c, f.body.s));
      case 'getBoundingBox': { const bb = shapeAABB(f.shape, f.body); return multi(this.up(bb[0]), this.up(bb[1]), this.up(bb[2]), this.up(bb[3])); }
      case 'getMassData': { const m = massOf(f.shape, f.density); return multi(this.up(m.center.x), this.up(m.center.y), m.mass, m.I * this.meter * this.meter); }
      case 'rayCast': {
        const hit = rayFixture(f, v(this.down(n(0)), this.down(n(1))), v(this.down(n(2)), this.down(n(3))), n(4, 1));
        return hit ? multi(hit.nx, hit.ny, hit.t) : undefined;
      }
    }
    throw new Error(`Fixture:${name} não é suportado no preview web`);
  }

  /* --------------------------------------------------------------- joints */

  newJoint(kind: string, a: any[]) {
    const ba = this.body(a[0]);
    const bb = a[1] ? this.body(a[1]) : null;
    const x1 = this.down(a[2]), y1 = this.down(a[3]), x2 = this.down(a[4]), y2 = this.down(a[5]);
    const la = rotT(sub(v(x1, y1), ba.pos), ba.c, ba.s);
    const lb = bb ? rotT(sub(v(x2, y2), bb.pos), bb.c, bb.s) : v(x2, y2);
    const j: Joint = {
      id: 0, kind, a: ba, b: bb, la, lb, length: Math.hypot(x2 - x1, y2 - y1), maxLength: a[7] != null ? this.down(a[7]) : Math.hypot(x2 - x1, y2 - y1),
      freq: kind === 'mouse' ? 5 : 0, damping: kind === 'mouse' ? 0.7 : 0, target: v(x1, y1), maxForce: kind === 'mouse' ? 1000 * ba.mass * 10 : 0,
      refAngle: bb ? bb.angle - ba.angle : 0, collide: !!a[6], destroyed: false,
      limits: false, lower: 0, upper: 0, motor: false, motorSpeed: 0, maxMotorTorque: 0, P: v(0, 0), Pa: 0,
    };
    if (kind === 'mouse') { j.la = rotT(sub(v(x1, y1), ba.pos), ba.c, ba.s); j.b = null; }
    j.id = this.h.add({ kind: 'joint', j });
    ba.world.joints.push(j);
    ba.joints.push(j);
    if (bb) bb.joints.push(j);
    return j.id;
  }

  jointCall(id: number, name: string, a: any[]): unknown {
    const j = this.h.must<{ j: Joint }>(id, 'Joint').j;
    const n = (i: number, d = 0) => (typeof a[i] === 'number' ? a[i] : d);
    const anchorA = () => add(j.a.pos, rot(j.la, j.a.c, j.a.s));
    const anchorB = () => j.b ? add(j.b.pos, rot(j.lb, j.b.c, j.b.s)) : j.target;
    switch (name) {
      case 'getType': return j.kind;
      case 'getBodies': return multi(j.a.id, j.b ? j.b.id : undefined);
      case 'getAnchors': { const p = anchorA(), q = anchorB(); return multi(this.up(p.x), this.up(p.y), this.up(q.x), this.up(q.y)); }
      case 'getReactionForce': return multi(this.up(j.P.x * (a[0] ?? 60)), this.up(j.P.y * (a[0] ?? 60)));
      case 'getReactionTorque': return j.Pa * (a[0] ?? 60);
      case 'isDestroyed': return j.destroyed;
      case 'destroy': this.destroyJoint(j); return;
      case 'setLength': j.length = this.down(n(0)); return;
      case 'getLength': return this.up(j.length);
      case 'setFrequency': j.freq = n(0); return;
      case 'getFrequency': return j.freq;
      case 'setDampingRatio': j.damping = n(0); return;
      case 'getDampingRatio': return j.damping;
      case 'setTarget': j.target = v(this.down(n(0)), this.down(n(1))); j.a.awake = true; return;
      case 'getTarget': return multi(this.up(j.target.x), this.up(j.target.y));
      case 'setMaxForce': j.maxForce = this.down(n(0)); return;
      case 'getMaxForce': return this.up(j.maxForce);
      case 'setMaxLength': j.maxLength = this.down(n(0)); return;
      case 'getMaxLength': return this.up(j.maxLength);
      case 'getJointAngle': return (j.b ? j.b.angle : 0) - j.a.angle - j.refAngle;
      case 'getJointSpeed': return (j.b ? j.b.w : 0) - j.a.w;
      case 'setLimitsEnabled': j.limits = !!a[0]; return;
      case 'areLimitsEnabled': return j.limits;
      case 'setLimits': j.lower = n(0); j.upper = n(1); return;
      case 'getLimits': return multi(j.lower, j.upper);
      case 'setLowerLimit': j.lower = n(0); return;
      case 'setUpperLimit': j.upper = n(0); return;
      case 'getLowerLimit': return j.lower;
      case 'getUpperLimit': return j.upper;
      case 'setMotorEnabled': j.motor = !!a[0]; return;
      case 'isMotorEnabled': return j.motor;
      case 'setMotorSpeed': j.motorSpeed = n(0); return;
      case 'getMotorSpeed': return j.motorSpeed;
      case 'setMaxMotorTorque': j.maxMotorTorque = this.down(this.down(n(0))); return;
      case 'getMaxMotorTorque': return this.up(this.up(j.maxMotorTorque));
      case 'getCollideConnected': return j.collide;
    }
    throw new Error(`Joint:${name} não é suportado no preview web`);
  }

  /* ----------------------------------------------------------- simulation */

  private updateAABBs(w: World) {
    for (const b of w.bodies) for (const f of b.fixtures) f.aabb = shapeAABB(f.shape, b);
  }

  private shouldCollide(fa: Fixture, fb: Fixture): boolean {
    const a = fa.body, b = fb.body;
    if (a === b || !a.active || !b.active) return false;
    if (a.type !== 'dynamic' && b.type !== 'dynamic') return false;
    if (fa.group !== 0 && fa.group === fb.group) return fa.group > 0;
    if (!(fa.mask & fb.category) || !(fb.mask & fa.category)) return false;
    for (const j of a.joints) if (!j.collide && (j.b === b || j.a === b)) return false;
    return true;
  }

  /**
   * Phase 1 (Box2D "collide"): narrowphase on current positions.
   * Returns flat [kind, fixtureA, fixtureB, ...] for begin/end/pre callbacks.
   */
  step1(wid: number, dt: number): unknown[] {
    const w = this.world(wid);
    w.pendingDt = dt;
    const events: unknown[] = [];
    this.detect(w, events, true);
    return events;
  }

  /** broadphase + narrowphase; updates w.contacts and pushes begin/end(/pre) events */
  private detect(w: World, events: unknown[], pre: boolean) {
    this.updateAABBs(w);
    const fixtures: Fixture[] = [];
    for (const b of w.bodies) if (b.active) for (const f of b.fixtures) fixtures.push(f);
    fixtures.sort((p, q) => p.aabb[0] - q.aabb[0]);
    const seen = new Set<string>();
    for (let i = 0; i < fixtures.length; i++) {
      const fa = fixtures[i];
      for (let k = i + 1; k < fixtures.length; k++) {
        const fb = fixtures[k];
        if (fb.aabb[0] > fa.aabb[2]) break;
        if (fb.aabb[1] > fa.aabb[3] || fb.aabb[3] < fa.aabb[1]) continue;
        if (!this.shouldCollide(fa, fb)) continue;
        const [A, B] = fa.id < fb.id ? [fa, fb] : [fb, fa];
        if (!A.body.awake && !B.body.awake) {
          // sleeping pair keeps its contact
          const key = A.id + ':' + B.id;
          if (w.contacts.has(key)) seen.add(key);
          continue;
        }
        const m = collide(A, B);
        const key = A.id + ':' + B.id;
        if (!m) continue;
        seen.add(key);
        let c = w.contacts.get(key);
        const sensor = A.sensor || B.sensor;
        if (!c) {
          c = { key, fa: A, fb: B, normal: m.normal, points: m.points.map((p) => ({ ...p, Pn: 0, Pt: 0 })), enabled: true, touching: true,
            friction: Math.sqrt(A.friction * B.friction), restitution: Math.max(A.restitution, B.restitution), sensor };
          w.contacts.set(key, c);
          events.push('begin', A.id, B.id);
          A.body.awake = true; B.body.awake = true;
        } else {
          // keep accumulated impulses for warm starting when the point count matches
          const old = c.points;
          c.points = m.points.map((p, i) => ({ ...p, Pn: old[i]?.Pn ?? 0, Pt: old[i]?.Pt ?? 0 }));
          c.normal = m.normal;
          c.friction = Math.sqrt(A.friction * B.friction);
          c.restitution = Math.max(A.restitution, B.restitution);
          c.sensor = sensor;
        }
        if (pre) {
          c.enabled = true;
          if (!sensor && w.wantPre) events.push('pre', A.id, B.id);
        }
      }
    }
    for (const [key, c] of w.contacts) {
      if (!seen.has(key)) { w.contacts.delete(key); events.push('end', c.fa.id, c.fb.id); }
    }
  }

  /** Phase 2 (Box2D "solve"): integrate, solve contacts & joints. Returns postSolve events. */
  step2(wid: number): unknown[] {
    const w = this.world(wid);
    const dt = w.pendingDt;
    if (dt <= 0) return [];
    // sub-step large frames for stability
    const steps = Math.min(8, Math.max(1, Math.ceil(dt / (1 / 60) - 0.01)));
    const h = dt / steps;
    const events: unknown[] = [];
    for (let s = 0; s < steps; s++) {
      // new contacts must be found on every sub-step or fast bodies tunnel through
      if (s > 0) this.detect(w, events, false);
      this.solve(w, h);
    }
    if (w.wantPre) for (const c of w.contacts.values()) if (c.enabled && !c.sensor) events.push('post', c.fa.id, c.fb.id);
    return events;
  }

  private solve(w: World, dt: number) {
    // integrate forces
    for (const b of w.bodies) {
      if (b.type !== 'dynamic' || !b.awake || !b.active) continue;
      b.vel = add(b.vel, scale(add(scale(w.gravity, b.gravityScale), scale(b.force, b.invMass)), dt));
      b.w += dt * b.invI * b.torque;
      b.vel = scale(b.vel, 1 / (1 + dt * b.linDamp));
      b.w *= 1 / (1 + dt * b.angDamp);
    }
    const contacts = [...w.contacts.values()].filter((c) => c.enabled && !c.sensor && c.points.length && (c.fa.body.awake || c.fb.body.awake));
    // prepare
    const prepared = contacts.map((c) => {
      const A = c.fa.body, B = c.fb.body;
      const ca = this.center(A), cb = this.center(B);
      const pts = c.points.map((p) => {
        const ra = sub(p.p, ca), rb = sub(p.p, cb);
        const rnA = cross(ra, c.normal), rnB = cross(rb, c.normal);
        const kn = A.invMass + B.invMass + A.invI * rnA * rnA + B.invI * rnB * rnB;
        const t = v(c.normal.y, -c.normal.x);
        const rtA = cross(ra, t), rtB = cross(rb, t);
        const kt = A.invMass + B.invMass + A.invI * rtA * rtA + B.invI * rtB * rtB;
        const rv = sub(add(B.vel, crossSV(B.w, rb)), add(A.vel, crossSV(A.w, ra)));
        const vn = dot(rv, c.normal);
        const bounce = vn < -1 ? -c.restitution * vn : 0;
        // warm start
        const P = add(scale(c.normal, p.Pn), scale(t, p.Pt));
        A.vel = sub(A.vel, scale(P, A.invMass)); A.w -= A.invI * cross(ra, P);
        B.vel = add(B.vel, scale(P, B.invMass)); B.w += B.invI * cross(rb, P);
        return { p, ra, rb, mn: kn > 0 ? 1 / kn : 0, mt: kt > 0 ? 1 / kt : 0, t, bounce, rnA, rnB };
      });
      return { c, A, B, pts };
    });
    for (const j of w.joints) this.prepareJoint(j, dt);
    const iterations = 10;
    for (let it = 0; it < iterations; it++) {
      for (const j of w.joints) this.solveJoint(j, dt);
      for (const { c, A, B, pts } of prepared) {
        // friction first (Box2D order)
        for (const q of pts) {
          const rv = sub(add(B.vel, crossSV(B.w, q.rb)), add(A.vel, crossSV(A.w, q.ra)));
          const vt = dot(rv, q.t);
          const maxPt = c.friction * q.p.Pn;
          const Pt0 = q.p.Pt;
          q.p.Pt = Math.max(-maxPt, Math.min(Pt0 - q.mt * vt, maxPt));
          const P = scale(q.t, q.p.Pt - Pt0);
          A.vel = sub(A.vel, scale(P, A.invMass)); A.w -= A.invI * cross(q.ra, P);
          B.vel = add(B.vel, scale(P, B.invMass)); B.w += B.invI * cross(q.rb, P);
        }
        const n = c.normal;
        const vrel = (q: typeof pts[number]) => dot(sub(add(B.vel, crossSV(B.w, q.rb)), add(A.vel, crossSV(A.w, q.ra))), n);
        const applyN = (q: typeof pts[number], d: number) => {
          const P = scale(n, d);
          A.vel = sub(A.vel, scale(P, A.invMass)); A.w -= A.invI * cross(q.ra, P);
          B.vel = add(B.vel, scale(P, B.invMass)); B.w += B.invI * cross(q.rb, P);
        };
        if (pts.length === 2) {
          // 2-point block solver (stable stacking)
          const [q1, q2] = pts;
          const k11 = 1 / (q1.mn || 1e9), k22 = 1 / (q2.mn || 1e9);
          const k12 = A.invMass + B.invMass + A.invI * q1.rnA * q2.rnA + B.invI * q1.rnB * q2.rnB;
          const det = k11 * k22 - k12 * k12;
          if (k11 * k11 < 1000 * det) {
            const a1 = q1.p.Pn, a2 = q2.p.Pn;
            let b1 = vrel(q1) - q1.bounce, b2 = vrel(q2) - q2.bounce;
            b1 -= k11 * a1 + k12 * a2; b2 -= k12 * a1 + k22 * a2;
            let x1 = -(k22 * b1 - k12 * b2) / det, x2 = -(k11 * b2 - k12 * b1) / det;
            if (!(x1 >= 0 && x2 >= 0)) {
              x1 = -q1.mn * b1; x2 = 0;
              if (!(x1 >= 0 && k12 * x1 + b2 >= 0)) {
                x1 = 0; x2 = -q2.mn * b2;
                if (!(x2 >= 0 && k12 * x2 + b1 >= 0)) { x1 = 0; x2 = 0; if (!(b1 >= 0 && b2 >= 0)) { x1 = a1; x2 = a2; } }
              }
            }
            applyN(q1, x1 - a1); applyN(q2, x2 - a2);
            q1.p.Pn = x1; q2.p.Pn = x2;
            continue;
          }
        }
        for (const q of pts) {
          const Pn0 = q.p.Pn;
          q.p.Pn = Math.max(Pn0 + q.mn * (-vrel(q) + q.bounce), 0);
          applyN(q, q.p.Pn - Pn0);
        }
      }
    }
    // integrate positions (on the center of mass)
    for (const b of w.bodies) {
      if (b.type === 'static' || !b.active) continue;
      if (b.type === 'dynamic' && !b.awake) continue;
      const maxV = 120; // m/s clamp like Box2D's maxTranslation
      const sp = len(b.vel) * dt;
      if (sp > maxV * dt) b.vel = scale(b.vel, (maxV * dt) / sp);
      const c = this.center(b);
      setAngle(b, b.angle + b.w * dt);
      this.setCenter(b, add(c, scale(b.vel, dt)));
      b.force = v(0, 0); b.torque = 0;
      // sleeping
      if (w.sleep && b.sleepAllowed && b.type === 'dynamic') {
        if (len(b.vel) < 0.01 && Math.abs(b.w) < 0.035) { b.sleepTime += dt; if (b.sleepTime > 0.5) { b.awake = false; b.vel = v(0, 0); b.w = 0; } }
        else b.sleepTime = 0;
      }
    }
    // position correction (Box2D-style non-linear Gauss-Seidel on fresh manifolds)
    for (let it = 0; it < 3; it++) {
      let worst = 0;
      for (const { c, A, B } of prepared) {
        const m = collide(c.fa, c.fb);
        if (!m) continue;
        for (const p of m.points) {
          const ca = this.center(A), cb = this.center(B);
          const ra = sub(p.p, ca), rb = sub(p.p, cb);
          const rnA = cross(ra, m.normal), rnB = cross(rb, m.normal);
          const k = A.invMass + B.invMass + A.invI * rnA * rnA + B.invI * rnB * rnB;
          worst = Math.max(worst, p.depth);
          const C = Math.min(0.2, Math.max(0, 0.2 * (p.depth - 0.005)));
          if (k <= 0 || C <= 0) continue;
          const P = scale(m.normal, C / k);
          if (A.invMass || A.invI) { this.setCenterAngle(A, sub(ca, scale(P, A.invMass)), A.angle - A.invI * cross(ra, P)); }
          if (B.invMass || B.invI) { this.setCenterAngle(B, add(cb, scale(P, B.invMass)), B.angle + B.invI * cross(rb, P)); }
        }
      }
      if (worst < 0.015) break;
    }
    // wake bodies touching awake ones
    for (const c of w.contacts.values()) {
      const A = c.fa.body, B = c.fb.body;
      if (A.type === 'dynamic' && B.type === 'dynamic' && A.awake !== B.awake && (len(A.vel) + len(B.vel)) > 0.05) { A.awake = true; B.awake = true; }
    }
  }

  private prepareJoint(j: Joint, _dt: number) { j.P = v(0, 0); j.Pa = 0; }

  private solveJoint(j: Joint, dt: number) {
    const A = j.a, B = j.b;
    const ca = this.center(A);
    const pa = add(A.pos, rot(j.la, A.c, A.s));
    const ra = sub(pa, ca);
    const pb = B ? add(B.pos, rot(j.lb, B.c, B.s)) : j.target;
    const cb = B ? this.center(B) : pb;
    const rb = sub(pb, cb);
    const invMB = B ? B.invMass : 0, invIB = B ? B.invI : 0;
    const velA = add(A.vel, crossSV(A.w, ra));
    const velB = B ? add(B.vel, crossSV(B.w, rb)) : v(0, 0);
    const apply = (P: V) => {
      A.vel = sub(A.vel, scale(P, A.invMass)); A.w -= A.invI * cross(ra, P);
      if (B) { B.vel = add(B.vel, scale(P, invMB)); B.w += invIB * cross(rb, P); }
      j.P = add(j.P, P);
    };
    if (j.kind === 'mouse') {
      const m = A.mass || 1;
      const omega = 2 * Math.PI * j.freq;
      const dmp = 2 * m * j.damping * omega, kk = m * omega * omega;
      let gamma = dt * (dmp + dt * kk); gamma = gamma ? 1 / gamma : 0;
      const beta = dt * kk * gamma;
      const k11 = A.invMass + A.invI * ra.y * ra.y + gamma;
      const k12 = -A.invI * ra.x * ra.y;
      const k22 = A.invMass + A.invI * ra.x * ra.x + gamma;
      const det = k11 * k22 - k12 * k12 || 1e-9;
      const C = scale(sub(pa, j.target), beta);
      const rhs = v(-(velA.x + C.x + gamma * j.P.x), -(velA.y + C.y + gamma * j.P.y));
      const imp = v((k22 * rhs.x - k12 * rhs.y) / det, (k11 * rhs.y - k12 * rhs.x) / det);
      const old = j.P;
      let acc = add(old, imp);
      const maxImp = j.maxForce * dt;
      const l = len(acc);
      if (l > maxImp) acc = scale(acc, maxImp / l);
      const P = sub(acc, old);
      j.P = acc;
      A.vel = add(A.vel, scale(P, A.invMass)); A.w += A.invI * cross(ra, P);
      A.awake = true;
      return;
    }
    if (j.kind === 'revolute' || j.kind === 'weld') {
      // point-to-point (2x2 effective mass)
      const k11 = A.invMass + invMB + A.invI * ra.y * ra.y + invIB * rb.y * rb.y;
      const k12 = -A.invI * ra.x * ra.y - invIB * rb.x * rb.y;
      const k22 = A.invMass + invMB + A.invI * ra.x * ra.x + invIB * rb.x * rb.x;
      const det = k11 * k22 - k12 * k12 || 1e-9;
      const C = sub(pb, pa);
      const rv = sub(velB, velA);
      const bx = -rv.x - (0.2 / dt) * C.x;
      const by = -rv.y - (0.2 / dt) * C.y;
      const P = v((k22 * bx - k12 * by) / det, (k11 * by - k12 * bx) / det);
      apply(P);
      if (j.kind === 'weld' && B) {
        const kA = A.invI + invIB;
        if (kA > 0) {
          const Cang = B.angle - A.angle - j.refAngle;
          const imp = -(B.w - A.w + 0.2 / dt * Cang) / kA;
          A.w -= A.invI * imp; B.w += invIB * imp; j.Pa += imp;
        }
      }
      if (j.kind === 'revolute' && B) {
        const kA = A.invI + invIB;
        if (j.motor && kA > 0) {
          const maxI = j.maxMotorTorque * dt;
          let imp = -(B.w - A.w - j.motorSpeed) / kA;
          imp = Math.max(-maxI, Math.min(maxI, imp));
          A.w -= A.invI * imp; B.w += invIB * imp; j.Pa += imp;
        }
        if (j.limits && kA > 0) {
          const ang = B.angle - A.angle - j.refAngle;
          let Cang = 0;
          if (ang < j.lower) Cang = ang - j.lower; else if (ang > j.upper) Cang = ang - j.upper;
          if (Cang) { const imp = -(B.w - A.w + 0.2 / dt * Cang) / kA; A.w -= A.invI * imp; B.w += invIB * imp; }
        }
      }
      return;
    }
    if (j.kind === 'distance' || j.kind === 'rope') {
      const d = sub(pb, pa);
      const L = len(d) || 1e-9;
      const u = scale(d, 1 / L);
      const crA = cross(ra, u), crB = cross(rb, u);
      const k = A.invMass + invMB + A.invI * crA * crA + invIB * crB * crB;
      if (!k) return;
      const target = j.kind === 'rope' ? j.maxLength : j.length;
      const C = L - target;
      if (j.kind === 'rope' && C <= 0) return;
      const vrel = dot(sub(velB, velA), u);
      let imp: number;
      if (j.kind === 'distance' && j.freq > 0) {
        const m = 1 / k, omega = 2 * Math.PI * j.freq;
        const dd = 2 * m * j.damping * omega, kk = m * omega * omega;
        let gamma = dt * (dd + dt * kk); gamma = gamma ? 1 / gamma : 0;
        const bias = C * dt * kk * gamma;
        imp = -(vrel + bias) / (k + gamma);
      } else imp = -(vrel + 0.2 / dt * C) / k;
      apply(scale(u, imp));
    }
  }

  /* -------------------------------------------------------------- queries */

  query(wid: number, x1: number, y1: number, x2: number, y2: number) {
    const w = this.world(wid);
    this.updateAABBs(w);
    const bb = [this.down(x1), this.down(y1), this.down(x2), this.down(y2)];
    const out: number[] = [];
    for (const b of w.bodies) for (const f of b.fixtures) if (f.aabb[0] <= bb[2] && f.aabb[2] >= bb[0] && f.aabb[1] <= bb[3] && f.aabb[3] >= bb[1]) out.push(f.id);
    return out;
  }

  raycast(wid: number, x1: number, y1: number, x2: number, y2: number) {
    const w = this.world(wid);
    const p1 = v(this.down(x1), this.down(y1)), p2 = v(this.down(x2), this.down(y2));
    const hits: { f: Fixture; x: number; y: number; nx: number; ny: number; t: number }[] = [];
    for (const b of w.bodies) for (const f of b.fixtures) {
      const h = rayFixture(f, p1, p2, 1);
      if (h) hits.push({ f, x: p1.x + (p2.x - p1.x) * h.t, y: p1.y + (p2.y - p1.y) * h.t, nx: h.nx, ny: h.ny, t: h.t });
    }
    hits.sort((p, q) => p.t - q.t);
    const out: number[] = [];
    for (const h of hits) out.push(h.f.id, this.up(h.x), this.up(h.y), h.nx, h.ny, h.t);
    return out;
  }

  distance(f1: number, f2: number) {
    const a = this.fixture(f1), b = this.fixture(f2);
    const pa = this.center(a.body), pb = this.center(b.body);
    const d = len(sub(pb, pa));
    return multi(this.up(d), this.up(pa.x), this.up(pa.y), this.up(pb.x), this.up(pb.y));
  }

  contactInfo(fa: number, fb: number, what: string): unknown {
    const A = this.fixture(fa);
    const key = Math.min(fa, fb) + ':' + Math.max(fa, fb);
    const c = A.body.world.contacts.get(key);
    if (!c) return undefined;
    const flip = c.fa.id !== fa ? -1 : 1;
    if (what === 'normal') return multi(c.normal.x * flip, c.normal.y * flip);
    if (what === 'positions') return multi(...c.points.flatMap((p) => [this.up(p.p.x), this.up(p.p.y)]));
    if (what === 'friction') return c.friction;
    if (what === 'restitution') return c.restitution;
    return undefined;
  }
  contactEnable(fa: number, fb: number, e: boolean) {
    const A = this.fixture(fa);
    const c = A.body.world.contacts.get(Math.min(fa, fb) + ':' + Math.max(fa, fb));
    if (c) c.enabled = e;
  }
}

/* ------------------------------------------------------------ geometry */

function setAngle(b: Body, a: number) { b.angle = a; b.c = Math.cos(a); b.s = Math.sin(a); }

function setPolygon(s: Shape, verts: V[]) {
  // ensure counter-clockwise (in y-down screen space this is clockwise visually; only consistency matters)
  let area = 0;
  for (let i = 0; i < verts.length; i++) area += cross(verts[i], verts[(i + 1) % verts.length]);
  if (area < 0 && verts.length > 2) verts = verts.slice().reverse();
  s.verts = verts;
  s.normals = verts.map((p, i) => {
    const q = verts[(i + 1) % verts.length];
    const e = sub(q, p);
    const l = len(e) || 1;
    return v(e.y / l, -e.x / l);
  });
}

function convexHull(pts: V[]): V[] {
  if (pts.length <= 3) return pts;
  const p = pts.slice().sort((a, b) => a.x - b.x || a.y - b.y);
  const lower: V[] = [], upper: V[] = [];
  for (const q of p) { while (lower.length >= 2 && cross(sub(lower[lower.length - 1], lower[lower.length - 2]), sub(q, lower[lower.length - 2])) <= 0) lower.pop(); lower.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (upper.length >= 2 && cross(sub(upper[upper.length - 1], upper[upper.length - 2]), sub(q, upper[upper.length - 2])) <= 0) upper.pop(); upper.push(q); }
  upper.pop(); lower.pop();
  return lower.concat(upper);
}

function massOf(s: Shape, density: number): { mass: number; center: V; I: number } {
  if (s.type === 'circle') {
    const m = density * Math.PI * s.radius * s.radius;
    return { mass: m, center: s.p, I: m * (0.5 * s.radius * s.radius + dot(s.p, s.p)) };
  }
  if (s.type !== 'polygon' || s.verts.length < 3) return { mass: 0, center: v(0, 0), I: 0 };
  let area = 0, cx = 0, cy = 0, I = 0;
  const o = s.verts[0];
  for (let i = 1; i + 1 < s.verts.length; i++) {
    const e1 = sub(s.verts[i], o), e2 = sub(s.verts[i + 1], o);
    const d = cross(e1, e2);
    const ta = d / 2;
    area += ta;
    cx += ta * (e1.x + e2.x) / 3; cy += ta * (e1.y + e2.y) / 3;
    const intx2 = e1.x * e1.x + e2.x * e1.x + e2.x * e2.x, inty2 = e1.y * e1.y + e2.y * e1.y + e2.y * e2.y;
    I += (0.25 / 3 * d) * (intx2 + inty2);
  }
  const m = density * Math.abs(area);
  const c = v(cx / area + o.x, cy / area + o.y);
  const cl = v(cx / area, cy / area);
  const Io = density * Math.abs(I);
  return { mass: m, center: c, I: Io + m * (dot(c, c) - dot(cl, cl)) };
}

function worldVerts(s: Shape, b: { pos: V; c: number; s: number }): V[] { return s.verts.map((p) => add(b.pos, rot(p, b.c, b.s))); }

function shapeAABB(s: Shape, b: { pos: V; c: number; s: number }): [number, number, number, number] {
  if (s.type === 'circle') { const c = add(b.pos, rot(s.p, b.c, b.s)); return [c.x - s.radius, c.y - s.radius, c.x + s.radius, c.y + s.radius]; }
  const pts = s.type === 'chain' ? s.chain!.map((p) => add(b.pos, rot(p, b.c, b.s))) : worldVerts(s, b);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  return [x0 - 0.01, y0 - 0.01, x1 + 0.01, y1 + 0.01];
}

function testPointLocal(s: Shape, p: V): boolean {
  if (s.type === 'circle') return len(sub(p, s.p)) <= s.radius;
  if (s.type !== 'polygon') return false;
  for (let i = 0; i < s.verts.length; i++) if (dot(s.normals[i], sub(p, s.verts[i])) > 0) return false;
  return true;
}

interface Manifold { normal: V; points: { p: V; depth: number }[] }

/** convex pieces of a fixture in world space */
function pieces(f: Fixture): { circle?: { c: V; r: number }; poly?: { v: V[]; n: V[] } }[] {
  const s = f.shape, b = f.body;
  if (s.type === 'circle') return [{ circle: { c: add(b.pos, rot(s.p, b.c, b.s)), r: s.radius } }];
  if (s.type === 'chain') {
    const pts = s.chain!.map((p) => add(b.pos, rot(p, b.c, b.s)));
    const out = [];
    const n = s.loop ? pts.length : pts.length - 1;
    for (let i = 0; i < n; i++) out.push({ poly: edgePoly(pts[i], pts[(i + 1) % pts.length]) });
    return out;
  }
  const verts = worldVerts(s, b);
  if (s.type === 'edge') return [{ poly: edgePoly(verts[0], verts[1]) }];
  return [{ poly: { v: verts, n: s.normals.map((nn) => rot(nn, b.c, b.s)) } }];
}
function edgePoly(a: V, b: V) {
  const e = sub(b, a); const l = len(e) || 1;
  const n = v(e.y / l, -e.x / l);
  return { v: [a, b], n: [n, scale(n, -1)] };
}

function collide(A: Fixture, B: Fixture): Manifold | null {
  const pa = pieces(A), pb = pieces(B);
  let best: Manifold | null = null;
  const pts: { p: V; depth: number }[] = [];
  let normal: V | null = null;
  for (const a of pa) for (const b of pb) {
    let m: Manifold | null = null;
    if (a.circle && b.circle) m = circleCircle(a.circle, b.circle);
    else if (a.poly && b.circle) m = polyCircle(a.poly, b.circle);
    else if (a.circle && b.poly) { m = polyCircle(b.poly, a.circle); if (m) m.normal = scale(m.normal, -1); }
    else if (a.poly && b.poly) m = polyPoly(a.poly, b.poly);
    if (m && m.points.length) {
      if (!best || m.points[0].depth > best.points[0].depth) best = m;
      if (!normal) normal = m.normal;
      if (dot(m.normal, normal) > 0.7) pts.push(...m.points);
    }
  }
  if (!best) return null;
  return { normal: normal ?? best.normal, points: pts.slice(0, 2) };
}

function circleCircle(a: { c: V; r: number }, b: { c: V; r: number }): Manifold | null {
  const d = sub(b.c, a.c);
  const dist = len(d);
  if (dist > a.r + b.r) return null;
  const n = dist > 1e-9 ? scale(d, 1 / dist) : v(0, 1);
  return { normal: n, points: [{ p: add(a.c, scale(n, a.r - (a.r + b.r - dist) / 2)), depth: a.r + b.r - dist }] };
}

function polyCircle(p: { v: V[]; n: V[] }, c: { c: V; r: number }): Manifold | null {
  let sep = -Infinity, idx = 0;
  for (let i = 0; i < p.v.length; i++) {
    const s = dot(p.n[i], sub(c.c, p.v[i]));
    if (s > c.r) return null;
    if (s > sep) { sep = s; idx = i; }
  }
  const v1 = p.v[idx], v2 = p.v[(idx + 1) % p.v.length];
  if (sep < 1e-9) {
    const n = p.n[idx];
    return { normal: n, points: [{ p: sub(c.c, scale(n, c.r)), depth: c.r - sep }] };
  }
  const u1 = dot(sub(c.c, v1), sub(v2, v1)), u2 = dot(sub(c.c, v2), sub(v1, v2));
  if (u1 <= 0) {
    const d = sub(c.c, v1); const l = len(d);
    if (l > c.r) return null;
    const n = scale(d, 1 / (l || 1));
    return { normal: n, points: [{ p: v1, depth: c.r - l }] };
  }
  if (u2 <= 0) {
    const d = sub(c.c, v2); const l = len(d);
    if (l > c.r) return null;
    const n = scale(d, 1 / (l || 1));
    return { normal: n, points: [{ p: v2, depth: c.r - l }] };
  }
  const n = p.n[idx];
  return { normal: n, points: [{ p: sub(c.c, scale(n, c.r)), depth: c.r - sep }] };
}

function maxSeparation(a: { v: V[]; n: V[] }, b: { v: V[]; n: V[] }): [number, number] {
  let best = -Infinity, idx = 0;
  for (let i = 0; i < a.n.length; i++) {
    const n = a.n[i];
    let si = Infinity;
    for (const q of b.v) si = Math.min(si, dot(n, sub(q, a.v[i])));
    if (si > best) { best = si; idx = i; }
  }
  return [best, idx];
}

function polyPoly(a: { v: V[]; n: V[] }, b: { v: V[]; n: V[] }): Manifold | null {
  const [sa, ia] = maxSeparation(a, b);
  if (sa > 0) return null;
  const [sb, ib] = maxSeparation(b, a);
  if (sb > 0) return null;
  let ref = a, inc = b, ri = ia, flip = false;
  if (sb > sa + 0.0005) { ref = b; inc = a; ri = ib; flip = true; }
  const n = ref.n[ri];
  // incident edge: most anti-parallel normal
  let ii = 0, mind = Infinity;
  for (let i = 0; i < inc.n.length; i++) { const d = dot(n, inc.n[i]); if (d < mind) { mind = d; ii = i; } }
  let i1 = inc.v[ii], i2 = inc.v[(ii + 1) % inc.v.length];
  const r1 = ref.v[ri], r2 = ref.v[(ri + 1) % ref.v.length];
  const t = sub(r2, r1); const tl = len(t) || 1; const tn = scale(t, 1 / tl);
  // clip incident segment to the reference edge side planes
  const clip = (p1: V, p2: V, nn: V, off: number): V[] | null => {
    const d1 = dot(nn, p1) - off, d2 = dot(nn, p2) - off;
    const out: V[] = [];
    if (d1 <= 0) out.push(p1);
    if (d2 <= 0) out.push(p2);
    if (d1 * d2 < 0) out.push(add(p1, scale(sub(p2, p1), d1 / (d1 - d2))));
    return out.length >= 2 ? out : null;
  };
  let c = clip(i1, i2, scale(tn, -1), -dot(tn, r1));
  if (!c) return null;
  [i1, i2] = c;
  c = clip(i1, i2, tn, dot(tn, r2));
  if (!c) return null;
  const pts: { p: V; depth: number }[] = [];
  for (const p of c.slice(0, 2)) {
    const sep = dot(n, sub(p, r1));
    if (sep <= 0) pts.push({ p, depth: -sep });
  }
  if (!pts.length) return null;
  return { normal: flip ? scale(n, -1) : n, points: pts };
}

function rayFixture(f: Fixture, p1: V, p2: V, maxFrac: number): { nx: number; ny: number; t: number } | null {
  const d = sub(p2, p1);
  let best: { nx: number; ny: number; t: number } | null = null;
  for (const pc of pieces(f)) {
    if (pc.circle) {
      const s = sub(p1, pc.circle.c);
      const b = dot(s, s) - pc.circle.r * pc.circle.r;
      const cc = dot(s, d), rr = dot(d, d);
      const sigma = cc * cc - rr * b;
      if (sigma < 0 || rr < 1e-12) continue;
      const t = (-cc - Math.sqrt(sigma)) / rr;
      if (t >= 0 && t <= maxFrac && (!best || t < best.t)) {
        const n = add(s, scale(d, t)); const l = len(n) || 1;
        best = { nx: n.x / l, ny: n.y / l, t };
      }
    } else if (pc.poly) {
      let lower = 0, upper = maxFrac, index = -1;
      const pv = pc.poly.v;
      if (pv.length === 2) {
        // segment
        const e = sub(pv[1], pv[0]);
        const den = cross(d, e);
        if (Math.abs(den) < 1e-12) continue;
        const t = cross(sub(pv[0], p1), e) / den;
        const u = cross(sub(pv[0], p1), d) / den;
        if (t >= 0 && t <= maxFrac && u >= 0 && u <= 1 && (!best || t < best.t)) {
          let n = pc.poly.n[0];
          if (dot(n, d) > 0) n = scale(n, -1);
          best = { nx: n.x, ny: n.y, t };
        }
        continue;
      }
      let ok = true;
      for (let i = 0; i < pv.length; i++) {
        const num = dot(pc.poly.n[i], sub(pv[i], p1));
        const den = dot(pc.poly.n[i], d);
        if (den === 0) { if (num < 0) { ok = false; break; } }
        else if (den < 0 && num < lower * den) { lower = num / den; index = i; }
        else if (den > 0 && num < upper * den) upper = num / den;
        if (upper < lower) { ok = false; break; }
      }
      if (ok && index >= 0 && (!best || lower < best.t)) best = { nx: pc.poly.n[index].x, ny: pc.poly.n[index].y, t: lower };
    }
  }
  return best;
}

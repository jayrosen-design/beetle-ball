// The dung ball: rolls, bumps, grows, and carries what it has picked up.
import * as THREE from 'three';
import { clamp, damp, random } from './util.js';
import { EDGE } from './level.js';

const GAIN = 0.155; // growth from one thing exactly as big as the ball can take; smaller ones give less
const CARRY = 230; // things shown on the ball
const START = 0.04;

const V = new THREE.Vector3();
const W = new THREE.Vector3();
const Q = new THREE.Quaternion();
const M = new THREE.Matrix4();
const N = new THREE.Matrix4();
const S = new THREE.Vector3();
const AXIS = new THREE.Vector3();
const n3 = [0, 1, 0];

function lumpy() {
  const g = new THREE.IcosahedronGeometry(1, 12);
  const p = g.attributes.position;
  const R = random(5);
  const lumps = Array.from({ length: 34 }, () => { V.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize(); return [V.x, V.y, V.z, R.range(0.25, 0.55), R.range(-0.02, 0.055)]; });
  const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 1) {
    V.fromBufferAttribute(p, i).normalize();
    let h = 0;
    lumps.forEach(([x, y, z, w, k]) => { const d = Math.acos(clamp(V.x * x + V.y * y + V.z * z, -1, 1)) / w; if (d < 1) h += k * (1 - d * d) ** 2; });
    h += 0.012 * Math.sin(V.x * 19 + V.y * 7) * Math.sin(V.y * 23 + V.z * 5) + 0.007 * Math.sin(V.z * 41 + V.x * 13);
    p.setXYZ(i, V.x * (1 + h), V.y * (1 + h), V.z * (1 + h));
    const t = clamp(0.72 + h * 5.5, 0.4, 1.1);
    c.set([t, t, t], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.computeVertexNormals();
  return g;
}

export default class Ball {
  constructor(field, land, water, soil) {
    this.field = field;
    this.land = land;
    this.water = water;
    const tex = soil.clone();
    tex.repeat.set(3, 2);
    tex.needsUpdate = true;
    this.mesh = new THREE.Mesh(lumpy(), new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, color: '#d09a63', roughness: 0.95, bumpMap: tex, bumpScale: 2.4 }));
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.events = [];
    this.reset({ x: 0, y: 0, z: 0 });
  }

  reset(start) {
    this.x = start.x; this.y = start.y + START * 0.6; this.z = start.z;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.volume = START ** 3;
    this.size = START; // diameter now shown
    this.turn = new THREE.Quaternion();
    this.held = [];
    this.count = 0;
    this.kinds = new Map();
    this.biggest = null;
    this.bonkWait = 0;
    this.boost = 0;
    this.boostWait = 0;
    this.squash = 0;
    this.grounded = false;
    this.wet = false;
    this.events.length = 0;
  }

  get goalSize() { return Math.cbrt(this.volume); }

  get grab() { return this.size * 1.0; }

  get topSpeed() { return 0.19 * (this.size / START) ** 0.83; }

  dash() {
    if (this.boostWait > 0) return false;
    this.boost = 0.9;
    this.boostWait = 3.2;
    return true;
  }

  update(dt, wish) {
    this.size += (this.goalSize - this.size) * (1 - Math.exp(-6 * dt));
    this.bonkWait = Math.max(0, this.bonkWait - dt);
    this.boostWait = Math.max(0, this.boostWait - dt);
    this.boost = Math.max(0, this.boost - dt);
    this.squash = damp(this.squash, 0, 9, dt);
    const steps = clamp(Math.ceil((Math.hypot(this.vx, this.vy, this.vz) * dt) / (this.size * 0.1)), 2, 6);
    for (let i = 0; i < steps; i += 1) this.step(dt / steps, wish);
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.quaternion.copy(this.turn);
    this.mesh.scale.setScalar(this.size * 0.44);
  }

  step(dt, wish) {
    const R = this.size / 2;
    const top = this.topSpeed * (this.boost > 0 ? 1.75 : 1);
    const push = Math.hypot(wish.x, wish.z);
    const rate = push > 0.05 ? (this.boost > 0 ? 9 : 4.6) : 2.6; // eslint-disable-line no-nested-ternary
    const k = 1 - Math.exp(-rate * dt);
    const grip = this.grounded ? 1 : 0.35;
    this.vx += (wish.x * top - this.vx) * k * grip;
    this.vz += (wish.z * top - this.vz) * k * grip;
    this.vy -= 15 * this.size * dt;
    const [ox, oz] = [this.x, this.z];
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;
    this.grounded = false;

    // the land, and the pond, on which the ball floats
    const h = this.land.height(this.x, this.z);
    const float = this.water.level - this.size * 0.3;
    const wet = h < float;
    if (wet !== this.wet) { this.wet = wet; this.events.push(['splash', wet]); }
    if (wet) { n3[0] = 0; n3[1] = 1; n3[2] = 0; } else this.land.normal(this.x, this.z, n3);
    const deep = R - (this.y - Math.max(h, float)) * n3[1];
    if (deep > 0) this.shove(n3[0], n3[1], n3[2], deep);

    // the rim of the level
    const out = Math.hypot(this.x, this.z);
    const rim = EDGE - R * 0.4;
    if (out > rim) this.shove(-this.x / out, 0, -this.z / out, out - rim);

    // things
    const { field } = this;
    const grab = this.size * 0.5 * 1.1;
    field.around(this.x, this.z, grab + 0.05, (t) => {
      if (!t.live) return;
      const dy = t.y - this.y;
      if (dy > grab || dy + t.k.dims[1] * t.scale < -grab * 1.2) return;
      const can = t.need <= this.grab && !(t.shy > 0);
      const hit = field.touch(t, this.x, this.y, this.z, can ? grab : R);
      if (hit.depth <= 0) return;
      if (can) { this.take(t); return; }
      if (t.need < this.size * 0.1) return;
      const into = -(this.vx * hit.x + this.vy * hit.y + this.vz * hit.z);
      const flat = Math.hypot(hit.x, hit.z);
      if (flat > 0.75 && into > this.topSpeed * 0.62 && this.bonkWait === 0) this.bonk(t, hit, into);
      if (flat > 0.75 && into > this.topSpeed * 0.2) { t.nudge = 1; }
      if (flat > 0.6) this.wall = [hit.x, hit.z, t];
      if (hit.y > 0.12 && hit.y < 0.85 && into > 0 && push > 0.3) this.vy += into * 0.9; // a little help over low steps
      let give = 0; // things not much too big slide away instead of standing firm
      if (flat > 0.3 && !t.k.fixed && t.need < this.size * 2.4) { give = 0.62; field.push(t, -hit.x * hit.depth * give, -hit.z * hit.depth * give); }
      this.shove(hit.x, hit.y, hit.z, hit.depth * (1 - give));
    });

    // rolling
    const [mx, mz] = [this.x - ox, this.z - oz];
    const move = Math.hypot(mx, mz);
    if (move > 1e-7) {
      AXIS.set(mz / move, 0, -mx / move);
      this.turn.premultiply(Q.setFromAxisAngle(AXIS, move / R)).normalize();
    }
  }

  shove(nx, ny, nz, depth) {
    this.x += nx * depth;
    this.y += ny * depth;
    this.z += nz * depth;
    const into = this.vx * nx + this.vy * ny + this.vz * nz;
    if (into < 0) {
      if (ny > 0.7 && -into > this.size * 3.2) { this.squash = Math.min(0.3, -into / (this.size * 26)); this.events.push(['land', -into / this.size]); }
      this.vx -= nx * into; this.vy -= ny * into; this.vz -= nz * into;
    }
    if (ny > 0.35) this.grounded = true;
  }

  /** Picks a thing up and sticks it on where it was touched. */
  take(thing) {
    const t = thing;
    this.field.remove(t);
    t.held = true;
    t.glow = 0;
    const R = this.size / 2;
    if (!t.spent) this.volume *= 1 + GAIN * Math.min(1, t.need / this.goalSize) ** 2;
    this.count += 1;
    this.kinds.set(t.kind, (this.kinds.get(t.kind) ?? 0) + 1);
    if (!this.biggest || t.need > this.biggest.need) this.biggest = t;

    // place it in the ball's own frame
    const mid = V.set(t.x, t.y + t.k.middle[1] * t.scale, t.z);
    const way = W.copy(mid).set(mid.x - this.x, mid.y - this.y, mid.z - this.z);
    if (way.lengthSq() < 1e-12) way.set(0, 1, 0);
    const inv = this.turn.clone().invert();
    t.from = way.length();
    t.way = way.clone().normalize().applyQuaternion(inv);
    t.spin = new THREE.Quaternion().setFromAxisAngle(AXIS.set(0, 1, 0), t.rot).premultiply(inv);
    t.sits = R * 0.9 + Math.min(t.k.dims[1], t.k.flat * 2, t.k.dims[0], t.k.dims[2]) * t.scale * 0.3;
    t.age = 0;
    this.held.push(t);
    this.events.push(['take', t]);
  }

  bonk(t, hit, into) {
    this.bonkWait = 0.7;
    this.vx += hit.x * into * 0.55;
    this.vz += hit.z * into * 0.55;
    this.vy += this.size * 1.6;
    // a hard knock shakes the last thing loose; the ball keeps its size and the thing can be picked up again
    let lost = 0;
    if (into > this.topSpeed * 0.95 && this.held.length > 20 && this.held.at(-1).need > this.size * 0.15) {
      const o = this.held.pop();
      o.spent = true;
      this.drop(o);
      V.copy(o.way).applyQuaternion(this.turn);
      const v = this.topSpeed * 0.8;
      this.field.release(o, this.x + V.x * this.size * 0.5, this.y + Math.max(0, V.y) * this.size * 0.5, this.z + V.z * this.size * 0.5, V.x * v, this.size * 3.4, V.z * v);
      lost = 1;
    }
    this.events.push(['bonk', t, into / this.topSpeed, lost]);
  }

  drop(t) {
    this.count -= 1;
    const n = this.kinds.get(t.kind) - 1;
    if (n) this.kinds.set(t.kind, n); else this.kinds.delete(t.kind);
  }

  /** Draws the load: things sink in as the ball outgrows them. */
  draw(items, dt) {
    const core = this.size * 0.44;
    const { held } = this;
    if (held.length > CARRY + 30) {
      const keep = held.splice(0, held.length - CARRY);
      held.unshift(...keep.filter((t) => t.need > this.size * 0.3).slice(-30));
      while (held.length > CARRY + 20) held.shift();
    }
    for (let i = held.length - 1; i >= 0; i -= 1) {
      const t = held[i];
      const { k } = t;
      t.age += dt;
      const f = Math.min(1, t.age / 0.16);
      // things ride up with the surface for a while, half sunk, until they are small against the ball
      t.sits = Math.max(t.sits, core - t.r * 0.1);
      if (t.need < this.size * 0.07) held.splice(i, 1);
      else {
        const far = t.from + (t.sits - t.from) * f * (2 - f);
        const pop = 1 + 0.28 * Math.sin(Math.min(1, t.age / 0.26) * Math.PI);
        const s = t.scale * k.reach * pop;
        // the model's origin is at its foot: shift so that its middle sits at the spot
        S.set(k.middle[0], k.middle[1], k.middle[2]).multiplyScalar(-t.scale * pop).applyQuaternion(t.spin);
        N.compose(V.copy(t.way).multiplyScalar(far).add(S), t.spin, S.setScalar(s));
        M.compose(W.set(this.x, this.y, this.z), this.turn, S.setScalar(1)).multiply(N);
        const [r, g, b] = t.tint ?? [1, 1, 1];
        const near = t.r > this.size * 0.045 ? 0 : 1;
        if (k.anim) { t.phase += dt * (t.age < 6 ? 1.6 : 0.5) / k.anim.beat; items.batch(t.kind, near).add(M.elements, 0, k.anim.at - k.v[0], k.v[1], k.anim.amp / k.reach, t.phase, r, g, b, t.age < 0.3 ? 1 - t.age / 0.3 : 0, true); } else items.batch(t.kind, near).add(M.elements, 0, 0, 0, 0, 0, r, g, b, t.age < 0.3 ? 1 - t.age / 0.3 : 0, true);
      }
    }
  }
}

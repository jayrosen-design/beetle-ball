// Everything lying about in the level: finding what the ball touches, small lives of the animals, and choosing what to draw.
import {
  TAU, clamp, damp, topAt, turnTo,
} from './util.js';

const CELL = 2.5;
const WHITE = [1, 1, 1];
const CROSS = new Set(['goat', 'rooster', 'turkey', 'muscovy', 'dung_rival', 'warthog', 'ostrich', 'buffalo', 'rhino', 'elephant']); // these go for a ball that is smaller than they are
const SWAY = { corn_stalk: 0.05, sunflower: 0.05, cattail: 0.06, gold_grass: 0.06, red_grass: 0.05, green_tuft: 0.04, papyrus: 0.05 };

export default class Field {
  constructor(items, land) {
    this.items = items;
    this.kinds = items.list;
    this.land = land;
    this.hit = { depth: 0, x: 0, y: 0, z: 0 };
    this.things = [];
    this.cells = new Map();
    this.movers = [];
    this.falling = [];
    this.suns = [];
    this.stats = { drawn: 0, kinds: 0 };
    this.light = null; // underground: gives the painted light at a spot
    this.depths = null; // underground: the places in view, from one to another
  }

  fill(plan) {
    this.things = plan.items.map((p) => {
      const k = this.kinds[p.kind];
      return {
        ...p, k, need: p.gate ?? k.need * p.scale, r: k.radius * p.scale, rise: Math.abs(Math.sin(p.pitch)) * k.flat * p.scale, live: true, held: false, fade: 1, glow: 0, vy: 0, phase: Math.random(), m: new Float32Array(16), cells: [],
      };
    });
    this.things.forEach((t) => {
      const it = t;
      if (it.on !== null) { it.deck = this.things[it.on]; it.deck.load = true; }
      if (!it.deck && this.overWater(it.x, it.z)) it.y = Math.max(it.y, this.land.water(it.x, it.z) - it.k.dims[1] * it.scale * (it.k.id === 'lily_pad' ? 0.1 : 0.24));
      it.home = [it.x, it.y, it.z];
      if (it.k.move && it.k.move !== 'stay') { it.goal = [it.x, it.z]; it.wait = Math.random() * 4; it.speed = 0; it.high = it.k.move === 'fly' ? it.need * (0.7 + Math.random() * 0.8) : 0; this.movers.push(it); }
      if (it.k.id === 'golden_sun') this.suns.push(it);
      this.pose(it);
      this.file(it);
    });
    return this;
  }

  /** Underground only what lies in the places in view counts. */
  inView(t) { return !this.depths || (t.place >= this.depths[0] && t.place <= this.depths[1]); }

  /** The highest flat thing or land under a spot, below a ceiling: what feet and falling things land on. */
  floor(x, z, ceiling = Infinity) {
    let y = Math.max(this.land.height(x, z), this.land.water(x, z));
    this.under = null; // the thing found there, if it is not the land
    this.around(x, z, 0.01, (t) => {
      const top = t.k.stand ? topAt(t.k.parts, t, x, z, ceiling) : null;
      if (top !== null && top > y) { y = top; this.under = t; }
    });
    return y;
  }

  overWater(x, z) { return this.land.height(x, z) < this.land.water(x, z); }

  /** Is a spot still on the thing that carries this one, at the same height? */
  onDeck(t, x, z) {
    const y = topAt(t.deck.k.parts, t.deck, x, z, t.home[1] + t.r + 0.02);
    return y !== null && Math.abs(y - t.home[1]) < 0.02 + t.r * 0.5;
  }

  pose(t) {
    const { m } = t;
    const s = t.scale * t.k.reach;
    const [c, n] = [Math.cos(t.rot), Math.sin(t.rot)];
    const [p, q] = t.pitch ? [Math.cos(t.pitch), Math.sin(t.pitch)] : [1, 0];
    m[0] = c * s; m[1] = 0; m[2] = -n * s; m[3] = 0;
    m[4] = n * q * s; m[5] = p * s; m[6] = c * q * s; m[7] = 0;
    m[8] = n * p * s; m[9] = -q * s; m[10] = c * p * s; m[11] = 0;
    m[12] = t.x; m[13] = t.y; m[14] = t.z; m[15] = 1;
  }

  // ---- finding things ----

  file(t) {
    const r = t.k.flat * t.scale * 1.1;
    const x0 = Math.floor((t.x - r) / CELL);
    const x1 = Math.floor((t.x + r) / CELL);
    const z0 = Math.floor((t.z - r) / CELL);
    const z1 = Math.floor((t.z + r) / CELL);
    for (let i = x0; i <= x1; i += 1) {
      for (let j = z0; j <= z1; j += 1) {
        const key = i * 4096 + j;
        let list = this.cells.get(key);
        if (!list) { list = []; this.cells.set(key, list); }
        list.push(t);
        t.cells.push(list);
      }
    }
  }

  unfile(thing) {
    const t = thing;
    t.cells.forEach((list) => { const i = list.indexOf(t); if (i >= 0) { list[i] = list.at(-1); list.pop(); } }); // eslint-disable-line no-param-reassign
    t.cells = [];
  }

  /** Moves a thing; it is filed anew only where it comes into other cells. */
  shift(thing, x, z) {
    const t = thing;
    const r = t.k.flat * t.scale * 1.1;
    const same = [[t.x, x], [t.z, z]].every(([a, b]) => Math.floor((a - r) / CELL) === Math.floor((b - r) / CELL) && Math.floor((a + r) / CELL) === Math.floor((b + r) / CELL));
    if (!same) this.unfile(t);
    t.x = x;
    t.z = z;
    if (!same) this.file(t);
  }

  /** Calls f once for each thing filed near the spot. */
  around(x, z, r, f) {
    const [x0, x1, z0, z1] = [x - r, x + r, z - r, z + r].map((v) => Math.floor(v / CELL));
    this.mark = (this.mark ?? 0) + 1;
    for (let i = x0; i <= x1; i += 1) {
      for (let j = z0; j <= z1; j += 1) {
        const list = this.cells.get(i * 4096 + j);
        if (list) for (let k = list.length - 1; k >= 0; k -= 1) { const t = list[k]; if (t && t.mark !== this.mark) { t.mark = this.mark; f(t); } }
      }
    }
  }

  /** How deep a sphere reaches into a thing (this.hit: depth and the way out). Below zero: how far apart. */
  touch(t, px, py, pz, R) {
    const { hit } = this;
    hit.depth = -Infinity;
    const s = t.scale;
    const r = R / s;
    const [c, n] = [Math.cos(t.rot), Math.sin(t.rot)];
    const [dx, dy, dz] = [(px - t.x) / s, (py - t.y) / s, (pz - t.z) / s];
    const lx = dx * c - dz * n;
    let [ly, lz] = [dy, dx * n + dz * c];
    const [pc, ps] = t.pitch ? [Math.cos(t.pitch), Math.sin(t.pitch)] : [1, 0];
    if (ps) [ly, lz] = [ly * pc + lz * ps, lz * pc - ly * ps];
    const { parts } = t.k;
    for (let i = 0; i < parts.length; i += 1) {
      const [cx, cy, cz, hx, hy, hz, deg = 0, yaw = 0] = parts[i];
      const tilt = (deg * Math.PI) / 180;
      let [x, y, z] = [lx - cx, ly - cy, lz - cz];
      const [ya, yb] = yaw ? [Math.cos((yaw * Math.PI) / 180), Math.sin((yaw * Math.PI) / 180)] : [1, 0];
      if (yaw) [x, z] = [x * ya - z * yb, x * yb + z * ya];
      if (tilt) { const [a, b] = [Math.cos(tilt), Math.sin(tilt)]; [y, z] = [y * a + z * b, z * a - y * b]; }
      let ox; let oy; let oz; let depth;
      if (hz < 0) {
        const rho = Math.hypot(x, z) || 1e-9;
        const qr = Math.min(rho, hx);
        const qy = clamp(y, -hy, hy);
        const [ar, ay] = [rho - qr, y - qy];
        const d = Math.hypot(ar, ay);
        if (d > 1e-9) { depth = r - d; ox = (x / rho) * (ar / d); oz = (z / rho) * (ar / d); oy = ay / d; } else if (hx - rho < hy - Math.abs(y)) { depth = r + hx - rho; ox = x / rho; oz = z / rho; oy = 0; } else { depth = r + hy - Math.abs(y); ox = 0; oz = 0; oy = Math.sign(y) || 1; }
      } else {
        const [qx, qy, qz] = [clamp(x, -hx, hx), clamp(y, -hy, hy), clamp(z, -hz, hz)];
        const [ax, ay, az] = [x - qx, y - qy, z - qz];
        const d = Math.hypot(ax, ay, az);
        if (d > 1e-9) { depth = r - d; ox = ax / d; oy = ay / d; oz = az / d; } else {
          const [ex, ey, ez] = [hx - Math.abs(x), hy - Math.abs(y), hz - Math.abs(z)];
          ox = 0; oy = 0; oz = 0;
          if (ey <= ex && ey <= ez) { oy = Math.sign(y) || 1; depth = r + ey; } else if (ex <= ez) { ox = Math.sign(x) || 1; depth = r + ex; } else { oz = Math.sign(z) || 1; depth = r + ez; }
        }
      }
      if (depth > hit.depth) {
        if (tilt) { const [a, b] = [Math.cos(tilt), Math.sin(tilt)]; [oy, oz] = [oy * a - oz * b, oz * a + oy * b]; }
        if (yaw) [ox, oz] = [ox * ya + oz * yb, oz * ya - ox * yb];
        if (ps) [oy, oz] = [oy * pc - oz * ps, oz * pc + oy * ps];
        hit.depth = depth;
        hit.x = ox * c + oz * n;
        hit.y = oy;
        hit.z = -ox * n + oz * c;
      }
    }
    hit.depth *= s;
    return hit;
  }

  /** Slides a thing along the ground. */
  push(thing, dx, dz) {
    const t = thing;
    this.unfile(t);
    t.x += dx;
    t.z += dz;
    t.home[0] += dx;
    t.home[2] += dz;
    if (t.deck && !this.onDeck(t, t.x, t.z)) { t.deck = null; t.vy = 0; if (!this.falling.includes(t)) this.falling.push(t); }
    if (!t.deck && !this.falling.includes(t) && !this.overWater(t.x, t.z)) {
      const y = this.land.height(t.x, t.z);
      if (y < t.y - 0.05 - t.r * 0.3) { t.vy = 0; this.falling.push(t); } else t.y = y; // over an edge
    }
    this.pose(t);
    this.file(t);
  }

  remove(thing) {
    const t = thing;
    t.live = false;
    this.unfile(t);
    if (t.load) this.things.forEach((o) => { if (o.live && o.deck === t) { o.deck = null; o.vy = 0; this.falling.push(o); } }); // eslint-disable-line no-param-reassign
  }

  /** Lets go of something the ball lost. */
  release(thing, x, y, z, vx, vy, vz) {
    const t = thing;
    Object.assign(t, { live: true, held: false, x, y, z, rot: Math.random() * TAU, pitch: 0, rise: 0, vx, vy, vz, deck: null, shy: 0.9 });
    t.home = [x, y, z];
    this.pose(t);
    this.file(t);
    this.falling.push(t);
  }

  // ---- small lives ----

  update(dt, time, ball) {
    const D = ball.size;
    for (let i = this.falling.length - 1; i >= 0; i -= 1) {
      const t = this.falling[i];
      t.vy -= 16 * Math.max(D, 0.05) * dt;
      if (t.vx) this.shift(t, t.x + t.vx * dt, t.z + t.vz * dt);
      t.y += t.vy * dt;
      t.shy = Math.max(0, (t.shy ?? 0) - dt);
      const wet = this.overWater(t.x, t.z);
      const floor = wet ? Math.max(this.land.height(t.x, t.z), this.land.water(t.x, t.z) - t.r * 0.3) : this.floor(t.x, t.z, t.y - t.vy * dt + 0.01 + t.r * 0.1);
      if (t.y <= floor) { t.y = floor; if (Math.abs(t.vy) > D * 1.4) { t.vy *= -0.4; t.vx = (t.vx ?? 0) * 0.5; t.vz = (t.vz ?? 0) * 0.5; } else { t.vx = 0; t.vz = 0; t.vy = 0; if (!t.shy) { this.falling.splice(i, 1); if (this.under && !wet) { t.deck = this.under; t.deck.load = true; } t.home = [t.x, t.y, t.z]; } } }
      this.pose(t);
      if (!t.live) this.falling.splice(i, 1);
    }

    this.suns.forEach((sun) => { const t = sun; if (t.live) { t.rot += dt * 1.3; this.pose(t); } });

    this.turn = ((this.turn ?? 0) + 1) % 4;
    this.peace ??= time + 12; // no animal charges before
    const whole = dt;
    this.movers.forEach((thing, i) => {
      const t = thing;
      if (!t.live || t.need < D / 46) return;
      const [bx, bz] = [ball.x - t.x, ball.z - t.z];
      const away = Math.hypot(bx, bz);
      if (away > D * 40 + 26) return;
      const far = away > D * 16 + 5; // moves every fourth time only, but four times as much
      if (far && i % 4 !== this.turn) return;
      dt = far ? whole * 4 : whole; // eslint-disable-line no-param-reassign
      const wary = t.need < D * 1.05 && t.need > D * 0.16 && away < D * 2.6 + t.r * 1.5;
      const wild = t.k.move;
      const body = t.r * 2;
      let pace = 0;
      let heading = t.rot;
      t.calm = Math.max(0, (t.calm ?? 0) - dt);
      t.charge = Math.max(0, (t.charge ?? 0) - dt);
      if (CROSS.has(t.k.id) && !t.deck && !t.calm && !t.charge && t.need > D * 1.1 && t.need < D * 5 && away < body * 5 && time > this.peace) { t.charge = 2.2; t.calm = 4; this.peace = time + 11; } // one at a time, and then none for a while
      if (wary) { // runs, but not fast enough
        heading = Math.atan2(-bx, -bz) + Math.sin(time * 5 + t.phase * 9) * 0.5;
        pace = Math.min(body * 3.2, ball.topSpeed * 0.52);
        t.wait = 0.4;
        t.scared = Math.min(1, (t.scared ?? 0) + dt * 6);
      } else if (t.charge > 0) {
        heading = Math.atan2(bx, bz);
        pace = t.charge > 1.7 ? 0 : Math.min(body * 4.5, ball.topSpeed * 1.15); // a moment of warning first
      } else {
        t.scared = Math.max(0, (t.scared ?? 0) - dt * 2);
        t.wait -= dt;
        if (t.wait < 0) {
          const range = Math.min(3.5, body * 5);
          const a = Math.random() * TAU;
          t.goal = [t.home[0] + Math.sin(a) * range * Math.random(), t.home[2] + Math.cos(a) * range * Math.random()];
          t.wait = 2 + Math.random() * 5;
        }
        const [gx, gz] = [t.goal[0] - t.x, t.goal[1] - t.z];
        if (Math.hypot(gx, gz) > body * 0.6) { heading = Math.atan2(gx, gz); pace = body * (wild === 'fly' ? 1.2 : 0.55); }
      }
      t.speed = damp(t.speed, pace, 5, dt);
      t.rot = turnTo(t.rot, heading, 1 - Math.exp(-(wary ? 9 : 3) * dt));
      const beat = t.k.anim ? 1 / t.k.anim.beat : 1;
      const stride = wild === 'fly' ? 1 : clamp(t.speed / (body * 0.7), 0, 2.4);
      t.phase += dt * beat * stride;
      const step = t.speed * dt;
      if (step > body * 1e-5 || wild === 'fly') {
        let [nx, nz] = [t.x + Math.sin(t.rot) * step, t.z + Math.cos(t.rot) * step];
        const edge = t.deck ? !this.onDeck(t, nx, nz) : Math.abs(this.land.height(nx, nz) - this.land.height(t.x, t.z)) > step * 1.2 + 1e-4;
        if (edge) { [nx, nz] = [t.x, t.z]; t.goal = [t.home[0], t.home[2]]; } // stays off edges and banks
        if (t.home[1] < this.land.water(t.x, t.z) + 0.02 && this.overWater(t.x, t.z) && !this.overWater(nx, nz)) { [nx, nz] = [t.x, t.z]; t.goal = [t.home[0], t.home[2]]; }
        this.shift(t, nx, nz);
        if (wary) { t.home[0] = nx; t.home[2] = nz; }
        const floor = t.deck ? t.home[1] : this.land.height(nx, nz);
        const wet = !t.deck && this.overWater(nx, nz);
        const base = wet ? this.land.water(nx, nz) - t.k.dims[1] * t.scale * 0.24 : floor;
        let lift = 0;
        if (wild === 'fly') lift = t.high * (1 + 0.35 * Math.sin(time * 1.7 + t.phase * 0.02 + t.home[0] * 3));
        if (wild === 'hop') { const f = (t.phase % 1); lift = t.speed > body * 0.1 ? Math.sin(f * Math.PI) * body * 0.22 : 0; }
        t.y = base + lift;
        this.pose(t);
      }
    });
  }

  // ---- choosing what to draw ----

  draw(cam, planes, ball, time, detail, shade) {
    const { items } = this;
    const D = ball.size;
    const [ex, ey, ez] = [cam.position.x, cam.position.y, cam.position.z];
    const tiny = D / 36;
    const least = 0.0052 / detail; // smaller than this against its distance: not worth drawing
    let drawn = 0;
    const [bx, by, bz] = [ball.x - ex, ball.y - ey, ball.z - ez];
    const bl = bx * bx + by * by + bz * bz;
    const reach = D * 1.9;
    for (let i = 0; i < this.things.length; i += 1) {
      const t = this.things[i];
      if (t.live && t.need > tiny && this.inView(t)) {
        const { r, k } = t;
        const [x, y, z] = [t.x - ex, t.y + k.middle[1] * t.scale - ey, t.z - ez];
        const d = Math.sqrt(x * x + y * y + z * z);
        if (r > d * least) {
          let seen = true;
          for (let p = 0; p < 5 && seen; p += 1) { const q = planes[p]; seen = q.normal.x * (x + ex) + q.normal.y * (y + ey) + q.normal.z * (z + ez) + q.constant > -r * 1.15; }
          if (seen) {
            // things standing between the eye and the ball turn see-through
            let fade = 1;
            if (r > D * 0.6) {
              const f = clamp((x * bx + z * bz) / (bx * bx + bz * bz || 1), 0, 1);
              const side = Math.hypot(x - bx * f, z - bz * f);
              if (f > 0.02 && f < 0.93 && side < k.flat * t.scale * 0.8 + D * 0.3 && by * f < y + (k.dims[1] / 2) * t.scale) fade = 0.24;
            }
            t.fade += (fade - t.fade) * 0.14;
            const near = d * d < (Math.sqrt(bl) + reach * 3) ** 2 && t.need <= ball.grab && t.need > D * 0.4; // only what is worth the way
            const close = near ? clamp(1.4 - Math.hypot(t.x - ball.x, t.z - ball.z) / reach / 1.6, 0, 1) : 0;
            t.glow += (close - t.glow) * 0.12;
            const g = t.painted ? -2 : t.fade < 0.97 ? -t.fade : k.id === 'golden_sun' ? 0.35 + 0.2 * Math.sin(time * 4 + t.x) : // eslint-disable-line no-nested-ternary
              t.glow * (0.75 + 0.25 * Math.sin(time * 6 + t.phase * 6));
            const far = r < d * (k.foliage ? 0.13 : 0.075) / detail ? 1 : 0;
            const cast = shade > 0 && r > D * 0.05 && Math.hypot(t.x - ball.x, t.z - ball.z) < shade + r * 2.5;
            let [cr, cg, cb] = t.tint ?? WHITE;
            if (this.light) {
              if (!t.lit || k.move || t.vy) { t.lit = this.light(t.x, t.z, t.lit ?? [1, 1, 1]); const most = Math.max(1, Math.max(...t.lit) / (k.shine ? 1 : 1.5)); t.lit.forEach((v, c) => { t.lit[c] = v / most; }); } // what glows itself would turn white
              cr *= t.lit[0]; cg *= t.lit[1]; cb *= t.lit[2];
            }
            const sway = k.foliage ? 0.035 : SWAY[k.id] ?? 0;
            if (k.anim) items.batch(t.kind, far).add(t.m, 0, k.anim.at - k.v[0], k.v[1], k.anim.amp / k.reach, k.move === 'stay' ? t.phase + time / k.anim.beat : t.phase, cr, cg, cb, g, cast);
            else items.batch(t.kind, far).add(t.m, 0, 0, -sway, k.soft, time * 1.6 + t.x + t.z, cr, cg, cb, g, cast);
            drawn += 1;
          }
        }
      }
    }
    this.stats.drawn = drawn;
  }
}

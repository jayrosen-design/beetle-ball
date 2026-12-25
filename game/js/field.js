// Everything lying about in the level: finding what the ball touches, small lives of the animals, and choosing what to draw.
import { TAU, clamp, damp, turnTo } from './util.js';

const CELL = 2.5;
const DECKS = new Set(['flower_bed', 'raised_bed', 'picnic_blanket']);
const SWAY = { corn_stalk: 0.05, sunflower: 0.05, cattail: 0.06 };

export default class Field {
  constructor(items, land, water) {
    this.items = items;
    this.kinds = items.list;
    this.land = land;
    this.water = water;
    this.hit = { depth: 0, x: 0, y: 0, z: 0 };
    this.things = [];
    this.cells = new Map();
    this.movers = [];
    this.falling = [];
    this.stats = { drawn: 0, kinds: 0 };
  }

  fill(plan) {
    this.things = plan.items.map((p) => {
      const k = this.kinds[p.kind];
      return {
        ...p, k, need: k.need * p.scale, r: k.radius * p.scale, live: true, held: false, fade: 1, glow: 0, vy: 0, phase: Math.random(), m: new Float32Array(16), cells: [],
      };
    });
    const decks = this.things.filter((t) => DECKS.has(t.k.id));
    this.things.forEach((t) => {
      const it = t;
      if (it.need < 0.6 && !DECKS.has(it.k.id) && !it.pitch) { // lies on whatever is there
        const deck = decks.find((d) => this.top(d, it.x, it.z) !== null);
        if (deck) { it.y = Math.max(it.y, this.top(deck, it.x, it.z)); it.deck = deck; }
      }
      if (!it.deck && this.overWater(it.x, it.z)) it.y = Math.max(it.y, this.water.level - it.k.dims[1] * it.scale * (it.k.id === 'lily_pad' ? 0.1 : 0.24));
      it.home = [it.x, it.y, it.z];
      if (it.k.move && it.k.move !== 'stay') { it.goal = [it.x, it.z]; it.wait = Math.random() * 4; it.speed = 0; it.high = it.k.move === 'fly' ? it.need * (0.7 + Math.random() * 0.8) : 0; this.movers.push(it); }
      this.pose(it);
      this.file(it);
    });
    return this;
  }

  /** The highest flat thing or land under a spot: what small feet stand on. */
  floor(x, z) {
    let y = this.land.height(x, z);
    this.around(x, z, 0.01, (t) => { if (DECKS.has(t.k.id)) y = Math.max(y, this.top(t, x, z) ?? -Infinity); });
    return Math.max(y, this.water.level);
  }

  overWater(x, z) { return this.land.height(x, z) < this.water.level; }

  /** Height of the top of a thing at a spot, or null beside it. */
  top(t, x, z) {
    const [c, s] = [Math.cos(t.rot), Math.sin(t.rot)];
    const [dx, dz] = [(x - t.x) / t.scale, (z - t.z) / t.scale];
    const [lx, lz] = [dx * c - dz * s, dx * s + dz * c];
    let best = null;
    t.k.parts.forEach(([cx, cy, cz, hx, hy, hz]) => { if (Math.abs(lx - cx) <= hx && Math.abs(lz - cz) <= (hz < 0 ? hx : hz)) best = Math.max(best ?? -Infinity, t.y + (cy + hy) * t.scale); });
    return best;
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
    const [x0, x1, z0, z1] = [t.x - r, t.x + r, t.z - r, t.z + r].map((v) => Math.floor(v / CELL));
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
    const [lx, lz] = [dx * c - dz * n, dx * n + dz * c];
    const { parts } = t.k;
    for (let i = 0; i < parts.length; i += 1) {
      const [cx, cy, cz, hx, hy, hz, deg = 0] = parts[i];
      const tilt = (deg * Math.PI) / 180 + t.pitch;
      let [x, y, z] = [lx - cx, dy - cy, lz - cz];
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
    if (t.deck && this.top(t.deck, t.x, t.z) === null) { t.deck = null; t.vy = 0; if (!this.falling.includes(t)) this.falling.push(t); }
    if (!t.deck && !this.falling.includes(t) && !this.overWater(t.x, t.z)) t.y = this.land.height(t.x, t.z);
    this.pose(t);
    this.file(t);
  }

  remove(thing) {
    const t = thing;
    t.live = false;
    this.unfile(t);
    if (DECKS.has(t.k.id)) this.things.forEach((o) => { if (o.live && o.deck === t) { o.deck = null; o.vy = 0; this.falling.push(o); } }); // eslint-disable-line no-param-reassign
  }

  /** Lets go of something the ball lost. */
  release(thing, x, y, z, vx, vy, vz) {
    const t = thing;
    Object.assign(t, { live: true, held: false, x, y, z, rot: Math.random() * TAU, pitch: 0, vx, vy, vz, deck: null, shy: 0.9 });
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
      if (t.vx) { this.unfile(t); t.x += t.vx * dt; t.z += t.vz * dt; this.file(t); }
      t.y += t.vy * dt;
      t.shy = Math.max(0, (t.shy ?? 0) - dt);
      const floor = Math.max(this.land.height(t.x, t.z), this.overWater(t.x, t.z) ? this.water.level - t.r * 0.3 : -Infinity);
      if (t.y <= floor) { t.y = floor; if (Math.abs(t.vy) > D * 1.4) { t.vy *= -0.4; t.vx = (t.vx ?? 0) * 0.5; t.vz = (t.vz ?? 0) * 0.5; } else { t.vx = 0; t.vz = 0; t.vy = 0; if (!t.shy) this.falling.splice(i, 1); } }
      this.pose(t);
      if (!t.live) this.falling.splice(i, 1);
    }

    this.movers.forEach((thing) => {
      const t = thing;
      if (!t.live) return;
      const [bx, bz] = [ball.x - t.x, ball.z - t.z];
      const away = Math.hypot(bx, bz);
      if (away > D * 40 + 26) return;
      const wary = t.need < D * 1.05 && t.need > D * 0.16 && away < D * 2.6 + t.r * 1.5;
      const wild = t.k.move;
      const body = t.r * 2;
      let pace = 0;
      let heading = t.rot;
      if (wary) { // runs, but not fast enough
        heading = Math.atan2(-bx, -bz) + Math.sin(time * 5 + t.phase * 9) * 0.5;
        pace = Math.min(body * 3.2, ball.topSpeed * 0.52);
        t.wait = 0.4;
        t.scared = Math.min(1, (t.scared ?? 0) + dt * 6);
      } else {
        t.scared = Math.max(0, (t.scared ?? 0) - dt * 2);
        t.wait -= dt;
        if (t.wait < 0) {
          const far = Math.min(3.5, body * 5);
          const a = Math.random() * TAU;
          t.goal = [t.home[0] + Math.sin(a) * far * Math.random(), t.home[2] + Math.cos(a) * far * Math.random()];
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
        this.unfile(t);
        let [nx, nz] = [t.x + Math.sin(t.rot) * step, t.z + Math.cos(t.rot) * step];
        if (t.deck && this.top(t.deck, nx, nz) === null) { [nx, nz] = [t.x, t.z]; t.goal = [t.home[0], t.home[2]]; }
        if (t.home[1] < this.water.level + 0.02 && this.overWater(t.x, t.z) && !this.overWater(nx, nz)) { [nx, nz] = [t.x, t.z]; t.goal = [t.home[0], t.home[2]]; }
        t.x = nx; t.z = nz;
        if (wary) { t.home[0] = nx; t.home[2] = nz; }
        const floor = t.deck ? t.deck.y + (t.home[1] - t.deck.y) : this.land.height(nx, nz);
        const wet = !t.deck && this.overWater(nx, nz);
        const base = wet ? this.water.level - t.k.dims[1] * t.scale * 0.24 : floor;
        let lift = 0;
        if (wild === 'fly') lift = t.high * (1 + 0.35 * Math.sin(time * 1.7 + t.phase * 0.02 + t.home[0] * 3));
        if (wild === 'hop') { const f = (t.phase % 1); lift = t.speed > body * 0.1 ? Math.sin(f * Math.PI) * body * 0.22 : 0; }
        t.y = base + lift;
        this.pose(t);
        this.file(t);
      }
    });
  }

  // ---- choosing what to draw ----

  draw(cam, planes, ball, time, detail, shade) {
    const { items } = this;
    const D = ball.size;
    const [ex, ey, ez] = [cam.position.x, cam.position.y, cam.position.z];
    const tiny = D / 46;
    const least = 0.0052 / detail; // smaller than this against its distance: not worth drawing
    let drawn = 0;
    const [bx, by, bz] = [ball.x - ex, ball.y - ey, ball.z - ez];
    const bl = bx * bx + by * by + bz * bz;
    const reach = D * 1.9;
    for (let i = 0; i < this.things.length; i += 1) {
      const t = this.things[i];
      if (t.live && t.need > tiny) {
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
            const near = d * d < (Math.sqrt(bl) + reach * 3) ** 2 && t.need <= ball.grab && t.need > D * 0.2;
            const close = near ? clamp(1.4 - Math.hypot(t.x - ball.x, t.z - ball.z) / reach / 1.6, 0, 1) : 0;
            t.glow += (close - t.glow) * 0.12;
            const g = t.fade < 0.97 ? -t.fade : t.glow * (0.75 + 0.25 * Math.sin(time * 6 + t.phase * 6));
            const far = r < d * (k.foliage ? 0.13 : 0.075) / detail ? 1 : 0;
            const cast = shade > 0 && Math.hypot(t.x - ball.x, t.z - ball.z) < shade + r * 2.5;
            const [cr, cg, cb] = t.tint ?? [1, 1, 1];
            const sway = k.foliage ? 0.035 : SWAY[k.id] ?? 0;
            if (k.anim) items.batch(t.kind, far).add(t.m, 0, k.anim.at - k.v[0], k.v[1], k.anim.amp / k.reach, k.move === 'stay' ? t.phase + time / k.anim.beat : t.phase, cr, cg, cb, g, cast);
            else items.batch(t.kind, far).add(t.m, 0, 0, -sway, 0, time * 1.6 + t.x + t.z, cr, cg, cb, g, cast);
            drawn += 1;
          }
        }
      }
    }
    this.stats.drawn = drawn;
  }
}

// A test player that knows its way: finds paths around fences, up planks and over ledges its ball can take, weighs golden suns against what lies near, and goes down a shaft soon after its ball can lift the lid.
import { level } from '../game/js/deep.js';

const WAYS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export default class Player {
  constructor(ball, field, climbs, { skill = 0.8, random = Math.random } = {}) {
    Object.assign(this, { ball, field, skill, random, avoid: new Map(), time: 0, next: 0, path: null, step: 0, rate: 0.12, out: { x: 0, z: 0 }, reached: [], failed: {}, up: [0, 1, 0] });
    this.deep = field.suns.some((t) => t.place > 0);
    this.climbs = climbs.map((c) => ({ ...c, long: c.points.reduce((sum, [x, z], i) => (i ? sum + Math.hypot(x - c.points[i - 1][0], z - c.points[i - 1][1]) : 0), 0), sun: field.suns.find((t) => t.place === c.place && Math.hypot(t.x - c.points.at(-1)[0], t.z - c.points.at(-1)[1]) < 5) }));
  }

  /** What is too big or too firm to roll through, in squares, so that the search is quick. */
  walls() {
    const { ball, field } = this;
    if (this.seen && ball.size < this.seen * 1.06 && this.time < this.fresh) return;
    this.seen = ball.size;
    this.fresh = this.time + 6;
    this.side = Math.max(1, ball.size);
    this.squares = new Map();
    field.things.forEach((t) => {
      if (!t.live || t.need <= ball.grab || (t.k.move && t.need < ball.size * 3) || (!t.k.fixed && !t.plug && t.need < ball.size * 1.7)) return;
      const r = t.r + ball.size * 0.5;
      for (let i = Math.floor((t.x - r) / this.side); i <= Math.floor((t.x + r) / this.side); i += 1) {
        for (let j = Math.floor((t.z - r) / this.side); j <= Math.floor((t.z + r) / this.side); j += 1) {
          const key = i * 4096 + j;
          if (this.squares.has(key)) this.squares.get(key).push(t); else this.squares.set(key, [t]);
        }
      }
    });
  }

  /** Height of the ball's foot at a spot when it comes from height y, or null if it does not fit there. */
  stand(x, z, y) {
    const { ball, field } = this;
    const D = ball.size;
    if (Math.hypot(x, z) > field.land.edge - D * 0.3) return null;
    const foot = Math.max(field.floor(x, z, y + D * 0.4), field.land.water(x, z) - D * 0.3);
    const ground = field.land.height(x, z);
    if (ground > y + D * 0.45) return null;
    if (ground > y + 0.002 && ground > foot - 0.01 && field.land.normal(x, z, this.up)[1] < 0.8) return null; // a bank too steep to roll up
    const fits = !this.squares.get(Math.floor(x / this.side) * 4096 + Math.floor(z / this.side))?.some((t) => {
      if (!t.live || t.need <= ball.grab || t.y > foot + D || t.y + t.rise + t.k.dims[1] * t.scale < foot) return false;
      const h = field.touch(t, x, foot + D * 0.56, z, D * 0.42);
      return h.depth > 0 && h.y < 0.6;
    });
    return fits ? foot : null;
  }

  /** Can it go from one spot to the next? Then the height there, else null. */
  pass(y, x, z, d) {
    const to = this.stand(x, z, y);
    return to === null || to - y > Math.max(this.ball.size * 0.33, d * 0.5) ? null : to;
  }

  /** The way to a spot as a list of points, or null. low, high: between these heights the ball's foot must end. */
  find(gx, gz, most = 900, low = -Infinity, high = Infinity) {
    const { ball } = this;
    const D = ball.size;
    const cell = Math.max(D * 0.8, 0.07);
    const far = Math.hypot(gx - ball.x, gz - ball.z);
    const unit = Math.max(cell, far / 60);
    const y0 = ball.y - D / 2;
    // straight there?
    let y = y0;
    const n = Math.max(1, Math.ceil(far / (D * 0.5)));
    for (let i = 1; i <= n && y !== null; i += 1) y = i === n && far < D * 2 ? y : this.pass(y, ball.x + ((gx - ball.x) * i) / n, ball.z + ((gz - ball.z) * i) / n, far / n);
    if (y !== null && y >= low && y <= high) return { long: far, points: [[gx, gz]] };
    const open = [];
    const best = new Map();
    const push = (node) => { let i = open.length; open.push(node); while (i > 0) { const p = (i - 1) >> 1; if (open[p].f <= node.f) break; open[i] = open[p]; i = p; } open[i] = node; }; // eslint-disable-line no-bitwise
    const pop = () => { const top = open[0]; const last = open.pop(); if (open.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1].f < open[c].f) c += 1; if (open[c].f >= last.f) break; open[i] = open[c]; i = c; } open[i] = last; } return top; };
    push({ i: 0, j: 0, y: y0, g: 0, f: far, from: null });
    best.set('0,0', 0);
    for (let k = 0; k < most && open.length; k += 1) {
      const a = pop();
      const [ax, az] = [ball.x + a.i * unit, ball.z + a.j * unit];
      if (Math.hypot(ax - gx, az - gz) < unit * 1.1 && a.y >= low && a.y <= high) {
        const points = [[gx, gz]];
        for (let q = a; q.from; q = q.from) points.unshift([ball.x + q.i * unit, ball.z + q.j * unit]);
        return { long: a.g, points };
      }
      WAYS.forEach(([di, dj]) => {
        const [i, j] = [a.i + di, a.j + dj];
        const d = unit * Math.hypot(di, dj);
        const g = a.g + d;
        const key = `${i},${j}`;
        if (best.has(key) && best.get(key) <= g) return;
        const [x, z] = [ball.x + i * unit, ball.z + j * unit];
        const m = Math.ceil(d / (D * 0.6));
        let h = a.y;
        for (let s = 1; s <= m && h !== null; s += 1) h = this.pass(h, ax + ((x - ax) * s) / m, az + ((z - az) * s) / m, d / m);
        if (h === null) return;
        best.set(key, g);
        push({ i, j, y: h, g, f: g + Math.hypot(gx - x, gz - z) * 1.15, from: a });
      });
    }
    return null;
  }

  choose() {
    this.walls();
    const { ball, field } = this;
    const D = ball.size;
    if (this.deep) {
      this.now = Math.max(this.now ?? 0, Math.floor(level(ball.y - D / 2)));
      const { now } = this;
      field.depths = [now, now];
      const down = this.climbs.find((c) => c.name === 'the way down' && c.place === now && c.size <= ball.grab * 0.98);
      if (down !== this.down) { this.down = down; this.leave = this.time + 4; }
      if (down && this.time > this.leave && !(this.avoid.get(down) > this.time)) {
        const [x, z] = down.points.at(-1);
        const p = this.find(x, z, 3000);
        if (p) return { rate: 1, path: p.points, t: { live: true }, long: p.long, name: 'the way down' };
        this.failed[`way down from ${now}`] = (this.failed[`way down from ${now}`] ?? 0) + 1;
        this.avoid.set(down, this.time + 5);
      }
    }
    const v = ball.topSpeed * 0.8;
    let best = { rate: 0 };
    const list = [];
    const look = (reach) => field.around(ball.x, ball.z, reach, (t) => {
      if (!t.live || t.gate || !field.inView(t) || t.need > ball.grab * 0.97 || t.need < D * 0.13 || t.shy > 0 || this.avoid.get(t) > this.time || Math.hypot(t.x, t.z) > field.land.edge + D * 0.3) return;
      const worth = Math.min(1, t.need / D) ** 2 * (t.k.move ? 0.15 : 1); // animals run off, so only one that sits in the way
      if (t.y > ball.y + D * 0.8) return;
      list.push([worth / (Math.hypot(t.x - ball.x, t.z - ball.z) / v + 0.25), t, worth]);
    });
    look(D * 22 + 0.5);
    if (list.length < 4) { list.length = 0; look(Math.min(150, D * 90 + 5)); }
    list.sort((a, b) => b[0] - a[0]);
    list.slice(0, 9).forEach(([guess, t, worth]) => {
      if (guess <= best.rate) return;
      const p = this.find(t.x, t.z, 200, t.y - D * 0.8, t.y + t.k.dims[1] * t.scale + D * 0.1);
      const rate = p ? worth / (p.long / v + 0.25) : 0;
      if (rate > best.rate) best = { rate, path: p.points, t, long: p.long };
    });
    if (best.rate) this.rate = this.rate * 0.9 + best.rate * 0.1;
    // a sun is worth its seconds and more
    if (this.time > (this.nextSun ?? 8)) {
      this.nextSun = this.time + 5;
      this.climbs.filter((c) => c.sun?.live && field.inView(c) && c.size * 1.03 <= D && (!c.most || D < c.most * 0.85) && !(this.avoid.get(c) > this.time)).sort((a, b) => Math.hypot(a.points[0][0] - ball.x, a.points[0][1] - ball.z) - Math.hypot(b.points[0][0] - ball.x, b.points[0][1] - ball.z)).slice(0, 2).forEach((c) => {
        const way = Math.hypot(c.points[0][0] - ball.x, c.points[0][1] - ball.z) * 1.2 + c.long;
        const rate = (9 * Math.max(0.12, this.rate) + 1.2) / (way / v + 1);
        if (way / v > 30 || rate < best.rate * 0.7) return;
        const p = this.find(...c.points[0], 1600);
        if (p) best = { rate, path: [...p.points, ...c.points.slice(1)], c };
        else this.avoid.set(c, this.time + 15);
      });
    }
    return best;
  }

  /** Returns the push for this moment. */
  steer(dt) {
    const { ball } = this;
    const D = ball.size;
    this.time += dt;
    const { plan } = this;
    const done = !plan || (plan.t && !plan.t.live) || (plan.c && !plan.c.sun.live);
    if (plan?.c && !plan.c.sun.live && !plan.told) { plan.told = true; this.reached.push(plan.c.name); }
    const late = plan?.t && this.time > this.until; // it runs, flies too high or lies out of reach: let it be
    if ((done && this.time > (this.chose ?? -1) + 0.25) || (this.time > this.next && !plan?.c) || this.still > 2.4 || late) {
      if ((this.still > 2.4 || late) && plan) { this.avoid.set(plan.t ?? plan.c, this.time + 14); if (plan.c) this.failed[plan.c.name] = (this.failed[plan.c.name] ?? 0) + 1; }
      this.still = 0;
      this.near = Infinity;
      this.chose = this.time;
      this.plan = this.choose();
      this.step = 0;
      this.next = this.time + 1.1;
      if (this.plan.t !== this.goal) { this.goal = this.plan.t; this.until = this.time + 2 + (this.plan.long ?? 0) / (ball.topSpeed * 0.5); }
      if (!this.plan.rate) { const a = this.random() * 6.28; this.plan = { path: [[ball.x + Math.sin(a) * D * 9, ball.z + Math.cos(a) * D * 9]], t: { live: true } }; }
    }
    if (!this.plan) return this.out;
    const { path } = this.plan;
    if (this.on !== path) { this.on = path; this.from = [ball.x, ball.z]; }
    if (this.plan.c?.sun.live) path[path.length - 1] = [this.plan.c.sun.x, this.plan.c.sun.z];
    // rolls along the line from point to point and looks a little ahead on it
    let ahead = D * 0.9 + 0.04;
    let [gx, gz] = path[this.step];
    for (let k = this.step; k < path.length; k += 1) {
      const [ax, az] = k === this.step ? this.from : path[k - 1];
      const [bx, bz] = path[k];
      const long = Math.hypot(bx - ax, bz - az) || 1e-6;
      const on = k === this.step ? Math.max(0, ((ball.x - ax) * (bx - ax) + (ball.z - az) * (bz - az)) / long) : 0;
      if (k === this.step && k < path.length - 1 && Math.hypot(ball.x - bx, ball.z - bz) < (on >= long - D * 0.2 ? D * 2 + 0.1 : D * 0.8 + 0.03)) { this.from = path[k]; this.step += 1; this.near = Infinity; }
      if (on + ahead <= long || k === path.length - 1) { const q = Math.min(1, (on + ahead) / long); gx = ax + (bx - ax) * q; gz = az + (bz - az) * q; break; }
      ahead -= Math.max(0, long - on);
    }
    const d = Math.hypot(path[this.step][0] - ball.x, path[this.step][1] - ball.z);
    if (d < this.near - D * 0.05) { this.near = d; this.still = 0; } else this.still = (this.still ?? 0) + dt;
    // a hand is a little late and never quite exact
    const wobble = (1 - this.skill) * Math.sin(this.time * 2.3) * (this.plan.c ? 0.3 : 0.8);
    const a = Math.atan2(gx - ball.x - ball.vx * 0.22, gz - ball.z - ball.vz * 0.22) + wobble;
    const k = 1 - Math.exp(-dt / 0.13);
    this.out.x += (Math.sin(a) - this.out.x) * k;
    this.out.z += (Math.cos(a) - this.out.z) * k;
    return this.out;
  }
}

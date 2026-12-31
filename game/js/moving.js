// What moves by itself in the park: carriages on their tracks, and the painted sky when it comes down.
import { TAU, clamp } from './util.js';

const near = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

/** A round trip with carriages. points: [x, y, z, 1 or -1 on its head, number of the piece of track], in metres of the level as it is played. */
export class Ride {
  constructor(field, { points, cars, gap, speed, fast = 0, knocks = true, pieces = [] }) {
    Object.assign(this, { field, gap, speed, fast, knocks });
    this.cars = cars.map((n) => field.things[n]);
    this.pieces = pieces.map((n) => field.things[n]);
    this.cars.forEach((t) => { t.run = this; }); // eslint-disable-line no-param-reassign
    let run = 0;
    this.stops = points.map(([x, y, z, up = 1, piece = -1], i) => {
      const [ax, ay, az] = points[(i + points.length - 1) % points.length];
      const [bx, by, bz] = points[(i + 1) % points.length];
      const l = Math.hypot(bx - ax, by - ay, bz - az) || 1;
      const lean = Math.asin(clamp((by - ay) / l, -1, 1));
      if (i) run += Math.hypot(x - points[i - 1][0], y - points[i - 1][1], z - points[i - 1][2]);
      return { at: run, x, y, z, rot: Math.atan2((bx - ax) * up, (bz - az) * up), pitch: up > 0 ? -lean : lean - Math.PI, piece };
    });
    const [a, b] = [points.at(-1), points[0]];
    this.long = run + Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    this.top = Math.max(...points.map((p) => p[1]));
    this.at = 0;
    this.hint = this.cars.map(() => 0);
    this.update(0);
  }

  update(dt) {
    const { stops, long, field } = this;
    const n = stops.length;
    const front = stops[this.hint[0]];
    // downhill it gathers speed, and gives it back on the way up
    this.at = (this.at + dt * Math.sqrt(this.speed ** 2 + this.fast * Math.max(0, this.top - front.y))) % long;
    this.cars.forEach((thing, k) => {
      const t = thing;
      if (!t.live || t.run !== this) return;
      t.calm = Math.max(0, (t.calm ?? 0) - dt);
      t.charge = this.knocks && !t.calm ? 1 : 0; // sends a smaller ball flying
      const at = (this.at - k * this.gap + long * 2) % long;
      let i = this.hint[k];
      while (!(stops[i].at <= at && (i === n - 1 || stops[i + 1].at > at))) i = (i + 1) % n;
      this.hint[k] = i;
      const [p, q] = [stops[i], stops[(i + 1) % n]];
      if (p.piece >= 0 && !this.pieces[p.piece].live) { // nothing left to run on
        t.run = null;
        const v = this.speed * 1.6;
        field.release(t, t.x, t.y, t.z, Math.sin(t.rot) * v, 1, Math.cos(t.rot) * v);
        return;
      }
      const f = (at - p.at) / ((i === n - 1 ? long : q.at) - p.at);
      field.shift(t, p.x + (q.x - p.x) * f, p.z + (q.z - p.z) * f);
      t.y = p.y + (q.y - p.y) * f;
      t.rot = near(p.rot, q.rot, f);
      t.pitch = near(p.pitch, q.pitch, f);
      t.rise = Math.abs(Math.sin(t.pitch)) * t.k.flat * t.scale;
      t.home = [t.x, t.y, t.z];
      field.pose(t);
    });
  }
}

/** The ring of painted panels. Once one is gone the others fall outwards, one after another, both ways round. */
export class PaintedSky {
  constructor(field, panels) {
    this.field = field;
    this.panels = panels;
    panels.forEach((t) => { t.painted = true; }); // eslint-disable-line no-param-reassign
    this.open = false;
    this.time = 0;
  }

  update(dt) {
    if (!this.open) {
      const gone = this.panels.findIndex((t) => !t.live);
      if (gone < 0) return;
      this.open = true;
      const n = this.panels.length;
      this.panels.forEach((t, i) => { const d = Math.abs(i - gone); t.falls = 0.25 + Math.min(d, n - d) * 0.13; }); // eslint-disable-line no-param-reassign
    }
    if (this.time > 7) return;
    this.time += dt;
    this.panels.forEach((thing) => {
      const t = thing;
      const s = this.time - t.falls;
      if (!t.live || s <= 0 || t.flat) return;
      t.pitch = -Math.min(TAU / 4, 0.06 * s + 1.15 * s * s); // slowly at first
      t.rise = Math.abs(Math.sin(t.pitch)) * t.k.dims[1] * t.scale;
      t.y = t.home[1] + 0.4 * Math.sin(t.pitch) * t.scale; // it comes to lie on its struts
      t.flat = t.pitch <= -TAU / 4;
      this.field.pose(t);
    });
  }
}

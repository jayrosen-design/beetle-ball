// Putting things down by hand: one at a time, in rings, rows, trails and heaps, on the ground or on each other. Both levels are laid out with this.
import {
  TAU, lerp, topAt,
} from './util.js';

export const HUES = [[1, 1, 1], [1.12, 0.86, 0.7], [0.92, 0.82, 1.2], [1.1, 1.02, 0.7], [1.05, 0.75, 0.92]];

/** ground: the land, unmirrored. R: the dice of this run. start: where the ball begins. */
export default function placing(kinds, ground, R, start) {
  const byId = Object.fromEntries(kinds.map((k, i) => [k.id, i]));
  const out = [];
  const climbs = []; // ways up: who can take them, and where they go
  const grid = new Map(); // what covers the ground, or the top of a thing, in squares of 2 m
  const cells = (x, z, r, f) => { for (let i = Math.floor((x - r) / 2); i <= Math.floor((x + r) / 2); i += 1) for (let j = Math.floor((z - r) / 2); j <= Math.floor((z + r) / 2); j += 1) if (f(i * 512 + j)) return true; return false; };
  const up = [0, 1, 0];

  const cover = (x, z, r, on, box) => { cells(x, z, r, (key) => { if (!grid.has(key)) grid.set(key, []); grid.get(key).push([x, z, r, on, box]); }); };
  const free = (x, z, r, on) => !cells(x, z, r, (key) => grid.get(key)?.some(([ox, oz, or, own, box]) => {
    if (own !== on) return false;
    const [a, b] = [x - ox, z - oz];
    const d = Math.hypot(a, b);
    if (!box) return d < (or + r) * 0.9;
    if (d > or + r) return false;
    const [hx, hz, c, s] = box;
    return Math.hypot(Math.max(0, Math.abs(a * c - b * s) - hx), Math.max(0, Math.abs(a * s + b * c) - hz)) < r * 0.9;
  }));
  /** Keeps a round spot clear of scattered things. */
  const keep = (x, z, r) => cover(x, z, r, null);

  /** From the level to the frame of a thing, and back. */
  const into = (d, x, z) => { const [c, s] = [Math.cos(d.rot), Math.sin(d.rot)]; const [a, b] = [x - d.x, z - d.z]; return [a * c - b * s, a * s + b * c]; };
  const from = (d, a, b) => { const [c, s] = [Math.cos(d.rot), Math.sin(d.rot)]; return [d.x + a * c + b * s, d.z - a * s + b * c]; };

  /** need: [from, to] picks a size instead of a scale, by the ball that can take it. */
  const sized = (id, { need, ...o }) => (need ? { ...o, exact: true, scale: (need[0] * (need[1] / need[0]) ** R()) / kinds[byId[id]].need } : o);

  /**
   * Puts one thing down. on: the thing that carries it (under: look for its top below this height above its foot). frame: beside that thing, on the ground.
   * y: height above what it stands on. level: height above sea instead. plug: stands firm until it can be picked up.
   */
  const put = (id, x, z, how = {}) => {
    const kind = byId[id];
    if (kind === undefined) throw new Error(`no item called ${id}`);
    const o = sized(id, how);
    const k = kinds[kind];
    const own = o.scale ?? 1;
    const it = {
      kind, x, z, y: o.y ?? 0, rot: o.rot ?? R() * TAU, gate: o.gate, scale: own * (k.fixed || o.plug || o.exact ? 1 : R.range(0.92, 1.1)), tint: o.tint ?? null, on: null, pitch: o.pitch ?? 0, plug: o.plug ?? false,
    };
    const host = o.on ?? o.frame;
    if (host) {
      it.host = host;
      [it.a, it.b] = into(host, x, z);
      it.turn = it.rot - host.rot;
      if (o.on) {
        const top = topAt(kinds[host.kind].parts, { ...host, y: 0 }, x, z, o.under ?? Infinity);
        if (top === null) throw new Error(`${id} does not stand on ${kinds[host.kind].id} at ${x.toFixed(2)},${z.toFixed(2)}`);
        it.y += top;
        it.on = host.n;
      }
    }
    if (o.level !== undefined) { it.y = o.level; it.sea = true; }
    it.n = out.length;
    out.push(it);
    if (!o.ghost) {
      k.prints.forEach(([a, b, r, hz, yaw]) => {
        const [px, pz] = from(it, a * it.scale, b * it.scale);
        if (hz === undefined || o.r) cover(px, pz, o.r ?? r * it.scale, o.on ?? null);
        else cover(px, pz, Math.hypot(r, hz) * it.scale, o.on ?? null, [r * it.scale, hz * it.scale, Math.cos(it.rot + yaw), Math.sin(it.rot + yaw)]);
      });
    }
    return it;
  };

  /** Puts it down if there is room, the ground is dry and not too steep, and it is not where the ball starts. */
  const tryPut = (id, x, z, how = {}) => {
    const k = kinds[byId[id]];
    const o = sized(id, how);
    const r = k.flat * (o.scale ?? 1);
    const reach = k.prints.length === 1 && k.prints[0].length === 3 ? Math.max(k.prints[0][2] * (o.scale ?? 1), how.need ? r * 0.75 : 0) : r; // the crown of a young tree hangs low
    if ((o.on ? kinds[o.on.kind].id : undefined) === start.on && Math.hypot(x - start.x, z - start.z) < r + 0.09) return null;
    if (Math.hypot(x, z) > ground.edge - 1 || !free(x, z, reach * (o.space ?? 1), o.on ?? null)) return null;
    if (o.on) { if (topAt(kinds[o.on.kind].parts, { ...o.on, y: 0 }, x, z, o.under ?? Infinity) === null) return null; } else if (!o.frame) {
      const wet = ground.height(x, z) < ground.water(x, z);
      if (wet !== Boolean(o.wet) || (!wet && ground.normal(x, z, up)[1] < 0.93)) return null;
      if (ground.fits && !ground.fits(x, z, reach, k.dims[1] * (o.scale ?? 1))) return null;
    }
    return put(id, x, z, o);
  };

  /** Drops n things picked from ids inside an ellipse [x, z, rx, rz], or a box, without overlaps. */
  const scatter = (ids, n, [x, z, rx, rz = rx], o = {}) => {
    for (let i = 0; i < n; i += 1) {
      const id = Array.isArray(ids) ? R.pick(ids) : ids;
      for (let t = 0; t < 10; t += 1) {
        const a = R() * TAU;
        const r = o.close ? R() : Math.sqrt(R()); // close: thicker in the middle
        const [px, pz] = o.box ? [x + R.range(-rx, rx), z + R.range(-rz, rz)] : [x + Math.sin(a) * r * rx, z + Math.cos(a) * r * rz];
        if (tryPut(id, px, pz, { ...o, rot: o.rot })) break;
      }
    }
  };
  const ring = (id, n, x, z, r, o = {}) => { for (let i = 0; i < n; i += 1) { const a = (i / n) * TAU + (o.turn ?? 0); tryPut(Array.isArray(id) ? R.pick(id) : id, x + Math.sin(a) * r, z + Math.cos(a) * r, { rot: a + (o.out ? 0 : Math.PI), space: 0.5, ...o }); } };
  /** Things in a line from one spot to another. */
  const row = (id, n, [x0, z0], [x1, z1], o = {}) => { for (let i = 0; i < n; i += 1) { const t = n > 1 ? i / (n - 1) : 0.5; tryPut(Array.isArray(id) ? id[i % id.length] : id, lerp(x0, x1, t), lerp(z0, z1, t), { space: 0.5, ...o }); } };
  /** A winding line of the same small things: something to follow. */
  const trail = (id, n, x, z, heading, o = {}) => {
    const step = kinds[byId[id]].need * (o.gap ?? 2.6);
    let [px, pz, a] = [x, z, heading];
    const bend = R.range(-0.2, 0.2);
    for (let i = 0; i < n; i += 1) {
      tryPut(id, px, pz, { space: 0.5, ...o });
      a += bend + R.range(-0.1, 0.1);
      px += Math.sin(a) * step;
      pz += Math.cos(a) * step;
    }
  };
  const fence = (id, [x0, z0], [x1, z1], { gaps = [], scale = 1, ...o } = {}) => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / (kinds[byId[id]].dims[0] * scale * 1.01)));
    for (let i = 0; i < n; i += 1) if (!gaps.includes(i)) { const t = (i + 0.5) / n; put(id, lerp(x0, x1, t), lerp(z0, z1, t), { rot: facing(x1 - x0, z1 - z0), scale, ...o }); }
  };

  /**
   * Lays a board between two spots [x, z, height above sea or null for the ground], stretched to fit.
   * lip: how far its foot stands above the ground. A ball climbs a lip of 0.38 of its width.
   */
  const board = (id, a, b, { lip = 0.012, over = 0, ...o } = {}) => {
    const ends = [a, b].map(([x, z, y]) => [x, z, y ?? ground.height(x, z) + lip]);
    const [hi, lo] = ends[0][2] > ends[1][2] ? ends : [ends[1], ends[0]];
    const [dx, dz, dy] = [lo[0] - hi[0], lo[1] - hi[1], hi[2] - lo[2]];
    const run = Math.hypot(dx, dz);
    const k = kinds[byId[id]];
    const long = Math.max(k.dims[0], k.dims[2]);
    const scale = Math.hypot(run, dy) / long + over;
    const pitch = Math.atan2(dy, run);
    const rot = Math.atan2(dx, dz);
    const [mx, mz] = [(hi[0] + lo[0]) / 2, (hi[1] + lo[1]) / 2];
    const h = k.dims[1] * scale; // from the origin at its underside to the walked side, along the tilted normal
    const it = put(id, mx - Math.sin(rot) * h * Math.sin(pitch), mz - Math.cos(rot) * h * Math.sin(pitch), { rot, pitch, scale, level: (hi[2] + lo[2]) / 2 - h * Math.cos(pitch), ghost: true, ...o });
    for (let i = 0; i <= 8; i += 1) keep(lerp(hi[0], lo[0], i / 8 + i * 0.012), lerp(hi[1], lo[1], i / 8 + i * 0.012), k.dims[0] * scale * 0.6 + 0.03);
    return it;
  };
  const sign = (cm, x, z, face, o = {}) => put(`size_${cm}`, x, z, { rot: face, exact: true, plug: true, scale: { 10: 0.36, 20: 0.55, 50: 1.05, 100: 1.7, 150: 2.3 }[cm], ...o });
  const sun = (x, z, scale, o = {}) => put('golden_sun', x, z, { scale, exact: true, plug: true, ...o });
  const hue = () => R.pick(HUES);
  /** A way up. size: the ball it takes, most: the widest that fits, points: [x, z] from the foot to the top. */
  const climb = (name, size, most, points, frame = null) => climbs.push({ name, size, most, frame, points: frame ? points.map(([x, z]) => into(frame, x, z)) : points });
  /** Nothing gets scattered along this line. */
  const clear = (points, r) => {
    points.slice(1).forEach(([bx, bz], i) => {
      const [ax, az] = points[i];
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) / r);
      for (let k = 0; k <= n; k += 1) keep(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, r);
    });
  };
  /** A way over open ground. */
  const path = (name, most, points, r) => { climb(name, 0, most, points); clear(points, r); };
  /** The turn of a thing whose long side follows a line. */
  const facing = (dx, dz) => Math.atan2(dx, dz) + Math.PI / 2;

  /** At the very end: mirrors all if flip is -1, then sets everything on the ground or on what carries it (which always comes earlier in the list). */
  const settle = (flip, land) => {
    if (flip < 0) { start.x = -start.x; start.face = -start.face; }
    out.forEach((o) => {
      const it = o;
      if (it.host) {
        if (flip < 0 && kinds[it.host.kind].id !== 'treehouse') { it.a = -it.a; it.turn = -it.turn; } // the treehouse itself has a left and a right
        [it.x, it.z] = from(it.host, it.a, it.b);
        it.rot = it.host.rot + it.turn;
      } else if (flip < 0) {
        it.x = -it.x;
        it.rot = -it.rot;
      }
      if (it.on !== null) it.y += it.host.y;
      else if (!it.sea) it.y += land.height(it.x, it.z);
    });
    climbs.forEach((o) => { const c = o; c.points = c.points.map(([x, z]) => (c.frame ? from(c.frame, x, z) : [x * flip, z])); delete c.frame; });
    out.forEach((o) => { const it = o; delete it.host; });
  };

  return {
    out, climbs, byId, put, tryPut, scatter, ring, row, trail, fence, board, sign, sun, hue, climb, clear, path, facing, keep, from, into, settle,
  };
}

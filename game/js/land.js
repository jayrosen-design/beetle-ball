// The shape of Level 1, Petal Patch Farm. Metres: x runs east, z runs south, and the barn stands on its hill in the north.
// The garden lies lowest. Every place above it has at least one way up, and most of the ways ask for a ball of a certain size.
import {
  TAU, clamp, lerp, smooth,
} from './util.js';

export const HALF = 80; // the land is a square of 160 m; the hills around it are scenery
export const EDGE = 71; // how far from the middle the ball can go
export const POND = { x: -38, z: 31, r: 11.5, level: -0.32 };
export const BARN = { x: 0, z: -57 };
export const SNAIL = { x: -4.4, z: -2.1, r: 3.1, top: 0.75, h: 1.75, turns: 1.3, from: 0.6, wide: 0.34 }; // the hill with a path winding up
export const MILL = { x: 45, z: -43, r: 15.5, top: 4.6, h: 8, turns: 1.1, from: -2.5, wide: 2.1 };
export const LILY = { x: -8, z: 8.7 }; // the sunken water garden
export const CREEK = [[-16.6, 12.6], [-20.5, 15.5], [-25, 21], [-30.5, 26]];
export const ORCHARD = { edges: [33, 42, 51], north: -23, south: 14, step: 1.2 };
/** The orchard's steps follow the hillside. */
export const terraceEdge = (i, z) => ORCHARD.edges[i] + 2.4 * Math.sin(z * 0.1 + i * 0.9);
export const YARD = 2.4; // height of the farmyard
export const yardEdge = (x) => -26.8 - 2.2 * Math.sin(Math.abs(x) * 0.13); // its front, held by a stone wall
export const HILLTOP = 6; // height of the barn's hill

const near = (x, z, p) => Math.hypot(x - p.x, z - p.z);
const cut = (v) => clamp(v, 0, 1);

/** 1 inside a box, falling to 0 over the given distance beyond each side: west, north, east, south. */
function box(x, z, x0, z0, x1, z1, [w, n, e, s]) {
  return cut(1 - Math.max(x0 - x, 0) / w) * cut(1 - Math.max(z0 - z, 0) / n) * cut(1 - Math.max(x - x1, 0) / e) * cut(1 - Math.max(z - z1, 0) / s);
}

/** How far a spot is from a line of points, and how far along. */
export function along(points, x, z) {
  let best = [Infinity, 0];
  let run = 0;
  for (let i = 1; i < points.length; i += 1) {
    const [[ax, az], [bx, bz]] = [points[i - 1], points[i]];
    const l = Math.hypot(bx - ax, bz - az);
    const t = cut(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (l * l));
    const d = Math.hypot(x - lerp(ax, bx, t), z - lerp(az, bz, t));
    if (d < best[0]) best = [d, run + t * l];
    run += l;
  }
  return [best[0], best[1] / run];
}

/** Where a winding path is after a share t of its way, and how high. */
export function winding(s, t) {
  const a = s.from + t * s.turns * TAU;
  const r = lerp(s.r + s.wide, s.top, t);
  return { x: s.x + Math.sin(a) * r, z: s.z + Math.cos(a) * r, y: s.h * t, a };
}

/** Height of a hill with a level path winding up it and steep banks between the turns. */
export function helter(s, x, z) {
  const r = near(x, z, s);
  if (r > s.r + s.wide * 3 + s.h) return 0;
  const turn = ((Math.atan2(x - s.x, z - s.z) - s.from) / TAU + 2) % 1;
  // the ledges met on the way out from the middle, as [distance, height]
  let inner = [0, s.h];
  let outer = null;
  for (let k = Math.ceil(s.turns); k >= 0; k -= 1) {
    const t = (turn + k) / s.turns;
    if (t <= 1) {
      const q = [lerp(s.r + s.wide, s.top, t), s.h * t];
      if (Math.abs(r - q[0]) <= s.wide) return q[1];
      if (q[0] < r && q[0] + s.wide > inner[0]) inner = [q[0] + s.wide, q[1]];
      if (q[0] > r && (!outer || q[0] - s.wide < outer[0])) outer = [q[0] - s.wide, q[1]];
    }
  }
  if (inner[0] === 0) { if (r < s.top + s.wide) return s.h; inner[0] = s.top + s.wide; }
  outer ??= [inner[0] + inner[1] * 0.75, 0]; // the lowest bank
  return lerp(inner[1], outer[1], cut((r - inner[0]) / Math.max(0.01, outer[0] - inner[0])));
}

const wave = (x, z) => { // rolling ground that never sinks to the level of the water
  const w = Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.09 - 0.4) * 0.7 + Math.sin(x * 0.043 - z * 0.061) * 1.2 + 0.5;
  return (w + Math.sqrt(w * w + 0.3)) / 2;
};

export function shape(x, z) {
  const r = Math.hypot(x, z);
  let h = wave(x, z) * smooth(17, 34, r);
  const mix = (target, k) => { if (k > 0) h = lerp(h, target, k); };
  const mound = (cx, cz, R, top) => { const d = Math.hypot(x - cx, z - cz) / R; if (d < 1) h += top * (1 - d * d) ** 2; };

  // hills to roll over in the pasture and the meadow
  mound(-52, -24, 15, 5.4);
  mound(-43, 1, 11, 2.6);
  mound(12, 51, 17, 6.2);
  mound(-14, 46, 15, 3);
  mound(23, 4, 9, 2.1);
  mound(-21, 27, 8, 1.6);

  // the farm climbs northwards: yard, then the barn's hill
  mix(0, box(x, z, -24, -34, 32, -17, [8, 2, 8, 6])); // level ground before the yard's wall
  mix(YARD, box(x, z, -26, -46, 34, yardEdge(x), [9, 9, 9, 0.6]));
  mix(lerp(YARD, 0.6, cut((z + 27.5) / 11)), box(x, z, -2.6, -29, 2.6, -16.5, [0.6, 1, 0.6, 3])); // the cart ramp
  { const d = Math.hypot((x + 2) / 1.45, z + 60) + 0.9 * Math.sin(Math.atan2(x + 2, z + 60) * 5); mix(HILLTOP, 1 - cut((d - 11.5) / 5)); }
  mix(lerp(YARD, HILLTOP, cut((-36 - z) / 13)), box(x, z, -6.6, -51, 2.6, -36, [2.4, 1, 2.4, 1])); // the drive up to the barn doors
  if (near(x, z, MILL) < MILL.r + 14) { mix(3, 1 - smooth(MILL.r + 1.5, MILL.r + 9, near(x, z, MILL))); h += helter(MILL, x, z); }

  // chicken yard, corn, lane
  mix(0, 1 - smooth(10, 16, near(x, z, { x: 24, z: -17 })));
  mix(0.1, box(x, z, 28, 25, 52, 46, [4, 4, 4, 4]));

  mix(0, 1 - smooth(6, 11, near(x, z, { x: -20.8, z: 6.6 }))); // the treehouse
  mix(0, box(x, z, -17, 14, 3, 20, [4, 3, 4, 4]));

  // orchard: three steps up to the east, each with its ramp at the other end
  const o = ORCHARD;
  if (x > o.edges[0] - 9 && z > o.north - 8 && z < o.south + 8) {
    let y = 0;
    o.edges.forEach((_, i) => {
      const e = terraceEdge(i, z);
      const end = i % 2 ? [o.north, o.north + 5] : [o.south - 5, o.south];
      const ramp = cut(1 - Math.max(end[0] - z, 0, z - end[1]) / 0.8);
      y += o.step * lerp(cut((x - e) / 0.6), cut((x - e + 7.5) / 8), ramp);
    });
    mix(y, box(x, z, o.edges[0] - 5, o.north, 62, o.south, [5, 7, 7, 7]));
  }

  // -- the garden --
  const y1 = 0.55;
  const y2 = 1.25;
  mix(0, 1 - smooth(13.5, 19, Math.max(Math.abs(x), Math.abs(z))));
  { const d = Math.hypot(x - 4.6, z - 5.2) / 2.8; if (d < 1) h += 0.42 * (1 - d * d) ** 2; } // a hump in the lawn
  mix(y1, box(x, z, -5.5, -14.2, 12.9, -7.12, [1, 6, 4, 0.25])); // rose terrace; its edge ends inside the wall that holds it
  mix(y1 * cut((-2.8 - z) / 4.6), box(x, z, 11.5, -7.4, 12.9, -2.8, [0.25, 0.1, 2, 0.25])); // grass path up along the fence
  mix(y2, box(x, z, -13, -14, -5.22, -4.72, [3.6, 5, 0.25, 0.25])); // greenhouse terrace
  mix(lerp(y2, y1, cut((x + 5.5) / 4)), box(x, z, -5.6, -13.6, -1.5, -11.4, [0.1, 5, 0.1, 0.25])); // ramp between the two
  if (near(x, z, SNAIL) < SNAIL.r + 3) h = Math.max(h, helter(SNAIL, x, z));
  const l = near(x, z, LILY);
  if (l < 4.6) { mix(-0.14, 1 - smooth(2.5, 4.4, l)); mix(-0.52, 1 - smooth(1.0, 2.6, l)); mix(-0.12, 1 - smooth(0.35, 0.75, Math.hypot(x - LILY.x - 0.5, z - LILY.z + 0.3))); }

  // water: the creek and the pond, with banks a small ball can climb again, and the island, which is steep except at the back
  if (x < -14 && z > 8 && z < 32) { const [d] = along(CREEK, x, z); mix(0, 1 - smooth(1.8, 4.6, d)); mix(-0.7, 1 - smooth(0.4, 2.3, d)); }
  const p = near(x, z, POND);
  mix(0, 1 - smooth(POND.r + 1, POND.r + 8, p));
  if (p < POND.r + 1) mix(-1.2, 1 - smooth(POND.r - 4, POND.r + 0.6, p));
  if (p < 7) {
    const beach = smooth(0.6, 0.95, ((x - POND.x) * -0.6 + (z - POND.z) * 0.8) / (p + 0.01));
    mix(1.35, 1 - cut((p - 2.7) / lerp(1.5, 4, beach)));
  }

  h += 9 * smooth(EDGE - 5, EDGE + 36, r) + 2.4 * smooth(EDGE - 1, EDGE + 8, r) * (0.6 + 0.4 * Math.sin(Math.atan2(x, z) * 9));
  return h;
}

/** A part of the land measured at regular steps. */
export class Grid {
  constructor(x0, z0, nx, nz, cell) {
    Object.assign(this, { x0, z0, nx, nz, cell, x1: x0 + (nx - 1) * cell, z1: z0 + (nz - 1) * cell, h: new Float32Array(nx * nz) });
  }

  has(x, z) { return x >= this.x0 && x <= this.x1 && z >= this.z0 && z <= this.z1; }

  height(x, z) {
    const u = clamp((x - this.x0) / this.cell, 0, this.nx - 1.001);
    const v = clamp((z - this.z0) / this.cell, 0, this.nz - 1.001);
    const i = Math.floor(u);
    const j = Math.floor(v);
    const [fu, fv] = [u - i, v - j];
    const { h, nx } = this;
    const o = j * nx + i;
    // same two triangles as the mesh
    if (fu + fv < 1) return h[o] + (h[o + 1] - h[o]) * fu + (h[o + nx] - h[o]) * fv;
    return h[o + nx + 1] + (h[o + nx] - h[o + nx + 1]) * (1 - fu) + (h[o + 1] - h[o + nx + 1]) * (1 - fv);
  }
}

/** Land as grids, the finest first; everything that asks for a height gets the same answer as the drawn surface. */
export class Heights {
  /** measure(x, z, grid, number of the point) gives the height at a spot. The rim of a grid takes its height from the coarser one around it, so that no gap shows. */
  constructor(side, grids, measure) {
    this.side = side;
    this.grids = grids;
    [...grids].reverse().forEach((g, n, all) => {
      for (let j = 0; j < g.nz; j += 1) {
        for (let i = 0; i < g.nx; i += 1) {
          const [x, z] = [g.x0 + i * g.cell, g.z0 + j * g.cell];
          const rim = n > 0 && (i === 0 || j === 0 || i === g.nx - 1 || j === g.nz - 1);
          g.h[j * g.nx + i] = rim ? all.slice(0, n).reverse().find((o) => o.has(x, z)).height(x, z) : measure(x * side, z, g, j * g.nx + i);
        }
      }
    });
  }

  grid(x, z) { return this.grids.find((g) => g.has(x, z)) ?? this.grids.at(-1); }

  height(x, z) { return this.grid(x, z).height(x, z); }

  normal(x, z, out) {
    const e = this.grid(x, z).cell * 0.5;
    const n = out;
    n[0] = this.height(x - e, z) - this.height(x + e, z);
    n[1] = 2 * e;
    n[2] = this.height(x, z - e) - this.height(x, z + e);
    const l = Math.hypot(n[0], n[1], n[2]);
    n[0] /= l; n[1] /= l; n[2] /= l;
    return n;
  }
}

const made = {};

/** The farm. */
export class Land extends Heights {
  /** side: 1, or -1 for the farm mirrored east to west. Each is measured once. */
  static of(side) { made[side] ??= new Land(side); return made[side]; }

  constructor(side) {
    // garden, yard, orchard with the windmill, and all the rest
    super(side, [new Grid(-20, -20, 161, 161, 0.25), new Grid(-40, -70, 129, 81, 0.625), new Grid(side > 0 ? 27.5 : -65, -62.5, 61, 137, 0.625), new Grid(-125, -125, 201, 201, 1.25)], shape);
    this.edge = EDGE;
  }

  /** The level of the water, wherever there is any. */
  water() { return POND.level; }

  /** Height of what can hide the ball from the eye. */
  bar(x, z) { return this.height(x, z); }
}

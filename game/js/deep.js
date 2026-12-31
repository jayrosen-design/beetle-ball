// The shape of Level 2, the way down: seven places, each deeper and larger than the one before, wound around the ant hole where the run begins.
// Metres: x runs east, z south, y up. Every place has a floor and a roof, both kept as heights; between them it is hollow, all else is solid earth.
// The way on is always down: a shaft in an alcove, shut by a lid that comes off once the ball is big enough to roll it up.
import {
  Grid, Heights, along, helter,
} from './land.js';
import { clamp, lerp, smooth } from './util.js';

export const TOP = 0.34; // the grass above it all
const {
  sin, cos, hypot, atan2, max, min, abs,
} = Math;
const near = (x, z, p) => hypot(x - p.x, z - p.z);

/** The seven places: middle, radius, floor, ledge where one comes in, roof at the rim and in the middle, and size of the ball for which each lid opens. */
export const PLACES = [
  { id: 'door', name: 'The doorstep', x: 0, z: 0, r: 1.45, floor: 0, low: 0, ledge: 0, cell: 0.06 },
  { id: 'ants', name: 'Ant city', x: 4.3, z: 0.8, r: 5, floor: -1.75, low: -2.75, ledge: -1.3, cell: 0.06 },
  { id: 'lost', name: 'Lost and found', x: -5, z: 13.5, r: 8, floor: -6.4, low: -7.2, ledge: -4.6, roof: [-3.1, -1.6], cell: 0.13 },
  { id: 'dig', name: 'The big dig', x: -35, z: 9, r: 17, floor: -13.2, low: -18, ledge: -10, roof: [-7, -4], cell: 0.27 },
  { id: 'temple', name: 'Temple of the scarab', x: -30, z: -47, r: 28, floor: -42, low: -44.4, ledge: -27, roof: [-21, -13], cell: 0.45 },
  { id: 'glow', name: 'The glowing deep', x: 45, z: -50, r: 32, floor: -68, low: -71.5, ledge: -56, roof: [-48, -37], cell: 0.56 },
  { id: 'core', name: 'The core', x: 66, z: 57, r: 52, floor: -112, low: -118, ledge: -88, roof: [-76, -52], cell: 0.9 },
];
export const [DOOR, ANTS, LOST, DIG, TEMPLE, GLOW, CORE] = PLACES;

/** Shafts: where the lid lies, how wide the hole is, the ball that lifts the lid, how deep it falls. */
const shaft = (from, to, open, r, from0 = from) => {
  const d = hypot(to.x - from.x, to.z - from.z);
  const way = [(to.x - from.x) / d, (to.z - from.z) / d];
  const out = from0.r + r * 0.35;
  return { x: from0.x + way[0] * out, z: from0.z + way[1] * out, r, open, way, top: from0.floor, end: [to.x - way[0] * to.r, to.z - way[1] * to.r] };
};
export const HUB = { x: 3.95, z: 0.1, r: 1.15, floor: -1.75 };
export const PANTRY = { x: 3.3, z: -2.65, r: 1.05, floor: -1.5 };
export const NURSERY = { x: 6.0, z: -1.95, r: 1.2, floor: -1.9 };
export const FARM = { x: 6.95, z: 1.25, r: 1.3, floor: -2.2 };
export const QUEEN = { x: 4.3, z: 3.75, r: 1.65, floor: -2.6 };
export const VAULT = { x: 6.55, z: 4.75, r: 0.62, floor: -2.3 };
export const PARLOUR = { x: -10.7, z: 7.1, r: 2.3, floor: -5.2 };
export const CAMP = { x: -50.6, z: 0.4, r: 4.2, floor: -10.6 };
export const TREASURY = { x: -36, z: -77.6, r: 6.2, floor: -41.6 };
export const PERCH = { x: 35, z: -84.5, r: 8, floor: -61.2 };
export const SHAFTS = [
  shaft(DOOR, HUB, 0.065, 0.2),
  shaft(QUEEN, LOST, 0.2, 0.36),
  shaft(LOST, DIG, 0.5, 0.85),
  shaft(DIG, TEMPLE, 1.3, 2.2),
  shaft(TEMPLE, GLOW, 2.8, 4.4),
  shaft(GLOW, CORE, 5, 7.8),
];
SHAFTS[3].top = DIG.low;
/** Floors of the shafts: a little above the ledge they lead to. */
const FEET = [-1.25, -4.15, -9.6, -26.4, -55, -86.8];

// -- what stands and lies within the places --
export const JUNK = { x: -5.6, z: 13.1, r: 2.3, top: 0.75, h: 1.7, turns: 1.15, from: 0.9, wide: 0.38 }; // the hill of lost things
export const WORMS = { x: -1.5, z: 14.9, r: 2.2 };
export const PYRAMID = { x: -28, z: -51, tiers: [10, 8.4, 6.8, 5.2, 3.7], step: 1.5, foot: 13.6, wide: 2.7, lip: 0.8 };
export const LAKE = { x: -33, z: -30.5, rx: 14, rz: 6.6, level: -42.5 };
export const POOL = { x: 48, z: -45, r: 9.4, level: -68.7 };
export const MESA = { x: 59, z: -64, r: 11, y: -64.2, lip: 1.37 };
export const SPIRE = { x: 31, z: -35, r: 8.4, top: 3.1, h: 6, turns: 1, from: 2.6, wide: 2.3 };
export const VOLCANOES = [
  { x: 39, z: 65, r: 15, top: 5.4, h: 15, turns: 1, from: -0.6, wide: 3.5 },
  { x: 95, z: 57, r: 13, top: 5, h: 12, turns: 0.9, from: 2.2, wide: 3.3 },
];
export const HEART = { x: 72, z: 84, r: 9, rim: 12.6, moat: 19, lip: 3.4 };
export const LAVA = -114;
const RIVER = [[41, 87], [50, 88], [57, 84]];
export const TERRACE = (x) => 36 + 3 * sin(x * 0.12); // the core's upper terrace ends here

/** A spot in the dig by its turn around the middle and its distance from it. */
export const digAt = (a, q) => [DIG.x - 2 + 1.12 * q * sin(a), DIG.z + q * cos(a)];
const DOWN1 = Array.from({ length: 6 }, (_, i) => digAt(0.15 + i * 0.17, 12.9 - i * 0.72));
const DOWN2 = Array.from({ length: 6 }, (_, i) => digAt(-1.1 - i * 0.2, 8.9 - i * 0.68));
export const CAMP_ROAD = [[-41.5, -2.6], [-45.5, -4], [-48.4, -1.6]];
export const PARLOUR_ROAD = [[-6.9, 10.1], [-8.4, 9], [-9.7, 8]];
export const MESA_ROAD = [[41, -66], [49.5, -65]];
export const GALLERY = { x: -47.5, y: -39, road: [[-41.5, -65.5], [-46, -62], [-49.5, -57]], lip: 0.88 };
export const SHELF = { z: 17.3, y: -5.4, road: [[-9.9, 13.9], [-9.6, 17.4]] };

/** Bumps that never repeat to the eye, about -1 to 1. */
const rough = (x, z) => (sin(x * 1.31 + 0.7 * sin(z * 0.83)) * cos(z * 1.17 + 0.9 * sin(x * 0.71)) + 0.5 * sin(x * 2.9 + z * 1.7) * cos(z * 2.3 - x * 0.9)) / 1.5;

/** The height of a road between two heights, or null beside it. */
function road(points, half, y0, y1, x, z) {
  const [d, t] = along(points, x, z);
  return d < half ? lerp(y0, y1, t) : null;
}

/** Floors, each without its walls. */
const FLOORS = {
  door: (x, z) => 0.012 * rough(x * 3, z * 3) + 0.05 * smooth(0.7, 1.4, hypot(x, z)),
  lost(x, z) {
    let h = LOST.floor + 0.07 * rough(x * 0.9, z * 0.9);
    h -= 0.75 * (1 - smooth(0.3, 1, near(x, z, WORMS) / WORMS.r));
    if (z > SHELF.z + 0.35 * sin(x * 1.3)) h = SHELF.y;
    h = road(SHELF.road, 0.85, LOST.floor, SHELF.y, x, z) ?? h;
    if (near(x, z, JUNK) < JUNK.r + 3) h = max(h, LOST.floor + helter(JUNK, x, z));
    return h;
  },
  dig(x, z) {
    const a = atan2((x - DIG.x + 2) / 1.12, z - DIG.z);
    const q = hypot((x - DIG.x + 2) / 1.12, z - DIG.z) + 0.45 * sin(a * 3 + 1) + 0.25 * sin(a * 7);
    let h = q > 11.5 ? -13.2 : -15.6;
    if (q < 7.2) h = -18;
    h += 0.12 * rough(x * 0.5, z * 0.5);
    h = road(DOWN1, 1.25, -13.2, -15.6, x, z) ?? h;
    h = road(DOWN2, 1.25, -15.6, -18, x, z) ?? h;
    const s = SHAFTS[3];
    if (along([[DIG.x - 1, DIG.z], [s.x, s.z]], x, z)[0] < 2.6) h = min(h, -18);
    return h;
  },
  temple(x, z) {
    let h = TEMPLE.floor + 0.06 * rough(x * 0.3, z * 0.3);
    if (x < GALLERY.x + 1.2 * sin(z * 0.2)) h = GALLERY.y;
    h = road(GALLERY.road, 2, TEMPLE.floor + GALLERY.lip, GALLERY.y, x, z) ?? h;
    const l = hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) + 0.06 * sin(atan2(x - LAKE.x, z - LAKE.z) * 5);
    if (l < 1) h = min(h, lerp(-44.4, h, smooth(0.66, 1, l)));
    const p = PYRAMID;
    const [px, pz] = [abs(x - p.x), z - p.z];
    const out = max(px, abs(pz));
    p.tiers.forEach((t, i) => { if (out < t) h = TEMPLE.floor + p.step * (i + 1); });
    const [top, last] = [p.step * p.tiers.length, p.tiers.at(-1)];
    if (px < p.wide && pz > last - 0.3 && pz < p.foot) h = TEMPLE.floor + lerp(top, p.lip, clamp((pz - last) / (p.foot - last), 0, 1));
    return h;
  },
  glow(x, z) {
    let h = GLOW.floor + 0.35 * rough(x * 0.16, z * 0.16);
    const m = near(x, z, MESA) + 0.8 * sin(atan2(x - MESA.x, z - MESA.z) * 5);
    if (m < MESA.r) h = MESA.y;
    h = road(MESA_ROAD, 3.4, GLOW.floor + MESA.lip, MESA.y, x, z) ?? h;
    const p = near(x, z, POOL) + 0.9 * sin(atan2(x - POOL.x, z - POOL.z) * 3 + 1);
    if (p < POOL.r) h = lerp(-71.5, h, smooth(POOL.r - 5, POOL.r, p));
    if (near(x, z, SPIRE) < SPIRE.r + 9) h = max(h, GLOW.floor + helter(SPIRE, x, z));
    return h;
  },
  core(x, z) {
    let h = CORE.floor + 0.5 * rough(x * 0.1, z * 0.1);
    if (z < TERRACE(x)) h = -103.4;
    VOLCANOES.forEach((v) => {
      const q = near(x, z, v);
      if (q > v.r + 16) return;
      h = max(h, CORE.floor + helter(v, x, z));
      if (q < v.top - 0.6) h = CORE.floor + v.h - 1.6 * (1 - smooth(1.5, v.top - 0.6, q));
    });
    const [d] = along(RIVER, x, z);
    h = lerp(-118, h, smooth(2.2, 4.4, d));
    const r = near(x, z, HEART);
    const a = atan2(x - HEART.x, z - HEART.z);
    if (r < HEART.moat + 3) {
      const bridge = min(abs(sin((a + 0.5) / 2)), abs(sin((a - 2.1) / 2))) * 2 * r; // two ways over the moat
      const wet = smooth(HEART.rim, HEART.rim + 2.4, r) * (1 - smooth(HEART.moat - 2, HEART.moat + 1, r)) * smooth(3.6, 5.6, bridge);
      h = lerp(h, -118, wet);
      if (r < HEART.rim) h = CORE.floor + HEART.lip * smooth(4, 8, bridge); // the wall is open where the ways come in
      if (r < HEART.r) h = CORE.floor;
    }
    return h;
  },
};

// ---- the hollows ----

/** How a wall rises: straight up in small places, in three broken steps in large ones. Returns metres above the floor. */
function wall(d, high, thick, steps) {
  const t = (d / thick) * steps;
  if (steps < 2) return t * high;
  const i = Math.floor(t);
  const f = t - i;
  return ((i + 0.9 * min(1, f / 0.78) + 0.1 * f) / steps) * high;
}

/** A round hollow with a wavy rim. roof: at the rim and in the middle. */
function room(p, floor, roof, { thick = p.r * 0.12, steps = 1, wavy = 1, seed = p.x } = {}) {
  const d = (x, z) => {
    const a = atan2(x - p.x, z - p.z);
    return near(x, z, p) - p.r * (1 + wavy * (0.035 * sin(a * 2 + seed) + 0.03 * sin(a * 3 + seed * 2.3) + 0.018 * sin(a * 7 + seed * 1.7) + 0.01 * sin(a * 17 + seed)));
  };
  const reach = p.r * 1.12 + thick * 1.5;
  return {
    box: [p.x - reach, p.z - reach, p.x + reach, p.z + reach], d, floor, thick, steps, roof: (x, z, e) => lerp(roof[0], roof[1], smooth(0, p.r * 0.7, -e)) + (roof[1] - roof[0]) * 0.16 * rough((x * 7) / p.r, (z * 7) / p.r) - max(0, e) * 3,
  };
}

/** A hollow along a line. y: its floor from end to end, high: up to its roof. */
function way(points, half, y, high, { thick = half * 0.4, from = 0, to = 1 } = {}) {
  const xs = points.map((p) => p[0]);
  const zs = points.map((p) => p[1]);
  const reach = half + thick * 1.5;
  const floorAt = (x, z) => lerp(y[0], y[1], clamp((along(points, x, z)[1] - from) / (to - from), 0, 1));
  return { box: [min(...xs) - reach, min(...zs) - reach, max(...xs) + reach, max(...zs) + reach], d: (x, z) => along(points, x, z)[0] - half * (1 + 0.06 * rough((x * 3) / half, (z * 3) / half)), floor: floorAt, thick, steps: 1, roof: (x, z, e) => floorAt(x, z) + high * (1 - 0.3 * smooth(-half, 0, e)) - max(0, e) * 3 };
}

const ledges = [null, null, ...[2, 3, 4, 5, 6].map((k) => {
  const [p, s] = [PLACES[k], SHAFTS[k - 1]];
  const deep = [0, 0, 1.7, 4, 6, 7, 11][k];
  return { points: [[s.x, s.z], [s.end[0] + s.way[0] * deep, s.end[1] + s.way[1] * deep]], half: s.r * 1.15, y: p.ledge };
})];

const HOLLOWS = PLACES.map(() => []);
{
  const flat = (y, k = 0.03, f = 3) => (x, z) => y + k * rough(x * f, z * f);
  // the doorstep: a bowl under the open sky
  HOLLOWS[0].push({ ...room(DOOR, FLOORS.door, [9, 9], { thick: 0.5, wavy: 0.6 }), roof: null, open: true, high: TOP + 0.02 });
  // the ants' rooms and the tunnels between them
  [[HUB, [-1.1, -0.82]], [PANTRY, [-0.95, -0.72]], [NURSERY, [-1.25, -0.95]], [FARM, [-1.45, -1.05]], [QUEEN, [-1.8, -1.25]], [VAULT, [-1.9, -1.7]]].forEach(([p, roof]) => HOLLOWS[1].push(room(p, flat(p.floor, 0.022, 4), roof, { thick: 0.14 })));
  const tunnel = (a, b, half, high = 0.55) => { // it slopes only between the rooms, not through them
    const l = hypot(b.x - a.x, b.z - a.z);
    HOLLOWS[1].push(way([[a.x, a.z], [b.x, b.z]], half, [a.floor, b.floor], high, { from: (a.r * 0.8) / l, to: 1 - (b.r * 0.8) / l }));
  };
  tunnel(HUB, PANTRY, 0.24);
  tunnel(HUB, NURSERY, 0.26);
  tunnel(NURSERY, FARM, 0.26);
  tunnel(HUB, FARM, 0.24);
  tunnel(FARM, QUEEN, 0.3, 0.62);
  tunnel(HUB, QUEEN, 0.28, 0.62);
  // the large ones
  const ledged = (k, f) => (x, z) => { const l = ledges[k]; const h = f(x, z); return along(l.points, x, z)[0] < l.half ? max(h, l.y) : h; };
  const large = [null, null, { thick: 0.6, steps: 2 }, { thick: 2.1, steps: 3 }, { thick: 4.2, steps: 4 }, { thick: 5, steps: 4 }, { thick: 9, steps: 5 }];
  [2, 3, 4, 5, 6].forEach((k) => HOLLOWS[k].push(room(PLACES[k], ledged(k, FLOORS[PLACES[k].id]), PLACES[k].roof, large[k])));
  // what lies higher than the room it opens into is marked first: else the lower floor would win
  const raised = (k, ...list) => HOLLOWS[k].push(...list.map((h) => ({ ...h, first: true })));
  raised(1, way([[QUEEN.x + 0.9, QUEEN.z + 0.4], [VAULT.x, VAULT.z]], 0.3, [QUEEN.floor + 0.07, VAULT.floor], 0.55, { to: 0.6 }));
  raised(2, room(PARLOUR, flat(PARLOUR.floor, 0.03, 2), [-3.9, -3.2], { thick: 0.35 }), way(PARLOUR_ROAD, 0.72, [LOST.floor + 0.12, PARLOUR.floor], 1.7, { to: 0.66 }));
  raised(3, room(CAMP, flat(CAMP.floor, 0.06, 0.8), [-7.4, -5.6], { thick: 0.7 }), way(CAMP_ROAD, 1.5, [DIG.floor + 0.4, CAMP.floor], 3.9, { to: 0.92 }));
  HOLLOWS[4].push(room(TREASURY, flat(TREASURY.floor, 0.05, 0.4), [-36.5, -33], { thick: 1.4 }), way([[-33.5, -72], [TREASURY.x, TREASURY.z]], 2.5, [TEMPLE.floor, TREASURY.floor], 6.6));
  raised(5, room(PERCH, flat(PERCH.floor, 0.12, 0.3), [-52, -46], { thick: 1.6 }));
  // the shafts: an alcove around the lid, the hole itself, and the short way out below it
  SHAFTS.forEach((s, i) => {
    const alcove = { x: s.x - s.way[0] * s.r * 0.55, z: s.z - s.way[1] * s.r * 0.55, r: s.r * 1.55 };
    const g = i ? s.r * 2.4 / 1.55 : 0.4;
    const roof = s.top + g * 3;
    HOLLOWS[i].push(
      i ? room(alcove, flat(s.top, 0, 1), [roof, roof + g * 0.5], { thick: s.r * 0.4, wavy: 0.3 }) : { ...room(alcove, flat(0.05, 0, 1), [9, 9], { thick: 0.12, wavy: 0.2 }), roof: null, open: true, high: TOP + 0.02 },
      i ? { ...room({ x: s.x, z: s.z, r: s.r }, flat(FEET[i], 0, 1), [roof, roof], { thick: s.r * 0.16, wavy: 0.2 }), high: s.top + g, first: true } : { ...room({ x: s.x, z: s.z, r: s.r }, flat(FEET[0], 0, 1), [9, 9], { thick: 0.03, wavy: 0.2 }), roof: null, open: true, high: TOP + 0.02, first: true },
    );
    HOLLOWS[i + 1].push({ ...way(i ? ledges[i + 1].points : [[s.x, s.z], [HUB.x - 0.95, HUB.z]], i ? s.r * 0.94 : 0.18, [FEET[i], PLACES[i + 1].ledge], i ? s.r * 2.5 : 0.42), first: true });
  });
}
const ALL = HOLLOWS.flat().sort((a, b) => Boolean(b.first) - Boolean(a.first));
const inBox = ([x0, z0, x1, z1], x, z) => x > x0 && x < x1 && z > z0 && z < z1;

const seen = { roof: 0, open: 0 };

/** Height of the floor at a spot; solid ground reaches up to the grass. seen.roof: the roof there, -Infinity in solid ground, Infinity under the open sky. seen.open: metres to the nearest wall, below 0 inside one. */
export function shape(x, z) {
  let h = TOP;
  let first = null;
  seen.roof = -Infinity;
  seen.open = -Infinity;
  for (let i = 0; i < ALL.length; i += 1) {
    const c = ALL[i];
    if (inBox(c.box, x, z)) {
      const d = c.d(x, z);
      seen.open = max(seen.open, -d);
      if (d < c.thick * 1.4) {
        const roof = c.roof ? c.roof(x, z, d) : Infinity;
        if (c.roof || d < c.thick * 0.8) seen.roof = max(seen.roof, roof);
        if (c.first && d <= 0) first ??= c.floor(x, z);
        let y = c.floor(x, z);
        if (d > 0) {
          const high = c.high ?? roof;
          y += wall(d, high - y, c.thick, c.steps);
          if (y > high + 0.02) y = TOP;
        }
        if (y < h) h = y;
      }
    }
  }
  return first ?? h;
}

const RIMS = [[-2.6, -4.6, 9.4, 6.7]]; // the doorstep and the ants share a grid
[2, 3, 4, 5, 6].forEach((k) => {
  const boxes = HOLLOWS[k].map((h) => h.box);
  const c = PLACES[k].cell;
  RIMS.push([min(...boxes.map((b) => b[0])) - c * 2, min(...boxes.map((b) => b[1])) - c * 2, max(...boxes.map((b) => b[2])) + c * 2, max(...boxes.map((b) => b[3])) + c * 2]);
});

const made = {};

/** The underground as heights. zone of a grid: the place it was made for (0 and 1 share one). */
export class Deep extends Heights {
  static of(side) { made[side] ??= new Deep(side); return made[side]; }

  constructor(side) {
    const grids = [...RIMS.map(([x0, z0, x1, z1], n) => {
      const { cell } = PLACES[n + 1];
      const [nx, nz] = [Math.ceil((x1 - x0) / cell) + 1, Math.ceil((z1 - z0) / cell) + 1];
      return new Grid(side > 0 ? x0 : -x0 - (nx - 1) * cell, z0, nx, nz, cell);
    }), new Grid(-160, -120, 41, 35, 8)];
    grids.forEach((g) => Object.assign(g, { roof: new Float32Array(g.h.length), open: new Float32Array(g.h.length) }));
    const twin = made[-side];
    super(side, grids, twin ? (x, z, g, k) => { // the mirrored caves are the same ones, turned round row by row
      const o = twin.grids[grids.indexOf(g)];
      const q = k - (k % g.nx) + g.nx - 1 - (k % g.nx);
      g.roof[k] = o.roof[q]; // eslint-disable-line no-param-reassign
      g.open[k] = o.open[q]; // eslint-disable-line no-param-reassign
      return o.h[q];
    } : (x, z, g, k) => {
      const h = shape(x, z);
      g.roof[k] = seen.roof; // eslint-disable-line no-param-reassign
      g.open[k] = seen.open; // eslint-disable-line no-param-reassign
      return h;
    });
    this.edge = Infinity; // the walls hold the ball
  }

  /** Height of what stands in the open and can hide the ball. The rock around the caves cannot: it is drawn from within only. */
  bar(x, z) {
    const g = this.grid(x, z);
    return g.open[Math.round((z - g.z0) / g.cell) * g.nx + Math.round((x - g.x0) / g.cell)] > g.cell ? g.height(x, z) : -Infinity;
  }

  /** Level of the lake, the pool or the lava, where there is any. */
  water(x0, z) {
    const x = x0 * this.side;
    if (hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) < 1.12) return LAKE.level;
    if (near(x, z, POOL) < POOL.r + 1) return POOL.level;
    return near(x, z, HEART) < HEART.moat + 2 || along(RIVER, x, z)[0] < 5 ? LAVA : -Infinity;
  }

  /** Is there room for something r wide and so high, clear of walls and roof? */
  fits(x, z, r, high) {
    const g = this.grid(x, z);
    const k = Math.round((z - g.z0) / g.cell) * g.nx + Math.round((x - g.x0) / g.cell);
    return g.open[k] > r * 0.85 + g.cell * 0.5 && g.roof[k] - g.h[k] > high * 1.05;
  }

  hot(y) { return y < LAVA + 9; } // eslint-disable-line class-methods-use-this

  /** The place nearest to a spot. */
  zone(x, z) {
    let best = 0;
    let least = Infinity;
    for (let k = 0; k < 7; k += 1) { const p = PLACES[k]; const d = hypot(x * this.side - p.x, z - p.z) - p.r; if (d < least) { least = d; best = k; } }
    return best;
  }
}

/** Where one stands after falling into a place, 1 to 6, with the ball that has just been big enough for it. */
export function arrival(at, side) {
  const place = Math.min(6, at);
  const s = SHAFTS[place - 1];
  return { place, x: (s.end[0] + s.way[0] * s.r * 2.5) * side, z: s.end[1] + s.way[1] * s.r * 2.5, size: s.open * 1.12, face: atan2(s.way[0] * side, s.way[1]) };
}

/** How far down a height is, as a number whose whole part is the place: 2.5 is halfway down the shaft from the third place to the fourth. */
export function level(y) {
  let k = 0;
  while (k < 6 && y < PLACES[k].low - (k ? 0.02 : 0.25)) {
    const [a, b] = [PLACES[k].low, FEET[k] + SHAFTS[k].r * 0.1]; // at the foot of a shaft one has arrived
    if (y > b) return k + clamp((a - y) / (a - b), 0, 1);
    k += 1;
    if (y >= PLACES[k].low - 0.02) return k;
  }
  return k;
}

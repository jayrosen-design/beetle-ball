// The shape of Level 3, the Serengeti that is not quite what it seems. Metres: x runs east, z runs south.
// In the middle lies a dry bowl with a rock hill, a gully and a waterhole. Around it, on a ledge, stands a painted sky. Behind that lies a theme park, whose gate is in the south.
import {
  Grid, Heights, along, helter,
} from './land.js';
import { TAU, clamp, lerp, smooth } from './util.js';

export const EDGE = 73; // how far from the middle the ball can go
export const LEVEL = -0.9; // of all water
export const WALL = { r: 35, n: 52, high: 2.4 }; // the painted sky: panels in a ring, on a ledge
export const RAILS = 41.4; // the safari train runs around it at this distance
export const HOLE = { x: 17.5, z: -6.5, r: 5.2 }; // the waterhole
export const STREAM = [[21, -9.5], [24.2, -13.6], [28.8, -16.4]];
export const KOPJE = { x: -16.5, z: -13.5, r: 5.3, top: 1.5, h: 3.3, turns: 1.15, from: 0.9, wide: 0.78 }; // the rock hill, with a path winding up
export const TOWER = { x: -8.8, z: 8.4, r: 2.5, top: 0.55, h: 1.5, turns: 1.3, from: 1.9, wide: 0.29 }; // the same for a small ball: the old termite hill
export const GULLY = [[-2.2, -3.4], [-4.6, -7.2], [-3.4, -11.2], [0.9, -14], [2.6, -18.8]];
export const PASSES = [0.35, 1.62, 2.85, 4.05, 5.3]; // where the way up the rim is easiest: the angle, 0 is south, a quarter turn is east
export const LAGOON = { x: 57, z: 9, r: 10 };
export const HILL = 7; // height of the giant beetle's hill
export const MIDWAY = 4.2; // height of the fair
const S = Math.SQRT1_2;

const cut = (v) => clamp(v, 0, 1);
/** Turns a spot into [to the side, away from the middle] as seen towards an angle. */
const seen = (x, z, s, c) => [x * c - z * s, x * s + z * c];
const box = (u, v, u0, v0, u1, v1, [l, n, r, f]) => cut(1 - Math.max(u0 - u, 0) / l) * cut(1 - Math.max(v0 - v, 0) / n) * cut(1 - Math.max(u - u1, 0) / r) * cut(1 - Math.max(v - v1, 0) / f);

/** How gentle the rim is in a direction: 1 at a pass, 0 where it is a steep bank. Whoever sees the painted sky can roll straight at it. */
export const pass = (x, z) => { const a = Math.atan2(x, z); return Math.max(...PASSES.map((p) => { const d = Math.abs(Math.atan2(Math.sin(a - p), Math.cos(a - p))); return 1 - smooth(0.13, 0.26, d); })); };

export function shape(x, z) {
  const r = Math.hypot(x, z);
  if (r < 47) return lerp(bowl(x, z, r), park(x, z, r), smooth(34, 36, r)); // both are flat there
  return park(x, z, r);
}

function bowl(x, z, r) {
  let h = 0.32 * Math.sin(x * 0.21 + 0.8) * Math.cos(z * 0.17 - 0.5) + 0.22 * Math.sin(x * 0.083 - z * 0.11 + 2);
  h = (h + 0.12) * smooth(3, 13, r);
  const mix = (target, k) => { if (k > 0) h = lerp(h, target, k); };
  const mound = (cx, cz, R, top) => { const d = Math.hypot(x - cx, z - cz) / R; if (d < 1) h += top * (1 - d * d) ** 2; };
  // swells in the grass, and low anthills to roll over
  mound(9, 24, 9, 1.5);
  mound(-22, 6, 8, 1.3);
  mound(-9, -25, 9, 1.6);
  mound(25, 9, 6.5, 1.1);
  [[5.2, 3.4, 1.9, 0.3], [-3.4, 3.1, 1.5, 0.24], [1.6, 10.6, 2.2, 0.36], [8.6, -1.4, 1.7, 0.27], [-9.4, 0.4, 2, 0.34]].forEach((m) => mound(...m));

  // the rim
  const gentle = pass(x, z);
  h = lerp(h, WALL.high, lerp(smooth(27.9, 33, r + 0.35 * Math.sin(Math.atan2(x, z) * 23)), smooth(24.5, 33.3, r), gentle));

  mix(0, 1 - smooth(6, 9, Math.hypot(x - KOPJE.x, z - KOPJE.z)));
  if (Math.hypot(x - KOPJE.x, z - KOPJE.z) < 11) h = Math.max(h, helter(KOPJE, x, z));
  mix(0, 1 - smooth(3, 4.6, Math.hypot(x - TOWER.x, z - TOWER.z)));
  if (Math.hypot(x - TOWER.x, z - TOWER.z) < 5) h = Math.max(h, helter(TOWER, x, z));

  // the gully: steep sides, and at each end a way out
  if (x > -8 && x < 6 && z > -22 && z < -1) {
    const [d, t] = along(GULLY, x, z);
    const deep = 0.62 * smooth(0, 0.16, t) * smooth(1, 0.84, t);
    h -= deep * (1 - smooth(0.62, 1.05, d + 0.12 * Math.sin(z * 2.3)));
  }
  // the waterhole and the stream that feeds it, with trodden banks
  const w = Math.hypot(x - HOLE.x, z - HOLE.z);
  if (w < HOLE.r + 7) { mix(-0.1, 1 - smooth(HOLE.r + 1.6, HOLE.r + 6.5, w)); mix(-1.7, 1 - smooth(HOLE.r - 3.4, HOLE.r + 2.6, w)); }
  if (x > 18 && x < 34 && z < -5 && z > -22) { const [d, t] = along(STREAM, x, z); const k = smooth(1, 0.9, t); mix(-0.1, k * (1 - smooth(3.4, 5.4, d))); mix(-1.25, k * (1 - smooth(0.2, 3.6, d))); }
  return h;
}

function park(x, z, r) {
  let h = WALL.high;
  const mix = (target, k) => { if (k > 0) h = lerp(h, target, k); };
  const out = smooth(43, 47, r); // level where the train runs
  if (out > 0) {
    h += out * 0.35 * (Math.sin(x * 0.13 + 1) * Math.cos(z * 0.11) + 1);
    // west: the fair, held by a wall, with a ramp in the middle and one at each end
    const ramp = cut(1 - Math.max(Math.abs(z) - 3.4, 0) / 0.8);
    mix(MIDWAY, box(z, -x, -17, 49, 17, 80, [9, lerp(0.8, 7, ramp), 9, 1]));
    // north: the giant beetle's hill, with a wide ramp up its front
    const [u, v] = [x, -z];
    { const d = Math.hypot(u, v - 63); mix(4.4, 1 - smooth(16, 21, d)); mix(HILL, 1 - cut((d - 10.4) / 2.2)); }
    mix(lerp(WALL.high, HILL, cut((v - 43) / 12)), box(u, v, -5.6, 43, 5.6, 55, [2.4, 1, 2.4, 1]));
    // north-east: the big wheel; north-west: the coaster; south-east: the wild rides
    { const [a, b] = seen(x, z, S, -S); mix(5, 1 - smooth(9, 16, Math.hypot(a, b - 57))); }
    { const [a, b] = seen(x, z, -S, -S); mix(3.4, box(a, b, -17.5, 47, 17.5, 80, [6, 4, 6, 1])); }
    { const [a, b] = seen(x, z, S, S); mix(3.8, box(a, b, -14, 48.5, 14, 80, [6, lerp(1, 6, cut(1 - Math.max(Math.abs(a) - 3, 0) / 0.8)), 6, 1])); }
    // south: a level square inside the gate, and lawns with low hills beside it
    mix(WALL.high, box(x, z, -15, 45, 15, 80, [5, 1, 5, 1]));
    { const [a, b] = seen(x, z, -S, S); [[-7, 57, 8, 1.8], [8, 62, 7, 2.2]].forEach(([p, q, R, top]) => { const d = Math.hypot(a - p, b - q) / R; if (d < 1) h += top * (1 - d * d) ** 2; }); }
    // east: the lagoon
    const l = Math.hypot(x - LAGOON.x, z - LAGOON.z);
    mix(-0.2, 1 - smooth(LAGOON.r + 0.6, LAGOON.r + 7.5, l));
    mix(-2.6, 1 - smooth(LAGOON.r - 4.5, LAGOON.r + 2.4, l));
  }
  return h + 9 * smooth(EDGE - 4, EDGE + 36, r) + 2 * smooth(EDGE - 1, EDGE + 8, r) * (0.6 + 0.4 * Math.sin(Math.atan2(x, z) * 9));
}

const made = {};

export class Plains extends Heights {
  /** side: 1, or -1 for everything mirrored east to west. Each is measured once. */
  static of(side) { made[side] ??= new Plains(side); return made[side]; }

  constructor(side) {
    super(side, [new Grid(-20, -20, 161, 161, 0.25), new Grid(-40, -40, 161, 161, 0.5), new Grid(-125, -125, 201, 201, 1.25)], shape);
    this.edge = EDGE;
    this.level = LEVEL;
    this.ponds = [[HOLE.x * side, HOLE.z, HOLE.r + 3, 0], [LAGOON.x * side, LAGOON.z, LAGOON.r + 1.5, 1]]; // waters to mirror things in: x, z, reach, and 1 behind the painted sky
  }

  /** The level of the water, wherever there is any. */
  water() { return LEVEL; }

  /** Height of what can hide the ball from the eye. */
  bar(x, z) { return this.height(x, z); }
}

/** Where the panel of a number stands: its angle, x and z. */
export const panel = (i) => { const a = (i / WALL.n) * TAU; return [a, Math.sin(a) * WALL.r, Math.cos(a) * WALL.r]; };

// ---- things that ride ----

export const COASTER = { x: -38.4, z: -38.4, turn: Math.PI * 0.25 }; // its long side lies across the way from the middle
/** The pieces of the coaster in its own frame: kind, x, z, turned by. */
const TRACK = [['coaster_hill', -5, 4, 0], ['coaster_loop', 7, 4, 0], ['coaster_turn', 12, 0, 0], ['coaster_hill', 5, -4, Math.PI], ['coaster_station', -7, -4, Math.PI], ['coaster_turn', -12, 0, Math.PI]];
const MIDDLE = { coaster_turn: [2.17, 0], coaster_station: [0, 0.28] }; // how far the middle of the model is from the start of its track
/** The way over each piece, as in tools/props/rides.mjs: a share of it gives [x, height, z, on its head]. */
const OVER = {
  coaster_hill: [40, (q) => [-7 + q * 14, 1.4 + 6.4 * Math.sin(Math.PI * q) ** 2, 0, 1]],
  coaster_loop: [64, (q) => {
    const [R, w] = [3.1, 0.62];
    const ease = (k) => k * k * (3 - 2 * k);
    if (q < 0.25) return [-5 + 20 * q, 1.4, -w * ease(q * 4), 1];
    if (q > 0.75) return [20 * (q - 0.75), 1.4, w * (1 - ease((q - 0.75) * 4)), 1];
    const a = (q - 0.25) * 2 * TAU;
    return [Math.sin(a) * R, 1.4 + R * (1 - Math.cos(a)), -w + (w * a) / Math.PI, Math.cos(a) < 0 ? -1 : 1];
  }],
  coaster_turn: [26, (q) => { const a = q * Math.PI; return [Math.sin(a) * 4, 1.4 + 1.3 * Math.sin(a) ** 2, Math.cos(a) * 4, 1]; }],
  coaster_station: [12, (q) => [-5 + q * 10, 1.4, 0, 1]],
};

/** From the coaster's frame to the level. flip: 1, or -1 on the mirrored side, where it stands turned the other way but is no mirror image: its models have a left and a right. */
const coasterAt = (x, z, flip) => { const turn = COASTER.turn * flip; const [c, s] = [Math.cos(turn), Math.sin(turn)]; return [COASTER.x * flip + x * c + z * s, COASTER.z - x * s + z * c]; };

/** Where to put the pieces: kind, x, z, turned by. */
export const pieces = (flip = 1) => TRACK.map(([kind, px, pz, turn]) => {
  const [mx, mz] = MIDDLE[kind] ?? [0, 0];
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [kind, ...coasterAt(px + mx * c + mz * s, pz - mx * s + mz * c, flip), COASTER.turn * flip + turn];
});

/** The whole way round: [x, height above the foot, z, on its head, number of the piece]. */
export const coaster = (flip = 1) => TRACK.flatMap(([kind, px, pz, turn], n) => {
  const [steps, f] = OVER[kind];
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return Array.from({ length: steps }, (_, i) => { const [x, y, z, up] = f(i / steps); const [ax, az] = coasterAt(px + x * c + z * s, pz - x * s + z * c, flip); return [ax, y, az, up, n]; });
});

// ---- where people and animals walk: [width, points] ----

/** A spot seen from the middle: angle (0 is south, a quarter turn is east) and distance. */
export const polar = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];
/** A spot in one of the corners of the park: to the side and away from the middle, as seen towards an angle. */
export const corner = (a) => (u, v) => [u * Math.cos(a) + v * Math.sin(a), -u * Math.sin(a) + v * Math.cos(a)];
const round = (x, z, r, n = 48) => Array.from({ length: n + 1 }, (_, i) => [x + Math.sin((i / n) * TAU) * r, z + Math.cos((i / n) * TAU) * r]);

/** Trodden red earth on the savanna. */
export const TRACKS = [
  [0.9, [[0.4, 0.6], [4, -1.4], [8, -3.2], [12, -4.6]]],
  [0.7, [[0.4, 0.6], [-2.6, 4.2], [-5.4, 6.8]]],
  [0.9, [[0.4, 0.6], [-4.6, -2.2], [-8.6, -6.4], [-11.6, -9.6]]],
  [0.9, [[0.4, 0.6], [3.2, 5], [6.4, 10.4], [8.4, 14]]],
  [1.3, [[0.4, 0.6], [-9, 2.6], [-17, 4.6], [-25, 2]]],
  ...PASSES.map((a) => [1.4, [polar(a + 0.1, 20), polar(a, 26), polar(a, 34)]]),
];
/** Paved ways in the park. */
export const PAVED = [
  [2.8, round(0, 0, 44.8)],
  [5, [[0, 40], [0, 56], [0, 74]]],
  [6, [[-41, 0], [-52, 0], [-72, 0]]],
  [4, [[-52, -13], [-52, 13]]],
  [4, [[-66.5, -14], [-66.5, 14]]],
  [5, [[0, -42], [0, -55]]],
  [2.4, round(0, -63.5, 7)],
  ...[0.75, 0.25, -0.75].map((q) => [4, [polar(q * Math.PI, 43), polar(q * Math.PI, 50)]]),
  [2.6, round(LAGOON.x, LAGOON.z, 13.4)],
];

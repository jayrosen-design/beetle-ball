// Level 1, Petal Patch Farm: the shape of the land, what the ground is made of, and where everything lies.
// Metres. x runs east, z runs south, the barn stands on its hill in the north. Every run gets its own seed.
import {
  TAU, clamp, lerp, random, smooth,
} from './util.js';

export const HALF = 80; // the land is a square of 160 m; the hills around it are scenery
export const EDGE = 71; // how far from the middle the ball can go
export const POND = { x: -38, z: 31, r: 11.5, level: -0.32 };
const BARN = { x: 0, z: -57 };
const MILL = { x: 47, z: -47 };

const near = (x, z, p) => Math.hypot(x - p.x, z - p.z);
const wave = (x, z) => { // rolling ground that never sinks to the level of the pond
  const w = Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.09 - 0.4) * 0.6 + Math.sin(x * 0.043 - z * 0.061) * 1.1 + 0.5;
  return (w + Math.sqrt(w * w + 0.3)) / 2;
};

export function shape(x, z) {
  const r = Math.hypot(x, z);
  let h = wave(x, z) * 0.8 * smooth(17, 34, r);
  const mix = (target, k) => { h = lerp(h, target, k); };
  mix(3.6, 1 - smooth(13, 27, Math.hypot((x - BARN.x) * 0.8, z - BARN.z)));
  mix(4.6, 1 - smooth(6, 19, near(x, z, MILL)));
  mix(1.6, 1 - smooth(7, 15, near(x, z, { x: 30, z: -41 })));
  mix(0, 1 - smooth(10, 16, near(x, z, { x: 24, z: -18 })));
  mix(0.1, 1 - smooth(5, 12, near(x, z, { x: -14, z: 45 })));
  const p = near(x, z, POND);
  mix(0, 1 - smooth(POND.r + 1, POND.r + 8, p));
  h -= 1.15 * (1 - smooth(POND.r - 5, POND.r + 0.6, p));
  h += 9 * smooth(EDGE - 5, EDGE + 36, r) + 2.4 * smooth(EDGE - 1, EDGE + 8, r) * (0.6 + 0.4 * Math.sin(Math.atan2(x, z) * 9));
  return h;
}

/** Half of all runs are mirrored east to west. */
export const sideOf = (seed) => (random(seed * 31)() < 0.5 ? 1 : -1);

/** The land as a grid; everything that asks for a height gets the same answer as the drawn surface. */
export class Land {
  constructor(side) {
    this.cell = 1.25;
    this.half = 125;
    this.n = Math.round((this.half * 2) / this.cell) + 1;
    this.h = new Float32Array(this.n * this.n);
    for (let j = 0; j < this.n; j += 1) for (let i = 0; i < this.n; i += 1) this.h[j * this.n + i] = shape((i * this.cell - this.half) * side, j * this.cell - this.half);
  }

  height(x, z) {
    const u = clamp((x + this.half) / this.cell, 0, this.n - 1.001);
    const v = clamp((z + this.half) / this.cell, 0, this.n - 1.001);
    const i = Math.floor(u);
    const j = Math.floor(v);
    const [fu, fv] = [u - i, v - j];
    const o = j * this.n + i;
    const { h, n } = this;
    // same two triangles as the mesh
    if (fu + fv < 1) return h[o] + (h[o + 1] - h[o]) * fu + (h[o + n] - h[o]) * fv;
    return h[o + n + 1] + (h[o + n] - h[o + n + 1]) * (1 - fu) + (h[o + 1] - h[o + n + 1]) * (1 - fv);
  }

  normal(x, z, out) {
    const e = this.cell * 0.5;
    const n = out;
    n[0] = this.height(x - e, z) - this.height(x + e, z);
    n[1] = 2 * e;
    n[2] = this.height(x, z - e) - this.height(x, z + e);
    const l = Math.hypot(n[0], n[1], n[2]);
    n[0] /= l; n[1] /= l; n[2] /= l;
    return n;
  }
}

// ---- what the ground is made of: red = gravel, green = bare soil, blue = tall meadow ----

const PATHS = [ // [width, points]
  [1.5, [[0, -13.5], [0.6, -20], [-1, -28], [0, -38], [0, -51]]],
  [1.3, [[0, 13], [1, 18], [-1, 25]]],
  [2.6, [[-66, 23], [-44, 16], [-24, 22], [0, 25.5], [22, 25], [44, 19], [68, 24]]],
  [1.2, [[13.5, 0], [19, -3], [26, -5], [36, -3]]],
  [1.2, [[-13.5, 0], [-20, 1], [-30, -4]]],
  [1.2, [[24, -5], [24, -12], [23, -26], [28, -36], [38, -44], [46, -42]]],
  [1.1, [[-1, 27], [-6, 34], [-13, 41]]],
  [0.8, [[-11, 5], [-5, 5.2], [0, 4.4], [5, 5], [11, 5]]],
];
const SOILS = [ // [x, z, radius x, radius z, strength]
  [0, -36, 17, 8, 0.95], [-17, -34, 7, 6, 1], [24, -18, 9, 8, 0.85], [40, 36, 15, 12, 0.95], [8.6, 0, 4.4, 5.6, 0.6], [0, 0, 3.6, 2.8, 0.55], [-9, 5, 2.4, 2.4, 0.5], [-14, 45, 5, 5, 0.6], [0, -51, 7, 4, 0.7], [30, -40, 6, 5, 0.4],
];
const MEADOWS = [[-56, 6, 13, 26], [58, 8, 12, 20], [22, 52, 20, 13], [-28, 56, 22, 11], [-30, -58, 14, 11], [24, -60, 10, 10], [-24, 12, 7, 7], [62, -24, 10, 14]];

export function paintGround(size, side, decks) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  const s = size / (HALF * 2);
  const at = (v) => (v + HALF) * s;
  g.fillStyle = '#000';
  g.fillRect(0, 0, size, size);
  g.globalCompositeOperation = 'lighter';
  g.save();
  if (side < 0) { g.translate(size, 0); g.scale(-1, 1); }
  const blob = (x, z, rx, rz, colour, k) => {
    g.save();
    g.translate(at(x), at(z));
    g.scale(rx * s, rz * s);
    const q = g.createRadialGradient(0, 0, 0, 0, 0, 1.15);
    q.addColorStop(0, `rgba(${colour},${k})`);
    q.addColorStop(0.72, `rgba(${colour},${k})`);
    q.addColorStop(1, `rgba(${colour},0)`);
    g.fillStyle = q;
    g.fillRect(-1.2, -1.2, 2.4, 2.4);
    g.restore();
  };
  MEADOWS.forEach(([x, z, a, b]) => blob(x, z, a, b, '0,0,255', 0.95));
  SOILS.forEach(([x, z, a, b, k]) => blob(x, z, a, b, '0,255,0', k));
  blob(POND.x, POND.z, POND.r + 2.4, POND.r + 2.4, '0,255,0', 1);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  PATHS.forEach(([w, pts]) => {
    [[1.5, 0.35], [1.15, 0.5], [0.8, 0.8]].forEach(([k, a]) => {
      g.strokeStyle = `rgba(255,0,0,${a})`;
      g.lineWidth = w * k * s;
      g.beginPath();
      g.moveTo(at(pts[0][0]), at(pts[0][1]));
      for (let i = 1; i < pts.length - 1; i += 1) g.quadraticCurveTo(at(pts[i][0]), at(pts[i][1]), at((pts[i][0] + pts[i + 1][0]) / 2), at((pts[i][1] + pts[i + 1][1]) / 2));
      g.lineTo(at(pts.at(-1)[0]), at(pts.at(-1)[1]));
      g.stroke();
    });
  });
  g.restore();
  // no grass grows under a bed or a blanket
  g.fillStyle = 'rgb(0,255,0)';
  decks.forEach(({ x, z, rot, w, d }) => {
    g.save();
    g.translate(at(x), at(z));
    g.rotate(-rot);
    g.fillRect((-w / 2) * s, (-d / 2) * s, w * s, d * s);
    g.restore();
  });
  return canvas;
}

// ---- where everything lies ----

/** Three places to begin, each with its own crumbs and its own way out. */
const STARTS = [
  { name: 'the flower bed', x: 1.65, z: 1.15, face: 0 },
  { name: 'the vegetable patch', x: 8.6, z: 0.15, face: 0 },
  { name: 'the picnic', x: -8.2, z: 0.6, face: 0.5 },
];

export function plan(kinds, land, seed) {
  const R = random(seed);
  const byId = Object.fromEntries(kinds.map((k, i) => [k.id, i]));
  const flip = sideOf(seed);
  const out = [];
  const grid = new Map(); // rough spacing between things
  const key = (x, z) => `${Math.round(x / 4)},${Math.round(z / 4)}`;
  const start = { ...STARTS[Math.floor(R() * STARTS.length)] };

  const free = (x, z, r, own) => {
    const reach = Math.ceil((r + 4) / 4);
    for (let i = -reach; i <= reach; i += 1) {
      for (let j = -reach; j <= reach; j += 1) {
        const list = grid.get(key(x + i * 4, z + j * 4));
        if (list && list.some((o) => o.deck !== own && Math.hypot(o.x - x, o.z - z) < (o.r + r) * 0.9)) return false;
      }
    }
    return true;
  };

  /** Puts one thing down. y is above the ground or above the thing it lies on. */
  const put = (id, x, z, o = {}) => {
    const kind = byId[id];
    if (kind === undefined) throw new Error(`no item called ${id}`);
    const k = kinds[kind];
    const scale = (o.scale ?? 1) * (o.fixed ? 1 : R.range(0.92, 1.1));
    const trunk = k.parts.length === 2 && k.parts[0][5] === -1 ? Math.max(k.parts[0][3] * 3, k.flat * 0.45) : k.flat;
    const it = { kind, x, z, y: o.y ?? 0, rot: o.rot ?? R() * TAU, scale, tint: o.tint ?? null, on: o.on ?? 0, pitch: o.pitch ?? 0 };
    out.push(it);
    const cell = key(x, z);
    if (!grid.has(cell)) grid.set(cell, []);
    grid.get(cell).push({ x, z, r: o.r ?? trunk * scale, deck: o.isDeck ? 'deck' : null });
    return it;
  };

  const tryPut = (id, x, z, o = {}) => {
    const k = kinds[byId[id]];
    const trunk = k.parts.length === 2 && k.parts[0][5] === -1 ? Math.max(k.parts[0][3] * 3, k.flat * 0.45) : k.flat;
    if (Math.hypot(x - start.x, z - start.z) < k.flat + 0.09 && !o.near) return false;
    if (Math.hypot(x, z) > EDGE - 1 || !free(x, z, (o.r ?? trunk) * (o.space ?? 1), 'deck')) return false;
    put(id, x, z, o);
    return true;
  };

  /** Drops n things picked from ids inside an ellipse (or a box) without overlaps. */
  const scatter = (ids, n, [x, z, rx, rz = rx], o = {}) => {
    for (let i = 0; i < n; i += 1) {
      const id = Array.isArray(ids) ? R.pick(ids) : ids;
      for (let t = 0; t < 12; t += 1) {
        const a = R() * TAU;
        const r = o.even === false ? R() : Math.sqrt(R());
        const [px, pz] = o.box ? [x + R.range(-rx, rx), z + R.range(-rz, rz)] : [x + Math.sin(a) * r * rx, z + Math.cos(a) * r * rz];
        if (tryPut(id, px, pz, o)) break;
      }
    }
  };

  /** A winding line of the same small things: something to follow. */
  const trail = (id, n, x, z, heading, o = {}) => {
    const step = kinds[byId[id]].need * (o.gap ?? 2.6);
    let [px, pz, a] = [x, z, heading];
    const bend = R.range(-0.24, 0.24);
    for (let i = 0; i < n; i += 1) {
      tryPut(id, px, pz, { space: 0.5, ...o });
      a += bend + R.range(-0.12, 0.12);
      px += Math.sin(a) * step;
      pz += Math.cos(a) * step;
    }
  };

  const fence = (id, x0, z0, x1, z1, step, gaps = []) => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step));
    for (let i = 0; i < n; i += 1) if (!gaps.includes(i)) { const t = (i + 0.5) / n; put(id, lerp(x0, x1, t), lerp(z0, z1, t), { fixed: true, rot: Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2, r: 0.3 }); }
  };

  const CRUMBS = ['pumpkin_seed', 'sunflower_seed', 'sunflower_seed', 'pebble', 'button', 'coin', 'marble', 'petal', 'petal', 'blueberry', 'ladybug', 'ladybug', 'bottle_cap', 'popcorn', 'gumdrop', 'dice', 'velvet_ant'];
  const BITS = ['acorn', 'acorn', 'clover', 'clover', 'peanut', 'mushroom', 'leaf', 'strawberry', 'cherry', 'clothespin', 'key', 'click_beetle', 'wolf_snail', 'honey_bee', 'bumble_bee', 'firefly'];
  const HANDFULS = ['golf_ball', 'pea_pod', 'feather', 'crayon', 'cookie', 'egg', 'yo_yo', 'toy_car', 'radish', 'grasshopper', 'hercules_beetle', 'lemon', 'tree_snail', 'buckeye', 'sulphur', 'fritillary'];
  const HANDS = ['tennis_ball', 'tomato', 'plant_label', 'seed_packet', 'baseball', 'jam_jar', 'apple', 'apple', 'cupcake', 'donut', 'spoon', 'treefrog', 'mantis', 'monarch', 'swallowtail', 'zebra_longwing', 'dragonfly', 'toad', 'hummingbird'];
  const FLOWERS = ['daisy', 'daisy', 'tulip', 'tulip', 'pansy', 'pansy', 'marigold', 'marigold', 'poppy', 'rose', 'bluebell', 'lavender'];
  const BIRDS = ['robin', 'cardinal', 'bluebird', 'goldfinch', 'blue_jay', 'dove', 'pigeon', 'squirrel', 'rabbit', 'rabbit', 'crow'];
  const HUES = [[1, 1, 1], [1.12, 0.86, 0.7], [0.92, 0.82, 1.2], [1.1, 1.02, 0.7], [1.05, 0.75, 0.92]];
  const hue = () => R.pick(HUES);

  /** Plenty of crumbs around the place where a run begins, with trails leading away. */
  const nest = (x, z, o) => {
    scatter(CRUMBS, 60, [x, z, 0.62], { ...o, space: 1.2 });
    scatter(BITS, 22, [x, z, 0.85], { ...o, space: 1.1 });
    const a = R() * TAU;
    R.shuffle(['sunflower_seed', 'ladybug', 'petal', 'button', 'gumdrop', 'blueberry', 'popcorn']).slice(0, 5).forEach((id, i) => trail(id, 9, x + Math.sin(a + i * 1.26) * 0.16, z + Math.cos(a + i * 1.26) * 0.16, a + i * 1.26, o));
    R.shuffle(['acorn', 'clover', 'strawberry', 'cherry', 'mushroom', 'peanut']).slice(0, 4).forEach((id, i) => trail(id, 6, x + Math.sin(a + i * 1.6) * 0.42, z + Math.cos(a + i * 1.6) * 0.42, a + i * 1.6 + 0.6, o));
  };

  // -- the garden inside the picket fence --
  const G = 13.4;
  fence('picket_fence', -G, -G + 1, G, -G + 1, 1.86, [6, 7]);
  fence('picket_fence', -G, G - 1, G, G - 1, 1.86, [6, 7]);
  fence('picket_fence', -G, -G + 1, -G, G - 1, 1.86, [6, 7]);
  fence('picket_fence', G, -G + 1, G, G - 1, 1.86, [6, 7]);

  // flower beds in the middle, with planks leading off
  [[-1.65, -1.15], [1.65, -1.15], [-1.65, 1.15], [1.65, 1.15]].forEach(([x, z]) => {
    put('flower_bed', x, z, { fixed: true, rot: 0, isDeck: true, r: 0.01, y: -0.052 }); // sunk: a low rim around bare soil
    for (let i = 0; i < 13; i += 1) {
      const [px, pz] = [x + R.range(-1.3, 1.3), z + R.range(-0.8, 0.8)];
      if (Math.hypot(px - start.x, pz - start.z) > 0.3) tryPut(R.pick(FLOWERS), px, pz, { tint: hue(), on: 1, space: 0.8 });
    }
    const first = Math.hypot(x - start.x, z - start.z) < 0.5;
    if (first) nest(x, z, { on: 1 });
    scatter(CRUMBS, first ? 40 : 34, [x, z, 1.35, 0.85], { box: true, on: 1, space: 1.6 });
    scatter(BITS, first ? 34 : 14, [x, z, 1.3, 0.8], { box: true, on: 1 });
    scatter(HANDFULS, first ? 16 : 6, [x, z, 1.3, 0.8], { box: true, on: 1 });
  });
  
put('garden_gnome', 0, 0, { rot: R.range(-0.6, 0.6), r: 0.1 });

  // the way up from crumbs: dense around the start, thinner with distance
  const SMALL = ['toadstool', 'corn_cob', 'garden_glove', 'eggplant', 'carrot', 'flower_pot', 'cabbage', 'trowel', 'hand_fork', 'frisbee', 'pie', 'storybook', 'birdhouse', 'soda_can', 'rubber_duck', 'teacup', 'sandwich', 'twine', 'honey_jar', 'chick', 'chick', 'mouse', 'mole', 'leopard_frog', 'box_turtle', 'goldfinch', 'bluebird', 'robin', 'squirrel', 'pansy', 'marigold', 'daisy'];
  const MIDDLE = ['soccer_ball', 'basketball', 'rain_boot', 'lantern', 'teapot', 'bucket', 'watering_can', 'pumpkin', 'watermelon', 'straw_hat', 'garden_gnome', 'pinwheel', 'potted_geranium', 'picnic_basket', 'wooden_crate', 'garden_hose', 'rose', 'tulip', 'poppy', 'lavender', 'bluebell', 'rabbit', 'pigeon', 'blue_jay', 'cat', 'hen', 'skunk', 'armadillo', 'lawn_flamingo'];
  scatter([...BITS, ...BITS, ...CRUMBS], 70, [start.x, start.z, 1.7], { space: 1.1 });
  scatter([...HANDFULS, ...BITS], 120, [start.x, start.z, 2.5], { space: 1.1 });
  scatter([...HANDS, ...HANDFULS], 170, [start.x, start.z, 4.4], { space: 1.1 });
  scatter([...HANDS, ...SMALL], 200, [start.x * 0.6, start.z * 0.6, 7.6]);
  scatter(SMALL, 210, [0, 0, 11.6], { tint: hue() });
  scatter(MIDDLE, 130, [0, 0, 12.4]);
  scatter(MIDDLE, 190, [0, 0, 25]);

  // the lawn between
  for (let i = 0; i < 12; i += 1) { const a = R() * TAU; const r = R.range(2.6, 9); trail(R.pick(['acorn', 'strawberry', 'clover', 'cookie', 'egg', 'golf_ball', 'lemon', 'toy_car', 'mushroom', 'tomato', 'apple', 'donut']), 8, Math.sin(a) * r, Math.cos(a) * r, R() * TAU); }
  scatter(CRUMBS, 90, [0, 0, 5.6], { space: 2 });
  scatter(BITS, 70, [0, 0, 7.5], { space: 1.6 });
  scatter(HANDFULS, 46, [0, 0, 8.5], { space: 1.4 });
  scatter(HANDS, 44, [0, 0, 11]);

  // stepping stones
  for (let i = 0; i < 9; i += 1) put('stepping_stone', Math.sin(i * 1.7) * 0.25, -4.2 - i * 1.02, { r: 0.05, scale: R.range(0.85, 1.1) });
  for (let i = 0; i < 8; i += 1) put('stepping_stone', Math.sin(i * 2.1) * 0.25, 4.4 + i * 1.02, { r: 0.05, scale: R.range(0.85, 1.1) });

  // vegetable patch
  [[6.9, -3.6], [6.9, 0.2], [6.9, 3.6], [10.3, -3.6], [10.3, 0.2], [10.3, 3.6]].forEach(([x, z], i) => {
    put('raised_bed', x, z, { fixed: true, rot: Math.PI / 2, isDeck: true, r: 0.65 });
    const crop = [['radish', 'plant_label'], ['strawberry', 'strawberry', 'mushroom'], ['carrot'], ['tomato', 'pea_pod'], ['cabbage'], ['eggplant', 'corn_cob']][(i + Math.floor(R() * 3)) % 6];
    for (let k = 0; k < 8; k += 1) put(R.pick(crop), x + R.range(-0.42, 0.42), z + R.range(-0.85, 0.85), { on: 1, r: 0.01 });
    for (let k = 0; k < 6; k += 1) put(R.pick([...CRUMBS, ...BITS]), x + R.range(-0.45, 0.45), z + R.range(-0.9, 0.9), { on: 1, r: 0.01 });
  });
  [[8.02, -2.4, 1], [9.18, 1.3, -1], [8.02, 4.6, 1]].forEach(([x, z, s]) => put('plank', x + s * 0.1, z, { fixed: true, scale: 0.86, rot: (-s * Math.PI) / 2, pitch: -0.33, y: 0.18, r: 0.1 })); // ramps up to the beds
  if (start.x === 8.6) nest(8.6, 0.15, {});
  scatter(CRUMBS, 95, [8.6, 0, 0.75, 4.8], { box: true, space: 1.5 });
  scatter(BITS, 34, [8.6, 0, 0.9, 5.2], { box: true, space: 1.2 });
  scatter(HANDFULS, 26, [8.6, 0, 3.6, 5.6], { box: true });
  scatter(['tomato', 'carrot', 'radish', 'seed_packet', 'plant_label', 'hand_fork', 'garden_glove', 'cabbage', 'corn_cob', 'eggplant'], 26, [8.6, 0, 3.9, 5.8], { box: true });

  // picnic
  const P = { x: -8.2, z: 0.6 };
  put('picnic_blanket', P.x, P.z, { fixed: true, rot: 0.3, isDeck: true, r: 0.01 });
  if (start.x === P.x) nest(P.x, P.z, { on: 1 });
  scatter(['popcorn', 'popcorn', 'gumdrop', 'blueberry', 'peanut', 'pumpkin_seed', 'sunflower_seed', 'bottle_cap', 'ladybug', 'velvet_ant', 'button', 'marble'], 90, [P.x, P.z, 1.25], { on: 1, space: 1.6 });
  scatter(['cherry', 'strawberry', 'cookie', 'acorn', 'clothespin', 'key'], 22, [P.x, P.z, 1.4], { on: 1 });
  scatter(['cupcake', 'cupcake', 'donut', 'donut', 'teacup', 'spoon', 'jam_jar', 'soda_can', 'sandwich', 'apple', 'egg', 'lemon', 'cookie'], 22, [P.x, P.z, 1.6], { on: 1, space: 1.1 });
  scatter(['pie', 'teapot', 'honey_jar', 'storybook', 'watermelon'], 4, [P.x, P.z, 1.7], { on: 1 });
  put('garden_umbrella', P.x + 1.5, P.z - 1.4, {});
  scatter(['picnic_basket', 'cooler', 'banjo', 'straw_hat', 'frisbee', 'basketball', 'soda_can', 'soda_can'], 9, [P.x, P.z, 2.6], {});
  put('oak_tree', -10.6, 5.6, { fixed: true, scale: 0.92 });
  put('tire_swing', -8.2, 5.4, { rot: 0.4 });
  put('garden_chair', -11, -2.4, { rot: 1.2 });
  put('garden_chair', -10.6, -0.2, { rot: 1.7 });

  // toy corner
  const T = { x: R.pick([-4.4, 4.2]), z: 8.6 };
  scatter(['marble', 'dice', 'gumdrop', 'button'], 26, [T.x, T.z, 2.2], { space: 1.4 });
  scatter(['toy_car', 'crayon', 'crayon', 'yo_yo', 'rubber_duck', 'rubber_duck', 'tennis_ball', 'baseball', 'golf_ball', 'twine', 'toy_car'], 30, [T.x, T.z, 2.6]);
  scatter(['soccer_ball', 'basketball', 'frisbee', 'storybook', 'pinwheel', 'straw_hat'], 8, [T.x, T.z, 3]);

  // potting corner by the greenhouse
  scatter(['flower_pot', 'flower_pot', 'potted_geranium', 'trowel', 'hand_fork', 'garden_glove', 'seed_packet', 'twine', 'watering_can', 'bucket', 'rain_boot', 'rain_boot'], 30, [-7.4, -8.6, 4, 2.4], { box: true });
  scatter(['shovel', 'rake', 'garden_hose', 'wheelbarrow', 'potted_geranium'], 6, [-6.8, -9, 4.4, 2.2], { box: true });
  put('greenhouse', -18.6, -8.5, { fixed: true, rot: Math.PI / 2 });

  // borders and ornaments
  scatter(FLOWERS, 60, [0, -10.6, 12, 1.3], { box: true, tint: hue() });
  scatter(FLOWERS, 46, [0, 10.9, 12, 1.0], { box: true, tint: hue() });
  scatter(['garden_gnome', 'lawn_flamingo', 'lawn_flamingo', 'lantern', 'birdhouse', 'toadstool', 'toadstool', 'pinwheel', 'potted_geranium'], 24, [0, 0, 12.2], {});
  put('birdbath', R.pick([-3.6, 3.8]), -6.4, {});
  put('bench', 4.6, 6.7, { fixed: true, rot: Math.PI });
  [[-12.2, -11.2], [12.2, -11.2], [12.2, 11.2]].forEach(([x, z]) => put('topiary', x, z, {}));
  scatter(BIRDS, 14, [0, 0, 12.2]);
  scatter(['chick', 'mouse', 'mole', 'anole', 'box_turtle', 'leopard_frog', 'toad'], 14, [0, 0, 12]);
  scatter(['cat', 'dog'], 2, [0, 0, 11.5]);

  // -- around the garden --
  [['tennis_ball', 8, 4, 12], ['apple', 9, -6, -12], ['egg', 12, 14, -8], ['flower_pot', 7, -13, -5], ['carrot', 8, 13, 5], ['toadstool', 8, -15, 9], ['corn_cob', 9, 18, 10], ['soccer_ball', 6, 8, 16], ['pumpkin', 7, 20, 18], ['hen', 5, 16, -14], ['hay_bale', 7, 5, -29], ['barrel', 6, -9, -30], ['apple_basket', 6, 30, -4], ['round_bale', 6, -30, 3], ['pumpkin', 9, 28, 27], ['sheep', 5, -32, -20], ['milk_can', 7, -3, -24], ['bench', 4, -6, 20]].forEach(([id, n, x, z]) => trail(id, n, x, z, Math.atan2(x, z) + R.range(-0.5, 0.5), { gap: 2.4 }));
  scatter('hedge', 7, [0, 0, 20], { even: false, space: 1.4 });
  scatter([...FLOWERS, 'toadstool'], 70, [0, 0, 26], { tint: hue() });
  scatter([...HANDS, 'soda_can', 'corn_cob', 'carrot', 'flower_pot', 'soccer_ball', 'basketball'], 60, [0, 0, 24]);
  scatter(BIRDS, 22, [0, 0, 30]);

  // chicken yard
  const C = { x: 24, z: -18 };
  put('chicken_coop', C.x, C.z - 3.4, { fixed: true, rot: -0.3 });
  scatter('hen', 11, [C.x, C.z, 6.8]);
  scatter('rooster', 2, [C.x, C.z, 5]);
  scatter('chick', 12, [C.x, C.z, 6]);
  scatter('egg', 14, [C.x, C.z, 5]);
  scatter(['feed_sack', 'feed_sack', 'apple_basket', 'bucket', 'wooden_crate', 'milk_can', 'hay_bale'], 10, [C.x, C.z, 7.2]);
  put('egg_sign', C.x - 4, C.z + 6.4, { rot: 0.3 });
  fence('rail_fence', C.x - 8, C.z + 7.4, C.x + 8, C.z + 7.4, 2.55, [2, 3]);
  fence('rail_fence', C.x + 8, C.z - 7, C.x + 8, C.z + 7.4, 2.55);
  scatter('turkey', 4, [C.x + 4, C.z - 12, 5]);

  // farmyard
  put('tractor', 8.6, -34, { fixed: true, rot: R.range(-0.8, 0.8) });
  put('hay_wagon', -7.6, -38, { fixed: true, rot: 1.2 + R.range(-0.3, 0.3) });
  put('trough', -13.4, -30.6, { rot: 0.1 });
  scatter(['barrel', 'barrel', 'milk_can', 'milk_can', 'wooden_crate', 'feed_sack', 'bucket', 'hay_bale', 'hay_bale'], 24, [0, -36, 15, 7.5]);
  scatter(['pitchfork', 'shovel', 'wheelbarrow', 'rain_boot', 'lantern', 'apple_basket'], 12, [0, -36, 15, 7]);
  scatter('pig', 5, [-17, -34, 5.4]);
  scatter('piglet', 7, [-17, -34, 5.4]);
  fence('rail_fence', -23.4, -40, -23.4, -28, 2.55);
  fence('rail_fence', -23.4, -28, -11, -28, 2.55, [1, 2]);
  scatter('goat', 5, [4, -38, 11, 7]);
  scatter(['dog', 'cat', 'cat'], 5, [0, -36, 13, 7]);
  scatter(['hen', 'mouse', 'crow', 'pigeon', 'pigeon'], 12, [0, -36, 15, 8]);

  // the barn on its hill
  put('barn', BARN.x, BARN.z, { fixed: true, rot: 0 });
  put('silo', 8.4, -59, { fixed: true, rot: 0 });
  put('silo', 12.2, -57.4, { fixed: true, rot: 0, scale: 0.82 });
  put('water_tower', -11.6, -54.5, { fixed: true, rot: 0.2 });
  scatter(['round_bale', 'hay_bale', 'hay_bale'], 14, [0, -47.5, 13, 3.4]);
  put('windmill', MILL.x, MILL.z, { fixed: true, rot: -0.7 });
  scatter(['sunflower', 'sunflower', 'lavender', 'poppy'], 26, [MILL.x, MILL.z, 9], { tint: null });
  put('farmhouse', 30, -41.5, { fixed: true, rot: -0.25 });
  put('doghouse', 23.8, -36.6, { rot: 0.5 });
  scatter('dog', 2, [24, -34.5, 2.4]);
  put('well', 18.4, -30.5, {});
  put('outhouse', 38.6, -36, { rot: -0.5 });
  scatter(['bicycle', 'garden_chair', 'potted_geranium', 'potted_geranium', 'grill', 'mailbox', 'garden_hose', 'tire_swing', 'rain_boot'], 12, [30, -33, 8, 3.6]);

  // pasture
  const W = { x: -45, z: -10 };
  scatter('cow', 9, [W.x, W.z, 17, 19]);
  scatter('calf', 5, [W.x, W.z, 15, 17]);
  scatter('sheep', 9, [W.x + 5, W.z - 8, 15, 14]);
  scatter('lamb', 6, [W.x + 5, W.z - 8, 14, 13]);
  scatter('horse', 5, [W.x - 2, W.z - 16, 14, 12]);
  scatter('round_bale', 11, [W.x, W.z, 18, 20]);
  scatter('trough', 2, [W.x, W.z, 10]);
  fence('rail_fence', -27, -26, -27, 10, 2.55, [4, 5, 10, 11]);
  fence('rail_fence', -60, 12, -27, 12, 2.55, [3, 4, 9]);
  scatter(['crow', 'rabbit', 'garter_snake', 'egret'], 16, [W.x, W.z, 20]);

  // orchard
  const fruit = R.shuffle(['apple_tree', 'apple_tree', 'orange_tree', 'blossom_tree']);
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 5; j += 1) put(fruit[i], 36 + i * 7.2 + R.range(-0.5, 0.5), -21 + j * 6.8 + R.range(-0.5, 0.5), { scale: R.range(0.85, 1.12) });
  scatter(['apple', 'apple', 'apple', 'lemon'], 26, [47, -7, 13, 15], { box: true });
  scatter(['apple_basket', 'apple_basket', 'wooden_crate', 'beehive', 'beehive', 'wheelbarrow', 'picnic_basket'], 18, [47, -7, 13, 15], { box: true, space: 1.2 });
  scatter(['deer', 'rabbit', 'squirrel', 'robin', 'fox', 'skunk'], 14, [48, -7, 14, 16]);

  // corn and pumpkins
  for (let i = 0; i < 12; i += 1) for (let j = 0; j < 8; j += 1) if (R.chance(0.86) && Math.abs(i - 5.5 + (j - 4) * 0.6) > 1) put('corn_stalk', 33 + i * 1.35 + R.range(-0.15, 0.15), 27 + j * 1.5 + R.range(-0.15, 0.15), {});
  scatter('scarecrow', 3, [40, 35, 9, 8]);
  scatter('pumpkin', 26, [40, 42.5, 10, 4], { scale: R.range(0.9, 1.35), space: 1.2 });
  scatter('watermelon', 14, [31, 44, 6, 4]);
  scatter(['corn_cob', 'corn_cob', 'eggplant', 'cabbage'], 24, [40, 37, 12, 9]);
  scatter(['crow', 'crow', 'raccoon', 'mouse', 'hay_bale', 'corn_snake'], 15, [40, 36, 13, 11]);

  // lane
  put('farm_stand', 6.4, 21.6, { fixed: true, rot: 0 });
  put('pickup', 14.6, 27.8, { fixed: true, rot: 1.45 });
  put('egg_sign', 3.2, 22.8, { rot: 0.1 });
  scatter(['mailbox', 'mailbox', 'bicycle', 'barrel', 'wooden_crate', 'apple_basket', 'pumpkin', 'pumpkin', 'melon'].filter((i) => byId[i] !== undefined), 18, [2, 23.5, 22, 4]);
  fence('rail_fence', 18, 21.5, 40, 16.5, 2.55, [3, 6]);

  // camp
  const K = { x: -14, z: 45 };
  put('tent', K.x - 2.6, K.z - 1.6, { rot: 0.9 });
  put('tent', K.x + 3.4, K.z - 2.2, { rot: -0.7 });
  put('picnic_table', K.x + 0.4, K.z + 3, { rot: 0.2 });
  put('picnic_table', K.x + 9, K.z + 1, {});
  scatter(['grill', 'cooler', 'lantern', 'lantern', 'banjo', 'garden_chair', 'garden_chair', 'soda_can', 'soda_can', 'picnic_basket', 'rain_boot', 'storybook', 'frisbee', 'bicycle'], 24, [K.x, K.z, 7]);
  scatter(['raccoon', 'raccoon', 'opossum', 'owl', 'deer', 'skunk', 'armadillo'], 9, [K.x, K.z, 12]);

  // pond
  const pondPut = (ids, n, r0, r1, o) => { for (let i = 0; i < n; i += 1) { const a = R() * TAU; const r = R.range(r0, r1); tryPut(R.pick(ids), POND.x + Math.sin(a) * r, POND.z + Math.cos(a) * r, o); } };
  pondPut(['lily_pad'], 22, 1, 9.6, {});
  pondPut(['mallard', 'mallard', 'muscovy', 'rubber_duck'], 14, 0, 9.5, {});
  pondPut(['cattail', 'cattail', 'pickerelweed'], 30, 10, 12, {});
  pondPut(['egret', 'crane', 'leopard_frog', 'treefrog', 'box_turtle', 'dragonfly', 'iris', 'pitcher_plant'], 34, 11.5, 15.5, {});
  put('canoe', POND.x + 4, POND.z - 3.4, { rot: 0.9 });
  put('bridge', POND.x + 13.4, POND.z - 7, { rot: 0.6 });

  // wild edges
  MEADOWS.forEach(([x, z, a, b]) => {
    const n = Math.round((a * b) / 16);
    scatter(['beach_sunflower', 'thistle', 'muhly', 'iris', 'pine_lily', 'fern', 'poppy', 'daisy', 'lavender'], n, [x, z, a, b]);
    scatter(['beautyberry', 'palmetto', 'prickly_pear', 'sunflower', 'muhly'], Math.round(n * 0.5), [x, z, a, b]);
    scatter(['rabbit', 'fox', 'armadillo', 'skunk', 'turkey', 'garter_snake', 'deer', 'monarch', 'box_turtle'], Math.round(n * 0.4), [x, z, a, b]);
    scatter(['round_bale', 'hedge', 'corn_stalk'], Math.round(n * 0.14), [x, z, a, b]);
  });

  // small scenes in the open places: other ones, elsewhere, in every run
  const ring = (id, n, x, z, r, o = {}) => { for (let i = 0; i < n; i += 1) { const a = (i / n) * TAU + (o.turn ?? 0); tryPut(id, x + Math.sin(a) * r, z + Math.cos(a) * r, { rot: a + (o.out ? 0 : Math.PI), space: 0.5, ...o }); } };
  const row = (id, n, x, z, dx, dz, o = {}) => { for (let i = 0; i < n; i += 1) tryPut(id, x + (i - (n - 1) / 2) * dx, z + (i - (n - 1) / 2) * dz, { space: 0.5, ...o }); };
  const SCENES = {
    gnomes: (x, z) => { ring('garden_gnome', 9, x, z, 1.5); put('lantern', x, z); ring('toadstool', 14, x, z, 2.4); scatter(['coin', 'marble', 'acorn'], 20, [x, z, 1.2]); },
    fairyRing: (x, z) => { ring('toadstool', 22, x, z, 2.1); ring('mushroom', 26, x, z, 1.5); scatter(['firefly', 'monarch', 'zebra_longwing'], 9, [x, z, 1.6]); put('honey_jar', x, z); },
    duckParade: (x, z) => { put('mallard', x, z - 2.4, { rot: Math.PI }); trail('rubber_duck', 14, x, z - 2, 0.2, { gap: 3.4 }); },
    hurdles: (x, z) => { row('picket_fence', 4, x, z, 0, 2.4, { fixed: true, rot: 0 }); row('sheep', 3, x, z + 1.2, 0, 2.4, { rot: Math.PI }); row('lamb', 3, x + 1.6, z + 1.2, 0, 2.4, { rot: Math.PI }); },
    teaParty: (x, z) => { put('picnic_table', x, z, { rot: 0.1 }); ring('garden_chair', 4, x, z, 2.2, { turn: 0.78 }); scatter(['teacup', 'teacup', 'teapot', 'cupcake', 'donut', 'pie', 'spoon'], 22, [x, z, 2.6]); scatter('cat', 3, [x, z, 3]); },
    band: (x, z) => { ring('barrel', 4, x, z, 1.4); scatter('banjo', 3, [x, z, 1.8]); ring('raccoon', 4, x, z, 2.2, { turn: 0.7 }); ring('hay_bale', 5, x, z, 3.8); },
    sportsDay: (x, z) => { row('soccer_ball', 7, x, z, 0.4, 0); row('basketball', 6, x, z + 0.7, 0.45, 0); row('tennis_ball', 9, x, z + 1.3, 0.2, 0); row('frisbee', 5, x, z - 0.8, 0.5, 0); row('bench', 2, x, z - 2.2, 2, 0, { rot: 0 }); },
    flamingos: (x, z) => { scatter('lawn_flamingo', 13, [x, z, 2.8], { space: 0.7 }); scatter('straw_hat', 3, [x, z, 2.6]); },
    pumpkinSpiral: (x, z) => { for (let i = 0; i < 17; i += 1) tryPut('pumpkin', x + Math.sin(i * 0.62) * (0.5 + i * 0.16), z + Math.cos(i * 0.62) * (0.5 + i * 0.16), { space: 0.6, scale: 0.8 + i * 0.04 }); put('crow', x, z); },
    scarecrows: (x, z) => { ring('scarecrow', 6, x, z, 1.9); scatter('crow', 7, [x, z, 3.2]); put('pumpkin', x, z); },
    bikeRace: (x, z) => { row('bicycle', 4, x, z, 1.1, 0.3, { rot: 0 }); row('soda_can', 6, x, z + 3, 0.6, 0); },
    hayMaze: (x, z) => { const o = { fixed: true, space: 0.3 }; [[0, -2.4, 0], [1.1, -2.4, 0], [-1.1, -2.4, 0], [2, -1.6, 1], [2, -0.5, 1], [2, 1.7, 1], [-2, -1.6, 1], [-2, -0.5, 1], [-2, 0.6, 1], [-2, 1.7, 1], [-1.1, 2.4, 0], [0, 2.4, 0], [1.1, 2.4, 0], [0.6, -0.8, 1], [0.6, 0.3, 1], [-0.7, 0.9, 1]].forEach(([a, b, t]) => tryPut('hay_bale', x + a, z + b, { ...o, rot: (t * Math.PI) / 2 })); scatter(['honey_jar', 'pie', 'teapot', 'coin', 'jam_jar'], 9, [x - 0.6, z, 0.9, 1.4], { box: true }); put('fox', x - 1.2, z - 1.4, { scale: 0.8 }); },
    bees: (x, z) => { ring('beehive', 5, x, z, 1.7); ring('sunflower', 11, x, z, 3); scatter(['honey_jar', 'bumble_bee', 'honey_bee'], 16, [x, z, 2.4]); },
    cowRing: (x, z) => { ring('cow', 5, x, z, 2.7); put('trough', x, z); },
    owls: (x, z) => { ring('owl', 7, x, z, 1.1); put('storybook', x, z); ring('lantern', 3, x, z, 1.8); },
    yardSale: (x, z) => { put('farm_stand', x, z, { fixed: true, rot: R.range(-0.4, 0.4) }); scatter(['teapot', 'lantern', 'birdhouse', 'garden_gnome', 'bicycle', 'rain_boot', 'banjo', 'storybook', 'basketball', 'picnic_basket', 'watering_can', 'pinwheel'], 22, [x, z + 2.4, 3, 1.4], { box: true }); },
  };
  const spots = R.shuffle([[21, 7], [-20, -17], [-21, 15], [9, 38], [12, -24], [56, -34], [-33, -45], [27, 9], [-3, 37], [-55, 40], [56, 46], [-9, -25], [22, 52], [-60, -20], [38, 12]]).slice(0, 10);
  R.shuffle(Object.keys(SCENES)).slice(0, spots.length).forEach((name, i) => SCENES[name](...spots[i]));

  // stepping stones in size between the hay bales and the trees
  scatter(['hay_wagon', 'tent', 'topiary', 'chicken_coop', 'canoe', 'hedge', 'blossom_tree', 'apple_tree', 'orange_tree'], 34, [0, 0, 62], { scale: 0.86 });
  [[-9, 24], [19, 30], [34, -28], [-24, -30], [26, 1]].forEach(([x, z]) => tryPut(R.pick(['pickup', 'tractor', 'hay_wagon']), x + R.range(-2, 2), z + R.range(-2, 2), { near: true }));

  // trees along the edge and a few in the open
  const TREES = ['pine', 'pine', 'magnolia', 'maple', 'maple', 'palm', 'poplar', 'oak_tree', 'oak'];
  for (let i = 0; i < 58; i += 1) {
    const a = (i / 58) * TAU + R.range(-0.04, 0.04);
    const r = R.range(57, EDGE - 2.5);
    tryPut(R.pick(TREES), Math.sin(a) * r, Math.cos(a) * r, { scale: R.range(0.8, 1.08) });
  }
  [[-20, -18], [19, 12], [-22, 21], [24, 38], [-30, -40], [12, 40], [16, -46], [-3, 58], [60, 30], [-62, -34]].forEach(([x, z]) => tryPut(R.pick(['maple', 'magnolia', 'palm', 'poplar', 'apple_tree', 'pine']), x + R.range(-2, 2), z + R.range(-2, 2), {}));

  // woods on the hills behind the farm: scenery, too far out to reach
  for (let i = 0; i < 150; i += 1) {
    const a = R() * TAU;
    const r = R.range(EDGE + 8, 116);
    put(R.pick(['pine', 'pine', 'maple', 'oak_tree', 'poplar', 'magnolia', 'oak']), Math.sin(a) * r, Math.cos(a) * r, { scale: R.range(0.8, 1.35) });
  }

  // mirror, then set everything on the ground
  out.forEach((o) => {
    const it = o;
    if (flip < 0 && it.kind !== byId.barn) { it.x = -it.x; it.rot = -it.rot; }
    it.y += land.height(it.x, it.z);
  });
  if (flip < 0) { start.x = -start.x; start.face = -start.face; }
  start.y = land.height(start.x, start.z);
  return { items: out, start, flip, seed };
}

/** How the day looks. */
export const MOODS = [
  { id: 'morning', name: 'Morning', sun: [-0.62, 0.5, 0.42], light: '#ffe2b8', power: 3.3, sky: ['#3f86cf', '#bfe0ee', '#ffe9c9'], fog: '#d3e6e8', ground: '#7d8c4c', ambient: 0.85, haze: 0.0052, clouds: 0.5 },
  { id: 'noon', name: 'Bright noon', sun: [0.36, 0.86, 0.36], light: '#fff6e2', power: 3.5, sky: ['#2476cf', '#8fcbf0', '#dcf1f7'], fog: '#c3e2ee', ground: '#7f9350', ambient: 0.95, haze: 0.0038, clouds: 0.42 },
  { id: 'golden', name: 'Golden hour', sun: [0.74, 0.3, -0.3], light: '#ffbe78', power: 3.9, sky: ['#4a76b8', '#f3c69a', '#ffd9a0'], fog: '#f0cfa8', ground: '#8f8648', ambient: 0.75, haze: 0.0062, clouds: 0.55 },
  { id: 'afterrain', name: 'After the rain', sun: [-0.4, 0.62, -0.5], light: '#fdf3df', power: 2.7, sky: ['#5b8fb8', '#b5d3de', '#e6eee6'], fog: '#c6d8d9', ground: '#5f8147', ambient: 1.05, haze: 0.0068, clouds: 0.75, wet: 0.35 },
];

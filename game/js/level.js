// Level 1, Petal Patch Farm: every place, laid out by hand. What lies in a place, and which small scenes appear, changes with the seed.
// Metres. x runs east, z runs south. Everything is written for the unmirrored farm; half of all runs are mirrored at the end.
import {
  BARN, CREEK, EDGE, HILLTOP, LILY, Land, MILL, ORCHARD, POND, SNAIL, YARD, along, terraceEdge, winding, yardEdge,
} from './land.js';
import {
  TAU, clamp, lerp, random, topAt,
} from './util.js';

/** Half of all runs are mirrored east to west. */
export const sideOf = (seed) => (random(seed * 31)() < 0.5 ? 1 : -1);

/** Places to begin, each with its own crumbs and its own first climb. */
const STARTS = [
  { name: 'the flower bed', x: 1.65, z: 1.15, face: -2.4, on: 'flower_bed' },
  { name: 'the vegetable patch', x: 9.15, z: -0.2, face: Math.PI },
  { name: 'the picnic', x: -4.4, z: 4.6, face: -2.5, on: 'picnic_blanket' },
  { name: 'the long table', x: -9.3, z: 1.2, face: 1.9, on: 'harvest_table' },
];

const CRUMBS = ['pumpkin_seed', 'sunflower_seed', 'sunflower_seed', 'pebble', 'button', 'coin', 'marble', 'petal', 'petal', 'blueberry', 'ladybug', 'ladybug', 'bottle_cap', 'popcorn', 'gumdrop', 'dice', 'velvet_ant'];
const BITS = ['acorn', 'acorn', 'clover', 'clover', 'peanut', 'mushroom', 'leaf', 'strawberry', 'cherry', 'clothespin', 'key', 'click_beetle', 'wolf_snail', 'honey_bee', 'bumble_bee', 'firefly'];
const HANDFULS = ['golf_ball', 'pea_pod', 'feather', 'crayon', 'cookie', 'egg', 'yo_yo', 'toy_car', 'radish', 'grasshopper', 'hercules_beetle', 'lemon', 'tree_snail', 'buckeye', 'sulphur', 'fritillary'];
const HANDS = ['tennis_ball', 'tomato', 'plant_label', 'seed_packet', 'baseball', 'jam_jar', 'apple', 'apple', 'cupcake', 'donut', 'spoon', 'treefrog', 'mantis', 'monarch', 'swallowtail', 'zebra_longwing', 'dragonfly', 'toad', 'hummingbird'];
const SMALL = ['toadstool', 'corn_cob', 'garden_glove', 'eggplant', 'carrot', 'flower_pot', 'cabbage', 'trowel', 'hand_fork', 'frisbee', 'storybook', 'birdhouse', 'soda_can', 'twine', 'honey_jar', 'mouse', 'mole', 'leopard_frog', 'box_turtle', 'goldfinch', 'bluebird', 'robin', 'squirrel', 'pansy', 'marigold', 'daisy'];
const MIDDLE = ['soccer_ball', 'basketball', 'rain_boot', 'lantern', 'bucket', 'watering_can', 'pumpkin', 'watermelon', 'straw_hat', 'garden_gnome', 'pinwheel', 'potted_geranium', 'picnic_basket', 'wooden_crate', 'garden_hose', 'rabbit', 'pigeon', 'blue_jay', 'cat', 'hen', 'skunk', 'armadillo'];
const FLOWERS = ['daisy', 'daisy', 'tulip', 'tulip', 'pansy', 'pansy', 'marigold', 'marigold', 'poppy', 'rose', 'bluebell', 'lavender'];
// the same models in many sizes: what grows, stands or lies about in small, large and giant
const CROPS = ['pumpkin', 'pumpkin', 'watermelon', 'cabbage', 'tomato', 'eggplant', 'corn_cob', 'carrot', 'radish'];
const POTS = ['flower_pot', 'potted_geranium', 'watering_can', 'garden_gnome', 'birdhouse', 'lantern', 'toadstool', 'picnic_basket', 'teapot', 'bucket', 'beehive'];
const TOYS = ['soccer_ball', 'basketball', 'rubber_duck', 'toy_drum', 'pinwheel', 'toy_car', 'yo_yo', 'tennis_ball'];
const STORES = ['barrel', 'barrel', 'wooden_crate', 'wooden_crate', 'milk_can', 'feed_sack', 'apple_basket', 'hay_bale', 'hay_bale', 'bucket'];
const BUSHES = ['fern', 'beautyberry', 'palmetto', 'muhly', 'prickly_pear', 'beach_sunflower', 'cattail'];
const YOUNG = ['apple_tree', 'orange_tree', 'blossom_tree', 'poplar', 'maple', 'magnolia', 'pine', 'palm'];
const HUES = [[1, 1, 1], [1.12, 0.86, 0.7], [0.92, 0.82, 1.2], [1.1, 1.02, 0.7], [1.05, 0.75, 0.92]];

export function plan(kinds, land, seed) {
  const R = random(seed);
  const byId = Object.fromEntries(kinds.map((k, i) => [k.id, i]));
  const flip = sideOf(seed);
  const ground = Land.of(1);
  const out = [];
  const climbs = []; // ways up: who can take them, and where they go
  const grid = new Map(); // what covers the ground, or the top of a thing, in squares of 2 m
  const cells = (x, z, r, f) => { for (let i = Math.floor((x - r) / 2); i <= Math.floor((x + r) / 2); i += 1) for (let j = Math.floor((z - r) / 2); j <= Math.floor((z + r) / 2); j += 1) if (f(i * 512 + j)) return true; return false; };
  const start = { ...STARTS[Math.floor(R() * STARTS.length)] };
  const high = start.on === 'harvest_table';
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
      kind, x, z, y: o.y ?? 0, rot: o.rot ?? R() * TAU, scale: own * (k.fixed || o.plug || o.exact ? 1 : R.range(0.92, 1.1)), tint: o.tint ?? null, on: null, pitch: o.pitch ?? 0, plug: o.plug ?? false,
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
    if (Math.hypot(x, z) > EDGE - 1 || !free(x, z, reach * (o.space ?? 1), o.on ?? null)) return null;
    if (o.on) { if (topAt(kinds[o.on.kind].parts, { ...o.on, y: 0 }, x, z, o.under ?? Infinity) === null) return null; } else if (!o.frame) {
      const wet = ground.height(x, z) < POND.level;
      if (wet !== Boolean(o.wet) || (!wet && ground.normal(x, z, up)[1] < 0.93)) return null;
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
  /** Drops n things around the garden, between two distances from the middle of the farm. */
  const roam = (ids, n, r0, r1, o) => {
    for (let i = 0; i < n; i += 1) {
      for (let t = 0; t < 10; t += 1) {
        const a = R() * TAU;
        const d = Math.sqrt(R.range(r0 * r0, r1 * r1));
        const [x, z] = [Math.sin(a) * d, Math.cos(a) * d];
        if (!maze(x, z, 1) && (Math.abs(x) > 15.5 || Math.abs(z) > 14.5) && tryPut(R.pick(ids), x, z, { ...o, tint: hue() })) break;
      }
    }
  };
  /** In or near the corn. */
  const maze = (x, z, by) => x > 29 - by && x < 51.5 + by && z > 26.5 - by && z < 44 + by;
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

  /** Plenty of crumbs around the place where a run begins, with trails leading away. */
  const nest = (x, z, o = {}) => {
    const wide = o.wide ?? 1;
    scatter(CRUMBS, 58, [x, z, 0.62 * wide, 0.5], { ...o, space: 1.2 });
    scatter(BITS, 24, [x, z, 0.95 * wide, 0.6], { ...o, space: 1.1 });
    const a = R() * TAU;
    R.shuffle(['sunflower_seed', 'ladybug', 'petal', 'button', 'gumdrop', 'blueberry', 'popcorn']).slice(0, 5).forEach((id, i) => trail(id, 9, x + Math.sin(a + i * 1.26) * 0.16, z + Math.cos(a + i * 1.26) * 0.16, a + i * 1.26, o));
    R.shuffle(['acorn', 'clover', 'strawberry', 'cherry', 'mushroom', 'peanut']).slice(0, 4).forEach((id, i) => trail(id, 6, x + Math.sin(a + i * 1.6) * 0.42, z + Math.cos(a + i * 1.6) * 0.42, a + i * 1.6 + 0.6, o));
  };

  // ==== ways over open ground, laid first so that they stay clear ====
  keep(-6.5, -6.5, 0.4); // where the plank from the snail hill lands
  path('the barn hill', 0, [[-22, -47], [-20, -56], [-13.6, -60.5]], 1);
  path('the drive to the barn', 12, [[-2, -35], [-2, -47]], 1.6);
  path('the south hill', 5, [[4, 33], [7, 42], [9.4, 48.8]], 2.2);
  path('the island', 5, [[POND.x - 8, POND.z + 10], [POND.x - 3.6, POND.z + 4.8], [POND.x - 0.9, POND.z + 1]], 0.7);
  clear([[POND.x - 8, POND.z + 10], [POND.x - 5, POND.z + 6.4]], 2.4);
  keep(POND.x - 8, POND.z + 10, 4);

  // ==== the garden inside the picket fence ====
  const G = 13.4;
  fence('picket_fence', [-G, -12.4], [G, -12.4], { gaps: [7, 8] });
  fence('picket_fence', [-G, 12.4], [G, 12.4], { gaps: [6, 7] });
  fence('picket_fence', [-G, -12.4], [-G, 12.4], { gaps: [6, 7] });
  fence('picket_fence', [G, -12.4], [G, 12.4], { gaps: [8] });

  // -- four flower beds, sunk: a low rim around bare soil --
  [[1.65, -1.15], [4.95, -1.15], [1.65, 1.15], [4.95, 1.15]].forEach(([x, z]) => {
    const bed = put('flower_bed', x, z, { rot: 0, y: -0.052 });
    const flowers = R.shuffle(['daisy', 'tulip', 'pansy', 'marigold', 'poppy', 'bluebell']).slice(0, 2);
    const tint = hue();
    for (let i = 0; i < 7; i += 1) for (let j = 0; j < 2; j += 1) if (R.chance(0.8)) tryPut(flowers[j], x - 1.2 + i * 0.4 + R.range(-0.05, 0.05), z + (j ? 0.62 : -0.62) + R.range(-0.08, 0.08), { tint, on: bed, space: 0.7 });
    const first = start.x === x && start.z === z;
    if (first) nest(x, z, { on: bed });
    scatter(CRUMBS, first ? 40 : 26, [x, z, 1.35, 0.85], { box: true, on: bed, space: 1.6 });
    scatter(BITS, first ? 30 : 14, [x, z, 1.3, 0.8], { box: true, on: bed });
    scatter(HANDFULS, first ? 14 : 6, [x, z, 1.3, 0.8], { box: true, on: bed });
  });
  put('garden_gnome', 3.3, 0, { rot: -2.4, r: 0.1 });
  row('stepping_stone', 6, [-0.4, 3.1], [6.6, 3.0], { space: 0.1, scale: 0.8 });
  row('stepping_stone', 5, [-0.5, -2.9], [6.4, -3.1], { space: 0.1, scale: 0.8 });

  // -- the snail hill: a narrow path winds to the top, and a plank leads on to the greenhouse terrace --
  {
    const up1 = ['ladybug', 'gumdrop', 'acorn', 'strawberry', 'mushroom', 'cherry', 'egg', 'golf_ball', 'lemon', 'tomato', 'apple', 'cupcake', 'tennis_ball', 'donut'];
    for (let i = 0; i < 84; i += 1) { const t = i / 83; const p = winding(SNAIL, t * 0.97); const id = up1[clamp(Math.floor(t * up1.length + R.range(-1, 1)), 0, up1.length - 1)]; const off = R.range(-0.16, 0.16); tryPut(id, p.x + Math.sin(p.a) * off, p.z + Math.cos(p.a) * off, { space: 0.6 }); }
    sun(SNAIL.x + 0.18, SNAIL.z + 0.2, 0.62, { rot: 0.4 });
    ring('toadstool', 7, SNAIL.x, SNAIL.z, 0.72, { turn: 0.3, scale: 0.8 });
    board('long_plank', [-4.75, -2.8, SNAIL.h - 0.012], [-6.0, -5.3, 1.262], { over: 0.05 });
    climb('the snail hill', 0, 0.6, Array.from({ length: 17 }, (_, i) => { const p = winding(SNAIL, i / 16); return [p.x, p.z]; }));
    climb('the greenhouse terrace', 0, 0.3, [[SNAIL.x, SNAIL.z - 0.2], [-4.6, -2.5], [-5.4, -4.1], [-6.0, -5.35], [-6.6, -6.6]]);
    clear(Array.from({ length: 17 }, (_, i) => { const p = winding(SNAIL, i / 16); return [p.x, p.z]; }), 0.3);
    const foot = winding(SNAIL, 0.03);
    trail('ladybug', 12, foot.x + 0.7, foot.z + 0.4, foot.a + 1.1, { gap: 7 });
  }

  // -- the long table: a board leads up to the feast --
  {
    const table = put('harvest_table', -9.8, 1.2, { rot: 0 });
    const top = { on: table, space: 0.8 };
    board('long_plank', [-8.42, 1.2, 0.765], [-5.55, 1.05], { lip: 0.036 });
    sign(10, -5.2, 0.72, 1.4);
    climb('the long table', 0.1, 0.4, [[-4.9, 1.02], [-5.55, 1.05], [-8.42, 1.2], [-9.2, 1.2], [-10.9, 0.95]]);
    if (high) nest(start.x, start.z, { on: table, wide: 1.5 });
    const cake = high ? -10.75 : -9.8;
    put('birthday_cake', cake, 1.2, { on: table });
    sun(-11.02, 0.82, 0.5, { on: table, rot: 1.4 });
    put('cutting_board', -8.98, 1.52, { on: table, rot: 0.1 });
    tryPut('baguette', -10.1, 0.8, { ...top, rot: 1.5 });
    tryPut('cheese', -9.0, 0.86, { ...top, rot: 0.7 });
    tryPut('lemonade', -10.35, 1.6, top);
    ring(['teacup', 'cupcake', 'donut'], 8, cake, 1.2, 0.34, { on: table });
    row('spoon', 4, [-10.6, 0.68], [-9.3, 0.68], { ...top, rot: 0.1 });
    scatter(['cookie', 'cookie', 'jam_jar', 'jam_jar', 'cupcake', 'lemon', 'apple', 'egg', 'sandwich', 'tomato', 'teacup', 'honey_jar'], 20, [-9.8, 1.2, 1.3, 0.5], { ...top, box: true });
    scatter(['cherry', 'strawberry', 'blueberry', 'popcorn', 'gumdrop', 'peanut', 'coin', 'bottle_cap'], 46, [-9.8, 1.2, 1.35, 0.55], { ...top, box: true, space: 1.2 });
    const bench = put('long_bench', -9.8, 2.35, { rot: 0 });
    board('plank', [-8.68, 2.35, 0.43], [-7.3, 2.5]);
    row(['cookie', 'cherry', 'strawberry', 'lemon', 'toy_car', 'gumdrop'], 13, [-10.8, 2.35], [-8.85, 2.35], { on: bench });
    scatter(HANDFULS, 12, [-9.8, 1.2, 1.35, 0.55], { ...top, box: true });
    // what fell off: enough for a ball that did the same
    scatter(BITS, 26, [-9.8, 1.2, 1.5, 0.6], { box: true });
    scatter([...HANDFULS, ...BITS], 46, [-9.7, 1.4, 2.9, 2.2]);
    scatter(HANDS, 18, [-9.7, 1.4, 3.2, 2.6]);
    put('garden_chair', -10.6, -0.35, { rot: 0.1 });
    put('garden_chair', -9.1, -0.45, { rot: -0.2 });
    put('garden_umbrella', -11.9, 0.2, {});
  }

  // -- the picnic --
  {
    const P = { x: -4.4, z: 4.6 };
    const cloth = put('picnic_blanket', P.x, P.z, { rot: 0.3 });
    if (start.x === P.x) nest(P.x, P.z, { on: cloth });
    scatter(['popcorn', 'popcorn', 'gumdrop', 'blueberry', 'peanut', 'pumpkin_seed', 'sunflower_seed', 'bottle_cap', 'ladybug', 'velvet_ant', 'button', 'marble'], 64, [P.x, P.z, 1.2], { on: cloth, space: 1.5 });
    scatter(['cherry', 'strawberry', 'cookie', 'acorn', 'clothespin', 'key'], 22, [P.x, P.z, 1.3], { on: cloth });
    scatter(['cupcake', 'donut', 'teacup', 'spoon', 'jam_jar', 'soda_can', 'sandwich', 'apple', 'egg', 'lemon', 'cookie'], 16, [P.x, P.z, 1.3], { on: cloth, space: 1.1 });
    scatter(['pie', 'teapot', 'honey_jar', 'storybook', 'watermelon'], 3, [P.x, P.z, 1.35], { on: cloth });
    [['picnic_basket', -3.0, 3.6], ['cooler', -5.9, 3.7], ['banjo', -5.7, 5.7], ['straw_hat', -3.2, 5.9], ['frisbee', -2.4, 4.9]].forEach(([id, x, z]) => put(id, x, z));
  }

  // -- the sunken water garden --
  {
    const { x, z } = LILY;
    sun(x + 0.5, z - 0.3, 0.5, { rot: 2.2 });
    scatter('lily_pad', 6, [x, z, 1.7], { wet: true, scale: 0.7 });
    scatter(['rubber_duck', 'rubber_duck', 'toy_boat'], 5, [x, z, 1.7], { wet: true });
    for (let i = 0; i < 16; i += 2) { const a = i * 0.39 + R.range(-0.1, 0.1); tryPut(R.pick(['rock', 'rock', 'rock', 'iris', 'pickerelweed', 'cattail']), x + Math.sin(a) * 2.6, z + Math.cos(a) * 2.6, { space: 0.5 }); }
    ring(['leopard_frog', 'toad', 'treefrog', 'box_turtle', 'dragonfly', 'snail'].filter((i) => byId[i] !== undefined), 12, x, z, 3.1, { turn: 0.2 });
    scatter(['mushroom', 'toadstool', 'clover', 'dragonfly', 'pebble', 'treefrog', 'anole'], 34, [x, z, 4.2]);
    keep(x, z, 3); // the bank stays easy to roll up
    put('bench', x - 3.4, z + 1.4, { rot: 1.9 });
    put('topiary', -12.3, 11.3, {});
  }

  // -- the toy corner: a jump into the sandpit --
  {
    const [x, z] = [6.9, 10.0];
    const pit = put('sandbox', x, z, { rot: 0, y: -0.1 });
    put('stunt_ramp', x - 0.3, z - 2.5, { rot: Math.PI });
    put('sandcastle', x + 0.55, z + 0.5, { on: pit });
    board('plank', [x - 1.45, z + 0.7, 0.132], [x - 0.3, z + 0.7, 0.064]); // the way out
    scatter(['marble', 'dice', 'gumdrop', 'button', 'coin'], 30, [x, z, 1.25], { on: pit, box: true, space: 1.3 });
    scatter(['toy_car', 'rubber_duck', 'crayon', 'golf_ball', 'yo_yo', 'toy_boat'], 13, [x, z, 1.2], { on: pit, box: true });
    row('toy_car', 9, [x - 0.3, z - 5.6], [x - 0.3, z - 3.5], { rot: 0, space: 0.4 });
    put('toy_drum', x - 2.4, z - 0.6);
    put('pinwheel', x + 2.1, z - 1.4);
    row(['dice', 'marble'], 12, [x - 2.5, z - 0.1], [x - 2.0, z + 1.7]);
    scatter(['crayon', 'crayon', 'yo_yo', 'tennis_ball', 'baseball', 'golf_ball', 'twine'], 20, [x - 2.7, z + 0.2, 1.0, 1.8]);
    row(['soccer_ball', 'basketball'], 4, [9.3, 10.9], [11.0, 11.4]);
    [[4.0, 11.4, 0.42], [9.7, 9.0, 0.62], [12.2, 9.9, 0.95]].forEach(([a, b, need]) => put(R.pick(['basketball', 'soccer_ball', 'rubber_duck', 'yo_yo']), a, b, { need: [need, need * 1.2], tint: hue() }));
    if (R.chance(0.5)) put('kite', 11.6, 11.2, { rot: 2.4 });
  }

  // -- the vegetable patch: a road of planks over the beds, up to the rose terrace --
  {
    const crops = R.shuffle([['radish', 'plant_label'], ['strawberry', 'strawberry', 'mushroom'], ['carrot'], ['tomato', 'pea_pod'], ['cabbage'], ['eggplant', 'corn_cob'], ['lemon', 'pea_pod'], ['marigold', 'pansy']]);
    [8.0, 10.5].forEach((x, i) => [4.4, 1.5, -1.4, -4.3].forEach((z, j) => {
      const bed = put('raised_bed', x, z, { rot: Math.PI / 2 });
      const o = { on: bed, box: true };
      const crop = crops[i * 4 + j];
      for (let k = 0; k < 8; k += 1) tryPut(R.pick(crop), x + (k % 2 ? 0.34 : -0.34) + R.range(-0.04, 0.04), z - 0.75 + Math.floor(k / 2) * 0.5 + R.range(-0.05, 0.05), { ...o, space: 0.6 });
      scatter([...CRUMBS, ...BITS], 9, [x, z, 0.44, 0.88], { ...o, space: 1.3 });
    }));
    const h = 0.366;
    climb('the rose terrace', 0, 0.32, [[8, 7.1], [8, 5.2], [8, 3.6], [8, 2.2], [8, 0.6], [8, -0.8], [8, -2.3], [8, -3.8], [8, -5.3], [8, -7.9]]);
    board('plank', [8.0, 5.38, h], [8.0, 6.75]);
    [3.45, 0.55, -2.35].forEach((z) => board('plank', [8.0, z, h], [8.0, z - 1.0, h], { over: 0.12 }));
    [3.4, 0.5, -2.4, -5.3].forEach((z) => board('plank', [8.0, z + 0.02, h + 0.006], [8.0, z + 0.62, 0.32])); // out of each bed, over its rim
    board('plank', [8.55, 1.5, h], [9.95, 1.5, h], { over: 0.1 });
    board('long_plank', [8.0, -7.42, 0.562], [8.0, -5.2, h], { over: 0.06 });
    if (start.x === 9.15) nest(9.15, -0.2, {});
    scatter(CRUMBS, 70, [9.17, 0, 0.42, 5.2], { box: true, space: 1.5 });
    scatter(BITS, 28, [9.17, 0, 0.45, 5.4], { box: true, space: 1.2 });
    scatter(HANDFULS, 20, [9.17, 0, 0.45, 5.6], { box: true });
    scatter(['tomato', 'carrot', 'radish', 'seed_packet', 'plant_label', 'hand_fork', 'garden_glove', 'cabbage'], 22, [6.9, 0.4, 0.55, 5], { box: true });
    put('watering_can', 9.2, 5.6);
    put('scarecrow', 11.9, 1.4, { rot: -1.3 });
    put('wheelbarrow', 12.1, 5.4, { rot: 2.6 });
    scatter(CROPS, 6, [12.1, 8.0, 0.8, 1.2], { need: [0.25, 0.7] });
    put('rooster', 11.8, -1.2, { rot: 2 });
  }

  // -- the rose terrace, half a metre up --
  {
    const front = { level: -0.07 };
    [-4.1, -2.1, -0.1, 1.9].forEach((x) => put('stone_wall', x, -7.02, { rot: 0, ...front }));
    put('stone_wall', 5.6, -7.02, { rot: 0, ...front });
    put('boulder', 7.05, -6.95, { rot: 1.1, scale: 0.62, level: -0.05 });
    put('boulder', 10.68, -6.6, { rot: 2.5, scale: 0.88, level: -0.06 });
    put('stone_steps', 3.7, -6.72, { rot: 0, level: 0 });
    put('stone_steps', 9.3, -6.72, { rot: 0, level: 0 }); // where the lane between the beds ends
    sign(50, 10.95, -5.7, -0.3);
    sign(50, 2.45, -5.95, 0.25);
    climb('the stone steps', 0.5, 1.4, [[3.7, -5.0], [3.7, -6.7], [3.7, -7.6], [3.7, -8.9]]);
    climb('the garden steps', 0.5, 1.4, [[9.25, -4.6], [9.3, -6.7], [9.3, -7.6], [9.3, -9.2]]);
    [3.7, 9.3].forEach((x) => { clear([[x, -5.2], [x, -5.8]], 0.7); clear([[x, -7.6], [x, -8.2]], 0.6); });
    put('rose_arch', 3.7, -8.0, { rot: 0 });
    // the grass path along the fence begins with a kerb
    put('sleeper', 12.3, -2.7, { rot: 0, y: -0.092 });
    sign(20, 12.95, -2.15, -0.5);
    climb('the grass path', 0.2, 1.1, [[12.2, -1.9], [12.2, -3.1], [12.2, -5.2], [12.2, -7.5], [11.8, -10.2]]);
    clear([[12.2, -1.6], [12.2, -7.5], [11.8, -10.4]], 0.5);
    [[-4.3, 0.09], [-6.25, 0.32]].forEach(([z, y]) => put('sleeper', 11.38, z, { rot: Math.PI / 2, y }));
    row(['marble', 'acorn', 'lemon', 'apple'], 14, [12.25, -3.4], [12.25, -7.2]);
    const tint = hue();
    [-9.1, -9.6].forEach((z) => row(['rose', 'rose', 'tulip'], 13, [5.4, z], [11.6, z], { tint, space: 0.6 }));
    [-9.1, -9.6].forEach((z) => row(['rose', 'lavender', 'poppy'], 12, [-4.8, z], [1.9, z], { tint, space: 0.6 }));
    row('sleeper', 3, [6.4, -8.6], [10.7, -8.6], { rot: 0, y: -0.09 });
    row('sleeper', 3, [-3.8, -8.6], [0.8, -8.6], { rot: 0, y: -0.09 });
    put('birdbath', 3.7, -10.5, {});
    put('topiary', -0.7, -11.6, {});
    put('topiary', 2.6, -11.7, {});
    ring(['dove', 'cardinal'], 6, 3.7, -10.5, 0.8);
    put('bench', 6.6, -11.4, { rot: 0 });
    put('bench', 10.2, -11.4, { rot: 0 });
    put('garden_gnome', 8.4, -11.3, { rot: 0 });
    sun(12.1, -10.6, 0.8, { rot: -0.6 });
    clear([[8, -7.4], [8, -8.6]], 0.6); // where the planks from the beds arrive
    // worth the climb: things for a ball of half a metre, and what it grows for next
    scatter(['garden_gnome', 'flower_pot', 'birdhouse', 'beehive', 'pumpkin', 'lawn_flamingo'], 7, [3.4, -10.6, 8.4, 1.4], { box: true, need: [0.62, 1.15], tint: hue() });
    scatter([...POTS, 'lawn_flamingo', 'rabbit', 'straw_hat', 'basketball'], 24, [3.4, -10.4, 8.6, 1.7], { box: true, need: [0.24, 0.52], tint: hue() });
    scatter(['apple', 'cupcake', 'teacup', 'monarch', 'swallowtail', 'hummingbird', 'tomato'], 18, [3.4, -10.8, 8.4, 1.3], { box: true });
    scatter(SMALL, 18, [3.4, -10.6, 8.6, 1.5], { box: true });
  }

  // -- the greenhouse terrace, higher still: over the snail hill's plank, from the roses, or up the slide --
  {
    [0, 0.63].forEach((y, i) => [-12.45, -10.6, -7.82, -6.5].forEach((x) => put('stone_wall', x, -4.62, { rot: i * Math.PI, level: y, r: 0.2 })));
    [0, 0.63].forEach((y) => put('stone_wall', -5.1, -5.8, { rot: Math.PI / 2, level: y, r: 0.2 }));
    [-7.95, -10.0].forEach((z) => put('stone_wall', -5.1, z, { rot: Math.PI / 2, level: 0.63 }));
    put('slide', -9.2, -4.36, { rot: 0, level: -0.05 });
    put('greenhouse', -11.2, -10.2, { rot: 0 });
    const bench = put('potting_bench', -6.35, -8.6, { rot: -Math.PI / 2 });
    board('long_plank', [-6.42, -7.72, 0.862 + 1.25], [-7.6, -5.65], { lip: 0.072 });
    sign(20, -8.25, -5.7, 0.2);
    climb('the potting bench', 0.2, 0.4, [[-7.9, -5.1], [-7.6, -5.65], [-6.45, -7.68], [-6.42, -8.2], [-6.38, -9.1]]);
    clear([[-7.9, -5.1], [-7.6, -5.65], [-6.45, -7.68]], 0.35);
    clear([[-6.35, -7.8], [-6.35, -9.4]], 0.85);
    sun(-6.3, -9.25, 0.62, { on: bench, under: 1.0, rot: -1.5 });
    row(['flower_pot', 'seed_packet', 'jam_jar', 'trowel', 'twine'], 7, [-6.5, -9.0], [-6.5, -7.95], { on: bench, under: 1.0 });
    scatter(['acorn', 'seed_packet', 'plant_label', 'key', 'marble', 'gumdrop'], 14, [-6.4, -8.6, 0.25, 0.8], { on: bench, under: 1.0, box: true });
    row(['flower_pot', 'flower_pot', 'potted_geranium'], 9, [-8.9, -12.0], [-8.9, -7.4], { space: 0.7 });
    scatter(['shovel', 'garden_hose', 'wheelbarrow'], 3, [-7.8, -9.4, 1.4, 3], { box: true });
    scatter(['flower_pot', 'flower_pot', 'watering_can', 'potted_geranium', 'pumpkin', 'beehive'], 9, [-8.4, -8.8, 3.2, 3.4], { box: true, need: [0.42, 0.95], tint: hue() });
    scatter(['flower_pot', 'potted_geranium', 'watering_can', 'bucket', 'rain_boot', 'lantern', 'cabbage', 'tomato'], 20, [-8.0, -9.2, 2.6, 3.6], { box: true, need: [0.17, 0.36] });
    scatter(['plant_label', 'seed_packet', 'trowel', 'hand_fork', 'garden_glove', 'twine', 'lemon', 'toad', 'monarch'], 22, [-8.6, -9.0, 2.4, 3.6], { box: true });
    put('rake', -9.35, -7.0, { rot: 0.2 });
    row(['pumpkin', 'pumpkin', 'watermelon'], 4, [-4.6, -12.9], [-2.4, -12.9], {});
  }

  // -- the lawns --
  put('blossom_tree', 4.6, 5.2, { scale: 0.8 });
  ring(FLOWERS, 13, 4.6, 5.2, 1.5, { tint: hue(), space: 0.6 });
  ring(['mushroom', 'acorn', 'clover'], 18, 4.6, 5.2, 0.9);
  const near = high ? { x: -6.6, z: 2.2 } : start;
  scatter([...BITS, ...BITS, ...CRUMBS], 54, [near.x, near.z, 1.9], { space: 1.1 });
  scatter([...HANDFULS, ...BITS], 64, [near.x * 0.95, near.z * 0.95, 3.0], { space: 1.1 });
  scatter([...HANDS, ...HANDFULS], 84, [near.x * 0.8, near.z * 0.8, 5.2], { space: 1.1 });
  // heaps, each of one mind, instead of an even spread
  const HEAPS = [
    [['tennis_ball', 'baseball', 'golf_ball'], 12], [['apple', 'lemon', 'tomato'], 13], [['egg', 'chick', 'chick'], 11], [['toadstool', 'mushroom'], 15], [['carrot', 'radish', 'mole'], 11], [['flower_pot', 'trowel', 'garden_glove'], 9], [['cookie', 'donut', 'cupcake', 'mouse'], 13], [['clover', 'ladybug', 'bumble_bee', 'grasshopper'], 20], [['corn_cob', 'eggplant', 'cabbage'], 9], [['soda_can', 'bottle_cap', 'frisbee'], 12], [['birdhouse', 'robin', 'goldfinch', 'bluebird', 'cardinal'], 9], [['acorn', 'squirrel', 'leaf'], 15], [['storybook', 'crayon', 'crayon', 'key'], 12], [['pansy', 'marigold', 'daisy', 'sulphur'], 13],
  ];
  const heaps = R.shuffle(HEAPS);
  [[-1.4, 2.2], [-1.6, 7.4], [1.6, 8.7], [-2.6, 10.6], [6.4, -5.0], [1.2, -5.2], [-0.4, -3.9], [-11.6, 5.0], [-7.0, -0.9], [-11.6, -2.6], [3.6, 10.9], [6.6, 7.0], [11.8, 3.4], [-12.2, 8.0]].forEach(([x, z], i) => { const [ids, n] = heaps[i % heaps.length]; scatter(ids, n, [x + R.range(-0.3, 0.3), z + R.range(-0.3, 0.3), 1.15], { close: true }); });
  for (let i = 0; i < 7; i += 1) { const [x, z] = R.pick([[-1.2, 0.2], [2, 6.4], [-2, 9], [6.2, 4], [-7.5, 3.6], [0.2, -5.6], [3.5, -4.4]]); trail(R.pick(['acorn', 'strawberry', 'cookie', 'egg', 'golf_ball', 'lemon', 'toy_car', 'tomato', 'apple', 'donut']), 9, x, z, R() * TAU); }
  scatter([...POTS, ...CROPS, ...TOYS, 'barrel', 'topiary'], 26, [0, 0.8, 12.6, 11.6], { need: [0.5, 1.2] });
  scatter([...POTS, ...CROPS, ...TOYS], 46, [0, 0.8, 12.6, 11.6], { need: [0.22, 0.52] });
  scatter(SMALL, 56, [0, 0.8, 12.4], { tint: hue() });
  scatter(MIDDLE, 48, [0, 1.8, 12.3, 10]);
  scatter(FLOWERS, 26, [0, 11.7, 12, 0.4], { box: true, tint: hue() });
  scatter(['cat', 'dog'], 2, [0, 3, 9]);
  put('rose_arch', 0, 12.4, { rot: 0 });
  put('rose_arch', -13.4, 0.95, { rot: Math.PI / 2, scale: 0.95 });
  put('barrel', 13.4, 3.42, { plug: true, exact: true });
  put('barrel', 13.4, 4.2, { plug: true, exact: true });

  // ==== around the garden ====

  // -- the treehouse in the great oak, two ramps up; its foot rests on stacked sleepers --
  {
    const T = { x: -20.8, z: 6.6 };
    const house = put('treehouse', T.x, T.z, { rot: 0, y: -0.08, ghost: true });
    const [fx, fz] = [T.x + 3, T.z + 3.5];
    [0, 0.168].forEach((y) => put('sleeper', fx, fz + 0.06, { frame: house, rot: 0.02, y, r: 0.3 }));
    [3, -3].forEach((x) => { // in a mirrored farm the ramp is on the other side
      keep(T.x + x, T.z + 4.7, 1.1);
      for (let i = 0; i < 6; i += 1) keep(T.x + x, T.z + 2.6 - i * 1.1, 0.75);
    });
    put('oak_tree', T.x, T.z, { rot: 1.2, scale: 1.22 });
    sign(100, fx + 1.25, fz + 0.5, 0.35, { frame: house });
    climb('the treehouse', 1, 1.25, [[fx, fz + 2], [fx, fz], [fx, T.z - 1.6], [fx, T.z - 2.6], [T.x + 2, T.z - 2.65], [T.x - 2, T.z - 2.65], [T.x - 3, T.z - 2.5], [T.x - 2.9, T.z - 1.4], [T.x - 1.6, T.z - 0.4], [T.x - 1.5, T.z + 1.8]], house);
    const deck = { on: house, under: 3.2 };
    sun(T.x - 1.5, T.z + 1.9, 1.5, { ...deck, rot: 0.6 });
    [['lantern', -1.9, -0.2, 0.62], ['wooden_crate', -0.6, 1.5, 0.85], ['banjo', -1.7, 0.9, 0.7], ['basketball', 0.1, -1.4, 0.72], ['picnic_basket', 1.9, -1.2, 0.8], ['lantern', 1.0, -1.6, 0.66], ['toy_drum', -0.7, 2.3, 0.6]].forEach(([id, x, z, need]) => put(id, T.x + x, T.z + z, { ...deck, need: [need, need * 1.1] }));
    row(['soccer_ball', 'pumpkin', 'bucket', 'lantern'], 4, [T.x + 3, T.z + 1.8], [T.x + 3, T.z - 1.4], { on: house, under: 1.9, need: [0.32, 0.5] });
    row(['rain_boot', 'watermelon', 'owl'], 4, [T.x + 1.7, T.z - 2.67], [T.x - 1.9, T.z - 2.67], { on: house, under: 3.2, need: [0.46, 0.62] });
    put('hay_bale', T.x - 3, T.z - 2.3, { on: house, under: 3.2, rot: 0.1, scale: 0.8 });
    put('tire_swing', T.x - 4.3, T.z - 0.4, { rot: 1.2 });
    scatter(['acorn', 'leaf', 'squirrel', 'mushroom', 'pie', 'toadstool', 'owl'], 26, [T.x, T.z, 4.4]);
    scatter(['wooden_crate', 'barrel', 'pumpkin', 'toadstool', 'bicycle', 'garden_chair', 'cooler', 'basketball'], 18, [T.x + 1, T.z + 1, 6.6], { need: [0.4, 1.15] });
  }

  // -- along the lane: a wall to balance on, the farm stand, the truck with its tailgate down --
  {
    const wall = Array.from({ length: 8 }, (_, i) => { const t = i / 7; return put('stone_wall', lerp(-15.6, -2.6, t), 17.3 + Math.sin(t * 3.1) * 1.3, { rot: facing(13, 4.03 * Math.cos(t * 3.1)) }); });
    const end = wall[7];
    const [head, low] = [from(end, -0.97, 0), from(end, -3.65, 0)]; // the wall's end, and on in the same line
    board('long_plank', [...head, 0.64 + ground.height(end.x, end.z)], low, { lip: 0.036 });
    sign(10, low[0] + 0.45, low[1] + 0.35, 0.8, { scale: 0.6 });
    climb('the garden wall', 0.1, 0.4, [from(end, -4.4, 0), low, head, ...[...wall].reverse().flatMap((w) => [from(w, -0.5, 0), from(w, 0.5, 0)]).slice(0, -1)]);
    wall.forEach((w, i) => { const id = ['egg', 'lemon', 'golf_ball', 'apple', 'egg', 'tennis_ball', 'cupcake', 'tomato'][7 - i]; [-0.5, 0.35].forEach((d) => { const [x, z] = from(w, d, 0); tryPut(id, x, z, { on: w, space: 0.4 }); }); });
    sun(...from(wall[0], -0.6, 0), 0.9, { on: wall[0], rot: 0.5 });
    put('farm_stand', 6.4, 20.6, { rot: 0 });
    put('egg_sign', 3.2, 21.6, { rot: 0.1 });
    row(['pumpkin', 'pumpkin', 'watermelon', 'apple_basket'], 9, [4.6, 22.4], [9.6, 22.6], { space: 0.6 });
    scatter(['egg', 'tomato', 'lemon', 'apple', 'corn_cob', 'cabbage', 'honey_jar', 'jam_jar'], 22, [6.4, 21.4, 3.4, 1.4]);
    // the prize vegetables, each larger than the one before
    [0.36, 0.5, 0.7, 0.95, 1.3, 1.8].forEach((need, i) => tryPut(R.pick(CROPS), 11.2 + i * 1.15 + need * 0.5, 21.4 + i * 0.12, { need: [need, need * 1.1], space: 0.8 }));
    tryPut('trophy', 18.9, 19.9, { need: [0.44, 0.46] });
    const truck = put('pickup', 15.4, 27.4, { rot: 1.3 });
    const back = from(truck, 0, -2.45);
    const foot = from(truck, 0, -6.2);
    const bed = ground.height(truck.x, truck.z);
    board('gangway', [...back, 0.745 + bed], foot, { lip: 0.17 });
    sign(50, ...from(truck, 1.3, -6.6), 1.3 + Math.PI);
    climb('the truck', 0.5, 1.2, [from(truck, 0, -7), foot, back, from(truck, 0, -1.0)]);
    const load = { on: truck, under: 0.9 };
    [['milk_can', -0.5, -1.0], ['milk_can', 0.5, -1.1], ['wooden_crate', 0.45, -0.45], ['apple_basket', -0.4, -1.65], ['watermelon', 0.45, -1.7]].forEach(([id, a, b]) => put(id, ...from(truck, a, b), load));
    sun(...from(truck, 0.02, -0.98), 1.0, { ...load, rot: 1.3 + Math.PI });
    scatter(['mailbox', 'bicycle', 'barrel', 'wooden_crate', 'apple_basket', 'pumpkin', 'milk_can'], 18, [-2, 26.5, 15, 2.6], { need: [0.4, 1.4] });
    fence('rail_fence', [20, 21.5], [32, 18.8], { gaps: [2] });
    scatter(['hen', 'crow', 'cat', 'rabbit', 'pigeon'], 9, [4, 24, 14, 4]);
  }

  // -- the chicken yard --
  {
    const C = { x: 24, z: -17 };
    put('chicken_coop', C.x, C.z - 3.4, { rot: -0.3 });
    scatter('hen', 10, [C.x, C.z, 6.4]);
    scatter('rooster', 2, [C.x, C.z, 5]);
    scatter('chick', 12, [C.x, C.z, 6]);
    scatter('egg', 14, [C.x, C.z, 5]);
    scatter(STORES, 16, [C.x, C.z, 6.8], { need: [0.4, 1.5] });
    fence('rail_fence', [C.x - 8, C.z + 7.4], [C.x + 8, C.z + 7.4], { gaps: [2, 3] });
    fence('rail_fence', [C.x - 8, C.z - 5], [C.x - 8, C.z + 7.4], { gaps: [3] });
    scatter('turkey', 3, [C.x + 1, C.z + 11, 3]);
  }

  // -- the cart ramp up to the yard, shut by a gate --
  {
    const w = 1.25;
    put('farm_gate', 0, -17.6, { rot: 0, scale: 1.15 });
    [-1, 1].forEach((s) => { fence('rail_fence', [s * 3.05, -17.4], [s * 3.05, -27], { scale: w }); put('hedge', s * 2.7, -17.6, { rot: 0, scale: 1.35, r: 0.5 }); });
    sign(150, 3.9, -16.2, 0.2);
    climb('the farm gate', 1.5, 4, [[0, -14.6], [0, -17.6], [0, -22], [0, -29], [0, -33]]);
    row(['pumpkin', 'barrel', 'hay_bale'], 5, [-1.2, -20], [1.2, -26], { need: [0.8, 1.35] });
    trail('soccer_ball', 6, 0.4, -13.4, Math.PI, { gap: 2.2 });
    scatter(['hedge', 'topiary', 'birdbath', 'lawn_flamingo', 'lawn_flamingo'], 8, [-9, -18.5, 5, 2.4]);
    scatter([...HANDS, 'soda_can', 'flower_pot', 'toadstool', 'basketball', 'rabbit'], 22, [8.5, -18, 5, 3]);
  }

  // ==== the farmyard, on its terrace ====
  {
    for (let x = -24; x < 30; x += 2.15) if (Math.abs(x) > 3.6 && R.chance(0.82)) put('stone_wall', x, yardEdge(x) - 0.55, { rot: facing(1, yardEdge(x + 0.5) - yardEdge(x - 0.5)) });
    put('tractor', 9.4, -33.4, { rot: R.range(-0.8, 0.8) });
    put('hay_wagon', -8.6, -39.6, { rot: 1.2 + R.range(-0.3, 0.3) });
    keep(22.7, -33, 1.8); // before the porch
    keep(0, -30.5, 2.6); // where the drive comes in
    scatter(['round_bale', 'round_bale', 'hay_bale', 'barrel', 'wooden_crate', 'pumpkin', 'hay_wagon', 'tractor'], 15, [1, -36, 20, 6.4], { need: [1.7, 3.3] });
    scatter([...STORES, 'pumpkin', 'trough'], 32, [0, -36, 16, 6.4], { need: [0.7, 1.55] });
    scatter(['pitchfork', 'shovel', 'wheelbarrow', 'lantern', 'apple_basket'], 8, [0, -36, 14, 6]);
    scatter('goat', 5, [4, -36, 9, 5]);
    scatter(['dog', 'cat', 'cat', 'hen', 'crow', 'pigeon'], 12, [0, -36, 14, 6]);
    // pigs
    put('trough', -15.4, -31.6, { rot: 0.1 });
    scatter('pig', 7, [-18, -36, 4.4], { need: [0.8, 1.5] });
    scatter('piglet', 7, [-18, -36, 4.4]);
    fence('rail_fence', [-23.4, -41], [-23.4, -31]);
    fence('rail_fence', [-13, -41], [-13, -31], { gaps: [1, 2] });
    // the hayloft deck, level with the barn's hill, and the long ramp to it
    const loft = put('barn_deck', 8, -46, { rot: 0, ghost: true, level: YARD });
    for (let i = -1; i <= 1; i += 1) for (let j = -1; j <= 1; j += 1) keep(8 + i * 1.8, -46 + j * 3, 1.2);
    const y = YARD + 3.15;
    board('gangway', [10.45, -44, y], [19.4, -42.6], { lip: 0.36 });
    sign(100, 20.2, -40.9, 1.1);
    climb('the hayloft', 1, 2.4, [[20.6, -42.5], [19.4, -42.6], [10.45, -44], [8.4, -44], [8, -42.9]]);
    const o = { on: loft };
    [['hay_bale', 6.4, -47.8, 0], ['hay_bale', 6.4, -46.9, 0], ['barrel', 9.8, -47.6, 0], ['milk_can', 9.7, -46.6, 0], ['apple_basket', 6.2, -43.2, 0], ['owl', 7.4, -48.6, 0], ['toy_drum', 7.2, -45.4, 0, 0.8], ['wooden_crate', 8.5, -47.7, 0.3, 0.9], ['feed_sack', 9.9, -42.4, 0, 0.75], ['lantern', 6.3, -44.9, 0, 0.6]].forEach(([id, x, z, rot, need]) => put(id, x, z, { ...o, rot, ...(need && { need: [need, need] }) }));
    sun(8, -42.7, 2.0, { ...o, rot: 0 });
    // the farmhouse and its porch
    const home = put('farmhouse', 24, -38.6, { rot: -0.25, level: YARD });
    climb('the porch', 1.3, 1.7, [from(home, 0, 6.4), from(home, 0, 4.2), from(home, 0, 3.7)]);
    const porch = { on: home, under: 0.8 };
    sun(...from(home, 0, 3.75), 1.1, { ...porch, rot: -0.25 });
    [['potted_geranium', -2.3, 3.4, 1], ['potted_geranium', 2.4, 3.4, 1.1], ['garden_chair', -1.4, 3.3, 0.8], ['pumpkin', 1.2, 3.2, 0.75], ['cat', 1.9, 4.1, 0.4], ['lantern', -2.4, 4.2, 0.6]].forEach(([id, a, b, need]) => put(id, ...from(home, a, b), { ...porch, rot: -0.25, need: [need, need] }));
    put('doghouse', 17.4, -34.4, { rot: 0.5 });
    put('well', 15.4, -30.8, {});
    put('outhouse', 31, -31.6, { rot: -0.5 });
    scatter(['bicycle', 'potted_geranium', 'grill', 'mailbox', 'garden_hose', 'rain_boot', 'lawn_flamingo'], 9, [23, -31.6, 6, 1.8]);
  }

  // ==== the barn on its hill ====
  put('barn', BARN.x, BARN.z, { rot: 0 });
  put('silo', 8.6, -59.4, { rot: 0 });
  put('silo', 12.0, -58.6, { rot: 0, scale: 0.82 });
  put('water_tower', -11.6, -57.5, { rot: 0.2 });
  scatter(['round_bale', 'round_bale', 'hay_bale', 'barrel', 'wooden_crate'], 15, [-7, -54, 9, 4], { need: [1.2, 2.9] });
  tryPut('hay_wagon', 9.5, -53.6, { need: [3, 3.4] });
  tryPut('pickup', -8.4, -63.5, { need: [2.8, 3.2] });
  put('weathervane', -7.4, -51.6, { rot: 0.4 });
  sun(-13.6, -61, 3.2, { rot: 0.4 });
  keep(-2, -43, 6);

  // ==== the windmill: a road winds up its hill ====
  {
    put('windmill', MILL.x, MILL.z, { rot: -0.7 });
    for (let i = 3; i < 34; i += 1) {
      const t = i / 34;
      const p = winding(MILL, t);
      const id = R.pick(t < 0.35 ? ['hay_bale', 'pumpkin', 'milk_can', 'barrel', 'sheep'] : ['round_bale', 'hay_bale', 'sheep', 'goat', 'cow', 'barrel']);
      const off = R.range(-1.1, 1.1);
      if (R.chance(0.95)) tryPut(id, p.x + Math.sin(p.a) * off, p.z + Math.cos(p.a) * off, { need: [0.8 + t * 0.4, 1.5 + t * 1.1] }); // larger towards the top
      if (i % 3 === 0) tryPut(R.pick(['sunflower', 'sunflower', 'lavender', 'poppy']), p.x + Math.sin(p.a) * 1.75, p.z + Math.cos(p.a) * 1.75, { space: 0.4 });
    }
    sun(MILL.x + 2.6, MILL.z + 2.4, 2.6, { rot: 0.8 });
    const bar = winding(MILL, 0.055); // a log across the road
    put('log', bar.x, bar.z, { rot: bar.a, scale: 1.35, y: -0.3 });
    climb('the windmill', 1.5, 4, [[winding(MILL, 0).x - 2, winding(MILL, 0).z + 1.6], ...Array.from({ length: 25 }, (_, i) => { const p = winding(MILL, i / 24); return [p.x, p.z]; })]);
    const foot = winding(MILL, 0);
    sign(150, foot.x - 2.6, foot.z + 1.4, -2.2);
    [[-2.9, 0.6, 2.4], [-1.2, 3.0, 3], [0.4, -3.4, 3.4], [2.9, -1.6, 2.1]].forEach(([a, b, need]) => put('round_bale', MILL.x + a, MILL.z + b, { need: [need, need * 1.1] }));
    keep(MILL.x, MILL.z, MILL.r + 4);
    keep(foot.x - 2, foot.z + 1, 5);
  }

  // ==== the orchard: three terraces, each with its ramp at the other end ====
  {
    for (let z = ORCHARD.north + 7; z < ORCHARD.south - 6; z += 2.12) [0, 1, 2].forEach((i) => { if (Math.abs(z + 6) < 6 || R.chance(0.55)) put('stone_wall', terraceEdge(i, z) + 1.2, z, { rot: facing(terraceEdge(i, z + 0.5) - terraceEdge(i, z - 0.5), 1), y: -0.1 }); });
    keep(57.2, 6.5, 2.4);
    keep(56.4, 9.8, 2.2);
    [0, 1, 2].forEach((i) => keep(terraceEdge(i, -6) - 0.6, -6, 2)); // nothing here to use as a step
    path('the orchard', 2.4, [[25, 11.5], ...[[0, 11.5], [0, 5], [0, -4], [0, -13], [0, -20.5], [1, -20.5], [1, -13], [1, -4], [1, 5], [1, 11.5], [2, 11.5]].map(([i, z]) => [terraceEdge(i, z) + 2.5, z]), [57.2, 6.5]], 1.2);
    [[0, -20.5], [1, -20.5], [1, 11.5], [2, 11.5]].forEach(([i, z]) => keep(terraceEdge(i, z) + 2.5, z, 2)); // room to turn
    clear([[29.4, -6], [36, -6], [44, -6], [55, -4]], 1.1);
    const fruit = R.shuffle(['apple_tree', 'apple_tree', 'orange_tree', 'blossom_tree']);
    [[29.5, 5], [37.4, 5], [46.2, 5], [56, 5]].forEach(([x, n], i) => { for (let j = 0; j < n; j += 1) { const z = -18.5 + j * 6.6 + R.range(-0.5, 0.5); if (i || j > 1) tryPut(fruit[i], x + 2.4 * Math.sin(z * 0.1 + i * 0.9) * (i ? 1 : 0.4) + R.range(-0.4, 0.4), z, { need: [[1.6, 2.1], [2, 2.8], [2.7, 3.6], [3.5, 4.4]][i], space: 0.6 }); } }); // young trees at the foot, old ones at the top
    [0, 1, 2].forEach((i) => { const x = [38.6, 47.4, 55][i]; scatter([['apple', 'apple_basket', 'pumpkin'], ['beehive', 'apple_basket', 'barrel'], ['apple_basket', 'wooden_crate', 'wheelbarrow', 'round_bale']][i], 16, [x, -5, 3, 15], { box: true, need: [[0.5, 1.4], [0.8, 1.9], [1.1, 2.6]][i] }); });
    scatter(['deer', 'rabbit', 'squirrel', 'robin', 'fox', 'skunk'], 12, [48, -5, 13, 15]);
    climb('the orchard steps', 1.5, 9, [[29.4, -6], [36, -6], [44, -6], [55, -4]]);
    const table = put('picnic_table', 57.6, -12.6, { rot: 0.4 });
    put('watermelon', 57.6, -12.6, { on: table });
    sun(57.2, 6.5, 2.2, { rot: -1.2 });
    row(['barrel', 'hay_bale'], 5, [26.2, 9.6], [31, 13.4]);
    sign(150, 31.4, -8, -1.4); // big enough to roll up the walls in the way
    sign(150, 40.4, 6, -1.4);
  }

  // ==== the corn maze, another one every time, with a lookout in the middle ====
  {
    const [w, h] = [9, 7];
    const cell = 2.45;
    const [x0, z0] = [29.2, 26.6];
    const [cx, cz] = [4, 3];
    const open = new Set();
    const seen = new Set();
    const visit = (i, j) => {
      seen.add(`${i},${j}`);
      R.shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]]).forEach(([a, b]) => {
        const [p, q] = [i + a, j + b];
        if (p < 0 || q < 0 || p >= w || q >= h || seen.has(`${p},${q}`)) return;
        open.add(`${Math.min(i, p)},${Math.min(j, q)},${a ? 'x' : 'z'}`);
        visit(p, q);
      });
    };
    visit(cx, cz);
    const middle = (i, j) => Math.abs(i - cx) <= 1 && Math.abs(j - cz) <= 1;
    const stalks = (x, z, dx, dz) => [-0.33, 0, 0.33].forEach((t) => put('corn_stalk', x + dx * t * cell + R.range(-0.09, 0.09), z + dz * t * cell + R.range(-0.09, 0.09), { scale: R.range(0.9, 1.15) }));
    const gate = [Math.floor(R() * w), Math.floor(R() * h)];
    for (let i = -1; i < w; i += 1) for (let j = 0; j < h; j += 1) if (!(i >= 0 && i < w - 1 && (open.has(`${i},${j},x`) || (middle(i, j) && middle(i + 1, j)))) && !(i === -1 && j === gate[1])) stalks(x0 + (i + 1) * cell, z0 + (j + 0.5) * cell, 0, 1);
    for (let i = 0; i < w; i += 1) for (let j = -1; j < h; j += 1) if (!(j >= 0 && j < h - 1 && (open.has(`${i},${j},z`) || (middle(i, j) && middle(i, j + 1)))) && !(j === -1 && i === gate[0])) stalks(x0 + (i + 0.5) * cell, z0 + (j + 1) * cell, 1, 0);
    const [mx, mz] = [x0 + (cx + 0.5) * cell, z0 + (cz + 0.5) * cell];
    const tower = put('lookout', mx + 2.2, mz, { rot: -Math.PI / 2, r: 0.3 }); // open to the west
    board('gangway', [mx + 0.88, mz, 2.2 + ground.height(mx, mz)], [mx - 2.6, mz + 0.2], { lip: 0.17 });
    sign(50, mx - 2.7, mz - 1.2, -0.9);
    sun(mx + 2.8, mz + 0.5, 1.6, { on: tower, under: 3, rot: -1.5 });
    climb('the lookout', 0.5, 1.25, [[mx - 3.35, mz + 0.24], [mx - 2.6, mz + 0.2], [mx + 0.8, mz], [mx + 1.8, mz], [mx + 2.6, mz + 0.4]]);
    [['crow', 2.0, -0.7, 0.4], ['pumpkin', 1.8, 0.8, 0.46], ['lantern', 2.9, -0.7, 0.42], ['picnic_basket', 2.4, 0.1, 0.44]].forEach(([id, a, b, need]) => put(id, mx + a, mz + b, { on: tower, under: 3, need: [need, need * 1.08] }));
    for (let i = 0; i < w; i += 1) for (let j = 0; j < h; j += 1) if (!middle(i, j)) scatter([R.pick(['pumpkin', 'corn_cob', 'crow', 'watermelon', 'mouse', 'milk_can', 'hay_bale', 'raccoon', 'rabbit', 'eggplant'])], R.pick([1, 2, 2, 3]), [x0 + (i + 0.5) * cell, z0 + (j + 0.5) * cell, 0.8], { need: [0.2, 0.95] });
    put('scarecrow', x0 + gate[0] * cell - 0.6, z0 - 1.6, { rot: Math.PI });
    put('scarecrow', x0 - 1.8, z0 + gate[1] * cell - 0.6, { rot: -1.5 });
    scatter(['pumpkin', 'pumpkin', 'watermelon', 'corn_cob'], 24, [40, 46.4, 9, 2.4], { need: [0.35, 1.7] });
  }

  // ==== the oak on the south hill ====
  {
    put('oak', 12, 51, { scale: 0.8 });
    put('tire_swing', 15.4, 49.2, { rot: 0.4 });
    sun(9.4, 48.8, 2.2, { rot: 2.6 });
    put('kite', 8.2, 50.2, { rot: 2.8 });
    const table = put('picnic_table', 13.4, 46.6, { rot: 0.5 });
    [['pie', 0.3, 0], ['teapot', -0.4, 0.1], ['cupcake', 0, -0.2], ['lemonade', 0.6, 0.1]].forEach(([id, a, b]) => put(id, ...from(table, a, b), { on: table }));
    ring('sheep', 6, 12, 51, 6.5, { out: true });
    ring('lamb', 5, 12, 51, 8.2, { turn: 0.4 });
    scatter(['round_bale', 'hay_bale', 'hedge'], 9, [12, 51, 14]);
    scatter(['daisy', 'poppy', 'lavender', 'beach_sunflower', 'muhly'], 34, [12, 51, 14], { tint: hue() });
  }

  // ==== the camp on its knoll ====
  {
    const K = { x: -14, z: 46 };
    [[-3.6, -1.6, 0.9], [3.6, -2.2, -0.7], [0.4, 4.4, 3.0]].slice(0, R.pick([2, 3])).forEach(([x, z, rot]) => put('tent', K.x + x, K.z + z, { rot }));
    ring('rock', 9, K.x, K.z, 0.62);
    put('log', K.x + 0.2, K.z - 1.9, { rot: 1.5, scale: 0.8 });
    put('log', K.x + 2.2, K.z + 0.6, { rot: 0.2, scale: 0.8 });
    ring('raccoon', 3, K.x, K.z, 1.4, { turn: 0.5 });
    put('picnic_table', K.x - 5, K.z + 3.6, { rot: 0.2 });
    scatter(['grill', 'cooler', 'lantern', 'lantern', 'banjo', 'garden_chair', 'garden_chair', 'soda_can', 'soda_can', 'picnic_basket', 'rain_boot', 'storybook', 'frisbee', 'bicycle'], 22, [K.x, K.z, 6.6]);
    scatter(['opossum', 'owl', 'deer', 'skunk', 'armadillo', 'raccoon'], 9, [K.x, K.z, 11]);
    put('canoe', K.x - 8.8, K.z - 7.4, { rot: 0.6 });
  }

  // ==== creek and pond, with an island ====
  {
    const [bx, bz] = [(CREEK[1][0] + CREEK[2][0]) / 2, (CREEK[1][1] + CREEK[2][1]) / 2];
    const bridge = put('bridge', bx, bz, { rot: Math.atan2(CREEK[2][0] - CREEK[1][0], CREEK[2][1] - CREEK[1][1]) + Math.PI / 2, scale: 1.2, y: 0.02 });
    put('cat', bx, bz, { on: bridge });
    for (let i = 0; i < 40; i += 1) {
      const [x, z] = [R.range(-31, -15), R.range(12, 27)];
      const [d] = along(CREEK, x, z);
      if (d > 1.5 && d < 2.6) tryPut(R.pick(['cattail', 'iris', 'rock', 'pickerelweed', 'leopard_frog', 'rock', 'dragonfly']), x, z, {});
    }
    scatter('lily_pad', 5, [-22, 17.5, 4, 4], { wet: true });
    clear(CREEK, 2.8);
    const bank = (ids, n, r0, r1, o) => { for (let i = 0; i < n; i += 1) { const a = R() * TAU; const r = R.range(r0, r1); tryPut(R.pick(ids), POND.x + Math.sin(a) * r, POND.z + Math.cos(a) * r, o); } };
    bank(['lily_pad'], 24, 6, 9.6, { wet: true });
    [0.4, 0.8, 1.5, 2.6].forEach((need) => bank(['rubber_duck'], 1, 5.4, 8.6, { wet: true, need: [need, need * 1.1] })); // a family of bath ducks, up to a giant
    bank(['mallard', 'mallard', 'muscovy', 'rubber_duck'], 14, 5.6, 9.5, { wet: true });
    bank(['cattail', 'cattail', 'pickerelweed', 'boulder', 'rock'], 34, 11.3, 13, {});
    bank(['egret', 'crane', 'leopard_frog', 'treefrog', 'box_turtle', 'dragonfly', 'iris', 'pitcher_plant'], 32, 12, 16, {});
    put('canoe', POND.x + 7, POND.z - 4.4, { rot: 0.9 });
    put('canoe', POND.x + 8.6, POND.z - 5.6, { rot: 1.1, scale: 1.15, exact: true });
    // the island: steep all round, but for a beach at the back
    put('palm', POND.x + 0.3, POND.z - 0.5, { scale: 0.7 });
    sun(POND.x - 0.9, POND.z + 0.6, 1.9, { rot: 0.4 });
    ring('fern', 3, POND.x, POND.z, 2, { turn: 1.2, scale: 0.6 });
    scatter(['trophy', 'pumpkin', 'crane', 'lantern', 'banjo', 'barrel'], 7, [POND.x, POND.z, 2], { need: [0.5, 1] });
  }

  // ==== the pasture and its two hills ====
  {
    const W = { x: -45, z: -10 };
    // a fold of stone walls on the high hill
    const H = { x: -52, z: -24 };
    const mouth = R.pick([1, 4, 7]);
    for (let i = 1; i < 16; i += 1) keep(H.x + Math.sin((mouth / 9) * TAU) * i, H.z + Math.cos((mouth / 9) * TAU) * i, 1);
    for (let i = 0; i < 9; i += 1) if (i !== mouth) { const a = (i / 9) * TAU; put('stone_wall', H.x + Math.sin(a) * 3.15, H.z + Math.cos(a) * 3.15, { rot: a }); }
    scatter('cow', 9, [W.x, W.z, 16, 18], { need: [1.3, 2] });
    scatter('calf', 5, [W.x, W.z, 14, 16]);
    scatter('horse', 5, [W.x - 2, W.z - 16, 13, 10]);
    scatter(['round_bale', 'round_bale', 'hay_bale'], 16, [W.x, W.z, 17, 19], { need: [0.8, 3] });
    scatter('trough', 2, [W.x, W.z, 10]);
    fence('rail_fence', [-29, -26], [-29, -3], { gaps: [4, 5] });
    fence('rail_fence', [-62, 14], [-32, 14], { gaps: [3, 4, 9] });
    scatter(['crow', 'rabbit', 'garter_snake', 'egret'], 14, [W.x, W.z, 19]);
    scatter('lamb', 5, [H.x, H.z, 2]);
    { const a = (mouth / 9) * TAU; climb('the lambs', 0, 0, [[H.x + Math.sin(a) * 14, H.z + Math.cos(a) * 14], [H.x + Math.sin(a) * 3.2, H.z + Math.cos(a) * 3.2], [H.x, H.z]]); }
    sun(H.x, H.z, 1.8, { rot: 0.9 });
    scatter('sheep', 9, [H.x, H.z, 10]);
    ring('hay_bale', 7, -43, 1, 2.2);
    put(R.pick(['scarecrow', 'kite', 'weathervane', 'beehive']), -43, 1, {});
  }

  // ==== small scenes in the open places: other ones, elsewhere, in every run ====
  const SCENES = {
    gnomes: (x, z) => { ring('garden_gnome', 9, x, z, 1.5); put('lantern', x, z); ring('toadstool', 14, x, z, 2.4); scatter(['coin', 'marble', 'acorn'], 20, [x, z, 1.2]); },
    fairyRing: (x, z) => { ring('toadstool', 22, x, z, 2.1); ring('mushroom', 26, x, z, 1.5); scatter(['firefly', 'monarch', 'zebra_longwing'], 9, [x, z, 1.6]); put('honey_jar', x, z); },
    duckParade: (x, z) => { put('mallard', x, z - 2.4, { rot: Math.PI }); trail('rubber_duck', 14, x, z - 2, 0.2, { gap: 3.4 }); },
    hurdles: (x, z) => { row('picket_fence', 4, [x, z - 3.6], [x, z + 3.6], { rot: 0 }); row('sheep', 3, [x, z - 1.2], [x, z + 3.6], { rot: Math.PI }); row('lamb', 3, [x + 1.6, z - 1.2], [x + 1.6, z + 3.6], { rot: Math.PI }); },
    teaParty: (x, z) => { const t = put('picnic_table', x, z, { rot: 0.1 }); ring('garden_chair', 4, x, z, 2.2, { turn: 0.78 }); scatter(['teacup', 'teacup', 'teapot', 'cupcake', 'donut', 'pie', 'spoon'], 9, [x, z, 0.8, 0.3], { on: t, box: true, under: 0.8 }); scatter('cat', 3, [x, z, 3]); },
    band: (x, z) => { ring('barrel', 4, x, z, 1.4); put('toy_drum', x, z); scatter('banjo', 3, [x, z, 1.8]); ring('raccoon', 4, x, z, 2.2, { turn: 0.7 }); ring('hay_bale', 5, x, z, 3.8); },
    sportsDay: (x, z) => { row('soccer_ball', 7, [x - 1.2, z], [x + 1.2, z]); row('basketball', 6, [x - 1.1, z + 0.7], [x + 1.1, z + 0.7]); row('tennis_ball', 9, [x - 0.8, z + 1.3], [x + 0.8, z + 1.3]); put('trophy', x, z - 0.8, { rot: 0 }); row('bench', 2, [x - 1.1, z - 2.2], [x + 1.1, z - 2.2], { rot: 0 }); },
    flamingos: (x, z) => { scatter('lawn_flamingo', 13, [x, z, 2.8], { space: 0.7 }); scatter('straw_hat', 3, [x, z, 2.6]); },
    pumpkinSpiral: (x, z) => { for (let i = 0; i < 17; i += 1) tryPut('pumpkin', x + Math.sin(i * 0.62) * (0.5 + i * 0.16), z + Math.cos(i * 0.62) * (0.5 + i * 0.16), { space: 0.6, scale: 0.8 + i * 0.04 }); put('crow', x, z); },
    scarecrows: (x, z) => { ring('scarecrow', 6, x, z, 1.9); scatter('crow', 7, [x, z, 3.2]); put('pumpkin', x, z); },
    bikeRace: (x, z) => { row('bicycle', 4, [x - 1.6, z], [x + 1.6, z + 0.8], { rot: 0 }); row('soda_can', 6, [x - 1.5, z + 3], [x + 1.5, z + 3]); },
    bees: (x, z) => { ring('beehive', 5, x, z, 1.7); ring('sunflower', 11, x, z, 3); scatter(['honey_jar', 'bumble_bee', 'honey_bee'], 16, [x, z, 2.4]); },
    owls: (x, z) => { ring('owl', 7, x, z, 1.1); put('storybook', x, z); ring('lantern', 3, x, z, 1.8); },
    hayPyramid: (x, z) => { const o = { plug: true, exact: true, rot: 0, r: 0.3 }; [[0, 0], [1.1, 0], [2.2, 0], [1.1, 0.51], [2.2, 0.51], [2.2, 1.02]].forEach(([a, y]) => put('hay_bale', x + a - 1.1, z, { ...o, y })); put('rooster', x - 2, z + 1); scatter('egg', 12, [x, z + 1.4, 2, 1]); },
    yardSale: (x, z) => { put('farm_stand', x, z, { rot: R.range(-0.4, 0.4) }); scatter(['teapot', 'lantern', 'birdhouse', 'garden_gnome', 'bicycle', 'rain_boot', 'banjo', 'storybook', 'basketball', 'picnic_basket', 'watering_can', 'pinwheel'], 22, [x, z + 2.4, 3, 1.4], { box: true }); },
  };
  const spots = R.shuffle([[22.5, 4], [-20, -16.5], [-9, 27.5], [-1, 34], [-34, -40], [27, 21], [-28, 40], [21, 37], [-26, -12], [-58, 34], [16, 15], [60, 22]]).slice(0, 8);
  R.shuffle(Object.keys(SCENES)).slice(0, spots.length).forEach((name, i) => SCENES[name](...spots[i]));

  // ==== meadows and woods ====
  [[-60, 6, 7, 18], [62, 14, 6, 14], [28, 55, 12, 8], [-34, 56, 16, 8], [-32, -60, 14, 7], [28, -60, 10, 7], [21, 17, 6, 4]].forEach(([x, z, a, b]) => {
    const n = Math.round((a * b) / 7);
    const [one, two] = R.shuffle(['beach_sunflower', 'thistle', 'muhly', 'poppy', 'daisy', 'lavender', 'sunflower']);
    scatter([one, one, two], n, [x, z, a, b]);
    scatter(['beautyberry', 'palmetto', 'prickly_pear', 'fern', 'iris', 'pine_lily'], Math.round(n * 0.5), [x, z, a, b]);
    scatter([...YOUNG, ...BUSHES], Math.round(n * 0.6), [x, z, a, b], { need: [1.2, 4], space: 0.6 });
    scatter(['rabbit', 'fox', 'armadillo', 'skunk', 'turkey', 'garter_snake', 'corn_snake', 'deer', 'monarch', 'opossum'], Math.round(n * 0.5), [x, z, a, b]);
  });
  [[-9, 22.5], [34.5, 18.5], [-26.5, -31], [18.5, 8.5], [-33, 45]].forEach(([x, z]) => tryPut(R.pick(['pickup', 'tractor', 'hay_wagon']), x, z));
  [['tent', -52, 42], ['canoe', -30, 47], ['greenhouse', 30, 5], ['chicken_coop', -34, -34], ['log', 18, -24], ['log', -24, 24.6], ['boulder', -17, 20], ['boulder', 21, 26], ['boulder', -30, 6], ['doghouse', 13, 33]].forEach(([id, x, z]) => tryPut(id, x + R.range(-1, 1), z + R.range(-1, 1)));
  // what comes from here on lies anywhere, but on no way up
  climbs.filter((c) => !c.frame).forEach((c) => c.points.forEach(([x, z]) => keep(x, z, Math.max(0.3, c.size * 0.8))));
  const TREES = ['pine', 'pine', 'magnolia', 'maple', 'maple', 'palm', 'poplar', 'oak_tree', 'oak'];
  for (let g = 0; g < 14; g += 1) { // groves, with gaps to look through
    const a = (g / 14) * TAU + R.range(-0.1, 0.1);
    const kind = R.pick(TREES);
    for (let i = 0; i < 4; i += 1) { const b = a + R.range(-0.13, 0.13); const r = R.range(58, EDGE - 2.5); if (!maze(Math.sin(b) * r, Math.cos(b) * r, 6)) tryPut(R.chance(0.7) ? kind : R.pick(TREES), Math.sin(b) * r, Math.cos(b) * r, { scale: R.range(0.8, 1.08), space: 0.7 }); }
  }
  [[-20, -21.5], [19.5, 12], [-20, 31], [23, 41], [-31, -45], [2, 38], [17, -52], [-3, 58], [60, 34], [-64, -34], [-15.5, -8], [16.5, -7], [17.5, 17], [-16, 14.5]].forEach(([x, z]) => tryPut(R.pick(YOUNG), x + R.range(-1, 1), z + R.range(-1, 1), { need: [3, 7.5], space: 0.6 }));
  roam(YOUNG, 4, 45, 66, { need: [5.4, 8.2] });
  // on the way from place to place: always something a little larger than the ball that comes by
  for (let i = 0; i < 16; i += 1) { const a = (i / 16) * TAU; const d = i % 2 ? 19 : 25; scatter([...HANDFULS, ...HANDS, ...HANDS, ...SMALL], 11, [Math.sin(a) * d, Math.cos(a) * d, 1.8]); }
  roam([...CROPS, ...POTS, ...TOYS], 44, 14, 48, { need: [0.12, 0.35] });
  roam([...CROPS, ...POTS, ...TOYS, ...STORES], 70, 14, 34, { need: [0.3, 1.1] });
  roam([...STORES, ...BUSHES, 'pumpkin', 'boulder', 'round_bale', 'garden_gnome', 'toadstool'], 64, 18, 62, { need: [0.9, 2.5] });
  roam([...YOUNG, ...BUSHES, 'round_bale', 'boulder', 'tent'], 40, 26, 66, { need: [2.2, 4.8], space: 0.8 });

  // woods on the hills behind the farm: scenery, too far out to reach
  for (let i = 0; i < 150; i += 1) {
    const a = R() * TAU;
    const r = R.range(EDGE + 8, 116);
    put(R.pick(['pine', 'pine', 'maple', 'oak_tree', 'poplar', 'magnolia', 'oak']), Math.sin(a) * r, Math.cos(a) * r, { scale: R.range(0.8, 1.35), ghost: true });
  }

  // mirror, then set everything on the ground or on what carries it (which always comes earlier in the list)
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
  start.y = land.height(start.x, start.z) + (high ? 0.77 : 0);
  climbs.forEach((o) => { const c = o; c.points = c.points.map(([x, z]) => (c.frame ? from(c.frame, x, z) : [x * flip, z])); delete c.frame; });
  out.forEach((o) => { const it = o; delete it.host; });
  return { items: out, climbs, start, flip, seed };
}

/** How the day looks. */
export const MOODS = [
  { id: 'morning', name: 'Morning', sun: [-0.62, 0.5, 0.42], light: '#ffe2b8', power: 3.3, sky: ['#3f86cf', '#bfe0ee', '#ffe9c9'], fog: '#d3e6e8', ground: '#7d8c4c', ambient: 0.85, haze: 0.0052, clouds: 0.5 },
  { id: 'noon', name: 'Bright noon', sun: [0.36, 0.86, 0.36], light: '#fff6e2', power: 3.5, sky: ['#2476cf', '#8fcbf0', '#dcf1f7'], fog: '#c3e2ee', ground: '#7f9350', ambient: 0.95, haze: 0.0038, clouds: 0.42 },
  { id: 'golden', name: 'Golden hour', sun: [0.74, 0.3, -0.3], light: '#ffbe78', power: 3.9, sky: ['#4a76b8', '#f3c69a', '#ffd9a0'], fog: '#f0cfa8', ground: '#8f8648', ambient: 0.75, haze: 0.0062, clouds: 0.55 },
  { id: 'afterrain', name: 'After the rain', sun: [-0.4, 0.62, -0.5], light: '#fdf3df', power: 2.7, sky: ['#5b8fb8', '#b5d3de', '#e6eee6'], fog: '#c6d8d9', ground: '#5f8147', ambient: 1.05, haze: 0.0068, clouds: 0.75, wet: 0.35 },
];

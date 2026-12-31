// Level 2, laid out by hand: from the doorstep of an ant hole down to the core of the earth.
// Metres, as in deep.js. Sizes are given as need: [from, to], the ball that can pick a thing up. Half of all runs are mirrored.
import {
  ANTS, CAMP, CAMP_ROAD, CORE, DIG, Deep, FARM, GALLERY, GLOW, HEART, HUB, JUNK, LAKE, LAVA, LOST, MESA, MESA_ROAD, NURSERY, PANTRY, PARLOUR, PARLOUR_ROAD, PERCH, POOL, PYRAMID, QUEEN, SHAFTS, SHELF, SPIRE, TEMPLE, TERRACE, TOP, TREASURY, VAULT, VOLCANOES, WORMS, digAt,
} from './deep.js';
import { winding } from './land.js';
import { sideOf } from './level.js';
import placing from './placing.js';
import { TAU, lerp, random } from './util.js';

const { sin, cos } = Math;
const at = (p, a, r) => [p.x + sin(a) * r, p.z + cos(a) * r];
const spiral = (hill, n, to = 1) => Array.from({ length: n }, (_, i) => { const p = winding(hill, (i / (n - 1)) * to); return [p.x, p.z]; });

export default function descent(kinds, land, seed) {
  const R = random(seed * 31 + 7);
  const flip = sideOf(seed);
  const ground = Deep.of(1);
  const start = { x: -0.55 + R.range(-0.08, 0.08), z: 0.2 + R.range(-0.2, 0.2), face: 1.65, name: 'the doorstep' };
  const {
    out, climbs, byId, put, tryPut, scatter, ring, row, trail, sign, sun, climb, clear, path, keep, facing, settle,
  } = placing(kinds, ground, R, start);
  /** Things of a size in a round or oval area: ids, how many, [x, z, rx, rz], smallest and largest ball that takes them. */
  const strew = (ids, n, area, from, to, o = {}) => scatter(ids, n, area, { need: [from, to], ...o });
  /** Heaps of small loot, to roll through and take in one go. sets: what lies together, wide: from the middle of a heap to its edge. */
  const heaps = (n, each, [x, z, rx, rz = rx], sets, from, to, wide) => {
    for (let i = 0; i < n; i += 1) {
      const [a, q] = [R() * TAU, Math.sqrt(R())];
      strew(sets[i % sets.length], each, [x + sin(a) * q * rx, z + cos(a) * q * rz, wide], from, to, { close: true, space: 0.4 });
    }
  };
  /** One thing of a given size. */
  const one = (id, x, z, need, o = {}) => put(id, x, z, { need: [need, need], ...o });
  /** A lid on a shaft: rolled over by small balls, picked up by the first one that is big enough. */
  const lid = (i, id, wide, lip) => {
    const s = SHAFTS[i];
    const k = kinds[byId[id]];
    const scale = (s.r * wide) / (Math.min(k.dims[0], k.dims[2]) / 2);
    put(id, s.x, s.z, { scale, level: (i ? s.top : 0.05) + lip - k.dims[1] * scale, gate: s.open, ghost: true, exact: true, plug: true, tint: id === 'diamond' ? [0.45, 0.8, 1.2] : null });
    keep(s.x, s.z, s.r * 1.45);
    keep(s.x - s.way[0] * s.r * 1.6, s.z - s.way[1] * s.r * 1.6, s.r * 0.9);
    climb('the way down', s.open, s.r * 1.5, [[s.x - s.way[0] * s.r * 2.2, s.z - s.way[1] * s.r * 2.2], [s.x, s.z]]);
    // where one comes out below: a few things to land on, nothing in the way
    const [ex, ez] = [s.end[0] + s.way[0] * s.r, s.end[1] + s.way[1] * s.r];
    clear([[s.x, s.z], [ex, ez], [ex + s.way[0] * s.r * 2, ez + s.way[1] * s.r * 2]], s.r * 0.8);
  };

  /** All that has been put down since the last call lies in this place, counted from the top. */
  let [things, ways] = [0, 0];
  const within = (place) => {
    out.slice(things).forEach((t) => { t.place = place; }); // eslint-disable-line no-param-reassign
    climbs.slice(ways).forEach((c) => { c.place = place; }); // eslint-disable-line no-param-reassign
    [things, ways] = [out.length, climbs.length];
  };

  // ==== 1. the doorstep: a bowl of earth in the grass, 4 to 6.5 cm ====
  {
    lid(0, 'button', 1.24, 0.012);
    ring(['daisy', 'poppy', 'tulip', 'bluebell', 'marigold', 'pansy'], 34, 0, 0, 2.55, { level: TOP, space: 0.6, out: true });
    for (let i = 0; i < 70; i += 1) { const a = R() * TAU; const [x, z] = at({ x: 0, z: 0 }, a, R.range(2.2, 5.4)); put(R.pick(['daisy', 'clover', 'dandelion', 'fern', 'poppy', 'lavender', 'mushroom', 'tulip', 'rose', 'thistle']), x, z, { level: TOP - 0.004 }); }
    [[-3.1, -1.6, 'garden_gnome'], [1.2, -3.4, 'toadstool'], [-2.4, 2.6, 'flower_pot'], [3.4, 3.2, 'watering_can'], [-1, -4.6, 'sunflower'], [0.8, 4.9, 'sunflower'], [-4.8, 0.9, 'lawn_flamingo']].forEach(([x, z, id]) => put(id, x, z, { level: TOP - 0.006, rot: Math.atan2(-x, -z) }));
    trail('ant', 7, -0.1, -0.35, 1.2, { gap: 1.7 });
    trail('leaf_ant', 6, 0.55, 0.85, 2.0, { gap: 1.8 });
    put('dung_ball', -0.95, -0.75, { need: [0.09, 0.09] }); // one of its own, for later
    one('snail_shell', 0.35, -1.02, 0.056);
    one('root', -1.0, 0.75, 0.42, { rot: 0.9 });
    one('acorn', 0.9, -0.55, 0.05);
    one('potato', 0.72, 0.42, 0.062);
    strew(['sunflower_seed', 'pumpkin_seed', 'ladybug', 'blueberry', 'pebble', 'crumb', 'popcorn', 'sugar_cube', 'petal'], 95, [-0.15, 0, 1.25], 0.011, 0.024);
    strew(['clover', 'acorn', 'peanut', 'velvet_ant', 'ladybug', 'larva', 'aphid', 'coin', 'button', 'marble', 'leaf'], 62, [0, 0, 1.3], 0.021, 0.036);
    strew(['ant', 'strawberry', 'walnut', 'pill_bug', 'cherry', 'buckeye', 'mushroom', 'click_beetle', 'crumb', 'pea_pod'], 30, [0.1, 0, 1.3], 0.032, 0.05);
    strew(['snail_shell', 'cookie', 'truffle', 'radish', 'flower_bulb', 'grasshopper'], 9, [0.2, 0, 1.2], 0.046, 0.075);
    heaps(3, 16, [0.1, 0, 1], [['sunflower_seed', 'pumpkin_seed'], ['crumb', 'sugar_cube'], ['blueberry', 'pebble']], 0.011, 0.019, 0.16);
    within(0);
  }

  // ==== 2. Ant city: rooms and tunnels, 6.5 to 20 cm ====
  {
    lid(1, 'old_coin', 1.22, 0.03);
    path("the queen's vault", 0.3, [[QUEEN.x + 0.35, QUEEN.z + 0.1], [QUEEN.x + 1.0, QUEEN.z + 0.45], [VAULT.x, VAULT.z]], 0.13);
    sign(20, QUEEN.x - 0.15, QUEEN.z + 1.18, 2.6);
    // marching in lines, home with the shopping
    const march = (a, b, n, ids) => row(ids, n, [a.x, a.z], [b.x, b.z], { rot: Math.atan2(b.x - a.x, b.z - a.z), space: 0.3 });
    march(HUB, PANTRY, 9, ['ant', 'leaf_ant']);
    march(HUB, NURSERY, 8, ['ant']);
    march(FARM, HUB, 10, ['leaf_ant', 'leaf_ant', 'ant']);
    march(FARM, QUEEN, 9, ['ant', 'soldier_ant']);
    march(QUEEN, HUB, 9, ['soldier_ant', 'ant']);
    strew(['crumb', 'pebble', 'larva', 'ant_eggs', 'sugar_cube', 'acorn'], 34, [HUB.x, HUB.z, 0.95], 0.026, 0.05);
    strew(['ant', 'pill_bug', 'walnut', 'glowcap'], 16, [HUB.x, HUB.z, 0.95], 0.045, 0.085);
    // the pantry: everything ever carried off from a picnic
    const p = PANTRY;
    ring(['cookie', 'donut', 'sandwich', 'cupcake'], 7, p.x, p.z, 0.72, { need: [0.075, 0.12], space: 0.8 });
    one('cheese', p.x - 0.1, p.z - 0.3, 0.15);
    one('pie', p.x + 0.35, p.z + 0.15, 0.17);
    strew(['sugar_cube', 'strawberry', 'cherry', 'peanut', 'blueberry', 'popcorn', 'gumdrop', 'crumb'], 80, [p.x, p.z, 0.9], 0.028, 0.06, { space: 0.8 });
    strew(['apple', 'lemon', 'tomato', 'egg', 'cookie', 'carrot'], 14, [p.x, p.z, 0.85], 0.06, 0.12);
    // the nursery: eggs in rings, larvae in rows, cocoons
    const n = NURSERY;
    ring('ant_eggs', 14, n.x, n.z, 0.42, { need: [0.04, 0.06] });
    ring('larva', 16, n.x, n.z, 0.68, { need: [0.04, 0.07] });
    ring('cocoon', 12, n.x, n.z, 0.93, { need: [0.05, 0.095] });
    one('grub', n.x, n.z, 0.14);
    strew(['ant', 'ant_eggs', 'larva', 'cocoon'], 30, [n.x, n.z, 1.05], 0.035, 0.08);
    strew(['glowcap', 'glow_worm'], 6, [n.x, n.z, 1.05], 0.06, 0.12);
    // the farm: mushrooms to grow, aphids to milk
    const f = FARM;
    [-0.75, -0.38, 0, 0.38, 0.75].forEach((z, i) => row(i % 2 ? 'aphid' : 'glowcap', i % 2 ? 9 : 7, [f.x - 0.75, f.z + z], [f.x + 0.8, f.z + z], { need: i % 2 ? [0.035, 0.06] : [0.05, 0.11], space: 0.6 }));
    strew(['leaf', 'clover', 'leaf_ant', 'mushroom'], 26, [f.x, f.z, 1.1], 0.04, 0.08);
    strew(['toadstool', 'glowcaps'], 5, [f.x, f.z, 1.05], 0.12, 0.2);
    // the queen's hall
    const q = QUEEN;
    one('queen_ant', q.x + 0.15, q.z - 0.1, 0.17, { rot: -2.2 });
    ring('soldier_ant', 9, q.x + 0.15, q.z - 0.1, 0.62, { need: [0.075, 0.105] });
    ring(['gold_ring', 'gumdrop', 'strawberry', 'marble'], 14, q.x + 0.15, q.z - 0.1, 0.36, { need: [0.035, 0.055] });
    strew(['spider', 'grub', 'snail_shell', 'earthworm', 'potato', 'truffle', 'beet'], 13, [q.x, q.z, 1.4], 0.1, 0.19);
    strew(['pill_bug', 'cocoon', 'walnut', 'ruby', 'crystal_shard', 'glow_worm'], 30, [q.x, q.z, 1.45], 0.05, 0.11);
    strew(['ant', 'ant_eggs', 'crumb'], 26, [q.x, q.z, 1.45], 0.035, 0.06);
    strew('glowcap', 6, [q.x, q.z, 1.5], 0.07, 0.13);
    // the vault: behind a tunnel with a step
    sun(VAULT.x + 0.05, VAULT.z + 0.05, 0.3);
    strew(['gold_ring', 'coin', 'ruby', 'emerald', 'gold_bar', 'old_coin', 'goblet'], 22, [VAULT.x, VAULT.z, 0.52], 0.05, 0.12, { space: 0.7 });
    [[HUB, NURSERY], [NURSERY, FARM], [FARM, QUEEN], [HUB, QUEEN], [HUB, PANTRY], [HUB, FARM]].forEach(([a, b]) => { for (let i = 0; i < 9; i += 1) { const t = R(); tryPut(R.pick(['crumb', 'pebble', 'ant', 'glowcap', 'crystal_shard']), lerp(a.x, b.x, t) + R.range(-0.16, 0.16), lerp(a.z, b.z, t) + R.range(-0.16, 0.16), { need: [0.028, 0.06] }); } });
    [HUB, FARM, QUEEN, NURSERY, PANTRY].forEach((o, i) => heaps(2, 18, [o.x, o.z, 0.75], [[['pebble', 'crumb'], ['clover', 'leaf']], [['clover', 'aphid'], ['pumpkin_seed', 'crumb']], [['ruby', 'emerald'], ['crystal_shard', 'pebble']], [['ant_eggs'], ['larva', 'ant_eggs']], [['sugar_cube', 'gumdrop'], ['popcorn', 'peanut']]][i], 0.024, 0.042, 0.26));
    within(1);
  }

  // ==== 3. Lost and found: all that ever fell through the floor, 20 to 50 cm ====
  {
    lid(2, 'manhole_cover', 1.2, 0.09);
    const s = SHAFTS[2];
    sign(50, s.x - s.way[0] * 1.9 + 0.75, s.z - s.way[1] * 1.9 + 0.7, Math.atan2(-s.way[0], -s.way[1]));
    // the hill of junk, with a sun on top
    const up = ['key', 'crayon', 'yo_yo', 'dice', 'bottle_cap', 'golf_ball', 'toy_car', 'pocket_watch', 'tennis_ball', 'compass', 'soda_can', 'baseball', 'rubber_duck', 'alarm_clock', 'garden_glove', 'piggy_bank'];
    for (let i = 0; i < 74; i += 1) { const t = i / 73; const w = winding(JUNK, 0.03 + t * 0.94); const off = R.range(-0.2, 0.2); tryPut(up[Math.min(15, Math.floor(t * 13 + R() * 3))], w.x + sin(w.a) * off, w.z + cos(w.a) * off, { need: [lerp(0.05, 0.1, t), lerp(0.09, 0.19, t)], space: 0.6 }); }
    sun(JUNK.x, JUNK.z, 0.55);
    climb('the hill of lost things', 0, 0.55, spiral(JUNK, 15));
    // the big finds, each in a clearing
    one('treasure_chest', -2.4, 9.4, 0.46, { rot: -2.4 });
    one('old_tv', -9.6, 11.8, 0.55, { rot: 1.7 });
    one('gramophone', -1.0, 11.6, 0.5, { rot: -1.9 });
    one('bathtub', -4.6, 18.6, 0.8, { rot: 1.3 });
    one('anvil', -7.9, 8.6, 0.36);
    ring(['teddy_bear', 'tin_robot'], 7, -4.6, 18.6, 1.35, { need: [0.2, 0.32], space: 0.8 });
    ring(['teacup', 'teapot'], 8, -1.0, 11.6, 0.95, { need: [0.1, 0.2], space: 0.8 });
    ring(['coin', 'gold_ring', 'goblet', 'old_coin'], 16, -2.4, 9.4, 0.72, { need: [0.06, 0.13], space: 0.6 });
    // roots from above, worms below
    [[1.3, 12.9, 1.4], [-0.2, 8.2, 2.2], [1.0, 16.9, 0.4]].forEach(([x, z, rot]) => one('root', x, z, 1.0, { rot }));
    strew(['earthworm', 'grub', 'centipede', 'glow_worm'], 24, [WORMS.x, WORMS.z, 1.9], 0.1, 0.24);
    strew(['potato', 'beet', 'carrot', 'truffle', 'flower_bulb', 'radish'], 30, [WORMS.x, WORMS.z, 2.4], 0.07, 0.2);
    one('spider', WORMS.x, WORMS.z, 0.42);
    // the shelf
    path('the high shelf', 0.8, [[-9.9, 13.1], ...SHELF.road, [-8.6, 18.3]], 0.35);
    row(['toy_drum', 'toy_boat', 'soccer_ball', 'trophy', 'basketball', 'teddy_bear', 'garden_gnome'], 9, [-8.2, 18.6], [-2.4, 19.9], { need: [0.2, 0.42], space: 0.8 });
    sun(-7.1, 19.2, 0.5);
    strew(['yo_yo', 'baseball', 'crayon', 'toy_car', 'dice'], 26, [-5.4, 18.9, 3.2, 1.3], 0.07, 0.15);
    // the parlour: somebody lives very well down here
    const p = PARLOUR;
    path('the parlour', 1.2, [[-6.2, 10.7], ...PARLOUR_ROAD, [p.x + 0.4, p.z + 0.5]], 0.4);
    one('armchair', p.x - 1.0, p.z - 0.55, 0.56, { rot: 0.9 });
    one('floor_lamp', p.x - 1.35, p.z + 0.5, 0.52);
    one('old_tv', p.x + 0.9, p.z - 1.1, 0.42, { rot: -0.9 });
    one('gramophone', p.x + 0.1, p.z + 1.45, 0.44, { rot: 2.6 });
    strew(['storybook', 'teacup', 'telephone', 'teapot', 'pocket_watch', 'cookie', 'cupcake', 'piggy_bank', 'alarm_clock'], 34, [p.x, p.z, 1.8], 0.1, 0.3);
    sun(p.x - 0.1, p.z - 0.1, 0.5);
    // and all over the floor
    const all = [LOST.x, LOST.z, 6.9];
    strew(['coin', 'key', 'bottle_cap', 'button', 'dice', 'marble', 'crayon', 'golf_ball', 'clothespin', 'pebble', 'gold_ring', 'acorn', 'walnut'], 150, all, 0.05, 0.1);
    strew(['toy_car', 'yo_yo', 'tennis_ball', 'pocket_watch', 'compass', 'soda_can', 'spoon', 'teacup', 'jam_jar', 'baseball', 'rubber_duck', 'glowcap', 'alarm_clock'], 130, all, 0.085, 0.18);
    strew(['piggy_bank', 'garden_glove', 'telephone', 'spanner', 'lost_boot', 'rain_boot', 'cog', 'teapot', 'storybook', 'toy_drum', 'lantern', 'glowcaps', 'mole', 'frisbee', 'toy_boat', 'birdhouse'], 74, all, 0.15, 0.3);
    strew(['hard_hat', 'tin_robot', 'teddy_bear', 'garden_gnome', 'basketball', 'bucket', 'watering_can', 'skateboard', 'banjo', 'straw_hat', 'bat', 'trophy', 'rock'], 40, all, 0.26, 0.48);
    strew(['milk_can', 'wooden_crate', 'gramophone', 'anvil', 'cooler', 'beehive'], 8, all, 0.45, 0.75);
    heaps(12, 24, all, [['coin', 'gold_ring'], ['button', 'dice'], ['marble', 'gumdrop'], ['bottle_cap', 'key'], ['crayon', 'clothespin'], ['golf_ball', 'marble']], 0.06, 0.11, 0.72);
    within(2);
  }

  // ==== 4. The big dig: three terraces of bones, 50 cm to 1.3 m ====
  {
    lid(3, 'ammonite', 1.24, 0.34);
    const spot = (a, q) => digAt(a, q);
    // the great skeleton at the bottom of the pit, under lamps
    one('dino_skeleton', DIG.x - 3.4, DIG.z + 2.4, 1.5, { rot: 0.7 });
    [[0.9, 5.6], [2.7, 5.9], [4.6, 5.4]].forEach(([a, q]) => one('work_lamp', ...spot(a, q), 0.95));
    [[1.2, 10.2], [2.9, 9.8], [5.4, 9.9], [0.2, 14.6], [3.8, 14.4]].forEach(([a, q]) => one('work_lamp', ...spot(a, q), 0.85));
    one('trex_skull', ...spot(2.3, 9.4), 1.15, { rot: 2.3 });
    one('triceratops_skull', ...spot(4.4, 9.6), 1.3, { rot: 4.6 });
    one('mammoth_skull', ...spot(3.2, 13.9), 1.45, { rot: 3.4 });
    one('ribcage', ...spot(1.6, 13.6), 1.4, { rot: 0.4 });
    one('excavator', ...spot(5.0, 14.2), 2.1, { rot: 1.0 });
    one('buried_car', ...spot(2.4, 14.8), 1.7, { rot: 2.2 });
    [[3.7, 9.7], [1.9, 9.4]].forEach(([a, q]) => one('long_ladder', ...spot(a, q), 1.25, { rot: a + 1.2 }));
    // a nest
    const nest = spot(5.7, 9.6);
    ring('dino_egg', 9, ...nest, 0.85, { need: [0.3, 0.45], space: 0.7 });
    strew('dino_egg', 5, [...nest, 0.5], 0.25, 0.4, { space: 0.7 });
    // the mine railway round the upper terrace
    for (let i = 0; i < 9; i += 1) { const a = 4.6 + i * 0.205; const [x, z] = spot(a, 12.9); const [x2, z2] = spot(a + 0.05, 12.9); put('rail_track', x, z, { rot: facing(x2 - x, z2 - z) - Math.PI / 2, scale: 0.92 }); }
    [4.7, 5.2, 5.8].forEach((a) => one('minecart', ...spot(a, 12.9), R.range(0.95, 1.2), { y: 0.13, rot: a + Math.PI / 2 }));
    [[0.55, 14.9], [2.05, 15.3], [3.45, 15.2]].forEach(([a, q]) => one('support_frame', ...spot(a, q), 1.6, { rot: a }));
    // the camp behind the ridge
    const c = CAMP;
    path('the camp', 2.4, [[-38.9, -3.4], ...CAMP_ROAD, [c.x + 0.4, c.z + 0.3]], 1.1);
    one('tent', c.x - 1.9, c.z - 1.5, 1.5, { rot: 0.9 });
    sun(c.x - 0.2, c.z + 0.4, 1.05);
    ring(['garden_chair', 'cooler', 'wooden_crate'], 6, c.x - 0.2, c.z + 0.4, 1.7, { need: [0.5, 0.85], space: 0.8 });
    one('floor_lamp', c.x + 2.1, c.z - 1.6, 0.9);
    strew(['lemonade', 'sandwich', 'pie', 'teapot', 'banjo', 'lantern', 'storybook'], 30, [c.x, c.z, 3.4], 0.2, 0.5);
    strew(['barrel', 'shovel', 'pickaxe', 'dynamite', 'jackhammer', 'bicycle'], 14, [c.x, c.z, 3.6], 0.45, 0.95);
    sun(...spot(2.7, 8.4), 0.95);
    sun(...spot(0.95, 2.6), 0.95);
    // bones and tools on every step
    const steps = [[DIG.x - 2, DIG.z, 17.6, 15.4]];
    steps.forEach((all) => {
      strew(['bone', 'shark_tooth', 'trilobite', 'amber', 'dig_brush', 'leaf_fossil', 'ammonite', 'pebble', 'crystal_shard'], 170, all, 0.13, 0.27);
      strew(['bone', 'ammonite', 'fish_fossil', 'trilobite', 'dino_egg', 'dynamite', 'hard_hat', 'lantern', 'spanner', 'cog', 'geode', 'rock', 'leaf_fossil'], 165, all, 0.22, 0.46);
      strew(['vertebra', 'pickaxe', 'shovel', 'footprint', 'bucket', 'jackhammer', 'wooden_crate', 'lava_rock', 'fish_fossil', 'dino_egg', 'big_bone', 'crystals'], 96, all, 0.4, 0.8);
      strew(['big_bone', 'mammoth_tusk', 'barrel', 'wheelbarrow', 'trex_skull', 'minecart', 'boulder', 'footprint', 'vertebra', 'sleeper'], 52, all, 0.7, 1.25);
      strew(['ribcage', 'triceratops_skull', 'mammoth_tusk', 'boulder', 'stalagmite'], 14, all, 1.2, 1.9);
      strew(['centipede', 'salamander', 'bat', 'spider', 'mole'], 20, all, 0.24, 0.55);
    });
    heaps(12, 24, [DIG.x - 2, DIG.z, 15.5, 13.5], [['ammonite', 'trilobite'], ['amber', 'crystal_shard'], ['bone', 'shark_tooth'], ['pyrite', 'geode'], ['bone', 'pebble'], ['dynamite', 'spanner']], 0.16, 0.29, 1.8);
    within(3);
  }

  // ==== 5. The temple of the scarab, 1.3 to 2.8 m ====
  {
    lid(4, 'sun_disc', 1.22, 0.62);
    const T = TEMPLE.floor;
    const P = PYRAMID;
    // the pyramid: a stair for giants, treasure on every step, the sun on top
    climb('the pyramid', 1.8, 3.4, [[P.x, P.z + 16], [P.x, P.z + 13.9], [P.x, P.z + 9], [P.x, P.z + 5], [P.x, P.z + 0.6]]);
    clear([[P.x, P.z + 16.5], [P.x, P.z + 3]], 1.8);
    sun(P.x, P.z - 0.4, 2.1);
    [1, -1].forEach((s) => { one('brazier', P.x + s * 2.6, P.z + 2.6, 1.3); one('sphinx', P.x + s * 5.4, P.z + 15.4, 2.6, { rot: 0 }); one('brazier', P.x + s * 3.6, P.z + 17.2, 1.5); one('obelisk', P.x + s * 8.6, P.z + 16.4, 3.0, { rot: 0 }); });
    P.tiers.slice(0, 4).forEach((t, i) => { const r = (t + P.tiers[i + 1]) / 2; const y = T + P.step * (i + 1); [[1, 0], [-1, 0], [0, -1]].forEach(([dx, dz]) => { for (let k = 0; k < 6; k += 1) { const o = lerp(-r, r, (k + 0.5) / 6); const id = R.pick(['amphora', 'gold_scarab', 'canopic_jar', 'gold_mask', 'goblet', 'idol', 'crown']); one(id, P.x + dx * r + (dx ? 0 : o), P.z + dz * r + (dz ? 0 : o), R.range(0.75, 1.35), { level: y, rot: Math.atan2(dx, dz) }); } }); });
    // the way of columns from the west to the gate of the treasury
    [-1, 1].forEach((s) => [0, 1, 2].forEach((i) => { const [x, z] = [-34 + s * 4.4, -61.6 - i * 3.9]; if (i !== 1 || s < 0) one('column', x, z, 2.7, { rot: 0 }); else one('broken_column', x, z, 1.9); }));
    one('temple_gate', -34, -72.6, 4.9, { rot: 0 });
    const t = TREASURY;
    climb('the treasury', 0, 3.2, [[-34, -64], [-34, -72.4], [t.x, t.z + 1]]);
    clear([[-34, -61], [-34, -73], [t.x, t.z]], 1.6);
    one('sarcophagus', t.x, t.z - 2.7, 2.3, { rot: 0 });
    sun(t.x, t.z + 0.4, 2.2);
    ring('gold_pile', 6, t.x, t.z, 4.2, { need: [1.3, 2.2], space: 0.7 });
    strew(['gold_bar', 'goblet', 'crown', 'gold_scarab', 'ruby', 'emerald', 'gold_mask', 'treasure_chest'], 52, [t.x, t.z, 5.2], 0.6, 1.4, { space: 0.8 });
    // the gallery on the west side
    climb('the gallery', 0, 3.4, [[-39.8, -64.8], ...GALLERY.road, [-50.2, -50], [-51.4, -44]]);
    clear([[-39.8, -64.8], ...GALLERY.road, [-50.2, -50], [-51.4, -44]], 1.6);
    sun(-51.2, -42.4, 2.2);
    row(['stone_head', 'stone_tablet'], 6, [-50.4, -61], [-53.8, -39], { need: [1.4, 2.4], rot: Math.PI / 2, space: 0.7 });
    // the lake, with the boat of the sun
    one('solar_boat', LAKE.x + 1.5, LAKE.z - 0.5, 3.1, { rot: 1.35 });
    strew(['axolotl', 'lily_pad', 'cave_crab'], 24, [LAKE.x, LAKE.z, 11, 4.6], 0.55, 1.5, { wet: true });
    ring(['lily_pad', 'axolotl'], 9, LAKE.x, LAKE.z, 5.2, { need: [0.7, 1.4], wet: true });
    // the chariot race and the bell
    [[-12.5, -40, 0.5], [-9.4, -46, 0.1], [-11.8, -52.5, -0.3]].forEach(([x, z, rot]) => one('chariot', x, z, R.range(1.7, 2.2), { rot }));
    one('temple_bell', -14, -62, 1.7);
    [[-42.4, -40.5], [-17, -31], [-20.4, -66.5], [-41.6, -56.5]].forEach(([x, z]) => one('fallen_column', x, z, R.range(2, 2.6)));
    ring('brazier', 8, TEMPLE.x + 1, TEMPLE.z, 23.4, { need: [1.2, 1.8], turn: 0.3 });
    const all = [TEMPLE.x, TEMPLE.z, 25];
    strew(['gold_scarab', 'goblet', 'amphora', 'bone', 'crown', 'gold_bar', 'canopic_jar', 'pebble', 'rock', 'ruby'], 165, all, 0.35, 0.7);
    strew(['amphora', 'canopic_jar', 'idol', 'gold_mask', 'gold_scarab', 'sword', 'treasure_chest', 'crown', 'shield', 'glowcaps', 'emerald'], 165, all, 0.6, 1.15);
    strew(['stone_tablet', 'gold_pile', 'shield', 'temple_bell', 'idol', 'sword', 'amphora', 'stone_head', 'treasure_chest'], 130, all, 1.0, 1.8, { space: 0.7 });
    strew(['sarcophagus', 'stone_head', 'broken_column', 'chariot', 'sun_disc', 'brazier', 'gold_pile'], 60, all, 1.7, 2.7, { space: 0.7 });
    strew(['sphinx', 'obelisk', 'column', 'fallen_column'], 12, all, 2.6, 3.8);
    strew(['corn_snake', 'salamander', 'spider', 'garter_snake', 'bat', 'gold_scarab'], 26, all, 0.6, 1.3);
    heaps(12, 24, [TEMPLE.x, TEMPLE.z, 22], [['old_coin', 'gold_ring'], ['ruby', 'emerald'], ['gold_bar', 'goblet'], ['old_coin', 'crown'], ['gold_scarab', 'ruby'], ['bone', 'amber']], 0.38, 0.72, 3.4);
    within(4);
  }

  // ==== 6. The glowing deep, 2.8 to 5 m ====
  {
    lid(5, 'diamond', 1.72, 0.9);
    // the island of crystal, to jump or to climb
    const m = MESA;
    climb('the crystal terrace', 3.6, 6, [[36.5, -66.4], ...MESA_ROAD, [m.x - 5, m.z - 0.5], [m.x, m.z]]);
    clear([[38, -66.3], ...MESA_ROAD, [m.x - 4, m.z]], 2.6);
    sun(m.x + 0.6, m.z, 4);
    ring('crystal_spire', 7, m.x, m.z, 8.4, { need: [3.6, 5.6], space: 0.6 });
    strew(['geode', 'pink_crystals', 'crystals', 'diamond'], 24, [m.x, m.z, 8], 1.4, 3);
    // up the round rock
    climb('the lookout rock', 0, 3.8, spiral(SPIRE, 17));
    clear(spiral(SPIRE, 17), 1.6);
    sun(SPIRE.x, SPIRE.z, 3.6);
    for (let i = 0; i < 26; i += 1) { const w = winding(SPIRE, 0.04 + (i / 25) * 0.9); const off = R.range(-1.5, 1.5); one(R.pick(['pyrite', 'crystals', 'geode', 'glow_worm', 'snail_shell']), w.x + sin(w.a) * off, w.z + cos(w.a) * off, R.range(0.8, 1.7)); }
    // the pool
    strew(['axolotl', 'cave_crab', 'lily_pad'], 26, [POOL.x, POOL.z, 6.4], 1.2, 3, { wet: true });
    ring(['tall_mushroom', 'giant_mushroom'], 9, POOL.x, POOL.z, 12.6, { need: [2.8, 5.2], space: 0.7 });
    ring('bouncy_mushroom', 4, POOL.x, POOL.z, 10.9, { scale: 2.6, turn: 0.4, space: 0.8, gate: 9 });
    [[27, -56], [66, -44], [44, -27]].forEach(([x, z]) => tryPut('bouncy_mushroom', x, z, { scale: 3.2, gate: 9 }));
    // the shelf by the west wall
    const p = PERCH;
    strew(['meteorite', 'geode', 'crystals'], 12, [p.x, p.z, 6.4], 2.2, 4.4);
    sun(p.x, p.z, 3.8);
    [[31, -73.5], [38, -72.5]].forEach(([x, z]) => put('bouncy_mushroom', x, z, { scale: 3, gate: 9 })); // the only way up there
    const all = [GLOW.x, GLOW.z, 29];
    strew(['giant_mushroom', 'crystal_spire', 'crystal_beam', 'tall_mushroom'], 30, all, 4.2, 7);
    strew(['tall_mushroom', 'stalagmite', 'crystal_beam', 'giant_mushroom', 'crystal_spire', 'meteorite', 'mammoth_skull'], 56, all, 2.7, 4.4);
    strew(['pink_crystals', 'crystals', 'geode', 'stalagmite', 'snail_shell', 'pyrite', 'spider', 'toadstool'], 110, all, 1.6, 2.9);
    strew(['crystals', 'pink_crystals', 'geode', 'pyrite', 'ruby', 'emerald', 'amber', 'glowcaps', 'mushroom', 'snail_shell', 'ammonite'], 190, all, 0.95, 1.8);
    strew(['glowcaps', 'crystal_shard', 'pyrite', 'ruby', 'emerald', 'glowcap', 'pebble', 'trilobite'], 170, all, 0.6, 1.1);
    strew(['bat', 'glow_worm', 'centipede', 'cave_crab', 'pill_bug', 'dragonfly', 'spider'], 44, all, 0.9, 2.4);
    heaps(11, 24, [GLOW.x, GLOW.z, 25], [['ruby', 'crystal_shard'], ['glowcap', 'glowcaps'], ['emerald', 'crystals'], ['pyrite', 'amber'], ['snail_shell', 'ammonite'], ['geode', 'pink_crystals']], 0.75, 1.35, 5.4);
    within(5);
  }

  // ==== 7. The core: lava, volcanoes, and the heart of the earth, 5 to 9.3 m ====
  {
    const h = HEART;
    one('earth_core', h.x, h.z, 9.3, { y: -0.6 });
    climb("the earth's core", 0, 12, [at(h, -0.5, 25), at(h, -0.5, 17), at(h, -0.5, 11), at(h, -0.5, 6)].map(([x, z]) => [x, z]));
    clear([at(h, -0.5, 26), at(h, -0.5, 6)], 4);
    clear([at(h, 2.1, 26), at(h, 2.1, 6)], 4);
    VOLCANOES.forEach((v, i) => {
      climb(i ? 'the small volcano' : 'the great volcano', 0, 6.4, spiral(v, 19, 0.97));
      clear(spiral(v, 19), 2.6);
      sun(v.x, v.z, 6.2);
      for (let k = 0; k < 22; k += 1) { const w = winding(v, 0.05 + (k / 21) * 0.88); const off = R.range(-2.2, 2.2); one(R.pick(['lava_rock', 'obsidian', 'lava_bomb', 'magma_geode']), w.x + sin(w.a) * off, w.z + cos(w.a) * off, R.range(1.5, 3.2)); }
    });
    one('boring_machine', 58, 41, 7, { rot: 0.6 });
    one('lava_arch', 60, 66, 6, { rot: 0.8 });
    one('lava_arch', 88, 72, 7.4, { rot: 2.2 });
    one('meteorite', 86, 34, 8.4);
    one('dino_skeleton', 70, 51, 8, { rot: 0.9 });
    ring('fire_crystal', 9, h.x, h.z, 23.5, { need: [4, 6.5], space: 0.6, turn: 0.5 });
    // giants of the upper terrace: what one sees first on coming down
    [[44, 22], [60, 17], [76, 20], [90, 28]].forEach(([x, z]) => { if (z < TERRACE(x) - 5) tryPut('basalt_columns', x, z, { need: [5.5, 8] }); });
    sun(70, 26, 5.5);
    const all = [CORE.x, CORE.z, 47];
    strew(['basalt_columns', 'small_volcano', 'steam_vent', 'fire_crystal'], 13, all, 7, 9.2);
    strew(['small_volcano', 'steam_vent', 'fire_crystal', 'basalt_columns', 'magma_geode', 'meteorite', 'fire_crab', 'boring_machine'], 46, all, 5.4, 7.2, { space: 0.6 });
    strew(['magma_geode', 'fire_crystal', 'steam_vent', 'basalt_columns', 'meteorite', 'magma_slug', 'fire_crab', 'small_volcano', 'trex_skull'], 100, all, 4, 5.6, { space: 0.6 });
    strew(['lava_bomb', 'magma_geode', 'obsidian', 'lava_rock', 'trex_skull', 'boulder', 'magma_slug', 'fire_crab'], 130, all, 2.6, 4.2, { space: 0.65 });
    strew(['lava_rock', 'obsidian', 'lava_bomb', 'geode', 'pyrite', 'ruby', 'diamond'], 170, all, 1.5, 2.7, { space: 0.7 });
    ring(['ruby', 'diamond', 'emerald'], 18, h.x, h.z, 11, { need: [1.6, 2.8], space: 0.5 });
    heaps(9, 24, [CORE.x, CORE.z, 38], [['ruby', 'lava_rock'], ['pyrite', 'obsidian'], ['diamond', 'emerald'], ['lava_rock', 'crystal_shard']], 1.4, 2.4, 9);
    within(6);
  }

  // stones hanging from the roofs, too high for anyone
  [[LOST, 14, 0.25, 0.7], [DIG, 26, 0.5, 1.6], [TEMPLE, 34, 1.2, 3.4], [GLOW, 44, 1.6, 5], [CORE, 60, 2.4, 9]].forEach(([p, n, from, to], i0) => {
    for (let i = 0; i < n; i += 1) {
      const [x, z] = at(p, R() * TAU, Math.sqrt(R()) * p.r * 0.9);
      const g = ground.grid(x, z);
      const roof = g.roof[Math.round((z - g.z0) / g.cell) * g.nx + Math.round((x - g.x0) / g.cell)];
      const id = p === GLOW ? R.pick(['crystals', 'stalagmite', 'pink_crystals']) : 'stalagmite';
      const need = R.range(from, to);
      if (Number.isFinite(roof) && roof - ground.height(x, z) > to * 2.4) put(id, x, z, { need: [need, need], level: roof + need * 0.12, pitch: Math.PI, ghost: true, plug: true });
    }
    within(i0 + 2);
  });

  settle(flip, land);
  start.y = land.height(start.x, start.z);
  return { items: out, climbs, start, flip, seed };
}

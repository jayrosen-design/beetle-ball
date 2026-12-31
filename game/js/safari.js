// Level 3, laid out by hand: the Serengeti, where dung beetles come from, until the ball is big enough to roll up the sky. Behind it lies a theme park.
// Metres, as in plains.js: x runs east, z runs south. Everything is written for the unmirrored level; half of all runs are mirrored at the end.
import { winding } from './land.js';
import { sideOf } from './level.js';
import placing from './placing.js';
import {
  EDGE, GULLY, HOLE, KOPJE, LAGOON, LEVEL, MIDWAY, PASSES, Plains, RAILS, STREAM, TOWER, TRACKS, WALL, coaster, corner, panel, pieces, polar,
} from './plains.js';
import {
  TAU, clamp, random,
} from './util.js';

const { sin, cos, PI } = Math;
const OPENS = 1.5; // the ball that takes the first piece of the sky
const FINALE = 8.6;

/** Places to begin. */
const STARTS = [
  { name: 'the dung pile', x: 0.4, z: 0.8, face: -2.2 },
  { name: 'the termite hill', x: -5.2, z: 6.4, face: -1.2 },
  { name: 'the weaver tree', x: 4.4, z: 5.2, face: 0.6 },
  { name: 'the hippo path', x: 8.4, z: -2.6, face: 2.0 },
];

// what lies about, by size
const CRUMBS = ['termite', 'termite', 'termite', 'bead', 'bead', 'pebble', 'pebble', 'ladybug', 'sunflower_seed', 'pumpkin_seed', 'petal'];
const BITS = ['droppings', 'droppings', 'droppings', 'marula', 'marula', 'leaf', 'honey_bee', 'click_beetle', 'velvet_ant', 'peanut', 'ant'];
const HANDFULS = ['acacia_thorn', 'acacia_thorn', 'dung_friend', 'dung_friend', 'locust', 'locust', 'acacia_pod', 'marula', 'marula', 'feather', 'grasshopper', 'hercules_beetle', 'fritillary', 'snail_shell'];
const HANDS = ['acacia_pod', 'acacia_pod', 'porcupine_quill', 'porcupine_quill', 'tin_mug', 'dung_ball', 'dung_ball', 'monarch', 'swallowtail', 'mantis', 'anole', 'mouse', 'treefrog', 'dung_rival'];
const SMALL = ['zebra_dung', 'zebra_dung', 'ostrich_egg', 'ostrich_egg', 'mbira', 'walkie_talkie', 'binoculars', 'scorpion', 'scorpion', 'weaver', 'weaver', 'bead_necklace', 'everlasting', 'everlasting', 'chameleon', 'agama', 'baobab_fruit', 'camera', 'canteen', 'ostrich_feather', 'bone'];
const MIDDLE = ['sun_rock', 'sun_rock', 'meerkat', 'meerkat', 'gourd', 'gazelle_skull', 'carved_giraffe', 'safari_hat', 'sausage_fruit', 'weaver_nest', 'fire_lily', 'tortoise', 'guinea_fowl', 'guinea_fowl', 'woven_basket', 'gold_grass', 'gold_grass', 'clay_pot', 'elephant_dung', 'elephant_dung', 'hiking_boot'];
const LARGE = ['cooking_pot', 'suitcase', 'djembe', 'desert_rose', 'desert_rose', 'monkey', 'monkey', 'green_tuft', 'green_tuft', 'vulture', 'pangolin', 'aloe', 'aloe', 'porcupine', 'lion_cub', 'buffalo_skull', 'crowned_crane', 'supply_crate', 'red_grass', 'red_grass', 'gazelle', 'zebra_foal', 'aardvark', 'hyena'];
const BIG = ['warthog', 'warthog', 'cheetah', 'wildebeest', 'wildebeest', 'zebra', 'zebra', 'ostrich', 'whistling_thorn', 'whistling_thorn', 'termite_mound', 'termite_mound', 'baby_elephant', 'buffalo', 'kopje_rock', 'balancing_rock'];
const ROCKS = ['sun_rock', 'kopje_rock', 'flat_stone', 'balancing_rock', 'boulder'];
const TREES = ['acacia', 'acacia', 'fever_tree', 'sausage_tree', 'candelabra', 'dead_tree', 'whistling_thorn'];
// and in the park
const SWEETS = ['ice_cream', 'pretzel', 'hot_dog', 'cotton_candy', 'snow_cone', 'lollipop', 'popcorn_box', 'park_cup'];
const PRIZES = ['plush_beetle', 'plush_beetle', 'plush_lion', 'foam_hand', 'gift_bag', 'snow_globe', 'beetle_ears', 'park_balloon', 'sunglasses'];
const PEOPLE = ['tourist', 'tourist', 'visitor', 'visitor', 'visitor', 'grandpa', 'kid', 'kid', 'pushchair'];
const STANDS = ['popcorn_cart', 'ice_cream_cart', 'balloon_stand', 'photo_board', 'prize_wheel', 'claw_machine', 'high_striker', 'souvenir_stall'];
const GREENS = ['palm', 'palm', 'palm', 'topiary_elephant', 'topiary', 'hedge', 'magnolia', 'oak_tree', 'maple'];
const TALL = ['palm', 'palm', 'magnolia', 'oak_tree', 'maple', 'pine'];

const spiral = (hill, n, to = 1) => Array.from({ length: n }, (_, i) => { const p = winding(hill, (i / (n - 1)) * to); return [p.x, p.z]; });

export default function safari(kinds, land, seed) {
  const R = random(seed * 17 + 11);
  const flip = sideOf(seed);
  const ground = Plains.of(1);
  const start = { ...STARTS[Math.floor(R() * STARTS.length)] };
  const {
    out, climbs, put, tryPut, scatter, ring, row, trail, fence, board, sign, sun, hue, climb, clear, path, keep, settle,
  } = placing(kinds, ground, R, start);
  /** Things of a size in a round or oval area: ids, how many, [x, z, rx, rz], smallest and largest ball that takes them. */
  const strew = (ids, n, area, from, to, o = {}) => scatter(ids, n, area, { need: [from, to], ...o });
  /** One thing of a given size. */
  const one = (id, x, z, need, o = {}) => put(id, x, z, { need: [need, need], ...o });
  /** Drops n things around the middle, between two distances. */
  const roam = (ids, n, r0, r1, o = {}) => {
    for (let i = 0; i < n; i += 1) for (let t = 0; t < 10; t += 1) { const [x, z] = polar(R() * TAU, Math.sqrt(R.range(r0 * r0, r1 * r1))); if (tryPut(R.pick(ids), x, z, { ...o, tint: o.plain ? null : hue() })) break; }
  };
  /** A herd on the move: all face about the same way. */
  const herd = (id, n, x, z, wide, from, to, o = {}) => { const way = R() * TAU; for (let i = 0; i < n; i += 1) for (let t = 0; t < 8; t += 1) if (tryPut(id, x + R.range(-wide, wide), z + R.range(-wide, wide) * 0.7, { need: [from, to], rot: way + R.range(-0.5, 0.5), space: 0.8, ...o })) break; };
  const at = (x, z, a, r) => [x + sin(a) * r, z + cos(a) * r];
  const towards = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
  /** All that has been put down since the last call belongs to this part of the level: 0 the savanna, 1 the park, which stays out of sight as long as the sky stands. */
  let [things, ways] = [0, 0];
  const within = (place) => {
    out.slice(things).forEach((t) => { t.place = place; }); // eslint-disable-line no-param-reassign
    climbs.slice(ways).forEach((c) => { c.place = place; }); // eslint-disable-line no-param-reassign
    [things, ways] = [out.length, climbs.length];
  };

  // ==== the savanna ====

  // -- the painted sky: nobody has noticed yet --
  const wall = Array.from({ length: WALL.n }, (_, i) => { const [a, x, z] = panel(i); return put('sky_panel', x, z, { rot: a + PI, level: WALL.high - 0.01, gate: OPENS, plug: true, exact: true }).n; });
  PASSES.forEach((a, i) => { path(['the south rise', 'the river rise', 'the north rise', 'the kopje rise', 'the west rise'][i], 5, [polar(a + 0.1, 21), polar(a, 26), polar(a, 33)], 1.3); });

  // -- where the run begins: droppings, crumbs, and trails that lead away --
  const nest = (x, z, share = 1) => {
    const n = (v) => Math.round(v * share);
    scatter(CRUMBS, n(96), [x, z, 0.95], { space: 1.15 });
    scatter(BITS, n(40), [x, z, 1.25], { space: 1.1 });
    scatter(HANDFULS, n(22), [x, z, 1.7]);
    const a = R() * TAU;
    R.shuffle(['termite', 'bead', 'pebble', 'sunflower_seed', 'ladybug']).forEach((id, i) => trail(id, n(12), ...at(x, z, a + i * 1.26, 0.2), a + i * 1.26));
    R.shuffle(['droppings', 'marula', 'leaf', 'droppings']).forEach((id, i) => trail(id, n(9), ...at(x, z, a + i * 1.6, 0.5), a + i * 1.6 + 0.6));
  };
  nest(start.x, start.z);
  STARTS.forEach((s) => { if (s.name !== start.name) nest(s.x, s.z, 0.45); });
  {
    const [x, z] = [0.4, 0.8]; // the pile itself, and the neighbours at work on it
    one('elephant_dung', x + 1.5, z + 0.5, 0.5);
    one('elephant_dung', x + 1.15, z + 1.05, 0.36);
    one('elephant_dung', x + 1.75, z - 0.1, 0.26);
    one('zebra_dung', x - 1.3, z - 0.7, 0.16);
    ring('dung_friend', 7, x + 1.45, z + 0.5, 0.75);
    trail('dung_friend', 6, x + 0.6, z + 1.2, 0.7, { gap: 3 });
    scatter(['droppings', 'dung_ball', 'zebra_dung'], 26, [x + 1.4, z + 0.5, 1.3], { need: [0.022, 0.12] });
    scatter('dung_rival', 4, [x - 1.6, z + 1.4, 1.1]);
  }
  // elephant footprints: one bowl of leftovers after another, down to the water
  for (let i = 0; i < 9; i += 1) { const t = i / 8; const [x, z] = [1.6 + t * 9.6 + (i % 2 ? 0.55 : -0.55) * 0.5, -0.9 - t * 3.4 + (i % 2 ? 0.55 : -0.55)]; scatter([R.pick(['marula', 'droppings', 'bead', 'termite']), R.pick(['acacia_thorn', 'marula', 'pebble'])], 11, [x, z, 0.34], { close: true, space: 0.7 }); }

  // -- the old termite hill: a ledge winds to the top --
  {
    const steps = ['termite', 'termite', 'droppings', 'marula', 'acacia_thorn', 'locust', 'dung_friend', 'acacia_pod', 'tin_mug', 'dung_ball', 'scorpion', 'ostrich_egg'];
    for (let i = 0; i < 88; i += 1) { const t = i / 87; const p = winding(TOWER, t * 0.97); const off = R.range(-0.17, 0.17); tryPut(steps[clamp(Math.floor(t * steps.length + R.range(-1, 1)), 0, steps.length - 1)], p.x + sin(p.a) * off, p.z + cos(p.a) * off, { space: 0.6 }); }
    sun(TOWER.x, TOWER.z, 0.6, { rot: 0.4 });
    ring('termite', 14, TOWER.x, TOWER.z, 0.5);
    climb('the termite hill', 0, 0.5, spiral(TOWER, 17));
    clear(spiral(TOWER, 17), 0.25);
    ring(['termite_mound', 'termite_mound', 'aloe'], 7, TOWER.x, TOWER.z, 4.3, { need: [0.4, 1.0], turn: 0.5 });
    ring(['agama', 'scorpion', 'chameleon'], 8, TOWER.x, TOWER.z, 3.5, { turn: 0.2 });
    // a town of smaller ones around it
    for (let i = 0; i < 11; i += 1) { const a = 3.1 + i * 0.42; const [x, z] = at(TOWER.x, TOWER.z, a, 5.6 + (i % 3) * 1.3); tryPut('termite_mound', x, z, { need: [0.25 + (i % 4) * 0.3, 0.4 + (i % 4) * 0.35] }); scatter('termite', 9, [x, z, 0.9]); }
  }

  // -- the lion rock --
  {
    const steps = ['meerkat', 'agama', 'sun_rock', 'gazelle_skull', 'guinea_fowl', 'tortoise', 'aloe', 'gazelle_skull', 'lion_cub'];
    for (let i = 0; i < 46; i += 1) { const t = 0.05 + (i / 45) * 0.9; const p = winding(KOPJE, t); const off = R.range(-0.5, 0.5); tryPut(steps[clamp(Math.floor(t * steps.length + R.range(-1, 1)), 0, steps.length - 1)], p.x + sin(p.a) * off, p.z + cos(p.a) * off, { need: [0.12 + t * 0.2, 0.22 + t * 0.4], space: 0.7 }); }
    sun(KOPJE.x, KOPJE.z - 0.3, 1.35, { rot: 1 });
    ring('lion_cub', 5, KOPJE.x, KOPJE.z, 1.0, { need: [0.45, 0.6], turn: 0.4 });
    climb('the lion rock', 0, 1.3, spiral(KOPJE, 21));
    clear(spiral(KOPJE, 21), 0.6);
    ring(['kopje_rock', 'balancing_rock', 'sun_rock', 'candelabra'], 11, KOPJE.x, KOPJE.z, 8.2, { need: [0.9, 2.3], turn: 1.35, space: 0.6 });
    herd('lion', 4, KOPJE.x + 6.6, KOPJE.z - 5.5, 1.8, 1.25, 1.6);
    tryPut('plush_lion', KOPJE.x + 5.4, KOPJE.z - 7.2, { need: [0.5, 0.5] }); // it does not blink
    scatter('meerkat', 16, [KOPJE.x + 5.4, KOPJE.z + 6.2, 2.2]);
    scatter(['guinea_fowl', 'agama', 'aloe', 'sun_rock'], 24, [KOPJE.x, KOPJE.z, 10.5]);
  }
  // flat rocks piled up into steps
  {
    const [x, z] = [-25.2, -5.6];
    const [, , step] = [[4.4, 0.18], [3.1, 0.36], [1.8, 0.54]].map(([scale, top], i) => put('flat_stone', x + i * 0.2, z + i * 0.12, { scale, y: top - 0.21 * scale, ghost: i > 0 }));
    sun(x + 0.42, z + 0.25, 1.0, { on: step });
    sign(50, x + 3.2, z + 1.5, 1.2);
    climb('the flat rocks', 0.7, 2, [[x + 4.2, z], [x + 2.6, z + 0.1], [x + 1.2, z + 0.2], [x + 0.4, z + 0.24]]);
    keep(x + 3.2, z, 1);
  }

  // -- the waterhole: a flat rock for the flamingos, and a plank out to it --
  {
    const { x, z, r } = HOLE;
    const rock = put('flat_stone', x + 0.4, z - 0.4, { scale: 3, level: LEVEL - 0.15, rot: 1 });
    const top = LEVEL - 0.15 + 0.205 * 3;
    board('gangway', [x + 0.2, z + 1.2, top + 0.02], [x - 0.9, z + 6.6], { lip: 0.11 });
    sun(x + 0.5, z - 0.6, 1.1, { on: rock });
    scatter('flamingo', 7, [x + 0.4, z - 0.4, 1.4], { on: rock, need: [0.4, 0.62], space: 0.5 });
    climb('the flamingo rock', 0.3, 1.3, [[x - 1.1, z + 7.6], [x - 0.9, z + 6.6], [x + 0.2, z + 1.2], [x + 0.45, z + 0.2]]);
    scatter('hippo', 4, [x + 1.5, z - 1.2, 3.6], { wet: true, need: [1.7, 2.3] });
    scatter('crocodile', 3, [x - 1, z, 3.6], { wet: true, need: [1.3, 1.8] });
    scatter('flamingo', 15, [x, z, r + 0.4], { wet: true, need: [0.55, 0.8] });
    scatter('lily_pad', 12, [x, z, r], { wet: true });
    scatter(['mallard', 'egret'], 8, [x, z, r], { wet: true });
    put('dugout', x - 5.6, z - 1.8, { rot: 0.5 });
    clear([[x + 0.4, z + 7.6], [x + 2.6, z + 5.6], [x + 5.2, z + 3.4]], 1.5); // the shore a big ball rolls out at
    for (let i = 0; i < 15; i += 1) { const a = 0.9 + i * 0.36; tryPut(R.pick(['papyrus', 'papyrus', 'cattail', 'green_tuft']), ...at(x, z, a, r + 1.9 + R.range(-0.4, 0.8)), { need: [0.7, 1.8], space: 0.6 }); }
    ring(['treefrog', 'leopard_frog', 'crowned_crane', 'egret', 'box_turtle'], 20, x, z, r + 1.6, { turn: 0.1 });
    scatter(['crowned_crane', 'tortoise', 'monarch', 'dragonfly', 'treefrog', 'green_tuft'], 26, [x, z, r + 5]);
    STREAM.forEach(([a, b]) => { scatter(['papyrus', 'green_tuft', 'cattail'], 5, [a, b, 4.4], { need: [0.5, 1.7] }); scatter(['lily_pad', 'mallard'], 3, [a, b, 1.8], { wet: true }); });
    put('bridge', 24.6, -13.2, { rot: 0.72, scale: 1.4, level: -0.32 });
    clear([[22.4, -15.8], [24.6, -13.2], [26.9, -10.7]], 1);
  }

  // -- the gully: a way through between steep banks, under a fallen tree --
  {
    put('log', -4.45, -8.2, { rot: PI / 2, y: 0.74 });
    path('the gully', 0.8, GULLY, 0.42);
    sun(-3.55, -10.9, 0.75);
    GULLY.slice(1).forEach(([x, z], i) => { const [px, pz] = GULLY[i]; for (let k = 0; k < 13; k += 1) { const t = R(); tryPut(R.pick(['bone', 'dung_ball', 'scorpion', 'gazelle_skull', 'porcupine_quill', 'locust', 'sun_rock', 'zebra_dung']), px + (x - px) * t + R.range(-0.4, 0.4), pz + (z - pz) * t + R.range(-0.4, 0.4), { need: [0.05, 0.24], space: 0.2 }); } });
    herd('warthog', 4, -7.8, -16.4, 1.8, 0.75, 1.05);
    put('dead_tree', 4.6, -17.6, { scale: 0.8 });
    ring('vulture', 6, 4.6, -17.6, 1.5, { turn: 0.5 });
    put('buffalo_skull', 5.9, -18.8);
    scatter(['bone', 'bone', 'gazelle_skull'], 14, [5.4, -18.2, 2.2]);
  }

  // -- the camp: a table to climb, tents, a fire, and a rug with somebody's whole luggage on it --
  {
    const [x, z] = [10.8, 15.6];
    const y = ground.height(x - 1.2, z - 2.2);
    const table = put('harvest_table', x - 1.2, z - 2.2, { rot: 0 });
    const top = { on: table, space: 0.8 };
    board('long_plank', [x - 2.58, z - 2.2, y + 0.765], [x - 5.45, z - 2.4], { lip: 0.036 });
    sign(10, x - 5.8, z - 2.75, -1.4);
    climb('the camp table', 0.1, 0.4, [[x - 6.1, z - 2.42], [x - 5.45, z - 2.4], [x - 2.58, z - 2.2], [x - 1.8, z - 2.2], [x - 0.1, z - 2.0]]);
    sun(x + 0.02, z - 1.85, 0.5, { on: table });
    scatter(['tin_mug', 'tin_mug', 'binoculars', 'camera', 'walkie_talkie', 'canteen', 'bead_necklace', 'mbira', 'ostrich_egg', 'carved_giraffe'], 22, [x - 1.2, z - 2.2, 1.3, 0.5], { ...top, box: true });
    scatter(['bead', 'bead', 'marula', 'peanut', 'cookie', 'acacia_pod'], 46, [x - 1.2, z - 2.2, 1.35, 0.55], { ...top, box: true, space: 1.2 });
    put('campfire', x, z + 0.8);
    ring('camp_chair', 5, x, z + 0.8, 1.55, { turn: 0.9 });
    ring(['tin_mug', 'cooking_pot', 'canteen', 'mbira'], 9, x, z + 0.8, 1.05, { turn: 0.2 });
    [[x - 3.4, z + 3.2, 2.3], [x + 2.2, z + 4.4, 3.3], [x + 5.4, z + 0.6, -1.7]].forEach(([a, b, rot]) => put('safari_tent', a, b, { rot, scale: R.range(0.85, 1) }));
    const rug = put('kilim', x + 1.7, z - 1.9, { rot: 0.25, scale: 1.15 });
    scatter(['suitcase', 'djembe', 'gourd', 'woven_basket', 'clay_pot'], 6, [x + 1.7, z - 1.9, 1.0, 0.55], { on: rug, need: [0.25, 0.45] });
    scatter(['bead', 'bead_necklace', 'carved_giraffe', 'mbira', 'tin_mug', 'binoculars', 'marula'], 32, [x + 1.7, z - 1.9, 1.15, 0.65], { on: rug });
    put('telescope', x + 4.4, z - 2.8, { rot: 2.4 });
    put('jeep', x - 6.8, z + 1.4, { rot: 0.7 });
    put('sign_post', x - 3.6, z - 4.4, { rot: 2.8 });
    row('supply_crate', 4, [x + 6.6, z - 3.2], [x + 7.4, z - 5.8], { need: [0.6, 1.1] });
    scatter(['suitcase', 'safari_hat', 'hiking_boot', 'hiking_boot', 'supply_crate', 'cooking_pot', 'djembe', 'gourd', 'clay_pot', 'woven_basket', 'camp_chair'], 46, [x, z, 7]);
    scatter(['tin_mug', 'binoculars', 'camera', 'canteen', 'walkie_talkie', 'mbira', 'bead_necklace'], 40, [x - 1, z - 1, 5.5]);
    scatter(['bead', 'bead', 'marula', 'acacia_thorn', 'peanut'], 60, [x - 2, z - 3, 4.5]);
    keep(x - 1.2, z - 2.2, 2.4); // no tree grows into the table
  }

  // -- the weaver tree --
  {
    const [x, z] = [6.6, 6.6];
    put('acacia', x, z, { scale: 0.62 });
    scatter(['weaver_nest', 'weaver_nest', 'weaver'], 22, [x, z, 2.4], { need: [0.09, 0.3] });
    scatter(['acacia_pod', 'acacia_thorn', 'feather'], 34, [x, z, 2.8]);
  }

  // -- the great baobab and the lookout beside it --
  {
    const [x, z] = [-15.5, 21.5];
    put('baobab', x, z, { scale: 0.95, rot: 0.6 });
    scatter('baobab_fruit', 20, [x, z, 4.2]);
    scatter(['monkey', 'monkey', 'monkey', 'baobab_fruit', 'gourd'], 13, [x, z, 5], { need: [0.3, 0.6] });
    sun(x - 2.3, z + 1.9, 1.1);
    const [mx, mz] = [-7.4, 22.6];
    const tower = put('lookout', mx + 2.2, mz, { rot: -PI / 2, r: 0.3 }); // open to the west
    board('gangway', [mx + 0.88, mz, 2.2 + ground.height(mx + 2.2, mz)], [mx - 2.6, mz + 0.2], { lip: 0.17 });
    sign(50, mx - 2.7, mz - 1.2, -0.9);
    sun(mx + 2.8, mz + 0.5, 1.5, { on: tower, under: 3, rot: -1.5 });
    climb('the lookout', 0.5, 1.25, [[mx - 3.35, mz + 0.24], [mx - 2.6, mz + 0.2], [mx + 0.8, mz], [mx + 1.8, mz], [mx + 2.6, mz + 0.4]]);
    [['camera', 2.0, -0.7, 0.4], ['suitcase', 1.8, 0.8, 0.46], ['safari_hat', 2.9, -0.7, 0.42], ['binoculars', 2.4, 0.1, 0.36]].forEach(([id, a, b, need]) => put(id, mx + a, mz + b, { on: tower, under: 3, need: [need, need * 1.08] }));
  }

  // -- the herds, each on its own ground, always moving --
  herd('zebra', 9, -7, -25, 5, 1.1, 1.6);
  herd('zebra_foal', 6, -6, -24, 4.5, 0.7, 0.95);
  tryPut('carousel_zebra', -3.4, -27.2, { rot: 1.1 }); // one of them is on a pole
  herd('wildebeest', 15, -23, 8.5, 6, 1.0, 1.5);
  herd('elephant', 5, 13, -24, 5, 2.4, 3.5);
  herd('baby_elephant', 4, 11, -22, 4, 1.0, 1.5);
  herd('giraffe', 5, 22, 13, 5, 1.9, 2.8);
  herd('buffalo', 7, 27, 1.5, 3.5, 1.3, 1.8);
  herd('rhino', 3, 2, 28, 3.5, 1.6, 2.1);
  herd('gazelle', 15, 2, 17, 5.5, 0.6, 0.95);
  herd('ostrich', 5, -22.5, 14.5, 3, 1.0, 1.5);
  herd('cheetah', 3, 13, 25, 2.6, 0.9, 1.15);
  herd('hyena', 6, 8, -28, 3.4, 0.75, 1.0);
  {
    const eggs = put('ostrich_nest', -19.2, 14.6);
    ring('ostrich_egg', 7, -19.2, 14.6, 0.34, { on: eggs, need: [0.12, 0.17], space: 0.3 });
    put('hot_air_balloon', 18.6, 23.2, { scale: 0.9, tint: hue() });
  }

  // -- small scenes, some of them in every run, never in the same place --
  const SCENES = {
    drums: (x, z) => { ring(['djembe', 'djembe', 'gourd', 'clay_pot'], 9, x, z, 1.5); put('campfire', x, z, { scale: 0.8 }); ring('mbira', 5, x, z, 0.9); },
    parade: (x, z) => { for (let i = 0; i < 7; i += 1) tryPut(i ? 'baby_elephant' : 'elephant', x - 3.4 + i * 1.15 - i * i * 0.05, z, { need: [2.6 * 0.72 ** i, 2.6 * 0.72 ** i], rot: -PI / 2, space: 0.5 }); },
    council: (x, z) => { ring('vulture', 9, x, z, 1.7); put('buffalo_skull', x, z); scatter('bone', 9, [x, z, 1.4]); },
    race: (x, z) => { row('tortoise', 5, [x - 1.4, z], [x + 1.4, z + 0.3], { rot: 0, need: [0.3, 0.42] }); row('locust', 9, [x - 1.6, z + 2.4], [x + 1.6, z + 2.4]); put('trophy', x, z + 3, { rot: PI }); },
    teaParty: (x, z) => { const mat = put('kilim', x, z, { scale: 1.2, rot: 0.3 }); ring('monkey', 7, x, z, 1.7); ring(['tin_mug', 'marula', 'cookie'], 9, x, z, 0.5, { on: mat }); put('cooking_pot', x, z, { on: mat, scale: 0.7 }); },
    olympics: (x, z) => { for (let i = 0; i < 6; i += 1) { put('dung_ball', x + i * 0.55 - 1.4, z, { need: [0.08 + i * 0.03, 0.08 + i * 0.03] }); put(i % 2 ? 'dung_rival' : 'dung_friend', x + i * 0.55 - 1.4, z - 0.24, { rot: 0 }); } scatter(['ant', 'termite', 'ladybug'], 40, [x, z - 1.3, 1.9, 0.4]); },
    stones: (x, z) => { for (let i = 0; i < 9; i += 1) { const a = i * 0.7; tryPut('balancing_rock', ...at(x, z, a, 2.2), { need: [0.3 + i * 0.12, 0.3 + i * 0.12], space: 0.5 }); } scatter('agama', 9, [x, z, 2.2]); },
    meerkats: (x, z) => { for (let i = 0; i < 3; i += 1) ring('meerkat', 5 + i * 4, x, z, 0.5 + i * 0.55, { out: true }); },
    crossing: (x, z) => { row('zebra', 4, [x - 2.6, z], [x + 2.6, z], { rot: PI / 2, need: [1.0, 1.3] }); put('sign_post', x, z - 1.8); row('sun_rock', 12, [x - 3, z + 1.2], [x + 3, z + 1.2]); },
    flowers: (x, z) => { for (let i = 0; i < 21; i += 1) tryPut(R.pick(['everlasting', 'fire_lily', 'desert_rose']), ...at(x, z, i * 0.62, 0.5 + i * 0.14), { need: [0.12 + i * 0.018, 0.14 + i * 0.022], space: 0.6, tint: hue() }); },
    laundry: (x, z) => { put('safari_tent', x, z, { scale: 0.6 }); keep(x, z, 1.8); scatter(['hiking_boot', 'safari_hat', 'suitcase'], 14, [x, z, 2.6]); },
    luggage: (x, z) => { for (let i = 0; i < 12; i += 1) tryPut('suitcase', x + (i % 4) * 0.75 - 1.1, z + Math.floor(i / 4) * 0.6, { rot: R.range(-0.2, 0.2), need: [0.2 + i * 0.035, 0.22 + i * 0.04], space: 0.5 }); put('monkey', x, z - 1); },
  };
  const spots = R.shuffle([[-1.4, 14.2], [15.5, 5.6], [-13.4, -2.2], [6.6, -8.4], [-10, 16.6], [2.4, -23], [24, 7.6], [-24.4, -14.4], [16, 28], [-1.4, 23.4], [19.4, -20.4], [-26.8, 9.6]]).slice(0, 9);
  R.shuffle(Object.keys(SCENES)).slice(0, spots.length).forEach((name, i) => SCENES[name](...spots[i]));

  // -- what does not belong on a savanna. First a scrap of paper, later a door in the sky --
  scatter(['park_ticket', 'key_ring'], 7, [0, 2, 11]);
  scatter(['sunglasses', 'park_map', 'park_cup', 'popcorn_box'], 13, [0, 0, 24]);
  scatter('snow_globe', 2, [0, 0, 18]);
  for (let i = 0; i < 6; i += 1) { tryPut('rock_speaker', ...polar(0.7 + i * 1.05, R.range(15, 27)), { need: [0.45, 0.7] }); tryPut('sprinkler', ...polar(0.2 + i * 1.05, R.range(13, 26)), { need: [0.24, 0.34] }); tryPut('security_camera', ...polar(1.1 + i * 1.05, R.range(20, 30)), { need: [0.75, 1.0], rot: 0.7 + i * 1.05 + PI }); }
  PASSES.forEach((a, i) => {
    const door = polar(a + 0.12, 34.35);
    put('staff_door', ...door, { rot: a + 0.12 + PI });
    tryPut('floodlight', ...polar(a - 0.14, 33.6), { rot: a + PI, need: [1.4, 1.8] });
    scatter('sky_paint', 5, [...polar(a - 0.06, 33.4), 0.9], { need: [0.3, 0.8] });
    if (i % 2) row('queue_post', 3, polar(a + 0.05, 31), polar(a - 0.1, 31), { rot: a });
    sun(...polar(a + (i % 2 ? 0.045 : -0.045), 33.7), 1.2);
  });

  // -- what comes from here on lies anywhere, but on no way up --
  climbs.filter((c) => !c.frame).forEach((c) => c.points.forEach(([x, z]) => keep(x, z, Math.max(0.3, c.size * 0.8))));
  TRACKS.slice(0, 5).forEach(([w, pts]) => clear(pts, w * 0.3));
  const around = (ids, n, r, o) => scatter(ids, n, [0, 0.5, r], o);
  around(CRUMBS, 230, 8.5);
  around(BITS, 190, 9.5);
  around(HANDFULS, 210, 12);
  around(HANDS, 170, 14);
  roam(SMALL, 200, 2, 18, { plain: true });
  roam(MIDDLE, 180, 5, 24);
  roam(LARGE, 170, 9, 30);
  roam(['suitcase', 'supply_crate', 'djembe', 'clay_pot', 'sun_rock', 'cooking_pot', 'gourd', 'woven_basket', 'elephant_dung', 'camp_chair', 'zebra_foal', 'gazelle'], 150, 7, 31, { need: [0.32, 0.85], space: 0.7 });
  roam(['supply_crate', 'termite_mound', 'balancing_rock', 'sun_rock', 'djembe', 'clay_pot', 'whistling_thorn', 'rock_speaker', 'campfire', 'suitcase'], 110, 12, 31.5, { need: [0.75, 1.45], space: 0.7 });
  roam(BIG, 70, 14, 31, { space: 0.8 });
  roam(ROCKS, 70, 6, 31, { need: [0.3, 1.6] });
  roam(['gold_grass', 'gold_grass', 'red_grass', 'green_tuft'], 150, 4, 31.5, { need: [0.3, 1.3], space: 0.6 });
  roam(['gourd', 'clay_pot', 'elephant_dung', 'ostrich_egg', 'termite_mound', 'aloe', 'desert_rose'], 90, 8, 30, { need: [0.3, 1.2] });
  // trees with gaps to look through
  [[-27.5, -11], [-13, -28.5], [-1.5, -30], [18.5, -27], [29.5, -8], [28, 9.5], [23, 20.5], [9, 29], [-4.5, 30], [-20.5, 25], [-29.5, 9.5], [-11.4, 13.6], [12.4, 8.4], [14.5, -14.5], [-9.8, -20.5]].forEach(([x, z], i) => { tryPut(i % 3 ? 'acacia' : R.pick(TREES), x + R.range(-0.8, 0.8), z + R.range(-0.8, 0.8), { need: [2.6, 6.2], space: 0.8 }); scatter(['acacia_pod', 'weaver_nest', 'monkey', 'sausage_fruit'], 6, [x, z, 3]); });
  roam(TREES, 26, 15, 31, { need: [1.8, 4.6], space: 0.9 });
  within(0);

  // ==== the park ====

  // -- the safari train goes round the exhibit --
  {
    const n = 86;
    for (let i = 0; i < n; i += 1) { const a = ((i + 0.5) / n) * TAU; const [x, z] = polar(a, RAILS); put('rail_track', x, z, { rot: a + PI / 2, scale: 1.02, y: -0.05 }); }
  }
  const train = ['safari_engine', 'safari_coach', 'safari_coach', 'safari_coach', 'safari_coach'].map((id) => put(id, 0, RAILS, { exact: true, plug: true, ghost: true, level: WALL.high }).n);
  // furniture of the ring road
  for (let i = 0; i < 30; i += 1) {
    const a = (i / 30) * TAU + 0.06;
    const [x, z] = polar(a, 46.9);
    if (i % 2) tryPut('lamp_post', x, z, { rot: a }); else tryPut(['bench', 'hippo_bin', 'park_planter', 'bench', 'queue_post'][(i / 2) % 5], x, z, { rot: a + PI, space: 0.6 });
  }

  // -- south: the square, the gate and the way out through the gift shop --
  {
    keep(0, 45, 2.4); keep(0, 61, 2.2);
    put('gate_arch', 0, 68.5, { rot: PI });
    row('turnstile', 5, [-3, 64.8], [3, 64.8], { rot: 0, space: 0.2 });
    [-7.4, 7.4].forEach((x) => put('ticket_booth', x, 65.4, { rot: PI }));
    put('fountain', 0, 53);
    ring('park_planter', 8, 0, 53, 4.6, { turn: 0.39 });
    ring('ranger', 1, 0, 53, 3.4);
    put('gift_shop', -11, 57.4, { rot: PI / 2 });
    sun(-7.0, 57.4, 1.5);
    put('snack_hut', 11.6, 57.4, { rot: -PI / 2 });
    [[-6.6, 47.6, 0.7], [6.6, 47.6, -0.7], [-12.6, 50, 1.2], [12.6, 50, -1.2]].forEach(([x, z, rot]) => put('souvenir_stall', x, z, { rot }));
    [-3.4, 3.4].forEach((x) => [46.4, 59, 63].forEach((z) => put('lamp_post', x, z, { rot: 0 })));
    [-10, 10].forEach((x) => [69.5, 63.6].forEach((z) => put('flag_pole', x, z)));
    put('mascot', 2.4, 59.4, { rot: 2.9 });
    put('photo_board', 5.6, 61.8, { rot: PI });
    put('height_sign', -4.6, 62.6, { rot: PI });
    put('balloon_stand', -4.6, 58.4);
    put('ice_cream_cart', 5.8, 56.2, { rot: -1.2 });
    put('ice_cream_seller', 6.9, 57.6, { rot: -2.2 });
    put('popcorn_cart', -5.8, 51.2, { rot: 1.1 });
    fence('hedge', [-15.5, 70.5], [-6.6, 70.5], { scale: 1.2 });
    fence('hedge', [6.6, 70.5], [15.5, 70.5], { scale: 1.2 });
    scatter(PEOPLE, 34, [0, 56, 12, 11], { need: [0.8, 1.15] });
    scatter(PRIZES, 22, [-9, 56, 5, 7], { need: [0.35, 0.9], space: 0.6 });
    scatter(SWEETS, 24, [8, 56, 5, 8], { need: [0.35, 0.9], space: 0.6 });
  }

  // -- west: the fair, a street of stalls with rides behind --
  {
    path('the fair', 12, [[-40, 0], [-50, 0], [-54, 0]], 2.4);
    put('carousel', -61.4, 0, { rot: 0.3 });
    put('teacup_ride', -60, 11.6);
    sun(-60, 16.4, 1.6);
    [-6, -9.4, -12.8, 6, 9.4, 12.8].forEach((z, i) => put(R.pick(['souvenir_stall', 'souvenir_stall', 'snack_hut']), -51.6, z, { rot: -PI / 2, need: i % 2 ? [2.0, 2.4] : [2.6, 3.4] }));
    const games = R.shuffle(['high_striker', 'prize_wheel', 'claw_machine', 'popcorn_cart', 'ice_cream_cart', 'balloon_stand', 'photo_board', 'claw_machine', 'prize_wheel']);
    games.forEach((id, i) => put(id, -69.6 + Math.abs(i - 4) * 0.35, -13 + i * 3.25, { rot: PI / 2, need: [1.4 + (i % 3) * 0.3, 1.6 + (i % 3) * 0.4] }));
    [[-55.4, -5.2], [-55.4, 5.2], [-66.4, -5.2], [-66.4, 5.2]].forEach(([x, z]) => put('lamp_post', x, z));
    ring('queue_post', 12, -60, -11.6, 5.1, { space: 0.2 });
    scatter(PEOPLE, 30, [-60, 0, 9, 14], { need: [0.8, 1.2] });
    scatter(PRIZES, 30, [-62, -2, 8, 13], { need: [0.4, 1.1], space: 0.6 });
    scatter(SWEETS, 30, [-58, 2, 7, 13], { need: [0.4, 1.1], space: 0.6 });
    scatter(['carousel_zebra', 'carousel_giraffe', 'tea_ride_cup'], 8, [-61, 0, 8, 12], { need: [1.2, 1.9] });
    row('hedge', 9, [-48.8, -16.4], [-48.8, -4.8], { rot: PI / 2 });
    row('hedge', 9, [-48.8, 4.8], [-48.8, 16.4], { rot: PI / 2 });
  }
  const dodgem = Array.from({ length: 6 }, () => put('bumper_car', -60, -11.6, { exact: true, plug: true, ghost: true, level: MIDWAY, tint: hue() }).n);
  keep(-60, -11.6, 4.7);

  // -- north: the giant beetle on its hill. It is the last thing in the park --
  {
    path('the giant beetle', 12, [[0, -41], [0, -48], [0, -55]], 2.4);
    put('beetle_statue', 0, -63.5, { rot: 0, gate: FINALE, plug: true, exact: true });
    [-9, -6, -3, 0, 3, 6, 9].forEach((x) => keep(x, -69 + (x * x) / 40, 3)); // a way round behind it
    [-5.0, 5.0].forEach((x) => [-46, -50, -54].forEach((z) => put('lamp_post', x, z)));
    [1.0, 5.28].forEach((a) => put('topiary_elephant', ...at(0, -63.5, a, 7.6), { rot: a + PI, need: [2.6, 3.4] }));
    sun(3.2, -57.2, 1.6);
    ring('park_planter', 10, 0, -63.5, 6.1, { turn: 0.3 });
    scatter(PEOPLE, 18, [0, -58.5, 8, 5], { need: [0.8, 1.2] });
    scatter(PRIZES, 12, [0, -58.5, 8, 5], { need: [0.5, 1.2] });
    [[-14, -56], [14, -56], [-13, -48.5], [13, -48.5]].forEach(([x, z]) => put('topiary_elephant', x, z, { need: [2.3, 3.2], rot: towards(x, z, 0, -45) }));
  }

  // -- north-east: the big wheel --
  const east = corner(PI * 0.75);
  {
    put('ferris_wheel', ...east(0, 57), { rot: PI * 1.75 });
    put('ticket_booth', ...east(5.4, 50.5), { rot: PI * 1.75 });
    [[-7.6, 53], [7.8, 54], [-6.4, 63], [6.4, 63]].forEach(([u, v]) => put('lamp_post', ...east(u, v)));
    sun(...east(0, 62.4), 1.6);
    row('queue_post', 4, east(-6, 51), east(1, 51), { rot: PI * 1.75, space: 0.3 });
    scatter(PEOPLE, 16, [...east(0, 53), 8], { need: [0.8, 1.2] });
    scatter([...SWEETS, ...PRIZES], 18, [...east(0, 55), 9], { need: [0.5, 1.2] });
    scatter(STANDS, 4, [...east(0, 55), 9.5], { need: [1.4, 2.3] });
  }

  // -- north-west: the coaster. Take a piece of its track away and see what happens --
  const west = corner(-PI * 0.75);
  const track = pieces(1).map(([id, x, z, rot]) => put(id, x, z, { rot, exact: true, plug: true, gate: 5.5 }).n); // all at one size, or a ball gets caught in the middle
  [1, -1].forEach((side) => pieces(side).forEach(([id, x, z, rot]) => { // it stays clear all round and on both sides: when mirrored it stands turned the other way
    if (id === 'coaster_turn') keep(x * side, z, 8); else [-6, -4, -2, 0, 2, 4, 6].forEach((i) => keep((x + cos(rot) * i) * side, z - sin(rot) * i, 4));
  }));
  const cars = Array.from({ length: 5 }, () => put('coaster_car', ...west(0, 50), { exact: true, plug: true, ghost: true, level: 3.4, tint: null }).n);
  {
    const swing = west(-10, 67.4);
    put('swing_ride', ...swing);
    put('snack_hut', ...west(3, 67), { rot: -PI * 0.75 + PI, need: [3.6, 4.4] });
    sun(...west(0, 46.6), 1.5);
    scatter(STANDS, 5, [...west(10, 66), 5], { need: [1.4, 2.4] });
    scatter(PEOPLE, 20, [...west(0, 64), 12, 12], { need: [0.8, 1.2] });
    scatter([...SWEETS, ...PRIZES], 26, [...west(0, 55), 15], { need: [0.5, 1.3] });
  }

  // -- south-east: rides for the brave --
  const south = corner(PI * 0.25);
  {
    put('pirate_ship', ...south(-8, 55.6), { rot: PI * 1.25 });
    put('drop_tower', ...south(8, 55.6));
    put('log_flume', ...south(1, 65), { rot: PI * 0.25 });
    sun(...south(0, 57.6), 1.6);
    row('log_boat', 3, south(-6, 61.6), south(2, 61.6), { rot: PI * 0.75, need: [1.5, 1.8] });
    [[-4.6, 49.6], [4.6, 49.6], [-12, 60], [12, 60]].forEach(([u, v]) => put('lamp_post', ...south(u, v)));
    scatter(STANDS, 5, [...south(0, 57), 11], { need: [1.5, 2.6] });
    scatter(PEOPLE, 18, [...south(0, 55), 10], { need: [0.8, 1.2] });
    scatter([...SWEETS, ...PRIZES], 24, [...south(0, 57), 11], { need: [0.5, 1.3] });
  }

  // -- east: the lagoon --
  const { x: lx, z: lz } = LAGOON;
  const swans = Array.from({ length: 4 }, () => put('swan_boat', lx, lz, { exact: true, plug: true, ghost: true, level: LEVEL }).n);
  {
    const pier = put('barn_deck', lx - 1.4, lz, { rot: 0, scale: 0.55, level: LEVEL - 1.36, ghost: true });
    sun(lx - 1.4, lz, 1.6, { on: pier });
    scatter('flamingo', 12, [lx, lz, 9.4], { wet: true, need: [0.6, 1.0] });
    scatter('lily_pad', 14, [lx, lz, 9.4], { wet: true, need: [0.4, 0.9] });
    scatter(['mallard', 'egret'], 10, [lx, lz, 9.4], { wet: true, need: [0.4, 0.8] });
    ring(['palm', 'palmetto', 'bench', 'lamp_post', 'garden_umbrella'], 15, lx, lz, 15.6, { need: [1.2, 3.4], turn: 0.2 });
    [[50.5, -8, 0.3], [55.5, -9.5, 0.2], [60.5, -10.5, 0.4]].forEach(([x, z, rot]) => put('jeep', x, z, { rot }));
    put('hot_air_balloon', 63, -17.5, { scale: 0.85, tint: hue() });
    [[47.6, -4.6], [52, -4.2], [47.8, 23], [52.6, 24]].forEach(([x, z]) => { tryPut('picnic_table', x, z); tryPut('garden_umbrella', x + 1.6, z + 0.6); scatter(SWEETS, 6, [x, z, 2.2], { need: [0.4, 0.9] }); });
    scatter(PEOPLE, 16, [lx, lz, 16.5], { need: [0.8, 1.15] });
    scatter(['raccoon', 'squirrel', 'egret', 'crane'], 14, [lx, lz, 17], { need: [0.5, 1.1] });
  }

  // -- south-west: lawns, hedge animals and picnics --
  const lawn = corner(-PI * 0.25);
  {
    for (let i = 0; i < 6; i += 1) put('topiary_elephant', ...lawn(-9 + i * 3.7, 51 + (i % 2) * 1.2), { need: [1.7 + i * 0.32, 1.7 + i * 0.32], rot: PI * 0.25 });
    sun(...lawn(-7, 57), 1.6);
    path('the lawn hill', 5, [lawn(-7, 50.5), lawn(-7, 53.6), lawn(-7, 56.6)], 1.2);
    scatter(['picnic_blanket', 'picnic_table', 'garden_umbrella', 'cooler', 'pushchair'], 16, [...lawn(2, 58), 11], { need: [0.8, 2] });
    scatter(PEOPLE, 16, [...lawn(0, 57), 12], { need: [0.8, 1.15] });
    scatter(SWEETS, 18, [...lawn(2, 58), 11], { need: [0.4, 1.0] });
  }

  // -- everywhere between: always something a little larger than the ball that comes by --
  roam(['topiary_elephant', 'swan_boat', 'souvenir_stall', 'ticket_booth', 'flag_pole', 'jeep'], 26, 47, 64, { need: [2.2, 3.8], plain: true });
  roam(TALL, 34, 48, 65, { need: [4.0, 7.0], space: 0.8 });
  roam(GREENS, 66, 46, 64, { need: [2.4, 4.4] });
  roam(PEOPLE, 60, 43.8, 70, { need: [0.85, 1.25], plain: true });
  roam(['hippo_bin', 'park_planter', 'bench', 'topiary', 'hedge', 'kid', 'park_balloon', 'height_sign'], 60, 43.8, 66, { need: [1.0, 1.7], plain: true });
  roam([...STANDS, 'tea_ride_cup', 'bumper_car', 'carousel_giraffe', 'mascot'], 46, 46, 66, { need: [1.5, 2.6], space: 0.8, plain: true });
  // behind the painted sky: what it takes to keep it up
  roam(['supply_crate', 'sky_paint', 'floodlight', 'supply_crate'], 34, 36.4, 39.6, { need: [0.6, 1.6], plain: true });
  // and beyond the fence Florida goes on: scenery, too far out to reach
  for (let i = 0; i < 130; i += 1) { const [x, z] = polar(R() * TAU, R.range(EDGE + 6, 114)); put(R.pick(['palm', 'palm', 'pine', 'pine', 'oak', 'magnolia']), x, z, { scale: R.range(0.8, 1.35), ghost: true }); }
  within(1);

  settle(flip, land);
  start.y = land.height(start.x, start.z);

  // the coaster has a left and a right: on the mirrored side it is turned, not mirrored
  const foot = (x, z) => land.height(x, z);
  pieces(flip).forEach(([, x, z, rot], i) => Object.assign(out[track[i]], { x, z, rot, y: foot(x, z) - 0.02 }));
  const loop = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * TAU));
  const rides = [
    { points: coaster(flip).map(([x, y, z, up, n]) => [x, foot(x, z) + y + 0.05 * up, z, up, n]), cars, pieces: track, gap: 2.15, speed: 4.5, fast: 15 },
    { points: loop(150, (a) => { const [x, z] = polar(a * flip, RAILS); return [x, WALL.high + 0.1, z]; }), cars: train, gap: 3.95, speed: 2.8 },
    { points: loop(60, (a) => [(LAGOON.x + 6.4 * sin(a)) * flip, LEVEL - 0.32, LAGOON.z + 6.4 * cos(a)]), cars: swans, gap: 10, speed: 0.9, knocks: false },
    { points: loop(90, (a) => [(-60 + 3.4 * sin(a * 2)) * flip, MIDWAY - 0.02, -11.6 + 3.5 * sin(a * 3 + 0.5)]), cars: dodgem, gap: 7.1, speed: 3 },
  ];
  return {
    items: out, climbs, start, flip, seed, wall, rides,
  };
}

/** Where to begin further along: 1 in front of the park, with the sky down, 2 among the herds, for the title. */
export const entrance = (at, side) => (at === 1 ? { place: 1, x: 0, z: 38.4, size: 1.9, face: 0 } : { place: 0, x: 1.2 * side, z: 3.2, size: 0.62, face: -2.3 * side });

/** The light on the savanna, and that of the park behind it. */
const PARK = { id: 'fair', name: 'Florida', sun: [0.3, 0.8, 0.44], light: '#fff4dc', power: 3.6, sky: ['#1f78d6', '#86c8f2', '#e2f4fa'], fog: '#c4e6f4', ground: '#7f9a50', ambient: 1.0, haze: 0.0036, clouds: 0.5 };
export const LIGHTS = [
  { id: 'dawn', name: 'Dawn', sun: [-0.72, 0.34, 0.36], light: '#ffcf98', power: 4.3, sky: ['#6aa2dc', '#f2cdb4', '#ffdca4'], fog: '#f6d3a8', ground: '#a98a4c', ambient: 0.98, haze: 0.0062, clouds: 0.38 },
  { id: 'blaze', name: 'High noon', sun: [0.3, 0.88, 0.3], light: '#fff0d0', power: 3.7, sky: ['#2f7fcf', '#a3cde4', '#f0e6cc'], fog: '#e6d8b8', ground: '#a98a4c', ambient: 0.95, haze: 0.0052, clouds: 0.3 },
  { id: 'dusk', name: 'Dusk', sun: [0.78, 0.24, -0.26], light: '#ffb27c', power: 4.2, sky: ['#4d66ad', '#dba7a4', '#ffb878'], fog: '#ecb48c', ground: '#97704a', ambient: 1.0, haze: 0.0058, clouds: 0.46 },
].map((mood) => [mood, PARK]);

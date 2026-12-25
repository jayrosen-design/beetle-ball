// What the game needs to know about each kind of item beyond its model: shape for touching, how it behaves, what it sounds like.

// Solid parts as [centre x, y, z, half x, y, z, tilt, turn in degrees]: a tilted part falls towards its +z. Gaps between parts can be rolled through.
const legs = (w, d, h, t) => [1, -1].flatMap((a) => [1, -1].map((b) => [a * (w / 2 - t / 2), h / 2, b * (d / 2 - t / 2), t / 2, h / 2, t / 2]));
const PARTS = {
  flower_bed: [[0, 0.023, 0, 1.5, 0.023, 1.0], [0, 0.028, 0.955, 1.5, 0.028, 0.045], [0, 0.028, -0.955, 1.5, 0.028, 0.045], [1.455, 0.028, 0, 0.045, 0.028, 0.95], [-1.455, 0.028, 0, 0.045, 0.028, 0.95]],
  raised_bed: [[0, 0.155, 0, 0.98, 0.155, 0.58], [0, 0.18, 0.57, 1.0, 0.18, 0.03], [0, 0.18, -0.57, 1.0, 0.18, 0.03], [0.97, 0.18, 0, 0.03, 0.18, 0.6], [-0.97, 0.18, 0, 0.03, 0.18, 0.6]],
  picnic_blanket: [[0, 0.004, 0, 1.3, 0.004, 1.3]],
  stepping_stone: [[0, 0.016, 0, 0.36, 0.016, 0.36]],
  picnic_table: [[0, 0.74, 0, 0.9, 0.02, 0.37], [0, 0.44, 0.69, 0.9, 0.02, 0.14], [0, 0.44, -0.69, 0.9, 0.02, 0.14], [0.65, 0.4, 0, 0.03, 0.36, 0.55], [-0.65, 0.4, 0, 0.03, 0.36, 0.55]],
  bench: [[0, 0.44, 0, 0.75, 0.03, 0.24], [0, 0.72, -0.3, 0.75, 0.2, 0.04], [0.62, 0.2, 0, 0.03, 0.2, 0.28], [-0.62, 0.2, 0, 0.03, 0.2, 0.28]],
  garden_chair: [[0, 0.33, 0.02, 0.27, 0.04, 0.28], [0, 0.6, -0.33, 0.27, 0.32, 0.07], [0.3, 0.27, 0, 0.05, 0.27, 0.33], [-0.3, 0.27, 0, 0.05, 0.27, 0.33]],
  farm_stand: [...legs(2.4, 1.1, 2.2, 0.09), [0, 0.9, 0.05, 1.2, 0.05, 0.48], [0, 0.45, 0.5, 1.15, 0.43, 0.04], [0, 2.2, 0.05, 1.37, 0.06, 0.85]],
  chicken_coop: [...legs(1.7, 1.2, 0.5, 0.1), [0, 1.1, -0.35, 0.95, 0.6, 0.78], [-0.4, 0.24, 0.62, 0.17, 0.02, 0.48, 32]],
  hay_wagon: [[0, 1.3, 0, 1.0, 0.5, 1.95], [1, 0.5, 1.2, 0.1, 0.5, 0.45], [-1, 0.5, 1.2, 0.1, 0.5, 0.45], [1, 0.5, -1.2, 0.1, 0.5, 0.45], [-1, 0.5, -1.2, 0.1, 0.5, 0.45]],
  tractor: [[0, 1.4, 0.2, 0.45, 0.75, 1.7], [0.88, 0.82, -0.85, 0.25, 0.82, 0.8], [-0.88, 0.82, -0.85, 0.25, 0.82, 0.8], [0.62, 0.44, 1.15, 0.15, 0.44, 0.44], [-0.62, 0.44, 1.15, 0.15, 0.44, 0.44]],
  pickup: [[0, 0.55, -1.08, 0.85, 0.19, 1.0], [0, 0.71, -2.28, 0.8, 0.035, 0.21], [0.8, 0.9, -1.08, 0.04, 0.2, 1.0], [-0.8, 0.9, -1.08, 0.04, 0.2, 1.0], [-0.3, 0.95, -0.33, 0.4, 0.21, 0.22], [0, 0.95, 1.2, 0.78, 0.45, 1.2], [0, 1.63, 0.42, 0.7, 0.33, 0.53], ...[1, -1].flatMap((a) => [1.52, -1.18].map((z) => [a * 0.82, 0.4, z, 0.15, 0.4, 0.4]))],
  water_tower: [...legs(2.6, 2.6, 5, 0.3), [0, 6.6, 0, 1.4, 1.7, 1.4]],
  doghouse: [[0.44, 0.4, 0, 0.04, 0.4, 0.6], [-0.44, 0.4, 0, 0.04, 0.4, 0.6], [0, 0.4, 0.1, 0.44, 0.4, 0.05], [0, 0.88, 0, 0.55, 0.22, 0.66]],
  tent: [[0.62, 0.7, 0, 0.12, 0.72, 1.2], [-0.62, 0.7, 0, 0.12, 0.72, 1.2], [0, 0.6, -1.15, 1.0, 0.6, 0.05], [0, 0.02, 0, 1.0, 0.02, 1.1]],
  bridge: [[0, 0.26, 1.2, 0.75, 0.08, 0.55, 25], [0, 0.55, 0, 0.75, 0.07, 0.75], [0, 0.26, -1.2, 0.75, 0.08, 0.55, -25], [0.72, 0.8, 0, 0.05, 0.6, 1.6], [-0.72, 0.8, 0, 0.05, 0.6, 1.6]],
  farmhouse: [[0, 2.8, -0.9, 3.05, 2.8, 3.5], [0, 0.32, 3.66, 3.0, 0.1, 0.85], [0, 0.11, 3.5, 2.9, 0.11, 0.7], ...[-2.8, -1, 1, 2.8].map((x) => [x, 1.6, 4.36, 0.07, 1.25, 0.07]), [0, 2.95, 3.66, 3.15, 0.1, 1.0]],
  // ways up, and what stands on top of them
  long_plank: [[0, 0.024, 0, 0.17, 0.024, 1.4]],
  gangway: [[0, 0.115, 0, 0.6, 0.025, 2.0], [0.46, 0.05, 0, 0.05, 0.05, 1.95], [-0.46, 0.05, 0, 0.05, 0.05, 1.95]],
  stone_wall: [[0, 0.315, 0, 1.0, 0.315, 0.17]],
  stone_steps: [0.19, 0.31, 0.43, 0.55].map((h, i) => [0, h / 2, 0.45 - i * 0.3, 0.8, h / 2, 0.16]), // the first is the highest: it decides who gets up
  harvest_table: [[0, 0.7375, 0, 1.4, 0.0225, 0.6], ...legs(2.5, 1.02, 0.72, 0.1)],
  long_bench: [[0, 0.4, 0, 1.15, 0.025, 0.18], [0.9, 0.19, 0, 0.035, 0.19, 0.15], [-0.9, 0.19, 0, 0.035, 0.19, 0.15]],
  potting_bench: [[0, 0.84, 0, 0.92, 0.02, 0.325], [0, 0.3, 0, 0.92, 0.02, 0.325], ...legs(1.78, 0.62, 0.82, 0.08), [0, 1.14, -0.28, 0.9, 0.24, 0.02], [0, 1.38, -0.2, 0.85, 0.015, 0.09]],
  treehouse: [
    [3, 1.075, 0.661, 0.65, 0.025, 2.76, 14.16], [3, 1.720, -2.669, 0.65, 0.025, 0.65], [0, 2.425, -2.669, 0.65, 0.025, 2.445, 16.03, 90], [-3, 3.070, -2.019, 0.65, 0.025, 1.3], [0, 3.070, 0.331, 2.35, 0.025, 2.3],
    [1.2, 3.850, 2.281, 0.85, 0.75, 0.04], [2.02, 3.850, 1.481, 0.04, 0.75, 0.8], [0.38, 3.850, 1.481, 0.04, 0.75, 0.8], [0.62, 3.850, 0.681, 0.27, 0.75, 0.04], [1.78, 3.850, 0.681, 0.27, 0.75, 0.04], [1.2, 4.902, 1.481, 1.0, 0.3, 1.05],
    [0, 3.412, 2.581, 2.3, 0.31, 0.04], [-2.3, 3.412, 0.931, 0.04, 0.31, 1.65], [2.3, 3.412, 0.356, 0.04, 0.31, 2.2], [3.62, 1.452, 0.631, 0.03, 0.31, 2.6, 14.16], [0, 2.802, -3.289, 0.03, 0.31, 2.3, 16.03, 90], [3, 2.062, -3.289, 0.62, 0.31, 0.03], [3.62, 2.062, -2.669, 0.03, 0.31, 0.6], [-3.62, 3.412, -2.03, 0.03, 0.31, 1.26], [-3, 3.412, -3.289, 0.62, 0.31, 0.03],
    ...[[2.25, 2.53], [-2.25, 2.53], [2.25, -1.87]].map(([x, z]) => [x, 1.54, z, 0.08, 1.5, 0.08]), ...[[3.55, -3.22], [2.45, -3.22]].map(([x, z]) => [x, 0.84, z, 0.08, 0.84, 0.08]), [-3.55, 1.54, -3.22, 0.08, 1.36, 0.08],
  ],
  slide: [[0, 0.12, 1.26, 0.31, 0.015, 0.2], [0, 0.708, 0.185, 0.31, 0.014, 1.053, 33.8], [0, 1.285, -0.91, 0.33, 0.025, 0.25], [0.31, 0.76, 0.185, 0.014, 0.05, 1.053, 33.8], [-0.31, 0.76, 0.185, 0.014, 0.05, 1.053, 33.8]],
  stunt_ramp: [[0, 0.142, 0, 0.4, 0.014, 0.617, 13.6], [0, 0.14, -0.57, 0.4, 0.14, 0.02]],
  sandbox: [[0, 0.075, 0, 1.38, 0.075, 1.38], [0, 0.11, 1.43, 1.5, 0.11, 0.07], [0, 0.11, -1.43, 1.5, 0.11, 0.07], [1.43, 0.11, 0, 0.07, 0.11, 1.36], [-1.43, 0.11, 0, 0.07, 0.11, 1.36]],
  log: [[0, 0.27, 0, 0.26, 0.26, 1.6]],
  barn_deck: [[0, 3.12, 0, 2.5, 0.025, 4.0], ...[-2.2, 2.2].flatMap((x) => [-3.7, -1.2, 1.2, 3.7].map((z) => [x, 1.45, z, 0.13, 1.45, 0.13]))],
  lookout: [[0, 2.17, 0, 1.35, 0.025, 1.35], ...legs(2.57, 2.57, 3.9, 0.17), [0, 4.35, 0, 1.2, 0.45, 1.2], [1.25, 2.5, 0, 0.04, 0.31, 1.2], [-1.25, 2.5, 0, 0.04, 0.31, 1.2], [0, 2.5, -1.25, 1.2, 0.31, 0.04]],
  rose_arch: [[1.15, 0.75, 0, 0.06, 0.75, 0.36], [-1.15, 0.75, 0, 0.06, 0.75, 0.36], [0, 2.1, 0, 0.9, 0.2, 0.36]],
  cheese: [[0, 0.05, 0, 0.075, 0.006, 0.137, 18.7], [0, 0.05, -0.12, 0.075, 0.05, 0.01]],
  garden_umbrella: [[0, 1.05, 0, 0.02, 1.05, 0.02], [0, 1.85, 0, 0.9, 0.2, 0.9]],
};

['size_10', 'size_20', 'size_50', 'size_100', 'size_150'].forEach((id) => { PARTS[id] = [[0, 0.21, -0.02, 0.025, 0.21, 0.025], [0, 0.47, 0.01, 0.16, 0.16, 0.02]]; });

/** Things that others can lie on, and that the ball can roll over. */
const STAND = new Set(['flower_bed', 'raised_bed', 'picnic_blanket', 'stepping_stone', 'picnic_table', 'bench', 'plank', 'long_plank', 'gangway', 'stone_wall', 'stone_steps', 'harvest_table', 'long_bench', 'potting_bench', 'treehouse', 'slide', 'stunt_ramp', 'sandbox', 'log', 'sleeper', 'barn_deck', 'lookout', 'cutting_board', 'cheese', 'bridge', 'hay_wagon', 'pickup', 'farm_stand', 'farmhouse', 'hay_bale', 'hedge', 'boulder', 'storybook']);

// Tall things that touch the ground with a trunk or a stem: [trunk radius, height where the crown starts, crown radius]
const TRUNKS = {
  oak_tree: [0.62, 3.6, 3.6], apple_tree: [0.32, 1.9, 1.7], blossom_tree: [0.3, 1.7, 1.6], poplar: [0.2, 0.9, 0.8], oak: [0.6, 2.4, 4.6], magnolia: [0.35, 1.2, 2.4], pine: [0.35, 5.5, 2.6], maple: [0.32, 2.4, 2.6], palm: [0.28, 5.6, 1.8], orange_tree: [0.2, 1.1, 1.6], corn_stalk: [0.05, 0.4, 0.3], sunflower: [0.05, 1.0, 0.2], scarecrow: [0.1, 0.6, 0.35], topiary: [0.33, 0.4, 0.35],
};

const LONG = 1.55; // longer than this against its width: a box instead of a round shape
const BOXES = new Set(['barn', 'greenhouse', 'outhouse', 'wooden_crate', 'beehive', 'cooler', 'hay_bale', 'hedge', 'dice', 'birdhouse', 'storybook', 'sandwich', 'plank', 'doghouse', 'sleeper', 'cutting_board', 'farm_gate']);

// Rooted or lying flat: these never slide
const FIXED = new Set(['flower_bed', 'raised_bed', 'picnic_blanket', 'stepping_stone', 'plank', 'picket_fence', 'rail_fence', 'barn', 'silo', 'windmill', 'farmhouse', 'greenhouse', 'water_tower', 'well', 'hedge', 'bridge', 'long_plank', 'gangway', 'stone_wall', 'stone_steps', 'harvest_table', 'long_bench', 'potting_bench', 'treehouse', 'slide', 'stunt_ramp', 'sandbox', 'log', 'sleeper', 'barn_deck', 'lookout', 'farm_gate', 'rose_arch', 'boulder', ...Object.keys(TRUNKS)]);

const VOICES = {
  cow: 'moo', calf: 'moo', pig: 'oink', piglet: 'oink', sheep: 'baa', lamb: 'baa', goat: 'baa', dog: 'woof', cat: 'meow', hen: 'cluck', rooster: 'crow', chick: 'peep', horse: 'neigh', mallard: 'quack', muscovy: 'quack', turkey: 'cluck', fox: 'woof', leopard_frog: 'ribbit', treefrog: 'ribbit', toad: 'ribbit', crow: 'caw', owl: 'hoot', rubber_duck: 'squeak', honey_bee: 'buzz', bumble_bee: 'buzz', dragonfly: 'buzz', firefly: 'buzz', hummingbird: 'buzz',
};
['robin', 'cardinal', 'bluebird', 'goldfinch', 'blue_jay', 'dove', 'pigeon', 'crane', 'egret'].forEach((b) => { VOICES[b] = 'chirp'; });
['bicycle', 'tractor', 'pickup'].forEach((b) => { VOICES[b] = 'honk'; });
['bucket', 'milk_can', 'watering_can', 'trowel', 'hand_fork', 'spoon', 'coin', 'key', 'bottle_cap', 'silo', 'mailbox', 'grill', 'soda_can', 'lantern'].forEach((b) => { VOICES[b] = 'clang'; });

const STILL = new Set(['bumble_bee', 'honey_bee', 'dragonfly', 'tree_snail', 'wolf_snail', 'mantis', 'grasshopper']);

/** What a thing covers on the ground, in its own frame: circles [x, z, radius] and boxes [x, z, half x, half z, turn]. */
function prints(k) {
  const low = k.parts.filter(([, cy, , , hy]) => cy - hy <= 0.25);
  if (!low.length) return [[0, 0, k.flat]];
  return low.map(([cx, , cz, hx, , hz, , yaw = 0]) => (hz < 0 ? [cx, cz, Math.min(hx * 1.4, k.flat)] : [cx, cz, hx, hz, (yaw * Math.PI) / 180]));
}

/** Adds the facts to the packed list: size, the ball needed to pick it up, shape, behaviour. */
export default function describe(list) {
  list.forEach((e) => {
    const item = e;
    const d = e.hi.map((h, i) => h - e.lo[i]);
    item.dims = d;
    item.need = 0.6 * Math.cbrt(d[0] * d[1] * d[2]) + 0.28 * Math.max(...d);
    item.radius = Math.hypot(...d) / 2;
    item.middle = e.hi.map((h, i) => (h + e.lo[i]) / 2);
    item.flat = Math.max(d[0], d[2]) / 2;
    item.voice = VOICES[e.id] ?? null;
    item.fixed = FIXED.has(e.id);
    item.stand = STAND.has(e.id);
    if (STILL.has(e.id)) item.move = 'stay';
    if (PARTS[e.id]) item.parts = PARTS[e.id];
    else if (TRUNKS[e.id]) {
      const [r, y, crown] = TRUNKS[e.id];
      const top = (y + e.hi[1]) / 2;
      item.parts = [[0, y / 2, 0, r, y / 2, -1], [0, top, 0, crown * 0.8, (e.hi[1] - y) / 2, -1]];
    } else {
      const [cx, cy, cz] = item.middle;
      const box = BOXES.has(e.id) || Math.max(d[0], d[2]) / Math.min(d[0], d[2]) > LONG;
      item.parts = [[cx, cy, cz, box ? d[0] / 2 : (d[0] + d[2]) / 4.4, d[1] / 2, box ? d[2] / 2 : -1]]; // a half depth of -1 marks a round part
    }
    item.prints = prints(item);
  });
  return list;
}

/** Things everyone knows at a glance: the wishes ask for these. */
export const WISHES = new Set(['ladybug', 'gumdrop', 'blueberry', 'acorn', 'strawberry', 'cherry', 'cookie', 'egg', 'golf_ball', 'toy_car', 'apple', 'tomato', 'donut', 'cupcake', 'lemon', 'tennis_ball', 'carrot', 'corn_cob', 'flower_pot', 'toadstool', 'rubber_duck', 'chick', 'soccer_ball', 'basketball', 'pumpkin', 'watermelon', 'garden_gnome', 'lawn_flamingo', 'hen', 'rabbit', 'pigeon', 'bench', 'hay_bale', 'barrel', 'milk_can', 'pig', 'piglet', 'goat', 'sheep', 'lamb', 'cow', 'calf', 'horse', 'round_bale', 'picket_fence', 'scarecrow', 'apple_tree', 'blossom_tree', 'maple', 'pine', 'mallard', 'butterfly', 'monarch', 'sunflower', 'mushroom', 'radish', 'tulip', 'rose']);

/** Things that show how far you have come. */
export const RANKS = [
  [0.04, 'Crumb'], [0.12, 'Tomato'], [0.3, 'Pumpkin'], [0.7, 'Hay bale'], [1.5, 'Cow'], [3, 'Tractor'], [5.5, 'Apple tree'], [9.3, 'Barn'], [13, 'Whole farm'],
];

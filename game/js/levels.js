// The levels: where each is played, what one is after there, and what it calls things.
import { DEPTHS } from './cave.js';
import { Deep } from './deep.js';
import descent from './descent.js';
import { Land } from './land.js';
import { MOODS, plan } from './level.js';

const pick = (list, n) => list[n % list.length];

const LEVELS = {
  farm: {
    id: 'farm',
    best: 'best', // where the largest ball is kept
    lead: 'Roll it up. Start with seeds, finish with the barn.',
    land: (side) => Land.of(side),
    plan,
    moods: (n) => [pick(MOODS, n)],
    stars: [1.5, 4, 9.3], // metres
    last: ['barn', 'The barn!', 'The whole farm!'],
    // what the dial calls next: a kind, or a kind with the ball it takes here
    ladder: ['ladybug', 'strawberry', 'cookie', 'lemon', 'cupcake', 'teapot', 'cat', 'garden_gnome', 'pig', 'cow', 'tractor', 'apple_tree', 'farmhouse', 'barn'],
    ranks: [[0.04, 'Crumb'], [0.12, 'Tomato'], [0.3, 'Pumpkin'], [0.7, 'Hay bale'], [1.5, 'Cow'], [3, 'Tractor'], [5.5, 'Apple tree'], [9.3, 'Barn'], [13, 'Whole farm']],
  },
  deep: {
    id: 'deep',
    deep: true,
    best: 'deepBest',
    lead: 'Roll it down. Start at an ant hole, finish at the core.',
    land: (side) => Deep.of(side),
    plan: descent,
    moods: (n) => [pick(MOODS, n), ...DEPTHS.slice(1)],
    stars: [1.3, 5, 9.3],
    last: ['earth_core', 'The heart of the Earth!', 'All the way down!'],
    ladder: [['ladybug', 0.02], 'strawberry', ['ant', 0.045], ['button', 0.065], ['soldier_ant', 0.1], ['queen_ant', 0.17], ['old_coin', 0.2], ['teddy_bear', 0.3], ['manhole_cover', 0.5], ['mammoth_tusk', 0.9], ['ammonite', 1.3], ['chariot', 2], ['sun_disc', 2.8], ['giant_mushroom', 4.3], ['diamond', 5], ['boring_machine', 7], ['earth_core', 9.3]], // the lids of the shafts are among them
    ranks: [[0.04, 'Ant egg'], [0.1, 'Gold scarab'], [0.2, 'Queen ant'], [0.4, 'Teddy bear'], [0.7, 'Treasure chest'], [1.3, 'Sarcophagus'], [2.8, 'Sphinx'], [5, 'Giant mushroom'], [7.4, 'Volcano'], [9.3, 'Heart of the Earth']],
  },
};

export default LEVELS;

// The levels: where each is played, what one is after there, and what it calls things.
import { DEPTHS } from './cave.js';
import { Deep, arrival } from './deep.js';
import descent from './descent.js';
import { Land } from './land.js';
import { MOODS, plan } from './level.js';
import paint from './paint.js';
import paintPlains from './paintplains.js';
import { Plains, WALL } from './plains.js';
import safari, { LIGHTS, entrance } from './safari.js';

const pick = (list, n) => list[n % list.length];

const LEVELS = {
  farm: {
    id: 'farm',
    sign: 'barn', // the picture on its button
    best: 'best', // where the largest ball is kept
    lead: 'Roll it up. Start with seeds, finish with the barn.',
    land: (side) => Land.of(side),
    paint,
    plan,
    moods: (n) => [pick(MOODS, n)],
    stars: [1.5, 4, 9.3], // metres
    songs: [[0, 'seeds-first'], [0.3, 'everything-must-roll'], [3, 'here-comes-the-barn']], // from which size of the ball on
    last: ['barn', 'The barn!', 'The whole farm!'],
    // what the dial calls next: a kind, or a kind with the ball it takes here
    ladder: ['ladybug', 'strawberry', 'cookie', 'lemon', 'cupcake', 'teapot', 'cat', 'garden_gnome', 'pig', 'cow', 'tractor', 'apple_tree', 'farmhouse', 'barn'],
    ranks: [[0.04, 'Crumb'], [0.12, 'Tomato'], [0.3, 'Pumpkin'], [0.7, 'Hay bale'], [1.5, 'Cow'], [3, 'Tractor'], [5.5, 'Apple tree'], [9.3, 'Barn'], [13, 'Whole farm']],
  },
  deep: {
    id: 'deep',
    sign: 'queen_ant',
    deep: true,
    best: 'deepBest',
    lead: 'Roll it down. Start at an ant hole, finish at the core.',
    land: (side) => Deep.of(side),
    plan: descent,
    arrive: arrival, // where to begin further along: for the title, and for testing with ?at=1 to 6
    title: (seed) => 2 + (seed % 5),
    moods: (n) => [pick(MOODS, n), ...DEPTHS.slice(1)],
    stars: [1.3, 5, 9.3],
    songs: [[0, 'ant-traffic'], [2, 'things-people-lost'], [4, 'temple-of-the-golden-scarab'], [5, 'mushroom-lights'], [6, 'heart-of-the-earth']], // from which place on
    last: ['earth_core', 'The heart of the Earth!', 'All the way down!'],
    ladder: [['ladybug', 0.02], 'strawberry', ['ant', 0.045], ['button', 0.065], ['soldier_ant', 0.1], ['queen_ant', 0.17], ['old_coin', 0.2], ['teddy_bear', 0.3], ['manhole_cover', 0.5], ['mammoth_tusk', 0.9], ['ammonite', 1.3], ['chariot', 2], ['sun_disc', 2.8], ['giant_mushroom', 4.3], ['diamond', 5], ['boring_machine', 7], ['earth_core', 9.3]], // the lids of the shafts are among them
    ranks: [[0.04, 'Ant egg'], [0.1, 'Gold scarab'], [0.2, 'Queen ant'], [0.4, 'Teddy bear'], [0.7, 'Treasure chest'], [1.3, 'Sarcophagus'], [2.8, 'Sphinx'], [5, 'Giant mushroom'], [7.4, 'Volcano'], [9.3, 'Heart of the Earth']],
  },
  safari: {
    id: 'safari',
    sign: 'zebra',
    pack: 1, // its models come in a file of their own
    best: 'safariBest',
    lead: 'Roll it home. But something is odd about that sky.',
    land: (side) => Plains.of(side),
    paint: paintPlains,
    wild: WALL.r + 1.2, // dry grass up to here
    plan: safari,
    arrive: entrance,
    title: () => 2,
    moods: (n) => pick(LIGHTS, n),
    stars: [1.5, 4.5, 8.6],
    songs: [[0, 'dung-at-dawn'], [0.3, 'the-great-migration'], [0.8, 'is-that-rock-playing-music']],
    park: ['behind-the-painted-sky', 'bug-gardens-forever'], // once the sky is open, and a minute later
    last: ['beetle_statue', 'The giant beetle!', 'The whole park!'],
    opened: 'The sky was painted!',
    ladder: [['termite', 0.018], ['marula', 0.034], ['dung_friend', 0.044], ['tin_mug', 0.088], ['ostrich_egg', 0.13], ['meerkat', 0.25], ['clay_pot', 0.38], ['monkey', 0.47], ['flamingo', 0.72], ['gazelle', 0.9], ['wildebeest', 1.3], ['sky_panel', 1.5], ['souvenir_stall', 2.1], ['jeep', 2.7], ['elephant', 3.4], ['carousel', 5.9], ['hot_air_balloon', 7.2], ['beetle_statue', 8.6]],
    ranks: [[0.04, 'Dropping'], [0.12, 'Ostrich egg'], [0.3, 'Meerkat'], [0.7, 'Flamingo'], [1.5, 'Zebra'], [2.7, 'Giraffe'], [3.4, 'Elephant'], [5.9, 'Carousel'], [7.4, 'Baobab'], [8.6, 'Giant beetle'], [13, 'Whole park']],
  },
};

export default LEVELS;

// node places.mjs [seeds] - what lies in each place, by size: things of the right size for a ball that just got in, and the next ones to grow for; exits 1 when a place falls short
import { readFileSync } from 'node:fs';
import describe from '../game/js/catalog.js';
import {
  EDGE, Land, MILL,
} from '../game/js/land.js';
import { plan, sideOf } from '../game/js/level.js';

const list = describe(JSON.parse(readFileSync(new URL('../game/data/items.json', import.meta.url), 'utf8')));
const on = (id) => (t, items) => t.on !== null && list[items[t.on].kind].id === id;
const box = (x0, z0, x1, z1) => (t) => t.x > x0 && t.x < x1 && t.z > z0 && t.z < z1;
const round = (p, r) => (t) => Math.hypot(t.x - p.x, t.z - p.z) < r;

// place, size of the ball that gets in (from its sign, or when most players come by), where, how many right-sized things, how many of the next size
const PLACES = [
  ['the lawn', 0.12, box(-13.2, -6, 13.2, 12.2), 60, 40],
  ['the lawn, later', 0.3, box(-13.2, -6, 13.2, 12.2), 30, 14],
  ['rose terrace', 0.5, box(-4.9, -12.3, 13.2, -7.2), 14, 5],
  ['greenhouse terrace', 0.35, box(-13.2, -12.3, -5.2, -4.8), 14, 6],
  ['garden truck', 0.5, on('pickup'), 4, 0],
  ['corn field', 0.5, box(29, 26, 52, 45), 20, 8],
  ['treehouse deck', 1, on('treehouse'), 6, 0],
  ['around the oak', 0.7, round({ x: -20.8, z: 6.6 }, 8), 8, 4],
  ['hen yard', 0.7, round({ x: 24, z: -17 }, 8.5), 14, 5],
  ['hayloft deck', 1, on('barn_deck'), 6, 0],
  ['farmyard', 1.5, box(-24, -45, 32, -28), 24, 8],
  ['windmill road', 1.5, round(MILL, MILL.r + 4), 14, 6],
  ['orchard', 1.5, box(28, -23, 62, 15), 14, 14],
  ['pasture', 1.2, round({ x: -46, z: -12 }, 22), 24, 10],
  ['barn hill', 2.5, round({ x: -2, z: -56 }, 16), 6, 4],
];

const seeds = (process.argv[2] ?? '1,2,3,4,5,6').split(',').map(Number);
const sums = PLACES.map(() => [0, 0, 0, 0, Infinity, Infinity]);
seeds.forEach((seed) => {
  const side = sideOf(seed);
  const p = plan(list, Land.of(side), seed);
  const items = p.items.map((t) => ({ ...t, x: t.x * side, need: list[t.kind].need * t.scale }));
  PLACES.forEach(([, size, inside], i) => {
    const here = items.filter((t) => Math.hypot(t.x, t.z) < EDGE && list[t.kind].id !== 'golden_sun' && inside(t, items));
    const n = [here.filter((t) => t.need <= size * 0.2).length, here.filter((t) => t.need > size * 0.2 && t.need <= size * 0.45).length, here.filter((t) => t.need > size * 0.45 && t.need <= size * 1.05).length, here.filter((t) => t.need > size * 1.05 && t.need <= size * 2.5).length];
    n.forEach((v, k) => { sums[i][k] += v / seeds.length; });
    sums[i][4] = Math.min(sums[i][4], n[2]);
    sums[i][5] = Math.min(sums[i][5], n[3]);
  });
});
let bad = 0;
console.log('place                size   crumbs  small  right   next   fewest right/next');
PLACES.forEach(([name, size, , right, next], i) => {
  const s = sums[i];
  const ok = s[4] >= right && s[5] >= next;
  if (!ok) bad += 1;
  console.log(`${name.padEnd(20)} ${size.toFixed(2)} ${s.slice(0, 4).map((v) => v.toFixed(0).padStart(7)).join('')}   ${s[4]}/${s[5]}${ok ? '' : `   too few, wants ${right}/${next}`}`);
});
process.exit(bad ? 1 : 0);

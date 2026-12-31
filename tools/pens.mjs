// node pens.mjs <seed> <sizes> [in] - Level 3: floods the park (or with "in" the savanna) with a ball of each size and names every pocket it could not roll out of. Exits 1 on a pocket larger than 25 spots.
import { readFileSync } from 'node:fs';
import describe from '../game/js/catalog.js';
import Field from '../game/js/field.js';
import { sideOf } from '../game/js/level.js';
import LEVELS from '../game/js/levels.js';

const list = describe(JSON.parse(readFileSync(new URL('../game/data/items.json', import.meta.url), 'utf8')));
const [, , seed = '1', sizes = '2,3,4.2,5.4', where] = process.argv;
const level = LEVELS.safari;
const land = level.land(sideOf(Number(seed)));
const p = level.plan(list, land, Number(seed));
const field = new Field({ list }, land).fill(p);
field.things.forEach((t) => { if (t.k.id === 'sky_panel' || (t.k.move && t.k.move !== 'stay')) field.remove(t); });

const [half, cell] = where === 'in' ? [34, 0.4] : [74, 0.8];
const N = Math.ceil((2 * half) / cell) + 1;
const at = (n) => -half + n * cell;
let bad = 0;
sizes.split(',').map(Number).forEach((D) => {
  const rim = where === 'in' ? 33 : land.edge - D / 2;
  /** What stands in the way of the ball at a spot. */
  const blocked = (i, j) => {
    const [x, z] = [at(i), at(j)];
    if (Math.hypot(x, z) > rim) return ['the edge'];
    const y = Math.max(land.height(x, z), land.water(x, z) - D * 0.3) + D / 2;
    const by = [];
    field.around(x, z, D, (t) => { if (t.need > D && field.touch(t, x, y + 0.05, z, D * 0.47).depth > 0) by.push(t.k.id); });
    return by;
  };
  const free = Array.from({ length: N * N }, (_, n) => !blocked(n % N, Math.floor(n / N)).length);
  const seen = new Uint8Array(N * N);
  const parts = [];
  free.forEach((ok, first) => {
    if (!ok || seen[first]) return;
    const spots = [first];
    const walls = new Set();
    seen[first] = 1;
    for (let n = 0; n < spots.length; n += 1) {
      const [i, j] = [spots[n] % N, Math.floor(spots[n] / N)];
      [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => {
        const next = (j + b) * N + i + a;
        if (i + a < 0 || j + b < 0 || i + a >= N || j + b >= N || seen[next]) return;
        if (free[next]) { seen[next] = 1; spots.push(next); } else walls.add(next);
      });
    }
    parts.push({ spots, walls });
  });
  parts.sort((a, b) => b.spots.length - a.spots.length);
  const pockets = parts.slice(1).filter(({ spots }) => spots.length > 2);
  const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
  console.log(`seed ${seed}, ${D} m: ${parts[0].spots.length} spots; cut off: ${pockets.map(({ spots, walls }) => `${spots.length} at ${(mean(spots.map((n) => at(n % N))) * p.flip).toFixed(0)},${mean(spots.map((n) => at(Math.floor(n / N)))).toFixed(0)} by ${[...new Set([...walls].flatMap((n) => blocked(n % N, Math.floor(n / N))))].join(' ')}`).join('; ') || 'none'}`);
  if (pockets.some(({ spots }) => spots.length > 25)) bad += 1;
});
process.exit(bad ? 1 : 0);

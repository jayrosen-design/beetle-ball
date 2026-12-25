// node check.mjs - facts about the level that must hold for every seed; exits 1 when one does not
import { readFileSync } from 'node:fs';
import describe from '../game/js/catalog.js';
import { EDGE, Land, POND, plan, sideOf } from '../game/js/level.js';

const list = describe(JSON.parse(readFileSync(new URL('../game/data/items.json', import.meta.url), 'utf8')));
let bad = 0;
const fail = (m) => { bad += 1; if (bad < 12) console.log(`FAIL ${m}`); };
const seen = new Set();
const counts = [];
const starts = {};
for (let seed = 1; seed <= 60; seed += 1) {
  const side = sideOf(seed);
  const land = new Land(side);
  for (let x = -72; x <= 72; x += 2) for (let z = -72; z <= 72; z += 2) if (Math.hypot(x - POND.x * side, z - POND.z) > POND.r + 1.5 && land.height(x, z) < POND.level + 0.15) { fail(`seed ${seed}: dry land under water level at ${x},${z}`); x = 99; break; }
  const p = plan(list, land, seed);
  const inside = p.items.filter((t) => Math.hypot(t.x, t.z) < EDGE);
  counts.push(inside.length);
  starts[p.start.name] = (starts[p.start.name] ?? 0) + 1;
  inside.forEach((t) => seen.add(t.kind));
  if (inside.some((t) => !Number.isFinite(t.x + t.y + t.z + t.rot + t.scale))) fail(`seed ${seed}: a thing without a place`);
  // enough to eat for the first ball, and a way up through every size
  const first = inside.filter((t) => list[t.kind].need < 0.04 && Math.hypot(t.x - p.start.x, t.z - p.start.z) < 0.7).length;
  if (first < 25) fail(`seed ${seed}: only ${first} small things near ${p.start.name}`);
  for (let d = 0.03; d < 6; d *= 1.6) { const n = inside.filter((t) => list[t.kind].need > d && list[t.kind].need <= d * 1.6).length; if (n < 12) fail(`seed ${seed}: only ${n} things between ${d.toFixed(2)} and ${(d * 1.6).toFixed(2)} m`); }
  const big = inside.find((t) => t.kind !== undefined && list[t.kind].flat * t.scale > 0.3 && Math.hypot(t.x - p.start.x, t.z - p.start.z) < list[t.kind].flat * t.scale && !['flower_bed', 'picnic_blanket', 'raised_bed'].includes(list[t.kind].id) && list[t.kind].parts.length < 2);
  if (big) fail(`seed ${seed}: starts inside ${list[big.kind].id}`);
}
const never = list.filter((_, i) => !seen.has(i)).map((k) => k.id);
if (never.length) fail(`never placed: ${never.join(', ')}`);
console.log(`60 levels, ${Math.min(...counts)}-${Math.max(...counts)} things to roll up, ${seen.size} of ${list.length} kinds, starts ${JSON.stringify(starts)}${bad ? `, ${bad} failures` : ', all good'}`);
process.exit(bad ? 1 : 0);

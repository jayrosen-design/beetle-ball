// node check.mjs [from-to] - facts about the level that must hold for every seed; exits 1 when one does not. LEVEL=deep checks the level underground, LEVEL=safari the third one.
import { readFileSync } from 'node:fs';
import describe from '../game/js/catalog.js';
import { CREEK, LILY, POND, along } from '../game/js/land.js';
import Field from '../game/js/field.js';
import { sideOf } from '../game/js/level.js';
import LEVELS from '../game/js/levels.js';

const level = LEVELS[process.env.LEVEL ?? 'farm'];
const list = describe(JSON.parse(readFileSync(new URL('../game/data/items.json', import.meta.url), 'utf8')));
let bad = 0;
const fail = (m) => { bad += 1; if (bad < 12) console.log(`FAIL ${m}`); };
const seen = new Set();
const counts = [];
const starts = {};
const stuck = {};
let inFirm = 0;
const [from, to] = (process.argv[2] ?? '1-60').split('-').map(Number);
for (let seed = from; seed <= to; seed += 1) {
  const side = sideOf(seed);
  const land = level.land(side);
  const EDGE = land.edge;
  if (level.id === 'farm') for (let x = -72; x <= 72; x += 2) for (let z = -72; z <= 72; z += 2) if (Math.hypot(x - POND.x * side, z - POND.z) > POND.r + 1.5 && Math.hypot(x - LILY.x * side, z - LILY.z) > 3 && along(CREEK, x * side, z)[0] > 2 && land.height(x, z) < POND.level + 0.15) { fail(`seed ${seed}: dry land under water level at ${x},${z}`); x = 99; break; }
  const p = level.plan(list, land, seed);
  const inside = p.items.filter((t) => Math.hypot(t.x, t.z) < EDGE);
  counts.push(inside.length);
  starts[p.start.name] = (starts[p.start.name] ?? 0) + 1;
  inside.forEach((t) => seen.add(t.kind));
  if (inside.some((t) => !Number.isFinite(t.x + t.y + t.z + t.rot + t.scale))) fail(`seed ${seed}: a thing without a place`);
  // enough to eat for the first ball, and a way up through every size
  const first = inside.filter((t) => list[t.kind].need * t.scale < 0.04 && Math.hypot(t.x - p.start.x, t.z - p.start.z) < 0.7).length;
  if (first < 25) fail(`seed ${seed}: only ${first} small things near ${p.start.name}`);
  for (let d = 0.03; d < 6; d *= 1.6) { const n = inside.filter((t) => list[t.kind].need * t.scale > d && list[t.kind].need * t.scale <= d * 1.6).length; if (n < 12) fail(`seed ${seed}: only ${n} things between ${d.toFixed(2)} and ${(d * 1.6).toFixed(2)} m`); }
  const field = new Field({ list }, land).fill(p);
  // nothing with a body of its own stands where the ball begins, and the ball begins on something
  field.around(p.start.x, p.start.z, 0.3, (t) => { if (!t.k.stand && t.need > 0.04 && field.touch(t, p.start.x, p.start.y + 0.024, p.start.z, 0.02).depth > 0) fail(`seed ${seed}: starts inside ${t.k.id}`); });
  // nothing small is stuck inside something firm
  field.things.forEach((t) => {
    if (t.k.fixed || (t.plug && t.k.id !== 'golden_sun') || Math.hypot(t.x, t.z) > EDGE) return;
    const r = Math.min(t.k.flat, t.k.dims[1] / 2) * t.scale * 0.5;
    const y = t.y + t.k.middle[1] * t.scale;
    field.around(t.x, t.z, 0.01, (o) => { if (o !== t && o.k.fixed && o !== t.deck && t.deck !== o && field.touch(o, t.x, y, t.z, r).depth > r * 1.2) { stuck[`${t.k.id} in ${o.k.id}`] = (stuck[`${t.k.id} in ${o.k.id}`] ?? 0) + 1; inFirm += 1; } });
  });
}
if (inFirm > (to - from + 1) * 2) fail(`${inFirm} things stuck in firm ones: ${Object.entries(stuck).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, n]) => `${k} ${n}`).join(', ')}`);
const [least, most] = { farm: [0, 260], deep: [260, 394], safari: [394, list.length] }[level.id]; // which kinds were made for which level
const never = list.filter((_, i) => i >= least && i < most && !seen.has(i)).map((k) => k.id);
if (never.length) fail(`never placed: ${never.join(', ')}`);
console.log(`${to - from + 1} levels, ${Math.min(...counts)}-${Math.max(...counts)} things to roll up, ${seen.size} of ${list.length} kinds, starts ${JSON.stringify(starts)}${bad ? `, ${bad} failures` : ', all good'}`);
process.exit(bad ? 1 : 0);

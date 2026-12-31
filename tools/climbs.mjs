// node climbs.mjs [seed] [name part] - pushes a ball up every way of the level: one of the size on the sign must arrive, one a quarter smaller must not. LEVEL=deep takes the level underground, LEVEL=safari the third one, SLOTS=1 to 6 only looks for slots in one of its places.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import Ball from '../game/js/ball.js';
import describe from '../game/js/catalog.js';
import Field from '../game/js/field.js';
import { PLACES, SHAFTS } from '../game/js/deep.js';
import { CREEK, LILY, POND } from '../game/js/land.js';
import { sideOf } from '../game/js/level.js';
import LEVELS from '../game/js/levels.js';
import { HOLE, LAGOON } from '../game/js/plains.js';

const [, , seed = 1, only = ''] = process.argv;
const list = describe(JSON.parse(readFileSync(new URL('../game/data/items.json', import.meta.url), 'utf8')));
const level = LEVELS[process.env.LEVEL ?? 'farm'];
const plains = !only && level.id === 'safari';
const garden = !only && level.id === 'farm';
// waters: x, z, how far to go to be out of them, and the sizes of the balls that try
const few = [0.06, 0.14, 0.4];
const WATERS = {
  farm: [[LILY.x, LILY.z + 1, 3.4, few], [CREEK[1][0], CREEK[1][1], 3.4, few], [CREEK[2][0], CREEK[2][1], 3.4, few], [POND.x + 7, POND.z + 5, 9, few]],
  safari: [[HOLE.x - 3, HOLE.z - 1.5, 8, few], [26.3, -14.8, 4.4, [0.14, 0.5, 1.2]], [LAGOON.x, LAGOON.z + 4, 12.5, [2, 3.4]]],
};
const land = level.land(sideOf(Number(seed)));
const p = level.plan(list, land, Number(seed));
let bad = 0;

/** Rolls a ball of one size along the points without letting it grow. Returns where it got stuck, or null. */
function roll(c, D) {
  const field = new Field({ list }, land).fill(p);
  field.things.forEach((t) => { if (t.k.move && t.k.move !== 'stay') field.remove(t); }); // the animals do not stand still
  const ball = new Ball(field, land, new THREE.Texture());
  const [x, z] = c.points[0];
  const lid = field.things.find((t) => t.gate && t.place === c.place && c.name === 'the way down'); // underground: there the lid has to go
  ball.reset({ x, z, y: land.height(x, z) });
  const size = () => { ball.volume = D ** 3; ball.size = D; };
  size();
  ball.y = land.height(x, z) + D / 2;
  const against = () => { const names = []; field.around(ball.x, ball.z, D, (t) => { if (field.touch(t, ball.x, ball.y, ball.z, D * 0.53).depth > 0) names.push(`${t.k.id}${t.pitch ? '/' : ''}`); }); return names.join('+') || 'the land'; };
  let i = 1;
  let still = 0;
  let best = Infinity;
  for (let t = 0; t < 120; t += 1 / 60) {
    if (lid && !lid.live) return null;
    if (lid && t > 40) return 'the lid stays shut';
    const [gx, gz] = c.points[i];
    const [dx, dz] = [gx - ball.x, gz - ball.z];
    const d = Math.hypot(dx, dz);
    const last = i === c.points.length - 1;
    if (d < Math.max(0.12, D * (last ? 0.8 : 0.45))) { i += 1; best = Infinity; still = 0; if (last && !lid?.live) return null; if (last) i -= 1; } else {
      if (d < best - D * 0.02) { best = d; still = 0; } else still += 1 / 60;
      if (last && !lid && against().includes('golden_sun')) return null;
      if (still > 4) return `${i}/${c.points.length - 1} at ${ball.x.toFixed(2)},${ball.z.toFixed(2)} y ${(ball.y - D / 2).toFixed(2)} by ${against()}`;
      const [nx, nz] = c.points[Math.min(i + 1, c.points.length - 1)].map((v, n) => v - c.points[i][n]);
      const bend = last ? 0 : 1 - (nx * dx + nz * dz) / (Math.hypot(nx, nz) * d); // careful before a corner, as a player would be
      const slow = bend > 0.2 ? Math.min(1, 0.45 + d / (D * 3)) : 1;
      ball.update(1 / 60, { x: (dx / d) * slow, z: (dz / d) * slow });
      size();
    }
  }
  return 'too slow';
}

p.climbs.filter((c) => c.name.includes(only) && !process.env.SLOTS).forEach((c) => {
  const long = c.points.reduce((sum, [x, z], i) => (i ? sum + Math.hypot(x - c.points[i - 1][0], z - c.points[i - 1][1]) : 0), 0);
  const least = !c.place ? 0 : level.deep ? SHAFTS[c.place - 1].open : 1.5; // eslint-disable-line no-nested-ternary -- no smaller ball ever gets here
  const D = c.size || Math.max(0.045, long / 150, least * 1.1); // open to all: as small as time allows
  const up = roll(c, D);
  const wide = c.most > D * 1.5 ? roll(c, c.most * 0.8) : null;
  const small = c.size * 0.72 > least ? roll(c, c.size * 0.72) : 'open to all';
  const ok = !up && !wide && small;
  if (!ok) bad += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${c.name.padEnd(24)} ${D.toFixed(2)} m ${up ? `stuck ${up}` : 'arrives'}${wide ? `; ${(c.most * 0.8).toFixed(2)} m stuck ${wide}` : ''}; ${c.size * 0.72 > least ? (small ? `${(c.size * 0.72).toFixed(2)} m stops ${small}` : `${(c.size * 0.72).toFixed(2)} m gets up too`) : small}`); // eslint-disable-line no-nested-ternary
});

// from the water a ball of any size gets out again, whichever way it goes
if (!only) {
  (WATERS[level.id] ?? []).forEach(([x, z, far, sizes]) => sizes.forEach((D) => {
    const stuck = [];
    for (let i = 0; i < 6; i += 1) {
      const field = new Field({ list }, land).fill(p);
      field.things.forEach((t) => { if (t.k.move) field.remove(t); });
      const ball = new Ball(field, land, new THREE.Texture());
      ball.reset({ x: x * p.flip, z, y: land.water(x * p.flip, z) });
      const a = i * 1.047 + 0.3;
      let t = 0;
      for (; t < 60 && Math.hypot(ball.x - x * p.flip, ball.z - z) < far; t += 1 / 60) { ball.volume = D ** 3; ball.size = D; ball.update(1 / 60, { x: Math.sin(a), z: Math.cos(a) }); }
      if (t >= 60) stuck.push(`${((a * 180) / Math.PI).toFixed(0)}° at ${(ball.x * p.flip).toFixed(1)},${ball.z.toFixed(1)}`);
    }
    if (stuck.length > (level.id === 'farm' ? 1 : 3)) { // on the savanna rocks and boats lie in the water
      bad += 1;
      console.log(`FAIL a ${D} m ball does not get out of the water at ${x},${z} going ${stuck.join(', ')}`);
    }
  }));
}
// no slots: a ball of any size that fits gets away again from every spot on the ground
const slots = Number(process.env.SLOTS ?? 0);
const areas = [];
if (slots) areas.push([PLACES[slots].x * p.flip, PLACES[slots].z, PLACES[slots].r, [SHAFTS[slots - 1].open * 1.1, ...[1.05, 1.25].map((k) => (SHAFTS[slots]?.open ?? 9.1) * k)]]);
if (garden) areas.push([0, 0, 13, [0.12, 0.3, 0.5, 0.8]]);
if (plains) areas.push([0, 0, 30, [0.15, 0.4, 0.7, 1.1], 1.5], [0, 0, 69, [2, 3.2, 4.8, 6.2], 3.5]); // the savanna, and the park around it
areas.forEach(([cx, cz, wide, sizes, step]) => {
  const park = plains && wide > 30;
  const field = new Field({ list }, land).fill(p);
  field.things.forEach((t) => { if ((!t.k.fixed && !t.plug) || (slots && (t.k.id === 'golden_sun' || t.place !== slots)) || (park && t.k.id === 'sky_panel')) field.remove(t); });
  const ball = new Ball(field, land, new THREE.Texture());
  sizes.forEach((D) => {
    const held = [];
    let tried = 0;
    const by = step ?? (slots ? Math.max(D, wide / 13) : Math.max(0.5, D));
    for (let gx = cx - wide; gx <= cx + wide; gx += by) {
      for (let gz = cz - wide; gz <= cz + wide; gz += by) {
        let free = false;
        const from = Math.hypot(gx, gz);
        let inside = slots ? !land.fits(gx, gz, D * 0.45, D) : plains && (from > wide || (park && from < 45));
        for (let i = 0; i < 8 && !free && !inside; i += 1) {
          ball.reset({ x: gx + 0.03 * (i % 3), z: gz, y: 0 });
          ball.volume = D ** 3; ball.size = D;
          ball.y = land.height(ball.x, ball.z) + D / 2;
          field.around(ball.x, ball.z, D, (t) => { if (t.live && t.need > D && field.touch(t, ball.x, ball.y + 0.02, ball.z, D * 0.45).depth > 0) inside = true; });
          const a = i * 2.356;
          const eaten = [];
          for (let t = 0; t < (slots ? 3.4 : 2.2); t += 1 / 60) { ball.volume = D ** 3; ball.size = D; ball.update(1 / 60, { x: Math.sin(a), z: Math.cos(a) }); }
          ball.events.forEach(([k, t]) => { if (k === 'take') eaten.push(t); });
          ball.events.length = 0;
          if (eaten.length || Math.hypot(ball.x - gx, ball.z - gz) > (slots ? D * 2.2 : 0.4 + D * 1.3)) free = true;
        }
        if (!inside) tried += 1;
        if (!free && !inside) held.push(`${(gx * p.flip).toFixed(1)},${gz.toFixed(1)}`);
      }
    }
    if (slots || plains) console.log(`${slots ? PLACES[slots].name : park ? 'the park' : 'the savanna'}: a ${D.toFixed(2)} m ball gets away from ${tried - held.length} of ${tried} spots${held.length ? `, not from ${held.slice(0, 16).join(' ')}` : ''}`); // eslint-disable-line no-nested-ternary
    if (held.length > (slots ? 2 : 0)) { bad += 1; console.log(`FAIL a ${D} m ball is held at ${held.length} spots: ${held.slice(0, 16).join(' ')}`); }
  });
});
process.exit(bad ? 1 : 0);

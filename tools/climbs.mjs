// node climbs.mjs [seed] [name part] - pushes a ball up every way of the level: one of the size on the sign must arrive, one a quarter smaller must not.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import Ball from '../game/js/ball.js';
import describe from '../game/js/catalog.js';
import Field from '../game/js/field.js';
import {
  CREEK, LILY, Land, POND,
} from '../game/js/land.js';
import { plan, sideOf } from '../game/js/level.js';

const [, , seed = 1, only = ''] = process.argv;
const list = describe(JSON.parse(readFileSync(new URL('../game/data/items.json', import.meta.url), 'utf8')));
const land = Land.of(sideOf(Number(seed)));
const p = plan(list, land, Number(seed));
let bad = 0;

/** Rolls a ball of one size along the points without letting it grow. Returns where it got stuck, or null. */
function roll(c, D) {
  const field = new Field({ list }, land, POND).fill(p);
  field.things.forEach((t) => { if (t.k.move && t.k.move !== 'stay') field.remove(t); }); // the animals do not stand still
  const ball = new Ball(field, land, POND, new THREE.Texture());
  const [x, z] = c.points[0];
  ball.reset({ x, z, y: land.height(x, z) });
  const size = () => { ball.volume = D ** 3; ball.size = D; };
  size();
  ball.y = land.height(x, z) + D / 2;
  const against = () => { const names = []; field.around(ball.x, ball.z, D, (t) => { if (field.touch(t, ball.x, ball.y, ball.z, D * 0.53).depth > 0) names.push(`${t.k.id}${t.pitch ? '/' : ''}`); }); return names.join('+') || 'the land'; };
  let i = 1;
  let still = 0;
  let best = Infinity;
  for (let t = 0; t < 120; t += 1 / 60) {
    const [gx, gz] = c.points[i];
    const [dx, dz] = [gx - ball.x, gz - ball.z];
    const d = Math.hypot(dx, dz);
    const last = i === c.points.length - 1;
    if (d < Math.max(0.12, D * (last ? 0.8 : 0.45))) { i += 1; best = Infinity; still = 0; if (last) return null; } else {
      if (d < best - D * 0.02) { best = d; still = 0; } else still += 1 / 60;
      if (last && against().includes('golden_sun')) return null;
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

p.climbs.filter((c) => c.name.includes(only)).forEach((c) => {
  const long = c.points.reduce((sum, [x, z], i) => (i ? sum + Math.hypot(x - c.points[i - 1][0], z - c.points[i - 1][1]) : 0), 0);
  const D = c.size || Math.max(0.045, long / 150); // open to all: as small as time allows
  const up = roll(c, D);
  const wide = c.most > D * 1.5 ? roll(c, c.most * 0.8) : null;
  const small = c.size ? roll(c, c.size * 0.72) : 'open to all';
  const ok = !up && !wide && small;
  if (!ok) bad += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${c.name.padEnd(24)} ${D.toFixed(2)} m ${up ? `stuck ${up}` : 'arrives'}${wide ? `; ${(c.most * 0.8).toFixed(2)} m stuck ${wide}` : ''}; ${c.size ? (small ? `${(c.size * 0.72).toFixed(2)} m stops ${small}` : `${(c.size * 0.72).toFixed(2)} m gets up too`) : small}`); // eslint-disable-line no-nested-ternary
});

// from the water a ball of any size gets out again, whichever way it goes
if (!only) {
  [[LILY.x, LILY.z + 1, 3.4], [CREEK[1][0], CREEK[1][1], 3.4], [CREEK[2][0], CREEK[2][1], 3.4], [POND.x + 7, POND.z + 5, 9]].forEach(([x, z, far]) => [0.06, 0.14, 0.4].forEach((D) => {
    const stuck = [];
    for (let i = 0; i < 6; i += 1) {
      const field = new Field({ list }, land, POND).fill(p);
      field.things.forEach((t) => { if (t.k.move) field.remove(t); });
      const ball = new Ball(field, land, POND, new THREE.Texture());
      ball.reset({ x: x * p.flip, z, y: POND.level });
      const a = i * 1.047 + 0.3;
      let t = 0;
      for (; t < 60 && Math.hypot(ball.x - x * p.flip, ball.z - z) < far; t += 1 / 60) { ball.volume = D ** 3; ball.size = D; ball.update(1 / 60, { x: Math.sin(a), z: Math.cos(a) }); }
      if (t >= 60) stuck.push(`${((a * 180) / Math.PI).toFixed(0)}° at ${(ball.x * p.flip).toFixed(1)},${ball.z.toFixed(1)}`);
    }
    if (stuck.length > 1) { bad += 1; console.log(`FAIL a ${D} m ball does not get out of the water at ${x},${z} going ${stuck.join(', ')}`); }
  }));
}
// no slots in the garden: a ball of any size that fits gets away again from every spot on the ground
if (!only) {
  const field = new Field({ list }, land, POND).fill(p);
  field.things.forEach((t) => { if (!t.k.fixed && !t.plug) field.remove(t); });
  const ball = new Ball(field, land, POND, new THREE.Texture());
  [0.12, 0.3, 0.5, 0.8].forEach((D) => {
    const held = [];
    const step = Math.max(0.5, D);
    for (let gx = -13; gx <= 13; gx += step) {
      for (let gz = -12; gz <= 12; gz += step) {
        let free = false;
        let inside = false;
        for (let i = 0; i < 8 && !free && !inside; i += 1) {
          ball.reset({ x: gx + 0.03 * (i % 3), z: gz, y: 0 });
          ball.volume = D ** 3; ball.size = D;
          ball.y = land.height(ball.x, ball.z) + D / 2;
          field.around(ball.x, ball.z, D, (t) => { if (t.live && t.need > D && field.touch(t, ball.x, ball.y + 0.02, ball.z, D * 0.45).depth > 0) inside = true; });
          const a = i * 2.356;
          for (let t = 0; t < 2.2; t += 1 / 60) { ball.volume = D ** 3; ball.size = D; ball.update(1 / 60, { x: Math.sin(a), z: Math.cos(a) }); }
          if (Math.hypot(ball.x - gx, ball.z - gz) > 0.4 + D * 1.3) free = true;
        }
        if (!free && !inside) held.push(`${(gx * p.flip).toFixed(1)},${gz.toFixed(1)}`);
      }
    }
    if (held.length) { bad += 1; console.log(`FAIL a ${D} m ball is held at ${held.length} spots: ${held.slice(0, 16).join(' ')}`); }
  });
}
process.exit(bad ? 1 : 0);

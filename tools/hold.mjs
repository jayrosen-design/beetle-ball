// node hold.mjs [0..5] - holds one direction for 10 s from many places and sizes (one of six, or all): the ball must not get slower while the push stays the same. LEVEL=safari takes the third level.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import describe from '../game/js/catalog.js';
import Ball from '../game/js/ball.js';
import Field from '../game/js/field.js';
import { sideOf } from '../game/js/level.js';
import LEVELS from '../game/js/levels.js';
import { random } from '../game/js/util.js';

const list = describe(JSON.parse(readFileSync(new URL('../game/data/items.json', import.meta.url), 'utf8')));
const level = LEVELS[process.env.LEVEL ?? 'farm'];
const all = [[0.05, 1], [0.12, 3], [0.3, 8], [0.8, 20], [2, 35], [5, 45]]; // ball sizes, and how far from the start or middle
const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;

(process.argv[2] ? [all[process.argv[2]]] : all).forEach(([size, spread]) => {
  const buckets = Array.from({ length: 10 }, () => []);
  let blocked = 0;
  const by = {};
  let n = 0;
  for (let seed = 1; seed <= 4; seed += 1) {
    Math.random = random(seed);
    const land = level.land(sideOf(seed));
    const p = level.plan(list, land, seed);
    for (let i = 0; i < 6; i += 1) {
      const field = new Field({ list }, land).fill({ items: p.items.map((o) => ({ ...o })) });
      const ball = new Ball(field, land, new THREE.Texture());
      const a = Math.random() * 6.28;
      const r = Math.sqrt(Math.random()) * spread;
      const [x, z] = spread < 4 ? [p.start.x + Math.sin(a) * r, p.start.z + Math.cos(a) * r] : [Math.sin(a) * r, Math.cos(a) * r];
      ball.reset({ x, z, y: land.height(x, z) });
      ball.volume = size ** 3;
      ball.size = size;
      const w = Math.random() * 6.28;
      const wish = { x: Math.sin(w), z: Math.cos(w) };
      let last = [ball.x, ball.z];
      for (let s = 0; s < 10; s += 1) {
        for (let f = 0; f < 60; f += 1) { ball.update(1 / 60, wish); field.update(1 / 60, s + f / 60, ball); ball.events.length = 0; }
        const share = Math.hypot(ball.x - last[0], ball.z - last[1]) / ball.topSpeed;
        last = [ball.x, ball.z];
        if (Math.hypot(ball.x, ball.z) > land.edge - ball.size * 0.6) break; // the end of the land
        buckets[s].push(share);
        n += 1;
        if (share < 0.35) { blocked += 1; const k = ball.wall?.[2]?.k.id ?? 'a bank'; by[k] = (by[k] ?? 0) + 1; }
      }
    }
  }
  console.log(`${size} m: share of top speed each second ${buckets.map((l) => mean(l).toFixed(2)).join(' ')} | nearly stopped ${((blocked / n) * 100).toFixed(0)}% of the time: ${Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} ${v}`).join(', ')}`);
});

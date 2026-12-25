// node bot.mjs [seeds] [seconds] [skill 0..1] - plays Level 1 without a screen and reports how the ball grows.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import describe from '../game/js/catalog.js';
import Ball from '../game/js/ball.js';
import Field from '../game/js/field.js';
import { Land, POND, plan, sideOf } from '../game/js/level.js';
import steer from '../game/js/pilot.js';
import { random } from '../game/js/util.js';

const [, , seeds = '1,2,3,4,5,6', seconds = 300, skill = 0.8] = process.argv;
const list = describe(JSON.parse(readFileSync(new URL('../game/data/items.json', import.meta.url), 'utf8')));

const marks = [30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 360].filter((m) => m <= seconds);
console.log('seed start'.padEnd(26), marks.map((m) => `${m}s`.padStart(6)).join(''), ' things kinds  first at 1m/barn');
seeds.split(',').map(Number).forEach((seed) => {
  Math.random = random(seed * 7919); // the same run every time
  let mark = [0, 0, 0];
  let escape = null; // stalled: tries every direction in turn
  const traps = [];
  const land = new Land(sideOf(seed));
  const field = new Field({ list }, land, POND);
  const p = plan(list, land, seed);
  field.fill(p);
  const ball = new Ball(field, land, POND, new THREE.Texture());
  ball.reset(p.start);
  const state = { wait: 0, stuck: 0, dodge: 0, seed };
  const row = [];
  let t = 0;
  let metre = null;
  let barn = null;
  let bonks = 0;
  let worst = 0;
  const dt = 1 / 60;
  while (t < seconds) {
    const a = performance.now();
    let wish = t < 0.6 ? { x: 0, z: 0 } : steer(ball, field, state, dt, Number(skill));
    if (escape) { const way = Math.floor((t - escape.t) / 1.5) * 2.4; wish = { x: Math.sin(way), z: Math.cos(way) }; }
    ball.update(dt, wish);
    field.update(dt, t, ball);
    worst = Math.max(worst, performance.now() - a);
    ball.events.forEach(([k, o]) => { if (k === 'bonk') bonks += 1; if (k === 'take' && o.k.id === 'barn') barn = t; });
    ball.events.length = 0;
    t += dt;
    if (Math.hypot(ball.x - mark[0], ball.z - mark[1]) > Math.min(ball.size * 2.5, ball.topSpeed * 0.9)) { mark = [ball.x, ball.z, t]; escape = null; } else if (!escape && t - mark[2] > 6) escape = { t };
    else if (escape && t - escape.t > 24) {
      const near = [];
      field.around(ball.x, ball.z, ball.size, (o) => { const h = field.touch(o, ball.x, ball.y, ball.z, ball.size / 2); if (o.live && h.depth > -ball.size * 0.08) near.push(`${o.k.id}(${(o.need / ball.size).toFixed(1)}; ${h.x.toFixed(1)} ${h.y.toFixed(1)} ${h.z.toFixed(1)})`); });
      traps.push(`${t.toFixed(0)}s at ${ball.x.toFixed(2)},${ball.z.toFixed(2)} size ${(ball.size * 100).toFixed(0)}: ${near.join(' ')}`);
      escape = null;
      mark = [ball.x, ball.z, t];
    }
    if (metre === null && ball.size > 1) metre = t;
    if (marks.length > row.length && t >= marks[row.length]) row.push(ball.size);
    if (!Number.isFinite(ball.x + ball.y + ball.z)) throw new Error(`the ball left the world at ${t}`);
  }
  console.log(`${seed} ${p.start.name}`.padEnd(26), row.map((v) => (v < 1 ? `${(v * 100).toFixed(1)}c` : `${v.toFixed(2)}m`).padStart(6)).join(''), String(ball.count).padStart(6), String(ball.kinds.size).padStart(5), `  ${metre?.toFixed(0)}s / ${barn ? `${barn.toFixed(0)}s` : 'no'}  bonks ${bonks} slowest step ${worst.toFixed(1)}ms${traps.length ? `\n   TRAPPED ${traps.length}x, first ${traps.slice(0, 2).join('\n     then ')}` : ''}`);
});

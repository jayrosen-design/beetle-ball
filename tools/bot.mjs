// node bot.mjs [seeds] [seconds] [skill 0..1] [where or ''] [player, pilot or stroller] - plays a level without a screen and reports how the ball grows. LEVEL=deep plays the one underground, AT=1 to 6 from one of its places on. LEVEL=safari plays the third, AT=1 from where the sky has come down.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import describe from '../game/js/catalog.js';
import Ball from '../game/js/ball.js';
import Field from '../game/js/field.js';
import { level as depthOf } from '../game/js/deep.js';
import { sideOf } from '../game/js/level.js';
import { PaintedSky, Ride } from '../game/js/moving.js';
import LEVELS from '../game/js/levels.js';
import { random } from '../game/js/util.js';
import steer from '../game/js/pilot.js';
import Player from './player.mjs';
import stroll from './stroller.mjs';

const [, , seeds = '1,2,3,4,5,6', round = 360, skill = 0.8, tell = '', who = 'player'] = process.argv;
const level = LEVELS[process.env.LEVEL ?? 'farm'];
const list = describe(JSON.parse(readFileSync(new URL('../game/data/items.json', import.meta.url), 'utf8')));

const marks = [30, 60, 90, 120, 150, 180, 220, 260, 300, 340, 380, 420, 480].filter((m) => m <= round);
const SUN = 6; // seconds a golden sun gives, as in main.js
console.log('seed start'.padEnd(26), marks.map((m) => `${m}s`.padStart(6)).join(''), ' things kinds  first at 1m/won');
seeds.split(',').map(Number).forEach((seed) => {
  Math.random = random(seed * 7919); // the same run every time
  let mark = [0, 0, 0];
  let escape = null; // stalled: tries every direction in turn
  const traps = [];
  const land = level.land(sideOf(seed));
  const field = new Field({ list }, land);
  const p = level.plan(list, land, seed);
  const place = Number(process.env.AT ?? 0);
  const down = Array(place).fill('-'); // when it came to each place underground
  field.fill(p);
  const ball = new Ball(field, land, new THREE.Texture());
  ball.reset(p.start);
  if (place) { const { x, z, size } = level.arrive(place, p.flip); Object.assign(ball, { x, z, size, volume: size ** 3, y: field.floor(x, z) + size / 2 }); }
  const rides = (p.rides ?? []).map((r) => new Ride(field, r));
  const painted = p.wall ? new PaintedSky(field, p.wall.map((n) => field.things[n])) : null;
  if (painted && place) field.remove(painted.panels[0]);
  if (painted) field.depths = [0, 0];
  let opened = null;
  const pilot = { wait: 0, stuck: 0, dodge: 0, seed, way: p.start.face };
  const player = new Player(ball, field, p.climbs, { skill: Number(skill) });
  const row = [];
  let t = 0;
  let metre = null;
  let barn = null;
  let bonks = 0;
  let suns = 0;
  let butts = 0;
  let worst = 0;
  const dt = 1 / 60;
  let seconds = Number(round);
  while (t < seconds && !barn) { // the last thing is the goal: after it the round is won
    const a = performance.now();
    let wish = t < 0.6 ? { x: 0, z: 0 } : { player: () => player.steer(dt), pilot: () => steer(ball, field, pilot, dt, Number(skill)), stroller: () => stroll(ball, field, pilot, dt, Number(skill)) }[who]();
    if (escape) { const way = Math.floor((t - escape.t) / 1.5) * 2.4; wish = { x: Math.sin(way), z: Math.cos(way) }; }
    ball.update(dt, wish);
    field.update(dt, t, ball);
    if (painted) {
      painted.update(dt);
      if (painted.open && opened === null) { opened = t; field.depths = [0, 1]; }
      if (painted.open) rides.forEach((r) => r.update(dt));
    }
    worst = Math.max(worst, performance.now() - a);
    ball.events.forEach(([k, o]) => { if (k === 'bonk') bonks += 1; if (k === 'butt') butts += 1; if (k === 'take' && o.k.id === 'golden_sun') { suns += 1; seconds += SUN; } if (k === 'take' && o.k.id === level.last[0]) barn = t; });
    ball.events.length = 0;
    t += dt;
    if (level.deep && ball.grounded && Math.floor(depthOf(ball.y - ball.size / 2)) > down.length) down.push(`${t.toFixed(0)}s ${(ball.size * 100).toFixed(0)}cm`);
    if (tell && Math.floor(t / 6) !== Math.floor((t - dt) / 6)) console.log(`  ${t.toFixed(0)}s ${(ball.size * 100).toFixed(0)}cm at ${(ball.x * p.flip).toFixed(1)},${ball.z.toFixed(1)} up ${(ball.y - ball.size / 2).toFixed(2)} for ${player.plan?.c?.name ?? player.plan?.t?.k?.id ?? player.plan?.name ?? 'nothing'}`);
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
  console.log(`${seed} ${p.start.name}`.padEnd(26), row.map((v) => (v < 1 ? `${(v * 100).toFixed(1)}c` : `${v.toFixed(2)}m`).padStart(6)).join(''), String(ball.count).padStart(6), String(ball.kinds.size).padStart(5), `  ${metre?.toFixed(0)}s / ${barn ? `${barn.toFixed(0)}s` : 'no'}  end ${ball.size.toFixed(2)}m after ${t.toFixed(0)}s  suns ${suns} bonks ${bonks} butts ${butts} slowest step ${worst.toFixed(0)}ms${level.deep ? `\n     down: ${down.join(', ')}` : ''}${painted ? `  sky down ${opened?.toFixed(0) ?? 'never'}s` : ''}\n     up: ${player.reached.join(', ')}${Object.keys(player.failed).length ? `; gave up: ${JSON.stringify(player.failed)}` : ''}${traps.length ? `\n   TRAPPED ${traps.length}x, first ${traps.slice(0, 2).join('\n     then ')}` : ''}`);
});

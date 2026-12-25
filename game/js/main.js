// Beetle Ball: puts the pieces together and runs the clock.
import * as THREE from 'three';
import Ball from './ball.js';
import Beetle from './beetle.js';
import describe, { WISHES } from './catalog.js';
import Field from './field.js';
import Ground from './ground.js';
import Input from './input.js';
import Items from './items.js';
import {
  Land, MOODS, POND, plan, sideOf,
} from './level.js';
import steer from './pilot.js';
import Sky from './sky.js';
import Sound from './sound.js';
import Ui from './ui.js';
import {
  clamp, damp, smooth,
} from './util.js';

const ROUND = 300; // seconds
const STARS = [1.5, 4, 9.3]; // metres
const STORE = 'beetle-ball';

const query = new URLSearchParams(window.location.search);
const touch = window.matchMedia('(pointer: coarse)').matches;
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = touch || Math.min(window.innerWidth, window.innerHeight) < 500;

const saved = { best: 0, found: [], sound: true, runs: 0 };
try { Object.assign(saved, JSON.parse(localStorage.getItem(STORE))); } catch { /* nothing kept yet, or not allowed */ }
const keep = () => { try { localStorage.setItem(STORE, JSON.stringify(saved)); } catch { /* this visit only */ } };

class Game {
  constructor(items, ground, beetle, ui) {
    this.items = items;
    this.ground = ground;
    this.beetle = beetle;
    this.ui = ui;
    this.sound = new Sound(saved.sound);
    this.renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('world'), antialias: !small || window.devicePixelRatio < 2, powerPreference: 'high-performance', stencil: false });
    const { renderer } = this;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.01, 400);
    this.sky = new Sky(renderer, this.scene, small ? 1024 : 2048);
    this.scene.add(items.group, ground.group, beetle.holder);
    items.prepare(renderer);

    this.input = new Input(renderer.domElement, document.getElementById('stick'));
    this.input.onDash = () => this.dash();
    this.input.onPause = () => this.pause();
    this.input.onTouch = (kind) => { this.sound.wake(); this.last = kind; };

    // sharpness follows the speed of the device
    this.sharpest = Math.min(window.devicePixelRatio, small ? 2 : 1.75);
    this.sharp = Math.min(this.sharpest, small ? 1.6 : 1.5);
    this.slow = 0;
    this.quick = 0;
    this.detail = 1;
    this.resize();
    window.addEventListener('resize', () => this.resize());

    this.frustum = new THREE.Frustum();
    this.matrix = new THREE.Matrix4();
    this.eye = new THREE.Vector3();
    this.aim = new THREE.Vector3();
    this.time = 0;
    this.mode = 'title';
    this.pilot = { wait: 0, stuck: 0, dodge: 0, seed: 1 };
    this.begin(Number(query.get('seed')) || 1 + Math.floor(Math.random() * 1e6), 'title');
  }

  resize() {
    const [w, h] = [window.innerWidth, window.innerHeight];
    this.renderer.setPixelRatio(this.sharp);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w > h ? 46 : 62;
    this.camera.updateProjectionMatrix();
  }

  // ---- a run ----

  begin(seed, mode) {
    this.seed = seed;
    this.mode = mode;
    const { list } = this.items;
    const side = sideOf(seed);
    const land = new Land(side);
    const water = { ...POND, x: POND.x * side };
    const p = plan(list, land, seed);
    this.start = p.start;
    this.field = new Field(this.items, land, water).fill(p);
    if (this.ball) { this.scene.remove(this.ball.mesh); this.ball.mesh.geometry.dispose(); this.ball.mesh.material.dispose(); }
    this.ball = new Ball(this.field, land, water, this.ground.soil);
    this.ball.reset(p.start);
    this.scene.add(this.ball.mesh);
    const decks = this.field.things.filter((t) => ['flower_bed', 'raised_bed', 'picnic_blanket'].includes(t.k.id)).map((t) => ({ x: t.x, z: t.z, rot: t.rot, w: t.k.dims[0] * t.scale, d: t.k.dims[2] * t.scale }));
    this.ground.build(land, side, decks, small ? 64 : 92);
    this.mood = MOODS[query.has('mood') ? Number(query.get('mood')) : seed % MOODS.length];
    this.sky.set(this.mood, side);
    this.yaw = p.start.face;
    this.beetle.heading = p.start.face;
    this.beetle.y = null;
    this.zoom = 0;
    this.left = ROUND;
    this.clock = 0;
    this.fresh = [];
    this.want = null;
    this.wishWait = 14;
    this.ended = 0;
    this.known = new Set(saved.found);
    this.moved = 0;
    this.lead = null;
    this.follow(1, true);
  }

  play(mode) {
    this.sound.wake();
    this.begin(Number(query.get('seed')) || 1 + Math.floor(Math.random() * 1e6), mode);
    this.ui.begin(mode === 'play');
    this.ui.view('play');
    this.input.release();
    this.input.on = true;
    this.sound.play(this.seed);
    this.ui.cheer(mode === 'play' ? 'Roll!' : 'Free roll');
    this.ui.hint(touch ? 'Drag anywhere to roll' : 'Roll with WASD, arrow keys or by dragging');
    this.stage = 0;
  }

  menu() {
    this.input.on = false;
    this.sound.stop();
    this.begin(1 + Math.floor(Math.random() * 1e6), 'title');
    this.ui.title(saved);
    this.ui.view('title');
  }

  pause(on = true) {
    if (!['play', 'free'].includes(this.mode) || this.ended) return;
    if (on === Boolean(this.held)) return;
    this.held = on;
    this.input.on = !on;
    this.input.release();
    this.sound.sleep(on);
    this.ui.view(on ? 'paused' : 'play');
    if (on) document.getElementById('resume').focus({ preventScroll: true });
  }

  dash() {
    if (this.held || this.ended) return;
    if (this.ball.dash()) this.sound.dash();
  }

  finish() {
    this.ended = 0.001;
    this.input.on = false;
    this.input.release();
    this.beetle.cheer(30);
    this.sound.stop();
    this.sound.chime([67, 72, 76, 79, 84, 79, 84], 0.13, 0.16);
    this.ui.cheer('Time!');
  }

  results() {
    const { ball } = this;
    const best = ball.goalSize > saved.best;
    if (best) saved.best = ball.goalSize;
    saved.runs += 1;
    keep();
    const { list } = this.items;
    this.ui.over({
      title: ball.goalSize >= STARS[2] ? 'The whole farm!' : 'Time!', stars: STARS.filter((s) => ball.goalSize >= s).length, size: ball.goalSize, best, things: ball.count, kinds: ball.kinds.size, fresh: this.fresh.length, top: [...ball.kinds.keys()].sort((a, b) => list[b].need - list[a].need).slice(0, 5),
    });
    this.ui.view('over');
    document.getElementById('again').focus({ preventScroll: true });
  }

  // ---- wishes: a few of one kind, picked to suit the size of the ball ----

  wish(dt) {
    if (this.mode !== 'play') return;
    const { ball } = this;
    const { list } = this.items;
    if (this.want) {
      if (this.want.have >= this.want.want || list[this.want.kind].need < ball.size * 0.13) {
        this.want.off = (this.want.off ?? 1) - dt;
        if (this.want.off < 0) { this.want = null; this.ui.wish(null); this.wishWait = 5; }
      }
      return;
    }
    this.wishWait -= dt;
    if (this.wishWait > 0 || this.left < 25) return;
    const near = new Map();
    this.field.things.forEach((t) => {
      if (!t.live || !WISHES.has(t.k.id) || t.need > ball.size * 1.15 || t.need < ball.size * 0.4 || Math.hypot(t.x - ball.x, t.z - ball.z) > ball.size * 45 + 2) return;
      near.set(t.kind, (near.get(t.kind) ?? 0) + 1);
    });
    const choice = [...near].filter(([, n]) => n >= 4);
    this.wishWait = 3;
    if (!choice.length) return;
    const [kind, n] = choice[Math.floor(Math.random() * choice.length)];
    this.want = { kind, name: list[kind].name, have: 0, want: clamp(Math.round(n * 0.5), 3, 5), gain: 10 };
    this.ui.wish(this.want);
  }

  // ---- one frame ----

  events() {
    const { ball, ui, sound, items } = this;
    const quiet = this.mode === 'title';
    ball.events.forEach(([what, a, b, c]) => {
      if (quiet) return;
      if (what === 'take') {
        const k = items.list[a.kind];
        const fresh = !this.known.has(k.id);
        if (fresh) { this.known.add(k.id); this.fresh.push(a.kind); saved.found.push(k.id); }
        ui.find(a.kind, fresh);
        sound.take(a.need / ball.size, k.voice);
        this.shake = Math.max(this.shake ?? 0, smooth(0.5, 1, a.need / ball.size) * 0.6);
        if (k.id === 'barn') { ui.cheer('The barn!'); sound.chime([60, 64, 67, 72, 76, 79, 84, 88], 0.08, 0.18); this.beetle.cheer(1.6); }
        if (this.want && this.want.kind === a.kind && this.want.have < this.want.want) {
          this.want.have += 1;
          if (this.want.have === this.want.want) { this.left += this.want.gain; ui.cheer(`+${this.want.gain} seconds`); sound.chime([72, 76, 79, 84]); this.beetle.cheer(0.9); }
          ui.wish(this.want);
        }
      } else if (what === 'bonk') {
        sound.bump(b);
        this.shake = 0.5 * clamp(b, 0.3, 1);
        if (c) ui.hint('Too big for now');
        this.hintOff = 1.6;
      } else if (what === 'land') sound.bump(clamp(a / 9, 0, 0.7));
      else if (what === 'splash' && a) sound.splash();
    });
    ball.events.length = 0;
  }

  wishDirection(dt) {
    if (this.auto) return this.auto(this, dt);
    if (this.mode === 'title') return steer(this.ball, this.field, this.pilot, dt, 0.6);
    const { x, y, turn, manual } = this.input.read(dt);
    this.yaw -= turn;
    // steering sideways also brings the view around
    if (!manual) this.yaw -= x * (y < -0.3 ? 0.5 : 1) * dt * 1.7;
    if (Math.hypot(x, y) > 0.2) this.moved += dt;
    const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    return { x: s * y - c * x, z: c * y + s * x };
  }

  coach(dt) {
    if (this.hintOff > 0) { this.hintOff -= dt; if (this.hintOff <= 0) this.ui.hint(null); return; }
    if (this.stage === 0 && this.moved > 0.8) { this.stage = 1; this.hintOff = 0.01; } else if (this.stage === 1 && this.moved > 2.5 && saved.runs < 3) { this.stage = 2; this.ui.hint('Smaller things stick. Bigger things wait.'); this.hintOff = 3.4; } else if (this.stage === 2 && this.moved > 16) { this.stage = 3; this.ui.hint(touch ? 'Tap the arrows to dash' : 'Space to dash'); this.hintOff = 3; }
  }

  step(dt) {
    const { ball, field } = this;
    if (this.ended) {
      this.ended += dt;
      ball.update(dt, { x: 0, z: 0 });
      if (this.ended > 2.4 && this.mode !== 'over') { this.mode = 'over'; this.results(); }
    } else {
      ball.update(dt, this.wishDirection(dt));
      if (this.mode !== 'title') {
        this.clock += dt;
        this.wish(dt);
        this.coach(dt);
        const reached = this.ui.size(ball);
        if (reached !== null && this.clock > 1) this.sound.chime([76, 83], 0.07, 0.07);
        this.ui.dash(1 - ball.boostWait / 3.2);
        if (this.mode === 'play') {
          if (this.moved > 0 || this.clock > 4) this.left -= dt;
          if (this.ui.clock(this.left)) this.sound.tick();
          if (this.left <= 0) this.finish();
        }
      } else if (this.clock > 75) this.begin(this.seed + 1, 'title'); else this.clock += dt;
    }
    field.update(dt, this.time, ball);
    this.events();
    this.beetle.update(dt, ball, field, this.yaw, this.ended > 0);
    const speed = Math.hypot(ball.vx, ball.vz) / ball.topSpeed;
    this.sound.roll(this.mode === 'title' ? 0 : clamp(speed, 0, 1.4), ball.size, ball.grounded);
  }

  follow(dt, now = false) {
    const { ball, camera } = this;
    const D = ball.size;
    const tall = camera.aspect < 1;
    if (this.mode === 'title') this.yaw += dt * 0.07;
    else if (this.ended) this.yaw += dt * 0.25;
    const speed = Math.hypot(ball.vx, ball.vz) / ball.topSpeed;
    this.zoom = damp(this.zoom, clamp(speed, 0, 1.5), 2.5, dt);
    const far = D * ((tall ? 3.7 : 3.9) + this.zoom * 0.35) * (this.mode === 'title' ? 1.12 : 1);
    const high = D * (tall ? 2.9 : 2.25);
    const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    // look a little ahead, and up more as the ball grows, so that what comes next is in view
    const k = now ? 1 : 1 - Math.exp(-14 * dt);
    if (!this.lead || now) this.lead = new THREE.Vector3(ball.x, ball.y, ball.z);
    this.lead.x = ball.x;
    this.lead.z = ball.z;
    this.lead.y += (ball.y - this.lead.y) * (now ? 1 : 1 - Math.exp(-9 * dt));
    const ahead = D * (tall ? 0.9 : 0.6);
    this.aim.set(this.lead.x + s * ahead, this.lead.y + D * (tall ? 0.3 : 0.42), this.lead.z + c * ahead);
    this.eye.set(this.lead.x - s * far, this.lead.y + high, this.lead.z - c * far);
    this.eye.y = Math.max(this.eye.y, this.field.land.height(this.eye.x, this.eye.z) + D * 0.7, POND.level + D * 0.5);
    if (this.mode === 'title') this.aim.y -= D * (tall ? 1.2 : 0.95); // room for the buttons below
    camera.position.lerp(this.eye, k);
    camera.position.x = this.eye.x;
    camera.position.z = this.eye.z;
    this.shake = damp(this.shake ?? 0, 0, 9, dt);
    if (!calm && this.shake > 0.01) { camera.position.y += Math.sin(this.time * 71) * this.shake * D * 0.06; camera.position.x += Math.sin(this.time * 57) * this.shake * D * 0.04; }
    camera.lookAt(this.aim);
    camera.near = D * 0.22;
    camera.far = 330;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  draw(dt) {
    const { camera, frustum, matrix, field, ball, items } = this;
    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(matrix);
    field.draw(camera, frustum.planes, ball, this.time, this.detail, this.sky.reach ?? 1);
    ball.draw(items, dt);
    items.flush();
    this.ground.update(this.time, ball, this.mood.wet ?? 0, this.yaw);
    this.sky.update(this.time, ball, camera);
    this.renderer.render(this.scene, camera);
  }

  frame(now) {
    const real = Math.min(0.1, (now - (this.then ?? now)) / 1000);
    this.then = now;
    if (this.held || document.hidden) return;
    const dt = Math.min(real, 1 / 20);
    this.time += dt;
    this.step(dt);
    this.follow(dt);
    this.draw(dt);
    this.adapt(real);
  }

  /** Fewer pixels when frames come late, more when there is room. */
  adapt(real) {
    if (query.has('fixed') || real <= 0 || real > 0.09) return;
    this.slow = real > 1 / 50 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    this.quick = real < 1 / 57 ? this.quick + 1 : 0;
    if (this.slow > 40) {
      this.slow = 0;
      if (this.sharp > 0.85) this.sharp = Math.max(0.85, this.sharp * 0.87); else this.detail = Math.max(0.6, this.detail - 0.1);
      this.tries = (this.tries ?? 0) + 1;
      this.resize();
    } else if (this.quick > 420 && this.sharp < this.sharpest && (this.tries ?? 0) < 3) {
      this.quick = 0;
      this.sharp = Math.min(this.sharpest, this.sharp * 1.1);
      this.resize();
    }
  }
}

async function main() {
  const got = { items: 0, atlas: 0 };
  const probe = document.createElement('canvas').getContext('webgl2');
  if (!probe) throw new Error('This browser has no WebGL 2, which the game needs.');
  probe.getExtension('WEBGL_lose_context')?.loseContext();
  const show = (text) => { document.getElementById('bar').style.height = `${Math.round(Math.min(1, (got.items + got.atlas) / 6.7e6) * 100)}%`; if (text) document.getElementById('loadText').textContent = text; };
  const [items, ground, beetle] = await Promise.all([
    Items.load((k, n) => { got[k] = n; show(); }, { bump: !small }),
    Ground.load(),
    Beetle.load(),
    document.fonts.load('40px Bagel'),
  ]);
  describe(items.list);
  const ui = new Ui(items.list);
  show('Growing the garden');
  await new Promise((done) => { requestAnimationFrame(() => setTimeout(done, 0)); });
  const game = new Game(items, ground, beetle, ui);
  window.beetleBall = game;

  ui.on('play', () => game.play('play'));
  ui.on('free', () => game.play('free'));
  ui.on('again', () => game.play('play'));
  ui.on('restart', () => { const { mode } = game; game.pause(false); game.play(mode); });
  ui.on('home', () => game.menu());
  ui.on('quit', () => { game.pause(false); keep(); game.menu(); });
  ui.on('pause', () => game.pause());
  ui.on('resume', () => game.pause(false));
  ui.on('dash', () => game.dash());
  ui.on('sound', () => { saved.sound = !saved.sound; keep(); game.sound.set(saved.sound); ui.sound(saved.sound); });
  ui.on('book', () => { ui.book(saved.found); ui.view('book'); });
  ui.on('bookClose', () => ui.view('title'));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { keep(); game.pause(); } });
  ui.sound(saved.sound);
  ui.title(saved);
  game.frame(performance.now());
  ui.view('title');
  const loop = (now) => { requestAnimationFrame(loop); game.frame(now); };
  if (!query.has('still')) requestAnimationFrame(loop);
}

main().catch((e) => {
  document.getElementById('loadText').textContent = e.message.includes('WebGL') ? e.message : 'The garden did not load. Please reload the page.';
  console.error(e);
});

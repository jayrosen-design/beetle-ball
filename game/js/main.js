// Beetle Ball: puts the pieces together and runs the clock.
import * as THREE from 'three';
import Air, { DRIFTS } from './air.js';
import Ball from './ball.js';
import Beetle from './beetle.js';
import describe, { WISHES } from './catalog.js';
import Cave, { MOTES } from './cave.js';
import {
  HEART, PLACES, SHAFTS, level as depthOf,
} from './deep.js';
import Field from './field.js';
import Ground, { picture } from './ground.js';
import Input from './input.js';
import Items from './items.js';
import Lens from './lens.js';
import { sideOf } from './level.js';
import LEVELS from './levels.js';
import { noise, softenShadows } from './maps.js';
import Mirror from './mirror.js';
import { PaintedSky, Ride } from './moving.js';
import {
  COLLECTION, FREE, HURRY, PRIZES, THEME,
} from './music.js';
import steer from './pilot.js';
import Sky from './sky.js';
import Sound from './sound.js';
import Suns from './suns.js';
import Ui from './ui.js';
import {
  clamp, damp, smooth,
} from './util.js';

const ROUND = 360; // seconds
const SUN = 6; // seconds for a golden sun
const STORE = 'beetle-ball';

const query = new URLSearchParams(window.location.search);
const touch = window.matchMedia('(pointer: coarse)').matches;
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = touch || Math.min(window.innerWidth, window.innerHeight) < 500;

const saved = { best: 0, deepBest: 0, safariBest: 0, level: 'farm', found: [], sound: true, runs: 0 };
try { Object.assign(saved, JSON.parse(localStorage.getItem(STORE))); } catch { /* nothing kept yet, or not allowed */ }
const keep = () => { try { localStorage.setItem(STORE, JSON.stringify(saved)); } catch { /* this visit only */ } };

class Game {
  constructor(items, ground, rock, beetle, ui) {
    this.items = items;
    this.ground = ground;
    this.cave = new Cave(ground, rock);
    this.level = first();
    this.beetle = beetle;
    this.ui = ui;
    this.sound = new Sound(saved.sound);
    this.renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('world'), antialias: false, powerPreference: 'high-performance', stencil: false });
    const { renderer } = this;
    renderer.toneMapping = THREE.NoToneMapping; // the lens does it
    const least = query.has('look') ? Number(query.get('look')) : 2;
    this.lens = new Lens(renderer, Math.min(least, small ? 1 : 2), small && window.devicePixelRatio >= 2 ? 0 : 4);
    this.mirror = new Mirror(renderer, small ? 0.32 : 0.5);
    softenShadows(...(small ? [4, 8, 3.2] : [6, 14, 5.2]));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.01, 400);
    this.sky = new Sky(renderer, this.scene, items.sky, small ? 1024 : 2048);
    this.suns = new Suns();
    this.air = new Air(small ? 180 : 400);
    this.scene.add(items.group, ground.group, this.cave.group, beetle.holder, this.suns.mesh, this.air.group);
    const grains = noise(renderer);
    items.prepare(renderer, grains, small ? 0.5 : 1);
    items.uniforms.uGrain.value = small ? 0 : 1;
    ground.prepare(renderer, grains, this.mirror);
    this.cave.prepare(renderer, ground);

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
    const { level } = this;
    const { list } = this.items;
    const side = sideOf(seed);
    const land = level.land(side);
    this.ui.enter(level);
    const p = level.plan(list, land, seed);
    this.start = p.start;
    this.pilot = { wait: 0, stuck: 0, dodge: 0, seed: 1, home: level.deep ? () => { const s = SHAFTS[this.place] ?? HEART; return [s.x * side, s.z]; } : null };
    this.climbs = p.climbs.filter((c) => c.size > 0);
    this.open = 0; // the largest gate passed so far
    this.field = new Field(this.items, land).fill(p);
    if (this.ball) { this.scene.remove(this.ball.mesh); this.ball.mesh.geometry.dispose(); this.ball.mesh.material.dispose(); }
    this.ball = new Ball(this.field, land, this.ground.soil);
    this.ball.reset(p.start);
    this.rides = (p.rides ?? []).map((r) => new Ride(this.field, r));
    this.painted = p.wall ? new PaintedSky(this.field, p.wall.map((n) => this.field.things[n])) : null;
    this.reveal = 0; // how much of the light behind the painted sky has come in
    this.place = 0; // underground: how many places down. On the savanna: 1 once the sky is open
    this.lids = this.field.things.filter((t) => t.gate);
    const at = level.arrive ? Number(query.get('at')) || (mode === 'title' ? level.title(seed) : 0) : 0;
    if (at > 0) this.drop(level.arrive(at, side));
    if (this.painted) this.field.depths = [0, this.place];
    this.scene.add(this.ball.mesh);
    this.suns.begin(this.field.things, p.climbs);
    this.moods = level.moods(query.has('mood') ? Number(query.get('mood')) : seed);
    this.ground.group.visible = !level.deep;
    this.cave.group.visible = Boolean(level.deep);
    if (level.deep) {
      this.cave.build(land, side, this.field.things, seed);
      this.field.light = (x, z, out) => this.cave.light(x, z, out);
    } else {
      const things = this.field.things.map((t) => ({ k: t.k, x: t.x * side, z: t.z, rot: t.rot * side, scale: t.scale, on: t.on }));
      this.ground.build(land, side, things, seed, small ? 64 : 92, level);
      this.brighten([1, 1, 1]);
      this.items.uniforms.uLamp.value.setScalar(0);
    }
    this.sky.set(this.moods, side);
    this.air.clear();
    this.yaw = this.face ?? p.start.face;
    this.face = null;
    this.beetle.heading = this.yaw;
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
    this.hush = 0;
    this.burnt = 0;
    this.opened = -99; // when the sky came down
    this.hurry = false;
    this.lead = null;
    this.follow(1, true);
  }

  /** Starts further along. */
  drop({ place, x, z, size, face }) {
    const { ball } = this;
    Object.assign(ball, { x, z, size, volume: size ** 3, y: this.field.floor(x, z) + size / 2 });
    Object.assign(this, { place, face });
    if (this.painted && place) { this.field.remove(this.painted.panels[0]); for (let i = 0; i < 80; i += 1) this.painted.update(0.1); this.reveal = 1; }
  }

  /** Another level, seen behind the title. Its models may have to be fetched first. */
  async choose(id) {
    if (this.level.id === id || this.fetching) return;
    this.fetching = true;
    const button = document.getElementById(id);
    try {
      await this.items.more(LEVELS[id].pack ?? 0, (share) => button.style.setProperty('--got', `${Math.round(share * 100)}%`));
    } catch { return; } finally { this.fetching = false; button.style.removeProperty('--got'); }
    this.level = LEVELS[id];
    saved.level = id;
    keep();
    this.begin(1 + Math.floor(Math.random() * 1e6), 'title');
    this.ui.title(saved);
  }

  play(mode) {
    this.sound.wake();
    this.begin(Number(query.get('seed')) || 1 + Math.floor(Math.random() * 1e6), mode);
    this.ui.begin(mode === 'play');
    this.ui.suns(0, this.suns.list.length);
    this.ui.view('play');
    this.input.release();
    this.input.on = true;
    this.ui.depth(0);
    this.ui.cheer(mode === 'play' ? 'Roll!' : 'Free roll');
    this.ui.hint(touch ? 'Drag anywhere to roll' : 'Roll with WASD, arrow keys or by dragging');
    this.stage = 0;
  }

  menu() {
    this.input.on = false;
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
    this.sound.chime([67, 72, 76, 79, 84, 79, 84], 0.13, 0.16);
    this.ui.cheer('Time!');
  }

  stars() { return this.level.stars.filter((s) => this.ball.goalSize >= s).length; }

  results() {
    const { ball } = this;
    const { best: key, stars, last } = this.level;
    const best = ball.goalSize > saved[key];
    if (best) saved[key] = ball.goalSize;
    saved.runs += 1;
    keep();
    const { list } = this.items;
    this.ui.over({
      title: ball.goalSize >= stars[2] ? last[2] : 'Time!', stars: this.stars(), size: ball.goalSize, best, things: ball.count, kinds: ball.kinds.size, fresh: this.fresh.length, suns: `${this.suns.found}/${this.suns.list.length}`, top: [...ball.kinds.keys()].sort((a, b) => list[b].need - list[a].need).slice(0, 5),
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
      if (!t.live || !WISHES.has(t.k.id) || t.need > ball.size * 1.15 || t.need < ball.size * 0.4 || Math.hypot(t.x - ball.x, t.z - ball.z) > ball.size * 45 + 2 || (this.level.deep ? t.place !== this.place : (t.place ?? 0) > this.place)) return;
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
      this.air.event(what, a, ball, this.soil());
      if (quiet) return;
      if (what === 'take') {
        const k = items.list[a.kind];
        const fresh = !this.known.has(k.id);
        if (fresh) { this.known.add(k.id); this.fresh.push(a.kind); saved.found.push(k.id); }
        ui.find(a.kind, fresh, a.scale);
        sound.take(a.need / ball.size, k.voice);
        this.shake = Math.max(this.shake ?? 0, smooth(0.5, 1, a.need / ball.size) * 0.6);
        if (k.id === 'golden_sun') { if (this.mode === 'play') this.left += SUN; ui.suns(this.suns.found, this.suns.list.length); ui.cheer(this.mode === 'play' ? `+${SUN} seconds` : 'A golden sun!'); sound.chime([79, 84, 88, 91, 96], 0.07, 0.16); this.beetle.cheer(1.1); }
        if (a.gate) sound.fall();
        if (k.id === this.level.last[0]) { ui.cheer(this.level.last[1]); sound.chime([60, 64, 67, 72, 76, 79, 84, 88], 0.08, 0.18); this.beetle.cheer(1.6); }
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
      } else if (what === 'butt') {
        sound.take(1, items.list[a.kind].voice);
        sound.bump(1);
        this.shake = 0.9;
        ui.hint(`Mind the ${items.list[a.kind].name.toLowerCase()}!`);
        this.hintOff = 1.8;
      } else if (what === 'land') sound.bump(clamp(a / 9, 0, 0.7));
      else if (what === 'splash' && a) sound.splash();
      else if (what === 'boing') sound.boing();
      else if (what === 'hot') { sound.sizzle(); if (this.clock > this.burnt) { this.burnt = this.clock + 6; ui.hint('Hot!'); this.hintOff = 1.2; } }
    });
    ball.events.length = 0;
  }

  /** Colour of the dust here. */
  soil() { return this.level.deep ? [0.5, 0.38, 0.27] : Math.hypot(this.ball.x, this.ball.z) < (this.level.wild ?? 0) ? [0.72, 0.43, 0.25] : [0.62, 0.5, 0.34]; } // eslint-disable-line no-nested-ternary

  wishDirection(dt) {
    if (this.auto) return this.auto(this, dt);
    if (this.mode === 'title') return steer(this.ball, this.field, this.pilot, dt, 0.6);
    const { x, y, turn, manual } = this.input.read(dt);
    this.yaw -= turn;
    // steering sideways also brings the view around
    // a thumb held nearly straight ahead goes straight on
    if (!manual) this.yaw -= Math.sign(x) * smooth(0.14, 0.95, Math.abs(x)) * (y < -0.3 ? 0.5 : 1) * dt * 1.7;
    if (Math.hypot(x, y) > 0.2) this.moved += dt;
    const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    return { x: s * y - c * x, z: c * y + s * x };
  }

  /** Says once when the ball has become big enough for the next ways up, naming the nearest. */
  gates() {
    const { ball } = this;
    if (this.clock < this.hush) return; // the name of a new place first
    const now = this.climbs.filter((c) => c.size <= ball.size && c.size > this.open && (c.place ?? 0) === this.place);
    if (!now.length) return;
    this.open = Math.max(...now.map((c) => c.size));
    const far = (c) => Math.hypot(c.points[0][0] - ball.x, c.points[0][1] - ball.z);
    const [{ name }] = now.sort((a, b) => far(a) - far(b));
    this.ui.hint(`Big enough now: ${name}`);
    this.hintOff = 3.2;
    this.sound.chime([72, 79, 84], 0.09, 0.1);
  }

  /** Underground: which place it is, called out on the first arrival, and how deep. */
  sink() {
    const { ball, ui } = this;
    const foot = ball.y - ball.size / 2;
    this.depth = Math.max(this.place, depthOf(foot)); // thrown up high it is still in the same place
    const now = Math.floor(this.depth);
    const open = this.lids.some((t) => t.place === now && !t.live);
    this.field.depths = [now, open ? now + 1 : now];
    if (now > this.place && ball.grounded) {
      this.place = now;
      if (this.mode !== 'title') { ui.cheer(PLACES[now].name); this.hush = this.clock + 2.2; this.sound.chime([55, 62, 67, 74], 0.1, 0.13); this.hintOff = 0.01; }
    }
    if (this.mode !== 'title') ui.depth(-foot);
  }

  /** On the savanna: the sky comes down once a piece of it has been taken, and the park behind it comes into view. */
  unveil(dt) {
    this.painted.update(dt);
    if (this.painted.open && !this.place) {
      this.place = 1;
      this.opened = this.clock;
      this.field.depths = [0, 1];
      this.hush = this.clock + 4;
      if (this.mode !== 'title') { this.ui.cheer(this.level.opened); this.sound.chime([55, 62, 67, 74, 79, 86], 0.13, 0.16); this.beetle.cheer(2); this.shake = 1; }
    }
    if (!this.place) return;
    this.reveal = Math.min(1, this.reveal + dt / 5);
    this.rides.forEach((r) => r.update(dt));
  }

  /** Picks the song for this moment, and gets the next ones ready. */
  tune() {
    const { sound, level, mode } = this;
    if (mode === 'title') { sound.song(document.body.dataset.view === 'book' ? COLLECTION : THEME, 0.34, []); return; }
    const prize = PRIZES[this.stars()];
    if (this.ended) { sound.song(mode === 'over' ? prize : null, 0.34, []); return; }
    this.hurry = mode === 'play' && this.left < (this.hurry ? 40 : 30); // golden suns can bring it back up
    const far = level.deep ? this.place : this.ball.size;
    let song = level.songs.findLast(([from]) => far >= from)[1];
    const soon = [level.songs.find(([from]) => far < from)?.[1] ?? level.park?.[0]];
    if (level.park && this.place) [song, soon[0]] = [level.park[1], level.park[1]];
    if (mode === 'free') [song, soon[0]] = [FREE, level.park?.[0]];
    if (level.park && this.clock - this.opened < 58) [song] = level.park;
    if (mode === 'play' && this.left < 90) soon.push(HURRY);
    if (mode === 'play' && this.left < 20) soon.push(prize);
    sound.song(this.hurry ? HURRY : song, 0.24, soon.filter(Boolean));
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
        this.gates();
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
    if (this.level.deep) this.sink();
    if (this.painted) this.unveil(dt);
    this.air.time = this.time;
    this.events();
    this.air.roll(ball, dt, this.soil());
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
    const far = D * ((tall ? 4.1 : 3.9) + this.zoom * 0.35) * (this.mode === 'title' ? 1.12 : 1);
    const high = D * (tall ? 1.95 : 1.75); // low, so that what stands higher up is in view
    const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    // look a little ahead, and up more as the ball grows, so that what comes next is in view
    const k = now ? 1 : 1 - Math.exp(-14 * dt);
    if (!this.lead || now) this.lead = new THREE.Vector3(ball.x, ball.y, ball.z);
    this.lead.x = ball.x;
    this.lead.z = ball.z;
    this.lead.y += (ball.y - this.lead.y) * (now ? 1 : 1 - Math.exp(-9 * dt));
    const ahead = D * 1.6;
    this.aim.set(this.lead.x + s * ahead, this.lead.y + D * (tall ? 0.72 : 0.7), this.lead.z + c * ahead);
    const { land } = this.field;
    // a bank or terrace between the eye and the ball: look down more steeply, up to nearly from above
    let steep = high / far;
    for (let i = 1; i <= 9; i += 1) { // rock around a cave does not count: the eye sees through it
      const d = (far * i) / 10;
      steep = Math.max(steep, (land.bar(this.lead.x - s * d, this.lead.z - c * d) + D * 0.12 - this.lead.y) / Math.max(D * 0.2, d - D * 0.15));
    }
    const slant = Math.min(1.36, Math.atan(steep));
    this.slant = now || !this.slant ? slant : damp(this.slant, slant, slant > this.slant ? 7 : 2.5, dt);
    const long = Math.hypot(far, high);
    const back = Math.cos(this.slant) * long;
    this.eye.set(this.lead.x - s * back, this.lead.y + Math.sin(this.slant) * long, this.lead.z - c * back);
    this.eye.y = Math.max(this.eye.y, land.bar(this.eye.x, this.eye.z) + D * 0.7, land.water(this.eye.x, this.eye.z) + D * 0.5);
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
    if (this.level.deep) {
      this.cave.update(this.time, ball, camera, this.depth, this.field.depths[1] - this.field.depths[0]);
      this.sky.sink(this.depth);
      const u = this.items.uniforms;
      u.uLamp.value.copy(this.cave.shared.uLamp.value);
      u.uBall.value.copy(this.cave.shared.uBall.value);
      const near = this.cave.light(ball.x, ball.z, [1, 1, 1]).map((v, i) => v + u.uLamp.value.getComponent(i) * 0.7);
      const most = Math.max(...near);
      this.brighten(near.map((v) => v * Math.min(1, (0.9 + most * 0.2) / most))); // beside many lamps, or the load turns white
    } else {
      this.ground.update(this.time, ball, camera, this.moods[0].wet ?? 0, this.yaw);
      if (this.painted) {
        this.sky.sink(smooth(0, 1, this.reveal));
        items.uniforms.uPaint.value = this.place ? 1 : this.mode === 'title' ? 0 : smooth(0.2, 1, ball.size); // eslint-disable-line no-nested-ternary
      }
    }
    this.suns.update(this.time, ball.size, this.field);
    this.sky.update(this.time, ball, camera);
    this.items.uniforms.uWidth.value = ball.size;
    const { deep } = this.level;
    const pixels = (this.renderer.domElement.height / 2) * camera.projectionMatrix.elements[5];
    this.air.update(this.time, ball, camera, pixels, deep ? MOTES[Math.min(6, Math.round(this.depth))] : DRIFTS[this.moods[this.painted ? this.place : 0].id], this.sky.sun.color.toArray().map((v, i) => v * ball.lit[i] * (deep ? 0.8 : 1.15)));
    this.reflect();
    this.lens.grade(...this.sky.graded(this.level.deep ? this.depth : this.reveal));
    this.lens.shoot(this.scene, camera, { ball, beetle: this.beetle.holder.position, sun: this.sky.sun, time: this.time, dt, still: calm });
  }

  /** The nearest still water in view mirrors what stands around it. */
  reflect() {
    const { camera, frustum, mirror, ball, lens } = this;
    const { pools } = this.level.deep ? this.cave : this.ground;
    const far = (p) => Math.max(0, p.ball.center.distanceTo(camera.position) - p.ball.radius);
    const [pool] = lens.rich ? pools.filter((p) => p.level > -100 && (p.place ?? 0) <= this.place && frustum.intersectsSphere(p.ball) && far(p) < ball.size * 40 + 5 && (!this.level.deep || Math.abs(p.level + ball.size / 2 - ball.y) < 12)).sort((a, b) => far(a) - far(b)) : [];
    if (!pool) { mirror.off(); return; }
    mirror.shoot(this.scene, camera, pool.level, [...pools.map((p) => p.water), this.suns.mesh, this.air.group, this.cave.halos, ...(this.ground.grass ? [this.ground.grass] : [])], small ? 2 : 1);
  }

  /** The light on the ball and the beetle, which are not among the things in the field. */
  brighten(rgb) {
    this.ball.lit = rgb;
    [this.ball.mesh, this.beetle.model].forEach((o) => o.traverse(({ material: m }) => { if (m?.color) { m.plain ??= m.color.clone(); m.color.setRGB(m.plain.r * rgb[0], m.plain.g * rgb[1], m.plain.b * rgb[2]); } }));
  }

  frame(now) {
    const real = Math.min(0.1, (now - (this.then ?? now)) / 1000);
    this.then = now;
    if (this.held || document.hidden) return;
    // a slow device draws fewer frames, but the ball rolls just as fast
    const parts = Math.max(1, Math.ceil(real * 30 - 0.01));
    for (let i = 0; i < parts; i += 1) { this.time += real / parts; this.step(real / parts); }
    this.follow(real);
    this.draw(real);
    this.adapt(real);
    if (now > (this.tuned ?? 0)) { this.tuned = now + 250; this.tune(); }
  }

  /** Fewer pixels when frames come late, then a plainer picture; more pixels when there is room. */
  adapt(real) {
    if (query.has('fixed') || real <= 0 || real > 0.09) return;
    this.slow = real > 1 / 50 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    this.quick = real < 1 / 57 ? this.quick + 1 : 0;
    if (this.slow > 40) {
      this.slow = 0;
      if (this.sharp > 0.85 && (this.sharp > 1.2 || !this.lens.rich)) this.sharp = Math.max(0.85, this.sharp * 0.87); else if (this.lens.rich) this.lens.rich -= 1; else this.detail = Math.max(0.6, this.detail - 0.1);
      this.tries = (this.tries ?? 0) + 1;
      this.resize();
    } else if (this.quick > 420 && this.sharp < this.sharpest && (this.tries ?? 0) < 3) {
      this.quick = 0;
      this.sharp = Math.min(this.sharpest, this.sharp * 1.1);
      this.resize();
    }
  }
}

/** The level to begin with. */
const first = () => LEVELS[query.get('level')] ?? LEVELS[saved.level] ?? LEVELS.farm;

async function main() {
  const got = { items: 0, atlas: 0, more: 0 };
  const all = first().pack ? 17.3e6 : 11.35e6;
  const probe = document.createElement('canvas').getContext('webgl2');
  if (!probe) throw new Error('This browser has no WebGL 2, which the game needs.');
  probe.getExtension('WEBGL_lose_context')?.loseContext();
  const show = (text) => { document.getElementById('bar').style.height = `${Math.round(Math.min(1, (got.items + got.atlas + got.more) / all) * 100)}%`; if (text) document.getElementById('loadText').textContent = text; };
  const [items, ground, rock, beetle] = await Promise.all([
    Items.load((k, n) => { got[k] = n; show(); }),
    Ground.load(),
    picture('data/rock.webp'),
    Beetle.load(),
    document.fonts.load('40px Bagel'),
  ]);
  await items.more(first().pack ?? 0, (share) => { got.more = share * 5.95e6; show(); });
  describe(items.list);
  const ui = new Ui(items.list);
  show('Growing the garden');
  await new Promise((done) => { requestAnimationFrame(() => setTimeout(done, 0)); });
  const game = new Game(items, ground, rock, beetle, ui);
  window.beetleBall = game;

  ui.on('play', () => game.play('play'));
  ui.on('free', () => game.play('free'));
  Object.values(LEVELS).forEach(({ id, sign }) => { ui.on(id, () => game.choose(id)); ui.icon(document.querySelector(`#${id} .icon`), ui.byId[sign]); });
  ui.on('again', () => game.play('play'));
  ui.on('restart', () => { const { mode } = game; game.pause(false); game.play(mode); });
  ui.on('home', () => game.menu());
  ui.on('quit', () => { game.pause(false); keep(); game.menu(); });
  ui.on('pause', () => game.pause());
  ui.on('resume', () => game.pause(false));
  ui.on('dash', () => game.dash());
  ['sound', 'mute'].forEach((id) => ui.on(id, () => { saved.sound = !saved.sound; keep(); game.sound.set(saved.sound); ui.sound(saved.sound); }));
  ui.on('book', () => { ui.book(saved.found); ui.view('book'); });
  ui.on('bookClose', () => ui.view('title'));
  document.addEventListener('visibilitychange', () => { if (document.hidden) { keep(); game.pause(); } if (!game.held) game.sound.sleep(document.hidden); });
  ['pointerup', 'click', 'keydown'].forEach((n) => window.addEventListener(n, () => { if (!game.held) game.sound.wake(); })); // the title has music too
  ui.sound(saved.sound);
  ui.title(saved);
  game.frame(performance.now());
  ui.view('title');
  const loop = (now) => { requestAnimationFrame(loop); game.frame(now); };
  if (!query.has('still')) requestAnimationFrame(loop);
}

main().catch((e) => {
  document.getElementById('loadText').textContent = e.message.includes('WebGL') ? e.message : 'The game did not load. Please reload the page.';
  console.error(e);
});

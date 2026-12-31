// All sound is made on the spot: pops that climb a scale, animal voices, the rumble of the ball and a small tune.
import { clamp, random } from './util.js';

const SCALE = [0, 2, 4, 7, 9];
const note = (n) => 440 * 2 ** ((n - 69) / 12);
// [wave, start pitch, end pitch, seconds, wobble per second, wobble depth, filter] played one after another
const VOICES = {
  moo: [['sawtooth', 150, 118, 0.95, 5, 5, 620]],
  oink: [['sawtooth', 190, 320, 0.13, 38, 60, 1100], ['sawtooth', 240, 170, 0.18, 34, 50, 1000]],
  baa: [['sawtooth', 430, 380, 0.6, 15, 42, 1500]],
  woof: [['sawtooth', 360, 150, 0.12, 0, 0, 1000], ['sawtooth', 380, 140, 0.14, 0, 0, 1000]],
  meow: [['triangle', 620, 940, 0.2, 7, 10, 2600], ['triangle', 940, 520, 0.34, 7, 16, 2200]],
  cluck: [['square', 620, 480, 0.06, 0, 0, 1500], ['square', 600, 460, 0.06, 0, 0, 1500], ['square', 760, 980, 0.17, 26, 30, 1700]],
  crow: [['sawtooth', 560, 760, 0.16, 0, 0, 2000], ['sawtooth', 820, 1020, 0.2, 9, 20, 2200], ['sawtooth', 980, 640, 0.46, 11, 34, 2000]],
  peep: [['sine', 2500, 3100, 0.07, 0, 0, 6000], ['sine', 2700, 3300, 0.07, 0, 0, 6000]],
  neigh: [['sawtooth', 1080, 520, 0.85, 13, 90, 2100]],
  quack: [['sawtooth', 420, 300, 0.13, 46, 60, 1300], ['sawtooth', 400, 270, 0.16, 46, 60, 1200]],
  ribbit: [['square', 210, 330, 0.12, 60, 50, 1200], ['square', 250, 380, 0.14, 60, 50, 1300]],
  caw: [['sawtooth', 620, 480, 0.3, 48, 90, 1800]],
  hoot: [['sine', 420, 400, 0.2, 0, 0, 900], ['sine', 400, 370, 0.42, 5, 6, 900]],
  squeak: [['triangle', 900, 1700, 0.09, 0, 0, 4000], ['triangle', 1500, 800, 0.13, 0, 0, 4000]],
  buzz: [['sawtooth', 210, 260, 0.32, 24, 26, 1400]],
  chirp: [['sine', 2200, 3400, 0.06, 0, 0, 7000], ['sine', 3100, 2300, 0.08, 0, 0, 7000], ['sine', 2500, 3700, 0.07, 0, 0, 7000]],
  honk: [['square', 392, 392, 0.12, 0, 0, 1600], ['square', 392, 388, 0.26, 0, 0, 1600]],
  trumpet: [['sawtooth', 420, 760, 0.16, 30, 60, 2400], ['sawtooth', 780, 640, 0.5, 34, 90, 2600]],
  roar: [['sawtooth', 120, 170, 0.18, 40, 40, 700], ['sawtooth', 165, 78, 0.75, 32, 40, 620]],
  laugh: [['sawtooth', 520, 880, 0.1, 0, 0, 2200], ['sawtooth', 560, 960, 0.1, 0, 0, 2200], ['sawtooth', 620, 1080, 0.1, 0, 0, 2200], ['sawtooth', 560, 420, 0.2, 12, 40, 2000]],
  whee: [['triangle', 620, 1320, 0.22, 9, 24, 3200], ['triangle', 1320, 900, 0.3, 9, 40, 3000]],
  toot: [['square', 587, 587, 0.13, 0, 0, 1900], ['square', 880, 876, 0.32, 6, 7, 1900]],
  drum: [['sine', 210, 92, 0.16, 0, 0, 900], ['sine', 260, 120, 0.12, 0, 0, 1200], ['sine', 200, 88, 0.2, 0, 0, 900]],
  clang: [['triangle', 1560, 1520, 0.3, 0, 0, 6000]],
};

export default class Sound {
  constructor(on) {
    this.on = on;
    this.streak = 0;
    this.last = 0;
    this.spoke = {};
  }

  /** Browsers only allow sound after a tap or a key. */
  wake() {
    if (this.ctx) { this.ctx.resume().catch(() => {}); return; }
    const Ctx = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctx) return;
    try { this.ctx = new Ctx(); } catch { return; }
    const { ctx } = this;
    this.out = ctx.createGain();
    this.out.gain.value = this.on ? 0.8 : 0;
    const squeeze = ctx.createDynamicsCompressor();
    squeeze.threshold.value = -14;
    this.out.connect(squeeze).connect(ctx.destination);
    const n = ctx.sampleRate * 2;
    this.hiss = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = this.hiss.getChannelData(0);
    let v = 0;
    for (let i = 0; i < n; i += 1) { v = v * 0.94 + (Math.random() * 2 - 1) * 0.12; d[i] = v; }
    const roll = ctx.createBufferSource();
    roll.buffer = this.hiss;
    roll.loop = true;
    this.rollTone = ctx.createBiquadFilter();
    this.rollTone.type = 'bandpass';
    this.rollGain = ctx.createGain();
    this.rollGain.gain.value = 0;
    roll.connect(this.rollTone).connect(this.rollGain).connect(this.out);
    roll.start();
    this.tuneGain = ctx.createGain();
    this.tuneGain.gain.value = 0.34;
    this.tuneGain.connect(this.out);
    ctx.resume().catch(() => {});
  }

  set(on) {
    this.on = on;
    if (this.ctx) this.out.gain.setTargetAtTime(on ? 0.8 : 0, this.ctx.currentTime, 0.04);
  }

  tone(type, f0, f1, at, length, volume, to = this.out, attack = 0.004) {
    const { ctx } = this;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, at);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, at + length);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(volume, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    o.connect(g).connect(to);
    o.start(at);
    o.stop(at + length + 0.02);
    return o;
  }

  noise(at, length, volume, freq, type = 'lowpass') {
    const { ctx } = this;
    const s = ctx.createBufferSource();
    s.buffer = this.hiss;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(volume, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    s.connect(f).connect(g).connect(this.out);
    s.start(at, Math.random());
    s.stop(at + length);
  }

  /** ratio: how big the thing is next to the ball. */
  take(ratio, voice) {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime;
    this.streak = t - this.last < 0.9 ? Math.min(this.streak + 1, 14) : 0;
    if (t - this.last < 0.035) return;
    this.last = t;
    const s = this.streak;
    const base = 74 - clamp(ratio, 0, 1) * 19;
    const f = note(base + SCALE[s % 5] + 12 * Math.floor(s / 5));
    this.tone('triangle', f * 0.8, f, t, 0.1 + ratio * 0.12, 0.16 + ratio * 0.12);
    this.tone('sine', f * 2, f * 2.02, t, 0.07, 0.07);
    if (ratio > 0.45) this.noise(t, 0.09 + ratio * 0.08, 0.5 * ratio, 420);
    if (voice && t - (this.spoke[voice] ?? -9) > 0.5) { this.spoke[voice] = t; this.say(voice, t + 0.05); }
  }

  say(voice, at) {
    let t = at;
    const bend = 0.92 + Math.random() * 0.2;
    VOICES[voice].forEach(([type, f0, f1, length, rate, depth, cut]) => {
      const { ctx } = this;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = cut;
      f.Q.value = 3;
      f.connect(this.out);
      const o = this.tone(type, f0 * bend, f1 * bend, t, length, 0.12, f, 0.02);
      if (rate) {
        const l = ctx.createOscillator();
        const g = ctx.createGain();
        l.frequency.value = rate;
        g.gain.value = depth;
        l.connect(g).connect(o.frequency);
        l.start(t);
        l.stop(t + length);
      }
      t += length * 0.92 + 0.02;
    });
  }

  bump(force) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone('sine', 150, 52, t, 0.2, 0.4 * clamp(force, 0.2, 1));
    this.noise(t, 0.12, 0.7 * clamp(force, 0.2, 1), 260);
  }

  splash() { if (this.ctx) this.noise(this.ctx.currentTime, 0.5, 0.6, 1500, 'bandpass'); }

  dash() { if (this.ctx) { const t = this.ctx.currentTime; this.tone('triangle', 220, 660, t, 0.22, 0.14); this.noise(t, 0.3, 0.4, 900, 'bandpass'); } }

  boing() { if (this.ctx) { const t = this.ctx.currentTime; this.tone('sine', 130, 520, t, 0.3, 0.3); this.tone('triangle', 260, 1040, t + 0.02, 0.22, 0.08); } }

  sizzle() { if (this.ctx) { const t = this.ctx.currentTime; this.noise(t, 0.45, 0.5, 3600, 'highpass'); this.tone('sine', 190, 70, t, 0.22, 0.25); } }

  /** Down a shaft. */
  fall() { if (this.ctx) { const t = this.ctx.currentTime; this.tone('sine', 1100, 180, t, 1.3, 0.12, this.out, 0.1); this.noise(t, 1.4, 0.35, 700, 'bandpass'); } }

  tick() { if (this.ctx) this.tone('square', 1200, 1180, this.ctx.currentTime, 0.05, 0.05); }

  /** A short run of notes: a wish come true, a landmark, the end. */
  chime(notes, gap = 0.09, volume = 0.13) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    notes.forEach((n, i) => { this.tone('triangle', note(n), note(n), t + i * gap, 0.42, volume); this.tone('sine', note(n + 12), note(n + 12), t + i * gap, 0.3, volume * 0.4); });
  }

  roll(speed, size, grounded) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.rollGain.gain.setTargetAtTime(grounded ? speed * 0.34 : 0, t, 0.06);
    this.rollTone.frequency.setTargetAtTime(clamp(520 / (1 + size * 1.4), 90, 520) * (0.7 + speed * 0.5), t, 0.1);
  }

  // ---- the tune: a plucked melody over a bass and a shaker, new for every run ----

  /** low: how many half tones lower than in the garden. */
  play(seed, low = 0) {
    this.stop();
    if (!this.ctx) return;
    const R = random(seed * 13 + 5);
    const key = 55 - low + Math.floor(R() * 5);
    const chords = R.pick([[0, 9, 5, 7], [0, 5, 2, 7], [0, 4, 5, 7], [5, 7, 4, 9]]);
    const minor = new Set([2, 4, 9]);
    const phrase = Array.from({ length: 16 }, (_, i) => (R.chance(i % 4 === 0 ? 0.92 : 0.55) ? Math.floor(R() * 6) : null));
    const answer = phrase.map((n, i) => (i > 10 && R.chance(0.7) ? Math.floor(R() * 6) : n));
    this.tune = { step: 0, at: this.ctx.currentTime + 0.1, beat: 60 / R.range(104, 118) / 4 };
    const pluck = (n, at, v) => { this.tone('triangle', note(n), note(n), at, 0.34, v, this.tuneGain); this.tone('sine', note(n + 12), note(n + 12), at, 0.16, v * 0.5, this.tuneGain); };
    this.tune.timer = setInterval(() => {
      const { ctx, tune } = this;
      if (!tune || ctx.state !== 'running') return;
      if (tune.at < ctx.currentTime - 0.3) tune.at = ctx.currentTime + 0.05;
      while (tune.at < ctx.currentTime + 0.22) {
        const s = tune.step;
        const bar = Math.floor(s / 16);
        const i = s % 16;
        const root = chords[bar % 4];
        const third = minor.has(root) ? 3 : 4;
        const tones = [0, third, 7, 12, 12 + third, 19];
        const at = tune.at + (i % 2 ? tune.beat * 0.16 : 0);
        if (i === 0 || i === 10) this.tone('triangle', note(key + root - 24), note(key + root - 24), at, 0.42, 0.3, this.tuneGain);
        if (i === 6) this.tone('triangle', note(key + root - 17), note(key + root - 17), at, 0.24, 0.22, this.tuneGain);
        if (i % 8 === 4) [0, third, 7].forEach((n) => this.tone('sine', note(key + root + n), note(key + root + n), at, 0.2, 0.09, this.tuneGain));
        const n = (bar % 4 < 2 ? phrase : answer)[i];
        if (n !== null && bar % 8 !== 7) pluck(key + root + tones[n] + (bar % 8 > 3 ? 12 : 0), at, 0.15);
        tune.step += 1;
        tune.at += tune.beat;
      }
    }, 60);
  }

  stop() { if (this.tune) { clearInterval(this.tune.timer); this.tune = null; } }

  sleep(quiet) { if (this.ctx) (quiet ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); }
}

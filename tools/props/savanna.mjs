// Small life, plants, bones and rocks of the Serengeti. In metres. Animals are built eight times, at eight moments t of a step (0..1).
import {
  BONE, SAND, facets, rock, turn,
} from './forms.mjs';
import { eyes, legs } from './nest.mjs';

const S = Math.sin;
const C = Math.cos;
const TAU = Math.PI * 2;
const EARTH = { c: '#8f4a26', c2: '#c47a45', tile: 'soil', rough: 0.98, mottle: 0.3 };
const DUNG = { c: '#5b3d1f', c2: '#8a6434', tile: 'straw', rough: 1, mottle: 0.35 };
const HAY = { c: '#b98a34', c2: '#ecc968' };
const TRUNK = { c: '#6a5140', c2: '#927560', tile: 'bark', rough: 0.95 };

/** A lizard with a body, a tail that swings and four legs. */
function lizard(p, t, l, { body, head, limb, fat = 1 }) {
  const at = (q) => [S((q * 1.1 - t) * TAU) * l * 0.055 * (0.25 + q), l * (0.115 - 0.085 * q), l * (0.28 - q * 0.78)];
  p.tube(Array.from({ length: 13 }, (_, i) => at(i / 12)), (q) => l * 0.068 * fat * (q < 0.42 ? 0.72 + 0.4 * S(Math.PI * Math.min(1, q / 0.42)) : 0.72 * (1 - ((q - 0.42) / 0.58) ** 0.8 * 0.93)), { ...body, along: true, seg: 9, steps: 26, rough: 0.6 });
  const [x, y, z] = at(0);
  p.ball(l * 0.066, { at: [x, y + l * 0.012, z + l * 0.045], squash: [1, 0.78, 1.5], ...head, rough: 0.5 });
  eyes(p, [x, y + l * 0.04, z + l * 0.075], l * 0.042, l * 0.017);
  [[0.15, 1], [-0.12, 0]].forEach(([q, i]) => [1, -1].forEach((s) => {
    const a = (t + ((i + (s > 0 ? 0 : 1)) % 2) * 0.5) * TAU;
    const [dz, up] = [C(a) * l * 0.05, Math.max(0, S(a)) * l * 0.04];
    p.tube([[s * l * 0.05, l * 0.09, q * l], [s * l * 0.14, l * 0.1 + up, q * l + dz * 0.4], [s * l * 0.17, l * 0.012 + up, q * l + dz]], (k) => l * 0.022 * (1.1 - 0.4 * k), { ...limb, seg: 6, steps: 5 });
    turn(3, (b) => { const r = ((b - 120) * 0.35 * Math.PI) / 180; p.tube([[s * l * 0.17, l * 0.012 + up, q * l + dz], [s * l * 0.17 + S(r) * l * 0.035, l * 0.005 + up, q * l + dz + C(r) * l * 0.04]], l * 0.006, { ...limb, seg: 4 }); });
  }));
}

/** A dung beetle walking backwards behind its own ball. */
function roller(p, t, { shell, ball, r }) {
  p.group({ at: [0, r, 0.0], rot: [t * 45, 0, 0] }, () => p.ball(r, { ...ball, rings: 10, seg: 14, lumpy: true, wave: (a, y) => 0.05 * S(a * 4 + (y / r) * 5) * S((y / r) * 9 + a) }));
  p.group({ at: [0, 0, -r * 1.5], rot: [-24, 0, 0] }, () => {
    p.ball(r * 0.62, { at: [0, r * 0.66, -r * 0.1], squash: [1, 0.66, 1.3], ...shell, rough: 0.2, metal: 0.35 });
    p.ball(r * 0.44, { at: [0, r * 0.62, r * 0.72], squash: [1.1, 0.72, 0.8], ...shell, rough: 0.2, metal: 0.35 });
    p.ball(r * 0.27, { at: [0, r * 0.56, r * 1.12], squash: [1.2, 0.6, 0.9], ...shell, rough: 0.25, metal: 0.3 });
    p.tube([[0, r * 0.98, r * 0.5], [0, r * 1.09, -r * 0.1], [0, r * 0.9, -r * 0.75]], r * 0.02, { c: '#100c0a', seg: 4 });
    eyes(p, [0, r * 0.78, r * 1.2], r * 0.18, r * 0.12);
    legs(p, t, [[r * 0.6, r * 0.5], [r * 0.1, 0], [-r * 0.4, -r * 0.4]], { from: r * 0.3, knee: [r * 0.75, r * 0.72], foot: r * 0.98, r: r * 0.055, gait: r * 0.16, lift: r * 0.16, y: r * 0.5, o: { c: '#2b1d14', rough: 0.4 } });
  });
}

/** Blades of grass that lean outwards, with ears of seed on some of them. */
function tuft(p, n, h, spread, { c, c2, ear, wide = 0.05, blades = 3 }) {
  for (let i = 0; i < n; i += 1) {
    const [a, k] = [i * 2.4, Math.sqrt((i + 0.5) / n)];
    const l = h * (0.72 + 0.28 * p.rnd());
    p.group({ at: [S(a) * spread * k * 0.35, 0, C(a) * spread * k * 0.35], rot: [0, (a * 180) / Math.PI, 0] }, () => {
      p.sheet((u, v) => { const w = wide * h * (1 - u ** 1.6) * (v - 0.5); return [w, l * (u - 0.16 * k * u * u), spread * k * u ** 1.8]; }, blades, 1, { tile: 'leaf', c, c2, rough: 0.8, mottle: 0.2 });
      if (ear && i % 2 === 0) p.tube([[0, l * 0.72, spread * k * 0.62], [0, l * 0.98, spread * k * 1.02], [0, l * 1.02, spread * k * 1.28]], (q) => h * 0.017 * (0.6 + S(Math.PI * q)), { c: ear, c2: '#f6dfa0', seg: 5, steps: 4, rough: 0.95, tile: 'seeds' });
    });
  }
}

/** Flat cushions of leaves for umbrella trees: leafy cards on a soft disc. */
function cushion(p, at, r, h, o) {
  p.group({ at }, () => {
    p.ball(r, { squash: [1, h / r, 1], at: [0, 0, 0], tile: 'canopy', rough: 0.95, mottle: 0.3, rings: 7, seg: 13, lumpy: true, wave: (a, y) => 0.12 * S(a * 5 + y * 3) + 0.06 * S(a * 9), ...o });
  });
}

/** A crooked trunk that splits into boughs, each ending in a cushion of leaves. */
function umbrella(p, h, r, boughs, o) {
  const top = h * 0.52;
  p.tube([[0, -0.1, 0], [h * 0.03, top * 0.4, 0.02 * h], [-h * 0.02, top * 0.75, 0], [0, top, 0]], (q) => r * (1.5 - 0.85 * q ** 0.5), { ...TRUNK, ...o.trunk, along: true, seg: 9, steps: 12 });
  boughs.forEach(([x, y, z, w, tall = 0.16]) => {
    p.tube([[0, top * 0.94, 0], [x * 0.42, top + (y - top) * 0.42, z * 0.42], [x, y - w * 0.05, z]], (q) => r * (0.62 - 0.42 * q), { ...TRUNK, ...o.trunk, along: true, seg: 7, steps: 8 });
    cushion(p, [x, y, z], w, w * tall, o.leaf);
  });
}

const skull = (p, l, horn) => {
  p.ball(l * 0.2, { at: [0, l * 0.24, -l * 0.18], squash: [1, 0.9, 1.15], ...BONE });
  p.tube([[0, l * 0.25, -l * 0.1], [0, l * 0.21, l * 0.2], [0, l * 0.1, l * 0.5]], (q) => l * (0.17 - 0.085 * q), { ...BONE, seg: 9, flat: 0.8 });
  [1, -1].forEach((s) => { p.ball(l * 0.062, { at: [s * l * 0.145, l * 0.27, l * 0.0], squash: [0.6, 1, 1], c: '#2b1c14', rough: 1, rings: 5, seg: 8 }); p.ball(l * 0.028, { at: [s * l * 0.035, l * 0.155, l * 0.505], c: '#2b1c14', rough: 1, rings: 4, seg: 6 }); p.box(l * 0.05, l * 0.07, l * 0.32, { at: [s * l * 0.085, l * 0.05, l * 0.24], ...BONE }); horn(s); });
};

export { EARTH, tuft, umbrella };

export default {
  // ---- small animals ----
  termite: ['Termite', (p, t) => p.group({ scale: 0.012 }, () => {
    const pale = { c: '#e0bd84', c2: '#f7e4bd', rough: 0.4 };
    p.ball(0.24, { at: [0, 0.23, -0.34], squash: [0.92, 0.8, 1.45], ...pale, tile: 'corrugated', rings: 8, seg: 11 });
    p.ball(0.13, { at: [0, 0.23, 0.06], squash: [1, 0.85, 1.2], ...pale }); p.ball(0.17, { at: [0, 0.27, 0.32], squash: [0.95, 0.85, 1.1], c: '#b5622a', c2: '#dd8c48', rough: 0.25 });
    eyes(p, [0, 0.33, 0.42], 0.08, 0.055); [1, -1].forEach((s) => p.tube([[s * 0.05, 0.36, 0.42], [s * 0.13, 0.46, 0.54], [s * 0.2, 0.42 + S(t * TAU) * 0.03, 0.68]], 0.013, { ...pale, seg: 4, steps: 4 }));
    legs(p, t, [[0.12, 0.16], [0.04, 0], [-0.06, -0.18]], { knee: [0.2, 0.28], foot: 0.29, r: 0.02, gait: 0.06, lift: 0.05, y: 0.2, o: { ...pale } });
  }), { move: 'walk', beat: 0.4 }],
  dung_friend: ['Another dung beetle', (p, t) => roller(p, t, { shell: { c: '#2a3b66', c2: '#5b7fc4' }, ball: DUNG, r: 0.017 }), { move: 'walk', beat: 0.55 }],
  dung_rival: ['Rival dung beetle', (p, t) => p.group({ scale: 1.9 }, () => roller(p, t, { shell: { c: '#5c1f2c', c2: '#c4475a' }, ball: { c: '#74512a', c2: '#a87c42', tile: 'straw', rough: 1, mottle: 0.35 }, r: 0.02 })), { move: 'walk', beat: 0.7 }],
  locust: ['Locust', (p, t) => {
    const o = { c: '#c4a13a', c2: '#ecd06c', rough: 0.45 };
    p.ball(0.0085, { at: [0, 0.0145, -0.012], squash: [0.8, 0.85, 2.5], ...o, tile: 'corrugated' }); p.ball(0.0078, { at: [0, 0.0165, 0.011], squash: [0.9, 1, 1.1], c: '#8a5a24', c2: '#d9a53f', rough: 0.4 });
    p.ball(0.0062, { at: [0, 0.0165, 0.0195], squash: [0.9, 1.15, 0.8], ...o }); eyes(p, [0, 0.0195, 0.0215], 0.0048, 0.0028);
    [1, -1].forEach((s) => { p.sheet((u, v) => [s * (0.003 + v * 0.0055), 0.0215 - v * 0.007 + u * 0.001, 0.008 - u * 0.046], 4, 1, { c: '#d9c68a', c2: '#a9864a', tile: 'fern', rough: 0.5 }); const k = S(t * TAU) * 0.0015; p.tube([[s * 0.006, 0.014, -0.006], [s * 0.0115, 0.03 + k, -0.02], [s * 0.012, 0.001, -0.03 + k]], (q) => 0.0024 * (1.1 - 0.75 * q), { c: '#d98a2a', c2: '#f0b44e', smooth: false, steps: 6, seg: 6 }); p.tube([[s * 0.002, 0.021, 0.023], [s * 0.006, 0.027, 0.034]], 0.0005, { ...o, seg: 4 }); });
    legs(p, t, [[0.012, 0.006], [0.005, -0.001]], { from: 0.004, knee: [0.0095, 0.015], foot: 0.0115, r: 0.0008, gait: 0.003, lift: 0.002, y: 0.012, o });
  }, { move: 'hop', beat: 0.5 }],
  scorpion: ['Scorpion', (p, t) => p.group({ scale: 0.13 }, () => {
    const o = { c: '#7a4a1f', c2: '#c98a42', rough: 0.3 };
    for (let i = 0; i < 6; i += 1) p.ball(0.12 - i * 0.008, { at: [0, 0.13, 0.12 - i * 0.082], squash: [1.1, 0.6, 0.6], ...o, rings: 6, seg: 10 });
    p.ball(0.12, { at: [0, 0.135, 0.2], squash: [1.1, 0.62, 0.9], ...o }); eyes(p, [0, 0.2, 0.26], 0.05, 0.034);
    const sway = S(t * TAU) * 0.03;
    for (let i = 0; i < 6; i += 1) { const a = 0.2 + i * 0.5; p.ball(0.055 - i * 0.003, { at: [sway * i * 0.4, 0.16 + (1 - C(a)) * 0.2, -0.34 - S(a) * 0.2], squash: [0.85, 0.85, 1.1], ...o, rings: 5, seg: 8 }); }
    p.ball(0.055, { at: [sway * 2.4, 0.55, -0.32], ...o, rings: 6, seg: 8 }); p.tube([[sway * 2.4, 0.57, -0.28], [sway * 2.4, 0.56, -0.2], [sway * 2.4, 0.5, -0.165]], (q) => 0.02 * (1 - q * 0.9), { c: '#1c120c', seg: 6 });
    [1, -1].forEach((s) => { const k = S((t + (s > 0 ? 0 : 0.5)) * TAU) * 0.03; p.tube([[s * 0.1, 0.13, 0.26], [s * 0.26, 0.17, 0.3 + k], [s * 0.24, 0.15, 0.46 + k]], 0.024, { ...o, seg: 6 }); p.ball(0.06, { at: [s * 0.23, 0.15, 0.52 + k], squash: [0.75, 0.65, 1.25], ...o }); [0.035, -0.03].forEach((x) => p.tube([[s * 0.23 + x, 0.15, 0.56 + k], [s * 0.23 + x * 1.7, 0.15, 0.64 + k], [s * 0.23 + x * 0.3, 0.15, 0.71 + k]], (q) => 0.02 * (1 - 0.8 * q), { ...o, seg: 5 })); });
    legs(p, t, [[0.2, 0.12], [0.12, 0.04], [0.03, -0.06], [-0.06, -0.16]], { from: 0.09, knee: [0.23, 0.2], foot: 0.33, r: 0.013, gait: 0.04, lift: 0.04, y: 0.12, o });
  }), { move: 'walk', beat: 0.5 }],
  agama: ['Agama lizard', (p, t) => lizard(p, t, 0.3, { body: { paint: (v) => (v.t < 0.16 ? '#e8542c' : v.t < 0.46 ? '#2f53a8' : v.t < 0.7 ? '#5f8fd0' : '#d9662e') }, head: { c: '#d8431f', c2: '#f58a4a' }, limb: { c: '#2c4f9e', c2: '#4d79c9' } }), { move: 'walk', beat: 0.5 }],
  chameleon: ['Chameleon', (p, t) => p.group({ scale: 0.26 }, () => {
    const o = { c: '#4d9a34', c2: '#b4dd4c', rough: 0.55, tile: 'seeds' };
    p.ball(0.17, { at: [0, 0.36, 0], squash: [0.55, 0.95, 1.35], ...o, paint: (v) => (S(v.p[2] * 34) > 0.45 ? '#e8d24a' : v.p[1] > 0 ? '#8fc83f' : '#4a9436') });
    p.ball(0.11, { at: [0, 0.42, 0.26], squash: [0.72, 0.85, 1.15], ...o }); p.sheet((u, v) => [(v - 0.5) * 0.02, 0.45 + 0.11 * S(Math.PI * u) * (1 - u * 0.4), 0.3 - u * 0.2], 4, 1, o);
    [1, -1].forEach((s) => { p.ball(0.048, { at: [s * 0.075, 0.46, 0.29], c: '#9ad14a', c2: '#e0f08a', rough: 0.5, rings: 6, seg: 9 }); p.ball(0.022, { at: [s * 0.115, 0.465, 0.305 + S(t * TAU) * 0.01], c: '#17110c', rough: 0.1, rings: 5, seg: 7 }); });
    p.tube([[0, 0.32, -0.2], [0, 0.26, -0.34], [0, 0.13, -0.4], [0, 0.06, -0.3], [0, 0.12, -0.23], [0, 0.17, -0.29]], (q) => 0.045 * (1 - q * 0.75), { ...o, seg: 7, steps: 18 });
    legs(p, t, [[0.13, 0.05], [-0.12, -0.05]], { from: 0.05, knee: [0.17, 0.26], foot: 0.12, r: 0.026, gait: 0.05, lift: 0.05, y: 0.32, o });
  }), { move: 'walk', beat: 1.5 }],
  tortoise: ['Tortoise', (p, t) => p.group({ scale: 0.4 }, () => {
    const skin = { c: '#8a7a4a', c2: '#c2ad6e', tile: 'seeds', rough: 0.8 };
    p.ball(0.42, { at: [0, 0.24, 0], squash: [0.92, 0.82, 1.12], rough: 0.5, rings: 10, seg: 20, mottle: 0.1, paint: (v) => { const [a, y] = [Math.atan2(v.p[0], v.p[2]), v.p[1] / 0.42]; if (y < 0) return '#c9a860'; const k = y > 0.86 ? 0 : Math.abs(((a / TAU) * 10 + 10) % 1 - 0.5); return k > 0.4 || Math.abs(y - 0.5) < 0.05 ? '#e8c878' : k < 0.14 ? '#d9b05a' : '#5a3d1c'; } });
    p.group({ at: [0, 0.24, 0.42], rot: [S(t * TAU) * 5, 0, 0] }, () => { p.tube([[0, -0.02, -0.1], [0, 0.04, 0.08]], 0.075, skin); p.ball(0.1, { at: [0, 0.075, 0.14], squash: [0.9, 0.85, 1.2], ...skin }); eyes(p, [0, 0.11, 0.2], 0.06, 0.028); });
    [[0.27, 0.27, 0], [-0.27, -0.27, 1]].forEach(([z, , i]) => [1, -1].forEach((s) => { const a = (t + ((i + (s > 0 ? 0 : 1)) % 2) * 0.5) * TAU; const [dz, up] = [C(a) * 0.05, Math.max(0, S(a)) * 0.05]; p.tube([[s * 0.24, 0.2, z], [s * 0.31, 0.1 + up, z + dz * 0.5], [s * 0.32, up, z + dz]], (q) => 0.095 - 0.015 * q, { ...skin, seg: 9, steps: 5 }); }));
    p.tube([[0, 0.12, -0.44], [0, 0.08, -0.54]], (q) => 0.035 * (1 - q * 0.8), skin);
  }), { move: 'walk', beat: 1.6 }],
  meerkat: ['Meerkat', (p, t) => p.group({ scale: 0.42 }, () => {
    const o = { c: '#b98d5c', c2: '#dcb887', rough: 0.95, mottle: 0.2 };
    const look = S(t * TAU) * 38;
    p.tube([[0, 0.12, -0.03], [0, 0.34, -0.01], [0, 0.58, 0.02], [0, 0.72, 0.02]], (q) => 0.125 - 0.05 * q + 0.02 * S(q * 5), { ...o, seg: 11, steps: 12, paint: (v) => (v.p[2] > 0.055 ? '#efd9b4' : v.p[1] > 0.2 && v.p[1] < 0.5 && S(v.p[1] * 80) > 0.4 ? '#94693f' : null) });
    p.group({ at: [0, 0.8, 0.02], rot: [-4, look, 0] }, () => { p.ball(0.105, { squash: [0.95, 0.9, 1], ...o }); p.ball(0.055, { at: [0, -0.02, 0.09], squash: [0.8, 0.75, 1.4], c: '#ead0a6', rough: 0.9 }); p.ball(0.019, { at: [0, -0.005, 0.165], c: '#1b130e', rough: 0.3, rings: 5, seg: 7 }); [1, -1].forEach((s) => { p.ball(0.034, { at: [s * 0.052, 0.02, 0.07], squash: [1, 0.9, 0.6], c: '#3a271a', rough: 0.9, rings: 5, seg: 8 }); p.ball(0.032, { at: [s * 0.1, 0.03, -0.01], squash: [0.5, 1, 0.9], c: '#4a3222', rough: 0.9, rings: 5, seg: 8 }); }); eyes(p, [0, 0.025, 0.082], 0.05, 0.022); });
    [1, -1].forEach((s) => { p.tube([[s * 0.085, 0.62, 0.02], [s * 0.12, 0.46, 0.06], [s * 0.05, 0.42, 0.13]], (q) => 0.03 - 0.01 * q, o); p.tube([[s * 0.07, 0.2, 0], [s * 0.085, 0.06, 0.0], [s * 0.08, 0.02, 0.1]], (q) => 0.05 - 0.02 * q, o); });
    p.tube([[0, 0.12, -0.1], [0, 0.04, -0.24], [0.06, 0.03, -0.46]], (q) => 0.034 * (1 - q * 0.6), { ...o, paint: (v) => (v.t > 0.8 ? '#3a271a' : null) });
  }), { move: 'stay', beat: 2.4 }],
  // ---- what the herds leave behind ----
  droppings: ['Gazelle droppings', (p) => { for (let i = 0; i < 9; i += 1) { const a = i * 2.4; const r = 0.0052 * Math.sqrt(i); p.ball(0.0035, { at: [S(a) * r, 0.0032 + (i < 3 ? 0.0042 : 0), C(a) * r], squash: [0.9, 0.9, 1.25], rot: [0, i * 50, 0], c: '#3f2a16', c2: '#6d4c2a', rough: 0.6, rings: 5, seg: 8 }); } }],
  zebra_dung: ['Zebra dung', (p) => { for (let i = 0; i < 11; i += 1) { const a = i * 2.4; const k = i < 8 ? 1 : 0.4; const r = 0.03 * Math.sqrt(i % 8) * k; rock(p, 0.022, { at: [S(a) * r, 0.017 + (i < 8 ? 0 : 0.026), C(a) * r], squash: [1.1, 0.8, 0.95], rot: [0, i * 70, 0], ...DUNG, c: '#6d5a2c', c2: '#a08a4a' }); } }],
  elephant_dung: ['Elephant dung', (p) => { [[0, 0, 1], [0.17, 0.05, 0.86], [-0.15, 0.09, 0.92], [0.03, -0.17, 0.8], [-0.04, 0.02, 0.8, 0.15]].forEach(([x, z, k, y = 0], i) => p.ball(0.1 * k, { at: [x, 0.085 * k + y, z], squash: [1, 0.86, 1.12], rot: [0, i * 71, 0], ...DUNG, c: '#6a4a24', c2: '#a37c42', rings: 9, seg: 13, lumpy: true, wave: (a, h) => 0.07 * S(a * 6 + h * 60) + 0.04 * S(a * 11) })); turn(14, (a) => p.group({ rot: [0, a * 2.7, 0] }, () => p.tube([[0.06, 0.12, 0.05], [0.13, 0.17 + p.rnd() * 0.05, 0.12]], 0.003, { c: '#d9b85a', seg: 4 }))); }],
  acacia_thorn: ['Acacia thorns', (p) => { p.tube([[-0.03, 0.004, 0], [0, 0.006, 0.002], [0.03, 0.004, -0.001]], 0.0028, { c: '#7a5a3a', c2: '#a07c54', tile: 'bark' }); [-0.02, -0.006, 0.008, 0.022].forEach((x, i) => [1, -1].forEach((s) => p.tube([[x, 0.005, 0], [x + s * 0.004, 0.018 + (i % 2) * 0.004, s * 0.022]], (q) => 0.0018 * (1 - 0.92 * q), { c: '#c9b48a', c2: '#fffbea', rough: 0.4, seg: 6, smooth: false }))); }],
  acacia_pod: ['Acacia pod', (p) => { const at = (q) => { const a = 0.5 + q * 4.6; const r = 0.036 - q * 0.013; return [S(a) * r, 0.007 + 0.01 * q, C(a) * r]; }; p.tube(Array.from({ length: 12 }, (_, i) => at(i / 11)), (q) => 0.0062 * (0.5 + 0.7 * S(Math.PI * q)) * (1 + 0.2 * S(q * 44)), { c: '#a5602a', c2: '#d9954e', rough: 0.45, seg: 8, steps: 40 }); p.tube([at(0), [0.026, 0.012, 0.04], [0.036, 0.02, 0.046]], 0.0018, { c: '#6b4a2c', seg: 5 }); }],
  marula: ['Marula fruit', (p) => { p.ball(0.018, { at: [0, 0.0172, 0], squash: 0.95, c: '#c9cf3f', c2: '#f3ec7a', rough: 0.3 }); p.tube([[0, 0.034, 0], [0.002, 0.041, 0]], 0.0014, { c: '#6a4b28', seg: 5 }); }],
  baobab_fruit: ['Baobab fruit', (p) => { p.ball(0.055, { at: [0, 0.05, 0], squash: [0.92, 0.92, 1.55], c: '#8a8a4a', c2: '#c4bd78', tile: 'cloth', rough: 0.95, wave: (a) => 0.03 * S(a * 6) }); p.tube([[0, 0.052, -0.08], [0, 0.06, -0.12], [0.01, 0.055, -0.17]], 0.005, { c: '#5b4327', tile: 'bark' }); }],
  sausage_fruit: ['Sausage fruit', (p) => { p.tube([[0, 0.055, -0.2], [0.006, 0.057, 0], [0, 0.053, 0.2]], (q) => 0.054 * (0.7 + 0.34 * S(Math.PI * q)), { c: '#8f7a55', c2: '#c2aa7e', tile: 'stone', rough: 0.95, seg: 12, steps: 14, dome: 0.8 }); p.tube([[0, 0.055, -0.22], [0.01, 0.06, -0.3], [0.04, 0.012, -0.4]], 0.006, { c: '#6b5330', tile: 'rope' }); }],
  ostrich_feather: ['Ostrich feather', (p) => { p.tube([[0, 0.006, -0.16], [0, 0.016, 0], [0, 0.06, 0.15]], (q) => 0.0032 * (1 - 0.7 * q), { c: '#efe2c4', seg: 5 }); p.ball(0.02, { at: [0, 0.075, 0.16], squash: [1.6, 0.8, 1], c: '#e9e4da', c2: '#ffffff', tile: 'cloth', rings: 5, seg: 8 }); for (let i = 0; i < 15; i += 1) { const q = i / 14; const z = -0.08 + q * 0.22; const y = 0.016 + 0.045 * q * q; const l = 0.055 * S(Math.PI * (0.18 + 0.74 * q)); [1, -1].forEach((s) => p.sheet((u, v) => [s * u * l, y + 0.026 * S(u * 2.6) - u * 0.014, z + u * 0.03 + (v - 0.5) * 0.02 * (1 - u * 0.4)], 3, 1, { tile: 'fern', c: '#2b2623', c2: '#8f857c', rough: 0.95, vary: 0.2 })); } }],
  porcupine_quill: ['Porcupine quill', (p) => { p.tube([[0, 0.0045, -0.12], [0, 0.0065, 0], [0, 0.0045, 0.12]], (q) => 0.0048 * S(Math.PI * (0.06 + 0.88 * q)) ** 0.7, { rough: 0.3, seg: 9, steps: 26, mottle: 0.03, paint: (v) => (Math.floor(v.t * 7 + 0.4) % 2 ? '#241a15' : '#fbf3df') }); }],
  ostrich_egg: ['Ostrich egg', (p) => p.ball(0.068, { at: [0, 0.066, 0], squash: [0.95, 0.96, 1.18], c: '#e9d8b4', c2: '#fffaf0', tile: 'dimples', rough: 0.3, rings: 12, seg: 18 })],
  ostrich_nest: ['Ostrich nest', (p) => { p.lathe([[0.72, 0], [0.62, 0.09], [0.5, 0.14], [0.36, 0.06], [0, 0.05]], { ...SAND, c: '#c49a58', c2: '#e9c988', seg: 22, wave: (a) => 0.05 * S(a * 3) }); for (let i = 0; i < 13; i += 1) { const a = i * 2.4; const r = 0.1 * Math.sqrt(i); p.ball(0.072, { at: [S(a) * r, 0.125, C(a) * r], squash: [0.95, 0.96, 1.18], rot: [0, i * 67, 0], c: '#e4d2ac', c2: '#fffaf0', rough: 0.3 }); } }],
  weaver_nest: ['Weaver bird nest', (p) => { p.tube([[0, 0.3, 0], [0, 0.42, 0]], 0.012, { c: '#6b5338', tile: 'bark' }); p.ball(0.1, { at: [0, 0.2, 0], squash: [1, 1.12, 1], c: '#b9943f', c2: '#e6cd76', tile: 'straw', rough: 1, mottle: 0.35, rings: 10, seg: 16, lumpy: true, wave: (a, y) => 0.06 * S(a * 9 + y * 90) }); p.tube([[0.05, 0.16, 0.02], [0.07, 0.07, 0.03], [0.068, 0, 0.035]], 0.036, { c: '#a57f34', c2: '#d9bb62', tile: 'straw', rough: 1, seg: 12 }); turn(16, (a) => p.group({ at: [0, 0.2, 0], rot: [p.rnd() * 60 - 30, a, 0] }, () => p.tube([[0, 0.02, 0.095], [0.02, 0.05, 0.13]], 0.002, { c: '#efdc92', seg: 4 }))); }],
  // ---- plants ----
  gold_grass: ['Golden grass', (p) => tuft(p, 26, 0.34, 0.17, { ...HAY, ear: '#d9a648', wide: 0.045 })],
  red_grass: ['Red oat grass', (p) => tuft(p, 34, 0.8, 0.36, { c: '#a5702c', c2: '#e0a958', ear: '#b5482a', wide: 0.035 })],
  green_tuft: ['Waterside grass', (p) => tuft(p, 26, 0.42, 0.24, { c: '#5a7a2c', c2: '#a9c455', wide: 0.06 })],
  everlasting: ['Everlasting flower', (p) => { for (let i = 0; i < 7; i += 1) { const a = i * 2.4; const [x, z, h] = [S(a) * 0.028 * Math.sqrt(i), C(a) * 0.028 * Math.sqrt(i), 0.12 + p.rnd() * 0.05]; p.tube([[x * 0.4, 0, z * 0.4], [x * 0.8, h * 0.6, z * 0.8], [x, h, z]], 0.0018, { c: '#7d8a5c', c2: '#a9b483', seg: 5 }); p.ball(0.008, { at: [x, h + 0.004, z], squash: 0.7, c: '#e6a51f', rings: 5, seg: 8 }); turn(9, (b) => p.group({ at: [x, h, z], rot: [0, b + i * 20, 0] }, () => p.petal(0.019, 0.011, { c: '#fff4c4', c2: '#ffd84a', bend: 0.45, nu: 2, nv: 1, rough: 0.4 }))); } }],
  fire_lily: ['Flame lily', (p) => { p.tube([[0, 0, 0], [0.03, 0.2, 0.01], [-0.01, 0.4, 0]], 0.006, { c: '#4f8a34', c2: '#7cb84d', seg: 6 }); [[0.12, 60], [0.2, 190], [0.29, 310]].forEach(([y, a]) => p.group({ at: [0.02, y, 0], rot: [-28, a, 0] }, () => p.petal(0.16, 0.035, { tile: 'leaf', c: '#4a8a33', c2: '#7fc04e', bend: 0.15 }))); [[0, 0.41, 0, 0], [0.05, 0.31, 0.04, 80]].forEach(([x, y, z, r]) => p.group({ at: [x, y, z], rot: [0, r, 0] }, () => { turn(6, (a) => p.group({ rot: [0, a, 0] }, () => p.sheet((u, v) => { const w = 0.03 * S(Math.PI * (0.08 + 0.86 * u)); return [(v - 0.5) * w + 0.004 * S(u * 18), u * 0.1, 0.012 + 0.05 * S(u * 2.4)]; }, 7, 1, { c: '#ffc21f', c2: '#e0261a', rough: 0.35 }))); turn(6, (a) => p.group({ rot: [0, a + 30, 0] }, () => p.tube([[0, 0, 0], [0, -0.012, 0.045]], 0.0016, { c: '#d9d06a', seg: 4 }))); })); }],
  desert_rose: ['Desert rose', (p) => { p.lathe([[0, 0], [0.13, 0], [0.17, 0.08], [0.12, 0.2], [0.055, 0.29], [0, 0.31]], { c: '#8f8672', c2: '#b9ae97', rough: 0.8, seg: 14, wave: (a) => 0.1 * S(a * 4) }); for (let i = 0; i < 7; i += 1) { const a = i * 0.9; const [x, z] = [S(a) * 0.15, C(a) * 0.15]; const h = 0.44 + (i % 3) * 0.07; p.tube([[x * 0.2, 0.25, z * 0.2], [x * 0.75, h * 0.8, z * 0.75], [x, h, z]], (q) => 0.02 * (1.2 - 0.6 * q), { c: '#9a907a', c2: '#b9ae97', seg: 7 }); turn(5, (b) => p.group({ at: [x, h, z], rot: [-32, b, 0] }, () => p.petal(0.052, 0.045, { c: '#ffd9e2', c2: '#e2245c', bend: 0.35, rough: 0.4, nu: 3 }))); turn(4, (b) => p.group({ at: [x, h - 0.03, z], rot: [-4, b + 30, 0] }, () => p.petal(0.085, 0.03, { tile: 'leaf', c: '#3f8a3c', c2: '#6cb84f', nu: 2 }))); } }],
  aloe: ['Aloe', (p) => { for (let i = 0; i < 26; i += 1) { const [a, k] = [i * 137.5, i / 26]; p.group({ at: [0, 0.03 + k * 0.07, 0], rot: [-(14 + k * 62), a, 0] }, () => p.tube([[0, 0, 0.02], [0, -0.02, 0.17], [0, 0.03, 0.33 - k * 0.09]], (q) => 0.034 * (1 - q ** 1.5 * 0.96), { c: '#4f8a68', c2: '#a9c98a', flat: 1.5, seg: 6, steps: 6, rough: 0.45, along: true })); } [[0.03, 0.72], [-0.05, 0.6]].forEach(([x, h]) => { p.tube([[0, 0.1, 0], [x, h * 0.6, 0.02], [x * 1.4, h, 0]], 0.009, { c: '#7a6a3c', seg: 6 }); for (let i = 0; i < 26; i += 1) { const a = i * 2.4; const y = h - 0.02 - i * 0.0075; p.tube([[x * 1.35, y, 0], [x * 1.35 + S(a) * 0.026, y - 0.02, C(a) * 0.026]], 0.0062, { c: i < 7 ? '#f0862a' : '#e23a1a', c2: '#ffb52e', seg: 5, rough: 0.35 }); } }); }],
  papyrus: ['Papyrus', (p) => { for (let i = 0; i < 8; i += 1) { const a = i * 2.4; const [x, z] = [S(a) * 0.11 * Math.sqrt(i), C(a) * 0.11 * Math.sqrt(i)]; const h = 1.5 + p.rnd() * 0.5; const [tx, tz] = [x * 1.9, z * 1.9]; p.tube([[x, 0, z], [x * 1.3, h * 0.6, z * 1.3], [tx, h, tz]], (q) => 0.014 - 0.006 * q, { c: '#4f7f30', c2: '#8fbb4c', seg: 5 }); p.group({ at: [tx, h, tz], rot: [0, i * 50, 0] }, () => turn(13, (b, j) => p.group({ rot: [-(j % 2 ? 52 : 18), b, 0] }, () => p.sheet((u, v) => [(v - 0.5) * 0.028 * (1 - u * 0.5), 0.05 * S(u * 2.6) - 0.1 * u * u, u * 0.3], 3, 1, { tile: 'leaf', c: '#5d8f34', c2: '#c4d977' })))); } }],
  termite_mound: ['Termite mound', (p) => { const wave = (a, y) => 0.13 * S(a * 5 + y * 2.2) + 0.08 * S(a * 9 - y * 4) + 0.05 * S(a * 2); p.lathe([[0.62, 0], [0.53, 0.22], [0.4, 0.62], [0.31, 1.05], [0.21, 1.5], [0.11, 1.86], [0, 1.98]], { ...EARTH, seg: 24, lumpy: true, wave }); [[0.34, 0.1, 1.15, 0.2], [-0.32, 0.18, 0.92, 0.18], [0.05, -0.34, 1.3, 0.19], [-0.12, 0.36, 0.7, 0.17], [0.3, -0.26, 0.62, 0.16]].forEach(([x, z, h, r], i) => p.lathe([[r * 1.5, 0], [r * 1.05, h * 0.45], [r * 0.62, h * 0.8], [r * 0.25, h * 0.97], [0, h]], { at: [x, 0, z], ...EARTH, seg: 14, lumpy: true, wave: (a, y) => 0.12 * S(a * 4 + i + y * 5) })); [[0.2, 0.5, 0.42], [-0.2, 0.75, 0.33], [0.32, 0.9, -0.12]].forEach(([x, y, z]) => p.ball(0.045, { at: [x, y, z], c: '#2c140a', rough: 1, rings: 5, seg: 8 })); }],
  whistling_thorn: ['Whistling thorn', (p) => { p.tube([[0, 0, 0], [0.04, 0.55, 0.02], [-0.02, 1.1, 0]], (q) => 0.045 - 0.02 * q, { ...TRUNK, seg: 7 }); for (let i = 0; i < 9; i += 1) { const a = i * 2.4; const y = 0.42 + i * 0.09; const l = 0.62 - i * 0.03; const e = [S(a) * l, y + 0.42, C(a) * l]; p.tube([[0.01, y, 0], [e[0] * 0.5, y + 0.28, e[2] * 0.5], e], (q) => 0.018 - 0.012 * q, { ...TRUNK, seg: 5 }); cushion(p, [e[0], e[1] + 0.04, e[2]], 0.24, 0.1, { c: '#6f8038', c2: '#b9bd62', seg: 10, rings: 5 }); if (i % 2) p.ball(0.042, { at: [e[0] * 0.6, y + 0.27, e[2] * 0.6], c: '#3a2418', c2: '#7a5236', rough: 0.5, rings: 6, seg: 8 }); [1, -1].forEach((s) => p.tube([[e[0] * 0.75, y + 0.34, e[2] * 0.75], [e[0] * 0.75 + s * 0.08, y + 0.4, e[2] * 0.75 + s * 0.03]], (q) => 0.006 * (1 - 0.9 * q), { c: '#fbf4dc', seg: 4, smooth: false })); } }],
  acacia: ['Umbrella acacia', (p) => umbrella(p, 6.2, 0.21, [[1.9, 5.5, 0.5, 1.75], [-1.8, 5.7, 0.7, 1.8], [0.2, 6.0, -1.7, 1.75], [0.3, 5.2, 1.9, 1.5], [0, 6.35, 0, 1.6], [-2.6, 5.0, -1.0, 1.05], [2.5, 4.9, -1.1, 1.1]], { leaf: { c: '#5d7430', c2: '#a9b455' } })],
  fever_tree: ['Fever tree', (p) => umbrella(p, 6.6, 0.2, [[1.3, 5.2, 0.9, 1.25, 0.42], [-1.5, 5.7, 0.2, 1.3, 0.42], [0.4, 6.4, -1.0, 1.35, 0.42], [0.1, 6.9, 0.5, 1.15, 0.45], [-0.6, 4.6, 1.5, 0.9, 0.42]], { trunk: { c: '#a5a83f', c2: '#d9d66c' }, leaf: { c: '#7d9a35', c2: '#cbd468' } })],
  baobab: ['Baobab', (p) => {
    const bark = { c: '#8f7666', c2: '#bfa48f', tile: 'bark', rough: 0.95, mottle: 0.2 };
    p.lathe([[2.3, -0.1], [1.95, 0.35], [1.75, 1.2], [1.72, 2.6], [1.6, 3.9], [1.25, 4.7], [0.7, 5.2], [0, 5.35]], { ...bark, seg: 26, lumpy: true, wave: (a, y) => 0.055 * S(a * 7) + 0.03 * S(a * 13 + y) });
    turn(9, (a, i) => p.group({ at: [0, 4.35 + (i % 3) * 0.2, 0], rot: [0, a, 0] }, () => { const l = 2.5 + (i % 3) * 0.5; p.tube([[0, 0, 0.9], [0.1, 0.75, 1.3 + l * 0.2], [0, 1.2 + (i % 2) * 0.45, 0.8 + l * 0.65]], (q) => 0.46 - 0.33 * q, { ...bark, seg: 8, steps: 8 }); [[-0.55, 0.55, 0.75], [0.6, 0.75, 0.62], [0, 0.95, 0.95]].forEach(([x, y, z], j) => { const b = [x * 1.3, 1.15 + (i % 2) * 0.45 + y * 0.75, 0.8 + l * 0.65 + z * 0.62]; p.tube([[0, 1.1 + (i % 2) * 0.45, 0.72 + l * 0.62], b], (q) => 0.13 - 0.08 * q, { ...bark, seg: 5 }); cushion(p, b, 0.62 + j * 0.08, 0.3, { c: '#5f7a34', c2: '#a6b860', seg: 10, rings: 5 }); }); }));
  }],
  candelabra: ['Candelabra tree', (p) => { const g = { c: '#4b7a3e', c2: '#8fb35c', rough: 0.6, wave: undefined }; p.tube([[0, 0, 0], [0.02, 1.3, 0]], (q) => 0.2 - 0.05 * q, { ...TRUNK, seg: 9 }); for (let i = 0; i < 17; i += 1) { const a = i * 2.4; const r = 0.28 + 0.92 * Math.sqrt(i / 17); const y = 1.2 + (i % 4) * 0.08; const h = 3.5 - r * 0.75 + (i % 3) * 0.18; p.tube([[0, y - 0.15, 0], [S(a) * r * 0.8, y + 0.1, C(a) * r * 0.8], [S(a) * r, y + 0.75, C(a) * r], [S(a) * r * 1.02, h, C(a) * r * 1.02]], (q) => 0.085 * (1 + 0.14 * S(q * 46)) * (q > 0.96 ? 0.6 : 1), { ...g, seg: 5, steps: 24 }); } }],
  sausage_tree: ['Sausage tree', (p) => { umbrella(p, 6, 0.3, [[1.6, 4.3, 0.6, 1.5, 0.62], [-1.5, 4.5, 0.5, 1.5, 0.62], [0.1, 4.9, -1.5, 1.5, 0.62], [0.1, 5.5, 0.4, 1.6, 0.6], [0.2, 4.0, 1.7, 1.25, 0.6]], { leaf: { c: '#2f6630', c2: '#7bab48' } }); turn(9, (a, i) => { const r = 1.0 + (i % 3) * 0.55; const [x, z] = [S((a * Math.PI) / 180) * r, C((a * Math.PI) / 180) * r]; const y = 2.2 + (i % 4) * 0.28; p.tube([[x, y + 0.5, z], [x, 4.0, z]], 0.02, { c: '#6b5330', seg: 4 }); p.tube([[x, y, z], [x, y + 0.27, z], [x, y + 0.55, z]], (q) => 0.1 * (0.72 + 0.32 * S(Math.PI * q)), { c: '#8f7a55', c2: '#c2aa7e', tile: 'stone', seg: 9, dome: 0.8, steps: 8 }); }); }],
  // ---- bones and rocks ----
  gazelle_skull: ['Gazelle skull', (p) => skull(p, 0.26, (s) => p.tube([[s * 0.022, 0.095, -0.05], [s * 0.05, 0.2, -0.09], [s * 0.085, 0.3, -0.08], [s * 0.07, 0.37, -0.045]], (q) => 0.0135 * (1 - 0.82 * q) * (1 + 0.1 * S(q * 90)), { c: '#3a2c22', c2: '#6b5542', rough: 0.6, seg: 8, steps: 26 }))],
  buffalo_skull: ['Buffalo skull', (p) => skull(p, 0.6, (s) => { p.ball(0.09, { at: [s * 0.06, 0.25, -0.1], squash: [1.25, 0.6, 1], c: '#5b4a3a', c2: '#8a755c', rough: 0.8 }); p.tube([[s * 0.1, 0.25, -0.1], [s * 0.34, 0.16, -0.12], [s * 0.5, 0.26, -0.1], [s * 0.44, 0.46, -0.05]], (q) => 0.062 * (1 - 0.85 * q), { c: '#54453a', c2: '#241a15', along: true, rough: 0.5, seg: 9, steps: 16 }); })],
  sun_rock: ['Warm stone', (p) => rock(p, 0.12, { at: [0, 0.075, 0], squash: [1.2, 0.72, 1], c: '#a5714a', c2: '#dba878', sides: 9 })],
  kopje_rock: ['Kopje boulder', (p) => { p.ball(1, { at: [0, 0.74, 0], squash: [1.25, 0.86, 1.05], c: '#8f7a68', c2: '#cdb196', tile: 'stone', rough: 0.95, mottle: 0.3, rings: 12, seg: 18, lumpy: true, wave: (a, y) => 0.06 * S(a * 3 + 1) + 0.035 * S(a * 5 + y * 3) }); }],
  balancing_rock: ['Balancing rock', (p) => { const o = { c: '#93705a', c2: '#d6b08c', tile: 'stone', rough: 0.95, mottle: 0.3, lumpy: true, seg: 16 }; p.ball(0.72, { at: [0, 0.5, 0], squash: [1.3, 0.78, 1.15], ...o, wave: (a) => 0.07 * S(a * 3) }); p.ball(0.5, { at: [0.08, 1.38, 0], squash: [1.35, 0.82, 1.1], ...o, wave: (a) => 0.06 * S(a * 4 + 2) }); p.ball(0.34, { at: [-0.06, 2.02, 0.02], squash: [1.25, 0.8, 1.1], ...o, wave: (a) => 0.07 * S(a * 3 + 4) }); }],
  flat_stone: ['Flat rock', (p) => facets(p, [[0, 0], [0.56, 0], [0.6, 0.12], [0.5, 0.2], [0, 0.21]], 11, { c: '#96725a', c2: '#cfa684', tile: 'stone', rough: 0.95, mottle: 0.25, nudge: (i, k) => [S(k * 3.1) * 0.06, 0, C(k * 2.3) * 0.06] })],
  dead_tree: ['Old dead tree', (p) => { const o = { c: '#8a7a6a', c2: '#c4b5a2', tile: 'bark', rough: 0.95 }; p.tube([[0, 0, 0], [0.14, 1.0, 0.05], [-0.08, 2.1, 0], [0.12, 3.2, 0.1]], (q) => 0.25 * (1.15 - 0.85 * q), { ...o, seg: 10, steps: 14 }); [[1.0, 60, 1.35, 0.5], [1.5, 200, 1.6, 0.65], [2.0, 320, 1.25, 0.8], [2.5, 120, 1.1, 0.8]].forEach(([y, a, l, up]) => p.group({ at: [0, y, 0], rot: [0, a, 0] }, () => { p.tube([[0, 0, 0], [0.06, up * 0.5, l * 0.5], [-0.05, up * 1.3, l]], (q) => 0.1 * (1 - 0.72 * q), { ...o, seg: 7 }); p.tube([[0.04, up * 0.55, l * 0.55], [0.32, up * 0.9, l * 0.85]], (q) => 0.05 * (1 - 0.8 * q), { ...o, seg: 5 }); })); }],
};

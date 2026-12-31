// What the ground is made of and how it is worn, painted anew for every run: soil, gravel and dry grass in one picture, light and dark in another.
// Drawn in metres on the unmirrored farm, once for all of it and once finer for the garden, so that both agree.
import { CREEK, HALF, LILY, MILL, ORCHARD, POND, SNAIL, terraceEdge, winding } from './land.js';
import { TAU, random } from './util.js';

const curl = (s, from = 0) => Array.from({ length: 40 }, (_, i) => { const p = winding(s, from + (i / 39) * (1 - from)); return [p.x, p.z]; });

const PATHS = [ // [width, points]
  [0.75, [[0, 13.4], [0.2, 9], [-0.6, 6.6], [-1.2, 3.4], [-0.8, 0.2], [0.6, -3.7], [3.7, -5.9]]],
  [0.6, [[-1.1, 3.2], [-4, 2.2], [-7.6, 0.6], [-7.9, -1.6], [-8.6, -3.2]]],
  [0.5, [[-0.6, 6.8], [-3, 7.2], [-5.2, 7.4]]],
  [0.55, [[0.1, 8.2], [2.4, 8.6], [5.0, 8.0], [6.9, 6.6], [9.2, 6.4], [12.3, 4.4], [12.4, -1.2]]],
  [0.5, [[3.7, -7.7], [3.7, -10.4], [-1, -10.9], [-5, -12.2], [-8.4, -11.4], [-8.6, -7]]],
  [0.45, [[3.7, -10.4], [8, -10.4], [11.9, -9.6]]],
  [0.44, curl(SNAIL)],
  [1.9, [[0, -13.2], [0, -17.6], [0, -27.5], [-2, -36], [-2, -50]]],
  [1.2, [[0, 13], [1, 18], [0, 25]]],
  [2.6, [[-68, 19], [-42, 15.8], [-27, 15.8], [-22.75, 18.25], [-18, 21.4], [-10, 24.2], [2, 25], [22, 25], [44, 20], [70, 24]]],
  [1.2, [[13.5, 3], [22, 9.6], [33, 11.8], [45, 11.4], [54, 11.4]]],
  [1.1, [[13.5, 0], [18, -7], [21, -11]]],
  [1.4, [[-1, -33], [8, -37.5], [16, -39.5], [21, -42.5], [27, -47], [30, -55], [33, -57.6]]],
  [2.4, curl(MILL)],
  [1.1, [[-1, 26], [-5, 34], [-11, 41]]],
  [1.0, [[3, 26], [4, 33], [7, 42], [9.4, 48.4]]],
  [0.9, [[-13.5, 1], [-17, 7], [-17.8, 11.5]]],
];
const SOILS = [ // [x, z, radius x, radius z, strength]
  [0, -35, 17, 7, 0.8], [-18, -36, 6.5, 6, 1], [24, -17, 9, 8, 0.85], [40, 35, 13.5, 11, 1], [9.2, 0, 2.7, 6.3, 0.95], [-14, 46, 4, 4, 0.62], [0, -51, 7, 4, 0.7], [23, -32.5, 6, 3, 0.45], [6.9, 10, 2.0, 2.0, 0.5], [-9.8, 1.2, 2.2, 1.4, 0.42], [-10.2, -9.6, 3.2, 3.6, 0.55], [-20.8, 6.6, 2.6, 2.6, 0.75], [12, 51, 2.4, 2.4, 0.7],
];
const MEADOWS = [[-60, 6, 9, 20], [62, 14, 8, 17], [28, 55, 15, 10], [-34, 56, 19, 10], [-32, -60, 16, 9], [28, -60, 12, 9], [21, 17, 7, 5], [-52, -24, 9, 9], [12, 51, 10, 10], [-26, -10, 6, 9]];
/** What lies under a tree. */
const LITTER = {
  maple: ['#c96a2a', '#d99a3a', '#a94a24'], oak_tree: ['#8d6a35', '#a8803f'], oak: ['#8d6a35', '#a8803f'], magnolia: ['#7a5a33', '#f3e2dc'], pine: ['#8a5a33', '#74502f'], blossom_tree: ['#f7b9cf', '#fbd9e4', '#ee9dbb'], apple_tree: ['#8d8f45', '#c0a24a'], orange_tree: ['#8d8f45', '#e39a3c'], poplar: ['#c9b04a', '#a5a04a'],
};
const EARTH = new Set(['flower_bed', 'raised_bed', 'picnic_blanket', 'sandbox', 'stepping_stone', 'stone_steps', 'chicken_coop', 'farmhouse', 'doghouse', 'outhouse']);
const STONE = new Set(['greenhouse', 'barn', 'silo', 'well', 'water_tower']);

/** Two canvases to paint the ground on: the materials (red gravel, green soil, blue dry grass) and the tint (grey leaves things as they are), with what it takes to paint them in metres. */
export function brushes(span, size, side, things, seed) {
  const [lay, tint] = [0, 1].map(() => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    return c.getContext('2d', { willReadFrequently: true });
  });
  const s = size / span;
  const R = random(seed * 7 + 3);
  const fine = span < HALF * 2;
  const inside = (x, z, r) => Math.max(Math.abs(x), Math.abs(z)) < span / 2 + r;
  const start = (g, colour) => { g.fillStyle = colour; g.fillRect(0, 0, size, size); g.setTransform(s * side, 0, 0, s, size / 2, size / 2); g.lineCap = 'round'; g.lineJoin = 'round'; }; // eslint-disable-line no-param-reassign

  const blob = (g, x, z, rx, rz, colour, k, soft = 0.72) => {
    if (!inside(x, z, Math.max(rx, rz) * 1.2)) return;
    g.save();
    g.translate(x, z);
    g.scale(rx, rz);
    const q = g.createRadialGradient(0, 0, 0, 0, 0, 1.15);
    q.addColorStop(0, `rgba(${colour},${k})`);
    q.addColorStop(soft, `rgba(${colour},${k})`);
    q.addColorStop(1, `rgba(${colour},0)`);
    g.fillStyle = q; // eslint-disable-line no-param-reassign
    g.fillRect(-1.2, -1.2, 2.4, 2.4);
    g.restore();
  };
  const line = (context, pts, width, colour) => {
    const g = context;
    g.strokeStyle = colour;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(...pts[0]);
    for (let i = 1; i < pts.length - 1; i += 1) g.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    g.lineTo(...pts.at(-1));
    g.stroke();
  };

  const specks = (n, x, z, rx, rz, colours, wide, k = 0.8) => {
    if (!inside(x, z, Math.max(rx, rz))) return;
    for (let i = 0; i < n; i += 1) {
      const a = R() * TAU;
      const r = Math.sqrt(R()) * (0.4 + 0.6 * R());
      tint.globalAlpha = k * R.range(0.5, 1);
      tint.fillStyle = R.pick(colours);
      tint.save();
      tint.translate(x + Math.sin(a) * r * rx, z + Math.cos(a) * r * rz);
      tint.rotate(R() * 3);
      const w = Math.max(wide * R.range(0.6, 1.3), 1.4 / s);
      tint.fillRect(-w / 2, -w * 0.3, w, w * 0.6);
      tint.restore();
    }
    tint.globalAlpha = 1;
  };

  /** Shade at the foot of things, and what falls from the trees. */
  const feet = () => {
    things.forEach(({ k, x, z, rot, scale, on }) => {
      if (on !== null || !inside(x, z, 6)) return;
      const f = LITTER[k.id];
      if (f) { const r = k.flat * scale; specks(Math.round((fine ? 34 : 9) * r * r * 0.5), x, z, r * 1.1, r * 1.1, f, fine ? 0.09 : 0.2, 0.85); blob(tint, x, z, r * 0.8, r * 0.8, '70,78,78', 0.4, 0.2); return; }
      if (!k.fixed || k.dims[1] * scale < 0.15 || k.need * scale < 0.4) return;
      tint.save();
      tint.translate(x, z);
      tint.rotate(-rot);
      const [w, d] = [(k.dims[0] / 2) * scale, (k.dims[2] / 2) * scale];
      const out = Math.min(0.5, 0.12 + k.dims[1] * scale * 0.12);
      [[out, 0.16], [out * 0.55, 0.2], [out * 0.2, 0.24]].forEach(([o, a]) => { tint.fillStyle = `rgba(48,44,44,${a})`; tint.beginPath(); tint.roundRect(-w - o, -d - o, (w + o) * 2, (d + o) * 2, o); tint.fill(); });
      tint.restore();
    });
  };
  return {
    lay, tint, R, fine, inside, start, blob, line, specks, feet, out: [lay.canvas, tint.canvas],
  };
}

/** The farm. */
export default function paint(span, size, side, things, seed) {
  const {
    lay, tint, R, fine, inside, start, blob, line, specks, feet, out,
  } = brushes(span, size, side, things, seed);

  // ---- materials ----
  start(lay, '#000');
  lay.globalCompositeOperation = 'lighter';
  MEADOWS.forEach(([x, z, a, b]) => { for (let i = 0; i < 9; i += 1) blob(lay, x + R.range(-0.6, 0.6) * a, z + R.range(-0.6, 0.6) * b, a * R.range(0.25, 0.55), b * R.range(0.25, 0.55), '0,0,255', 0.6, 0.3); });
  SOILS.forEach(([x, z, a, b, k]) => { blob(lay, x, z, a, b, '0,255,0', k, 0.6); for (let i = 0; i < 7; i += 1) { const t = R() * TAU; blob(lay, x + Math.sin(t) * a, z + Math.cos(t) * b, a * 0.3, b * 0.3, '0,255,0', k * 0.6, 0.2); } });
  blob(lay, POND.x, POND.z, POND.r + 2.4, POND.r + 2.4, '0,255,0', 1);
  blob(lay, LILY.x, LILY.z, 3.0, 3.0, '0,255,0', 0.9);
  [[4.6, 0.4], [3.4, 0.7]].forEach(([w, a]) => line(lay, CREEK, w, `rgba(0,255,0,${a})`));
  PATHS.forEach(([w, pts]) => { [[1.5, 0.3], [1.15, 0.45], [0.8, 0.7]].forEach(([k, a]) => line(lay, pts, w * k, `rgba(255,0,0,${a})`)); });
  // no grass grows under a bed, a blanket or a house
  things.forEach(({ k, x, z, rot, scale }) => {
    const mat = (EARTH.has(k.id) && '#00ff00') || (STONE.has(k.id) && '#ff0000');
    if (!mat || !inside(x, z, k.flat * scale)) return;
    lay.save();
    lay.translate(x, z);
    lay.rotate(-rot);
    lay.globalCompositeOperation = 'source-over';
    lay.fillStyle = mat;
    lay.fillRect((-k.dims[0] / 2) * scale, (-k.dims[2] / 2) * scale, k.dims[0] * scale, k.dims[2] * scale);
    lay.restore();
  });

  // ---- light and dark ----
  start(tint, '#808080');
  const clip = (x0, z0, x1, z1, f) => { tint.save(); tint.beginPath(); tint.rect(x0, z0, x1 - x0, z1 - z0); tint.clip(); f(); tint.restore(); };
  const stripes = (x0, z0, x1, z1, wide, turn, [light, dark]) => clip(x0, z0, x1, z1, () => {
    const r = Math.hypot(x1 - x0, z1 - z0) / 2;
    tint.translate((x0 + x1) / 2, (z0 + z1) / 2);
    tint.rotate(turn);
    for (let i = 0; i * wide < r * 2; i += 1) { tint.fillStyle = i % 2 ? light : dark; tint.fillRect(-r + i * wide, -r, wide, r * 2); }
  });
  // patches in the grass, of all sizes: nowhere looks like the next place
  for (let i = 0; i < (fine ? 90 : 260); i += 1) blob(tint, R.range(-0.5, 0.5) * span, R.range(-0.5, 0.5) * span, R.range(0.02, 0.09) * span, R.range(0.02, 0.09) * span, R.pick(['152,158,96', '100,120,92', '112,140,120', '160,150,100', '96,108,100']), R.range(0.12, 0.4), 0.2);
  // mown lawns
  const bend = R.pick([0.5, -0.5, 0, 0.9]);
  stripes(-13.3, -6.6, 13.3, 12.3, 0.95, bend, ['rgba(158,164,128,0.42)', 'rgba(98,108,96,0.42)']);
  stripes(-5.4, -12.3, 13.2, -7.6, 0.8, Math.PI / 2, ['rgba(156,162,126,0.4)', 'rgba(100,110,98,0.4)']);
  if (!fine) {
    [0, 1, 2].forEach((i) => { for (let z = ORCHARD.north; z < ORCHARD.south; z += 1.5) line(tint, [[terraceEdge(i, z) + 1.4, z], [terraceEdge(i, z + 1.5) + 1.4, z + 1.5]], 1.6, 'rgba(162,166,120,0.4)'); });
    [0, 1, 2].forEach((i) => { for (let z = ORCHARD.north; z < ORCHARD.south; z += 1.5) line(tint, [[terraceEdge(i, z) + 6, z], [terraceEdge(i, z + 1.5) + 6, z + 1.5]], 1.4, 'rgba(94,108,92,0.4)'); });
    for (let z = 25.6; z < 45.6; z += 0.9) line(tint, [[28, z], [40, z + 0.25], [53, z]], 0.4, 'rgba(70,58,48,0.5)'); // furrows
    [[-1, 1], [2.4, 1]].forEach(([d]) => line(tint, [[-20 + d, -36], [-6, -33 + d * 0.5], [6 + d, -35], [18, -32 + d * 0.6]], 0.35, 'rgba(80,66,54,0.55)')); // wheel tracks
    [-0.75, 0.75].forEach((d) => line(tint, PATHS[9][1].map(([x, z]) => [x, z + d]), 0.45, 'rgba(92,80,68,0.5)'));
    specks(700, 0, -36, 17, 8, ['#d9b861', '#e5cd83', '#b9964a'], 0.24, 0.6); // straw
    specks(300, 24, -17, 9, 8, ['#d9b861', '#8a6f50', '#e5cd83'], 0.2, 0.6);
    specks(380, 40, 35.5, 13, 11, ['#c9b05a', '#a8914a'], 0.26, 0.55);
    specks(260, 0, -52, 9, 4, ['#d9b861', '#e5cd83'], 0.24, 0.7);
  } else {
    specks(420, 9.2, 0, 2.8, 6.2, ['#5a4632', '#a78a62', '#93a35a'], 0.07, 0.6);
    specks(900, 0, 3, 13, 10, ['#f4f1dc', '#e9e0a0', '#a9c46a', '#a9c46a'], 0.05, 0.75); // clover in the lawn
    specks(300, 3.5, -10, 9, 2.2, ['#f3b7c4', '#f4f1dc', '#a9c46a'], 0.06, 0.8);
  }
  feet();
  return out;
}

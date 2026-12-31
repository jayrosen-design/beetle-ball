// The ground of Level 3: dry grass and red earth inside the painted sky, lawns and paving outside.
import {
  GULLY, HOLE, KOPJE, LAGOON, PAVED, STREAM, TOWER, TRACKS, WALL,
} from './plains.js';
import { winding } from './land.js';
import { brushes } from './paint.js';
import { TAU } from './util.js';

const curl = (s) => Array.from({ length: 40 }, (_, i) => { const p = winding(s, i / 39); return [p.x, p.z]; });

/** As in paint.js. */
export default function paint(span, size, side, things, seed) {
  const {
    lay, tint, R, fine, start, blob, line, specks, feet, out,
  } = brushes(span, size, side, things, seed);

  // ---- materials ----
  start(lay, '#000');
  lay.globalCompositeOperation = 'lighter';
  blob(lay, 0, 0, WALL.r, WALL.r, '0,0,255', 0.5, 0.98); // dry grass everywhere, taller in patches
  for (let i = 0; i < 46; i += 1) { const [a, r] = [R() * TAU, Math.sqrt(R.range(0.02, 1)) * 31]; blob(lay, Math.sin(a) * r, Math.cos(a) * r, R.range(1.5, 5), R.range(1.5, 5), '0,0,255', R.range(0.2, 0.45), 0.3); }
  const earth = (x, z, r, k) => { blob(lay, x, z, r, r, '0,255,0', k, 0.55); for (let i = 0; i < 6; i += 1) { const t = R() * TAU; blob(lay, x + Math.sin(t) * r, z + Math.cos(t) * r, r * 0.34, r * 0.34, '0,255,0', k * 0.6, 0.2); } };
  TRACKS.forEach(([w, pts]) => { [[1.6, 0.25], [1.1, 0.35], [0.7, 0.4]].forEach(([k, a]) => line(lay, pts, w * k, `rgba(0,255,0,${a})`)); });
  earth(0.4, 0.8, 2.6, 0.55);
  earth(TOWER.x, TOWER.z, 3.8, 1);
  earth(HOLE.x, HOLE.z, HOLE.r + 3.4, 1);
  earth(10.6, 15.4, 4.6, 0.62);
  earth(KOPJE.x, KOPJE.z, 7, 0.45);
  for (let i = 0; i < 9; i += 1) { const a = R() * TAU; const r = R.range(12, 29); earth(Math.sin(a) * r, Math.cos(a) * r, R.range(0.8, 2), 0.6); }
  [[5, 0.4], [3.4, 0.7]].forEach(([w, a]) => line(lay, STREAM, w, `rgba(0,255,0,${a})`));
  line(lay, GULLY, 1.5, 'rgba(0,255,0,0.9)');
  if (!fine) {
    blob(lay, LAGOON.x, LAGOON.z, LAGOON.r + 2.2, LAGOON.r + 2.2, '0,255,0', 1);
    // behind the scenery nobody mows: bare earth, and the sleepers of the railway
    lay.strokeStyle = 'rgba(0,255,0,0.8)';
    [[37.6, 6], [41.4, 2]].forEach(([r, w]) => { lay.lineWidth = w; lay.beginPath(); lay.arc(0, 0, r, 0, TAU); lay.stroke(); });
    PAVED.forEach(([w, pts]) => line(lay, pts, w, 'rgba(255,0,0,0.8)'));
    lay.fillStyle = 'rgba(255,0,0,0.8)';
    lay.fillRect(-13.5, 47, 27, 20); // the square
    [[-61, 0, 5.6], [-60, 11.5, 4.8], [-60, -11.5, 5.4], [40.3, -40.3, 8.4]].forEach(([x, z, r]) => { lay.beginPath(); lay.arc(x, z, r, 0, TAU); lay.fill(); });
  }

  // ---- light and dark ----
  start(tint, '#808080');
  for (let i = 0; i < (fine ? 90 : 260); i += 1) blob(tint, R.range(-0.5, 0.5) * span, R.range(-0.5, 0.5) * span, R.range(0.02, 0.09) * span, R.range(0.02, 0.09) * span, R.pick(['160,140,104', '104,108,92', '150,120,100', '168,152,112', '100,100,96']), R.range(0.12, 0.36), 0.2);
  blob(tint, KOPJE.x, KOPJE.z, KOPJE.r + 2.4, KOPJE.r + 2.4, '150,132,122', 0.75, 0.8); // granite
  line(tint, curl(KOPJE), KOPJE.wide * 1.7, 'rgba(176,150,122,0.7)');
  blob(tint, TOWER.x, TOWER.z, TOWER.r + 1.2, TOWER.r + 1.2, '186,112,78', 0.9, 0.85); // what termites build with
  line(tint, curl(TOWER), TOWER.wide * 1.6, 'rgba(206,146,104,0.8)');
  specks(fine ? 700 : 300, 0, 0, 20, 20, ['#d9b861', '#8a6f50', '#e5cd83', '#b9764a'], fine ? 0.07 : 0.2, 0.6);
  specks(fine ? 200 : 60, 0.4, 0.8, 2.4, 2.4, ['#5a4632', '#6b4d30'], 0.08, 0.8);
  if (!fine) {
    const [light, dark] = ['rgba(158,166,128,0.42)', 'rgba(94,108,92,0.42)'];
    for (let r = 47; r < 74; r += 2) { tint.strokeStyle = (r - 47) % 4 ? light : dark; tint.lineWidth = 2; tint.beginPath(); tint.arc(0, 0, r, 0, TAU); tint.stroke(); } // mown in rings
    specks(420, 0, 58, 12, 12, ['#e2543f', '#f3b52c', '#8fd6e8', '#fff3d0'], 0.2, 0.7); // confetti
    specks(420, -61, 0, 11, 16, ['#e2543f', '#f3b52c', '#8fd6e8', '#fff3d0'], 0.2, 0.7);
  }
  feet();
  return out;
}

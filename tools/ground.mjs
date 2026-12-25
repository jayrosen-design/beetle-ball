// node ground.mjs - paints the seamless ground pictures -> ../game/data/{grass,soil,gravel,rock}.webp
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const { chromium } = createRequire(import.meta.url)('playwright');
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '../game/data');
const browser = await chromium.launch();
const page = await browser.newPage();
const pics = await page.evaluate(() => {
  const W = 512;
  let seed = 11;
  const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const make = (base, f) => {
    const c = document.createElement('canvas'); c.width = W; c.height = W;
    const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, W, W); g.lineCap = 'round';
    const wrap = (x, y, r, d) => { [-W, 0, W].forEach((i) => [-W, 0, W].forEach((j) => { if (x + i > -r && x + i < W + r && y + j > -r && y + j < W + r) { g.save(); g.translate(x + i, y + j); d(g); g.restore(); } })); };
    f(g, wrap);
    return c.toDataURL('image/png').split(',')[1];
  };
  const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
  const soft = (wrap, n, r, col) => { for (let i = 0; i < n; i += 1) { const q = r * (0.6 + R() * 0.8); const c = col(); wrap(R() * W, R() * W, q, (g) => { const k = g.createRadialGradient(0, 0, 0, 0, 0, q); k.addColorStop(0, c); k.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); g.fillStyle = k; g.fillRect(-q, -q, q * 2, q * 2); }); } };
  return {
    grass: make('#57803a', (g, wrap) => {
      soft(wrap, 60, 90, () => hsl(80 + R() * 40, 45, 28 + R() * 20, 0.35));
      for (let i = 0; i < 5200; i += 1) {
        const k = i / 5200; const a = R() * 6.283; const l = 9 + R() * 20; const b = (R() - 0.5) * 9;
        wrap(R() * W, R() * W, 32, (q) => { q.rotate(a); q.strokeStyle = hsl(74 + R() * 34, 44 + R() * 22, 17 + k * 27 + R() * 9, 0.9); q.lineWidth = 1.4 + R() * 1.9; q.beginPath(); q.moveTo(0, 0); q.quadraticCurveTo(l / 2, b, l, b * 0.4); q.stroke(); });
      }
      for (let i = 0; i < 26; i += 1) wrap(R() * W, R() * W, 12, (q) => { q.fillStyle = hsl(100, 45, 45, 0.9); [0, 2.1, 4.2].forEach((t) => { q.beginPath(); q.ellipse(Math.cos(t) * 4, Math.sin(t) * 4, 4, 3.2, t, 0, 7); q.fill(); }); });
    }),
    soil: make('#6d4c34', (g, wrap) => {
      soft(wrap, 60, 80, () => hsl(24 + R() * 10, 36, 20 + R() * 20, 0.4));
      for (let i = 0; i < 900; i += 1) { const r = 2 + R() ** 2 * 11; const l = 19 + R() * 17; wrap(R() * W, R() * W, 16, (q) => { q.rotate(R() * 6); q.fillStyle = hsl(24, 40, l * 0.55, 0.7); q.beginPath(); q.ellipse(1, 1.6, r, r * 0.8, 0, 0, 7); q.fill(); q.fillStyle = hsl(24 + R() * 8, 34, l + 5, 0.9); q.beginPath(); q.ellipse(0, 0, r * 0.92, r * 0.7, 0, 0, 7); q.fill(); }); }
      for (let i = 0; i < 260; i += 1) wrap(R() * W, R() * W, 20, (q) => { q.rotate(R() * 6.3); q.strokeStyle = hsl(36, 45, 40 + R() * 25, 0.75); q.lineWidth = 1 + R(); q.beginPath(); q.moveTo(0, 0); q.lineTo(5 + R() * 12, R() * 3); q.stroke(); });
      for (let i = 0; i < 90; i += 1) wrap(R() * W, R() * W, 8, (q) => { q.fillStyle = hsl(32, 14, 50 + R() * 22, 0.9); q.beginPath(); q.ellipse(0, 0, 1.5 + R() * 3, 1.2 + R() * 2, R() * 3, 0, 7); q.fill(); });
    }),
    gravel: make('#a08a6c', (g, wrap) => {
      soft(wrap, 50, 80, () => hsl(34, 26, 40 + R() * 22, 0.35));
      for (let i = 0; i < 1500; i += 1) { const r = 3 + R() ** 2 * 12; const l = 50 + R() * 26; const t = R() * 6; wrap(R() * W, R() * W, 18, (q) => { q.rotate(t); q.fillStyle = hsl(30, 24, 27, 0.6); q.beginPath(); q.ellipse(1, 2, r, r * 0.76, 0, 0, 7); q.fill(); q.fillStyle = hsl(28 + R() * 14, 10 + R() * 18, l, 1); q.beginPath(); q.ellipse(0, 0, r * 0.94, r * 0.7, 0, 0, 7); q.fill(); q.fillStyle = hsl(40, 20, l + 13, 0.55); q.beginPath(); q.ellipse(-r * 0.2, -r * 0.22, r * 0.5, r * 0.28, 0, 0, 7); q.fill(); }); }
    }),
    rock: make('#8c8781', (g, wrap) => { // grey: each place underground gives it its own colours
      soft(wrap, 70, 90, () => hsl(30, 5, 36 + R() * 32, 0.4));
      for (let i = 0; i < 620; i += 1) { // broken faces, light on their upper left
        const r = 6 + R() ** 2 * 40; const n = 4 + Math.floor(R() * 3); const l = 42 + R() * 22; const a0 = R() * 6.28;
        const pts = Array.from({ length: n }, (_, k) => { const a = a0 + ((k + R() * 0.6) / n) * 6.283; const q = r * (0.6 + R() * 0.5); return [Math.cos(a) * q, Math.sin(a) * q * 0.7]; });
        wrap(R() * W, R() * W, r * 1.3, (q) => { const face = (dx, dy, c) => { q.fillStyle = c; q.beginPath(); pts.forEach(([x, y], k) => (k ? q.lineTo(x + dx, y + dy) : q.moveTo(x + dx, y + dy))); q.closePath(); q.fill(); }; face(1.6, 2, hsl(28, 8, 22, 0.55)); face(-1, -1.2, hsl(40, 8, l + 20, 0.6)); face(0, 0, hsl(32, 6, l, 0.92)); });
      }
      for (let i = 0; i < 46; i += 1) { // cracks
        const long = 5 + Math.floor(R() * 7); let a = R() * 6.28; const pts = [[0, 0]];
        for (let k = 0; k < long; k += 1) { a += (R() - 0.5) * 1.5; const [x, y] = pts.at(-1); pts.push([x + Math.cos(a) * (8 + R() * 16), y + Math.sin(a) * (8 + R() * 16)]); }
        const w = 0.8 + R() * 1.8;
        wrap(R() * W, R() * W, 200, (q) => { [[1, 1, hsl(40, 10, 72, 0.4)], [0, 0, hsl(25, 12, 15, 0.8)]].forEach(([dx, dy, c]) => { q.strokeStyle = c; q.lineWidth = w; q.beginPath(); pts.forEach(([x, y], k) => (k ? q.lineTo(x + dx, y + dy) : q.moveTo(x + dx, y + dy))); q.stroke(); }); });
      }
      for (let i = 0; i < 1500; i += 1) wrap(R() * W, R() * W, 5, (q) => { q.fillStyle = hsl(34, 8, 26 + R() * 50, 0.5); q.beginPath(); q.ellipse(0, 0, 0.6 + R() * 1.7, 0.6 + R() * 1.2, R() * 3, 0, 7); q.fill(); });
    }),
  };
});
await browser.close();
await Promise.all(Object.entries(pics).map(([k, v]) => sharp(Buffer.from(v, 'base64')).webp({ quality: 82 }).toFile(path.join(out, `${k}.webp`))));
await sharp({ create: { width: 2048, height: 512, channels: 3, background: '#000' } }).composite(Object.values(pics).map((v, i) => ({ input: Buffer.from(v, 'base64'), left: i * 512, top: 0 }))).jpeg({ quality: 80 }).toFile(path.join(out, '../../tools/out/ground.jpg'));

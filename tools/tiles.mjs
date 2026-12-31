// node tiles.mjs - draws the surface tiles (wood, straw, stone...) and the printed pictures (signs, labels) -> out/tiles/<name>.png
// Surfaces are grey and multiply the colour of the model; pictures carry their own colours.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, 'out', 'tiles');
mkdirSync(out, { recursive: true });
const font = readFileSync(path.join(here, '../node_modules/@fontsource/bagel-fat-one/files/bagel-fat-one-latin-400-normal.woff2')).toString('base64');

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(`<style>@font-face{font-family:Fat;src:url(data:font/woff2;base64,${font})}</style><p style="font-family:Fat">x</p>`);
await page.evaluate(() => document.fonts.ready);
const files = await page.evaluate(() => {
  const res = {};
  let seed = 7;
  const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const grey = (v, a = 1) => `rgba(${Math.round(v * 255)},${Math.round(v * 255)},${Math.round(v * 255)},${a})`;
  const draw = (name, w, h, f, base = 0.88) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = typeof base === 'string' ? base : grey(base);
    g.fillRect(0, 0, w, h);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    seed = 7;
    f(g, w, h);
    res[name] = c.toDataURL('image/png').split(',')[1];
  };
  // smooth value noise laid over what is there
  const grain = (g, w, h, sx, sy, k, oct = 3) => {
    const d = g.getImageData(0, 0, w, h);
    const n = new Float32Array(w * h);
    let amp = 1;
    let sum = 0;
    for (let o = 0; o < oct; o += 1) {
      const [cx, cy] = [Math.max(2, Math.round(sx * 2 ** o)), Math.max(2, Math.round(sy * 2 ** o))];
      const v = Array.from({ length: (cx + 1) * (cy + 1) }, R);
      for (let y = 0; y < h; y += 1) {
        const fy = (y / h) * cy; const j = Math.floor(fy); const ty = (fy - j) ** 2 * (3 - 2 * (fy - j));
        for (let x = 0; x < w; x += 1) {
          const fx = (x / w) * cx; const i = Math.floor(fx); const tx = (fx - i) ** 2 * (3 - 2 * (fx - i));
          const a = v[j * (cx + 1) + i] * (1 - tx) + v[j * (cx + 1) + i + 1] * tx;
          const b = v[(j + 1) * (cx + 1) + i] * (1 - tx) + v[(j + 1) * (cx + 1) + i + 1] * tx;
          n[y * w + x] += (a * (1 - ty) + b * ty - 0.5) * amp;
        }
      }
      sum += amp; amp *= 0.55;
    }
    for (let i = 0; i < w * h; i += 1) for (let q = 0; q < 3; q += 1) d.data[i * 4 + q] *= 1 + (n[i] / sum) * 2 * k;
    g.putImageData(d, 0, 0);
  };
  const line = (g, pts, width, style) => { g.strokeStyle = style; g.lineWidth = width; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  const many = (n, f) => { for (let i = 0; i < n; i += 1) f(i); };

  draw('plain', 16, 16, () => {}, 1);
  draw('wood', 256, 256, (g, w, h) => {
    grain(g, w, h, 3, 34, 0.17);
    many(34, () => { const y = R() * h; const a = 2 + R() * 5; line(g, Array.from({ length: 17 }, (_, i) => [i * 16, y + Math.sin(i * 0.5 + y) * a]), 0.8 + R() * 1.4, grey(0.45, 0.28)); });
    many(3, () => { const [x, y] = [R() * w, R() * h]; many(5, (i) => { g.strokeStyle = grey(0.4, 0.3); g.lineWidth = 1.4; g.beginPath(); g.ellipse(x, y, 5 + i * 5, 2 + i * 2.4, 0, 0, 7); g.stroke(); }); });
  });
  draw('planks', 256, 256, (g, w, h) => {
    many(8, (i) => { g.fillStyle = grey(0.78 + R() * 0.18); g.fillRect(i * 32, 0, 32, h); });
    grain(g, w, h, 40, 3, 0.16);
    many(8, (i) => { line(g, [[i * 32, 0], [i * 32, h]], 3.2, grey(0.25, 0.8)); line(g, [[i * 32 + 3, 0], [i * 32 + 3, h]], 1.2, grey(1, 0.35)); [14, 242].forEach((y) => { g.fillStyle = grey(0.3, 0.6); g.beginPath(); g.arc(i * 32 + 16, y, 1.6, 0, 7); g.fill(); }); });
  });
  draw('bark', 256, 256, (g, w, h) => {
    grain(g, w, h, 4, 26, 0.35);
    many(90, () => { const y = R() * h; const x = R() * w; const l = 20 + R() * 60; line(g, Array.from({ length: 6 }, (_, i) => [x + (i * l) / 5, y + (R() - 0.5) * 9]), 1.5 + R() * 3, grey(0.3, 0.42)); });
  });
  draw('stone', 256, 256, (g, w, h) => { grain(g, w, h, 7, 7, 0.24, 5); many(260, () => { g.fillStyle = grey(R() > 0.5 ? 1 : 0.45, 0.32); g.beginPath(); g.arc(R() * w, R() * h, 0.6 + R() * 1.5, 0, 7); g.fill(); }); });
  draw('cobble', 256, 256, (g, w, h) => {
    many(8, (r) => { let x = r % 2 ? -18 : 0; while (x < w) { const l = 26 + R() * 26; g.fillStyle = grey(0.74 + R() * 0.24); g.beginPath(); g.roundRect(x + 2, r * 32 + 2, l - 4, 28, 9); g.fill(); g.strokeStyle = grey(1, 0.28); g.lineWidth = 2; g.beginPath(); g.moveTo(x + 9, r * 32 + 4); g.lineTo(x + l - 9, r * 32 + 4); g.stroke(); x += l; } });
    grain(g, w, h, 12, 12, 0.16);
  }, 0.36);
  draw('straw', 256, 256, (g, w, h) => { many(1500, () => { const x = R() * w; const y = R() * h; const a = (R() - 0.5) * 0.9; const l = 10 + R() * 30; line(g, [[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]], 1 + R() * 1.6, grey(0.5 + R() * 0.5, 0.75)); }); }, 0.6);
  draw('cloth', 128, 128, (g, w, h) => { many(32, (i) => { line(g, [[0, i * 4], [w, i * 4]], 1.4, grey(0.72, 0.45)); line(g, [[i * 4, 0], [i * 4, h]], 1.4, grey(0.76, 0.4)); }); grain(g, w, h, 5, 5, 0.09); }, 0.94);
  draw('gingham', 128, 128, (g, w) => { const n = 8; const s = w / n; many(n, (i) => { if (i % 2) { g.fillStyle = 'rgba(204,38,44,.55)'; g.fillRect(i * s, 0, s, w); g.fillRect(0, i * s, w, s); } }); grain(g, w, w, 40, 40, 0.05, 1); }, '#fffaf2');
  draw('weave', 256, 256, (g, w) => { const s = 16; many(16, (i) => many(16, (j) => { const f = (i + j) % 2; const v = 0.72 + R() * 0.2; g.fillStyle = grey(v); g.beginPath(); if (f) g.roundRect(i * s - 3, j * s + 1.5, s + 6, s - 3, 5); else g.roundRect(i * s + 1.5, j * s - 3, s - 3, s + 6, 5); g.fill(); g.strokeStyle = grey(1, 0.35); g.lineWidth = 1.5; g.beginPath(); if (f) { g.moveTo(i * s, j * s + 4); g.lineTo(i * s + s, j * s + 4); } else { g.moveTo(i * s + 4, j * s); g.lineTo(i * s + 4, j * s + s); } g.stroke(); })); grain(g, w, w, 30, 30, 0.1); }, 0.36);
  draw('leaf', 128, 128, (g, w, h) => { grain(g, w, h, 5, 5, 0.1); many(10, (i) => [1, -1].forEach((s) => line(g, [[i * 14, h / 2], [i * 14 + 26, h / 2 + s * h * 0.5]], 1.5, grey(1, 0.4)))); line(g, [[0, h / 2], [w, h / 2]], 3.4, grey(1, 0.75)); line(g, [[0, h / 2 + 3], [w, h / 2 + 3]], 1.4, grey(0.5, 0.4)); }, 0.82);
  draw('fern', 128, 128, (g, w, h) => { many(18, (i) => [1, -1].forEach((s) => { g.fillStyle = grey(0.86 + R() * 0.14); g.beginPath(); g.ellipse(i * 7.4 + 8, h / 2 + s * 30, 3.1, 32, -s * 0.35, 0, 7); g.fill(); })); line(g, [[0, h / 2], [w, h / 2]], 4, grey(1)); }, 0.5);
  draw('canopy', 256, 256, (g, w, h) => { many(950, (i) => { const k = i / 950; const [x, y, a, l] = [R() * w, R() * h, R() * 6.3, 9 + R() * 8]; [-w, 0, w].forEach((ox) => { g.save(); g.translate(x + ox, y); g.rotate(a); g.fillStyle = grey(0.5 + k * 0.42 + R() * 0.1); g.beginPath(); g.ellipse(0, 0, l, l * 0.42, 0, 0, 7); g.fill(); g.strokeStyle = grey(1, 0.22); g.lineWidth = 1; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore(); }); }); }, 0.4);
  draw('metal', 128, 128, (g, w, h) => { grain(g, w, h, 2, 60, 0.07); grain(g, w, h, 4, 4, 0.06); many(14, () => { const [x, y] = [R() * w, R() * h]; line(g, [[x, y], [x + 14 * R(), y + (R() - 0.5) * 8]], 0.7, grey(1, 0.5)); }); }, 0.92);
  draw('corrugated', 128, 128, (g, w, h) => { many(w, (x) => { g.fillStyle = grey(0.84 + 0.14 * Math.sin((x / 8) * Math.PI)); g.fillRect(x, 0, 1, h); }); grain(g, w, h, 14, 3, 0.1); });
  draw('paper', 128, 128, (g, w, h) => { many(32, (i) => line(g, [[0, i * 4 + 2], [w, i * 4 + 2]], 0.8, grey(0.7, 0.4))); grain(g, w, h, 6, 6, 0.04); }, 0.97);
  draw('shingles', 256, 256, (g, w) => { many(9, (r) => { const y = (8 - r) * 32 - 6; many(9, (i) => { const x = i * 32 + (r % 2 ? -16 : 0); g.fillStyle = grey(0.66 + R() * 0.3); g.beginPath(); g.roundRect(x + 1, y - 8, 30, 44, 5); g.fill(); g.strokeStyle = grey(0.2, 0.55); g.lineWidth = 2; g.stroke(); }); }); grain(g, w, w, 24, 24, 0.13); }, 0.4);
  draw('soil', 128, 128, (g, w, h) => { grain(g, w, h, 9, 9, 0.45, 4); many(170, () => { g.fillStyle = grey(R() > 0.4 ? 0.4 : 1, 0.45); g.beginPath(); g.arc(R() * w, R() * h, 1 + R() * 3, 0, 7); g.fill(); }); }, 0.75);
  draw('rope', 128, 128, (g, w, h) => { for (let i = -20; i < 40; i += 1) line(g, [[i * 7, 0], [i * 7 + 60, h]], 4.6, grey(0.72 + R() * 0.28)); grain(g, w, h, 40, 40, 0.1); }, 0.42);
  draw('seeds', 128, 128, (g) => { many(8, (j) => many(9, (i) => { const x = i * 15 + (j % 2 ? 7 : 0); const y = j * 16 + 8; g.fillStyle = grey(0.55); g.beginPath(); g.ellipse(x, y + 1, 4, 5.4, 0, 0, 7); g.fill(); g.fillStyle = '#ffe9a0'; g.beginPath(); g.ellipse(x, y, 2.4, 3.8, 0, 0, 7); g.fill(); })); }, 0.95);
  draw('dimples', 128, 128, (g) => { many(12, (j) => many(13, (i) => { const x = i * 10.6 + (j % 2 ? 5 : 0); const y = j * 10.6 + 5; const q = g.createRadialGradient(x, y + 1.4, 0.5, x, y, 4.6); q.addColorStop(0, grey(0.9)); q.addColorStop(0.75, grey(0.74)); q.addColorStop(1, grey(0.95)); g.fillStyle = q; g.beginPath(); g.arc(x, y, 4.4, 0, 7); g.fill(); })); }, 0.95);
  draw('tread', 128, 128, (g, w, h) => { many(16, (i) => { line(g, [[i * 8, 0], [i * 8 + 5, h * 0.4]], 3, grey(0.35)); line(g, [[i * 8 + 5, h * 0.6], [i * 8, h]], 3, grey(0.35)); }); });
  draw('corn', 128, 128, (g) => { many(16, (j) => many(14, (i) => { const [x, y] = [i * 9.15, j * 8]; g.fillStyle = grey(0.82 + R() * 0.18); g.beginPath(); g.roundRect(x + 0.7, y + 0.7, 7.8, 6.8, 3); g.fill(); g.fillStyle = grey(1, 0.6); g.beginPath(); g.arc(x + 3.4, y + 2.8, 1.2, 0, 7); g.fill(); })); }, 0.5);
  draw('lattice', 128, 256, (g, w, h) => { many(5, (i) => line(g, [[i * 32, 0], [i * 32, h]], 5, grey(0.72))); many(17, (i) => line(g, [[0, i * 16], [w, i * 16]], 4, grey(0.72))); grain(g, w, h, 10, 20, 0.06); }, 0.98);
  draw('panes', 256, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#ffffff'); q.addColorStop(0.45, '#c4dfdd'); q.addColorStop(0.5, '#f4ffff'); q.addColorStop(0.62, '#b8d6d4'); q.addColorStop(1, '#dff3f1'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(46,110,58,.30)'; many(40, () => { g.beginPath(); g.ellipse(R() * w, h - R() * h * 0.5, 6 + R() * 16, 5 + R() * 9, R() * 3, 0, 7); g.fill(); }); many(5, (i) => { line(g, [[i * 64, 0], [i * 64, h]], 7, '#fbfaf4'); line(g, [[0, i * 64], [w, i * 64]], 7, '#fbfaf4'); }); });
  draw('window', 128, 128, (g, w, h) => { const q = g.createLinearGradient(0, 0, w, h); q.addColorStop(0, '#5f8fae'); q.addColorStop(0.4, '#2c4a61'); q.addColorStop(0.45, '#7faac4'); q.addColorStop(0.58, '#2b4457'); q.addColorStop(1, '#3c6079'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,214,140,.35)'; g.fillRect(0, h * 0.62, w, h * 0.38); g.strokeStyle = '#f7f3e6'; g.lineWidth = 15; g.strokeRect(5, 5, w - 10, h - 10); line(g, [[64, 0], [64, h]], 7, '#f7f3e6'); line(g, [[0, 60], [w, 60]], 7, '#f7f3e6'); });
  draw('grille', 64, 64, (g, w, h) => { many(8, (i) => { g.fillStyle = '#1d1f21'; g.beginPath(); g.roundRect(6, 5 + i * 7, w - 12, 4, 2); g.fill(); }); }, 0.95);
  const text = (g, s, x, y, size, fill, stroke, sw = 0) => { g.font = `${size}px Fat`; g.textAlign = 'center'; g.textBaseline = 'middle'; if (stroke) { g.strokeStyle = stroke; g.lineWidth = sw; g.strokeText(s, x, y); } g.fillStyle = fill; g.fillText(s, x, y); };
  const flower = (g, x, y, r, c, m, n = 8) => { many(n, (i) => { g.save(); g.translate(x, y); g.rotate((i / n) * 6.283); g.fillStyle = c; g.beginPath(); g.ellipse(0, -r * 0.62, r * 0.3, r * 0.42, 0, 0, 7); g.fill(); g.restore(); }); g.fillStyle = m; g.beginPath(); g.arc(x, y, r * 0.32, 0, 7); g.fill(); };
  draw('awning', 256, 128, (g, w, h) => { many(8, (i) => { g.fillStyle = i % 2 ? '#fff8ea' : '#e2543f'; g.fillRect(i * 32, 0, 32, h); }); grain(g, w, h, 40, 20, 0.05); });
  draw('soda', 256, 256, (g, w, h) => { g.fillStyle = '#ffb21f'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff7a1a'; g.beginPath(); g.moveTo(0, 170); g.bezierCurveTo(70, 110, 170, 235, w, 170); g.lineTo(w, 0); g.lineTo(0, 0); g.fill(); [0, 128].forEach((x) => { g.save(); g.translate(x + 64, 132); g.rotate(-0.12); text(g, 'FIZZ', 0, 0, 50, '#fffdf2', '#8a2c08', 9); g.restore(); many(7, (i) => { g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.arc(x + 14 + i * 16, 40 + ((i * 37) % 40), 2 + (i % 3) * 1.8, 0, 7); g.fill(); }); }); });
  draw('jam', 256, 128, (g, w, h) => { g.fillStyle = '#a5122c'; g.fillRect(0, 0, w, h); many(60, () => { g.fillStyle = 'rgba(255,90,90,.35)'; g.beginPath(); g.arc(R() * w, R() * h, 2 + R() * 5, 0, 7); g.fill(); }); [64, 192].forEach((x) => { g.save(); g.translate(x, 58); g.fillStyle = '#fff6e0'; g.beginPath(); g.roundRect(-42, -30, 84, 60, 14); g.fill(); text(g, 'JAM', 0, 2, 31, '#a5122c'); g.restore(); }); });
  draw('packet', 192, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#8fd7ef'); q.addColorStop(1, '#e8f7e0'); g.fillStyle = q; g.fillRect(0, 0, w, h); line(g, [[96, 170], [96, 256]], 9, '#4d9a3c'); flower(g, 96, 140, 66, '#ffc21f', '#6a3b16', 13); g.fillStyle = '#fff8ea'; g.fillRect(0, 34, w, 48); text(g, 'SEEDS', 96, 60, 40, '#d2453a'); });
  draw('label', 192, 128, (g, w) => { text(g, 'CARROTS', w / 2, 44, 33, '#4d7f35'); g.save(); g.translate(96, 88); g.rotate(-0.15); g.fillStyle = '#f0782a'; g.beginPath(); g.moveTo(-44, 0); g.quadraticCurveTo(10, -26, 34, -10); g.quadraticCurveTo(40, 6, 28, 12); g.quadraticCurveTo(0, 16, -44, 0); g.fill(); [-0.5, 0, 0.5].forEach((a) => line(g, [[36, 0], [62, a * 30]], 5, '#5aa63f')); g.restore(); }, '#fffaf0');
  draw('book', 192, 256, (g, w, h) => { g.fillStyle = '#23705c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f0c860'; g.lineWidth = 5; g.strokeRect(12, 12, w - 24, h - 24); text(g, 'BUGS', w / 2, 58, 42, '#f7dc8c'); g.fillStyle = '#f0c860'; g.beginPath(); g.ellipse(96, 158, 34, 46, 0, 0, 7); g.fill(); line(g, [[96, 116], [96, 204]], 4, '#23705c'); g.beginPath(); g.arc(96, 104, 18, 0, 7); g.fill(); [-1, 1].forEach((s) => [130, 158, 186].forEach((y) => line(g, [[96 + s * 30, y], [96 + s * 58, y + (y - 158) * 0.5]], 6, '#f0c860'))); });
  draw('sack', 192, 128, (g, w) => { g.strokeStyle = '#a8342a'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, 112); text(g, 'CHICKEN', w / 2, 46, 34, '#a8342a'); text(g, 'FEED', w / 2, 88, 40, '#a8342a'); }, '#efe0c0');
  draw('eggs', 256, 144, (g, w, h) => { grain(g, w, h, 4, 30, 0.05); text(g, 'FRESH', w / 2, 40, 40, '#2e6f8f'); text(g, 'EGGS', 104, 98, 62, '#d2453a'); g.fillStyle = '#f3d3ad'; g.strokeStyle = '#b98455'; g.lineWidth = 4; g.beginPath(); g.ellipse(212, 98, 21, 28, 0.15, 0, 7); g.fill(); g.stroke(); }, '#fdf3da');
  draw('farmstand', 384, 96, (g, w, h) => { grain(g, w, h, 6, 20, 0.05); text(g, 'PETAL PATCH', w / 2, 36, 46, '#c23f30'); text(g, 'FARM STAND', w / 2, 74, 27, '#3a7a45'); }, '#fff5dc');
  [['size10', '10', 'cm'], ['size20', '20', 'cm'], ['size50', '50', 'cm'], ['size100', '1', 'm'], ['size150', '1.5', 'm']].forEach(([name, n, unit]) => draw(name, 128, 128, (g, w) => { const h = w / 2; g.fillStyle = '#fff3d6'; g.beginPath(); g.arc(h, h, 57, 0, 7); g.fill(); g.strokeStyle = '#43260f'; g.lineWidth = 5; g.beginPath(); g.arc(h, h, 53, 0, 7); g.stroke(); text(g, n, h, 56, n.length > 2 ? 50 : 60, '#43260f'); text(g, unit, h, 92, 24, '#1d7a43'); }, '#2f8a4d'));
  // ---- level 3: the savanna that is a theme park ----
  draw('zebra', 192, 192, (g, w, h) => { g.fillStyle = '#1d1715'; many(9, (i) => { const y = i * 22 - 6; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 12) g.lineTo(x, y + 7 * Math.sin(x * 0.05 + i) + 3 * Math.sin(x * 0.13)); for (let x = w; x >= 0; x -= 12) g.lineTo(x, y + 10 + 4 * Math.sin(x * 0.045 + i * 2) + 7 * Math.sin(x * 0.05 + i)); g.fill(); }); grain(g, w, h, 20, 20, 0.04, 1); }, '#f8f2e4');
  draw('kilim', 256, 160, (g, w, h) => {
    const C = ['#c23f30', '#f3b52c', '#1f5f7f', '#2b1c18', '#f7ead0'];
    many(8, (i) => { const y = i * 20; g.fillStyle = C[[0, 3, 1, 2, 2, 1, 3, 0][i]]; g.fillRect(0, y, w, 20); many(17, (j) => { g.fillStyle = C[[4, 1, 0, 4, 4, 0, 1, 4][i]]; g.beginPath(); const x = j * 16; g.moveTo(x - 8, y + 10); g.lineTo(x, y + 2); g.lineTo(x + 8, y + 10); g.lineTo(x, y + 18); g.fill(); }); });
    many(80, (i) => line(g, [[0, i * 2], [w, i * 2]], 0.6, 'rgba(0,0,0,.16)')); grain(g, w, h, 40, 30, 0.07, 1);
  });
  draw('sky', 512, 640, (g, w, h) => {
    const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#3f9ce0'); q.addColorStop(0.55, '#93d0f2'); q.addColorStop(0.86, '#fbe3b4'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    const puff = (x, y, r) => [-w, 0, w].forEach((o) => { [[0, 0, 1], [-0.95, 0.22, 0.68], [0.95, 0.2, 0.74], [-0.42, -0.42, 0.72], [0.5, -0.36, 0.66], [1.65, 0.36, 0.45], [-1.6, 0.4, 0.42]].forEach(([a, b, k]) => { g.fillStyle = 'rgba(196,222,240,.95)'; g.beginPath(); g.arc(x + o + a * r, y + b * r + r * 0.12, k * r, 0, 7); g.fill(); }); [[0, 0, 1], [-0.95, 0.22, 0.68], [0.95, 0.2, 0.74], [-0.42, -0.42, 0.72], [0.5, -0.36, 0.66], [1.65, 0.36, 0.45], [-1.6, 0.4, 0.42]].forEach(([a, b, k]) => { g.fillStyle = '#fffdf6'; g.beginPath(); g.arc(x + o + a * r, y + b * r - r * 0.06, k * r * 0.92, 0, 7); g.fill(); }); });
    puff(130, 190, 46); puff(400, 330, 34); puff(330, 90, 26);
    const hills = (y, a, c, f) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + a * Math.sin((x / w) * 6.2832 * f + y)); g.lineTo(w, h); g.fill(); };
    hills(530, 16, '#b9a4b4', 2); hills(560, 10, '#c99f6c', 3); hills(588, 5, '#dcae55', 2);
    [[70, 582, 40], [300, 590, 56], [450, 580, 32]].forEach(([x, y, r]) => { line(g, [[x, y], [x + r * 0.08, y - r * 0.7]], r * 0.09, '#4a3426'); line(g, [[x + r * 0.04, y - r * 0.4], [x - r * 0.4, y - r * 0.85]], r * 0.06, '#4a3426'); line(g, [[x + r * 0.05, y - r * 0.45], [x + r * 0.5, y - r * 0.88]], r * 0.06, '#4a3426'); g.fillStyle = '#6f7f3a'; g.beginPath(); g.ellipse(x, y - r * 0.98, r * 0.95, r * 0.2, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(x + r * 0.2, y - r * 1.12, r * 0.6, r * 0.16, 0, 0, 7); g.fill(); });
    many(900, () => { const [x, y] = [R() * w, R() * h]; const v = R() > 0.5 ? 255 : 90; line(g, [[x, y], [x + 14 + R() * 34, y + (R() - 0.5) * 5]], 1.4, `rgba(${v},${v},${v},.055)`); });
    line(g, [[1, 0], [1, h]], 2.5, 'rgba(40,60,80,.5)'); [40, 320, 600].forEach((y) => [10, w - 10].forEach((x) => { g.fillStyle = 'rgba(70,80,90,.75)'; g.beginPath(); g.arc(x, y, 3.4, 0, 7); g.fill(); }));
  });
  const beetle = (g, x, y, r) => { g.save(); g.translate(x, y); [-1, 1].forEach((k) => many(3, (i) => line(g, [[k * r * 0.5, (i - 0.7) * r * 0.42], [k * r * 1.05, (i - 1.0) * r * 0.55]], r * 0.13, '#1f5a34'))); g.fillStyle = '#35a852'; g.beginPath(); g.ellipse(0, r * 0.15, r * 0.72, r * 0.85, 0, 0, 7); g.fill(); g.fillStyle = '#5ccc66'; g.beginPath(); g.ellipse(0, -r * 0.6, r * 0.52, r * 0.36, 0, 0, 7); g.fill(); line(g, [[0, -r * 0.3], [0, r * 0.95]], r * 0.07, '#1f5a34'); [-1, 1].forEach((k) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(k * r * 0.24, -r * 0.7, r * 0.17, 0, 7); g.fill(); g.fillStyle = '#17120f'; g.beginPath(); g.arc(k * r * 0.24, -r * 0.73, r * 0.09, 0, 7); g.fill(); }); g.restore(); };
  draw('ticket', 192, 96, (g, w, h) => { g.fillStyle = '#e2543f'; g.fillRect(0, 0, w, 20); g.fillRect(0, h - 12, w, 12); text(g, 'BUG GARDENS', 78, 44, 18, '#2b3a55'); text(g, 'ADMIT ONE', 78, 66, 15, '#e2543f'); beetle(g, 164, 52, 17); many(12, (i) => { g.fillStyle = '#d9c9a0'; g.fillRect(140, i * 8, 1.6, 4); }); }, '#ffefc4');
  draw('parkmap', 256, 176, (g, w, h) => {
    const at = (a, r) => [w / 2 + Math.cos(a) * r * 1.35, h / 2 + 6 + Math.sin(a) * r];
    g.fillStyle = '#e9c98a'; g.beginPath(); g.ellipse(w / 2, h / 2 + 6, 96, 70, 0, 0, 7); g.fill(); g.fillStyle = '#dcae55'; g.beginPath(); g.ellipse(w / 2, h / 2 + 6, 46, 34, 0, 0, 7); g.fill(); g.strokeStyle = '#4aa8e0'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#58b6ea'; g.beginPath(); g.ellipse(168, 128, 24, 14, 0.3, 0, 7); g.fill();
    many(7, (i) => { const [x, y] = at(i * 0.9 + 0.4, 54); g.fillStyle = ['#e2543f', '#f3b52c', '#7a4fc0', '#2f9e8f', '#e2387a', '#1f6fb0', '#e2543f'][i]; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); text(g, String(i + 1), x, y + 1, 12, '#fff'); }); beetle(g, w / 2, h / 2 + 8, 15); text(g, 'BUG GARDENS', w / 2, 15, 20, '#c23f30'); [64, 128, 192].forEach((x) => line(g, [[x, 0], [x, h]], 1.4, 'rgba(0,0,0,.18)'));
  }, '#a9d47c');
  draw('popbox', 256, 128, (g, w, h) => { many(16, (i) => { g.fillStyle = i % 2 ? '#fff8ea' : '#d8322a'; g.fillRect(i * 16, 0, 16, h); }); many(4, (i) => { g.fillStyle = '#fff8ea'; g.beginPath(); g.ellipse(i * 64 + 32, 70, 25, 22, 0, 0, 7); g.fill(); text(g, 'POP', i * 64 + 32, 72, 21, '#d8322a'); }); });
  draw('staffonly', 160, 192, (g, w) => { g.strokeStyle = '#c23f30'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, 172); beetle(g, w / 2, 66, 32); text(g, 'STAFF', w / 2, 124, 36, '#c23f30'); text(g, 'ONLY', w / 2, 158, 36, '#c23f30'); }, '#fff8ea');
  draw('gatesign', 512, 128, (g, w, h) => { grain(g, w, h, 8, 20, 0.05); g.strokeStyle = '#f3b52c'; g.lineWidth = 9; g.strokeRect(8, 8, w - 16, h - 16); text(g, 'BUG GARDENS', w / 2, h / 2 + 4, 69, '#ffe9a8', '#143c22', 12); many(21, (i) => [8, h - 8].forEach((y) => { g.fillStyle = '#fff6cf'; g.beginPath(); g.arc(14 + i * 24.2, y, 5, 0, 7); g.fill(); })); }, '#2a7f45');
  const board = (name, s, bg, fg, size) => draw(name, 320, 80, (g, w, h) => { grain(g, w, h, 8, 12, 0.04); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12); text(g, s, w / 2, h / 2 + 3, size, fg); }, bg);
  board('gifts', 'GIFT SHOP', '#7a3f9a', '#ffe9a8', 50); board('snacks', 'SNACKS', '#f3b52c', '#a3182a', 54); board('tickets', 'TICKETS', '#c23f30', '#fff3d0', 54); board('exit', 'EXIT', '#1f6fb0', '#ffffff', 56);
  draw('tall', 128, 256, (g, w, h) => { many(12, (i) => { line(g, [[8, 16 + i * 20], [i % 2 ? 26 : 40, 16 + i * 20]], 4, '#2b3a55'); }); beetle(g, 82, 176, 38); g.fillStyle = '#e2543f'; g.beginPath(); g.moveTo(44, 96); g.lineTo(120, 82); g.lineTo(120, 110); g.fill(); text(g, 'THIS', 80, 28, 30, '#c23f30'); text(g, 'BIG', 80, 60, 38, '#c23f30'); }, '#fff3c8');
  draw('photo', 256, 256, (g, w, h) => {
    const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#ffb95c'); q.addColorStop(0.7, '#ffe6a0'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.fillStyle = '#fff4c8'; g.beginPath(); g.arc(200, 60, 30, 0, 7); g.fill(); g.fillStyle = '#c98a3a'; g.beginPath(); g.ellipse(w / 2, 262, 190, 62, 0, 0, 7); g.fill();
    g.fillStyle = '#6a4a24'; g.beginPath(); g.arc(182, 176, 58, 0, 7); g.fill(); g.strokeStyle = '#8f6a38'; g.lineWidth = 5; many(6, (i) => { g.beginPath(); g.arc(182, 176, 14 + i * 8, i, i + 2.2); g.stroke(); }); g.fillStyle = '#35a852'; g.beginPath(); g.ellipse(76, 176, 46, 60, 0.35, 0, 7); g.fill(); line(g, [[58, 128], [92, 226]], 5, '#1f5a34'); [[100, 150, 130, 140], [108, 176, 134, 178], [104, 204, 132, 214]].forEach((l) => line(g, [[l[0], l[1]], [l[2], l[3]]], 9, '#1f5a34')); g.fillStyle = '#17110d'; g.beginPath(); g.arc(98, 100, 27, 0, 7); g.fill(); g.strokeStyle = '#5ccc66'; g.lineWidth = 11; g.stroke();
  });
  draw('ripples', 128, 128, (g, w) => { many(60, () => { const [x, y, l] = [R() * w, R() * w, 8 + R() * 22]; [-w, 0].forEach((o) => line(g, [[x + o, y], [x + o + l / 2, y - 2], [x + o + l, y]], 1.6, 'rgba(255,255,255,.55)')); }); grain(g, w, w, 6, 6, 0.08, 2); }, '#4fb8d9');
  draw('rex', 128, 40, (g) => text(g, 'BISCUIT', 64, 22, 29, '#a82a20'), '#fff5dc');
  return res;
});
Object.entries(files).forEach(([k, v]) => writeFileSync(path.join(out, `${k}.png`), Buffer.from(v, 'base64')));
await browser.close();
console.log(Object.keys(files).length, 'tiles');

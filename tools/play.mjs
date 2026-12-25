// node play.mjs <out dir> <name> [w h scale touch] [query] [times...] - plays the real game in a browser with the pilot and takes pictures at the given seconds of play
import { createRequire } from 'node:module';
import serve from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const [, , dir, name, view = '1280x720x1', search = 'seed=1&mood=0', times = '0,2,20,60', skill = '0.8'] = process.argv;
const [width, height, scale, touch] = view.split('x').map(Number);
const server = await serve();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale, reducedMotion: 'reduce', isMobile: Boolean(touch), hasTouch: Boolean(touch) });
let bad = 0;
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver Message/.test(m.text())) { bad += 1; if (bad < 6) console.log(`${m.type()}: ${m.text().slice(0, 700)}`); } });
page.on('pageerror', (e) => { bad += 1; console.log(`page error: ${e.message}\n${e.stack?.split('\n').slice(1, 4).join('\n')}`); });
page.on('response', (r) => { if (r.status() >= 400) { bad += 1; console.log(`${r.status()} ${r.url()}`); } });
await page.goto(`http://localhost:${server.address().port}/?still&fixed&${search}`);
await page.waitForFunction(() => document.body.dataset.view === 'title' || document.getElementById('loadText').textContent.includes('not load'), null, { timeout: 45000 });
const run = (seconds, first) => page.evaluate(async ([s, start, able]) => {
  const g = window.beetleBall;
  const { default: steer } = await import('/js/pilot.js');
  if (start) { document.getElementById('play').click(); g.auto = (o, dt) => { const w = o.clock < 0.5 ? { x: 0, z: 0 } : steer(o.ball, o.field, o.pilot, dt, able); o.moved += dt; if (o.clock > 0.5) { const a = Math.atan2(w.x, w.z); const d = Math.atan2(Math.sin(a - o.yaw), Math.cos(a - o.yaw)); o.yaw += d * Math.min(1, dt * 1.6); } return w; }; } // eslint-disable-line no-param-reassign
  const n = Math.round(s * 60);
  for (let i = 0; i < n && !g.ended; i += 1) { g.time += 1 / 60; g.step(1 / 60); g.follow(1 / 60); if (i > n - 24) { g.frustum.setFromProjectionMatrix(g.matrix.multiplyMatrices(g.camera.projectionMatrix, g.camera.matrixWorldInverse)); g.field.draw(g.camera, g.frustum.planes, g.ball, g.time, 1, 0); g.ball.draw(g.items, 1 / 10); if (i < n - 1) g.items.flush(); } }
  g.renderer.info.autoReset = false; g.renderer.info.reset();
  g.draw(1 / 60);
  const i = g.renderer.info.render;
  const by = {}; g.scene.traverseVisible((o) => { if (o.isMesh) { const c = (o.geometry.drawRange.count === Infinity ? (o.geometry.index ?? o.geometry.attributes.position).count : o.geometry.drawRange.count) / 3; const m = o.isInstancedMesh ? o.count : (o.geometry.instanceCount && o.geometry.instanceCount !== Infinity ? o.geometry.instanceCount : 1); const k = `${o.name || o.material.type}${o.isInstancedMesh && !o.castShadow ? '~' : ''}`; by[k] = (by[k] || 0) + c * m; } });
  const top = Object.entries(by).sort((x, y) => y[1] - x[1]).slice(0, 12).map(([k, v]) => `${k} ${(v / 1000).toFixed(0)}k`).join(', ');
  return `${g.mode} size ${(g.ball.size * 100).toFixed(0)}cm things ${g.ball.count} drawn ${g.field.stats.drawn} calls ${i.calls} triangles ${(i.triangles / 1000).toFixed(0)}k\n   ${top}`;
}, [seconds, first, Number(skill)]);
let at = -1;
for (const t of times.split(',').map(Number)) { // eslint-disable-line no-restricted-syntax
  if (t > 0) { console.log(`${name} ${t}s:`, await run(at < 0 ? t : t - at, at < 0)); at = t; } // eslint-disable-line no-await-in-loop
  await page.waitForTimeout(700); // eslint-disable-line no-await-in-loop
  await page.screenshot({ path: `${dir}/${name}-${t}.jpg`, quality: 88, type: 'jpeg' }); // eslint-disable-line no-await-in-loop
}
await browser.close();
server.close();
process.exit(bad ? 1 : 0);

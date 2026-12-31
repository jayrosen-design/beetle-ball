// node perf.mjs [w x h] [touch] [slowdown] - time the page's own work per frame at several moments of a run (the drawing itself depends on the graphics chip and is not measured here). LEVEL=deep takes the level underground, LEVEL=safari the third one.
import { createRequire } from 'node:module';
import serve from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const [, , view = '390x844', touch = '1', slow = '4'] = process.argv;
const [width, height] = view.split('x').map(Number);
const server = await serve();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 0.25, isMobile: touch === '1', hasTouch: touch === '1' });
page.on('pageerror', (e) => { console.log(e.message); process.exit(1); });
const t0 = Date.now();
await page.goto(`http://localhost:${server.address().port}/?still&fixed&seed=5&mood=1&level=${process.env.LEVEL ?? 'farm'}`);
await page.waitForFunction(() => document.body.dataset.view === 'title', null, { timeout: 45000 });
console.log(`ready after ${((Date.now() - t0) / 1000).toFixed(1)} s here`);
const s = await page.context().newCDPSession(page);
await page.evaluate(async () => { const { default: steer } = await import('/js/pilot.js'); const g = window.beetleBall; document.getElementById('play').click(); g.auto = (o, dt) => steer(o.ball, o.field, o.pilot, dt, 0.8); });
const SPOTS = { // ball size and place
  farm: [[0.05, 1.2, 2.6], [0.3, 3.7, -3.4], [1, -2, -20], [3, 0, 20], [8, 20, 20]],
  deep: [[0.05, -0.3, 0.2], [0.12, 0.5, 0.4], [0.33, -4, 6], [0.8, -22, 8], [1.6, -31, -26], [3.4, 52, -40], [7, 60, 50]],
  safari: [[0.05, 0.4, 1.4], [0.3, -3, 5], [0.9, 6, -4], [1.4, -10, -18], [2, 0, 38.6], [3.6, -46, 0], [8, 0, 46]],
}[process.env.LEVEL ?? 'farm'];
for (const spot of SPOTS) { // eslint-disable-line no-restricted-syntax
  await s.send('Emulation.setCPUThrottlingRate', { rate: 1 }); // eslint-disable-line no-await-in-loop
  await page.evaluate(([size, x, z]) => { const g = window.beetleBall; const b = g.ball; b.volume = size ** 3; b.size = size; b.x = x * g.field.land.side; b.z = z; b.y = g.field.floor(b.x, b.z) + size; if (g.painted && !g.place && size > 1.6) g.field.remove(g.painted.panels[0]); for (let i = 0; i < 40; i += 1) { g.time += 1 / 60; g.step(1 / 60); } g.follow(1, true); for (let i = 0; i < 5; i += 1) g.draw(1 / 60); }, spot); // eslint-disable-line no-await-in-loop
  await s.send('Emulation.setCPUThrottlingRate', { rate: Number(slow) }); // eslint-disable-line no-await-in-loop
  console.log(await page.evaluate(() => { // eslint-disable-line no-await-in-loop
    const g = window.beetleBall;
    const time = { play: [], choose: [], draw: [] };
    const inner = g.renderer.render.bind(g.renderer);
    let render = 0;
    g.renderer.render = (...a) => { const t = performance.now(); inner(...a); render = performance.now() - t; };
    g.renderer.info.autoReset = false;
    for (let i = 0; i < 40; i += 1) {
      g.renderer.info.reset();
      const a = performance.now();
      g.time += 1 / 60; g.step(1 / 60); g.follow(1 / 60);
      const b = performance.now();
      g.draw(1 / 60);
      time.play.push(b - a); time.draw.push(render); time.choose.push(performance.now() - b - render);
    }
    g.renderer.render = inner;
    const mid = (l) => [...l].sort((x, y) => x - y)[Math.floor(l.length / 2)].toFixed(1);
    const top = (l) => [...l].sort((x, y) => x - y)[Math.floor(l.length * 0.95)].toFixed(1);
    const all = time.play.map((v, i) => v + time.draw[i] + time.choose[i]);
    return `ball ${(g.ball.size * 100).toFixed(0)}cm: whole ${mid(all)} ms (slow frames ${top(all)}) = play ${mid(time.play)} + choose ${mid(time.choose)} + send to graphics ${mid(time.draw)}; calls ${g.renderer.info.render.calls}, triangles ${(g.renderer.info.render.triangles / 1000).toFixed(0)}k`;
  }));
}
await browser.close();
server.close();

// node thumb.mjs - real touches in a phone-sized browser: a thumb that stays still keeps the ball at full speed, also after a blur, with slow frames and after a second finger.
import { createRequire } from 'node:module';
import serve from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const server = await serve();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
let bad = 0;
const say = (ok, text) => { if (!ok) bad += 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); };
page.on('pageerror', (e) => say(false, e.message));
const touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id = 1]) => ({ x, y, id })) });

await page.goto(`http://localhost:${server.address().port}/?seed=4&mood=0`);
await page.waitForFunction(() => document.body.dataset.view === 'title', null, { timeout: 60000 });
await page.tap('#play');
await page.waitForFunction(() => window.beetleBall.mode === 'play');
/** Rolls on a wide empty floor, so that only the thumb decides, and gives the push and the speed after each of n seconds of game time. */
const watch = (n, slow = 0) => page.evaluate(([seconds, wait]) => new Promise((done) => {
  const g = window.beetleBall;
  const b = g.ball;
  if (!g.empty) {
    g.empty = true;
    g.renderer.setPixelRatio(0.25); // drawn by the processor here: keep it quick
    g.field.things.forEach((t) => { if (t.live) g.field.remove(t); });
    const { land } = g.field;
    land.height = () => 0;
    land.normal = (x, z, o) => { const v = o; v[0] = 0; v[1] = 1; v[2] = 0; return v; };
  }
  const out = [];
  const t0 = g.time;
  const look = () => {
    if (Math.hypot(b.x, b.z) > 30) { b.x = 0; b.z = 0; }
    if (g.time - t0 >= out.length + 1) out.push([Math.hypot(...['x', 'y'].map((k) => g.input.read(0)[k])), Math.hypot(b.vx, b.vz) / b.topSpeed]);
    if (wait) { const end = performance.now() + wait; while (performance.now() < end); }
    if (out.length < seconds) requestAnimationFrame(look); else done(out);
  };
  look();
}), [n, slow]);
const show = (list) => list.map(([, v]) => v.toFixed(2)).join(' ');
const steady = (list) => list.slice(1).every(([p, v]) => p > 0.98 && v > 0.93);

await touch('touchStart', [190, 560]);
for (let i = 1; i <= 6; i += 1) await touch('touchMove', [190, 560 - i * 7]);
let r = await watch(5);
say(steady(r), `thumb 42 px up, then still for 5 s: ${show(r)}`);
await page.evaluate(() => window.dispatchEvent(new Event('blur')));
r = await watch(2);
say(steady(r), `after the window lost its focus: ${show(r)}`);
await touch('touchStart', [190, 518], [332, 780, 2]); // the dash button
await touch('touchMove', [190, 518]); // the second finger is gone from the list: lifted
r = await watch(2);
say(steady(r), `after a second finger pressed the dash button and left: ${show(r)}`);
r = await watch(2, 90);
say(steady(r), `with less than 11 frames a second: ${show(r)}`);
await touch('touchEnd');
r = await watch(2);
say(r[1][0] === 0 && r[1][1] < 0.2, `thumb lifted: ${show(r)}`);
await browser.close();
server.close();
process.exit(bad ? 1 : 0);

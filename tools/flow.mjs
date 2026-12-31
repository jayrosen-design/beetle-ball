// node flow.mjs [out dir] [phone, levels, desktop or landscape] - uses the page as a person would, on a phone and on a desktop, and checks what happens; exits 1 on a failure. LEVEL=deep takes the level underground, LEVEL=safari the third one.
import { createRequire } from 'node:module';
import serve from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2];
const level = process.env.LEVEL ?? 'farm';
const server = await serve();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
const check = (name, ok, extra = '') => { if (!ok) bad += 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${extra ? ` (${extra})` : ''}`); };

async function visit(label, options, use) {
  if (process.argv[3] && process.argv[3] !== label) return;
  const page = await (await browser.newContext({ reducedMotion: 'reduce', ...options })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)); });
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  await page.goto(`http://localhost:${server.address().port}/?still&fixed&seed=5&mood=1&level=${level}`);
  await page.waitForFunction(() => document.body.dataset.view === 'title', null, { timeout: 45000 });
  const view = () => page.evaluate(() => document.body.dataset.view);
  const run = (seconds, draw = true) => page.evaluate(([s, d]) => { const g = window.beetleBall; for (let i = 0; i < s * 60; i += 1) { if (g.held) break; g.time += 1 / 60; g.step(1 / 60); g.follow(1 / 60); } if (d) g.draw(1 / 60); return { x: g.ball.x, z: g.ball.z, size: g.ball.goalSize, yaw: g.yaw, left: g.left, count: g.ball.count, held: Boolean(g.held) }; }, [seconds, draw]);
  const shot = (name) => (out ? page.screenshot({ path: `${out}/${label}-${name}.jpg`, quality: 88, type: 'jpeg' }) : null);
  const small = () => page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.checkVisibility({ visibilityProperty: true, opacityProperty: true })).map((b) => [b.id, b.getBoundingClientRect()]).filter(([, r]) => r.width < 44 || r.height < 44 || r.left < 0 || r.right > window.innerWidth || r.bottom > window.innerHeight).map(([id]) => id));
  const cut = () => page.evaluate(() => [...document.querySelectorAll('h1,h2,.lead,.clock,.next b,.wish b,.dial b,.big,.plain')].filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true })).filter((e) => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > window.innerWidth + 1 || r.top < -1 || r.bottom > window.innerHeight + 1; }).map((e) => e.id || e.className || e.tagName));
  console.log(`-- ${label}`);
  await use({ page, view, run, shot, small, cut });
  check('no errors', !errors.length, errors.slice(0, 3).join(' | '));
  await page.close();
}

const phone = ({ width, height }) => ({ viewport: { width, height }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const hands = new Map();
const finger = async (page, kind, points) => { if (!hands.has(page)) hands.set(page, await page.context().newCDPSession(page)); await hands.get(page).send('Input.dispatchTouchEvent', { type: kind, touchPoints: points.map(([x, y], id) => ({ x, y, id })) }); await page.evaluate(() => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); })); }; // moves arrive with the next frame

await Promise.all([
  visit('phone', phone({ width: 390, height: 844 }), async ({ page, view, run, shot, small, cut }) => {
    check('title buttons fit and are big enough', !(await small()).length && !(await cut()).length, [...await small(), ...await cut()].join());
    await shot('title');
    await page.tap('#play');
    check('play starts', await view() === 'play');
    const a = await run(0.6);
    await finger(page, 'touchStart', [[195, 600]]);
    await finger(page, 'touchMove', [[195, 540]]);
    check('stick shows under the thumb', await page.evaluate(() => !document.getElementById('stick').hidden));
    const b = await run(2.5);
    const ahead = (b.x - a.x) * Math.sin(a.yaw) + (b.z - a.z) * Math.cos(a.yaw);
    check('thumb up rolls away from the viewer', ahead > 0.15, `${ahead.toFixed(2)} m`);
    await finger(page, 'touchMove', [[255, 600]]);
    const c = await run(0.8);
    check('thumb right turns the view', c.yaw < b.yaw - 0.4, `${(c.yaw - b.yaw).toFixed(2)}`);
    await shot('play');
    await finger(page, 'touchEnd', []);
    check('stick leaves with the thumb', await page.evaluate(() => document.getElementById('stick').hidden));
    check('counters fit', !(await small()).length && !(await cut()).length, [...await small(), ...await cut()].join());
    await page.tap('#dash');
    check('dash button works', await page.evaluate(() => window.beetleBall.ball.boost > 0));
    await page.tap('#pause');
    const d = await run(1);
    check('pause stops the clock', d.held && await view() === 'paused');
    await shot('paused');
    await page.tap('#sound');
    check('sound can be turned off', await page.evaluate(() => document.getElementById('sound').textContent === 'Sound off' && JSON.parse(localStorage.getItem('beetle-ball')).sound === false));
    await page.tap('#resume');
    check('resume goes on', await view() === 'play');
    await page.evaluate(async () => { const { default: steer } = await import('/js/pilot.js'); const g = window.beetleBall; g.auto = (o, dt) => steer(o.ball, o.field, o.pilot, dt, 0.8); });
    await run(130, false);
    const e = await page.evaluate(() => { const g = window.beetleBall; g.left = 0.05; return g.ball.goalSize; });
    await run(4);
    check('the end shows results', await view() === 'over');
    check('results fit', !(await small()).length && !(await cut()).length, [...await small(), ...await cut()].join());
    await shot('over');
    check('best and finds are kept', await page.evaluate((s) => { const k = JSON.parse(localStorage.getItem('beetle-ball')); return k[window.beetleBall.level.best] >= s * 0.999 && k.found.length > 20; }, e));
    await page.tap('#home');
    await page.tap('#book');
    check('collection opens', await view() === 'book' && await page.evaluate(() => document.querySelectorAll('#shelf figure').length === window.beetleBall.items.list.length));
    await page.waitForTimeout(200);
    await shot('book');
    await page.tap('#bookClose');
    check('collection closes', await view() === 'title');
  }),
  visit('desktop', { viewport: { width: 1280, height: 720 } }, async ({ page, view, run, shot, small, cut }) => {
    await shot('title');
    for (let i = 0; i < 4 && await page.evaluate(() => document.activeElement.id !== 'play'); i += 1) await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    check('play starts from the keyboard', await view() === 'play');
    const a = await run(0.6);
    await page.keyboard.down('KeyW');
    const b = await run(2);
    await page.keyboard.up('KeyW');
    check('W rolls forward', (b.x - a.x) * Math.sin(a.yaw) + (b.z - a.z) * Math.cos(a.yaw) > 0.1);
    await page.keyboard.down('ArrowLeft');
    const c = await run(0.8);
    await page.keyboard.up('ArrowLeft');
    check('left arrow turns left', c.yaw > b.yaw + 0.4);
    await page.keyboard.press('Space');
    check('space dashes', await page.evaluate(() => window.beetleBall.ball.boost > 0));
    await page.mouse.move(600, 400);
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(760, 400);
    const d = await run(0.02);
    await page.mouse.up({ button: 'right' });
    check('right mouse button looks around', Math.abs(d.yaw - c.yaw) > 0.5, (d.yaw - c.yaw).toFixed(2));
    await page.keyboard.press('Escape');
    check('escape pauses', await view() === 'paused');
    check('nothing cut off', !(await small()).length && !(await cut()).length, [...await small(), ...await cut()].join());
    await page.click('#restart');
    const e = await run(0.1);
    check('start over begins anew', await view() === 'play' && e.count === 0 && e.left > 239);
    await page.keyboard.press('Escape');
    await page.click('#quit');
    await page.click('#free');
    const f = await run(6);
    check('free roll has no clock', f.left === 360 && await page.evaluate(() => document.getElementById('clock').hidden));
  }),
]);
await Promise.all([ // two pages at a time: drawing in software is slow
  visit('landscape', phone({ width: 740, height: 340 }), async ({ page, run, shot, small, cut }) => {
    check('title fits', !(await small()).length && !(await cut()).length, [...await small(), ...await cut()].join());
    check('the logo covers no text', await page.evaluate(() => [...document.querySelectorAll('.title h1 span')].every((e) => e.getBoundingClientRect().bottom < document.getElementById('lead').getBoundingClientRect().top + 14)));
    await shot('title');
    await page.tap('#play');
    await run(1);
    check('counters fit', !(await small()).length && !(await cut()).length, [...await small(), ...await cut()].join());
    await shot('play');
    await page.tap('#pause');
    check('pause fits', !(await small()).length && !(await cut()).length, [...await small(), ...await cut()].join());
    await shot('paused');
  }),
  visit('levels', phone({ width: 320, height: 568 }), async ({ page, view, run, shot, small, cut }) => {
    const now = () => page.evaluate(() => { const g = window.beetleBall; return { id: g.level.id, on: [...document.querySelectorAll('.levels [aria-pressed=true]')].map((b) => b.id).join(), lead: document.getElementById('lead').textContent, y: g.ball.y, goals: g.level.last[0], kept: JSON.parse(localStorage.getItem('beetle-ball') ?? '{}').level }; });
    const other = { farm: 'safari', deep: 'farm', safari: 'deep' }[level]; // from the farm: the third level still has to be fetched
    const a = await now();
    check('the level asked for is on', a.id === level && a.on === level, JSON.stringify(a));
    check('title fits a small phone', !(await small()).length && !(await cut()).length, [...await small(), ...await cut()].join());
    await page.tap(`#${other}`);
    await page.waitForFunction((id) => window.beetleBall.level.id === id, other, { timeout: 45000 });
    const b = await now();
    await run(0.5);
    await shot('other');
    check('the other level can be picked, and is kept', b.id === other && b.on === other && b.lead !== a.lead && b.kept === other, JSON.stringify(b));
    check('its title fits too', !(await small()).length && !(await cut()).length, [...await small(), ...await cut()].join());
    await page.tap('#play');
    await finger(page, 'touchStart', [[160, 400]]);
    await finger(page, 'touchMove', [[160, 340]]);
    const c = await run(2);
    await finger(page, 'touchEnd', []);
    check('and plays', await view() === 'play' && c.left < 360, `${c.left.toFixed(1)} s left`);
    await page.tap('#pause');
    await page.tap('#quit');
    await page.tap(`#${level}`);
    await page.tap('#play');
    await run(1);
    check('back again', await view() === 'play' && (await now()).id === level);
  }),
]);
await browser.close();
server.close();
console.log(bad ? `${bad} failed` : 'all good');
process.exit(bad ? 1 : 0);

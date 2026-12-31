// node songs.mjs - goes through the moments of a level in a browser and checks that the right song is heard at each; exits 1 on a failure. LEVEL=deep or LEVEL=safari for the other levels.
import { createRequire } from 'node:module';
import serve from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const level = process.env.LEVEL ?? 'farm';
const server = await serve();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const got = [];
let bad = 0;
page.on('pageerror', (e) => { bad += 1; console.log('FAIL page error', e.message); });
page.on('request', (r) => { const song = r.url().match(/music\/(.+)\.mp3/)?.[1]; if (song) got.push(song); });
const check = (name, ok, extra = '') => { if (!ok) bad += 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${extra ? ` (${extra})` : ''}`); };

await page.goto(`http://localhost:${server.address().port}/?still&fixed&seed=5&level=${level}`);
await page.waitForFunction(() => document.body.dataset.view === 'title', null, { timeout: 45000 });

/** Sets the game to a moment, lets the music follow, and listens for a second. */
const hear = (change = {}) => page.evaluate(async (c) => {
  const { beetleBall: g } = window;
  const { size, ...rest } = c;
  if (size) g.ball.size = size;
  Object.assign(g, rest);
  g.tune();
  const { sound } = g;
  if (!sound.ctx) return { song: null, loud: 0 };
  if (!window.ear) { window.ear = sound.ctx.createAnalyser(); window.ear.fftSize = 32768; sound.out.connect(window.ear); }
  await new Promise((r) => { setTimeout(r, 2200); });
  const d = new Float32Array(32768);
  window.ear.getFloatTimeDomainData(d);
  const { deck } = sound.music;
  return { song: deck?.song ?? null, playing: sound.music.decks.filter((k) => !k.el.paused && k.song).length, at: deck?.el.currentTime ?? 0, loud: sound.ctx.state === 'running' ? Math.sqrt(d.reduce((s, v) => s + v * v, 0) / d.length) : 0 };
}, change);
const expect = async (name, song, change) => { const h = await hear(change); check(name, song ? h.song === song && h.loud > 0.005 && h.playing === 1 : h.loud < 0.001 && !h.playing, `${h.song ?? 'silence'}, ${h.at.toFixed(1)} s, loudness ${h.loud.toFixed(3)}`); return h; };

check('nothing is fetched before the first tap', !got.length);
await page.mouse.click(195, 300);
await expect('title', 'roll-little-beetle');
if (level === 'farm') {
  await page.click('#mute');
  await expect('muted', null);
  await page.click('#mute');
  await expect('sound on again', 'roll-little-beetle');
  await page.click('#book');
  await expect('collection', 'the-collection');
  await page.click('#bookClose');
}
await page.click('#play');
if (level === 'farm') {
  await expect('a small ball', 'seeds-first');
  check('the next song is ready early', got.includes('everything-must-roll') && !got.includes('here-comes-the-barn'), got.join(', '));
  await expect('30 cm', 'everything-must-roll', { size: 0.31 });
  const a = await expect('3 m', 'here-comes-the-barn', { size: 3.1 });
  await expect('30 seconds left', 'last-thirty-seconds', { left: 29 });
  await expect('a sun gives 6 seconds: still hurrying', 'last-thirty-seconds', { left: 35 });
  const b = await expect('time again', 'here-comes-the-barn', { left: 45 });
  check('it goes on where it stopped', b.at > a.at, `${a.at.toFixed(1)} s, then ${b.at.toFixed(1)} s`);
  await page.click('#pause');
  await expect('paused', null);
  await page.click('#resume');
  await expect('goes on', 'here-comes-the-barn');
}
if (level === 'deep') {
  const songs = ['ant-traffic', 'ant-traffic', 'things-people-lost', 'things-people-lost', 'temple-of-the-golden-scarab', 'mushroom-lights', 'heart-of-the-earth'];
  for (let place = 0; place < songs.length; place += 1) await expect(`place ${place}`, songs[place], { place }); // eslint-disable-line no-await-in-loop
}
if (level === 'safari') {
  await expect('dawn', 'dung-at-dawn');
  await expect('30 cm', 'the-great-migration', { size: 0.31 });
  await expect('80 cm', 'is-that-rock-playing-music', { size: 0.81 });
  await expect('the sky falls', 'behind-the-painted-sky', { place: 1, clock: 100, opened: 100 });
  await expect('a minute later', 'bug-gardens-forever', { clock: 159 });
}
const prize = { farm: [0.5, 'a-small-ball-is-also-a-ball'], deep: [2, 'look-how-big'], safari: [9, 'we-are-all-one-ball'] }[level];
await page.evaluate((size) => { const g = window.beetleBall; g.ball.size = size; g.ball.volume = size ** 3; g.finish(); }, prize[0]);
const stars = await page.evaluate(() => { const g = window.beetleBall; g.mode = 'over'; return g.stars(); });
await expect(`results with ${stars} stars`, prize[1]);
await page.evaluate(() => window.beetleBall.menu());
await expect('back at the title', 'roll-little-beetle');
await page.click('#free');
await expect('free roll', 'free-roll');
console.log('fetched', [...new Set(got)].length, 'songs, none twice:', got.length === new Set(got).size);
await browser.close();
server.close();
process.exit(bad ? 1 : 0);

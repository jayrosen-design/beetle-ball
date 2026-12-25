// node icons.mjs - one small picture of every item, for the counters and the collection book: game/data/icons.webp (16 across, 96 px each)
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import serve from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const server = await serve();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('pageerror', (e) => { console.log(`page error: ${e.message}`); process.exit(1); });
await page.goto(`http://localhost:${server.address().port}/tools/catalog.html`);
await page.waitForFunction(() => window.ready, null, { timeout: 30000 });
const url = await page.evaluate(() => {
  const big = window.sheet([...window.items.list.keys()], 16, 192, { az: 32, el: 22 }, false);
  const c = document.createElement('canvas');
  c.width = big.width / 2;
  c.height = big.height / 2;
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(big, 0, 0, c.width, c.height);
  return c.toDataURL('image/webp', 0.86);
});
const bytes = Buffer.from(url.split(',')[1], 'base64');
writeFileSync(new URL('../game/data/icons.webp', import.meta.url), bytes);
console.log(`icons.webp ${(bytes.length / 1024).toFixed(0)} KB`);
await browser.close();
server.close();

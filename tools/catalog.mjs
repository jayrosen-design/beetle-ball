// node catalog.mjs <out.jpg> <from> <to> [columns] [size] [far] [azimuth]   contact sheet of packed items, drawn by the game's own renderer
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import serve from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const [, , out, from, to, columns = 10, size = 150, far = 0, az = 32] = process.argv;
const server = await serve();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('console', (m) => { if (m.type() !== 'log') console.log(m.text().slice(0, 600)); });
const stop = (why) => { console.log(why); process.exit(1); };
page.on('pageerror', (e) => stop(`page error: ${e.message}`));
page.on('response', (r) => { if (r.status() >= 400) stop(`${r.status()} ${r.url()}`); });
await page.goto(`http://localhost:${server.address().port}/tools/catalog.html`);
await page.waitForFunction(() => window.ready, null, { timeout: 30000 });
const url = await page.evaluate(([a, b, c, s, f, z]) => { const n = window.items.list.length; const k = [...Array(n).keys()].slice(a, Math.min(b, n)); return window.sheet(k, c, s, { far: f, az: z }).toDataURL('image/jpeg', 0.88); }, [from, to, columns, size, far, az].map(Number));
writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
await browser.close();
server.close();

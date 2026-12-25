// node map.mjs <out.jpg> [seed] [mood] [size] [height] [x] [z] [tilt] - the level from above, for the design document
import { createRequire } from 'node:module';
import serve from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const [, , out, seed = 5, mood = 1, size = 1400, high = 190, x = 0, z = 0, tilt = 0] = process.argv;
const server = await serve();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: Number(size), height: Number(tilt) ? Math.round((Number(size) * 9) / 16) : Number(size) }, reducedMotion: 'reduce' });
page.on('pageerror', (e) => { console.log(e.message); process.exit(1); });
await page.goto(`http://localhost:${server.address().port}/?still&fixed&seed=${seed}&mood=${mood}`);
await page.waitForFunction(() => document.body.dataset.view === 'title', null, { timeout: 45000 });
await page.evaluate(([h, cx, cz, lean]) => {
  document.querySelectorAll('.card,.hud,.shade').forEach((e) => { e.style.display = 'none'; }); // eslint-disable-line no-param-reassign
  const g = window.beetleBall;
  const c = g.camera;
  g.scene.fog.density *= lean ? 0.5 : 0;
  c.fov = 46;
  c.near = 1;
  c.far = 700;
  c.position.set(cx, h, cz + lean);
  c.up.set(0, lean ? 1 : 0, lean ? 0 : -1);
  c.lookAt(cx, 0, cz);
  c.updateProjectionMatrix();
  c.updateMatrixWorld();
  g.sky.sun.shadow.mapSize.set(4096, 4096);
  const big = { x: cx, y: 0, z: cz, size: lean ? 7 : 12, grab: 0 };
  g.frustum.setFromProjectionMatrix(g.matrix.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
  g.field.draw(c, g.frustum.planes, { ...big, size: 0.5 }, 1, 6, 120);
  g.items.flush();
  g.ground.update(1, { ...big, size: 60 }, 0, 0);
  g.sky.update(1, big, { position: { x: cx, z: cz } });
  g.renderer.render(g.scene, c);
}, [high, x, z, tilt].map(Number));
await page.screenshot({ path: out, quality: 90, type: 'jpeg' });
await browser.close();
server.close();

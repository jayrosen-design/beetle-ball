// Game versions of Floridamon's plants: fewer but larger leaf cards, one small texture. node flora.mjs <models> <out>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { Matrix4, Vector3 } from 'three';

const [, , models, out] = process.argv;
const LIST = JSON.parse(readFileSync(new URL('./plants.json', import.meta.url), 'utf8'));
mkdirSync(out, { recursive: true });
await MeshoptDecoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

function random(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

function read(prim, matrix) {
  const get = (name, n) => {
    const a = prim.getAttribute(name);
    const r = new Float32Array(a.getCount() * n);
    const e = [];
    for (let i = 0; i < a.getCount(); i += 1) { a.getElement(i, e); for (let k = 0; k < n; k += 1) r[i * n + k] = e[k]; }
    return r;
  };
  const p = get('POSITION', 3);
  const n = get('NORMAL', 3);
  const v = new Vector3();
  for (let i = 0; i < p.length; i += 3) {
    v.fromArray(p, i).applyMatrix4(matrix).toArray(p, i);
    v.fromArray(n, i).transformDirection(matrix).toArray(n, i);
  }
  return { p, n, uv: get('TEXCOORD_0', 2), index: Uint32Array.from(prim.getIndices().getArray()) };
}

/** Groups of triangles that hang together: single leaves, petals and twigs. */
function pieces({ p, index }) {
  const parent = Int32Array.from({ length: p.length / 3 }, (_, i) => i);
  const find = (i) => { let k = i; while (parent[k] !== k) { parent[k] = parent[parent[k]]; k = parent[k]; } return k; };
  for (let i = 0; i < index.length; i += 3) {
    parent[find(index[i])] = find(index[i + 1]);
    parent[find(index[i + 1])] = find(index[i + 2]);
  }
  const groups = new Map();
  for (let i = 0; i < index.length; i += 3) {
    const g = find(index[i]);
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push(index[i], index[i + 1], index[i + 2]);
  }
  return [...groups.values()];
}

async function convert(source, cfg) {
  const doc = await io.read(path.join(models, `${source}.glb`));
  await doc.transform(dequantize());
  const parts = {};
  doc.getRoot().listNodes().filter((n) => n.getMesh()).forEach((node) => {
    const m = new Matrix4().fromArray(node.getWorldMatrix());
    node.getMesh().listPrimitives().forEach((prim) => {
      const material = prim.getMaterial();
      parts[material.getAlphaMode() === 'MASK' ? 'leaf' : 'bark'] = { ...read(prim, m), material };
    });
  });
  const { leaf } = parts;
  const bark = parts.bark ?? { p: [], n: [], uv: [], index: new Uint32Array(), material: leaf.material };
  const rnd = random(source.length * 7919 + 13);
  const top = Math.max(...[bark, leaf].flatMap(({ p }) => { let m = 0; for (let i = 1; i < p.length; i += 3) m = Math.max(m, p[i]); return [m]; }));
  const k = cfg.height / top;
  const P = [];
  const N = [];
  const UV = [];
  const C = [];
  const I = [];
  // bark: simplified, its texture turned into colours per vertex
  const barkImage = await sharp(bark.material.getBaseColorTexture().getImage()).removeAlpha().resize(64, 128).raw().toBuffer();
  const goal = Math.round(cfg.tris * (cfg.height > 3 ? 0.26 : 0.3)) * 3;
  let barkIndex = bark.index;
  if (barkIndex.length > goal) [barkIndex] = MeshoptSimplifier.simplify(barkIndex, bark.p, 3, goal, 0.2, []);
  if (barkIndex.length > goal * 1.3) [barkIndex] = MeshoptSimplifier.simplifySloppy(barkIndex, bark.p, 3, null, goal, 0.3);
  const seen = new Map();
  barkIndex.forEach((v) => {
    if (!seen.has(v)) {
      seen.set(v, P.length / 3);
      P.push(bark.p[v * 3] * k, bark.p[v * 3 + 1] * k, bark.p[v * 3 + 2] * k);
      N.push(bark.n[v * 3], bark.n[v * 3 + 1], bark.n[v * 3 + 2]);
      UV.push(-1, -1);
      const x = Math.floor((((bark.uv[v * 2] % 1) + 1) % 1) * 63);
      const y = Math.floor((((bark.uv[v * 2 + 1] % 1) + 1) % 1) * 127);
      const o = (y * 64 + x) * 3;
      C.push(barkImage[o] / 255, barkImage[o + 1] / 255, barkImage[o + 2] / 255);
    }
    I.push(seen.get(v));
  });
  // leaves: drop the back sides (the game draws both), then thin out and enlarge
  if (leaf.index.length > cfg.tris * 3) { // long blades have far more segments than a game needs
    const want = Math.max(cfg.tris * 3, Math.round(leaf.index.length * (cfg.height > 3 ? 0.5 : 0.22) / 3) * 3);
    [leaf.index] = MeshoptSimplifier.simplifyWithAttributes(leaf.index, leaf.p, 3, leaf.uv, 2, [0.4, 0.4], null, want, 0.06, []);
  }
  let groups = pieces(leaf);
  const key = (g) => {
    const c = [0, 0, 0];
    const u = new Set(g);
    u.forEach((v) => { for (let a = 0; a < 3; a += 1) c[a] += leaf.p[v * 3 + a] / u.size; });
    return c.map((x) => Math.round((x / top) * 4000)).join();
  };
  const known = new Set();
  groups = groups.filter((g) => { const id = key(g); if (known.has(id)) return false; known.add(id); return true; });
  const count = groups.reduce((n, g) => n + g.length / 3, 0);
  const share = groups.length < 135 ? 1 : Math.min(1, (cfg.tris - I.length / 3) / count);
  const grow = Math.min(cfg.height > 3 ? 2.1 : 1.6, share ** -0.44);
  const all = leaf.p;
  let far = 0;
  const mid = [0, 0, 0];
  for (let i = 0; i < all.length; i += 3) { mid[0] += all[i]; mid[1] += all[i + 1]; mid[2] += all[i + 2]; }
  mid.forEach((_, a) => { mid[a] /= all.length / 3; });
  for (let i = 0; i < all.length; i += 3) far = Math.max(far, Math.hypot(all[i] - mid[0], all[i + 1] - mid[1], all[i + 2] - mid[2]));
  groups.forEach((g) => {
    if (rnd() > share) return;
    const map = new Map();
    const verts = [...new Set(g)];
    const c = [0, 0, 0];
    verts.forEach((v) => { for (let a = 0; a < 3; a += 1) c[a] += leaf.p[v * 3 + a] / verts.length; });
    // long blades and stalks keep their length: grow only around the piece's own lowest point if it touches the ground
    const low = Math.min(...verts.map((v) => leaf.p[v * 3 + 1]));
    const s = low < top * 0.12 && cfg.height < 3 ? Math.min(grow, 1.12) : grow;
    const wide = low < top * 0.12 && cfg.height < 3 ? Math.min(1.5, grow) : 1;
    const shade = 0.9 + rnd() * 0.2;
    verts.forEach((v) => {
      map.set(v, P.length / 3);
      const q = [0, 1, 2].map((a) => c[a] + (leaf.p[v * 3 + a] - c[a]) * s * (a === 1 ? 1 : wide));
      P.push(q[0] * k, Math.max(q[1], -0.02) * k, q[2] * k);
      const d = [0, 1, 2].map((a) => (q[a] - mid[a]) / far);
      const r = Math.hypot(...d);
      const flip = d[0] * leaf.n[v * 3] + d[1] * leaf.n[v * 3 + 1] + d[2] * leaf.n[v * 3 + 2] < 0 ? -1 : 1;
      const n = new Vector3(d[0] * 1.2 + leaf.n[v * 3] * flip * 0.7, d[1] * 1.2 + leaf.n[v * 3 + 1] * flip * 0.7 + 0.45, d[2] * 1.2 + leaf.n[v * 3 + 2] * flip * 0.7).normalize();
      N.push(n.x, n.y, n.z);
      UV.push(leaf.uv[v * 2], leaf.uv[v * 2 + 1]);
      const inner = (0.5 + 0.5 * Math.min(1, r * 1.35)) * (0.82 + 0.18 * Math.min(1, Math.max(0, d[1] + 0.6))) * shade;
      const t = cfg.tint ?? [1, 1, 1];
      C.push(...t.map((x) => Math.min(1, inner * (x > 1 ? 1 : x))));
    });
    g.forEach((v) => I.push(map.get(v)));
  });
  let image = sharp(leaf.material.getBaseColorTexture().getImage()).ensureAlpha();
  if (cfg.tint) image = image.linear([...cfg.tint.map((x) => Math.max(1, x)), 1], [0, 0, 0, 0]);
  await image.modulate({ brightness: 1.12, saturation: 1.12 }).resize(cfg.tex, cfg.tex).png().toFile(path.join(out, `${cfg.id}.png`));
  writeFileSync(path.join(out, `${cfg.id}.f32`), Buffer.from(Float32Array.from([...P, ...N, ...UV, ...C]).buffer));
  writeFileSync(path.join(out, `${cfg.id}.u32`), Buffer.from(Uint32Array.from(I).buffer));
  writeFileSync(path.join(out, `${cfg.id}.json`), JSON.stringify({
    id: cfg.id, source, plant: true, vertices: P.length / 3, triangles: I.length / 3, tex: cfg.tex, rough: 0.8,
  }));
  return `${cfg.id} ${I.length / 3} tris (${barkIndex.length / 3} bark), ${P.length / 3} verts, kept ${(share * 100).toFixed(0)}% of ${groups.length} pieces x${grow.toFixed(2)}`;
}

const lines = await Promise.all(Object.entries(LIST).map(([s, cfg]) => convert(s, cfg)));
console.log(lines.join('\n'));

// node pack.mjs <converted models dir>
// Packs every item into game/data: items.glb.txt and, for what only Level 3 has, savanna.glb.txt (meshopt-compressed streams, as base64 text like beetle.glb.txt, because the page's host does not give .glb files to every visitor), atlas.webp (colour + alpha) and items.json (the list).
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import Prop from './props/kit.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const [, , low] = process.argv;
const out = path.join(here, '../game/data');
mkdirSync(out, { recursive: true });
await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);

const read = (f, T) => { const b = readFileSync(f); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const json = (f) => JSON.parse(readFileSync(f, 'utf8'));
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

// ---- pictures ----
const tiles = {}; // name -> {data, width, height}
const picture = async (f) => { const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, width: info.width, height: info.height }; };
const surfaces = readdirSync(path.join(here, 'out/tiles')).map((f) => f.replace('.png', ''));
await Promise.all(surfaces.map(async (n) => { tiles[n] = await picture(path.join(here, `out/tiles/${n}.png`)); }));
const mean = {}; // grey surfaces multiply the paint, so make up for how dark they are
surfaces.forEach((n) => {
  const { data } = tiles[n];
  let s = 0;
  let colour = false;
  for (let i = 0; i < data.length; i += 4) { s += toLinear(data[i] / 255); if (Math.abs(data[i] - data[i + 2]) > 8) colour = true; }
  mean[n] = colour ? 1 : Math.max(0.45, s / (data.length / 4));
});

// ---- items ----
const items = [];
const poor = ['water_lily', 'moonflower', 'coontie', 'luna_moth', 'milkweed', 'tickseed']; // too thin once simplified
const ids = readdirSync(low).filter((f) => f.endsWith('.json')).map((f) => f.replace('.json', '')).filter((id) => !poor.includes(id));
const named = { ...json(path.join(here, 'animals.json')), ...json(path.join(here, 'plants.json')) };
const about = Object.fromEntries(Object.values(named).map((a) => [a.id, a]));

ids.forEach((id) => {
  const j = json(path.join(low, `${id}.json`));
  const f = read(path.join(low, `${id}.f32`), Float32Array);
  const n = j.vertices;
  const it = { id, name: about[id].name, pack: about[id].pack ?? 0, n, p: f.subarray(0, n * 3), nrm: f.subarray(n * 3, n * 6), uv: [], c: new Float32Array(n * 3).fill(1), rough: new Float32Array(n).fill(j.rough ?? 0.8), metal: new Float32Array(n), index: read(path.join(low, `${id}.u32`), Uint32Array), tile: new Array(n).fill(`@${id}`) };
  const uv = f.subarray(n * 6, n * 8);
  if (j.plant) {
    it.foliage = true;
    const c = f.subarray(n * 8, n * 11);
    const top = [1, 1, 1];
    for (let i = 0; i < n; i += 1) if (uv[i * 2] >= 0) for (let k = 0; k < 3; k += 1) top[k] = Math.max(top[k], c[i * 3 + k]);
    let high = 0;
    for (let i = 0; i < n; i += 1) high = Math.max(high, it.p[i * 3 + 1]);
    for (let i = 0; i < n; i += 1) {
      const bark = uv[i * 2] < 0;
      for (let k = 0; k < 3; k += 1) it.c[i * 3 + k] = bark ? Math.min(1, toLinear(c[i * 3 + k]) / mean.bark) : c[i * 3 + k] / top[k];
      if (bark) { it.tile[i] = 'bark'; it.uv.push(Math.min(1, it.p[i * 3 + 1] / high), Math.atan2(it.nrm[i * 3], it.nrm[i * 3 + 2]) / 6.2832 + 0.5); } else it.uv.push(uv[i * 2], uv[i * 2 + 1]);
    }
    it.tint = top.some((t) => t > 1.001) ? top : null;
  } else {
    it.uv = Array.from(uv);
    it.frames = read(path.join(low, `${id}.i8`), Int8Array);
    it.amp = j.amp;
    it.beat = j.beat;
    it.move = about[id].move ?? 'walk';
  }
  items.push(it);
});
await Promise.all(items.map(async (it) => {
  const t = await picture(path.join(low, `${it.id}.png`));
  if (it.tint) for (let i = 0; i < t.data.length; i += 4) for (let k = 0; k < 3; k += 1) t.data[i + k] = Math.round(255 * Math.min(1, toSrgb(toLinear(t.data[i + k] / 255) * it.tint[k])));
  tiles[`@${it.id}`] = t;
}));

/** Eight moments of a movement, as steps away from the model at rest. */
function moments(id, build, rest, moved) {
  const at = Array.from({ length: 8 }, (_, f) => { const p = new Prop(id); build(p, f / 8); return p.p.map((v, i) => v - moved[i % 3] - rest[i]); });
  const amp = Math.max(1e-6, ...at.map((f) => f.reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
  return { frames: Int8Array.from(at.flat(), (v) => Math.round((v / amp) * 127)), amp: +amp.toFixed(6) };
}

const later = ['savanna', 'camp', 'park', 'rides']; // the second pack
for (const file of ['small', 'garden', 'farm', 'climb', 'nest', 'lost', 'dig', 'relics', 'abyss', ...later]) { // eslint-disable-line no-restricted-syntax
  const all = (await import(`./props/${file}.mjs`)).default; // eslint-disable-line no-await-in-loop
  Object.entries(all).forEach(([id, [name, build, life]]) => {
    const p = new Prop(id);
    build(p, 0);
    p.finish({ rays: 48 });
    const n = p.p.length / 3;
    const uv = p.uv.map((v, i) => Math.min(1, Math.max(0, i % 2 ? 1 - v : v)));
    items.push({
      id, name, pack: later.includes(file) ? 1 : 0, n, prop: true, p: Float32Array.from(p.p), nrm: Float32Array.from(p.n), uv, c: Float32Array.from(p.c, (v, i) => Math.min(1, v / mean[p.tile[Math.floor(i / 3)]])), rough: Float32Array.from({ length: n }, (_, i) => p.rm[i * 2]), metal: Float32Array.from({ length: n }, (_, i) => p.rm[i * 2 + 1]), index: Uint32Array.from(p.index), tile: p.tile, ...(life ? { ...moments(id, build, p.p, p.moved), ...life } : {}),
    });
  });
}

// ---- atlas: shelves, tallest first, with edges repeated so that small copies do not bleed ----
const W = 4096;
const G = 8;
const used = new Set(items.flatMap((it) => [...new Set(it.tile)]));
const order = Object.keys(tiles).filter((k) => used.has(k)).sort((a, b) => tiles[b].height - tiles[a].height || tiles[b].width - tiles[a].width);
let [x, y, row] = [0, 0, 0];
order.forEach((k) => {
  const t = tiles[k];
  if (x + t.width + G * 2 > W) { x = 0; y += row; row = 0; }
  t.x = x + G; t.y = y + G;
  x += t.width + G * 2;
  row = Math.max(row, t.height + G * 2);
});
const H = Math.ceil((y + row) / 256) * 256;
const px = Buffer.alloc(W * H * 4);
order.forEach((k) => {
  const t = tiles[k];
  for (let j = -G; j < t.height + G; j += 1) {
    for (let i = -G; i < t.width + G; i += 1) {
      const s = (Math.min(t.height - 1, Math.max(0, j)) * t.width + Math.min(t.width - 1, Math.max(0, i))) * 4;
      t.data.copy(px, ((t.y + j) * W + t.x + i) * 4, s, s + 4);
    }
  }
});
await sharp(px, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 84, alphaQuality: 80, effort: 5, exact: true }).toFile(path.join(out, 'atlas.webp'));

// ---- plants from afar: fewer but larger leaves, and a simpler stem ----
function farPlant(item, want) {
  const it = item;
  const root = Uint32Array.from({ length: it.n }, (_, i) => i);
  const find = (i) => { let r = i; while (root[r] !== r) { root[r] = root[root[r]]; r = root[r]; } return r; };
  for (let i = 0; i < it.index.length; i += 3) { const a = find(it.index[i]); root[find(it.index[i + 1])] = a; root[find(it.index[i + 2])] = a; }
  const parts = new Map();
  for (let i = 0; i < it.index.length; i += 3) { const r = find(it.index[i]); if (!parts.has(r)) parts.set(r, []); parts.get(r).push(it.index[i], it.index[i + 1], it.index[i + 2]); }
  const leaves = [...parts.values()].filter((t) => t.length <= 36);
  const stem = Uint32Array.from([...parts.values()].filter((t) => t.length > 36).flat());
  const total = leaves.reduce((s, t) => s + t.length, 0);
  const share = Math.min(1, Math.max(0.24, (want * 0.75) / Math.max(1, total)));
  let thin = [];
  if (stem.length) { [thin] = MeshoptSimplifier.simplify(stem, it.p, 3, Math.max(90, Math.round((stem.length / 3) * 0.2) * 3), 0.08, ['Prune']); if (thin.length > stem.length * 0.5) [thin] = MeshoptSimplifier.simplifySloppy(stem, it.p, 3, null, Math.round((stem.length / 3) * 0.25) * 3, 0.2); }
  const out = [...thin];
  const grow = Math.min(2.1, 1 / Math.sqrt(share));
  const extra = { p: [], nrm: [], uv: [], c: [], rough: [], metal: [], tile: [] };
  let n = it.n;
  let sum = 0;
  leaves.forEach((tris) => {
    sum += share;
    if (sum < 1 && share < 1) return;
    sum -= 1;
    const own = [...new Set(tris)];
    const mid = [0, 1, 2].map((k) => own.reduce((s, v) => s + it.p[v * 3 + k], 0) / own.length);
    const to = new Map(own.map((v, i) => [v, n + i]));
    own.forEach((v) => {
      for (let k = 0; k < 3; k += 1) { extra.p.push(mid[k] + (it.p[v * 3 + k] - mid[k]) * grow); extra.nrm.push(it.nrm[v * 3 + k]); extra.c.push(it.c[v * 3 + k]); }
      extra.uv.push(it.uv[v * 2], it.uv[v * 2 + 1]);
      extra.rough.push(it.rough[v]);
      extra.metal.push(it.metal[v]);
      extra.tile.push(it.tile[v]);
    });
    tris.forEach((v) => out.push(to.get(v)));
    n += own.length;
  });
  ['p', 'nrm', 'uv', 'c', 'rough', 'metal'].forEach((k) => { const a = new Float32Array(it[k].length + extra[k].length); a.set(it[k]); a.set(extra[k], it[k].length); it[k] = a; });
  it.tile = [...it.tile, ...extra.tile];
  it.n = n;
  return Uint32Array.from(out);
}

// ---- streams ----
const packs = ['items', 'savanna'].map((name) => ({ name, streams: { pos: [], nrm: [], uv: [], col: [], index: [], anim: [] }, verts: 0, indices: 0, animated: 0 }));
const list = [];
items.sort((a, b) => a.pack - b.pack).forEach((it) => {
  const pack = packs[it.pack];
  const { streams, verts, indices, animated } = pack;
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < it.n * 3; i += 1) { lo[i % 3] = Math.min(lo[i % 3], it.p[i]); hi[i % 3] = Math.max(hi[i % 3], it.p[i]); }
  const reach = Math.max(...lo.map(Math.abs), ...hi.map(Math.abs));

  // the far version: a second list of triangles over the same points
  const want = Math.max(60, Math.round((it.index.length / 3) * 0.22)) * 3;
  let far = it.index;
  if (it.foliage && it.index.length > 900) far = farPlant(it, want);
  else if (it.index.length > want * 1.3) {
    [far] = MeshoptSimplifier.simplify(it.index, it.p, 3, want, 0.05, ['Prune']);
    if (far.length > want * 1.7) [far] = MeshoptSimplifier.simplifySloppy(it.index, it.p, 3, null, want, 0.12);
    if (far.length < 30) far = it.index;
  }
  const near = Uint32Array.from(it.index); // best triangle order for the full version, in the old numbering
  const [first, some] = MeshoptEncoder.reorderMesh(near, true, false);
  const back = new Uint32Array(some);
  first.forEach((v, i) => { if (v !== 0xffffffff) back[v] = i; });
  const both = new Uint32Array(near.length + far.length);
  both.set(near.map((v) => back[v]));
  both.set(far, near.length);
  const [remap, count] = MeshoptEncoder.reorderMesh(both, false, false); // then number the points in the order they are met
  if (both.some((v) => v >= count)) throw new Error(`${it.id}: a triangle points outside the model`);
  const pos = new Int16Array(count * 4);
  const nrm = new Int8Array(count * 4);
  const uv = new Uint16Array(count * 2);
  const col = new Uint8Array(count * 4);
  const anim = it.frames ? new Int8Array(count * 32) : null;
  for (let i = 0; i < it.n; i += 1) {
    const r = remap[i];
    if (r !== 0xffffffff) {
      const t = tiles[it.tile[i]];
      for (let k = 0; k < 3; k += 1) {
        pos[r * 4 + k] = Math.max(-32767, Math.min(32767, Math.round((it.p[i * 3 + k] / reach) * 32767)));
        nrm[r * 4 + k] = Math.round(it.nrm[i * 3 + k] * 127);
        col[r * 4 + k] = Math.round(Math.sqrt(Math.min(1, Math.max(0, it.c[i * 3 + k]))) * 255);
        if (anim) for (let f = 0; f < 8; f += 1) anim[(f * count + r) * 4 + k] = it.frames[(f * it.n + i) * 3 + k];
      }
      nrm[r * 4 + 3] = Math.round(it.metal[i] * 127);
      col[r * 4 + 3] = Math.round(it.rough[i] * 255);
      uv[r * 2] = Math.round(((t.x + 0.5 + it.uv[i * 2] * (t.width - 1)) / W) * 65535);
      uv[r * 2 + 1] = Math.round(((t.y + 0.5 + it.uv[i * 2 + 1] * (t.height - 1)) / H) * 65535);
    }
  }
  streams.pos.push(pos); streams.nrm.push(nrm); streams.uv.push(uv); streams.col.push(col); streams.index.push(both);
  const e = {
    id: it.id, name: it.name, lo: lo.map((v) => +v.toFixed(5)), hi: hi.map((v) => +v.toFixed(5)), reach: +reach.toFixed(6), v: [verts, count], i: [indices, it.index.length], far: [indices + it.index.length, far.length],
  };
  if (it.foliage) e.foliage = true;
  if (anim) { e.anim = { at: animated, amp: it.amp, beat: +it.beat.toFixed(3) }; e.move = it.move; pack.animated += count * 8; streams.anim.push(anim); }
  if (it.pack) e.pack = it.pack;
  if (!it.prop && !it.pack) e.from = 'floridamon';
  list.push(e);
  pack.verts += count;
  pack.indices += both.length;
});
const own = new Set(['cow', 'calf', 'pig', 'piglet', 'sheep', 'lamb', 'goat', 'dog', 'cat', 'hen', 'rooster', 'chick']);
list.forEach((e) => { if (own.has(e.id)) delete e.from; });

const join = (a, T) => { const r = new T(a.reduce((s, q) => s + q.length, 0)); let o = 0; a.forEach((q) => { r.set(q, o); o += q.length; }); return r; };
const u32 = (...v) => Buffer.from(Uint32Array.from(v).buffer);
packs.forEach(({ name, streams, verts }) => {
  const raw = { pos: [join(streams.pos, Int16Array), 8], nrm: [join(streams.nrm, Int8Array), 4], uv: [join(streams.uv, Uint16Array), 4], col: [join(streams.col, Uint8Array), 4], anim: [join(streams.anim, Int8Array), 4] };
  const views = {};
  const chunks = [];
  let at = 0;
  const push = (part, enc, count, stride) => { views[part] = { offset: at, length: enc.length, count, stride }; const pad = Buffer.alloc((4 - (enc.length % 4)) % 4); chunks.push(Buffer.from(enc), pad); at += enc.length + pad.length; };
  Object.entries(raw).forEach(([k, [a, stride]]) => { const b = new Uint8Array(a.buffer); push(k, MeshoptEncoder.encodeVertexBuffer(b, b.length / stride, stride), b.length / stride, stride); });
  const ix = join(streams.index, Uint32Array);
  push('index', MeshoptEncoder.encodeIndexBuffer(new Uint8Array(Uint16Array.from(ix).buffer), ix.length, 2), ix.length, 2);
  const head = Buffer.from(JSON.stringify({ asset: { version: '2.0', generator: 'beetle-ball pack' }, buffers: [{ byteLength: at }], extras: { views } }));
  const headPad = Buffer.alloc((4 - (head.length % 4)) % 4, 32);
  const total = 12 + 8 + head.length + headPad.length + 8 + at;
  writeFileSync(path.join(out, `${name}.glb.txt`), Buffer.concat([u32(0x46546c67, 2, total), u32(head.length + headPad.length, 0x4e4f534a), head, headPad, u32(at, 0x004e4942), ...chunks]).toString('base64'));
  console.log(`${name}: ${verts} points, ${ix.length / 3} triangles with those for far away, ${(total / 1e6).toFixed(2)} MB`);
});
writeFileSync(path.join(out, 'beetle.glb.txt'), readFileSync(new URL('out/beetle.glb', import.meta.url)).toString('base64'));
writeFileSync(path.join(out, 'items.json'), `[\n${list.map((e) => JSON.stringify(e)).join(',\n')}\n]\n`);
console.log(`${list.length} items, atlas ${W}x${H}, ${(readFileSync(path.join(out, 'atlas.webp')).length / 1e6).toFixed(2)} MB`);

// The underground as you see it: earth and rock in layers, pools of light, lava, and what floats in the dark air.
// Surfaces show their inner side only: an eye that is inside the rock looks straight through it into the cave.
import * as THREE from 'three';
import {
  LAVA, PLACES, SHAFTS, TOP, level,
} from './deep.js';
import { HASH, LOOSE } from './ground.js';
import { clamp, lerp, random } from './util.js';

/**
 * How each of the seven places looks. rock: two colours in layers, floor: two colours in patches, dim: brightness there without any lamp, vein: glowing cracks.
 * The rest is the air: see MOODS in level.js for what the names mean.
 */
export const DEPTHS = [
  { rock: ['#a87a50', '#855c3a'], floor: ['#a97c52', '#8a6240'], dim: [1, 1, 1], vein: '#000000', slab: 0 },
  { rock: ['#c08e60', '#96653f'], floor: ['#bb8a5c', '#9a7048'], dim: [1.25, 1.15, 1.0], vein: '#000000', slab: 0, sun: [0.3, 1, 0.35], power: 2.0, light: '#ffe6c4', sky: ['#7d6654', '#a8876a', '#d8ae80'], fog: '#4a2e1c', ground: '#8a6646', ambient: 1.25, haze: 0.13 },
  { rock: ['#7d6858', '#5f5149'], floor: ['#86705c', '#665548'], dim: [1.1, 1.08, 1.1], vein: '#000000', slab: 0, sun: [-0.3, 1, 0.4], power: 1.9, light: '#fff0dc', sky: ['#5d5a68', '#85808a', '#b5a596'], fog: '#2c2830', ground: '#6e5c4c', ambient: 1.3, haze: 0.036 },
  { rock: ['#d9b27a', '#ac7a4e'], floor: ['#d6b27e', '#b38d5e'], dim: [1.2, 1.12, 1.0], vein: '#000000', slab: 0, sun: [0.4, 1, 0.3], power: 2.2, light: '#ffeccb', sky: ['#7a6550', '#ab8d68', '#e0bb88'], fog: '#5a4128', ground: '#94744e', ambient: 1.2, haze: 0.016 },
  { rock: ['#8fa79a', '#5f7f78'], floor: ['#c2b48e', '#98a088'], dim: [1.08, 1.15, 1.02], vein: '#000000', slab: 1, sun: [-0.35, 1, 0.3], power: 2.1, light: '#e4fff2', sky: ['#3d6a6c', '#649c92', '#9ccdb4'], fog: '#24494a', ground: '#5d8274', ambient: 1.25, haze: 0.0098 },
  { rock: ['#9a8cb8', '#6c6796'], floor: ['#9c93b4', '#74809c'], dim: [1.12, 1.08, 1.2], vein: '#000000', slab: 0, sun: [0.25, 1, -0.4], power: 2.0, light: '#ece4ff', sky: ['#5a5282', '#8a7fb4', '#a4c0d8'], fog: '#332e5c', ground: '#5e5c98', ambient: 1.3, haze: 0.0088 },
  { rock: ['#7d605a', '#524447'], floor: ['#84696a', '#5d4c4c'], dim: [1.3, 1.0, 0.88], vein: '#ff6a18', slab: 0, sun: [0.3, 1, 0.45], power: 2.3, light: '#ffd9b4', sky: ['#6e3a2c', '#b8603c', '#ffa860'], fog: '#6a2412', ground: '#b8603a', ambient: 1.2, haze: 0.0058 },
];

const TILE = 512; // points across the light map of one place
const ACROSS = 3;
const DUST = 260;

/** A thing's light, or null: [colour, how far it shines against its own size, strength]. */
const lamp = (t) => t.k.shine ?? null;

export default class Cave {
  constructor(ground, rock) {
    this.soil = ground.soil;
    this.group = new THREE.Group();
    const linear = (hex) => new THREE.Color(hex);
    this.shared = {
      ...ground.shared,
      uRock: { value: rock },
      uGlow: { value: null },
      uLamp: { value: new THREE.Vector4() }, // colour and reach of the light the ball carries
      uRockA: { value: DEPTHS.map((d) => linear(d.rock[0])) },
      uRockB: { value: DEPTHS.map((d) => linear(d.rock[1])) },
      uFloorA: { value: DEPTHS.map((d) => linear(d.floor[0])) },
      uFloorB: { value: DEPTHS.map((d) => linear(d.floor[1])) },
      uVein: { value: DEPTHS.map((d) => linear(d.vein)) },
      uKind: { value: PLACES.map((p, i) => new THREE.Vector2(i ? Math.max(1.2, p.r / 6) : 1, DEPTHS[i].slab)) }, // how large its patterns are, paved or not
    };
    this.look = this.rockLook();
    this.wet = this.pools();
    this.dust = this.motes();
    this.halos = this.shines();
    this.shapes = {};
  }

  /** things: everything placed, with its light. */
  build(land, side, things, seed) {
    this.land = land;
    this.side = side;
    this.shapes[side] ??= this.shape(land);
    const { squares, water } = this.shapes[side];
    this.squares = squares;
    this.lit = things.filter((t) => lamp(t));
    this.paint(land, side, things, seed);
    this.group.clear();
    this.group.add(...squares.map((s) => s.mesh), water, this.dust, this.halos);
  }

  // ---- floors, walls and roofs ----

  shape(land) {
    const squares = [];
    const pool = { at: [], deep: [], hot: [], index: [] };
    const last = land.grids.length - 1;
    land.grids.forEach((g, n) => {
      if (n === last) return; // solid
      const {
        nx, nz, cell, h, roof, open,
      } = g;
      const wide = 40;
      const [u0, v0] = [(n % ACROSS) / ACROSS, Math.floor(n / ACROSS) / 2];
      const map = (x, z) => [u0 + (0.5 + ((x - g.x0) / ((nx - 1) * cell)) * (TILE - 1)) / TILE / ACROSS, v0 + (0.5 + ((z - g.z0) / ((nz - 1) * cell)) * (TILE - 1)) / TILE / 2];
      const o = [0, 0, 0];
      const add = (parts, k, y, i, j, upper) => {
        const key = upper ? -k - 1 : k;
        const got = parts.at.get(key);
        if (got !== undefined && Math.abs(parts.p[got * 3 + 1] - y) < 1e-6) return got;
        const [x, z] = [g.x0 + i * cell, g.z0 + j * cell];
        const id = parts.p.length / 3;
        parts.p.push(x, y, z);
        if (upper) o.fill(0); else land.normal(x, z, o);
        parts.n.push(...o);
        parts.m.push(...map(x, z));
        const here = n === 0 && Math.hypot(x, z) < 1.75 && y > -0.5 ? 0 : n + 1;
        const place = y > TOP - 0.03 ? 0 : here + (y < PLACES[n + 1].low * 1.03 ? 1 : 0); // the shafts are lined with what comes below
        // corners are darker, and so are walls towards the top
        const near = clamp(open[k] / (PLACES[n + 1].r * 0.1 * (n ? 1 : 0.35)), -1.5, 1);
        parts.z.push(place, upper ? 0.72 + 0.2 * near : 0.8 + 0.2 * near);
        parts.at.set(key, id);
        return id;
      };
      for (let b = 0; b < nz - 1; b += wide) {
        for (let a = 0; a < nx - 1; a += wide) {
          const parts = {
            p: [], n: [], m: [], z: [], index: [], at: new Map(), roofs: [],
          };
          let [low, high] = [Infinity, -Infinity];
          for (let j = b; j < Math.min(b + wide, nz - 1); j += 1) {
            for (let i = a; i < Math.min(a + wide, nx - 1); i += 1) {
              const [mx, mz] = [g.x0 + (i + 0.5) * cell, g.z0 + (j + 0.5) * cell];
              if ([[0, 0], [-0.49, -0.49], [0.49, -0.49], [-0.49, 0.49], [0.49, 0.49]].some(([u, v]) => land.grid(mx + u * cell, mz + v * cell) === g)) { // one row over the edge, so that no gap is left
                const k = j * nx + i;
                const c = [k, k + 1, k + nx, k + nx + 1];
                const hs = c.map((q) => h[q]);
                const rs = c.map((q) => roof[q]);
                const grass = n === 0 && Math.hypot(mx, mz) < 6;
                if (hs.some((v, q) => v < TOP - 0.001 && rs[q] > v - cell) || (grass && !rs.some((v) => Number.isFinite(v)))) {
                  const at = c.map((q, e) => add(parts, q, h[q], i + (e & 1), j + (e >> 1), false)); // eslint-disable-line no-bitwise
                  parts.index.push(at[0], at[2], at[1], at[2], at[3], at[1]);
                  hs.forEach((v) => { if (v < TOP - 0.001) { low = Math.min(low, v); high = Math.max(high, v); } });
                }
                if (rs.some((v, q) => Number.isFinite(v) && v > hs[q] - 0.02)) { // the roof, seen from below; it ends in the rock
                  const least = Math.min(...rs.filter((v) => Number.isFinite(v)));
                  const at = c.map((q, e) => add(parts, q, rs[e] === Infinity ? TOP + 0.02 : Math.max(rs[e], least - cell * 3), i + (e & 1), j + (e >> 1), true)); // eslint-disable-line no-bitwise
                  parts.roofs.push([at[0], at[1], at[2]], [at[2], at[1], at[3]]);
                  high = Math.max(high, Math.min(TOP, Math.max(...rs)));
                  if (grass) { // and the grass over it
                    const lid = c.map((q, e) => add(parts, q + nx * nz, TOP, i + (e & 1), j + (e >> 1), false)); // eslint-disable-line no-bitwise
                    lid.forEach((v) => { parts.n[v * 3] = 0; parts.n[v * 3 + 1] = 1; parts.n[v * 3 + 2] = 0; });
                    parts.index.push(lid[0], lid[2], lid[1], lid[2], lid[3], lid[1]);
                  }
                }
                const wet = land.water(mx, mz);
                if (Math.min(...hs) < wet && hs[0] < TOP - 0.1) {
                  const q = pool.at.length / 3;
                  [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([u, v], e) => { pool.at.push(mx + (u - 0.5) * cell, wet, mz + (v - 0.5) * cell); pool.deep.push(wet - hs[e]); pool.hot.push(wet === LAVA ? 1 : 0); });
                  pool.index.push(q, q + 2, q + 1, q + 2, q + 3, q + 1);
                }
              }
            }
          }
          parts.roofs.forEach((t) => {
            const [p, q, r] = t.map((v) => parts.p.slice(v * 3, v * 3 + 3));
            const [e, f] = [q.map((v, i) => v - p[i]), r.map((v, i) => v - p[i])];
            const c = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
            t.forEach((v) => c.forEach((w, i) => { parts.n[v * 3 + i] += w; }));
            parts.index.push(...t);
          });
          if (parts.index.length) {
            const q = new THREE.BufferGeometry();
            q.setAttribute('position', new THREE.Float32BufferAttribute(parts.p, 3));
            q.setAttribute('normal', new THREE.Float32BufferAttribute(parts.n, 3));
            q.normalizeNormals();
            q.setAttribute('aMap', new THREE.Float32BufferAttribute(parts.m, 2));
            q.setAttribute('aPlace', new THREE.Float32BufferAttribute(parts.z, 2));
            q.setIndex(parts.index);
            q.computeBoundingSphere();
            const mesh = new THREE.Mesh(q, this.look);
            mesh.receiveShadow = true;
            mesh.name = 'cave';
            squares.push({ mesh, from: Number.isFinite(high) ? Math.floor(level(high)) : 0, to: Number.isFinite(low) ? Math.ceil(level(low)) : 0 });
          }
        }
      }
    });
    { // the meadow around the ant hole
      const far = 90;
      const q = new THREE.RingGeometry(5.7, far, 48, 1).rotateX(-Math.PI / 2).translate(0, TOP - 0.002, 0);
      const n = q.attributes.position.count;
      q.setAttribute('aMap', new THREE.Float32BufferAttribute(new Float32Array(n * 2).fill(0.0008), 2));
      q.setAttribute('aPlace', new THREE.Float32BufferAttribute(Array.from({ length: n * 2 }, (_, i) => (i % 2 ? 1 : 0)), 2));
      const mesh = new THREE.Mesh(q, this.look);
      mesh.receiveShadow = true;
      squares.push({ mesh, from: 0, to: 0 });
    }
    const w = new THREE.BufferGeometry();
    w.setAttribute('position', new THREE.Float32BufferAttribute(pool.at, 3));
    w.setAttribute('normal', new THREE.Float32BufferAttribute(pool.at.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    w.setAttribute('aDeep', new THREE.Float32BufferAttribute(pool.deep, 1));
    w.setAttribute('aHot', new THREE.Float32BufferAttribute(pool.hot, 1));
    w.setIndex(pool.index);
    const water = new THREE.Mesh(w, this.wet);
    water.name = 'pools';
    return { squares, water };
  }

  /** Light that lamps, mushrooms, crystals and lava throw on the ground, painted once for each run: one picture for all places, six tiles side by side. */
  paint(land, side, things, seed) {
    this.canvas ??= Object.assign(document.createElement('canvas'), { width: TILE * ACROSS, height: TILE * 2 });
    const g = this.canvas.getContext('2d', { willReadFrequently: true });
    const R = random(seed);
    const css = (rgb, a) => `rgba(${rgb.map((v) => Math.round(clamp(Math.sqrt(v / 4), 0, 1) * 255)).join()},${a})`;
    land.grids.slice(0, -1).forEach((grid, n) => {
      const [w, d] = [(grid.nx - 1) * grid.cell, (grid.nz - 1) * grid.cell];
      const base = DEPTHS[n + 1].dim;
      g.save();
      g.beginPath();
      g.rect((n % ACROSS) * TILE, Math.floor(n / ACROSS) * TILE, TILE, TILE);
      g.clip();
      g.translate((n % ACROSS) * TILE, Math.floor(n / ACROSS) * TILE);
      g.scale(TILE / w, TILE / d);
      g.translate(-grid.x0, -grid.z0);
      g.fillStyle = css(base, 1);
      g.fillRect(grid.x0, grid.z0, w, d);
      const blob = (x, z, r, rgb, a) => {
        const c = g.createRadialGradient(x, z, 0, x, z, r);
        c.addColorStop(0, css(rgb, a));
        c.addColorStop(0.35, css(rgb, a * 0.45));
        c.addColorStop(1, css(rgb, 0));
        g.fillStyle = c;
        g.fillRect(x - r, z - r, r * 2, r * 2);
      };
      for (let i = 0; i < 40; i += 1) { const dark = R() < 0.5 ? 0.25 : 1.7; blob(grid.x0 + R() * w, grid.z0 + R() * d, w * (0.05 + R() * 0.1), base.map((v) => v * dark), 0.32); }; // no place is evenly lit
      if (n === 0) blob(0, 0, 2.6, [1.6, 1.6, 1.6], 1); // daylight at the ant hole
      g.globalCompositeOperation = 'lighter';
      SHAFTS.forEach((s, i) => { if (i === n + 1) blob(s.x * side, s.z, s.r * 3, [0.9, 0.9, 0.8], 0.4); });
      this.lit.forEach((t) => { const [rgb, far, power] = lamp(t); blob(t.x, t.z, Math.max(grid.cell * 2, t.need * far), rgb.map((v) => v * 2), power); });
      g.globalCompositeOperation = 'source-over';
      g.restore();
    });
    { // lava lights what lies around it
      const { position, aHot } = this.shapes[side].water.geometry.attributes;
      const grid = land.grids[5];
      const [s, t] = [TILE / ((grid.nx - 1) * grid.cell), TILE / ((grid.nz - 1) * grid.cell)];
      g.save();
      g.beginPath();
      g.rect(TILE * 2, TILE, TILE, TILE);
      g.clip();
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < position.count; i += 52) {
        if (aHot.getX(i)) {
          const [x, y] = [TILE * 2 + (position.getX(i) - grid.x0) * s, TILE + (position.getZ(i) - grid.z0) * t];
          const c = g.createRadialGradient(x, y, 0, x, y, 34);
          c.addColorStop(0, css([2.6, 0.7, 0.12], 0.16));
          c.addColorStop(1, css([2.6, 0.7, 0.12], 0));
          g.fillStyle = c;
          g.fillRect(x - 34, y - 34, 68, 68);
        }
      }
      g.restore();
    }
    this.pixels = g.getImageData(0, 0, TILE * ACROSS, TILE * 2).data;
    const u = this.shared.uGlow;
    u.value?.dispose();
    u.value = new THREE.CanvasTexture(this.canvas);
    u.value.flipY = false;
    u.value.generateMipmaps = false;
    u.value.minFilter = THREE.LinearFilter;
  }

  /** The painted light at a spot, as a factor for each colour. */
  light(x, z, out) {
    const o = out;
    const { land } = this;
    const n = land.grids.indexOf(land.grid(x, z));
    if (n > 5) { o[0] = 1; o[1] = 1; o[2] = 1; return o; }
    const g = land.grids[n];
    const i = (n % ACROSS) * TILE + Math.round(((x - g.x0) / ((g.nx - 1) * g.cell)) * (TILE - 1));
    const j = Math.floor(n / ACROSS) * TILE + Math.round(((z - g.z0) / ((g.nz - 1) * g.cell)) * (TILE - 1));
    const k = (j * TILE * ACROSS + i) * 4;
    for (let c = 0; c < 3; c += 1) { const v = this.pixels[k + c] / 255; o[c] = v * v * 4; }
    return o;
  }

  rockLook() {
    const m = new THREE.MeshStandardMaterial({ roughness: 1 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.shared);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec2 aMap; attribute vec2 aPlace;
          uniform vec3 uRockA[7]; uniform vec3 uRockB[7]; uniform vec3 uFloorA[7]; uniform vec3 uFloorB[7]; uniform vec3 uVein[7]; uniform vec2 uKind[7];
          varying vec3 vAt; varying vec3 vUp; varying vec2 vMap; varying vec3 vRockA; varying vec3 vRockB; varying vec3 vFloorA; varying vec3 vFloorB; varying vec3 vVein; varying vec3 vKind;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vAt = position; vUp = normal; vMap = aMap;
          int place = int(aPlace.x + 0.5);
          vRockA = uRockA[place]; vRockB = uRockB[place]; vFloorA = uFloorA[place]; vFloorB = uFloorB[place]; vVein = uVein[place];
          vKind = vec3(uKind[place], aPlace.y);`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${HASH}
          uniform sampler2D uGrass; uniform sampler2D uSoil; uniform sampler2D uGravel; uniform sampler2D uRock; uniform sampler2D uGlow; uniform float uTile; uniform vec4 uBall; uniform vec4 uLamp; uniform float uTime;
          varying vec3 vAt; varying vec3 vUp; varying vec2 vMap; varying vec3 vRockA; varying vec3 vRockB; varying vec3 vFloorA; varying vec3 vFloorB; varying vec3 vVein; varying vec3 vKind;
          ${LOOSE}`)
        .replace('#include <map_fragment>', /* glsl */`
          vec3 dx = dFdx(vAt), dy = dFdy(vAt); // taken here, where every pixel passes
          vec3 up = normalize(vUp);
          float big = vKind.x;
          float bank = smoothstep(0.88, 0.7, up.y + (cloud(vAt.xz * 5.0 / big) - 0.5) * 0.14);
          vec3 c = vec3(0.0);
          vec3 hot = vec3(0.0);
          float shine = 0.0;
          float open = smoothstep(${(TOP - 0.05).toFixed(3)}, ${(TOP - 0.01).toFixed(3)}, vAt.y) * smoothstep(0.5, 0.9, up.y); // the meadow
          if (bank < 0.99) {
            vec3 soil = zoomed(uSoil, vAt.xz, dx.xz, dy.xz, 0.3) / vec3(0.149, 0.076, 0.035);
            float patch1 = cloud(vAt.xz * 0.5 / big + 3.0) * 0.65 + cloud(vAt.xz * 1.7 / big) * 0.35;
            c = soil * mix(vFloorA, vFloorB, smoothstep(0.35, 0.65, patch1));
            float stony = smoothstep(0.52, 0.66, cloud(vAt.xz * 0.9 / big + 17.0) + (cloud(vAt.xz * 6.0 / big) - 0.5) * 0.3);
            if (stony > 0.01) c = mix(c, zoomed(uGravel, vAt.xz, dx.xz, dy.xz, 0.24) / vec3(0.375, 0.295, 0.203) * mix(vFloorB, vRockA, 0.5) * 1.15, stony * 0.85);
            if (vKind.y > 0.5) { // old paving, worn and half buried
              vec2 q = vAt.xz / 1.9;
              q.x += 0.5 * mod(floor(q.y), 2.0);
              vec2 id = floor(q); vec2 f = fract(q);
              float edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
              float worn = cloud(vAt.xz * 0.22) * 0.7 + cloud(vAt.xz * 1.3) * 0.3;
              float slab = smoothstep(0.62, 0.45, worn);
              float tone = 0.78 + 0.44 * hash1(id);
              vec3 stone = zoomed(uRock, vAt.xz + id * 3.7, dx.xz, dy.xz, 0.5) / 0.23 * mix(vFloorA, vRockA, 0.25) * tone * (0.35 + 0.65 * smoothstep(0.015, 0.05, edge));
              c = mix(c, stone, slab);
            }
            if (open > 0.0) {
              vec3 grass = zoomed(uGrass, vAt.xz, dx.xz, dy.xz, 0.3);
              c = mix(c, grass * mix(vec3(0.75, 0.8, 0.6), vec3(1.1, 1.0, 0.7), cloud(vAt.xz * 0.6)), open);
            }
          }
          if (bank > 0.01) {
            int way = abs(up.y) > 0.62 ? 0 : abs(up.x) > abs(up.z) ? 1 : 2;
            vec2 wall = way == 0 ? vAt.xz : way == 1 ? vAt.zy : vAt.xy;
            vec2 wx = way == 0 ? dx.xz : way == 1 ? dx.zy : dx.xy, wy = way == 0 ? dy.xz : way == 1 ? dy.zy : dy.xy;
            vec3 rock = zoomed(uRock, wall, wx, wy, 0.55) / vec3(0.253, 0.231, 0.207);
            float warp = cloud(vAt.xz * 0.6 / big) * 1.4 + cloud(vAt.xz * 2.1 / big) * 0.4;
            float bed = vAt.y * 2.4 / big + warp;
            float line = fract(bed);
            float id = floor(bed);
            vec3 layer = mix(vRockA, vRockB, hash1(vec2(id, 7.0)));
            layer = mix(layer, mix(vRockA, vRockB, hash1(vec2(id + 1.0, 7.0))), smoothstep(0.86, 1.0, line));
            layer *= 0.82 + 0.36 * smoothstep(0.0, 0.16, line) * smoothstep(1.02, 0.9, line);
            if (way == 0) layer = mix(vRockA, vRockB, cloud(vAt.xz * 0.8 / big));
            layer = mix(layer, vFloorA * 0.8, smoothstep(0.6, 0.8, cloud(wall * 1.6 / big + 31.0)) * 0.6);
            c = mix(c, rock * layer, bank);
          }
          float dark = vKind.z;
          if (dot(vVein, vec3(1.0)) > 0.01) { // cracks that glow
            float crack = 0.0;
            vec2 p = (abs(up.y) > 0.5 ? vAt.xz : vec2(vAt.x + vAt.z, vAt.y)) * 0.13;
            p += (vec2(cloud(p * 3.0 + 4.0), cloud(p * 3.0 + 9.0)) - 0.5) * 0.7;
            float where = smoothstep(0.56, 0.78, cloud(p * 0.5 + 2.0));
            if (where > 0.0) {
              vec2 id = floor(p), f = p - id; // borders between broken slabs
              float d1 = 9.0, d2 = 9.0;
              for (int j = -1; j <= 1; j += 1) for (int i = -1; i <= 1; i += 1) { vec2 q = vec2(i, j); float d = length(q + hash2(id + q) - f); if (d < d1) { d2 = d1; d1 = d; } else d2 = min(d2, d); }
              float gap = d2 - d1;
              float pulse = 0.75 + 0.25 * sin(uTime * 1.1 + vAt.x * 0.21 + vAt.z * 0.17);
              crack = smoothstep(0.075, 0.02, gap) * where;
              hot = (vVein * 2.2 + vec3(0.5, 0.4, 0.1)) * crack * pulse + vVein * smoothstep(0.34, 0.0, gap) * where * 0.22;
            }
            c *= 1.0 - 0.5 * crack;
          }
          vec4 glow = textureLod(uGlow, vMap, 0.0);
          vec3 light = open > 0.5 ? vec3(1.0) : glow.rgb * glow.rgb * 4.0;
          vec3 off = vAt - uBall.xyz;
          float away = length(off) / uBall.w;
          light += uLamp.rgb * max(0.3, dot(up, -off) / max(length(off), 0.0001)) / (1.0 + away * away / (uLamp.w * uLamp.w));
          c *= light * dark;
          c /= max(1.0, dot(c, vec3(0.33)) * 1.5 * (1.0 - open)); // next to many lights the ground would turn white
          float near = 1.0 - smoothstep(0.1, 1.5, length(off.xz) / uBall.w);
          c *= 1.0 - 0.6 * near * near * smoothstep(2.4, 0.9, -off.y / uBall.w) * step(0.0, up.y);
          diffuseColor.rgb *= c;`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += hot;')
        .replace('#include <normal_fragment_maps>', /* glsl */`{
          float l = dot(c, vec3(0.33));
          vec3 sx = dFdx(-vViewPosition); vec3 sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal); vec3 r2 = cross(normal, sx);
          float det = dot(sx, r1);
          float dist = length(vViewPosition);
          float k = 0.009 * dist * smoothstep(30.0, 7.0, dist / uBall.w) / max(1.0, l * 2.0); // from afar it would only flicker
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(l) * r1 + dFdy(l) * r2) * k);
        }`);
    };
    return m;
  }

  // ---- lakes and lava ----

  pools() {
    const m = new THREE.MeshStandardMaterial({
      color: '#2f7f84', roughness: 0.06, metalness: 0.0, transparent: true, envMapIntensity: 1.3,
    });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.shared);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aDeep; attribute float aHot; varying float vDeep; varying float vHot; varying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vDeep = aDeep; vHot = aHot;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${HASH}
          uniform vec4 uBall; uniform float uTime; varying float vDeep; varying float vHot; varying vec3 vAt;
          vec2 ripple(vec2 p, float t) { return vec2(cos(p.x * 3.1 + p.y * 1.7 + t) + 0.7 * cos(p.x * 5.3 - p.y * 4.1 - t * 1.4), sin(p.y * 3.7 - p.x * 1.3 + t * 1.1) + 0.7 * sin(p.y * 6.1 + p.x * 3.3 + t * 1.6)); }`)
        .replace('#include <map_fragment>', /* glsl */`
          vec3 burn = vec3(0.0);
          float cover = 1.0;
          if (vHot > 0.5) {
            vec2 p = vAt.xz * 0.21;
            p += vec2(cloud(p * 1.3 + uTime * 0.05), cloud(p * 1.3 + 7.0 - uTime * 0.04)) * 1.3;
            float n = cloud(p + uTime * 0.03) * 0.6 + cloud(p * 2.7 - uTime * 0.05) * 0.4;
            float crust = smoothstep(0.5, 0.64, n);
            float seam = smoothstep(0.05, 0.0, abs(cloud(p * 1.9 + 3.0) - 0.5));
            float rim = smoothstep(1.4, 0.0, vDeep);
            burn = mix(vec3(2.6, 0.62, 0.06), vec3(3.2, 1.7, 0.3), smoothstep(0.42, 0.2, n)) * (1.0 - crust * 0.9) + vec3(2.4, 0.5, 0.05) * seam * crust + vec3(1.6, 0.7, 0.1) * rim;
            diffuseColor.rgb = vec3(0.03, 0.012, 0.01);
          } else {
            float foam = smoothstep(0.12, 0.0, vDeep + (cloud(vAt.xz * 1.6 + uTime * 0.2) - 0.5) * 0.16);
            diffuseColor.rgb = mix(mix(vec3(0.05, 0.42, 0.38), vec3(0.012, 0.10, 0.16), smoothstep(0.0, 2.2, vDeep)), vec3(0.55, 0.85, 0.8), foam * 0.6);
            burn = diffuseColor.rgb * 0.5; // it glows from below a little
            cover = smoothstep(-0.02, 0.4, vDeep);
          }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vHot > 0.5 ? 0.9 : 0.07;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += burn;')
        .replace('#include <normal_fragment_maps>', /* glsl */`{
          vec2 r = ripple(vAt.xz * 0.5, uTime * 1.2) * 0.03;
          vec2 off = vAt.xz - uBall.xz;
          float d = length(off);
          r += off / max(d, 0.001) * sin(d * 9.0 / max(uBall.w, 0.3) - uTime * 9.0) * 0.12 * smoothstep(5.0, 1.0, d / uBall.w) * step(uBall.y, vAt.y + uBall.w * 1.2);
          normal = normalize((viewMatrix * vec4(normalize(vec3(r.x, 1.0, r.y)), 0.0)).xyz);
        }`)
        .replace('#include <opaque_fragment>', `float edge = 1.0 - abs(dot(normal, normalize(vViewPosition)));
          diffuseColor.a = vHot > 0.5 ? 1.0 : mix(0.62, 0.96, smoothstep(0.1, 0.9, edge)) * cover;\n#include <opaque_fragment>`);
    };
    return m;
  }

  // ---- what floats in the air: dust, spores, embers ----

  motes() {
    const g = new THREE.BufferGeometry();
    const R = random(3);
    g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: DUST * 3 }, () => R()), 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 }, uSize: { value: 1 }, uBox: { value: 1 }, uMid: { value: new THREE.Vector3() }, uColour: { value: new THREE.Color() }, uRise: { value: 0 }, uStrong: { value: 0 },
      },
      vertexShader: /* glsl */`
        uniform float uTime, uSize, uBox, uRise; uniform vec3 uMid; varying float vA;
        void main() {
          vec3 p = position;
          vec3 drift = vec3(sin(uTime * 0.21 + p.y * 40.0), sin(uTime * 0.17 + p.x * 40.0), cos(uTime * 0.19 + p.z * 40.0)) * 0.05;
          p = fract(p + drift + vec3(0.0, uTime * uRise, 0.0) - uMid / uBox) - 0.5; // a box that travels along; what leaves on one side comes in on the other
          vec4 at = viewMatrix * vec4(uMid + p * uBox, 1.0);
          gl_Position = projectionMatrix * at;
          float rim = smoothstep(0.5, 0.34, max(max(abs(p.x), abs(p.y)), abs(p.z)));
          vA = rim * (0.45 + 0.55 * sin(uTime * (1.0 + position.x * 3.0) + position.z * 50.0));
          gl_PointSize = clamp(uSize * (0.5 + position.y) / -at.z, 1.0, 26.0);
        }`,
      fragmentShader: 'uniform vec3 uColour; uniform float uStrong; varying float vA; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d); gl_FragColor = vec4(uColour * a * a * max(vA, 0.0) * uStrong, 1.0); }',
    });
    const mesh = new THREE.Points(g, m);
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    return mesh;
  }

  /** A soft round shine about everything that gives light. */
  shines(room = 260) {
    const g = new THREE.PlaneGeometry(1, 1);
    this.haloTint = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4);
    g.setAttribute('aTint', this.haloTint);
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */`
        attribute vec4 aTint; varying vec2 vAt; varying vec3 vTint;
        void main() {
          vec4 at = viewMatrix * vec4(instanceMatrix[3].xyz, 1.0);
          at.xyz *= 1.0 - min(0.4, aTint.w * 0.35 / length(at.xyz)); // a little towards the eye, so that the thing does not cut it
          vAt = position.xy * 2.0; vTint = aTint.rgb;
          at.xy += position.xy * aTint.w;
          gl_Position = projectionMatrix * at;
        }`,
      fragmentShader: 'varying vec2 vAt; varying vec3 vTint; void main() { float d = 1.0 - min(1.0, length(vAt)); gl_FragColor = vec4(vTint * d * d * d, 1.0); }',
    });
    const mesh = new THREE.InstancedMesh(g, m, room);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    mesh.count = 0;
    return mesh;
  }

  /** v: how far down, as level() in deep.js counts. below: is the shaft to the next place open? */
  update(time, ball, camera, v, below) {
    const u = this.shared;
    u.uTime.value = time;
    u.uBall.value.set(ball.x, ball.y, ball.z, ball.size / 2);
    u.uTile.value = clamp(Math.log2(ball.size / 0.04), 0, 8) * 0.7;
    const k = Math.min(6, Math.round(v));
    const under = clamp(v * 1.6, 0, 1);
    u.uLamp.value.set(1.0 * under, 0.85 * under, 0.62 * under, 5.5);
    this.squares.forEach((s) => { s.mesh.visible = s.from <= Math.floor(v) + below && s.to >= Math.floor(v); });

    const dust = this.dust.material.uniforms;
    const D = ball.size;
    dust.uTime.value = time;
    dust.uBox.value = D * 15;
    dust.uSize.value = D * (k === 6 ? 60 : k === 5 ? 70 : 44) * (window.innerHeight / 700); // eslint-disable-line no-nested-ternary
    dust.uMid.value.set(ball.x, ball.y + D, ball.z).lerp(camera.position, 0.3);
    dust.uColour.value.set(['#fff2c0', '#ffce8a', '#cfd6ff', '#ffdf9a', '#9affdc', '#7fd0ff', '#ff8a30'][k]);
    dust.uRise.value = [0.01, 0.004, 0.004, 0.004, 0.006, 0.014, 0.03][k];
    dust.uStrong.value = [0.25, 0.4, 0.35, 0.45, 0.6, 0.95, 1.3][k];

    let n = 0;
    const m = new THREE.Matrix4();
    this.lit.forEach((t) => {
      if (!t.live || n >= 260 || t.need < D * 0.05) return;
      const d = Math.hypot(t.x - ball.x, t.y - ball.y, t.z - ball.z);
      if (d > D * 40 + t.need * 30) return;
      const [rgb, far, power] = lamp(t);
      this.halos.setMatrixAt(n, m.makeTranslation(t.x, t.y + t.k.middle[1] * t.scale, t.z));
      const beat = 1 + 0.12 * Math.sin(time * 2.2 + t.phase * 9);
      const s = 0.34 * power * beat * (t.k.halo ?? 1);
      this.haloTint.setXYZW(n, rgb[0] * s, rgb[1] * s, rgb[2] * s, t.need * lerp(2.2, far, 0.3));
      n += 1;
    });
    this.halos.count = n;
    this.halos.instanceMatrix.needsUpdate = true;
    this.haloTint.needsUpdate = true;
  }
}

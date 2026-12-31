// The land as you see it: grass, soil and gravel that stay sharp at every ball size, living grass, and the pond.
import * as THREE from 'three';
import { HALF } from './land.js';
import { MIRROR, SURFACE } from './mirror.js';
import { THROUGH, relief } from './maps.js';
import { clamp } from './util.js';

const GARDEN = 40; // metres across: this part is painted finer

export const HASH = /* glsl */`
float hash1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float cloud(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(hash1(i), hash1(i + vec2(1.0, 0.0)), f.x), mix(hash1(i + vec2(0.0, 1.0)), hash1(i + vec2(1.0)), f.x), f.y); }
`;

/** Surface pictures at the grain that suits the size of the ball (uTile). */
export const LOOSE = /* glsl */`
// two pieces of the picture, turned and shifted from spot to spot, so that it never shows its repeat
vec3 loose(sampler2D t, vec2 uv, vec2 dx, vec2 dy, float spot) {
  float i = floor(spot), f = spot - i;
  vec3 a = textureGrad(t, uv + sin(vec2(3.0, 7.0) * i) * 3.0, dx, dy).rgb;
  vec3 b = textureGrad(t, uv + sin(vec2(3.0, 7.0) * (i + 1.0)) * 3.0, dx, dy).rgb;
  return mix(a, b, smoothstep(0.2, 0.8, f - 0.15 * dot(a - b, vec3(1.0))));
}
vec3 zoomed(sampler2D t, vec2 at, vec2 dx, vec2 dy, float size) {
  float k = floor(uTile), f = smoothstep(0.25, 0.75, uTile - k);
  float s = 1.0 / (size * exp2(k));
  vec2 uv = at * s;
  float spot = cloud(uv * 0.37) * 9.0;
  vec3 c = f < 1.0 ? loose(t, uv, dx * s, dy * s, spot) : vec3(0.0);
  return f > 0.0 ? mix(c, loose(t, uv * 0.5, dx * s * 0.5, dy * s * 0.5, cloud(uv * 0.19 + 5.0) * 9.0), f) : c;
}
/** The relief that goes with a picture, at the same spots: lean, roughness, how open. */
vec4 pressed(sampler2D t, vec2 uv, vec2 dx, vec2 dy, float spot) {
  float i = floor(spot), f = smoothstep(0.3, 0.7, spot - i);
  return mix(textureGrad(t, uv + sin(vec2(3.0, 7.0) * i) * 3.0, dx, dy), textureGrad(t, uv + sin(vec2(3.0, 7.0) * (i + 1.0)) * 3.0, dx, dy), f);
}
vec4 felt(sampler2D t, vec2 at, vec2 dx, vec2 dy, float size) {
  float k = floor(uTile), f = smoothstep(0.25, 0.75, uTile - k);
  float s = 1.0 / (size * exp2(k));
  vec2 uv = at * s;
  vec4 c = f < 1.0 ? pressed(t, uv, dx * s, dy * s, cloud(uv * 0.37) * 9.0) : vec4(0.0);
  return f > 0.0 ? mix(c, pressed(t, uv * 0.5, dx * s * 0.5, dy * s * 0.5, cloud(uv * 0.19 + 5.0) * 9.0), f) : c;
}
/** Fine grain that never repeats to the eye: the shared noise at three sizes. x: tone, y: roughness, zw: lean */
vec4 grain(vec2 at) {
  float s = exp2(-floor(uTile));
  vec4 a = texture2D(uNoise, at * s * 0.61), b = texture2D(uNoise, at.yx * s * 0.137 + 0.31), c = texture2D(uNoise, at * s * 4.3 + 0.7);
  return vec4(a.r * 0.4 + b.r * 0.6, mix(a.g, c.r, 0.5), (a.ba - 0.5) + (c.ba - 0.5) * 0.8);
}
`;

const COMMON = /* glsl */`
uniform sampler2D uLay; uniform sampler2D uLayFine; // red gravel, green soil, blue dry grass
uniform sampler2D uTint; uniform sampler2D uTintFine;
uniform sampler2D uGrass;
uniform vec4 uBall; // place and radius
uniform float uTime;
uniform float uWild; // where the dry grass of the savanna ends: metres from the middle, or 0
float wild(vec2 p) { return (1.0 - smoothstep(uWild - 1.2, uWild + 1.2, length(p))) * step(1.0, uWild); }
vec3 painted(sampler2D all, sampler2D fine, vec2 p, vec3 none) {
  float out1 = max(abs(p.x), abs(p.y));
  if (out1 > ${HALF.toFixed(1)}) return none;
  float k = smoothstep(${(GARDEN / 2).toFixed(1)}, ${(GARDEN / 2 - 1.5).toFixed(1)}, out1);
  vec3 c = k < 1.0 ? textureLod(all, p / ${(HALF * 2).toFixed(1)} + 0.5, 0.0).rgb : vec3(0.0);
  return k > 0.0 ? mix(c, textureLod(fine, p / ${GARDEN.toFixed(1)} + 0.5, 0.0).rgb, k) : c;
}
/** How the grass changes from place to place, over metres and over tens of metres. */
vec3 meadow(vec2 p, vec3 lay, vec3 tint) {
  float a = cloud(p * 0.09 + 7.0), b = cloud(p * 0.31 + 3.0), c = cloud(p.yx * 1.1);
  float dry = wild(p);
  vec3 g = mix(mix(vec3(0.090, 0.150, 0.036), vec3(0.300, 0.190, 0.072), dry), mix(vec3(0.155, 0.205, 0.052), vec3(0.410, 0.262, 0.104), dry), a * 0.75 + b * 0.25);
  g = mix(g, mix(vec3(0.070, 0.135, 0.052), vec3(0.215, 0.172, 0.062), dry), smoothstep(0.55, 0.85, b) * 0.6);
  g *= 0.82 + 0.3 * c;
  g = mix(g, dot(g, vec3(0.3, 0.6, 0.1)) * vec3(1.75, 1.32, 0.45), lay.b * 0.72);
  return g * tint * tint * 4.0;
}
`;

/** Turns a lean along the ground (or a wall) into the light's terms, and lets the light from all around in only where a spot is open. */
export const LEAN = /* glsl */`{
  normal = normalize(normal - (viewMatrix * vec4(lean, 0.0)).xyz * leanFar);
}`;
export const OPEN = /* glsl */`
  reflectedLight.indirectDiffuse *= open; reflectedLight.indirectSpecular *= open; reflectedLight.directDiffuse *= mix(0.72, 1.0, open);`;

export function picture(url, loader = new THREE.TextureLoader()) {
  return loader.loadAsync(url).then((map) => {
    const t = map;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  });
}

export default class Ground {
  static async load() {
    const loader = new THREE.TextureLoader();
    const [grass, soil, gravel] = await Promise.all(['grass', 'soil', 'gravel'].map((n) => picture(`data/${n}.webp`, loader)));
    return new Ground(grass, soil, gravel);
  }

  constructor(grass, soil, gravel) {
    this.soil = soil;
    this.group = new THREE.Group();
    this.pools = []; // still waters: height, and a ball around each
    this.shared = {
      uGrassR: { value: null }, uSoilR: { value: null }, uGravelR: { value: null }, uNoise: { value: null },
      uLay: { value: null }, uLayFine: { value: null }, uTint: { value: null }, uTintFine: { value: null }, uGrass: { value: grass }, uSoil: { value: soil }, uGravel: { value: gravel }, uBall: { value: new THREE.Vector4() }, uTime: { value: 0 }, uOct: { value: 0 }, uTile: { value: 0 }, uWet: { value: 0 }, uLand: { value: null }, uGrid: { value: null }, uFrom: { value: null }, uLevel: { value: 0 }, uWild: { value: 0 }, uMid: { value: new THREE.Vector2() },
    };
    this.look = this.surfaceLook();
    this.wet = this.waterLook();
    this.shapes = new Map(); // the land and the water of each land, made once
    this.lawns = {}; // the grass, by the number of grids it has to look its height up in
  }

  /** Works out the relief of the pictures; needs the graphics chip. */
  prepare(renderer, noise, mirror) {
    const u = this.shared;
    [['uGrass', 1.0], ['uSoil', 1.5], ['uGravel', 1.35]].forEach(([k, strong]) => { u[`${k}R`].value = relief(renderer, u[k].value, 512, 512, { strong }); });
    u.uNoise.value = noise;
    Object.assign(u, mirror.uniforms);
  }

  // ---- the surface ----

  /** side: 1, or -1 for the mirrored land. things: everything placed, in the frame of the unmirrored land. paint: what the ground is made of there. */
  build(land, side, things, seed, blades, { paint, wild = 0 }) {
    if (!this.shapes.has(land)) this.shapes.set(land, this.shape(land));
    const { squares, map, water } = this.shapes.get(land);
    const level = water.position.y;
    const ball = water.geometry.boundingSphere.clone().translate(water.position);
    this.pools = land.ponds ? land.ponds.map(([x, z, r, place]) => ({ level, ball: new THREE.Sphere(new THREE.Vector3(x, level, z), r), water, place })) : [{ level, ball, water }];
    const u = this.shared;
    u.uLevel.value = level;
    u.uWild.value = wild;
    [['uLay', 'uTint', HALF * 2], ['uLayFine', 'uTintFine', GARDEN]].forEach(([a, b, span]) => {
      paint(span, 1024, side, things, seed).forEach((canvas, i) => {
        const t = new THREE.CanvasTexture(canvas);
        t.flipY = false;
        t.generateMipmaps = false;
        t.minFilter = THREE.LinearFilter;
        u[i ? b : a].value?.dispose();
        u[i ? b : a].value = t;
      });
    });
    u.uLand.value = map;
    u.uGrid.value = land.grids.map((g) => new THREE.Vector4(g.x0, g.z0, g.cell, g.nx));
    u.uFrom.value = land.grids.map((g) => new THREE.Vector2(g.nz, g.from));
    this.group.clear();
    this.group.add(...squares, water);
    if (blades) { const n = land.grids.length; this.lawns[n] ??= this.lawn(blades, n); this.grass = this.lawns[n]; this.group.add(this.grass); }
  }

  /** Meshes for the land, in squares so that what lies behind the view is not drawn; its heights for the grass; and the water in its hollows. */
  shape(land) {
    const sea = land.water();
    const squares = [];
    const pool = { at: [], deep: [], index: [] };
    let count = 0;
    land.grids.forEach((grid, level) => { const g = grid; g.from = count; count += g.nx * g.nz; if (level > 3) throw new Error('too many grids'); });
    const rows = Math.ceil(count / 256);
    const data = new Float32Array(256 * rows * 2);
    const o = [0, 0, 0];
    land.grids.forEach((g, level) => {
      const { nx, nz, cell, h } = g;
      const p = new Float32Array(nx * nz * 3);
      const nor = new Float32Array(nx * nz * 3);
      for (let j = 0; j < nz; j += 1) {
        for (let i = 0; i < nx; i += 1) {
          const k = j * nx + i;
          const [x, z] = [g.x0 + i * cell, g.z0 + j * cell];
          p.set([x, h[k], z], k * 3);
          land.normal(x, z, o);
          nor.set(o, k * 3);
          data[(g.from + k) * 2] = h[k];
          [, data[(g.from + k) * 2 + 1]] = o;
        }
      }
      const position = new THREE.BufferAttribute(p, 3);
      const normal = new THREE.BufferAttribute(nor, 3);
      const wide = level === 0 ? 40 : 32; // cells across a square
      for (let b = 0; b < nz - 1; b += wide) {
        for (let a = 0; a < nx - 1; a += wide) {
          const index = [];
          const box = new THREE.Box3();
          for (let j = b; j < Math.min(b + wide, nz - 1); j += 1) {
            for (let i = a; i < Math.min(a + wide, nx - 1); i += 1) {
              const [mx, mz] = [g.x0 + (i + 0.5) * cell, g.z0 + (j + 0.5) * cell];
              if (land.grid(mx, mz) === g) { // else a finer grid covers it
                const k = j * nx + i;
                index.push(k, k + nx, k + 1, k + nx, k + nx + 1, k + 1);
                const hs = [h[k], h[k + 1], h[k + nx], h[k + nx + 1]];
                box.expandByPoint(new THREE.Vector3(mx - cell / 2, Math.min(...hs), mz - cell / 2)).expandByPoint(new THREE.Vector3(mx + cell / 2, Math.max(...hs), mz + cell / 2));
                if (Math.min(...hs) < sea) {
                  const n = pool.at.length / 3;
                  [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([u, v], c) => { pool.at.push(mx + (u - 0.5) * cell, 0, mz + (v - 0.5) * cell); pool.deep.push(sea - hs[c]); });
                  pool.index.push(n, n + 2, n + 1, n + 2, n + 3, n + 1);
                }
              }
            }
          }
          if (index.length) {
            const q = new THREE.BufferGeometry();
            q.setAttribute('position', position);
            q.setAttribute('normal', normal);
            q.setIndex(index);
            q.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
            const mesh = new THREE.Mesh(q, this.look);
            mesh.receiveShadow = true;
            squares.push(mesh);
          }
        }
      }
    });
    const map = new THREE.DataTexture(data, 256, rows, THREE.RGFormat, THREE.FloatType);
    map.needsUpdate = true;
    const w = new THREE.BufferGeometry();
    w.setAttribute('position', new THREE.Float32BufferAttribute(pool.at, 3));
    w.setAttribute('normal', new THREE.Float32BufferAttribute(pool.at.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    w.setAttribute('aDeep', new THREE.Float32BufferAttribute(pool.deep, 1));
    w.setIndex(pool.index);
    w.computeBoundingSphere();
    const water = new THREE.Mesh(w, this.wet);
    water.position.y = sea;
    water.receiveShadow = true;
    return { squares, map, water };
  }

  surfaceLook() {
    const m = new THREE.MeshStandardMaterial({ roughness: 1 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.shared);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec3 vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vUp = normal;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${HASH}${COMMON}
          uniform sampler2D uSoil; uniform sampler2D uGravel; uniform sampler2D uGrassR; uniform sampler2D uSoilR; uniform sampler2D uGravelR; uniform sampler2D uNoise; uniform float uTile; uniform float uWet; uniform float uLevel;
          varying vec3 vAt; varying vec3 vUp;
${LOOSE}
/** Paving in rows of warm stones, with a band of another colour every few metres. pixel: its size on the ground. */
vec3 paving(vec2 p, float pixel, out float stone) {
  vec2 q = p / vec2(0.46, 0.23);
  q.x += 0.5 * mod(floor(q.y), 2.0);
  vec2 id = floor(q), f = (0.5 - abs(q - id - 0.5)) * vec2(0.46, 0.23);
  float k = hash1(id), band = step(0.8, fract(length(p) / 3.1));
  stone = mix(smoothstep(0.002, 0.012 + pixel, min(f.x, f.y)), 0.92, smoothstep(0.02, 0.12, pixel));
  vec3 c = mix(vec3(0.46, 0.33, 0.21), k > 0.72 ? vec3(0.56, 0.45, 0.32) : vec3(0.42, 0.25, 0.15), 0.75 * step(0.4, k) * smoothstep(0.4, 0.08, pixel) + 0.25);
  c = mix(c, vec3(0.36, 0.105, 0.055), band);
  return c * (0.86 + 0.28 * hash1(id + 7.0)) * mix(0.42, 1.0, stone);
}`)
        .replace('#include <map_fragment>', /* glsl */`
          vec3 dx = dFdx(vAt), dy = dFdy(vAt); // taken here, where every pixel passes
          vec3 lay = painted(uLay, uLayFine, vAt.xz, vec3(0.0, 0.0, 0.7));
          vec3 tint = painted(uTint, uTintFine, vAt.xz, vec3(0.5));
          vec3 up = normalize(vUp);
          float bank = smoothstep(0.86, 0.72, up.y + (cloud(vAt.xz * 5.0 + vAt.y * 3.0) - 0.5) * 0.16); // steep ground is bare earth and stone
          bank *= smoothstep(uLevel - 0.1, uLevel + 0.1, vAt.y);
          vec3 grass = zoomed(uGrass, vAt.xz, dx.xz, dy.xz, 0.3);
          float lumT = dot(grass, vec3(0.3, 0.6, 0.1));
          vec4 fine = grain(vAt.xz);
          vec3 g = meadow(vAt.xz, lay, tint) * (0.84 + 0.32 * fine.x);
          grass = g * (0.35 + lumT * 5.2) * mix(vec3(1.0), grass / max(lumT, 0.01), 0.25);
          float kS = 0.0, kG = 0.0, kP = 0.0, lumS = 0.12, dry = wild(vAt.xz);
          vec3 c = grass;
          vec3 warm = tint * 2.0;
          if (lay.g > 0.03) {
            vec3 soil = zoomed(uSoil, vAt.xz, dx.xz, dy.xz, 0.3);
            lumS = dot(soil, vec3(0.6));
            kS = smoothstep(0.32, 0.62, lay.g + (lumS - 0.12) * 0.7 + (cloud(vAt.xz * 1.7) - 0.5) * 0.3);
            soil *= mix(vec3(1.0), vec3(1.65, 1.08, 0.72), dry); // red earth
            c = mix(c, soil * mix(0.72, 1.3, cloud(vAt.xz * 0.6 + 20.0) * 0.6 + fine.x * 0.4) * warm, kS);
          }
          if (lay.r > 0.03) {
            vec3 gravel = zoomed(uGravel, vAt.xz, dx.xz, dy.xz, 0.24);
            kG = smoothstep(0.38, 0.66, lay.r + (dot(gravel, vec3(0.4)) - 0.18) * 0.6 + (cloud(vAt.xz * 2.3 + 9.0) - 0.5) * 0.24);
            if (uWild > 0.0 && dry < 0.5) {
              kP = smoothstep(0.42, 0.5, lay.r);
              kG = kP;
              float stone;
              gravel = paving(vAt.xz, length(vec4(dx.xz, dy.xz)), stone);
            }
            c = mix(c, gravel * mix(0.82, 1.15, cloud(vAt.xz * 0.45)) * warm, kG);
          }
          if (bank > 0.01) {
            bool east = abs(up.x) > abs(up.z);
            vec2 wall = east ? vAt.zy : vAt.xy;
            vec2 wx = east ? dx.zy : dx.xy, wy = east ? dy.zy : dy.xy;
            vec3 rock = zoomed(uGravel, wall, wx, wy, 0.42) * vec3(0.72, 0.62, 0.5);
            vec3 earth = zoomed(uSoil, wall, wx, wy, 0.42) * vec3(1.35, 1.2, 1.05) * mix(vec3(1.0), vec3(1.5, 0.95, 0.62), dry);
            float bed = cloud(vec2(wall.x * 0.7, wall.y * 4.5 + cloud(wall * 1.3) * 2.0)); // in layers
            rock = mix(earth, rock, smoothstep(0.42, 0.6, bed)) * (0.7 + 0.6 * cloud(wall * vec2(2.0, 8.0)));
            rock = mix(rock, g * 0.9, smoothstep(0.62, 0.8, cloud(wall * 1.9 + 31.0)) * 0.7); // moss
            c = mix(c, rock * warm, bank);
            kG = max(kG, bank);
          }
          // the relief of whatever covers this spot most
          vec3 lean = vec3(0.0);
          float open = 1.0, rough = 0.5;
          float far = length(vViewPosition) / uBall.w;
          float leanFar = smoothstep(90.0, 14.0, far); // from afar it would only flicker
          if (leanFar > 0.0) {
            if (bank > 0.5) {
              bool east = abs(up.x) > abs(up.z);
              vec4 r = east ? felt(uGravelR, vAt.zy, dx.zy, dy.zy, 0.42) : felt(uGravelR, vAt.xy, dx.xy, dy.xy, 0.42);
              vec2 e = (r.xy * 2.0 - 1.0 + fine.zw * 0.4) * 1.5;
              lean = east ? vec3(0.0, e.y, e.x) : vec3(e.x, e.y, 0.0);
              open = r.a; rough = r.b;
            } else {
              vec4 r = kG > 0.5 ? felt(uGravelR, vAt.xz, dx.xz, dy.xz, 0.24) : kS > 0.5 ? felt(uSoilR, vAt.xz, dx.xz, dy.xz, 0.3) : felt(uGrassR, vAt.xz, dx.xz, dy.xz, 0.3);
              vec2 e = (r.xy * 2.0 - 1.0) * (kP > 0.5 ? 0.3 : kG > 0.5 ? 1.25 : kS > 0.5 ? 1.35 : 0.75) + fine.zw * 0.55;
              lean = vec3(e.x, 0.0, e.y);
              open = r.a; rough = r.b;
            }
            open = mix(1.0, open, leanFar);
          }
          float under = smoothstep(uLevel + 0.12, uLevel - 0.02, vAt.y);
          c *= 1.0 - 0.5 * under;
          c *= 1.0 - uWet * mix(0.12, 0.45, max(kS, kG));
          vec3 off = vAt - uBall.xyz;
          float near = 1.0 - smoothstep(0.1, 1.5, length(off.xz) / uBall.w);
          c *= 1.0 - 0.6 * near * near * smoothstep(2.4, 0.9, -off.y / uBall.w);
          diffuseColor.rgb *= c;`)
        .replace('#include <roughnessmap_fragment>', `float bare = max(kS, kG);
          float puddle = uWet * bare * smoothstep(0.52, 0.72, fine.x * 0.6 + (1.0 - open) * 0.5 + lay.g * 0.1); // rain stays in the hollows
          float damp1 = max(uWet * bare * (1.0 - lumS), under * 0.7);
          float roughnessFactor = clamp(mix(mix(0.86, 0.94, bare) + (rough - 0.5) * 0.5 + (fine.y - 0.5) * 0.16, 0.42, damp1), 0.3, 1.0);
          roughnessFactor = mix(roughnessFactor, 0.09, puddle);
          diffuseColor.rgb *= 1.0 - 0.45 * puddle;
          lean *= 1.0 - puddle * 0.95;`)
        .replace('#include <normal_fragment_maps>', LEAN)
        .replace('#include <aomap_fragment>', OPEN);
    };
    return m;
  }

  // ---- grass: one square of tufts that travels with the ball, in two sizes that take over from each other ----

  lawn(N, grids) {
    const g = new THREE.InstancedBufferGeometry();
    const pos = [];
    const blade = [];
    for (let b = 0; b < 4; b += 1) {
      const pts = [[-1, 0], [1, 0], [-0.75, 0.5], [0.75, 0.5], [0, 1]];
      [[0, 1, 2], [2, 1, 3], [2, 3, 4]].forEach((t) => t.forEach((i) => { pos.push(pts[i][0], pts[i][1], 0); blade.push(b); }));
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((v, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('aBlade', new THREE.Float32BufferAttribute(blade, 1));
    const cells = new Float32Array(N * N * 2 * 3);
    let k = 0;
    for (let layer = 0; layer < 2; layer += 1) for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) { cells.set([i, j, layer], k); k += 3; }
    g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 3));
    g.instanceCount = N * N * 2;

    const m = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide });
    m.customProgramCacheKey = () => `lawn-${grids}`; // else the lawns of two levels would share one program
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.shared);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${HASH}${COMMON}
          attribute float aBlade; attribute vec3 aCell;
          uniform vec2 uMid; uniform highp sampler2D uLand; uniform vec4 uGrid[${grids}]; uniform vec2 uFrom[${grids}]; uniform float uOct; uniform float uLevel;
          varying vec3 vTone; varying float vSoft; varying float vTip;
          vec2 stored(int at) { return texelFetch(uLand, ivec2(at & 255, at >> 8), 0).rg; }
          /** Height of the land, and how level it is. */
          vec2 landAt(vec2 p) {
            for (int n = 0; n < ${grids}; n += 1) {
              vec4 g = uGrid[n];
              vec2 u = (p - g.xy) / g.z;
              if (n == ${grids - 1} || (u.x >= 0.0 && u.y >= 0.0 && u.x < g.w - 1.0 && u.y < uFrom[n].x - 1.0)) {
                u = clamp(u, vec2(0.0), vec2(g.w, uFrom[n].x) - 1.01);
                ivec2 i = ivec2(floor(u)); vec2 f = u - vec2(i);
                int w = int(g.w); int o = int(uFrom[n].y) + i.y * w + i.x;
                vec2 a = stored(o), b = stored(o + 1), c = stored(o + w), d = stored(o + w + 1);
                return f.x + f.y < 1.0 ? a + (b - a) * f.x + (c - a) * f.y : d + (c - d) * (1.0 - f.x) + (b - d) * (1.0 - f.y);
              }
            }
            return vec2(0.0);
          }`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
        .replace('#include <begin_vertex>', /* glsl */`
          float oct = floor(uOct) + aCell.z;
          float share = aCell.z > 0.5 ? smoothstep(0.0, 1.0, fract(uOct)) : 1.0 - smoothstep(0.0, 1.0, fract(uOct));
          float unit = 0.04 * exp2(oct);
          float gap = unit * ${(22 / N).toFixed(4)};
          vec2 mid = uMid / gap;
          vec2 id = aCell.xy + ${N.toFixed(1)} * floor((mid - aCell.xy) / ${N.toFixed(1)} + 0.5);
          vec2 rnd = hash2(id + oct * 17.0);
          vec2 root = (id + rnd) * gap;
          vec3 lay = painted(uLay, uLayFine, root, vec3(0.0, 0.0, 0.7));
          vec3 tint = painted(uTint, uTintFine, root, vec3(0.5));
          float bare = max(smoothstep(0.3, 0.12, max(lay.r, lay.g)), 0.0);
          float tall = mix(0.05, 0.46, smoothstep(0.2, 0.9, lay.b));
          float rnd3 = hash1(id * 1.7 + 3.1 + oct);
          float high = min(unit * mix(0.34, 0.62, rnd3) * (1.0 + 0.5 * lay.b), tall * (0.6 + 0.6 * rnd3));
          high *= bare * share * smoothstep(11.0, 7.0, length(root - uMid) / unit) * smoothstep(0.03, 0.12, high / unit);
          high *= step(rnd.x * 0.6 + rnd.y * 0.4, 0.45 + 0.5 * lay.b + 0.24 * cloud(root * 0.8));
          vec2 land = landAt(root);
          float y = land.x;
          high *= step(uLevel + 0.02, y) * smoothstep(0.74, 0.88, land.y);
          float turn = (rnd3 + aBlade * 0.27) * 6.2832;
          vec2 dir = vec2(cos(turn), sin(turn));
          float t = position.y;
          float wide = unit * 0.016 * (1.0 - 0.35 * t) * step(0.0001, high);
          vec2 lean = vec2(-dir.y, dir.x) * (0.22 + 0.3 * rnd.x);
          lean += vec2(sin(uTime * 1.6 + root.x * 2.0 / (unit * 20.0) + rnd.y * 2.0), cos(uTime * 1.3 + root.y * 2.0 / (unit * 20.0))) * 0.1;
          vec3 transformed = vec3(root.x, y, root.y);
          vec2 off = root - uBall.xz;
          float d = length(off) / uBall.w;
          float press = 1.0 - smoothstep(0.65, 1.7, d);
          lean += off / (d * uBall.w + 0.0001) * press * 1.6;
          high *= 1.0 - 0.75 * press;
          transformed.xz += dir * position.x * wide + (dir * (aBlade - 1.5) * 0.12 * unit * 0.4) + lean * high * t * t;
          transformed.y += high * t * (1.0 - 0.25 * dot(lean, lean) * t);
          vec3 tone = meadow(root, lay, tint);
          vTone = tone * mix(0.8, 2.3, t) * (0.75 + 0.5 * rnd.y);
          vSoft = 0.9 * t; vTip = t;
          vTone = mix(vTone, vTone * vec3(1.42, 1.12, 0.7), clamp(lay.b * 0.7 + (rnd3 - 0.6) * 0.5, 0.0, 1.0));`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vTone; varying float vSoft; varying float vTip;')
        .replace('#include <map_fragment>', 'diffuseColor.rgb = vTone;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.95, 0.5, vTip);')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${THROUGH}`)
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= mix(0.45, 1.0, vTip); reflectedLight.indirectSpecular *= vTip;')
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    };
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    return mesh;
  }

  // ---- water ----

  waterLook() {
    const m = new THREE.MeshStandardMaterial({ color: '#2f7f84', roughness: 0.06, metalness: 0.0, transparent: true, envMapIntensity: 1.2 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.shared);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aDeep; varying float vDeep; varying vec2 vAt; varying vec3 vWorld;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position.xz; vDeep = aDeep; vWorld = (modelMatrix * vec4(position, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${HASH}
          uniform vec4 uBall; uniform float uTime; varying float vDeep; varying vec2 vAt; varying vec3 vWorld; uniform sampler2D uNoise;
          ${MIRROR}
          vec2 ripple(vec2 p, float t) { return vec2(cos(p.x * 3.1 + p.y * 1.7 + t) + 0.7 * cos(p.x * 5.3 - p.y * 4.1 - t * 1.4) + 0.5 * cos(p.x * 11.0 + p.y * 9.0 + t * 2.1), sin(p.y * 3.7 - p.x * 1.3 + t * 1.1) + 0.7 * sin(p.y * 6.1 + p.x * 3.3 + t * 1.6) + 0.5 * sin(p.y * 12.0 - p.x * 8.0 - t * 1.9)); }`)
        .replace('#include <map_fragment>', /* glsl */`
          vec2 lean = vec2(0.0);
          float foam = smoothstep(0.07, 0.0, vDeep + (cloud(vAt * 6.0 + uTime * 0.2) - 0.5) * 0.08);
          diffuseColor.rgb = mix(mix(vec3(0.10, 0.32, 0.26), vec3(0.018, 0.12, 0.15), smoothstep(0.0, 0.7, vDeep)), vec3(0.75, 0.85, 0.82), foam * 0.7);`)
        .replace('#include <normal_fragment_maps>', /* glsl */`{
          vec2 fine = (texture2D(uNoise, vAt * 0.23 + uTime * 0.013).ba + texture2D(uNoise, vAt.yx * 0.31 - uTime * 0.017).ba - 1.0) * 0.16;
          vec2 r = ripple(vAt * 1.1, uTime * 1.2) * 0.022 + fine;
          vec2 off = vAt - uBall.xz;
          float d = length(off);
          r += off / max(d, 0.001) * sin(d * 9.0 / max(uBall.w, 0.3) - uTime * 9.0) * 0.12 * smoothstep(5.0, 1.0, d / uBall.w) * step(uBall.y, uBall.w * 1.2);
          normal = normalize((viewMatrix * vec4(normalize(vec3(r.x, 1.0, r.y)), 0.0)).xyz);
          lean = r;
        }`)
        .replace('#include <opaque_fragment>', `float edge = 1.0 - abs(dot(normal, normalize(vViewPosition)));
          diffuseColor.a = mix(0.5, 0.96, smoothstep(0.1, 0.9, edge)) * smoothstep(-0.02, 0.16, vDeep) + foam * 0.35;
          ${SURFACE}\n#include <opaque_fragment>`);
    };
    return m;
  }

  update(time, ball, camera, wet, yaw) {
    const u = this.shared;
    u.uTime.value = time;
    u.uWet.value = wet;
    u.uBall.value.set(ball.x, ball.y, ball.z, ball.size / 2);
    u.uMid.value.set(ball.x + Math.sin(yaw) * ball.size * 4.5, ball.z + Math.cos(yaw) * ball.size * 4.5);
    u.uOct.value = clamp(Math.log2(ball.size / 0.04), 0, 6.5);
    u.uTile.value = u.uOct.value * 0.7;
    if (this.grass) this.grass.visible = ball.size < 1.6;
  }
}

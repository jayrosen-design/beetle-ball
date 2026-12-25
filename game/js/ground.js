// The land as you see it: grass, soil and gravel that stay sharp at every ball size, living grass, and the pond.
import * as THREE from 'three';
import { HALF, POND, paintGround } from './level.js';
import { clamp } from './util.js';

const COMMON = /* glsl */`
uniform sampler2D uSplat;
uniform sampler2D uGrass;
uniform vec4 uBall; // place and radius
uniform float uTime;
`;

const HASH = /* glsl */`
float hash1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
`;

function picture(url, loader) {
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
    this.shared = {
      uSplat: { value: null }, uGrass: { value: grass }, uSoil: { value: soil }, uGravel: { value: gravel }, uBall: { value: new THREE.Vector4() }, uTime: { value: 0 }, uOct: { value: 0 }, uTile: { value: 0 }, uWet: { value: 0 }, uLand: { value: null }, uLevel: { value: POND.level }, uMid: { value: new THREE.Vector2() },
    };
  }

  // ---- the surface ----

  build(land, side, decks, blades) {
    this.clear();
    const { n, cell, half, h } = land;
    const g = new THREE.PlaneGeometry(1, 1, n - 1, n - 1);
    const p = g.attributes.position;
    const nor = g.attributes.normal;
    const o = [0, 0, 0];
    for (let j = 0; j < n; j += 1) {
      for (let i = 0; i < n; i += 1) {
        const [x, z] = [i * cell - half, j * cell - half];
        p.setXYZ(j * n + i, x, h[j * n + i], z);
        land.normal(x, z, o);
        nor.setXYZ(j * n + i, ...o);
      }
    }

    const splat = new THREE.CanvasTexture(paintGround(1024, side, decks));
    splat.flipY = false;
    splat.generateMipmaps = false;
    splat.minFilter = THREE.LinearFilter;
    this.shared.uSplat.value = splat;
    const map = new THREE.DataTexture(h, n, n, THREE.RedFormat, THREE.FloatType);
    map.needsUpdate = true;
    this.shared.uLand.value = map;

    // in squares, so that what lies behind the view is not drawn
    const look = this.surfaceLook();
    const parts = 5;
    const wide = (n - 1) / parts;
    for (let b = 0; b < parts; b += 1) {
      for (let a = 0; a < parts; a += 1) {
        const index = [];
        for (let j = b * wide; j < (b + 1) * wide; j += 1) for (let i = a * wide; i < (a + 1) * wide; i += 1) { const o0 = j * n + i; index.push(o0, o0 + n, o0 + 1, o0 + n, o0 + n + 1, o0 + 1); }
        const q = new THREE.BufferGeometry();
        q.setAttribute('position', p);
        q.setAttribute('normal', nor);
        q.setIndex(index);
        const half2 = (wide * cell) / 2;
        q.boundingSphere = new THREE.Sphere(new THREE.Vector3((a * 2 + 1) * half2 - half, 4, (b * 2 + 1) * half2 - half), half2 * 1.6);
        const mesh = new THREE.Mesh(q, look);
        mesh.receiveShadow = true;
        this.group.add(mesh);
      }
    }
    this.pond(side);
    if (blades) this.lawn(blades, land);
  }

  clear() {
    this.group.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); });
    this.group.clear();
    this.shared.uSplat.value?.dispose();
    this.shared.uLand.value?.dispose();
  }

  surfaceLook() {
    const m = new THREE.MeshStandardMaterial({ roughness: 1 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.shared);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${COMMON}
          uniform sampler2D uSoil; uniform sampler2D uGravel; uniform float uTile; uniform float uWet; uniform float uLevel;
          varying vec3 vAt;
          vec3 zoomed(sampler2D t, float size) {
            float k = floor(uTile);
            return mix(texture2D(t, vAt.xz / (size * exp2(k))).rgb, texture2D(t, vAt.xz / (size * exp2(k + 1.0))).rgb, smoothstep(0.0, 1.0, uTile - k));
          }`)
        .replace('#include <map_fragment>', /* glsl */`
          vec3 grass = zoomed(uGrass, 0.3);
          vec3 soil = zoomed(uSoil, 0.3);
          vec3 gravel = zoomed(uGravel, 0.24);
          vec3 wide = texture2D(uGrass, vAt.xz / 37.0, 3.0).rgb;
          vec3 wide2 = texture2D(uGrass, vAt.zx / 11.3, 3.5).rgb;
          float vary = dot(wide + wide2, vec3(0.5));
          vec2 su = vAt.xz / ${(HALF * 2).toFixed(1)} + 0.5;
          vec3 lay = abs(su.x - 0.5) < 0.5 && abs(su.y - 0.5) < 0.5 ? texture2D(uSplat, su).rgb : vec3(0.0, 0.0, 0.7);
          float lumS = dot(soil, vec3(0.6));
          float lumG = dot(gravel, vec3(0.4));
          grass = mix(vec3(dot(grass, vec3(0.3, 0.6, 0.1))), grass, 0.8) * mix(0.72, 1.3, smoothstep(0.12, 0.5, vary));
          grass = mix(grass, dot(grass, vec3(0.3, 0.6, 0.1)) * vec3(1.42, 1.22, 0.42), lay.b * 0.62);
          float kS = smoothstep(0.32, 0.62, lay.g + (lumS - 0.12) * 0.7);
          float kG = smoothstep(0.38, 0.66, lay.r + (lumG - 0.18) * 0.6);
          vec3 c = mix(grass, soil, kS);
          c = mix(c, gravel, kG);
          float under = smoothstep(uLevel + 0.12, uLevel - 0.02, vAt.y);
          c *= 1.0 - 0.5 * under;
          c *= 1.0 - uWet * mix(0.12, 0.45, max(kS, kG));
          vec3 off = vAt - uBall.xyz;
          float near = 1.0 - smoothstep(0.1, 1.5, length(off.xz) / uBall.w);
          c *= 1.0 - 0.6 * near * near * smoothstep(2.4, 0.9, -off.y / uBall.w);
          diffuseColor.rgb *= c;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(1.0, 0.42, max(uWet * max(kS, kG) * (1.0 - lumS), under * 0.7));')
        .replace('#include <normal_fragment_maps>', /* glsl */`{
          float l = dot(c, vec3(0.33));
          vec3 sx = dFdx(-vViewPosition); vec3 sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal); vec3 r2 = cross(normal, sx);
          float det = dot(sx, r1);
          float k = 0.006 * length(vViewPosition) * mix(1.0, 1.7, max(kS, kG));
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(l) * r1 + dFdy(l) * r2) * k);
        }`);
    };
    return m;
  }

  // ---- grass: one square of tufts that travels with the ball, in two sizes that take over from each other ----

  lawn(N, land) {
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
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.shared);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${COMMON}${HASH}
          attribute float aBlade; attribute vec3 aCell;
          uniform vec2 uMid; uniform sampler2D uLand; uniform float uOct; uniform float uLevel;
          varying vec3 vTone;
          float landAt(vec2 p) {
            vec2 u = (p + ${land.half.toFixed(1)}) / ${land.cell.toFixed(3)};
            ivec2 i = ivec2(floor(u)); vec2 f = u - vec2(i);
            float a = texelFetch(uLand, i, 0).r, b = texelFetch(uLand, i + ivec2(1, 0), 0).r, c = texelFetch(uLand, i + ivec2(0, 1), 0).r, d = texelFetch(uLand, i + ivec2(1), 0).r;
            return f.x + f.y < 1.0 ? a + (b - a) * f.x + (c - a) * f.y : d + (c - d) * (1.0 - f.x) + (b - d) * (1.0 - f.y);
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
          vec3 lay = texture2D(uSplat, root / ${(HALF * 2).toFixed(1)} + 0.5).rgb;
          float bare = max(smoothstep(0.3, 0.12, max(lay.r, lay.g)), 0.0);
          float tall = mix(0.05, 0.46, smoothstep(0.2, 0.9, lay.b));
          float rnd3 = hash1(id * 1.7 + 3.1 + oct);
          float high = min(unit * mix(0.34, 0.62, rnd3) * (1.0 + 0.5 * lay.b), tall * (0.6 + 0.6 * rnd3));
          high *= bare * share * smoothstep(11.0, 7.0, length(root - uMid) / unit) * smoothstep(0.03, 0.12, high / unit);
          high *= step(rnd.x * 0.6 + rnd.y * 0.4, 0.45 + 0.5 * lay.b + 0.35 * textureLod(uGrass, root / 9.0, 5.0).g);
          float y = landAt(root);
          high *= step(uLevel + 0.02, y);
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
          vec3 tone = textureLod(uGrass, root / 11.3, 5.0).rgb * 0.5 + textureLod(uGrass, root / 37.0, 5.0).rgb * 0.5;
          tone = mix(vec3(dot(tone, vec3(0.3, 0.6, 0.1))), tone, 0.8);
          vTone = tone * mix(0.62, 1.75, t) * (0.8 + 0.45 * rnd.y);
          vTone = mix(vTone, vTone * vec3(1.42, 1.12, 0.7), clamp(lay.b * 0.7 + (rnd3 - 0.6) * 0.5, 0.0, 1.0));`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vTone;')
        .replace('#include <map_fragment>', 'diffuseColor.rgb = vTone;')
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    };
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    this.grass = mesh;
    this.group.add(mesh);
  }

  // ---- water ----

  pond(side) {
    const g = new THREE.CircleGeometry(POND.r + 1.2, 48).rotateX(-Math.PI / 2);
    const m = new THREE.MeshStandardMaterial({
      color: '#3b8a8c', roughness: 0.06, metalness: 0.0, transparent: true, opacity: 0.8, envMapIntensity: 1.6,
    });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.shared);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xz;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${COMMON}\nvarying vec2 vAt;
          vec2 ripple(vec2 p, float t) { return vec2(cos(p.x * 3.1 + p.y * 1.7 + t) + 0.7 * cos(p.x * 5.3 - p.y * 4.1 - t * 1.4) + 0.5 * cos(p.x * 11.0 + p.y * 9.0 + t * 2.1), sin(p.y * 3.7 - p.x * 1.3 + t * 1.1) + 0.7 * sin(p.y * 6.1 + p.x * 3.3 + t * 1.6) + 0.5 * sin(p.y * 12.0 - p.x * 8.0 - t * 1.9)); }`)
        .replace('#include <normal_fragment_maps>', /* glsl */`{
          vec2 r = ripple(vAt * 1.1, uTime * 1.2) * 0.035;
          vec2 off = vAt - uBall.xz;
          float d = length(off);
          r += off / max(d, 0.001) * sin(d * 9.0 / max(uBall.w, 0.3) - uTime * 9.0) * 0.12 * smoothstep(5.0, 1.0, d / uBall.w) * step(uBall.y, uBall.w * 1.2);
          normal = normalize((viewMatrix * vec4(normalize(vec3(r.x, 1.0, r.y)), 0.0)).xyz);
        }`)
        .replace('#include <opaque_fragment>', `float edge = 1.0 - abs(dot(normal, normalize(vViewPosition)));
          diffuseColor.a = mix(0.55, 0.96, smoothstep(0.1, 0.9, edge));\n#include <opaque_fragment>`);
    };
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(POND.x * side, POND.level, POND.z);
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  update(time, ball, wet, yaw) {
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

// The item catalogue: loads the packed models and draws any number of each with one call per kind.
import * as THREE from 'three';
import { MeshoptDecoder } from '../vendor/addons/libs/meshopt_decoder.module.js';
import { THROUGH, TILT, relief } from './maps.js';
import { SKY, skyLook } from './sky.js';

const ANIM_WIDTH = 2048;
const WIDE = 24;
const PACKS = [['data/items.glb.txt', 10.05e6], ['data/savanna.glb.txt', 5.95e6]]; // the second one only when a level needs it

/** Reads a file and reports how much of it has arrived. */
async function fetchBytes(url, size, progress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  if (!res.body) return res.arrayBuffer();
  const parts = [];
  let got = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read(); // eslint-disable-line no-await-in-loop
    if (done) break;
    parts.push(value);
    got += value.length;
    progress(Math.min(got, size));
  }
  return new Blob(parts).arrayBuffer();
}

const SIX_BITS = new Uint8Array(128);
[...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'].forEach((c, i) => { SIX_BITS[c.charCodeAt(0)] = i; });

/** Reads a model that is kept as base64 text: the page's host gives text files to every visitor, but not .glb files. */
export async function fetchModel(url, size, progress) {
  const text = new Uint8Array(await fetchBytes(url, size, progress));
  let n = text.length;
  while (text[n - 1] === 61) n -= 1; // "="
  const bytes = new Uint8Array(Math.floor(n * 0.75));
  for (let i = 0, o = 0; i < n; i += 4, o += 3) { // what falls past the end is dropped
    const v = SIX_BITS[text[i]] * 262144 + SIX_BITS[text[i + 1]] * 4096 + (SIX_BITS[text[i + 2]] || 0) * 64 + (SIX_BITS[text[i + 3]] || 0);
    bytes[o] = v >> 16; bytes[o + 1] = v >> 8; bytes[o + 2] = v;
  }
  return bytes.buffer;
}

async function unpack(buffer) {
  await MeshoptDecoder.ready;
  const head = new DataView(buffer);
  const size = head.getUint32(12, true);
  const { views } = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, size))).extras;
  const base = 20 + size + 8;
  const read = (name, mode) => {
    const v = views[name];
    const target = new Uint8Array(v.count * v.stride);
    MeshoptDecoder.decodeGltfBuffer(target, v.count, v.stride, new Uint8Array(buffer, base + v.offset, v.length), mode);
    return target.buffer;
  };
  return {
    pos: new Int16Array(read('pos', 'ATTRIBUTES')),
    nrm: new Int8Array(read('nrm', 'ATTRIBUTES')),
    uv: new Uint16Array(read('uv', 'ATTRIBUTES')),
    col: new Uint8Array(read('col', 'ATTRIBUTES')),
    anim: new Int8Array(read('anim', 'ATTRIBUTES')),
    index: new Uint16Array(read('index', 'TRIANGLES')),
  };
}

// ---- the look ----

const VERTEX_HEAD = /* glsl */`
attribute vec4 aN4;
attribute vec4 aPaint;
attribute vec2 aUv;
attribute vec4 aA; // animated: first texel, points, reach of the movement, phase; planted: 0, -sway, how much light comes through, phase
attribute vec4 aB; // tint, glow
uniform sampler2D uAnim;
uniform vec4 uLamp; // light the ball carries underground: colour and reach
uniform vec4 uBall;
varying vec4 vPaint;
varying vec3 vMore; // metal (below 0: its own light), glow, height
varying vec2 vAt;
varying vec3 vSkin; // place on the model, for the noise
varying float vSoft; // how much light comes through
vec3 animAt(int k) {
  return (texelFetch(uAnim, ivec2(k % ${ANIM_WIDTH}, k / ${ANIM_WIDTH}), 0).xyz * 255.0 - 128.0) / 127.0;
}
`;

const VERTEX_MOVE = /* glsl */`
vec3 transformed = position;
if (aA.y > 0.5) {
  float f = fract(aA.w) * 8.0;
  int a = int(f);
  int n = int(aA.y);
  int at = int(aA.x) + gl_VertexID;
  transformed += mix(animAt(at + a * n), animAt(at + ((a + 1) & 7) * n), fract(f)) * aA.z;
} else if (aA.y < 0.0) {
  float h = transformed.y * transformed.y;
  transformed.x += sin(aA.w + transformed.y * 1.3) * h * -aA.y;
  transformed.z += cos(aA.w * 0.83 + transformed.x * 2.0) * h * -aA.y * 0.7;
}
`;

const FRAGMENT_HEAD = /* glsl */`
uniform sampler2D uAtlas;
varying vec4 vPaint;
varying vec3 vMore;
varying vec2 vAt;
varying vec3 vSkin;
varying float vSoft;
uniform sampler2D uRelief;
uniform sampler2D uNoise;
uniform float uGrain; // 0: leave the finer surface out
uniform float uWidth; // of the ball
uniform float uPaint; // 0: nobody notices that the sky is painted
${TILT}`;

function look(material, shared, leaf) {
  const m = material;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_HEAD}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal;')
      .replace('#include <begin_vertex>', `${VERTEX_MOVE}
        vPaint = vec4(aPaint.rgb * aPaint.rgb * aB.rgb, aPaint.a);
        vMore = vec3(aN4.w, aB.w, position.y);
        vAt = aUv;
        vSoft = aA.y > 0.5 ? 0.35 : aA.z;
        vSkin = position;
        if (uLamp.w > 0.0) {
          float away = length((modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz - uBall.xyz) / uBall.w;
          float held = smoothstep(2.2, 1.3, away); // on the ball everything shines less, or together it turns into one white spot
          if (aN4.w < 0.0) { // underground what shines by itself keeps its colour
            vPaint.rgb *= 1.0 + 0.55 * aN4.w;
            vMore.x *= 1.0 - 0.8 * held;
          } else vPaint.rgb += aPaint.rgb * aPaint.rgb * uLamp.rgb * min(vec3(1.0), aB.rgb * 2.0) * (0.8 - 0.5 * held) / (1.0 + away * away / (uLamp.w * uLamp.w));
        }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_HEAD}${leaf ? '' : SKY}`)
      .replace('#include <map_fragment>', /* glsl */`
        if (vMore.y < 0.0) {
          float d = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (d > -vMore.y) discard;
        }
        vec4 tex = texture2D(uAtlas, vAt);
        ${leaf ? `
        vec2 px = fwidth(vAt) * vec2(textureSize(uAtlas, 0));
        tex.a *= 1.0 + clamp(log2(max(px.x, px.y)), 0.0, 4.0) * 0.3;` : 'tex.a = 1.0;'}
        vec4 felt = texture2D(uRelief, vAt); // lean, roughness, how open
        diffuseColor *= vec4(tex.rgb * vPaint.rgb, tex.a);
        vec4 fine = vec4(0.5);
        ${leaf ? '' : `vec2 skin = vec2(0.0);
        if (uGrain > 0.0) { // wear and tear, so that nothing is quite even
          vec3 side = abs(cross(dFdx(vSkin), dFdy(vSkin)));
          skin = side.y > max(side.x, side.z) ? vSkin.xz : side.x > side.z ? vSkin.zy : vSkin.xy;
          fine = texture2D(uNoise, skin * 0.83 + floor(vPaint.rg * 5.0) * 0.17);
          diffuseColor.rgb *= 1.0 + (fine.r - 0.5) * 0.2 * uGrain;
        }`}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vPaint.a + (felt.b - 0.5) * 0.7 * (1.1 - vPaint.a) + (fine.g - 0.5) * 0.24 + (fine.r - 0.5) * 0.16, 0.05, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = max(vMore.x, 0.0);')
      .replace('#include <normal_fragment_maps>', /* glsl */`
        ${leaf ? 'normal = normalize(vNormal);' : /* glsl */`
        {
          float near = smoothstep(40.0, 6.0, length(vViewPosition) / uWidth);
          normal = tilt(normal, -vViewPosition, vAt, (felt.rg * 2.0 - 1.0) * near * 1.1);
          if (uGrain > 0.0) normal = tilt(normal, -vViewPosition, skin, (fine.ba - 0.5) * 0.30 * uGrain * near * vPaint.a);
        }`}`)
      .replace('#include <emissivemap_fragment>', /* glsl */`
        {
          float rim = 1.0 - abs(dot(normal, normalize(vViewPosition)));
          totalEmissiveRadiance += max(vMore.y, 0.0) * (vec3(1.0, 0.86, 0.45) * rim * rim * 1.1 + diffuseColor.rgb * 0.16);
          vec3 own = vPaint.rgb * tex.rgb;
          totalEmissiveRadiance += max(-vMore.x, 0.0) * own * mix(1.5, 2.2, smoothstep(0.75, 0.3, dot(own, vec3(0.33)))); // pale spots glow less, or they turn white
        }`)
      .replace('#include <fog_fragment>', `#include <fog_fragment>${leaf ? '' : `
        if (vMore.y < -1.5 && uPaint < 1.0) gl_FragColor.rgb = mix(skyAt(normalize((vec4(-vViewPosition, 0.0) * viewMatrix).xyz), 0.0), gl_FragColor.rgb, uPaint);`}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${THROUGH}`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= felt.a; reflectedLight.indirectSpecular *= felt.a; reflectedLight.directDiffuse *= mix(0.78, 1.0, felt.a);');
  };
  m.customProgramCacheKey = () => `items-${leaf}`;
  return m;
}

function depthLook(shared, leaf) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: leaf ? THREE.DoubleSide : THREE.FrontSide, alphaTest: leaf ? 0.4 : 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_HEAD}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal;')
      .replace('#include <begin_vertex>', `${VERTEX_MOVE}\nvAt = aUv;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_HEAD}`)
      .replace('#include <map_fragment>', leaf ? 'diffuseColor.a = texture2D(uAtlas, vAt).a;' : '');
  };
  m.customProgramCacheKey = () => `items-depth-${leaf}`;
  return m;
}

/** One kind of item at one level of detail: a growing list of instances that is rebuilt every frame. */
class Batch {
  constructor(shared, range, material, depth, room) {
    const g = new THREE.BufferGeometry();
    Object.entries(shared.attributes).forEach(([k, a]) => g.setAttribute(k, a));
    g.setIndex(shared.index);
    g.setDrawRange(...range);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
    this.mesh = new THREE.InstancedMesh(g, material, 0);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.receiveShadow = true;
    this.mesh.customDepthMaterial = depth;
    this.count = 0;
    this.cast = 0; // the first ones in the list throw shadows
    this.mesh.onBeforeShadow = () => { this.mesh.count = this.casters; };
    this.mesh.onAfterShadow = () => { this.mesh.count = this.shown; };
    this.room = 0;
    this.grow(room);
  }

  /** One buffer holds everything about the instances, so that a frame sends it in one go: 16 numbers place, 4 movement, 4 tint and glow. */
  grow(room) {
    const { mesh } = this;
    const data = new THREE.InstancedInterleavedBuffer(new Float32Array(room * WIDE), WIDE, 1);
    data.setUsage(THREE.DynamicDrawUsage);
    if (this.data) { data.array.set(this.data.array); mesh.dispatchEvent({ type: 'dispose' }); } // frees the old buffer only: the geometry is shared
    this.data = data;
    mesh.instanceMatrix = new THREE.InterleavedBufferAttribute(data, 16, 0);
    mesh.geometry.setAttribute('aA', new THREE.InterleavedBufferAttribute(data, 4, 16));
    mesh.geometry.setAttribute('aB', new THREE.InterleavedBufferAttribute(data, 4, 20));
    this.room = room;
  }

  add(m, o, a0, a1, a2, a3, r, g, b, glow, cast) {
    if (this.count === this.room) this.grow(this.room * 2);
    const { array } = this.data;
    let i = this.count * WIDE;
    if (cast) { // to the front, and the one that was there to the end
      const c = this.cast * WIDE;
      if (c < i) array.copyWithin(i, c, c + WIDE);
      i = c;
      this.cast += 1;
    }
    for (let k = 0; k < 16; k += 1) array[i + k] = m[o + k];
    array[i + 16] = a0; array[i + 17] = a1; array[i + 18] = a2; array[i + 19] = a3;
    array[i + 20] = r; array[i + 21] = g; array[i + 22] = b; array[i + 23] = glow;
    this.count += 1;
  }

  flush() {
    const { mesh, count } = this;
    mesh.count = count;
    mesh.visible = count > 0;
    this.shown = count;
    this.casters = this.cast;
    mesh.castShadow = this.cast > 0;
    if (count) {
      this.data.clearUpdateRanges();
      this.data.addUpdateRange(0, count * WIDE);
      this.data.needsUpdate = true;
    }
    this.count = 0;
    this.cast = 0;
  }
}

export default class Items {
  static async load(progress = () => {}) {
    const [list, glb, atlas] = await Promise.all([
      fetch('data/items.json').then((r) => r.json()),
      fetchModel(...PACKS[0], (n) => progress('items', n)),
      fetchBytes('data/atlas.webp', 1.45e6, (n) => progress('atlas', n)),
    ]);
    const bitmap = await createImageBitmap(new Blob([atlas], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    return new Items(list, await unpack(glb), bitmap);
  }

  constructor(list, data, bitmap) {
    this.list = list;
    this.byId = Object.fromEntries(list.map((e, i) => [e.id, i]));
    this.group = new THREE.Group();

    const atlas = new THREE.Texture(bitmap);
    atlas.colorSpace = THREE.SRGBColorSpace;
    atlas.flipY = false;
    atlas.anisotropy = 4;
    atlas.needsUpdate = true;
    this.atlas = atlas;

    this.uniforms = { uAtlas: { value: atlas }, uLamp: { value: new THREE.Vector4() }, uBall: { value: new THREE.Vector4() }, uRelief: { value: null }, uNoise: { value: null }, uGrain: { value: 1 }, uWidth: { value: 1 }, uPaint: { value: 1 } };
    this.sky = skyLook(); // one kind of thing is painted to look like it
    Object.assign(this.uniforms, this.sky);
    this.packs = [];
    this.add(0, data);
    this.batches = list.map(() => [null, null]);
    this.used = [];
  }

  /** Makes one of the packs ready to draw. */
  add(n, data) {
    // the colour each kind leaves in the air when it breaks loose
    const kinds = this.list.filter((e) => (e.pack ?? 0) === n);
    kinds.forEach((e) => {
      const sum = [0, 0, 0];
      const step = Math.max(1, Math.floor(e.v[1] / 40));
      let some = 0;
      for (let i = e.v[0]; i < e.v[0] + e.v[1]; i += step) { for (let c = 0; c < 3; c += 1) sum[c] += (data.col[i * 4 + c] / 255) ** 2; some += 1; }
      e.tone = sum.map((v) => (v / some) * 0.8); // eslint-disable-line no-param-reassign
    });

    const points = data.anim.length / 4;
    const texels = new Uint8Array(ANIM_WIDTH * Math.ceil(points / ANIM_WIDTH) * 4);
    for (let i = 0; i < data.anim.length; i += 1) texels[i] = data.anim[i] + 128;
    const anim = new THREE.DataTexture(texels, ANIM_WIDTH, texels.length / 4 / ANIM_WIDTH);
    anim.needsUpdate = true;

    const index = new Uint32Array(data.index.length);
    kinds.forEach((e) => {
      const end = e.far[0] + e.far[1];
      for (let i = e.i[0]; i < end; i += 1) index[i] = data.index[i] + e.v[0];
    });
    const nrm = new THREE.BufferAttribute(data.nrm, 4, true);
    const shared = {
      attributes: {
        position: new THREE.BufferAttribute(data.pos, 4, true), normal: nrm, aN4: nrm, aUv: new THREE.BufferAttribute(data.uv, 2, true), aPaint: new THREE.BufferAttribute(data.col, 4, true),
      },
      index: new THREE.BufferAttribute(index, 1),
    };
    const uniforms = { ...this.uniforms, uAnim: { value: anim } };
    this.packs[n] = {
      shared,
      solid: look(new THREE.MeshStandardMaterial(), uniforms, false),
      leaf: look(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, alphaTest: 0.4 }), uniforms, true),
      solidDepth: depthLook(uniforms, false),
      leafDepth: depthLook(uniforms, true),
    };
  }

  /** Fetches the pack a level needs, once. */
  async more(n, progress = () => {}) {
    if (this.packs[n]) return;
    this.add(n, await unpack(await fetchModel(...PACKS[n], (got) => progress(got / PACKS[n][1]))));
  }

  /** Works out the relief of the atlas, and keeps small copies of both from mixing neighbouring pictures. share: size of the relief against the atlas. */
  prepare(renderer, noise, share) {
    const gl = renderer.getContext();
    const least = (texture, level) => {
      renderer.initTexture(texture);
      gl.bindTexture(gl.TEXTURE_2D, renderer.properties.get(texture).__webglTexture); // eslint-disable-line no-underscore-dangle
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, level);
      renderer.state.reset();
    };
    least(this.atlas, 4);
    const { width, height } = this.atlas.image;
    const { uRelief, uNoise } = this.uniforms;
    uRelief.value = relief(renderer, this.atlas, width * share, height * share, { strong: 1.5, wrap: THREE.ClampToEdgeWrapping, most: 4 });
    uNoise.value = noise;
    const target = renderer.properties.get(uRelief.value).__webglTexture; // eslint-disable-line no-underscore-dangle
    gl.bindTexture(gl.TEXTURE_2D, target);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 4 + Math.log2(share));
    renderer.state.reset();
  }

  batch(kind, far) {
    const pair = this.batches[kind];
    if (!pair[far]) {
      const e = this.list[kind];
      const pack = this.packs[e.pack ?? 0];
      const b = new Batch(pack.shared, far ? e.far : e.i, e.foliage ? pack.leaf : pack.solid, e.foliage ? pack.leafDepth : pack.solidDepth, 8);
      b.mesh.name = e.id;
      pair[far] = b;
      this.group.add(b.mesh);
      this.used.push(b);
    }
    return pair[far];
  }

  flush() { this.used.forEach((b) => b.flush()); }
}

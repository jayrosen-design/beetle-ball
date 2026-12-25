// The item catalogue: loads the packed models and draws any number of each with one call per kind.
import * as THREE from 'three';
import { MeshoptDecoder } from '../vendor/addons/libs/meshopt_decoder.module.js';

const ANIM_WIDTH = 2048;
const WIDE = 24;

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
attribute vec4 aA; // animated: first texel, points, reach of the movement, phase; planted: 0, -sway, 0, phase
attribute vec4 aB; // tint, glow
uniform sampler2D uAnim;
uniform vec4 uLamp; // light the ball carries underground: colour and reach
uniform vec4 uBall;
varying vec4 vPaint;
varying vec3 vMore; // metal (below 0: its own light), glow, height
varying vec2 vAt;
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
`;

function look(material, shared, { leaf = false, bump = true } = {}) {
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
        if (uLamp.w > 0.0 && aN4.w < 0.0) vPaint.rgb *= 1.0 + 0.55 * aN4.w; // underground what shines by itself keeps its colour
        else if (uLamp.w > 0.0) {
          float away = length((modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz - uBall.xyz) / uBall.w;
          vPaint.rgb += aPaint.rgb * aPaint.rgb * uLamp.rgb * min(vec3(1.0), aB.rgb * 2.0) * 0.8 / (1.0 + away * away / (uLamp.w * uLamp.w));
        }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_HEAD}`)
      .replace('#include <map_fragment>', /* glsl */`
        if (vMore.y < 0.0) {
          float d = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (d > -vMore.y) discard;
        }
        vec4 tex = texture2D(uAtlas, vAt);
        ${leaf ? `
        vec2 px = fwidth(vAt) * vec2(textureSize(uAtlas, 0));
        tex.a *= 1.0 + clamp(log2(max(px.x, px.y)), 0.0, 4.0) * 0.3;` : 'tex.a = 1.0;'}
        diffuseColor *= vec4(tex.rgb * vPaint.rgb, tex.a);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPaint.a;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = max(vMore.x, 0.0);')
      .replace('#include <normal_fragment_maps>', /* glsl */`
        ${leaf ? 'normal = normalize(vNormal);' : ''}
        ${bump && !leaf ? /* glsl */`
        {
          float l = dot(tex.rgb, vec3(0.33));
          vec3 sx = dFdx(-vViewPosition);
          vec3 sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal);
          vec3 r2 = cross(normal, sx);
          float det = dot(sx, r1);
          float k = 0.02 * length(vViewPosition) * 0.16;
          vec3 g = sign(det) * (dFdx(l) * r1 + dFdy(l) * r2);
          normal = normalize(abs(det) * normal - g * k);
        }` : ''}`)
      .replace('#include <emissivemap_fragment>', /* glsl */`
        {
          float rim = 1.0 - abs(dot(normal, normalize(vViewPosition)));
          totalEmissiveRadiance += max(vMore.y, 0.0) * (vec3(1.0, 0.86, 0.45) * rim * rim * 1.1 + diffuseColor.rgb * 0.16);
          vec3 own = vPaint.rgb * tex.rgb;
          totalEmissiveRadiance += max(-vMore.x, 0.0) * own * mix(1.5, 2.2, smoothstep(0.75, 0.3, dot(own, vec3(0.33)))); // pale spots glow less, or they turn white
          ${leaf ? 'totalEmissiveRadiance += diffuseColor.rgb * 0.10;' : ''}
        }`);
  };
  m.customProgramCacheKey = () => `items-${leaf}-${bump}`;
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
  static async load(progress = () => {}, { bump = true } = {}) {
    const [list, glb, atlas] = await Promise.all([
      fetch('data/items.json').then((r) => r.json()),
      fetchModel('data/items.glb.txt', 5.7e6, (n) => progress('items', n)),
      fetchBytes('data/atlas.webp', 1.2e6, (n) => progress('atlas', n)),
    ]);
    const bitmap = await createImageBitmap(new Blob([atlas], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    return new Items(list, await unpack(glb), bitmap, bump);
  }

  constructor(list, data, bitmap, bump) {
    this.list = list;
    this.byId = Object.fromEntries(list.map((e, i) => [e.id, i]));
    this.group = new THREE.Group();

    const atlas = new THREE.Texture(bitmap);
    atlas.colorSpace = THREE.SRGBColorSpace;
    atlas.flipY = false;
    atlas.anisotropy = 4;
    atlas.needsUpdate = true;
    this.atlas = atlas;

    const points = data.anim.length / 4;
    const texels = new Uint8Array(ANIM_WIDTH * Math.ceil(points / ANIM_WIDTH) * 4);
    for (let i = 0; i < data.anim.length; i += 1) texels[i] = data.anim[i] + 128;
    const anim = new THREE.DataTexture(texels, ANIM_WIDTH, texels.length / 4 / ANIM_WIDTH);
    anim.needsUpdate = true;

    const index = new Uint32Array(data.index.length);
    list.forEach((e) => {
      const end = e.far[0] + e.far[1];
      for (let i = e.i[0]; i < end; i += 1) index[i] = data.index[i] + e.v[0];
    });
    const nrm = new THREE.BufferAttribute(data.nrm, 4, true);
    this.shared = {
      attributes: {
        position: new THREE.BufferAttribute(data.pos, 4, true), normal: nrm, aN4: nrm, aUv: new THREE.BufferAttribute(data.uv, 2, true), aPaint: new THREE.BufferAttribute(data.col, 4, true),
      },
      index: new THREE.BufferAttribute(index, 1),
    };
    this.uniforms = { uAtlas: { value: atlas }, uAnim: { value: anim }, uLamp: { value: new THREE.Vector4() }, uBall: { value: new THREE.Vector4() } };
    this.solid = look(new THREE.MeshStandardMaterial(), this.uniforms, { bump });
    this.leaf = look(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, alphaTest: 0.4 }), this.uniforms, { leaf: true, bump: false });
    this.solidDepth = depthLook(this.uniforms, false);
    this.leafDepth = depthLook(this.uniforms, true);
    this.batches = list.map(() => [null, null]);
    this.used = [];
  }

  /** Keeps small copies of the atlas from mixing neighbouring pictures. */
  prepare(renderer) {
    renderer.initTexture(this.atlas);
    const gl = renderer.getContext();
    gl.bindTexture(gl.TEXTURE_2D, renderer.properties.get(this.atlas).__webglTexture); // eslint-disable-line no-underscore-dangle
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 4);
    renderer.state.reset();
  }

  batch(kind, far) {
    const pair = this.batches[kind];
    if (!pair[far]) {
      const e = this.list[kind];
      const b = new Batch(this.shared, far ? e.far : e.i, e.foliage ? this.leaf : this.solid, e.foliage ? this.leafDepth : this.solidDepth, 8);
      b.mesh.name = e.id;
      pair[far] = b;
      this.group.add(b.mesh);
      this.used.push(b);
    }
    return pair[far];
  }

  flush() { this.used.forEach((b) => b.flush()); }
}

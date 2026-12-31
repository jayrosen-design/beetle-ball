// What flies about: dust behind the ball, crumbs of what it picks up, splashes, sparks, and what drifts by itself: pollen, spores, embers, leaves.
import * as THREE from 'three';
import { TAU, clamp, random } from './util.js';

const PUFF = 0;
const CRUMB = 1;
const DROP = 2;
const SPARK = 3;
const DRIFT = 260;
const LEAVES = 26;

const BLEND = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true }; // with no cover it only adds light

/** What drifts in the air of each place: colour, how fast it rises, strength, size against the ball; and the colours of falling leaves. */
export const DRIFTS = {
  morning: { colour: '#fff0c0', rise: 0.004, strong: 0.55, size: 34, leaves: ['#8fae3c', '#e8a13a'] },
  noon: { colour: '#fffbe0', rise: 0.004, strong: 0.35, size: 30, leaves: ['#f4a9c0', '#ffffff'] },
  golden: { colour: '#ffd070', rise: 0.006, strong: 0.95, size: 42, leaves: ['#e0702a', '#f0b23a'] },
  afterrain: { colour: '#e8f6ff', rise: -0.01, strong: 0.3, size: 26, leaves: ['#7fae4a', '#b8c860'] },
  dawn: { colour: '#ffd9a0', rise: 0.006, strong: 0.8, size: 38, leaves: ['#d9b45c', '#b8863c'] },
  blaze: { colour: '#fff0c8', rise: 0.008, strong: 0.5, size: 32, leaves: ['#dcb85f', '#c08c44'] },
  dusk: { colour: '#ffb070', rise: 0.006, strong: 0.95, size: 42, leaves: ['#d98b3e', '#a8682f'] },
  fair: { colour: '#fff6d8', rise: 0.004, strong: 0.35, size: 30, leaves: ['#ff5d8f', '#ffd23f', '#4fc3e8'] }, // confetti
};

export default class Air {
  constructor(room) {
    this.group = new THREE.Group();
    this.room = room;
    this.next = 0;
    this.owed = 0;
    this.group.add(this.bits(room), this.motes());
    this.group.renderOrder = 6;
  }

  // ---- bits that something throws up: each knows from the start how it will fly, so nothing is worked out later ----

  bits(room) {
    const g = new THREE.BufferGeometry();
    const add = (name, n) => { const a = new THREE.BufferAttribute(new Float32Array(room * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.from = add('position', 3);
    this.go = add('aGo', 3);
    this.tint = add('aTint', 4); // colour, kind
    this.span = add('aSpan', 4); // born, how long it lives, size, pull
    this.span.array.fill(-9);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
    const m = new THREE.ShaderMaterial({
      ...BLEND,
      uniforms: { uTime: { value: 0 }, uPixels: { value: 1 }, uLight: { value: new THREE.Color(1, 1, 1) } },
      vertexShader: /* glsl */`
        attribute vec3 aGo; attribute vec4 aTint; attribute vec4 aSpan; uniform float uTime, uPixels; varying vec4 vTint; varying vec3 vLook;
        void main() {
          float t = uTime - aSpan.x, k = t / aSpan.y;
          vTint = aTint; vLook = vec3(k, fract(aSpan.x * 7.31 + aGo.x * 13.0) * 6.2832 + t * 5.0 * (aGo.x > 0.0 ? 1.0 : -1.0), 1.0);
          if (k < 0.0 || k >= 1.0) { gl_Position = vec4(0.0, 0.0, 9.0, 1.0); gl_PointSize = 0.0; return; }
          bool puff = aTint.w < 0.5;
          float drag = puff ? 3.2 : 0.9;
          vec3 p = position + aGo * (1.0 - exp(-drag * t)) / drag;
          p.y -= 0.5 * aSpan.w * t * t;
          vec4 at = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * at;
          float size = aSpan.z * (puff ? 0.45 + 1.5 * sqrt(k) : aTint.w > 2.5 ? 1.0 - k : 1.0 - 0.6 * k * k);
          gl_PointSize = clamp(uPixels * size / -at.z, 1.0, 160.0);
          vLook.z = smoothstep(0.0, 1.0, -at.z / (aSpan.z * 6.0)); // what comes too near the eye fades
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uLight; varying vec4 vTint; varying vec3 vLook;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float c = cos(vLook.y), s = sin(vLook.y);
          float r = length(p), a; vec3 light = uLight;
          if (vTint.w < 0.5) { a = smoothstep(1.0, 0.1, r) * (1.0 - vLook.x) * min(1.0, vLook.x * 14.0) * 0.5; light *= 1.0 - 0.25 * p.y; }
          else if (vTint.w < 1.5) { vec2 q = mat2(c, -s, s, c) * p; a = smoothstep(0.72, 0.6, max(abs(q.x), abs(q.y) * 1.5)); light *= 0.75 + 0.5 * c; }
          else if (vTint.w < 2.5) { a = smoothstep(1.0, 0.7, r) * (0.35 + 0.65 * r * r); light *= 1.0 + 2.0 * smoothstep(0.35, 0.0, length(p - vec2(-0.3, -0.35))); }
          else { float star = max(0.0, 1.0 - r) * (0.4 + 0.6 * max(1.0 - abs(p.x) * 7.0, 1.0 - abs(p.y) * 7.0)); gl_FragColor = vec4(vTint.rgb * star * star * 5.0 * vLook.z, 0.0); return; }
          a *= vLook.z;
          if (a < 0.004) discard;
          gl_FragColor = vec4(vTint.rgb * light * a, a);
        }`,
    });
    this.flying = new THREE.Points(g, m);
    this.flying.frustumCulled = false;
    this.flying.renderOrder = 6;
    return this.flying;
  }

  add(kind, x, y, z, vx, vy, vz, rgb, life, size, pull) {
    const i = this.next;
    this.next = (i + 1) % this.room;
    this.from.setXYZ(i, x, y, z);
    this.go.setXYZ(i, vx, vy, vz);
    this.tint.setXYZW(i, rgb[0], rgb[1], rgb[2], kind);
    this.span.setXYZW(i, this.time, life, size, pull);
    this.fresh = true;
  }

  /** A handful thrown up from a spot. wide: how far around it they start; out, up: how fast they leave, in ball widths. */
  burst(kind, n, [x, y, z], D, { rgb = [1, 1, 1], wide = 0.2, out = 1, up = 2, life = 0.7, size = 0.05, pull = 12 }) {
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * TAU;
      const q = 0.4 + Math.random() * 0.8;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const shade = 0.75 + Math.random() * 0.5;
      this.add(kind, x + s * wide * D, y, z + c * wide * D, s * out * D * q, up * D * q, c * out * D * q, rgb.map((v) => v * shade), life * (0.6 + Math.random() * 0.8), size * D * (0.5 + Math.random()), pull * D);
    }
  }

  /** Dust, or water, where the ball rolls. */
  roll(ball, dt, soil) {
    const D = ball.size;
    const speed = Math.hypot(ball.vx, ball.vz) / ball.topSpeed;
    if (!ball.grounded || speed < 0.45) return;
    this.owed += dt * (ball.boost > 0 ? 46 : 17) * clamp(speed - 0.3, 0, 1.2);
    const v = Math.hypot(ball.vx, ball.vz) || 1;
    const [fx, fz] = [ball.vx / v, ball.vz / v];
    for (; this.owed > 1; this.owed -= 1) {
      const side = Math.random() * 2 - 1;
      const [x, z] = [ball.x - fx * D * 0.1 + fz * side * D * 0.34, ball.z - fz * D * 0.1 - fx * side * D * 0.34];
      const y = ball.y - D * 0.46;
      if (ball.wet) this.add(DROP, x, y + D * 0.12, z, fz * side * D * 2.2 - ball.vx * 0.1, D * (1.4 + Math.random() * 1.6), -fx * side * D * 2.2 - ball.vz * 0.1, [0.75, 0.95, 1], 0.55, D * 0.045, D * 13);
      else this.add(PUFF, x, y, z, fz * side * D * 0.9 + ball.vx * 0.22, D * (0.25 + Math.random() * 0.5), -fx * side * D * 0.9 + ball.vz * 0.22, soil, 0.7 + Math.random() * 0.5, D * (0.16 + Math.random() * 0.14), -D * 0.1);
    }
  }

  /** what: an event of the ball, a: what it is about. */
  event(what, a, ball, soil) {
    const D = ball.size;
    const foot = [ball.x, ball.y - D * 0.45, ball.z];
    if (what === 'take') {
      const at = [a.x, a.y + a.k.middle[1] * a.scale, a.z];
      if (a.k.id === 'golden_sun') this.burst(SPARK, 26, at, D, { rgb: [1.6, 1.0, 0.25], wide: 0.15, out: 3.4, up: 3.6, life: 0.9, size: 0.22, pull: 3 });
      else if (a.need > D * 0.2) {
        const rgb = (a.tint ?? [1, 1, 1]).map((v, i) => v * a.k.tone[i]);
        this.burst(CRUMB, Math.round(3 + 9 * clamp(a.need / D, 0, 1)), at, D, { rgb, wide: 0.1, out: 1.5, up: 2.6, life: 0.7, size: 0.05 });
        if (a.need > D * 0.6) this.burst(PUFF, 7, [a.x, a.y + D * 0.05, a.z], D, { rgb: soil, wide: 0.3, out: 1.1, up: 0.5, life: 0.9, size: 0.34, pull: -0.1 });
      }
    } else if (what === 'land') this.burst(PUFF, Math.round(clamp(a * 1.1, 4, 14)), foot, D, { rgb: soil, wide: 0.25, out: 1.7, up: 0.35, life: 0.8, size: 0.3, pull: -0.1 });
    else if (what === 'bonk' || what === 'butt') this.burst(SPARK, 7, [(ball.x + a.x) / 2, ball.y, (ball.z + a.z) / 2], D, { rgb: [1.1, 1.0, 0.75], wide: 0.05, out: 1.8, up: 1.6, life: 0.4, size: 0.16, pull: 2 });
    else if (what === 'splash') this.burst(DROP, 20, foot, D, { rgb: [0.75, 0.95, 1], wide: 0.35, out: 1.5, up: 3.6, life: 0.7, size: 0.06, pull: 14 });
    else if (what === 'hot') this.burst(SPARK, 16, foot, D, { rgb: [2.2, 0.7, 0.12], wide: 0.3, out: 1.5, up: 4, life: 0.9, size: 0.12, pull: 6 });
    else if (what === 'boing') this.burst(SPARK, 8, foot, D, { rgb: [1.2, 0.5, 1.2], wide: 0.3, out: 1.4, up: 1.2, life: 0.5, size: 0.14, pull: 2 });
  }

  // ---- what drifts by itself ----

  motes() {
    const g = new THREE.BufferGeometry();
    const R = random(3);
    g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: DRIFT * 3 }, () => R()), 3));
    g.setAttribute('aLeaf', new THREE.Float32BufferAttribute(Array.from({ length: DRIFT }, (_, i) => (i < LEAVES ? 1 : 0)), 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
    const m = new THREE.ShaderMaterial({
      ...BLEND,
      uniforms: {
        uTime: { value: 0 }, uPixels: { value: 1 }, uSize: { value: 1 }, uBox: { value: 1 }, uMid: { value: new THREE.Vector3() }, uColour: { value: new THREE.Color() }, uRise: { value: 0 }, uStrong: { value: 0 }, uLeafA: { value: new THREE.Color() }, uLeafB: { value: new THREE.Color() }, uLeafy: { value: 0 },
      },
      vertexShader: /* glsl */`
        attribute float aLeaf; uniform float uTime, uPixels, uSize, uBox, uRise, uLeafy; uniform vec3 uMid; varying float vA; varying vec3 vLeaf;
        void main() {
          vec3 p = position;
          vec3 drift = vec3(sin(uTime * 0.21 + p.y * 40.0), sin(uTime * 0.17 + p.x * 40.0), cos(uTime * 0.19 + p.z * 40.0)) * (aLeaf > 0.5 ? 0.09 : 0.05);
          p = fract(p + drift + vec3(0.0, uTime * (aLeaf > 0.5 ? -0.028 : uRise), 0.0) - uMid / uBox) - 0.5; // a box that travels along; what leaves on one side comes in on the other
          vec4 at = viewMatrix * vec4(uMid + p * uBox, 1.0);
          gl_Position = projectionMatrix * at;
          float rim = smoothstep(0.5, 0.34, max(max(abs(p.x), abs(p.y)), abs(p.z)));
          vA = rim * (0.45 + 0.55 * sin(uTime * (1.0 + position.x * 3.0) + position.z * 50.0));
          vLeaf = vec3(0.0);
          float size = uSize * (0.5 + position.y);
          if (aLeaf > 0.5) { size = uSize * 2.6 * uLeafy; vA = rim; vLeaf = vec3(uTime * (1.0 + position.x) + position.z * 9.0, 0.35 + 0.65 * abs(sin(uTime * 2.3 + position.x * 30.0)), 1.0 + position.y); }
          gl_PointSize = clamp(uPixels * size / -at.z, 0.0, aLeaf > 0.5 ? 60.0 : 26.0);
          if (gl_PointSize < 0.5) gl_Position = vec4(0.0, 0.0, 9.0, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uColour, uLeafA, uLeafB; uniform float uStrong; varying float vA; varying vec3 vLeaf;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          if (vLeaf.z > 0.5) {
            float c = cos(vLeaf.x), s = sin(vLeaf.x);
            vec2 q = mat2(c, -s, s, c) * p; q.y /= vLeaf.y;
            float a = smoothstep(1.0, 0.86, abs(q.y) * 1.7 + q.x * q.x) * vA;
            if (a < 0.02) discard;
            gl_FragColor = vec4(mix(uLeafA, uLeafB, fract(vLeaf.z * 7.3)) * (0.55 + 0.6 * vLeaf.y) * a, a);
            return;
          }
          float d = smoothstep(1.0, 0.0, length(p));
          float k = d * max(vA, 0.0) * uStrong;
          gl_FragColor = vec4(uColour * k * k * d * 1.6, 0.0);
        }`,
    });
    this.drift = new THREE.Points(g, m);
    this.drift.frustumCulled = false;
    this.drift.renderOrder = 6;
    return this.drift;
  }

  /** kind: an entry like those in DRIFTS. light: brightness where the ball is. */
  update(time, ball, camera, pixels, kind, light) {
    this.time = time;
    const D = ball.size;
    const u = this.drift.material.uniforms;
    u.uTime.value = time;
    u.uPixels.value = pixels;
    u.uBox.value = D * 15;
    u.uSize.value = D * kind.size * 0.0007;
    u.uMid.value.set(ball.x, ball.y + D, ball.z).lerp(camera.position, 0.3);
    u.uColour.value.set(kind.colour);
    u.uRise.value = kind.rise;
    u.uStrong.value = kind.strong;
    u.uLeafy.value = kind.leaves ? 1 : 0;
    if (kind.leaves) { u.uLeafA.value.set(kind.leaves[0]); u.uLeafB.value.set(kind.leaves[1]); }
    const b = this.flying.material.uniforms;
    b.uTime.value = time;
    b.uPixels.value = pixels;
    b.uLight.value.setRGB(...light);
    if (this.fresh) [this.from, this.go, this.tint, this.span].forEach((a) => { a.needsUpdate = true; }); // eslint-disable-line no-param-reassign
    this.fresh = false;
  }

  clear() { this.span.array.fill(-9); this.fresh = true; }
}

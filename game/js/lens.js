// The lens: takes the picture of the world with its full range of light and develops it. Shade in corners, sunbeams, glow, motion blur, colours.
// Three steps of effort (rich): 2 for computers, 1 for phones, 0 when a device cannot keep up.
import * as THREE from 'three';
import { clamp } from './util.js';

const VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const EFFORT = [
  { part: 0, shade: 0, beams: 0, motion: 0, glows: 4 },
  { part: 0.42, shade: 7, beams: 8, motion: 5, glows: 4 },
  { part: 0.5, shade: 13, beams: 16, motion: 9, glows: 5 },
];

const SPOT = /* glsl */`
uniform sampler2D uDepth; uniform vec4 uLens; // near, far, half the width and height of the view at one metre
float away(vec2 p) { return uLens.x * uLens.y / (uLens.y - (uLens.y - uLens.x) * textureLod(uDepth, p, 0.0).r); }
vec3 spot(vec2 p) { float z = away(p); return vec3((p * 2.0 - 1.0) * uLens.zw * z, -z); }
float speckle(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;

const AIR = /* glsl */`
varying vec2 vUv; uniform vec2 uStep; uniform float uReach; uniform float uFar; uniform float uBeams; uniform vec3 uSun; uniform mat4 uToShadow; uniform highp sampler2DShadow uShadow;
${SPOT}
void main() {
  vec3 p = spot(vUv);
  float far = -p.z;
  float noise = speckle(gl_FragCoord.xy);
  float open = 1.0;
  if (far < uLens.y * 0.8) {
    vec3 l = p - spot(vUv - vec2(uStep.x, 0.0)), r = spot(vUv + vec2(uStep.x, 0.0)) - p, d = p - spot(vUv - vec2(0.0, uStep.y)), u = spot(vUv + vec2(0.0, uStep.y)) - p;
    vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));
    float wide = min(0.16, uReach / (2.0 * uLens.w * far)), sum = 0.0, limit = uReach * uReach;
    for (int i = 0; i < SHADE; i ++) {
      float t = (float(i) + 0.5) / float(SHADE), a = float(i) * 2.3999632 + noise * 6.2831853;
      vec3 q = spot(vUv + vec2(cos(a) * uLens.w / uLens.z, sin(a)) * wide * t) - p;
      float dd = dot(q, q), f = max(0.0, 1.0 - dd / limit);
      sum += f * f * max(0.0, (dot(q, n) - 0.006 * far) / (sqrt(dd) + uReach * 0.02));
    }
    open = clamp(1.0 - sum * 2.1 / float(SHADE), 0.0, 1.0);
  }
  float beam = 0.0;
  if (uBeams > 0.0) { // how much of the way to there lies in the sun
    float whole = length(p), way = min(whole, uFar);
    vec3 dir = p / whole;
    for (int i = 0; i < BEAMS; i ++) {
      vec3 s = (uToShadow * vec4(dir * way * (float(i) + noise) / float(BEAMS), 1.0)).xyz;
      beam += all(greaterThan(s, vec3(0.0))) && all(lessThan(s, vec3(1.0))) ? texture(uShadow, s) : 0.6;
    }
    float toward = max(dot(dir, uSun), 0.0);
    beam *= way / uFar / float(BEAMS) * uBeams * (0.10 + 0.55 * pow(toward, 3.0) + 0.9 * pow(toward, 14.0));
  }
  gl_FragColor = vec4(open, beam, far, 1.0);
}`;

const SOFTEN = /* glsl */`
varying vec2 vUv; uniform sampler2D uFrom; uniform vec2 uWay;
void main() {
  vec4 c = texture2D(uFrom, vUv);
  vec3 sum = vec3(c.rg, 1.0);
  for (int i = -2; i <= 2; i ++) if (i != 0) { vec4 q = texture2D(uFrom, vUv + uWay * float(i)); float w = exp(-abs(q.b - c.b) / (0.03 * c.b)) * (1.0 - 0.28 * abs(float(i))); sum += vec3(q.rg, 1.0) * w; }
  gl_FragColor = vec4(sum.rg / sum.b, c.b, 1.0);
}`;

const DOWN = /* glsl */`
varying vec2 vUv; uniform sampler2D uFrom; uniform vec2 uStep; uniform float uLeast;
vec3 bright(vec2 p) { vec3 c = min(texture2D(uFrom, p).rgb, vec3(24.0)); float l = max(c.r, max(c.g, c.b)); return uLeast > 0.0 ? c * smoothstep(uLeast, uLeast * 2.2, l) / (1.0 + l * 0.12) : c; }
void main() { gl_FragColor = vec4(bright(vUv) * 0.5 + (bright(vUv + uStep) + bright(vUv - uStep) + bright(vUv + uStep * vec2(1.0, -1.0)) + bright(vUv - uStep * vec2(1.0, -1.0))) * 0.125, 1.0); }`;
const UP = /* glsl */`
varying vec2 vUv; uniform sampler2D uFrom; uniform vec2 uStep; uniform float uShare;
vec3 at(float x, float y) { return texture2D(uFrom, vUv + uStep * vec2(x, y)).rgb; }
void main() { gl_FragColor = vec4(((at(-2.0, 0.0) + at(2.0, 0.0) + at(0.0, 2.0) + at(0.0, -2.0)) + (at(-1.0, 1.0) + at(1.0, 1.0) + at(1.0, -1.0) + at(-1.0, -1.0)) * 2.0) / 12.0 * uShare, 1.0); }`;

const DEVELOP = /* glsl */`
varying vec2 vUv; uniform sampler2D uScene; uniform sampler2D uAir; uniform sampler2D uGlow; uniform vec2 uStep;
uniform mat4 uBack; uniform float uShutter; uniform vec4 uOwn[2]; // the ball and the beetle, seen from the eye: they keep pace with it, so they stay sharp
uniform vec3 uBeamTint; uniform float uHaze; uniform float uTime; uniform float uShine;
uniform vec3 uLift; uniform vec3 uGamma; uniform vec3 uGain; uniform vec2 uTone; // colourfulness, contrast
${SPOT}
float own(vec3 p) { return max(smoothstep(uOwn[0].w, uOwn[0].w * 0.86, distance(p, uOwn[0].xyz)), smoothstep(uOwn[1].w, uOwn[1].w * 0.86, distance(p, uOwn[1].xyz))); }
vec3 film(vec3 c) { // keeps colours true and rolls off only the brightest light
  float x = min(c.r, min(c.g, c.b));
  c -= x < 0.08 ? x - 6.25 * x * x : 0.04;
  float top = max(c.r, max(c.g, c.b));
  if (top < 0.74) return c;
  float after = 1.0 - 0.0676 / (top + 0.26 - 0.74);
  return mix(c * after / top, vec3(after), 1.0 - 1.0 / (0.15 * (top - after) + 1.0));
}
void main() {
  vec3 c = texture2D(uScene, vUv).rgb;
  float noise = speckle(gl_FragCoord.xy);
#if AIRY || MOTION
  vec3 p = spot(vUv);
#endif
#if MOTION
  if (uShutter > 0.0) {
    vec4 was = uBack * vec4(p, 1.0);
    vec2 move = (vUv - (was.xy / was.w * 0.5 + 0.5)) * uShutter * (1.0 - own(p));
    move *= min(1.0, 0.03 / max(length(move), 1e-5));
    if (dot(move, move) > dot(uStep, uStep) * 0.5) {
      float all = 1.0;
      for (int i = 0; i < MOTION; i ++) { vec2 q = vUv + move * ((float(i) + noise) / float(MOTION) - 0.5); float w = 1.0 - own(spot(q)); c += texture2D(uScene, q).rgb * w; all += w; }
      c /= all;
    }
  }
#endif
#if AIRY
  vec4 air = texture2D(uAir, vUv);
  float clear = exp(-uHaze * uHaze * p.z * p.z);
  float open = mix(1.0, air.r, 0.86 * clear);
  c *= mix(vec3(open), vec3(1.0), (1.0 - open) * c / (c + 0.6)); // light bounces about in bright corners
  c += uBeamTint * air.g;
#endif
  c += texture2D(uGlow, vUv).rgb * uShine;
  vec2 rim = vUv - 0.5;
  c *= 1.0 - 0.42 * smoothstep(0.32, 1.0, dot(rim, rim) * 2.0);
  c = film(c * 1.06);
  c = pow(clamp(c, 0.0, 1.0), vec3(0.4545));
  c = pow(max(vec3(0.0), c * uGain + uLift * (1.0 - c)), 1.0 / uGamma);
  c = mix(c, c * c * (3.0 - 2.0 * c), uTone.y);
  float grey = dot(c, vec3(0.3, 0.59, 0.11));
  float vivid = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
  c = mix(vec3(grey), c, uTone.x + (1.0 - vivid) * 0.10); // pale colours gain more than strong ones
  gl_FragColor = vec4(c + (noise - 0.5) / 255.0, 1.0); // a hair of noise, so that skies show no bands
}`;

const PLAIN = { lift: [0, 0, 0], gamma: [1, 1, 1], gain: [1, 1, 1], tone: [1.04, 0.16], shine: 0.5, beams: 0 };

export default class Lens {
  /** samples: how often the edges of things are looked at, 0 for screens too fine to need it. */
  constructor(renderer, rich, samples) {
    this.renderer = renderer;
    this.rich = rich;
    this.samples = samples;
    this.type = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.camera = new THREE.Camera();
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.screen.frustumCulled = false;
    const u = {
      uScene: { value: null }, uDepth: { value: null }, uAir: { value: null }, uGlow: { value: null }, uStep: { value: new THREE.Vector2() }, uLens: { value: new THREE.Vector4() },
      uReach: { value: 1 }, uFar: { value: 1 }, uBeams: { value: 0 }, uSun: { value: new THREE.Vector3() }, uToShadow: { value: new THREE.Matrix4() }, uShadow: { value: null },
      uBack: { value: new THREE.Matrix4() }, uShutter: { value: 0 }, uOwn: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uBeamTint: { value: new THREE.Color() }, uHaze: { value: 0 }, uTime: { value: 0 }, uShine: { value: 0.5 },
      uLift: { value: new THREE.Vector3() }, uGamma: { value: new THREE.Vector3(1, 1, 1) }, uGain: { value: new THREE.Vector3(1, 1, 1) }, uTone: { value: new THREE.Vector2(1, 0) },
    };
    this.uniforms = u;
    const pass = (fragmentShader, uniforms, more = {}) => new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...more });
    this.soften = pass(SOFTEN, { uFrom: { value: null }, uWay: { value: new THREE.Vector2() } });
    this.down = pass(DOWN, { uFrom: { value: null }, uStep: { value: new THREE.Vector2() }, uLeast: { value: 0 } });
    this.up = pass(UP, { uFrom: { value: null }, uStep: { value: new THREE.Vector2() }, uShare: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.sets = {}; // the passes that differ from one effort to the next
    this.pass = pass;
    this.before = new THREE.Matrix4();
    this.now = new THREE.Matrix4();
    this.eye = new THREE.Vector3();
    this.grade(PLAIN);
  }

  /** The two passes made for an effort. */
  get set() {
    const { rich, uniforms } = this;
    this.sets[rich] ??= { // made when first needed
      air: EFFORT[rich].shade ? this.pass(AIR, uniforms, { defines: { SHADE: EFFORT[rich].shade, BEAMS: EFFORT[rich].beams } }) : null,
      develop: this.pass(DEVELOP, uniforms, { defines: { AIRY: EFFORT[rich].shade ? 1 : 0, MOTION: EFFORT[rich].motion } }),
    };
    return this.sets[rich];
  }

  size(w, h) {
    const e = EFFORT[this.rich];
    if (this.w === w && this.h === h && this.made === this.rich) return;
    Object.assign(this, { w, h, made: this.rich });
    [this.main, ...(this.airs ?? []), ...(this.glows ?? [])].forEach((t) => { t?.depthTexture?.dispose(); t?.dispose(); });
    const target = (x, y, more = {}) => new THREE.WebGLRenderTarget(Math.max(1, Math.round(x)), Math.max(1, Math.round(y)), { type: this.type, depthBuffer: false, ...more });
    this.main = target(w, h, { depthBuffer: true, samples: this.samples, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    this.airs = e.part ? [target(w * e.part, h * e.part), target(w * e.part, h * e.part)] : [];
    this.glows = Array.from({ length: e.glows }, (_, i) => { const f = 2 ** (i + (e.glows > 4 ? 1 : 2)); return target(w / f, h / f); });
  }

  /** How a place is developed: see GRADES in sky.js. t: how far on the way from a to b. */
  grade(a, b = a, t = 0) {
    const u = this.uniforms;
    const mix = (v, k) => v.fromArray((a[k] ?? PLAIN[k]).map((x, i) => x + ((b[k] ?? PLAIN[k])[i] - x) * t));
    mix(u.uLift.value, 'lift'); mix(u.uGamma.value, 'gamma'); mix(u.uGain.value, 'gain'); mix(u.uTone.value, 'tone');
    const one = (k) => (a[k] ?? PLAIN[k]) + ((b[k] ?? PLAIN[k]) - (a[k] ?? PLAIN[k])) * t;
    u.uShine.value = one('shine');
    this.beams = one('beams');
  }

  blit(material, target) {
    this.screen.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.screen, this.camera);
  }

  /** still: no motion blur, for those who asked for less movement. */
  shoot(scene, camera, {
    ball, beetle, sun, time, dt, still,
  }) {
    const { renderer, uniforms: u } = this;
    const { x: w, y: h } = renderer.getDrawingBufferSize(new THREE.Vector2());
    this.size(w, h);
    renderer.setRenderTarget(this.main);
    renderer.render(scene, camera);

    const D = ball.size;
    const { air, develop } = this.set;
    const calls = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    u.uScene.value = this.main.texture;
    u.uDepth.value = this.main.depthTexture;
    const e = camera.projectionMatrix.elements;
    u.uLens.value.set(camera.near, camera.far, 1 / e[0], 1 / e[5]);
    u.uStep.value.set(1 / w, 1 / h);
    u.uTime.value = time;
    u.uHaze.value = scene.fog?.density ?? 0;

    if (air) {
      u.uReach.value = D * 1.15;
      const { map, matrix, camera: box } = sun.shadow;
      u.uShadow.value = map?.depthTexture ?? null;
      u.uBeams.value = map ? this.beams : 0;
      u.uFar.value = box.right * 1.6;
      u.uToShadow.value.multiplyMatrices(matrix, camera.matrixWorld);
      u.uSun.value.copy(sun.position).sub(sun.target.position).normalize().transformDirection(camera.matrixWorldInverse);
      u.uBeamTint.value.copy(sun.color).multiplyScalar(sun.intensity * 0.3);
      this.blit(air, this.airs[0]);
      const s = this.soften.uniforms;
      [[1, 0], [0, 1]].forEach(([x, y], i) => { s.uFrom.value = this.airs[i].texture; s.uWay.value.set((x * 1.15) / this.airs[0].width, (y * 1.15) / this.airs[0].height); this.blit(this.soften, this.airs[1 - i]); });
      u.uAir.value = this.airs[0].texture;
    }

    // glow: the brightest light, spread over smaller and smaller pictures and gathered again
    const q = this.down.uniforms;
    this.glows.forEach((t, i) => {
      const from = i ? this.glows[i - 1] : this.main;
      q.uFrom.value = from.texture;
      q.uStep.value.set(1 / from.width, 1 / from.height);
      q.uLeast.value = i ? 0 : 0.95;
      this.blit(this.down, t);
    });
    renderer.autoClear = false;
    for (let i = this.glows.length - 1; i > 0; i -= 1) {
      this.up.uniforms.uFrom.value = this.glows[i].texture;
      this.up.uniforms.uStep.value.set(0.5 / this.glows[i].width, 0.5 / this.glows[i].height);
      this.up.uniforms.uShare.value = 0.72;
      this.blit(this.up, this.glows[i - 1]);
    }
    u.uGlow.value = this.glows[0].texture;

    // where every spot was one picture ago
    this.now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const jump = this.eye.distanceTo(camera.position) > D * 2;
    u.uBack.value.multiplyMatrices(this.before, camera.matrixWorld);
    u.uShutter.value = still || jump || dt <= 0 ? 0 : clamp(0.0085 / dt, 0, 1);
    this.before.copy(this.now);
    this.eye.copy(camera.position);
    const [a, b] = u.uOwn.value;
    const v = new THREE.Vector3(ball.x, ball.y, ball.z).applyMatrix4(camera.matrixWorldInverse);
    a.set(v.x, v.y, v.z, D * 0.92);
    v.copy(beetle).applyMatrix4(camera.matrixWorldInverse);
    b.set(v.x, v.y, v.z, D * 0.6);
    this.blit(develop, null);
    renderer.autoClear = true;
    renderer.shadowMap.autoUpdate = calls;
  }
}

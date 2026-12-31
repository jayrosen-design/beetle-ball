// Sky, sunlight and air for each time of day.
import * as THREE from 'three';
import { clamp, lerp, random } from './util.js';

/** How the picture is developed in each kind of light. lift, gamma, gain: colour of the shadows, the middle and the lights. tone: colourfulness, contrast. shine: glow around bright things. beams: light in the air. */
export const GRADES = {
  morning: { lift: [0.004, 0.012, 0.036], gamma: [1.02, 1.0, 0.98], gain: [1.03, 1.0, 0.95], tone: [1.08, 0.24], shine: 0.55, beams: 0.75 },
  noon: { lift: [0, 0.006, 0.022], gamma: [1.0, 1.01, 1.0], gain: [1.02, 1.01, 0.98], tone: [1.12, 0.26], shine: 0.45, beams: 0.5 },
  golden: { lift: [0.010, 0.006, 0.044], gamma: [1.0, 1.0, 1.0], gain: [1.03, 1.0, 0.98], tone: [1.05, 0.30], shine: 0.6, beams: 0.5 },
  afterrain: { lift: [0.004, 0.014, 0.026], gamma: [0.99, 1.01, 1.02], gain: [0.99, 1.0, 1.01], tone: [1.0, 0.24], shine: 0.6, beams: 0.5 },
  dawn: { lift: [0.010, 0.008, 0.036], gamma: [1.01, 1.0, 0.98], gain: [1.04, 1.0, 0.95], tone: [1.10, 0.28], shine: 0.55, beams: 0.65 },
  blaze: { lift: [0.006, 0.006, 0.020], gamma: [1.01, 1.0, 0.98], gain: [1.04, 1.0, 0.94], tone: [1.12, 0.27], shine: 0.45, beams: 0.5 },
  dusk: { lift: [0.014, 0.004, 0.044], gamma: [1.02, 0.99, 1.0], gain: [1.03, 0.99, 0.98], tone: [1.08, 0.30], shine: 0.6, beams: 0.55 },
  fair: { lift: [0, 0.006, 0.024], gamma: [1.0, 1.01, 1.01], gain: [1.02, 1.01, 1.0], tone: [1.17, 0.26], shine: 0.5, beams: 0.4 },
  under: { lift: [0.008, 0.004, 0.020], gamma: [1.09, 1.07, 1.06], gain: [1.02, 1.0, 0.98], tone: [1.03, 0.22], shine: 0.75, beams: 0.35 },
};

/** The colour of the sky in a direction. disc: whether the sun itself is seen. */
export const SKY = /* glsl */`
uniform vec3 uTop, uMid, uLow, uSunColour, uFog, uSun; uniform sampler2D uCloud; uniform float uCover, uTime;
float heap(vec2 p) { // how thick the clouds are at a spot: big heaps with curled edges
  float n = texture2D(uCloud, p * 0.62 + uTime * 0.0007).r * 0.62 + texture2D(uCloud, p * 2.3 - uTime * 0.0011).r * 0.25;
  float curl = abs(texture2D(uCloud, p * 6.1 + uTime * 0.003).r - 0.5) * 0.17 + abs(texture2D(uCloud, p * 14.7).r - 0.5) * 0.08;
  return smoothstep(0.0, 0.17, n - curl - 0.70 + uCover * 0.56);
}
vec3 skyAt(vec3 d, float disc) {
  float h = d.y;
  vec3 c = mix(uLow, uMid, smoothstep(0.0, 0.16, h));
  c = mix(c, uTop, smoothstep(0.1, 0.75, h));
  float s = max(dot(d, uSun), 0.0);
  float halo = pow(s, 6.0) * 0.26 + pow(s, 60.0) * 0.55 + pow(s, 700.0) * 2.6; // the air around the sun
  c += uSunColour * halo;
  if (h > 0.01) {
    vec2 p = d.xz / (h + 0.22) * 0.30;
    float wisp = texture2D(uCloud, p * vec2(0.55, 2.1) + vec2(0.3, uTime * 0.0006)).r * texture2D(uCloud, p * vec2(1.7, 5.2) + 0.6).r;
    c = mix(c, mix(uMid, vec3(1.0), 0.75) * 1.05 + uSunColour * pow(s, 4.0) * 0.25, smoothstep(0.22, 0.52, wisp) * 0.42 * smoothstep(0.08, 0.4, h));
    float k = heap(p);
    if (k > 0.003) {
      vec2 way = normalize(uSun.xz + vec2(1e-4)) * 0.022;
      float shade = heap(p + way) * 0.9 + heap(p + way * 2.2) * 0.7 + heap(p + way * 4.4) * 0.5; // cloud between here and the sun
      float light = exp(-shade * 1.15) * (1.0 - 0.45 * exp(-k * 3.5));
      vec3 dark = mix(uTop, mix(uMid, uLow, 0.5), 0.62) * 0.80;
      vec3 cloud = dark + mix(vec3(1.0), uSunColour, 0.55) * light * 1.15 + uSunColour * (pow(s, 5.0) * 0.35 + pow(s, 30.0) * 1.6) * (1.0 - k * 0.8);
      c = mix(c, cloud, k * 0.94 * smoothstep(0.02, 0.18, h));
    }
  }
  c += uSunColour * smoothstep(0.99935, 0.99965, s) * 26.0 * disc;
  return mix(c, uFog + uSunColour * pow(s, 8.0) * 0.22, smoothstep(0.085, -0.01, h));
}
`;

function cloudNoise() {
  const n = 256;
  const R = random(77);
  const out = new Float32Array(n * n);
  for (let o = 0; o < 6; o += 1) {
    const c = 4 * 2 ** o;
    const g = Float32Array.from({ length: c * c }, () => R());
    for (let y = 0; y < n; y += 1) {
      for (let x = 0; x < n; x += 1) {
        const [u, v] = [(x / n) * c, (y / n) * c];
        const [i, j] = [Math.floor(u), Math.floor(v)];
        const [f, h] = [u - i, v - j].map((t) => t * t * (3 - 2 * t));
        const at = (a, b) => g[((j + b) % c) * c + ((i + a) % c)];
        out[y * n + x] += ((at(0, 0) * (1 - f) + at(1, 0) * f) * (1 - h) + (at(0, 1) * (1 - f) + at(1, 1) * f) * h) * 0.5 ** (o + 1);
      }
    }
  }
  const t = new THREE.DataTexture(Uint8Array.from(out, (v) => clamp(v * 255, 0, 255)), n, n, THREE.RedFormat);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** What SKY needs to be told. */
export const skyLook = () => ({
  uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uSunColour: { value: new THREE.Color() }, uFog: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3() }, uCloud: { value: cloudNoise() }, uCover: { value: 0.5 }, uTime: { value: 0 },
});

export default class Sky {
  /** shared: what skyLook gives, also used by the things painted like the sky. */
  constructor(renderer, scene, shared, shadowSize) {
    this.scene = scene;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.look = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      uniforms: {
        ...shared, uGround: { value: new THREE.Color() }, uPlain: { value: 0 },
      },
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: /* glsl */`
        ${SKY}
        uniform vec3 uGround; uniform float uPlain;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          vec3 c = skyAt(d, 1.0 - uPlain);
          if (uPlain > 0.5) c = mix(c, uGround, smoothstep(0.02, -0.12, d.y));
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), this.look);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    scene.add(this.dome);

    this.sun = new THREE.DirectionalLight('#fff', 3);
    this.sun.castShadow = shadowSize > 0;
    this.sun.shadow.mapSize.set(shadowSize, shadowSize);
    this.sun.shadow.radius = 2.0;
    scene.add(this.sun, this.sun.target);
    this.dir = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.up = new THREE.Vector3();
  }

  /** moods: one, or several: the first is the sky above, the others the air of the places below, or another sky. */
  set(moods, side) {
    this.grades = moods.map((m, i) => GRADES[m.id] ?? (i ? GRADES.under : GRADES.noon));
    this.targets?.forEach((t) => t.dispose());
    const u = this.look.uniforms;
    const room = new THREE.Scene();
    room.add(new THREE.Mesh(this.dome.geometry, this.look));
    u.uPlain.value = 1;
    this.stages = moods.map((m) => ({
      haze: m.haze, power: m.power, ambient: m.ambient, fog: new THREE.Color(m.fog), light: new THREE.Color(m.light), sky: GRADES[m.id] ? m.sky.map((c) => new THREE.Color(c)) : null, clouds: m.clouds ?? 0, dir: new THREE.Vector3(m.sun[0] * side, m.sun[1], m.sun[2]).normalize(),
    }));
    // light from all around comes from a small picture of this same sky; the first comes last and stays
    this.targets = [...moods].reverse().map((mood, i) => {
      [u.uTop, u.uMid, u.uLow].forEach((v, k) => v.value.set(mood.sky[k]));
      u.uSunColour.value.set(mood.light);
      u.uGround.value.set(mood.ground).multiplyScalar(0.55);
      u.uFog.value.set(mood.fog);
      u.uSun.value.copy(this.stages[moods.length - 1 - i].dir);
      u.uCover.value = mood.clouds ?? 0;
      return this.pmrem.fromScene(room, 0.02, 0.1, 10);
    }).reverse();
    u.uPlain.value = 0;
    this.sky = [u.uTop, u.uMid, u.uLow, u.uSunColour].map((v) => v.value.clone());
    this.cover = u.uCover.value;
    this.scene.fog = new THREE.FogExp2(moods[0].fog, moods[0].haze);
    this.sun.shadow.camera.up.set(0, 1, 0);
    this.sink(0);
  }

  /** v: how far down, 0 under the open sky. Between two whole numbers lies the shaft from one place to the next. */
  sink(v) {
    const { stages, scene } = this;
    const a = Math.min(stages.length - 1, Math.floor(v));
    const [p, q] = [stages[a], stages[Math.min(stages.length - 1, a + 1)]];
    const t = v - a;
    this.dir.lerpVectors(p.dir, q.dir, t).normalize();
    this.sun.color.lerpColors(p.light, q.light, t);
    this.sun.intensity = lerp(p.power, q.power, t);
    scene.fog.color.lerpColors(p.fog, q.fog, t);
    scene.fog.density = p.haze * (q.haze / p.haze) ** t;
    scene.environment = this.targets[Math.round(Math.min(stages.length - 1, v))].texture;
    scene.environmentIntensity = lerp(p.ambient, q.ambient, t);
    const u = this.look.uniforms;
    if (stages[1]?.sky) { // from one sky to another
      [u.uTop, u.uMid, u.uLow].forEach((c, i) => c.value.lerpColors(p.sky[i], q.sky[i], t));
      u.uSunColour.value.copy(this.sun.color);
      u.uFog.value.copy(scene.fog.color);
      u.uSun.value.copy(this.dir);
      u.uCover.value = lerp(p.clouds, q.clouds, t);
    } else if (stages.length > 1) { // below there is no sky, only dark air
      const deep = clamp(v * 1.6, 0, 1);
      u.uFog.value.copy(scene.fog.color);
      [u.uTop, u.uMid, u.uLow].forEach((c, i) => c.value.lerpColors(this.sky[i], scene.fog.color, deep));
      u.uSunColour.value.copy(this.sky[3]).multiplyScalar(1 - deep);
      u.uCover.value = this.cover * (1 - deep);
    }
  }

  /** The two ways of developing between which a depth lies, and how far it is from one to the other. */
  graded(v = 0) {
    const last = this.grades.length - 1;
    const a = Math.min(last, Math.floor(v));
    return [this.grades[a], this.grades[Math.min(last, a + 1)], v - a];
  }

  /** Keeps the sharp part of the shadows around the ball. */
  update(time, ball, camera) {
    this.look.uniforms.uTime.value = time;
    const { sun } = this;
    if (!sun.castShadow) return;
    const reach = clamp(ball.size * 9, 0.42, 75);
    const c = sun.shadow.camera;
    if (Math.abs(c.right - reach) > reach * 0.06 || !this.reach) {
      Object.assign(c, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.01 * reach, far: reach * 6 });
      c.updateProjectionMatrix();
      sun.shadow.normalBias = reach * 0.0022;
      sun.shadow.bias = -0.0006;
      this.reach = reach;
    }
    // a little ahead of the ball, moved in whole shadow-map steps so that edges do not crawl
    const step = (this.reach * 2) / sun.shadow.mapSize.x;
    const { right, up, dir } = this;
    right.set(0, 1, 0).cross(dir).normalize();
    up.copy(dir).cross(right);
    const t = sun.target.position;
    t.set(ball.x + (ball.x - camera.position.x) * 0.55, ball.y, ball.z + (ball.z - camera.position.z) * 0.55);
    const [a, b, d] = [t.dot(right), t.dot(up), t.dot(dir)];
    t.copy(right).multiplyScalar(Math.round(a / step) * step).addScaledVector(up, Math.round(b / step) * step).addScaledVector(dir, d);
    sun.position.copy(t).addScaledVector(dir, this.reach * 3);
  }
}

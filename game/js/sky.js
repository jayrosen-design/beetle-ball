// Sky, sunlight and air for each time of day.
import * as THREE from 'three';
import { clamp, lerp, random } from './util.js';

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

export default class Sky {
  constructor(renderer, scene, shadowSize) {
    this.scene = scene;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.look = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      uniforms: {
        uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uSunColour: { value: new THREE.Color() }, uGround: { value: new THREE.Color() }, uFog: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3() }, uCloud: { value: cloudNoise() }, uCover: { value: 0.5 }, uTime: { value: 0 }, uPlain: { value: 0 },
      },
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: /* glsl */`
        uniform vec3 uTop, uMid, uLow, uSunColour, uGround, uFog, uSun; uniform sampler2D uCloud; uniform float uCover, uTime, uPlain;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float h = d.y;
          vec3 c = mix(uLow, uMid, smoothstep(0.0, 0.16, h));
          c = mix(c, uTop, smoothstep(0.1, 0.75, h));
          float s = max(dot(d, uSun), 0.0);
          c += uSunColour * (pow(s, 7.0) * 0.22 + pow(s, 90.0) * 0.45);
          if (h > 0.01) {
            vec2 p = d.xz / (h + 0.16) * 0.16;
            float n = texture2D(uCloud, p + uTime * 0.0016).r * 0.62 + texture2D(uCloud, p * 2.7 - uTime * 0.0023).r * 0.38;
            float k = smoothstep(1.0 - uCover, 1.22 - uCover, n + 0.12) * smoothstep(0.02, 0.2, h);
            float lit = smoothstep(0.0, 0.35, texture2D(uCloud, p + uSun.xz * 0.035 + uTime * 0.0016).r - n + 0.22);
            vec3 cloud = mix(mix(uMid, vec3(1.0), 0.72) * 1.04, mix(uTop, uLow, 0.6) * 0.86, lit * 0.55) + uSunColour * pow(s, 5.0) * 0.18;
            c = mix(c, cloud, k * 0.92);
          }
          c += uSunColour * smoothstep(0.9993, 0.9997, s) * 6.0 * (1.0 - uPlain);
          c = mix(c, uFog, smoothstep(0.075, -0.01, h));
          if (uPlain > 0.5) c = mix(c, uGround, smoothstep(0.02, -0.12, h));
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
    this.sun.shadow.radius = 2.4;
    scene.add(this.sun, this.sun.target);
    this.dir = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.up = new THREE.Vector3();
  }

  /** moods: one, or several for a way down: the first is the sky above, the others the air of the places below. */
  set(moods, side) {
    this.targets?.forEach((t) => t.dispose());
    const u = this.look.uniforms;
    const room = new THREE.Scene();
    room.add(new THREE.Mesh(this.dome.geometry, this.look));
    u.uPlain.value = 1;
    this.stages = moods.map((m) => ({
      haze: m.haze, power: m.power, ambient: m.ambient, fog: new THREE.Color(m.fog), light: new THREE.Color(m.light), dir: new THREE.Vector3(m.sun[0] * side, m.sun[1], m.sun[2]).normalize(),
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
    if (stages.length > 1) { // below there is no sky, only dark air
      const u = this.look.uniforms;
      const deep = clamp(v * 1.6, 0, 1);
      u.uFog.value.copy(scene.fog.color);
      [u.uTop, u.uMid, u.uLow].forEach((c, i) => c.value.lerpColors(this.sky[i], scene.fog.color, deep));
      u.uSunColour.value.copy(this.sky[3]).multiplyScalar(1 - deep);
      u.uCover.value = this.cover * (1 - deep);
    }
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

// A shaft of light over every golden sun, to be seen from far off: pale while the way up still asks for a bigger ball, golden once it is open.
import * as THREE from 'three';

const M = new THREE.Matrix4();

export default class Suns {
  constructor(room = 32) {
    const g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    this.state = new THREE.InstancedBufferAttribute(new Float32Array(room * 2), 2); // size of the sun, open or not
    g.setAttribute('aState', this.state);
    const look = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uFar: { value: 20 }, uTime: { value: 0 } },
      vertexShader: /* glsl */`
        attribute vec2 aState; uniform float uFar; varying vec2 vAt; varying float vStrong; varying float vOpen;
        void main() {
          vec3 foot = instanceMatrix[3].xyz;
          vec3 to = cameraPosition - foot;
          float d = length(to);
          vec3 side = normalize(vec3(to.z, 0.0, -to.x));
          vec3 p = foot + side * position.x * (aState.x * 0.42 + d * 0.022) + vec3(0.0, position.y * (aState.x * 1.6 + d * 0.34), 0.0);
          vAt = vec2(position.x * 2.0, position.y);
          vOpen = aState.y;
          vStrong = smoothstep(uFar, uFar * 0.6, d) * smoothstep(aState.x * 1.5, aState.x * 5.0, d);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform float uTime; varying vec2 vAt; varying float vStrong; varying float vOpen;
        void main() {
          float across = 1.0 - abs(vAt.x);
          float a = (across * across * 0.5 + smoothstep(0.75, 1.0, across) * 0.5) * pow(1.0 - vAt.y, 1.6);
          a *= mix(0.26, 0.62 + 0.12 * sin(uTime * 3.0), vOpen) * vStrong;
          gl_FragColor = vec4(mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.72, 0.16), vOpen) * a, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.InstancedMesh(g, look, room);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.name = 'suns';
  }

  /** Each sun belongs to the way up that ends nearest to it. */
  begin(things, climbs) {
    this.list = things.filter((t) => t.k.id === 'golden_sun').map((t) => {
      const end = (c) => Math.hypot(c.points.at(-1)[0] - t.x, c.points.at(-1)[1] - t.z);
      const way = [...climbs].sort((a, b) => end(a) - end(b))[0];
      return { t, size: end(way) < 5 ? way.size : 0 };
    });
  }

  get found() { return this.list.filter((s) => s.t.held || !s.t.live).length; }

  update(time, size, field) {
    let n = 0;
    this.list.forEach(({ t, size: need }) => {
      if (!t.live || !field.inView(t)) return;
      this.mesh.setMatrixAt(n, M.makeTranslation(t.x, t.y + t.k.dims[1] * t.scale * 0.5, t.z));
      this.state.setXY(n, t.scale * 0.4, size >= need ? 1 : 0);
      n += 1;
    });
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.state.needsUpdate = true;
    const u = this.mesh.material.uniforms;
    u.uTime.value = time;
    u.uFar.value = 16 + size * 90; // a small ball sees those of the garden, a bigger one the whole farm
  }
}

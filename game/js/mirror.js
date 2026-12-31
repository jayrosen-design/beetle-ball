// Still water as a mirror: the world is drawn a second time from below the surface, small, and only while water is in view.
import * as THREE from 'three';

const PLANE = new THREE.Plane();
const CLIP = new THREE.Vector4();
const Q = new THREE.Vector4();
const V = new THREE.Vector3();

export default class Mirror {
  constructor(renderer, share) {
    this.renderer = renderer;
    this.share = share; // width of the picture against that of the screen
    this.camera = new THREE.PerspectiveCamera();
    this.camera.matrixAutoUpdate = false;
    this.target = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType });
    this.uniforms = { uMirror: { value: this.target.texture }, uMirrorAt: { value: new THREE.Matrix4() }, uMirrorOn: { value: 0 } };
    this.turn = 0;
  }

  /** level: height of the water. hidden: what is left out. every: draws on every nth picture only. */
  shoot(scene, camera, level, hidden, every = 1) {
    const { renderer, camera: eye, uniforms: u } = this;
    this.turn += 1;
    if (camera.position.y < level + 1e-4) { u.uMirrorOn.value = 0; return; }
    if (u.uMirrorOn.value && this.turn % every) return;
    const { x, y } = renderer.getDrawingBufferSize(new THREE.Vector2());
    this.target.setSize(Math.max(8, Math.round(x * this.share)), Math.max(8, Math.round(y * this.share)));

    // the same view, turned over at the surface: seen from below, left and right stay as they are
    const m = eye.matrixWorld.copy(camera.matrixWorld);
    const e = m.elements;
    [0, 4, 8].forEach((c) => { e[c + 1] = -e[c + 1]; });
    e[13] = 2 * level - e[13];
    [0, 1, 2].forEach((c) => { e[4 + c] = -e[4 + c]; }); // two turns keep front faces in front
    eye.position.setFromMatrixPosition(m);
    eye.matrixWorldInverse.copy(m).invert();
    eye.projectionMatrix.copy(camera.projectionMatrix);
    u.uMirrorAt.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);

    // nothing below the surface: the near side of the view is laid along it
    PLANE.setFromNormalAndCoplanarPoint(V.set(0, 1, 0), new THREE.Vector3(0, level - 0.002, 0)).applyMatrix4(eye.matrixWorldInverse);
    CLIP.set(PLANE.normal.x, PLANE.normal.y, PLANE.normal.z, PLANE.constant);
    const p = eye.projectionMatrix.elements;
    Q.set((Math.sign(CLIP.x) + p[8]) / p[0], (Math.sign(CLIP.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
    CLIP.multiplyScalar(2 / CLIP.dot(Q));
    p[2] = CLIP.x; p[6] = CLIP.y; p[10] = CLIP.z + 1; p[14] = CLIP.w;
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();

    const seen = hidden.map((o) => o.visible);
    hidden.forEach((o) => { o.visible = false; }); // eslint-disable-line no-param-reassign
    const auto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    const { matrixWorldAutoUpdate } = eye;
    eye.matrixWorldAutoUpdate = false;
    renderer.setRenderTarget(this.target);
    renderer.render(scene, eye);
    renderer.setRenderTarget(null);
    eye.matrixWorldAutoUpdate = matrixWorldAutoUpdate;
    renderer.shadowMap.autoUpdate = auto;
    hidden.forEach((o, i) => { o.visible = seen[i]; }); // eslint-disable-line no-param-reassign
    u.uMirrorOn.value = 1;
  }

  off() { this.uniforms.uMirrorOn.value = 0; }
}

/** For water: what the mirror shows at a spot, leant by the ripples. Needs vWorld, the place in the world. */
export const MIRROR = /* glsl */`
uniform sampler2D uMirror; uniform mat4 uMirrorAt; uniform float uMirrorOn;
vec3 mirrored(vec3 at, vec2 ripple) { vec4 p = uMirrorAt * vec4(at, 1.0); vec2 uv = p.xy / p.w + ripple; return texture2D(uMirror, clamp(uv, 0.001, 0.999)).rgb; }
`;

/** The mirror picture in place of the plain light of the sky, more of it the flatter one looks. lean: slope of the ripples. */
export const SURFACE = /* glsl */`
  if (uMirrorOn > 0.5) {
    float bend = 0.02 + 0.98 * pow(clamp(edge, 0.0, 1.0), 5.0);
    float share = clamp(bend * 1.25 + 0.05, 0.0, 0.96) * smoothstep(0.0, 0.1, vDeep);
    vec3 seen = min(mirrored(vWorld, lean * vec2(0.35, 0.5)), vec3(8.0));
    outgoingLight = mix(outgoingLight - totalSpecular + reflectedLight.directSpecular, seen, share);
    diffuseColor.a = max(diffuseColor.a, share);
  }
`;

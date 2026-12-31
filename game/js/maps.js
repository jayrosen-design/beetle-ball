// Surface maps, worked out on the graphics chip while the game loads, so that nothing more has to be downloaded:
// from every picture its relief (which way the surface leans), its roughness and how open to the sky each spot is; and one picture of noise that everything shares.
import * as THREE from 'three';

const VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
const flat = new THREE.Camera();

function bake(renderer, width, height, fragmentShader, uniforms, wrap) {
  const target = new THREE.WebGLRenderTarget(width, height, {
    depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: wrap, wrapT: wrap, anisotropy: 4,
  });
  screen.material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader, depthTest: false, depthWrite: false });
  renderer.setRenderTarget(target);
  renderer.render(screen, flat);
  renderer.setRenderTarget(null);
  screen.material.dispose();
  return target.texture;
}

/** Red: soft clouds of noise. Green: cells, like grains or scales. Blue and alpha: which way the relief of both leans. It repeats without a seam. */
export function noise(renderer) {
  return bake(renderer, 256, 256, /* glsl */`
    varying vec2 vUv;
    vec2 at(vec2 i, float n) { i = mod(i, n); vec3 q = fract(vec3(i.xyx) * vec3(0.1031, 0.1030, 0.0973) + n * 0.013); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
    float soft(vec2 p, float n) { p *= n; vec2 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(at(i, n).x, at(i + vec2(1.0, 0.0), n).x, f.x), mix(at(i + vec2(0.0, 1.0), n).x, at(i + 1.0, n).x, f.x), f.y); }
    float clouds(vec2 p) { return soft(p, 5.0) * 0.4 + soft(p + 0.31, 11.0) * 0.27 + soft(p + 0.17, 23.0) * 0.17 + soft(p + 0.73, 47.0) * 0.1 + soft(p + 0.41, 96.0) * 0.06; }
    float cells(vec2 p, float n) { p *= n; vec2 i = floor(p), f = p - i; float d = 9.0; for (int a = -1; a <= 1; a += 1) for (int b = -1; b <= 1; b += 1) { vec2 o = vec2(a, b); d = min(d, length(o + at(i + o, n) - f)); } return d; }
    float relief(vec2 p) { return clouds(p) + 0.16 * (1.0 - cells(p, 24.0)); }
    void main() {
      float e = 1.0 / 256.0;
      vec2 lean = vec2(relief(vUv + vec2(e, 0.0)) - relief(vUv - vec2(e, 0.0)), relief(vUv + vec2(0.0, e)) - relief(vUv - vec2(0.0, e))) * 5.0;
      gl_FragColor = vec4(smoothstep(0.25, 0.75, clouds(vUv)), cells(vUv, 24.0), clamp(lean * 0.5 + 0.5, 0.0, 1.0));
    }`, {}, THREE.RepeatWrapping);
}

/** Red, green: which way the surface leans. Blue: roughness, 0.5 leaves it as it is. Alpha: how open. strong: height of the relief. */
export function relief(renderer, picture, width, height, { strong = 1, wrap = THREE.RepeatWrapping, most = 6 } = {}) {
  return bake(renderer, width, height, /* glsl */`
    uniform sampler2D uPicture; uniform vec2 uStep; uniform float uStrong; varying vec2 vUv;
    float tone(vec2 p, float lod) { return sqrt(dot(textureLod(uPicture, p, min(lod, ${most.toFixed(1)})).rgb, vec3(0.3, 0.6, 0.1))); }
    vec2 lean(float wide, float lod) { vec2 e = uStep * wide; return vec2(tone(vUv + vec2(e.x, 0.0), lod) - tone(vUv - vec2(e.x, 0.0), lod), tone(vUv + vec2(0.0, e.y), lod) - tone(vUv - vec2(0.0, e.y), lod)); }
    void main() {
      vec2 g = lean(1.0, 0.0) * 1.1 + lean(2.0, 1.0) * 1.2 + lean(4.0, 2.0) * 1.3;
      float here = tone(vUv, 0.5);
      float open = clamp(1.0 + (here - tone(vUv, 3.0)) * 2.4 + (here - tone(vUv, 5.0)) * 1.2, 0.0, 1.0);
      gl_FragColor = vec4(clamp(g * uStrong * 0.5 + 0.5, 0.0, 1.0), clamp(0.5 + (tone(vUv, 4.0) - here) * 1.4, 0.0, 1.0), open);
    }`, { uPicture: { value: picture }, uStep: { value: new THREE.Vector2(1 / width, 1 / height) }, uStrong: { value: strong } }, wrap);
}

/** Leans a normal by a slope given along the two axes of a picture. */
export const TILT = /* glsl */`
vec3 tilt(vec3 n, vec3 at, vec2 uv, vec2 slope) {
  vec3 q0 = dFdx(at), q1 = dFdy(at);
  vec2 s0 = dFdx(uv), s1 = dFdy(uv);
  vec3 a = cross(q1, n), b = cross(n, q0);
  vec3 t = a * s0.x + b * s1.x, u = a * s0.y + b * s1.y;
  float big = max(dot(t, t), dot(u, u));
  return big > 0.0 ? normalize(n - (t * slope.x + u * slope.y) * inversesqrt(big)) : n;
}
`;

/** Light that has passed through thin or soft things: leaves, petals, fruit, ears. Goes after the light has been added up. */
export const THROUGH = /* glsl */`
#if NUM_DIR_LIGHTS > 0
if (vSoft > 0.0) {
  vec3 sun = directionalLights[0].direction;
  vec3 glow = mix(directLight.color, directionalLights[0].color, 0.3); // the thing shades its own back, yet light comes through
  float back = pow(saturate(dot(geometryViewDir, -normalize(sun + normal * 0.45))), 3.0);
  float round = saturate(0.42 - dot(normal, sun)) * saturate(dot(normal, sun) + 0.75);
  reflectedLight.directDiffuse += glow * RECIPROCAL_PI * diffuseColor.rgb * mix(vec3(1.0), normalize(diffuseColor.rgb + 0.02) * 1.7, 0.5) * vSoft * (back * 1.5 + round * 0.95);
}
#endif
`;

/** Shadows that are sharp where a thing stands and soften with distance from it: a few looks deeper into the shadow tell how far off its cause is. */
export function softenShadows(looks, taps, wide) {
  const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
  const [from, to] = [chunk.indexOf('shadow = (\n'), chunk.indexOf(') * 0.2;\n')];
  if (from < 0 || to < 0) return; // another version of three.js: its own shadows will do
  THREE.ShaderChunk.shadowmap_pars_fragment = `${chunk.slice(0, from)}
    float far = 0.0;
    for (int i = 0; i < ${looks}; i ++) far += 1.0 - texture(shadowMap, vec3(shadowCoord.xy + vogelDiskSample(i, ${looks}, phi) * texelSize * 9.0, shadowCoord.z - 0.0035 - 0.034 * float(i) / ${looks.toFixed(1)}));
    radius *= mix(0.75, ${wide.toFixed(1)}, smoothstep(0.0, 0.6, far / ${looks.toFixed(1)}));
    shadow = 0.0;
    for (int i = 0; i < ${taps}; i ++) shadow += texture(shadowMap, vec3(shadowCoord.xy + vogelDiskSample(i, ${taps}, phi) * radius, shadowCoord.z));
    shadow /= ${taps.toFixed(1)};
    ${chunk.slice(to + ') * 0.2;\n'.length)}`;
}

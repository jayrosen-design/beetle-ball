// Runs inside headless Chromium for scenes.mjs. Every ecosystem is a small landscape made of the app's own plants and animals.
// The camera stands at the origin and looks towards -z. Everything is in metres; still water lies at height 0.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

const { clamp, degToRad, lerp, smoothstep } = THREE.MathUtils;

// plants: [id, how many, [left, right], [near, far], { size, float: on the water, dry: only on land, turn: how much they face different ways, clear }]   animals: [id, x, z, turn in degrees, clip, moment 0..1, { y, size, lean }]
const SCENES = {
  pineland: {
    eye: 1.15, look: [0, 1.75, -10], sky: ['#4f9fd6', '#f4e3c0'], sun: [-60, 28, '#ffe2b0', 3.4], soil: ['#b59f6b', '#94824a', '#7f8a45'], haze: 0.011, trees: 9,
    plants: [['longleaf_pine', 30, [-42, 42], [9, 85]], ['wiregrass', 760, [-15, 15], [3, 30], { size: [0.75, 1.15], clear: -0.8 }], ['saw_palmetto', 22, [-24, 24], [7, 45], { size: [0.6, 1] }],
      ['pine_lily', 5, [-3, 3], [2.4, 6]], ['tickseed', 7, [-4, 4], [2.4, 7]]],
    animals: [['gopher_tortoise', 0.75, -4.1, -50, 'move', 0.3], ['shermans_fox_squirrel', -0.95, -4, 55, 'eat', 0.4], ['white_tailed_deer', 3.2, -10, -70, 'idle', 0.3]],
  },
  scrub: {
    eye: 0.95, look: [0, 1.05, -10], sky: ['#3d8fd0', '#d9ecf2'], sun: [50, 48, '#fff4dd', 3.4], soil: ['#efe6d2', '#e3d6bb', '#cfc09c'], haze: 0.006, trees: 6,
    plants: [['sand_pine', 16, [-30, 30], [10, 60]], ['myrtle_oak', 40, [-26, 26], [5.5, 45], { size: [0.6, 1] }], ['florida_rosemary', 20, [-12, 12], [4, 24], { size: [0.6, 1] }],
      ['prickly_pear', 9, [-5, 5], [2.6, 9]], ['saw_palmetto', 10, [-14, 14], [7, 26], { size: [0.6, 0.9] }], ['lewtons_polygala', 6, [-2, 2], [2.6, 5]]],
    animals: [['florida_scrub_jay', 0.25, -2.6, -45, 'idle', 0.2], ['florida_scrub_jay', -0.35, -2.9, 60, 'eat', 0.45], ['gopher_tortoise', 1.2, -4.2, -60, 'move', 0.6]],
  },
  hammock: {
    eye: 1.35, look: [0, 1.9, -10], sky: ['#8fc0a8', '#e6efc8'], sun: [35, 52, '#fff0c4', 3.2], soil: ['#7a6242', '#5f4d33', '#5c6a35'], haze: 0.02, trees: 16,
    plants: [['live_oak', 9, [-38, 38], [13, 60]], ['cabbage_palm', 16, [-26, 26], [9, 45]], ['southern_magnolia', 4, [-30, 30], [22, 50]], ['spanish_moss', 1, [-3.6, -3.2], [5.6, 6]],
      ['resurrection_fern', 1, [2.4, 2.6], [4.6, 4.8]], ['saw_palmetto', 26, [-20, 20], [6, 30], { size: [0.6, 1] }], ['beautyberry', 9, [-9, 9], [4.5, 16], { size: [0.6, 0.9] }],
      ['coontie', 12, [-7, 7], [3.4, 13], { size: [0.6, 1] }]],
    animals: [['wild_turkey', 0.5, -4.4, -40, 'move', 0.2], ['wild_turkey', -0.75, -5.6, 50, 'eat', 0.4], ['white_tailed_deer', 2.6, -11, -75, 'idle', 0.7]],
  },
  prairie: {
    eye: 1.35, look: [0, 1.35, -10], sky: ['#3a8bd0', '#f0ead2'], sun: [-45, 34, '#ffe9c0', 3.4], soil: ['#a8925f', '#8f8a4c', '#7b8a45'], haze: 0.0045, trees: 4, clouds: 0.44,
    plants: [['cabbage_palm', 9, [-60, 60], [34, 110]], ['saw_palmetto', 60, [-34, 34], [6, 60], { size: [0.35, 0.65] }], ['wiregrass', 620, [-17, 17], [3, 36], { size: [0.6, 1], clear: -0.8 }],
      ['muhly_grass', 26, [-12, 12], [4, 24], { size: [0.7, 1] }]],
    animals: [['sandhill_crane', 0.7, -4.6, -60, 'move', 0.2], ['sandhill_crane', 1.7, -5.8, -80, 'eat', 0.4], ['burrowing_owl', -0.5, -3.9, 35, 'idle', 0.3], ['crested_caracara', -1.7, -5, 60, 'idle', 0.5]],
  },
  swamp: {
    eye: 1.3, look: [0, 1.9, -10], sky: ['#9cc7b0', '#eef0cf'], sun: [-35, 50, '#fff0c8', 3], soil: ['#4a3d28', '#57492f', '#54602f'], haze: 0.02, trees: 18, water: ['#2b2a17', 0.62],
    land: (x, z) => -0.35 + 0.75 * smoothstep(Math.abs(x + 1.2 * Math.sin(z / 5)), 5, 9),
    plants: [['bald_cypress', 34, [-34, 34], [8, 75], { size: [0.7, 1.1] }], ['cardinal_airplant', 1, [-2.1, -1.9], [4.4, 4.6]], ['ghost_orchid', 1, [1.75, 1.8], [3.3, 3.4]],
      ['giant_leather_fern', 9, [-14, 14], [9, 26], { size: [0.6, 0.9], dry: true }], ['cabbage_palm', 6, [-24, 24], [18, 48], { dry: true }]],
    animals: [['american_alligator', 0.1, -5.7, 62, 'idle', 0.3, { y: -0.2 }], ['wood_stork', -1, -7.4, 45, 'idle', 0.4, { y: -0.18 }], ['great_egret', 1.6, -8.4, -50, 'idle', 0.4, { y: -0.18 }]],
  },
  marsh: {
    eye: 1.5, look: [0, 0.95, -10], sky: ['#3f92d2', '#f3ecd6'], sun: [40, 36, '#ffefcc', 3.3], soil: ['#5b4f33', '#6a5c39', '#66703a'], haze: 0.0055, trees: 5, clouds: 0.42, water: ['#24413f', 0.5],
    land: (x, z) => -0.3 + 0.34 * smoothstep(Math.abs(x - 1.5 * Math.sin(z / 6)), 2.6, 5) + 0.3 * smoothstep(-z, 22, 34),
    plants: [['sawgrass', 420, [-24, 24], [4.5, 50], { size: [0.55, 0.85], dry: true, clear: -1 }], ['cabbage_palm', 12, [-70, 70], [55, 110]], ['white_water_lily', 26, [-3.2, 3.2], [1.9, 14], { float: true }],
      ['southern_cattail', 12, [-6, 6], [6, 16], { size: [0.7, 0.9] }], ['pickerelweed', 14, [-3.6, 3.6], [2.9, 9]], ['duck_potato', 7, [-3.6, 3.6], [3, 9]]],
    animals: [['american_alligator', -0.5, -6.6, 55, 'move', 0.3, { y: -0.22 }], ['purple_gallinule', 0.42, -2.6, -50, 'move', 0.3, { y: -0.04 }], ['great_blue_heron', 1.8, -7, -70, 'idle', 0.4, { y: -0.2 }]],
  },
  urban: {
    eye: 1.05, look: [0, 1.25, -10], sky: ['#4f9fdc', '#f1ead6'], sun: [45, 42, '#fff0d2', 3.3], soil: ['#84a152', '#789748', '#6b8a41'], haze: 0.004, trees: 9, clouds: 0.36, house: true,
    plants: [['live_oak', 1, [-12, -11], [21, 22], { size: [0.7, 0.72] }], ['cabbage_palm', 3, [7, 15], [15, 24], { size: [0.7, 0.9] }], ['coontie', 7, [-5, 5], [4.6, 7]],
      ['beautyberry', 5, [-7, 7], [6, 8.6], { size: [0.7, 0.9] }], ['tickseed', 14, [-3, 3], [2.9, 5]], ['beach_sunflower', 8, [-4, 4], [3.2, 5.6]], ['spanish_needles', 9, [-2.6, 2.6], [2.9, 4.6]],
      ['frogfruit', 24, [-2.4, 2.4], [2.6, 4.4]], ['muhly_grass', 5, [-5, 5], [4.6, 7]]],
    animals: [['northern_mockingbird', 0.35, -3, -45, 'idle', 0.2], ['eastern_gray_squirrel', -0.55, -3.1, 55, 'eat', 0.4], ['eastern_bluebird', 0.95, -3.3, -60, 'idle', 0.6]],
  },
  freshwater: {
    eye: 1.05, look: [0, 1.15, -10], under: ['#0f6f8f', '#7fd6d8', '#e6fbf0'], sun: [20, 72, '#eafff4', 3.6], soil: ['#e2dcc0', '#cfcaa8', '#a9b184'], haze: 0.05, ceiling: 3.4,
    plants: [['tape_grass', 230, [-12, 12], [2.2, 24], { size: [0.7, 1.1], turn: 0.5 }]],
    animals: [['florida_manatee', 0.35, -4.6, 65, 'move', 0.3, { y: 1.6 }], ['florida_bass', -1.05, -2.5, 70, 'move', 0.4, { y: 0.95 }], ...[0, 1, 2, 3, 4].map((i) => ['bluegill', 0.75 + 0.32 * (i % 3), -2.3 - 0.35 * i, -60 - 9 * i, 'move', i / 5, { y: 0.8 + 0.17 * ((i * 2) % 5) }])],
  },
  beach: {
    eye: 1.05, look: [0.5, 0.98, -10], sky: ['#3d93d8', '#dff1f2'], sun: [50, 40, '#fff3d8', 3.5], soil: ['#efe2c4', '#e6d6b2', '#d9c69c'], haze: 0.0035, clouds: 0.38, water: ['#2f9fae', 0.45], sea: true,
    land: (x, z) => 0.55 - 0.13 * Math.max(0, x + 3 - z * -0.12) + 1.1 * smoothstep(-x + z * 0.1, 3.2, 8) + 0.05,
    plants: [['sea_oats', 260, [-16, -1.2], [3.2, 34], { size: [0.8, 1.1], dry: true, clear: -0.8 }], ['railroad_vine', 8, [-3.4, 0.4], [2.6, 10], { dry: true }], ['beach_sunflower', 9, [-7, -1.4], [3.4, 14], { dry: true }],
      ['cabbage_palm', 5, [-40, -16], [30, 70], { dry: true }]],
    animals: [['ruddy_turnstone', 0.12, -2.9, -40, 'eat', 0.4], ['sanderling', 0.85, -2.9, 70, 'move', 0.2], ['sanderling', 1.15, -3.3, 75, 'move', 0.6], ['royal_tern', 1.5, -4.6, -60, 'idle', 0.3], ['laughing_gull', 0.6, -5, -45, 'idle', 0.3],
      ['brown_pelican', 2.5, -6.4, -70, 'idle', 0.4]],
  },
  mangrove: {
    eye: 1.25, look: [0, 1.3, -10], sky: ['#4b9bd2', '#f0eed8'], sun: [-40, 42, '#fff0d0', 3.3], soil: ['#5f543c', '#6c6146', '#575a36'], haze: 0.009, trees: 7, clouds: 0.34, water: ['#1f4a49', 0.45],
    land: (x, z) => -0.4 + 0.55 * smoothstep(Math.abs(x + 1.5 * Math.sin(z / 9)), 3.4, 7) + 0.4 * smoothstep(-z, 26, 34),
    plants: [['red_mangrove', 30, [-26, 26], [6.5, 48], { size: [0.6, 1], clear: 2.6 }], ['black_mangrove', 14, [-34, 34], [18, 60], { dry: true }], ['white_mangrove', 10, [-34, 34], [24, 60], { dry: true }]],
    animals: [['roseate_spoonbill', 0.55, -4.2, -50, 'eat', 0.35, { y: -0.16 }], ['white_ibis', -0.8, -4.6, 55, 'idle', 0.3, { y: -0.14 }], ['great_egret', -1.5, -7.6, 60, 'idle', 0.3, { y: -0.2 }], ['brown_pelican', 1.7, -7.4, -60, 'move', 0.3, { y: -0.12 }]],
  },
  saltmarsh: {
    eye: 0.95, look: [0, 0.8, -10], sky: ['#4a93c9', '#f6dfb8'], sun: [-55, 24, '#ffddA4', 3.6], soil: ['#77694a', '#857650', '#6f7040'], haze: 0.006, trees: 5, clouds: 0.42, water: ['#2a4a4c', 0.45],
    land: (x, z) => -0.28 + 0.36 * smoothstep(Math.abs(x + 1.1 + 2 * Math.sin(z / 7)), 0.9, 2.1),
    plants: [['smooth_cordgrass', 620, [-13, 13], [2.8, 26], { size: [0.6, 1], dry: true, clear: -1 }], ['black_needlerush', 330, [-24, 24], [15, 50], { size: [0.8, 1.2], dry: true, clear: -1 }], ['cabbage_palm', 12, [-70, 70], [58, 110]]],
    animals: [['diamondback_terrapin', 0.3, -3.1, -50, 'move', 0.3, { y: -0.06 }], ['great_blue_heron', -1, -5.6, 55, 'idle', 0.4, { y: -0.14 }], ['white_ibis', 1.75, -5.6, -60, 'eat', 0.35, { y: -0.05 }]],
  },
  bay: {
    eye: 0.55, look: [0, 0.72, -10], under: ['#17828f', '#7cd3cb', '#f0fbe6'], sun: [-25, 70, '#f4ffe9', 3.6], soil: ['#e4dcbf', '#d3c9a4', '#b9b78c'], haze: 0.075, ceiling: 2.1,
    plants: [['turtle_grass', 330, [-10, 10], [1.15, 17], { size: [0.8, 1.2], turn: 0.6 }], ['halimeda', 8, [-2, 2], [1.2, 4]]],
    animals: [['lined_seahorse', -0.2, -0.78, 50, 'idle', 0.3, { y: 0.52 }], ['bay_scallop', 0.2, -0.95, -20, 'idle', 0.3, { y: 0.24 }], ['queen_conch', 0.52, -1.7, -40, 'idle', 0.3, { y: 0.2 }], ['bonnethead', 0.5, -4.1, -65, 'move', 0.3, { y: 1.15 }],
      ...[0, 1, 2].map((i) => ['spotted_seatrout', -0.9 - 0.4 * i, -3.1 - 0.5 * i, 70 + 6 * i, 'move', i / 3, { y: 0.95 + 0.16 * (i % 2) }])],
  },
  reef: {
    eye: 1, look: [0, 0.92, -10], under: ['#0d6ea6', '#5cc3d9', '#dff8f4'], sun: [25, 66, '#f2fffb', 4], soil: ['#d8cfb4', '#a99a7c', '#8a7d6c'], haze: 0.05, ceiling: 4.4, bumps: 0.55,
    plants: [['halimeda', 40, [-3, 3], [2.5, 8], { size: [0.9, 1.4] }]],
    corals: [['elkhorn_coral', 40, [-9, 9], [3.6, 18], { size: [0.9, 1.9], clear: -0.6 }], ['boulder_brain_coral', 34, [-7, 7], [2.8, 15], { size: [0.8, 2], clear: -0.6 }], ['pillar_coral', 20, [-9, 9], [4, 17], { size: [0.8, 1.7] }], ['staghorn_coral', 60, [-7, 7], [2.8, 14], { size: [0.9, 2.2], clear: -0.4 }]],
    animals: [['queen_angelfish', 0.5, -2.1, -60, 'move', 0.3, { y: 1.15 }], ['stoplight_parrotfish', -0.6, -2.3, 65, 'move', 0.4, { y: 0.98 }], ['french_angelfish', 1.25, -3.5, -70, 'move', 0.6, { y: 1.5 }], ['caribbean_spiny_lobster', -0.45, -1.9, 30, 'idle', 0.3],
      ['long_spined_urchin', 0.75, -2, 0, 'idle', 0.3], ['stoplight_parrotfish', -1.7, -4.4, 75, 'move', 0.8, { y: 1.7 }],
      ...[0, 1, 2, 3, 4, 5].map((i) => ['atlantic_blue_tang', -0.5 + 0.34 * i, -5 - 0.3 * (i % 3), 80 + 4 * i, 'move', i / 6, { y: 1.75 + 0.16 * ((i * 2) % 5) }])],
  },
  ocean: {
    eye: -1.7, look: [0, -1.35, -10], under: ['#06365f', '#2b8fbd', '#c9f0f2'], sun: [15, 68, '#eafcff', 3.8], haze: 0.042, ceiling: 0,
    plants: [['sargassum', 70, [-9, 9], [2.2, 20], { size: [0.9, 1.6], float: true }]],
    animals: [['loggerhead_sea_turtle', -0.65, -4.4, 55, 'move', 0.3, { y: -1.1, lean: -12 }], ['sailfish', 1.6, -7.2, -70, 'move', 0.4, { y: -2.1 }],
      ...[0, 1, 2, 3, 4].map((i) => ['mahi_mahi', 1.15 + 0.75 * i, -4.4 - 1.1 * i, -65 - 4 * i, 'move', i / 5, { y: -0.95 - 0.28 * ((i * 2) % 3) }])],
  },
};

let seed = 1;
const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const between = ([a, b]) => lerp(a, b, random());

/** Smooth noise, 0 to 1. */
function noise(x, y) {
  const at = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - i, y - j].map((t) => t * t * (3 - 2 * t));
  return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v);
}

const NOISE = `float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float layers(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }`;

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.append(renderer.domElement);

/** The dome around everything: sky with clouds, or water that gets darker with depth. */
function dome({ sky, under, clouds = 0.3 }) {
  const colors = (sky ? [sky[0], sky[1], sky[1]] : under).map((c) => new THREE.Color(c));
  return new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { a: { value: colors[0] }, b: { value: colors[1] }, c: { value: colors[2] }, cover: { value: sky ? clouds : 0 }, wet: { value: under ? 1 : 0 } },
    vertexShader: 'varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 a, b, c; uniform float cover, wet; varying vec3 at; ${NOISE}
void main() {
  vec3 d = normalize(at);
  vec3 color = wet > 0.5 ? mix(mix(a, b, smoothstep(-0.35, 0.12, d.y)), c, smoothstep(0.1, 0.9, d.y)) : mix(mix(b, mix(a, vec3(1.0), 0.45), smoothstep(-0.02, 0.16, d.y)), a, smoothstep(0.06, 0.5, d.y));
  if (cover > 0.0 && d.y > 0.0) {
    float cloud = smoothstep(1.02 - cover, 1.3 - cover, layers(d.xz / (d.y + 0.22) * 1.7 + 3.0) + 0.16) * smoothstep(0.0, 0.16, d.y);
    color = mix(color, vec3(1.0, 0.985, 0.95), cloud * 0.85);
  }
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`,
  }));
}

/** Woods at the horizon, as a jagged line that fades into the haze. */
function woods(height, haze) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(125, 125, height * 2, 200, 1, true), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { haze: { value: new THREE.Color(haze) }, height: { value: height } },
    vertexShader: 'varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 haze; uniform float height; varying vec3 at; ${NOISE}
void main() {
  float along = atan(at.x, at.z) * 60.0;
  float top = height * (0.25 + 0.85 * layers(vec2(along * 0.35, 3.0))) - 0.8 * noise(vec2(along * 6.0, at.y * 2.0));
  if (at.y > top) discard;
  vec3 green = mix(vec3(0.10, 0.17, 0.10), vec3(0.20, 0.27, 0.13), layers(vec2(along * 1.4, at.y * 0.9)));
  gl_FragColor = vec4(mix(green, haze, 0.5), 1.0);
  #include <colorspace_fragment>
}`,
  }));
  return mesh;
}

function ground({ soil, under, soilHeight }) {
  const shape = new THREE.PlaneGeometry(260, 260, 420, 420).rotateX(-Math.PI / 2);
  const { position } = shape.attributes;
  const colors = new Float32Array(position.count * 3);
  const [bright, dark, green] = soil.map((c) => new THREE.Color(c));
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i += 1) {
    // Finer near the camera.
    const x = Math.sign(position.getX(i)) * (Math.abs(position.getX(i)) / 130) ** 2.2 * 130;
    const z = Math.sign(position.getZ(i)) * (Math.abs(position.getZ(i)) / 130) ** 2.2 * 130;
    position.setXYZ(i, x, soilHeight(x, z), z);
    color.copy(bright).lerp(dark, clamp(noise(x * 1.7, z * 1.7) * 0.6 + noise(x * 9, z * 9) * 0.5, 0, 1)).lerp(green, smoothstep(noise(x / 3 + 40, z / 3), 0.45, 0.75) * 0.8);
    color.toArray(colors, i * 3);
  }
  shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  shape.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 spot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nspot = position.xz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 spot;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb *= 0.72 + 0.5 * layers(spot * 23.0) + 0.12 * hash(floor(spot * 260.0));
${under ? `float net = abs(noise(spot * 2.6) - noise(spot * 2.6 + 17.3)) + 0.6 * abs(noise(spot * 5.1 + 9.0) - noise(spot * 5.1 + 31.7));
diffuseColor.rgb *= 0.86 + 0.75 * pow(1.0 - clamp(net * 2.2, 0.0, 1.0), 5.0);` : ''}`);
  };
  const mesh = new THREE.Mesh(shape, material);
  mesh.receiveShadow = true;
  return mesh;
}

/** A calm mirror with small ripples. The steeper you look into it, the more you see its own color. */
function surface([color, dark], sea, { color: hazy, density }) {
  const mirror = new Reflector(new THREE.PlaneGeometry(520, 520), {
    textureWidth: 1500,
    textureHeight: 1000,
    multisample: 4,
    shader: {
      name: 'water',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, own: { value: new THREE.Color(color) }, dark: { value: dark }, waves: { value: sea ? 1 : 0 }, hazy: { value: hazy }, haze: { value: density } },
      vertexShader: `uniform mat4 textureMatrix; varying vec4 seen; varying vec3 place;
void main() { seen = textureMatrix * vec4(position, 1.0); place = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0); }`,
      fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 own; uniform vec3 hazy; uniform float dark, waves, haze; varying vec4 seen; varying vec3 place; ${NOISE}
void main() {
  vec3 to = cameraPosition - place; float far = length(to); float steep = clamp(to.y / far, 0.0, 1.0);
  vec2 p = place.xz * vec2(1.0, 2.2);
  vec2 ripple = vec2(noise(p * 3.1) - 0.5, noise(p * 2.7 + 9.0) - 0.5) * (0.012 + 0.03 * waves) + vec2(noise(p * 0.9) - 0.5, noise(p * 0.8 + 5.0) - 0.5) * 0.02;
  vec3 mirrored = texture2D(tDiffuse, seen.xy / seen.w + ripple * smoothstep(0.0, 5.0, far) * smoothstep(120.0, 15.0, far)).rgb;
  float bend = 0.06 + 0.94 * pow(1.0 - steep, waves > 0.5 ? 6.0 : 4.0);
  vec3 body = own * (0.75 + 0.35 * noise(p * 0.7));
  vec3 color = mix(body, mirrored, clamp(bend + (1.0 - dark) * 0.35, 0.0, 1.0));
  if (waves > 0.5) {
    float crest = smoothstep(0.62, 0.78, layers(vec2(place.x * 0.9 + place.z * 0.12, place.z * 0.10) * 1.6)) * smoothstep(60.0, 4.0, far);
    // Surf: the beach in SCENES meets the water at x = 1.6 - 0.12 z.
    float off = place.x - 1.6 + 0.12 * place.z + 1.4 * (noise(place.zx * vec2(0.35, 0.8)) - 0.5);
    float surf = max(smoothstep(0.55, 0.05, abs(off - 0.35)), max(smoothstep(0.7, 0.0, abs(off - 3.4)), smoothstep(0.9, 0.0, abs(off - 8.0))) * noise(place.zx * vec2(0.25, 0.6) + 4.0) * 1.3);
    crest = max(crest, surf * smoothstep(0.25, 0.6, layers(place.xz * 5.0) + 0.12));
    color = mix(color, vec3(0.96, 0.99, 0.98), crest * 0.85);
  }
  color = mix(color, hazy, 1.0 - exp(-haze * haze * far * far));
  gl_FragColor = vec4(color, clamp(dark + 0.35 + bend, 0.0, 1.0));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    },
  });
  mirror.material.transparent = true;
  mirror.rotation.x = -Math.PI / 2;
  return mirror;
}

/** A simple Florida bungalow with a picket fence, for the town. */
function house() {
  const all = new THREE.Group();
  const box = (w, h, d, x, y, z, color, turn = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
    mesh.position.set(x, y, z);
    mesh.rotation.x = turn;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    all.add(mesh);
  };
  box(10, 3, 7, 1.5, 1.9, -20, '#f3d9a4');
  [-1, 1].forEach((side) => box(11.4, 0.14, 4.9, 1.5, 4.35, -20 + side * 2.1, '#a5563f', side * 0.5));
  [-1.6, 4.8].forEach((x) => { box(1.7, 1.5, 0.1, x, 2.2, -16.47, '#ffffff'); box(1.45, 1.25, 0.1, x, 2.2, -16.44, '#5d8ca3'); });
  box(1.15, 2.2, 0.1, 1.6, 1.5, -16.45, '#2f7f78');
  box(4, 0.35, 2.4, 1.6, 0.3, -15.4, '#cfc4ae');
  box(4.6, 0.12, 2.8, 1.6, 3.1, -15.2, '#a5563f', 0.12);
  [-0.3, 3.5].forEach((x) => box(0.14, 2.7, 0.14, x, 1.7, -14.3, '#ffffff'));
  for (let x = -14; x < 14; x += 0.24) if (Math.abs(x - 1.6) > 0.8) box(0.11, 0.95, 0.03, x, 0.55, -9.6, '#ffffff');
  [0.35, 0.8].forEach((y) => [-7.9, 8.9].forEach((x) => box(x < 0 ? 13 : 13, 0.07, 0.03, x < 0 ? -5.7 : 8.9, y, -9.63, '#f4f1ea')));
  box(1.3, 0.05, 6, 1.6, 0.06, -12.4, '#d8cfbd');
  return all;
}

const loader = new GLTFLoader();
async function load(id) {
  const bytes = Uint8Array.from(atob(await window.model(id)), (c) => c.charCodeAt(0));
  return loader.parseAsync(bytes.buffer, '');
}

window.paint = async (name, width, height) => {
  const plan = SCENES[name];
  seed = 11 + Object.keys(SCENES).indexOf(name) * 97;
  const { eye, look, under, water, land = () => 0, bumps = 0.12, haze, ceiling } = plan;
  const soilHeight = (x, z) => land(x, z) + bumps * (noise(x / 2.3, z / 2.3) - 0.5) + bumps * 2 * (noise(x / 9, z / 9) - 0.5) * smoothstep(Math.hypot(x, z), 4, 20);
  const scene = new THREE.Scene();
  const sky = dome(plan);
  scene.add(sky);
  scene.fog = new THREE.FogExp2(under ? under[1] : plan.sky[1], haze);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const light = new THREE.Scene();
  light.add(dome({ ...plan, clouds: 0 }));
  scene.environment = pmrem.fromScene(light, 0.02, 1, 1000).texture;
  scene.environmentIntensity = 0.85;
  const [az, el, tone, strong] = plan.sun;
  const sun = new THREE.DirectionalLight(tone, strong);
  const from = new THREE.Vector3().setFromSphericalCoords(70, degToRad(90 - el), degToRad(az));
  sun.position.set(from.x, from.y + eye, from.z - 14);
  sun.target.position.set(0, eye, -14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.normalBias = 0.03;
  sun.shadow.bias = -0.0004;
  sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 160 });
  scene.add(sun, sun.target);
  if (plan.soil) scene.add(ground({ ...plan, soilHeight }));
  if (plan.trees) scene.add(woods(plan.trees, plan.sky[1]));
  if (plan.house) scene.add(house());
  if (water) scene.add(surface(water, plan.sea, scene.fog));

  // Animals first: plants leave them in sight.
  const seen = [];
  await Promise.all(plan.animals.map(async ([id, x, z, turn, clip, t, { y, size = 1, lean = 0 } = {}]) => {
    const { scene: body, animations } = await load(id);
    const mixer = new THREE.AnimationMixer(body);
    const action = animations.find((c) => c.name === clip);
    mixer.clipAction(action).play();
    mixer.setTime(t * action.duration);
    body.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    body.scale.setScalar(size);
    body.rotation.set(degToRad(lean), degToRad(turn), 0, 'YXZ');
    body.position.set(x, y ?? soilHeight(x, z), z);
    scene.add(body);
    body.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(body, true);
    seen.push({ x, z, foot: box.min.y + 0.1 * (box.max.y - box.min.y), wide: Math.max(box.max.x - box.min.x, 0.1) / 2 });
  }));
  const hides = (x, z, radius, top) => seen.some((a) => {
    if (Math.hypot(x - a.x, z - a.z) < radius * 0.55 + a.wide * 0.8) return true;
    const near = z / a.z;
    return near < 1 && Math.abs(x - a.x * near) < radius * 0.8 + a.wide * near && top > eye + (a.foot - eye) * near;
  });

  await Promise.all([...plan.plants, ...(plan.corals ?? [])].map(async ([id, many, across, away, options = {}]) => [id, many, across, away, options, (await load(id)).scene])).then((all) => {
    all.forEach(([, many, across, away, { size = [0.85, 1.1], float, dry, turn = 1, clear = 0 }, model]) => {
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      const radius = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
      const spots = [];
      for (let tries = 0; spots.length < many && tries < many * 40; tries += 1) {
        // More of them near by, where they are seen.
        const z = -lerp(away[0], away[1], random() ** 1.7);
        const spread = many > 1 ? clamp((-z + 4) / (away[1] * 0.6), 0.18, 1) : 1;
        const x = across[0] + (across[1] - across[0]) / 2 + (between(across) - (across[0] + across[1]) / 2) * spread;
        const s = between(size);
        const low = soilHeight(x, z);
        const y = float ? (ceiling === 0 ? -0.08 : 0.01) : low - 0.02;
        const apart = radius * s * (radius > 1.6 ? 0.75 : 0.42) + clear * 0.3;
        if ((dry && water && low < -0.04) || (float && water && low > -0.12)) continue;
        if (spots.some((o) => Math.hypot(o.x - x, o.z - z) < apart)) continue;
        if (many > 1 && !(float && ceiling === 0) && hides(x, z, radius * s, y + box.max.y * s)) continue;
        spots.push({ x, y, z, s, turn: random() * Math.PI * 2 * turn });
      }
      model.traverse((o) => {
        if (!o.isMesh) return;
        const mesh = new THREE.InstancedMesh(o.geometry, o.material, spots.length);
        o.material.alphaToCoverage = o.material.alphaTest > 0;
        const matrix = new THREE.Matrix4();
        const turned = new THREE.Quaternion();
        spots.forEach(({ x, y, z, s, turn: a }, i) => {
          matrix.compose(new THREE.Vector3(x, y, z), turned.setFromEuler(new THREE.Euler(0, a, 0)), new THREE.Vector3(s, s, s)).multiply(o.matrixWorld);
          mesh.setMatrixAt(i, matrix);
        });
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        scene.add(mesh);
      });
    });
  });

  renderer.setPixelRatio(1);
  renderer.setSize(width, height);
  const camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 900);
  camera.position.set(0, eye, 0);
  camera.lookAt(...look);
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/png');
};
window.names = Object.keys(SCENES);

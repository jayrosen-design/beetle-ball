// What the game needs to know about each kind of item beyond its model: shape for touching, how it behaves, what it sounds like.

// Solid parts as [centre x, y, z, half x, y, z, tilt, turn in degrees]: a tilted part falls towards its +z. Gaps between parts can be rolled through.
const legs = (w, d, h, t) => [1, -1].flatMap((a) => [1, -1].map((b) => [a * (w / 2 - t / 2), h / 2, b * (d / 2 - t / 2), t / 2, h / 2, t / 2]));
/** A track or a chute as a string of tilted boards. f: from 0 to 1 to [x, y, z] of its underside. */
const rail = (n, f, wide, thick = 0.09) => Array.from({ length: n }, (_, i) => {
  const [a, b] = [f(i / n), f((i + 1) / n)];
  const [x, y, z] = b.map((v, k) => v - a[k]);
  const flat = Math.hypot(x, z);
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, wide, thick, Math.hypot(flat, y) / 2, (Math.atan2(-y, flat) * 180) / Math.PI, (Math.atan2(x, z) * 180) / Math.PI];
});
/** The packer sets every model over the middle of its own box: this moves its shape along. */
const moved = (dx, dy, dz, parts) => parts.map(([x, y, z, ...rest]) => [x + dx, y + dy, z + dz, ...rest]);
const PARTS = {
  flower_bed: [[0, 0.023, 0, 1.5, 0.023, 1.0], [0, 0.028, 0.955, 1.5, 0.028, 0.045], [0, 0.028, -0.955, 1.5, 0.028, 0.045], [1.455, 0.028, 0, 0.045, 0.028, 0.95], [-1.455, 0.028, 0, 0.045, 0.028, 0.95]],
  raised_bed: [[0, 0.155, 0, 0.98, 0.155, 0.58], [0, 0.18, 0.57, 1.0, 0.18, 0.03], [0, 0.18, -0.57, 1.0, 0.18, 0.03], [0.97, 0.18, 0, 0.03, 0.18, 0.6], [-0.97, 0.18, 0, 0.03, 0.18, 0.6]],
  picnic_blanket: [[0, 0.004, 0, 1.3, 0.004, 1.3]],
  stepping_stone: [[0, 0.016, 0, 0.36, 0.016, 0.36]],
  picnic_table: [[0, 0.74, 0, 0.9, 0.02, 0.37], [0, 0.44, 0.69, 0.9, 0.02, 0.14], [0, 0.44, -0.69, 0.9, 0.02, 0.14], [0.65, 0.4, 0, 0.03, 0.36, 0.55], [-0.65, 0.4, 0, 0.03, 0.36, 0.55]],
  bench: [[0, 0.44, 0, 0.75, 0.03, 0.24], [0, 0.72, -0.3, 0.75, 0.2, 0.04], [0.62, 0.2, 0, 0.03, 0.2, 0.28], [-0.62, 0.2, 0, 0.03, 0.2, 0.28]],
  garden_chair: [[0, 0.33, 0.02, 0.27, 0.04, 0.28], [0, 0.6, -0.33, 0.27, 0.32, 0.07], [0.3, 0.27, 0, 0.05, 0.27, 0.33], [-0.3, 0.27, 0, 0.05, 0.27, 0.33]],
  farm_stand: [...legs(2.4, 1.1, 2.2, 0.09), [0, 0.9, 0.05, 1.2, 0.05, 0.48], [0, 0.45, 0.5, 1.15, 0.43, 0.04], [0, 2.2, 0.05, 1.37, 0.06, 0.85]],
  chicken_coop: [...legs(1.7, 1.2, 0.5, 0.1), [0, 1.1, -0.35, 0.95, 0.6, 0.78], [-0.4, 0.24, 0.62, 0.17, 0.02, 0.48, 32]],
  hay_wagon: [[0, 1.3, 0, 1.0, 0.5, 1.95], [1, 0.5, 1.2, 0.1, 0.5, 0.45], [-1, 0.5, 1.2, 0.1, 0.5, 0.45], [1, 0.5, -1.2, 0.1, 0.5, 0.45], [-1, 0.5, -1.2, 0.1, 0.5, 0.45]],
  tractor: [[0, 1.4, 0.2, 0.45, 0.75, 1.7], [0.88, 0.82, -0.85, 0.25, 0.82, 0.8], [-0.88, 0.82, -0.85, 0.25, 0.82, 0.8], [0.62, 0.44, 1.15, 0.15, 0.44, 0.44], [-0.62, 0.44, 1.15, 0.15, 0.44, 0.44]],
  pickup: [[0, 0.55, -1.08, 0.85, 0.19, 1.0], [0, 0.71, -2.28, 0.8, 0.035, 0.21], [0.8, 0.9, -1.08, 0.04, 0.2, 1.0], [-0.8, 0.9, -1.08, 0.04, 0.2, 1.0], [-0.3, 0.95, -0.33, 0.4, 0.21, 0.22], [0, 0.95, 1.2, 0.78, 0.45, 1.2], [0, 1.63, 0.42, 0.7, 0.33, 0.53], ...[1, -1].flatMap((a) => [1.52, -1.18].map((z) => [a * 0.82, 0.4, z, 0.15, 0.4, 0.4]))],
  water_tower: [...legs(2.6, 2.6, 5, 0.3), [0, 6.6, 0, 1.4, 1.7, 1.4]],
  doghouse: [[0.44, 0.4, 0, 0.04, 0.4, 0.6], [-0.44, 0.4, 0, 0.04, 0.4, 0.6], [0, 0.4, 0.1, 0.44, 0.4, 0.05], [0, 0.88, 0, 0.55, 0.22, 0.66]],
  tent: [[0.62, 0.7, 0, 0.12, 0.72, 1.2], [-0.62, 0.7, 0, 0.12, 0.72, 1.2], [0, 0.6, -1.15, 1.0, 0.6, 0.05], [0, 0.02, 0, 1.0, 0.02, 1.1]],
  bridge: [[0, 0.26, 1.2, 0.75, 0.08, 0.55, 25], [0, 0.55, 0, 0.75, 0.07, 0.75], [0, 0.26, -1.2, 0.75, 0.08, 0.55, -25], [0.72, 0.8, 0, 0.05, 0.6, 1.6], [-0.72, 0.8, 0, 0.05, 0.6, 1.6]],
  farmhouse: [[0, 2.8, -0.9, 3.05, 2.8, 3.5], [0, 0.32, 3.66, 3.0, 0.1, 0.85], [0, 0.11, 3.5, 2.9, 0.11, 0.7], ...[-2.8, -1, 1, 2.8].map((x) => [x, 1.6, 4.36, 0.07, 1.25, 0.07]), [0, 2.95, 3.66, 3.15, 0.1, 1.0]],
  // ways up, and what stands on top of them
  long_plank: [[0, 0.024, 0, 0.17, 0.024, 1.4]],
  gangway: [[0, 0.115, 0, 0.6, 0.025, 2.0], [0.46, 0.05, 0, 0.05, 0.05, 1.95], [-0.46, 0.05, 0, 0.05, 0.05, 1.95]],
  stone_wall: [[0, 0.315, 0, 1.0, 0.315, 0.17]],
  stone_steps: [0.19, 0.31, 0.43, 0.55].map((h, i) => [0, h / 2, 0.45 - i * 0.3, 0.8, h / 2, 0.16]), // the first is the highest: it decides who gets up
  harvest_table: [[0, 0.7375, 0, 1.4, 0.0225, 0.6], ...legs(2.5, 1.02, 0.72, 0.1)],
  long_bench: [[0, 0.4, 0, 1.15, 0.025, 0.18], [0.9, 0.19, 0, 0.035, 0.19, 0.15], [-0.9, 0.19, 0, 0.035, 0.19, 0.15]],
  potting_bench: [[0, 0.84, 0, 0.92, 0.02, 0.325], [0, 0.3, 0, 0.92, 0.02, 0.325], ...legs(1.78, 0.62, 0.82, 0.08), [0, 1.14, -0.28, 0.9, 0.24, 0.02], [0, 1.38, -0.2, 0.85, 0.015, 0.09]],
  treehouse: [
    [3, 1.075, 0.661, 0.65, 0.025, 2.76, 14.16], [3, 1.720, -2.669, 0.65, 0.025, 0.65], [0, 2.425, -2.669, 0.65, 0.025, 2.445, 16.03, 90], [-3, 3.070, -2.019, 0.65, 0.025, 1.3], [0, 3.070, 0.331, 2.35, 0.025, 2.3],
    [1.2, 3.850, 2.281, 0.85, 0.75, 0.04], [2.02, 3.850, 1.481, 0.04, 0.75, 0.8], [0.38, 3.850, 1.481, 0.04, 0.75, 0.8], [0.62, 3.850, 0.681, 0.27, 0.75, 0.04], [1.78, 3.850, 0.681, 0.27, 0.75, 0.04], [1.2, 4.902, 1.481, 1.0, 0.3, 1.05],
    [0, 3.412, 2.581, 2.3, 0.31, 0.04], [-2.3, 3.412, 0.931, 0.04, 0.31, 1.65], [2.3, 3.412, 0.356, 0.04, 0.31, 2.2], [3.62, 1.452, 0.631, 0.03, 0.31, 2.6, 14.16], [0, 2.802, -3.289, 0.03, 0.31, 2.3, 16.03, 90], [3, 2.062, -3.289, 0.62, 0.31, 0.03], [3.62, 2.062, -2.669, 0.03, 0.31, 0.6], [-3.62, 3.412, -2.03, 0.03, 0.31, 1.26], [-3, 3.412, -3.289, 0.62, 0.31, 0.03],
    ...[[2.25, 2.53], [-2.25, 2.53], [2.25, -1.87]].map(([x, z]) => [x, 1.54, z, 0.08, 1.5, 0.08]), ...[[3.55, -3.22], [2.45, -3.22]].map(([x, z]) => [x, 0.84, z, 0.08, 0.84, 0.08]), [-3.55, 1.54, -3.22, 0.08, 1.36, 0.08],
  ],
  slide: [[0, 0.12, 1.26, 0.31, 0.015, 0.2], [0, 0.708, 0.185, 0.31, 0.014, 1.053, 33.8], [0, 1.285, -0.91, 0.33, 0.025, 0.25], [0.31, 0.76, 0.185, 0.014, 0.05, 1.053, 33.8], [-0.31, 0.76, 0.185, 0.014, 0.05, 1.053, 33.8]],
  stunt_ramp: [[0, 0.142, 0, 0.4, 0.014, 0.617, 13.6], [0, 0.14, -0.57, 0.4, 0.14, 0.02]],
  sandbox: [[0, 0.075, 0, 1.38, 0.075, 1.38], [0, 0.11, 1.43, 1.5, 0.11, 0.07], [0, 0.11, -1.43, 1.5, 0.11, 0.07], [1.43, 0.11, 0, 0.07, 0.11, 1.36], [-1.43, 0.11, 0, 0.07, 0.11, 1.36]],
  log: [[0, 0.27, 0, 0.26, 0.26, 1.6]],
  barn_deck: [[0, 3.12, 0, 2.5, 0.025, 4.0], ...[-2.2, 2.2].flatMap((x) => [-3.7, -1.2, 1.2, 3.7].map((z) => [x, 1.45, z, 0.13, 1.45, 0.13]))],
  lookout: [[0, 2.17, 0, 1.35, 0.025, 1.35], ...legs(2.57, 2.57, 3.9, 0.17), [0, 4.35, 0, 1.2, 0.45, 1.2], [1.25, 2.5, 0, 0.04, 0.31, 1.2], [-1.25, 2.5, 0, 0.04, 0.31, 1.2], [0, 2.5, -1.25, 1.2, 0.31, 0.04]],
  rose_arch: [[1.15, 0.75, 0, 0.06, 0.75, 0.36], [-1.15, 0.75, 0, 0.06, 0.75, 0.36], [0, 2.1, 0, 0.9, 0.2, 0.36]],
  cheese: [[0, 0.05, 0, 0.075, 0.006, 0.137, 18.7], [0, 0.05, -0.12, 0.075, 0.05, 0.01]],
  garden_umbrella: [[0, 1.05, 0, 0.02, 1.05, 0.02], [0, 1.85, 0, 0.9, 0.2, 0.9]],
  // on the savanna
  termite_mound: [[0, 0.6, 0, 0.46, 0.6, -1], [0, 1.5, 0, 0.22, 0.48, -1]],
  kopje_rock: [[0, 0.72, 0, 1.0, 0.72, -1]],
  flat_stone: [[0, 0.1, 0, 0.57, 0.105, -1]],
  kilim: [[0, 0.01, 0, 1.12, 0.012, 0.66]],
  ostrich_nest: [[0, 0.05, 0, 0.56, 0.05, -1]],
  safari_tent: moved(0, 0, -0.35, [[0, 0.07, 0.35, 1.5, 0.07, 2.2], [0, 0.8, -0.2, 1.28, 0.68, 1.36], [0, 1.85, 0.1, 0.85, 0.5, 1.6]]),
  hot_air_balloon: moved(0, -0.3, 0, [[0, 0.75, 0, 0.62, 0.52, -1], [0, 7.4, 0, 2.9, 4.0, -1]]),
  sky_panel: moved(0, 0, 0.75, [[0, 2.7, -0.12, 2.15, 2.7, 0.16]]),
  baobab: moved(-0.16, 0, 0.2, [[0, 2.15, 0, 1.75, 2.15, -1], [0, 5.9, 0, 2.9, 1.6, -1]]),
  dead_tree: moved(-0.15, 0, 0.26, [[0, 1.6, 0, 0.24, 1.6, -1], [0, 2.7, 0, 0.6, 0.8, -1]]),
  // in the park
  flag_pole: moved(-0.495, 0, 0, [[0, 2.1, 0, 0.16, 2.1, -1], [0.6, 3.2, 0, 0.55, 0.6, 0.12]]),
  balloon_stand: [[0, 0.5, 0, 0.26, 0.5, -1], [0, 1.95, 0, 0.7, 0.55, -1]],
  souvenir_stall: [...legs(2.3, 1.1, 2.1, 0.09), [0, 0.5, 0.05, 1.15, 0.5, 0.5], [0, 2.25, 0.1, 1.32, 0.12, 0.8]],
  ticket_booth: [[0, 1.2, 0, 0.88, 1.2, -1], [0, 2.65, 0, 1.15, 0.42, -1]],
  turnstile: [[0.55, 0.5, 0, 0.13, 0.52, 0.47], [-0.55, 0.5, 0, 0.13, 0.52, 0.47], [0.1, 0.85, 0.2, 0.32, 0.04, 0.05]],
  fountain: [[0, 0.32, 0, 2.2, 0.32, -1], [0, 1.6, 0, 0.95, 1.15, -1]],
  gate_arch: [...[4.1, -4.1].flatMap((x) => [[x, 2.4, 0, 1.0, 2.4, 1.0], [x, 5.7, 0, 1.0, 0.9, -1]]), [0, 5.0, 0.23, 3.4, 0.85, 0.2]],
  snack_hut: [[0, 0.1, 0, 2.15, 0.1, -1], [0, 0.7, 0, 1.85, 0.53, -1], [0, 3.2, 0, 2.3, 0.95, -1], ...[2.7, 0.9, -0.9, -2.7].map((a) => [Math.sin(a) * 1.72, 1.6, Math.cos(a) * 1.72, 0.09, 1.2, -1])],
  gift_shop: moved(0, 0, -0.22, [[0, 0.15, 0.2, 3.55, 0.15, 2.95], [0, 1.75, 0, 3.32, 1.6, 2.55], [0, 4.1, 0, 2.3, 0.8, 2.7]]),
  beetle_statue: [[0, 0.3, 0, 4.3, 0.28, -1], [0, 0.95, 0, 3.75, 0.4, -1], [0, 3.35, 2.05, 2.05, 1.9, -1], [0, 5.0, -1.2, 2.4, 3.4, -1]],
  carousel: [[0, 0.17, 0, 3.45, 0.18, -1], [0, 1.6, 0, 2.7, 1.2, -1], [0, 3.95, 0, 3.4, 0.75, -1]],
  teacup_ride: [[0, 0.14, 0, 3.65, 0.14, -1], [0, 0.75, 0, 3.0, 0.5, -1]],
  swing_ride: [[0, 0.1, 0, 2.2, 0.1, -1], [0, 3, 0, 0.75, 3, -1], [0, 2.9, 0, 3.9, 0.5, -1], [0, 6.1, 0, 2.5, 0.8, -1]],
  pirate_ship: [...[1.35, -1.35].flatMap((z) => [[0, 0.1, z, 2.7, 0.1, 0.25], [2, 1.0, z, 0.35, 1.0, 0.14], [-2, 1.0, z, 0.35, 1.0, 0.14]]), [0, 2.1, 0, 2.6, 0.95, 0.9], [0, 4.6, 0, 0.7, 1.0, 1.4]],
  drop_tower: [[0, 0.11, 0, 1.88, 0.11, -1], [0, 5.4, 0, 0.8, 5.4, -1]],
  ferris_wheel: [[0, 0.15, 0, 4, 0.15, 2.3], ...[1.6, -1.6].flatMap((z) => [[2.6, 1.8, z, 0.5, 1.8, 0.2], [-2.6, 1.8, z, 0.5, 1.8, 0.2], [0, 5.4, z * 0.8, 1.2, 2, 0.2]]), [0, 7.4, 0, 4.6, 6.2, 0.85], [0, 7.4, 0, 6.3, 3.6, 0.85]],
  coaster_station: moved(0, 0, -0.28, [[0, 0.5, 1.5, 5, 0.5, 0.75], [0, 0.5, -1.5, 5, 0.5, 0.75], [0, 1.15, 0, 5, 0.1, 0.4], ...[4.6, 0, -4.6].flatMap((x) => [2.1, -2.1].map((z) => [x, 2.5, z, 0.1, 1.6, 0.1])), [0, 4.6, 0, 5.1, 0.5, 2.0]]),
  coaster_hill: [...rail(8, (q) => [-7 + q * 14, 1.25 + 6.4 * Math.sin(Math.PI * q) ** 2, 0], 0.42), ...[0.14, 0.26, 0.74, 0.86].map((q) => { const h = 1.1 + 6.4 * Math.sin(Math.PI * q) ** 2; return [-7 + q * 14, h / 2, 0, 0.1, h / 2, 0.3 + h * 0.09]; })],
  coaster_loop: [...rail(3, (q) => [-5 + q * 5, 1.25, -0.62 * q * q], 0.42), ...rail(3, (q) => [q * 5, 1.25, 0.62 * (1 - q) ** 2], 0.42), ...rail(12, (q) => [Math.sin(q * Math.PI * 2) * 3.2, 1.3 + 3.2 * (1 - Math.cos(q * Math.PI * 2)), -0.62 + 1.24 * q], 0.42), ...[4.2, 2.2, -2.2, -4.2].map((x) => [x, 0.6, 0, 0.12, 0.6, 0.35]), ...[4, -4].map((x) => [x, 2.2, 0, 0.25, 2.2, 0.35])],
  coaster_turn: moved(-2.17, 0, 0, [...rail(6, (q) => [Math.sin(q * Math.PI) * 4, 1.25 + 1.3 * Math.sin(q * Math.PI) ** 2, Math.cos(q * Math.PI) * 4], 0.42), ...[0.1, 0.3, 0.5, 0.7, 0.9].map((q) => { const h = 1.15 + 1.3 * Math.sin(q * Math.PI) ** 2; return [Math.sin(q * Math.PI) * 4, h / 2, Math.cos(q * Math.PI) * 4, 0.12, h / 2, -1]; })]),
  log_flume: moved(-0.7, 0, 0, [...rail(4, (q) => [-6 + q * 3.6, 0.95 + 5.2 * Math.sin((q * Math.PI) / 2) ** 2, 0], 0.72, 0.2), ...rail(5, (q) => [-2.4 + q * 7, 0.95 + 5.2 * Math.max(0, 1 - Math.max(0, q * 0.58 - 0.12) / 0.58) ** 1.6, 0], 0.72, 0.2), [5.4, 0.28, 0, 1.95, 0.28, -1], ...[0.08, 0.2, 0.32, 0.44, 0.58, 0.74].map((q) => { const h = q < 0.3 ? 5.2 * Math.sin((q / 0.3) * Math.PI * 0.5) ** 2 : 5.2 * Math.max(0, 1 - Math.max(0, q - 0.42) / 0.58) ** 1.6; return [-6 + q * 12, (h + 0.7) / 2, 0, 0.12, (h + 0.7) / 2, 0.8 + h * 0.1]; })]),
  // under the ground
  support_frame: [[1.25, 1.3, 0, 0.13, 1.3, 0.13], [-1.25, 1.3, 0, 0.13, 1.3, 0.13], [0, 2.72, 0, 1.5, 0.14, 0.14]],
  temple_gate: [[2.35, 2.2, 0, 0.92, 2.2, 0.92], [-2.35, 2.2, 0, 0.92, 2.2, 0.92], [0, 3.75, 0, 1.8, 0.55, 0.7]],
  lava_arch: [[-2.3, 1.2, 0, 0.7, 1.2, 0.65], [2.3, 1.2, 0, 0.7, 1.2, 0.65], [0, 3.4, 0, 1.8, 0.55, 0.6]],
  dino_skeleton: [[0, 2.0, -0.3, 0.5, 0.65, 2.6], [0, 3.1, 2.4, 0.4, 0.6, 0.8], [0.42, 0.7, -0.6, 0.12, 0.7, 0.4], [-0.42, 0.7, -0.6, 0.12, 0.7, 0.4]],
  bouncy_mushroom: [[0, 0.27, 0, 0.18, 0.27, -1], [0, 0.82, 0, 0.7, 0.3, -1]],
  tall_mushroom: [[0.15, 1.4, -0.15, 0.24, 1.4, -1], [0.4, 3.3, -0.2, 0.95, 0.5, -1]],
  diamond: [[0, 0.0426, 0, 0.0372, 0.0426, -1], [0, 0.045, 0, 0.058, 0.016, -1]],
  ...Object.fromEntries([['button', 0.0036, 0.0114], ['old_coin', 0.004, 0.018], ['manhole_cover', 0.061, 0.5], ['ammonite', 0.0836, 0.118], ['sun_disc', 0.2, 0.92]].map(([id, h, r]) => [id, [[0, h / 2, 0, r, h / 2, -1]]])), // they close the shafts
};

['size_10', 'size_20', 'size_50', 'size_100', 'size_150'].forEach((id) => { PARTS[id] = [[0, 0.21, -0.02, 0.025, 0.21, 0.025], [0, 0.47, 0.01, 0.16, 0.16, 0.02]]; });

/** Things that others can lie on, and that the ball can roll over. */
const STAND = new Set(['flower_bed', 'raised_bed', 'picnic_blanket', 'stepping_stone', 'picnic_table', 'bench', 'plank', 'long_plank', 'gangway', 'stone_wall', 'stone_steps', 'harvest_table', 'long_bench', 'potting_bench', 'treehouse', 'slide', 'stunt_ramp', 'sandbox', 'log', 'sleeper', 'barn_deck', 'lookout', 'cutting_board', 'cheese', 'bridge', 'hay_wagon', 'pickup', 'farm_stand', 'farmhouse', 'hay_bale', 'hedge', 'boulder', 'storybook', 'button', 'old_coin', 'manhole_cover', 'ammonite', 'sun_disc', 'diamond', 'rail_track', 'long_ladder', 'root', 'fallen_column', 'crystal_beam', 'shield', 'kopje_rock', 'flat_stone', 'kilim', 'ostrich_nest', 'safari_tent', 'supply_crate', 'souvenir_stall', 'snack_hut', 'coaster_station', 'fountain']);

// Tall things that touch the ground with a trunk or a stem: [trunk radius, height where the crown starts, crown radius]
const TRUNKS = {
  oak_tree: [0.62, 3.6, 3.6], apple_tree: [0.32, 1.9, 1.7], blossom_tree: [0.3, 1.7, 1.6], poplar: [0.2, 0.9, 0.8], oak: [0.6, 2.4, 4.6], magnolia: [0.35, 1.2, 2.4], pine: [0.35, 5.5, 2.6], maple: [0.32, 2.4, 2.6], palm: [0.28, 5.6, 1.8], orange_tree: [0.2, 1.1, 1.6], giant_mushroom: [0.45, 3.9, 2.0], floor_lamp: [0.06, 1.2, 0.3], brazier: [0.2, 0.55, 0.36], work_lamp: [0.12, 1.1, 0.2], corn_stalk: [0.05, 0.4, 0.3], sunflower: [0.05, 1.0, 0.2], scarecrow: [0.1, 0.6, 0.35], topiary: [0.33, 0.4, 0.35],
  acacia: [0.24, 4.7, 3.1], fever_tree: [0.24, 4.4, 2.2], candelabra: [0.2, 1.4, 1.1], sausage_tree: [0.32, 3.5, 2.8], whistling_thorn: [0.06, 0.75, 0.6], lamp_post: [0.13, 2.4, 0.4],
};

const LONG = 1.55; // longer than this against its width: a box instead of a round shape
const BOXES = new Set(['barn', 'greenhouse', 'outhouse', 'wooden_crate', 'beehive', 'cooler', 'hay_bale', 'hedge', 'dice', 'birdhouse', 'storybook', 'sandwich', 'plank', 'doghouse', 'sleeper', 'cutting_board', 'farm_gate', 'kilim', 'supply_crate', 'suitcase', 'staff_door', 'claw_machine', 'hippo_bin', 'popcorn_box', 'photo_board', 'camera', 'gift_bag']);

// Rooted or lying flat: these never slide
const FIXED = new Set(['flower_bed', 'raised_bed', 'picnic_blanket', 'stepping_stone', 'plank', 'picket_fence', 'rail_fence', 'barn', 'silo', 'windmill', 'farmhouse', 'greenhouse', 'water_tower', 'well', 'hedge', 'bridge', 'long_plank', 'gangway', 'stone_wall', 'stone_steps', 'harvest_table', 'long_bench', 'potting_bench', 'treehouse', 'slide', 'stunt_ramp', 'sandbox', 'log', 'sleeper', 'barn_deck', 'lookout', 'farm_gate', 'rose_arch', 'boulder', 'support_frame', 'temple_gate', 'lava_arch', 'dino_skeleton', 'bouncy_mushroom', 'tall_mushroom', 'column', 'broken_column', 'fallen_column', 'obelisk', 'sphinx', 'rail_track', 'root', 'excavator', 'buried_car', 'solar_boat', 'earth_core',
  'termite_mound', 'kopje_rock', 'flat_stone', 'kilim', 'ostrich_nest', 'safari_tent', 'hot_air_balloon', 'sky_panel', 'staff_door', 'souvenir_stall', 'photo_board', 'ticket_booth', 'turnstile', 'fountain', 'topiary_elephant', 'gate_arch', 'snack_hut', 'gift_shop', 'beetle_statue', 'carousel', 'teacup_ride', 'swing_ride', 'pirate_ship', 'drop_tower', 'ferris_wheel', 'coaster_station', 'coaster_hill', 'coaster_loop', 'coaster_turn', 'log_flume', 'baobab', 'dead_tree', 'flag_pole', ...Object.keys(TRUNKS)]);
FIXED.delete('giant_mushroom'); // or a few of them would make a pen


const VOICES = {
  cow: 'moo', calf: 'moo', pig: 'oink', piglet: 'oink', sheep: 'baa', lamb: 'baa', goat: 'baa', dog: 'woof', cat: 'meow', hen: 'cluck', rooster: 'crow', chick: 'peep', horse: 'neigh', mallard: 'quack', muscovy: 'quack', turkey: 'cluck', fox: 'woof', leopard_frog: 'ribbit', treefrog: 'ribbit', toad: 'ribbit', crow: 'caw', owl: 'hoot', rubber_duck: 'squeak', honey_bee: 'buzz', bumble_bee: 'buzz', dragonfly: 'buzz', firefly: 'buzz', hummingbird: 'buzz',
};
['robin', 'cardinal', 'bluebird', 'goldfinch', 'blue_jay', 'dove', 'pigeon', 'crane', 'egret'].forEach((b) => { VOICES[b] = 'chirp'; });
['bicycle', 'tractor', 'pickup'].forEach((b) => { VOICES[b] = 'honk'; });
['bucket', 'milk_can', 'watering_can', 'trowel', 'hand_fork', 'spoon', 'coin', 'key', 'bottle_cap', 'silo', 'mailbox', 'grill', 'soda_can', 'lantern', 'old_coin', 'gold_ring', 'manhole_cover', 'cog', 'spanner', 'anvil', 'goblet', 'gold_bar', 'crown', 'sword', 'shield', 'temple_bell', 'gold_pile', 'sun_disc', 'hard_hat', 'minecart', 'pickaxe', 'treasure_chest'].forEach((b) => { VOICES[b] = 'clang'; });

['rubber_duck', 'bat', 'spider', 'mouse'].forEach((b) => { VOICES[b] ??= 'squeak'; });
['ant', 'leaf_ant', 'soldier_ant', 'queen_ant', 'centipede', 'glow_worm'].forEach((b) => { VOICES[b] = 'buzz'; });
Object.entries({
  neigh: ['zebra', 'zebra_foal', 'carousel_zebra'], trumpet: ['elephant', 'baby_elephant'], roar: ['lion', 'cheetah', 'rhino', 'hippo', 'crocodile'], meow: ['lion_cub'], moo: ['wildebeest', 'buffalo', 'giraffe'], baa: ['gazelle'], oink: ['warthog', 'aardvark'], laugh: ['hyena'], hoot: ['monkey'], cluck: ['guinea_fowl', 'ostrich'], caw: ['vulture'], quack: ['flamingo', 'crowned_crane'], squeak: ['meerkat', 'pangolin', 'porcupine', 'plush_beetle', 'plush_lion', 'agama'], chirp: ['weaver'], buzz: ['termite', 'dung_friend', 'dung_rival', 'locust', 'scorpion', 'security_camera'],
  whee: ['tourist', 'visitor', 'grandpa', 'kid', 'ranger', 'ice_cream_seller', 'mascot', 'pirate_ship', 'swing_ride', 'drop_tower', 'coaster_car', 'log_boat', 'tea_ride_cup'], toot: ['safari_engine', 'safari_coach', 'carousel', 'log_flume', 'rock_speaker'], drum: ['djembe', 'gourd', 'mbira', 'clay_pot'], honk: ['jeep', 'bumper_car', 'ice_cream_cart', 'popcorn_cart'], clang: ['tin_mug', 'canteen', 'cooking_pot', 'high_striker', 'turnstile', 'queue_post', 'telescope', 'lamp_post', 'floodlight'],
}).forEach(([v, ids]) => ids.forEach((id) => { VOICES[id] = v; }));
['boring_machine', 'excavator', 'buried_car', 'telephone', 'alarm_clock'].forEach((b) => { VOICES[b] = 'honk'; });

// What gives light: [colour, how far it reaches against the size of the thing, how strong]
const [TEAL, BLUE, PINK, FIRE, LAMP] = [[0.15, 1, 0.85], [0.3, 0.6, 1.2], [1.1, 0.35, 1.0], [1.3, 0.5, 0.1], [1.3, 0.9, 0.45]];
const SHINE = {
  glowcap: [TEAL, 7, 0.6], glowcaps: [TEAL, 6, 0.6], glow_worm: [[0.7, 1.1, 0.2], 7, 0.6], firefly: [[0.8, 1, 0.2], 9, 0.5], golden_sun: [LAMP, 5, 0.5],
  floor_lamp: [LAMP, 4, 0.8], work_lamp: [LAMP, 5, 0.8], lantern: [LAMP, 6, 0.6], support_frame: [LAMP, 2.6, 0.5], hard_hat: [LAMP, 4, 0.3], brazier: [FIRE, 5, 0.9], solar_boat: [LAMP, 2, 0.5],
  crystal_shard: [BLUE, 4, 0.3], crystals: [BLUE, 5, 0.6], pink_crystals: [PINK, 5, 0.6], crystal_spire: [BLUE, 3.4, 0.7], crystal_beam: [[0.6, 0.8, 1], 2.4, 0.35], geode: [PINK, 4, 0.4], diamond: [[0.6, 0.9, 1.1], 3, 0.4],
  giant_mushroom: [[0.8, 0.35, 1.2], 2.8, 0.6], tall_mushroom: [TEAL, 3.2, 0.6], bouncy_mushroom: [[1.2, 0.25, 0.45], 3, 0.45],
  lava_rock: [FIRE, 2.6, 0.3], lava_bomb: [FIRE, 2.8, 0.4], magma_geode: [FIRE, 3.4, 0.6], fire_crystal: [FIRE, 3.4, 0.7], small_volcano: [FIRE, 2.6, 0.5], steam_vent: [FIRE, 1.8, 0.3], magma_slug: [FIRE, 2, 0.3], fire_crab: [FIRE, 1.8, 0.2], meteorite: [[0.6, 0.4, 1.2], 2.4, 0.4], earth_core: [[1.4, 0.7, 0.2], 2.6, 1],
};
/** What lets light through, and how much: leaves and petals most, fruit and sweets a little. */
const SOFT = {
  0.9: ['petal', 'clover', 'leaf', 'feather', 'daisy', 'tulip', 'rose', 'sunflower', 'pansy', 'marigold', 'poppy', 'lavender', 'bluebell', 'lily_pad', 'potted_geranium', 'pinwheel', 'kite', 'gumdrop', 'corn_stalk', 'flower_bed', 'frisbee', 'garden_umbrella', 'dandelion', 'lawn_flamingo', 'ostrich_feather', 'everlasting', 'fire_lily', 'desert_rose', 'gold_grass', 'red_grass', 'green_tuft', 'papyrus', 'park_balloon', 'flag_pole'],
  0.6: ['blueberry', 'cherry', 'strawberry', 'radish', 'lemon', 'tomato', 'cabbage', 'toadstool', 'mushroom', 'pea_pod', 'jam_jar', 'honey_jar', 'lemonade', 'glowcap', 'glowcaps', 'giant_mushroom', 'tall_mushroom', 'bouncy_mushroom', 'ant_eggs', 'cocoon', 'amber', 'hedge', 'topiary', 'tent', 'farm_stand', 'rubber_duck', 'marula', 'aloe', 'balloon_stand', 'safari_tent', 'cotton_candy', 'snow_cone', 'lollipop', 'topiary_elephant', 'acacia', 'fever_tree', 'candelabra'],
  0.35: ['egg', 'apple', 'carrot', 'watermelon', 'pumpkin', 'eggplant', 'corn_cob', 'cheese', 'popcorn', 'cupcake', 'donut', 'peanut', 'hay_bale', 'round_bale', 'tennis_ball', 'dino_egg', 'birthday_cake', 'teacup', 'golf_ball', 'geode', 'crystals', 'pink_crystals', 'crystal_spire', 'crystal_beam', 'crystal_shard', 'ruby', 'emerald', 'diamond', 'ostrich_egg', 'termite', 'ice_cream', 'hot_air_balloon', 'popcorn_box', 'plush_beetle', 'plush_lion', 'souvenir_stall', 'snack_hut'],
};
/** What throws the ball up, in ball widths a second. */
const SPRING = { bouncy_mushroom: 13 };

const STILL = new Set(['bumble_bee', 'honey_bee', 'dragonfly', 'tree_snail', 'wolf_snail', 'mantis', 'grasshopper']);

/** What a thing covers on the ground, in its own frame: circles [x, z, radius] and boxes [x, z, half x, half z, turn]. */
function prints(k) {
  const low = k.parts.filter(([, cy, , , hy]) => cy - hy <= 0.25);
  if (!low.length) return [[0, 0, k.flat]];
  return low.map(([cx, , cz, hx, , hz, , yaw = 0]) => (hz < 0 ? [cx, cz, Math.min(hx * 1.4, k.flat)] : [cx, cz, hx, hz, (yaw * Math.PI) / 180]));
}

/** Adds the facts to the packed list: size, the ball needed to pick it up, shape, behaviour. */
export default function describe(list) {
  list.forEach((e) => {
    const item = e;
    const d = e.hi.map((h, i) => h - e.lo[i]);
    item.dims = d;
    item.need = 0.6 * Math.cbrt(d[0] * d[1] * d[2]) + 0.28 * Math.max(...d);
    item.radius = Math.hypot(...d) / 2;
    item.middle = e.hi.map((h, i) => (h + e.lo[i]) / 2);
    item.flat = Math.max(d[0], d[2]) / 2;
    item.voice = VOICES[e.id] ?? null;
    item.shine = SHINE[e.id] ?? null;
    item.spring = SPRING[e.id] ?? 0;
    item.soft = e.foliage ? 1 : Number(Object.keys(SOFT).find((v) => SOFT[v].includes(e.id)) ?? 0);
    item.fixed = FIXED.has(e.id);
    item.stand = STAND.has(e.id);
    if (STILL.has(e.id)) item.move = 'stay';
    if (PARTS[e.id]) item.parts = PARTS[e.id];
    else if (TRUNKS[e.id]) {
      const [r, y, crown] = TRUNKS[e.id];
      const top = (y + e.hi[1]) / 2;
      item.parts = [[0, y / 2, 0, r, y / 2, -1], [0, top, 0, crown * 0.8, (e.hi[1] - y) / 2, -1]];
    } else {
      const [cx, cy, cz] = item.middle;
      const box = BOXES.has(e.id) || Math.max(d[0], d[2]) / Math.min(d[0], d[2]) > LONG;
      item.parts = [[cx, cy, cz, box ? d[0] / 2 : (d[0] + d[2]) / 4.4, d[1] / 2, box ? d[2] / 2 : -1]]; // a half depth of -1 marks a round part
    }
    item.prints = prints(item);
  });
  return list;
}

/** Things everyone knows at a glance: the wishes ask for these. */
export const WISHES = new Set(['ladybug', 'gumdrop', 'blueberry', 'acorn', 'strawberry', 'cherry', 'cookie', 'egg', 'golf_ball', 'toy_car', 'apple', 'tomato', 'donut', 'cupcake', 'lemon', 'tennis_ball', 'carrot', 'corn_cob', 'flower_pot', 'toadstool', 'rubber_duck', 'chick', 'soccer_ball', 'basketball', 'pumpkin', 'watermelon', 'garden_gnome', 'lawn_flamingo', 'hen', 'rabbit', 'pigeon', 'bench', 'hay_bale', 'barrel', 'milk_can', 'pig', 'piglet', 'goat', 'sheep', 'lamb', 'cow', 'calf', 'horse', 'round_bale', 'picket_fence', 'scarecrow', 'apple_tree', 'blossom_tree', 'maple', 'pine', 'mallard', 'butterfly', 'monarch', 'sunflower', 'mushroom', 'radish', 'tulip', 'rose',
  'ant', 'leaf_ant', 'larva', 'cocoon', 'aphid', 'glowcap', 'gold_ring', 'pocket_watch', 'storybook', 'teacup', 'teddy_bear', 'tin_robot', 'bone', 'trilobite', 'dino_egg', 'fish_fossil', 'big_bone', 'amphora', 'goblet', 'gold_scarab', 'crown', 'canopic_jar', 'gold_mask', 'gold_pile', 'geode', 'crystals', 'pink_crystals', 'tall_mushroom', 'lava_bomb', 'obsidian', 'fire_crystal', 'magma_geode', 'basalt_columns',
  'locust', 'marula', 'acacia_pod', 'scorpion', 'chameleon', 'tortoise', 'meerkat', 'baobab_fruit', 'ostrich_egg', 'ostrich_feather', 'zebra', 'zebra_foal', 'giraffe', 'elephant', 'baby_elephant', 'rhino', 'hippo', 'buffalo', 'wildebeest', 'gazelle', 'warthog', 'lion', 'lion_cub', 'hyena', 'crocodile', 'monkey', 'ostrich', 'flamingo', 'vulture', 'guinea_fowl', 'termite_mound', 'acacia', 'tin_mug', 'binoculars', 'safari_hat', 'djembe', 'clay_pot', 'ice_cream', 'pretzel', 'hot_dog', 'popcorn_box', 'lollipop', 'snow_globe', 'sunglasses', 'plush_beetle', 'plush_lion', 'foam_hand', 'gift_bag', 'park_balloon', 'tourist', 'visitor', 'kid', 'pushchair', 'bumper_car', 'swan_boat', 'sky_panel']);

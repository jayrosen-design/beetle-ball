// Plays by itself: behind the title screen, and for testing.

/** Heads for the thing that gives the most for the way there, with a person's slips. */
export default function steer(ball, field, state, dt, able) {
  const s = state;
  s.avoid ??= new Set();
  s.wait -= dt;
  s.stuck = Math.hypot(ball.vx, ball.vz) < ball.topSpeed * 0.18 ? s.stuck + dt : Math.max(0, s.stuck - dt * 2);
  if (s.stuck > 0.4) {
    s.dodge = 0.6 + Math.random() * 0.7;
    s.stuck = 0;
    s.side = Math.random() * 6.28;
    s.walls = (s.walls ?? 0) + 1;
    if (ball.wall && s.aim && s.walls < 3) { // along the wall, on the side nearer to where it was going
      const [nx, nz] = ball.wall;
      const way = (s.aim.x - ball.x) * -nz + (s.aim.z - ball.z) * nx > 0 ? 1 : -1;
      s.side = Math.atan2(-nz * way + nx * 0.35, nx * way + nz * 0.35);
      ball.wall = null; // eslint-disable-line no-param-reassign
      return { x: 0, z: 0 };
    }
    if (s.aim) s.avoid.add(s.aim);
    if (s.avoid.size > 24) s.avoid.delete(s.avoid.values().next().value);
    s.aim = null;
  }
  if (s.dodge > 0) { s.dodge -= dt; return { x: Math.sin(s.side), z: Math.cos(s.side) }; }
  s.chase = s.aim && s.aim === s.last ? (s.chase ?? 0) + dt : 0;
  if (s.aim !== s.last) s.walls = 0;
  s.last = s.aim;
  if (s.chase > 3.5) {
    s.avoid.add(s.aim);
    if (s.avoid.size > 24) s.avoid.delete(s.avoid.values().next().value);
    s.aim = null;
  }
  if (!s.aim || !s.aim.live || s.aim.need > ball.grab || s.wait < 0) {
    let best = 0;
    s.aim = null;
    const reach = ball.size * 34 + 1;
    field.around(ball.x, ball.z, reach, (t) => {
      if (!t.live || t.need > ball.grab * 0.98 || t.need < ball.size * 0.12 || s.avoid.has(t) || Math.abs(t.y - ball.y) > ball.size * (t.y > ball.y ? 0.35 : 1.4) || Math.hypot(t.x, t.z) > field.land.edge + ball.size * 0.3) return;
      const d = Math.hypot(t.x - ball.x, t.z - ball.z);
      const turn = ((t.x - ball.x) * ball.vx + (t.z - ball.z) * ball.vz) / (d * ball.topSpeed + 1e-6);
      const v = (t.need / ball.size) ** 1.7 / (d / ball.size + 1.2 - turn * 0.6) * (1 + (1 - able) * Math.random() * 2);
      if (v * (t === s.last ? 1.5 : 1) > best) { best = v; s.aim = t; }
    });
    s.wait = 0.9 + (1 - able) * Math.random() * 2;
  }
  if (!s.aim) { const [hx, hz] = s.home?.() ?? [0, 0]; const a = Math.atan2(hx - ball.x, hz - ball.z) + Math.sin(s.seed + ball.x) * 1.2; return { x: Math.sin(a), z: Math.cos(a) }; }
  const a = Math.atan2(s.aim.x - ball.x, s.aim.z - ball.z) + (1 - able) * Math.sin(s.wait * 3 + s.seed) * 0.5;
  return { x: Math.sin(a), z: Math.cos(a) };
}

// A test player that does not know the farm: rolls on, takes what lies ahead, and hardly looks for the best thing. Set to grow about as fast as the first person who played the layered farm.
import { EDGE } from '../game/js/land.js';

const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export default function stroll(ball, field, state, dt, care = 0.3) {
  const s = state;
  s.time = (s.time ?? 0) + dt;
  s.way ??= 0;
  s.look = (s.look ?? 0) - dt;
  s.still = Math.hypot(ball.vx, ball.vz) < ball.topSpeed * 0.3 ? (s.still ?? 0) + dt : 0;
  if (s.still > 0.8) { s.still = 0; s.aim = null; s.way += (Math.random() < 0.5 ? -1 : 1) * (1.4 + Math.random() * 1.2); s.look = 1.2 + Math.random(); }
  if (Math.hypot(ball.x, ball.z) > EDGE - ball.size * 2) s.way = Math.atan2(-ball.x, -ball.z);
  if (s.look < 0 || (s.aim && !s.aim.live)) {
    s.look = 0.5 + Math.random() * 0.8; // sees, thinks, then moves the thumb
    s.aim = null;
    let best = 0;
    const search = (reach) => field.around(ball.x, ball.z, reach, (t) => {
      if (!t.live || t.need > ball.grab || t.need < ball.size * 0.1 || Math.abs(t.y - ball.y) > ball.size) return;
      const d = Math.hypot(t.x - ball.x, t.z - ball.z);
      const off = Math.abs(turn(s.way, Math.atan2(t.x - ball.x, t.z - ball.z)));
      if (off > 1.1) return; // only what is on the screen ahead
      const v = ((t.need / ball.size) ** (care * 2) * (1.3 - off) * (0.3 + Math.random())) / (d / ball.size + 2);
      if (v > best) { best = v; s.aim = t; }
    });
    search(ball.size * 16 + 0.3);
    if (!s.aim) search(ball.size * 45 + 1);
    if (!s.aim) s.way += (Math.random() - 0.5) * 0.7;
  }
  if (s.aim) s.way += turn(s.way, Math.atan2(s.aim.x - ball.x, s.aim.z - ball.z)) * Math.min(1, dt * 3.2);
  const idle = Math.sin(s.time * 0.9 + (s.seed ?? 0)) > 0.97; // looks around now and then
  return idle ? { x: 0, z: 0 } : { x: Math.sin(s.way), z: Math.cos(s.way) };
}

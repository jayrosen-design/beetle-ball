// Small shared helpers.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Eases a towards b at a rate that does not depend on the frame rate. */
export const damp = (a, b, rate, dt) => b + (a - b) * Math.exp(-rate * dt);
export const turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export function random(seed) {
  let s = (Math.floor(seed) % 2147483646) + 1;
  const next = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 5; i += 1) next(); // neighbouring seeds start alike
  next.range = (a, b) => a + (b - a) * next();
  next.pick = (list) => list[Math.floor(next() * list.length)];
  next.chance = (p) => next() < p;
  next.shuffle = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  return next;
}

/** 4.2 cm, 86 cm, 3.41 m */
export function sizeText(metres) {
  if (metres < 0.0995) return [(metres * 100).toFixed(1), 'cm'];
  if (metres < 0.995) return [(metres * 100).toFixed(0), 'cm'];
  return [metres.toFixed(metres < 9.995 ? 2 : 1), 'm'];
}

/** Height of the top of a solid thing at a spot, below a ceiling, or null beside it. Parts are [centre x, y, z, half x, y, z (-1: round), tilt, turn] in degrees. */
export function topAt(parts, t, x, z, ceiling = Infinity) {
  const [c, s] = [Math.cos(t.rot), Math.sin(t.rot)];
  const [dx, dz] = [(x - t.x) / t.scale, (z - t.z) / t.scale];
  const [lx, lz] = [dx * c - dz * s, dx * s + dz * c];
  let best = null;
  const [pc, ps] = [Math.cos(t.pitch ?? 0), Math.sin(t.pitch ?? 0)];
  for (let i = 0; i < parts.length; i += 1) {
    const [cx, py, pz, hx, hy, hz, deg = 0, yaw = 0] = parts[i];
    const [cy, cz] = [py * pc - pz * ps, pz * pc + py * ps];
    let [u, w] = [lx - cx, lz - cz];
    if (yaw) { const [a, b] = [Math.cos((yaw * Math.PI) / 180), Math.sin((yaw * Math.PI) / 180)]; [u, w] = [u * a - w * b, u * b + w * a]; }
    let y = null;
    if (hz < 0) { if (Math.hypot(u, w) <= hx) y = hy; } else if (Math.abs(u) <= hx) {
      const tilt = (deg * Math.PI) / 180 + (t.pitch ?? 0);
      const [a, b] = [Math.cos(tilt), Math.sin(tilt)];
      const q = (w - hy * b) / a;
      if (Math.abs(q) <= hz) y = hy * a - q * b;
    }
    if (y !== null) { const top = t.y + (cy + y) * t.scale; if (top <= ceiling && (best === null || top > best)) best = top; }
  }
  return best;
}

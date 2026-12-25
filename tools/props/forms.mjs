// Hard-edged forms the underground needs: cut stones, crystals, broken rock.
const S = Math.sin;
const C = Math.cos;
const TAU = Math.PI * 2;

/** A form with flat sides: rings of [radius, y] from bottom to top, each corner nudged by nudge(i, ring) -> [x, y, z]. */
export function facets(p, rings, sides, o = {}) {
  const corner = (k, i) => {
    const [r, y] = rings[k];
    const a = ((i % sides) / sides + (o.twist ?? 0) * k) * TAU;
    const d = r > 1e-6 && o.nudge ? o.nudge(i % sides, k) : [0, 0, 0];
    return [S(a) * r + d[0], y + d[1], C(a) * r + d[2]];
  };
  const verts = [];
  const tris = [];
  const face = (q) => {
    const [a, b, c] = q;
    const [u, v] = [b.map((x, i) => x - a[i]), c.map((x, i) => x - a[i])];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n);
    if (l < 1e-14) return;
    const base = verts.length;
    q.forEach((at, i) => verts.push({ p: at, n: n.map((x) => x / l), uv: [[0, 0], [1, 0], [1, 1], [0, 1]][i] }));
    tris.push(base, base + 1, base + 2);
    if (q.length > 3) tris.push(base, base + 2, base + 3);
  };
  for (let k = 0; k < rings.length - 1; k += 1) {
    for (let i = 0; i < sides; i += 1) {
      const [a, b, c, d] = [corner(k, i), corner(k, i + 1), corner(k + 1, i + 1), corner(k + 1, i)];
      if (rings[k][0] < 1e-6) face([a, c, d]);
      else if (rings[k + 1][0] < 1e-6) face([a, b, c]);
      else { face([a, b, c]); face([a, c, d]); }
    }
  }
  return p.mesh(verts, tris, o);
}

/** Broken rock: a rough ball with flat sides. */
export function rock(p, r, o = {}) {
  const n = o.rings ?? 5;
  const sides = o.sides ?? 8;
  const j = Array.from({ length: (n + 1) * sides }, () => [0, 0, 0].map(() => (p.rnd() - 0.5) * r * (o.rough2 ?? 0.34)));
  const rings = Array.from({ length: n + 1 }, (_, i) => { const a = (i / n - 0.5) * Math.PI; return [i === 0 || i === n ? 0 : C(a) * r, S(a) * r]; });
  const [sx, sy, sz] = o.squash ?? [1, 0.85, 1];
  return p.group({ at: o.at, rot: o.rot, scale: [sx, sy, sz] }, () => facets(p, rings, sides, { rough: 0.95, tile: 'stone', mottle: 0.25, ...o, at: undefined, rot: undefined, nudge: (i, k) => j[k * sides + i] }));
}

/** One six-sided crystal with a point, standing at `at`, leaning by rot. */
export const crystal = (p, r, h, o = {}) => p.group({ at: o.at, rot: o.rot }, () => facets(p, [[r * 0.72, 0], [r, h * 0.12], [r * 0.9, h * 0.74], [0, h]], o.sides ?? 6, { rough: 0.12, mottle: 0.2, freq: 2, ...o, at: undefined, rot: undefined }));

/** A cut gem lying on its point. */
export const gem = (p, r, o = {}) => facets(p, [[0, 0], [r, r * 0.95], [r, r * 1.05], [r * 0.62, r * 1.42], [0, r * 1.42]], o.sides ?? 8, { rough: 0.05, mottle: 0.05, vary: 0, ...o });

/** A square-based block that narrows upwards: [half width, y] rings. */
export const block = (p, rings, o = {}) => p.group({ rot: [0, 45, 0] }, () => facets(p, rings.map(([w, y]) => [w * Math.SQRT2, y]), 4, o));

export const turn = (n, f, start = 0) => { for (let i = 0; i < n; i += 1) f(start + (i / n) * 360, i); };
export const GOLD = { c: '#d98f14', c2: '#ffd75e', metal: 0.85, rough: 0.26 };
export const STEEL = { c: '#8d969c', c2: '#c9d0d4', tile: 'metal', metal: 0.8, rough: 0.38 };
export const RUST = { c: '#8a4a2a', c2: '#b9703f', tile: 'metal', metal: 0.4, rough: 0.7, mottle: 0.35 };
export const WOOD = { c: '#8e6239', c2: '#b9854f', tile: 'wood', rough: 0.85 };
export const BONE = { c: '#d6c197', c2: '#f6ead0', rough: 0.6, mottle: 0.2 };
export const SAND = { c: '#c39a62', c2: '#e7c48c', tile: 'stone', rough: 0.95, mottle: 0.2 };
export const BLUE = { c: '#1e5fb0', c2: '#3b8fe0', rough: 0.3 };

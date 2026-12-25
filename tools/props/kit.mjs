// A small modelling kit for hard things: planks, pots, wheels, fruit, petals. Everything carries colours per vertex, a
// detail tile (wood grain, brushed metal...) and baked shade. Metres, y up, front faces +z, standing on y = 0.
import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, Euler, Matrix3, Matrix4, Ray, ShapeUtils, Vector2, Vector3,
} from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const TAU = Math.PI * 2;
export { TAU };

export function random(seed) {
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

const linear = (hex) => new Color(hex); // three keeps colours linear

const hash = (x, y, z) => {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return h - Math.floor(h);
};

export function noise(x, y, z) {
  const [i, j, k] = [x, y, z].map(Math.floor);
  const [u, v, w] = [x - i, y - j, z - k].map((f) => f * f * (3 - 2 * f));
  let r = 0;
  for (let a = 0; a < 2; a += 1) {
    for (let b = 0; b < 2; b += 1) {
      for (let c = 0; c < 2; c += 1) {
        r += hash(i + a, j + b, k + c) * (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w);
      }
    }
  }
  return r;
}

export default class Prop {
  constructor(id) {
    this.id = id;
    this.p = [];
    this.n = [];
    this.uv = []; // 0..1 inside the tile
    this.tile = []; // tile name per vertex
    this.c = [];
    this.rm = []; // roughness, metalness
    this.index = [];
    this.rnd = random([...id].reduce((h, ch) => h * 31 + ch.charCodeAt(0), 7) % 2147483);
    this.stack = [new Matrix4()];
  }

  /** Runs f with everything it adds placed at `at`, turned by `rot` (degrees) and scaled. */
  group({ at = [0, 0, 0], rot = [0, 0, 0], scale = 1 }, f) {
    const m = Prop.matrix(at, rot, scale);
    this.stack.push(this.stack.at(-1).clone().multiply(m));
    f(this);
    this.stack.pop();
    return this;
  }

  static matrix(at = [0, 0, 0], rot = [0, 0, 0], scale = 1) {
    const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
    return new Matrix4().makeRotationFromEuler(new Euler(...rot.map((r) => (r * Math.PI) / 180), 'YXZ'))
      .setPosition(...at).multiply(new Matrix4().makeScale(...s));
  }

  /** Adds raw triangles. verts: [{p, n, uv}], tris: indices. The look (o): c colour, c2 colour at the top, vary, tile, rough, metal. */
  mesh(verts, tris, o) {
    const m = this.stack.at(-1).clone().multiply(Prop.matrix(o.at, o.rot, o.scale));
    const nm = new Matrix3().getNormalMatrix(m);
    const base = this.p.length / 3;
    const a = linear(o.c ?? '#ffffff');
    const b = o.c2 ? linear(o.c2) : a;
    let lo = Infinity;
    let hi = -Infinity;
    const axis = o.axis ?? 1;
    verts.forEach((v) => { lo = Math.min(lo, v.p[axis]); hi = Math.max(hi, v.p[axis]); });
    const tone = 1 + (this.rnd() - 0.5) * (o.vary ?? 0.08) * 2;
    const f = o.freq ?? 5;
    const size = Math.max(hi - lo, 1e-6);
    const off = this.rnd() * 50;
    const flip = m.determinant() < 0;
    verts.forEach((v) => {
      const p = new Vector3(...v.p).applyMatrix4(m);
      const n = new Vector3(...v.n).applyMatrix3(nm).normalize();
      this.p.push(p.x, p.y, p.z);
      this.n.push(n.x, n.y, n.z);
      this.uv.push(...(v.uv ?? [0.5, 0.5]));
      this.tile.push(o.tile ?? 'plain');
      let t = (v.p[axis] - lo) / size;
      if (o.curve) t = o.curve(t, v);
      let col = v.c ? linear(v.c) : a.clone().lerp(b, Math.min(1, Math.max(0, t)));
      const own = o.paint?.(v, t);
      if (own) col = linear(own);
      const g = tone * (1 + (noise((v.p[0] / size) * f + off, (v.p[1] / size) * f, (v.p[2] / size) * f) - 0.5) * (o.mottle ?? 0.14));
      this.c.push(col.r * g, col.g * g, col.b * g);
      this.rm.push(o.rough ?? 0.7, o.metal ?? 0);
    });
    for (let i = 0; i < tris.length; i += 3) {
      if (flip) this.index.push(base + tris[i], base + tris[i + 2], base + tris[i + 1]);
      else this.index.push(base + tris[i], base + tris[i + 1], base + tris[i + 2]);
    }
    return this;
  }

  /** Box with softened edges, resting on its centre. r = edge radius. */
  box(w, h, d, o = {}) {
    const r = Math.min(o.r ?? Math.min(w, h, d) * 0.12, w / 2, h / 2, d / 2);
    const H = [w / 2, h / 2, d / 2];
    const long = Math.max(w, h, d);
    const verts = [];
    const at = {};
    for (let ax = 0; ax < 3; ax += 1) {
      const [u, v] = [[2, 1], [0, 2], [0, 1]][ax];
      const [gu, gv] = H[u] > H[v] ? [u, v] : [v, u]; // the grain follows the long side
      [-1, 1].forEach((s) => {
        [-1, 1].forEach((a) => {
          [-1, 1].forEach((b) => {
            const p = [0, 0, 0];
            const n = [0, 0, 0];
            p[ax] = s * H[ax];
            p[u] = a * (H[u] - r);
            p[v] = b * (H[v] - r);
            n[ax] = s;
            const q = [0, 0, 0];
            q[ax] = s; q[u] = a; q[v] = b;
            at[`${ax}${q.join()}`] = verts.length;
            verts.push({ p, n, uv: o.fit ? [(p[u] / H[u] + 1) / 2, ((ax === 1 ? -1 : 1) * (p[v] / H[v]) + 1) / 2] : [p[gu] / long + 0.5, p[gv] / long + 0.5 + (o.shift ?? 0)] });
          });
        });
      });
    }
    const tris = [];
    const face = (i, want) => {
      const [A, B, C] = i.map((k) => new Vector3(...verts[k].p));
      const nn = B.clone().sub(A).cross(C.clone().sub(A));
      if (nn.lengthSq() < 1e-20) return;
      if (nn.dot(new Vector3(...want)) < 0) tris.push(i[0], i[2], i[1]); else tris.push(...i);
    };
    const id = (ax, q) => at[`${ax}${q.join()}`];
    for (let ax = 0; ax < 3; ax += 1) {
      const [u, v] = [[2, 1], [0, 2], [0, 1]][ax];
      [-1, 1].forEach((s) => {
        const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const k = [0, 0, 0]; k[ax] = s; k[u] = a; k[v] = b; return id(ax, k); });
        const want = [0, 0, 0]; want[ax] = s;
        face([q[0], q[1], q[2]], want);
        face([q[0], q[2], q[3]], want);
      });
      // edges running along ax
      [-1, 1].forEach((a) => {
        [-1, 1].forEach((b) => {
          const k = (e) => { const z = [0, 0, 0]; z[ax] = e; z[u] = a; z[v] = b; return z; };
          const want = [0, 0, 0]; want[u] = a; want[v] = b;
          const [i, j, l, m] = [id(u, k(-1)), id(u, k(1)), id(v, k(1)), id(v, k(-1))];
          face([i, j, l], want);
          face([i, l, m], want);
        });
      });
    }
    [-1, 1].forEach((a) => [-1, 1].forEach((b) => [-1, 1].forEach((c) => face([0, 1, 2].map((ax) => id(ax, [a, b, c])), [a, b, c]))));
    return this.mesh(verts, tris, { rough: 0.75, ...o });
  }

  /** Turned shape around y from a profile [[radius, y], ...], bottom to top. Corners sharper than 40 degrees stay crisp. */
  lathe(profile, o = {}) {
    const seg = o.seg ?? 16;
    const arc = o.arc ?? 1;
    const verts = [];
    const tris = [];
    const pts = profile;
    const dir = pts.slice(1).map((q, i) => { const d = [q[0] - pts[i][0], q[1] - pts[i][1]]; const l = Math.hypot(...d) || 1; return [d[1] / l, -d[0] / l]; });
    const total = pts.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]), 0) || 1;
    let run = 0;
    dir.forEach((n, i) => {
      const smooth = (j) => (dir[j] && dir[j][0] * n[0] + dir[j][1] * n[1] > 0.74 ? [(n[0] + dir[j][0]) / 2, (n[1] + dir[j][1]) / 2] : n);
      const ends = [[pts[i], smooth(i - 1)], [pts[i + 1], smooth(i + 1)]];
      const step = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      const base = verts.length;
      ends.forEach(([q, m], e) => {
        const l = Math.hypot(...m) || 1;
        for (let s = 0; s <= seg; s += 1) {
          const a = (s / seg) * TAU * arc;
          const w = o.wave ? 1 + o.wave(a, q[1], q[0]) : 1;
          verts.push({
            p: [Math.sin(a) * q[0] * w, q[1], Math.cos(a) * q[0] * w],
            n: [(Math.sin(a) * m[0]) / l, m[1] / l, (Math.cos(a) * m[0]) / l],
            uv: [o.mirror ? 1 - Math.abs((2 * s) / seg - 1) : s / seg, (run + e * step) / total], // mirrored: no seam where the picture meets itself
            a,
          });
        }
      });
      run += step;
      for (let s = 0; s < seg; s += 1) {
        const [a, b, c, d] = [base + s, base + s + 1, base + seg + 1 + s, base + seg + 2 + s];
        if (pts[i][0] > 1e-6) tris.push(a, b, d);
        if (pts[i + 1][0] > 1e-6) tris.push(a, d, c);
      }
    });
    if (o.lumpy) { // shade from the real surface instead of the round one
      const sum = {};
      const key = (v) => v.p.map((q) => Math.round(q * 1e4)).join();
      for (let i = 0; i < tris.length; i += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => new Vector3(...verts[tris[i + k]].p));
        const n = b.sub(a).cross(c.sub(a));
        [0, 1, 2].forEach((k) => { (sum[key(verts[tris[i + k]])] ??= new Vector3()).add(n); });
      }
      verts.forEach((v) => { const n = sum[key(v)]; if (n?.lengthSq() > 0) v.n = n.clone().normalize().toArray(); }); // eslint-disable-line no-param-reassign
    }
    return this.mesh(verts, tris, o);
  }

  cyl(r, h, o = {}) {
    const r2 = o.r2 ?? r;
    const e = Math.min(r, h) * (o.bevel ?? 0.08);
    const cap = o.open ? [] : [[0, 0]];
    const prof = [...cap, [r - e, 0], [r, e], [r2, h - e], [r2 - e, h], ...(o.open ? [] : [[0, h]])];
    return this.lathe(prof, { seg: 14, ...o });
  }

  ball(r, o = {}) {
    const n = o.rings ?? 8;
    const [sx, sy, sz] = typeof (o.squash ?? 1) === 'number' ? [1, o.squash ?? 1, 1] : o.squash;
    const prof = Array.from({ length: n + 1 }, (_, i) => { const a = (i / n - 0.5) * Math.PI; return [i === 0 || i === n ? 0 : Math.cos(a) * r, Math.sin(a) * r]; });
    const m = { ...o };
    return this.group({ at: o.at, rot: o.rot, scale: [sx, sy, sz] }, () => this.lathe(prof, { seg: 12, ...m, at: undefined, rot: undefined }));
  }

  /** Round bar along points [[x,y,z],...]. r = radius or f(t). */
  tube(points, r, o = {}) {
    const seg = o.seg ?? 7;
    const P = points.map((q) => new Vector3(...q));
    const smooth = o.smooth ?? points.length > 2;
    const C = [];
    const n = o.steps ?? (smooth ? (points.length - 1) * 4 : points.length - 1);
    for (let i = 0; i <= n; i += 1) {
      const t = (i / n) * (P.length - 1);
      const k = Math.min(P.length - 2, Math.floor(t));
      const f = t - k;
      if (!smooth) C.push(P[k].clone().lerp(P[k + 1], f));
      else {
        const [a, b, c, d] = [P[Math.max(0, k - 1)], P[k], P[k + 1], P[Math.min(P.length - 1, k + 2)]];
        const h = (x) => 0.5 * (2 * b[x] + (c[x] - a[x]) * f + (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x]) * f * f + (3 * b[x] - a[x] - 3 * c[x] + d[x]) * f * f * f);
        C.push(new Vector3(h('x'), h('y'), h('z')));
      }
    }
    const rad = typeof r === 'function' ? r : () => r;
    const verts = [];
    const tris = [];
    let U = null;
    C.forEach((c, i) => {
      const T = C[Math.min(n, i + 1)].clone().sub(C[Math.max(0, i - 1)]).normalize();
      if (!U) U = Math.abs(T.y) > 0.9 ? new Vector3(0, 0, 1) : new Vector3(0, 1, 0);
      U = U.clone().sub(T.clone().multiplyScalar(T.dot(U))).normalize();
      const S = T.clone().cross(U);
      for (let s = 0; s <= seg; s += 1) {
        const a = (s / seg) * TAU;
        const d = U.clone().multiplyScalar(Math.cos(a)).add(S.clone().multiplyScalar(Math.sin(a) * (o.flat ?? 1)));
        const q = c.clone().add(d.clone().multiplyScalar(rad(i / n)));
        verts.push({ p: q.toArray(), n: d.normalize().toArray(), uv: [i / n, s / seg], t: i / n });
      }
    });
    for (let i = 0; i < n; i += 1) {
      for (let s = 0; s < seg; s += 1) {
        const a = i * (seg + 1) + s;
        tris.push(a, a + seg + 1, a + 1, a + 1, a + seg + 1, a + seg + 2);
      }
    }
    if (o.caps !== false) {
      [[0, -1], [n, 1]].forEach(([i, sign]) => {
        const T = C[Math.min(n, i + 1)].clone().sub(C[Math.max(0, i - 1)]).normalize().multiplyScalar(sign);
        const base = verts.length;
        verts.push({ p: C[i].clone().add(T.clone().multiplyScalar(rad(i / n) * (o.dome ?? 0.25))).toArray(), n: T.toArray(), uv: [0.5, 0.5], t: i / n });
        for (let s = 0; s <= seg; s += 1) verts.push({ p: verts[i * (seg + 1) + s].p, n: T.toArray(), uv: [0.5, 0.5], t: i / n });
        for (let s = 0; s < seg; s += 1) { if (sign > 0) tris.push(base, base + 1 + s + 1, base + 1 + s); else tris.push(base, base + 1 + s, base + 1 + s + 1); }
      });
    }
    const fixed = [];
    for (let i = 0; i < tris.length; i += 3) { // face outward whichever way the frame turned
      const [a, b, c] = [tris[i], tris[i + 1], tris[i + 2]].map((k) => new Vector3(...verts[k].p));
      const nn = b.sub(a).cross(c.sub(a));
      const want = new Vector3(...verts[tris[i]].n).add(new Vector3(...verts[tris[i + 1]].n)).add(new Vector3(...verts[tris[i + 2]].n));
      if (nn.dot(want) < 0) fixed.push(tris[i], tris[i + 2], tris[i + 1]); else fixed.push(tris[i], tris[i + 1], tris[i + 2]);
    }
    return this.mesh(verts, fixed, { ...o, curve: o.along ? (_, v) => v.t : o.curve });
  }

  ring(R, r, o = {}) {
    const n = o.steps ?? 18;
    const arc = o.arc ?? 1;
    const pts = Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * TAU * arc; return [Math.sin(a) * R, 0, Math.cos(a) * R]; });
    return this.tube(pts, r, { smooth: false, steps: n, seg: 7, caps: arc < 1, ...o });
  }

  /** Curved sheet: f(u, v) -> [x, y, z], seen from both sides. Petals, leaves, cloth. */
  sheet(f, nu, nv, o = {}) {
    const verts = [];
    const e = 1e-3;
    const at = (u, v) => new Vector3(...f(u, v));
    [1, -1].forEach((side) => {
      for (let i = 0; i <= nu; i += 1) {
        for (let j = 0; j <= nv; j += 1) {
          const [u, v] = [i / nu, j / nv];
          const du = at(Math.min(1, u + e), v).sub(at(Math.max(0, u - e), v));
          const dv = at(u, Math.min(1, v + e)).sub(at(u, Math.max(0, v - e)));
          const n = du.cross(dv);
          if (n.lengthSq() < 1e-18) n.set(0, 1, 0);
          verts.push({ p: at(u, v).toArray(), n: n.normalize().multiplyScalar(side).toArray(), uv: [u, v], u, v, side });
        }
      }
    });
    const tris = [];
    const half = (nu + 1) * (nv + 1);
    for (let i = 0; i < nu; i += 1) {
      for (let j = 0; j < nv; j += 1) {
        const a = i * (nv + 1) + j;
        const [b, c, d] = [a + 1, a + nv + 1, a + nv + 2];
        tris.push(a, c, d, a, d, b, a + half, d + half, c + half, a + half, b + half, d + half);
      }
    }
    return this.mesh(verts, tris, { rough: 0.7, ...o, curve: o.curve ?? (o.c2 ? (_, v) => v.u : undefined) });
  }

  /** Petal or leaf from the origin along +z, length l, width w. cup lifts the edges, bend lifts (or drops) the tip. */
  petal(l, w, o = {}) {
    const { cup = 0.2, bend = 0.2, tip = 0.5, nu = 4, nv = 2 } = o;
    return this.sheet((u, v) => {
      const x = v * 2 - 1;
      const wide = Math.sin(Math.PI * Math.min(1, u ** tip * 0.94 + 0.06)) ** 0.8;
      return [x * w * 0.5 * wide, bend * l * u * u + cup * w * x * x * wide, u * l];
    }, nu, nv, o);
  }

  /** Flat outline [[x,y],...] pushed to depth d with softened look. */
  slab(outline, d, o = {}) {
    const n = outline.length;
    const cx = outline.reduce((s, q) => s + q[0], 0) / n;
    const cy = outline.reduce((s, q) => s + q[1], 0) / n;
    const w = Math.max(...outline.map((q) => Math.abs(q[0] - cx)), ...outline.map((q) => Math.abs(q[1] - cy))) * 2;
    const verts = [];
    const tris = [];
    const area = outline.reduce((s, q, i) => { const r = outline[(i + 1) % n]; return s + q[0] * r[1] - r[0] * q[1]; }, 0);
    const pts = area < 0 ? [...outline].reverse() : outline;
    const faces = ShapeUtils.triangulateShape(pts.map((q) => new Vector2(...q)), []);
    [1, -1].forEach((s) => {
      const base = verts.length;
      pts.forEach((q) => verts.push({ p: [q[0], q[1], (s * d) / 2], n: [0, 0, s], uv: [(q[0] - cx) / w + 0.5, (q[1] - cy) / w + 0.5] }));
      faces.forEach(([i, j, k]) => { if (s > 0) tris.push(base + i, base + j, base + k); else tris.push(base + i, base + k, base + j); });
    });
    pts.forEach((q, i) => {
      const r = pts[(i + 1) % n];
      const l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1;
      const nn = [(r[1] - q[1]) / l, -(r[0] - q[0]) / l, 0];
      const b = verts.length;
      verts.push({ p: [q[0], q[1], d / 2], n: nn }, { p: [q[0], q[1], -d / 2], n: nn }, { p: [r[0], r[1], -d / 2], n: nn }, { p: [r[0], r[1], d / 2], n: nn });
      tris.push(b, b + 1, b + 2, b, b + 2, b + 3);
    });
    return this.mesh(verts, tris, o);
  }

  wheel(R, w, o = {}) {
    return this.group({ at: o.at, rot: o.rot ?? [0, 0, 90] }, () => {
      this.ring(R - w * 0.36, w * 0.5, { c: o.tyre ?? '#23211f', rough: 0.9, steps: 18, seg: 7 });
      this.cyl(R * 0.62, w * 0.5, { at: [0, -w * 0.25, 0], c: o.c ?? '#c9b25a', rough: 0.45, metal: 0.3 });
      this.cyl(R * 0.2, w * 0.9, { at: [0, -w * 0.45, 0], c: '#8b8f92', rough: 0.35, metal: 0.8, seg: 8 });
    });
  }

  /** Bakes shade: how much of the sky each point sees, with the ground below it. */
  finish({ ground = true, rays = 40 } = {}) {
    let low = Infinity;
    const box = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < this.p.length; i += 3) {
      low = Math.min(low, this.p[i + 1]);
      box[0] = Math.min(box[0], this.p[i]); box[1] = Math.max(box[1], this.p[i]);
      box[2] = Math.min(box[2], this.p[i + 2]); box[3] = Math.max(box[3], this.p[i + 2]);
    }
    const [mx, mz] = [(box[0] + box[1]) / 2, (box[2] + box[3]) / 2];
    this.moved = [mx, low, mz];
    for (let i = 0; i < this.p.length; i += 3) { this.p[i] -= mx; this.p[i + 1] -= low; this.p[i + 2] -= mz; }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(Float32Array.from(this.p), 3));
    g.setIndex(this.index);
    g.computeBoundingBox();
    const size = g.boundingBox.getSize(new Vector3()).length();
    const bvh = new MeshBVH(g, { indirect: true });
    const dirs = Array.from({ length: rays }, (_, i) => { const y = 1 - ((i + 0.5) / rays) * 2; const r = Math.sqrt(1 - y * y); const a = i * 2.399963; return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r); });
    const o = new Vector3();
    const n = new Vector3();
    const reach = size * 0.55;
    for (let i = 0; i < this.p.length; i += 3) {
      n.fromArray(this.n, i);
      o.fromArray(this.p, i).addScaledVector(n, size * 0.004);
      let sum = 0;
      let open = 0;
      dirs.forEach((d) => {
        const w = d.dot(n);
        if (w <= 0.02) return;
        sum += w;
        const hit = bvh.raycastFirst(new Ray(o, d), DoubleSide);
        let light = hit ? Math.min(1, hit.distance / reach) ** 1.2 : 1;
        if (ground && d.y < 0) light = Math.min(light, 0.35 + 0.65 * Math.min(1, (o.y / -d.y) / reach));
        open += w * light;
      });
      const ao = 0.32 + 0.68 * (sum ? open / sum : 1);
      for (let k = 0; k < 3; k += 1) this.c[i + k] = Math.min(1, Math.max(0, this.c[i + k] * ao));
    }
    return this;
  }
}

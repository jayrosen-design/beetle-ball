// node props/check.mjs [files] - builds every prop and reports its size, triangle count and tiles.
import Prop from './kit.mjs';

const files = (process.argv[2] ?? 'small,garden,farm,climb,nest,lost,dig,relics,abyss,savanna,camp,park,rides').split(',');
const tiles = new Set();
let bad = 0;
await Promise.all(files.map(async (f) => {
  const all = (await import(`./${f}.mjs`)).default;
  const out = Object.entries(all).map(([id, [, build]]) => {
    try {
      const p = new Prop(id);
      build(p, 0);
      const q = new Prop(id);
      build(q, 0.4);
      if (q.p.length !== p.p.length) throw new Error('changes its points from moment to moment');
      p.finish({ rays: 8 });
      p.tile.forEach((t) => tiles.add(t));
      const hi = [0, 1, 2].map((k) => p.p.reduce((m, v, i) => (i % 3 === k ? Math.max(m, v) : m), 0));
      if ([...p.p, ...p.n, ...p.c].some((v) => !Number.isFinite(v))) throw new Error('not finite');
      let against = 0; // faces whose normals point the other way from their winding
      for (let i = 0; i < p.index.length; i += 3) {
        const [a, b, c] = p.index.slice(i, i + 3).map((k) => p.p.slice(k * 3, k * 3 + 3));
        const [u, v] = [b, c].map((q) => q.map((x, k) => x - a[k]));
        const f3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const n = [0, 1, 2].map((k) => p.n[p.index[i] * 3 + k] + p.n[p.index[i + 1] * 3 + k] + p.n[p.index[i + 2] * 3 + k]);
        const l = Math.hypot(...f3) * Math.hypot(...n);
        if (l > 0 && (f3[0] * n[0] + f3[1] * n[1] + f3[2] * n[2]) / l < -0.3) against += 1;
      }
      if (against > p.index.length / 3 * 0.02) throw new Error(`${against} faces wound against their normals`);
      return `${id} ${p.index.length / 3} ${hi.map((v, k) => (v * (k === 1 ? 1 : 2)).toPrecision(2)).join('x')}`;
    } catch (e) { bad += 1; return `!! ${id} ${e.message} ${e.stack.split('\n')[1].trim()}`; }
  });
  console.log(`${f} (${out.length}): ${out.join(' | ')}`);
}));
console.log([...tiles].sort().join(' '), bad ? `${bad} FAILED` : 'all built');
process.exit(bad ? 1 : 0);

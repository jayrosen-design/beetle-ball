// Reads GLB models (Floridamon's and our own), works out one clean loop of their "move" clip and writes plain arrays
// for convert.py: node dump.mjs <out folder> <file.glb>...
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import {
  Matrix4, Quaternion, Vector3,
} from 'three';

const FRAMES = 8;
const [, , out, ...files] = process.argv;
mkdirSync(out, { recursive: true });
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

function sampler(channel) {
  const s = channel.getSampler();
  const times = s.getInput().getArray();
  const n = s.getOutput().getElementSize();
  const at = (i) => s.getOutput().getElement(i, []);
  const rotation = channel.getTargetPath() === 'rotation';
  return (time) => {
    let i = 0;
    while (i < times.length - 2 && times[i + 1] <= time) i += 1;
    if (times.length === 1) return at(0);
    const f = Math.min(1, Math.max(0, (time - times[i]) / (times[i + 1] - times[i])));
    const a = at(i);
    const b = at(i + 1);
    if (rotation) return new Quaternion(...a).slerp(new Quaternion(...b), f).toArray();
    return Array.from({ length: n }, (_, k) => a[k] + (b[k] - a[k]) * f);
  };
}

function skinner(doc, clip) {
  const root = doc.getRoot();
  const node = root.listNodes().find((n) => n.getMesh());
  const skin = node.getSkin();
  const joints = skin.listJoints();
  const bind = joints.map((_, i) => new Matrix4().fromArray(skin.getInverseBindMatrices().getElement(i, [])));
  const parents = new Map();
  root.listNodes().forEach((n) => n.listChildren().forEach((c) => parents.set(c, n)));
  const tracks = new Map();
  clip?.listChannels().forEach((c) => {
    if (!tracks.has(c.getTargetNode())) tracks.set(c.getTargetNode(), {});
    tracks.get(c.getTargetNode())[c.getTargetPath()] = sampler(c);
  });
  const matrices = (time) => {
    const done = new Map();
    const world = (n) => {
      if (!done.has(n)) {
        const t = tracks.get(n) ?? {};
        const m = new Matrix4().compose(
          new Vector3(...(t.translation?.(time) ?? n.getTranslation())),
          new Quaternion(...(t.rotation?.(time) ?? n.getRotation())),
          new Vector3(...(t.scale?.(time) ?? n.getScale())),
        );
        const up = parents.get(n);
        done.set(n, up ? world(up).clone().multiply(m) : m);
      }
      return done.get(n);
    };
    return joints.map((j, i) => world(j).clone().multiply(bind[i]));
  };
  return { node, matrices };
}

function pose(prims, mats, step = 1) {
  const total = prims.reduce((n, p) => n + Math.ceil(p.position.length / 3 / step), 0);
  const result = new Float32Array(total * 3);
  let o = 0;
  prims.forEach(({ position, joints, weights }) => {
    for (let v = 0; v < position.length / 3; v += step) {
      const x = position[v * 3];
      const y = position[v * 3 + 1];
      const z = position[v * 3 + 2];
      for (let k = 0; k < 4; k += 1) {
        const w = weights[v * 4 + k];
        if (w > 0) {
          const e = mats[joints[v * 4 + k]].elements;
          result[o] += w * (e[0] * x + e[4] * y + e[8] * z + e[12]);
          result[o + 1] += w * (e[1] * x + e[5] * y + e[9] * z + e[13]);
          result[o + 2] += w * (e[2] * x + e[6] * y + e[10] * z + e[14]);
        }
      }
      o += 3;
    }
  });
  return result;
}

const gap = (a, b) => {
  let d = 0;
  for (let i = 0; i < a.length; i += 1) d += (a[i] - b[i]) ** 2;
  return Math.sqrt(d / a.length);
};

/** Start and length in seconds of one beat of the clip (one wing beat, one step cycle). */
function oneBeat(prims, matrices, length) {
  const N = Math.min(180, Math.max(48, Math.round(length * 60)));
  const step = Math.max(1, Math.round(prims[0].position.length / 3 / 400));
  const poses = Array.from({ length: N }, (_, i) => pose(prims, matrices((i / N) * length), step));
  const mean = Array.from({ length: Math.floor(N / 2) + 1 }, (_, lag) => {
    let d = 0;
    for (let i = 0; i < N; i += 3) d += gap(poses[i], poses[(i + lag) % N]);
    return d;
  });
  const top = Math.max(...mean);
  let lag = N;
  for (let i = 4; i < mean.length - 1; i += 1) {
    if (mean[i] < 0.38 * top && mean[i] <= mean[i - 1] && mean[i] <= mean[i + 1]) { lag = i; break; }
  }
  let best = 0;
  let least = Infinity;
  if (lag === N) { // flap, flap, glide: take the shortest stretch that shows nearly the whole movement and closes well
    const top2 = Math.max(...poses.map((p) => gap(p, poses[0])));
    for (let l = 5; l < N / 3; l += 1) {
      for (let i = 0; i < N; i += 2) {
        const d = gap(poses[i], poses[(i + l) % N]) / top2 + (l / N) * 0.15;
        if (d < Math.min(least, 0.16)) {
          let reach = 0;
          for (let k = 0; k < l; k += 1) reach = Math.max(reach, gap(poses[i], poses[(i + k) % N]));
          if (reach > 0.6 * top2) { least = d; best = i; lag = l; }
        }
      }
    }
    if (lag < N) return [(best / N) * length, (lag / N) * length];
  }
  for (let i = 0; i < N; i += 1) {
    const d = gap(poses[i], poses[(i + lag) % N]);
    if (d < least) { least = d; best = i; }
  }
  return [(best / N) * length, (lag / N) * length];
}

for (let f = 0; f < files.length; f += 1) {
  const id = path.basename(files[f], '.glb');
  // eslint-disable-next-line no-await-in-loop
  const doc = await io.read(files[f]);
  const clips = doc.getRoot().listAnimations();
  const clip = clips.find((c) => c.getName() === 'move') ?? clips[0];
  const { node, matrices } = skinner(doc, clip);
  const prims = node.getMesh().listPrimitives().filter((p) => p.getMaterial().getBaseColorFactor()[3] > 0.2).map((p) => {
    const take = (name, n) => {
      const a = p.getAttribute(name);
      const r = new Float32Array(a.getCount() * n);
      const el = [];
      for (let i = 0; i < a.getCount(); i += 1) { a.getElement(i, el); for (let k = 0; k < n; k += 1) r[i * n + k] = el[k]; }
      return r;
    };
    return {
      position: take('POSITION', 3),
      uv: take('TEXCOORD_0', 2),
      joints: take('JOINTS_0', 4),
      weights: take('WEIGHTS_0', 4),
      index: Array.from(p.getIndices().getArray()),
      material: p.getMaterial(),
    };
  });
  const length = Math.max(...clip.listChannels().map((c) => c.getSampler().getInput().getMax([])[0]));
  const [start, beat] = oneBeat(prims, matrices, length);
  const poses = [];
  for (let i = 0; i < FRAMES; i += 1) poses.push(pose(prims, matrices((start + (i / FRAMES) * beat) % length)));
  const count = prims.reduce((n, p) => n + p.position.length / 3, 0);
  const uv = new Float32Array(count * 2);
  const index = [];
  let base = 0;
  const wings = []; // see-through parts: vertex ranges
  prims.forEach((p) => {
    uv.set(p.uv, base * 2);
    p.index.forEach((i) => index.push(i + base));
    if (p.material.getAlphaMode() === 'BLEND') wings.push([base, base + p.position.length / 3]);
    base += p.position.length / 3;
  });
  const material = prims[0].material;
  writeFileSync(path.join(out, `${id}.bin`), Buffer.concat([
    ...poses.map((p) => Buffer.from(p.buffer)), Buffer.from(uv.buffer), Buffer.from(Uint32Array.from(index).buffer)]));
  writeFileSync(path.join(out, `${id}.json`), JSON.stringify({
    id, vertices: count, indices: index.length, frames: FRAMES, beat: +beat.toFixed(3), wings,
  }));
  // eslint-disable-next-line no-await-in-loop
  await sharp(material.getBaseColorTexture().getImage()).removeAlpha().png().toFile(path.join(out, `${id}_rgb.png`));
  const orm = material.getOcclusionTexture() ?? material.getMetallicRoughnessTexture();
  // eslint-disable-next-line no-await-in-loop
  if (orm) await sharp(orm.getImage()).removeAlpha().png().toFile(path.join(out, `${id}_orm.png`));
  console.log(id, count, index.length / 3, `beat ${beat.toFixed(2)} of ${length.toFixed(2)} s`, prims.length);
}

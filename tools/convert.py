"""Makes game versions of the dumped animals: few triangles, a small re-baked texture and eight frames of movement.
Usage: convert.py <raw folder> <out folder> [name ...]"""
import json
import sys
from multiprocessing import Pool
from pathlib import Path

import fast_simplification
import numpy as np
import xatlas
from numba import njit
from PIL import Image
from scipy.ndimage import distance_transform_edt
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

RAW, OUT = Path(sys.argv[1]), Path(sys.argv[2])
LIST = json.loads((Path(__file__).parent / 'animals.json').read_text())


def normals(V, F):
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    N = np.zeros_like(V)
    for i in range(3):
        np.add.at(N, F[:, i], n)
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-20)


@njit(cache=True)
def raster(uv, size):
    """Triangle number and barycentric weights of every texel."""
    owner = np.full((size, size), -1, np.int32)
    bary = np.zeros((size, size, 3), np.float32)
    for t in range(len(uv)):
        (ax, ay), (bx, by), (cx, cy) = uv[t]
        area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
        if abs(area) < 1e-12:
            continue
        x0, x1 = max(0, int(min(ax, bx, cx) - 1)), min(size - 1, int(max(ax, bx, cx) + 1))
        y0, y1 = max(0, int(min(ay, by, cy) - 1)), min(size - 1, int(max(ay, by, cy) + 1))
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                px, py = x + .5, y + .5
                w0 = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / area
                w1 = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / area
                w2 = 1 - w0 - w1
                if min(w0, w1, w2) > -.35 and (owner[y, x] < 0 or min(w0, w1, w2) > bary[y, x].min()):
                    owner[y, x] = t
                    bary[y, x] = (w0, w1, w2)
    return owner, bary


def sample(img, uv):
    h, w = img.shape[:2]
    x, y = (uv[:, 0] % 1) * w - .5, (uv[:, 1] % 1) * h - .5
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = (x - x0)[:, None], (y - y0)[:, None]
    p = lambda i, j: img[np.clip(j, 0, h - 1), np.clip(i, 0, w - 1)]  # noqa: E731
    return (p(x0, y0) * (1 - fx) + p(x0 + 1, y0) * fx) * (1 - fy) + (p(x0, y0 + 1) * (1 - fx) + p(x0 + 1, y0 + 1) * fx) * fy


def convert(src):
    cfg, info = LIST[src], json.loads((RAW / f'{src}.json').read_text())
    n, frames = info['vertices'], info['frames']
    data = (RAW / f'{src}.bin').read_bytes()
    poses = np.frombuffer(data, np.float32, n * 3 * frames).reshape(frames, n, 3).astype(np.float64)
    uv = np.frombuffer(data, np.float32, n * 2, n * 12 * frames).reshape(n, 2)
    F = np.frombuffer(data, np.uint32, info['indices'], n * 12 * frames + n * 8).reshape(-1, 3).astype(np.int64)
    if info['wings']:
        info['beat'] = .16
        still = poses[0].copy()
        ext0 = np.ptp(still[:, 0])
        poses = np.repeat(still[None], frames, 0)
        for a, b in info['wings']:  # a wing beat for wings that the original shows as a blur
            for f in range(frames):
                poses[f, a:b, 1] += np.abs(still[a:b, 0] - still[:, 0].mean()) * .55 * np.sin(2 * np.pi * f / frames) + ext0 * .002
    if cfg.get('move') == 'hop':  # the game itself moves them through the air
        poses -= poses.mean(1, keepdims=True) - poses[:1].mean(1, keepdims=True)
    # rest shape: the pose closest to the mean, so that no single extreme frame is simplified
    rest = int(np.argmin([np.abs(p - poses.mean(0)).mean() for p in poses]))
    V = poses[rest]
    size = np.ptp(V, axis=0).max()
    # weld and simplify
    _, first, inverse = np.unique(np.round(V / size * 2e5).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    inverse = inverse.reshape(-1)
    WV, WF = V[first], inverse[F]
    WF = WF[(WF[:, 0] != WF[:, 1]) & (WF[:, 1] != WF[:, 2]) & (WF[:, 0] != WF[:, 2])]
    WN = normals(WV, WF)
    keep_f = np.ones(len(WF), bool)
    if cfg['tris'] < len(WF):  # leave out loose hairs and scales, smallest first, when there are too many separate pieces
        _, part = connected_components(coo_matrix((np.ones(len(WF) * 2), (np.r_[WF[:, 0], WF[:, 1]], np.r_[WF[:, 1], WF[:, 2]])), shape=(len(WV), len(WV))), directed=False)
        fp = part[WF[:, 0]]
        area = np.bincount(fp, np.linalg.norm(np.cross(WV[WF[:, 1]] - WV[WF[:, 0]], WV[WF[:, 2]] - WV[WF[:, 0]]), axis=1))
        real = np.nonzero(np.bincount(fp, minlength=len(area)))[0]
        order = real[np.argsort(-area[real])]
        room = cfg['tris'] // 14
        if len(order) > room:
            ok = np.zeros(len(area), bool)
            ok[order[:room]] = True
            keep_f = ok[fp]
    WF = WF[keep_f]
    WN = normals(WV, WF)
    on = np.unique(WF)
    renum = np.zeros(len(WV), np.int64)
    renum[on] = np.arange(len(on))
    WV, WN, first, WF = WV[on], WN[on], first[on], renum[WF]
    SV, SF = fast_simplification.simplify(WV.astype(np.float32) / np.float32(size), WF.astype(np.int32), target_count=min(cfg['tris'], len(WF)), agg=4)
    SV, SF = SV.astype(np.float64) * size, SF.astype(np.int64)
    used, SF = np.unique(SF, return_inverse=True)
    SV, SF = SV[used], SF.reshape(-1, 3)
    SN = normals(SV, SF)
    # movement and smooth normals from the nearest original vertices that face the same way
    lam = .06
    tree = cKDTree(np.concatenate([WV / size, WN * lam], 1))
    d, near = tree.query(np.concatenate([SV / size, SN * lam], 1), k=4)
    w = 1 / (d + 1e-5)
    w /= w.sum(1, keepdims=True)
    delta = np.stack([((poses[f][first] - WV)[near] * w[..., None]).sum(1) for f in range(frames)])
    FN = (WN[near] * w[..., None]).sum(1)
    FN /= np.linalg.norm(FN, axis=1, keepdims=True) + 1e-9
    # new texture
    vm, idx, nuv = xatlas.parametrize((SV / size).astype(np.float32), SF.astype(np.uint32), SN.astype(np.float32))
    tex = cfg['tex']
    pad = 1.5 / tex
    nuv = pad + nuv * (1 - 2 * pad)
    big = tex * 2
    owner, bary = raster((nuv[idx] * big).astype(np.float64), big)
    ys, xs = np.nonzero(owner >= 0)
    tri = idx[owner[ys, xs]]
    b = np.clip(bary[ys, xs], 0, 1)
    b /= b.sum(1, keepdims=True)
    P = (SV[vm][tri] * b[..., None]).sum(1)
    N = (FN[vm][tri] * b[..., None]).sum(1)
    N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    rng = np.random.default_rng(1)
    A, B, C = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    cr = np.cross(B - A, C - A)
    ar = np.linalg.norm(cr, axis=1)
    keep = np.nonzero(ar > 0)[0]
    pr = np.sqrt(ar[keep]) + ar[keep] / ar[keep].mean() * np.sqrt(ar[keep]).mean()
    pick = rng.choice(keep, 160000, p=pr / pr.sum())
    r1, r2 = np.sqrt(rng.random(len(pick)))[:, None], rng.random(len(pick))[:, None]
    bb = np.concatenate([1 - r1, r1 * (1 - r2), r1 * r2], 1)
    SP = (V[F[pick]] * bb[..., None]).sum(1)
    SPN = cr[pick] / ar[pick][:, None]
    suv = (uv[F[pick]] * bb[..., None]).sum(1)
    rgb = sample(np.asarray(Image.open(RAW / f'{src}_rgb.png').convert('RGB'), np.float32) / 255, suv)
    orm = RAW / f'{src}_orm.png'
    rough = .75
    if orm.exists():
        o = sample(np.asarray(Image.open(orm).convert('RGB'), np.float32) / 255, suv)
        rgb = rgb * (.45 + .55 * o[:, :1])
        rough = float(np.mean(o[:, 1]))
    see = np.zeros(n, bool)
    for a, e in info['wings']:
        see[a:e] = True
    clear = see[F[pick][:, 0]]
    rgb[clear] = rgb[clear] * .45 + np.array([.80, .86, .90]) * .55
    q = cKDTree(np.concatenate([SP / size, SPN * lam], 1))
    dd, ii = q.query(np.concatenate([P / size, N * lam], 1), k=3)
    ww = 1 / (dd + 1e-4)
    col = (rgb[ii] * (ww / ww.sum(1, keepdims=True))[..., None]).sum(1)
    img = np.zeros((big, big, 3), np.float32)
    img[ys, xs] = col
    hole = owner < 0
    jy, jx = distance_transform_edt(hole, return_distances=False, return_indices=True)
    img = img[jy, jx]
    Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).resize((tex, tex), Image.LANCZOS).save(OUT / f'{cfg["id"]}.png')
    # game size, standing on y = 0, centred
    lo, hi = poses.reshape(-1, 3).min(0), poses.reshape(-1, 3).max(0)
    k = cfg['size'] / size
    fly = cfg.get('move') == 'fly'
    centre = np.array([(V[:, 0].min() + V[:, 0].max()) / 2, (lo[1] + hi[1]) / 2 if fly else max(lo[1], V[:, 1].min() - .02 * size), (V[:, 2].min() + V[:, 2].max()) / 2])
    X = (SV[vm] - centre) * k
    D = delta[:, vm] * k
    amp = float(np.abs(D).max())
    np.concatenate([X.ravel(), FN[vm].ravel(), nuv.ravel()]).astype(np.float32).tofile(OUT / f'{cfg["id"]}.f32')
    idx.astype(np.uint32).tofile(OUT / f'{cfg["id"]}.u32')
    np.round(D / max(amp, 1e-9) * 127).astype(np.int8).tofile(OUT / f'{cfg["id"]}.i8')
    (OUT / f'{cfg["id"]}.json').write_text(json.dumps(dict(
        id=cfg['id'], source=src, vertices=len(vm), triangles=len(idx), frames=frames, amp=amp, beat=info['beat'], rough=round(rough, 2), tex=tex)))
    return f'{cfg["id"]:16s} {len(idx):5d} tris {len(vm):5d} verts, moves {amp / cfg["size"]:.2f} of its size, beat {info["beat"]} s'


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    names = sys.argv[3:] or list(LIST)
    with Pool(4) as pool:
        for line in pool.imap_unordered(convert, names):
            print(line, flush=True)

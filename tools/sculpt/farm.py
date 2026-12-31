"""Farm animals that Floridamon doesn't have. Usage: farm.py <cow|calf|pig|piglet|sheep|lamb|goat|dog|cat|hen|rooster|chick> [draft]
Four-legged ones share one rig and walk; each species brings its own proportions, paint and extras."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from kit import *  # noqa: E402,F403

SIN = lambda x: np.sin(2 * np.pi * x)  # noqa: E731


def fur(c, a_, b_, scale=60, amount=.16):
    st = streaks(c.P, [0, -.5, -1], scale, 8)
    col = mix(a_, b_, noise(c.P, scale / 12, 3))
    c.height = st * 1.2 / scale * .06
    return col * (1 - amount / 2 + amount * st)[:, None]


def quad(name, trunk, neck, head, fore, hind, leg_w, paint, ears, tail, extras=None, eye=None, tris=5000, res=230, displace=None, k=.06,
         stride=24, seconds=1.1, muzzle=None, nod=5, power=2.1, also=None):
    """trunk, neck, head: Loft rows. fore, hind: (x, top y, joint y, z) with feet at y=0. leg_w: (top, joint, foot) half widths.
    ears: numbers, or a function that makes them. also(t, p): more movement for both clips."""
    a = Animal(name, tex=1024)
    a.bone('body', 'root', (0, trunk[len(trunk) // 2][1], 0))
    a.bone('neck', 'body', neck[0][:3])
    a.bone('head', 'neck', neck[-1][:3])
    s = a.solid('body', None, tris=tris, res=res)
    s.add(Loft(trunk, power=power), bone='body', k=k, tag='body')
    s.add(Loft(neck), bone=['body', 'neck', 'head'], k=k * 1.3, tag='neck')
    s.add(Loft(head, power=2.3), bone='head', k=k * .5, tag='head')
    if muzzle:
        s.add(Ellipsoid(*muzzle), bone='head', k=k * .4, tag='muzzle')
    legs = []
    w0, w1, w2 = leg_w
    for q, L in both():
        for kind, (x, top, joint, z) in (('fore', fore), ('hind', hind)):
            back = -w1 * 1.1 if kind == 'hind' else w1 * .1
            b0 = a.bone(f'{kind}{L}0', 'body', (q * x, top, z))
            b1 = a.bone(f'{kind}{L}1', b0, (q * x, joint, z + back))
            legs.append((b0, b1, kind, q))
            wide = 1.75 if kind == 'hind' else 1.35
            s.add(Loft([[q * x * .85, top, z, w0, w0 * wide], [q * x, (top + joint) / 2, z + back * .4, w0 * .72, w0 * .95], [q * x, joint, z + back, w1, w1 * 1.15]], up=(0, 0, 1), n=48), bone=b0, k=k, tag='leg')
            s.add(Loft([[q * x, joint, z + back, w1, w1 * 1.1], [q * x, joint * .5, z + back * .4, w1 * .74, w1 * .84], [q * x, joint * .16, z, w2 * .92, w2 * .95]], up=(0, 0, 1), n=40), bone=b1, k=k * .25, tag='leg')
            s.add(Loft([[q * x, joint * .17, z, w2, w2 * 1.02], [q * x, joint * .02, z + w2 * .25, w2 * 1.12, w2 * 1.3], [q * x, -joint * .05, z + w2 * .3, w2 * 1.12, w2 * 1.32]], up=(0, 0, 1), n=30, power=2.4), bone=b1, k=k * .06, tag='hoof')
    if extras:
        extras(a, s)
    s.cut(Box((0, -.05 * trunk[0][1] * 2, 0), (2, .05 * trunk[0][1] * 2, 3)), k=.002)
    if displace:
        s.displace(displace)
    s.paint = paint
    if eye:
        (x, y, z), r, iris = eye
        for q, L in both():
            p, _ = s.snap((q * x, y, z), -r * .25)
            a.eye(p, r, (q * .86, .12, .5), iris=iris, pupil='round', pupil_size=.72, rim='#17100c')
    if callable(ears):
        ears(a)
    for q, L in both() if not callable(ears) else ():
        (ex, ey, ez), elen, ewid, droop, epaint = ears
        b = a.bone(f'ear{L}', 'head', (q * ex, ey, ez))
        u, v = np.linspace(0, 1, 8), np.linspace(-1, 1, 6)
        w = np.interp(u, [0, .25, .6, .88, 1], [.45, 1, .9, .45, .05])[:, None] * ewid
        out, up = np.cos(np.radians(droop)), np.sin(np.radians(droop))
        P = np.stack([q * (ex + elen * u[:, None] * out + 0 * v), ey + elen * u[:, None] * up - .0 * v + w * v * (.35 + .65 * abs(up)) * (1 - abs(up)), ez + w * v * (.4 + .6 * abs(up)) + (1 - v ** 2) * -ewid * .35], -1)
        a.sheet(f'ear{L}', P, b, epaint, face=(0, 0, 1), thickness=ewid * .18)
    trows, tpaint = tail
    tb = a.chain('tail', 'body', [r[:3] for r in trows[:2]])
    a.tube('tail', trows, tb, tpaint, sides=7, segments=14)

    def idle(t, p):
        p.rot('neck', x=nod * SIN(t) * .5, y=6 * SIN(t))
        p.rot('head', x=nod * SIN(2 * t), y=7 * SIN(t + .1))
        p.rot('tail0', z=14 * SIN(2 * t))
        for q, L in both():
            p.rot(f'ear{L}', y=q * 8 * SIN(3 * t + q))
        if also:
            also(t, p)

    def move(t, p):
        p.move('body', y=.012 * trunk[0][1] * SIN(2 * t))
        p.rot('body', z=1.6 * SIN(t), y=1.6 * SIN(t + .25))
        p.rot('neck', x=nod * SIN(2 * t + .2))
        p.rot('head', x=-nod * .5 * SIN(2 * t + .2))
        p.rot('tail0', z=16 * SIN(t))
        for b0, b1, kind, q in legs:
            ph = t + {('hind', 1): 0, ('fore', 1): .25, ('hind', -1): .5, ('fore', -1): .75}[(kind, q)]
            p.rot(b0, x=-stride * SIN(ph))
            p.rot(b1, x=(stride * 1.5) * max(0, np.cos(2 * np.pi * ph)) ** 1.2 * (1 if kind == 'hind' else 1.1))
        if also:
            also(t, p)
    a.animate(idle, seconds=4, fps=10)
    a.clip('move', move, seconds=seconds, fps=20, speed=.5)
    a.save()


def plain(col, col2=None, rough=.6):
    def f(c):
        c.rgb = mix(col, col2 or col, noise(c.P, 40, 3))
        c.rough[:] = rough
    return f


def ear_two(outer, inner):
    def f(c):
        c.rgb = np.where((c.side > 0)[:, None], mix(inner, outer, smoothstep(.5, .95, np.abs(c.v * 2 - 1))), mix(outer, outer, 0 * c.u))
        c.rough[:] = .8
    return f


def cow_like(name, k, black, white, patch, horns=True, udder=True):
    def S(*r):
        return [[v * k for v in row] for row in r]

    def paint(c):
        P = c.P / k
        n = noise(P + patch, 2.3, 2)
        col = mix(fur(c, white, '#e9e1d3', 70 / k), fur(c, black, '#2b211d' if black == '#1c1715' else '#b0713d', 70 / k), smoothstep(.505, .525, n))
        head = c.tag('head', .05 * k)
        blaze = smoothstep(.055, .035, np.abs(c.x / k) - .02 * SIN(P[:, 1] * 3)) * smoothstep(1.02, 1.12, P[:, 1])
        col = mix(col, mix(black, white, blaze)[:] if blaze.ndim == 1 else col, head * smoothstep(.95, 1.05, P[:, 1]))
        nose = c.tag('muzzle', .02 * k)
        col = mix(col, mix('#e9a79c', '#d98c84', noise(P, 20, 2)), nose)
        col = mix(col, white, c.tag('leg', .02 * k) * smoothstep(.45, .30, P[:, 1]))
        if udder:
            col = mix(col, '#eeb0a6', c.tag('udder', .02 * k))
        col = mix(col, '#3a2f2a', c.tag('hoof', .004 * k))
        col = mix(col, '#2a1512', np.maximum(c.tag('nostril', .008 * k), c.tag('mouth', .006 * k)) * .85)
        c.rgb = mix(col, '#100a08', smoothstep(.4, .1, c.ao) * .4)
        c.rough = .82 - .35 * nose

    def extras(a, s):
        for q in (1, -1):
            s.add(Ellipsoid(np.array([q * .20, 1.02, -.62]) * k, np.array([.12, .22, .20]) * k), bone='body', k=.09 * k, tag='body')
            s.add(Ellipsoid(np.array([q * .19, .98, .42]) * k, np.array([.12, .24, .18]) * k), bone='body', k=.09 * k, tag='body')
            s.cut(Ellipsoid(np.array([q * .062, .985, 1.448]) * k, np.array([.020, .022, .022]) * k), k=.012 * k, tag='nostril')
            if horns:
                a.tube(f'horn{q}', S([q * .10, 1.40, 1.02, .026], [q * .17, 1.45, 1.03, .022], [q * .20, 1.53, 1.05, .008]), 'head', plain('#e6d6b4', '#a88f68', .4), sides=7)
        s.cut(Loft(S([-.09, .905, 1.40, .03, .006, .006], [0, .895, 1.44, .03, .006, .006], [.09, .905, 1.40, .03, .006, .006]), n=30), k=.004 * k, tag='mouth')
        if udder:
            s.add(Ellipsoid(np.array([0, .66, -.42]) * k, np.array([.13, .12, .16]) * k), bone='body', k=.05 * k, tag='udder')
            for q in (1, -1):
                for z in (-.36, -.48):
                    s.add(Cone(np.array([q * .06, .60, z]) * k, np.array([q * .065, .52, z]) * k, .022 * k, .014 * k), bone='body', k=.02 * k, tag='udder')

    quad(name, S([0, 1.06, .72, .16, .20, .24], [0, 1.08, .50, .25, .27, .36], [0, 1.05, .10, .33, .29, .42], [0, 1.05, -.30, .34, .30, .42], [0, 1.08, -.66, .27, .27, .32], [0, 1.08, -.86, .14, .18, .20]),
         S([0, 1.14, .60, .17, .22, .28], [0, 1.20, .82, .13, .17, .20], [0, 1.27, 1.00, .12, .13, .15]),
         S([0, 1.34, 1.00, .115, .10, .12], [0, 1.27, 1.12, .125, .10, .14], [0, 1.13, 1.27, .095, .08, .11], [0, 1.02, 1.37, .085, .07, .08]),
         (.19 * k, .86 * k, .46 * k, .50 * k), (.19 * k, .92 * k, .52 * k, -.66 * k), (.10 * k, .062 * k, .060 * k), paint,
         ((.12 * k, 1.34 * k, 1.02 * k), .20 * k, .062 * k, -8, ear_two(black, '#d9a093')),
         (S([0, 1.24, -.92, .030], [0, 1.02, -1.02, .022], [0, .70, -1.03, .018], [0, .56, -1.03, .050], [0, .42, -1.03, .012]), lambda c: setattr(c, 'rgb', mix(white, black, smoothstep(.62, .72, c.u)))),
         extras, ((.118 * k, 1.245 * k, 1.155 * k), .030 * k, '#3b2413'), k=.07 * k, muzzle=(np.array([0, .965, 1.40]) * k, np.array([.105, .082, .075]) * k))


def pig_like(name, k, base, dark):
    def S(*r):
        return [[v * k for v in row] for row in r]

    def paint(c):
        P = c.P / k
        col = fur(c, base, dark, 90 / k, .10)
        col = mix(col, '#f7cdc2', smoothstep(.0, -.8, c.N[:, 1]) * .5)
        col = mix(col, '#e58f8b', c.tag('muzzle', .012 * k) * .8)
        mud = smoothstep(.50, .62, noise(P, 5, 3)) * smoothstep(.34, .14, P[:, 1])
        col = mix(col, '#7a5638', mud * .8)
        col = mix(col, '#6b4a40', c.tag('hoof', .004 * k))
        col = mix(col, '#7a2f30', c.tag('nostril', .006 * k))
        col = mix(col, '#8f4243', c.tag('mouth', .005 * k) * .8)
        c.rgb = mix(col, '#5a2a24', smoothstep(.4, .1, c.ao) * .4)
        c.rough = .60 - .2 * c.tag('muzzle', .01 * k)

    def extras(a, s):
        for q in (1, -1):
            s.add(Ellipsoid(np.array([q * .13, .52, -.40]) * k, np.array([.12, .19, .17]) * k), bone='body', k=.08 * k, tag='body')
            s.cut(Ellipsoid(np.array([q * .026, .505, .885]) * k, np.array([.013, .020, .02]) * k), k=.006 * k, tag='nostril')
            s.add(Ellipsoid(np.array([q * .10, .50, .60]) * k, np.array([.075, .09, .11]) * k), bone='head', k=.06 * k, tag='head')
        s.cut(Loft(S([-.085, .455, .72, .02, .005, .005], [-.05, .420, .80, .02, .005, .005], [.05, .420, .80, .02, .005, .005], [.085, .455, .72, .02, .005, .005]), n=40), k=.004 * k, tag='mouth')

    th = np.linspace(0, 2 * np.pi * 1.4, 12)
    curl = [[.045 * np.sin(x), .66 + .045 * np.cos(x) - .045, -.62 - .010 * i, .016 - .0008 * i] for i, x in enumerate(th)]
    quad(name, S([0, .55, .42, .18, .20, .21], [0, .56, .18, .24, .24, .26], [0, .55, -.12, .26, .25, .28], [0, .56, -.38, .23, .22, .23], [0, .56, -.56, .13, .15, .16]),
         S([0, .57, .36, .19, .20, .22], [0, .59, .48, .17, .17, .18], [0, .60, .56, .15, .15, .15]),
         S([0, .62, .52, .145, .13, .15], [0, .60, .64, .125, .10, .13], [0, .54, .75, .078, .066, .085], [0, .515, .84, .066, .058, .062]),
         (.13 * k, .44 * k, .24 * k, .26 * k), (.13 * k, .48 * k, .26 * k, -.40 * k), (.078 * k, .050 * k, .044 * k), paint,
         ((.075 * k, .715 * k, .60 * k), .15 * k, .065 * k, 38, ear_two(base, '#f0a29c')), (S(*curl), plain(base, dark, .6)), extras,
         ((.088 * k, .625 * k, .68 * k), .019 * k, '#3d6b9e'), k=.06 * k, muzzle=(np.array([0, .512, .862]) * k, np.array([.064, .056, .020]) * k), nod=4, seconds=.8)


def sheep_like(name, k, wool, face):
    def S(*r):
        return [[v * k for v in row] for row in r]

    def woolly(P):
        P = P / k
        body = smoothstep(.36, .44, P[:, 1]) * smoothstep(.62, .52, P[:, 2] - .25 * (P[:, 1] - .8)) 
        f1, _, _ = voronoi(P, 11, .9)
        return body * (.030 * (1 - f1 * 1.5)) * k

    def paint(c):
        P = c.P / k
        f1, e, cid = voronoi(P, 11, .9)
        w = np.clip(np.maximum(c.tag('body', .16 * k), c.tag('neck', .14 * k) * smoothstep(.64, .54, P[:, 2])) * 2, 0, 1)
        w = w * (1 - c.tag('head', .02 * k) * smoothstep(.55, .62, P[:, 2])) * (1 - c.tag('leg', .01 * k) * smoothstep(.40, .34, P[:, 1]))
        w = np.maximum(w, c.tag('cap', .02 * k))
        col = mix(fur(c, face, face, 80 / k), mix(wool, '#cfc2a6', smoothstep(.35, .75, f1)) * (.92 + .12 * cid)[:, None], w)
        col = mix(col, '#2a2320', c.tag('hoof', .004 * k))
        col = mix(col, '#0c0808', c.tag('nostril', .006 * k) * .8)
        c.rgb = mix(col, '#4a3d2c', smoothstep(.45, .1, c.ao) * .4)
        c.rough[:] = .92

    def extras(a, s):
        s.add(Ellipsoid(np.array([0, .985, .615]) * k, np.array([.075, .055, .075]) * k), bone='head', k=.02 * k, tag='cap')
        for q in (1, -1):
            s.cut(Ellipsoid(np.array([q * .022, .755, .875]) * k, np.array([.008, .012, .012]) * k), k=.005 * k, tag='nostril')

    quad(name, S([0, .70, .42, .18, .19, .20], [0, .70, .22, .25, .23, .26], [0, .70, -.08, .28, .25, .28], [0, .70, -.36, .25, .24, .26], [0, .69, -.54, .14, .16, .17]),
         S([0, .76, .34, .16, .17, .19], [0, .84, .48, .12, .12, .13], [0, .90, .58, .085, .08, .09]),
         S([0, .93, .58, .070, .065, .08], [0, .905, .68, .074, .060, .085], [0, .83, .79, .054, .046, .064], [0, .775, .86, .042, .036, .042]),
         (.13 * k, .56 * k, .30 * k, .26 * k), (.13 * k, .58 * k, .32 * k, -.36 * k), (.070 * k, .036 * k, .036 * k), paint,
         ((.066 * k, .925 * k, .63 * k), .14 * k, .040 * k, -12, ear_two(face, '#a98d84')), (S([0, .72, -.62, .05], [0, .60, -.68, .045], [0, .48, -.68, .02]), plain(wool, '#d8ccb0', .9)), extras,
         ((.070 * k, .895 * k, .715 * k), .018 * k, '#8a6a2a'), k=.05 * k, displace=woolly, nod=4, seconds=.9)


def goat(name='goat'):
    def paint(c):
        col = fur(c, '#f1e9da', '#e2d3b8', 90)
        col = mix(col, fur(c, '#a2683a', '#7d4a26', 90), smoothstep(.47, .53, noise(c.P + [3, 1, 2], 2.6, 2) + .35 * smoothstep(.35, .0, np.abs(c.z - .45))))
        col = mix(col, '#f4eadb', smoothstep(.025, .012, np.abs(c.x)) * c.tag('head', .02))
        col = mix(col, '#d79a8f', c.tag('muzzle', .008) * .7)
        col = mix(col, '#2f2622', c.tag('hoof', .004))
        c.rgb = mix(col, '#21140c', smoothstep(.4, .1, c.ao) * .4)
        c.rough[:] = .85

    def extras(a, s):
        for q in (1, -1):
            a.tube(f'horn{q}', [[q * .035, 1.02, .54, .020], [q * .050, 1.13, .50, .017], [q * .068, 1.20, .41, .012], [q * .078, 1.22, .33, .004]], 'head', plain('#8d7a62', '#54453a', .5), sides=7)
        a.tube('beard', [[0, .755, .755, .022], [0, .70, .762, .018], [0, .64, .755, .004]], 'head', plain('#efe5d2', '#d5c4a5', .9), sides=6)

    quad(name, [[0, .70, .38, .13, .16, .18], [0, .70, .18, .17, .18, .24], [0, .69, -.10, .19, .18, .26], [0, .71, -.34, .16, .17, .20], [0, .71, -.48, .09, .11, .12]],
         [[0, .76, .30, .10, .14, .17], [0, .86, .42, .075, .09, .11], [0, .95, .50, .062, .07, .08]],
         [[0, .985, .50, .058, .055, .07], [0, .955, .60, .062, .050, .075], [0, .87, .70, .044, .038, .055], [0, .815, .765, .034, .030, .036]],
         (.10, .56, .32, .24), (.10, .58, .35, -.34), (.058, .031, .031), paint, ((.056, .975, .54), .15, .038, 6, ear_two('#8d5730', '#d8a493')),
         ([[0, .80, -.50, .022], [0, .88, -.57, .024], [0, .91, -.62, .008]], plain('#f1e9da', '#cbb592', .9)), extras, ((.058, .945, .615), .017, '#d8a531'), k=.05,
         muzzle=((0, .81, .765), (.032, .028, .022)), nod=6, seconds=.75)


def dog(name='farm_dog'):
    def paint(c):
        col = fur(c, '#2a221e', '#171311', 110)
        P = c.P
        white = np.maximum.reduce([smoothstep(.030, .014, np.abs(c.x)) * c.tag('head', .02), c.tag('muzzle', .02), smoothstep(-.2, -.7, c.N[:, 1]) * .9,
                                   smoothstep(.20, .30, P[:, 2]) * smoothstep(.52, .44, P[:, 1] - .3 * (P[:, 2] - .3)) * smoothstep(.40, .37, P[:, 2]), smoothstep(.17, .10, P[:, 1])])
        col = mix(col, fur(c, '#f6f0e6', '#e4dac8', 110), white)
        col = mix(col, '#100c0b', c.tag('nose', .004))
        col = mix(col, '#c8342b', c.tag('scarf', .006))
        c.rgb = mix(col, '#0d0806', smoothstep(.4, .1, c.ao) * .35)
        c.rough = .85 - .5 * c.tag('nose', .004)

    def extras(a, s):
        s.add(Ellipsoid((0, .630, .620), (.020, .015, .014)), bone='head', k=.004, tag='nose')
        s.add(Torus((0, .60, .335), .098, .020, (0, .55, 1)), bone='neck', k=.004, tag='scarf')
        s.add(Cone((0, .515, .395), (0, .43, .385), .050, .012), bone='neck', k=.02, tag='scarf')

    quad(name, [[0, .47, .26, .10, .11, .14], [0, .47, .12, .125, .12, .165], [0, .48, -.08, .115, .11, .13], [0, .49, -.26, .10, .10, .10], [0, .48, -.36, .06, .07, .07]],
         [[0, .52, .22, .10, .11, .13], [0, .60, .32, .078, .08, .095], [0, .67, .39, .070, .068, .075]],
         [[0, .70, .39, .068, .066, .07], [0, .695, .46, .072, .062, .068], [0, .645, .54, .042, .036, .042], [0, .615, .605, .028, .024, .026]],
         (.075, .40, .22, .19), (.075, .42, .24, -.26), (.050, .026, .028), paint, ((.045, .755, .43), .085, .036, 55, ear_two('#1d1714', '#7b5548')),
         ([[0, .52, -.38, .028], [0, .60, -.50, .034], [0, .72, -.56, .030], [0, .78, -.55, .008]], lambda c: setattr(c, 'rgb', mix('#1d1714', '#f4ede1', smoothstep(.62, .75, c.u)))), extras,
         ((.048, .700, .505), .015, '#8a5a26'), k=.04, muzzle=((0, .620, .585), (.030, .024, .035)), nod=5, seconds=.6, stride=30)


def cat(name='barn_cat'):
    def paint(c):
        P = c.P
        col = fur(c, '#e08a35', '#f0a552', 170)
        bars = smoothstep(.35, .75, np.sin(P[:, 2] * 105 + 5 * noise(P, 18, 2)) * .5 + .5) * smoothstep(.12, .20, P[:, 1])
        col = mix(col, '#b4581c', bars * .75)
        col = mix(col, fur(c, '#fbf3e6', '#eadfcd', 170), np.maximum.reduce([c.tag('muzzle', .012), smoothstep(-.1, -.7, c.N[:, 1]), smoothstep(.055, .035, P[:, 1])]))
        col = mix(col, '#e08a86', c.tag('nose', .003))
        c.rgb = mix(col, '#4a2410', smoothstep(.4, .1, c.ao) * .4)
        c.rough[:] = .85

    def extras(a, s):
        s.add(Ellipsoid((0, .300, .300), (.008, .006, .006)), bone='head', k=.002, tag='nose')

    quad(name, [[0, .21, .13, .045, .052, .06], [0, .215, .05, .055, .055, .066], [0, .21, -.06, .058, .055, .068], [0, .215, -.15, .050, .052, .056], [0, .21, -.20, .03, .036, .036]],
         [[0, .235, .11, .046, .050, .06], [0, .275, .165, .040, .040, .045], [0, .30, .20, .040, .038, .040]],
         [[0, .315, .20, .046, .042, .044], [0, .312, .235, .052, .044, .044], [0, .300, .275, .032, .026, .028], [0, .295, .292, .020, .016, .018]],
         (.036, .19, .10, .095), (.036, .19, .10, -.145), (.026, .015, .016), paint, ((.026, .348, .215), .046, .022, 68, ear_two('#d97f2c', '#f0b7a6')),
         ([[0, .24, -.21, .014], [0, .30, -.29, .015], [0, .40, -.31, .014], [0, .46, -.28, .008]], lambda c: setattr(c, 'rgb', mix('#e08a35', '#b4581c', smoothstep(.3, .7, np.sin(c.u * 42) * .5 + .5)))), extras,
         ((.026, .318, .268), .0125, '#8fbf3a'), k=.018, muzzle=((0, .292, .286), (.022, .015, .012)), nod=4, seconds=.6)


def bird(name, k, body, wing, tailc, comb=1., sickle=False, chick=False):
    a = Animal(name, tex=1024)

    def S(*r):
        return [[v * k for v in row] for row in r]
    a.bone('body', 'root', (0, .20 * k, 0))
    a.bone('neck', 'body', (0, .27 * k, .08 * k))
    a.bone('head', 'neck', (0, .36 * k, .12 * k))
    s = a.solid('body', None, tris=3600, res=190)
    if chick:
        s.add(Ellipsoid(np.array([0, .20, 0]) * k, np.array([.105, .105, .125]) * k), bone='body', k=.03 * k, tag='body')
        s.add(Ellipsoid(np.array([0, .33, .07]) * k, np.array([.080, .080, .082]) * k), bone='head', k=.04 * k, tag='head')
        s.add(Cone(np.array([0, .24, -.10]) * k, np.array([0, .27, -.16]) * k, .04 * k, .015 * k), bone='body', k=.04 * k, tag='body')
    else:
        s.add(Loft(S([0, .24, .13, .065, .075, .07], [0, .22, .06, .10, .09, .10], [0, .21, -.05, .115, .09, .115], [0, .24, -.15, .085, .075, .085], [0, .30, -.22, .035, .05, .05]), power=2.1), bone='body', k=.03 * k, tag='body')
        s.add(Loft(S([0, .25, .08, .075, .08, .08], [0, .33, .115, .050, .05, .055], [0, .385, .125, .040, .038, .042]), n=60), bone=['body', 'neck', 'head'], k=.04 * k, tag='neck')
        s.add(Ellipsoid(np.array([0, .405, .132]) * k, np.array([.037, .038, .043]) * k), bone='head', k=.02 * k, tag='head')
        fan = 9 if sickle else 7
        for i in range(fan):
            t = i / (fan - 1) * 2 - 1
            if sickle:
                pts = S([t * .02, .28, -.18], [t * .05, .44 - .05 * abs(t), -.26], [t * .07, .47 - .10 * abs(t), -.38], [t * .08, .36 - .10 * abs(t), -.46])
                row = [[*p, w * k] for p, w in zip(pts, (.018, .020, .016, .004))]
                a.tube(f'tail{i}', row, 'body', plain(tailc, '#0d4a44', .35), sides=5, flat=.5, up=(1, 0, 0))
            else:
                a.feather(f'tail{i}', np.array([t * .02, .27, -.16]) * k, np.array([t * .075, .42 - .03 * abs(t), -.27]) * k, .055 * k, (t, 0, -.3), 'body', plain(tailc, tailc), thickness=.006 * k)
    for q, L in both():
        b = a.bone(f'wing{L}', 'body', (q * .085 * k, .25 * k, .05 * k))
        s.add(Ellipsoid(np.array([q * .095, .215 if not chick else .20, -.04]) * k, np.array([.026, .062, .105]) * k * (.75 if chick else 1), rot(-12)), bone=b, k=.012 * k, tag='wing')
        a.eye(np.array([q * (.066 if chick else .032), .350 if chick else .415, .112 if chick else .150]) * k, (.016 if chick else .0085) * k, (q * .9, .1, .4), iris='#2b1408' if chick else '#e08a22', pupil_size=.75 if chick else .5)
        x = .045
        h, f = a.bone(f'leg{L}0', 'body', (q * x * k, .15 * k, 0)), None
        f = a.bone(f'leg{L}1', h, (q * x * k, .075 * k, -.01 * k))
        leg = plain('#e8a23a', '#c97f24', .5)
        s.add(Cone(np.array([q * x, .15, 0]) * k, np.array([q * x, .10, -.004]) * k, .036 * k, .018 * k), bone=h, k=.02 * k, tag='body')
        a.tube(f'shank{L}', S([q * x, .11, -.004, .010], [q * x, .06, -.008, .009], [q * x, .012, 0, .009]), f, leg, sides=6)
        for d in (-28, 0, 28, 180):
            e = np.array([np.sin(np.radians(d)), 0, np.cos(np.radians(d))]) * (.055 if d != 180 else .03)
            a.tube(f'toe{L}{d}', S([q * x, .012, 0, .009], [q * x + e[0], .008, e[2], .006]), f, leg, sides=5, segments=4)
    by, bz = (.325, .150) if chick else (.402, .170)
    a.tube('beak', S([0, by, bz - .012, .016], [0, by - .004, bz + .012, .011], [0, by - .012, bz + .034, .002]), 'head', plain('#f0a935', '#d98a24', .4), sides=7)
    if not chick:
        red = plain('#d8261f', '#b5160f', .45)
        c_ = a.solid('comb', red, tris=500, res=60)
        for i, (z, y, r) in enumerate(((.175, .440, .013), (.155, .455, .017), (.130, .462, .019), (.105, .455, .016))):
            c_.add(Ellipsoid(np.array([0, y + .012 * (comb - 1), z]) * k, np.array([.007, r * 1.25 * comb, r * .9 * comb]) * k), bone='head', k=.010 * k)
        c_.add(Ellipsoid(np.array([0, .437, .135]) * k, np.array([.008, .012, .045]) * k), bone='head', k=.010 * k)
        for q in (1, -1):
            c_.add(Ellipsoid(np.array([q * .012, .370 - .008 * comb, .160]) * k, np.array([.007, .020 * comb, .012]) * k), bone='head', k=.004 * k)

    def paint(c):
        P = c.P / k
        hh, e, cid = scales(-P[:, 2] * 1 - P[:, 1] * .5, np.arctan2(P[:, 0], P[:, 1] - .2), 22, 5)
        if chick:
            col = mix('#ffd94a', '#f6b92c', noise(P, 9, 3)) * (.92 + .14 * streaks(P, [0, -.4, -1], 60, 6))[:, None]
        else:
            col = body(P, cid) * (.90 + .16 * cid - .22 * e)[:, None]
            col = mix(col, wing, c.tag('wing', .012 * k) * .85 * (1 - .4 * e))
            col = mix(col, '#c9382c', c.tag('head', .004 * k) * smoothstep(.16, .175, P[:, 2] + .3 * np.abs(P[:, 0])) * .7)
        c.rgb = mix(col, '#2a160a', smoothstep(.4, .1, c.ao) * .4)
        c.rough[:] = .8
    s.paint = paint

    def idle(t, p):
        d = smoothstep(.3, .4, t) * smoothstep(.72, .6, t)
        peck = d * (1 + .25 * SIN(8 * t))
        p.rot('neck', x=62 * peck)
        p.rot('body', x=16 * d)
        p.rot('head', x=18 * peck, y=16 * SIN(2 * t) * (1 - d))

    def move(t, p):
        p.move('body', y=.010 * k * abs(SIN(t)))
        p.rot('body', z=5 * SIN(t), x=3)
        p.rot('neck', x=13 * SIN(2 * t))
        p.rot('head', x=-13 * SIN(2 * t))
        for q, L in both():
            ph = t + (0 if q > 0 else .5)
            p.rot(f'leg{L}0', x=-34 * SIN(ph))
            p.rot(f'leg{L}1', x=46 * max(0, np.cos(2 * np.pi * ph)))
            p.rot(f'wing{L}', z=q * (6 + 8 * SIN(2 * t)))
    a.animate(idle, seconds=3, fps=12)
    a.clip('move', move, seconds=.55, fps=24, speed=.3)
    a.save()


MAKE = {
    'cow': lambda: cow_like('cow', 1, '#1c1715', '#f7f2ea', [0, 0, 0]),
    'calf': lambda: cow_like('calf', .62, '#9a5a2c', '#f6eddd', [5, 2, 1], horns=False, udder=False),
    'pig': lambda: pig_like('pig', 1.25, '#f2aaa2', '#e8958f'),
    'piglet': lambda: pig_like('piglet', .42, '#f7b9b0', '#f09f98'),
    'sheep': lambda: sheep_like('sheep', 1, '#f4ecdb', '#2f2926'),
    'lamb': lambda: sheep_like('lamb', .5, '#fffaf0', '#f0d9c8'),
    'goat': goat, 'farm_dog': dog, 'barn_cat': cat,
    'hen': lambda: bird('hen', 1, lambda P, i: mix('#b5622a', '#d98c43', i), '#8f451c', '#6d3315'),
    'rooster': lambda: bird('rooster', 1.25, lambda P, i: mix(mix('#c5471b', '#e8a02e', smoothstep(.25, .36, P[:, 1])), '#153f3a', smoothstep(.20, .14, P[:, 1])), '#7a2814', '#0f6b5c', comb=1.5, sickle=True),
    'chick': lambda: bird('chick', .30, None, None, None, chick=True),
}
if __name__ == '__main__':
    MAKE[sys.argv.pop(1)]()

"""The animals of level 3. Usage: savanna.py <name> [draft]. The four-legged ones use the rig of farm.py; the birds share a rig of their own.
Metres, at true size; front faces +z."""
import sys

from farm import *  # noqa: E402,F403
from farm import SIN, ear_two, fur, plain, quad  # noqa: E402

WHITE, INK = '#f6efe0', '#191412'


def by(k):
    """Rows of numbers, all times k."""
    return lambda *rows: [[v * k for v in row] for row in rows]


def shade(c, col, dark='#120c08', much=.4):
    c.rgb = mix(col, dark, smoothstep(.4, .1, c.ao) * much)
    c.rough[:] = .85


def nostrils(s, x, y, z, r):
    for q in (1, -1):
        s.cut(Ellipsoid((q * x, y, z), (r, r * 1.3, r * 1.5)), k=r * .6, tag='nostril')


def dust(c, col, top, colour='#a9744a', much=.45):
    """Red earth on the feet and lower sides."""
    return mix(col, colour, smoothstep(top, 0, c.P[:, 1]) * much * (.5 + .8 * noise(c.P, 5, 3)))


# ---- grass eaters ----

def zebra(name='zebra', k=1., foal=False):
    S = by(k)
    leg = 1.08 if foal else 1

    def stripes(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]
        wob = noise(P, 5, 2) * 2.2

        def bars(phase):
            return smoothstep(-.18, .18, np.sin(2 * np.pi * phase + wob))
        out = bars(z * 7.4)
        for where, phase in ((smoothstep(-.02, .02, -.34 - z + .35 * (y - 1.0)), y * 5.2 - z * 3.6),  # rump
                             (smoothstep(-.02, .02, z + .55 * (y - 1.1) - .60), y * 5.9 + z * 7.4),  # neck and head
                             (smoothstep(.02, -.02, y - .80), y * 11 + np.abs(x) * 3)):  # legs
            out = out * (1 - where) + bars(phase) * where
        return out

    def paint(c):
        P = c.P / k
        col = mix(fur(c, WHITE, '#e8dcc6', 80 / k), fur(c, '#4a3426' if foal else '#1d1715', INK, 80 / k), stripes(P))
        belly = smoothstep(-.55, -.9, c.N[:, 1]) * smoothstep(.62, .72, P[:, 1])
        col = mix(col, WHITE, belly * .8)
        nose = smoothstep(1.24, 1.33, P[:, 2] - .3 * (P[:, 1] - 1.4))
        col = mix(col, '#2a211d', nose)
        col = mix(col, '#2b2320', c.tag('hoof', .004 * k))
        col = mix(col, '#0b0707', c.tag('nostril', .006 * k))
        shade(c, dust(c, col, .3 * k))

    def extras(a, s):
        s.add(Loft(S([0, 1.80, .96, .016, .05, .05], [0, 1.72, .80, .020, .075, .06], [0, 1.52, .62, .020, .075, .06], [0, 1.34, .44, .014, .03, .04]), n=60), bone=['head', 'neck', 'body'], k=.012 * k, tag='mane')
        nostrils(s, .030 * k, 1.345 * k, 1.385 * k, .010 * k)

    quad(name, S([0, 1.08, .62, .15, .20, .24], [0, 1.08, .42, .21, .24, .32], [0, 1.05, .08, .25, .25, .34], [0, 1.06, -.28, .26, .26, .32], [0, 1.10, -.56, .23, .25, .28], [0, 1.10, -.76, .12, .17, .18]),
         S([0, 1.16, .52, .14, .20, .26], [0, 1.40, .76, .095, .14, .19], [0, 1.60, .93, .075, .10, .13]),
         S([0, 1.66, .92, .085, .085, .11], [0, 1.60, 1.06, .088, .075, .115], [0, 1.44, 1.24, .062, .055, .08], [0, 1.34, 1.34, .054, .045, .058]),
         (.15 * k, .86 * k, .50 * k * leg, .48 * k), (.16 * k, .92 * k, .56 * k * leg, -.60 * k), (.085 * k, .046 * k, .050 * k), paint,
         ((.055 * k, 1.73 * k, .92 * k), .19 * k, .055 * k, 62, ear_two('#e9dfcc', '#8a7466')),
         (S([0, 1.20, -.86, .030], [0, 1.0, -.95, .024], [0, .74, -.96, .030], [0, .54, -.94, .046], [0, .40, -.93, .010]), lambda c: setattr(c, 'rgb', mix(WHITE, INK, smoothstep(.45, .6, c.u)))),
         extras, ((.080 * k, 1.61 * k, 1.07 * k), .024 * k, '#2a1a10'), k=.06 * k, seconds=.9)


def giraffe(name='giraffe', k=1.):
    S = by(k)

    def paint(c):
        P = c.P / k
        _, edge, cid = voronoi(P + .05 * noise(P, 6, 2)[:, None], 3.4, .8)
        tan = fur(c, '#ecd3a0', '#dcb878', 60 / k)
        patch = mix('#a75c26', '#7f4119', cid) * (.9 + .2 * noise(P, 14, 2))[:, None]
        on = smoothstep(.10, .17, edge) * smoothstep(.75, 1.25, P[:, 1]) * (1 - .9 * smoothstep(4.10, 4.22, P[:, 1] + .2 * (P[:, 2] - 1.5)))
        col = mix(tan, patch, on)
        col = mix(col, WHITE, smoothstep(-.5, -.9, c.N[:, 1]) * .6)
        col = mix(col, '#8a4a22', c.tag('mane', .02 * k))
        col = mix(col, '#5b3420', c.tag('knob', .01 * k))
        col = mix(col, '#8c6a4e', c.tag('muzzle', .01 * k) * .7)
        col = mix(col, '#3a2a20', c.tag('hoof', .006 * k))
        col = mix(col, '#140b08', c.tag('nostril', .008 * k))
        shade(c, col)

    def extras(a, s):
        s.add(Loft(S([0, 4.34, 1.36, .024, .06, .07], [0, 3.55, 1.02, .032, .08, .08], [0, 2.80, .58, .026, .05, .07]), n=70), bone=['head', 'neck', 'body'], k=.02 * k, tag='mane')
        for q in (1, -1):
            s.add(Cone(np.array([q * .055, 4.36, 1.48]) * k, np.array([q * .068, 4.60, 1.44]) * k, .034 * k, .026 * k), bone='head', k=.02 * k, tag='head')
            s.add(Ellipsoid(np.array([q * .068, 4.62, 1.436]) * k, np.array([.040, .036, .040]) * k), bone='head', k=.01 * k, tag='knob')
        nostrils(s, .030 * k, 4.00 * k, 2.10 * k, .011 * k)

    quad(name, S([0, 2.35, .72, .22, .30, .36], [0, 2.32, .45, .34, .40, .50], [0, 2.22, 0, .40, .36, .50], [0, 2.10, -.45, .37, .34, .42], [0, 2.02, -.75, .20, .24, .26]),
         S([0, 2.50, .62, .22, .32, .40], [0, 3.30, 1.05, .145, .18, .24], [0, 4.15, 1.45, .105, .13, .15]),
         S([0, 4.28, 1.46, .125, .11, .13], [0, 4.22, 1.66, .118, .095, .13], [0, 4.05, 1.92, .078, .062, .085], [0, 3.97, 2.05, .066, .052, .06]),
         (.24 * k, 1.95 * k, 1.05 * k, .52 * k), (.24 * k, 1.85 * k, 1.0 * k, -.56 * k), (.135 * k, .078 * k, .080 * k), paint,
         ((.10 * k, 4.36 * k, 1.44 * k), .25 * k, .075 * k, 8, ear_two('#dcb878', '#f3dfc0')),
         (S([0, 2.2, -.88, .040], [0, 1.8, -1.0, .030], [0, 1.4, -1.02, .026], [0, 1.15, -1.0, .062], [0, .95, -1.0, .012]), lambda c: setattr(c, 'rgb', mix('#dcb878', INK, smoothstep(.62, .72, c.u)))),
         extras, ((.108 * k, 4.26 * k, 1.69 * k), .036 * k, '#2a1a10'), k=.12 * k, muzzle=(np.array([0, 3.985, 2.05]) * k, np.array([.072, .058, .055]) * k), nod=3, stride=17, seconds=1.4, tris=6000)


def elephant(name='elephant', k=1., baby=False):
    S = by(k)
    h = 1.16 if baby else 1

    def paint(c):
        P = c.P / k
        fold = streaks(P, [1, .1, .1], 26, 5)
        col = mix('#a0948c' if baby else '#8f8680', '#756b66', noise(P, 2.2, 3)) * (.86 + .24 * fold)[:, None]
        c.height = fold * .012 * k
        col = mix(col, '#c79a8c', c.tag('nose', .02 * k) * .25)
        col = mix(col, '#4c423d', c.tag('mouth', .02 * k) * .6)
        col = mix(col, '#d8cbb8', c.tag('hoof', .01 * k) * smoothstep(.9, .6, c.N[:, 1] + 1) * .5)
        shade(c, dust(c, col, .9 * k))

    def extras(a, s):
        rows = [[0, 2.08, 2.22, .235], [0, 1.62, 2.44, .165], [0, 1.10, 2.50, .125], [0, .62, 2.52, .098], [0, .36, 2.66, .078], [0, .34, 2.86, .066]]
        b = a.chain('nose', 'head', [np.array(r[:3]) * k for r in rows[:5]])
        s.add(Loft(S(*rows), n=90), bone=['head', *b], k=.09 * k, tag='nose')
        s.add(Loft(S([0, 1.98, 1.72, .17, .12, .12], [0, 1.80, 2.08, .10, .08, .08], [0, 1.76, 2.24, .04, .04, .04]), n=40), bone='head', k=.06 * k, tag='mouth')
        for q in (1, -1):
            s.add(Ellipsoid(np.array([q * .17, 2.86 if not baby else 2.94, 1.72]) * k, np.array([.24, .20, .26]) * k * h), bone='head', k=.10 * k, tag='head')
            if not baby:
                a.tube(f'tusk{q}', S([q * .22, 2.02, 2.16, .066], [q * .30, 1.66, 2.40, .062], [q * .30, 1.46, 2.72, .045], [q * .24, 1.50, 3.00, .012]), 'head', plain('#f4e8cc', '#d9c294', .35), sides=9)

    def ears(a):
        for q, L in both():
            b = a.bone(f'ear{L}', 'head', np.array([q * .36, 2.5, 1.58]) * k)
            u, v = np.linspace(0, 1, 9), np.linspace(-1, 1, 9)
            wide = np.interp(v, [-1, -.7, -.2, .3, .75, 1], [.10, .56, .92, 1.08, .86, .16])[None, :] * h  # -1 below, 1 above
            U = u[:, None]
            P = np.stack([q * (.38 + U * wide * .92 + .07 * np.sin(U * 5 + v[None] * 3)), 2.36 + v[None] * .74 * h + U * .10 * v[None], 1.62 - U * wide * .52 + .06 * np.sin(v[None] * 4 + U * 3)], -1) * k

            def flap(c):
                edge = smoothstep(.7, 1, np.abs(c.v * 2 - 1)) + smoothstep(.8, 1, c.u)
                c.rgb = mix(mix('#8f8680', '#7a706b', noise(c.P / k, 5, 3)), '#c99a8a', (.30 if q else 0) * smoothstep(.2, .8, c.u) * (c.side > 0) + .12 * edge)
                c.rough[:] = .9
            a.sheet(f'ear{L}', P, b, flap, face=(0, 0, 1), thickness=.035 * k)

    def also(t, p):
        for i in range(5):
            p.rot(f'nose{i}', x=5 * SIN(t + .08 * i), z=5 * SIN(2 * t + .12 * i))
        for q, L in both():
            p.rot(f'ear{L}', y=q * (10 + 12 * SIN(2 * t)))

    quad(name, S([0, 2.05, 1.15, .45, .50, .55], [0, 2.12, .75, .74, .72, .85], [0, 2.05, 0, .88, .80, .95], [0, 2.05, -.7, .80, .74, .85], [0, 1.92, -1.2, .42, .50, .55]),
         S([0, 2.2, 1.0, .50, .55, .60], [0, 2.4, 1.35, .45 * h, .45, .50], [0, 2.5, 1.6, .42 * h, .42, .45]),
         S([0, 2.56, 1.52, .42 * h, .42 * h, .46], [0, 2.50, 1.82, .40 * h, .42 * h, .48], [0, 2.26, 2.08, .29 * h, .28, .34], [0, 2.06, 2.22, .22, .2, .22]),
         (.42 * k, 1.6 * k, .85 * k, .75 * k), (.42 * k, 1.6 * k, .85 * k, -.78 * k), (.30 * k, .225 * k, .235 * k), paint, ears,
         (S([0, 2.15, -1.52, .055], [0, 1.6, -1.70, .040], [0, 1.15, -1.70, .030], [0, .95, -1.70, .055], [0, .78, -1.70, .012]), plain('#857b75', '#3a302b', .9)),
         extras, ((.365 * k * (1.09 if baby else 1), 2.50 * k, 1.98 * k), (.060 if baby else .044) * k, '#4a2c16'), k=.16 * k, nod=3, stride=17, seconds=.9 if baby else 1.5, also=also, tris=6500)


def rhino(name='rhino', k=1.):
    S = by(k)

    def paint(c):
        P = c.P / k
        fold = streaks(P, [0, 1, .2], 20, 6)
        col = mix('#948a80', '#7a7068', noise(P, 2.6, 3)) * (.86 + .24 * fold)[:, None]
        c.height = fold * .010 * k
        col = mix(col, mix('#c6b698', '#6b5a48', smoothstep(1.3, .75, P[:, 1])), c.tag('horn', .008 * k))
        col = mix(col, '#a58878', c.tag('muzzle', .02 * k) * .5)
        col = mix(col, '#2a201b', c.tag('nostril', .012 * k))
        shade(c, dust(c, col, .75 * k))

    def extras(a, s):
        s.add(Loft(S([0, .72, 1.88, .10], [0, .98, 1.98, .062], [0, 1.24, 1.98, .012]), n=40), bone='head', k=.03 * k, tag='horn')
        s.add(Cone(np.array([0, .88, 1.66]) * k, np.array([0, 1.12, 1.70]) * k, .078 * k, .014 * k), bone='head', k=.03 * k, tag='horn')
        for q in (1, -1):
            s.add(Ellipsoid(np.array([q * .30, .92, .55]) * k, np.array([.20, .36, .30]) * k), bone='body', k=.10 * k, tag='body')
            s.add(Ellipsoid(np.array([q * .28, .90, -.60]) * k, np.array([.20, .36, .30]) * k), bone='body', k=.10 * k, tag='body')
        nostrils(s, .085 * k, .62 * k, 2.02 * k, .020 * k)

    quad(name, S([0, 1.05, .85, .26, .30, .34], [0, 1.12, .5, .42, .46, .50], [0, 1.05, 0, .47, .42, .52], [0, 1.08, -.5, .45, .42, .48], [0, 1.05, -.9, .24, .30, .34]),
         S([0, 1.1, .8, .30, .36, .42], [0, 1.0, 1.1, .24, .26, .32], [0, .92, 1.3, .20, .20, .25]),
         S([0, .95, 1.28, .20, .19, .23], [0, .88, 1.5, .19, .16, .20], [0, .70, 1.76, .15, .13, .15], [0, .58, 1.93, .145, .11, .12]),
         (.25 * k, .85 * k, .42 * k, .55 * k), (.25 * k, .85 * k, .45 * k, -.6 * k), (.17 * k, .12 * k, .13 * k), paint,
         ((.12 * k, 1.12 * k, 1.32 * k), .17 * k, .065 * k, 70, ear_two('#857a70', '#b9907f')),
         (S([0, 1.15, -1.1, .035], [0, .88, -1.2, .026], [0, .66, -1.2, .036], [0, .56, -1.2, .008]), plain('#7a7068', '#2a201b', .9)),
         extras, ((.178 * k, .90 * k, 1.55 * k), .026 * k, '#2a1a10'), k=.12 * k, muzzle=(np.array([0, .575, 1.93]) * k, np.array([.135, .09, .08]) * k), nod=3, stride=18, seconds=1.1)


def hippo(name='hippo', k=1.):
    S = by(k)

    def paint(c):
        P = c.P / k
        col = mix('#8f7a80', '#75626a', noise(P, 3, 3))
        col = mix(col, '#e0a79c', np.maximum(smoothstep(.0, -.7, c.N[:, 1]) * .75, c.tag('muzzle', .05 * k) * .55))
        col = mix(col, '#dba094', smoothstep(1.35, 1.6, P[:, 2]) * smoothstep(.95, .7, P[:, 1]) * .5)
        col = mix(col, '#3a2528', np.maximum(c.tag('nostril', .012 * k), c.tag('mouth', .008 * k)))
        col = mix(col, '#e9d6b4', c.tag('hoof', .01 * k) * .3)
        c.rgb = mix(col, '#2a171a', smoothstep(.4, .1, c.ao) * .4)
        c.rough[:] = .45

    def extras(a, s):
        s.add(Ellipsoid(np.array([0, .76, 1.86]) * k, np.array([.30, .19, .20]) * k), bone='head', k=.08 * k, tag='muzzle')
        s.cut(Loft(S([-.31, .74, 1.72, .02, .010, .010], [-.2, .665, 2.0, .02, .010, .010], [.2, .665, 2.0, .02, .010, .010], [.31, .74, 1.72, .02, .010, .010]), n=50), k=.012 * k, tag='mouth')
        for q in (1, -1):
            s.add(Ellipsoid(np.array([q * .13, .93, 1.93]) * k, np.array([.07, .045, .065]) * k), bone='head', k=.04 * k, tag='muzzle')
            s.add(Ellipsoid(np.array([q * .165, 1.09, 1.42]) * k, np.array([.075, .065, .08]) * k), bone='head', k=.04 * k, tag='head')
            s.cut(Ellipsoid(np.array([q * .13, .975, 1.965]) * k, np.array([.018, .02, .03]) * k), k=.012 * k, tag='nostril')
            a.tube(f'tooth{q}', S([q * .16, .66, 1.95, .022], [q * .165, .76, 2.0, .018], [q * .165, .80, 2.0, .008]), 'head', plain('#f6ead0', '#e0c894', .4), sides=6)

    quad(name, S([0, .82, .9, .35, .36, .38], [0, .86, .5, .52, .46, .55], [0, .84, 0, .58, .48, .60], [0, .87, -.5, .54, .46, .55], [0, .82, -.95, .28, .32, .34]),
         S([0, .86, .85, .38, .38, .42], [0, .86, 1.1, .32, .30, .36], [0, .88, 1.25, .28, .25, .30]),
         S([0, .92, 1.2, .28, .24, .30], [0, .90, 1.45, .24, .20, .26], [0, .79, 1.72, .28, .17, .22], [0, .75, 1.88, .27, .15, .18]),
         (.32 * k, .6 * k, .3 * k, .58 * k), (.32 * k, .6 * k, .3 * k, -.62 * k), (.18 * k, .135 * k, .145 * k), paint,
         ((.17 * k, 1.14 * k, 1.28 * k), .085 * k, .045 * k, 70, ear_two('#7d6870', '#e0a79c')),
         (S([0, .92, -1.18, .05], [0, .74, -1.28, .04], [0, .62, -1.28, .012]), plain('#75626a', '#4d3c42', .6)),
         extras, ((.205 * k, 1.115 * k, 1.47 * k), .034 * k, '#5a3418'), k=.12 * k, nod=3, stride=20, seconds=.9)


def buffalo(name='buffalo', k=1.):
    S = by(k)

    def paint(c):
        P = c.P / k
        col = fur(c, '#3a2f2a', '#241c19', 60 / k, .3)
        col = mix(col, mix('#8a7a66', '#2f2621', smoothstep(.12, .42, np.abs(P[:, 0]))), c.tag('boss', .01 * k))
        col = mix(col, '#1a1312', c.tag('muzzle', .02 * k))
        col = mix(col, '#0a0605', c.tag('nostril', .01 * k))
        shade(c, dust(c, col, .5 * k, much=.35))

    def horn(c):
        c.rgb = mix('#6d5f50', '#1f1815', smoothstep(.2, .8, c.u))
        c.rough[:] = .45

    def extras(a, s):
        for q in (1, -1):
            s.add(Ellipsoid(np.array([q * .085, 1.43, 1.08]) * k, np.array([.115, .070, .095]) * k), bone='head', k=.02 * k, tag='boss')
            a.tube(f'horn{q}', S([q * .14, 1.42, 1.06, .072], [q * .34, 1.27, 1.02, .062], [q * .48, 1.36, 1.0, .042], [q * .43, 1.55, 1.02, .010]), 'head', horn, sides=9)
        nostrils(s, .050 * k, .985 * k, 1.47 * k, .020 * k)

    quad(name, S([0, 1.12, .74, .18, .24, .28], [0, 1.14, .5, .30, .32, .42], [0, 1.08, .08, .36, .32, .46], [0, 1.07, -.34, .36, .31, .44], [0, 1.08, -.7, .28, .27, .33], [0, 1.06, -.88, .14, .18, .2]),
         S([0, 1.18, .62, .21, .27, .32], [0, 1.22, .86, .16, .19, .24], [0, 1.27, 1.02, .14, .14, .17]),
         S([0, 1.33, 1.02, .13, .11, .14], [0, 1.25, 1.16, .135, .10, .15], [0, 1.10, 1.32, .105, .085, .115], [0, 1.0, 1.43, .098, .075, .085]),
         (.21 * k, .86 * k, .46 * k, .52 * k), (.21 * k, .92 * k, .52 * k, -.66 * k), (.115 * k, .070 * k, .070 * k), paint,
         ((.13 * k, 1.27 * k, 1.05 * k), .24 * k, .080 * k, -28, ear_two('#2f2622', '#6b5147')),
         (S([0, 1.24, -.94, .032], [0, 1.0, -1.04, .022], [0, .70, -1.05, .020], [0, .56, -1.05, .052], [0, .42, -1.05, .012]), plain('#2f2622', INK, .9)),
         extras, ((.130 * k, 1.235 * k, 1.20 * k), .028 * k, '#2a1a10'), k=.08 * k, muzzle=(np.array([0, .985, 1.43]) * k, np.array([.105, .078, .055]) * k))


def wildebeest(name='wildebeest', k=1.):
    S = by(k)

    def paint(c):
        P = c.P / k
        bars = smoothstep(.1, .5, np.sin(P[:, 2] * 52 + 4 * noise(P, 4, 2))) * smoothstep(-.12, .12, P[:, 2]) * smoothstep(.8, .95, P[:, 1])
        col = mix(fur(c, '#8d857e', '#706862', 70 / k), '#3a3230', bars * .75)
        col = mix(col, fur(c, '#2a2321', INK, 70 / k), np.maximum(c.tag('head', .01 * k) * smoothstep(1.24, 1.14, P[:, 1]), c.tag('mane', .02 * k)))
        col = mix(col, '#a5714a', smoothstep(.6, .4, P[:, 1]) * .55)
        col = mix(col, '#1f1816', c.tag('hoof', .004 * k))
        col = mix(col, '#070404', c.tag('nostril', .008 * k))
        shade(c, dust(c, col, .3 * k))

    def extras(a, s):
        s.add(Loft(S([0, 1.40, .90, .016, .05, .05], [0, 1.38, .66, .020, .09, .06], [0, 1.36, .40, .016, .05, .05]), n=50), bone=['head', 'neck', 'body'], k=.012 * k, tag='mane')
        s.add(Loft(S([0, 1.10, .96, .022, .03, .10], [0, 1.06, .78, .026, .03, .17], [0, .98, .56, .020, .04, .12]), n=50), bone=['head', 'neck', 'body'], k=.02 * k, tag='mane')
        for q in (1, -1):
            a.tube(f'horn{q}', S([q * .055, 1.36, .95, .036], [q * .20, 1.31, .95, .031], [q * .285, 1.42, .97, .021], [q * .20, 1.56, .97, .005]), 'head', plain('#4c423b', '#1d1715', .45), sides=8)
        nostrils(s, .038 * k, .85 * k, 1.325 * k, .014 * k)

    quad(name, S([0, 1.10, .55, .15, .20, .26], [0, 1.12, .35, .21, .28, .34], [0, 1.0, 0, .22, .24, .30], [0, .96, -.35, .20, .21, .24], [0, .95, -.6, .10, .14, .15]),
         S([0, 1.18, .48, .14, .19, .24], [0, 1.25, .75, .10, .13, .17], [0, 1.26, .92, .085, .10, .12]),
         S([0, 1.28, .92, .090, .085, .10], [0, 1.20, 1.05, .088, .075, .10], [0, .98, 1.20, .070, .055, .08], [0, .87, 1.28, .070, .052, .065]),
         (.13 * k, .86 * k, .48 * k, .40 * k), (.13 * k, .84 * k, .50 * k, -.46 * k), (.072 * k, .038 * k, .042 * k), paint,
         ((.085 * k, 1.24 * k, .95 * k), .15 * k, .042 * k, -14, ear_two('#5b524d', '#8d776b')),
         (S([0, 1.04, -.70, .030], [0, .86, -.80, .030], [0, .60, -.80, .052], [0, .36, -.80, .012]), plain('#2a2321', INK, .9)),
         extras, ((.086 * k, 1.18 * k, 1.07 * k), .021 * k, '#2a1a10'), k=.055 * k, seconds=.85, stride=27)


def gazelle(name='gazelle', k=1.):
    S = by(k)

    def paint(c):
        P = c.P / k
        col = fur(c, '#d99a55', '#c17f3d', 100 / k)
        low = .585 + .02 * np.sin(P[:, 2] * 7)
        body = smoothstep(.36, .30, P[:, 2])
        col = mix(col, fur(c, WHITE, '#efe3cc', 100 / k), np.maximum(smoothstep(.01, -.01, P[:, 1] - low) * body * smoothstep(.40, .46, P[:, 1]), smoothstep(-.33, -.38, P[:, 2]) * smoothstep(.76, .72, P[:, 1])))
        col = mix(col, INK, smoothstep(.030, .020, np.abs(P[:, 1] - low - .035)) * body * smoothstep(-.32, -.26, P[:, 2]) * smoothstep(.28, .20, P[:, 2]))
        head = c.tag('head', .01 * k)
        col = mix(col, WHITE, head * smoothstep(.030, .024, np.abs(np.abs(P[:, 0]) - .024) * 2) * .8)
        col = mix(col, '#3a2620', np.maximum(c.tag('muzzle', .004 * k) * .7, c.tag('hoof', .003 * k)))
        shade(c, col, much=.3)

    def extras(a, s):
        for q in (1, -1):
            a.tube(f'horn{q}', S([q * .022, 1.035, .465, .015], [q * .034, 1.14, .425, .0135], [q * .060, 1.235, .37, .010], [q * .046, 1.32, .355, .003]), 'head', plain('#4a3d34', '#231b17', .5), sides=7)

    quad(name, S([0, .66, .32, .080, .11, .13], [0, .66, .18, .110, .12, .16], [0, .65, -.05, .120, .12, .15], [0, .67, -.26, .110, .12, .13], [0, .67, -.38, .06, .08, .09]),
         S([0, .72, .27, .070, .10, .13], [0, .87, .38, .046, .06, .075], [0, .98, .45, .038, .045, .05]),
         S([0, 1.01, .45, .044, .042, .05], [0, .985, .53, .046, .038, .052], [0, .91, .63, .030, .026, .036], [0, .87, .68, .023, .02, .024]),
         (.07 * k, .54 * k, .30 * k, .22 * k), (.07 * k, .56 * k, .33 * k, -.28 * k), (.043 * k, .0185 * k, .021 * k), paint,
         ((.038 * k, 1.02 * k, .44 * k), .125 * k, .034 * k, 26, ear_two('#c98a48', '#f0d6b8')),
         (S([0, .75, -.42, .016], [0, .68, -.47, .015], [0, .58, -.48, .004]), plain(INK, INK, .9)),
         extras, ((.043 * k, .985 * k, .535 * k), .016 * k, '#1d120c'), k=.035 * k, muzzle=(np.array([0, .872, .685]) * k, np.array([.022, .018, .015]) * k), nod=6, seconds=.65, stride=30)


def warthog(name='warthog', k=1.):
    S = by(k)

    def paint(c):
        P = c.P / k
        st = streaks(P, [0, -.4, -1], 60, 7)
        col = mix('#8a7364', '#6d584c', noise(P, 6, 3)) * (.88 + .22 * st)[:, None]
        col = mix(col, '#4a3323', c.tag('mane', .012 * k))
        col = mix(col, '#a37c6c', c.tag('muzzle', .012 * k) * .8)
        col = mix(col, '#f2e6cc', c.tag('whisker', .008 * k) * .8)
        col = mix(col, '#2c201b', np.maximum(c.tag('hoof', .004 * k), c.tag('nostril', .006 * k)))
        shade(c, dust(c, col, .3 * k))

    def extras(a, s):
        s.add(Loft(S([0, .72, .64, .020, .05, .04], [0, .78, .42, .030, .10, .05], [0, .74, .10, .022, .05, .04], [0, .71, -.20, .010, .02, .03]), n=60), bone=['head', 'neck', 'body', 'body'], k=.012 * k, tag='mane')
        for q in (1, -1):
            s.add(Cone(np.array([q * .095, .53, .74]) * k, np.array([q * .165, .50, .76]) * k, .034 * k, .020 * k), bone='head', k=.02 * k, tag='head')
            s.add(Cone(np.array([q * .070, .42, .86]) * k, np.array([q * .115, .36, .82]) * k, .026 * k, .010 * k), bone='head', k=.02 * k, tag='whisker')
            a.tube(f'tusk{q}', S([q * .060, .375, .945, .022], [q * .135, .39, .985, .020], [q * .165, .47, .985, .014], [q * .135, .555, .97, .004]), 'head', plain('#f6ecd4', '#dcc79a', .35), sides=7)
            s.cut(Ellipsoid(np.array([q * .026, .355, 1.03]) * k, np.array([.013, .018, .02]) * k), k=.006 * k, tag='nostril')

    quad(name, S([0, .55, .42, .13, .17, .18], [0, .56, .20, .18, .20, .22], [0, .54, -.10, .19, .18, .22], [0, .54, -.36, .16, .17, .18], [0, .53, -.50, .09, .11, .12]),
         S([0, .58, .36, .14, .18, .19], [0, .58, .52, .13, .15, .16], [0, .57, .62, .12, .13, .14]),
         S([0, .60, .60, .125, .12, .14], [0, .56, .72, .120, .09, .12], [0, .42, .90, .078, .062, .07], [0, .36, 1.0, .072, .052, .055]),
         (.11 * k, .42 * k, .22 * k, .28 * k), (.11 * k, .44 * k, .24 * k, -.34 * k), (.060 * k, .034 * k, .036 * k), paint,
         ((.08 * k, .70 * k, .57 * k), .12 * k, .055 * k, 58, ear_two('#6d584c', '#b08676')),
         (S([0, .62, -.56, .013], [0, .78, -.62, .010], [0, .92, -.64, .010], [0, .99, -.62, .026], [0, 1.06, -.60, .005]), plain('#6d584c', '#2c201b', .9)),
         extras, ((.092 * k, .605 * k, .735 * k), .018 * k, '#2a1a10'), k=.05 * k, muzzle=(np.array([0, .357, 1.01]) * k, np.array([.070, .050, .022]) * k), nod=4, seconds=.6, stride=28)


# ---- hunters ----

def feline(name, k, coat, mane=False, slim=1., head=1., tuft=INK):
    S = by(k)
    H = head

    def paint(c):
        P = c.P / k
        col = coat(c, P)
        col = mix(col, fur(c, '#fbf0dc', '#ead9bd', 90 / k), np.maximum(smoothstep(-.35, -.85, c.N[:, 1]) * .8, c.tag('muzzle', .012 * k)))
        if mane:
            m = c.tag('mane', .035 * k)
            st = streaks(P, [0, -.8, -.6], 34, 9)
            deep = smoothstep(.72, .38, P[:, 2] + .25 * (P[:, 1] - .9)) + smoothstep(.95, .70, P[:, 1]) * .6
            col = mix(col, mix('#b8672a', '#4a2614', np.clip(deep, 0, 1)) * (.72 + .5 * st)[:, None], m)
        col = mix(col, '#7a4a3c', c.tag('nosetip', .004 * k))
        col = mix(col, '#2a1712', c.tag('mouth', .004 * k) * .8)
        shade(c, col, much=.35)

    def locks(P):
        if not mane:
            return np.zeros(len(P))
        Q = P / k
        d = np.sqrt((Q[:, 0] / .27) ** 2 + ((Q[:, 1] - .97) / .32) ** 2 + ((Q[:, 2] - .54) / .22) ** 2)
        return smoothstep(1.35, 1.0, d) * (streaks(Q, [0, -.8, -.5], 30, 8) - .45) * .055 * k * smoothstep(.86, .74, Q[:, 2])

    def extras(a, s):
        if mane:
            s.add(Ellipsoid(np.array([0, 1.02, .60]) * k, np.array([.255, .27, .17]) * k), bone='head', k=.03 * k, tag='mane')
            s.add(Ellipsoid(np.array([0, .84, .46]) * k, np.array([.22, .27, .19]) * k), bone='neck', k=.06 * k, tag='mane')
        s.add(Ellipsoid(np.array([0, 1.005 + .02 * (H - 1), .985 + .10 * (H - 1)]) * k, np.array([.026, .018, .016]) * k * H), bone='head', k=.006 * k, tag='nosetip')
        s.cut(Loft(S([-.05 * H, .955, .985, .010, .003, .003], [0, .940, 1.03 + .1 * (H - 1), .010, .003, .003], [.05 * H, .955, .985, .010, .003, .003]), n=30), k=.004 * k, tag='mouth')

    w = slim
    quad(name, S([0, .80, .50, .15 * w, .16, .18], [0, .80, .30, .19 * w, .18, .23], [0, .79, -.05, .185 * w, .165, .21 * w], [0, .80, -.40, .17 * w, .165, .18], [0, .80, -.60, .10 * w, .12, .13]),
         S([0, .86, .42, .15 * w, .16, .18], [0, .96, .60, .125 * w, .12, .14], [0, 1.02, .72, .11 * w, .11, .11]),
         [[v * k for v in (0, 1.06, .72 - .02 * H, .125 * H, .115 * H, .12 * H)], [v * k for v in (0, 1.055, .72 + .10 * H, .125 * H, .105 * H, .115 * H)], [v * k for v in (0, 1.0, .72 + .22 * H, .080 * H, .062 * H, .075 * H)], [v * k for v in (0, .975, .72 + .27 * H, .060 * H, .048 * H, .055 * H)]],
         (.13 * w * k, .68 * k, .36 * k, .38 * k), (.13 * w * k, .70 * k, .38 * k, -.46 * k), (.078 * w * k, .048 * w * k, .060 * w * k), paint,
         ((.082 * H * k, (1.06 + .095 * H) * k, .72 * k), .075 * H * k, .055 * H * k, 58, ear_two('#c98e4a' if mane or head > 1 else '#d9a75c', '#f0d2ae')),
         (S([0, .86, -.70, .028], [0, .66, -.86, .022], [0, .48, -.98, .019], [0, .50, -1.12, .022], [0, .60, -1.20, .044 if mane else .026], [0, .68, -1.22, .008]), lambda c: setattr(c, 'rgb', mix('#d09a55', tuft, smoothstep(.74, .82, c.u) if mane or head > 1 else smoothstep(.3, .6, np.sin(c.u * 40)) * smoothstep(.4, .6, c.u)))),
         extras, ((.066 * H * k, (1.055 + .015 * H) * k, (.72 + .165 * H) * k), .022 * H * k, '#c98a22'), k=.05 * k, displace=locks if mane else None,
         muzzle=((0, (1.0 - .025 * H) * k, (.72 + .25 * H) * k), np.array([.062, .046, .050]) * k * H), nod=4, seconds=.85 if k > .6 else .6)


def lion():
    feline('lion', 1.15, lambda c, P: fur(c, '#d9a35a', '#c98d44', 80), mane=True)


def lion_cub():
    def coat(c, P):
        f1, _, _ = voronoi(P, 13, .8)
        return mix(fur(c, '#e0ad66', '#cf9750', 120), '#a86f35', smoothstep(.34, .2, f1) * .4)
    feline('lion_cub', .46, coat, head=1.72, slim=1.18, tuft='#8a5a2c')


def cheetah():
    def coat(c, P):
        f1, _, cid = voronoi(P, 17, .72)
        col = mix(fur(c, '#e3b565', '#d3a050', 100), INK, smoothstep(.36, .27, f1) * smoothstep(.10, .25, cid + .2))
        tear = smoothstep(.014, .006, np.abs(np.abs(P[:, 0]) - .043 + .12 * (P[:, 2] - .84))) * smoothstep(.80, .84, P[:, 2]) * smoothstep(1.07, 1.05, P[:, 1])
        return mix(col, INK, tear)
    feline('cheetah', .95, coat, slim=.80, head=.84)


def hyena(name='hyena', k=1.):
    S = by(k)

    def paint(c):
        P = c.P / k
        f1, _, cid = voronoi(P, 10, .85)
        body = smoothstep(.62, .45, P[:, 2]) * smoothstep(.28, .42, P[:, 1])
        col = mix(fur(c, '#b89a72', '#a08058', 80 / k), '#4a3524', smoothstep(.34, .22, f1) * body * .9)
        col = mix(col, '#3a2a20', np.maximum(c.tag('muzzle', .02 * k), smoothstep(.22, .10, P[:, 1])) * .85)
        col = mix(col, '#6b4c32', c.tag('mane', .012 * k))
        col = mix(col, '#0f0a08', c.tag('nosetip', .004 * k))
        shade(c, col)

    def extras(a, s):
        s.add(Loft(S([0, 1.03, .58, .018, .03, .04], [0, 1.0, .36, .026, .06, .05], [0, .88, .04, .016, .03, .04]), n=40), bone=['head', 'neck', 'body'], k=.012 * k, tag='mane')
        s.add(Ellipsoid(np.array([0, .888, .945]) * k, np.array([.022, .017, .014]) * k), bone='head', k=.005 * k, tag='nosetip')

    quad(name, S([0, .78, .36, .13, .15, .18], [0, .78, .18, .165, .17, .21], [0, .71, -.08, .16, .15, .19], [0, .64, -.32, .14, .14, .15], [0, .60, -.46, .08, .10, .10]),
         S([0, .84, .32, .13, .14, .17], [0, .92, .50, .10, .11, .12], [0, .94, .60, .09, .09, .10]),
         S([0, .96, .60, .100, .09, .10], [0, .94, .70, .100, .08, .09], [0, .89, .82, .064, .052, .06], [0, .87, .90, .050, .040, .044]),
         (.11 * k, .66 * k, .36 * k, .28 * k), (.11 * k, .56 * k, .32 * k, -.36 * k), (.062 * k, .036 * k, .044 * k), paint,
         ((.064 * k, 1.03 * k, .60 * k), .10 * k, .058 * k, 60, ear_two('#8a6d4c', '#c9a688')),
         (S([0, .66, -.54, .024], [0, .52, -.62, .034], [0, .38, -.62, .038], [0, .26, -.60, .008]), plain('#8a6d4c', INK, .9)),
         extras, ((.066 * k, .955 * k, .745 * k), .017 * k, '#6b4420'), k=.045 * k, muzzle=(np.array([0, .872, .90]) * k, np.array([.046, .036, .035]) * k), nod=5, seconds=.65, stride=28)


def crocodile(name='crocodile', k=1.):
    S = by(k)

    def plates(P):
        Q = P / k
        f1, edge, _ = voronoi(Q * [1, .6, 1], 15, .35)
        ridge = smoothstep(.04, .015, np.abs(np.abs(Q[:, 0]) - .07)) * (np.sin(Q[:, 2] * 60) * .5 + .5) * smoothstep(.30, .40, Q[:, 1] + smoothstep(-.6, -1.4, Q[:, 2]) * .2)
        return (smoothstep(.0, .25, edge) * .010 + ridge * .035) * k * smoothstep(.18, .3, Q[:, 1] + smoothstep(-.6, -1.6, Q[:, 2]) * .2)

    def paint(c):
        P = c.P / k
        _, edge, cid = voronoi(P * [1, .6, 1], 15, .35)
        bars = smoothstep(.1, .6, np.sin(P[:, 2] * 15 + 3 * noise(P, 3, 2)))
        col = mix('#7a7a42', '#58592f', cid * .6 + bars * .5) * (.7 + .35 * smoothstep(0, .2, edge))[:, None]
        col = mix(col, '#e4d9a4', smoothstep(-.1, -.6, c.N[:, 1]))
        col = mix(col, '#3a2a1c', c.tag('mouth', .004 * k))
        c.rgb = mix(col, '#1a1a0c', smoothstep(.4, .1, c.ao) * .4)
        c.rough[:] = .55

    def extras(a, s):
        rows = [[0, .28, -.70, .14, .11, .11], [0, .22, -1.10, .10, .11, .10], [0, .14, -1.60, .050, .09, .06], [0, .09, -2.10, .014, .035, .03]]
        b = a.chain('swish', 'body', [np.array(r[:3]) * k for r in rows[:3]])
        s.add(Loft(S(*rows), n=90), bone=['body', *b], k=.05 * k, tag='body')
        s.cut(Loft(S([-.13, .29, 1.0, .02, .006, .006], [-.075, .280, 1.35, .02, .006, .006], [0, .285, 1.58, .02, .006, .006], [.075, .280, 1.35, .02, .006, .006], [.13, .29, 1.0, .02, .006, .006]), n=60), k=.005 * k, tag='mouth')
        for q in (1, -1):
            s.add(Ellipsoid(np.array([q * .075, .395, 1.0]) * k, np.array([.040, .040, .050]) * k), bone='head', k=.02 * k, tag='head')
            s.add(Ellipsoid(np.array([q * .025, .345, 1.52]) * k, np.array([.022, .020, .025]) * k), bone='head', k=.015 * k, tag='head')
            for i in range(7):
                z = 1.12 + i * .062
                x = np.interp(z, [1.0, 1.3, 1.5], [.128, .080, .074])
                a.tube(f'tooth{q}{i}', S([q * x, .294, z, .010], [q * (x + .006), .258, z, .002]), 'head', plain('#fbf4de', '#eadfb8', .3), sides=4, segments=2)

    def also(t, p):
        p.rot('body', y=5 * SIN(t))
        for i in range(3):
            p.rot(f'swish{i}', y=14 * SIN(t - .16 * (i + 1)))

    quad(name, S([0, .30, .55, .16, .11, .12], [0, .31, .3, .24, .14, .16], [0, .31, -.1, .28, .16, .18], [0, .30, -.5, .22, .14, .15], [0, .28, -.75, .14, .11, .11]),
         S([0, .30, .5, .17, .11, .12], [0, .31, .7, .15, .10, .10], [0, .32, .85, .145, .10, .10]),
         S([0, .33, .85, .150, .09, .10], [0, .32, 1.05, .135, .06, .08], [0, .30, 1.3, .080, .038, .05], [0, .30, 1.5, .078, .038, .042]),
         (.27 * k, .25 * k, .13 * k, .35 * k), (.27 * k, .25 * k, .13 * k, -.50 * k), (.075 * k, .046 * k, .056 * k), paint,
         ((.09 * k, .39 * k, .88 * k), .02 * k, .010 * k, 40, plain('#58592f')), (S([0, .10, -2.05, .012], [0, .09, -2.12, .004]), plain('#58592f')),
         extras, ((.098 * k, .405 * k, 1.015 * k), .022 * k, '#d8b522'), k=.05 * k, displace=plates, nod=2, stride=22, seconds=1.0, also=also)


# ---- small ones ----

def monkey(name='monkey', k=1.):
    S = by(k)

    def paint(c):
        P = c.P / k
        col = fur(c, '#a89a72', '#8a7d58', 160 / k)
        col = mix(col, WHITE, np.maximum(smoothstep(-.1, -.7, c.N[:, 1]) * smoothstep(.2, .26, P[:, 1]), c.tag('brow', .006 * k)))
        col = mix(col, '#2b211d', np.maximum(smoothstep(.215, .232, P[:, 2]) * c.tag('head', .02 * k), smoothstep(.09, .05, P[:, 1])))
        col = mix(col, '#4a3a32', c.tag('muzzle', .004 * k))
        shade(c, col, much=.35)

    def extras(a, s):
        s.add(Loft(S([-.045, .435, .20, .012], [0, .462, .222, .013], [.045, .435, .20, .012]), n=30), bone='head', k=.010 * k, tag='brow')

    quad(name, S([0, .30, .10, .060, .065, .07], [0, .30, 0, .070, .06, .075], [0, .32, -.12, .060, .06, .065], [0, .31, -.20, .035, .04, .045]),
         S([0, .34, .08, .050, .05, .06], [0, .38, .13, .040, .04, .045], [0, .41, .16, .040, .04, .04]),
         S([0, .43, .16, .058, .054, .052], [0, .425, .21, .052, .046, .046], [0, .402, .248, .032, .024, .026]),
         (.050 * k, .27 * k, .14 * k, .09 * k), (.050 * k, .28 * k, .15 * k, -.14 * k), (.032 * k, .019 * k, .022 * k), paint,
         ((.050 * k, .435 * k, .165 * k), .030 * k, .026 * k, 15, ear_two('#3a2c26', '#5b443a')),
         (S([0, .33, -.22, .017], [0, .42, -.35, .016], [0, .60, -.42, .015], [0, .70, -.34, .014], [0, .66, -.26, .008]), plain('#a89a72', '#3a2c26', .9)),
         extras, ((.021 * k, .428 * k, .250 * k), .0115 * k, '#8a4a18'), k=.024 * k, muzzle=(np.array([0, .400, .258]) * k, np.array([.024, .019, .020]) * k), nod=6, seconds=.6)


def pangolin(name='pangolin', k=1.):
    S = by(k)

    def field(Q):
        return scales(-Q[:, 2] - .3 * np.abs(Q[:, 1] - .16), np.arctan2(Q[:, 0], Q[:, 1] - .10 + smoothstep(-.2, -.6, Q[:, 2]) * .08), 26, 2.4)

    def armour(P):
        Q = P / k
        h, _, _ = field(Q)
        return h * .016 * k * smoothstep(.29, .24, Q[:, 2]) * smoothstep(.03, .07, Q[:, 1] + smoothstep(-.3, -.6, Q[:, 2]) * .05)

    def paint(c):
        P = c.P / k
        h, e, cid = field(P)
        col = mix('#8a6238', '#c1935a', cid) * (.66 + .34 * h + .25 * e)[:, None]
        col = mix(col, '#d8b795', np.maximum(smoothstep(.28, .32, P[:, 2]), smoothstep(-.3, -.8, c.N[:, 1])))
        c.rgb = mix(col, '#22150b', smoothstep(.4, .1, c.ao) * .45)
        c.rough[:] = .5

    def extras(a, s):
        rows = [[0, .155, -.17, .075, .068, .068], [0, .10, -.34, .064, .050, .050], [0, .055, -.50, .042, .030, .032], [0, .030, -.64, .012, .012, .012]]
        b = a.chain('swish', 'body', [np.array(r[:3]) * k for r in rows[:3]])
        s.add(Loft(S(*rows), n=80), bone=['body', *b], k=.03 * k, tag='body')

    def also(t, p):
        for i in range(3):
            p.rot(f'swish{i}', y=8 * SIN(t - .15 * i))

    quad(name, S([0, .16, .14, .060, .062, .06], [0, .185, .04, .088, .090, .08], [0, .185, -.08, .092, .094, .085], [0, .16, -.20, .070, .072, .07]),
         S([0, .17, .13, .052, .055, .05], [0, .162, .20, .040, .042, .04], [0, .155, .25, .033, .034, .033]),
         S([0, .155, .25, .034, .034, .032], [0, .142, .30, .026, .025, .024], [0, .122, .365, .013, .013, .012]),
         (.055 * k, .13 * k, .07 * k, .10 * k), (.055 * k, .13 * k, .07 * k, -.12 * k), (.032 * k, .022 * k, .026 * k), paint,
         ((.030 * k, .168 * k, .262 * k), .018 * k, .012 * k, 10, plain('#d8b795')), (S([0, .032, -.63, .008], [0, .028, -.66, .003]), plain('#8a6238')),
         extras, ((.026 * k, .152 * k, .294 * k), .0085 * k, '#1d120c'), k=.022 * k, displace=armour, nod=6, stride=22, seconds=.7, also=also)


def porcupine(name='porcupine', k=1.):
    S = by(k)

    def paint(c):
        col = fur(c, '#4a3c34', '#2f2520', 120 / k, .3)
        col = mix(col, '#8a7466', c.tag('muzzle', .012 * k) * .7)
        shade(c, col)

    def quill(c):
        c.rgb = mix(INK, WHITE, smoothstep(.2, .7, np.sin(c.u * 17 - 1.2) * .5 + .5) * smoothstep(.1, .2, c.u))
        c.rough[:] = .4

    def extras(a, s):
        n = 0
        for i in range(8):
            z = .08 - i * .048
            for j in range(-4, 5):
                x = np.radians(j * 21 + (i % 2) * 10)
                r, up = .115 + .01 * i, np.array([np.sin(x), np.cos(x), 0])
                p0 = np.array([0, .19, z]) + up * r * .75
                d = up * (.55 - .02 * i) + np.array([0, .05, -.62 - .05 * i])
                d /= np.linalg.norm(d)
                long = .16 + .016 * i - .012 * abs(j)
                rows = [[*(p0 + d * long * t + np.array([0, -.03 * t * t, 0])), w] for t, w in ((0, .0055), (.5, .0060), (1, .0008))]
                a.tube(f'quill{n}', S(*rows), 'body', quill, sides=4, segments=4)
                n += 1

    quad(name, S([0, .17, .17, .070, .070, .07], [0, .19, .05, .105, .105, .10], [0, .19, -.10, .115, .115, .11], [0, .17, -.24, .080, .08, .08]),
         S([0, .18, .15, .070, .07, .07], [0, .175, .22, .060, .06, .06], [0, .175, .27, .055, .055, .055]),
         S([0, .18, .27, .056, .055, .055], [0, .172, .32, .046, .042, .044], [0, .155, .375, .030, .026, .028]),
         (.065 * k, .13 * k, .065 * k, .11 * k), (.065 * k, .13 * k, .065 * k, -.14 * k), (.034 * k, .022 * k, .027 * k), paint,
         ((.045 * k, .205 * k, .27 * k), .024 * k, .018 * k, 30, ear_two('#4a3c34', '#8a7466')), (S([0, .17, -.31, .02], [0, .15, -.36, .006]), plain(WHITE, INK)),
         extras, ((.042 * k, .185 * k, .318 * k), .0100 * k, '#1d120c'), k=.028 * k, muzzle=(np.array([0, .152, .378]) * k, np.array([.026, .023, .016]) * k), nod=4, stride=20, seconds=.55, tris=6500)


def aardvark(name='aardvark', k=1.):
    S = by(k)

    def paint(c):
        P = c.P / k
        col = fur(c, '#c79b80', '#a87c64', 90 / k)
        col = mix(col, '#6b4c40', smoothstep(.24, .08, P[:, 1]) * .8)
        col = mix(col, '#e0b3a0', c.tag('muzzle', .01 * k))
        shade(c, col)

    def extras(a, s):
        rows = [[0, .42, -.40, .10, .10, .10], [0, .30, -.60, .070, .065, .065], [0, .18, -.82, .035, .035, .035], [0, .12, -1.0, .008, .008, .008]]
        b = a.chain('swish', 'body', [np.array(r[:3]) * k for r in rows[:3]])
        s.add(Loft(S(*rows), n=60), bone=['body', *b], k=.04 * k, tag='body')

    def also(t, p):
        for i in range(3):
            p.rot(f'swish{i}', y=7 * SIN(t - .15 * i))

    quad(name, S([0, .44, .26, .09, .10, .11], [0, .47, .08, .135, .14, .15], [0, .48, -.14, .155, .16, .16], [0, .45, -.36, .115, .12, .12]),
         S([0, .47, .22, .085, .095, .10], [0, .47, .36, .068, .07, .075], [0, .46, .44, .060, .06, .06]),
         S([0, .47, .44, .062, .060, .06], [0, .45, .52, .055, .047, .05], [0, .38, .66, .032, .028, .03], [0, .34, .75, .028, .025, .025]),
         (.09 * k, .34 * k, .17 * k, .18 * k), (.09 * k, .36 * k, .19 * k, -.24 * k), (.058 * k, .036 * k, .040 * k), paint,
         ((.035 * k, .51 * k, .42 * k), .19 * k, .040 * k, 62, ear_two('#a87c64', '#eebfae')), (S([0, .12, -.99, .006], [0, .11, -1.02, .003]), plain('#a87c64')),
         extras, ((.050 * k, .468 * k, .535 * k), .013 * k, '#1d120c'), k=.045 * k, muzzle=(np.array([0, .338, .752]) * k, np.array([.030, .026, .014]) * k), nod=5, seconds=.75, also=also)


# ---- birds ----

def walker(name, k, body, neck, head, beak, leg, coat, bill, shank, wing=None, tail=None, crest=None, fluff=0., eye='#2a1a10', toes=3, seconds=.8, res=200):
    """body, neck: Loft rows. head: (centre, radii). beak: tube rows. leg: (x, top, knee, thickness)."""
    S = by(k)
    a = Animal(name, tex=1024)
    a.bone('body', 'root', np.array(body[len(body) // 2][:3]) * k)
    b = a.chain('neck', 'body', [np.array(r[:3]) * k for r in neck[:-1]])
    a.bone('head', b[-1], np.array(neck[-1][:3]) * k)
    s = a.solid('body', None, tris=4200, res=res)
    s.add(Loft(S(*body)), bone='body', k=.04 * k, tag='body')
    s.add(Loft(S(*neck), n=80), bone=['body', *b, 'head'], k=.05 * k * body[1][3] / .1, tag='neck')
    (hx, hy, hz), hr = head
    s.add(Ellipsoid(np.array([hx, hy, hz]) * k, np.array(hr) * k), bone='head', k=.02 * k, tag='head')
    if fluff:
        s.displace(lambda P: (streaks(P / k, [0, -.7, -.7], 26, 5) - .5) * fluff * k * smoothstep(neck[0][1] + .12, neck[0][1] - .02, P[:, 1] / k) * smoothstep(leg[1] - .22, leg[1] - .08, P[:, 1] / k))
    x, top, knee, w = leg
    for q, L in both():
        c0 = np.array([q * hr[0] * .82, hy + hr[1] * .22, hz + hr[2] * .25]) * k
        a.eye(s.snap(c0, -hr[0] * k * .06)[0], hr[0] * .34 * k, (q * .92, .1, .35), iris=eye, pupil_size=.62)
        h = a.bone(f'leg{L}0', 'body', (q * x * k, top * k, -.02 * k))
        f = a.bone(f'leg{L}1', h, (q * x * k, knee * k, -.05 * k))
        s.add(Cone(np.array([q * x, top, 0]) * k, np.array([q * x, (top + knee) / 2, -.03]) * k, w * 2.6 * k, w * 1.3 * k), bone=h, k=.03 * k, tag='thigh')
        a.tube(f'shin{L}', S([q * x, (top + knee) / 2 + .02, -.028, w * 1.25], [q * x, knee, -.05, w * 1.15]), h, shank, sides=7)
        a.tube(f'shank{L}', S([q * x, knee, -.05, w * 1.3], [q * x, knee * .5, -.03, w * .85], [q * x, w * .9, 0, w]), f, shank, sides=7)
        for d in ((-24, 0, 24) if toes == 3 else (-9, 14)):
            e = np.array([np.sin(np.radians(d)), 0, np.cos(np.radians(d))]) * w * (6.5 if toes == 3 else 5)
            a.tube(f'toe{L}{d}', S([q * x, w * .9, 0, w * .9], [q * x + e[0] * .6, w * .6, e[2] * .6, w * .75], [q * x + e[0], w * .3, e[2], w * .3]), f, shank, sides=5, segments=4)
        if wing:
            (wx, wy, wz), wr, tilt = wing
            wb = a.bone(f'wing{L}', 'body', np.array([q * wx, wy + wr[1] * .5, wz + wr[2] * .7]) * k)
            s.add(Ellipsoid(np.array([q * wx, wy, wz]) * k, np.array(wr) * k, rot(tilt)), bone=wb, k=.015 * k, tag='wing')
    a.tube('beak', S(*beak), 'head', bill, sides=8, flat=.8)
    if tail:
        n, at, long, wide, spread, tpaint = tail
        for i in range(n):
            t = i / (n - 1) * 2 - 1
            a.feather(f'tail{i}', np.array([at[0] + t * .02, at[1], at[2]]) * k, np.array([at[0] + t * spread, at[1] + long[0] - .04 * abs(t), at[2] - long[1]]) * k, wide * k, (t * .6, 1, .2), 'body', tpaint, thickness=.006 * k)
    if crest:
        crest(a, s)

    def paint(c):
        shade(c, coat(c, c.P / k), much=.35)
    s.paint = paint

    def idle(t, p):
        for i, n in enumerate(b):
            p.rot(n, x=4 * SIN(t + i * .1), y=6 * SIN(t))
        p.rot('head', y=12 * SIN(t + .2))

    def move(t, p):
        p.move('body', y=.012 * top * k * SIN(2 * t))
        p.rot('body', z=2.5 * SIN(t))
        for i, n in enumerate(b):
            p.rot(n, x=(6 if i == 0 else -4) * SIN(2 * t + .1))
        p.rot('head', x=-3 * SIN(2 * t))
        for q, L in both():
            ph = t + (0 if q > 0 else .5)
            p.rot(f'leg{L}0', x=-27 * SIN(ph))
            p.rot(f'leg{L}1', x=52 * max(0, np.cos(2 * np.pi * ph)) ** 1.2)
            if wing:
                p.rot(f'wing{L}', z=q * (5 + 6 * SIN(2 * t)))
    a.animate(idle, seconds=4, fps=10)
    a.clip('move', move, seconds=seconds, fps=24, speed=.5)
    a.save()


def ostrich():
    def coat(c, P):
        st = streaks(P, [0, -.7, -.7], 30, 6)
        col = mix('#2b2422', '#131010', st)
        col = mix(col, WHITE, np.maximum(smoothstep(-.42, -.56, P[:, 2]), c.tag('wing', .02) * smoothstep(-.12, -.28, P[:, 2])))
        bare = np.maximum.reduce([smoothstep(1.50, 1.60, P[:, 1]), c.tag('thigh', .02), c.tag('head', .02)])
        return mix(col, fur(c, '#dca08c', '#c98874', 60), bare)
    walker('ostrich', 1, [[0, 1.30, .36, .12, .14, .14], [0, 1.28, .15, .26, .24, .26], [0, 1.25, -.15, .30, .27, .28], [0, 1.30, -.42, .20, .18, .18], [0, 1.42, -.62, .08, .09, .08]],
           [[0, 1.34, .34, .085], [0, 1.58, .50, .055], [0, 1.90, .50, .042], [0, 2.17, .52, .042]], ((0, 2.21, .55), (.056, .052, .075)), [[0, 2.20, .60, .036], [0, 2.185, .68, .028], [0, 2.17, .74, .008]],
           (.14, 1.08, .60, .034), coat, plain('#d98a6a', '#b86a4c', .5), plain('#dca08c', '#b87a66', .6), wing=((.27, 1.30, -.10), (.055, .17, .30), -8), tail=(9, (0, 1.42, -.55), (.20, .22), .12, .16, plain(WHITE, '#e8dcc6', .9)), fluff=.05, eye='#5b3a1a', toes=2, seconds=.7)


def flamingo():
    def coat(c, P):
        st = streaks(P, [0, -.4, -.9], 60, 6)
        col = mix('#f7a7ad', '#f27f8f', st)
        return mix(col, '#d9405c', c.tag('wing', .01) * smoothstep(.03, -.10, P[:, 2]) * .8)

    def bill(c):
        c.rgb = mix('#f8e4d8', INK, smoothstep(.55, .62, c.u))
        c.rough[:] = .4
    walker('flamingo', 1, [[0, .80, .15, .045, .05, .05], [0, .77, .04, .095, .085, .095], [0, .77, -.10, .085, .080, .085], [0, .80, -.24, .035, .04, .04], [0, .82, -.31, .010, .015, .015]],
           [[0, .82, .14, .038], [0, .96, .25, .025], [0, 1.12, .24, .021], [0, 1.24, .15, .020], [0, 1.315, .18, .021]], ((0, 1.315, .215), (.032, .032, .040)), [[0, 1.31, .245, .020], [0, 1.295, .295, .018], [0, 1.255, .325, .014], [0, 1.225, .328, .004]],
           (.045, .70, .38, .0115), coat, bill, plain('#f08a96', '#e06a7a', .5), wing=((.082, .785, -.06), (.022, .058, .13), 4), eye='#f2c230', seconds=.9)


def vulture():
    def coat(c, P):
        st = streaks(P, [0, -.8, -.5], 50, 5)
        col = mix('#6b5040', '#47342a', st)
        col = mix(col, WHITE, np.maximum(c.tag('ruff', .012), smoothstep(.0, -.5, c.N[:, 1]) * .25))
        bare = np.maximum(smoothstep(.565, .60, P[:, 1]) * smoothstep(.02, .06, P[:, 2]), c.tag('head', .02))
        return mix(col, mix('#e0a493', '#c07c70', noise(P, 24, 2)), bare)

    def ruff(a, s):
        s.add(Torus((0, .545, .085), .052, .026, (0, .8, .6)), bone='neck0', k=.012, tag='ruff')
    walker('vulture', 1, [[0, .52, .10, .06, .06, .07], [0, .46, .04, .115, .10, .13], [0, .40, -.08, .125, .10, .13], [0, .34, -.22, .07, .07, .07], [0, .30, -.32, .02, .03, .03]],
           [[0, .53, .08, .050], [0, .61, .14, .032], [0, .67, .17, .030]], ((0, .69, .195), (.037, .036, .048)), [[0, .69, .23, .025], [0, .69, .27, .022], [0, .67, .30, .016], [0, .645, .302, .004]],
           (.055, .32, .16, .015), coat, plain('#4a4038', INK, .4), plain('#b9a894', '#8a7a68', .7), wing=((.118, .42, -.08), (.030, .115, .18), -38), tail=(6, (0, .32, -.28), (-.10, .16), .06, .06, plain('#3a2a22', INK, .8)), crest=ruff, eye='#8a4a18', seconds=.8)


def guinea_fowl():
    def coat(c, P):
        f1, _, _ = voronoi(P, 42, .35)
        col = mix('#39404e', WHITE, smoothstep(.27, .19, f1) * smoothstep(.36, .32, P[:, 1] - .15 * P[:, 2]))
        col = mix(col, '#4f8fd0', smoothstep(.35, .37, P[:, 1]) * smoothstep(.0, .06, P[:, 2]))
        return mix(col, '#c9382c', c.tag('comb', .004))

    def crest(a, s):
        s.add(Cone((0, .440, .125), (0, .487, .105), .013, .006), bone='head', k=.008, tag='comb')
        for q in (1, -1):
            s.add(Ellipsoid((q * .018, .395, .150), (.006, .016, .010)), bone='head', k=.004, tag='comb')
    walker('guinea_fowl', 1, [[0, .27, .12, .05, .06, .06], [0, .25, .04, .105, .10, .10], [0, .25, -.07, .115, .115, .10], [0, .23, -.18, .065, .07, .06], [0, .20, -.25, .02, .03, .03]],
           [[0, .30, .09, .045], [0, .37, .125, .021], [0, .415, .13, .019]], ((0, .425, .138), (.022, .023, .028)), [[0, .422, .158, .013], [0, .418, .175, .010], [0, .410, .190, .002]],
           (.042, .17, .085, .0095), coat, plain('#c9a07a', '#8a6a4c', .5), plain('#4a4650', '#33303a', .6), wing=((.102, .255, -.05), (.022, .062, .11), -10), crest=crest, eye='#4a2814', seconds=.5)


def crowned_crane():
    def coat(c, P):
        st = streaks(P, [0, -.6, -.8], 50, 6)
        col = mix('#8f98a5', '#6d7683', st)
        col = mix(col, mix(WHITE, '#d9b04a', smoothstep(-.12, -.22, P[:, 2])), c.tag('wing', .012))
        col = mix(col, INK, c.tag('head', .012))
        cheek = smoothstep(.020, .012, np.hypot(P[:, 1] - 1.055, P[:, 2] - .252)) * smoothstep(.016, .022, np.abs(P[:, 0]))
        return mix(col, WHITE, cheek)

    def crest(a, s):
        for i in range(26):
            t, r = i * 2.4, .35 + .65 * ((i * .618) % 1)
            d = np.array([np.sin(t) * r, 1.0, np.cos(t) * r * .8 - .55])
            d /= np.linalg.norm(d)
            o = np.array([0, 1.082, .215])
            a.tube(f'crown{i}', [[*o, .0022], [*(o + d * .06), .0020], [*(o + d * .115), .0034], [*(o + d * .125), .0008]], 'head', plain('#e9b93c', '#f8dc7a', .5), sides=4, segments=4)
        s.add(Ellipsoid((0, .985, .235), (.012, .026, .012)), bone='head', k=.006, tag='wattle')
    walker('crowned_crane', 1, [[0, .66, .14, .05, .06, .06], [0, .63, .04, .100, .09, .10], [0, .62, -.10, .100, .09, .095], [0, .61, -.25, .05, .055, .05], [0, .58, -.34, .015, .02, .02]],
           [[0, .69, .12, .045], [0, .82, .20, .028], [0, .95, .20, .023], [0, 1.03, .21, .023]], ((0, 1.055, .235), (.028, .028, .038)), [[0, 1.05, .265, .015], [0, 1.045, .295, .011], [0, 1.038, .330, .002]],
           (.045, .55, .30, .0125), coat, plain('#3a3a40', INK, .4), plain('#2c2a2e', INK, .6), wing=((.092, .635, -.09), (.024, .070, .17), 6), crest=crest, eye='#bcd8e8', seconds=.8)


def weaver():
    def coat(c, P):
        col = mix('#f8c81c', '#e9a80f', streaks(P, [0, -.4, -.9], 26, 5))
        col = mix(col, '#7a6a24', c.tag('wing', .03) * (.6 + .4 * smoothstep(.3, .7, np.sin(P[:, 2] * 40))))
        return mix(col, INK, c.tag('head', .06) * smoothstep(.34, .42, P[:, 2] - .4 * (P[:, 1] - 1.0)))
    walker('weaver', .1, [[0, .80, .28, .20, .20, .20], [0, .72, .10, .31, .27, .29], [0, .62, -.16, .27, .23, .25], [0, .54, -.42, .12, .12, .12], [0, .50, -.60, .05, .05, .05]],
           [[0, .85, .22, .22], [0, .95, .30, .20], [0, 1.00, .34, .19]], ((0, 1.02, .36), (.20, .195, .22)), [[0, 1.0, .53, .085], [0, .99, .66, .055], [0, .97, .78, .008]],
           (.10, .42, .22, .026), coat, plain('#2f2925', INK, .4), plain('#c98a6a', '#9a6248', .6), wing=((.27, .72, -.06), (.07, .17, .32), -14), tail=(5, (0, .53, -.45), (-.10, .42), .15, .10, plain('#8a7a24', '#5b5018', .8)), eye='#6b2a18', seconds=.4)


MAKE = {f.__name__: f for f in (zebra, giraffe, elephant, rhino, hippo, buffalo, wildebeest, gazelle, warthog, lion, lion_cub, cheetah, hyena, crocodile, monkey, pangolin, porcupine, aardvark, ostrich, flamingo, vulture, guinea_fowl, crowned_crane, weaver)}
MAKE['baby_elephant'] = lambda: elephant('baby_elephant', .42, baby=True)
MAKE['zebra_foal'] = lambda: zebra('zebra_foal', .62, foal=True)

if __name__ == '__main__':
    MAKE[sys.argv.pop(1)]()

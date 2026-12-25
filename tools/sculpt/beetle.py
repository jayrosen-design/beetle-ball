"""The hero of Beetle Ball: a glossy emerald dung beetle, 2 cm long. Anatomy after Floridamon's rainbow scarab, friendlier in the face."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from scipy.spatial.transform import Rotation  # noqa: E402

from kit import *  # noqa: E402,F403

a = Animal('beetle')
CM = .01


def V(*p):
    return np.array(p, float) * CM


def R(*rows):
    return [[k * CM for k in r] for r in rows]


PIV = V(0, .52, .05)
a.bone('body', 'root', PIV)
a.bone('neck', 'body', V(0, .58, .30))
a.bone('head', 'neck', V(0, .56, .74))

DEEP, EMERALD, LIME, GOLD, TEAL = '#0b4a2a', '#18a04a', '#7fdc3f', '#e8c24a', '#0f7f78'


def plain(col, rough=.3):
    def f(c):
        c.rgb[:] = hexc(col)
        c.rough[:] = rough
    return f


# ---- wing cases ----------------------------------------------------------------------------------------
s = a.solid('body', None, tris=3000, res=190, detail=1.1)
s.add(Loft(R([0, .52, .26, .52, .46, .24], [0, .56, .02, .68, .64, .28], [0, .56, -.32, .72, .69, .30], [0, .53, -.64, .62, .57, .28], [0, .49, -.88, .42, .37, .22], [0, .46, -.98, .25, .22, .15]), power=2.2, cap=.6),
      bone='body', k=.03 * CM, tag='shell')
s.add(Ellipsoid(V(0, .40, .30), V(.42, .18, .34)), bone='body', k=.05 * CM, tag='chest')


def angle(P):
    """0 along the middle of the back, 1 at the edge of the wing case, 2 underneath."""
    return np.arctan2(np.abs(P[:, 0]) / (.66 * CM), (P[:, 1] / CM - .50) / .55) * 2 / np.pi


def lines(P):
    k = angle(P) * 5.6
    d = np.abs(k - np.round(k)) * (k > -.1) * (k < 5.7)
    return .55 * np.exp(-(d / .10) ** 2) * (np.round(k) > .5) + np.exp(-(np.abs(P[:, 0]) / (.018 * CM)) ** 2)


def shell_zone(P):
    return smoothstep(.26, .12, P[:, 2] / CM) * smoothstep(1.02, .97, angle(P)) * smoothstep(-1.0, -.86, P[:, 2] / CM)


s.displace(lambda P: -.022 * CM * lines(P) * shell_zone(P))


def shell_paint(c):
    z, an = c.z / CM, angle(c.P)
    n = noise(c.P, 240, 3)
    col = ramp(np.clip(an + (n - .5) * .25, 0, 1.1), [(0, '#2fc255'), (.35, '#1aa64b'), (.75, '#0f7f4c'), (1.05, '#0b5a55')])
    col = mix(col, LIME, smoothstep(.55, .85, noise(c.P + 2, 170, 2)) * .22 * smoothstep(.9, .3, an))
    col = mix(col, '#063a24', np.clip(lines(c.P) * shell_zone(c.P), 0, 1) * .75)
    col = mix(col, GOLD, band(an, .985, .02, .03) * smoothstep(.2, .0, z) * .55)
    belly = smoothstep(1.02, 1.07, an)
    col = mix(col, mix('#2a1c14', '#3d2a1b', n), belly)
    c.rgb = mix(col, '#052014', smoothstep(.5, .15, c.ao) * .5)
    c.rough = .20 + .35 * belly


s.paint = shell_paint

# ---- shield -------------------------------------------------------------------------------------------
h = a.solid('shield', None, tris=2000, res=160, detail=1.4)
h.add(Loft(R([0, .56, .86, .30, .20, .22], [0, .59, .72, .50, .34, .27], [0, .60, .48, .63, .47, .29], [0, .59, .22, .66, .50, .27], [0, .57, .10, .60, .46, .24]), power=2.25, cap=.5), bone='neck', k=.03 * CM, tag='shield')
for q in (1, -1):
    h.cut(Ellipsoid(V(q * .40, .86, .47), V(.05, .05, .05)), k=.06 * CM)


def shield_paint(c):
    x, y, z = np.abs(c.x) / CM, c.y / CM, c.z / CM
    n = noise(c.P, 260, 3)
    top = np.clip((y - .50) / .55 + (n - .5) * .25, 0, 1)
    col = ramp(top, [(0, '#0c5f4a'), (.35, '#159447'), (.75, '#3ccb4f'), (1, '#8be04a')])
    rim = np.clip(band(z, .115, .012, .03) + smoothstep(.80, .86, z), 0, 1) * smoothstep(.45, .55, y)
    col = mix(col, GOLD, rim * .7)
    spots = smoothstep(.62, .85, noise(c.P, 1500, 1)) * .18
    col = mix(col, '#0c5f3a', spots)
    under = smoothstep(-.35, -.7, c.N[:, 1])
    col = mix(col, '#2a1c14', under)
    c.rgb = mix(col, '#052014', smoothstep(.45, .1, c.ao) * .5)
    c.rough = .20 + .35 * under


h.paint = shield_paint

# ---- head: a rounded shovel, a small horn and a smile -------------------------------------------------------------
k_ = a.solid('head', None, tris=2600, res=200, detail=2.0)
k_.add(Loft(R([0, .60, .72, .28, .20, .16], [0, .58, .90, .42, .23, .16], [0, .50, 1.08, .46, .18, .11], [0, .42, 1.24, .38, .10, .07], [0, .375, 1.345, .20, .05, .04]), power=2.4), bone='head', k=.02 * CM, tag='shovel')
k_.add(Loft(R([0, .70, .98, .13], [0, .86, 1.06, .095], [0, 1.02, 1.08, .068], [0, 1.15, 1.03, .044], [0, 1.22, .95, .020]), n=100), bone='head', k=.09 * CM, tag='horn')
for q in (1, -1):
    k_.add(Ellipsoid(V(q * .335, .70, .93), V(.175, .185, .19)), bone='head', k=.05 * CM, tag='lid')
    for i, (x, z) in enumerate(((.10, 1.375), (.27, 1.30))):
        k_.add(Ellipsoid(V(q * x, .375 + .02 * i, z), V(.070, .035, .060)), bone='head', k=.03 * CM, tag='tooth')
k_.add(Ellipsoid(V(0, .36, 1.00), V(.24, .08, .20)), bone='head', k=.03 * CM, tag='mouth')


def head_paint(c):
    x, y, z = np.abs(c.x) / CM, c.y / CM, c.z / CM
    n = noise(c.P, 300, 3)
    col = ramp(np.clip((z - .75) / .60 + (n - .5) * .3, 0, 1), [(0, '#1da04a'), (.45, '#49cf4c'), (.8, '#b9e04c'), (1, GOLD)])
    horn = c.tag('horn', .05 * CM) * smoothstep(.70, .92, y)
    col = mix(col, ramp(np.clip((y - .75) / .45, 0, 1), [(0, '#7fbf3a'), (.4, '#d9a63a'), (1, '#6b3d1c')]), horn)
    col = mix(col, '#0f7a45', c.tag('lid', .015 * CM) * smoothstep(.66, .82, y) * .75)
    under = np.clip(smoothstep(-.25, -.6, c.N[:, 1]) + c.tag('mouth', .01 * CM), 0, 1)
    col = mix(col, '#3a2418', under)
    c.rgb = mix(col, '#06281a', smoothstep(.45, .1, c.ao) * .45)
    c.rough = .22 + .25 * under


k_.paint = head_paint

for q, L in both():
    ctr = V(q * .405, .715, 1.015)
    look = np.array([q * .52, .20, .83])
    look /= np.linalg.norm(look)
    side = np.cross([0, 1, 0], look)
    side /= np.linalg.norm(side)
    upv = np.cross(look, side)
    r = .150 * CM

    def eye(c, ctr=ctr, look=look, side=side, upv=upv, r=r, q=q):
        k = (c.P - ctr) / r
        x, y, f = k @ side, k @ upv, k @ look
        rad = np.hypot(x + q * .10, y - .02)
        iris = mix('#c8741d', '#ffc94d', smoothstep(.35, -.6, y))
        col = mix('#fff8e6', iris, smoothstep(.74, .70, rad))
        col = mix(col, '#2c1206', band(rad, .72, .02, .04) * .8)
        col = mix(col, '#0c0705', smoothstep(.50, .46, rad))
        col = mix(col, '#ffffff', smoothstep(.17, .13, np.hypot(x + q * .10 + .20, y - .24)))
        col = mix(col, '#ffffff', .8 * smoothstep(.08, .05, np.hypot(x + q * .10 - .18, y + .20)))
        c.rgb = np.where((f > -.15)[:, None], col, hexc('#0c0705'))
        c.rough[:] = .05
    a.ball(f'eye{L}', ctr, V(.150, .165, .150), 'head', eye, look=look, n=14, detail=3.4)
    lb = a.bone(f'lid{L}', 'head', ctr)
    # upper eyelid: a slice of shell over the eye that can blink
    u, v = np.linspace(-1, 1, 11), np.linspace(0, 1, 6)
    az, el = u[:, None] * np.radians(100), np.radians(30) + v[None] * np.radians(95)
    D = (np.cos(el) * np.cos(az))[..., None] * look + (np.cos(el) * np.sin(az))[..., None] * side + np.broadcast_to(np.sin(el), (11, 6))[..., None] * upv

    def lid(c):
        c.rgb = mix('#17964a', '#5fd44b', smoothstep(.6, .0, c.v))
        c.rough[:] = .24
    a.sheet(f'lid{L}', ctr + D * V(.172, .188, .172), lb, lid, face=upv, thickness=.012 * CM, detail=1.0)

    b = a.bone(f'ant{L}', 'head', V(q * .30, .44, 1.10))

    def feeler(c):
        c.rgb = mix('#c4591a', '#ffa13a', noise(c.P, 700, 2))
        c.rough[:] = .55
    a.tube(f'ant{L}', R([q * .30, .44, 1.10, .024], [q * .50, .41, 1.19, .022], [q * .66, .44, 1.18, .026]), b, feeler, sides=6, segments=8, detail=.6)
    for i in range(3):  # the leafy fan at its tip
        cb = a.bone(f'club{L}{i}', b, V(q * .66, .44, 1.18))
        a.ball(f'club{L}{i}', V(q * (.755 + .012 * i), .46, 1.195 + .034 * (i - 1)), V(.092, .050, .024), cb, feeler, look=(q, 0, 0), n=8, detail=.8)


def smile(c):
    c.rgb[:] = hexc('#3a1c10')
    c.rough[:] = .5


arc = [[x, .455 + .075 * (abs(x) / .25) ** 1.7, 0] for x in np.linspace(-.25, .25, 9)]
pts = []
for x, y, _ in arc:
    p, nn = k_.snap(V(x, y, 1.30), .002 * CM)
    pts.append([*p, (.013 - .006 * (abs(x) / .25) ** 2) * CM])
a.tube('smile', pts, 'head', smile, sides=5, segments=16, detail=.8)

# ---- legs -------------------------------------------------------------------------------------------------------------
LEGS = {}
g_ = a.solid('legs', None, tris=3000, res=260, detail=.8)


def unit(v):
    return v / np.linalg.norm(v)


for q, L in both():
    m = np.array([q, 1, 1])
    for i, (hip, knee, ank) in enumerate((((.24, .34, .46), (.68, .44, .70), (.86, .045, 1.00)), ((.26, .32, .04), (.86, .46, .06), (1.06, .085, -.10)), ((.22, .32, -.26), (.74, .44, -.60), (1.00, .085, -.98)))):
        leg = f'{"fmh"[i]}{L}'
        hip, knee, ank = np.array(hip) * m, np.array(knee) * m, np.array(ank) * m
        b0 = a.bone(f'leg_{leg}', 'body', V(*hip))
        b1 = a.bone(f'shin_{leg}', b0, V(*knee))
        b2 = a.bone(f'foot_{leg}', b1, V(*ank))
        LEGS[leg] = V(*hip), V(*knee), V(*ank)
        d = unit(ank - knee)
        ref = np.array([q, .25, (.5, 0, -.5)[i]])
        out = unit(ref - d * (ref @ d))
        side = np.cross(d, out)
        g_.add(Loft(R([*hip, .10, .12], [*(hip * .5 + knee * .5), .105, .135], [*(hip * .12 + knee * .88), .072, .09], [*knee, .058, .062])), bone=b0, k=.01 * CM, tag='thigh')
        W0, W1 = ((.060, .125), (.052, .100), (.052, .105))[i]
        g_.add(Loft(R([*knee, W0, .052], [*(knee * .6 + ank * .4), (W0 + W1) * .5, .052], [*(knee * .12 + ank * .88), W1, .050], [*ank, W1 * .75, .042]), up=tuple(side), power=2.3), bone=b1, k=.012 * CM, tag='shin')
        if i == 0:
            for t, l in ((.42, .09), (.68, .11), (.93, .11)):
                p0 = knee + (ank - knee) * t + out * W1 * .5
                g_.add(Cone(V(*p0), V(*(p0 + out * (l + .03) + d * .03)), .050 * CM, .026 * CM), bone=b1, k=.025 * CM, tag='shin')
        else:
            tip = ank + np.array([q * (.20, .17)[i - 1], 0, (-.09, -.23)[i - 1]])
            a.tube(f'toes_{leg}', R([*(ank + d * .02), .042], [*(ank * .6 + tip * .4 - [0, .04, 0]), .040], [*(tip * [1, 0, 1] + [0, .034, 0]), .034]),
                   b2, plain('#4a2c17', .4), sides=7, segments=8, detail=.5)


def leg_paint(c):
    n = noise(c.P, 420, 3)
    col = mix('#5b3519', '#7a4a22', n)
    green = c.tag('thigh', .012 * CM)
    col = mix(col, mix('#146b3c', '#2f9c48', n), green * smoothstep(-.4, .4, c.N[:, 1]))
    c.rgb = mix(col, '#1c0f07', smoothstep(.45, .1, c.ao) * .5)
    c.rough[:] = .32


g_.paint = leg_paint


# ---- movement ----------------------------------------------------------------------------------------------------------
def turn(p, bone, r):
    p.rot(bone, *r.as_euler('xyz', degrees=True))


def stand(p, tilt=(0, 0, 0), shift=(0, 0, 0), feet={}, toe={}, at={}):
    """Tilts (degrees) and shifts (cm) the body; every foot goes to rest + feet[leg], or to the place at[leg] (cm)."""
    rb, T = Rotation.from_euler('xyz', tilt, degrees=True), V(*shift)
    p.rot('body', *tilt)
    p.move('body', *T)
    for leg, (hip, knee, ank) in LEGS.items():
        A, B = knee - hip, ank - knee
        goal = V(*at[leg]) if leg in at else ank + V(*feet.get(leg, (0, 0, 0)))
        v = rb.inv().apply(goal - PIV - T) + PIV - hip
        la, lb = np.linalg.norm(A), np.linalg.norm(B)
        D = np.clip(np.linalg.norm(v), abs(la - lb) * 1.01, (la + lb) * .999)
        n = np.cross(A, B)
        bend = np.arccos(np.clip((D * D - la * la - lb * lb) / (2 * la * lb), -1, 1)) - np.arccos(np.clip(A @ B / la / lb, -1, 1))
        k = Rotation.from_rotvec(n / np.linalg.norm(n) * bend)
        w = A + k.apply(B)
        ax = np.cross(w, v)
        s_ = np.linalg.norm(ax)
        h_ = Rotation.from_rotvec(ax / (s_ + 1e-12) * np.arctan2(s_, w @ v))
        turn(p, f'leg_{leg}', h_)
        turn(p, f'shin_{leg}', k)
        turn(p, f'foot_{leg}', (rb * h_ * k).inv() * Rotation.from_euler('x', toe.get(leg, 0), degrees=True))


def fans(p, t, open_, sweep=1.0, k=1):
    for q, L in both():
        w = np.sin(2 * np.pi * (k * t + (.0 if q > 0 else .3)))
        p.rot(f'ant{L}', y=q * (6 * open_ + 7 * sweep * w), z=q * (12 * open_ + 6 * sweep * np.cos(2 * np.pi * k * t)))
        for i in range(3):
            p.rot(f'club{L}{i}', y=-q * 34 * (i - 1) * open_, z=q * 10 * (i == 1) * open_)


def blink(p, t, *at):
    b = max(np.exp(-((t - k) / .018) ** 2) for k in at) if at else 0
    for q, L in both():
        p.rot(f'lid{L}', x=62 * b)


def idle(t, p):
    w = 2 * np.pi * t
    look = 14 * np.sin(w) * (abs(np.sin(w)) ** .5)
    stand(p, (-4 + 1.5 * np.sin(2 * w), 0, 1.5 * np.sin(w)), (0, .02 * np.sin(2 * w), 0))
    p.rot('neck', x=-3)
    p.rot('head', x=-8 + 3 * np.sin(2 * w + 1), y=look, z=.3 * look)
    fans(p, t, .7 + .3 * np.sin(w), 1, 2)
    blink(p, t, .22, .70, .76)


def push(t, p):
    # facing the ball, chest up: the front legs hand it upwards, the middle and hind legs walk forward.
    # game/js/beetle.js puts the ball where the hands are: 1.10 cm in front, 1.15 cm up
    w = 2 * np.pi * t
    at = {}
    for q, L in both():
        for leg, ph, x, z0, st, lf in (('m', 0, 1.02, .02, .34, .20), ('h', .5, .94, -.92, .36, .20)):
            f = (t + ph + (0 if q > 0 else .5)) % 1
            if f < .58:
                z, y = z0 + st / 2 - st * f / .58, 0
            else:
                g = (f - .58) / .42
                z, y = z0 - st / 2 + st * g * g * (3 - 2 * g), lf * np.sin(np.pi * g)
            at[leg + L] = (q * x, .085 + y, z)
        f = (t + (.25 if q > 0 else .75)) % 1
        off = .14 * max(0, -np.sin(2 * np.pi * f))  # up with the ball, then down in the air
        at['f' + L] = (q * .56, 1.15 - .22 * np.cos(2 * np.pi * f), 1.10 - off)
    stand(p, (-28 + 2 * np.sin(2 * w), 3 * np.sin(w), 4 * np.sin(w)), (.03 * np.sin(w), .26 + .03 * np.sin(2 * w), -.25), at=at)
    p.rot('neck', x=4)
    p.rot('head', x=12 + 3 * np.sin(2 * w + 1), y=-4 * np.sin(w), z=3 * np.sin(w))
    fans(p, t, .8, 1.2)
    blink(p, t, .5)


def cheer(t, p):
    # up on the hind legs, waving, hopping from side to side
    w = 2 * np.pi * t
    hop = abs(np.sin(w))
    at = {}
    for q, L in both():
        at['f' + L] = (q * (.95 + .10 * np.sin(2 * w)), 2.05 + .22 * np.sin(2 * w + (0 if q > 0 else 2)), .55)
        at['m' + L] = (q * 1.12, 1.15 + .16 * np.sin(2 * w + (1 if q > 0 else 3)), .30)
        at['h' + L] = (q * .80, .085 + .20 * hop, -.62)
    stand(p, (-58, 0, 9 * np.sin(w)), (.10 * np.sin(w), .52 + .22 * hop, -.18), at=at)
    p.rot('neck', x=14)
    p.rot('head', x=30, z=-8 * np.sin(w))
    fans(p, t, 1, 2, 2)
    blink(p, t, .5)


a.animate(idle, seconds=5, fps=14)
a.clip('push', push, seconds=.6, fps=30, speed=.01)
a.clip('cheer', cheer, seconds=.9, fps=24)
a.save()

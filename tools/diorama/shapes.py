"""Shapes used on the tiles. One tile unit is 10 m; objects are exaggerated so they read at small sizes."""
import math
from meshkit import Mesh

THICK = 8.0  # height of the coloured base block

INK = '#12304A'
WALL = '#FFF6EA'
P = {}


def proto(fn):
    P[fn.__name__] = fn()
    return fn


@proto
def pine():
    m = Mesh()
    m.cyl(0, 0, 0, .07, .06, .2, 7, '#7A5638')
    m.cyl(0, 0, .13, .31, .13, .36, 13, mask=1, cap=False)
    m.cyl(0, 0, .38, .235, .075, .32, 13, mask=1, cap=False)
    m.cyl(0, 0, .62, .155, 0, .38, 13, mask=1)
    return m


@proto
def tree():
    m = Mesh()
    m.cyl(0, 0, 0, .1, .08, .5, 7, '#7A5638')
    m.ball(0, 0, .98, .62, .62, .6, 12, 8, mask=1, lump=.09, seed=1)
    return m


@proto
def bush():
    m = Mesh()
    m.ball(0, 0, .42, .62, .62, .5, 10, 6, mask=1, lump=.08, seed=2)
    return m


@proto
def orange():
    m = Mesh()
    m.cyl(0, 0, 0, .1, .08, .4, 7, '#7A5638')
    m.ball(0, 0, .8, .58, .58, .52, 12, 8, mask=1, lump=.05, seed=3)
    for i in range(9):
        a = i * 2.39996
        z = .15 + .62 * ((i * .37) % 1)
        r = math.sqrt(1 - z * z)
        m.ball(.56 * r * math.cos(a), .56 * r * math.sin(a), .8 + .5 * z, .085, .085, .085, 6, 4, '#FF9D2E')
    return m


@proto
def tuft():
    m = Mesh()
    for i in range(6):
        a = i * 1.047 + .3 * (i % 2)
        x, y = .2 * math.cos(a), .2 * math.sin(a)
        k = 1 if i % 2 else .72
        m.add([(x - .1, y, 0), (x + .1, y, 0), (x, y + .1, 0), (x * 2.6, y * 2.6, k)], [(0, 1, 3), (1, 2, 3), (2, 0, 3)], mask=1)
    m.add([(-.1, 0, 0), (.1, 0, 0), (0, .12, 0), (0, 0, 1.15)], [(0, 1, 3), (1, 2, 3), (2, 0, 3)], mask=1)
    return m


@proto
def rock():
    m = Mesh()
    m.ball(0, 0, .25, .6, .48, .42, 7, 4, mask=1, lump=.2, seed=4)
    m.parts[-1]['s'] = False
    return m


@proto
def flower():
    m = Mesh()
    m.ball(0, 0, .5, .3, .3, .22, 6, 4, mask=1)
    return m


@proto
def ridge():
    """Unit furrow: length 1 along x, width 1, height 1."""
    m = Mesh()
    k = 5
    prof = [(math.cos(math.pi * i / k) * .5, math.sin(math.pi * i / k)) for i in range(k + 1)]
    v = [(-.5, y, z) for y, z in prof] + [(.5, y, z) for y, z in prof]
    f = [(i, i + 1, k + 2 + i, k + 1 + i) for i in range(k)]
    m.add(v, f, mask=1, smooth=True)
    m.add(v[:k + 1], [tuple(range(k + 1))[::-1]], mask=1)
    m.add(v[k + 1:], [tuple(range(k + 1))], mask=1)
    return m


@proto
def bale():
    m = Mesh()
    n = 14
    ring = [(math.cos(2 * math.pi * i / n), math.sin(2 * math.pi * i / n)) for i in range(n)]
    v = [(-.5, y * .5, .5 + z * .5) for y, z in ring] + [(.5, y * .5, .5 + z * .5) for y, z in ring]
    m.add(v, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], mask=1, smooth=True)
    m.add(v[:n], [tuple(range(n))[::-1]], '#C98F1F')
    m.add(v[n:], [tuple(range(n))], '#C98F1F')
    return m


@proto
def house():
    m = Mesh()
    m.box(0, 0, 0, 1, 1.25, .62, WALL)
    m.gable(0, 0, .6, 1, 1.25, .52, .1, mask=1)
    m.box(.22, .38, .82, .14, .14, .42, '#C9BBAE')
    for x in (-.24, .24):
        m.box(x, -.626, .24, .2, .01, .22, INK)
    for y in (-.32, .06, .4):
        for sx in (-1, 1):
            m.box(sx * .501, y, .24, .01, .2, .22, INK)
    return m


@proto
def block():
    """Apartment block."""
    m = Mesh()
    m.box(0, 0, 0, 1, 2.2, 1.35, WALL)
    m.box(0, 0, 1.35, 1.06, 2.26, .09, mask=1)
    m.box(.1, .5, 1.44, .34, .4, .16, '#EFE3D6')
    for k in range(3):
        z = .2 + k * .4
        for y in (-.82, -.41, 0, .41, .82):
            for sx in (-1, 1):
                m.box(sx * .501, y, z, .01, .22, .2, INK)
        for x in (-.24, .24):
            for sy in (-1, 1):
                m.box(x, sy * 1.101, z, .2, .01, .2, INK)
    return m


@proto
def sawshed():
    """Factory hall with a sawtooth roof; 1 x 1 footprint."""
    m = Mesh()
    m.box(0, 0, 0, 1, 1, .3, '#F6F3FB')
    n = 5
    for i in range(n):
        x0, x1 = -.5 + i / n, -.5 + (i + 1) / n
        m.extrude([(x0, .3), (x1, .3), (x1, .3), (x0 + .012, .47)], -.5, .5, mask=1)
        m.add([(x0 + .008, -.47, .32), (x0 + .008, .47, .32), (x0 + .012, .47, .455), (x0 + .012, -.47, .455)], [(3, 2, 1, 0)], INK)
    for y in (-.3, 0, .3):
        m.box(.501, y, 0, .006, .17, .19, INK)
    for x in (-.34, -.1, .14, .38):
        m.box(x - .02, -.501, 0, .14, .006, .18, '#8B87A3')
    return m


@proto
def flatshed():
    m = Mesh()
    m.box(0, 0, 0, 1, 1, .3, '#F6F3FB')
    m.box(0, 0, .3, 1.02, 1.02, .035, mask=1)
    for x in (-.3, -.1, .1, .3):
        m.box(x, 0, .335, .07, .74, .02, '#EAF4FB')
    for x in (-.32, 0, .32):
        m.box(x, -.501, 0, .2, .006, .2, '#8B87A3')
    m.box(.36, .36, .335, .16, .14, .07, '#D8D3E6')
    return m


@proto
def silo():
    m = Mesh()
    m.cyl(0, 0, 0, .5, .5, 1.7, 18, '#F3F1F8', cap=False)
    m.cyl(0, 0, 1.7, .52, .1, .3, 18, mask=1)
    m.cyl(0, 0, .55, .512, .512, .06, 18, mask=1, cap=False)
    m.cyl(0, 0, 1.15, .512, .512, .06, 18, mask=1, cap=False)
    return m


@proto
def tank():
    m = Mesh()
    m.cyl(0, 0, 0, .5, .5, .42, 20, '#F3F1F8')
    m.cyl(0, 0, .42, .47, .05, .07, 20, mask=1)
    return m


@proto
def chimney():
    m = Mesh()
    for i in range(5):
        r0, r1 = .5 - i * .05, .5 - (i + 1) * .05
        m.cyl(0, 0, i * .2, r0, r1, .2, 14, '#FFFFFF' if i % 2 == 0 else '#8F6BC9', cap=(i == 4))
    m.cyl(0, 0, 1.0, .18, .18, .004, 10, INK)
    return m


@proto
def crate():
    """Shipping container, length 1 along x."""
    m = Mesh()
    m.box(0, 0, 0, 1, .4, .42, mask=1)
    return m


@proto
def car():
    m = Mesh()
    m.box(0, 0, .1, 1, .46, .24, mask=1)
    m.box(-.05, 0, .34, .56, .4, .19, INK, taper=.86)
    m.box(-.05, 0, .5, .44, .34, .035, mask=1)
    for x in (-.3, .3):
        for y in (-.2, .2):
            m.cyl(x, y, 0, .1, .1, .16, 8, '#22303C')
    return m


@proto
def truck():
    m = Mesh()
    m.box(-.14, 0, .12, .72, .26, .32, '#FFFFFF')
    m.box(-.14, 0, .44, .72, .26, .01, '#EEF1F5')
    m.box(.36, 0, .08, .22, .25, .27, mask=1)
    m.box(.43, 0, .2, .09, .235, .1, INK)
    for x in (-.4, -.28, .36):
        for y in (-.1, .1):
            m.cyl(x, y, 0, .055, .055, .1, 7, '#22303C')
    return m


@proto
def tractor():
    m = Mesh()
    m.box(.16, 0, .28, .6, .3, .26, mask=1)
    m.box(-.2, 0, .34, .36, .42, .42, INK, taper=.9)
    m.box(-.2, 0, .74, .4, .46, .05, mask=1)
    for y in (-.3, .3):
        m.ball(-.24, y, .26, .26, .08, .26, 12, 8, '#22303C')
        m.ball(.32, y * .8, .16, .16, .06, .16, 10, 6, '#22303C')
    return m


@proto
def sheep():
    m = Mesh()
    m.ball(0, 0, .5, .46, .32, .32, 9, 6, '#FFFFFF', lump=.06, seed=2)
    m.ball(.46, 0, .62, .15, .12, .14, 7, 5, '#2E3A44')
    for x in (-.22, .22):
        for y in (-.13, .13):
            m.box(x, y, 0, .07, .07, .28, '#2E3A44')
    return m


@proto
def barn():
    m = Mesh()
    m.box(0, 0, 0, 1, 1.5, .55, '#FFF6EA')
    m.gable(0, 0, .53, 1, 1.5, .4, .07, mask=1)
    m.box(0, -.751, 0, .42, .01, .4, INK)
    for y in (-.42, 0, .42):
        m.box(.501, y, .2, .01, .2, .16, INK)
    return m


@proto
def post():
    m = Mesh()
    m.box(0, 0, 0, .22, .22, 1, '#FFFFFF')
    return m


@proto
def rail():
    """Fence rail / guard rail, unit length along x."""
    m = Mesh()
    m.box(0, 0, 0, 1, 1, 1, mask=1)
    return m


@proto
def barge():
    m = Mesh()
    v = [(-.5, -.13, .13), (.36, -.13, .13), (.5, 0, .15), (.36, .13, .13), (-.5, .13, .13),
         (-.47, -.105, 0), (.34, -.105, 0), (.44, 0, 0), (.34, .105, 0), (-.47, .105, 0)]
    m.add(v, [(0, 1, 2, 3, 4), (5, 6, 1, 0), (6, 7, 2, 1), (7, 8, 3, 2), (8, 9, 4, 3), (9, 5, 0, 4)], INK)
    m.box(-.37, 0, .13, .14, .17, .15, '#FFFFFF')
    m.box(-.37, 0, .28, .16, .19, .02, mask=1)
    for i, x in enumerate((-.19, -.03, .13, .27)):
        m.box(x, 0, .13, .14, .17, .1, ('#FFFFFF', '#F5C242', '#E2513A', '#FFFFFF')[i])
    return m


@proto
def sail():
    m = Mesh()
    v = [(-.5, -.17, .16), (.2, -.17, .16), (.55, 0, .19), (.2, .17, .16), (-.5, .17, .16),
         (-.42, -.1, 0), (.2, -.1, 0), (.4, 0, 0), (.2, .1, 0), (-.42, .1, 0)]
    m.add(v, [(0, 1, 2, 3, 4), (5, 6, 1, 0), (6, 7, 2, 1), (7, 8, 3, 2), (8, 9, 4, 3), (9, 5, 0, 4)], '#FFFFFF')
    m.box(.06, 0, .16, .025, .025, 1.25, INK)
    for a, b, c in (((.02, .02, .28), (-.5, .16, .28), (.04, .02, 1.36)), ((.1, 0, .26), (.52, -.03, .26), (.08, 0, 1.2))):
        aft = b[0] < 0
        for bulge, flip in ((.1 if aft else -.095, not aft), (.085 if aft else -.08, aft)):
            f = [(0, 1, 3), (1, 2, 3), (2, 0, 3)]
            m.add([a, b, c, (b[0] * .5 + a[0] * .5, bulge, .6)], [q[::-1] for q in f] if flip else f, mask=1, smooth=True)
    return m


@proto
def lighthouse():
    m = Mesh()
    for i in range(4):
        r0, r1 = .5 - i * .06, .5 - (i + 1) * .06
        m.cyl(0, 0, i * .55, r0, r1, .55, 16, '#FFFFFF' if i % 2 == 0 else '#E2513A', cap=(i == 3))
    m.cyl(0, 0, 2.2, .36, .36, .07, 16, INK)
    m.cyl(0, 0, 2.27, .19, .19, .34, 12, '#FFE9A6')
    m.cyl(0, 0, 2.61, .29, 0, .28, 14, INK)
    return m


@proto
def pole():
    m = Mesh()
    m.cyl(0, 0, 0, .05, .035, 1, 6, '#E9EDF2')
    m.box(.16, 0, .97, .34, .05, .035, '#E9EDF2')
    m.box(-.16, 0, .97, .34, .05, .035, '#E9EDF2')
    return m


@proto
def deck():
    """Bridge deck with parapets: 1 long (x), 1 wide (y)."""
    m = Mesh()
    m.box(0, 0, 0, 1, 1, 1, '#E8EBF0')
    m.box(0, 0, 1, 1, .8, .04, '#8791A0')
    return m


@proto
def pier():
    m = Mesh()
    m.box(0, 0, 0, 1, 1, 1, '#CDD3DB')
    return m


@proto
def ramp():
    """Embankment: full height at x=+.5, zero at x=-.5; road on top."""
    m = Mesh()
    v = [(-.5, -.5, 0), (.5, -.8, 0), (.5, .8, 0), (-.5, .5, 0), (.5, -.5, 1), (.5, .5, 1)]
    m.add(v, [(0, 1, 4), (1, 2, 5, 4), (2, 3, 5), (3, 2, 1, 0)], mask=1)
    m.add([(-.5, -.5, .01), (.5, -.5, 1.01), (.5, .5, 1.01), (-.5, .5, .01)], [(0, 1, 2, 3)], mask=1)
    m.add([(-.5, -.4, .03), (.5, -.4, 1.03), (.5, .4, 1.03), (-.5, .4, .03)], [(0, 1, 2, 3)], '#8791A0')
    return m


@proto
def plank():
    m = Mesh()
    m.box(0, 0, 0, 1, 1, 1, '#C79A66')
    return m


@proto
def puff():
    m = Mesh()
    m.ball(0, 0, 0, .5, .5, .5, 14, 10, '#FFFFFF')
    return m


@proto
def mound():
    m = Mesh()
    m.ball(0, 0, 0, 1, 1, 1, 30, 14, mask=1, zmin=0)
    return m


def rounded(width, radius, steps=8):
    """Rounded square outline, counter-clockwise, centred on the origin."""
    pts = []
    k = width / 2 - radius
    for cx, cy, a0 in ((k, k, 0), (-k, k, 90), (-k, -k, 180), (k, -k, 270)):
        for i in range(steps + 1):
            a = math.radians(a0 + 90 * i / steps)
            pts.append((cx + radius * math.cos(a), cy + radius * math.sin(a)))
    return pts


def base_rings(profile, steps, size=64.0, radius=2.6):
    """Outline of the base block at each (inset, height) of the profile."""
    return [[(x * (1 - 2 * inset / size), y * (1 - 2 * inset / size), z) for x, y in rounded(size, radius, steps)]
            for inset, z in profile]


BEVEL = .55
PROFILE = [(0, -THICK), (0, -THICK * .5), (0, -BEVEL), (BEVEL * .3, -BEVEL * .3), (BEVEL, 0)]


def base_mesh(col='#ffffff', mask=1, steps=5, closed=False):
    """Coloured base block; the ground picture sits inside the bevel."""
    rings = base_rings(PROFILE, steps)
    n = len(rings[0])
    m = Mesh()
    m.add([p for ring in rings for p in ring],
          [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(len(rings) - 1) for i in range(n)],
          col, mask, True)
    if closed:
        m.add(rings[0], [tuple(range(n))[::-1]], col, mask)
    return m, rings[-1]


P['body'], BODY_TOP = base_mesh()

"""Ten land-cover tiles. Each returns (paint, items); coordinates are 0..64, y points north."""
import math
import random

T = 64
WEB = False  # the web version animates water in the shader, so painted ripples are left out
CLASSES = ['AnnualCrop', 'Forest', 'HerbaceousVegetation', 'Highway', 'Industrial',
           'Pasture', 'PermanentCrop', 'Residential', 'River', 'SeaLake']
CLASS_COLOR = dict(AnnualCrop='#F5C242', Forest='#23704A', HerbaceousVegetation='#86B65C', Highway='#D9457F',
                   Industrial='#8F6BC9', Pasture='#C5D86D', PermanentCrop='#E88B2E', Residential='#E2513A',
                   River='#3E9BE9', SeaLake='#1C4FA0')


# ---------- helpers ----------
def rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def bend(y, row=1):
    """Shared S-curve: river and highway follow the same line on purpose."""
    Y = y + (row - 1) * T
    return 32 + 9.5 * math.sin(2 * math.pi * (Y - 5) / 118)


def bend_angle(y, row=1):
    d = (bend(y + .1, row) - bend(y - .1, row)) / .2
    return math.atan2(1, d)


def curve(off=0.0, row=1, n=70, y0=-3, y1=67):
    pts = []
    for i in range(n + 1):
        y = y0 + (y1 - y0) * i / n
        a = bend_angle(y, row)
        pts.append((bend(y, row) + off * math.sin(a), y - off * math.cos(a)))
    return pts


def poisson(rng, r, box=(2.5, 2.5, 61.5, 61.5), ok=lambda x, y: True, tries=9000, cap=9999):
    out = []
    x0, y0, x1, y1 = box
    for _ in range(tries):
        x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
        if not ok(x, y):
            continue
        if all((x - a) ** 2 + (y - b) ** 2 >= r * r for a, b in out):
            out.append((x, y))
            if len(out) >= cap:
                break
    return out


def inside(poly, x, y):
    c = False
    j = len(poly) - 1
    for i in range(len(poly)):
        xi, yi = poly[i]; xj, yj = poly[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            c = not c
        j = i
    return c


def seg_dist(px, py, a, b):
    ax, ay = a; bx, by = b
    dx, dy = bx - ax, by - ay
    l = dx * dx + dy * dy or 1
    t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / l))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)


def path_dist(px, py, pts):
    return min(seg_dist(px, py, a, b) for a, b in zip(pts, pts[1:]))


def it(p, x, y, z=0, s=1, c='#ffffff', rz=0.0, sx=None, sy=None, sz=None, dyn=0):
    return dict(p=p, x=x, y=y, z=z, sx=sx if sx is not None else s, sy=sy if sy is not None else s,
                sz=sz if sz is not None else s, c=c, rz=rz, dyn=dyn)


def poly(g, pts, col, a=1.0):
    g.move_to(*pts[0])
    for p in pts[1:]:
        g.line_to(*p)
    g.close_path()
    g.set_source_rgba(*rgb(col), a)
    g.fill()


def line(g, pts, w, col, a=1.0, dash=None, off=0, cap=1):
    g.save()
    g.set_line_cap(cap); g.set_line_join(1); g.set_line_width(w)
    if dash:
        g.set_dash(dash, off)
    g.move_to(*pts[0])
    for p in pts[1:]:
        g.line_to(*p)
    g.set_source_rgba(*rgb(col), a)
    g.stroke()
    g.restore()


def spline(pts, k=10):
    """Catmull-Rom samples through an open list of points."""
    P = [pts[0]] + list(pts) + [pts[-1]]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1:i + 3]
        for j in range(k):
            t = j / k
            out.append(tuple(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
                             for a, b, c, d in zip(p0, p1, p2, p3)))
    return out + [tuple(pts[-1])]


def stripes(g, pts, ang, gap, w, col, a=1.0):
    g.save()
    g.move_to(*pts[0])
    for p in pts[1:]:
        g.line_to(*p)
    g.close_path(); g.clip()
    cx = sum(p[0] for p in pts) / len(pts); cy = sum(p[1] for p in pts) / len(pts)
    g.translate(cx, cy); g.rotate(ang)
    k = -60
    while k < 60:
        g.move_to(-80, k); g.line_to(80, k); k += gap
    g.set_line_width(w); g.set_source_rgba(*rgb(col), a); g.stroke()
    g.restore()


def blot(g, rng, col, n, r0, r1, a=.35, box=(0, 0, 64, 64)):
    for _ in range(n):
        x, y = rng.uniform(box[0], box[2]), rng.uniform(box[1], box[3])
        r = rng.uniform(r0, r1)
        k = 9
        ph = rng.random() * 6
        pts = [(x + r * (1 + .28 * math.sin(2 * i + ph)) * math.cos(2 * math.pi * i / k),
                y + r * (1 + .28 * math.cos(3 * i + ph)) * math.sin(2 * math.pi * i / k)) for i in range(k)]
        smooth(g, pts, col, a)


def smooth(g, pts, col, a=1.0, stroke=None):
    """Closed Catmull-Rom blob."""
    n = len(pts)
    g.move_to(*pts[0])
    for i in range(n):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]
        g.curve_to(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6,
                   p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1])
    g.set_source_rgba(*rgb(col), a)
    if stroke:
        g.set_line_width(stroke); g.stroke()
    else:
        g.fill()


def rows_in(pts, ang, gap, step=None, margin=1.2):
    """Row segments (cx, cy, length, angle) clipped to a polygon; or points along the rows if step is given."""
    cx = sum(p[0] for p in pts) / len(pts); cy = sum(p[1] for p in pts) / len(pts)
    c, s = math.cos(ang), math.sin(ang)
    out = []
    k = -60
    while k < 60:
        ts = [t * .25 for t in range(-320, 321) if inside(pts, cx + t * .25 * c - k * s, cy + t * .25 * s + k * c)]
        if ts:
            a, b = ts[0] + margin, ts[-1] - margin
            if b - a > 1.5:
                if step:
                    t = a + step * .3
                    while t <= b:
                        out.append((cx + t * c - k * s, cy + t * s + k * c)); t += step
                else:
                    m = (a + b) / 2
                    out.append((cx + m * c - k * s, cy + m * s + k * c, b - a, ang))
        k += gap
    return out


# ---------- tiles ----------
GREENS = ['#3F9E63', '#4DAE6C', '#358F57', '#63B971', '#78C47A']
PINES = ['#2A8056', '#378F62', '#217049', '#459B6B']


def forest(seed=1, row=1):
    rng = random.Random(100 + seed)
    trail = [(-3, 14 + 5 * (seed % 3)), (12, 19), (24, 31), (40, 34), (52, 45), (67, 50)]
    if seed % 2 == 0:
        trail = [(x, 60 - y) for x, y in trail]
    trail = spline(trail)

    def paint(g):
        poly(g, [(0, 0), (64, 0), (64, 64), (0, 64)], '#3B8A5A')
        blot(g, rng, '#2C7549', 26, 3, 9, .5)
        blot(g, rng, '#57A268', 14, 2, 5, .45)
        line(g, trail, 2.5, '#E3CFA0'); line(g, trail, 1.3, '#D2B984')
    items = []
    for x, y in poisson(rng, 4.25, ok=lambda x, y: path_dist(x, y, trail) > 2.9):
        n = math.sin(x * .11 + seed) + math.cos(y * .13 - seed) + rng.uniform(-.7, .7)
        if n > -.25:
            h = rng.uniform(7.2, 11.8)
            items.append(it('pine', x, y, s=h * .98, sz=h, c=rng.choice(PINES), rz=rng.random() * 6))
        else:
            s = rng.uniform(3.9, 5.4)
            items.append(it('tree', x, y, s=s, c=rng.choice(GREENS), rz=rng.random() * 6))
    return paint, items


def annual(seed=1, row=1):
    rng = random.Random(200 + seed)
    A = [(0, 0), (23, 0), (27, 27), (0, 30)]
    B = [(23, 0), (64, 0), (64, 20), (27, 27)]
    C = [(0, 30), (27, 27), (32.5, 64), (0, 64)]
    D = [(27, 27), (64, 20), (64, 43), (30, 47.5)]
    E = [(30, 47.5), (64, 43), (64, 64), (32.5, 64)]
    fl = (lambda P: [(64 - x, y) for x, y in P][::-1]) if seed % 2 == 0 else (lambda P: P)
    A, B, C, D, E = map(fl, (A, B, C, D, E))
    sg = -1 if seed % 2 == 0 else 1
    aA, aB, aC, aD, aE = 1.46 * sg, -.185 * sg, -.12 * sg, -.13 * sg, -.13 * sg

    def paint(g):
        poly(g, [(0, 0), (64, 0), (64, 64), (0, 64)], '#9BB95A')
        poly(g, A, '#EBB338'); stripes(g, A, aA, 2.1, .5, '#C98F22', .5)
        poly(g, B, '#8FC05B'); stripes(g, B, aB, 2.5, .8, '#B98A5E', .55)
        poly(g, C, '#B07A4C'); stripes(g, C, aC, 2, .7, '#94623A', .7)
        poly(g, D, '#F3D98B'); stripes(g, D, aD, 3.6, 1.7, '#EBCB70', .8)
        poly(g, E, '#F7CB3B')
        for P in (A, B, C, D, E):
            line(g, P + [P[0]], 1.3, '#A9C46C')
        line(g, [fl([(23, 0)])[0], fl([(27, 27)])[0], fl([(32.5, 64)])[0]], 1.7, '#E9D3A4')
    items = []
    for x, y, l, a in rows_in(A, aA, 2.1, margin=1.4):
        items.append(it('ridge', x, y, sx=l, sy=1.75, sz=1.7, c=rng.choice(['#F2BE44', '#EDB437', '#F6C957']), rz=a))
    for x, y, l, a in rows_in(B, aB, 2.5, margin=1.3):
        items.append(it('ridge', x, y, sx=l, sy=1.35, sz=.95, c=rng.choice(['#6FAE4C', '#7CBA55', '#64A344']), rz=a))
    for x, y, l, a in rows_in(C, aC, 2.0, margin=1.3):
        items.append(it('ridge', x, y, sx=l, sy=1.5, sz=.6, c=rng.choice(['#A86F42', '#B27A4B', '#9C653A']), rz=a))
    for x, y, l, a in rows_in(E, aE, 1.55, margin=1.1):
        items.append(it('ridge', x, y, sx=l, sy=1.9, sz=2.1, c=rng.choice(['#FFD23F', '#FBC92E', '#FFDA5C']), rz=a))
    for i, (x, y) in enumerate(rows_in(D, aD, 6.4, step=7.6, margin=3.5)):
        items.append(it('bale', x + rng.uniform(-.8, .8), y + rng.uniform(-.6, .6), s=2.7, c='#E9B23A', rz=aD + rng.uniform(-.5, .5)))
    tx, ty = fl([(25.2, 14)])[0]
    items.append(it('tractor', tx, ty, .1, s=4.6, c='#E2513A', rz=1.42 * sg))
    for x, y in ((29.6, 45), (28, 33), (31.4, 58)):
        x, y = fl([(x, y)])[0]
        items.append(it('tree', x, y, s=rng.uniform(3.6, 4.6), c=rng.choice(GREENS)))
    return paint, items


def permanent(seed=1, row=1):
    rng = random.Random(300 + seed)
    L = [(0, 0), (40, 0), (34, 64), (0, 64)]
    R = [(43, 0), (64, 0), (64, 64), (37, 64)]
    aL, aR = .16, 1.475

    def paint(g):
        poly(g, [(0, 0), (64, 0), (64, 64), (0, 64)], '#E6A55C')
        stripes(g, L, aL, 5.6, 2.6, '#C9BE6A', .75)
        stripes(g, L, aL, 5.6, .5, '#D08E48', .5)
        poly(g, R, '#DD9850'); stripes(g, R, aR, 3.35, 1.2, '#EDB878', .8)
        line(g, [(41.6, -2), (35.4, 66)], 3, '#F6DDB2')
        line(g, [(41.6, -2), (35.4, 66)], .5, '#E3BE88', .8)
    items = []
    for x, y in rows_in(L, aL, 5.6, step=5.5, margin=2.6):
        items.append(it('orange', x + rng.uniform(-.25, .25), y + rng.uniform(-.25, .25), s=rng.uniform(3.7, 4.25),
                        c=rng.choice(['#5E9E46', '#6BAA4D', '#549440']), rz=rng.random() * 6))
    for x, y, l, a in rows_in(R, aR, 3.35, margin=2):
        k = max(2, int(l / 2.05))
        for i in range(k):
            t = (-l / 2) + l * (i + .5) / k
            items.append(it('bush', x + t * math.cos(a), y + t * math.sin(a), sx=1.95, sy=1.35, sz=2.5,
                            c=rng.choice(['#7FA63C', '#8BB246', '#729A34']), rz=a))
    return paint, items


def pasture(seed=1, row=1):
    rng = random.Random(400 + seed)
    H = [[(-1, 39), (17, 37), (38, 33.5), (65, 39)], [(35, -1), (38, 33.5)], [(17, 65), (19.5, 37)]]
    pond = [(50, 9), (56, 12), (55, 18), (48, 20), (43, 16), (44, 11)]

    def paint(g):
        poly(g, [(0, 0), (64, 0), (64, 64), (0, 64)], '#CFE07A')
        poly(g, [(-1, 39), (17, 37), (38, 33.5), (35, -1), (-1, -1)], '#C2D867')
        poly(g, [(17, 65), (19.5, 37), (-1, 39), (-1, 65)], '#DCE992')
        blot(g, rng, '#B4CC5A', 22, 2, 6, .35)
        blot(g, rng, '#E3EEA0', 14, 2, 5, .4)
        smooth(g, pond, '#EBDDAA'); smooth(g, [(50 + (x - 50) * .86, 14.4 + (y - 14.4) * .84) for x, y in pond], '#6FC0EA')
        line(g, spline([(66, 48), (57, 47.5), (52, 46), (50, 42), (43, 37)]), 1.9, '#EBD9AC')
    items = []
    for h in H:
        L = sum(math.dist(a, b) for a, b in zip(h, h[1:]))
        n = int(L / 1.75)
        for i in range(n + 1):
            d = L * i / n
            for a, b in zip(h, h[1:]):
                s = math.dist(a, b)
                if d <= s + 1e-6:
                    x, y = a[0] + (b[0] - a[0]) * d / s, a[1] + (b[1] - a[1]) * d / s
                    break
                d -= s
            if not (1 < x < 63 and 1 < y < 63) or rng.random() < .05:
                continue
            items.append(it('bush', x + rng.uniform(-.3, .3), y + rng.uniform(-.3, .3), s=rng.uniform(2.1, 3.2),
                            c=rng.choice(['#5E9A49', '#6CA853', '#508B3F']), rz=rng.random() * 6))
    for x, y in ((8, 38.6), (30, 35), (36.4, 12), (18.3, 52), (59, 37.8), (47, 24)):
        items.append(it('tree', x, y, s=rng.uniform(4.6, 6), c=rng.choice(GREENS), rz=rng.random() * 6))
    hd = lambda x, y: min(path_dist(x, y, h) for h in H) > 3 and not inside([(41, 8), (58, 8), (58, 22), (41, 22)], x, y) \
        and not inside([(42, 42), (62, 42), (62, 60), (42, 60)], x, y)
    for x, y in poisson(rng, 4.6, (4, 4, 60, 60), hd, cap=24):
        items.append(it('sheep', x, y, s=rng.uniform(2.5, 3), rz=rng.random() * 6.28))
    items.append(it('barn', 51, 53.5, s=7.4, c='#6C7F8F', rz=-.18))
    for (x0, y0), (x1, y1) in (((43, 47.4), (44.5, 60)), ((44.5, 60), (59.5, 57.6)), ((59.5, 57.6), (58.6, 50.5))):
        L = math.dist((x0, y0), (x1, y1)); a = math.atan2(y1 - y0, x1 - x0); n = int(L / 2.4)
        for i in range(n + 1):
            items.append(it('post', x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, sx=1.7, sy=1.7, sz=1.35))
        for z in (.55, 1.0):
            items.append(it('rail', (x0 + x1) / 2, (y0 + y1) / 2, z, sx=L, sy=.17, sz=.2, rz=a))
    return paint, items


def herb(seed=1, row=1):
    rng = random.Random(500 + seed)
    mounds = [(15, 49, 13.5, 11.5, 5.0), (47, 50, 14, 11, 4.2), (49, 19.5, 13, 13, 5.4), (17.5, 15, 15.5, 11.5, 4.4), (33, 33, 10, 8, 3.0)]
    drift = lambda x, y: math.sin(x * .135 + 1.1 * math.sin(y * .09) + seed) + .7 * math.sin(y * .17 - x * .05)

    def z(x, y):
        h = 0
        for mx, my, rx, ry, H in mounds:
            d = ((x - mx) / rx) ** 2 + ((y - my) / ry) ** 2
            if d < 1:
                h = max(h, H * math.sqrt(1 - d))
        return h

    def paint(g):
        poly(g, [(0, 0), (64, 0), (64, 64), (0, 64)], '#A6CF72')
        blot(g, rng, '#8CBC5C', 34, 3, 9, .45)
        blot(g, rng, '#C6DC8C', 26, 2, 7, .5)
        blot(g, rng, '#E3D79A', 20, 2, 6, .6)
        line(g, spline([(-2, 30), (9, 29), (22, 25), (34, 25), (41, 33), (52, 35), (66, 30)]), 1.1, '#EBDDAE', .95)
    items = []
    for i, (mx, my, rx, ry, H) in enumerate(mounds):
        items.append(it('mound', mx, my, 0, sx=rx, sy=ry, sz=H, c=['#9CCB6A', '#B3D27A', '#93C262', '#ABCF74', '#A0C96C'][i]))
    for x, y in poisson(rng, 1.95, tries=9000, cap=420):
        n = drift(x, y) + rng.uniform(-.5, .5)
        if n < -.35:
            continue
        dry = n > .8
        items.append(it('tuft', x, y, z(x, y) - .1, s=rng.uniform(1.9, 2.9), sz=rng.uniform(2.0, 3.4) * (1.25 if dry else 1),
                        c=rng.choice(['#E8D98C', '#DCCB74', '#F0E3A2'] if dry else ['#79B34E', '#8EC25C', '#6AA446', '#A6CE6C']), rz=rng.random() * 6))
    for x, y in poisson(rng, 7.4, cap=20):
        items.append(it('bush', x, y, z(x, y) - .3, s=rng.uniform(2.4, 4.2), sz=rng.uniform(2.2, 3.4),
                        c=rng.choice(['#5B9E4C', '#6CAF58', '#4F9143']), rz=rng.random() * 6))
    for x, y in ((8, 33), (12, 35.4), (41, 40), (57, 34), (38, 9), (27, 58), (60, 58), (4, 6)):
        items.append(it('rock', x, y, z(x, y) - .2, s=rng.uniform(2.6, 4.6), c=rng.choice(['#E2DFD6', '#D2CFC5', '#ECE9E0']), rz=rng.random() * 6))
    for x, y in poisson(rng, 1.75, tries=9000, cap=260):
        n = drift(x, y)
        if -1.5 < n < -.5:
            items.append(it('flower', x, y, z(x, y) - .05, s=rng.uniform(1.5, 2.1), c='#FFFFFF' if (x + y) % 23 < 12 else '#FFD84A'))
    return paint, items


def crossing(items, w, deck_z, half, cx, y=46):
    """Local road bridge shared by the river and highway tiles."""
    items.append(it('deck', cx, y, deck_z, sx=half * 2, sy=4.6, sz=.75))
    for sy in (-1, 1):
        items.append(it('rail', cx, y + sy * 2.2, deck_z + .75, sx=half * 2, sy=.28, sz=.65, c='#FFFFFF'))
    for sx in (-1, 1):
        items.append(it('pier', cx + sx * w * .5, y, 0, sx=1.1, sy=3.4, sz=deck_z))
        l = 9.5
        items.append(it('ramp', cx + sx * (half + l / 2 - .05), y, 0, sx=l, sy=4.6, sz=deck_z + .72, c='#A9CB7C', rz=math.pi if sx > 0 else 0))


def highway(seed=1, row=1):
    rng = random.Random(600 + seed)
    W = 12.4
    C = curve(0, row)

    def paint(g):
        poly(g, [(0, 0), (64, 0), (64, 64), (0, 64)], '#B9D988')
        c = curve(0, row)
        poly(g, [(-2, -4)] + c + [(-2, 68)], '#A9CF78')
        blot(g, rng, '#96C268', 16, 3, 8, .4)
        poly(g, [(46, -2), (66, -2), (66, 24), (50, 27)], '#EBD98A'); stripes(g, [(46, -2), (66, -2), (66, 24), (50, 27)], .1, 1.9, .5, '#D9C46C', .7)
        poly(g, [(-2, 8), (13, 6), (15, 31), (-2, 34)], '#8DC065'); stripes(g, [(-2, 8), (13, 6), (15, 31), (-2, 34)], 1.5, 2.2, .6, '#A5D07C', .9)
        if row == 1:
            line(g, [(-2, 46), (66, 46)], 4.2, '#8791A0'); line(g, [(-2, 46), (66, 46)], .25, '#FFFFFF', dash=[1.6, 1.6], cap=0)
        line(g, c, W + 3.4, '#9CC873'); line(g, c, W + 1.0, '#E3E7EC'); line(g, c, W, '#6A7686')
        for o in (-5.75, 5.75, -1.25, 1.25):
            line(g, curve(o, row), .34, '#FFFFFF')
        for o in (-3.55, 3.55):
            line(g, curve(o, row), .34, '#FFFFFF', dash=[2.1, 2.3], cap=0)
        line(g, c, 1.7, '#8FC266')
    items = []
    lanes = [(-4.7, 1), (-2.35, 1), (2.35, -1), (4.7, -1)]
    cars = []
    for k, (o, d) in enumerate(lanes):
        y = rng.uniform(2, 12)
        while y < 62:
            if not (row == 1 and 41.5 < y < 50.5):
                cars.append((o, d, y, k))
            y += rng.uniform(10, 19)
    for o, d, y, k in cars:
        a = bend_angle(y, row)
        x, yy = bend(y, row) + o * math.sin(a), y - o * math.cos(a)
        rz = a if d < 0 else a + math.pi
        if rng.random() < .27 and abs(o) > 4:
            items.append(it('truck', x, yy, .05, s=6.6, c=rng.choice(['#D9457F', '#12304A', '#3E9BE9']), rz=rz, dyn=1))
        else:
            items.append(it('car', x, yy, .05, s=2.9, c=rng.choice(['#FFFFFF', '#FFFFFF', '#D9457F', '#F5C242', '#E8EDF2', '#E2513A']), rz=rz, dyn=1))
    y = 1.5
    while y < 63:
        a = bend_angle(y, row)
        items.append(it('rail', bend(y, row), y, .35, sx=2.5, sy=.22, sz=.42, c='#FFFFFF', rz=a))
        items.append(it('post', bend(y, row), y, 0, sx=.8, sy=.8, sz=.5))
        y += 2.4
    for y in (6, 24, 60):
        items.append(it('pole', bend(y, row), y, 0, s=6.4, rz=bend_angle(y, row) - math.pi / 2, sz=6.6))
    if row == 1:
        crossing(items, 15.2, 4.3, 9.2, bend(46, row))
    ok = lambda x, y: path_dist(x, y, C) > (12.5 if x < bend(y, row) else 9.2) and not (row == 1 and 41 < y < 51) and not (x < 16 and 5 < y < 35) and not (x > 45 and y < 28)
    for x, y in poisson(rng, 5.0, ok=lambda x, y: ok(x, y) and (x > bend(y, row) or math.sin(x * .3 + y * .21) > .1), cap=40):
        if rng.random() < .8:
            items.append(it('tree', x, y, s=rng.uniform(3.4, 5), c=rng.choice(GREENS), rz=rng.random() * 6))
        else:
            items.append(it('pine', x, y, s=rng.uniform(7, 9), c=rng.choice(PINES)))
    return paint, items


def river(seed=1, row=1):
    rng = random.Random(700 + seed)
    W = 13.2
    C = curve(0, row)

    def paint(g):
        poly(g, [(0, 0), (64, 0), (64, 64), (0, 64)], '#B4D886')
        c = curve(0, row)
        poly(g, [(-2, -4)] + c + [(-2, 68)], '#A2CC74')
        blot(g, rng, '#90BE64', 20, 3, 8, .4)
        poly(g, [(-2, 5), (14, 3), (15, 27), (-2, 29)], '#D9E08B'); stripes(g, [(-2, 5), (14, 3), (15, 27), (-2, 29)], .08, 2.0, .5, '#C6CF72', .8)
        if row == 1:
            line(g, [(-2, 46), (66, 46)], 4.2, '#8791A0'); line(g, [(-2, 46), (66, 46)], .25, '#FFFFFF', dash=[1.6, 1.6], cap=0)
        line(g, c, W + 3.2, '#F0E0B0')
        line(g, c, W, '#3E9BE9')
        line(g, c, W - 3.4, '#348EDD', .55); line(g, c, W - 7.6, '#2A7FD0', .5)
        for o, d, f in () if WEB else ((-4.4, [5, 9], 0), (3.7, [7, 12], 5), (-1.5, [4, 14], 3), (5.4, [4, 11], 8), (1.2, [6, 15], 11)):
            line(g, curve(o, row), .28, '#FFFFFF', .6, dash=d, off=f)
    items = []
    if row == 1:
        crossing(items, 11, 4.3, 9.2, bend(46, row))
    bx = 16 if row == 1 else (40 if row == 2 else 24)
    a = bend_angle(bx, row)
    items.append(it('barge', bend(bx, row) - 2.4, bx, .05, s=13, c='#3E9BE9', rz=a, sz=11, dyn=1))
    by = 32 if row == 1 else 12
    items.append(it('sail', bend(by, row) + 2.6, by, .05, s=6.2, c='#FFFFFF', rz=bend_angle(by, row) + 2.5, dyn=1))
    ok = lambda x, y: path_dist(x, y, C) > (10.6 if x < bend(y, row) else 9.4) and not (row == 1 and 41 < y < 51) and not (x < 17 and 2 < y < 30)
    for x, y in poisson(rng, 4.6, ok=ok, cap=62):
        if path_dist(x, y, C) < 14 or rng.random() < .42:
            if rng.random() < .82:
                items.append(it('tree', x, y, s=rng.uniform(3.4, 5.2), c=rng.choice(GREENS), rz=rng.random() * 6))
            else:
                items.append(it('pine', x, y, s=rng.uniform(7, 9), c=rng.choice(PINES)))
    for y in [i * 1.3 for i in range(1, 48)]:
        for sd in (-1, 1):
            if rng.random() < .3 and not (row == 1 and 41 < y < 51):
                a = bend_angle(y, row); o = sd * (W / 2 + 1.0)
                tx, ty = bend(y, row) + o * math.sin(a), y - o * math.cos(a)
                if 1.2 < ty < 62.8:
                    items.append(it('tuft', tx, ty, 0, s=1.9, c='#7FB357', rz=rng.random() * 6))
    return paint, items


def sealake(seed=1, row=1):
    rng = random.Random(800 + seed)
    shore = spline([(-6, 28), (5, 25.5), (13.5, 19.5), (18.5, 11), (25.5, 6), (32, -6)])

    def paint(g):
        poly(g, [(0, 0), (64, 0), (64, 64), (0, 64)], '#1C4FA0')
        for w, c in ((38, '#205AAE'), (27, '#2769BD'), (17, '#3480CC'), (9.5, '#56A6DC'), (4.4, '#93D2EA')):
            line(g, shore, w, c, .9)
        line(g, shore, 2.0, '#FFFFFF')
        poly(g, [(-4, -4)] + [(-4, 27)] + shore + [(32, -4)], '#F6E6B9')
        line(g, [(x - 2.2, y - 2.2) for x, y in shore], 1.0, '#E8D29C', .8)
        for _ in range(0 if WEB else 64):
            x, y = rng.uniform(6, 62), rng.uniform(6, 62)
            if path_dist(x, y, shore) < 7 or (x + y) < 40 or math.dist((x, y), (47, 43)) < 9:
                continue
            l = rng.uniform(1.4, 3.6)
            g.move_to(x - l, y); g.curve_to(x - l / 2, y + .8, x + l / 2, y + .8, x + l, y)
            g.set_line_width(.34); g.set_line_cap(1); g.set_source_rgba(1, 1, 1, rng.uniform(.25, .7)); g.stroke()
        smooth(g, [(47 + 7.6 * math.cos(a) * (1 + .12 * math.sin(3 * a)), 43 + 6.2 * math.sin(a) * (1 + .12 * math.sin(3 * a))) for a in [i * .628 for i in range(10)]], '#5FB2E0', .9)
        smooth(g, [(47 + 6 * math.cos(a) * (1 + .12 * math.sin(3 * a)), 43 + 4.8 * math.sin(a) * (1 + .12 * math.sin(3 * a))) for a in [i * .628 for i in range(10)]], '#FFFFFF')
        smooth(g, [(47 + 5.3 * math.cos(a) * (1 + .12 * math.sin(3 * a)), 43 + 4.2 * math.sin(a) * (1 + .12 * math.sin(3 * a))) for a in [i * .628 for i in range(10)]], '#F0DFAE')
    items = []
    items.append(it('mound', 47, 43, 0, sx=4.6, sy=3.6, sz=1.7, c='#8FC266'))
    items.append(it('lighthouse', 47.6, 43.4, 1.35, s=4.2, c='#ffffff'))
    for x, y, s in ((43.6, 41.2, 1.9), (50.6, 41.6, 2.3), (45, 46.2, 1.8), (51, 45, 1.5), (42.6, 44.4, 1.3)):
        items.append(it('rock', x, y, .1, s=s, c='#D9D6CC', rz=rng.random() * 6))
    for x, y, s, r in ((24, 46, 7.4, .5), (37, 24, 6.4, 2.6), (54, 18, 5.6, .2), (12, 56, 5.2, 2.2)):
        items.append(it('sail', x, y, .05, s=s, c='#FFFFFF', rz=r, dyn=1))
    # jetty
    for i in range(7):
        t = i / 6
        items.append(it('plank', 10.5 + 9 * t, 18 + 9 * t, .55, sx=2.1, sy=1.9, sz=.3, rz=math.pi / 4))
        if i % 2:
            for o in (-.8, .8):
                items.append(it('post', 10.5 + 9 * t + o * .7, 18 + 9 * t - o * .7, -.2, sx=1.6, sy=1.6, sz=.9, c='#C79A66'))
    for x, y in ((4, 17), (7, 9), (12, 5), (4, 6), (9, 14), (17, 3.5)):
        items.append(it('bush', x, y, 0, s=rng.uniform(1.8, 2.8), c=rng.choice(['#7DB45A', '#8FC266'])))
    for x, y in ((5, 12), (13, 9.6)):
        items.append(it('tree', x, y, s=4.2, c='#4FA765'))
    return paint, items


def industrial(seed=1, row=1):
    rng = random.Random(900 + seed)

    def paint(g):
        poly(g, [(0, 0), (64, 0), (64, 64), (0, 64)], '#DEDAE8')
        for x in range(0, 65, 8):
            line(g, [(x, -1), (x, 65)], .14, '#C6C0D6', .8)
            line(g, [(-1, x), (65, x)], .14, '#C6C0D6', .8)
        line(g, [(31.5, -2), (31.5, 66)], 5.4, '#A7A3B8'); line(g, [(-2, 29.5), (66, 29.5)], 5.4, '#A7A3B8')
        line(g, [(31.5, -2), (31.5, 66)], .3, '#FFFFFF', dash=[1.8, 1.8], cap=0); line(g, [(-2, 29.5), (66, 29.5)], .3, '#FFFFFF', dash=[1.8, 1.8], cap=0)
        poly(g, [(0, 60.5), (27, 60.5), (27, 64), (0, 64)], '#A9CF78'); poly(g, [(36, 0), (64, 0), (64, 3), (36, 3)], '#A9CF78')
        for i in range(9):
            line(g, [(37 + i * 2.9, 24), (37 + i * 2.9, 19.4)], .22, '#FFFFFF')
        poly(g, [(38, 4.4), (62, 4.4), (62, 15.4), (38, 15.4)], '#CFCADC')
    items = [
        it('sawshed', 14.5, 46.5, sx=22, sy=22, sz=17, c='#A98BDB'),
        it('flatshed', 14, 13.5, sx=21, sy=20, sz=16, c='#C6B4EA'),
        it('flatshed', 52, 41, sx=17, sy=13, sz=13, c='#8F6BC9'),
        it('silo', 39.6, 56.6, s=6, c='#8F6BC9'), it('silo', 46.4, 56.6, s=6, c='#8F6BC9'),
        it('silo', 53.2, 56.6, s=6, c='#8F6BC9'), it('tank', 60, 55.8, s=6.4, c='#A98BDB'),
        it('chimney', 38.8, 47.6, sx=3.2, sy=3.2, sz=19, c='#ffffff'), it('chimney', 38.8, 41.2, sx=2.8, sy=2.8, sz=15, c='#ffffff'),
    ]
    cols = ['#8F6BC9', '#FFFFFF', '#5E4A96', '#C6B4EA', '#F5C242', '#8F6BC9']
    for i in range(4):
        for j in range(3):
            for k in range(1 + (rng.random() < .72) + (rng.random() < .3)):
                items.append(it('crate', 41 + i * 6, 6.4 + j * 3.4, k * 2.35, s=5.5, sz=5.5, c=rng.choice(cols)))
    for x, y, r in ((33, 12, 1.5708), (30.1, 43, -1.5708), (17, 28.1, 0), (50, 30.9, 3.1416), (33, 58, 1.5708)):
        items.append(it('truck', x, y, .05, s=6.8, c=rng.choice(['#8F6BC9', '#12304A', '#E2513A']), rz=r))
    for i in range(8):
        if rng.random() < .78:
            items.append(it('car', 38.5 + i * 2.9, 21.6, .05, s=2.8, c=rng.choice(['#FFFFFF', '#8F6BC9', '#FFFFFF', '#5E4A96', '#F5C242']), rz=1.5708))
    for x in range(3, 27, 4):
        items.append(it('tree', x + rng.uniform(-.4, .4), 62.2, s=3.4, c=rng.choice(GREENS)))
    for x in range(38, 63, 5):
        items.append(it('bush', x, 1.5, s=2.2, c=rng.choice(GREENS)))
    return paint, items


def residential(seed=1, row=1):
    rng = random.Random(1000 + seed)
    S = [[(-3, 29), (12, 31), (26, 28), (40, 31.5), (54, 36), (67, 37)],
         [(26, 28), (24, 14), (27, -3)], [(40, 31.5), (42, 46), (37, 67)],
         [(12, 31), (13, 48), (17, 67)], [(54, 36), (52, 18), (55, -3)]]
    S = [spline(q, 8) for q in S]

    def paint(g):
        poly(g, [(0, 0), (64, 0), (64, 64), (0, 64)], '#CFE3A0')
        blot(g, rng, '#BAD688', 26, 2, 6, .5)
        blot(g, rng, '#E5EFC2', 16, 2, 5, .5)
        for s in S:
            line(g, s, 5, '#F6F1E8')
        for s in S:
            line(g, s, 3.5, '#A9B0BC')
        for s in S:
            line(g, s, .2, '#FFFFFF', dash=[1.3, 1.3], cap=0)
    items, used = [], []
    reds = ['#E2513A', '#D6452F', '#EE6A4D', '#C93C28', '#F07F5F']
    for s in S:
        L = sum(math.dist(a, b) for a, b in zip(s, s[1:]))
        for sd in (-1, 1):
            d = rng.uniform(2, 4)
            while d < L - 2:
                r = d
                for a, b in zip(s, s[1:]):
                    q = math.dist(a, b)
                    if r <= q:
                        break
                    r -= q
                t = r / q
                ang = math.atan2(b[1] - a[1], b[0] - a[0])
                x = a[0] + (b[0] - a[0]) * t - sd * 6.1 * math.sin(ang)
                y = a[1] + (b[1] - a[1]) * t + sd * 6.1 * math.cos(ang)
                d += rng.uniform(6.6, 7.8)
                if not (4.2 < x < 59.8 and 4.2 < y < 59.8):
                    continue
                if min(path_dist(x, y, q2) for q2 in S) < 5.4 or any(math.dist((x, y), u) < 6.5 for u in used):
                    continue
                used.append((x, y))
                w = rng.uniform(4.4, 5.2)
                items.append(it('house', x, y, sx=w, sy=w * rng.uniform(.95, 1.12), sz=w * rng.uniform(.95, 1.1), c=rng.choice(reds),
                                rz=ang + (math.pi / 2 if rng.random() < .3 else 0)))
    for x, y, r in ((33, 10, .06), (46, 9.5, -.05)):
        if all(math.dist((x, y), u) > 7.5 for u in used):
            items.append(it('block', x, y, s=5.4, c='#E2513A', rz=r)); used.append((x, y))
    for x, y in poisson(rng, 3.5, ok=lambda x, y: min(path_dist(x, y, q) for q in S) > 3.6 and all(math.dist((x, y), u) > 4.7 for u in used), cap=34):
        items.append(it('tree', x, y, s=rng.uniform(2.5, 3.7), c=rng.choice(GREENS), rz=rng.random() * 6))
    for s in S:
        for a, b in zip(s, s[1:]):
            if rng.random() < .55:
                t = rng.uniform(.25, .75); ang = math.atan2(b[1] - a[1], b[0] - a[0])
                x, y = a[0] + (b[0] - a[0]) * t + .85 * math.sin(ang), a[1] + (b[1] - a[1]) * t - .85 * math.cos(ang)
                if 2 < x < 62 and 2 < y < 62:
                    items.append(it('car', x, y, .05, s=2.7, c=rng.choice(['#FFFFFF', '#12304A', '#F5C242', '#FFFFFF']), rz=ang))
    return paint, items


BUILD = dict(AnnualCrop=annual, Forest=forest, HerbaceousVegetation=herb, Highway=highway, Industrial=industrial,
             Pasture=pasture, PermanentCrop=permanent, Residential=residential, River=river, SeaLake=sealake)

# Board used by the opening scene, rows from north (back) to south (front).
BOARD = [
    [('Forest', 1), ('AnnualCrop', 1), ('River', 2), ('Highway', 2), ('Industrial', 1)],
    [('Pasture', 1), ('PermanentCrop', 1), ('River', 1), ('Highway', 1), ('Residential', 1)],
    [('HerbaceousVegetation', 1), ('Residential', 2), ('River', 3), ('Highway', 3), ('SeaLake', 1)],
]

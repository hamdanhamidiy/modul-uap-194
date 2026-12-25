"""Small mesh kit shared by the Blender renders and the web export.

A prototype is a list of parts. Each part has its own vertices, so smooth and flat
shading never bleed into each other. mask = 1 means "take the instance colour".
"""
import math


def lin(h):
    h = h.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)
    return tuple(out)


class Mesh:
    def __init__(self):
        self.parts = []

    def add(self, v, f, col='#ffffff', mask=0, smooth=False):
        self.parts.append(dict(v=[tuple(map(float, p)) for p in v], f=[tuple(q) for q in f], c=col, m=mask, s=smooth))
        return self

    def box(self, cx, cy, z0, w, d, h, col='#ffffff', mask=0, rz=0.0, taper=1.0):
        c, s = math.cos(rz), math.sin(rz)
        v = []
        for z, k in ((z0, 1.0), (z0 + h, taper)):
            for x, y in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)):
                x, y = x * k, y * k
                v.append((cx + x * c - y * s, cy + x * s + y * c, z))
        return self.add(v, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], col, mask)

    def cyl(self, cx, cy, z0, r0, r1, h, n=14, col='#ffffff', mask=0, smooth=True, cap=True):
        v, f = [], []
        for i in range(n):
            a = 2 * math.pi * i / n
            v.append((cx + r0 * math.cos(a), cy + r0 * math.sin(a), z0))
        if r1 > 1e-4:
            for i in range(n):
                a = 2 * math.pi * i / n
                v.append((cx + r1 * math.cos(a), cy + r1 * math.sin(a), z0 + h))
            f = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        else:
            v.append((cx, cy, z0 + h))
            f = [(i, (i + 1) % n, n) for i in range(n)]
        self.add(v, f, col, mask, smooth)
        if cap and r1 > 1e-4:
            self.add([(cx + r1 * math.cos(2 * math.pi * i / n), cy + r1 * math.sin(2 * math.pi * i / n), z0 + h) for i in range(n)],
                     [tuple(range(n))], col, mask)
        return self

    def ball(self, cx, cy, cz, rx, ry, rz, n=12, m=8, col='#ffffff', mask=0, lump=0.0, zmin=-1.0, seed=0):
        """UV sphere; lump pushes vertices in and out for a clipped-hedge look."""
        v, f = [], []
        rows = []
        for j in range(m + 1):
            t = math.pi * j / m
            z = math.cos(t)
            if z < zmin:
                z = zmin
                r = math.sqrt(max(0, 1 - z * z))
            else:
                r = math.sin(t)
            row = []
            if j in (0, m) and zmin <= -1:
                row = [len(v)] * n
                v.append((cx, cy, cz + rz * z))
            else:
                for i in range(n):
                    a = 2 * math.pi * (i + (j % 2) * .5) / n
                    k = 1 + lump * math.sin(3 * a + seed) * math.sin(4 * t + seed * 1.7) if lump else 1
                    row.append(len(v))
                    v.append((cx + rx * r * math.cos(a) * k, cy + ry * r * math.sin(a) * k, cz + rz * z * (1 + (k - 1) * .5)))
            rows.append(row)
            if z == zmin and zmin > -1:
                break
        for a, b in zip(rows, rows[1:]):
            for i in range(n):
                q = (a[i], b[i], b[(i + 1) % n], a[(i + 1) % n])
                q = tuple(dict.fromkeys(q))
                if len(q) >= 3:
                    f.append(q)
        return self.add(v, f, col, mask, True)

    def gable(self, cx, cy, z0, w, d, h, over=.0, col='#ffffff', mask=0, thick=.0):
        """Gable roof with the ridge along y."""
        w2, d2 = w / 2 + over, d / 2 + over
        v = [(-w2, -d2, 0), (w2, -d2, 0), (w2, d2, 0), (-w2, d2, 0), (0, -d2, h), (0, d2, h)]
        v = [(cx + x, cy + y, z0 + z) for x, y, z in v]
        return self.add(v, [(3, 2, 1, 0), (0, 1, 4), (2, 3, 5), (1, 2, 5, 4), (3, 0, 4, 5)], col, mask)

    def extrude(self, prof, y0, y1, col='#ffffff', mask=0, smooth=False, cx=0.0, cy=0.0):
        """Extrude an x/z profile (counter-clockwise seen from -y) along y."""
        n = len(prof)
        v = [(cx + x, cy + y0, z) for x, z in prof] + [(cx + x, cy + y1, z) for x, z in prof]
        f = [((i + 1) % n, i, n + i, n + (i + 1) % n) for i in range(n)]
        self.add(v, f, col, mask, smooth)
        self.add([v[i] for i in range(n)], [tuple(range(n))], col, mask)
        self.add([v[n + i] for i in range(n)], [tuple(range(n))[::-1]], col, mask)
        return self

    def tri_arrays(self):
        """Triangulated positions, normals, colours (sRGB hex) and masks, unindexed per part vertex."""
        P, N, C, K, I = [], [], [], [], []
        for p in self.parts:
            v, faces = p['v'], p['f']
            def nrm(q):
                ax, ay, az = v[q[0]]; nx = ny = nz = 0
                for a, b in zip(q[1:], q[2:]):
                    ux, uy, uz = v[a][0] - ax, v[a][1] - ay, v[a][2] - az
                    wx, wy, wz = v[b][0] - ax, v[b][1] - ay, v[b][2] - az
                    nx += uy * wz - uz * wy; ny += uz * wx - ux * wz; nz += ux * wy - uy * wx
                l = math.sqrt(nx * nx + ny * ny + nz * nz) or 1
                return nx, ny, nz, l
            base = len(P)
            if p['s']:
                acc = [[0, 0, 0] for _ in v]
                for q in faces:
                    nx, ny, nz, l = nrm(q)
                    for a in q:
                        acc[a][0] += nx; acc[a][1] += ny; acc[a][2] += nz
                for a, n in zip(v, acc):
                    l = math.sqrt(sum(x * x for x in n)) or 1
                    P.append(a); N.append(tuple(x / l for x in n)); C.append(p['c']); K.append(p['m'])
                for q in faces:
                    for i in range(1, len(q) - 1):
                        I += [base + q[0], base + q[i], base + q[i + 1]]
            else:
                for q in faces:
                    nx, ny, nz, l = nrm(q)
                    b = len(P)
                    for a in q:
                        P.append(v[a]); N.append((nx / l, ny / l, nz / l)); C.append(p['c']); K.append(p['m'])
                    for i in range(1, len(q) - 1):
                        I += [b, b + i, b + i + 1]
        return P, N, C, K, I

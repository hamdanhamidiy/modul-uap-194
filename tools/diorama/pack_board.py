"""Pack a baked board for the browser: world.json, light.webp and ground.webp in two sizes.

    python pack_board.py WORKDIR [OUTDIR]
"""
import json
import os
import sys
from pathlib import Path

import numpy as np
from PIL import Image

import shapes as SH

SRC = sys.argv[1]
DST = sys.argv[2] if len(sys.argv) > 2 else str(Path(__file__).resolve().parents[2] / 'web/public/diorama')
os.makedirs(DST, exist_ok=True)
d = json.load(open(f'{SRC}/raw.json')); L = np.array(Image.open(f'{SRC}/light.png').convert('RGB')).reshape(-1, 3)
pal, pi = [], {}
def ci(h):
    h = h.lower()
    if h not in pi: pi[h] = len(pal); pal.append(h)
    return pi[h]
protos, inst, out, base = {}, {}, [], 0
need = list(d['inst']) + sorted({m[1] for m in d['dyn']} - set(d['inst'])) + ['puff']
for k in need:
    P, N, C, M, I = SH.P[k].tri_arrays()
    protos[k] = dict(p=[round(v * 1000) for q in P for v in q], n=[round(v * 100) for q in N for v in q], c=[ci(c) for c in C], m=list(M), i=list(I))
for k, rows in d['inst'].items():
    nv = len(protos[k]['c'])
    seg = np.stack([L[r[-1]:r[-1] + nv] for r in rows], 1).reshape(-1, 3)   # vertex-major: neighbours are similar, so it packs well
    out.append(seg)
    inst[k] = dict(b=base, n=len(rows), d=[v for r in rows for v in (r[0], round(r[1] * 100), round(r[2] * 100), round(r[3] * 100), round(r[4] * 100), round(r[5] * 100), round(r[6] * 100), round(r[7] * 1000), ci(r[8]))])
    base += len(seg)
A = np.vstack(out); A = np.round(np.round(A / 255 * 31) / 31 * 255).astype(np.uint8)
W = 512; H = int(np.ceil(len(A) / W)); im = np.zeros((W * H, 3), np.uint8); im[:len(A)] = A
Image.fromarray(im.reshape(H, W, 3)).save(f'{DST}/light.webp', lossless=True, quality=100, method=6)
G = Image.open(f'{SRC}/ground.png').convert('RGB')
G.save(f'{DST}/ground.webp', quality=80, method=6)
G.resize((1280, 768), Image.LANCZOS).save(f'{DST}/ground-sm.webp', quality=80, method=6)
move = [[t, k, round(x * 100), round(y * 100), round(sx * 100), round(sz * 100), round(rz * 1000), ci(c)] for t, k, x, y, sx, sz, rz, c in d['dyn']]
json.dump(dict(tiles=d['tiles'], ring=[round(v * 100) for p in d['ring'] for v in p], lmax=d['lmax'], pal=pal, protos=protos, inst=inst, move=move),
          open(f'{DST}/world.json', 'w'), separators=(',', ':'))
for f in ('world.json', 'light.webp', 'ground.webp', 'ground-sm.webp'):
    print(f, os.path.getsize(f'{DST}/{f}') // 1024, 'KB')

"""Bake the 5 x 3 opening board: ground picture, light on every vertex, and object layout.

    python bake_board.py WORKDIR [--ground 512] [--samples 48]
    python pack_board.py WORKDIR
"""
import argparse
import json
import math
import os
import time

import bpy
import numpy as np
from PIL import Image

import scene as S
import shapes as SH
import tiles as TL

ap = argparse.ArgumentParser()
ap.add_argument('workdir')
ap.add_argument('--ground', type=int, default=512, help='pixels per tile')
ap.add_argument('--samples', type=int, default=48)
args = ap.parse_args()
OUT, GP, SPP = args.workdir, args.ground, args.samples
os.makedirs(OUT, exist_ok=True)
TL.WEB = True
LMAX = 1.7

arr = {k: m.tri_arrays() for k, m in SH.P.items()}
inst, dyn, light_rows, tiles_meta = {}, [], [], []
base = 0
grounds = []


def probes(items):
    """One tiny triangle per vertex, nudged off the surface, so contact points do not bake black."""
    P, N = [], []
    for i in items:
        p, nn, _, _, idx = arr[i['p']]
        p = np.array(p, float); nn = np.array(nn, float); tri = np.array(idx).reshape(-1, 3)
        cen = np.zeros_like(p); cnt = np.zeros(len(p))
        c = p[tri].mean(1)
        for k in range(3):
            np.add.at(cen, tri[:, k], c); np.add.at(cnt, tri[:, k], 1)
        cen /= np.maximum(cnt, 1)[:, None]
        off = cen - p
        off -= nn * (off * nn).sum(1, keepdims=True)   # stay on the tangent plane, or cone tips end up inside
        q = p + off * .16
        sc = np.array([i['sx'], i['sy'], i['sz']]); co, si = math.cos(i['rz']), math.sin(i['rz'])
        q = q * sc; m = nn / sc; m /= np.linalg.norm(m, axis=1, keepdims=True) + 1e-9
        R = np.array([[co, -si, 0], [si, co, 0], [0, 0, 1]])
        q = q @ R.T + np.array([i['x'], i['y'], i['z']]); m = m @ R.T
        q += m * .05
        q[:, 2] = np.where((q[:, 2] < .22) & (i['p'] != 'body'), .22, q[:, 2])
        P.append(q); N.append(m)
    P = np.vstack(P); N = np.vstack(N); bad = np.linalg.norm(N, axis=1) < .5; N[bad] = (0, 0, 1)
    a = np.where(np.abs(N[:, 2:3]) < .9, np.array([[0, 0, 1.0]]), np.array([[1.0, 0, 0]]))
    t = np.cross(a, N); t /= np.linalg.norm(t, axis=1, keepdims=True); bt = np.cross(N, t)
    h = .012
    v = np.stack([P + t * h, P - t * h * .5 + bt * h * .87, P - t * h * .5 - bt * h * .87], 1).reshape(-1, 3)
    me = bpy.data.meshes.new('probe')
    k = len(P)
    me.vertices.add(3 * k); me.vertices.foreach_set('co', v.astype(np.float32).ravel())
    me.loops.add(3 * k); me.loops.foreach_set('vertex_index', np.arange(3 * k, dtype=np.int32))
    me.polygons.add(k); me.polygons.foreach_set('loop_start', np.arange(0, 3 * k, 3, dtype=np.int32))
    me.update(calc_edges=True)
    m = bpy.data.materials.get('probe') or bpy.data.materials.new('probe'); m.use_nodes = True
    bs = m.node_tree.nodes['Principled BSDF']; bs.inputs['Base Color'].default_value = (1, 1, 1, 1); bs.inputs['Roughness'].default_value = 1
    if 'Specular IOR Level' in bs.inputs: bs.inputs['Specular IOR Level'].default_value = 0
    me.materials.append(m)
    ca = me.color_attributes.new('L', 'FLOAT_COLOR', 'CORNER'); me.color_attributes.active_color = ca
    o = bpy.data.objects.new('probe', me); bpy.context.collection.objects.link(o)
    for f in ('camera', 'diffuse', 'glossy', 'transmission', 'volume_scatter', 'shadow'):
        setattr(o, 'visible_' + f, False)
    return o, k


for row in range(3):
    for col in range(5):
        cls, seed = TL.BOARD[row][col]
        t0 = time.time(); ti = row * 5 + col
        S.reset(); sc = bpy.context.scene
        brow = 2 - row  # tiles.bend counts rows from the south
        top, objs, items = S.add_tile(cls, seed, brow, px=1024, hide_objects=True, dynamic=False)
        S.light()
        # 1. ground picture seen from straight above, objects only cast light and shade
        cam = S.camera((32, 32, 0), 180, 89.999, ortho=64); cam.rotation_euler = (0, 0, 0); cam.location = (32, 32, 300)
        S.render(f'{OUT}/g.png', GP, GP, SPP)
        g = np.array(Image.open(f'{OUT}/g.png').convert('RGBA')).astype(np.float32)
        a = g[:, :, 3:] / 255; col0 = np.array([int(TL.CLASS_COLOR[cls][i:i + 2], 16) for i in (1, 3, 5)], np.float32)
        grounds.append((g[:, :, :3] * a + col0 * (1 - a)).astype(np.uint8))
        # 2. light on every vertex
        stat = [i for i in items if not i['dyn']] + [dict(p='body', x=32, y=32, z=0, sx=1, sy=1, sz=1, rz=0, c=TL.CLASS_COLOR[cls], dyn=0)]
        o, k = probes(stat)
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        sc.cycles.samples = SPP * 2; sc.render.bake.target = 'VERTEX_COLORS'; sc.render.bake.use_clear = True
        bpy.ops.object.bake(type='COMBINED', target='VERTEX_COLORS')
        buf = np.empty(3 * k * 4, np.float32); o.data.color_attributes['L'].data.foreach_get('color', buf)
        L = buf.reshape(k, 3, 4)[:, :, :3].mean(1)
        light_rows.append(L)
        for i in stat:
            inst.setdefault(i['p'], []).append([ti, round(i['x'], 2), round(i['y'], 2), round(i['z'], 2), round(i['sx'], 2), round(i['sy'], 2), round(i['sz'], 2), round(i['rz'] % 6.2832, 3), i['c'], base])
            base += len(arr[i['p']][0])
        dyn += [[ti, i['p'], round(i['x'], 2), round(i['y'], 2), round(i['sx'], 2), round(i['sz'], 2), round(i['rz'] % 6.2832, 3), i['c']] for i in items if i['dyn']]
        tiles_meta.append(cls)
        print(ti, cls, 'probes', k, 'light', L.min().round(2), L.mean().round(2), L.max().round(2), round(time.time() - t0, 1), 's', flush=True)

L = np.vstack(light_rows); print('vertices', len(L), 'over', (L > LMAX).mean())
W = 512; H = math.ceil(len(L) / W)
q = np.clip(np.sqrt(np.clip(L, 0, LMAX) / LMAX), 0, 1); im = np.zeros((H * W, 3), np.uint8); im[:len(L)] = np.round(q * 255); im = im.reshape(H, W, 3)
Image.fromarray(im).save(f'{OUT}/light.png')
G = np.vstack([np.hstack(grounds[r * 5:r * 5 + 5]) for r in range(3)]); Image.fromarray(G).save(f'{OUT}/ground.png')
json.dump(dict(tiles=tiles_meta, inst=inst, dyn=dyn, ring=[(round(x + 32, 3), round(y + 32, 3)) for x, y, _ in SH.BODY_TOP], lmax=LMAX), open(f'{OUT}/raw.json', 'w'))
print('light', im.shape)

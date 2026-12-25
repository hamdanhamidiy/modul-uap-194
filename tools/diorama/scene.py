"""Blender side: builds tiles as real geometry and renders them with Cycles."""
import math
import os
import sys
import bpy
import numpy as np
from mathutils import Matrix, Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tiles as TL
import ground as GR
import shapes as SH
from meshkit import lin


_mat, _proto = {}, {}


def reset():
    _mat.clear(); _proto.clear()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.view_settings.view_transform = 'Standard'
    s.view_settings.look = 'None'
    s.render.film_transparent = True
    s.render.threads_mode = 'AUTO'
    s.cycles.use_denoising = True
    s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.max_bounces = 5
    s.cycles.diffuse_bounces = 4
    s.cycles.caustics_reflective = s.cycles.caustics_refractive = False
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    return s


def paint_material():
    """Vertex colour, swapped for the object colour where mask = 1; edges softened with a bevel normal."""
    if 'paint' in _mat:
        return _mat['paint']
    m = bpy.data.materials.new('paint'); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    b.inputs['Roughness'].default_value = .82
    if 'Specular IOR Level' in b.inputs:
        b.inputs['Specular IOR Level'].default_value = .18
    col = nt.nodes.new('ShaderNodeAttribute'); col.attribute_name = 'Col'
    msk = nt.nodes.new('ShaderNodeAttribute'); msk.attribute_name = 'Mask'
    obj = nt.nodes.new('ShaderNodeObjectInfo')
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    bev = nt.nodes.new('ShaderNodeBevel'); bev.samples = 4; bev.inputs['Radius'].default_value = .12
    L = nt.links.new
    L(msk.outputs['Fac'], mix.inputs[0]); L(col.outputs['Color'], mix.inputs[6]); L(obj.outputs['Color'], mix.inputs[7])
    L(mix.outputs[2], b.inputs['Base Color']); L(bev.outputs['Normal'], b.inputs['Normal']); L(b.outputs[0], out.inputs[0])
    _mat['paint'] = m
    return m


def mesh_from(kit, name):
    P, N, C, K, I = kit.tri_arrays()
    me = bpy.data.meshes.new(name)
    me.from_pydata(P, [], [tuple(I[i:i + 3]) for i in range(0, len(I), 3)])
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    ka = me.attributes.new('Mask', 'FLOAT', 'POINT')
    for i, (c, k) in enumerate(zip(C, K)):
        ca.data[i].color = (*lin(c), 1); ka.data[i].value = k
    me.normals_split_custom_set_from_vertices(N)
    me.materials.append(paint_material())
    return me


def proto_mesh(name):
    if name not in _proto:
        _proto[name] = mesh_from(SH.P[name], name)
    return _proto[name]


def body(cls, x, y):
    m, ring = SH.base_mesh(TL.CLASS_COLOR[cls], 0, 8, closed=True)
    o = bpy.data.objects.new('body', mesh_from(m, 'body')); bpy.context.collection.objects.link(o)
    o.location = (x + 32, y + 32, 0)
    return [(px + x + 32, py + y + 32, z) for px, py, z in ring]


def top(ring, art, x, y, size=64.0):
    me = bpy.data.meshes.new('top')
    me.from_pydata(ring, [], [tuple(range(len(ring)))])
    uv = me.uv_layers.new(name='uv')
    for l in me.loops:
        p = me.vertices[l.vertex_index].co
        uv.data[l.index].uv = ((p.x - x) / size, (p.y - y) / size)
    h, w = art.shape[:2]
    img = bpy.data.images.new('art', w, h)
    px = np.ones((h, w, 4), np.float32); px[:, :, :3] = art[::-1].astype(np.float32) / 255
    img.pixels.foreach_set(px.ravel()); img.pack()
    m = bpy.data.materials.new('art'); m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = .85
    if 'Specular IOR Level' in b.inputs:
        b.inputs['Specular IOR Level'].default_value = .15
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = img
    nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    me.materials.append(m)
    o = bpy.data.objects.new('top', me); bpy.context.collection.objects.link(o)
    return o


def add_tile(cls, seed=1, row=1, x=0.0, y=0.0, px=1024, hide_objects=False, dynamic=True):
    paint, items = TL.BUILD[cls](seed, row)
    art = GR.ground(paint, px, seed=seed * 31 + row)
    ring = body(cls, x, y)
    t = top(ring, art, x, y)
    objs = []
    for i in items:
        if i['dyn'] and not dynamic:
            continue
        me = proto_mesh(i['p'])
        o = bpy.data.objects.new(i['p'], me)
        o.matrix_world = Matrix.Translation((x + i['x'], y + i['y'], i['z'])) @ Matrix.Rotation(i['rz'], 4, 'Z') @ Matrix.Diagonal((i['sx'], i['sy'], i['sz'], 1))
        o.color = (*lin(i['c']), 1)
        bpy.context.collection.objects.link(o)
        if hide_objects:
            o.visible_camera = False
        objs.append((o, i))
    return t, objs, items


def light(sun=2.75, sky=.6, az=128, el=44, soft=2.6, sky_col='#CFE4F7', sun_col='#FFF3DE'):
    """Morning sun from the south-east; az is a compass bearing."""
    s = bpy.context.scene
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (*lin(sky_col), 1); bg.inputs[1].default_value = sky
    L = bpy.data.lights.new('sun', 'SUN'); L.energy = sun; L.angle = math.radians(soft); L.color = lin(sun_col)
    o = bpy.data.objects.new('sun', L); s.collection.objects.link(o)
    a, e = math.radians(az), math.radians(el)
    d = Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    return d


def camera(target, az, el, ortho=None, fov=None, dist=400):
    """az = compass bearing the camera stands at, seen from the target."""
    s = bpy.context.scene
    c = bpy.data.cameras.new('cam'); o = bpy.data.objects.new('cam', c); s.collection.objects.link(o)
    a, e = math.radians(az), math.radians(el)
    d = Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e)))
    o.location = Vector(target) + d * dist
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    c.clip_end = 5000
    if ortho:
        c.type = 'ORTHO'; c.ortho_scale = ortho
    else:
        c.angle = math.radians(fov)
    s.camera = o
    return o


def render(path, w, h, spp):
    s = bpy.context.scene
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    s.cycles.samples = spp
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)

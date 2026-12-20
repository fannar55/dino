"""Blender 5.3 -b --factory-startup --python-exit-code 1 --python blender-fen-animals.py -- <art folder> [names...]
One animated mesh and a small baked colour texture per animal. Run quantize-glb.mjs on each raw GLB.
"""
import hashlib
import json
import math
from pathlib import Path
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix

args = sys.argv[sys.argv.index('--') + 1:]
root = Path(args[0]).resolve()
# Facing correction, scale in metres, origin along X, target triangles, shape names.
# The dragonfly pivots between its wing roots. The other animals turn about the body.
specs = {
    'drekafluga': (0, .279, .236, 1260, ['hover']),
    'brunnklukka': (90, .220, -.058, 880, ['paddle']),
    'vatnalaesingi': (-90, .326, .012, 914, ['row']),
    'salamandra': (0, .405, .060, 1290, ['walkA', 'walkB', 'curl']),
    'ljosfluga': (-58, .398, 0, 3690, ['left', 'right']),
}


def ramp(x, lo, hi):
    u = min(1., max(0., (x-lo)/(hi-lo)))
    return u*u*(3-2*u)


def pose(kind, motion, p):
    # Weights in the frame of the original sculpt, with Z up and nose towards X.
    x, y, z = p
    if kind == 'drekafluga':
        tail = ramp(-x, -.12, .43)
        leg = ramp(-z, .045, .13)
        return x - .03*leg, y, z + .132*tail + .041*leg
    if kind == 'brunnklukka':
        leg = ramp(abs(y), .21, .415)*ramp(-x, .01, .35)*ramp(-z, .02, .10)
        return x + .21*leg, y*(1+.19*leg), z + .045*leg
    if kind == 'vatnalaesingi':
        oar = ramp(abs(y), .075, .46)*ramp(x, -.07, .13)
        return x - .19*oar, y*(1+.09*oar), z
    tail = ramp(-x, .125, .475)
    if motion == 'curl':
        # The tip hooks back towards the body. Sweep its bend and lift the free end.
        return x+.042*tail, y-.131*tail+.046*ramp(x, .12, .48), z+.065*tail
    side = (1 if y > 0 else -1) * (1 if motion == 'walkA' else -1)
    leg = ramp(-z, .062, .162)*ramp(abs(y), .068, .192)*ramp(x, -.29, -.17)
    lead = side * (1 if x > .095 else -1)
    undulate = (.054*tail-.026*math.sin(7*x)) * (1 if motion == 'walkA' else -1)
    return x + lead*.077*leg, y + undulate, z + max(lead, 0)*.039*leg


def activate(obj):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)


def bake(obj, src):
    # Unwrap after reduction. Retaining the source UV islands would spend most
    # of the triangle budget on seams, especially at the ankles and wing tips.
    activate(obj)
    obj.data.uv_layers.new(name='Colour')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(72), island_margin=.012, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 2
    size = 640 if src.name == 'ljosfluga-source' else 384
    tex = bpy.data.images.new(obj.name, size, size, alpha=False)
    m = bpy.data.materials.new(obj.name)
    n = m.node_tree.nodes
    surface = next(i for i in n if i.type == 'BSDF_PRINCIPLED')
    image = n.new('ShaderNodeTexImage')
    image.image = tex
    n.active = image
    obj.data.materials.append(m)
    src.select_set(True)
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, use_selected_to_active=True,
                        cage_extrusion=.012 if size == 640 else .024, max_ray_distance=.09, margin=4, margin_type='EXTEND')
    m.node_tree.links.new(image.outputs['Color'], surface.inputs['Base Color'])
    surface.inputs['Roughness'].default_value = .58
    m.use_backface_culling = True
    tex.pack()
    activate(obj)


def firefly_wings(src, coords):
    # The wing bases overlap the shell and antennae. Find each membrane
    # on the textured original before reducing each side to a hinge weight.
    from mathutils.kdtree import KDTree
    mesh = src.data
    tree = KDTree(len(mesh.vertices))
    for v in mesh.vertices:
        tree.insert(v.co, v.index)
    tree.balance()
    bsdf = next(n for n in src.active_material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    tex = bsdf.inputs['Base Color'].links[0].from_node.image
    w, h = tex.size[:]
    rgba = np.empty(w*h*4, np.float32)
    tex.pixels.foreach_get(rgba)
    uv = np.array([v.uv[:] for v in mesh.uv_layers.active.data])
    rgb = np.empty((len(mesh.vertices), 3))
    rgb[[l.vertex_index for l in mesh.loops]] = rgba.reshape(h,w,4)[(uv[:,1]*h).astype(int)%h, (uv[:,0]*w).astype(int)%w, :3]
    blue = rgb[:,2] > 1.12*rgb[:,0]
    for x, y, z in coords:
        near = tree.find_n((x, y, z), 5)
        weight = sum(blue[j] for _, j, _ in near)/5 if z > -.135 else 0
        yield weight * ramp(abs(y), .046, .146) * ramp(z, -.12, .028) * (1 if y < 0 else -1)


def make(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    folder = root/name
    source = next((folder/'original').glob('*.glb'))
    angle, scale, origin, limit, motions = specs[name]
    bpy.ops.import_scene.gltf(filepath=str(source))
    high, = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    high.data.transform(Matrix.Rotation(math.radians(angle), 4, 'Z') @ high.matrix_world)
    high.parent = None
    high.matrix_world = Matrix.Identity(4)
    high.name = name + '-source'
    high.data.update()
    obj = high.copy()
    obj.data = high.data.copy()
    bpy.context.scene.collection.objects.link(obj)
    obj.name = obj.data.name = 'near'
    activate(obj)
    obj.data.materials.clear()
    if obj.data.has_custom_normals:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    for layer in list(obj.data.uv_layers):
        obj.data.uv_layers.remove(layer)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.00032)
    bmesh.ops.dissolve_degenerate(bm, dist=.000025, edges=bm.edges[:])
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(obj.data)
    bm.free()
    for n in (14500, limit):
        mod = obj.modifiers.new('Silhouette', 'DECIMATE')
        mod.use_collapse_triangulate = True
        mod.ratio = min(1., n / len(obj.data.polygons))
        bpy.ops.object.modifier_apply(modifier=mod.name)
    for face in obj.data.polygons:
        face.use_smooth = True
    obj.data.update()
    if len(obj.data.polygons) > limit + 6:
        raise ValueError(f'{name} missed triangle budget')
    bake(obj, high)
    high.hide_render = high.hide_viewport = True
    coords = np.array([v.co[:] for v in obj.data.vertices])
    # Z=0 at the feet. The swimming beetle rests with its belly partly under.
    floor = coords[:, 2].min() + (.111 if name == 'brunnklukka' else 0)
    if name == 'ljosfluga':
        # Match the existing lantern and foot placement on the snout.
        floor = -.18
        weights = list(firefly_wings(high, coords))
        wing = obj.data.attributes.new('_wing', 'FLOAT', 'POINT')
        for i, f in enumerate(weights):
            wing.data[i].value = f

    def convert(x, y, z):
        return ((x-origin)*scale, y*scale, (z-floor)*scale)

    if name == 'drekafluga':
        wing = obj.data.attributes.new('_wing', 'FLOAT', 'POINT')
        for i, (x, y, z) in enumerate(coords):
            if abs(y) > .066 and z > .008 and x < .38:
                wing.data[i].value = 1 if y < 0 else -1
    for v, point in zip(obj.data.vertices, coords):
        v.co = convert(*point)
    obj.data.update()
    obj.shape_key_add(name='Basis', from_mix=False)
    for motion in motions:
        key = obj.shape_key_add(name=motion, from_mix=False)
        for i, (v, point) in enumerate(zip(key.data, coords)):
            if name == 'ljosfluga':
                d = 1 if motion == 'right' else -1
                x, y, z = point
                # Positive Y in Blender is negative Z in the game.
                a = d * .86 * max(0., d*weights[i])
                dy, dz = y+d*.105, z+.076
                v.co = convert(x, y + dy*(math.cos(a)-1) - dz*math.sin(a),
                               z + dz*(math.cos(a)-1) + dy*math.sin(a))
            else:
                v.co = convert(*pose(name, motion, point))
    high.data.transform(Matrix.Scale(scale, 4) @ Matrix.Translation((-origin, 0, -floor)))
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(folder/'worked.blend'), compress=True)
    bpy.ops.export_scene.gltf(filepath=str(folder/'animal-raw.glb'), export_format='GLB', use_selection=True,
                              export_skins=False, export_animations=False, export_morph=True, export_morph_normal=True,
                              export_attributes=True, export_image_format='JPEG', export_jpeg_quality=92,
                              export_try_sparse_sk=False, export_yup=True)
    data = dict(name=name, original=len(high.data.polygons), source=hashlib.sha256(source.read_bytes()).hexdigest(),
                triangles=len(obj.data.polygons), bounds=obj.dimensions[:], poses=motions, floor=floor)
    (folder/'animal.json').write_text(json.dumps(data, indent=2))
    print('ANIMAL', data, flush=True)


# An existing chapter 2 source archive has only the four wetland animals.
for asset in args[1:] or [name for name in specs if name != 'ljosfluga']:
    make(asset)

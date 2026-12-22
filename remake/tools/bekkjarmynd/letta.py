# Blender background script: a full-size Tripo model made light enough to film. The original is only read. What comes out has about as many
# triangles as the other models of the video (100 thousand), the same layout of its pictures, and three new pictures baked from the original,
# point by point: colour, relief (the wrinkles that the fewer triangles no longer have) and roughness.
#
#   "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b -t 5 --factory-startup --python-exit-code 1 \
#       --python remake/tools/bekkjarmynd/letta.py -- in.glb out.glb [triangles=100000] [size=2048] [views=<folder>]
#
# views=<folder> also saves the original and the light one from the same four sides, to compare by eye.
import math
import os
import sys
import time

import bpy
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
src, out = argv[0], argv[1]
opt = dict(a.split('=', 1) for a in argv[2:])
TARGET, SIZE, VIEWS = int(opt.get('triangles', 100000)), int(opt.get('size', 2048)), opt.get('views')
START = time.time()


def say(*words): print(f'[letta {time.time() - START:4.0f} s]', *words, flush=True)


def triangles(o): return sum(len(p.vertices) - 2 for p in o.data.polygons) if len(o.data.polygons) < 300000 else len(o.data.loops) // 3


def alone(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in scene.objects if o.type == 'MESH']
if len(meshes) > 1:
    alone(meshes[0])
    for o in meshes: o.select_set(True)
    bpy.ops.object.join()
high = bpy.context.view_layer.objects.active if len(meshes) > 1 else meshes[0]
high.name = 'original'
alone(high)
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
material = high.data.materials[0]


def open_edges(o):
    count, at = np.zeros(len(o.data.edges), np.int32), np.empty(len(o.data.loops), np.int32)
    o.data.loops.foreach_get('edge_index', at)
    np.add.at(count, at, 1)
    return f'{int((count == 1).sum())} open edges, {int((count > 2).sum())} with three faces or more'


# A .glb splits a corner wherever the pictures or the light have a seam. Those are glued first (the pictures' layout is kept per face, so
# their seams stay): an edge that is open cannot be collapsed with the one beside it, and the two sides would drift apart.
weld = high.modifiers.new('weld', 'WELD')
weld.merge_threshold = 1e-5
alone(high)
bpy.ops.object.modifier_apply(modifier=weld.name)
say('glued:', open_edges(high))
co = np.empty(len(high.data.vertices) * 3, np.float32)
high.data.vertices.foreach_get('co', co)
co = co.reshape(-1, 3)
low_corner, high_corner = co.min(0), co.max(0)
size = float((high_corner - low_corner).max())
say(f'{triangles(high)} triangles, {len(co)} corners after welding; {np.round(high_corner - low_corner, 3)} wide, deep, high')

# ---- the light mesh: a copy whose edges are collapsed until the wanted number of triangles is left -------------------------------------------
light = high.copy()
light.data = high.data.copy()
light.name = light.data.name = os.path.splitext(os.path.basename(out))[0]
scene.collection.objects.link(light)
if light.data.has_custom_normals:
    alone(light)
    bpy.ops.mesh.customdata_custom_splitnormals_clear()
alone(light)
fewer = light.modifiers.new('fewer', 'DECIMATE')
fewer.decimate_type, fewer.ratio, fewer.use_collapse_triangulate = 'COLLAPSE', TARGET / triangles(high), True
bpy.ops.object.modifier_apply(modifier=fewer.name)
light.data.validate()
light.data.shade_smooth()
say(f'{triangles(light)} triangles left; {open_edges(light)}')

# ---- the pictures ------------------------------------------------------------------------------------------------------------------------------
nodes, links = material.node_tree.nodes, material.node_tree.links
surface = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
screen = next(n for n in nodes if n.type == 'OUTPUT_MATERIAL')


def picture_behind(socket):
    """The picture that feeds a socket, through any separating node."""
    if not socket.is_linked: return None
    n = socket.links[0].from_node
    while n.type != 'TEX_IMAGE':
        feed = next((i for i in n.inputs if i.is_linked), None)
        if feed is None: return None
        n = feed.links[0].from_node
    return n


colour, rough = picture_behind(surface.inputs['Base Color']), picture_behind(surface.inputs['Roughness'])
say('pictures of the original:', *(f'{n.image.name} {tuple(n.image.size)}' for n in (colour, rough, picture_behind(surface.inputs['Normal'])) if n))

scene.render.engine = 'CYCLES'
scene.cycles.device, scene.cycles.samples, scene.cycles.use_denoising = 'CPU', 1, False
bake = scene.render.bake
bake.use_selected_to_active, bake.margin, bake.margin_type = True, 12, 'EXTEND'
bake.cage_extrusion, bake.max_ray_distance = size * 0.006, size * 0.014  # nearer than an ear is thick
bake.use_clear = True

fresh = bpy.data.materials.new(light.name)
fresh.use_nodes = True
light.data.materials.clear()
light.data.materials.append(fresh)
light.data.polygons.foreach_set('material_index', np.zeros(len(light.data.polygons), np.int32))
target = fresh.node_tree.nodes.new('ShaderNodeTexImage')
fresh.node_tree.nodes.active = target


def baked(name, kind, data):
    image = bpy.data.images.new(f'{light.name}-{name}', SIZE, SIZE, alpha=False, is_data=data)
    target.image = image
    bpy.ops.object.select_all(action='DESELECT')
    high.select_set(True)
    light.select_set(True)
    bpy.context.view_layer.objects.active = light
    bpy.ops.object.bake(type=kind, normal_space='TANGENT', use_selected_to_active=True)
    say(f'{name} baked')
    return image


scene.cycles.samples = 4
relief = baked('relief', 'NORMAL', True)
glow = nodes.new('ShaderNodeEmission')
links.new(glow.outputs[0], screen.inputs['Surface'])
links.new(colour.outputs['Color'], glow.inputs['Color'])
skin = baked('colour', 'EMIT', False)
links.new(rough.outputs['Color'], glow.inputs['Color'])
matt = baked('rough', 'EMIT', True)
links.new(surface.outputs[0], screen.inputs['Surface'])

# ---- the light one's own material ---------------------------------------------------------------------------------------------------------------
n, l = fresh.node_tree.nodes, fresh.node_tree.links
own = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
n.remove(target)


def tile(image, y):
    t = n.new('ShaderNodeTexImage')
    t.image, t.location = image, (-700, y)
    return t


for image in (relief, skin, matt): image.pack()
l.new(tile(skin, 300).outputs['Color'], own.inputs['Base Color'])
parts = n.new('ShaderNodeSeparateColor')
l.new(tile(matt, 0).outputs['Color'], parts.inputs['Color'])
l.new(parts.outputs['Green'], own.inputs['Roughness'])
l.new(parts.outputs['Blue'], own.inputs['Metallic'])
bump = n.new('ShaderNodeNormalMap')
l.new(tile(relief, -300).outputs['Color'], bump.inputs['Color'])
l.new(bump.outputs['Normal'], own.inputs['Normal'])

# ---- seen from four sides ------------------------------------------------------------------------------------------------------------------------
if VIEWS:
    os.makedirs(VIEWS, exist_ok=True)
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x, scene.render.resolution_y = 720, 720
    scene.render.image_settings.file_format, scene.render.image_settings.quality = 'JPEG', 92
    world = bpy.data.worlds.new('room')
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value, world.node_tree.nodes['Background'].inputs[1].default_value = (0.62, 0.68, 0.76, 1), 0.7
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.data.angle, sun.rotation_euler = 3.2, 0.05, (math.radians(48), 0, math.radians(35))
    eye = bpy.data.objects.new('eye', bpy.data.cameras.new('eye'))
    scene.collection.objects.link(sun)
    scene.collection.objects.link(eye)
    scene.camera, eye.data.lens = eye, 60
    middle = Vector(((low_corner + high_corner) / 2).tolist())
    for who in (high, light):
        high.hide_render, light.hide_render = who is not high, who is not light
        for i, (turn, lift, near) in enumerate([(-60, 14, 1), (30, 10, 1), (120, 14, 1), (-80, 8, 0.42)]):
            a, b, far = math.radians(turn), math.radians(lift), size * 2.35 * near
            look = middle + Vector((0, 0, size * (0.16 if near < 1 else 0)))
            eye.location = look + Vector((math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b))) * far
            eye.rotation_euler = (look - eye.location).to_track_quat('-Z', 'Y').to_euler()
            scene.render.filepath = os.path.join(VIEWS, f'{"a-original" if who is high else "b-light"}-{i}.jpg')
            bpy.ops.render.render(write_still=True)
    say('seen from four sides')

alone(light)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_tangents=False,
                          export_animations=False, export_skins=False, export_image_format='JPEG', export_jpeg_quality=93)
say(f'wrote {out}: {os.path.getsize(out) / 2 ** 20:.1f} MB')

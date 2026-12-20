"""Prepare the six AssetHub reliefs for the song and the explorer's map.
Blender -b --factory-startup --python-exit-code 1 --python tools/blender-ferdin.py -- <folder> [names ...]
The .blend retains both the source and the finished medallion. One small transparent
bake per relief is shared by the two DOM views. No meshes to load on the tablet.
"""
from pathlib import Path
import math
import sys
import json
import hashlib
import bpy
import bmesh
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
base = Path(args[0])
badges = ['spor', 'notur', 'vaengur', 'ljosfluga', 'fiskur', 'hjartatre']


def aim(obj, point):
    obj.location = Vector(point)
    obj.rotation_euler = (-obj.location).to_track_quat('-Z', 'Y').to_euler()


def build(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    folder = base / name
    src, = (folder / 'original').glob('*.glb')
    bpy.ops.import_scene.gltf(filepath=str(src))
    scene = bpy.context.scene
    original, = [o for o in scene.objects if o.type == 'MESH']
    original.name = 'Tripo 3.5 ' + name
    pin = original.copy()
    pin.data = original.data.copy()
    scene.collection.objects.link(pin)
    pin.name = 'Glerungur ' + name
    original.hide_viewport = original.hide_render = True
    # The faces lie along X. Recenter, flatten the unusually tall relief on the
    # fish and set one consistent outline and edge depth for all six coins.
    geo = pin.data
    geo.transform(pin.matrix_world)
    pin.parent = None
    pin.matrix_world.identity()
    bm = bmesh.new()
    bm.from_mesh(geo)
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=.000018)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    low = Vector([min(v.co[k] for v in bm.verts) for k in range(3)])
    high = Vector([max(v.co[k] for v in bm.verts) for k in range(3)])
    depth, width, height = high - low
    if depth >= min(width, height):
        raise ValueError('check relief axis')
    center = (low + high) / 2
    for v in bm.verts:
        v.co -= center
        v.co.x *= .183 / depth
        v.co.y /= width
        v.co.z /= height
    bm.to_mesh(geo)
    bm.free()
    pin.data.update()
    # Keep the painted glaze and baked occlusion, make metal readable in small
    # highlights. Remove the AI normal map's high-frequency glitter.
    mat = pin.active_material = pin.active_material.copy()
    nodes = mat.node_tree.nodes
    surface = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    for socket, value in [('Roughness', .35), ('Metallic', .28), ('Normal', None)]:
        slot = surface.inputs[socket]
        for link in list(slot.links):
            mat.node_tree.links.remove(link)
        if value is not None:
            slot.default_value = value
    scene.world = bpy.data.worlds.new('Soft box')
    scene.world.color = (.39, .42, .53)
    for i, (pos, power, size, colour) in enumerate([
        ((2, -2.2, 3.1), 173, 2.4, (1, .91, .75)),
        ((1.5, 1, -.7), 36, 1.8, (1, .89, .74)),
        ((-.1, 1.3, 1.8), 90, 1.5, (.85, .91, 1)),
    ]):
        bpy.ops.object.light_add(type='AREA')
        lamp = bpy.context.object
        aim(lamp, pos)
        lamp.data.energy = power
        lamp.data.size = size
        lamp.data.color = colour
    bpy.ops.object.camera_add()
    camera = scene.camera = bpy.context.object
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = 1.036
    aim(camera, (3, -.10, .18))
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 8
    scene.cycles.max_bounces = 2
    scene.cycles.use_denoising = True
    scene.render.resolution_x = scene.render.resolution_y = 384
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.render.filepath = str(folder / 'relief.png')
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(folder / 'worked.blend'), compress=True)
    bpy.ops.render.render(write_still=True)
    info = dict(name=name, triangles=len(original.data.polygons),
                hash=hashlib.sha256(src.read_bytes()).hexdigest())
    (folder / 'relief.json').write_text(json.dumps(info, indent=2))
    print('PIN', name, info, flush=True)


for badge in args[1:] or badges:
    build(badge)

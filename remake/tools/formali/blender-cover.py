"""Blender 5.3 -b --factory-startup --python blender-cover.py -- <art root>
Read the six original AssetHub downloads. Keep editable copies in the art archive.
For a single item append its name. Re-run the packer after changing topology.
"""
from pathlib import Path
import bpy
import bmesh
import hashlib
import json
import math
import sys
import numpy as np
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index('--') + 1:]
archive = Path(args[0])
# Triangle target, albedo pixels, rotation about Blender's vertical axis.
items = {
    'stjornudyr': (2950, 512, -90),
    'birkibogi': (3780, 512, -90),
    'grenitre': (1080, 256, -90),
    'ljosker': (1640, 256, -90),
    'bokarhorn': (580, 256, -90),
    'bokarband': (810, 256, -90),
}


def paint(obj, resolution):
    # Flat roughness for all shots. Keep just the artist's albedo.
    mat = obj.active_material
    mat.use_backface_culling = False
    nodes = mat.node_tree.nodes
    surface = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    for socket in ('Normal', 'Metallic', 'Roughness', 'Alpha'):
        for link in list(surface.inputs[socket].links):
            mat.node_tree.links.remove(link)
    surface.inputs['Roughness'].default_value = .83
    surface.inputs['Metallic'].default_value = 0
    source = surface.inputs['Base Color'].links[0].from_node
    for node in list(nodes):
        if node.type == 'TEX_IMAGE' and node != source:
            nodes.remove(node)
    img = source.image.copy()
    img.scale(resolution, resolution)
    source.image = img
    mat.name = obj.name


def build(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    budget, resolution, yaw = items[name]
    folder = archive / name
    source = next((folder / 'original').glob('*.glb'))
    bpy.ops.import_scene.gltf(filepath=str(source), import_pack_images=True)
    original, = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    obj = original.copy()
    obj.data = original.data.copy()
    original.select_set(False)
    original.hide_render = original.hide_viewport = True
    bpy.context.scene.collection.objects.link(obj)
    obj.name = obj.data.name = name
    obj.data.transform(Matrix.Rotation(math.radians(yaw), 4, 'Z') @ obj.matrix_world)
    obj.parent = None
    obj.matrix_world = Matrix.Identity(4)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    obj.active_material = original.active_material.copy()
    paint(obj, resolution)
    if obj.data.has_custom_normals:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    xyz = np.array([v.co[:] for v in obj.data.vertices])
    lo, hi = xyz.min(0), xyz.max(0)
    centre = (hi + lo) / 2
    centre[2] = lo[2]
    if name == 'grenitre':
        centre[:2] = np.median(xyz[xyz[:, 2] - lo[2] < .05, :2], axis=0)
    obj.data.transform(Matrix.Translation(-Vector(centre)))

    # Keep UV corners, weld the geometry and remove slivers before reducing.
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.000022)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=.000004)
    for edge in bm.edges:
        edge.smooth = True
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    dec = obj.modifiers.new(name='Silhouette', type='DECIMATE')
    dec.ratio = min(1., budget / len(obj.data.polygons))
    dec.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=dec.name)
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    for face in bm.faces:
        face.smooth = True
    for edge in bm.edges:
        edge.smooth = edge.calc_face_angle(0) < (.76 if name in ('stjornudyr', 'bokarhorn') else 1.16)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.validate()
    obj.data.update()
    bpy.context.view_layer.update()
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(folder / 'worked.blend'), compress=True)
    bpy.ops.export_scene.gltf(filepath=str(folder / 'small.glb'), export_format='GLB', use_selection=True,
                              export_animations=False, export_skins=False, export_tangents=False,
                              export_image_format='WEBP', export_image_quality=85)
    stats = dict(name=name, original=len(original.data.polygons), triangles=len(obj.data.polygons),
                 source=hashlib.sha256(source.read_bytes()).hexdigest(), dimensions=list(obj.dimensions))
    (folder / 'bake.json').write_text(json.dumps(stats, indent=2))
    print('BAKED', stats, flush=True)


for asset in args[1:] or items:
    build(asset)

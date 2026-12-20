"""Assemble the chapter 3 Blender workbench after the individual bakes.

Run blender -b --factory-startup --python blender-valley.py -- <art directory>.
The game stores a single painted leaf and bends it at runtime. The editable
copies here show all four shapes and their uncurl keys at full detail.
"""
import math
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector
import numpy as np

root = Path(sys.argv[sys.argv.index('--') + 1])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = 'Þórseðla og minnsta ljósið'


def collection(name, visible=True):
    group = bpy.data.collections.new(name)
    scene.collection.children.link(group)
    group.hide_viewport = group.hide_render = not visible
    return group


levels = [collection(f'0{i+1}  {name}', i == 0) for i, name in enumerate(
          ['Nærmynd', 'Millifjarlægð', 'Fjarska'])]
guests = collection('04  Ljósflugan og auga Þórseðlu')
leaves = collection('05  Felublöðin fjögur')


def show(obj, group, x, z, size, tilt=.12, spin=-.12, scale=None):
    group.objects.link(obj)
    obj.hide_viewport = obj.hide_render = False
    obj.hide_set(False)
    obj.rotation_euler = (tilt, 0, spin)
    bpy.context.view_layer.update()
    corners = [obj.rotation_euler.to_matrix() @ Vector(v) for v in obj.bound_box]
    lo = Vector(tuple(min(c[k] for c in corners) for k in range(3)))
    hi = Vector(tuple(max(c[k] for c in corners) for k in range(3)))
    scale = scale or size / max((hi-lo).x, (hi-lo).z)
    obj.scale = (scale,)*3
    obj.location = Vector((x, 0, z)) - scale*(lo+hi)*.5
    return scale


def preview(mesh):
    # Keep packed textures in the shader. Show their colours in solid mode too.
    mat = mesh.materials[0]
    image = next(n.image for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE')
    if not image.packed_file:
        image.pack()
    w, h = image.size[:]
    rgba = np.array(image.pixels[:]).reshape((h, w, 4))
    uv = mesh.uv_layers.active
    layer = mesh.color_attributes.new(name='Sýnishorn', type='BYTE_COLOR', domain='CORNER')
    for loop in mesh.loops:
        u, v = uv.data[loop.index].uv
        layer.data[loop.index].color_srgb = rgba[max(0,min(h-1,int(h*v))), max(0,min(w-1,int(w*u)))]
    mesh.color_attributes.active_color = layer


def blade(source, i):
    obj = bpy.data.objects.new('Felublað ' + str(i+1), source.data.copy())
    tint = (0x99d788, 0xd8ffa0, 0x83ddaf, 0xffef91)[i]
    rgb = [(tint >> b & 255)/255 for b in (16,8,0)]
    for c in obj.data.color_attributes.active_color.data:
        c.color_srgb = (*(a*b for a,b in zip(c.color_srgb, rgb)), 1.)
    width = (1.47, 1.83, 1.29, 1.58)[i]
    length = (1.47, 1.28, 1.55, 1.43)[i]
    rest = [v.co.copy() for v in obj.data.vertices]
    for v, (x,y,z) in zip(obj.data.vertices, rest):
        arc = x*x+y*y
        v.co = (x*width, y*length*(1+.28*x*i), .83*z+arc*(.25+.14*i)+.025*math.sin(i+x*8))
    obj.data.update()
    obj.shape_key_add(name='Basis', from_mix=False)
    key = obj.shape_key_add(name='uncurl', from_mix=False)
    for v, (x,y,z) in zip(key.data, rest):
        v.co += Vector((.18*x, .23*y, -.83*(x*x+y*y)))
    show(obj, leaves, (i-1.5)*1.48, -1.32, 1.22, .89, (.33, 2.4, 1.7, -.82)[i])


for name, x, z, tilt in [
    ('risarot', -2.22, 1.29, .07), ('risakrona', -.74, 1.29, .07),
    ('hvitratre', .74, 1.29, .07), ('mosagrein', 2.22, 1.29, .41),
    ('felublad', -2.22, 0, .92), ('ungi', 2.22, 0, .37),
]:
    with bpy.data.libraries.load(str(root / name / 'worked.blend')) as (_, out):
        out.objects = [f'{name}-{j}' for j in range(3)]
    sc = None
    for j, obj in enumerate(out.objects):
        sc = show(obj, levels[j], x, z, 1.19, tilt, -.23, sc)
        if name == 'mosagrein':
            obj.shape_key_add(name='Basis', from_mix=False)
            flex = obj.shape_key_add(name='weight', from_mix=False)
            for v in flex.data:
                u = v.co.x
                v.co.z += (.46*math.sin(math.pi*u)*u-.32*u**3)/6.45
    if name == 'felublad':
        for i in range(4):
            blade(out.objects[0], i)

for path, name, x, tilt, spin in [
    (root/'ljosfluga'/'worked.blend', 'near', -.74, .36, -1.12),
    (root/'Gullauga.blend', 'Þórseðla • auga', .74, 0, 0),
]:
    with bpy.data.libraries.load(str(path)) as (_, out):
        out.objects = [name]
    obj = out.objects[0]
    if name == 'near':
        obj.name = 'Minnsta ljósið'
    preview(obj.data)
    show(obj, guests, x, 0, 1.1, tilt, spin)

bpy.ops.object.select_all(action='DESELECT')
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type != 'VIEW_3D':
            continue
        v = area.spaces.active
        v.region_3d.view_rotation = Matrix.Rotation(math.pi/2,4,'X').to_quaternion()
        v.region_3d.view_location = (0,0,0)
        v.region_3d.view_distance = 5.85
        v.region_3d.view_perspective = 'ORTHO'
        v.shading.type = 'SOLID'
        v.shading.color_type = 'VERTEX'
        v.shading.show_cavity = True
        v.shading.cavity_type = 'WORLD'
        v.shading.background_type = 'VIEWPORT'
        v.shading.background_color = (.024, .053, .071)
        v.overlay.show_overlays = False
bpy.context.preferences.filepaths.save_version = 0
file = str(root/'Thokudalur-Egils.blend')
bpy.ops.wm.save_as_mainfile(filepath=file, compress=True)
bpy.ops.wm.open_mainfile(filepath=file)
for group in bpy.context.scene.collection.children:
    assert all(o.data.color_attributes.active_color for o in group.objects)
    print(group.name, len(group.objects), sum(len(o.data.polygons) for o in group.objects))
assert len(bpy.context.visible_objects) == 12
assert len(bpy.context.scene.objects) == 24
assert sum(bool(o.data.shape_keys) for o in bpy.context.visible_objects) == 6
assert sum(bool(i.packed_file) for i in bpy.data.images) >= 2
print('OK', len(bpy.context.scene.objects), 'meshes', len(bpy.context.visible_objects), 'visible')

"""Blender -b --factory-startup --python blender-flight-bird.py -- <art>.
Spread and broaden the songbird's primaries on both meshes without losing
their wing weights, UV seams or the original embedded colour map.
"""
import bpy
import json
import struct
import sys
from pathlib import Path
from mathutils import Vector

art = Path(sys.argv[sys.argv.index('--') + 1])
folder = Path(__file__).resolve().parents[1] / 'assets/critters'
raw = (folder / 'fugl.glb').read_bytes()
length = struct.unpack_from('<I', raw, 12)[0]
doc = json.loads(raw[20:20+length])
body = bytearray(raw[28+length:])
extras = doc['scenes'][0]['extras']
hinge = Vector(extras['wing']['shoulder'])
spread = 1.65
chord = 1.61
bpy.ops.wm.read_factory_settings(use_empty=True)


def accessor(i):
    a = doc['accessors'][i]
    v = doc['bufferViews'][a['bufferView']]
    return a, v.get('byteOffset', 0) + a.get('byteOffset', 0), v.get('byteStride')


for node in doc['nodes']:
    mesh = doc['meshes'][node['mesh']]
    prim, = mesh['primitives']
    attrs = prim['attributes']
    pos, start, stride = accessor(attrs['POSITION'])
    tag, tags, _ = accessor(attrs['_WING'])
    normal, normals, step = accessor(attrs['NORMAL'])
    assert pos['componentType'] == 5122 and tag['componentType'] == 5126 and normal['componentType'] == 5120
    scale, sy, sz = node['scale']
    assert scale == sy == sz
    points = []
    for i in range(pos['count']):
        p = Vector(struct.unpack_from('<hhh', body, start+i*(stride or 6))) * (scale/32767)
        side, = struct.unpack_from('<f', body, tags+i*4)
        if side:
            p.z = side*(hinge.z + spread*(abs(p.z)-hinge.z))
            p.x = hinge.x + chord*(p.x-hinge.x)
            at = normals+i*(step or 3)
            n = Vector(struct.unpack_from('<bbb', body, at))
            n.x /= chord
            n.z /= spread
            n.normalize()
            struct.pack_into('<bbb', body, at, *(round(x*127) for x in n))
        points.append(p)
    cube = max(abs(x) for p in points for x in p)
    values = [[round(32767*x/cube) for x in p] for p in points]
    node['scale'] = [cube]*3
    pos['min'] = list(map(min, zip(*values)))
    pos['max'] = list(map(max, zip(*values)))
    for i, row in enumerate(values):
        struct.pack_into('<hhh', body, start+i*(stride or 6), *row)
    if node['name'] == 'near':
        extras['width'] = max(p.z for p in points)-min(p.z for p in points)

extras['wing']['span'] = spread
extras['wing']['chord'] = chord
meta = json.dumps(doc, separators=(',', ':')).encode()
meta += b' '*(-len(meta) % 4)
out = folder / 'arflug.glb'
out.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, 28+len(meta)+len(body), len(meta), b'JSON')
                + meta + struct.pack('<I4s', len(body), b'BIN\0') + body)
bpy.ops.import_scene.gltf(filepath=str(out))
for ob in bpy.context.scene.objects:
    if ob.type == 'MESH':
        assert not ob.data.validate()
        ob.hide_viewport = ob.hide_render = ob.name == 'far'
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(art/'arflug.blend'))
print('Flight wingspan', extras['width'])

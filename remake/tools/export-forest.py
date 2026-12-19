"""Export three geometric detail levels, including the vertex paint, in one GLB.
Usage is the same as blender-forest.py. Run tools/quantize-glb.mjs on the result.
"""
import bpy
import sys
from pathlib import Path

args = sys.argv[sys.argv.index('--') + 1:]
root = Path(args[0])
names = args[1:] or sorted(x.parent.name for x in root.glob('*/forest.json'))
bpy.ops.wm.read_factory_settings(use_empty=True)
for name in names:
    with bpy.data.libraries.load(str(root / name / 'worked.blend')) as (data, out):
        out.objects = [f'{name}-{i}' for i in range(3)]
    for obj in out.objects:
        obj.hide_viewport = obj.hide_render = False
        bpy.context.scene.collection.objects.link(obj)
        assert obj.data.color_attributes.active_color is not None
        obj.data.materials.clear()
        obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(root/'forest-raw.glb'), export_format='GLB', use_selection=True,
                          export_materials='NONE', export_texcoords=False, export_normals=True,
                          export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True,
                          export_skins=False, export_animations=False, export_yup=True)
print('Exported', len(names), 'forest models')

"""Blender 5.3 -b --factory-startup --python blender-opening.py -- <art root>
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
root = Path(__file__).resolve().parents[2]
# Budget, albedo pixels, rotation about the upright axis.
items = {
    'raudathak': (5800, 1024, -90),
    'birki': (2250, 512, -90),
    'hurd': (1840, 512, -90),
    'sumarblom': (1020, 512, -90),
    'risaboli': (2180, 512, -90),
    'mavur': (1190, 256, 0),
    'leikfang': (4646, 0, 0),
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


def foliage(obj, name, budget):
    # Thousands of tiny UV seams on the leaves turn into holes if collapsed
    # directly. Keep the artist's silhouette as a volume, then restore the
    # drooping crown, white stem, leaves and garden flowers in the same mesh.
    tree = name == 'birki'
    obj.data.materials.clear()
    obj.data.remesh_voxel_size = .0086 if tree else .018
    obj.data.use_remesh_preserve_volume = True
    bpy.ops.object.voxel_remesh()
    obj.data.calc_loop_triangles()
    dec = obj.modifiers.new(name='Crown', type='DECIMATE')
    dec.ratio = min(1., (budget - (395 if tree else 490)) / len(obj.data.loop_triangles))
    dec.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=dec.name)
    mesh = obj.data
    mesh.validate()
    coords = [v.co.copy() for v in mesh.vertices]
    faces = [f.vertices[:] for f in mesh.polygons]
    colors = []
    rng = np.random.default_rng(744)
    def point(p, color):
        coords.append(Vector(p))
        colors.append([*color, 1])
        return len(coords)-1
    def branch(a, b, r, tip):
        base = len(coords)
        along = Vector(b)-Vector(a)
        q = along.to_track_quat('Z', 'Y')
        for k in range(7):
            p = Vector(a)+along*(k/6)
            for i in range(7):
                angle = math.tau*i/7
                reach = r+(tip-r)*k/6
                c = (.97,.94,.87) if (k*11+3*i)%9 else (.51,.48,.42)
                point(p+q @ Vector((reach*math.cos(angle), reach*math.sin(angle), 0)), c)
                if k:
                    x=base+7*(k-1)+i
                    y=base+7*(k-1)+(i+1)%7
                    faces.extend(((x,y,y+7),(x,y+7,x+7)))
    for i, p in enumerate(coords):
        z = p.z
        t = min(1, max(0, z if tree else z*2.7))
        light = min(1., .25*t+.55*max(mesh.vertices[i].normal.z,0)+.2*rng.random())
        leaf = (.16+light*.43,.39+light*.42,.16+light*.08)
        if tree and z < .57 and abs(p.x)<.09 and abs(p.y)<.085:
            leaf = (.95,.91,.85) if i%7 else (.45,.39,.33)
        colors.append([*leaf,1])
    if tree:
        branch((0,0,-.013),(-.019,0,.36),.022,.016)
        branch((-.019,0,.36),(-.048,0,.71),.017,.008)
        branch((-.019,0,.39),(.19,.012,.705),.013,.005)
        branch((-.032,0,.47),(-.226,-.012,.714),.012,.005)
        # Thin, irregular lenticels lie across the white trunk.
        for j in range(22):
            z = .037 + .022*j
            angle = j*2.445
            reach = .0245 - .018*z
            radial = Vector((math.cos(angle),math.sin(angle),0))
            along = Vector((-radial.y,radial.x,0))*(.007+.005*math.sin(1+j*.68))
            p = Vector((-.059*z,0,z))+radial*reach
            top = Vector((0,0,.0027))
            color = (.24,.19,.17)
            a,b,c,d = [point(v,color) for v in (p+top,p+along,p-top,p-along)]
            faces.extend(((a,b,c),(a,c,d)))
    else:
        from mathutils.bvhtree import BVHTree
        surface = BVHTree.FromPolygons(coords, faces, all_triangles=True)
        for i in range(25):
            a = i*2.39996323
            r = .413*math.sqrt((i+.35)/25)
            up = Vector((r*math.cos(a),r*math.sin(a),1))
            p, n, _, _ = surface.ray_cast(up,(0,0,-1))
            if p is None:
                continue
            n = (n*.46+Vector((up.x*1.65,up.y*1.65,.57))).normalized()
            rot = n.to_track_quat('Z','Y')
            center = point(p+n*.034,(1.,.57,.06))
            colour = [(1.,.86,.18),(1.,.98,.83),(1.,.52,.23),(1.,.97,.78),(1.,.33,.16)][i%5]
            size = .076+.013*math.sin(i*31)
            for k in range(18):
                angle = a+k*math.tau/18
                radius = size*(.46 if k%3==0 else 1)
                point(p+rot @ Vector((radius*math.cos(angle),radius*math.sin(angle),.024+radius*.38)),colour)
                faces.append((center,center+1+k,center+1+(k+1)%18))
    geo = bpy.data.meshes.new(name)
    geo.from_pydata(coords,[],faces)
    geo.validate()
    attr = geo.color_attributes.new(name='Paint', type='BYTE_COLOR', domain='POINT')
    attr.data.foreach_set('color_srgb', np.array(colors,dtype=np.float32).ravel())
    geo.color_attributes.active_color_index = 0
    obj.data = geo
    mat = bpy.data.materials.new(name='Summer')
    shader = mat.node_tree.nodes
    surface = next(n for n in shader if n.type == 'BSDF_PRINCIPLED')
    color = shader.new('ShaderNodeVertexColor')
    color.layer_name = 'Paint'
    mat.node_tree.links.new(color.outputs['Color'],surface.inputs['Base Color'])
    obj.data.materials.append(mat)


def build(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    budget, resolution, yaw = items[name]
    folder = archive / name
    folder.mkdir(exist_ok=True)
    toy = name == 'leikfang'
    source = root / 'assets/characters/stegosaurus.glb' if toy else next((folder / 'original').glob('*.glb'))
    bpy.ops.import_scene.gltf(filepath=str(source), import_pack_images=True)
    original = max((o for o in bpy.context.scene.objects if o.type == 'MESH'), key=lambda o: len(o.data.polygons))
    obj = original.copy()
    obj.data = original.data.copy()
    bpy.context.scene.collection.objects.link(obj)
    obj.name = obj.data.name = name
    obj.modifiers.clear()
    obj.vertex_groups.clear()
    if not toy:
        obj.data.transform(Matrix.Rotation(math.radians(yaw), 4, 'Z') @ obj.matrix_world)
    obj.parent = None
    obj.matrix_world = Matrix.Identity(4)
    for o in bpy.context.scene.objects:
        o.select_set(False)
        if o != obj:
            o.hide_viewport = o.hide_render = True
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    if toy:
        obj.data.materials.clear()
    else:
        obj.active_material = original.active_material.copy()
        if name not in ('birki','sumarblom'):
            paint(obj, resolution)
        xyz = np.array([v.co[:] for v in obj.data.vertices])
        lo, hi = xyz.min(0), xyz.max(0)
        centre = (hi + lo) / 2
        if name != 'mavur':
            centre[2] = lo[2]
        if name in ('birki', 'risaboli'):
            foot = xyz[(xyz[:, 2] - lo[2]) < .061 * (hi[2] - lo[2])]
            centre[:2] = np.median(foot[:, :2], axis=0)
        obj.data.transform(Matrix.Translation(-Vector(centre)))
        if obj.data.has_custom_normals:
            bpy.ops.mesh.customdata_custom_splitnormals_clear()
    # Weld UV splits without erasing any of the toy's three luminous rows.
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    if toy:
        row = bm.verts.layers.float['_PLATEROW']
        rows = [[v for v in bm.verts if round(v[row]) == i] for i in range(4)]
        for group in rows:
            bmesh.ops.remove_doubles(bm, verts=group, dist=3e-7)
    else:
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.000022)
        bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=.000004)
    for edge in bm.edges:
        edge.smooth = True
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()
    if name in ('birki','sumarblom'):
        foliage(obj, name, budget)
    else:
        dec = obj.modifiers.new(name='Silhouette', type='DECIMATE')
        dec.ratio = .121 if toy else min(1., budget / len(obj.data.polygons))
        dec.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=dec.name)
    if toy:
        for v in obj.data.attributes['_PLATEROW'].data:
            v.value = round(v.value)
    for face in obj.data.polygons:
        face.use_smooth = True
    # Keep the timber joints and roof ridges crisp under raking sunlight.
    if name in ('raudathak', 'hurd'):
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        for edge in bm.edges:
            edge.smooth = edge.calc_face_angle(0) < .76
        bm.to_mesh(obj.data)
        bm.free()
    obj.data.update()
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(folder / 'worked.blend'), compress=True)
    bpy.ops.export_scene.gltf(filepath=str(folder / 'small.glb'), export_format='GLB', use_selection=True,
                              export_attributes=toy, export_vertex_color='ACTIVE', export_animations=False, export_skins=False,
                              export_materials='NONE' if toy else 'EXPORT', export_tangents=False,
                              export_image_format='WEBP', export_image_quality=85)
    stats = dict(name=name, original=len(original.data.polygons), triangles=len(obj.data.polygons),
                 source=hashlib.sha256(source.read_bytes()).hexdigest(), dimensions=list(obj.dimensions))
    (folder / 'bake.json').write_text(json.dumps(stats, indent=2))
    print('BAKED', stats, flush=True)


for asset in args[1:] or items:
    build(asset)

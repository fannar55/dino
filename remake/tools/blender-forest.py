"""Make the forest library. Blender 5.3 -b --factory-startup --python-exit-code 1
--python blender-forest.py -- <folder with name/original/*.glb> [names...].
The first run also makes editable, textured source collections in each .blend.
"""
from pathlib import Path
import math
import sys
import hashlib
import json
import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform

args = sys.argv[sys.argv.index('--') + 1:]
root = Path(args[0])
# Triangles by distance. Mid and far are the most frequently seen trees.
limits = {
    'lind': (3600, 1050, 254), 'eik': (3980, 1180, 288), 'almur': (3150, 970, 238),
    'apaskott': (3400, 1200, 310), 'barr': (3500, 1200, 316),
    'fen': (3800, 1230, 338), 'myri': (3550, 1180, 310),
    'burkni': (1050, 408, 172), 'sagopalmi': (1040, 394, 164),
    'bolur': (850, 306, 156), 'raetur': (680, 232, 118),
    'klettur': (280, 116, 68), 'steinar': (316, 126, 78),
    'sveppir': (496, 202, 90), 'kantarella': (484, 210, 94),
    'blom': (556, 220, 106), 'vatnalilja': (346, 138, 64),
    'stubbur': (896, 320, 138), 'hreidur': (730, 310, 136),
}

# The wetland is its own download. Keep the 19-model forest as the default.
forest = list(limits)
limits.update({
    'elfting': (530, 219, 66), 'dunkefli': (390, 219, 66), 'stor': (210, 121, 56),
    'rekavidur': (880, 316, 134), 'sker': (326, 132, 66), 'hallatre': (2480, 914, 288),
    'thufa': (446, 182, 82), 'kjarr': (698, 260, 100),
    'risarot': (3690, 1330, 490), 'risakrona': (4050, 1450, 530),
    'mosagrein': (1980, 876, 336), 'felublad': (1280, 590, 210),
    'hvitratre': (1890, 744, 284), 'ungi': (2390, 930, 360),
    'sylla': (3540, 1010, 332), 'studlar': (1120, 450, 154),
    'fossbrun': (1150, 430, 172), 'arbakki': (1190, 480, 176),
    'vindtre': (2840, 1090, 346), 'engitoppur': (1170, 442, 160),
    'snunblad': (2480, 810, 260), 'froskalilja': (1540, 588, 184),
    'taktdrumbur': (1610, 690, 224), 'songblom': (1490, 510, 210),
    'skjaldbokusker': (970, 392, 156), 'bogasef': (1870, 724, 296),
    'fjallabirki': (2280, 842, 296), 'stikla': (704, 338, 126),
    'froskasteinn': (432, 164, 72), 'lambagras': (1180, 398, 164),
    'fifa': (970, 326, 132), 'skard': (1230, 432, 138),
    'vaengbord': (1370, 738, 300), 'kudungur': (1310, 626, 292),
    'blomaljos': (160, 110, 70), 'stjornustudull': (910, 386, 168),
    'glostjarna': (570, 190, 86), 'sjounda': (864, 438, 192),
})


def select(obj):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)


def duplicate(src, name):
    obj = src.copy()
    obj.data = src.data.copy()
    obj.name = obj.data.name = name
    bpy.context.scene.collection.objects.link(obj)
    return obj


def colour_transfer(src):
    # Sample the original albedo via the high mesh's closest triangle. Sampling
    # per point rather than per corner lets the game weld the painted seams and
    # draw the entire wood in the existing wind/lighting pass without textures.
    mesh = src.data
    mesh.calc_loop_triangles()
    vertices = [v.co.copy() for v in mesh.vertices]
    faces = [t.vertices[:] for t in mesh.loop_triangles]
    tree = BVHTree.FromPolygons(vertices, faces, all_triangles=True)
    uv = mesh.uv_layers.active.data
    coord = [Vector((p.uv.x, p.uv.y, 0.)) for p in uv]
    bsdf = next(n for n in src.active_material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    img = bsdf.inputs['Base Color'].links[0].from_node.image
    w, h = img.size[:]
    rgba = np.empty(w*h*4, np.float32)
    img.pixels.foreach_get(rgba)
    image = rgba.reshape(h, w, 4)[:, :, :3]

    def project(p):
        hit, _, tri, _ = tree.find_nearest(p)
        a, b, c = faces[tri]
        u, v, t = mesh.loop_triangles[tri].loops
        pt = barycentric_transform(hit, vertices[a], vertices[b], vertices[c], coord[u], coord[v], coord[t])
        return (round(pt.y*h - .5) % h, round(pt.x*w - .5) % w)

    def transfer(obj, lod):
        data = obj.data
        # The median over a small cross prevents isolated black specks on
        # ridges at UV seams. Vertex colours are stored in sRGB by Blender.
        y, x = np.array([project(v.co) for v in data.vertices]).T
        r = (2, 4, 6)[lod]
        col = np.median(np.stack([image[(y+dy) % h, (x+dx) % w] for dy, dx in
                                  [(0, 0), (r, 0), (-r, 0), (0, r), (0, -r)]]), axis=0)
        rgba = np.ones((len(data.vertices), 4), dtype=np.float32)
        # Retain saturation and lighter leaf tips in the forest's warm skylight.
        luma = col @ [.23, .66, .11]
        col = col * 1.24 - .24 * luma[:, None]
        rgba[:, :3] = np.clip(col, .005, 1)
        colors = data.color_attributes.new(name='Leaves', type='BYTE_COLOR', domain='POINT')
        colors.data.foreach_set('color_srgb', rgba.ravel())
        data.color_attributes.active_color_index = 0
    return transfer


def collapse(obj, n, repair=True):
    select(obj)
    while len(obj.data.polygons) > n:
        before = len(obj.data.polygons)
        mod = obj.modifiers.new('Silhouette', 'DECIMATE')
        mod.ratio = max(.001, n / before)
        mod.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=mod.name)
        if len(obj.data.polygons) >= before:
            break
    if len(obj.data.polygons) > n + 4:
        if not repair:
            raise ValueError(f'{obj.name}: collapse stopped at {len(obj.data.polygons)} > {n}')
        # Intersecting needles or petal sheets can prevent edge collapse.
        obj.data.remesh_voxel_size = 1 / (64 if n < 400 else 154)
        obj.data.use_remesh_preserve_volume = True
        bpy.ops.object.voxel_remesh()
        collapse(obj, n, False)
    for p in obj.data.polygons:
        p.use_smooth = True
    obj.data.update()


def saxifrage(obj, lod):
    """Seat little five-petalled flowers on the simplified moss cushion.
    Keep the centres and notches separate from the sampled leaf colours.
    """
    mesh = obj.data
    paint = mesh.color_attributes['Leaves'].data
    coords = [v.co.copy() for v in mesh.vertices]
    faces = [f.vertices[:] for f in mesh.polygons]
    tree = BVHTree.FromPolygons(coords, faces, all_triangles=True)
    colors = []
    for v, point in zip(coords, paint):
        red, green, blue, _ = point.color_srgb
        # A pink texel between green vertices otherwise produces grey streaks.
        l = .23*red+.65*green+.12*blue
        colors.append((.19+.23*l, .28+.46*l, .18+.16*l, 1.))
    for i in range((18, 9, 5)[lod]):
        theta = i*2.39996323
        r = .39*math.sqrt((i+.24)/(18, 9, 5)[lod])
        p, n, _, _ = tree.ray_cast((r*math.cos(theta), r*math.sin(theta), 1.), (0, 0, -1))
        if p is None:
            continue
        normal = (n*.7+Vector((0, 0, .56))).normalized()
        basis = normal.to_track_quat('Z', 'Y')
        size = (.067, .092, .112)[lod]*(1+.17*math.sin(i*37))
        center = len(coords)
        coords.append(p+normal*.011)
        colors.append((1., .74, .22, 1.))
        # Pale edges, raspberry throat, a shallow cup to catch the sunset.
        for j in range(15):
            angle = theta+j*math.tau/15
            edge = j % 3 != 0
            d = size if edge else size*.46
            local = Vector((d*math.cos(angle), d*math.sin(angle), .013+d*.38))
            coords.append(p+basis @ local)
            colors.append((1., .42+.13*(i % 3), .81, 1.) if edge else (.89, .14, .44, 1.))
            faces.append((center, center+1+j, center+1+(j+1)%15))
    fresh = bpy.data.meshes.new(obj.name)
    fresh.from_pydata(coords, [], faces)
    for face in fresh.polygons:
        face.use_smooth = True
    attr = fresh.color_attributes.new(name='Leaves', type='BYTE_COLOR', domain='POINT')
    attr.data.foreach_set('color_srgb', np.array(colors, dtype=np.float32).ravel())
    fresh.color_attributes.active_color_index = 0
    obj.data = fresh
    bpy.data.meshes.remove(mesh)


def canopy_proxy(obj, name, lod, limit, source):
    """Keep the original tree's tiers at distance. A global decimator can
    otherwise turn a row of needles and a narrow stem into one long spike.
    Fit small hulls to the actual high mesh, independently per tier/frond.
    """
    tiers = {
        'barr': (.425, .61, .734, .846, 1.01),
        'myri': (.246, .478, .645, .817, 1.01),
        'burkni': (.402, 1.01),
        'sagopalmi': (.604, 1.01),
    }
    data = obj.data
    points = np.array([v.co[:] for v in source.data.vertices])
    fern = name in ('burkni', 'sagopalmi')
    step = tiers[name]
    stem_height = step[0]
    bm = bmesh.new()

    def hull(pts, budget):
        if len(pts) < 5:
            return
        part = bmesh.new()
        verts = [part.verts.new(p) for p in pts]
        bmesh.ops.convex_hull(part, input=verts, use_existing_faces=False)
        bmesh.ops.delete(part, geom=[v for v in part.verts if not v.link_faces], context='VERTS')
        bmesh.ops.triangulate(part, faces=part.faces[:])
        # Independent budgets stop a large crown consuming the entire trunk.
        part.to_mesh(data)
        part.free()
        collapse(obj, budget)
        bm.from_mesh(data)

    base = points[points[:, 2] < stem_height]
    sides = 6 if lod == 2 else 10
    rings = []
    for z in (0., .065, stem_height*.57, stem_height*.94, (.96 if not fern else stem_height + .15)):
        taken = base[abs(base[:, 2] - min(z, stem_height * .91)) < .035, :2]
        xy = np.median(taken, axis=0) if len(taken) else np.zeros(2)
        radius = np.median(np.linalg.norm(taken-xy, axis=1)) if len(taken) else .045
        if z > stem_height:
            radius = .045 if fern else .015
            if not fern:
                xy = np.median(points[points[:, 2] > .89, :2], axis=0)
        radius = max(.022, min(radius, .113 if z < .01 else .084 if fern else .057))
        ring = [bm.verts.new((xy[0]+radius*math.cos(2*math.pi*j/sides),
                              xy[1]+radius*math.sin(2*math.pi*j/sides), z)) for j in range(sides)]
        if rings:
            prev = rings[-1]
            for j in range(sides):
                bm.faces.new([prev[j-1], prev[j], ring[j], ring[j-1]])
        rings.append(ring)
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    remaining = limit - len(bm.faces)
    if fern:
        crown = points[points[:, 2] >= stem_height]
        middle = np.median(base[base[:, 2] >= np.percentile(base[:, 2], 82), :2], axis=0)
        angles = np.arctan2(*(crown[:, :2] - middle).T)
        parts = 7 if lod == 2 else 10
        for i in range(parts):
            part = crown[np.floor((angles+math.pi)*parts/(2*math.pi)) == i]
            hull(np.vstack([part, [*middle, stem_height+.08]]), remaining // parts)
    else:
        # A separate hull for each hanging bough. Keep part of the gap
        # between neighbours, and rotate the seams from tier to tier.
        branches = (5, 5, 4, 1)
        for tier, (bottom, top, count) in enumerate(zip(step[:-1], step[1:], branches)):
            part = points[(points[:, 2] >= bottom) & (points[:, 2] < top)]
            centre = np.median(part[:, :2], axis=0)
            rel = part[:, :2] - centre
            radius = np.linalg.norm(rel, axis=1)
            angles = (np.arctan2(rel[:, 1], rel[:, 0]) + tier*1.17) % (2*math.pi)
            for j in range(count):
                sector = abs(angles * count / (2*math.pi) - j - .5)
                keep = (sector <= .5) & ((sector < .35) | (radius < .10) | (count == 1))
                samples = part[keep].copy()
                if count > 1:
                    u = np.clip(np.linalg.norm(samples[:, :2] - centre, axis=1) / max(radius), 0, 1)
                    samples[:, 2] += (.58-u)*.062
                    samples = np.vstack([samples, [*centre, bottom+.65*(top-bottom)]])
                hull(samples, remaining // sum(branches))
    bm.to_mesh(data)
    bm.free()
    data.update()


def reed_surface(obj, name, lod, high, transfer):
    """Retopologise the three wetland sculpts as bent, double-sided blades.

    Fit each leaf to a radial section of the original. Trace the seed heads
    with their own rings so a reduction never welds one to an adjacent leaf.
    """
    verts, faces, tint = [], [], []
    cloud = np.array([v.co[:] for v in high.data.vertices])
    high_z = cloud[:, 2].max()
    az = np.arctan2(cloud[:, 1], cloud[:, 0])
    radius = np.hypot(*cloud[:, :2].T)
    sedge = name == 'stor'
    gold = name == 'elfting'

    def vert(v, base, amount):
        i = len(verts)
        verts.append(v)
        tint.append((np.array(base), amount))
        return i

    # The apex positions are measured in the rooted unit sculpts.
    if not sedge:
        tips = ([(.016, -.144, 1.), (-.234, -.034, .787), (.269, -.002, .782),
                 (-.144, .059, .786), (.15, .043, .782)] if gold else
                [(-.005, .006, 1.), (-.103, -.07, .78), (.112, .002, .78)])
        sides = (5, 4, 3)[lod]
        for x, y, z in tips[:(5, 3, 1)[lod]]:
            # Neck, rounded bottom, full seed head, dome, tip.
            profile = [(0., .013), (.45, .012), (.761, .011), (.79, .034), (.856, .039),
                       (.946, .024 if gold else .035), (.982, .014), (1., .003)]
            keep = (range(8), (0, 2, 3, 5, 6, 7), (0, 2, 3, 5, 7))[lod]
            last = None
            for ring in keep:
                t, r = profile[ring]
                paint = ((.32+.41*t, .43+.27*t, .17) if ring <= 2 else
                         (.76, .45, .115) if gold else (.61, .325, .13))
                if ring >= 6:
                    paint = (.94, .68, .25) if gold else (.84, .56, .26)
                row = []
                for j in range(sides):
                    a = j*math.tau/sides
                    p = (x*t+r*math.cos(a), y*t+r*math.sin(a), z*t)
                    row.append(vert(p, np.array(paint)*(.91+.085*math.cos(a)), .7))
                if last:
                    for j in range(sides):
                        faces.extend([(last[j-1], last[j], row[j]), (last[j-1], row[j], row[j-1])])
                last = row

    count = ((14, 11, 8) if sedge else (12, 9, 6))[lod]
    segments = (8, 6, 4)[lod]
    for k in range(count):
        a = k*2.39996323
        axis = np.array((math.cos(a), math.sin(a), 0.))
        side = np.array((-math.sin(a), math.cos(a), 0.))
        keep = (np.cos(az-a) > .947) & (radius > (.14 if sedge else .109))
        if gold:
            keep &= cloud[:, 2] < .423
        if not sedge and not gold:
            keep &= cloud[:, 2] < .95
        part = cloud[keep]
        length = max(.16, np.percentile(part @ axis, 98))
        peak = np.percentile(part[:, 2], 97)
        lift = (.22 if sedge else .09)*peak*(.84+.26*math.sin(3.2*a))
        if sedge and k == 0:
            length, peak, lift = .087, high_z, .026
        width = (.046 if sedge else .024) * (1., 1.04, 1.12)[lod]
        last = None
        for j in range(segments+1):
            t = j/segments
            r = .02 + (length-.02)*(.27*t + .73*t*t)
            p = axis*r + side*(.036*math.sin(a*4.2)*t*t)
            p[2] = peak*math.sin(1.56*t) - lift*t**3
            w = width*(.54+.46*math.sin(t*math.pi))*(1.-t**3)
            twist = .56*math.sin(2.2*a)*t
            cross = side*math.cos(twist) + axis*math.sin(twist)
            colour = (.14+.43*t, .31+.43*t, .18+.13*t) if not gold else (.25+.39*t,.37+.34*t,.17+.08*t)
            if j == segments:
                faces.append((last[0], last[1], vert(p, colour, .63)))
            else:
                row = [vert(p+cross*sign*w, np.array(colour)*(1+.09*sign), .7) for sign in (-1, 1)]
                if last:
                    faces.extend([(last[0], last[1], row[0]), (row[0], last[1], row[1])])
                last = row
    mesh = bpy.data.meshes.new(obj.name+'-blades')
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj.data = mesh
    transfer(obj, lod)
    layer = mesh.color_attributes.active_color.data
    for i, (colour, amount) in enumerate(tint):
        col = np.array(layer[i].color_srgb[:3])
        layer[i].color_srgb = (*np.clip(col*(1-amount)+colour*amount, .01, 1.), 1.)
    for face in mesh.polygons:
        face.use_smooth = True


def sleeping_calf(high, source):
    # The sleeping animal in the telescope is the little Memory triceratops.
    # Project its two eyelid frames onto the original UVs before reduction.
    raw = source.read_bytes()
    gltf = json.loads(raw[20:20+int.from_bytes(raw[12:16], 'little')])
    eyes = next(n['extras']['face']['eyes'] for n in gltf['nodes'] if 'mesh' in n)
    m = high.data
    shader = next(n for n in high.active_material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    tex = shader.inputs['Base Color'].links[0].from_node.image
    w, h = tex.size[:]
    px = np.empty(w*h*4, np.float32)
    tex.pixels.foreach_get(px)
    image = px.reshape(h, w, 4)
    uv = np.array([v.uv[:] for v in m.uv_layers.active.data]) * [w, h]
    p = np.array([v.co[:] for v in m.vertices])
    points = p[:, [0,2,1]] * [1,1,-1] / .37515690048
    for eye in eyes:
        rel = points - eye['centre']
        u = rel @ eye['right'] / eye['halfWidth']
        v = rel @ eye['down'] / eye['top']
        depth = rel @ eye['normal']
        for tri in m.loop_triangles:
            ids = list(tri.vertices)
            if min(abs(depth[ids])) > .16 or min(u[ids]**2 + v[ids]**2) > 3.9:
                continue
            a,b,c = uv[list(tri.loops)]
            edges = np.array([b-a, c-a])
            if abs(np.linalg.det(edges)) < .001:
                continue
            lo,hi = np.floor(np.min([a,b,c],0)).astype(int), np.ceil(np.max([a,b,c],0)).astype(int)
            y,x = np.mgrid[lo[1]:hi[1], lo[0]:hi[0]]
            bc = (np.stack([x,y],-1)+.5-a) @ np.linalg.inv(edges)
            bary = np.concatenate([1-bc.sum(-1, keepdims=True),bc],-1)
            cut = bary.min(-1) >= -.03
            U,V = bary @ u[ids], bary @ v[ids]
            cover = cut & (U**2+V**2*.72 < 1.94)
            lash = (np.abs(V-.39+.44*U**2) < .21) & (abs(U)<.96)
            image[y[cover]%h,x[cover]%w,:3] = np.where(lash[cover,None], [.20,.15,.07], [.57,.69,.32])
    tex.pixels.foreach_set(px)
    tex.update()
    tex.pack()
    # Fold all four legs under the belly, curl the tail and lower the snout.
    for v in m.vertices:
        x,y,z = v.co
        head = min(1.,max(0.,(x-.21)/.39))
        tail = min(1.,max(0.,(-x-.08)/.25))
        v.co.z = max(.01, z-.087-.072*head*head-.056*tail) + .17*z
        v.co.y += .144*tail*tail - .058*head
        v.co.x += .093*tail*tail
    m.update()


def festival_lamp(obj, lod, source, sample):
    """Turn the tall cotton-grass head into a five petal floodlight bezel.
    The lens and its moving beam stay with the stage rig. +Z is petal up,
    -Y towards the audience, centre the attachment on the optical axis.
    """
    bm = bmesh.new()
    bud = [bm.verts.new(v.co) for v in source.data.vertices
           if v.co.z > .728 and v.co.x > .069]
    bmesh.ops.convex_hull(bm, input=bud, use_existing_faces=False)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(obj.data)
    bm.free()
    collapse(obj, (32, 22, 14)[lod])
    sample(obj, lod)
    mesh = obj.data
    petal = []
    shades = []
    for v, point in zip(mesh.vertices, mesh.color_attributes['Leaves'].data):
        x, y, z = v.co
        u = (z - .728) / .272
        petal.append(Vector(((x-.149-.097*u)*1.47, (y+.035)*.86-.089*u, .174+.359*u)))
        light = .81 + .19 * point.color_srgb[0]
        shades.append((light, (.43+.5*u)*light, (.084+.54*u)*light, 1))
    faces = [f.vertices[:] for f in mesh.polygons]
    n = len(petal)
    vertices = [Matrix.Rotation(k*math.tau/5, 3, 'Y') @ p for k in range(5) for p in petal]
    mesh.clear_geometry()
    mesh.from_pydata(vertices, [], [[i+k*n for i in f] for k in range(5) for f in faces])
    paint = mesh.color_attributes.get('Leaves') or mesh.color_attributes.new(name='Leaves', type='BYTE_COLOR', domain='POINT')
    paint.data.foreach_set('color_srgb', np.array(shades * 5, dtype=np.float32).ravel())
    mesh.color_attributes.active_color_index = 0
    mesh.update()


def make(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    folder = root/name
    folder.mkdir(exist_ok=True)
    source = (Path(__file__).resolve().parents[1]/'assets/memory/triceratops-baby.glb'
              if name == 'ungi' else next((folder/'original').glob('*.glb')))
    bpy.ops.import_scene.gltf(filepath=str(source))
    high, = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.active_material]
    high.data.transform(high.matrix_world)
    high.parent = None
    high.matrix_world = Matrix.Identity(4)
    high.name = f'{name}-source'
    # The log is authored vertically, its longest axis needs to be X.
    turn = Matrix.Rotation(-math.pi/2, 4, 'Z')
    if name == 'ungi':
        high.modifiers.clear()
        high.vertex_groups.clear()
        for other in list(bpy.context.scene.objects):
            if other != high:
                bpy.data.objects.remove(other, do_unlink=True)
        high.data.calc_loop_triangles()
        sleeping_calf(high, source)
    else:
        high.data.transform(turn)
    if name == 'snunblad':
        # The supplied disc stands on edge, gem toward -Y.
        high.data.transform(Matrix.Rotation(-math.pi/2, 4, 'X'))
    if name == 'bogasef':
        high.data.transform(Matrix.Rotation(math.pi/2, 4, 'Z'))
    high.data.update()
    if name == 'bolur':
        # Tripo returned a vertical strip of three takes of one log. Use
        # only the middle log and put the moss on top.
        bm = bmesh.new()
        bm.from_mesh(high.data)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if abs(v.co.z) > .162], context='VERTS')
        bm.to_mesh(high.data)
        bm.free()
        high.data.transform(Matrix.Rotation(math.pi/2, 4, 'Z'))
        high.data.update()
    box = np.array([v.co[:] for v in high.data.vertices])
    lo, hi = box.min(axis=0), box.max(axis=0)
    centre = (hi + lo)*.5
    centre[2] = lo[2]
    if name in forest[:9] or name in ('hallatre', 'elfting', 'dunkefli', 'stor', 'risarot', 'risakrona', 'hvitratre', 'vindtre', 'engitoppur', 'bogasef', 'fjallabirki', 'fifa'):
        # Place the pivot at the foot, not below the canopy midpoint.
        foot = box[(box[:, 2] - lo[2]) < .066 * (hi[2]-lo[2])]
        centre[:2] = np.median(foot[:, :2], axis=0)
    if name == 'mosagrein':
        # The cut end is the hinge, and the fork lies one unit along X.
        centre = np.median(box[box[:, 0] < lo[0]+.033], axis=0)
        centre[0] = lo[0]
    if name == 'sylla':
        # Nest centre, not box centre. Local +X is away from the cliff.
        centre += [.076, -.006, .556]
    high.data.transform(Matrix.Translation(-Vector(centre)))
    if name in ('stikla', 'froskasteinn'):
        # Keep the worn outer edge. Level the landing around the centre,
        # including the frog's off-centre seat, before sampling the paint.
        w, d, h = hi - lo
        radius = .32 if name == 'stikla' else .23
        for v in high.data.vertices:
            x, y, z = v.co
            r = math.hypot(x/w,y/d)
            t = min(1., max(0., (radius+.115-r)/.115)) * min(1., max(0., (z/h-.46)/.22))
            v.co.z = z + t*(.971*h-z)
    if name == 'lambagras':
        # The cushion hugs the banks even on a steep slope.
        for v in high.data.vertices:
            v.co.z *= .81
    if name == 'taktdrumbur':
        # Centre the raised keys at multiples of .12, half a spacing off
        # the origin. Level their saddle and keep the hollow ends round.
        for v in high.data.vertices:
            x, y, z = v.co
            x -= .010
            v.co.x = x
            t = min(1., max(0., (.39-abs(x))/.052))
            z -= t*(.067*x*x + .75*(y+.027)**2)*min(1., z/.17)
            v.co.z = z + t*(min(.199, z)-z)
    if name in ('froskalilja', 'skjaldbokusker'):
        # Make room for the dancers' feet, leaving the raised flower,
        # beads of water, moss and crystals outside the dancing circle.
        seat, radius = (.084, .235) if name == 'froskalilja' else (.196, .35)
        for v in high.data.vertices:
            x, y, z = v.co
            k = min(1., max(0., (radius+.035-math.hypot(x,y))/.035))
            v.co.z += k*max(0., 1.-max(0., abs(z-seat)-.012)/.026)*(seat-z)
    if name == 'songblom':
        # Shorten the green socket below the petals. The central gold
        # stamens stay still as the game folds the outer petals up.
        for v in high.data.vertices:
            v.co.z -= .095*min(1., v.co.z/.18)
    if name == 'snunblad':
        for v in high.data.vertices:
            x,y,z = v.co
            v.co.z += .035*max(0., 1.-math.hypot(x,y)/.087)**2 * min(1., z/.11)
    if name == 'sylla':
        for v in high.data.vertices:
            x, y, z = v.co
            # Splay the hidden back into the cliff and lower the lip so
            # the flier can clear it even on the first beat of its wings.
            v.co.x -= max(0., -.23-x)*.76
            v.co.z = z * (.48 if z > 0 else 1.21)
    if name == 'arbakki':
        # Narrow the back of the bank to fit behind the drinking animals.
        for v in high.data.vertices:
            v.co.y *= .68 if v.co.y > 0 else .9
    if name == 'hvitratre':
        # Turn just the upper fork so its flattened ends support the toes
        # in the spread pose at heading 215. Their centres in world X/Z
        # are (+.22,-.32) and (-.22,+.32) from the authored landing point.
        for v in high.data.vertices:
            x, y, z = v.co
            k = min(1., max(0., (z-.77)/.19))**2
            x = x * (1.-.49*k) - .019*k
            y += .048*k
            t = min(1., max(0., (z-.85)/.126))
            t = t*t*(3.-2.*t)
            u, w = x+.004, y-.107+.20*x
            v.co.x = x + t*(.516*u-.57*w-x)
            v.co.y = y + t*(.735*u+.405*w-y)
            v.co.z = min(1., z + .018*k)
    if name == 'mosagrein':
        for v in high.data.vertices:
            x, y, z = v.co
            v.co.y = y*.77
            v.co.z = .66*z-.095*x+.018*math.sin(4*x)
    high.data.update()
    sample = colour_transfer(high)
    weld = duplicate(high, 'weld')
    select(weld)
    weld.data.materials.clear()
    if weld.data.has_custom_normals:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    for layer in list(weld.data.uv_layers):
        weld.data.uv_layers.remove(layer)
    bm = bmesh.new()
    bm.from_mesh(weld.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.00036)
    bmesh.ops.dissolve_degenerate(bm, dist=.000025, edges=bm.edges[:])
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(weld.data)
    bm.free()
    if name in ('barr', 'burkni', 'sagopalmi', 'apaskott', 'myri', 'vatnalilja', 'klettur', 'hallatre', 'kjarr', 'thufa', 'risarot', 'risakrona', 'vindtre', 'engitoppur', 'fjallabirki', 'lambagras'):
        weld.data.remesh_voxel_size = 1/180
        weld.data.use_remesh_preserve_volume = True
        bpy.ops.object.voxel_remesh()
    collapse(weld, 12500)
    material = bpy.data.materials.new(name='Paint')
    nodes = material.node_tree.nodes
    color = nodes.new('ShaderNodeVertexColor')
    color.layer_name = 'Leaves'
    bsdf = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    material.node_tree.links.new(color.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = .85
    result = []
    for i, n in enumerate(limits[name]):
        obj = duplicate(weld, f'{name}-{i}')
        if name == 'blomaljos':
            festival_lamp(obj, i, high, sample)
            obj.data.materials.append(material)
            result.append(obj)
            continue
        if name in ('elfting', 'dunkefli', 'stor'):
            reed_surface(obj, name, i, high, sample)
            obj.data.materials.append(material)
            result.append(obj)
            continue
        proxy = (i == 2 and name in ('barr', 'myri')) or (i and name in ('burkni', 'sagopalmi'))
        if proxy:
            canopy_proxy(obj, name, i, n, high)
        if i == 2 and name in ('fen', 'hreidur'):
            # At screen sizes under a few dozen pixels join the hanging
            # fronds and woven twigs before reducing their silhouette.
            select(obj)
            obj.data.remesh_voxel_size = 1 / 68
            obj.data.use_remesh_preserve_volume = True
            bpy.ops.object.voxel_remesh()
        if i and not proxy and name in ('barr', 'vatnalilja', 'myri', 'risarot', 'risakrona', 'vindtre'):
            # Keep long narrow stems and the rim of the lily pad when the
            # rest of the crown has many more edges to spend the budget on.
            if name == 'vatnalilja':
                keep = [v.index for v in obj.data.vertices if v.co.z < .08]
            else:
                keep = [v.index for v in obj.data.vertices if v.co.z < .39]
            vg = obj.vertex_groups.new(name='base')
            vg.add(keep, 1., 'REPLACE')
            mod = obj.modifiers.new('Keep trunk', 'DECIMATE')
            mod.vertex_group = vg.name
            mod.vertex_group_factor = 2.8 if name in ('risarot', 'risakrona', 'vindtre') else 30
            mod.invert_vertex_group = True
            mod.ratio = min(1., n / len(obj.data.polygons))
            mod.use_collapse_triangulate = True
            select(obj)
            bpy.ops.object.modifier_apply(modifier=mod.name)
            obj.vertex_groups.clear()
        if name == 'apaskott':
            # Close a long slot in the trunk of the generated source tree.
            stem = bmesh.new()
            stem.from_mesh(obj.data)
            bmesh.ops.create_cone(stem, cap_ends=True, cap_tris=True, segments=(14, 9, 6)[i],
                                  radius1=.044, radius2=.032, depth=.48,
                                  matrix=Matrix.Translation((.003, -.005, .24)))
            stem.to_mesh(obj.data)
            stem.free()
        # Reserve a part of the existing budget for five-petalled cups.
        collapse(obj, n - 15*(18, 9, 5)[i] if name == 'lambagras' else n)
        if obj.dimensions.z < high.dimensions.z * .57 or obj.dimensions.x < high.dimensions.x * .49:
            raise ValueError(f'{obj.name} lost its silhouette')
        sample(obj, i)
        if name == 'lambagras':
            saxifrage(obj, i)
        obj.data.materials.append(material)
        result.append(obj)
    bpy.data.objects.remove(weld, do_unlink=True)
    high.hide_viewport = high.hide_render = True
    for i, obj in enumerate(result):
        obj.hide_viewport = obj.hide_render = bool(i)
    select(result[0])
    bpy.context.scene.render.image_settings.file_format = 'PNG'
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(folder/'worked.blend'), compress=True)
    stats = dict(name=name, original=len(high.data.polygons), source=hashlib.sha256(source.read_bytes()).hexdigest(),
                 levels=[len(o.data.polygons) for o in result], bounds=(hi-lo).tolist())
    (folder/'forest.json').write_text(json.dumps(stats, indent=2))
    print('FOREST', stats, flush=True)


failed = []
for asset in args[1:] or forest:
    try:
        make(asset)
    except Exception as error:
        failed.append((asset, str(error)))
        import traceback
        traceback.print_exc()
if failed:
    raise ValueError(failed)

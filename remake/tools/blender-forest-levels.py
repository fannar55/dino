"""Remake the middle and far levels of the seven painted trees, so that they look like the close level beside them.

blender -b --factory-startup --python-exit-code 1 --python blender-forest-levels.py -- <art> <out> [names...]
blender -b --factory-startup --python-exit-code 1 --python export-forest.py -- <art> --levels <out>
node quantize-glb.mjs <out>/forest-raw.glb ../assets/forest/skogur.glb

Run them in this order, after blender-forest.py. This one reads <art>/<name>/worked.blend and writes <out>/<name>.blend
with <name>-1 and <name>-2, one to three minutes a tree; its last lines say how well the outlines overlap.

Everything comes from the original and the close level. The original's paint tells leaves from wood; each is closed to a
smooth skin (voxels) and collapsed to its share of the triangles. The far level's wood is plain tubes along the original's
own trunk and branches. Then the close level is looked at from 44 sides, and by least squares the corners move until
outline and depth match, and the normals and colours become the ones nearest to its pixels.
"""
from pathlib import Path
import heapq
import math
import sys
import bpy
import bmesh
import numpy as np
from mathutils import Matrix
from mathutils.kdtree import KDTree

args = sys.argv[sys.argv.index('--') + 1:]
art, out = Path(args[0]), Path(args[1])

# mid: triangles of the leaves and of the wood. far: triangles of all, voxels a tree's height of the leaves' skin.
# wood (far): sides, rings and tip of the trunk, then of each branch; twigs: branches too thin for the mid level's voxels.
# The tips are places in the original (z up, one unit tall); a fourth number is how far the tube goes on up from there, into
# leaves in which the original's wood is too thin or split to follow. tone: what the colours of mid and far are multiplied by,
# so that the mean brightness in the game's light does not change with the level.
TREES = {
    'lind': dict(mid=(756, 294), far=254, voxel=56, tone=(0.93, 0.853),
                 wood=[(4, 10, (-.01, -.01, .60), .09), (3, 2, (.24, -.05, .55), .02), (3, 2, (-.26, -.05, .56), .03)]),
    'eik': dict(mid=(802, 378), far=288, voxel=56, tone=(0.936, 0.854),
                wood=[(5, 6, (0, 0, .75), .12), (3, 4, (-.40, -.05, .63), .06), (3, 3, (.29, 0, .72), .03)]),
    'almur': dict(mid=(676, 258), far=238, voxel=56, tone=(0.962, 0.905), twigs=[(3, 4, (.09, .02, .34)), (3, 3, (.07, 0, .25))],
                  wood=[(3, 12, (0, -.02, .69), .09), (3, 2, (.09, .02, .34))]),
    # hollow: its trunk has a slot right through, so slices of it count as one ring up to here
    'apaskott': dict(mid=(790, 409), far=308, voxel=56, tone=(0.993, 0.959), hollow=.43,
                     wood=[(5, 4, (0, -.01, .82), .04), (3, 3, (-.17, .01, .59), .04), (3, 3, (.18, -.02, .59), .04),
                           (3, 3, (.15, .04, .74), .04), (3, 3, (.01, -.14, .75), .04), (3, 3, (-.14, .04, .74), .04)]),
    'barr': dict(mid=(946, 237), far=296, voxel=90, tone=(0.943, 0.905),
                 wood=[(5, 4, (-.01, 0, .83), .07), (3, 3, (-.12, -.03, .44))]),
    'fen': dict(mid=(884, 346), far=337, voxel=56, tone=(0.949, 0.89), pale=.01,
                wood=[(6, 6, (.01, -.02, .94), .08), (3, 3, (.32, .04, .74)), (3, 3, (-.22, .01, .77)), (3, 3, (.22, .02, .81), .04)]),
    'myri': dict(mid=(888, 282), far=292, voxel=56, tone=(0.988, 0.915), wood=[(6, 5, (0, 0, .81), .09)]),
}


# ---- meshes in and out ----

def select(obj):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)


def make(name, v, f):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(np.asarray(v).tolist(), [], np.asarray(f).tolist())
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def copy(src):
    obj = src.copy()
    obj.data = src.data.copy()
    bpy.context.scene.collection.objects.link(obj)
    return obj


def column(data, field, size, dtype=np.float32):
    a = np.empty(len(data) * size, dtype)
    data.foreach_get(field, a)
    return a.reshape(-1, size) if size > 1 else a


def arrays(obj):
    obj.data.calc_loop_triangles()
    return column(obj.data.vertices, 'co', 3).astype(float), column(obj.data.loop_triangles, 'vertices', 3, np.int32)


def linear(c):
    return np.where(c <= .04045, c / 12.92, ((np.maximum(c, 0) + .055) / 1.055) ** 2.4)


def srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)


# ---- the original: what is leaf, what is wood ----

def original(name, pale):
    """Points and triangles of the original, and which triangles are leaves: green paint, then a vote among neighbours."""
    obj = bpy.data.objects[f'{name}-source']
    P, T = arrays(obj)
    loops = column(obj.data.loop_triangles, 'loops', 3, np.int32)
    uv = column(obj.data.uv_layers.active.data, 'uv', 2)[loops]
    shader = next(n for n in obj.active_material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    image = shader.inputs['Base Color'].links[0].from_node.image
    w, h = image.size[:]
    pixels = np.empty(w * h * 4, np.float32)
    image.pixels.foreach_get(pixels)
    pixels, paint = pixels.reshape(h, w, 4), np.zeros((len(T), 4))
    for at in ((1, 1, 1), (3, 1, 1), (1, 3, 1), (1, 1, 3), (9, 9, 2), (2, 9, 9), (9, 2, 9)):  # the mean of seven points in it
        x, y = ((uv * np.array(at)[:, None]).sum(1) / sum(at) % 1).T
        paint += pixels[(y * h).astype(int) % h, (x * w).astype(int) % w] / 7
    area = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1)
    weld = np.unique(np.round(P / 1e-4).astype(np.int64), axis=0, return_inverse=True)[1].reshape(-1)[T]
    vote = (paint[:, 1] - paint[:, 0] > -pale).astype(float)
    for _ in range(14):
        total, count = np.zeros(weld.max() + 1), np.zeros(weld.max() + 1)
        for k in range(3):
            np.add.at(total, weld[:, k], vote * area)
            np.add.at(count, weld[:, k], area)
        vote = (total / np.maximum(count, 1e-12))[weld].mean(1)
    return P, T, vote > .5


def nearest(points):
    tree = KDTree(len(points))
    for i, p in enumerate(points):
        tree.insert(p, i)
    tree.balance()
    return tree


# ---- closed skins ----

def fill(bm):
    for _ in range(3):
        edges = [e for e in bm.edges if e.is_boundary]
        if not edges:
            break
        bmesh.ops.holes_fill(bm, edges=edges, sides=0)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])


def voxels(obj, size, rounds=0, factor=.5):
    select(obj)
    obj.data.remesh_voxel_size = size
    obj.data.use_remesh_preserve_volume = True
    bpy.ops.object.voxel_remesh()
    if rounds:
        m = obj.modifiers.new('smooth', 'LAPLACIANSMOOTH')
        m.iterations, m.lambda_factor, m.use_volume_preserve = rounds, factor, True
        bpy.ops.object.modifier_apply(modifier=m.name)
    return obj


def skins(P, T, leaf, hollow):
    """The whole tree as one closed skin, cut where leaves meet wood, each part closed again."""
    used, i = np.unique(T.reshape(-1), return_inverse=True)
    whole = make('whole', P[used], i.reshape(-1, 3))
    bm = bmesh.new()
    bm.from_mesh(whole.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.0004)
    fill(bm)
    if hollow:
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=True, segments=24, radius1=.052, radius2=.036, depth=.56,
                              matrix=Matrix.Translation((.003, -.005, .28)))
    bm.to_mesh(whole.data)
    bm.free()
    voxels(whole, 1 / 220)
    tree = nearest(P[T].mean(1))
    vote = np.array([np.mean([leaf[i] for _, i, _ in tree.find_n(v.co, 5)]) > .5 for v in whole.data.vertices], float)
    e = column(whole.data.edges, 'vertices', 2, np.int32)
    for _ in range(6):
        total, count = vote.copy(), np.ones(len(vote))
        for a, b in ((0, 1), (1, 0)):
            np.add.at(total, e[:, a], vote[e[:, b]])
            np.add.at(count, e[:, a], 1)
        vote = total / count
    parts = []
    for want in (vote > .5, vote <= .5):
        obj = copy(whole)
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if sum(bool(want[v.index]) for v in f.verts) * 2 < len(f.verts)], context='FACES')
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        fill(bm)
        bm.to_mesh(obj.data)
        bm.free()
        parts.append(obj)
    return parts


def collapse(skin, count, least):
    """To this many triangles (each pass comes only near its goal), then without loose pieces of fewer than `least`."""
    obj = copy(skin)
    select(obj)
    for goal in [4 * count] + [count] * 7:
        have = len(arrays(obj)[1])
        if have > goal:
            m = obj.modifiers.new('collapse', 'DECIMATE')
            m.ratio, m.use_collapse_triangulate = goal / have, True
            bpy.ops.object.modifier_apply(modifier=m.name)
    return crumbs(*arrays(obj), least)


def crumbs(P, F, least):
    root = np.arange(len(P))
    while True:
        new = root.copy()
        for k in range(3):
            np.minimum.at(new, F[:, k], root[F].min(1))
        new = new[new]
        if (new == root).all():
            break
        root = new
    _, i, n = np.unique(root[F[:, 0]], return_inverse=True, return_counts=True)
    used, f = np.unique(F[n[i] >= min(least, n.max())], return_inverse=True)
    return P[used], f.reshape(-1, 3)


# ---- the wood of the far level: tubes along the original's axis ----

def skeleton(P, F, hollow, band=.03):
    """Rings of the wood at even walking distance from the ground: centre, radius and the ring before."""
    n = len(P)
    e = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0)
    near = [[] for _ in range(n)]
    for (a, b), d in zip(e.tolist(), np.linalg.norm(P[e[:, 0]] - P[e[:, 1]], axis=1).tolist()):
        near[a].append((b, d))
        near[b].append((a, d))
    far, low = np.full(n, np.inf), P[:, 2] < P[:, 2].min() + (hollow or .06)  # so roots do not become branches
    far[low] = P[low, 2] - P[:, 2].min()
    queue = [(far[i], int(i)) for i in np.flatnonzero(low)]
    heapq.heapify(queue)
    while queue:
        d, i = heapq.heappop(queue)
        if d <= far[i]:
            for j, w in near[i]:
                if d + w < far[j]:
                    far[j] = d + w
                    heapq.heappush(queue, (d + w, j))
        if not queue:  # a piece the leaves cut off: step over to it from the nearest place
            a, b = (np.flatnonzero(k) for k in (~np.isfinite(far), np.isfinite(far)))
            if len(a) < 40:
                break
            a, b = a[::max(1, len(a) // 1500)], b[::max(1, len(b) // 1500)]
            gap = ((P[a][:, None] - P[b][None]) ** 2).sum(-1)
            i, j = np.unravel_index(gap.argmin(), gap.shape)
            if gap[i, j] > .25 ** 2:
                break
            far[a[i]] = far[b[j]] + math.sqrt(gap[i, j])
            e = np.concatenate([e, [[a[i], b[j]]]])
            queue = [(far[a[i]], int(a[i]))]
    level = np.where(np.isfinite(far), np.where(np.isfinite(far), far, 0) / band, -1).astype(int)
    root = np.arange(n)

    def find(i):
        while root[i] != i:
            root[i] = root[root[i]]
            i = root[i]
        return i
    for a, b in e.tolist():
        if level[a] == level[b] >= 0:
            root[find(a)] = find(b)
    if hollow:
        first = {}
        for i in np.flatnonzero(low):
            root[find(i)] = find(first.setdefault(level[i], i))
    ids, ring, count = np.unique([find(i) for i in range(n)], return_inverse=True, return_counts=True)
    weight, corner = np.zeros(n), P[F]
    for k in range(3):
        np.add.at(weight, F[:, k], np.linalg.norm(np.cross(corner[:, 1] - corner[:, 0], corner[:, 2] - corner[:, 0]), axis=1) + 1e-12)
    nodes = {}
    for k in np.flatnonzero((count >= 6) & (level[ids] >= 0)).tolist():
        m = np.flatnonzero(ring == k)
        nodes[k] = dict(c=np.average(P[m], 0, weight[m]), level=int(level[ids[k]]), points=m, up=None)
    shared = {}
    for a, b in e.tolist():
        i, j = int(ring[a]), int(ring[b])
        if i in nodes and j in nodes and abs(nodes[i]['level'] - nodes[j]['level']) == 1:
            i, j = sorted((i, j), key=lambda k: nodes[k]['level'])
            shared[j, i] = shared.get((j, i), 0) + 1
    for (j, i), _ in sorted(shared.items(), key=lambda x: x[1]):
        nodes[j]['up'] = i  # the ring it shares most edges with
    kids = {}
    for k, v in nodes.items():
        kids.setdefault(v['up'], []).append(k)
    for k, v in nodes.items():
        after = nodes[kids[k][0]]['c'] if len(kids.get(k, [])) == 1 else v['c']
        t = after - (nodes[v['up']]['c'] if v['up'] is not None else v['c'])
        t = t / np.linalg.norm(t) if np.linalg.norm(t) > 1e-6 else np.array([0, 0, 1.])
        d = P[v['points']] - v['c']
        d = np.linalg.norm(d - np.outer(d @ t, t), axis=1)
        v['r'] = float(np.percentile(d, 75) if hollow and v['c'][2] < hollow else np.average(d, weights=weight[v['points']]))
    return nodes


def way(nodes, tip, used=()):
    """Centres and radii from the ground, or from a line that is there already, to the ring nearest to a tip."""
    k = min(nodes, key=lambda k: ((nodes[k]['c'] - np.array(tip)) ** 2).sum())
    line = [k]
    while nodes[k]['up'] is not None and k not in used:
        k = nodes[k]['up']
        line.append(k)
    line = line[::-1]
    r = [nodes[k]['r'] for k in line]  # without rings that are a torn piece of the bark
    line = [k for i, k in enumerate(line) if i == 0 or r[i] > .55 * np.median(r[max(0, i - 2):i + 3])]
    return line, np.array([nodes[k]['c'] for k in line]), np.array([nodes[k]['r'] for k in line])


def thin(C, R, count, turn=1.5e-3):
    """The rings that keep the way and the thickness of a line best, with many small turns rather than one sharp one."""
    n, X = len(C), np.concatenate([C, R[:, None]], 1)
    count, s = min(count, n), np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
    error, run = np.full((n, n), np.inf), np.zeros((n, n, 3))
    for i in range(n):
        for j in range(i + 1, n):
            t = ((s[i:j + 1] - s[i]) / max(s[j] - s[i], 1e-9))[:, None]
            error[i, j] = ((X[i:j + 1] - X[i] * (1 - t) - X[j] * t) ** 2).sum()
            run[i, j] = (C[j] - C[i]) / max(np.linalg.norm(C[j] - C[i]), 1e-9)
    bend = turn * np.arccos(np.clip(np.einsum('ijx,jkx->ijk', run, run), -1, 1)) ** 2
    best, back = np.full((n, n), np.inf), []  # the cheapest line whose last two rings are these
    best[0] = error[0]
    for _ in range(2, count):
        cost = best[:, :, None] + bend + error[None]
        back.append(cost.argmin(0))
        best = cost.min(0)
    keep = [n - 1, int(best[:, n - 1].argmin())]
    for b in back[::-1]:
        keep.append(int(b[keep[-1], keep[-2]]))
    return C[keep[::-1]], R[keep[::-1]]


def tube(C, R, sides, first=None):
    """Rings round a line; the end closes to a point."""
    n, T = len(C), np.gradient(C, axis=0)
    T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    u = np.cross(T[0], [0, 0, 1.] if abs(T[0][2]) < .8 else [1., 0, 0]) if first is None else np.array(first, float)
    a, wide = 2 * math.pi * np.arange(sides)[:, None] / sides, math.pi / sides / math.sin(math.pi / sides)
    P, F = [], []
    for i in range(n):
        u = u - T[i] * (u @ T[i])
        u /= np.linalg.norm(u)
        P.append(C[i] + R[i] * wide * (np.cos(a) * u + np.sin(a) * np.cross(T[i], u)))
    for i in range(n - 1):
        for j in range(sides):
            a, b, c, d = i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j
            F += [(a, b, c), (a, c, d)]
    F += [((n - 1) * sides + j, (n - 1) * sides + (j + 1) % sides, n * sides) for j in range(sides)]
    return np.concatenate(P + [[C[-1] + T[-1] * R[-1] * .8]]), np.array(F)


def foot(d, sides):
    """Corners on a band round the roots, so that it is as wide as they are from any side: evenly spaced, then they slide."""
    turn = np.arange(72) * math.pi / 36
    aim = np.stack([np.cos(turn), np.sin(turn)], 1)
    wide, face, slack = (d @ aim.T).max(0), aim @ aim.T, 36 // sides - 2
    band = aim * np.where(face > .1, wide / np.maximum(face, .1), np.inf).min(1)[:, None]

    def miss(c):
        return ((wide - (band[c] @ aim.T).max(0)) ** 2).sum()
    even = min(([round(t + 72 * j / sides) % 72 for j in range(sides)] for t in range(72 // sides)), key=miss)
    best, last = even, np.inf
    while miss(best) < last:
        last = miss(best)
        best = min(([(even[j] + s) % 72 if j == k else c for j, c in enumerate(best)]
                    for k in range(sides) for s in range(-slack, slack + 1)), key=miss)
    return band[best]


def trunk(nodes, V, sides, rings, tip, rise=0):
    """The trunk as a tube on a wide foot whose corners lie along the roots. Also its plain axis and the rings it used."""
    line, C, R = way(nodes, tip)
    C[-1, 2] += rise
    low = V[V[:, 2] < .02, :2]
    corners = foot(low - low.mean(0), sides)
    ground = np.pad(low.mean(0) + .85 * corners, ((0, 0), (0, 1)))
    turned = corners @ [1, 1j] * np.exp(-2j * math.pi * np.arange(sides) / sides)
    first = (turned / np.abs(turned)).sum()  # the rings above stand as nearly over the corners as they can
    up = C[:, 2] > .045
    axis, R = thin(C[up], R[up], rings - 1)
    P, F = tube(axis, R, sides, (first.real, first.imag, 0))
    n = len(P)
    F = np.concatenate([F, [(n + j, n + (j + 1) % sides, (j + 1) % sides) for j in range(sides)],
                        [(n + j, (j + 1) % sides, j) for j in range(sides)]])
    return np.concatenate([P, ground]), F, axis, set(line)


def branches(nodes, P, F, axis, used, limbs):
    """Tubes that begin on the axis of the trunk. ties: each corner of a branch's first ring and the
    corners of the trunk it must follow."""
    body, ties = P, []
    for sides, rings, tip, *rise in limbs:
        line, C, R = way(nodes, tip, used)
        used |= set(line)
        run = axis[1:] - axis[:-1]
        t = np.clip(((C[1] - axis[:-1]) * run).sum(1) / (run ** 2).sum(1), 0, 1)[:, None]
        on = axis[:-1] + run * t
        C[-1, 2] += sum(rise)
        C[0], R[0] = on[((on - C[1]) ** 2).sum(1).argmin()], R[1]
        p, f = tube(*thin(C, R, rings), sides)
        ties += [(len(P) + i, ((body - p[i]) ** 2).sum(1).argsort()[:3]) for i in range(sides)]
        P, F = np.concatenate([P, p]), np.concatenate([F, f + len(P)])
    return P, F, ties


# ---- looking at the close level ----

RES, MIDDLE, SPAN = 200, np.array([0, 0, .5]), 1.16
# most from about eye height, some from below, some from the air
VIEWS = [(360 * i / n + 7 * k, el) for k, (n, el) in enumerate([(16, 2), (12, -13), (10, 19), (6, 46)]) for i in range(n)]


def axes(az, el):
    a, e = math.radians(az), math.radians(el)
    f = np.array([math.cos(e) * math.cos(a), math.cos(e) * math.sin(a), math.sin(e)])
    r = np.array([-math.sin(a), math.cos(a), 0.])
    return np.stack([r, np.cross(f, r), f])


def shoot(P, F, M):
    """The front triangle at each pixel of a square picture (-1: none) and the pixel's place in it."""
    q = (P - MIDDLE) @ M.T
    p = np.stack([RES / 2 + RES / SPAN * q[:, 0], RES / 2 - RES / SPAN * q[:, 1], q[:, 2]], 1)
    a, b, c = p[F[:, 0]], p[F[:, 1]], p[F[:, 2]]
    area = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])
    ids = np.flatnonzero(area < -1e-9)  # y runs down
    a, b, c, area = a[ids], b[ids], c[ids], area[ids]
    lo = np.maximum(np.floor(np.minimum(np.minimum(a, b), c)[:, :2]).astype(int), 0)
    size = np.maximum(np.minimum(np.ceil(np.maximum(np.maximum(a, b), c)[:, :2]).astype(int), RES) - lo, 0)
    n = size[:, 0] * size[:, 1]
    t = np.repeat(np.arange(len(ids)), n)
    k = np.arange(len(t)) - np.repeat(np.cumsum(n) - n, n)
    x, y = lo[t, 0] + k % np.maximum(size[t, 0], 1), lo[t, 1] + k // np.maximum(size[t, 0], 1)
    A, dx, dy = a[t], x + .5 - a[t, 0], y + .5 - a[t, 1]
    v = (dx * (c[t, 1] - A[:, 1]) - dy * (c[t, 0] - A[:, 0])) / area[t]
    w = ((b[t, 0] - A[:, 0]) * dy - (b[t, 1] - A[:, 1]) * dx) / area[t]
    ok = (v >= 0) & (w >= 0) & (v + w <= 1)
    t, v, w, pixel = t[ok], v[ok], w[ok], (y * RES + x)[ok]
    depth = (1 - v - w) * a[t, 2] + v * b[t, 2] + w * c[t, 2]
    order = np.argsort(depth, kind='stable')
    front = np.full(RES * RES, -1)
    front[pixel[order]] = order
    hit = front >= 0
    tri, bary = np.full(RES * RES, -1), np.zeros((RES * RES, 3))
    tri[hit] = ids[t[front[hit]]]
    bary[hit] = np.stack([1 - v - w, v, w], 1)[front[hit]]
    return tri, bary


def rim(mask):
    """Edge pixels of a mask and the way out of it there."""
    m, blur = np.pad(mask, 2).astype(float), np.array([1, 4, 6, 4, 1]) / 16
    s = sum(blur[i] * np.roll(m, i - 2, 0) for i in range(5))
    s = sum(blur[i] * np.roll(s, i - 2, 1) for i in range(5))
    gx, gy = np.roll(s, -1, 1) - np.roll(s, 1, 1), np.roll(s, -1, 0) - np.roll(s, 1, 0)
    at = np.flatnonzero(mask & ~(m[1:-3, 2:-2] * m[3:-1, 2:-2] * m[2:-2, 1:-3] * m[2:-2, 3:-1] > 0))
    n = np.stack([-gx[2:-2, 2:-2].ravel()[at], gy[2:-2, 2:-2].ravel()[at]], 1)
    return at, n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


def spot(at):
    return np.stack([(at % RES + .5) / RES - .5, .5 - (at // RES + .5) / RES], 1) * SPAN


def between(values, F, tri, bary):
    return (values[F[tri]] * bary[:, :, None]).sum(1)


class Sight:
    """The close level from every side: outline, depth, normal, colour and kind (1 leaf, 0 wood) at each pixel."""

    def __init__(self, P, F, N, C, kind):
        self.P, self.views = P, []
        for az, el in VIEWS:
            M = axes(az, el)
            tri, bary = shoot(P, F, M)
            hit = np.flatnonzero(tri >= 0)
            t, b, blank = tri[hit], bary[hit], np.zeros((RES * RES, 3))
            v = dict(M=M, mask=(tri >= 0).reshape(RES, RES), depth=blank[:, 0].copy(), normal=blank.copy(), colour=blank.copy(),
                     kind=np.full(RES * RES, -1))
            v['depth'][hit] = (between(P, F, t, b) - MIDDLE) @ M[2]
            n = between(N, F, t, b)
            v['normal'][hit] = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
            v['colour'][hit], v['kind'][hit] = between(C, F, t, b), kind[t]
            v['at'], v['out'] = rim(v['mask'])
            self.views.append(v)

    def overlap(self, P, F):
        shots = [((shoot(P, F, v['M'])[0] >= 0).reshape(RES, RES), v['mask']) for v in self.views]
        return float(np.mean([(a & b).sum() / (a | b).sum() for a, b in shots]))


# ---- least squares ----

def laplace(n, F):
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
    L = np.zeros((n, n))
    L[e[:, 0], e[:, 1]] = L[e[:, 1], e[:, 0]] = -1
    d = -L.sum(1)
    L[np.arange(n), np.arange(n)] = d
    return L / np.maximum(d, 1)[:, None]


def facing(P, F):
    n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    length = np.linalg.norm(n, axis=1, keepdims=True)
    return n / np.maximum(length, 1e-12), length


def mould(P, F, kind, sight, rounds, ties=(), stiff=.6, even=.05, deep=.6):
    """Move the corners until the outlines and the depths match. stiff: how alike neighbours move; even: triangles of like size."""
    n, m, rng = len(P), len(F), np.random.default_rng(3)
    L, T = laplace(n, F), np.zeros((n, n))
    for a, b in ties:  # a corner goes with these others, or stays if there are none
        T[a, a], T[a, b] = 1, -1 / max(len(b), 1)
    alike = stiff * L.T @ L + 36 * T.T @ T
    corner = (F[:, :, None] * 3 + np.arange(3)).reshape(-1, 9)
    box = [(a, s, (sight.P[:, a] * s).max() * s) for a in range(3) for s in (-1, 1)]
    best = (sight.overlap(P, F), P)
    for _ in range(rounds):
        rows = []
        for v in sight.views:
            M = v['M']
            tri, bary = shoot(P, F, M)
            at, out = rim((tri >= 0).reshape(RES, RES))
            ours, theirs = spot(at), spot(v['at'])
            # each edge pixel and the nearest one of the other outline that faces the same way and is of the same kind
            D = np.sqrt((ours ** 2).sum(1)[:, None] + (theirs ** 2).sum(1)[None] - 2 * ours @ theirs.T + 1e-12) + .06 * (1 - out @ v['out'].T)
            a = np.concatenate([np.arange(len(at)), D.argmin(0)])
            b = np.concatenate([D.argmin(1), np.arange(len(theirs))])
            ok = (D[a, b] < .09) & ((out[a] * v['out'][b]).sum(1) > .2) & (kind[tri[at[a]]] == v['kind'][v['at'][b]])
            a, b = a[ok], b[ok]
            aim = v['out'][b]
            gap = ((theirs[b] - ours[a]) * aim).sum(1)
            rows.append((tri[at[a]], bary[at[a]], np.pad(aim, ((0, 0), (0, 1))) @ M, gap, 1 / (1 + (gap / .05) ** 2)))
            both = np.flatnonzero((tri >= 0) & v['mask'].ravel())
            both = rng.choice(both, len(both) // 5, False)
            t, b = tri[both], bary[both]
            gap = v['depth'][both] - (between(P, F, t, b) - MIDDLE) @ M[2]
            ok = (np.abs(gap) < .06) & (kind[t] == v['kind'][both])
            rows.append((t[ok], b[ok], np.tile(M[2], (ok.sum(), 1)), gap[ok], deep / (1 + (gap[ok] / .03) ** 2)))
        t, b, aim, gap, weight = (np.concatenate(x) for x in zip(*rows))
        # summed for each triangle first, then into the big matrix
        c = (b[:, :, None] * aim[:, None, :]).reshape(-1, 9)
        A, B, block, right = np.zeros((3 * n, 3 * n)), np.zeros(3 * n), np.empty((m, 9, 9)), np.empty((m, 9))
        for i in range(9):
            right[:, i] = np.bincount(t, weight * c[:, i] * gap, m)
            for j in range(i, 9):
                block[:, i, j] = block[:, j, i] = np.bincount(t, weight * c[:, i] * c[:, j], m)
        np.add.at(B, corner, right)
        np.add.at(A, (corner[:, :, None], corner[:, None, :]), block)
        unit, pull = np.trace(A) / (3 * n), -(L @ P)
        for a in range(3):
            s = np.arange(n) * 3 + a
            A[np.ix_(s, s)] += unit * (alike + (even + 1e-3) * np.eye(n))
            B[s] += unit * even * .5 * pull[:, a]
        for a, sign, goal in box:
            i = (P[:, a] * sign).argmax()
            A[3 * i + a, 3 * i + a] += unit * 8
            B[3 * i + a] += unit * 8 * (goal - P[i, a])
        d = np.linalg.solve(A, B).reshape(-1, 3)
        d *= np.minimum(1, .02 / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9))
        for _ in range(6):  # no triangle may turn over
            bad = (facing(P + d, F)[0] * facing(P, F)[0]).sum(1) < .25
            if not bad.any():
                break
            d[np.unique(F[bad])] *= .4
        P = P + d
        best = max(best, (sight.overlap(P, F), P), key=lambda x: x[0])
    # the game sizes every level by its own box: make it the close level's
    P, lo, hi = best[1], sight.P.min(0), sight.P.max(0)
    return lo + (P - P.min(0)) / np.ptp(P, axis=0) * (hi - lo)


def nearest_paint(P, F, kind, sight, want, smooth, prior=None, hold=0.):
    """For each corner the value that comes nearest to the pixels of the close level."""
    n, m = len(P), len(F)
    block, right = np.zeros((m, 3, 3)), np.zeros((m, 3, 3))
    for v in sight.views:
        tri, bary = shoot(P, F, v['M'])
        at = np.flatnonzero((tri >= 0) & v['mask'].ravel())
        t, b = tri[at], bary[at]
        ok = (kind[t] == v['kind'][at]) & (np.abs(v['depth'][at] - (between(P, F, t, b) - MIDDLE) @ v['M'][2]) < .08)
        t, b, goal = t[ok], b[ok], v[want][at[ok]]
        for i in range(3):
            for j in range(3):
                right[:, i, j] += np.bincount(t, b[:, i] * goal[:, j], m)
                block[:, i, j] += np.bincount(t, b[:, i] * b[:, j], m)
    A, B = np.zeros((n, n)), np.zeros((n, 3))
    np.add.at(B, F, right)
    np.add.at(A, (F[:, :, None], F[:, None, :]), block)
    unit, L = np.trace(A) / n, laplace(n, F)
    A += unit * (smooth * L.T @ L + (hold + 1e-6) * np.eye(n))
    if prior is not None:
        B += unit * hold * prior
    return np.linalg.solve(A, B)


def paint(P, F, kind, sight, tone):
    own = np.zeros_like(P)
    n, size = facing(P, F)
    for k in range(3):
        np.add.at(own, F[:, k], n * size)
    own /= np.maximum(np.linalg.norm(own, axis=1, keepdims=True), 1e-12)
    N = nearest_paint(P, F, kind, sight, 'normal', .6, own, .03)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    bad = (N * own).sum(1) < .15  # never away from its own surface
    N[bad] += own[bad] * .8
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
    C = nearest_paint(P, F, kind, sight, 'colour', .25)
    for k in (0, 1):  # no colour the close level does not have
        have = np.concatenate([v['colour'][v['kind'] == k] for v in sight.views[::4]])
        mine = np.unique(F[kind == k])
        C[mine] = np.clip(C[mine], np.percentile(have, 2, 0), np.percentile(have, 98, 0))
    return N, srgb(C * tone)


# ---- a tree ----

def level(name, i, leaves, wood, sight, rounds, ties, tone):
    P, F = np.concatenate([leaves[0], wood[0]]), np.concatenate([leaves[1], wood[1] + len(leaves[0])])
    kind = np.repeat([1, 0], [len(leaves[1]), len(wood[1])])
    ties = [(a + len(leaves[0]), b + len(leaves[0])) for a, b in ties]
    before = sight.overlap(P, F)
    P = mould(P, F, kind, sight, rounds, ties)
    N, C = paint(P, F, kind, sight, tone)
    bpy.data.objects[f'{name}-{i}'].name = f'{name}-{i}-old'
    obj = make(f'{name}-{i}', P, F)
    obj.data.name = obj.name
    for f in obj.data.polygons:
        f.use_smooth = True
    obj.data.normals_split_custom_set_from_vertices(N.tolist())
    c = obj.data.color_attributes.new('Leaves', 'BYTE_COLOR', 'POINT')
    c.data.foreach_set('color_srgb', np.concatenate([C, np.ones((len(C), 1))], 1).astype(np.float32).ravel())
    obj.data.color_attributes.active_color = c
    print(f'[levels] {name}-{i}: {len(F)} triangles, overlap {before:.3f} > {sight.overlap(P, F):.3f}', flush=True)
    return obj


def remake(name, mid, far, voxel, wood, tone, twigs=(), hollow=0, pale=0):
    bpy.ops.wm.open_mainfile(filepath=str(art / name / 'worked.blend'))
    P, T, leaf = original(name, pale)
    close = bpy.data.objects[f'{name}-0']
    p, f = arrays(close)
    tree = nearest(P[T].mean(1))
    kind = np.array([leaf[tree.find(c)[1]] for c in p[f].mean(1)]).astype(int)
    sight = Sight(p, f, column(close.data.vertices, 'normal', 3).astype(float),
                  linear(column(close.data.color_attributes['Leaves'].data, 'color_srgb', 4)[:, :3].astype(float)), kind)
    crown, bark = skins(P, T, leaf, hollow)
    fine = voxels(copy(bark), 1 / 160, 1, .4)
    V, B = arrays(fine)
    nodes = skeleton(V, B, hollow)
    # the middle level: both skins
    leaves = collapse(voxels(copy(crown), 1 / 90, 3), mid[0], 8)
    trunk_mid = collapse(voxels(copy(bark), 1 / 120, 2, .4) if hollow else fine, mid[1], 40)
    ties = []
    if twigs:
        line, axis, _ = way(nodes, wood[0][2])
        *trunk_mid, ties = branches(nodes, *trunk_mid, axis, set(line), twigs)
    done = [level(name, 1, leaves, trunk_mid, sight, 6, ties, tone[0])]
    # the far level: a smoother skin and tubes
    *stem, axis, used = trunk(nodes, V, *wood[0])
    ground = np.arange(len(stem[0]))[-wood[0][0]:]
    *stem, ties = branches(nodes, *stem, axis, used, wood[1:])
    ties += [(i, ground[:0]) for i in ground]
    leaves = collapse(voxels(copy(crown), 1 / voxel, 3 if voxel > 60 else 5), far - len(stem[1]), 8)
    done.append(level(name, 2, leaves, stem, sight, 10, ties, tone[1]))
    out.mkdir(parents=True, exist_ok=True)
    bpy.data.libraries.write(str(out / f'{name}.blend'), set(done), fake_user=True)


for tree_name in args[2:] or TREES:
    remake(tree_name, **TREES[tree_name])

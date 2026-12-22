# Blender background script: a character's colour and relief pictures, baked anew from the owner's Tripo original onto the game's own mesh
# and texture layout. Mesh, skeleton, clips and layout stay as they are; only the two pictures are made.
#
#   git show 2ff6e812^:remake/assets/characters/egill.glb > master.glb          (the bake's own file, before it was compressed)
#   "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup --python-exit-code 1 \
#       --python remake/tools/blender-skin-bake.py -- egill master.glb out/     (about four minutes)
#   python -I remake/tools/skin-ktx2.py ktx.exe master.glb remake/assets/characters/egill.glb new.glb \
#       --colour out/egill-colour.png --normal out/egill-normal-512.png
#
# Why: the bake tools (bake/bake-biped.js, bake-tailed-biped.js) halve Tripo's pictures and read them through the simplified mesh's texture
# coordinates. Where the simplifying moved those, the picture sits askew: white flaps round Egill's eyes, spots on Grameðla's muzzle.
# Here every texel asks instead which place on the original it lies on, and takes the colour and the shape there:
#   1. The original (source/<name>-tripo.glb) is moved onto the game's mesh; source/<name>-parts.glb, whose triangles the game's file keeps
#      in order, gives the move and tells which of Tripo's parts each triangle came from.
#   2. 2048 x 2048 sample points on the game's mesh, and a rim just outside every island that carries the surface on past the seam. Each looks
#      along its normal for the nearest surface of the same part of the original that faces the same way.
#   3. The pictures are fitted to the samples as the graphics card will read them (bilinear), which keeps eyes and lashes sharper than a plain
#      mean. The relief is fitted in the frame three.js builds from the texture coordinates, at the material's strength, so that the game's
#      simple mesh is lit as the original would be.
#   4. What the original does not have (the inside of the mouth, the tongue, the teeth) keeps the master's picture.
import json
import os
import struct
import sys
import time
import zlib

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

NAME, MASTER, OUT = sys.argv[sys.argv.index('--') + 1:][:3]
SOURCE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'characters', 'source')
SIZE, SAMPLES, RIM = 1024, 2048, 6  # texels, samples and the samples past an island's edge
START = time.time()


def say(*words): print(f'[skin {time.time() - START:4.0f} s]', *words, flush=True)


# --- Files ---------------------------------------------------------------------------------------------------------------------------------

TYPES = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


class Glb:
    """A GLB with plain buffers."""

    def __init__(self, path):
        data = open(path, 'rb').read()
        n = struct.unpack('<I', data[12:16])[0]
        self.json, self.bin = json.loads(data[20:20 + n]), data[28 + n:]

    def values(self, i):
        a = self.json['accessors'][i]
        v = self.json['bufferViews'][a['bufferView']]
        kind, wide = np.dtype(TYPES[a['componentType']]), WIDE[a['type']]
        step = v.get('byteStride') or kind.itemsize * wide
        at = v.get('byteOffset', 0) + a.get('byteOffset', 0) + np.arange(a['count'])[:, None] * step + np.arange(kind.itemsize * wide)
        out = np.frombuffer(self.bin, np.uint8)[at].copy().view(kind).reshape(a['count'], wide)
        return out / np.iinfo(kind).max if a.get('normalized') else out

    def picture(self, texture):
        """A picture as rows from the top, 0 to 1."""
        image = self.json['images'][self.json['textures'][texture['index']]['source']]
        v = self.json['bufferViews'][image['bufferView']]
        data = self.bin[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
        im = bpy.data.images.new('picture', 1, 1)
        im.pack(data=data, data_len=len(data))
        im.source = 'FILE'
        out = np.empty(len(im.pixels), np.float32)
        im.pixels.foreach_get(out)
        out = out.reshape(im.size[1], im.size[0], -1)[::-1, :, :3].copy()
        bpy.data.images.remove(im)
        return out

    def pieces(self):
        """Every node with a mesh, in the file's world: name, places, normals, texture coordinates, triangles."""
        out = []

        def walk(i, world):
            node = self.json['nodes'][i]
            world = world @ matrix(node)
            for p in self.json['meshes'][node['mesh']]['primitives'] if 'mesh' in node else ():
                a = p['attributes']
                x = self.values(a['POSITION']) @ world[:3, :3].T + world[:3, 3]
                n = unit(self.values(a['NORMAL']) @ np.linalg.inv(world[:3, :3]))
                out.append((node.get('name'), x, n, self.values(a['TEXCOORD_0']).astype(float), self.values(p['indices']).reshape(-1, 3).astype(int)))
            for c in node.get('children', []): walk(c, world)
        for i in self.json['scenes'][self.json.get('scene', 0)]['nodes']: walk(i, np.eye(4))
        return out


def matrix(node):
    if 'matrix' in node: return np.array(node['matrix'], float).reshape(4, 4).T
    x, y, z, w = node.get('rotation', [0, 0, 0, 1])
    m = np.eye(4)
    m[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                          [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                          [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * node.get('scale', [1, 1, 1])
    m[:3, 3] = node.get('translation', [0, 0, 0])
    return m


def save(path, picture):
    """8 bit RGB PNG, rows from the top."""
    rows = np.uint8(np.clip(picture, 0, 1) * 255 + .5)
    raw = np.concatenate([np.zeros((len(rows), 1), np.uint8), rows.reshape(len(rows), -1)], 1).tobytes()
    chunk = lambda kind, data: struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', rows.shape[1], len(rows), 8, 2, 0, 0, 0))
                + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))
    say('wrote', path)


def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
def linear(c): return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(np.float32)
def srgb(c): return np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-7) ** (1 / 2.4) - .055)


# --- The two surfaces in one space (the game's, in the bind pose) ---------------------------------------------------------------------------

def corners(values, triangles, weights):
    """A value given at the corners of triangles, at places in them (the weights of corners 1 and 2)."""
    b, c = weights[:, :1].astype(float), weights[:, 1:].astype(float)
    return values[triangles[:, 0]] * (1 - b - c) + values[triangles[:, 1]] * b + values[triangles[:, 2]] * c


def game_mesh(master, pieces):
    """The game's mesh. The bake kept the triangles of source/<name>-parts.glb in order; what comes after them is the inside of the mouth (part -1)."""
    p = master.json['meshes'][0]['primitives'][0]
    a = p['attributes']
    f = master.values(p['indices']).reshape(-1, 3).astype(int)
    part, at = np.full(len(f), -1), 0
    for k, (_, _, _, _, tris) in enumerate(pieces):
        part[at:at + len(tris)] = k
        at += len(tris)
    return dict(x=master.values(a['POSITION']).astype(float), n=unit(master.values(a['NORMAL']).astype(float)), uv=master.values(a['TEXCOORD_0']).astype(float),
                f=f, part=part, names=[q[0] for q in pieces], scale=master.json['materials'][0]['normalTexture'].get('scale', 1),
                eyes=next(q['extras']['face']['eyes'] for q in master.json['nodes'] if 'mesh' in q))


def move(pieces, game):
    """The turn, size and shift that lay the source's parts on the game's mesh (least squares; the corners the bake moved, as flattened soles, left out)."""
    a = np.concatenate([x[f].reshape(-1, 3) for _, x, _, _, f in pieces])
    b = game['x'][game['f'][game['part'] >= 0]].reshape(-1, 3)
    use = np.ones(len(a), bool)
    for _ in range(3):
        p, q = a[use], b[use]
        u, s, v = np.linalg.svd((q - q.mean(0)).T @ (p - p.mean(0)))
        sign = np.array([1, 1, np.sign(np.linalg.det(u @ v))])
        m = (s * sign).sum() / ((p - p.mean(0)) ** 2).sum() * (u * sign) @ v
        shift = q.mean(0) - m @ p.mean(0)
        miss = np.linalg.norm(a @ m.T + shift - b, axis=1)
        use = miss <= max(1e-6, np.quantile(miss, .9))
    say(f'the original lies on the mesh within {np.median(miss) * 1000:.4f} mm (median)')
    return m, shift


def original(glb, m, shift, names):
    x, n, uv, f, part, at = [], [], [], [], [], 0
    turn = m / np.cbrt(np.linalg.det(m))
    for name, px, pn, puv, pf in glb.pieces():
        x.append(px @ m.T + shift)
        n.append(pn @ turn.T)
        uv.append(puv)
        f.append(pf + at)
        part.append(np.full(len(pf), names.index(name)))
        at += len(px)
    return dict(x=np.vstack(x), n=np.vstack(n), uv=np.vstack(uv), f=np.vstack(f), part=np.concatenate(part), scale=1)


# --- Samples on the game's mesh -------------------------------------------------------------------------------------------------------------

def raster(uv, faces):
    """Which face covers each sample point of the layout (-1: none), and the weights of its corners 1 and 2 there."""
    tri, weights = np.full(SAMPLES * SAMPLES, -1), np.zeros((SAMPLES * SAMPLES, 2), np.float32)
    p = uv[faces] * SAMPLES - .5
    lo = np.maximum(np.ceil(p.min(1) - 1e-6), 0).astype(int)
    hi = np.minimum(np.floor(p.max(1) + 1e-6), SAMPLES - 1).astype(int)
    a, b, c = p[:, 0], p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]
    area, wide = b[:, 0] * c[:, 1] - b[:, 1] * c[:, 0], hi - lo + 1
    left = np.nonzero((hi >= lo).all(1) & (np.abs(area) > 1e-9))[0]
    left = left[np.argsort(wide[left].max(1), kind='stable')]
    size, i = wide[left].max(1), 0
    while i < len(left):  # faces of like size together
        t = left[i:min(i + max(1, int(2e6 // size[i] ** 2)), np.searchsorted(size, max(size[i] + 1, int(size[i] * 1.25)), 'right'))]
        i += len(t)
        x = lo[t, 0][:, None, None] + np.arange(wide[t, 0].max())[None, None, :]
        y = lo[t, 1][:, None, None] + np.arange(wide[t, 1].max())[None, :, None]
        dx, dy, d = x - a[t, 0][:, None, None], y - a[t, 1][:, None, None], area[t][:, None, None]
        u = (dx * c[t, 1][:, None, None] - dy * c[t, 0][:, None, None]) / d
        v = (dy * b[t, 0][:, None, None] - dx * b[t, 1][:, None, None]) / d
        inside = (u >= -1e-6) & (v >= -1e-6) & (u + v <= 1 + 1e-6) & (x < SAMPLES) & (y < SAMPLES)
        k, row, column = np.nonzero(inside)
        cell = (lo[t, 1][k] + row) * SAMPLES + lo[t, 0][k] + column
        tri[cell] = t[k]
        weights[cell] = np.stack([u[inside], v[inside]], 1)
    return tri.reshape(SAMPLES, SAMPLES), weights.reshape(SAMPLES, SAMPLES, 2)


def nearest_in(corner, place):
    """The point of each triangle (texture space) nearest to a place outside it: the weights of corners 1 and 2, and how far away it is."""
    best, weights = np.full(len(place), np.inf), np.zeros((len(place), 2))
    for i, j in ((0, 1), (1, 2), (2, 0)):
        edge = corner[:, j] - corner[:, i]
        s = np.clip(((place - corner[:, i]) * edge).sum(1) / np.maximum((edge * edge).sum(1), 1e-12), 0, 1)
        far = np.linalg.norm(place - corner[:, i] - edge * s[:, None], axis=1)
        w = np.zeros((len(place), 3))
        w[:, i], w[:, j] = 1 - s, s
        closer = far < best
        best = np.where(closer, far, best)
        weights[closer] = w[closer, 1:]
    return weights, best


def samples(game, paint):
    """The samples: their cell in the layout, triangle, place and normal, and how many steps past an island's edge they lie (0 inside)."""
    uv, f = game['uv'] * SAMPLES, game['f']
    own = np.nonzero(game['part'] >= 0)[0]
    tri, weights = raster(game['uv'], f[own])
    tri = np.where(tri >= 0, own[tri], -1)
    past = np.zeros(tri.shape, np.uint8)
    for step in range(1, RIM + 1):
        full = np.pad(tri, 1, constant_values=-1)
        y, x = np.nonzero((tri < 0) & ~paint & spread(tri >= 0, np.logical_or))
        best, t, w = np.full(len(y), np.inf), np.full(len(y), -1), np.zeros((len(y), 2))
        for dy in range(3):
            for dx in range(3):
                k = np.nonzero(full[y + dy, x + dx] >= 0)[0]
                near = full[y[k] + dy, x[k] + dx]
                w_, far = nearest_in(uv[f[near]] - .5, np.stack([x[k], y[k]], 1))
                k_, closer = k[far < best[k]], far < best[k]
                best[k_], t[k_], w[k_] = far[closer], near[closer], w_[closer]
        tri[y, x], weights[y, x], past[y, x] = t, w, step
    y, x = np.nonzero(tri >= 0)
    t, w, past = tri[y, x], weights[y, x], past[y, x]
    p, n = corners(game['x'], f[t], w), unit(corners(game['n'], f[t], w))
    # past the edge the surface goes on along its last triangle's plane, at the layout's usual size of a texel at most
    e = game['x'][f[own]]
    size = np.sqrt(np.linalg.norm(np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]), axis=1).sum() / 2 / (past == 0).sum())
    k = past > 0
    e, s = game['x'][f[t[k]]], uv[f[t[k]]]
    e1, e2, d1, d2 = e[:, 1] - e[:, 0], e[:, 2] - e[:, 0], s[:, 1] - s[:, 0], s[:, 2] - s[:, 0]
    area = (d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0])[:, None]
    off = np.stack([x[k] + .5, y[k] + .5], 1) - corners(uv, f[t[k]], w[k])
    go = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) / area * off[:, :1] + (e2 * d1[:, :1] - e1 * d2[:, :1]) / area * off[:, 1:]
    p[k] += go * np.minimum(1, 1.6 * size * np.linalg.norm(off, axis=1) / np.maximum(np.linalg.norm(go, axis=1), 1e-12))[:, None]
    say(f'{len(t)} samples of {size * 1000:.1f} mm, {k.sum()} of them past an edge')
    return dict(cell=y * SAMPLES + x, tri=t, past=past, p=p, n=n)


# --- The place on the original each sample stands for ---------------------------------------------------------------------------------------

def look(ray, place, way, facing, reach):
    """The first face from a place along a way that faces as the sample does: how far away, its number and the point."""
    gone = 0
    for _ in range(5):
        hit, normal, face, far = ray(place, way, reach - gone)
        if face is None: return None
        gone += far
        if normal.dot(facing) > .1: return gone, face, hit
        gone += 1e-6
        if gone >= reach: return None
        place = hit + way * 1e-6
    return None


def tree_of(mesh, ids):
    used, f = np.unique(mesh['f'][ids], return_inverse=True)
    return BVHTree.FromPolygons(mesh['x'][used].tolist(), f.reshape(-1, 3).tolist(), all_triangles=True)


def match(s, game, orig, reach):
    """The original's triangle for each sample (-1: none) and the weights of its corners 1 and 2: along the normal, out or in, the nearest surface of
    the same part that faces the same way; else the nearest point of the part; else any part along the normal. Takes minutes, so each block is
    kept in OUT until the end: a run that was cut off goes on from there."""
    face, point, whole, blocks = np.full(len(s['p']), -1), np.zeros((len(s['p']), 3)), None, []
    for part in np.unique(game['part'][s['tri']]):
        ids, mine, tree = np.nonzero(orig['part'] == part)[0], np.nonzero(game['part'][s['tri']] == part)[0], None
        for at in range(0, len(mine), 150000):
            block = mine[at:at + 150000]
            blocks.append(os.path.join(OUT, f'{NAME}-match-{part}-{at}.npy'))
            if not os.path.exists(blocks[-1]):
                tree = tree or tree_of(orig, ids)
                found = np.full((len(block), 4), -1.)
                for i, (p, n) in enumerate(zip(s['p'][block].tolist(), s['n'][block].tolist())):
                    p, n = Vector(p), Vector(n)
                    out = look(tree.ray_cast, p, n, n, reach)
                    hit = look(tree.ray_cast, p, -n, n, out[0] if out else reach) or out
                    if hit:
                        found[i] = (ids[hit[1]], *hit[2])
                        continue
                    near, normal, k, _ = tree.find_nearest(p, reach)
                    if k is not None and normal.dot(n) > .1:
                        found[i] = (ids[k], *near)
                        continue
                    whole = whole or tree_of(orig, np.arange(len(orig['f'])))
                    out = look(whole.ray_cast, p, n, n, reach)
                    hit = look(whole.ray_cast, p, -n, n, out[0] if out else reach) or out
                    if hit: found[i] = (hit[1], *hit[2])
                np.save(blocks[-1], found)
                say(f'matched {len(block)} samples of {game["names"][part]}')
            found = np.load(blocks[-1])
            face[block], point[block] = found[:, 0], found[:, 1:]
    x = orig['x'][orig['f'][face]]
    a, b, q = x[:, 1] - x[:, 0], x[:, 2] - x[:, 0], point - x[:, 0]
    aa, ab, bb, qa, qb = ((v * w).sum(1) for v, w in ((a, a), (a, b), (b, b), (q, a), (q, b)))
    d = np.maximum(aa * bb - ab * ab, 1e-30)
    w = np.clip(np.stack([(qa * bb - qb * ab) / d, (qb * aa - qa * ab) / d], 1), 0, 1)
    say(f'{(face < 0).sum()} samples found nothing, {((face < 0) & (s["past"] == 0)).sum()} of them inside an island')
    return face, w / np.maximum(w.sum(1, keepdims=True), 1), blocks


# --- What the samples should show -----------------------------------------------------------------------------------------------------------

def sharp(picture, uv):
    """Catmull-Rom reading of a picture, held near the range of the four texels round the place."""
    h, w = picture.shape[:2]
    x, y = uv[:, 0] * w - .5, uv[:, 1] * h - .5
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    bend = lambda t: (((-.5 * t + 1) * t - .5) * t, (1.5 * t - 2.5) * t * t + 1, ((-1.5 * t + 2) * t + .5) * t, (.5 * t - .5) * t * t)
    kx, ky = bend((x - x0).astype(np.float32)), bend((y - y0).astype(np.float32))
    out = np.zeros((len(uv), 3), np.float32)
    lo, hi = np.full_like(out, np.inf), np.full_like(out, -np.inf)
    for j in range(4):
        row = np.clip(y0 + j - 1, 0, h - 1)
        for i in range(4):
            c = picture[row, np.clip(x0 + i - 1, 0, w - 1)]
            out += c * (kx[i] * ky[j])[:, None]
            if i in (1, 2) and j in (1, 2): lo, hi = np.minimum(lo, c), np.maximum(hi, c)
    return np.clip(out, lo - (hi - lo) * .15, hi + (hi - lo) * .15)


def frame(mesh, tri, normal, strength):
    """What red, green and blue of a relief add to the normal in three.js: the ways u and v grow across the smooth normal (the longer as 1) at the
    material's strength, green turned round as the loader does it for a mesh without tangents."""
    f, x, uv = mesh['f'][tri], mesh['x'], mesh['uv']
    e1, e2, d1, d2 = x[f[:, 1]] - x[f[:, 0]], x[f[:, 2]] - x[f[:, 0]], uv[f[:, 1]] - uv[f[:, 0]], uv[f[:, 2]] - uv[f[:, 0]]
    side = np.where((np.cross(e1, e2) * normal).sum(1) < 0, -1, 1)[:, None]
    p2, p1 = np.cross(e2, normal), np.cross(normal, e1)
    t, b = (p2 * d1[:, :1] + p1 * d2[:, :1]) * side, (p2 * d1[:, 1:] + p1 * d2[:, 1:]) * side
    longer = np.maximum(np.sqrt(np.maximum((t * t).sum(1), (b * b).sum(1))), 1e-150)[:, None]
    return t / longer * strength, b / longer * -strength, normal


def smooth(a, b, x): return (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def eyeballs(eyes, s, shown, point, matched, colour):
    """Under the wet look of the eyes (engine/actor.js skinEyeMask) Tripo's carved iris would break up the reflection: there the relief shows a
    smooth ball, as bowed from corner to corner as the original's eye and leaning as it does. The lids, which stand out from it, are only calmed.
    Gives how near each sample is to an eye: 1 in and round it, 0 from twice its size on."""
    near = np.zeros(len(shown), np.float32)
    for eye in eyes:
        centre, right, down, front = (np.array(eye[k], float) for k in ('centre', 'right', 'down', 'normal'))
        wide = eye['halfWidth']
        i = np.nonzero(np.linalg.norm(s['p'] - centre, axis=1) < 3 * max(wide, eye['top'], eye['bottom']))[0]
        q, facing = s['p'][i] - centre, s['n'][i] @ front
        v = q @ down
        r2 = (q @ right / wide) ** 2 + (v / np.where(v < 0, eye['top'], eye['bottom'])) ** 2
        deep = np.abs(q @ front) / wide
        x, y, z = ((point[i] - centre) @ a / wide for a in (right, down, front))
        inside = (r2 < .85) & (np.abs(z) < .6) & (facing > .3) & matched[i] & (s['past'][i] == 0)
        use = inside
        for _ in range(5):
            one, a, b = np.ones(use.sum()), x[use], y[use]
            bow = np.clip(np.linalg.lstsq(np.stack([one, a, b, -a * a / 2, -b * b / 2], 1), z[use], rcond=None)[0][3], .25, .7)
            lean = np.linalg.lstsq(np.stack([one, a, b], 1), z[use] + bow * (a * a + b * b) / 2, rcond=None)[0]
            over = z - (lean[0] + lean[1] * x + lean[2] * y - bow * (x * x + y * y) / 2)
            use = inside & (over < .05)
        ball = unit(right * (bow * (q @ right) / wide - lean[1])[:, None] + down * (bow * (q @ down) / wide - lean[2])[:, None] + front)
        wet = (1 - smooth(.86, 1.06, r2)) * (1 - smooth(.6, 1., deep)) * smooth(.1, .35, facing)
        lid = smooth(.04, .1, over) * (1 - smooth(.72, .9, (s['n'][i] * ball).sum(1)) * (1 - smooth(.35, .6, r2)))
        seen = srgb(colour[i])  # at the corners, where the lids run into the ball, only what is white is the ball
        lid = np.maximum(lid, smooth(.5, .65, np.abs(q @ right) / wide) * smooth(.3, .42, 1 - seen.min(1) / np.maximum(seen.max(1), 1e-3)))
        to_ball, calm = (wet * (1 - lid))[:, None], (.8 * wet * lid)[:, None]
        shown[i] = unit(shown[i] * (1 - to_ball - calm) + ball * to_ball + s['n'][i] * calm)
        near[i] = np.maximum(near[i], 1 - np.clip((np.sqrt(r2) - 1.4) / .8, 0, 1))
    return near


# --- Pictures the graphics card reads as the samples ask ------------------------------------------------------------------------------------

def read(t, k):
    """What a bilinear reading gives at k x k points in every texel."""
    for ax in (0, 1):
        p = np.moveaxis(np.pad(t, [(1, 1) if i == ax else (0, 0) for i in range(t.ndim)], 'edge'), ax, 0)
        out = np.empty((k * (len(p) - 2),) + p.shape[1:], np.float32)
        for i in range(k):
            d = (i + .5) / k - .5
            out[i::k] = p[1:-1] * (1 - abs(d)) + (p[:-2] if d < 0 else p[2:]) * abs(d)
        t = np.moveaxis(out, 0, ax)
    return np.ascontiguousarray(t)


def gather(r, k):
    """The transpose of read."""
    for ax in (1, 0):
        r = np.moveaxis(r, ax, 0)
        p = np.zeros((len(r) // k + 2,) + r.shape[1:], np.float32)
        for i in range(k):
            d = (i + .5) / k - .5
            p[1:-1] += r[i::k] * (1 - abs(d))
            q = p[:-2] if d < 0 else p[2:]
            q += r[i::k] * abs(d)
        p[1] += p[0]
        p[-2] += p[-1]
        r = np.moveaxis(p[1:-1], 0, ax)
    return np.ascontiguousarray(r)


def cells(v, k): return v.reshape((v.shape[0] // k, k, v.shape[1] // k, k) + v.shape[2:])


def spread(z, most):
    """Each value and its eight neighbours, joined by `most`."""
    for ax in (0, 1):
        p = np.moveaxis(np.pad(z, [(1, 1) if i == ax else (0, 0) for i in range(z.ndim)], 'edge'), ax, 0)
        z = np.moveaxis(most(most(p[:-2], p[2:]), p[1:-1]), 0, ax)
    return z


def solve(a, b, t, ease, rounds, dot, enough=0):
    """Conjugate gradients: the t with a(t) = b, `ease` being about one over a's own weight on each value."""
    r = b - a(t)
    z = r * ease
    p, now = z, dot(r, z)
    first = now
    for _ in range(rounds):
        q = a(p)
        step = now / np.maximum(dot(p, q), 1e-20)
        t, r = t + step * p, r - step * q
        z = r * ease
        last, now = now, dot(r, z)
        p = z + now / np.maximum(last, 1e-20) * p
        if np.max(now) < np.max(first) * enough: break
    return t


def fit_colour(want, weight):
    """Linear light, a miss in the dark counting as the eye sees it; pulled a little toward the plain mean and kept near the samples' own range."""
    w = weight[..., None]
    has = gather(weight, 2) > .02
    k = cells(w, 2).sum((1, 3))
    mean = np.where(k > 1e-3, cells(want * w, 2).sum((1, 3)) / np.maximum(k, 1e-6), gather(want * w, 2) / np.maximum(gather(w, 2), 1e-6)) * has[..., None]
    w = w * np.clip(np.maximum(want, .004) / .2, .02, 6) ** -1.1667
    pull = 1.25 * cells(w, 2).mean((1, 3))
    a = lambda t: (gather(read(t, 2) * w, 2) + pull * t) * has[..., None]
    b = (gather(want * w, 2) + pull * mean) * has[..., None]
    t = solve(a, b, mean, 1 / np.maximum(gather(w, 2) * .62 + pull, 1e-6), 24, lambda p, q: (p * q).sum((0, 1)))
    inside = weight[..., None] > 0
    lo = spread(cells(np.where(inside, want, np.inf), 2).min((1, 3)), np.minimum)
    hi = spread(cells(np.where(inside, want, -np.inf), 2).max((1, 3)), np.maximum)
    more = np.where(np.isfinite(hi - lo), hi - lo, 0) * .12
    return np.where(has[..., None], np.clip(t, lo - more, hi + more), 0), has


def fit_relief(axes, want, texel, weight, near_eye, size):
    """A relief of `size` texels: what the game shows through it (axes) nearest to what it should show, pulled a little toward the plain mean.
    Along the triangles' edges the frame jumps, and where the mesh's own normal is far off no texel suits both sides: thin creases on a cheek.
    So sudden changes of the miss count much more than the miss itself, which one does not see on soft skin; less in the wet eyes, where one does."""
    k = SAMPLES // size
    w = weight[..., None]
    sudden = w * (4 + (10 * k * k - 4) * (1 - near_eye[..., None]))
    across, down = np.minimum(sudden[:, 1:], sudden[:, :-1]), np.minimum(sudden[1:], sudden[:-1])
    show = lambda m: m[..., :1] * axes[..., 0, :] + m[..., 1:2] * axes[..., 1, :] + m[..., 2:] * axes[..., 2, :]
    back = lambda e: np.stack([(e * axes[..., i, :]).sum(-1) for i in range(3)], -1)

    def weigh(e):
        r = e * w
        d = (e[:, 1:] - e[:, :-1]) * across
        r[:, 1:] += d
        r[:, :-1] -= d
        d = (e[1:] - e[:-1]) * down
        r[1:] += d
        r[:-1] -= d
        return r
    much = cells(w, k).sum((1, 3))
    has = gather(w, k)[..., 0] > .02
    mean = np.where(much > 1e-3, cells(texel * w, k).sum((1, 3)) / np.maximum(much, 1e-6), gather(texel * w, k) / np.maximum(gather(w, k), 1e-6)) * has[..., None]
    pull = np.maximum(much, .05 * k * k)
    a = lambda t: (gather(back(weigh(show(read(t, k)))), k) + pull * t) * has[..., None]
    b = (gather(back(weigh(want)), k) + pull * mean) * has[..., None]
    own = np.stack([(axes[..., i, :] ** 2).sum(-1) for i in range(3)], -1)
    t = solve(a, b, mean, 1 / np.maximum(gather(own * (w + sudden / 2), k) * .62 + pull, 1e-4), 60, lambda p, q: (p * q).sum(), 1e-5)
    t[..., 2] = np.maximum(t[..., 2], .2)
    return unit(t), has


def fill(t, has):
    """Texels no sample reached: four rings of the neighbours' mean, then ever coarser means, so that smaller mip levels never mix in black."""
    t, w, n = t.copy(), has.astype(np.float32), len(t)
    for _ in range(4):
        p, q = np.pad(t * w[..., None], ((1, 1), (1, 1), (0, 0))), np.pad(w, 1)
        places = [(slice(y, n + y), slice(x, n + x)) for y in range(3) for x in range(3)]
        total, count = sum(p[c] for c in places), sum(q[c] for c in places)
        new = (w < .5) & (count > 0)
        t[new] = total[new] / count[new][:, None]
        w[new] = 1
    levels = [(t * w[..., None], w)]
    while len(levels[-1][1]) > 1: levels.append(tuple(cells(v, 2).sum((1, 3)) for v in levels[-1]))
    now = levels[-1][0] / levels[-1][1][..., None]
    for total, count in levels[-2::-1]:
        now, k = read(now, 2), np.minimum(count, 1)[..., None]
        now = total / np.maximum(count, 1e-6)[..., None] * k + now * (1 - k)
    return np.where(w[..., None] > .5, t, now)


def rein_in(v, s, grid, little, much):
    """Past an island's edge the original may show another surface altogether (the skin below a sleeve's hem): there the rim goes on as the island ends."""
    inside = fill(grid(v).reshape(SAMPLES, SAMPLES, -1), grid(s['past'] == 0).reshape(SAMPLES, SAMPLES) > 0).reshape(-1, v.shape[1])[s['cell']]
    k = (smooth(little, much, np.abs(v - inside).max(1)) * (s['past'] > 0))[:, None]
    return (v * (1 - k) + inside * k).astype(np.float32)


# --- The mouth's inside, which the original does not have -----------------------------------------------------------------------------------

def painted(game, picture):
    """The texels the bake painted for the pocket and the teeth (bake/mouth.js): from their corners out, as far as the picture is not black."""
    out = np.zeros((SIZE, SIZE), bool)
    ids = np.unique(game['f'][game['part'] < 0])
    if not len(ids): return out
    uv = game['uv'][ids] * SIZE
    out[np.minimum(uv[:, 1].astype(int), SIZE - 1), np.minimum(uv[:, 0].astype(int), SIZE - 1)] = True
    for _ in range(42): out |= spread(out, np.logical_or) & (picture.max(2) > .12)
    return out


def mouth_edge(game, s, colour, *reliefs):
    """The pocket's outer edge is sewn to the lips and shows as a thread between them when the mouth is shut: painted like the palate it was pink.
    Its outermost centimetres take the lips' own colour, and at the two corners, where the pocket comes out onto the cheek, the colour of the skin
    one sees there; at the corners its relief leans out of the mouth too, so that the light falls on it as on the cheek."""
    f, x, uv = game['f'], game['x'], game['uv'] * SIZE
    own, high = game['part'] >= 0, np.ptp(game['x'][:, 1])
    pocket = np.unique(f[~own])
    columns = np.unique(uv[pocket][:, 0].round(1))
    lips, inner = (pocket[np.abs(uv[pocket][:, 0] - c) < .06] for c in columns[:2])
    first, last = uv[lips][:, 1].min(), uv[lips][:, 1].max()
    touching = [k for k in np.unique(game['part'][own]) if np.isin(x[np.unique(f[game['part'] == k])] @ (1, 1e3, 1e6), x[lips] @ (1, 1e3, 1e6)).any()]
    jaw = min(touching, key=lambda k: x[f[game['part'] == k]][..., 1].mean())
    tree = BVHTree.FromPolygons(x.tolist(), f[own].tolist(), all_triangles=True)
    seen_as, was = read(colour, 2).reshape(-1, 3), colour.copy()

    def cheek(places):
        """What one sees round the corner: the skin close by from which most ways out to the side are free."""
        near = np.nonzero((s['past'] == 0) & (np.linalg.norm(s['p'] - places.mean(0), axis=1) < .12 * high))[0]
        near = near[np.min([np.linalg.norm(s['p'][near] - p, axis=1) for p in places], axis=0) < .006 * high]
        ways = [Vector((a, b, np.sign(places[:, 2].mean()))).normalized() for a, b in ((0, 0), (0, .5), (0, -.5), (.6, 0), (-.6, 0))]
        free = [sum(tree.ray_cast(Vector(p + n * .002), w, .12 * high)[2] is None for w in ways) >= 3 for p, n in zip(s['p'][near], s['n'][near])]
        return seen_as[s['cell'][near[free]]].mean(0)

    for upper in (True, False):  # the palate's half and the tongue's
        half = [i[(uv[i][:, 1] < (first + last) / 2) == upper] for i in (lips, inner)]
        rows, skin = uv[half[0]][:, 1], np.unique(f[own & ((game['part'] == jaw) != upper)])
        tone = []
        for p in x[half[0]]:
            far = np.linalg.norm(x[skin] - p, axis=1)
            at = (uv[skin[far < far.min() + 1e-4]] * SAMPLES / SIZE).astype(int)
            tone.append(seen_as[np.minimum(at[:, 1], SAMPLES - 1) * SAMPLES + np.minimum(at[:, 0], SAMPLES - 1)].mean(0))
        ends = [cheek(x[half[0][np.abs(rows - end) < .75]]) for end in (rows.min(), rows.max())]
        for r in range(int(rows.min()) - 3, int(rows.max()) + 3):
            end = 0 if r < rows.min() + 1 else 1 if r >= rows.max() - 1 else None
            near = np.maximum(0, 1 - np.abs(np.clip(r + .5, rows.min(), rows.max()) - rows))
            c = (np.array(tone) * near[:, None]).sum(0) / near.sum() if end is None else ends[end]
            lip, back = (i[np.argmin(np.abs(uv[i][:, 1] - r - .5))] for i in half)
            texel = max(np.linalg.norm(x[back] - x[lip]) / (columns[1] - columns[0]), .002 * high)
            for q in range(int(columns[0]) - 4, int(columns[0]) + 10):
                deep = (q + .5 - columns[0]) * texel / high
                k = 1 - smooth(.004, .0115, deep)
                colour[r, q] = c * k + was[r, q] * (1 - k) * (.35 + .65 * smooth(.004, .03, deep))
                for m in reliefs if end is not None else ():
                    step = SIZE // len(m)
                    m[r // step, q // step] = -.8 * k, 0, np.sqrt(1 - .64 * k * k)


# --- The run --------------------------------------------------------------------------------------------------------------------------------

def main():
    os.makedirs(OUT, exist_ok=True)
    master = Glb(MASTER)
    pieces = Glb(os.path.join(SOURCE, f'{NAME}-parts.glb')).pieces()
    tripo = Glb(os.path.join(SOURCE, f'{NAME}-tripo.glb'))
    game = game_mesh(master, pieces)
    orig = original(tripo, *move(pieces, game), game['names'])
    old_colour, old_relief = pictures(master)
    paint = painted(game, old_colour)
    s = samples(game, np.repeat(np.repeat(paint, 2, 0), 2, 1))
    face, weights, blocks = match(s, game, orig, .02 * np.ptp(game['x'][:, 1]))
    matched, count = face >= 0, len(face)

    # what each sample should show: the original's colour, and its shape as the game would show it at the same strength
    colour, shown, point = np.zeros((count, 3), np.float32), s['n'].astype(np.float32), np.zeros((count, 3))
    tripo_colour, tripo_relief = pictures(tripo)
    for i in np.array_split(np.nonzero(matched)[0], 10):
        f = orig['f'][face[i]]
        uv, point[i] = corners(orig['uv'], f, weights[i]), corners(orig['x'], f, weights[i])
        colour[i] = linear(np.clip(sharp(tripo_colour, uv), 0, 1))
        z = unit(sharp(tripo_relief * 2 - 1, uv))
        t, b, n = frame(orig, face[i], unit(corners(orig['n'], f, weights[i])), game['scale'])
        shown[i] = unit(t * z[:, :1] + b * z[:, 1:2] + n * z[:, 2:])
    near_eye = eyeballs(game['eyes'], s, shown, point, matched, colour)

    # the same as grids over the layout; a sample that found nothing shows what the master's pictures show
    grid = lambda v, empty=0: put(np.full((SAMPLES * SAMPLES,) + v.shape[1:], empty, np.float32), s['cell'], v)
    colour[~matched] = read(linear(old_colour), 2).reshape(-1, 3)[s['cell'][~matched]]
    axes, texel = np.zeros((count, 3, 3), np.float32), np.zeros((count, 3), np.float32)
    for i in np.array_split(np.arange(count), 10):
        axes[i] = np.stack(frame(game, s['tri'][i], s['n'][i], game['scale']), 1)
        t, b, n = (axes[i][:, k].astype(float) for k in range(3))
        up = (shown[i] * n).sum(1, keepdims=True)
        side, up = shown[i] - n * up, np.maximum(up, .2)
        tt, tb, bb, ts, bs = ((v * w).sum(1) for v, w in ((t, t), (t, b), (b, b), (side, t), (side, b)))
        e = 1e-3 * game['scale'] ** 2
        d = np.maximum((tt + e) * (bb + e) - tb * tb, 1e-9 * game['scale'] ** 4)
        m = np.concatenate([np.stack([(ts * (bb + e) - bs * tb) / d, (bs * (tt + e) - ts * tb) / d], 1), up], 1)
        size = np.linalg.norm(m, axis=1, keepdims=True)
        texel[i], shown[i] = m / size, (side + n * up) / size
    k = ~matched
    texel[k] = unit(read(old_relief * 2 - 1, 2).reshape(-1, 3)[s['cell'][k]])
    colour = linear(rein_in(srgb(colour), s, grid, .06, .2))
    texel = unit(rein_in(texel, s, grid, .2, .6))
    k |= s['past'] > 0
    shown[k] = (axes[k] * texel[k][:, :, None]).sum(1)

    weight = np.where(s['past'] == 0, 1, .12 / np.maximum(s['past'], 1)) * np.where(matched, 1, .3)
    e, u = game['x'][game['f']], game['uv'][game['f']]
    flat = np.abs((u[:, 1, 0] - u[:, 0, 0]) * (u[:, 2, 1] - u[:, 0, 1]) - (u[:, 1, 1] - u[:, 0, 1]) * (u[:, 2, 0] - u[:, 0, 0]))
    stands = (np.linalg.norm(np.cross(e[:, 1] - e[:, 0], e[:, 2] - e[:, 0]), axis=1) / np.maximum(flat, 1e-12))[s['tri']]
    by_size = weight * np.sqrt(np.clip(stands / np.median(stands[weight >= 1]), .1, 30))  # the relief counts a sample by the surface it stands for

    square = (SAMPLES, SAMPLES)
    new, has = fit_colour(grid(colour).reshape(*square, 3), grid(weight).reshape(square))
    say('colour fitted')
    new[paint] = linear(old_colour)[paint]
    new = fill(new, has | paint)
    say('off the original, 0 to 255:', *(f'{word} {np.abs(srgb(read(p, 2).reshape(-1, 3)[s["cell"]]) - srgb(colour))[s["past"] == 0].mean() * 255:.2f}'
                                        for word, p in (('the master', linear(old_colour)), ('new', new))))
    axes, shown, texel = grid(axes).reshape(*square, 3, 3), grid(shown).reshape(*square, 3), grid(texel).reshape(*square, 3)
    by_size, near_eye = grid(by_size).reshape(square), grid(near_eye).reshape(square)
    reliefs = []
    for size in (SIZE, SIZE // 2):
        m, has = fit_relief(axes, shown, texel, by_size, near_eye, size)
        inside = cells(paint, SIZE // size).any((1, 3))
        m[inside] = 0, 0, 1
        reliefs.append(unit(fill(m, has | inside)))
        say(f'relief of {size} fitted')
    if paint.any(): mouth_edge(game, s, new, *reliefs)
    save(os.path.join(OUT, f'{NAME}-colour.png'), srgb(new))
    save(os.path.join(OUT, f'{NAME}-normal.png'), reliefs[0] * .5 + .5)
    save(os.path.join(OUT, f'{NAME}-normal-512.png'), reliefs[1] * .5 + .5)
    for path in blocks: os.remove(path)


def put(grid, cell, v):
    grid[cell] = v
    return grid


def pictures(glb):
    m = glb.json['materials'][0]
    return glb.picture(m['pbrMetallicRoughness']['baseColorTexture']), glb.picture(m['normalTexture'])


main()

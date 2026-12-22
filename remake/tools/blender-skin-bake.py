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
                f=f, part=part, names=[q[0] for q in pieces], scale=master.json['materials'][0]['normalTexture'].get('scale', 1))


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
    return dict(x=np.vstack(x), n=np.vstack(n), uv=np.vstack(uv), f=np.vstack(f), part=np.concatenate(part))


# (half done: the sampling, the matching and the two fits are still in the workshop's own scripts and come next)

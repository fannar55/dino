"""Puts a model's colour and relief pictures into its game file, compressed for the graphics card (KTX2: UASTC, Zstandard on top).

  python -I remake/tools/skin-ktx2.py <ktx.exe> <master.glb> <game.glb> <out.glb>
      [--colour new.png] [--normal new.png] [--size 1024] [--relief 512] [--lambda 0.5] [--relief-lambda 0.5] [--codec uastc|basis-lz]

ktx.exe     Khronos' KTX-Software 4.4.2 (github.com/KhronosGroup/KTX-Software), unpacked anywhere
master.glb  the same model with plain buffers and uncompressed pictures: its texture layout says which texels the triangles cover, and
            its own pictures are used where no new one is named. The characters': git show 2ff6e812^:remake/assets/characters/<name>.glb.
            A model whose file is still plain (the memory game's tunnel and trunk) is its own master.
game.glb    the file the game has now: everything in it but the two pictures goes to out.glb byte for byte

UASTC keeps the skin's soft colours, where ETC1S (the colour until 2026-12) left green and purple blotches. It takes 8 bits a texel in
graphics memory instead of 4, and the relief at half the size (no difference to see, 0.04 % of the pixels) more than pays for it:
1.67 MB a character instead of 2.0. Texels outside the layout's islands are filled from their nearest neighbours, so that a small mip
level never mixes the black between the islands into a seam.

--codec basis-lz keeps the colour in ETC1S: a smaller file and half the graphics memory, for bark and rock, where blotches do not show.
"""
import argparse, io, json, os, struct, subprocess, sys, tempfile
import numpy as np
from PIL import Image, ImageDraw

TYPES = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


class Glb:
    def __init__(self, path):
        data = open(path, 'rb').read()
        n = struct.unpack('<I', data[12:16])[0]
        self.json, self.bin = json.loads(data[20:20 + n]), data[28 + n:]

    def view(self, i):
        v = self.json['bufferViews'][i]
        return self.bin[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]

    def values(self, i):
        a = self.json['accessors'][i]
        v = self.json['bufferViews'][a['bufferView']]
        assert 'extensions' not in v, 'the master must have plain buffers'
        kind, wide = np.dtype(TYPES[a['componentType']]), WIDE[a['type']]
        step = v.get('byteStride') or kind.itemsize * wide
        at = v.get('byteOffset', 0) + a.get('byteOffset', 0) + np.arange(a['count'])[:, None] * step + np.arange(kind.itemsize * wide)
        out = np.frombuffer(self.bin, np.uint8)[at].copy().view(kind).reshape(a['count'], wide)
        return out / np.iinfo(kind).max if a.get('normalized') else out

    def pictures(self):
        """{'colour': image index, 'normal': image index} of the one skin material."""
        def image(slot):
            t = self.json['textures'][slot['index']]
            return next((e['source'] for e in t.get('extensions', {}).values() if 'source' in e), t.get('source'))
        m = self.json['materials'][0]
        return {'colour': image(m['pbrMetallicRoughness']['baseColorTexture']), 'normal': image(m['normalTexture'])}

    def write(self, path, swap):
        """The same file with the pictures in `swap` ({image index: bytes}) in place of its own."""
        new = {self.json['images'][i]['bufferView']: data for i, data in swap.items()}
        out = bytearray()
        for i, v in enumerate(self.json['bufferViews']):
            packed = v.get('extensions', {}).get('EXT_meshopt_compression')
            place = packed or v
            assert place.get('buffer', 0) == 0
            data = new.get(i, self.bin[place.get('byteOffset', 0):place.get('byteOffset', 0) + place['byteLength']])
            out.extend(bytes(-len(out) % 8))
            place['byteOffset'], place['byteLength'] = len(out), len(data)
            out.extend(data)
        for i in swap: self.json['images'][i]['mimeType'] = 'image/ktx2'
        for t in self.json['textures']:
            i = next((e['source'] for e in t.get('extensions', {}).values() if 'source' in e), t.get('source'))
            if i in swap:
                t.pop('source', None)
                t['extensions'] = {'KHR_texture_basisu': {'source': i}}
        for key in ('extensionsUsed', 'extensionsRequired'):
            names = [e for e in self.json.get(key, []) if e not in ('EXT_texture_webp', 'KHR_texture_basisu')]
            self.json[key] = sorted([*names, 'KHR_texture_basisu'])
        out.extend(bytes(-len(out) % 4))
        self.json['buffers'][0]['byteLength'] = len(out)
        text = json.dumps(self.json, separators=(',', ':'), ensure_ascii=False).encode()
        text += b' ' * (-len(text) % 4)
        with open(path, 'wb') as f:
            f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(out)) + struct.pack('<I4s', len(text), b'JSON') + text)
            f.write(struct.pack('<I4s', len(out), b'BIN\0') + out)


def linear(c): return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def srgb(c): return np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-7) ** (1 / 2.4) - .055)
def unit(n): return n / np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-5)


def cover(glb, size):
    """How much of each texel the triangles cover, 0 to 1."""
    fine = Image.new('L', (size * 4, size * 4))
    draw = ImageDraw.Draw(fine)
    for mesh in glb.json['meshes']:
        for part in mesh['primitives']:
            uv = glb.values(part['attributes']['TEXCOORD_0'])[:, :2] * size * 4
            for t in uv[glb.values(part['indices']).reshape(-1, 3)]: draw.polygon([tuple(p) for p in t], fill=255)
    return np.asarray(fine.resize((size, size), Image.BOX)).astype(np.float32) / 255


def spread(picture, inside, rings=8):
    """Fills the texels outside the islands: ring by ring from their neighbours, the far ones from ever coarser means."""
    c, w = picture * inside[..., None], inside.astype(np.float32)
    for _ in range(rings):
        total, count = np.zeros_like(c), np.zeros_like(w)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                total += np.roll(c * w[..., None], (dy, dx), (0, 1))
                count += np.roll(w, (dy, dx), (0, 1))
        new = (w == 0) & (count > 0)
        c[new] = total[new] / count[new][:, None]
        w[new] = 1
    levels = [(c * w[..., None], w)]
    while levels[-1][1].shape[0] > 1:
        a, b = levels[-1]
        h = a.shape[0] // 2
        levels.append((a.reshape(h, 2, h, 2, 3).sum((1, 3)), b.reshape(h, 2, h, 2).sum((1, 3))))
    a, b = levels[-1]
    far = a / np.maximum(b, 1e-6)[..., None]
    for a, b in levels[-2::-1]:
        far = np.where(b[..., None] > 0, a / np.maximum(b, 1e-6)[..., None], far.repeat(2, 0).repeat(2, 1))
    return far


def smaller(picture, size):
    if picture.shape[0] == size: return picture
    return np.stack([np.asarray(Image.fromarray(picture[..., k].astype(np.float32)).resize((size, size), Image.LANCZOS)) for k in range(3)], 2)


def encode(ktx, levels, colour, strength, codec='uastc'):
    """The mip levels as one KTX2 file."""
    with tempfile.TemporaryDirectory() as folder:
        names = []
        for i, level in enumerate(levels):
            names.append(os.path.join(folder, f'{i}.png'))
            Image.fromarray(level).save(names[-1])
        out = os.path.join(folder, 'out.ktx2')
        how = ['--uastc-quality', '3', '--uastc-rdo', '--uastc-rdo-l', str(strength), '--zstd', '19'] if codec == 'uastc' else ['--clevel', '4', '--qlevel', '255']
        run = subprocess.run([ktx, 'create', '--format', 'R8G8B8_SRGB' if colour else 'R8G8B8_UNORM', '--assign-tf', 'srgb' if colour else 'linear',
                              '--levels', str(len(levels)), '--encode', codec, *how, *names, out], capture_output=True, text=True)
        if run.returncode: sys.exit(f'ktx: {run.stdout}{run.stderr}')
        return open(out, 'rb').read()


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    for name in ('ktx', 'master', 'game', 'out'): p.add_argument(name)
    p.add_argument('--colour'); p.add_argument('--normal'); p.add_argument('--keep', help='folder for the finished pictures (PNG)')
    p.add_argument('--size', type=int, default=1024); p.add_argument('--relief', type=int, default=512)
    p.add_argument('--lambda', dest='strength', type=float, default=.5); p.add_argument('--relief-lambda', type=float, default=.5)
    p.add_argument('--codec', choices=['uastc', 'basis-lz'], default='uastc', help='of the colour')
    o = p.parse_args()
    master, game = Glb(o.master), Glb(o.game)
    own, places, swap, said = master.pictures(), game.pictures(), {}, []
    for role, given, size, strength in (('colour', o.colour, o.size, o.strength), ('normal', o.normal, o.relief, o.relief_lambda)):
        source = given or io.BytesIO(master.view(master.json['images'][own[role]]['bufferView']))
        picture = np.asarray(Image.open(source).convert('RGB')).astype(np.float32) / 255
        picture = linear(picture) if role == 'colour' else unit(picture * 2 - 1)
        picture = spread(picture, cover(master, picture.shape[0]) > .001)
        levels, at = [], size
        while at >= 1:
            level = smaller(picture, at)
            level = srgb(np.clip(level, 0, 1)) if role == 'colour' else unit(level) * .5 + .5
            levels.append(np.uint8(np.clip(level, 0, 1) * 255 + .5))
            at //= 2
        if o.keep: Image.fromarray(levels[0]).save(os.path.join(o.keep, f'{os.path.basename(o.game)[:-4]}-{role}-{size}.png'))
        swap[places[role]] = encode(o.ktx, levels, role == 'colour', strength, o.codec if role == 'colour' else 'uastc')
        said.append(f'{role} {size} px {len(swap[places[role]]):,} bytes')
    game.write(o.out, swap)
    print(f'{os.path.basename(o.out)}: {", ".join(said)}; file {os.path.getsize(o.game):,} -> {os.path.getsize(o.out):,} bytes')


main()

"""Carries a character's eyes from the owner's own picture of it onto its skin: into the colour picture, and calms the relief there.

  python -I remake/tools/eye-from-concept.py <master.glb> <concept.png> <out folder>
  python -I remake/tools/eye-from-concept.py <name>-face.json <game.glb> <out.glb>

master.glb   the character with plain buffers and uncompressed pictures: git show 2ff6e812^:remake/assets/characters/<name>.glb
             (stegosaurus, Kambeðla, or spinosaurus, Uggeðla)
concept.png  the owner's picture the model was made from: stegosaurus-purple-tripo-v1.png or spinosaurus-turquoise-coral-tripo-v1.png

Writes <name>-colour.png and <name>-normal.png, the master's own pictures but for the eyes and the skin next to them;
remake/tools/skin-ktx2.py puts them into the game's file. Needs numpy and Pillow, takes about two minutes. Also <name>-face.json, what
the game is to know of each eye: `ball`, where the eyeball shows between the lids (the wet gloss and the glint keep to it, actor.js),
and `lid` and `under`, the skin's colour above and below it (the shut lids', eyelids.js). The second command, run last, writes those
into the game file's face.eyes and leaves every other byte as it is.

Tripo smeared the eyes, though the pictures it was given have clear ones. Every new pixel is read from those pictures (EYES says where
the eye lies in them): the lids' edge there is laid on the modelled lids' edge and the iris on the iris, the same for both eyes, so the
gaze is straight. The texels are then solved so that the graphics card's own blending between them shows the wanted eye, which gets the
most out of the 11 to 30 texels an eye is high.

The relief under the eyes was noise, which the game's wet gloss (actor.js, STORYBOOK_*) turned into smears, and into a pale crust on
the lids. Now the lids are calm and dry, and the eyeball shines as if it leaned a little down: the sun's broad glare passes above it and
the game's round highlight stands alone, with the picture's own highlight as its core. The relief is worked out at half the size, as
skin-ktx2.py halves it for the game; the picture written here is the one that gives just that when it is halved.
"""
import io, json, os, re, struct, sys
import numpy as np
from PIL import Image

# In the owner's picture, in pixels: the opening between the lids (outline), iris and pupil (centre, radii), the highlight (centre,
# radius) and how far its glow reaches (centre, radii). On the model, in shares of the opening's radii: put, the iris (forward, down,
# width, height). turn: the eyeball is mirrored front to back, so that she looks ahead. lash: the thick end of the lash line (angle
# from her front over the top, width, how much it is thinned). lids: the skin takes the picture's lid colour fully this far beyond the
# opening, and none from there on (above, below). spot: something in the picture to leave out of it.
EYES = {
    'stegosaurus': {
        'opening': [(157.3, 450), (157.6, 455), (160, 460), (165, 462.8), (170, 464.6), (175, 465.3), (180, 465), (185, 464.3), (190, 463),
                    (195, 460.3), (200, 455.3), (202, 451), (203.2, 449), (201, 443), (198.5, 438), (195, 434), (190, 430.3), (185, 428),
                    (180, 426.9), (175, 427.2), (170, 429), (165, 433), (160.5, 439.5), (158.2, 445)],
        'iris': (175.8, 447.5, 15.1, 17.5), 'pupil': (175, 447, 9.1, 11), 'light': (182.9, 441, 3.2), 'glow': (182.6, 442.2, 8.4, 6.2),
        'put': (.15, .03, .76, .9), 'turn': False, 'lash': (165, 25, .35), 'lids': ((.22, .5), (.3, .62)), 'spot': None},
    'spinosaurus': {
        'opening': [(263.8, 233), (264.8, 238), (267.2, 241.8), (271.5, 243.7), (280, 244), (285, 243.7), (290, 243), (295, 241), (300, 237),
                    (303.3, 231), (304.8, 228.5), (304.3, 222), (302, 217), (299, 213.5), (295, 210.7), (290, 208.7), (285, 208),
                    (280, 208.7), (275, 210.7), (270, 215), (266.5, 221), (264.6, 227)],
        'iris': (286.5, 227.3, 14.7, 16), 'pupil': (286.6, 226.9, 9.2, 10.1), 'light': (291.6, 221, 3), 'glow': (291.6, 221, 5.6, 5.6),
        'put': (.15, .06, .74, .98), 'turn': True, 'lash': (20, 32, 1.1), 'lids': ((.25, .5), (.5, .8)),
        'spot': (263.6, 241.2, 3.4)},
}
GLINT = (-.24, -.26)    # the game's highlight, in shares of what shows of the eyeball (actor.js), and
CORE = .13              # how large the painted one under it is, in the same shares
SOFTEN = .45            # the wanted eye is blurred this many texels first: sharper than the texels can show turns into teeth
LEAN = 22               # the wet eyeball looks no higher than this many degrees below level, or the low sun would lie on it in patches
SMOOTH = .2             # the relief: what a break in the light along an edge costs, against being off the wanted lean, and
AGAIN = 12              # how much more that costs, the next time, where the eyeball still looked up or had turned aside
FINE = 5                # points tried per texel, each way

linear = lambda c: np.where(c <= .04045, c / 12.92, ((np.maximum(c, 0) + .055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
mix = lambda a, b, k: a + (b - a) * np.asarray(k, float)[..., None]


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def around(angle, radius):
    """A closed outline as its radius at 361 whole degrees."""
    a = np.degrees(angle) % 360
    o = np.argsort(a)
    return np.interp(np.arange(361), np.r_[a[o] - 360, a[o], a[o] + 360], np.tile(radius[o], 3))


def blur(values, weight, sigma):
    """A Gaussian mean of values where weight says."""
    n = int(np.ceil(sigma * 3.5))
    k = np.exp(-.5 * (np.arange(-n, n + 1) / sigma) ** 2)
    sums = np.concatenate([values * weight[..., None], weight[..., None]], -1)
    for axis in (0, 1): sums = np.apply_along_axis(np.convolve, axis, sums, k, 'same')
    return sums[..., :-1] / np.maximum(sums[..., -1:], 1e-9)


class Model:
    def __init__(self, path):
        data = open(path, 'rb').read()
        n = struct.unpack('<I', data[12:16])[0]
        self.json, self.bin = json.loads(data[20:20 + n]), data[28 + n:]
        part, material = self.json['meshes'][0]['primitives'][0], self.json['materials'][0]
        self.x, self.n, self.uv = (self.values(part['attributes'][k]).astype(float) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0'))
        self.f = self.values(part['indices']).reshape(-1, 3).astype(int)
        self.eyes = next(node['extras']['face']['eyes'] for node in self.json['nodes'] if 'mesh' in node and 'extras' in node)
        self.colour = self.picture(material['pbrMetallicRoughness']['baseColorTexture'])
        self.relief, self.depth = self.picture(material['normalTexture']), material['normalTexture'].get('scale', 1)
        self.weld = np.unique(np.round(self.x * 1e5).astype(np.int64), axis=0, return_inverse=True)[1].ravel()  # seams closed

    def values(self, i):
        a = self.json['accessors'][i]
        v, wide = self.json['bufferViews'][a['bufferView']], {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        kind = np.dtype({5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}[a['componentType']])
        at = v.get('byteOffset', 0) + a.get('byteOffset', 0) + np.arange(a['count'])[:, None] * (v.get('byteStride') or kind.itemsize * wide)
        out = np.frombuffer(self.bin, np.uint8)[at + np.arange(kind.itemsize * wide)].copy().view(kind).reshape(a['count'], wide)
        return np.maximum(out / np.iinfo(kind).max, -1) if a.get('normalized') else out

    def picture(self, slot):
        v = self.json['bufferViews'][self.json['images'][self.json['textures'][slot['index']]['source']]['bufferView']]
        data = self.bin[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
        return np.asarray(Image.open(io.BytesIO(data)).convert('RGB'))

    def points(self, triangles, size):
        """The cells of a size x size grid over the picture whose middles lie in the triangles: cell, triangle, place in it."""
        cells, owner, place = [], [], []
        for t in triangles:
            p = self.uv[self.f[t]] * size - .5
            lo, hi = np.floor(p.min(0)).astype(int), np.ceil(p.max(0)).astype(int)
            g = np.stack(np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)), -1).reshape(-1, 2)
            e, f, d = p[1] - p[0], p[2] - p[0], g - p[0]
            area = e[0] * f[1] - f[0] * e[1]
            if abs(area) < 1e-9: continue
            b, c = (d[:, 0] * f[1] - f[0] * d[:, 1]) / area, (e[0] * d[:, 1] - d[:, 0] * e[1]) / area
            inside = (b >= 0) & (c >= 0) & (b + c <= 1)
            cells.append(g[inside]); owner.append(np.full(inside.sum(), t)); place.append(np.stack([1 - b - c, b, c], 1)[inside])
        return np.concatenate(cells), np.concatenate(owner), np.concatenate(place)

    def joints(self, triangles, size):
        """Points along the edges where two of the triangles meet in the picture too: grid place, the two, place between the edge's ends
        (vertices a, b), and the length of edge each stands for."""
        edges = {}
        for t in triangles:
            for i in range(3): edges.setdefault(tuple(sorted((self.f[t, i], self.f[t, (i + 1) % 3]))), []).append(t)
        out = []
        for (a, b), pair in edges.items():
            if len(pair) != 2: continue
            long = np.linalg.norm(self.uv[b] - self.uv[a]) * size
            k = (np.arange(n := int(np.ceil(long / 2)) + 1) + .5) / n
            out += [(*(self.uv[a] + (self.uv[b] - self.uv[a]) * j) * size - .5, *pair, a, b, j, long / n) for j in k]
        out = np.array(out)
        return out[:, :2], out[:, 2:4].astype(int).T, out[:, 4:6].astype(int).T, out[:, 6:7], out[:, 7]

    def tangents(self, t, normal):
        """The ways a relief picture's red, green and blue push the light at normals on triangles t, as three.js works them out."""
        a, b, c = self.f[t].T
        q0, q1, s0, s1 = self.x[b] - self.x[a], self.x[c] - self.x[a], self.uv[b] - self.uv[a], self.uv[c] - self.uv[a]
        p, q = np.cross(q1, normal), np.cross(normal, q0)
        T, B = p * s0[:, :1] + q * s1[:, :1], p * s0[:, 1:] + q * s1[:, 1:]
        k = self.depth / np.sqrt(np.maximum(np.maximum((T * T).sum(1), (B * B).sum(1)), 1e-30))[:, None]
        return np.stack([T * k, -B * k, normal], -1)


class Picture:
    """The owner's picture, in linear light. She faces left in it."""

    def __init__(self, path, marks):
        self.marks, self.rgb = marks, linear(np.asarray(Image.open(path).convert('RGB')) / 255.)
        p = np.array(marks['opening'], float)
        self.centre = (p.min(0) + p.max(0)) / 2
        q = np.concatenate([a + (b - a) * np.linspace(0, 1, 60, endpoint=False)[:, None] for a, b in zip(p, np.roll(p, -1, 0))]) - self.centre
        self.edge = around(np.arctan2(-q[:, 1], -q[:, 0]), np.hypot(*q.T))
        # the lids on their own, softened: a mean that leaves out all that is within the opening, so neither lash nor white bleeds in
        x0, y0 = self.centre.astype(int) - 60
        y, x = np.mgrid[y0:y0 + 120, x0:x0 + 120] + .5
        beyond = np.hypot(x - self.centre[0], y - self.centre[1]) - self.reach(np.arctan2(self.centre[1] - y, self.centre[0] - x))
        weight = step(1.2, 2.2, beyond)
        if marks['spot']: weight *= step(.8, 1.2, np.hypot(x - marks['spot'][0], y - marks['spot'][1]) / marks['spot'][2])
        self.skin = np.zeros_like(self.rgb)
        self.skin[y0:y0 + 120, x0:x0 + 120] = blur(self.rgb[y0:y0 + 120, x0:x0 + 120], weight, 1.5)

    def reach(self, angle): return np.interp(np.degrees(angle) % 360, np.arange(361), self.edge)

    def spot(self, angle, share):
        """The point in this direction from the opening's middle (0 her front, 90 up), at this share of the way to its edge."""
        r = self.reach(angle) * share
        return self.centre[0] - np.cos(angle) * r, self.centre[1] - np.sin(angle) * r

    def read(self, x, y, rgb=None):
        """The picture between its pixels (Catmull-Rom)."""
        rgb = self.rgb if rgb is None else rgb
        i, j = np.floor(x - .5).astype(int), np.floor(y - .5).astype(int)
        curve = lambda t: [-.5 * t + t * t - .5 * t ** 3, 1 - 2.5 * t * t + 1.5 * t ** 3, .5 * t + 2 * t * t - 1.5 * t ** 3, -.5 * t * t + .5 * t ** 3]
        a, b = curve(x - .5 - i), curve(y - .5 - j)
        return sum(rgb[j + n - 1, i + m - 1] * (a[m] * b[n])[..., None] for n in range(4) for m in range(4))

    def eye(self, x, y):
        """The eye without its highlight: there, the other side of the same eye, pupil on pupil and rim on rim."""
        (cx, cy, rx, ry), (px, py, qx, qy), (gx, gy, gw, gh) = (self.marks[k] for k in ('iris', 'pupil', 'glow'))
        u, v = (x - px) / qx, (y - py) / qy
        r = np.maximum(np.hypot(u, v), 1e-6)
        u, v = u / r, v / r

        def rim(u):  # from the pupil's middle to the iris's edge that way, in pupils
            a = (u * qx / rx) ** 2 + (v * qy / ry) ** 2
            b = (px - cx) / rx * u * qx / rx + (py - cy) / ry * v * qy / ry
            return (np.sqrt(np.maximum(b * b - a * (((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2 - 1), 0)) - b) / a
        far = np.where(r <= 1, r, 1 + (r - 1) * (rim(-u) - 1) / np.maximum(rim(u) - 1, 1e-6))
        lit = (1 - step(.72, 1.05, np.hypot((x - gx) / gw, (y - gy) / gh))) * (np.hypot((x - cx) / rx, (y - cy) / ry) < .985)
        return mix(self.read(x, y), self.read(px - u * far * qx, py + v * far * qy), lit)

    def light(self, x, y):
        """The highlight alone, x and y in its radii from its middle: its colour, and how much of it there is."""
        cx, cy, r = self.marks['light']
        c = self.read(cx + np.clip(x, -2, 2) * r, cy + np.clip(y, -2, 2) * r)
        return c, step(.3, .8, c.min(-1)) * (np.hypot(x, y) < 1.9)


class Eye:
    """One modelled eye. Its places are counted forward and down from the middle of the opening between the lids."""

    def __init__(self, model, frame, picture):
        self.frame, self.picture, self.marks = {k: np.array(v) for k, v in frame.items() if not isinstance(v, str)}, picture, picture.marks
        self.forward = 1 if frame['right'][0] > 0 else -1  # she faces +X
        self.ball = self.eyeball(model)
        w, edges = model.weld, {}
        for t in model.f[self.ball]:
            for a, b in ((0, 1), (1, 2), (2, 0)): edges.setdefault(tuple(sorted((w[t[a]], w[t[b]]))), []).append((t[a], t[b]))
        rim = [model.x[list(e[0])] for e in edges.values() if len(e) == 1]
        p = self.flat(np.concatenate([a + (b - a) * np.linspace(0, 1, 30)[:, None] for a, b in rim]))
        self.centre = (p.min(0) + p.max(0)) / 2
        p -= self.centre
        raw = around(np.arctan2(-p[:, 1], p[:, 0]), np.hypot(*p.T))[:360]
        bell = np.exp(-.5 * (np.minimum(np.arange(360), 360 - np.arange(360)) / 7) ** 2)  # rounds off the triangles' corners
        self.edge = np.real(np.fft.ifft(np.fft.fft(raw) * np.fft.fft(bell / bell.sum())))
        self.half = np.array([self.edge[0] + self.edge[180], self.edge[90] + self.edge[270]]) / 2
        self.edge = np.r_[self.edge, self.edge[:1]]
        aside = self.centre[0] + (self.edge[0] - self.edge[180]) / 2
        self.shown = dict(zip(('u', 'v', 'halfWidth', 'top', 'bottom'), (float(round(v, 4)) for v in (
            self.forward * aside, self.centre[1], self.half[0], self.edge[90], self.edge[270]))))
        q = model.x[np.unique(model.f[self.ball])]
        self.middle = np.linalg.lstsq(np.c_[2 * q, np.ones(len(q))], (q ** 2).sum(1), rcond=None)[0][:3]  # of the sphere through it

    def eyeball(self, model):
        """The eyeball's triangles: from the middle of the eye out to the hollow edge where the lids rise from it."""
        w, x, e = model.weld[model.f], model.x[model.f], self.frame
        face, middle, place = unit(np.cross(x[:, 1] - x[:, 0], x[:, 2] - x[:, 0])), x.mean(1), self.local(x)
        r = np.hypot(place[..., 0], place[..., 1]) / e['halfWidth']
        near = np.where((r.min(1) < 1.4) & (np.abs(place[..., 2]).max(1) < 1.5 * e['halfWidth']) & (face @ e['normal'] > -.2))[0]
        edges, beside = {}, {}
        for t in near:
            for a, b in ((0, 1), (1, 2), (2, 0)): edges.setdefault(tuple(sorted((w[t, a], w[t, b]))), []).append(t)
        for pair in edges.values():
            if len(pair) != 2: continue
            s, t = pair
            bend, hollow = np.degrees(np.arccos(np.clip(face[s] @ face[t], -1, 1))), (middle[t] - middle[s]) @ face[s] > 0
            if bend <= (12 if hollow else 28): beside.setdefault(s, []).append(t); beside.setdefault(t, []).append(s)
        todo = [t for t in near if r[t].max() < .35]
        got = set(todo)
        while todo:
            for t in beside.get(todo.pop(), []):
                if t not in got: got.add(t); todo.append(t)
        return np.array(sorted(got))

    def local(self, p): return np.stack([(p - self.frame['centre']) @ self.frame[k] for k in ('right', 'down', 'normal')], -1)
    def flat(self, p): return self.local(p)[..., :2] * [self.forward, 1]

    def polar(self, p):
        q = self.flat(p) - self.centre
        angle = np.arctan2(-q[..., 1], q[..., 0])
        return angle, np.hypot(q[..., 0], q[..., 1]) / np.interp(np.degrees(angle) % 360, np.arange(361), self.edge)

    def shares(self, p, of=None):
        """A place in the outline of the lids, or of the eyeball that shows (self.shown): 1 on it."""
        q, e = self.local(p), of or {**self.frame, 'u': 0, 'v': 0}
        u, v = q[..., 0] - e['u'], q[..., 1] - e['v']
        return u / e['halfWidth'], v / np.where(v < 0, e['top'], e['bottom'])

    def paint(self, p, ball):
        """The new colour at points of the skin, and how much of it there."""
        pic, (f, d, w, h), (cx, cy, rx, ry), (at, wide, thin) = self.picture, *(self.marks[k] for k in ('put', 'iris', 'lash'))
        angle, share = self.polar(p)
        q, m = (self.flat(p) - self.centre) / self.half, -1 if self.marks['turn'] else 1
        within = 1 - np.minimum(share, 1)
        pull = 1 + thin * np.exp(-.5 * (np.abs((np.degrees(angle) - at + 180) % 360 - 180) / wide) ** 2)
        # iris on iris in the middle, the lids' edge on the lids' edge at the rim
        ix, iy = cx - m * (q[:, 0] - f) / w * rx, cy + (q[:, 1] - d) / h * ry
        ex, ey = pic.spot(angle if m > 0 else np.pi - angle, 1 - within * (pull + (1 - pull) * step(0, .45, within)))
        t = step(.62, 1, share)
        eye = pic.eye(ix + (ex - ix) * t, iy + (ey - iy) * t)
        if m < 0:  # but the lash line as it is
            eye = mix(eye, pic.eye(*pic.spot(angle, np.minimum(share, 1))), step(.84, .93, share) * step(-.05, .25, np.sin(angle)))
        u, v = self.shares(p, self.shown)
        eye = mix(eye, *pic.light(-(u - GLINT[0]) / CORE, (v - GLINT[1]) / CORE))
        top, low = self.marks['lids']
        k = step(-.35, .35, -np.sin(angle))
        skin = 1 - step(top[0] + (low[0] - top[0]) * k, top[1] + (low[1] - top[1]) * k, share - 1)
        skin *= 1 - step(1.1, 1.5, np.abs(self.local(p)[:, 2]) / self.frame['halfWidth'])
        return np.where(ball[:, None], np.clip(eye, 0, 1), pic.read(*pic.spot(angle, np.maximum(share, 1.02)), pic.skin)), np.where(ball, 1, skin)

    def lean(self, p, normal, old, ball):
        """The way the skin is to face the light at points of it, how much of that there, and how wet it is."""
        e, (angle, share) = self.frame, self.polar(p)
        wet = (1 - step(.9, 1.05, np.hypot(*self.shares(p, self.shown)))) * step(.1, .4, normal @ e['normal'])
        # the eyeball is as round as it is, and by the lids both follow the mesh, so that nothing jumps at the edge between them
        way = unit(mix(normal, unit(p - self.middle), ball * (1 - step(.7, 1, share))))
        rise = np.degrees(np.arcsin(np.clip(way[:, 1], -1, 1)))
        fall = np.radians(rise - wet * np.logaddexp(0, (rise + LEAN) / 4) * 4)[:, None]  # what looks up is turned down to there
        flat = unit(way * [1, 0, 1] + .15 * unit(e['normal'] * [1, 0, 1]))
        new = np.cos(fall) * flat + np.sin(fall) * [0, 1, 0]
        near = 1 - step(1.3, 1.7, np.hypot(*self.shares(p)))
        return unit(mix(unit(mix(old, normal, .8)), new, np.where(ball, 1, wet))), np.where(ball, 1, near), wet


def corners(cells, fine, size):
    """The four texels the graphics card blends at each cell (their numbers) and their weights. fine: cells to a texel's side."""
    at = (cells + .5) / fine - .5
    i = np.floor(at).astype(int)
    fx, fy = (at - i).T
    ids = np.stack([(i[:, 1] + b) * size + i[:, 0] + a for a, b in ((0, 0), (1, 0), (0, 1), (1, 1))], 1)
    return ids, np.stack([(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy], 1)


def soften(cells, want, sigma):
    """A Gaussian mean of `want` over the cells beside each one."""
    n = int(np.ceil(sigma * 3.5))
    used = [np.unique(np.unique(c)[:, None] + np.arange(-n, n + 1)) for c in cells.T]  # the rows and columns with anything near them
    place = tuple(np.searchsorted(used[k], cells[:, k]) for k in (1, 0))
    dense, there = np.zeros((len(used[1]), len(used[0]), 3)), np.zeros((len(used[1]), len(used[0])))
    dense[place], there[place] = want, 1
    return blur(dense, there, sigma)[place]


def solve(cells, fine, size, want, cost, joints=0):
    """The texels that show `want` at the cells once the graphics card has blended them: their numbers, values, whether they show at
    all, and what the cells then show.

    Least squares by conjugate gradients, each texel held a little to the mean of what it is to show. cost: what it costs to be off at
    a cell, a 3 x 3 matrix each. The last `joints` cells are not to show anything themselves: they cost what the matrix makes of them.
    """
    ids, w = corners(cells, fine, size)
    ids, to = np.unique(ids, return_inverse=True)
    to, n, real = to.reshape(w.shape), len(ids), np.arange(len(cells)) < len(cells) - joints
    gather = lambda v, w=w: np.stack([np.bincount(to.ravel(), (w * v[:, c:c + 1]).ravel(), n) for c in range(3)], 1)
    show, price = lambda v: (v[to] * w[..., None]).sum(1), lambda v: np.einsum('cij,cj->ci', cost, v)
    seen = gather(np.repeat(real[:, None], 3, 1))
    mean, each = gather(want * real[:, None]) / np.maximum(seen, 1e-9), np.einsum('cii->ci', cost)
    hold = .03 * np.maximum(gather(each), 1e-6)
    blend, scale, v = lambda v: gather(price(show(v))) + hold * v, gather(each, w * w) + hold, mean.copy()
    left = gather(price(want)) + hold * mean - blend(v)
    d = left / scale
    rz = (left * d).sum()
    for _ in range(90):
        if rz < 1e-10: break
        moved = blend(d)
        a = rz / (d * moved).sum()
        v, left = v + a * d, left - a * moved
        z = left / scale
        d, rz = z + (left * z).sum() / rz * d, (left * z).sum()
    return ids, v, seen[:, 0] > .05, show(v)


def within(cells, fine, size, want, ids, texels):
    """No texel brighter or darker than what is to be seen round it, so that no halo rises along an edge."""
    i, w = corners(cells, fine, size)
    near, to = w > .05, np.searchsorted(ids, i)
    for c in range(3):
        least, most = np.full(len(ids), np.inf), np.full(len(ids), -np.inf)
        np.minimum.at(least, to[near], np.repeat(want[:, c:c + 1], 4, 1)[near])
        np.maximum.at(most, to[near], np.repeat(want[:, c:c + 1], 4, 1)[near])
        texels[:, c] = np.where(least <= most, np.clip(texels[:, c], least, most), texels[:, c])
    return texels


def halve(picture):
    """A relief picture at half its size, as skin-ktx2.py makes it for the game."""
    n = picture.shape[0] // 2
    return unit(np.stack([np.asarray(Image.fromarray(picture[..., k].astype(np.float32)).resize((n, n), Image.LANCZOS)) for k in range(3)], 2))


def double(half, picture, new):
    """`picture`, twice the size of `half`, redone where `new` says so that halve() gives `half` there."""
    twice = lambda a: a.repeat(2, 0).repeat(2, 1)
    smooth = np.stack([np.asarray(Image.fromarray(half[..., k].astype(np.float32)).resize(picture.shape[:2], Image.BILINEAR)) for k in range(3)], 2)
    out = np.where(new[..., None], smooth, picture)
    for _ in range(8): out = unit(out + twice(half - halve(out)) * new[..., None])
    return out


def pad(texels, done, free, rings=4):
    """The empty texels beside the islands follow their new neighbours, or the old ones would creep in from afar."""
    for _ in range(rings):
        total, count = np.zeros_like(texels), np.zeros(done.shape)
        for y in (-1, 0, 1):
            for x in (-1, 0, 1):
                total += np.roll(texels * done[..., None], (y, x), (0, 1))
                count += np.roll(done, (y, x), (0, 1))
        ring = (count > 0) & free & ~done
        texels[ring] = total[ring] / count[ring][:, None]
        done = done | ring
    return done


def colours(eye, cells, p, ball, old, size):
    """The colour texels that show the new eye: numbers, values, whether they show, and how far off the wanted eye they are."""
    want, share = eye.paint(p, ball)
    on = share > 0
    cells, want = cells[on], soften(cells[on], mix(old, want, share)[on], SOFTEN * FINE)
    ids, texels, shown, got = solve(cells, FINE, size, want, (1 / (.06 + want))[..., None] * np.eye(3))  # weighed as the eye sees light and dark
    return ids, within(cells, FINE, size, want, ids, texels), shown, np.abs(got - want).mean()


def reliefs(model, eye, near, cells, t, p, normal, ball, old, size):
    """The relief texels, half as many each way as the colour's, that make the skin face the light as Eye.lean says."""
    fine, square = 2 * FINE, lambda m: np.einsum('cji,cjk->cik', m, m)
    ways = model.tangents(t, normal)
    aim, share, wet = eye.lean(p, normal, unit(np.einsum('cij,cj->ci', ways, old)), ball)
    on = (np.abs(np.linalg.det(ways)) > 1e-3 * model.depth ** 2) & (share > 0)
    cells, ways, old, aim, share, wet = (v[on] for v in (cells, ways, old, aim, share, wet))
    want = np.linalg.solve(ways, aim[..., None])[..., 0]
    want[:, 2] = np.maximum(want[:, 2], .05)
    want, cost = mix(unit(old), unit(want), share), square(ways)
    # each triangle reads the picture in its own way, so a slanted texel breaks the light along its edges: that costs too
    spots, (s0, s1), (a, b), between, long = model.joints(near, size * fine)
    p, normal = (v[a] * (1 - between) + v[b] * between for v in (model.x, model.n))
    normal = unit(normal)
    weight = SMOOTH * fine * long * eye.lean(p, normal, normal, np.isin(s0, eye.ball) & np.isin(s1, eye.ball))[1]
    jump = model.tangents(s0, normal) - model.tangents(s1, normal)
    # a texel serves more triangles than it can please, so it is done three times: eyeball that still looked up, and would shine in the
    # sun, costs more the next time, and so does what turned aside instead, and would mirror the sky
    up, angle = unit([0, 1, 0] - aim * aim[:, 1:2]), lambda v: np.degrees(np.arcsin(np.clip(v, -1, 1)))
    aside, off = np.cross(aim, up), np.zeros((2, len(aim)))
    lines = [np.einsum('cji,cj->ci', ways, line) for line in (up, aside)]
    for _ in range(3):
        dear = sum((AGAIN * wet * o)[:, None, None] * line[:, :, None] * line[:, None] for o, line in zip(off, lines))
        ids, texels, shown, got = solve(np.concatenate([cells, spots]), fine, size, np.concatenate([want, np.zeros((len(spots), 3))]),
                                        np.concatenate([cost + dear, square(jump) * weight[:, None, None]]), len(spots))
        way = unit(np.einsum('cij,cj->ci', ways, got[:len(ways)]))
        off = np.maximum(off, [step(-12, 8, angle(way[:, 1])), step(10, 30, angle(np.abs((way * aside).sum(1))))])
    return ids, texels, shown, np.abs(got[:len(want)] - want).mean()


def main(master, concept, folder, name=None):
    name = name or os.path.basename(master)[:-4]
    model, picture = Model(master), Picture(concept, EYES[name])
    size = model.colour.shape[0]
    assert model.colour.shape == model.relief.shape == (size, size, 3)
    # the relief is solved at half the size, which is what the game gets
    relief = unit(model.relief / 255. * 2 - 1)
    was = {'colour': linear(model.colour / 255.), 'normal': halve(relief)}
    now, new, whose = {k: v.copy() for k, v in was.items()}, {k: np.zeros(v.shape[:2], bool) for k, v in was.items()}, {}
    for k, v in was.items():  # the triangle each texel lies in
        cells, t, _ = model.points(range(len(model.f)), len(v))
        whose[k] = -np.ones(v.shape[:2], int)
        whose[k][cells[:, 1], cells[:, 0]] = t
    beside, face = np.zeros(len(model.f), bool), []  # the triangles near an eye, and what the game is to know of each eye
    for k, frame in enumerate(model.eyes):
        eye, off = Eye(model, frame, picture), {}
        near = np.where(np.linalg.norm(model.x[model.f].mean(1) - eye.frame['centre'], axis=1) < 2.6 * eye.frame['halfWidth'])[0]
        beside[near] = True
        cells, t, place = model.points(near, size * FINE)
        p, normal = ((v[model.f[t]] * place[..., None]).sum(1) for v in (model.x, model.n))
        normal, ball = unit(normal), np.isin(t, eye.ball)
        for role, texels in was.items():
            n, texels = len(texels), texels.reshape(-1, 3)
            ids, w = corners(cells, FINE * size // n, n)
            old = (texels[ids] * w[..., None]).sum(1)
            ids, v, shown, off[role] = (colours(eye, cells, p, ball, old, n) if role == 'colour' else
                                        reliefs(model, eye, near, cells, t, p, normal, ball, old, n))
            others = (whose[role] >= 0) & ~np.isin(whose[role], near)
            keep = shown & ~others.flat[ids] & (np.abs(v - texels[ids]).max(1) > (1e-4 if role == 'colour' else 1e-3))
            now[role].reshape(-1, 3)[ids[keep]], new[role].reshape(-1)[ids[keep]] = v[keep], True
        u, v = eye.shares(p)
        ring = ~ball & (np.abs(np.hypot(u, v) - 1.12) < .18) & (normal @ eye.frame['normal'] > .25)  # there the shut lids fade into the skin
        ids, w = corners(cells, FINE, size)
        skin = (now['colour'].reshape(-1, 3)[ids] * w[..., None]).sum(1)
        tone = lambda s: '#' + ''.join(f'{round(255 * c):02x}' for c in srgb(np.median(skin[ring & s], 0)))
        face.append({'lid': tone(v < -.5), 'under': tone(v > .5), 'ball': eye.shown})
        print(f"{name}, eye {k + 1}: {np.isin(whose['colour'], eye.ball).sum()} texels on the eyeball, "
              f"off by {off['colour']:.3f} (colour) and {off['normal']:.3f} (relief)")
    for role, texels in now.items():
        done = pad(texels, new[role], whose[role] < 0)
        if role == 'colour': texels, picture = srgb(texels), model.colour.copy()
        else:  # one of the half's texels may hold a bit of other skin as well, which stays as it is
            done = done.repeat(2, 0).repeat(2, 1) & ((whose['colour'] < 0) | beside[whose['colour']])
            texels, picture = double(unit(texels), relief, done) * .5 + .5, model.relief.copy()
        picture[done] = np.uint8(np.clip(texels[done], 0, 1) * 255 + .5)
        Image.fromarray(picture).save(os.path.join(folder, f'{name}-{role}.png'))
        print(f'{name}-{role}.png: {done.sum()} of {done.size} texels are new')
    with open(os.path.join(folder, f'{name}-face.json'), 'w') as f: json.dump(face, f, indent=1)


def tell(notes, game, out):
    """Writes the eyes' `lid`, `under` and `ball` (main's <name>-face.json) into a game file's face.eyes; every other byte stays."""
    with open(notes) as f: notes = json.load(f)
    with open(game, 'rb') as f: data = f.read()
    n = struct.unpack('<I', data[12:16])[0]
    text = data[20:20 + n].decode().rstrip(' ')
    at = text.index('"eyes"', text.index('"face"'))
    for new in notes:
        at = text.index('{', at)
        end = json.JSONDecoder().raw_decode(text, at)[1]
        eye = re.sub(r',"ball":\{[^}]*\}', '', text[at:end])
        for key in ('lid', 'under'):
            eye, found = re.subn(f'("{key}": ?)"[^"]*"', rf'\g<1>"{new[key]}"', eye)
            assert found == 1, f'{game}: an eye without {key}'
        eye = eye[:-1] + ',"ball":' + json.dumps(new['ball'], separators=(',', ':')) + '}'
        text, at = text[:at] + eye + text[end:], at + len(eye)
    text = text.encode()
    text += b' ' * (-len(text) % 4)
    rest = data[20 + n:]
    with open(out, 'wb') as f: f.write(data[:8] + struct.pack('<II', 20 + len(text) + len(rest), len(text)) + data[16:20] + text + rest)
    print(f'{out}: {len(data):,} -> {20 + len(text) + len(rest):,} bytes')


if __name__ == '__main__':
    if len(sys.argv) != 4: sys.exit(__doc__)
    (tell if sys.argv[1].endswith('.json') else main)(*sys.argv[1:])

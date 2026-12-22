"""Carries a character's eyes from the owner's own picture of it onto its skin: into the colour picture, and calms the relief there.

  python -I remake/tools/eye-from-concept.py <master.glb> <concept.png> <out folder>

master.glb   the character with plain buffers and uncompressed pictures: git show 2ff6e812^:remake/assets/characters/<name>.glb
             (stegosaurus, Kambeðla, or spinosaurus, Uggeðla)
concept.png  the owner's picture the model was made from: stegosaurus-purple-tripo-v1.png or spinosaurus-turquoise-coral-tripo-v1.png

Writes <name>-colour.png and <name>-normal.png, the master's own pictures but for the eyes and the skin next to them;
remake/tools/skin-ktx2.py puts them into the game's file. Needs numpy and Pillow, takes about two minutes.

Tripo smeared the eyes, though the pictures it was given have clear ones. Every new pixel is read from those pictures (EYES says where
the eye lies in them): the lids' edge there is laid on the modelled lids' edge and the iris on the iris, the same for both eyes, so the
gaze is straight. The texels are then solved so that the graphics card's own blending between them shows the wanted eye, which gets the
most out of the 11 to 30 texels an eye is high.

The relief under the eyes was noise, which the game's wet gloss (actor.js, STORYBOOK_*) turned into smears, and into a pale crust on
the lids. Now the skin there shines as if it leaned a little down: the sun's broad glare passes above it and the game's round highlight
stands alone, with the picture's own highlight as its core.
"""
import io, json, os, struct, sys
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
        'put': (.15, .06, .74, .98), 'turn': True, 'lash': (20, 32, 1.1), 'lids': ((.25, .5), (.5, .8)), 'spot': (263.6, 241.2, 3.4)},
}
GLINT = (-.24, -.26)    # the game's highlight in the eye's frame (actor.js), and
CORE = .13              # how large the painted one under it is, in the same shares
SOFTEN = .45            # the wanted eye is blurred this many texels first: sharper than the texels can show turns into teeth
LEAN, DOME = 22, (12, 8)  # the relief: degrees down, and how much it still curves (across, up and down) to the lids' edge
WHITE = 0.              # how much of the eyeball's own roundness the white keeps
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

    def shares(self, p):
        """A place in the frame the game's gloss uses: 1 on its outline."""
        q, e = self.local(p), self.frame
        return q[..., 0] / e['halfWidth'], q[..., 1] / np.where(q[..., 1] < 0, e['top'], e['bottom'])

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
        u, v = self.shares(p)
        eye = mix(eye, *pic.light(-(u - GLINT[0]) / CORE, (v - GLINT[1]) / CORE))
        top, low = self.marks['lids']
        k = step(-.35, .35, -np.sin(angle))
        skin = 1 - step(top[0] + (low[0] - top[0]) * k, top[1] + (low[1] - top[1]) * k, share - 1)
        skin *= 1 - step(1.1, 1.5, np.abs(self.local(p)[:, 2]) / self.frame['halfWidth'])
        return np.where(ball[:, None], np.clip(eye, 0, 1), pic.read(*pic.spot(angle, np.maximum(share, 1.02)), pic.skin)), np.where(ball, 1, skin)

    def lean(self, p, normal, old, ball):
        """The way the skin is to face the light at points of it, and how much of that there."""
        e, (angle, share), (u, v) = self.frame, self.polar(p), self.shares(p)
        q = np.clip((self.flat(p) - self.centre) / self.half, -1.7, 1.7)
        ahead, front = unit(e['normal'] * [1, 0, 1]), unit(e['right'] * [self.forward, 0, self.forward])
        across, up = np.radians(DOME[0] * q[:, 0])[:, None], -np.radians(LEAN + DOME[1] * q[:, 1])[:, None]
        new = np.cos(up) * (np.cos(across) * ahead + np.sin(across) * front) + np.sin(up) * [0, 1, 0]
        f, d, w, h = self.marks['put']
        white = WHITE * ball * step(1, 1.3, np.hypot((q[:, 0] - f) / w, (q[:, 1] - d) / h)) * (1 - step(.8, .96, share))
        new = mix(new, unit(p - self.middle), white)
        out = np.hypot(u, v)
        dry = np.where(ball, 0, 1 - (1 - step(.95, 1.25, out)) * step(.1, .4, normal @ e['normal']))
        return unit(mix(new, unit(mix(old, normal, .8)), dry)), np.where(ball, 1, 1 - step(1.3, 1.7, out))


def corners(cells, size):
    """The four texels the graphics card blends at each cell (their numbers) and their weights."""
    at = (cells + .5) / FINE - .5
    i = np.floor(at).astype(int)
    fx, fy = (at - i).T
    ids = np.stack([(i[:, 1] + b) * size + i[:, 0] + a for a, b in ((0, 0), (1, 0), (0, 1), (1, 1))], 1)
    return ids, np.stack([(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy], 1)


def solve(cells, want, size, weigh=lambda c: np.ones(len(c))):
    """The texels (their numbers and values) that show `want` at the cells once the graphics card has blended them."""
    n = int(np.ceil(SOFTEN * FINE * 3.5))
    used = [np.unique(np.unique(c)[:, None] + np.arange(-n, n + 1)) for c in cells.T]  # the rows and columns with anything near them
    place = tuple(np.searchsorted(used[k], cells[:, k]) for k in (1, 0))
    dense, there = np.zeros((len(used[1]), len(used[0]), 3)), np.zeros((len(used[1]), len(used[0])))
    dense[place], there[place] = want, 1
    want = blur(dense, there, SOFTEN * FINE)[place]
    ids, w = corners(cells, size)
    ids, to = np.unique(ids, return_inverse=True)
    to, n = to.reshape(w.shape), len(ids)
    gather, out = lambda v: np.bincount(to.ravel(), v.ravel(), n), np.zeros((n, 3))
    for c in range(3):  # least squares by conjugate gradients, held a little to the mean of what each texel is to show
        k = weigh(want[:, c])[:, None]
        hold, mean = .03 * np.maximum(gather(w * k), 1e-6), gather(w * want[:, c:c + 1]) / np.maximum(gather(w), 1e-9)
        blend = lambda v: gather(w * k * (v[to] * w).sum(1, keepdims=True)) + hold * v
        scale, v = gather(w * w * k) + hold, mean.copy()
        r = gather(w * k * want[:, c:c + 1]) + hold * mean - blend(v)
        d = r / scale
        rz = r @ d
        for _ in range(60):
            if rz < 1e-12: break
            moved = blend(d)
            a = rz / max(d @ moved, 1e-20)
            v, r = v + a * d, r - a * moved
            z = r / scale
            d, rz = z + r @ z / rz * d, r @ z
        # no brighter and no darker than what is to be seen round the texel, so that no halo rises along an edge
        least, most, near, seen = np.full(n, np.inf), np.full(n, -np.inf), w > .05, np.repeat(want[:, c:c + 1], 4, 1)
        np.minimum.at(least, to[near], seen[near])
        np.maximum.at(most, to[near], seen[near])
        out[:, c] = np.where(np.isfinite(least), np.clip(v, least, most), mean)
    return ids, out, np.abs((out[to] * w[..., None]).sum(1) - want).mean()


def main(master, concept, folder, name=None):
    name = name or os.path.basename(master)[:-4]
    model, picture = Model(master), Picture(concept, EYES[name])
    size = model.colour.shape[0]
    assert model.colour.shape == model.relief.shape == (size, size, 3)
    was = {'colour': linear(model.colour.reshape(-1, 3) / 255.), 'normal': unit(model.relief.reshape(-1, 3) / 255. * 2 - 1)}
    now, new = {k: v.copy() for k, v in was.items()}, {k: np.zeros(size * size, bool) for k in was}
    whose = -np.ones(size * size, int)  # the triangle each texel lies in
    cells, owner, _ = model.points(range(len(model.f)), size)
    whose[cells[:, 1] * size + cells[:, 0]] = owner
    for k, frame in enumerate(model.eyes):
        eye = Eye(model, frame, picture)
        near = np.where(np.linalg.norm(model.x[model.f].mean(1) - eye.frame['centre'], axis=1) < 2.6 * eye.frame['halfWidth'])[0]
        others = (whose >= 0) & ~np.isin(whose, near)
        cells, t, place = model.points(near, size * FINE)
        p, normal = ((v[model.f[t]] * place[..., None]).sum(1) for v in (model.x, model.n))
        normal, ball, (ids, w) = unit(normal), np.isin(t, eye.ball), corners(cells, size)
        old = {k: (v[ids] * w[..., None]).sum(1) for k, v in was.items()}
        ways = model.tangents(t, normal)
        firm = np.abs(np.linalg.det(ways)) > 1e-3 * model.depth ** 2

        def put(role, want, share, on, weigh, least):
            ids, texels, off = solve(cells[on], mix(old[role], want, share)[on], size, *weigh)
            keep = ~others[ids] & (np.abs(texels - was[role][ids]).max(1) > least)
            now[role][ids[keep]], new[role][ids[keep]] = texels[keep], True
            return off
        want, share = eye.paint(p, ball)
        off = put('colour', want, share, share > 0, [lambda c: 1 / (.06 + c)], 1e-4)  # weighed as the eye sees light and dark
        want, share = eye.lean(p, normal, unit((ways * old['normal'][:, None]).sum(2)), ball)
        want[firm] = np.linalg.solve(ways[firm], want[firm][..., None])[..., 0]
        want[:, 2] = np.maximum(want[:, 2], .05)
        bent = put('normal', unit(want), share, firm & (share > 0), [], 1e-3)
        print(f'{name}, eye {k + 1}: {np.isin(whose, eye.ball).sum()} texels on the eyeball, off by {off:.3f} (colour) and {bent:.3f} (relief)')
    now['normal'] = unit(now['normal'])
    for role, texels in now.items():
        done = new[role].reshape(size, size)
        free, texels = (whose < 0).reshape(size, size) & ~done, texels.reshape(size, size, 3)
        for _ in range(4):  # the empty texels beside the islands follow their neighbours, or the old ones would creep in from afar
            total, count = np.zeros((size, size, 3)), np.zeros((size, size))
            for y in (-1, 0, 1):
                for x in (-1, 0, 1):
                    total += np.roll(texels * done[..., None], (y, x), (0, 1))
                    count += np.roll(done, (y, x), (0, 1))
            ring = (count > 0) & free & ~done
            texels[ring] = total[ring] / count[ring][:, None]
            done = done | ring
        picture = (model.colour if role == 'colour' else model.relief).copy()
        picture[done] = np.uint8(np.clip(srgb(texels[done]) if role == 'colour' else texels[done] * .5 + .5, 0, 1) * 255 + .5)
        Image.fromarray(picture).save(os.path.join(folder, f'{name}-{role}.png'))
        print(f'{name}-{role}.png: {done.sum()} of {size * size} texels are new')


if __name__ == '__main__':
    if len(sys.argv) != 4: sys.exit(__doc__)
    main(*sys.argv[1:])

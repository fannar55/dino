"""Makes the leaves painted on the forest's crowns and bushes: remake/world/forest/leaf-picture.js.

Thirteen leaves are cut out of the original linden and oak (their paint and their relief) and laid over one another like shingles on a
tile that wraps, the leaves above shading the ones below. Nothing is drawn: each is a straight-on picture of a modelled leaf.

1. The pictures of the originals, five views, a minute or two (<originals>/lind/worked.blend and eik/worked.blend, only read):
     "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup --python-exit-code 1
       --python remake/tools/leaf-picture.py -- <originals> <work folder> [view ...]
2. The module (numpy; about a minute):
     python -X utf8 -I remake/tools/leaf-picture.py <work folder>
"""
import math
import os
import sys

import numpy as np

SIZE, FINE = 128, 512  # the tile's texels a side, and what it is laid at
SIDE, TURN = 4.4, 27  # metres of a crown the tile covers, and the degrees it lies turned there
LAID = 4.0  # the metres a side that the leaves' lengths below are counted in
MEAN = 0.9254  # the mean tone, that of the pattern this one replaced: the forest is as bright as it was
LIGHT, SHADE = 1.7, 0.4  # the lightest paint against the darkest, and what is left of the light in the deepest shade
TILT = 0.36  # how fast a leaf rises over the ones below, from its base to its tip
PIXELS = 1600
LUMA = np.array([0.2126, 0.7152, 0.0722])

# A leaf: its view (tree, azimuth and elevation in degrees); its base and tip in that picture; its place on the tile (0 to 1); its turn
# from straight down in degrees, its length in metres, whether it is mirrored, how much it is lifted; its share of the shade it throws
# (some lie close, some stand out); its own tone (-1 to 1); and its outline, in hundredths of its length from its middle, tip down.
LEAVES = [
    ('lind-90-20', (960, 850), (917, 998), (0.656, 0.687), -3, 1.52, 0, -0.008, 0.15, 0.50,
     '-1,48 -11,44 -18,37 -26,30 -33,23 -40,15 -46,7 -52,-2 -58,-10 -59,-19 -52,-27 -45,-34 -37,-41 -28,-46 -18,-50 -8,-52 2,-53 12,-52 22,-48 31,-43 39,-38 44,-29 44,-19 42,-8 39,1 33,10 26,17 19,25 12,33 6,42'),
    ('lind-270-20', (455, 682), (416, 858), (0.290, 0.152), 14, 2.30, 0, -0.063, 0.40, 1.00,
     '-1,50 -9,47 -17,41 -23,35 -29,29 -34,21 -38,13 -40,4 -41,-5 -39,-13 -36,-22 -29,-28 -23,-35 -17,-41 -10,-46 -3,-50 2,-42 6,-34 12,-28 19,-23 26,-17 35,-14 37,-7 36,2 33,11 29,19 24,26 19,34 13,40 7,47'),
    ('lind-90-20', (350, 1000), (336, 1119), (0.121, 0.695), -4, 1.59, 0, 0.065, 1.07, -0.67,
     '0,49 -11,46 -20,40 -29,32 -38,25 -46,17 -53,8 -59,-2 -62,-13 -57,-23 -49,-30 -39,-37 -29,-40 -17,-39 -6,-42 5,-45 16,-48 27,-48 39,-47 50,-45 59,-40 61,-29 60,-17 56,-6 50,3 42,11 34,19 26,27 18,36 10,44'),
    ('lind-90-20', (1150, 762), (1190, 934), (0.776, 0.143), -29, 2.35, 1, 0.025, 0.82, 0.83,
     '0,47 -9,46 -18,42 -26,35 -32,28 -39,21 -43,12 -47,3 -50,-7 -42,-12 -35,-19 -29,-26 -24,-35 -18,-43 -10,-45 0,-44 10,-46 20,-46 29,-43 35,-36 41,-28 45,-19 48,-10 47,0 44,9 39,18 33,25 25,31 17,38 9,44'),
    ('lind-90-20', (690, 590), (667, 785), (0.370, 0.830), 38, 2.32, 1, -0.068, 0.48, -1.00,
     '0,49 -9,45 -14,37 -20,29 -25,20 -30,12 -33,2 -33,-7 -31,-17 -27,-26 -21,-34 -15,-42 -6,-46 0,-41 6,-33 15,-29 24,-30 34,-32 44,-33 52,-27 56,-19 61,-10 59,0 55,9 49,17 42,24 35,30 27,36 18,41 10,46'),
    ('lind-270-20', (830, 425), (882, 580), (0.509, 0.302), 31, 1.38, 0, 0.036, 1.15, -0.83,
     '0,49 -8,45 -15,38 -21,30 -27,22 -32,13 -38,5 -44,-3 -47,-12 -50,-22 -49,-32 -42,-38 -34,-44 -26,-50 -17,-54 -7,-52 1,-46 9,-40 17,-35 25,-29 34,-24 40,-16 44,-7 46,3 43,12 38,20 31,27 23,33 15,39 10,47'),
    ('lind-270-20', (890, 828), (920, 1058), (0.083, 0.971), -29, 1.37, 0, -0.010, 0.90, -0.33,
     '0,49 -8,44 -16,38 -24,33 -33,29 -39,21 -45,13 -49,4 -50,-6 -50,-16 -47,-25 -40,-32 -34,-40 -26,-45 -16,-47 -7,-50 3,-49 12,-47 22,-44 30,-39 35,-30 39,-21 42,-12 42,-2 40,7 35,16 29,24 22,31 16,38 9,46'),
    ('eik-225-20', (848, 478), (828, 676), (0.825, 0.876), 7, 2.27, 0, -0.025, 0.73, 0.17,
     '0,48 -9,46 -17,41 -25,36 -31,30 -35,22 -37,13 -32,5 -30,-4 -25,-12 -18,-19 -13,-26 -8,-34 -3,-42 2,-49 10,-49 19,-44 25,-38 32,-31 38,-24 45,-19 45,-10 45,-1 45,8 45,17 37,22 32,30 24,35 17,40 8,44'),
    ('eik-0-20', (580, 690), (625, 946), (0.014, 0.237), 20, 1.67, 1, -0.024, 0.98, 0.00,
     '2,49 -6,47 -13,42 -21,37 -28,33 -34,27 -39,20 -40,12 -40,3 -38,-5 -35,-13 -29,-19 -22,-24 -15,-30 -9,-35 -3,-41 6,-40 12,-35 17,-28 24,-22 31,-18 37,-11 38,-3 35,5 35,14 34,22 30,30 23,36 17,41 10,47'),
    ('lind-270-20', (510, 612), (553, 773), (0.554, 0.011), -4, 1.73, 0, 0.003, 0.57, 0.67,
     '0,49 -8,45 -15,41 -22,36 -26,29 -32,22 -36,15 -40,7 -42,-1 -42,-10 -40,-18 -37,-26 -33,-33 -27,-40 -21,-45 -13,-49 -5,-49 3,-46 10,-40 15,-34 20,-27 24,-19 26,-11 27,-3 26,6 23,14 19,21 13,27 8,34 4,41'),
    ('eik-90-20', (752, 520), (745, 782), (0.417, 0.570), -8, 2.23, 0, -0.025, 0.65, -0.17,
     '0,49 -10,46 -19,41 -26,34 -34,28 -43,21 -49,13 -50,3 -47,-7 -43,-17 -37,-26 -32,-34 -26,-43 -20,-51 -11,-57 -1,-60 9,-60 18,-57 27,-50 33,-43 40,-34 44,-25 45,-15 46,-4 40,4 38,14 32,23 25,31 18,38 10,45'),
    ('lind-90-20', (850, 585), (912, 741), (0.198, 0.421), -13, 2.44, 1, -0.035, 0.32, -0.50,
     '1,49 -7,44 -15,38 -21,31 -26,24 -32,16 -38,9 -43,1 -45,-8 -43,-17 -39,-26 -35,-34 -31,-43 -24,-49 -16,-52 -6,-51 3,-49 12,-46 20,-41 27,-35 32,-27 36,-18 39,-9 40,0 39,9 36,18 31,26 23,32 17,39 9,44'),
    ('lind-90-20', (1310, 905), (1345, 1056), (0.887, 0.493), 15, 2.03, 1, -0.059, 0.23, 0.33,
     '3,49 -6,46 -15,40 -23,34 -30,27 -38,21 -44,13 -49,4 -48,-6 -47,-16 -43,-24 -33,-25 -24,-29 -18,-38 -12,-46 -3,-45 7,-45 17,-48 26,-44 33,-37 39,-29 43,-19 45,-9 47,0 47,11 43,20 37,28 30,35 21,41 13,46'),]


def capture(originals, work, views):
    """In Blender: each view's colour and depth, as numbers, from an orthographic camera one tree height wide."""
    import bpy
    import OpenImageIO as oiio
    from mathutils import Vector
    os.makedirs(work, exist_ok=True)
    opened = None
    for view in views:
        tree, azimuth, elevation = view.split('-')
        if tree != opened:
            bpy.ops.wm.open_mainfile(filepath=os.path.join(originals, tree, 'worked.blend'))
            opened, source = tree, bpy.data.objects[f'{tree}-source']
            for thing in list(bpy.data.objects):
                if thing is not source:
                    bpy.data.objects.remove(thing, do_unlink=True)
            source.hide_viewport = source.hide_render = False
            scene = bpy.context.scene
            scene.render.engine, scene.cycles.device, scene.cycles.samples = 'CYCLES', 'CPU', 4
            scene.cycles.use_adaptive_sampling = scene.cycles.use_denoising = False
            scene.cycles.pixel_filter_type, scene.cycles.max_bounces = 'BOX', 0
            scene.render.threads_mode, scene.render.threads = 'FIXED', 5
            scene.render.resolution_x = scene.render.resolution_y = PIXELS
            scene.render.resolution_percentage, scene.render.film_transparent = 100, True
            scene.view_layers[0].use_pass_diffuse_color = scene.view_layers[0].use_pass_position = True
            scene.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'
            scene.render.image_settings.file_format, scene.render.image_settings.color_depth = 'OPEN_EXR_MULTILAYER', '32'
            points = np.empty(len(source.data.vertices) * 3, np.float32)
            source.data.vertices.foreach_get('co', points)
            crown = points.reshape(-1, 3)
            crown = crown[crown[:, 2] > 0.5]
            middle = Vector(((crown.min(0) + crown.max(0)) / 2).tolist())
            lens = bpy.data.cameras.new('leaf-picture')
            lens.type, lens.ortho_scale, lens.clip_end = 'ORTHO', 1.02, 20
            scene.camera = bpy.data.objects.new('leaf-picture', lens)
            scene.collection.objects.link(scene.camera)
        a, e = math.radians(int(azimuth)), math.radians(int(elevation))
        toward = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
        scene.camera.location = middle + toward * 4
        scene.camera.rotation_euler = (-toward).to_track_quat('-Z', 'Y').to_euler()
        file = os.path.join(work, 'view.exr')
        scene.render.filepath = file
        bpy.ops.render.render(write_still=True)
        picture, channels, part = oiio.ImageInput.open(file), {}, 0
        while picture.seek_subimage(part, 0):  # Blender writes a part for each pass
            spec = picture.spec()
            pixels = np.asarray(picture.read_image(part, 0, 0, spec.nchannels, oiio.FLOAT)).reshape(spec.height, spec.width, -1)
            channels.update({name.split('.', 1)[-1]: pixels[..., i] for i, name in enumerate(spec.channelnames)})
            part += 1
        picture.close()
        os.remove(file)
        colour, position = (np.stack([channels[f'{layer}.{c}'] for c in axes], -1) for layer, axes in (('Diffuse Color', 'RGB'), ('Position', 'XYZ')))
        np.savez_compressed(os.path.join(work, f'{view}.npz'), colour=colour, depth=(position - np.array(middle)) @ np.array(toward))
        print(f'{view} taken', flush=True)


def at(image, x, y):
    """The image read between its pixels."""
    h, w = image.shape[:2]
    x, y = np.clip(x, 0, w - 1.001), np.clip(y, 0, h - 1.001)
    i, j = x.astype(int), y.astype(int)
    u, v = x - i, y - j
    return (image[j, i] * (1 - u) + image[j, i + 1] * u) * (1 - v) + (image[j + 1, i] * (1 - u) + image[j + 1, i + 1] * u) * v


def blur(image, sigma):
    """A blur that wraps, as the tile does."""
    f = np.fft.fftfreq(len(image))
    return np.real(np.fft.ifft2(np.fft.fft2(image) * np.exp(-2 * (np.pi * sigma) ** 2 * (f[:, None] ** 2 + f[None] ** 2))))


def inside(outline, x, y):
    """How far each place lies inside a closed line: 0 out, 1 in, and between the two over a hundredth of the leaf's length."""
    a, b = outline, np.roll(outline, -1, 0)
    crossings, near = np.zeros(x.shape, int), np.full(x.shape, 9.0)
    for (ax, ay), (bx, by) in zip(a, b):
        if ay != by:
            crossings += ((ay > y) != (by > y)) & (x < (bx - ax) * (y - ay) / (by - ay) + ax)
        along = np.clip(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 + 1e-12), 0, 1)
        near = np.minimum(near, np.hypot(x - ax - along * (bx - ax), y - ay - along * (by - ay)))
    return np.clip(0.5 + np.where(crossings % 2 == 1, near, -near) / 0.01, 0, 1)


def cut(work, view, base, tip, outline):
    """A leaf 256 pixels to its length and half as much round it, tip down: its light (1 the middle of it) and height (0 to 1)."""
    picture = np.load(os.path.join(work, f'{view}.npz'))
    base, tip = np.array(base, float), np.array(tip, float)
    down, middle = tip - base, (base + tip) / 2
    across = np.array([down[1], -down[0]])
    x, y = np.meshgrid(*[(np.arange(384) + 0.5) / 256 - 0.75] * 2)
    px, py = (middle[i] + x * across[i] + y * down[i] for i in (0, 1))
    leaf = inside(outline, x, y) > 0.5
    light = at(picture['colour'].astype(float) @ LUMA, px, py)
    height = at(picture['depth'].astype(float), px, py)
    lie = np.stack([x, y, np.ones(x.shape)], -1)
    height = height - lie @ np.linalg.lstsq(lie[leaf], height[leaf], rcond=None)[0]  # its relief, however it leans on the tree
    low, high = np.percentile(height[leaf], [2, 98])
    # what is under and beside a leaf stays out of it: past its line it goes on as it was there
    for _ in range(12):
        ring = sum(np.roll(leaf, s, a) for s, a in ((1, 0), (-1, 0), (1, 1), (-1, 1))) * ~leaf
        for image in (light, height):
            spread = sum(np.roll(np.where(leaf, image, 0), s, a) for s, a in ((1, 0), (-1, 0), (1, 1), (-1, 1)))
            image[ring > 0] = spread[ring > 0] / ring[ring > 0]
        leaf = leaf | (ring > 0)
    return light, np.clip((height - low) / (high - low), -0.2, 1.2), np.percentile(light[inside(outline, x, y) > 0.5], 60)


def lay(work):
    """The leaves on the tile, row 0 at the bottom: which leaf is on top, how high, its light, its relief, and the way along it."""
    turn = math.radians(TURN)
    top, own = np.full((FINE, FINE), -9.0), np.full((FINE, FINE), -1)
    light, relief, along = np.zeros((FINE, FINE)), np.zeros((FINE, FINE)), np.zeros((FINE, FINE))
    for i, (view, base, tip, place, lean, long, mirrored, lift, _, _, line) in enumerate(LEAVES):
        outline = np.array([[int(n) / 100 for n in point.split(',')] for point in line.split()])
        paint, bumps, middle = cut(work, view, base, tip, outline)
        reach = math.ceil(1.1 * long / LAID * FINE)
        row, column = (int(p * FINE) for p in (place[1], place[0]))
        j, k = np.meshgrid(np.arange(row - reach, row + reach), np.arange(column - reach, column + reach), indexing='ij')
        du, dv = ((k + 0.5) / FINE - place[0]) * LAID, ((j + 0.5) / FINE - place[1]) * LAID
        right, up = du * math.cos(turn) - dv * math.sin(turn), du * math.sin(turn) + dv * math.cos(turn)  # on the crown, in metres
        a = math.radians(lean)
        x, y = (right * math.cos(a) + up * math.sin(a)) / long, (right * math.sin(a) - up * math.cos(a)) / long
        x = -x if mirrored else x
        near = (np.abs(x) < 0.74) & (np.abs(y) < 0.74)
        j, k, x, y = j[near] % FINE, k[near] % FINE, x[near], y[near]
        fx, fy = (x + 0.75) * 256 - 0.5, (y + 0.75) * 256 - 0.5
        bump = at(bumps, fx, fy)
        high = TILT * y + 0.16 * bump + lift
        order = np.argsort(high)  # a leaf that reaches round the tile meets itself: the higher part wins
        order = order[(inside(outline, x[order], y[order]) > 0.5) & (high[order] > top[j[order], k[order]])]
        spot = j[order], k[order]
        top[spot], own[spot], relief[spot], along[spot] = high[order], i, bump[order], y[order] + 0.5
        light[spot] = at(paint, fx[order], fy[order]) / middle
    return top, own, light, relief, along


def tones(work):
    """The tile's tone: the paint, each leaf's rounding, its light tip and its own tone, under the shade of the leaves above."""
    top, own, light, relief, along = lay(work)
    turn, bare, leaf = math.radians(TURN), own < 0, FINE / LAID * np.mean([row[5] for row in LEAVES])  # leaf: pixels to a leaf's length
    ground = np.where(bare, np.percentile(top[~bare], 0.5), top)
    share, tint = (np.array([row[i] for row in LEAVES] + [last]) for i, last in ((8, 1), (9, 0)))
    # the shade: rays go up the crown, five ways, to the first higher leaf; the nearer its edge the deeper, and none beside a leaf
    shade, ways = np.zeros(own.shape), ((-50, 0.35), (-25, 0.75), (0, 1), (25, 0.75), (50, 0.35))
    for way, weight in ways:
        a, far, hit = turn + math.radians(way), 0.46 * (1 - 0.007 * abs(way)) * leaf, np.zeros(own.shape)
        for step in np.arange(1.5, far, 2.5):
            back = -round(math.cos(a) * step), -round(math.sin(a) * step)
            over = np.clip((np.roll(ground, back, (0, 1)) - ground - 0.02) / 0.05, 0, 1) * share[np.roll(own, back, (0, 1))]
            hit = np.maximum(hit, over * (1 - step / far) ** 0.9)
        shade += hit * weight / sum(w for _, w in ways)
    shade = np.clip(shade * 1.3, 0, 1)

    def soften(image, sigma):  # within each leaf
        out = np.zeros(own.shape)
        for i in np.unique(own):
            w = (own == i).astype(float)
            out += w * blur(image * w, sigma) / np.maximum(blur(w, sigma), 1e-3)
        return out

    light = soften(np.where(bare, 0.6, light), 0.02 * leaf)
    round_off = soften(np.where(bare, 0, relief), 0.05 * leaf)
    edge = np.any([np.roll(own, s, a) != own for s, a in ((1, 0), (-1, 0), (1, 1), (-1, 1))], 0)
    rise = [(np.roll(round_off, -1, a) - np.roll(round_off, 1, a)) / 2 * leaf for a in (0, 1)]
    lit = soften(np.clip(np.where(edge, 0, -(rise[0] * math.cos(turn) + rise[1] * math.sin(turn))), -2, 2), 0.015 * leaf)
    tip = np.clip((along - 0.35) / 0.65, 0, 1) ** 1.3
    paint = np.clip((1 + 0.8 * (light - 1) + 0.1 * lit + 0.12 * (tip - 0.35) + 0.07 * tint[own] - 0.6) / 0.75, 0, 1)
    small = FINE // SIZE
    paint, shade = (np.clip(blur(q, 0.3 * small).reshape(SIZE, small, SIZE, small).mean((1, 3)), 0, 1) for q in (paint, 1 - shade))
    return (1 + (LIGHT - 1) * paint) * (SHADE + (1 - SHADE) * shade)


def write(tone, file):
    """The module: the tones in 64 steps, a letter each."""
    low, high = np.percentile(tone, [0.2, 99.8])
    steps = np.clip(np.rint((tone - low) / (high - low) * 63), 0, 63).astype(int)
    scale = MEAN / (low + (high - low) * steps.mean() / 63)
    letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
    rows = '\n'.join(''.join(letters[s] for s in row) for row in steps)
    text = f'''// The leaves painted on crowns and bushes (materials.js: createLeafTexture): thirteen leaves cut out of the forest's original linden and
// oak and laid over one another like shingles on a tile that wraps, a tone a texel. Made by remake/tools/leaf-picture.py.
export const LEAF_PICTURE = {{
  size: {SIZE}, // texels a side
  side: {SIDE}, // metres of a crown a side covers
  turn: {TURN}, // degrees the tile lies turned on a crown, so that its repeats make no rows; its leaves hang straight down all the same
  tone: [{low * scale:.4f}, {high * scale:.4f}], // what the first and the last step multiply a crown's colour by: {MEAN} on average
  // a step a texel, A to Z, a to z, 0 to 9, + and / for 0 to 63; a row of the tile a line, the lowest first
  steps: `
{rows}
`,
}};
'''
    with open(file, 'w', encoding='utf8', newline='\n') as out:
        out.write(text)
    print(f'{file}: {len(text)} bytes, tones {low * scale:.3f} to {high * scale:.3f}')


if __name__ == '__main__':
    if '--' in sys.argv:
        originals, work, *views = sys.argv[sys.argv.index('--') + 1:]
        capture(originals, work, views or sorted({row[0] for row in LEAVES}, reverse=True))
    else:
        write(tones(sys.argv[1]), os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'world', 'forest', 'leaf-picture.js'))

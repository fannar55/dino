import * as THREE from 'three';
import { Handle } from '../../engine/handle.js';
import { createWaterMaterial, RIPPLE_SLOTS, ringsUntil } from './water.js';
import { glints, run, sparkleBurst, needEffects } from './sparkles.js';
import { FEN } from '../forest/config.js';
import { runSync } from '../forest/slices.js';

// Þórseðla's ten footprints in the mud of the trail (chapter 2, scene 2: the child counts them, one to ten). Each is her hind foot
// pressed into dark, wet mud, as a sauropod's pes print is: one rounded impression, broad at the front and narrower at the heel,
// with three short claw marks fused to its front edge toward the outside, angled outward (PES), 1.0 m long and 0.7 m wide, her
// left foot's the mirror of her right's. Its mud is pushed up round it into a lip 6 to 8 cm high, a light crest along it, dark down
// the inner wall, a wet band outside it, and goes on down under the ground 30 cm out in the path's own colour (so it never floats
// on the path, whatever the ground does); and just ahead of it lies the crescent of her front foot, shallower, as real sauropod
// trackways have. Those are a real 22 m sauropod's measures: `size` draws the whole print that many times larger, its pool, lip,
// front foot, water, tap radius and glimmer alike (chapter 2 draws them 1.6 times, so that beside Mosi they read as the giant's
// Mosi says they are: at real size they were no bigger than his own feet). Water stands in the hind print 2 cm below the lowest
// of its lip, flat however the trail slopes,
// drawn with the Fen's own water material (water.js, its print variant): clear enough that the dark mud floor shows through it
// looking down, the sky by a fresnel looking along it, its shore drawn per pixel from the print's shape. All ten are two meshes,
// two draw calls: the mud and the water.
//
//   const prints = createMudPrints(world, { prints: layout.prints, heightAt, size });   // [{ position: [x, z], heading, foot }]
//   for (const t of prints.targets) s.target(t.name, t);  // print1 .. print10: { name, point, radius: 0.6 times the size }
//   prints.glimmer(0);       // the next to count glimmers: its water swells with light, glints rise off its rim, a soft ring
//   prints.splash(4);        // a tap: a ring in its water and a splash of drops; returns a Handle
//   prints.count(4);         // the number: a big cream digit (here 5) with a dark edge rises out of the water for 1.6 s
//   prints.done(4);          // counted: its water goes still and warm gold
//
// Chapter 6 draws Grameðla's prints with the same code (`shape: 'theropod'`): three toes and a heel pad as a real Tyrannosaurus
// track's (0.8 m long at size 1, the middle toe the longest, the outer two spread about 35 degrees off it), no front crescent. Each
// print may carry its own `water`: 'pool' (as before, the default), 'none' (dry: no water mesh for it, and none at all when no print
// has water; its splash and its glimmer make no drops and no rings) or 'rippling' (rings run out over its water every TREMBLE.every s, as from steps far off). `colours` sets the mud's
// own over MUD's (a pale mountain mud for hers). The sauropod print is drawn exactly as before (tests/fen.test.mjs holds a hash of it).
//
//   createMudPrints(world, { prints, heightAt, size, seed, shape = 'sauropod' | 'theropod', colours })   prints: [{ ..., water }]
//   printOutline(shape) -> (u, w) => d   the print's outline as a distance in its own frame (negative inside); printsKeepOut
//
// The digits are built in code as rounded strokes (Nunito's black weight, the game's face: round ends, an even, heavy stroke),
// each a tube with an inverted hull for its edge, so the number reads against mud, reed, mist or sky; it turns to face the
// camera as it rises. Everything runs on the game clock (world.effects and world.clock.time), so a capture lands on the same
// frame. heightAt is the place's ground (the trail's lift and all).
//
// The shape below is a real-size print's, in metres in its own frame: the mud's grid and the water's shore are worked out there,
// and only the step out into the world (toWorld) and the heights of the mud pushed up round it are times `size`, so a larger print
// is the same print drawn larger, with as many triangles. The water's clearances (1.5 cm over the ground, 2 cm under the rim) stay
// as they are: they only keep surfaces apart.

const WATER_UP = 0.015; // m the water stands over the highest ground inside the print
const RIM_UP = 0.02; // m the lowest of the rim's crest stands over the water (it rises higher where the ground falls away)
const CREST_UP = 0.06; // m the crest stands over the ground at least: the mud the foot pushed up round it
const FLOOR_UP = 0.008; // m the floor of the print lies over the ground (under the water)
const WALL = 0.07; // m inside the edge over which the inner wall rises from the floor to the water line
const CREST = 0.05; // m outside the edge where the rim is highest
const SKIRT = 0.3; // m outside the edge where the mud has gone under the ground
const SINK = 0.025; // and how far under it goes there
const CELL = 0.065; // m: the grid each print's mud is drawn on (its water's shore is drawn per pixel, in the shader)
const WATER_FADE = 0.025; // m over which the water fades out at its edge
// The front foot's print (the manus) just ahead of each hind print, as in real sauropod trackways: a crescent, convex forward,
// shallower, with no water in it. Two ellipses in the print's frame ([x, z, rx, rz], metres): the crescent is the outer less the inner.
const MANUS = { outer: [0.84, 0, 0.16, 0.26], inner: [0.73, 0, 0.12, 0.2], floor: 0.012, edge: 0.03, crest: 0.045, wall: 0.04, skirt: 0.22 };
// dark wet mud on the floor and the inner wall (FEN.mud, darker); a lighter crest along the pushed-up lip where it catches the light;
// outside it a band of wet mud darker than the path, and out over the skirt the trail's own path as it renders in the sun (FEN.path
// through the ground's shading), so where the mud goes under the ground it is the path
const MUD = { floor: '#2e241b', wall: '#3b2e22', lip: '#86683f', band: '#5c4328', outer: '#735426' };
const BAND = 0.08; // m outside the crest where the wet band is darkest
const BED = '#1c1510'; // the water's own colour over its floor: the mud's, darker under the water
const DIGIT = {
  height: 0.74, // m from the bottom of its edge to the top
  stroke: 0.105, // the stroke's radius, in a digit one unit tall (from its baseline to its top, along the middle of the stroke)
  edge: 0.035, // the dark edge round it, in the same units
  depth: 0.8, // the stroke is a little flatter front to back than across
  sides: 10,
  fill: '#fff4dc',
  line: '#4a2f17',
  life: 1.6, // s from the water to gone
  rise: 0.62, // m its bottom rises out of the water
};
const GLIMMER = { every: 0.9, ring: 1.6 }; // s between the glints off the next print's rim, and between its soft rings
// What stands in a print: water (a still pool, the default, as chapter 2's), water that still trembles, or none (dry)
const WATERS = ['none', 'pool', 'rippling'];
const TREMBLE = { every: 0.75, reach: 0.12, strength: 0.55 }; // s between a trembling print's rings; m off its pad they start (real size)

const smooth = t => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
const easeOutBack = x => 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2;

/** A blob's signed distance (m, negative inside) at (u, v): an ellipse at (x, z) with radii rx, rz, to first order. */
function ellipseDistance(u, v, x, z, rx, rz) {
  const a = u - x, b = v - z;
  const k = Math.hypot(a / rx, b / rz);
  const g = Math.hypot(a / (rx * rx), b / (rz * rz));
  return g < 1e-6 ? -Math.min(rx, rz) : ((k - 1) * k) / g;
}
// Her hind foot (the pes), science first: a sauropod's pes print is one rounded impression, broad at the front and narrower at the
// heel, with the short claw marks of digits I to III on its front edge, set toward the outside and angled outward, the first the
// biggest (Brontopodus trackways); not separate round toes. Her right foot's, in the print's frame: u the way it points, w toward
// the outside of the foot (her left foot's is the mirror). Ellipses fused by a smooth union over BLEND m into one pool: the front of
// the sole, the heel, and the three claws, each set on the sole's edge `at` degrees round from the way it points toward the
// outside, `len` and `wide` its radii, turned `turn` degrees outward. 1.0 m long and 0.7 m wide, as a 22 m sauropod's hind foot is.
const SOLE = { x: 0.06, z: 0.02, rx: 0.32, rz: 0.33 };
const BLEND = 0.08;
const blob = (x, z, rx, rz, turn = 0) => {
  const a = THREE.MathUtils.degToRad(turn);
  return { x, z, rx, rz, cos: Math.cos(a), sin: Math.sin(a) };
};
const claw = (at, len, wide, turn) => {
  const a = THREE.MathUtils.degToRad(at), t = THREE.MathUtils.degToRad(turn);
  const ex = SOLE.x + SOLE.rx * Math.cos(a), ez = SOLE.z + SOLE.rz * Math.sin(a);
  return blob(ex + Math.cos(t) * len * 0.4, ez + Math.sin(t) * len * 0.4, len, wide, turn);
};
const PES = [
  blob(SOLE.x, SOLE.z, SOLE.rx, SOLE.rz), // the front of the sole (the first: the water's light ring goes out from its middle)
  blob(-0.2, -0.02, 0.24, 0.25), // the heel
  claw(-10, 0.12, 0.07, 15), // digit I's claw, the biggest
  claw(25, 0.11, 0.065, 35), // digit II's
  claw(58, 0.095, 0.058, 58), // digit III's
];
// Grameðla's hind foot (chapter 6), from a real Tyrannosaurus track (Tyrannosauripus pillmorei: 0.83 m long, 0.71 m wide): three
// toes forward from a broad heel pad, the middle one (digit III) the longest and straight ahead, the inner (II) and outer (IV) each
// splayed about 35 degrees from it and a little shorter, each ending in a narrow claw mark; no front foot's print beside it (she
// walks on two feet). Her right foot's, in the print's frame (u the way it points, w toward the outside of the foot): the heel's
// back at u -0.36, the middle claw's tip at u 0.44, so 0.8 m long; the toes' tips about 0.55 m apart. Ellipses fused over a smaller
// blend than the sauropod's, so the toes stay apart to their roots.
const THEROPOD_BLEND = 0.05;
const toe = (turn, from, len, wide) => {
  const t = THREE.MathUtils.degToRad(turn);
  return [
    blob(from[0] + Math.cos(t) * len * 0.62, from[1] + Math.sin(t) * len * 0.62, len * 0.62, wide, turn), // the toe
    blob(from[0] + Math.cos(t) * (len * 1.2 + 0.03), from[1] + Math.sin(t) * (len * 1.2 + 0.03), 0.07, wide * 0.5, turn), // its claw
  ];
};
const THEROPOD_PES = [
  blob(-0.14, 0.01, 0.22, 0.17), // the heel pad (the first: the water's light ring goes out from its middle)
  ...toe(0, [0.02, 0], 0.267, 0.075), // digit III, straight ahead
  ...toe(-34, [-0.02, -0.04], 0.23, 0.07), // digit II, the inner
  ...toe(37, [-0.02, 0.05], 0.24, 0.07), // digit IV, the outer
];
/** A turned ellipse's signed distance (m, negative inside) at (u, w), to first order. */
function blobDistance(u, w, b) {
  const a = u - b.x, c = w - b.z;
  const p = a * b.cos + c * b.sin, q = -a * b.sin + c * b.cos;
  const k = Math.hypot(p / b.rx, q / b.rz);
  const g = Math.hypot(p / (b.rx * b.rx), q / (b.rz * b.rz));
  return g < 1e-6 ? -Math.min(b.rx, b.rz) : ((k - 1) * k) / g;
}
/** The hind print's signed distance (m, negative inside) at (u, w) in its frame: its ellipses' smooth union (as the water's shader). */
function printDistance(u, w, shape = SAUROPOD) {
  const blend = shape.blend;
  let d = 1e3;
  for (const b of shape.pes) {
    const e = blobDistance(u, w, b);
    const h = Math.max(blend - Math.abs(d - e), 0) / blend;
    d = Math.min(d, e) - h * h * blend * 0.25;
  }
  return d;
}
/** A turned ellipse's half extents along u and w. */
const reach = b => [Math.hypot(b.rx * b.cos, b.rz * b.sin), Math.hypot(b.rx * b.sin, b.rz * b.cos)];
/** The front foot's crescent: the outer ellipse less the inner (none for a shape without one: far outside it everywhere). */
function manusDistance(u, v, shape = SAUROPOD) {
  if (!shape.manus) return 1e3;
  return Math.max(ellipseDistance(u, v, ...MANUS.outer), -ellipseDistance(u, v, ...MANUS.inner));
}
const lerp = THREE.MathUtils.lerp;
/**
 * The hind print's mud at distance d from its edge (in its own frame), over ground `ground`, its water at `level`: floor, inner
 * wall, lip, skirt. `k` is the print's size: the mud a larger foot pushes up stands as many times higher.
 */
function pesHeight(d, ground, level, k = 1) {
  if (d <= -WALL) return ground + FLOOR_UP;
  if (d <= 0) return lerp(ground + FLOOR_UP, level + 0.004, smooth((d + WALL) / WALL));
  const crest = Math.max(level + RIM_UP, ground + CREST_UP * k);
  if (d <= CREST) return lerp(level + 0.004, crest, smooth(d / CREST));
  if (d >= SKIRT) return ground - SINK * k;
  return lerp(crest, ground - SINK * k, smooth((d - CREST) / (SKIRT - CREST)));
}
/** The front foot's crescent, shallower and dry, its heights `k` times a real-size one's. */
function manusHeight(d, ground, k = 1) {
  const M = MANUS;
  if (d <= -M.wall) return ground + M.floor * k;
  if (d <= 0) return lerp(ground + M.floor * k, ground + M.edge * k, smooth((d + M.wall) / M.wall));
  if (d <= M.wall) return lerp(ground + M.edge * k, ground + M.crest * k, smooth(d / M.wall));
  if (d >= M.skirt) return ground - SINK * k;
  return lerp(ground + M.crest * k, ground - SINK * k, smooth((d - M.wall) / (M.skirt - M.wall)));
}
/** The mud of one print (both feet) at (u, v): inside a print its floor and wall, outside the higher of their lips and skirts. */
function mudAt(u, v, ground, level, k = 1, shape = SAUROPOD) {
  const dp = printDistance(u, v, shape), dm = manusDistance(u, v, shape);
  if (dp < 0) return { h: pesHeight(dp, ground, level, k), dp, dm };
  if (dm < 0) return { h: manusHeight(dm, ground, k), dp, dm };
  return { h: Math.max(pesHeight(dp, ground, level, k), manusHeight(dm, ground, k)), dp, dm };
}
const covered = (dp, dm) => dp < SKIRT || dm < MANUS.skirt; // mud there, above the ground or under it

/** A print's shape: its ellipses, their blend, whether a front foot's crescent lies ahead of it, where a tap aims, its bounds. */
function makeShape(name, { pes, blend, manus, pad }) {
  const xs = pes.flatMap(b => [b.x - reach(b)[0], b.x + reach(b)[0]]);
  const zs = pes.flatMap(b => [b.z - reach(b)[1], b.z + reach(b)[1]]);
  const skirt = SKIRT + 0.05;
  const front = manus ? MANUS.outer[0] + MANUS.outer[2] + MANUS.skirt + 0.05 : -Infinity;
  const side = Math.max(...zs.map(Math.abs), manus ? MANUS.outer[3] : 0) + skirt;
  return {
    name, pes, blend, manus, pad,
    extent: { x0: Math.min(...xs) - skirt, x1: Math.max(Math.max(...xs) + skirt, front), z0: -side, z1: side },
    // the water's quad over the hind print (the shader keeps only what is inside the print's shape), in the print's frame
    pool: { x0: Math.min(...xs) - 0.02, x1: Math.max(...xs) + 0.02, z0: Math.min(...zs) - 0.02, z1: Math.max(...zs) + 0.02 },
  };
}
const SAUROPOD = makeShape('sauropod', { pes: PES, blend: BLEND, manus: true, pad: [-0.02, 0] }); // pad: the middle of the sole
const THEROPOD = makeShape('theropod', { pes: THEROPOD_PES, blend: THEROPOD_BLEND, manus: false, pad: [-0.12, 0] }); // the heel pad's
const SHAPES = { sauropod: SAUROPOD, theropod: THEROPOD };
function shapeOf(name) {
  if (!SHAPES[name]) throw new TypeError(`A print's shape is 'sauropod' or 'theropod', not ${JSON.stringify(name)}`);
  return SHAPES[name];
}
/** A real-size print's outline as a signed distance (m, negative inside) at (u, w) in its frame, for its shape: `(u, w) -> d`. */
export function printOutline(shape = 'sauropod') {
  const s = shapeOf(shape);
  return (u, w) => printDistance(u, w, s);
}

/** A print's frame from its layout entry: where it is, its way (ax, az; its right is (-az, ax)) and the outside of the foot. */
function frameOf({ position: [x, z], heading = 0, foot = 'right' }) {
  const a = THREE.MathUtils.degToRad(heading);
  // the outside of the foot is to its right for her right foot, its left for her left
  return { x, z, ax: Math.cos(a), az: Math.sin(a), out: foot === 'left' ? -1 : 1 };
}

/**
 * Where prints at `prints` (as createMudPrints takes them, `size` times a real one) leave the ground bare, 0 to 1: 1 over each
 * print's mud out to where it goes under the ground, fading to nothing `margin` m beyond. A place's layout gives it as its keepOut
 * (world/forest: grass and plants keep out of it), so no blade of grass stands in a print's water, whether the print lies on the
 * path or its outer edge reaches the verge.
 */
export function printsKeepOut(prints, { size = 1, margin = 0.25, shape: shapeName = 'sauropod' } = {}) {
  const shape = shapeOf(shapeName);
  const frames = prints.map(frameOf);
  const near = (shape.extent.x1 - shape.extent.x0) * size + margin;
  return (x, z) => {
    let keep = 0;
    for (const f of frames) {
      const dx = x - f.x, dz = z - f.z;
      if (dx * dx + dz * dz > near * near) continue;
      const u = (dx * f.ax + dz * f.az) / size, w = ((-dx * f.az + dz * f.ax) * f.out) / size;
      const beyond = Math.min(printDistance(u, w, shape) - SKIRT, manusDistance(u, w, shape) - MANUS.skirt) * size; // m past the mud's edge
      keep = Math.max(keep, 1 - smooth(beyond / margin));
      if (keep >= 1) break;
    }
    return keep;
  };
}

// ---- the digits ------------------------------------------------------------------------------------------------

/** Points along a line, an arc of an ellipse (degrees, from a0 to a1) or a cubic Bézier, in a digit's unit frame. */
const line = (x0, y0, x1, y1) => {
  const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.06));
  return Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]);
};
const arc = (cx, cy, rx, ry, a0, a1) => {
  const n = Math.max(3, Math.ceil(Math.abs(a1 - a0) / 9));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = THREE.MathUtils.degToRad(a0 + ((a1 - a0) * i) / n);
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });
};
const bezier = (p0, p1, p2, p3, n = 14) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, a = (1 - t) ** 3, b = 3 * (1 - t) ** 2 * t, c = 3 * (1 - t) * t * t, d = t ** 3;
  return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
});
const loop = (cx, cy, rx, ry) => ({ points: arc(cx, cy, rx, ry, 90, 450).slice(0, -1), closed: true });
const open = (...parts) => ({ points: parts.flat().filter((p, i, all) => i === 0 || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 1e-6), closed: false });

// Each digit's strokes, along the middle of the stroke, one unit from the baseline to the top: Nunito's shapes, roughly.
const STROKES = {
  0: [loop(0.3, 0.5, 0.25, 0.43)],
  1: [open(line(0.08, 0.78, 0.33, 1)), open(line(0.33, 1, 0.33, 0))],
  2: [open(arc(0.3, 0.71, 0.25, 0.25, 165, -38), bezier([0.497, 0.556], [0.38, 0.4], [0.12, 0.18], [0.06, 0])), open(line(0.06, 0, 0.6, 0))],
  3: [open(arc(0.28, 0.765, 0.24, 0.235, 150, -90)), open(arc(0.28, 0.27, 0.27, 0.26, 90, -150))],
  4: [open(line(0.44, 1, 0.04, 0.32)), open(line(0.04, 0.32, 0.62, 0.32)), open(line(0.44, 1, 0.44, 0))],
  5: [open(line(0.56, 1, 0.14, 1)), open(line(0.14, 1, 0.12, 0.58)), open(arc(0.31, 0.33, 0.27, 0.3, 128, -140))],
  6: [loop(0.31, 0.3, 0.26, 0.28), open(bezier([0.53, 0.96], [0.22, 1.04], [0.05, 0.72], [0.05, 0.3]))],
  7: [open(line(0.04, 1, 0.58, 1)), open(bezier([0.58, 1], [0.44, 0.7], [0.3, 0.36], [0.24, 0]))],
  8: [loop(0.3, 0.765, 0.21, 0.215), loop(0.3, 0.27, 0.26, 0.27)],
  9: [loop(0.29, 0.7, 0.26, 0.28), open(bezier([0.55, 0.7], [0.55, 0.3], [0.4, 0.04], [0.15, 0]))],
};

/** A tube along a stroke in the digit's plane (z out of it), with round ends where it is open; `inside` builds its edge: wider, turned inside out. */
function tube(out, { points, closed }, offsetX, radius, colour, inside) {
  const { depth, sides } = DIGIT;
  const n = points.length;
  const ring = (i, scale = 1, shift = 0) => {
    const p = points[i];
    const prev = points[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], next = points[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    let tx = next[0] - prev[0], ty = next[1] - prev[1];
    const len = Math.hypot(tx, ty) || 1;
    tx /= len; ty /= len;
    const nx = -ty, ny = tx;
    return Array.from({ length: sides }, (_, j) => {
      const a = (j / sides) * Math.PI * 2, c = Math.cos(a) * scale, s = Math.sin(a) * scale;
      const normal = new THREE.Vector3(nx * Math.cos(a) * (1 - Math.abs(shift)) + tx * shift, ny * Math.cos(a) * (1 - Math.abs(shift)) + ty * shift, (Math.sin(a) / depth) * (1 - Math.abs(shift))).normalize();
      return {
        p: new THREE.Vector3(p[0] + offsetX + nx * c * radius + tx * shift * radius, p[1] + ny * c * radius + ty * shift * radius, s * radius * depth),
        n: normal,
      };
    });
  };
  const tri = (a, b, c) => {
    const list = inside ? [a, b, c] : [a, c, b]; // the bands run along the stroke wound inward: the fill turns them out, the edge leaves them in
    for (const v of list) {
      out.position.push(v.p.x, v.p.y, v.p.z);
      const k = inside ? -1 : 1;
      out.normal.push(v.n.x * k, v.n.y * k, v.n.z * k);
      out.color.push(colour.r, colour.g, colour.b);
    }
  };
  const band = (r0, r1) => {
    for (let j = 0; j < sides; j++) {
      const j1 = (j + 1) % sides;
      tri(r0[j], r1[j], r1[j1]);
      tri(r0[j], r1[j1], r0[j1]);
    }
  };
  const rings = points.map((_, i) => ring(i));
  for (let i = 0; i + 1 < n; i++) band(rings[i], rings[i + 1]);
  if (closed) band(rings[n - 1], rings[0]);
  else {
    // round ends: three rings shrinking toward a point, out along the stroke
    for (const [end, way] of [[0, -1], [n - 1, 1]]) {
      let last = rings[end];
      for (let k = 1; k <= 3; k++) {
        const phi = (k / 4) * (Math.PI / 2);
        const next = ring(end, Math.cos(phi), way * Math.sin(phi));
        if (way > 0) band(last, next); else band(next, last);
        last = next;
      }
      const tip = ring(end, 0.0001, way)[0];
      for (let j = 0; j < sides; j++) {
        const j1 = (j + 1) % sides;
        if (way > 0) tri(last[j], tip, last[j1]); else tri(tip, last[j], last[j1]);
      }
    }
  }
}

/** The geometry of a number (1 to 10) as it rises: its bottom on y = 0, centred on x and z, DIGIT.height tall, edge and all. */
export function digitGeometry(number) {
  const glyphs = String(number).split('');
  const out = { position: [], normal: [], color: [] };
  const fill = new THREE.Color(DIGIT.fill), dark = new THREE.Color(DIGIT.line);
  let x = 0;
  for (const glyph of glyphs) {
    for (const stroke of STROKES[glyph]) {
      tube(out, stroke, x, DIGIT.stroke, fill, false);
      tube(out, stroke, x, DIGIT.stroke + DIGIT.edge, dark, true);
    }
    x += 0.6;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(out.position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(out.normal, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(out.color, 3));
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const scale = DIGIT.height / (box.max.y - box.min.y);
  geometry.translate(-(box.min.x + box.max.x) / 2, -box.min.y, 0);
  geometry.scale(scale, scale, scale);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

// ---- the prints ------------------------------------------------------------------------------------------------

/**
 * Þórseðla's prints in the mud at `prints` ([{ position: [x, z], heading }], degrees: 0 points +X, 90 +Z), on the ground of
 * `heightAt`, each `size` times a real 22 m sauropod's. Returns
 *   group          the mud and the water (and a digit while one rises), in world.scene
 *   targets        [{ name: 'print1'..'printN', point, radius }]: the middle of each pad, over its water; radius 0.6 m times the size
 *   splash(i)      a ring in print i's water and a splash of drops; a Handle, done when the drops are down
 *   count(i)       the number i + 1 rises out of print i's water and is gone 1.6 s later; a Handle, done then
 *   done(i)        print i's water goes still and warm gold
 *   glimmer(i)     print i is the next to count: it glimmers (null: none does)
 *   levelOf(i), rimOf(i), floorOf(i)   heights: its water, its rim, its floor at the middle of its pad
 *   pointIn(i, along, across, on)      a point in print i's frame (metres along it and to its right in a real-size print, so
 *                                      the point keeps its place in the print at any size) on 'floor', 'water' or 'rim'
 *   groundAt(x, z) the ground with the prints in it (for a frog that hops out of one, a salamander that crawls out)
 *   rippleAt(point, strength)          a ring on the prints' water (an animal in a print touching it)
 *   update(t)      pose everything for game time t (the registered effect does it every frame)
 *   dispose()
 */
function digitPaint() {
  const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, fog: false });
  paint.name = 'print digit';
  return paint;
}
/** The number that pops up over a print, for a chapter's stand-ins (engine/stand-ins.js). */
export const digitKinds = () => [[digitPaint()]];

export function createMudPrints(world, options) {
  return runSync(createMudPrintsSteps(world, options));
}

/** createMudPrints as steps (world/forest/slices.js): a row of a print's grid at a time; the last one puts it all in the scene. */
export function* createMudPrintsSteps(world, { prints, heightAt = world.heightAt, seed = 12, size = 1, shape: shapeName = 'sauropod', colours = null } = {}) {
  if (!Array.isArray(prints) || !prints.length) throw new TypeError('createMudPrints takes `prints`: [{ position: [x, z], heading, foot }]');
  if (!(size > 0)) throw new TypeError(`A print's size is how many times a real one's it is drawn, above 0, not ${JSON.stringify(size)}`);
  const shape = shapeOf(shapeName);
  for (const p of prints) {
    if (p.water !== undefined && !WATERS.includes(p.water)) throw new TypeError(`A print's water is one of ${WATERS.join(', ')}, not ${JSON.stringify(p.water)}`);
  }
  needEffects(world, 'createMudPrints');
  const { extent: EXTENT, pool: POOL, pad: PAD, pes } = shape;
  const watered = prints.map(p => (p.water ?? 'pool') !== 'none');
  const group = new THREE.Group();
  group.name = shape === SAUROPOD ? 'Þórseðla prints' : 'Grameðla prints';
  const frames = prints.map(frameOf);
  /** A point in print f's frame (u along it, v to its right, in a real-size print's metres) in the world, `size` times out. */
  const toWorld = (f, u, v) => [f.x + (f.ax * u - f.az * v) * size, f.z + (f.az * u + f.ax * v) * size];
  /** A point in its shape's frame (u along it, w toward the outside of the foot) in the world. */
  const shapeToWorld = (f, u, w) => toWorld(f, u, w * f.out);

  // ---- the mud: a grid a print, its heights from the distance to each foot's edge ----
  const pos = [], col = [], edge = [], index = [];
  const levels = [], rims = [], floors = [];
  const water = { pos: [], data: [], flow: [], state: [], owner: [], local: [], index: [] };
  const nu = Math.ceil((EXTENT.x1 - EXTENT.x0) / CELL), nv = Math.ceil((EXTENT.z1 - EXTENT.z0) / CELL);
  const C = Object.fromEntries(Object.entries({ ...MUD, ...colours }).map(([k, v]) => [k, new THREE.Color(v)]));
  const tint = new THREE.Color();
  /** The colour of the mud at a grid point: dark on the floors and walls, light on the lips, the path's at the edge. */
  function mudColour(g, level) {
    const d = g.dp < 0 || g.dp < g.dm ? g.dp : g.dm;
    const skirt = d === g.dp ? SKIRT : MANUS.skirt;
    const wall = d === g.dp ? WALL : MANUS.wall;
    if (d <= 0) return tint.copy(C.floor).lerp(C.wall, smooth((d + wall) / wall));
    if (d <= CREST) return tint.copy(C.wall).lerp(C.lip, smooth(d / CREST));
    if (d <= CREST + BAND) return tint.copy(C.lip).lerp(C.band, smooth((d - CREST) / BAND));
    return tint.copy(C.band).lerp(C.outer, smooth((d - CREST - BAND) / (skirt - CREST - BAND)));
  }
  for (const [k, f] of frames.entries()) {
    const grid = [];
    let highest = -Infinity;
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        const u = EXTENT.x0 + ((EXTENT.x1 - EXTENT.x0) * i) / nu, v = EXTENT.z0 + ((EXTENT.z1 - EXTENT.z0) * j) / nv;
        const [x, z] = shapeToWorld(f, u, v);
        const ground = heightAt(x, z);
        const dp = printDistance(u, v, shape);
        if (dp < 0) highest = Math.max(highest, ground);
        grid.push({ u, v, x, z, ground, dp });
      }
      yield;
    }
    const level = highest + WATER_UP;
    levels.push(level);
    rims.push(level + RIM_UP);
    const at = (i, j) => grid[j * (nu + 1) + i];
    const base = pos.length / 3;
    for (const [i, g] of grid.entries()) {
      const m = mudAt(g.u, g.v, g.ground, level, size, shape);
      g.h = m.h;
      g.dm = m.dm;
      pos.push(g.x, m.h, g.z);
      const c = mudColour(g, level);
      col.push(c.r, c.g, c.b);
      edge.push(covered(g.dp, g.dm) ? 0 : 1);
      if (i % (nu + 1) === nu) yield;
    }
    floors.push(heightAt(...toWorld(f, ...PAD)) + FLOOR_UP);
    // a cell is drawn where any corner has mud on it (above the ground or under it)
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const corners = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
        const a = base + j * (nu + 1) + i, b = a + 1, c = a + (nu + 1), d = c + 1;
        if (!corners.some(g => covered(g.dp, g.dm))) continue;
        if (f.out > 0) index.push(a, c, b, b, c, d);
        else index.push(a, b, c, b, d, c); // the mirror's triangles turn the other way: keep them facing up
      }
    }
    yield;
    // the water: one quad over the hind print, flat at its level; the shader draws its shore from the print's shape (none in a dry one)
    if (!watered[k]) continue;
    const wbase = water.pos.length / 3;
    for (const [u, v] of [[POOL.x0, POOL.z0], [POOL.x1, POOL.z0], [POOL.x0, POOL.z1], [POOL.x1, POOL.z1]]) {
      const [x, z] = shapeToWorld(f, u, v);
      water.pos.push(x, level, z);
      water.data.push(-1, 0.15, 0);
      water.flow.push(0, 0);
      water.state.push(0, 0);
      water.owner.push(k);
      water.local.push(u, v);
    }
    if (f.out > 0) water.index.push(wbase, wbase + 2, wbase + 1, wbase + 1, wbase + 2, wbase + 3);
    else water.index.push(wbase, wbase + 1, wbase + 2, wbase + 1, wbase + 3, wbase + 2);
  }
  const mudGeometry = new THREE.BufferGeometry();
  mudGeometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  mudGeometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  mudGeometry.setAttribute('aEdge', new THREE.Float32BufferAttribute(edge, 1));
  mudGeometry.setIndex(index);
  mudGeometry.computeVertexNormals();
  mudGeometry.computeBoundingSphere();
  yield;
  // wet, dark and a little glossy (STYLE.md: nothing shines but eyes and water; wet mud has a soft sheen), on top of the ground
  const mudMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, envMapIntensity: 0.06, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  mudMaterial.name = 'mud prints';
  const mud = new THREE.Mesh(mudGeometry, mudMaterial);
  mud.name = 'Mud prints';
  mud.receiveShadow = true;
  mud.castShadow = false;
  group.add(mud);

  const waterGeometry = new THREE.BufferGeometry();
  waterGeometry.setAttribute('position', new THREE.Float32BufferAttribute(water.pos, 3));
  waterGeometry.setAttribute('aWater', new THREE.Float32BufferAttribute(water.data, 3));
  waterGeometry.setAttribute('aFlow', new THREE.Float32BufferAttribute(water.flow, 2));
  waterGeometry.setAttribute('aState', new THREE.Float32BufferAttribute(water.state, 2));
  waterGeometry.setAttribute('aPrint', new THREE.Float32BufferAttribute(water.owner, 1));
  waterGeometry.setAttribute('aLocal', new THREE.Float32BufferAttribute(water.local, 2));
  waterGeometry.setIndex(water.index);
  waterGeometry.computeBoundingSphere();
  const surface = createWaterMaterial(world, { seed, fade: WATER_FADE, prints: true, blobs: pes.length, bed: BED });
  surface.uniforms.uBlobs.value.forEach((v, i) => v.set(pes[i].x, pes[i].z, pes[i].rx, pes[i].rz));
  surface.uniforms.uBlobTurn.value.forEach((v, i) => v.set(pes[i].cos, pes[i].sin));
  surface.uniforms.uBlend.value = shape.blend;
  const waterMesh = new THREE.Mesh(waterGeometry, surface.material);
  waterMesh.name = 'Print water';
  waterMesh.renderOrder = 8;
  if (water.pos.length) group.add(waterMesh); // prints with no water at all: one draw call, the mud
  const ripples = surface.uniforms.uRipples.value;
  // the prints whose water still trembles (her foot left it a moment ago): a ring now and then, from round its heel
  const rippling = prints.map((p, k) => (p.water === 'rippling' ? k : -1)).filter(k => k >= 0);
  let nextTremble = 0, trembles = 0;
  let slot = 0;

  // ---- what each print is doing ----
  const pointOf = k => {
    const [x, z] = toWorld(frames[k], ...PAD);
    return new THREE.Vector3(x, levels[k], z);
  };
  const targets = frames.map((_, k) => {
    const point = pointOf(k);
    point.y += 0.05;
    return { name: `print${k + 1}`, point, radius: 0.6 * size };
  });
  const state = frames.map(() => ({ done: 0, doneGoal: 0, glimmer: 0, glimmerGoal: 0 }));
  let next = null;
  let nextGlint = 0, nextRing = 0;
  let now = world.clock?.time ?? 0; // the game clock now: a digit counted before the first update keeps its 1.6 s
  let disposed = false;
  const live = new Set(); // the handles under way, cancelled at dispose

  function ring(k, strength = 1, at = now) {
    const p = pointOf(k);
    rippleAt(p, strength, at);
  }
  /** A ring on the prints' water at a point (a Vector3, [x, y, z] or { x, z }): an animal in a print touching it. */
  function rippleAt(point, strength = 1, at = now) {
    const [x, z] = Array.isArray(point) ? [point[0], point[2]] : [point.x, point.z];
    ripples[slot].set(x, z, at, strength);
    slot = (slot + 1) % RIPPLE_SLOTS;
    surface.uniforms.uRingsUntil.value = ringsUntil(ripples);
    return new Handle('print ripple').finish();
  }
  /** The ground with the prints pressed into it: the mud of a print where there is one (its floor under the water), else heightAt. */
  function groundAt(x, z) {
    const ground = heightAt(x, z);
    const near = 1.6 * size;
    for (let k = 0; k < frames.length; k++) {
      const f = frames[k];
      const dx = x - f.x, dz = z - f.z;
      if (dx * dx + dz * dz > near * near) continue;
      const u = (dx * f.ax + dz * f.az) / size, w = ((-dx * f.az + dz * f.ax) * f.out) / size;
      const m = mudAt(u, w, ground, levels[k], size, shape);
      if (covered(m.dp, m.dm)) return Math.max(ground, m.h);
    }
    return ground;
  }

  function splash(k, strength = 1) {
    if (!watered[k]) return new Handle('print splash').finish(); // a dry print: no water to ring or splash
    const at = pointOf(k);
    ring(k, 1.3 * strength);
    ring(k, 0.6, now + 0.18);
    const drops = glints(world, {
      count: 16, life: 0.7, spread: 0.5 * size * strength, fall: 0.85, size: 0.085 * strength, colour: '#e3f1ec', seed: `print splash ${k}`,
      look: { glow: 0.8, falloff: 2.2, star: 0, twinkle: 0, rim: 1, vary: 1, core: '#ffffff', blending: THREE.NormalBlending, floor: 0.5, span: 0.5 },
    });
    drops.points.name = 'Print splash';
    for (let i = 0; i < 16; i++) {
      drops.position.set([at.x, at.y + 0.01, at.z], i * 3);
      drops.birth[i] = (i / 16) * 0.08;
    }
    const handle = run(world, drops, 0.8, 'print splash');
    return keep(handle);
  }

  let digit = null; // { mesh, number, start, handle, from }
  const digits = new Map();
  const getDigitGeometry = number => {
    let g = digits.get(number);
    if (!g) { g = digitGeometry(number); digits.set(number, g); }
    return g;
  };
  const digitMaterial = digitPaint();
  function count(k) {
    if (digit) endDigit();
    const mesh = new THREE.Mesh(getDigitGeometry(k + 1), digitMaterial);
    mesh.name = 'Print digit';
    mesh.castShadow = false;
    mesh.renderOrder = 9;
    group.add(mesh);
    const handle = new Handle(`print ${k + 1} counted`, () => endDigit());
    digit = { mesh, number: k + 1, start: now, handle, from: pointOf(k), popped: false };
    poseDigit();
    return keep(handle);
  }
  function endDigit() {
    if (!digit) return;
    digit.mesh.removeFromParent();
    const { handle } = digit;
    digit = null;
    if (!handle.done) handle.finish();
  }
  const look = new THREE.Vector3();
  function poseDigit() {
    const { mesh, start, from } = digit;
    const t = now - start;
    if (t >= DIGIT.life) { endDigit(); return; }
    const pop = Math.min(1, t / 0.35);
    const rise = smooth((t - 0.1) / 1.1);
    const shrink = smooth((t - 1.25) / (DIGIT.life - 1.25));
    const size = (t < 0.35 ? 0.2 + 0.8 * easeOutBack(pop) : 1) * (1 - shrink);
    mesh.visible = size > 0.01;
    mesh.scale.setScalar(Math.max(0.0001, size));
    mesh.position.set(from.x, from.y - 0.12 * (1 - pop) + DIGIT.rise * rise + 0.06 * shrink, from.z);
    // it turns to face the camera, about the vertical, and nods a little as it comes up
    const camera = world.camera;
    const yaw = camera ? Math.atan2(look.copy(camera.position).sub(mesh.position).x, look.z) : 0;
    mesh.rotation.set(0, yaw, 0.1 * Math.sin(t * 7) * (1 - rise));
    if (!digit.popped && t >= 1.28) {
      digit.popped = true;
      keep(sparkleBurst(world, mesh.position.clone().setY(mesh.position.y + DIGIT.height * 0.5), { count: 14, duration: 0.9, size: 0.22, spread: 0.55, seed: `digit ${digit.number}` }));
    }
  }

  function keep(handle) {
    live.add(handle);
    return handle;
  }

  function done(k) { state[k].doneGoal = 1; state[k].glimmerGoal = 0; }
  function glimmer(k) {
    next = k;
    state.forEach((s, i) => { s.glimmerGoal = i === k ? 1 : 0; });
    nextGlint = now + 0.2;
    nextRing = now + 0.4;
  }

  const stateAttr = waterGeometry.attributes.aState;
  function update(t) {
    if (disposed) return;
    const dt = Math.max(0, t - now);
    now = t;
    surface.uniforms.uTime.value = t;
    if (world.lighting?.direction) surface.uniforms.uSunDir.value.copy(world.lighting.direction);
    let changed = false;
    for (const s of state) {
      const done1 = s.done + Math.sign(s.doneGoal - s.done) * Math.min(Math.abs(s.doneGoal - s.done), dt / 0.6);
      const glim1 = s.glimmer + Math.sign(s.glimmerGoal - s.glimmer) * Math.min(Math.abs(s.glimmerGoal - s.glimmer), dt / 0.3);
      if (done1 !== s.done || glim1 !== s.glimmer) { s.done = done1; s.glimmer = glim1; changed = true; }
    }
    if (changed) {
      for (let i = 0; i < stateAttr.count; i++) {
        const s = state[water.owner[i]];
        stateAttr.setXY(i, s.done, s.glimmer);
      }
      stateAttr.needsUpdate = true;
    }
    // the next print asks to be tapped: glints rise off its rim, a soft ring now and then
    if (next !== null && state[next].glimmerGoal > 0) {
      if (now >= nextGlint) {
        nextGlint = now + GLIMMER.every;
        const turn = (now * 2.39996) % (Math.PI * 2);
        const [x, z] = toWorld(frames[next], PAD[0] + Math.cos(turn) * 0.3, Math.sin(turn) * 0.24);
        keep(sparkleBurst(world, new THREE.Vector3(x, rims[next] + 0.05, z), { count: 9, duration: 1.2, size: 0.2 * size, spread: 0.36 * size, seed: `print glimmer ${Math.floor(now * 10) % 9}` }));
      }
      if (now >= nextRing) {
        nextRing = now + GLIMMER.ring;
        if (watered[next]) ring(next, 0.5); // a dry print glints only: its rings would take the water's ring slots
      }
    }
    if (rippling.length && now >= nextTremble) {
      nextTremble = now + TREMBLE.every;
      for (const k of rippling) {
        const turn = trembles * 2.39996;
        const [x, z] = toWorld(frames[k], PAD[0] + Math.cos(turn) * TREMBLE.reach, Math.sin(turn) * TREMBLE.reach);
        rippleAt([x, levels[k], z], TREMBLE.strength);
      }
      trembles++;
    }
    if (digit) poseDigit();
    for (const handle of live) if (handle.done) live.delete(handle);
  }

  function pointIn(k, along, across, on = 'floor') {
    const [x, z] = toWorld(frames[k], along, across);
    const y = on === 'water' ? levels[k] : on === 'rim' ? rims[k] : heightAt(x, z) + FLOOR_UP;
    return [x, y, z];
  }

  world.scene.add(group);
  world.effects.add({
    update() {
      if (disposed) return false;
      update(world.clock?.time ?? now);
      return true;
    },
  });

  return {
    group, targets, splash, count, done, glimmer, update, pointIn, groundAt, rippleAt,
    levelOf: k => levels[k],
    rimOf: k => rims[k],
    floorOf: k => floors[k],
    get next() { return next; },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (digit) endDigit();
      for (const handle of live) if (!handle.done) handle.cancel(); // a splash or a glint takes itself out of the scene
      group.removeFromParent();
      mudGeometry.dispose(); mudMaterial.dispose();
      waterGeometry.dispose(); surface.dispose();
      for (const g of digits.values()) g.dispose();
      digits.clear();
      digitMaterial.dispose();
    },
  };
}

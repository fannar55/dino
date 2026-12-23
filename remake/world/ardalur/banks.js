// What grows on the banks of Árdalurinn (chapter 4's flight), scattered over a section's own cells by what the ground is there (the
// Fen, the water's edge, the valley sides, the gorge's rim, the land above the falls). Nothing grows on the walls, nothing near
// enough the route to be flown into, and nothing on Mosi's two cameo paths.
//
//   bankSteps   the grey stand-ins: cones at the real heights of the species they stand in for, boxes for the rocks. Two draw calls.
//   plantSteps  the real plants: the forest's own species (world/forest/species.js), baked into a few merged meshes a section
//               (world/forest/batch.js) that are culled as the camera moves; lilies on the lazy reach and the far pool. A plant
//               never comes within 3 m of her path (CLEAR_OF_HER), at any steer, its crown counted.
import * as THREE from 'three';
import { GRID } from './terrain.js';
import { FOREST, FEN } from '../forest/config.js';
import { createBatcher, CULL_DISTANCE } from '../forest/batch.js';
import { RAPIDS } from './river.js';
import { aboveTheFalls, ABOVE_SECTOR } from './sight.js';

// The stand-ins: [species, height range in metres, radius as a share of the height].
const PLANTS = {
  reed: ['horsetailReed', [1.4, 2.0], 0.12],
  horsetail: ['horsetailTall', [2.2, 3.2], 0.12],
  cycad: ['cycad', [1.8, 2.8], 0.4],
  bush: ['bush', [1.2, 2.0], 0.6],
  treeFern: ['treeFern', [4, 6], 0.35],
  broadleaf: ['broadleaf', [10, 14], 0.32],
  araucaria: ['araucaria', [14, 19], 0.18],
  swampConifer: ['swampConifer', [11, 15], 0.2],
};
// What grows where: [plant, chance per 10 m by 10 m].
const ZONES = {
  fen: [['reed', 1.2], ['horsetail', 0.4], ['swampConifer', 0.05], ['bush', 0.15]],
  edge: [['reed', 1.6], ['horsetail', 0.6], ['rock', 0.25]],
  valley: [['broadleaf', 0.14], ['araucaria', 0.08], ['treeFern', 0.22], ['cycad', 0.25], ['bush', 0.4], ['rock', 0.12]],
  rim: [['bush', 0.5], ['cycad', 0.2], ['araucaria', 0.05], ['rock', 0.3]],
};
const CLEAR = 12; // metres about the route seen from above inside which nothing may stand taller than her path less 3 m

/** A seeded random number generator (mulberry32). */
export function seeded(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The steps that plant one section's ground (a generator for the build queue): returns a group with the cones and the boxes. */
export function* bankSteps({ terrain, index, route, ground, seed, materials }) {
  const { own, grid: { gx0, gz0, W } } = ground;
  const rng = seeded(seed);
  const cones = [];
  const boxes = [];
  const cameoPaths = [route.cameos.bank.path, route.cameos.rim.path];
  const nearCameo = (x, z) => cameoPaths.some(path => path.some(([px, pz]) => Math.hypot(px - x, pz - z) < 7));
  const near = {};
  const CELL = 10; // metres: one roll of the dice per 10 m square, at its own spot in it
  const per = Math.round(CELL / GRID);
  const cellsAcross = W - 1;
  const rows = own.length / cellsAcross;
  for (let j = 0; j < rows; j += per) {
    for (let i = 0; i < cellsAcross; i += per) {
      if (!own[j * cellsAcross + i]) continue;
      const x = (gx0 + i) * GRID + rng() * CELL;
      const z = (gz0 + j) * GRID + rng() * CELL;
      const w = terrain.where(x, z);
      let zone = null;
      if (w.e < 0.5) continue; // the water
      if (w.fen > 0.6) zone = 'fen';
      else if (w.e < 6 && w.gorge < 0.5) zone = 'edge';
      else if (w.gorge > 0.5 && w.e < 9) continue; // the walls
      else if (w.gorge > 0.5 && w.e < 32) zone = 'rim';
      else zone = 'valley';
      if (w.toPool < route.pool.radius + 2) continue;
      if (nearCameo(x, z)) continue;
      for (const [kind, chance] of ZONES[zone]) {
        if (rng() > chance) continue;
        const px = x + (rng() - 0.5) * 4;
        const pz = z + (rng() - 0.5) * 4;
        const y = terrain.heightAt(px, pz);
        if (kind === 'rock') {
          const size = 0.6 + rng() * 1.6;
          boxes.push([px, y + size * 0.3, pz, size * (1 + rng()), size, size * (0.8 + rng() * 0.6), rng() * Math.PI]);
          continue;
        }
        const [, [lo, hi], share] = PLANTS[kind];
        const height = lo + rng() * (hi - lo);
        const k = index.nearest(px, pz, CLEAR, near);
        if (k >= 0 && y + height > index.points[k].y - 3) continue; // she could fly into it
        cones.push([px, y, pz, height * share, height]);
      }
    }
    yield 'banks';
  }
  const group = new THREE.Group();
  group.name = 'Árdalur banks';
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  if (cones.length) {
    const geometry = new THREE.ConeGeometry(1, 1, 7, 1, true);
    geometry.translate(0, 0.5, 0);
    const mesh = new THREE.InstancedMesh(geometry, materials.plant, cones.length);
    cones.forEach(([x, y, z, r, h], i) => mesh.setMatrixAt(i, m.compose(p.set(x, y, z), q.identity(), s.set(r, h, r))));
    mesh.name = 'Árdalur plants (grey)';
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  if (boxes.length) {
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const mesh = new THREE.InstancedMesh(geometry, materials.rock, boxes.length);
    const up = new THREE.Vector3(0, 1, 0);
    boxes.forEach(([x, y, z, sx, sy, sz, turn], i) => mesh.setMatrixAt(i, m.compose(p.set(x, y, z), q.setFromAxisAngle(up, turn), s.set(sx, sy, sz))));
    mesh.name = 'Árdalur rocks (grey)';
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  return { group, plants: cones.length, rocks: boxes.length };
}

// ---------------------------------------------------------------------------------------------
// The real plants

// What grows where: [species, how many per 10 m by 10 m square]. The Fen round the snag is chapter 3's (golden reed, horsetails,
// moss hummocks, a swamp conifer now and then); the lazy reach's banks are reed and horsetail with ferns and stones, the rapids'
// banks stones; the valley is the forest, its understory only near the river (further up its sides only trees show from the air);
// the gorge's rim is bushes, cycads and rock; the lilies float near the banks of the lazy reach and round the far pool.
const REAL = {
  fen: [['horsetailReed', 1.0], ['horsetailTall', 0.3], ['mossHummock', 0.3], ['swampConifer', 0.05], ['bush', 0.08], ['deadSnag', 0.01]],
  edge: [['horsetailReed', 1.3], ['horsetailTall', 0.5], ['fern', 0.8], ['bush', 0.35], ['flowers', 0.6], ['mossHummock', 0.3], ['rockSmall', 0.4], ['rock', 0.15]],
  rapids: [['rock', 0.6], ['rockSmall', 0.8], ['horsetailTall', 0.3], ['fern', 0.3]],
  near: [['broadleaf', 0.12], ['araucaria', 0.04], ['treeFern', 0.2], ['cycad', 0.2], ['bush', 0.35], ['fern', 0.5], ['flowers', 0.3], ['rock', 0.08]],
  // by the animal groups (LOW): what the child sees over
  low: [['flowers', 1.0], ['fern', 0.6], ['mossHummock', 0.5], ['rockSmall', 0.4]],
  far: [['broadleaf', 0.16], ['araucaria', 0.07], ['treeFern', 0.08]],
  rim: [['bush', 0.4], ['cycad', 0.15], ['araucaria', 0.04], ['rock', 0.3], ['rockSmall', 0.3]],
  water: [['waterLily', 1.2]],
};
// The lush valley (chapter 4's flight, the owner's word of 2026-11-19: "miklu meira lush skóg"): a forest with glades, not grass with
// trees. createArdalur's `lush` turns it on (chapters/kafli4.js and the review chapter flug.js); without it the valley grows REAL as
// before (chapter 5 at the far pool, the 3D show flugedla3d).
//   REAL_LUSH   the zones' mixes: about 2.5 times the near and far zones' big trees, the understory twice as thick near the river
//               and some under the far trees too, and the Fen's own groves of swamp conifers (with a few broadleaves and tree ferns)
//               among its reed. Round an animal group (GROVE.view, on its side) and in the herd's meadow each zone keeps REAL's mix,
//               so the call shots' glades are as they were.
//   LUSH.takeOff  thick forest round the white snag: within `reach` m of it every Fen and valley cell has at least `thick` times its
//               mix's grove plants (fading out over `fade` m); her way out and up (CLEAR_OF_HER, HIGH), the take-off still's view
//               (VIEW) and the white tree's own patch (`treeless`) keep their room as everywhere.
//   LUSH.budget   a section's triangles at the finest level its plants are drawn at (GROVE.budget's measure), raised as far as the
//               measured frame allows (the trial's bench, 2026-11-19: uncapped, every frame of the flight was inside the tablet's
//               budget; a section's far plants are cards, so the measure overstates what it draws). It trims only the take-off's
//               section, its thinnest groves first (the take-off's forest counts as a grove's heart); the others cost 80k to 290k.
//   LUSH.belt     the forest on the horizon: beyond the corridor (terrain.js CORRIDOR), from `inner` to `outer` m from her path, below
//               the falls, a strip of ground (`cell` m, the valley's own paint, `sink` m under the land's height) and on it trees as
//               their cards (world/forest/cards.js), always cards, one a `spacing` m square at `chance` (`glade` of it in a glade of
//               the groves, where its edge also begins up to `ragged` m further out, so it is no straight wall), of the
//               valley's species (the Fen's swamp conifers in the Fen). Each section builds its own and shows it with its land;
//               hidden while the far land (far-land.js) shows, which stands in for it from the crest of E.
const REAL_LUSH = {
  ...REAL,
  fen: [['horsetailReed', 1.0], ['horsetailTall', 0.4], ['mossHummock', 0.3], ['swampConifer', 0.22], ['broadleaf', 0.05], ['treeFern', 0.08], ['bush', 0.22], ['cycad', 0.06], ['fern', 0.3], ['deadSnag', 0.01]],
  near: [['broadleaf', 0.3], ['araucaria', 0.1], ['treeFern', 0.4], ['cycad', 0.4], ['bush', 0.7], ['fern', 1.0], ['flowers', 0.45], ['rock', 0.08]],
  far: [['broadleaf', 0.4], ['araucaria', 0.17], ['treeFern', 0.16], ['bush', 0.3], ['cycad', 0.12]],
  rim: [['bush', 0.6], ['cycad', 0.25], ['araucaria', 0.07], ['rock', 0.3], ['rockSmall', 0.3]],
};
export const LUSH = {
  real: REAL_LUSH,
  takeOff: { reach: 130, fade: 40, thick: 2.2 },
  budget: 400000,
  belt: {
    inner: 152, ragged: 45, outer: 300, cell: 10, sink: 0.35, spacing: 7.5, chance: 0.85, glade: 0.45,
    mix: [['broadleaf', 0.5], ['araucaria', 0.3], ['treeFern', 0.2]], fen: [['swampConifer', 0.7], ['broadleaf', 0.3]],
  },
};
/** The zones' mixes as REAL has them, to compare (tests). */
export const REAL_MIX = REAL;
const SCALE = {
  broadleaf: [0.9, 1.2], araucaria: [0.75, 1.0], swampConifer: [0.9, 1.15], deadSnag: [0.7, 1.0], treeFern: [0.9, 1.4], cycad: [0.9, 1.3],
  bush: [0.9, 1.4], fern: [1.0, 1.6], horsetailReed: [0.9, 1.3], horsetailTall: [0.9, 1.2], rock: [0.8, 2.2], rockSmall: [0.8, 1.6],
  mossHummock: [0.8, 1.3], waterLily: [0.8, 1.2], flowers: [0.9, 1.4],
};
// The banks of the river up to the gorge, green all along: every `step` metres up each bank a plant may stand in each row (metres
// from the water's edge), at `chance`, `jitter` metres either way along, of the mix of the bank's zone (REAL.edge, REAL.rapids), but
// where a plant already stands within `near` metres (seen from above, in x and in z).
const BANK = { step: 2.5, rows: [[0.6, 3.4], [3.2, 6.4]], chance: 0.85, jitter: 1.0, near: 2.0 };
/** Within `reach` metres of an animal group, on its side of the river, nothing taller than `height` grows (REAL.low there). */
export const LOW = { reach: 10, height: 0.6 };
/**
 * The still shots' views (engine/camera/flight-camera.js stillViews, spec 6): nothing taller than `tall` within `near` metres of a
 * camera (seen from above), and nothing within `gap` metres of a line from a camera to what it looks at.
 */
export const VIEW = { near: 6, tall: 0.5, gap: 1 };
const VIEW_STEP = 0.25; // metres between the points of a line of sight a plant is measured from (and VIEW_STEP / 2 more kept clear)

/** The views' lines of sight, each with its precomputed direction and bounds. */
function linesOf(views) {
  return views.flatMap(v => v.looks.map(b => {
    const a = v.position;
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    return {
      a, dx, dy, dz, lenSqXZ: dx * dx + dz * dz,
      minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x),
      minY: Math.min(a.y, b.y), maxY: Math.max(a.y, b.y),
      minZ: Math.min(a.z, b.z), maxZ: Math.max(a.z, b.z),
    };
  }));
}

/** True when a plant at (x, y, z), `r` round and `h` tall, stands in a still shot's view: tall by its camera, or by a line of sight. */
function inView(views, lines, x, y, z, r, h) {
  if (h > VIEW.tall && views.some(v => Math.hypot(v.position.x - x, v.position.z - z) <= VIEW.near)) return true;
  const limit = VIEW.gap + VIEW_STEP / 2;
  const limitSq = limit * limit;
  const reach = r + VIEW.gap + VIEW_STEP;
  const maxRhoSq = (r + limit) * (r + limit);
  const top = y + h;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (x < l.minX - reach || x > l.maxX + reach || z < l.minZ - reach || z > l.maxZ + reach) continue;
    if (l.maxY < y - limit || l.minY > top + limit) continue;
    const { a, dx, dy, dz, lenSqXZ } = l;
    const ox = a.x - x, oz = a.z - z;
    // Closest point to the vertical axis in XZ; rejects lines that stay outside radius + limit everywhere
    const fXZ = lenSqXZ > 1e-12 ? Math.min(1, Math.max(0, -(ox * dx + oz * dz) / lenSqXZ)) : 0;
    const px = ox + dx * fXZ, pz = oz + dz * fXZ;
    if (px * px + pz * pz >= maxRhoSq) continue;
    const py = a.y + dy * fXZ;
    const acrossXZ = Math.max(0, Math.hypot(px, pz) - r);
    const upXZ = py < y ? y - py : py > top ? py - top : 0;
    if (acrossXZ * acrossXZ + upXZ * upXZ < limitSq) return true;
    if (upXZ === 0 || Math.abs(dy) <= 1e-12) continue;
    // Convex 1D distance² reaches its minimum between fXZ and the clamped vertical slab [fLo, fHi]
    const t0 = (y - a.y) / dy, t1 = (top - a.y) / dy;
    const fLo = Math.min(1, Math.max(0, Math.min(t0, t1)));
    const fHi = Math.min(1, Math.max(0, Math.max(t0, t1)));
    let lo, hi, fEdge;
    if (fXZ < fLo) { lo = fXZ; hi = fEdge = fLo; }
    else if (fXZ > fHi) { lo = fEdge = fHi; hi = fXZ; }
    else continue;
    const ex = ox + dx * fEdge, ez = oz + dz * fEdge, ey = a.y + dy * fEdge;
    const eAcross = Math.max(0, Math.hypot(ex, ez) - r);
    const eUp = ey < y ? y - ey : ey > top ? ey - top : 0;
    if (eAcross * eAcross + eUp * eUp < limitSq) return true;
    // Bisect on the monotonic derivative of the convex distance² over the shoulder interval
    for (let step = 0; step < 10; step++) {
      const m = 0.5 * (lo + hi);
      const sx = ox + dx * m, sz = oz + dz * m, sy = a.y + dy * m;
      const rho = Math.hypot(sx, sz);
      const across = Math.max(0, rho - r);
      const up = sy < y ? y - sy : sy > top ? sy - top : 0;
      if (across * across + up * up < limitSq) return true;
      const hGrad = rho > r ? ((rho - r) / rho) * (sx * dx + sz * dz) : 0;
      const vGrad = sy < y ? (sy - y) * dy : sy > top ? (sy - top) * dy : 0;
      if (hGrad + vGrad > 0) hi = m;
      else lo = m;
    }
  }
  return false;
}
/** inView for `views`, as one test: (x, y, z, r, h) -> true when a plant there would stand in a still shot's view (belt.js). */
export function viewKeeper(views) {
  const lines = linesOf(views);
  return (x, y, z, r, h) => inView(views, lines, x, y, z, r, h);
}
const UNDERSTORY_REACH = 60; // m from the water's edge beyond which only trees grow

// The groves (spec 5, the forest): the trees of the valley's sides and of the land above the falls grow in groves, thick at their
// hearts, with open glades between, where the animals are seen. groveAt is a seeded value noise of blobs about GROVE.cell metres
// across (a finer one roughens their edges), stretched so about 45 % of the land is grove (0.5 or more). The grove plants (the trees,
// the cycads and the bushes) are not more than an even forest's, only gathered (the tablet's budget): a plant's chance is its zone's
// times thickAt(groveAt), low + high * groveAt², scaled in each section to 1 on the mean over its near and far cells (at most `most`
// times, for a section nearly all glade), so a grove's heart is about 3 times as thick as the even forest and a glade nearly open.
// Where the groves still gather more than a section may draw (`budget` triangles, the plants at their finest level, the forest's
// test), the grove plants where it is thinnest go first, so the glades open further and the groves keep their hearts. Round each
// animal group no tree grows within `view` metres on its side of the river, so the child sees it from the river with open land behind.
export const GROVE = { cell: 60, fine: 25, roughness: 0.22, share: 0.53, stretch: 2.4, low: 0.05, high: 3.2, most: 2, view: 25, budget: 145000 };
const GROVE_PLANTS = new Set(['broadleaf', 'araucaria', 'treeFern', 'swampConifer', 'deadSnag', 'cycad', 'bush']);
/** How many times its zone's chance a grove plant has where groveAt is g (before the section's scaling). */
export const thickAt = g => GROVE.low + GROVE.high * g * g;
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => k * k * (3 - 2 * k);
function lattice(i, j, seed) {
  const s = Math.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
function valueNoise(x, z, cell, seed) {
  const gx = x / cell, gz = z / cell;
  const i = Math.floor(gx), j = Math.floor(gz);
  const sx = ease(gx - i), sz = ease(gz - j);
  return lerp(lerp(lattice(i, j, seed), lattice(i + 1, j, seed), sx), lerp(lattice(i, j + 1, seed), lattice(i + 1, j + 1, seed), sx), sz);
}
/** How much (x, z) is grove (0 to 1): 0.5 or more in a grove, 0.2 or less in a glade. `seed` is the valley's. */
export function groveAt(x, z, seed = 4) {
  const n = (1 - GROVE.roughness) * valueNoise(x, z, GROVE.cell, seed) + GROVE.roughness * valueNoise(x, z, GROVE.fine, seed + 17);
  return ease(Math.min(1, Math.max(0, (n - GROVE.share) * GROVE.stretch + 0.5)));
}
const FEN_FULL = 40; // m from her path within which the Fen grows as thick as it does at the snag; beyond, FEN_FAR of that
const FEN_FAR = 0.35;
const FINE = 30; // m from her path within which a plant has its middle detail level for when the camera comes near; beyond, only the coarse one
const ONE_LEVEL = new Set(['rock', 'rockSmall', 'mossHummock']); // their middle level is cheap enough anywhere
/** The shape a prop (what an animal sits on, plantSteps `props`) is drawn as far off: its card's picture, if its species has one. */
export const propFarModel = (library, prop) => library.get(prop.name, prop.variant, ONE_LEVEL.has(prop.name) ? 1 : 2, prop.shape ?? {});
// A plant with neither a card nor a cut of its own (batch.js CULL_DISTANCE: the rocks, a log) grows in from nothing at FAR_CUT m and is
// whole from 80 % of it (batch.js GROW), so it never comes with its section all at once: index.js shows a section before any of its
// plants is that near.
export const FAR_CUT = 160;
const LANE = 4; // m she may be steered aside (route.lanes)
export const CLEAR_OF_HER = 3.5; // m between a plant (its crown counted) and her path at any steer: a little more than the 3 m the test asks
const SNAG_CLEAR = 4; // m round the white snag's foot
const PERCHED = 8; // m round the snag within which her path is hers on its top and as she leaps from it (she is under HIGH from 5 m out)
// High over the land (F and G: her path HIGH m or more over the ground under it) no tree's crown may come within UNDER m under her
// path within ASIDE m of it seen from above: the chase camera, above and behind her, would see a crown, not the land.
export const HIGH = 12;
const UNDER = 9.5;
const ASIDE = 14.5;
const TREES = new Set(['broadleaf', 'araucaria', 'treeFern', 'swampConifer', 'deadSnag']);
const highOf = new WeakMap(); // the route index's samples where she flies high over dry land, worked out once

/** The samples of her path that are HIGH m or more over dry land (not the river, not the pool): [{ x, y, z }]. */
export function highOverLand(index, terrain, route) {
  if (highOf.has(index)) return highOf.get(index);
  const list = index.points.filter(q => {
    const w = terrain.where(q.x, q.z);
    return q.y - terrain.heightAt(q.x, q.z) >= HIGH && w.e > 0 && w.toPool > route.pool.radius;
  });
  highOf.set(index, list);
  return list;
}

/** True when a tree with its top at `top` and its crown `r` round its foot at (x, z) would rise into the view under her (HIGH). */
function underHer(high, x, z, top, r) {
  const reach = ASIDE + r;
  for (const q of high) {
    if (Math.abs(q.x - x) >= reach || Math.abs(q.z - z) >= reach) continue;
    if (Math.hypot(q.x - x, q.z - z) - r < ASIDE && q.y - top < UNDER) return true;
  }
  return false;
}

/** How far a placed model reaches round its foot (its crown counted) and how tall it is, in metres. */
export function bodyOf(model, scale) {
  const crown = model.crown ? Math.hypot(model.crown.c[0], model.crown.c[2]) + model.crown.r : 0;
  return { r: Math.max(model.radius, crown) * scale, h: model.height * scale };
}

/** True when a plant standing at (x, y, z), `r` round and `h` tall, would come within CLEAR_OF_HER of her path at any steer. */
function inHerWay(index, x, y, z, r, h, near) {
  const k = index.nearest(x, z, LANE + r + CLEAR_OF_HER + 1, near);
  if (k < 0) return false;
  for (let j = Math.max(0, k - 60); j <= Math.min(index.points.length - 1, k + 60); j++) {
    const q = index.points[j];
    const across = Math.hypot(q.x - x, q.z - z) - LANE - r;
    if (across > CLEAR_OF_HER) continue;
    const up = Math.max(0, y - q.y, q.y - (y + h));
    if (Math.hypot(Math.max(0, across), up) < CLEAR_OF_HER) return true;
  }
  return false;
}

/**
 * The outcrops of the land above the falls (route.land.outcrops: [x, z, scale]) as rock props for plantSteps, each on the ground,
 * and where nothing else grows round them. Returns { props, clear }.
 */
export function outcropProps(route, heightAt) {
  const props = [];
  const clear = [];
  (route.land?.outcrops ?? []).forEach(([x, z, scale], i) => {
    props.push({ name: 'rock', variant: i % FOREST.trees.variants.rock, x, y: heightAt(x, z), z, rot: i * 2.39, scale });
    clear.push({ x, z, r: 1.2 * scale });
  });
  return { props, clear };
}

/**
 * The steps that grow one section's real plants (a generator for the build queue). `library` is the forest's species library (one
 * for the whole valley, so each shape is made once), `materials` { solid, thin } (look.js: createPlantMaterials), `props` what the
 * animals sit on and `clear` where nothing else may grow (animals.js: the lily pads, the log, the stone, round each critter; a circle
 * with `over` keeps out only plants taller than that, as life.js's herd's ways), `low`
 * the animal groups ({ x, z, side }) round which only low plants grow (LOW), `views` the still shots' (VIEW), `atlas` and `cards`
 * the far trees' pictures and their material (world/forest/cards.js: a tree that has one is drawn as it far off), `grove` the
 * valley's seed for its groves (groveAt: the trees of the near and far zones grow thick in them, thin in the glades). `trees` are a
 * chapter's own trees ([{ name, variant, x, z, rot, scale, models }], the models its own, finest first as a placement's: chapter 4 has the white tree's patch
 * stand round the valley's snag as it stands round its own, so the trees behind her stay as the place changes): each stands as it
 * is given where the valley lets a tree stand (not in water or on a steep, not in her way or under her, not in a still shot's view
 * or where something is kept clear), and no tree of the valley's own grows within a `treeless` circle ({ x, z, r }). Returns { group,
 * placements, meshes, left }: the placements as the forest's (world/forest/plan.js), the meshes merged a section at a time, and
 * the `trees` of this section that may not stand ({ name, x, z, why }). `finest(x, z)`, if given, says where a tree has its finest leaves
 * too (index.js `fresh`): where each stands, and what it costs its section, is settled without them.
 */
export function* plantSteps({ terrain, index, route, ground, seed, library, materials, props = [], clear = [], low = [], views = [], atlas = null, cards = null, grove = null, trees = [], treeless = [], lush = null, finest: near0 = null }) {
  const MIX = lush ? lush.real : REAL;
  const lines = linesOf(views);
  const meadow = route.land?.meadow ?? null;
  const { own, grid: { gx0, gz0, W } } = ground;
  const rng = seeded(seed);
  const range = ([lo, hi]) => lo + rng() * (hi - lo);
  const cameoPaths = [route.cameos.bank.path, route.cameos.rim.path];
  const nearCameo = (x, z) => cameoPaths.some(path => path.some(([px, pz]) => Math.hypot(px - x, pz - z) < 7));
  const steep = (x, z) => {
    const gx = terrain.heightAt(x + 1, z) - terrain.heightAt(x - 1, z);
    const gz = terrain.heightAt(x, z + 1) - terrain.heightAt(x, z - 1);
    return Math.hypot(gx, gz) / 2 > 0.75;
  };
  const near = {};
  const high = highOverLand(index, terrain, route);
  const placements = [];
  const CELL = 10;
  const per = Math.round(CELL / GRID);
  const cellsAcross = W - 1;
  const rows = own.length / cellsAcross;
  const { pool } = route;
  /** True within LOW.reach of an animal group, on its side of the river. */
  const lowAt = (x, z) => low.some(c => Math.abs(c.x - x) <= LOW.reach && Math.abs(c.z - z) <= LOW.reach
    && Math.hypot(c.x - x, c.z - z) <= LOW.reach && terrain.where(x, z).side === c.side);
  /** True within GROVE.view of an animal group, on its side of the river: no tree there, so it is seen with open land behind it. */
  const openAt = (x, z) => low.some(c => Math.abs(c.x - x) < GROVE.view && Math.abs(c.z - z) < GROVE.view
    && Math.hypot(c.x - x, c.z - z) < GROVE.view && terrain.where(x, z).side === c.side);
  /** Grows one `name` at (px, pz) if it may stand there (`sky` its share of the sky, `d` its river distance, `grove` its thickAt). */
  function* grow(name, px, pz, sky, d, grove = null) {
    let scale = range(SCALE[name]);
    const variant = Math.floor(rng() * FOREST.trees.variants[name]);
    const rot = rng() * Math.PI * 2;
    const phase = rng();
    let y;
    if (name === 'waterLily') {
      const wp = terrain.where(px, pz);
      const inPool = wp.toPool < pool.radius - 1.5;
      if (!inPool && !(wp.e < -0.5 && wp.e > -4.5 && wp.d < RAPIDS.from - 10)) return;
      y = (inPool ? pool.level : route.river.at(wp.d).level) + 0.012;
    } else {
      if (terrain.where(px, pz).e < 0.3 || steep(px, pz)) return;
      if (Math.hypot(px - route.tree[0], pz - route.tree[2]) < SNAG_CLEAR) return;
      if (TREES.has(name) && treeless.some(c => Math.hypot(px - c.x, pz - c.z) < c.r)) return; // a chapter's own trees stand there
      y = terrain.heightAt(px, pz);
    }
    const coarse = yield* library.getSteps(name, variant, 2, {});
    const one = ONE_LEVEL.has(name);
    const fine = !one && index.nearest(px, pz, FINE, near) >= 0;
    const middle = one || fine ? yield* library.getSteps(name, variant, 1, {}) : null;
    if (name !== 'waterLily' && lowAt(px, pz)) {
      // by an animal group: only what can be drawn low, and drawn so
      const tall = Math.max(coarse.height, middle?.height ?? 0);
      if (LOW.height / tall < 0.6) return;
      scale = Math.min(scale, (LOW.height * 0.98) / tall);
    }
    const body = bodyOf(coarse, scale);
    if (inHerWay(index, px, y, pz, body.r, body.h, near)) return;
    // an animal or what it sits on; a circle with `over` keeps out only what stands taller than that (the herd's way: its grass stays)
    const standing = Math.max(coarse.height, middle?.height ?? 0) * scale;
    if (clear.some(c => (c.over === undefined || standing > c.over) && Math.hypot(px - c.x, pz - c.z) < c.r + body.r)) return;
    if (TREES.has(name) && underHer(high, px, pz, y + body.h, body.r)) return;
    if (TREES.has(name) && meadow && Math.hypot(px - meadow[0], pz - meadow[1]) < meadow[2] + body.r) return; // the herd's open meadow
    if (TREES.has(name) && openAt(px, pz)) return; // a group's glade
    const models = fine ? [{ level: 1, model: middle }, { level: 2, model: coarse }] : [{ level: one ? 1 : 2, model: one ? middle : coarse }];
    const model = models[0].model;
    const drawn = bodyOf(model, scale);
    if (inView(views, lines, px, y - (model.sink ?? 0) * scale, pz, Math.max(drawn.r, body.r), Math.max(drawn.h, body.h))) return; // a still shot sees past it
    placements.push({
      name, model, models, variant, lod: models[0].level, x: px, y: y - (model.sink ?? 0) * scale, z: pz, rot, scale, phase,
      band: fine ? 'near' : 'far', sector: aboveTheFalls(route, d) ? ABOVE_SECTOR : 0, sky, d, card: atlas?.card(name, variant) ?? null,
      ...(grove === null ? {} : { grove }),
    });
  }
  // first each own cell's spot and zone, then the groves' scaling in this section: thickAt over its near and far cells (weighed by
  // their grove plants) is no more than 1 on the mean, so it has no more grove plants than an even forest would (the budget); a
  // section that is mostly glade keeps its groves as thick as anywhere
  const cells = [];
  let groveSum = 0, groveBase = 0;
  for (let j = 0; j < rows; j += per) {
    for (let i = 0; i < cellsAcross; i += per) {
      if (!own[j * cellsAcross + i]) continue;
      const x = (gx0 + i) * GRID + rng() * CELL;
      const z = (gz0 + j) * GRID + rng() * CELL;
      const w = terrain.where(x, z);
      let zone;
      if (w.toPool < pool.radius - 1.5) zone = w.toPool > pool.radius - 7 ? 'water' : null;
      else if (w.toPool < pool.radius + 5) zone = 'edge';
      else if (w.e < -0.5) zone = w.d < RAPIDS.from - 10 && w.e > -4.5 ? 'water' : null;
      else if (w.fen > 0.6) zone = 'fen';
      else if (w.gorge > 0.5 && w.e < 9) zone = null; // the walls
      else if (w.e < 6) zone = w.d < RAPIDS.from ? 'edge' : 'rapids';
      else if (w.gorge > 0.5 && w.e < 32) zone = 'rim';
      else zone = w.e < UNDERSTORY_REACH ? 'near' : 'far';
      if (!zone || nearCameo(x, z)) continue;
      // the lush valley's mixes, but where the call shots' glades and the herd's meadow are: there each zone keeps REAL's
      const mix = lush && !openAt(x, z) && !(meadow && Math.hypot(x - meadow[0], z - meadow[1]) < meadow[2] + GROVE.view) ? MIX : REAL;
      const grown = grove !== null && (zone === 'near' || zone === 'far' || (lush && zone === 'fen'));
      const g = grown ? thickAt(groveAt(x, z, grove)) : null;
      if (g !== null) {
        const base = mix[zone].reduce((sum, [name, chance]) => sum + (GROVE_PLANTS.has(name) ? chance : 0), 0);
        groveSum += g * base;
        groveBase += base;
      }
      cells.push({ x, z, w, zone, g, j, mix });
    }
    yield 'plants';
  }
  const groveScale = groveSum > 0 ? Math.min(GROVE.most, groveBase / groveSum) : 1;
  // the lush valley's thick forest round the white snag (LUSH.takeOff): at least `thick` times the mix's grove plants there
  const takeOff = (x, z) => {
    if (!lush?.takeOff) return 0;
    const { reach, fade, thick } = lush.takeOff;
    const d = Math.hypot(x - route.tree[0], z - route.tree[2]);
    if (d >= reach + fade || treeless.some(c => Math.hypot(x - c.x, z - c.z) < c.r)) return 0; // the white tree's patch is as it was
    return thick * (1 - Math.min(1, Math.max(0, (d - reach) / fade)));
  };
  let row = cells[0]?.j;
  for (const { x, z, w, zone, g, j, mix } of cells) {
    if (j !== row) {
      row = j;
      yield 'plants';
    }
    // the Fen's far reed is sparser (as chapter 2's Fen has it): a few pixels a blade, it reads by the gold of the ground under it
    // (the lush Fen's groves are not: far off they are cards)
    const thin = zone === 'fen' && index.nearest(x, z, FEN_FULL, near) < 0 ? FEN_FAR : 1;
    // the trees of the valley's sides grow in groves (GROVE): thick in them, nearly none in the glades between
    const round = mix === REAL ? 0 : takeOff(x, z);
    const thick = Math.max(g === null ? 1 : groveScale * g, round);
    // (a plant of the take-off's forest counts as a grove's heart for the budget: the thinnest groves go first, not it)
    const heart = round > 0 ? Math.max(g ?? 0, (thickAt(1) * round) / lush.takeOff.thick) : g;
    for (const [name, base] of mix[zone]) {
      const grovePlant = GROVE_PLANTS.has(name);
      const chance = base * (lush && grovePlant ? 1 : thin) * (grovePlant ? thick : 1);
      const count = Math.floor(chance) + (rng() < chance % 1 ? 1 : 0);
      const gathered = heart !== null && GROVE_PLANTS.has(name) ? heart : null;
      for (let c = 0; c < count; c++) yield* grow(name, x + (rng() - 0.5) * 6, z + (rng() - 0.5) * 6, zone === 'fen' ? FEN.sky : 0.9, w.d, gathered);
    }
  }
  yield 'plants';
  // the banks, green all along up to the gorge (BANK): in each row a plant every step or so, of the bank's mix (low by the animals)
  const ownAt = (x, z) => {
    const i = Math.floor(x / GRID) - gx0;
    const j = Math.floor(z / GRID) - gz0;
    return i >= 0 && j >= 0 && i < cellsAcross && j < rows && own[j * cellsAcross + i];
  };
  const pick = mix => {
    let r = rng() * mix.reduce((sum, [, weight]) => sum + weight, 0);
    for (const [name, weight] of mix) if ((r -= weight) < 0) return name;
    return mix.at(-1)[0];
  };
  for (let d = 0; d < route.gorge.from; d += BANK.step) {
    const r = route.river.at(d);
    for (const side of [-1, 1]) {
      for (const [e0, e1] of BANK.rows) {
        const middle = r.half + (e0 + e1) / 2;
        const mx = r.x - r.dir[1] * side * middle;
        const mz = r.z + r.dir[0] * side * middle;
        if (!ownAt(mx, mz)) continue;
        if (placements.some(p => p.name !== 'waterLily' && Math.abs(p.x - mx) < BANK.near && Math.abs(p.z - mz) < BANK.near)) continue; // green already
        if (rng() >= BANK.chance) continue;
        const at = route.river.at(Math.max(0, d + (rng() - 0.5) * 2 * BANK.jitter));
        const out = at.half + e0 + rng() * (e1 - e0);
        const px = at.x - at.dir[1] * side * out;
        const pz = at.z + at.dir[0] * side * out;
        const w = terrain.where(px, pz);
        if (w.gorge > 0.5 || w.toPool < pool.radius + 5 || nearCameo(px, pz)) continue;
        const mix = lowAt(px, pz) ? REAL.low : w.d < RAPIDS.from ? REAL.edge : REAL.rapids;
        yield* grow(pick(mix), px, pz, w.fen > 0.6 ? FEN.sky : 0.9, w.d);
      }
    }
    if (Math.round(d / BANK.step) % 8 === 7) yield 'banks';
  }
  // what the animals sit on, those that stand in this section's own cells
  for (const prop of props) {
    const i = Math.floor(prop.x / GRID) - gx0;
    const j = Math.floor(prop.z / GRID) - gz0;
    if (i < 0 || j < 0 || i >= cellsAcross || j >= rows || !own[j * cellsAcross + i]) continue;
    const middle = yield* library.getSteps(prop.name, prop.variant, 1, prop.shape ?? {}); // a prop's `shape`: its species' own options
    const models = ONE_LEVEL.has(prop.name) ? [{ level: 1, model: middle }]
      : [{ level: 1, model: middle }, { level: 2, model: yield* library.getSteps(prop.name, prop.variant, 2, prop.shape ?? {}) }];
    const d = terrain.where(prop.x, prop.z).d;
    placements.push({
      name: prop.name, model: middle, models, variant: prop.variant, lod: 1, x: prop.x, y: prop.y - (middle.sink ?? 0) * prop.scale, z: prop.z,
      rot: prop.rot, scale: prop.scale, phase: prop.phase ?? 0.5, band: 'near', sector: aboveTheFalls(route, d) ? ABOVE_SECTOR : 0, sky: 0.9, d,
      card: atlas?.cardOf?.(models.at(-1).model) ?? null, ...(prop.shape ? { shape: prop.shape } : {}),
    });
  }
  // a chapter's own trees, those that stand in this section's own cells: each as it is given, where the valley lets a tree stand.
  // Her path is high over the land where she sits on the snag too (13 m), and no chase camera looks down on her there: round the
  // snag they stand under her as they stood (the take-off's still shot and her way out keep their own room: inView, inHerWay).
  const left = [];
  const highAway = trees.length ? high.filter(q => Math.hypot(q.x - route.tree[0], q.z - route.tree[2]) > PERCHED) : high;
  for (const tree of trees) {
    const i = Math.floor(tree.x / GRID) - gx0;
    const j = Math.floor(tree.z / GRID) - gz0;
    if (i < 0 || j < 0 || i >= cellsAcross || j >= rows || !own[j * cellsAcross + i]) continue;
    const { name, models, scale, x, z } = tree;
    const { model } = models[0];
    const y = terrain.heightAt(x, z);
    const body = bodyOf(model, scale);
    const w = terrain.where(x, z);
    const why = w.e < 0.3 ? 'water' : steep(x, z) ? 'steep'
      : Math.hypot(x - route.tree[0], z - route.tree[2]) < SNAG_CLEAR ? 'the snag'
        : inHerWay(index, x, y, z, body.r, body.h, near) ? 'her way'
          : clear.some(c => (c.over === undefined || body.h > c.over) && Math.hypot(x - c.x, z - c.z) < c.r + body.r) ? 'kept clear'
            : underHer(highAway, x, z, y + body.h, body.r) ? 'under her'
              : inView(views, lines, x, y - (model.sink ?? 0) * scale, z, body.r, body.h) ? 'a still shot' : null;
    if (why) {
      left.push({ name, x, z, why });
      continue;
    }
    placements.push({
      name, model, models, variant: tree.variant, lod: models[0].level, x, y: y - (model.sink ?? 0) * scale, z,
      rot: tree.rot, scale, phase: tree.phase ?? 0.5, band: 'near', sector: aboveTheFalls(route, w.d) ? ABOVE_SECTOR : 0, sky: tree.sky ?? FEN.sky, d: w.d,
      card: atlas?.cardOf?.(models.at(-1).model) ?? null, own: true, // (index.js puts its far shape in the atlas)
    });
  }
  // the budget: the grove plants where the grove is thinnest go first while the section would draw more than GROVE.budget
  const finest = p => { const m = p.models[0].model; return (m.solid ? m.solid.triangles : 0) + (m.thin ? m.thin.triangles : 0); };
  const groundIndex = ground.mesh?.geometry?.index;
  // (a chapter's own trees are not the groves' to pay for: the valley keeps its groves as they are without them)
  let cost = (groundIndex ? groundIndex.count / 3 : 0) + placements.reduce((sum, p) => sum + (p.own ? 0 : finest(p)), 0);
  const budget = lush ? lush.budget : GROVE.budget;
  if (cost > budget) {
    const drop = new Set();
    for (const p of placements.filter(q => q.grove !== undefined).sort((a, b) => a.grove - b.grove)) {
      if (cost <= budget) break;
      drop.add(p);
      cost -= finest(p);
    }
    for (let k = placements.length - 1; k >= 0; k--) if (drop.has(placements[k])) placements.splice(k, 1);
  }
  if (near0) {
    for (const p of placements) {
      if (!TREES.has(p.name) || p.own || !near0(p.x, p.z)) continue;
      const finer = [];
      for (const level of [0, 1]) if (level < p.models[0].level) finer.push({ level, model: yield* library.getSteps(p.name, p.variant, level, p.shape ?? {}) });
      p.models = [...finer, ...p.models];
    }
  }
  // what has no card and no cut grows in from far off (FAR_CUT)
  for (const p of placements) if (!p.card && !CULL_DISTANCE[p.name]) p.cut = FAR_CUT;
  const batcher = createBatcher();
  for (const p of placements) batcher.add(p);
  // each merged mesh draws its plants near to far as the flight sees them (on down the river, then out from it), so early depth
  // testing rejects the foliage behind; the ground draws after the plants (index.js), under the crowns only where it shows
  const nearToFar = new Map();
  placements.forEach((p, k) => {
    nearToFar.set(p, p.d + Math.max(0, terrain.where(p.x, p.z).e));
  });
  yield 'order';
  const { meshes } = yield* batcher.buildSteps(bucket => ({
    material: bucket.kind === 'thin' ? materials.thin : materials.solid, receiveShadow: true, renderOrder: 3,
    // the trees in the band round cardFrom, fading into their cards (world/forest/batch.js CARD_BAND)
    fadeMaterial: cards ? (bucket.kind === 'thin' ? materials.thinFade : materials.solidFade) : null,
  }), { order: p => nearToFar.get(p), cards: cards ? { material: cards, renderOrder: 3 } : null });
  const group = new THREE.Group();
  group.name = 'Árdalur plants';
  for (const mesh of meshes) {
    mesh.name = mesh.name.replace('Forest', 'Árdalur');
    group.add(mesh);
  }
  return { group, placements, meshes, left };
}

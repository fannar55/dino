// The lake crossing in Chapter 2 (scenes 3–7). The location keeps the ID "siki" for the book and existing saves.
// The trail ends at the tip of a wooded headland. The berry hummocks and Þórseðla are on an island out in open water.
//   SIKI_LAYOUT, SIKI_SHOTS   the place (engine/locations.js) and the camera shots set in it
//   SIKI_PATH, SIKI_WALK      the path as it comes to the water, and Mosi's walk down it to MOSI_BANK
//   MOSI_BANK, UGGEDLA_REED, FISHING_SPOTS, FERRY_LINE, MOSI_SWIM_LINE, HUMMOCK, UGGEDLA_DROP, THORSEDLA_FAR   the named points the scenes use
//   arriveInSiki(s, c)        under the black: the trail let go of, Mosi at the path's start, Uggeðla lying low, Þórseðla far off and alive
//   berriesAtTheHummocks(world)   the berry bushes behind the hummocks (a picture: nothing to pick here)
// `c` is the chapter's shared state (kafli2.js).
//
// Metres, +Y up, north is -Z, headings in degrees (0 faces +X, 90 faces +Z). The late morning sun (engine/looks.js: lateMorning) stands
// in the west-south-west, heading 150. The numbers are written in the path's own frame, `ahead(a, b)`: a metres along the path as it
// comes to the water (heading 35, south-east) from MOSI_BANK, and b metres to the left of it (north-east); `ahead` gives the world
// [x, z], so MOSI_BANK is its origin. Points are { position: [x, 0, z], heading } (y is the ground: actors stand on it), lines are
// [x, z].
//
// The reeds sit on a submerged shelf a short way beyond the end of the trail. The ferry passes the tip of that shelf,
// with Mosi on her left. The two paths and the camera follow the swimmers independently of the lake bed.
import * as THREE from 'three';
import { seededRandom } from '../engine/random.js';
import { waterShape } from '../world/props/water.js';
import { createBerryBushes } from '../world/props/berries.js';
import { lieLow, uggedlaLife } from './kafli2-uggedla.js';
import { lakeBanks } from './kafli2-banks.js';

// ---------------------------------------------------------------------------------------------
// The frame

const rad = THREE.MathUtils.degToRad;
const PATH_HEADING = 35;
const AHEAD = [Math.cos(rad(PATH_HEADING)), Math.sin(rad(PATH_HEADING))]; // down the path to the water
const LEFT = [AHEAD[1], -AHEAD[0]];
const round = v => Math.round(v * 10) / 10;
/** The world [x, z] of the point `a` m along the path from MOSI_BANK and `b` m to its left. */
const ahead = (a, b) => [round(a * AHEAD[0] + b * LEFT[0]), round(a * AHEAD[1] + b * LEFT[1])];
/** The same as a camera position or target: [x, y, z] with y the height in metres. */
const eye = (a, b, height) => { const [x, z] = ahead(a, b); return [x, height, z]; };
/** A named place: { position: [x, 0, z], heading }. */
const spot = (a, b, heading) => { const [x, z] = ahead(a, b); return { position: [x, 0, z], heading }; };

// ---------------------------------------------------------------------------------------------
// The path and the water

// A worn path runs out into the shallows. The tip of the headland is just beyond Mosi's nose.
export const SIKI_PATH = [[-14, -1.0], [-8, 0.8], [-4, 0.6], [0, 0], [4.8, 0], [9.4, 0]].map(([a, b]) => ahead(a, b));
export const SIKI_WALK = SIKI_PATH.slice(0, 4); // from where Síkið begins to MOSI_BANK: Mosi's walk

// A single broad basin, well over 100 m across. The first disk joins the mainland. The other is
// surrounded by deep, still water even behind the trees. There is no bank alongside the crossing.
const headland = { center: ahead(-18, 0), radius: 22.35 };
export const BERRY_ISLAND = { center: [62, 43], radius: 21.5 };
const smoothstep = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
function lakeDepth(x, z) {
  // A compact submerged shelf supports the reed clumps, with deep water in front for the fish.
  const along = x * AHEAD[0] + z * AHEAD[1] - 13.4;
  const across = x * LEFT[0] + z * LEFT[1] + 2;
  const edge = Math.max(Math.abs(along), Math.abs(across) - 7.8);
  return 0.4 + 0.75 * smoothstep(1, 3, edge) + 5.85 * smoothstep(3.2, 4.45, edge);
}
const SIKI_WATER = {
  pools: [{ center: ahead(48, 0), radius: 70, depth: lakeDepth }],
  islands: [headland, BERRY_ISLAND],
  bankWidth: 2.1,
};
const SHAPE = waterShape(SIKI_WATER);
/** How deep the water is at [x, z] on the ground the forest digs (0 on dry ground). */
const depthAt = ([x, z]) => (SHAPE.signedAt(x, z) < 0 ? Math.max(0, SHAPE.level - SHAPE.bedAt(x, z)) : 0);

// ---------------------------------------------------------------------------------------------
// The points the scenes use

/** Mosi stops on the bank where the path goes under, his nose at the water, facing the way he came down. */
export const MOSI_BANK = spot(0, 0, PATH_HEADING);
/** Egill stands on the bank beside Mosi, right by the water's edge, while they fish. */
export const EGILL_BANK = spot(2.5, -2.2, PATH_HEADING);
// A reserved lily at the front of the fishing shot. No ambient frog shares it.
export const GUEST_PAD = [3.2, 5.57];
// Uggeðla waits behind the reeds on the shelf, facing out along its long side.
export const UGGEDLA_REED = spot(13.4, -2.0, PATH_HEADING - 90);
// The fish jump in the lake in front of her head, where it is when she is up and turned to the bank (kafli2-fishing.js): six
// spots 3.6 to 5.6 m from her middle, so that her neck reaches every one of them without more than a step (a catch takes 3 s or less),
// spread over the water in front of her. A jump is an arc of about 1.6 m along FISH_ARC, across the picture of siki_fishing.
export const FISHING_SPOTS = [[8.6, -3.6], [7.8, -1.8], [8.4, 0.2], [7.2, -4.0], [7.6, 0.6], [7.0, -2.0]].map(([a, b]) => ahead(a, b));
export const FISH_ARC = [LEFT[0], LEFT[1]];
// The ferry rounds the end of the reed bed. Mosi paddles on her outside.
export const FERRY_LINE = [[8.3, 5.9], [10.3, 2.7], [12.3, 0.2], [14.8, -1.5], [17.8, -2.5], [20.6, -2.7], [23.7, -2.3], [26.5, -1.2], [29.1, 0.6], [31.5, 3], [33.6, 5.5], [35.4, 8.3], [36.9, 11.2], [38.2, 14.2], [39.3, 17.9], [40.1, 21.8], [40.6, 24.5]];
// Mosi overtakes her on the way to the island and turns onto the little landing beach.
export const MOSI_SWIM_LINE = [
  [5.1, 3.7], [7.1, 0.6], [10, -2.2], [13.4, -4.2], [17.3, -5.3], [20.7, -5.5], [24.4, -5.1],
  [28, -3.7], [30.8, -1.5], [33.5, 1.1], [36, 3.9], [38.3, 6.6], [40.2, 9.7], [41.7, 12.9],
  [42.8, 17], [43.2, 20.2], [43.5, 23.2], [44.3, 25.7], [44.3, 27.2],
];
/** Mosi climbs out onto the dry moss of the island. */
export const HUMMOCK = { position: [49.2, 0, 27.6], heading: 215 };
/** The ferry stops in deep water just off the island. */
export const UGGEDLA_DROP = { position: [40.2, 0, 23.6], heading: 80 };
/** Þórseðla, far off beyond the hummocks in the way the ferry goes, among low swamp conifers, biting the top of the one she faces. */
export const THORSEDLA_FAR = { position: [60, 0, 52], heading: -15 };

// ---------------------------------------------------------------------------------------------
// The plants the layout places itself (world/forest/plan.js: growFen places these first, and where it says); the Fen's own passes fill
// in the rest of the place round them (reed beds along the water, groves of swamp conifers, moss hummocks, ferns, lilies on the water).

const round2 = v => Math.round(v * 100) / 100;
const alongHer = metres => {
  const h = rad(THORSEDLA_FAR.heading);
  return { position: [round(THORSEDLA_FAR.position[0] + Math.cos(h) * metres), 0, round(THORSEDLA_FAR.position[2] + Math.sin(h) * metres)] };
};

/**
 * Dense golden horsetails hide her until the sail rises. Two rows on the shallowest part of the
 * shelf, and two more along the drop-off in front, with open water behind them.
 */
function reedBed() {
  const random = seededRandom('siki reed bed');
  const [hx, hz] = [UGGEDLA_REED.position[0], UGGEDLA_REED.position[2]];
  const h = rad(UGGEDLA_REED.heading);
  const along = [Math.cos(h), Math.sin(h)], across = [-Math.sin(h), Math.cos(h)];
  const plants = [];
  // The long rows along her back.
  for (let u0 = -10.5; u0 <= 10.5; u0 += 1.0) {
    for (let v0 = -6; v0 <= 0; v0 += 1.0) {
      const u = u0 + (random() - 0.5) * 0.4, v = v0 + (random() - 0.5) * 0.4;
      if ((u / 10.5) ** 2 + (v / 6) ** 2 > 1) continue;
      const p = [round2(hx + along[0] * u + across[0] * v), round2(hz + along[1] * u + across[1] * v)];
      if (depthAt(p) > 0.75) continue;
      plants.push({ name: 'horsetailReed', position: p, variant: plants.length % 4, scale: round2(2.0 + random() * 0.25) });
    }
  }
  // The shorter rows in front of her body.
  const front = seededRandom('siki reed bed front');
  for (let u0 = -6.5; u0 <= 5.5; u0 += 1.0) {
    for (const v0 of [-3, -2]) {
      const u = u0 + (front() - 0.5) * 0.4, v = v0 + (front() - 0.5) * 0.4;
      const p = [round2(hx + along[0] * u + across[0] * v), round2(hz + along[1] * u + across[1] * v)];
      if (depthAt(p) > 1.3) continue;
      plants.push({ name: 'horsetailReed', position: p, variant: plants.length % 4, scale: round2(2.0 + front() * 0.25) });
    }
  }
  // Two taller wings and a low opening, aligned with the sail, so her
  // silhouette stays legible from Egill's height even on a narrow tablet.
  return plants.map((plant, i) => {
    const [x,z] = plant.position;
    const side = Math.abs(x*LEFT[0] + z*LEFT[1] + 2) > 4.2;
    const tuft = i%5 < 3, n = .5 + .5*Math.sin(i*1.873);
    const scale = tuft ? (side ? 1.44+.73*n : 1.12+.24*n) : (side ? 2.19+1.18*n : 1.71+.37*n);
    return { ...plant, variant: tuft ? i%4 : 4, scale: round2(scale) };
  });
}

/** Water lilies in the shallows along the near bank, where the child stands: 0.2 to 0.8 m of water. */
function lilies() {
  const random = seededRandom('siki lilies');
  const plants = [];
  for (let b = -10; b <= 12; b += 2.6) {
    for (let tries = 0; tries < 12; tries++) {
      const edge = Math.sqrt(headland.radius ** 2 - b ** 2) - 18;
      const p = ahead(edge + 0.26 + random() * 0.25, b + (random() - 0.5) * 0.6);
      const depth = depthAt(p);
      if (depth < 0.2 || depth > 0.8) continue;
      plants.push({ name: 'waterLily', position: p, variant: plants.length % 6, scale: round2(1.0 + random() * 0.3) });
      break;
    }
  }
  return plants;
}

/**
 * Þórseðla's trees: the one she bites (8.5 m, level with her head, in front of her and a little to her left, as in the Fen); a row of
 * low swamp conifers (5 to 6 m) along her near side, between her and the lake, so that her body is hidden from the ferry and her
 * neck and head stand out over their tops (her head is 8.3 to 9 m up); and a few trees a little lower than her head some way behind
 * her, so that her pale neck has green behind it, not haze.
 */
function herTrees() {
  const random = seededRandom('siki thorsedla trees');
  const h = rad(THORSEDLA_FAR.heading);
  const [x, z] = [THORSEDLA_FAR.position[0], THORSEDLA_FAR.position[2]];
  // her frame: `ahead_` metres the way she faces, `side` metres to the south of her (the ferry is to the north)
  const local = (ahead_, side) => [round2(x + Math.cos(h) * ahead_ - Math.sin(h) * side), round2(z + Math.sin(h) * ahead_ + Math.cos(h) * side)];
  const plants = [{ name: 'swampConifer', position: local(9.6, -2.1), scale: 0.524, variant: 6 }];
  for (let a = -11.5; a <= 4; a += 3.9) {
    plants.push({ name: 'swampConifer', position: local(a + (random() - 0.5) * 1.2, -(5 + random() * 2.5)), scale: round2(0.329 + random() * 0.042), variant: Math.floor(random() * 12) });
  }
  for (let k = 0; k < 6; k++) {
    const p = local(-11 + k * 4.35 + (random() - 0.5) * 2, 5 + random() * 2.5);
    if (SHAPE.signedAt(...p) > 2) plants.push({ name: 'swampConifer', position: p, scale: round2(0.55 + random() * 0.13), variant: Math.floor(random() * 12) });
  }
  return plants;
}
function bearing([x, z], [tx, tz]) { return (Math.atan2(tz - z, tx - x) * 180) / Math.PI; }

/** The moss hummocks just beyond the island's landing. */
function mossAtTheEnd() {
  const random = seededRandom('siki moss');
  const plants = [];
  for (let k = 0; k < 9; k++) {
    const a = random() * Math.PI * 2, d = 1.2 + random() * 5.2;
    const p = [round2(HUMMOCK.position[0] + 1 + Math.cos(a) * d), round2(HUMMOCK.position[2] - 1 + Math.sin(a) * d)];
    if (SHAPE.signedAt(...p) < 1 || Math.hypot(p[0] - HUMMOCK.position[0], p[1] - HUMMOCK.position[2]) < 2.4) continue;
    plants.push({ name: 'mossHummock', paint: 'thufa', position: p, variant: k % 4, scale: round2(0.9 + random() * 0.5) });
  }
  return plants;
}

// ---------------------------------------------------------------------------------------------
// A double crown, low foliage by the beach and a window onto Þórseðla in the canopy.
function islandGroves() {
  const random = seededRandom('berry island');
  const plants = [];
  const grow = (name, x, z, scale, n = 4) => {
    if (SHAPE.signedAt(x, z) <= 1.4) return;
    const variant = Math.floor(random() * n);
    const paint = name === 'bush' && variant !== 0 ? 'kjarr' : undefined;
    plants.push({ name, position: [round2(x), round2(z)], scale: name === 'bush' ? scale*.69 : scale, variant, paint });
  };
  for (const [x, z, size] of [[72, 36, 1.26], [68, 37, 1.03], [68, 32, 0.65], [63, 32, 0.67],
    [48, 44, 0.76], [50, 51, 0.94], [54, 52, 0.7], [74, 46, 0.81]]) {
    grow('swampConifer', x, z, size, 10);
    grow('treeFern', x - 1.9, z + 1.78, 0.86 + random() * 0.55);
  }
  for (let k = 0; k < 26; k++) {
    const a = k * 2.4, r = 12 + random() * 8;
    const x = 62 + r * Math.cos(a), z = 43 + r * Math.sin(a);
    if (x < 53 && z < 35) continue;
    grow('bush', x, z, 1.15 + random() * 0.93);
    grow('fern', x - 1.7, z + 0.9, 1.16 + random() * 0.73);
  }
  // A wooded ridge closes the lake beyond the island.
  const [cx, cz] = SIKI_WATER.pools[0].center;
  for (let k = 0; k < 32; k++) {
    const a = k * Math.PI / 16;
    const dx = Math.cos(a), dz = Math.sin(a);
    let r = 57;
    while (r < 86 && SHAPE.signedAt(cx + dx * r, cz + dz * r) < 2) r++;
    for (let j = 0; j < 3; ++j) {
      const d = r + random() * 9, w = j * 4.1;
      const x = cx + dx * d - dz * w, z = cz + dz * d + dx * w;
      if (Math.hypot(x, z) > 38) grow('swampConifer', x, z, 0.61 + random() * 0.84, 10);
    }
  }
  return plants;
}

// The layout

// Keep the moss above the waterline on the two landings. The lake bed is cut separately by shapeGround.
const BANK = 0.1;
function liftBanks(x, z, natural) {
  const s = SHAPE.signedAt(x, z);
  if (s < 0) return 0;
  if (Math.hypot(x - 62, z - 43) > 25 && Math.hypot(x, z) > 36) {
    const ridge = 5.3 + 2.8 * Math.sin(x * 0.16 + z * 0.08) + 2.1 * Math.sin(z * 0.19 - x * 0.09);
    return ridge * smoothstep(0, 17, s) * (1 - smoothstep(20, 46, s));
  }
  if (s >= 4.5) return 0;
  return Math.max(0, SHAPE.level + BANK - natural) * (1 - smoothstep(2.5, 4.5, s));
}

export const SIKI_LAYOUT = {
  seed: 13,
  lush: true,
  groundPieces: true,
  simpleReedsAt: 6,
  // Keep both landings inside the detailed terrain and grass rings.
  clearing: { center: [17.3, 8.7], radius: 34 },
  forestEdge: 40,
  path: SIKI_PATH,
  biome: 'fen',
  tall: 0.6, // its shots are kept clear on a tall screen too (world/forest/plan.js): a portrait tablet sees the ground in front of the camera
  water: SIKI_WATER,
  lifeKeepOut: (x, z) => Math.hypot(x-GUEST_PAD[0], z-GUEST_PAD[1]) < 1.27 ? 1 : 0,
  shore: lakeBanks(headland, BERRY_ISLAND),
  reedOpening: [UGGEDLA_REED.position[0], UGGEDLA_REED.position[2], ...LEFT],
  lift: liftBanks,
  // A raised island silhouette above the waterline and a low beach where Mosi climbs out.
  hummocks: [
    { center: BERRY_ISLAND.center, radius: 21, height: 2.15 },
    { center: [66, 38], radius: 9.5, height: 1.7 },
    { center: [49.5, 27.5], radius: 6.5, height: 0.45 },
    { center: [56, 34], radius: 5, height: 0.35 },
  ],
  plants: [...reedBed(), ...lilies(), ...herTrees(), ...mossAtTheEnd(), ...islandGroves()],
  // the young pine on the landing that stood 10 m before the camera, dark against the mist, right in front of Þórseðla (ferry_back)
  leaveOut: ({ name, x, z }) => name === 'swampConifer' && Math.hypot(x - 58.7, z - 44.7) < 1,
  mist: [{ center: ahead(10, 4), radius: 24, height: 1.1 }], // one, as the Fen has: each card is additive over the water, and the water is most of a wide shot
  // Þórseðla is seen from the last stretch of the ferry's way only: tall plants keep out of the corridor from there to her
  farFriends: { thorsedla: [THORSEDLA_FAR.position[0], THORSEDLA_FAR.position[2]] },
  lookout: [33.8, 4, 4.1],
  actors: {
    mosi: MOSI_BANK,
    egill: MOSI_BANK, // in the saddle on his back
    uggedla: UGGEDLA_REED,
    thorsedla: THORSEDLA_FAR,
    thorsedla_tail: alongHer(-9.5),
    thorsedla_neck: alongHer(3),
    thorsedla_head: alongHer(6),
  },
};

// ---------------------------------------------------------------------------------------------
// The shots

const followHer = (...offset) => ({ actor: 'uggedla', part: 'feet', offset, local: true });
const followMosi = (...offset) => ({ actor: 'mosi', part: 'feet', offset, local: true });

// A close shot's `soft` is where the wood behind goes out of focus: past everybody in the shot, tail and all, and in none where there is
// something to look for or tap far off (chapters/kafli1.js has the same rule).
export const SIKI_SHOTS = {
  // The arrival: from far behind the path's start, a little up, the whole way down it to the water and the reed beyond; Mosi walks away.
  siki_arrive: { position: eye(-24, 3.0, 2.6), target: eye(6, 1.0, 1.7), fov: 48 },
  // From over their shoulders to the island, with the curve of the starting shore in the foreground.
  siki_lake: { position: eye(-24, -15, 30), target: eye(24, -4, 0), fov: 57, aerial: true },
  // Cut back to Egill asking how they will reach it.
  siki_flooded: { position: eye(7.6, -5.25, 1.47), target: eye(1.34, 0.0, 1.87), fov: 47 },
  // Over Mosi's right shoulder, across the water to the reed bed, wide enough for her whole sail.
  siki_sail: { position: eye(-9, -7.5, 2.3), target: eye(14, 1.5, 3.6), fov: 48 },
  // From the shore at Egill’s height. Frame the jumping fish against the open water in front of the reeds.
  siki_fishing: { position: eye(0.3, -6.1, 1.82), target: eye(7.1, -0.1, 2.03), fov: 50 },
  // Mosi and Uggeðla face to face across the water.
  siki_two_shot: { position: eye(3, -15, 1.9), target: eye(9, 3, 2.3), fov: 44 },
  // Low, looking up at her sail against the sky, where the star rises from its top.
  siki_star: { position: eye(3.5, -10.5, 0.9), target: eye(13.5, 1.5, 6.2), fov: 48 },
  // The underwater lens is below the paddling feet. Heights are relative to each swimmer.
  ferry_front: { position: followHer(12.7, 4.9, 0.81), target: followHer(2.4, 3.76, -1.54), fov: 48 },
  ferry_pair: { position: followHer(11.8, 4.73, -5.36), target: followHer(2.4, 3.91, -1.34), fov: 44 },
  ferry_lake: { position: followHer(4.2, 10.8, -21), target: followHer(0, 3.1, -1.5), fov: 40, aerial: true },
  ferry_dive: { position: [3.3, 1.54, -6.5], target: [6.4, 1.2, 2.5], fov: 50 },
  ferry_below: { position: followMosi(2.42, -1.48, 2.44), target: followMosi(0.2, 1.54, -0.42), fov: 60 },
  ferry_side: { position: followHer(-13.7, 5.6, -5.5), target: followHer(-0.9, 3.61, -1.4), fov: 49 },
  ferry_guest: { position: followMosi(7.25, 4.52, 1.09), target: followMosi(1.85, 4.69, 0), fov: 43, soft: 16 },
  ferry_back: { position: [52, 5.4, 36], target: [67, 8, 50], fov: 24 },
  // Looking across the landing, Mosi comes up out of the water onto the moss.
  siki_hummocks: { position: [46, 2.0, 6], target: [44.5, 1.3, 24.5], fov: 52 },
  // For a tall screen: the sail over the reed, Mosi small below.
  siki_portrait: { position: eye(1.3, -6.3, 1.3), target: eye(12, -0.6, 2.42), fov: 37 },
  siki_hello: { position: eye(1.5, -6.0, 1.4), target: eye(12.5, 1.0, 4.0), fov: 38, soft: 18 },
};

// ---------------------------------------------------------------------------------------------
// The arrival

/** The berry bushes behind the hummocks, as a picture of the place: two big ones with red bunches facing the pool, a smaller blue one. */
export function berriesAtTheHummocks(world) {
  const spec = [
    { position: [55.3, 24.6], kind: 'red', count: 3, facing: 205, size: 2.18 },
    { position: [53.4, 32.4], kind: 'red', count: 2, facing: 215, size: 1.61 },
    { position: [59.6, 29.0], kind: 'blue', count: 3, facing: 200, size: 1.66 },
  ];
  return createBerryBushes(world, { bushes: spec.map(b => ({ ...b, position: [b.position[0], world.heightAt(...b.position), b.position[1]] })) });
}

/**
 * Síkið, under the black the trail's end leaves: the trail's prints and their animals let go of and Kambeðla hidden, Mosi (with Egill
 * in the saddle) at the path's start, Uggeðla at her reed, shown and lying low in it, alive (kafli2-uggedla.js) and Þórseðla in her trees, alive;
 * the Fen's water sounds go on, and the camera cuts to the arrival. The first bite waits for the reveal.
 */
export function arriveInSiki(s, c) {
  const { world, kambedla, mosi, uggedla, thorsedla } = c;
  c.prints?.dispose();
  c.printCritters?.dispose();
  c.prints = c.printCritters = null;
  kambedla.raw.root.visible = false;
  c.trailWalk?.cancel(); // his walk on down the trail ended with it
  const [sx, sz] = SIKI_PATH[0], [nx, nz] = SIKI_PATH[1];
  mosi.place(sx, sz, bearing([sx, sz], [nx, nz]));
  uggedla.place(UGGEDLA_REED.position[0], UGGEDLA_REED.position[2], UGGEDLA_REED.heading);
  lieLow(c); // hidden below the reed until the "boat" rises
  uggedlaLife(s, c); // and breathes, her sail swaying, rings by her
  thorsedla.raw.root.visible = false; // behind the trees until Egill spots her on the approach
  thorsedla.place(THORSEDLA_FAR.position[0], THORSEDLA_FAR.position[2], THORSEDLA_FAR.heading);
  c.berries = berriesAtTheHummocks(world);
  s.sfx('fen'); // laid on the trail already: asked again, it stays as it is
  if (!c.resume) s.camera.cut('siki_arrive'); // returning to the ferry starts with the actors back on their mark
}

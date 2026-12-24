import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { chapter as kafli2 } from '../chapters/kafli2.js';
import { chapter, EGILL_PICKS } from '../chapters/kafli3.js';
import { PICK_LOOK } from '../chapters/kafli3-fen.js';
import { createWater, createWaterMaterial, waterShape } from '../world/props/water.js';
import { createMudPrints, printsKeepOut, printOutline } from '../world/props/mud-prints.js';
import { createHash } from 'node:crypto';
import { createBerryBushes } from '../world/props/berries.js';
import { loadStoryModels } from '../world/story-models.js';
import { loadGlb } from './glb.mjs';
import { createBasket } from '../world/props/basket.js';
import { createClock } from '../engine/clock.js';
import { createEffects } from '../engine/effects.js';
import { createPointResolver } from '../engine/points.js';
import { createMist, CARDS, MIST_FADE, mistStrength } from '../world/props/mist.js';
import { mosiAt, RIDE_CAMERA, PRINT_SIZE } from '../chapters/kafli2-trail.js';
import { LOOKOUT_HEAD } from '../chapters/kafli3-thorsedla.js';
import { createForest, shapeGround } from '../world/forest/forest.js';
import { planForest } from '../world/forest/plan.js';
import { createSpeciesLibrary } from '../world/forest/species.js';
import { biomeOf } from '../world/forest/biome.js';
import { FEN, FOREST } from '../world/forest/config.js';
import { PRESETS } from '../engine/quality.js';
import { pickLook } from '../engine/looks.js';
import { sunDirection } from '../engine/lighting.js';
import { createWind } from '../engine/wind.js';
import { shotStats } from '../tools/world/shot-stats.mjs';
import { createActor } from '../engine/actor.js';
import { emptyWorld, loadCharacter } from './characters.mjs';

// The two places in the Fen's biome, the trail (chapter 2's fenjaslod) and the Fen (chapter 3's fen): the Fen's own biome in the forest
// generator, its water, its mist and its plants, and the cost of every shot set in them (world/forest/, world/props/water.js and mist.js).

const FEN_PLACE = chapter.locations.fen;
const FOREST_GRASS = FOREST.grass;
const TRAIL = kafli2.locations.fenjaslod;
const layoutOf = place => ({ ...place.layout, shots: place.shots });

/** A world in Node, as tools/world/forest-stats.mjs makes one: no renderer, a stand-in sun whose shadow focus is the clearing. */
function nodeWorld(q = PRESETS.tablet) {
  const look = pickLook(chapter.look);
  const sun = { castShadow: true, target: { position: new THREE.Vector3() }, shadow: { updateMatrices() {} } };
  return {
    THREE, renderer: { getDrawingBufferSize: v => v.set(1280, 800) }, scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(40, 1.6, 0.1, 1200), clock: null, q, params: new URLSearchParams(''), look,
    lighting: { direction: sunDirection(look), sun, focusRadius: 10 }, wind: createWind(), chapter, heightAt: () => 0, actors: new Map(),
  };
}

const libraries = new Map();
const libraryOf = seed => { if (!libraries.has(seed)) libraries.set(seed, createSpeciesLibrary(seed)); return libraries.get(seed); };
/** A place's plan, with its ground shaped as createForest shapes it (the water dug out, the hummocks raised). */
function planOf(place, q = PRESETS.tablet) {
  const world = { chapter };
  const { layout, terrain } = shapeGround(world, layoutOf(place), place.layout.seed);
  return { layout, terrain, plan: planForest({ world, layout, seed: place.layout.seed, terrain, library: libraryOf(place.layout.seed), q }) };
}
const counted = placements => placements.reduce((out, p) => ({ ...out, [p.name]: (out[p.name] ?? 0) + 1 }), {});
const herPoints = layout => Object.entries(layout.actors).filter(([name]) => name === 'thorsedla' || name.startsWith('thorsedla_'));

// ---- the water ------------------------------------------------------------------------------

test('water surfaces sit above the bed and fade at the edge', () => {
  const world = nodeWorld();
  const { layout, terrain } = shapeGround(world, layoutOf(FEN_PLACE), FEN_PLACE.layout.seed);
  const water = createWater(world, layout.water, terrain.heightAt);
  const shape = waterShape(layout.water);
  // in the middle of every pool the surface is the pool's depth above the bed the actors stand on
  for (const pool of FEN_PLACE.layout.water.pools) {
    const [x, z] = pool.center;
    const top = water.surfaceAt(x, z);
    assert.notEqual(top, null, `pool at ${x}, ${z} has no surface in its middle`);
    assert.ok(Math.abs(top - terrain.heightAt(x, z) - pool.depth) < 0.02, `the pool at ${x}, ${z} is ${(top - terrain.heightAt(x, z)).toFixed(3)} m deep, not ${pool.depth}`);
    assert.ok(Math.abs(water.depthAt(x, z) - pool.depth) < 0.02);
    // and all the water lies at one level
    assert.equal(top, water.level);
  }
  // along the middle of the channel, as deep as it says
  const { line } = shape;
  for (let i = 10; i < line.length - 10; i += 25) {
    const [x, z] = line[i];
    assert.ok(Math.abs(water.depthAt(x, z) - FEN_PLACE.layout.water.channel.depth) < 0.02, `the channel at ${x.toFixed(1)}, ${z.toFixed(1)} is ${water.depthAt(x, z).toFixed(3)} m deep`);
  }
  // walking out of a pool: the depth falls to nothing at the edge and the surface ends there; beyond it is dry ground
  const p1 = FEN_PLACE.layout.water.pools[0];
  let edge = null;
  for (let r = 0; r < p1.radius * 1.6; r += 0.05) {
    const x = p1.center[0], z = p1.center[1] + r; // due south, toward Mosi's side
    if (water.surfaceAt(x, z) === null) { edge = r; break; }
    assert.ok(terrain.heightAt(x, z) < water.level, 'the bed stays under the surface wherever the water shows');
  }
  assert.ok(edge !== null && edge > p1.radius * 0.8, `p1 ends ${edge} m from its middle`);
  assert.ok(water.depthAt(p1.center[0], p1.center[1] + edge - 0.06) < 0.06, 'the depth falls to nothing at the edge');
  assert.equal(water.depthAt(p1.center[0], p1.center[1] + edge + 0.5), 0, 'and there is none beyond it');
  // the surface fades out over the last 0.4 m inside its edge: every vertex outside the water is clear, every one well inside is not
  const { aWater } = water.surface.geometry.attributes;
  const pos = water.surface.geometry.attributes.position;
  let outside = 0, inside = 0;
  for (let i = 0; i < pos.count; i++) {
    const s = shape.signedAt(pos.getX(i), pos.getZ(i));
    assert.ok(Math.abs(aWater.getX(i) - Math.min(s, 50)) < 1e-4, 'each vertex knows its distance to the shore');
    if (s >= 0) outside++;
    if (s < -shape.fade) inside++;
  }
  assert.ok(outside > 50 && inside > 500, `${outside} vertices on the shore, ${inside} in open water`);
  assert.equal(shape.fade, 0.4, 'the fade is 0.4 m wide');
  // nothing on Mosi's hummock
  const [mx, , mz] = FEN_PLACE.layout.actors.mosi.position;
  assert.equal(water.surfaceAt(mx, mz), null);
  assert.equal(water.depthAt(mx, mz), 0);
  // the budget: at most 2 draw calls (the surface, and the bubbles while some rise) and 6k triangles for the whole Fen
  let calls = 0, triangles = 0;
  water.group.traverse(o => { if (o.isMesh || o.isPoints) { calls++; if (o.isMesh) triangles += o.geometry.index.count / 3; } });
  assert.ok(calls <= 2, `${calls} draw calls`);
  assert.ok(triangles <= 6000, `${triangles} triangles of water`);
  water.dispose();
});

test('rings and bubbles live on the water\'s clock, and no more than eight rings at once', () => {
  const world = nodeWorld();
  const { layout, terrain } = shapeGround(world, layoutOf(FEN_PLACE), FEN_PLACE.layout.seed);
  const water = createWater(world, layout.water, terrain.heightAt);
  water.update(10);
  const [x, z] = FEN_PLACE.layout.water.pools[0].center;
  const slots = water.surface.material.uniforms.uRipples.value;
  assert.equal(slots.length, 8, 'eight rings at most');
  const rings = Array.from({ length: 11 }, (_, i) => water.rippleAt(new THREE.Vector3(x + i * 0.2, 0, z), 1));
  const live = slots.filter(r => r.w > 0 && r.z === 10);
  assert.equal(live.length, 6, 'six for the script (the newest take the oldest\'s places), two kept for the faint rings that start by themselves');
  assert.ok(rings.every(r => !r.done));
  const bubbles = water.bubblesAt([x, 0, z]);
  const points = water.group.getObjectByName('Water bubbles');
  assert.equal(points.visible, true, 'the bubbles are drawn while they rise');
  for (let t = 10; t < 14; t += 1 / 30) water.update(t);
  assert.ok(rings.every(r => r.done), 'every ring has faded');
  assert.equal(bubbles.done, true, 'the bubbles have broken on the surface');
  assert.equal(points.visible, false, 'and cost no draw call any more');
  water.dispose();
});

test('whoever stands in the water makes rings round their feet, and nobody on dry land does', () => {
  const world = nodeWorld();
  const { layout, terrain } = shapeGround(world, layoutOf(FEN_PLACE), FEN_PLACE.layout.seed);
  const water = createWater(world, layout.water, terrain.heightAt);
  const wader = (x, z) => {
    const root = new THREE.Group();
    const foot = new THREE.Bone();
    foot.name = 'FrontFootL';
    foot.position.set(x, terrain.heightAt(x, z) + 0.3, z);
    root.add(foot);
    root.updateMatrixWorld(true);
    return { root, model: root };
  };
  const [px, pz] = FEN_PLACE.layout.water.pools[0].center;
  const [mx, , mz] = FEN_PLACE.layout.actors.mosi.position;
  const slots = water.surface.material.uniforms.uRipples.value;
  water.update(20);
  water.wade([wader(mx, mz)]);
  assert.equal(slots.filter(r => r.w > 0 && r.z === 20).length, 0, 'no ring on dry land');
  water.wade([wader(px, pz)]);
  const ring = slots.find(r => r.w > 0 && r.z === 20);
  assert.ok(ring && Math.hypot(ring.x - px, ring.y - pz) < 1e-6, 'a ring round the foot in the water');
  assert.ok(ring.w < 0.5, 'a faint one');
  water.dispose();
});

// ---- the mist -------------------------------------------------------------------------------

test('the mist is a few soft cards that the sun lifts', () => {
  const world = nodeWorld();
  const mist = createMist(world, { center: [0, 0], radius: 20, heightAt: () => 0 });
  assert.equal(CARDS, 12);
  assert.ok(mist.cards > 0 && mist.cards <= 12, `${mist.cards} cards`);
  assert.equal(mist.mesh.geometry.index.count / 6, mist.cards, 'two triangles a card');
  assert.equal(mist.mesh.material.blending, THREE.AdditiveBlending);
  assert.equal(mist.mesh.material.depthWrite, false);
  assert.equal(mist.level, 1);
  mist.setLevel(0.25);
  assert.equal(mist.level, 0.25);
  mist.setLevel(0);
  assert.equal(mist.mesh.visible, false, 'gone mist costs nothing');
  mist.dispose();
});

test('a mist card fades as it is looked down on: none of it from her head or high in the lift, all of it from a child\'s height', () => {
  const V = THREE.Vector3;
  const foot = new V(0, -0.08, 0), height = 1.0; // a card standing in the water, its foot just under the surface
  const from = (x, y) => mistStrength(new V(x, y, 0), foot, height);
  // at a child's height, and from the reveal's end 3.8 m up across her pool: as it was
  for (const d of [8, 15, 30]) assert.ok(from(d, 1.4) > 0.97, `${d} m off at 1.4 m: ${from(d, 1.4).toFixed(2)}`);
  assert.ok(from(24, 3.8) > 0.97, `the reveal's end: ${from(24, 3.8).toFixed(2)}`);
  // from her head (about 11 m up) and from 7 m up the lift, a card is a thin streak of light: gone
  for (const d of [12, 20, 30, 40, 48]) assert.ok(from(d, 10.9) < 0.05, `the lookout, ${d} m off: ${from(d, 10.9).toFixed(2)}`);
  for (const d of [10, 20, 30]) assert.ok(from(d, 7) < 0.05, `7 m up the lift, ${d} m off: ${from(d, 7).toFixed(2)}`);
  // and the shader reads the same numbers
  const mist = createMist(nodeWorld(), { center: [0, 0], radius: 20, heightAt: () => 0 });
  const shader = mist.mesh.material.vertexShader;
  for (const n of [...MIST_FADE.steep, ...MIST_FADE.high, ...MIST_FADE.down]) assert.ok(shader.includes(n.toFixed(3)), `the shader fades at ${n}`);
  assert.equal(mist.mesh.geometry.index.count / 6 <= CARDS, true, 'twelve cards at most, one draw');
  mist.dispose();
});

/** A card as it was seen before the fade by steepness (commit ed420c3's shader): near, far and the angle to its foot only. */
function mistBefore(camera, foot, height) {
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const dist = camera.distanceTo(new THREE.Vector3(foot.x, foot.y + height * 0.5, foot.z));
  const down = Math.abs(camera.y - foot.y) / camera.distanceTo(foot);
  return smooth(2.5, 8, dist) * (1 - smooth(40, 55, dist)) * (1 - smooth(0.35, 0.7, down));
}

test('the trail\'s low mist and the Fen\'s from its ground shots are as they were: only a camera high over the cards loses them', async () => {
  const cardsOf = forest => {
    const { position, aCard } = forest.mists[0].mesh.geometry.attributes;
    return Array.from({ length: position.count / 4 }, (_, k) => ({ foot: new THREE.Vector3().fromBufferAttribute(position, k * 4), height: aCard.getY(k * 4) }));
  };
  const keep = (label, cards, camera) => {
    for (const { foot, height } of cards) {
      const was = mistBefore(camera, foot, height), now = mistStrength(camera, foot, height);
      assert.ok(now >= 0.9 * was - 1e-9, `${label}: a card ${camera.distanceTo(foot).toFixed(1)} m off, ${(camera.y - foot.y).toFixed(2)} m under the camera, ${was.toFixed(2)} before and ${now.toFixed(2)} now`);
    }
  };
  // the trail: its four ground shots, and the ride's camera (3 m over Mosi, behind him on his right) as it follows him to print 1
  // and by the prints, its cards down the trail's slope below its ground
  const trailWorld = nodeWorld();
  const trail = await createForest(trailWorld, layoutOf(TRAIL));
  trailWorld.heightAt = trail.heightAt;
  const trailCards = cardsOf(trail);
  for (const name of ['trail_fog', 'trail_follow', 'trail_portrait', 'trail_end']) keep(name, trailCards, new THREE.Vector3(...TRAIL.shots[name].position));
  for (const k of [0, 3, 6, 9]) {
    const at = mosiAt(k), h = THREE.MathUtils.degToRad(at.heading);
    const [ox, oy, oz] = RIDE_CAMERA.offset;
    keep(`the ride's camera by print ${k + 1}`, trailCards, new THREE.Vector3(at.x + Math.cos(h) * ox - Math.sin(h) * oz, trail.heightAt(at.x, at.z) + oy, at.z + Math.sin(h) * ox + Math.cos(h) * oz));
  }
  trail.dispose();
  // the Fen: the reveal's end, 3.8 m up, the slide's end and the low shots; and from her head none of it
  const fen = await createForest(nodeWorld(), layoutOf(FEN_PLACE));
  const fenCards = cardsOf(fen);
  const opening = new THREE.Vector3(...FEN_PLACE.shots.fen_reveal.position);
  assert.ok(opening.y > 6, 'the establishing view looks back over the mist to Uggeðla on the lake');
  // At this intermediate height the nearer cards fade while the distant, low-angle haze may remain.
  const establishing = fenCards.map(({ foot, height }) => ({
    before: mistBefore(opening, foot, height), after: mistStrength(opening, foot, height),
  }));
  assert.ok(establishing.every(({ before, after }) => after <= before + 1e-9));
  assert.ok(establishing.some(({ before, after }) => before > .1 && after < before * .5), 'mist fades on the steep view from the lake');
  for (const name of ['fen_drops', 'fen_step', 'fen_reveal_end', 'fen_slide_end', 'fen_shore', 'fen_two_shot', 'fen_thorsedla_low']) keep(name, fenCards, new THREE.Vector3(...FEN_PLACE.shots[name].position));
  const head = new THREE.Vector3(...LOOKOUT_HEAD).add(new THREE.Vector3(-4.76, 0, -2.75)); // the lookout's camera, beside his head
  const seen = fenCards.map(({ foot, height }) => mistStrength(head, foot, height));
  assert.ok(seen.every(v => v < 0.05), `from her head: ${seen.map(v => v.toFixed(2)).join(' ')}`);
  fen.dispose();
});

// ---- the plan -------------------------------------------------------------------------------

test('the fen plan keeps plants out of the water and lilies in it', () => {
  const { layout, plan } = planOf(FEN_PLACE);
  const counts = counted(plan.placements);
  // the Fen grows its own plants, and none of the forest's broadleaves, araucarias, bushes or flowers
  for (const name of ['swampConifer', 'horsetailReed', 'horsetailTall', 'waterLily', 'mossHummock', 'deadSnag', 'fern', 'cycad', 'treeFern', 'log']) {
    assert.ok(counts[name] > 0, `the Fen has no ${name}`);
  }
  for (const name of ['broadleaf', 'araucaria', 'bush', 'flowers']) assert.equal(counts[name] ?? 0, 0, `the Fen grows ${counts[name]} ${name}`);
  assert.ok(counts.waterLily >= 12, `${counts.waterLily} lilies`);
  for (const p of plan.placements) {
    const depth = layout.water.depthAt(p.x, p.z);
    if (p.name === 'waterLily') {
      assert.ok(depth > 0.05, `a lily at ${p.x.toFixed(1)}, ${p.z.toFixed(1)} in ${depth.toFixed(3)} m of water`);
      assert.ok(Math.abs(p.y - layout.water.surfaceAt(p.x, p.z)) < 0.05, 'and floating on it');
    } else {
      assert.ok(depth <= 0.05, `a ${p.name} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)} stands in ${depth.toFixed(3)} m of water`);
    }
  }
  // the authored plants are where the layout says: her two conifers and Flugeðla's snag
  for (const spec of FEN_PLACE.layout.plants) {
    assert.ok(plan.placements.some(p => p.name === spec.name && Math.hypot(p.x - spec.position[0], p.z - spec.position[1]) < 1e-6), `${spec.name} at ${spec.position}`);
  }
});

test('the trail turns from forest to fen across its middle', () => {
  const { layout, plan } = planOf(TRAIL);
  const biome = biomeOf(layout);
  const fenKinds = new Set(['swampConifer', 'horsetailReed', 'horsetailTall', 'waterLily', 'mossHummock', 'deadSnag']);
  const forestKinds = new Set(['broadleaf', 'araucaria', 'bush', 'flowers']);
  let fen = 0, forest = 0;
  for (const p of plan.placements) {
    const share = biome.shareAt(p.x, p.z);
    if (fenKinds.has(p.name)) { fen++; assert.ok(share > 0, `a ${p.name} on the forest side at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`); }
    if (forestKinds.has(p.name)) { forest++; assert.ok(share < 1, `a ${p.name} on the fen side at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`); }
  }
  assert.ok(fen > 20 && forest > 20, `${fen} fen plants, ${forest} forest plants`);
  // ten metres of blend, around the path's middle
  const [fx, fz] = layout.blend.from, [tx, tz] = layout.blend.to;
  assert.ok(Math.abs(Math.hypot(tx - fx, tz - fz) - 10) < 1e-9);
  // and the trail goes down to the Fen
  const ends = [TRAIL.layout.path[0], TRAIL.layout.path.at(-1)];
  const { terrain } = planOf(TRAIL);
  assert.ok(terrain.heightAt(...ends[0]) - terrain.heightAt(...ends[1]) > 1.5, 'the fen end lies lower than the forest end');
});

test('Þórseðla\'s standing points are clear of plants', () => {
  const { layout, plan } = planOf(FEN_PLACE);
  const points = herPoints(layout);
  assert.equal(points.length, 4, 'four points along her');
  const xs = points.map(([, a]) => a.position);
  const span = Math.max(...xs.map(a => Math.hypot(a[0] - xs[0][0], a[2] - xs[0][2])), ...xs.map(a => Math.hypot(a[0] - xs[1][0], a[2] - xs[1][2])));
  assert.ok(span > 14 && span < 22, `her points span ${span.toFixed(1)} m of her 22`);
  for (const p of plan.placements) {
    for (const [name, a] of points) {
      const d = Math.hypot(p.x - a.position[0], p.z - a.position[2]);
      assert.ok(d >= 3.2, `a ${p.name} ${d.toFixed(2)} m from ${name}`);
    }
  }
  // she stands in p1, 0.6 m of water where she stands (past her ankles: the next test); Mosi on a dry hummock above the water
  const her = layout.actors.thorsedla.position;
  assert.ok(Math.abs(layout.water.depthAt(her[0], her[2]) - 0.6) < 0.02, `${layout.water.depthAt(her[0], her[2])} m of water where she stands`);
  const mosi = layout.actors.mosi.position;
  assert.equal(layout.water.depthAt(mosi[0], mosi[2]), 0, 'Mosi stands on dry ground');
  const { terrain } = planOf(FEN_PLACE);
  assert.ok(terrain.heightAt(mosi[0], mosi[2]) > layout.water.surfaceAt(her[0], her[2]) + 0.25, 'on a hummock');
  // her two conifers stand before her head, their crowns at the height she bites
  const head = layout.actors.thorsedla_head.position;
  const conifers = plan.placements.filter(p => p.name === 'swampConifer' && Math.hypot(p.x - head[0], p.z - head[2]) < 8);
  assert.ok(conifers.length >= 2, `${conifers.length} conifers before her head`);
  for (const c of conifers) assert.ok(c.model.height * c.scale > 8.5 && c.model.height * c.scale < 13, `a conifer she bites is ${(c.model.height * c.scale).toFixed(1)} m tall`);
  // and none of them hides the Fen from him on her head at the top of the lift, seen through his eyes (the owner, 2026-12-23)
  for (const c of conifers) assert.ok(terrain.heightAt(c.x, c.z) + c.model.height * c.scale < LOOKOUT_HEAD[1] + 0.1, `he looks out over a conifer ${(c.model.height * c.scale).toFixed(1)} m tall`);
  // the far friends are far out, 60 to 120 m from the middle of the Fen
  for (const [name, [x, z]] of Object.entries(layout.farFriends)) {
    const d = Math.hypot(x - layout.clearing.center[0], z - layout.clearing.center[1]);
    assert.ok(d >= 60 && d <= 120, `${name} is ${d.toFixed(0)} m out`);
  }
});

test('Þórseðla wades: the water covers her feet past the ankle joints where she stands', async () => {
  const { layout, terrain } = planOf(FEN_PLACE);
  const world = emptyWorld();
  world.heightAt = terrain.heightAt;
  const { position: [x, , z], heading } = layout.actors.thorsedla;
  const thorsedla = await createActor(world, { name: 'thorsedla', gltf: await loadCharacter('thorsedla'), position: [x, 0, z], heading });
  thorsedla.root.updateMatrixWorld(true);
  assert.ok(Math.abs(thorsedla.root.position.y - terrain.heightAt(x, z)) < 1e-9, 'her root is on the bed');
  const level = layout.water.surfaceAt(x, z);
  for (const name of ['FrontFootL', 'FrontFootR', 'BackFootL', 'BackFootR']) {
    const foot = thorsedla.model.getObjectByName(name).getWorldPosition(new THREE.Vector3());
    assert.ok(foot.y <= level - 0.2, `${name} is at ${foot.y.toFixed(3)}, the water at ${level}: her ankle is not under it`);
    assert.ok(layout.water.depthAt(foot.x, foot.z) > 0.5, `${name} stands in the pool`);
  }
});

test('the clearing centre of both places is where the ground is counted from: no lift there', () => {
  for (const place of [TRAIL, FEN_PLACE]) {
    const { layout, terrain } = shapeGround({ chapter }, layoutOf(place), place.layout.seed);
    const [cx, cz] = layout.clearing.center;
    assert.ok(Math.abs(terrain.heightAt(cx, cz)) < 1e-12);
    assert.ok(Math.abs(layout.lift(cx, cz, 0)) < 1e-12, `${place.layout.seed}: the lift is nothing at the centre (terrain.js counts heights from there)`);
  }
});

// ---- the budget -----------------------------------------------------------------------------

test('the fen stays within the forest budget', async () => {
  for (const place of [TRAIL, FEN_PLACE]) {
    const world = nodeWorld();
    const forest = await createForest(world, layoutOf(place));
    if (place === FEN_PLACE) {
      assert.ok(forest.water, 'the Fen has its water');
      assert.ok(forest.mists.length === 1 && forest.mists[0].cards <= 12, 'and its mist');
    }
    for (const [name, shot] of Object.entries(place.shots)) {
      if (!Array.isArray(shot.position)) continue;
      const stats = shotStats(world, forest, shot);
      // the crowns of a lush forest take what all else in the picture leaves of FOREST.lush.triangles (forest-lush.test.mjs): the rest is held here
      const most = place.layout.lush ? Math.min(forest.stats.crowns + 110000, FOREST.lush.triangles) : 150000;
      assert.ok(stats.triangles <= most, `${name}: ${stats.triangles} triangles, ${forest.stats.crowns} of them crowns`);
      assert.ok(stats.calls <= 60, `${name}: ${stats.calls} draw calls`);
    }
    forest.dispose();
  }
});

test('the Fen\'s reed thins further far off than the forest\'s grass, the shader as the cull', async () => {
  const forest = await createForest(nodeWorld(), layoutOf(FEN_PLACE));
  let grass = null;
  forest.group.traverse(o => { if (o.isMesh && o.name === 'Grass') grass = o; });
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
  grass.material.onBeforeCompile(shader);
  const [near, far, least] = shader.uniforms.uGrassLod.value.toArray();
  assert.deepEqual([near, far, least], [FOREST_GRASS.lodNear, FEN.grass.lodFar, FEN.grass.lodMin], 'the shader fades the blades on the Fen\'s distances');
  assert.ok(far <= FOREST_GRASS.lodFar && least < FOREST_GRASS.lodMin, 'further than the forest\'s, never sooner');
  forest.dispose();
});

test('no moss hangs between Egill and where her face comes down to him (mossClear), and the trees round it keep theirs', async () => {
  const discs = FEN_PLACE.layout.mossClear;
  assert.ok(discs?.length, 'the Fen clears moss where her face comes down');
  const forest = await createForest(nodeWorld(), layoutOf(FEN_PLACE));
  const moss = forest.group.getObjectByName('Hanging moss');
  assert.ok(moss && forest.info.mossCards >= 100, `${forest.info.mossCards} cards of moss`);
  const pos = moss.geometry.attributes.position;
  let near = 0;
  for (let i = 0; i < pos.count; i += 8) { // a card is four rows of two; its first row is where it hangs from
    const x = (pos.getX(i) + pos.getX(i + 1)) / 2, z = (pos.getZ(i) + pos.getZ(i + 1)) / 2;
    for (const { center, radius } of discs) {
      const d = Math.hypot(x - center[0], z - center[1]);
      assert.ok(d >= radius, `a strand hangs ${d.toFixed(2)} m from the middle of the clear disc at ${center}`);
      if (d < radius + 2) near++;
    }
  }
  assert.ok(near > 0, 'the conifers by the disc keep their other strands');
  forest.dispose();
});

// ---- Þórseðla's footprints and the berries -----------------------------------------------------

/** nodeWorld with the game clock and effects main.js has, and its own frame: the clock on, then the effects. */
function propWorld(heightAt) {
  const world = nodeWorld();
  world.clock = createClock();
  world.effects = createEffects();
  world.heightAt = heightAt;
  world.resolvePoint = createPointResolver(world);
  const frame = (dt = 1 / 30) => { world.clock.step(dt); world.effects.update(dt); };
  return { world, run: seconds => { for (let t = 0; t < seconds - 1e-9; t += 1 / 30) frame(); } };
}
/** The distance from a point to a polyline, how far along it the nearest point is, which side the point is on and the way there. */
function alongLine(line, x, z) {
  let best = { d: Infinity, s: 0 };
  let s0 = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, az] = line[i], [bx, bz] = line[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (len * len)));
    const d = Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
    if (d < best.d) best = { d, s: s0 + len * t, side: Math.sign((bx - ax) * (z - az) - (bz - az) * (x - ax)), dir: Math.atan2(bz - az, bx - ax) };
    s0 += len;
  }
  return best;
}

test('ten mud prints lie on the trail with water in them', () => {
  const { layout, terrain } = shapeGround({ chapter }, layoutOf(TRAIL), TRAIL.layout.seed);
  const prints = TRAIL.layout.prints;
  assert.equal(prints?.length, 10, 'ten footprints');
  // On the path, down its fen half, in the order she walked them toward the Fen: a stride apart, left foot and right foot in turn.
  const biome = biomeOf(layout);
  const placed = prints.map(p => ({ ...p, ...alongLine(TRAIL.layout.path, ...p.position) }));
  for (const [i, p] of placed.entries()) {
    assert.ok(p.d <= 0.5, `print ${i + 1} is ${p.d.toFixed(2)} m off the middle of the path`);
    assert.ok(biome.shareAt(...p.position) > 0.9, `print ${i + 1} is in the fen half of the trail`);
    const off = Math.abs((((p.heading * Math.PI) / 180 - p.dir + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) * (180 / Math.PI);
    assert.ok(off <= 25, `print ${i + 1} points ${off.toFixed(0)} degrees off the way down the trail`);
    if (i === 0) continue;
    const step = Math.hypot(p.position[0] - placed[i - 1].position[0], p.position[1] - placed[i - 1].position[1]);
    assert.ok(p.s > placed[i - 1].s && step >= 2.6 && step <= 3.4, `print ${i + 1} is ${step.toFixed(2)} m on from the one before`);
    assert.equal(p.side, -placed[i - 1].side, `print ${i + 1} is the other foot's`);
  }
  // Drawn larger than a real sauropod's (the owner's play: at real size they were no bigger than Mosi's feet), and the trail's grass
  // and plants keep out of them: none of their mud lies under another's, and the verge is bare round each.
  assert.ok(PRINT_SIZE >= 1.5, `the prints are ${PRINT_SIZE} times a real one`);
  const bare = TRAIL.layout.keepOut;
  for (const [i, p] of prints.entries()) assert.equal(bare(...p.position), 1, `no grass in print ${i + 1}`);
  const mudOf = prints.map(p => printsKeepOut([p], { size: PRINT_SIZE, margin: 0.001 })); // 1 where a print's mud is, under the ground or not
  const xs = prints.map(p => p.position[0]), zs = prints.map(p => p.position[1]);
  for (let x = Math.min(...xs) - 2; x < Math.max(...xs) + 2; x += 0.1) {
    for (let z = Math.min(...zs) - 2; z < Math.max(...zs) + 2; z += 0.1) {
      const under = mudOf.filter(inside => inside(x, z) >= 1).length;
      assert.ok(under <= 1, `two prints' mud at (${x.toFixed(1)}, ${z.toFixed(1)})`);
    }
  }
  assert.equal(bare(prints[0].position[0] - 3, prints[0].position[1] - 3), 0, 'and the ground away from them keeps its grass');
  const { world, run } = propWorld(terrain.heightAt);
  const mud = createMudPrints(world, { prints, heightAt: terrain.heightAt, size: PRINT_SIZE });
  assert.equal(mud.group.parent, world.scene);
  const meshes = [];
  mud.group.traverse(o => { if (o.isMesh) meshes.push(o); });
  assert.equal(meshes.length, 2, 'two draw calls for all ten: the mud and the water');
  const [mudMesh, waterMesh] = [mud.group.getObjectByName('Mud prints'), mud.group.getObjectByName('Print water')];
  assert.ok(mudMesh && waterMesh);
  const triangles = meshes.reduce((n, m) => n + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0);
  assert.ok(triangles <= 13000, `${triangles} triangles`);
  // the targets: one a print, print1 to print10, over its water
  assert.deepEqual(mud.targets.map(t => t.name), prints.map((_, i) => `print${i + 1}`));
  for (const [i, t] of mud.targets.entries()) {
    const [x, z] = prints[i].position;
    assert.equal(t.radius, 0.6 * PRINT_SIZE, 'a tap radius as large as the print');
    assert.ok(Math.hypot(t.point.x - x, t.point.z - z) < 0.3, `print${i + 1}'s target is over it`);
    const up = t.point.y - terrain.heightAt(x, z);
    assert.ok(up > 0 && up < 0.2, `print${i + 1}'s target is ${up.toFixed(2)} m above the ground`);
  }
  // Pressed into the mud: nothing stands more than a hand's breadth above the ground, and the edge of it goes under the ground,
  // so it never floats on the path; its floor lies under the water.
  const pos = mudMesh.geometry.attributes.position;
  let highest = -Infinity, edgeAbove = 0;
  const edge = mudMesh.geometry.attributes.aEdge;
  assert.ok(edge, 'the mud marks its outer edge');
  for (let i = 0; i < pos.count; i++) {
    const up = pos.getY(i) - terrain.heightAt(pos.getX(i), pos.getZ(i));
    highest = Math.max(highest, up);
    if (edge.getX(i) > 0.5 && up > -0.005) edgeAbove++;
  }
  assert.ok(highest <= 0.1 * PRINT_SIZE, `the rim stands ${(highest * 100).toFixed(1)} cm above the path (6 cm at the heel of a real-size print, more where the trail falls away under the toes)`);
  assert.equal(edgeAbove, 0, 'the outer edge of every print is under the ground');
  // The water: the water's own shader (the same as the pools of the Fen), with a print's state, 2 cm below each rim.
  const pools = createWaterMaterial(world, {});
  assert.equal(waterMesh.material.fragmentShader, pools.material.fragmentShader, "the Fen's water shader");
  assert.equal(waterMesh.material.vertexShader, pools.material.vertexShader);
  assert.ok('PRINT_WATER' in waterMesh.material.defines);
  pools.dispose();
  const wpos = waterMesh.geometry.attributes.position;
  const owner = waterMesh.geometry.attributes.aPrint;
  const levels = prints.map(() => new Set());
  for (let i = 0; i < wpos.count; i++) {
    const k = owner.getX(i);
    const [x, z] = prints[k].position;
    assert.ok(Math.hypot(wpos.getX(i) - x, wpos.getZ(i) - z) < 0.8 * PRINT_SIZE, `the water of print ${k + 1} is over it`);
    levels[k].add(wpos.getY(i).toFixed(4));
  }
  for (const [k, set] of levels.entries()) {
    assert.equal(set.size, 1, `print ${k + 1}'s water is flat`);
    const level = Number([...set][0]);
    assert.ok(Math.abs(mud.rimOf(k) - level - 0.02) < 0.003, `print ${k + 1}'s water lies ${((mud.rimOf(k) - level) * 100).toFixed(1)} cm below its rim`);
    assert.ok(level > mud.floorOf(k) + 0.01, 'above its floor');
    // a giant's: the pool of her hind foot alone is over one and a half metres long, nearly three of Mosi's feet (0.6 m)
    const corners = [];
    for (let i = 0; i < wpos.count; i++) if (owner.getX(i) === k) corners.push([wpos.getX(i), wpos.getZ(i)]);
    const longest = Math.max(...corners.flatMap(a => corners.map(b => Math.hypot(a[0] - b[0], a[1] - b[1]))));
    assert.ok(longest >= 1.5, `print ${k + 1}'s water reaches ${longest.toFixed(2)} m`);
  }
  // A splash rings the water; the count raises a big digit 0.6 m out of it for 1.6 s; a counted print's water goes still and gold.
  run(0.5);
  const splash = mud.splash(2);
  const rings = waterMesh.material.uniforms.uRipples.value.filter(r => r.w > 0);
  assert.ok(rings.some(r => Math.hypot(r.x - prints[2].position[0], r.y - prints[2].position[1]) < 0.3), 'a ring in print 3');
  const counting = mud.count(2);
  let tallest = 0, risen = 0;
  for (let t = 0; t < 1.7 && !counting.done; t += 1 / 30) {
    run(1 / 30);
    const digit = world.scene.getObjectByName('Print digit');
    if (!digit?.visible) continue;
    const box = new THREE.Box3().setFromObject(digit);
    tallest = Math.max(tallest, box.max.y - box.min.y);
    risen = Math.max(risen, box.min.y - mud.levelOf(2));
  }
  assert.ok(counting.done, 'the digit is gone after 1.6 s');
  assert.ok(tallest >= 0.6, `the digit is ${tallest.toFixed(2)} m tall`);
  assert.ok(risen >= 0.5, `and rises ${risen.toFixed(2)} m out of the water`);
  assert.ok(splash.done, 'the splash is over');
  mud.done(2);
  run(1);
  const state = waterMesh.geometry.attributes.aState;
  for (let i = 0; i < state.count; i++) if (owner.getX(i) === 2) assert.ok(state.getX(i) > 0.99, "print 3's water is still and gold");
  // A sauropod's hind foot: one impression with its claw marks on the front edge toward the outside of the foot, her left foot's
  // the mirror of her right's. Where a claw is pressed in on the outside, the same place on the inside is the lip.
  for (const [k, p] of prints.entries()) {
    const out = p.foot === 'left' ? -1 : 1;
    assert.equal(p.foot, k % 2 === 0 ? 'right' : 'left', `print ${k + 1} is her ${k % 2 === 0 ? 'right' : 'left'} foot's`);
    const [cx, , cz] = mud.pointIn(k, 0.39, 0.185 * out);
    const [ix, , iz] = mud.pointIn(k, 0.39, -0.185 * out);
    const claw = mud.groundAt(cx, cz) - terrain.heightAt(cx, cz), inner = mud.groundAt(ix, iz) - terrain.heightAt(ix, iz);
    assert.ok(claw < 0.015, `print ${k + 1}: a claw is pressed in on the outside of the foot (${(claw * 100).toFixed(1)} cm)`);
    assert.ok(inner > 0.02, `print ${k + 1}: the inside there is the lip (${(inner * 100).toFixed(1)} cm)`);
  }
  mud.dispose();
  assert.equal(mud.group.parent, null);
});

test('the sauropod print is drawn as before: its mesh\'s positions are the ones chapter 2 had', () => {
  // the hash of chapter 2's ten prints (positions, colours, triangles) as built before her three-toed print came (chapter 6)
  const { terrain } = shapeGround({ chapter }, layoutOf(TRAIL), TRAIL.layout.seed);
  const { world } = propWorld(terrain.heightAt);
  const mud = createMudPrints(world, { prints: TRAIL.layout.prints, heightAt: terrain.heightAt, size: PRINT_SIZE });
  const g = mud.group.getObjectByName('Mud prints').geometry;
  const hash = createHash('sha256');
  for (const name of ['position', 'color']) hash.update(Buffer.from(g.attributes[name].array.buffer));
  hash.update(Buffer.from(Uint32Array.from(g.index.array).buffer));
  assert.equal(g.attributes.position.count, 8250);
  assert.equal(hash.digest('hex'), '11e2232f28dfa36e850a05797505f6a494b46a4940837f6377168e70993dd6b3');
  mud.dispose();
});

test('her print has three toes and no front crescent; a print with water none has no water', () => {
  // Grameðla's (chapter 6): a Tyrannosaurus track, three toes forward from a broad heel, no front foot's print, 0.8 m long at size 1
  const outline = printOutline('theropod');
  const inside = (u, w) => outline(u, w) < 0;
  // the toes: round an arc 0.32 m out from the heel's front, three runs inside the print, apart
  let runs = 0, was = false;
  for (let a = -80; a <= 80; a += 1) {
    const t = (a * Math.PI) / 180;
    const now = inside(0.32 * Math.cos(t), 0.32 * Math.sin(t));
    if (now && !was) runs++;
    was = now;
  }
  assert.equal(runs, 3, 'three toes');
  // its length: 0.8 m from the heel to the middle toe's claw
  let front = -1, back = 1;
  for (let u = -1; u <= 1; u += 0.005) if (inside(u, 0)) { front = Math.max(front, u); back = Math.min(back, u); }
  assert.ok(Math.abs(front - back - 0.8) < 0.04, `${(front - back).toFixed(3)} m long`);
  // no front crescent: nothing of the print ahead of her toes
  for (let u = front + 0.05; u < 1.2; u += 0.02) for (let w = -0.4; w <= 0.4; w += 0.02) assert.ok(!inside(u, w), `nothing at ${u.toFixed(2)}, ${w.toFixed(2)}`);
  const sauropod = printOutline('sauropod');
  assert.ok(sauropod(0.84, 0) > 0 && sauropod(0.62, 0) > 0, 'the sauropod\'s shape is its own: its front foot is the crescent beside it');

  const heightAt = (x, z) => 0.05 * Math.sin(x * 0.3) + 0.03 * z;
  const { world, run } = propWorld(heightAt);
  const prints = [
    { position: [0, 0], heading: 10, foot: 'right', water: 'none' },
    { position: [2, 0.4], heading: 10, foot: 'left' },
    { position: [4, 0], heading: 10, foot: 'right', water: 'rippling' },
  ];
  const mud = createMudPrints(world, { prints, heightAt, shape: 'theropod', size: 2 });
  const water = mud.group.getObjectByName('Print water');
  const owners = new Set(water.geometry.attributes.aPrint.array);
  assert.deepEqual([...owners].sort(), [1, 2], 'water in the second and third, none in the first');
  // the rippling one keeps rings going on its own; the still pool does not
  const ripples = water.material.uniforms.uRipples.value;
  run(3);
  const near = k => ripples.filter(r => r.z > 0.5 && Math.hypot(r.x - prints[k].position[0], r.y - prints[k].position[1]) < 1.2).length;
  assert.ok(near(2) >= 2, `rings in the rippling one: ${near(2)}`);
  assert.equal(near(1), 0, 'none in the still pool');
  // all three are pressed into the ground and lipped: the middle of the heel lies under the rim round it
  for (const k of [0, 1, 2]) assert.ok(mud.floorOf(k) < mud.rimOf(k), `print ${k + 1}`);
  // a print with no water at all: no water mesh (one draw call)
  const dry = createMudPrints(world, { prints: [prints[0]], heightAt, shape: 'theropod' });
  assert.equal(dry.group.getObjectByName('Print water'), undefined);
  assert.throws(() => createMudPrints(world, { prints, heightAt, shape: 'hadrosaur' }), /shape/);
  mud.dispose();
  dry.dispose();
});

test('a dry print (water none) splashes no water and rings none; one with water does both (audit B12)', () => {
  const heightAt = (x, z) => 0.05 * Math.sin(x * 0.3) + 0.03 * z;
  const { world, run } = propWorld(heightAt);
  const prints = [
    { position: [0, 0], heading: 10, foot: 'right', water: 'none' },
    { position: [4, 0.4], heading: 10, foot: 'left' },
    { position: [8, 0], heading: 10, foot: 'right', water: 'rippling' },
  ];
  const mud = createMudPrints(world, { prints, heightAt, shape: 'theropod', size: 2 });
  const ripples = mud.group.getObjectByName('Print water').material.uniforms.uRipples.value;
  const near = k => ripples.filter(r => r.w > 0 && Math.hypot(r.x - prints[k].position[0], r.y - prints[k].position[1]) < 2).length;
  const drops = () => { let n = 0; world.scene.traverse(o => { if (o.name === 'Print splash') n++; }); return n; };
  run(0.5);
  const was = ripples.map(r => r.toArray().join());
  const dry = mud.splash(0);
  run(0.3);
  assert.equal(near(0), 0, 'no ring in the dry print');
  assert.equal(drops(), 0, 'and no drops of water over it');
  assert.ok(dry.done, 'its Handle is done at once');
  // no ring slot taken: the only slots written meanwhile are the rippling print's own rings
  const taken = ripples.filter((r, i) => r.toArray().join() !== was[i]);
  assert.ok(taken.every(r => Math.hypot(r.x - prints[2].position[0], r.y - prints[2].position[1]) < 2), `${taken.length} slots written, all by the rippling print`);
  // the next to count glimmers: a dry one with glints only, no soft ring
  mud.glimmer(0);
  run(4);
  assert.equal(near(0), 0, 'no glimmer ring in the dry print');
  // a print with water: the ring and the drops, as chapter 2's
  mud.splash(1);
  assert.ok(near(1) >= 1, 'a ring in the pool');
  assert.equal(drops(), 1, 'and its splash of drops');
  mud.glimmer(1);
  run(2);
  assert.ok(near(1) >= 1, 'its glimmer rings it');
  mud.dispose();
});

test('a digit counted before the prints\' first frame rises all the same, late in a long game (audit B15)', () => {
  const heightAt = () => 0;
  const { world, run } = propWorld(heightAt);
  world.clock.step(100); // a hundred seconds into the chapter when the prints are made
  const mud = createMudPrints(world, { prints: [{ position: [0, 0], heading: 0, foot: 'right' }], heightAt });
  const counting = mud.count(0);
  run(1 / 30);
  assert.equal(counting.done, false, 'the digit is still rising after its first frame');
  assert.ok(world.scene.getObjectByName('Print digit'), 'and in the scene');
  run(1.7);
  assert.equal(counting.done, true, 'gone after its 1.6 s');
  mud.dispose();
});

test('berry bushes expose five red targets and the blue ones', () => {
  const { layout, terrain, plan } = planOf(FEN_PLACE);
  const spec = FEN_PLACE.layout.berries;
  assert.ok(spec?.length >= 3, 'bushes on the berry hummocks');
  const bushes = spec.map(b => ({ ...b, position: [b.position[0], terrain.heightAt(...b.position), b.position[1]] }));
  const { world, run } = propWorld(terrain.heightAt);
  const berries = createBerryBushes(world, { bushes });
  const red = berries.targets.filter(t => t.kind === 'red');
  const blue = berries.targets.filter(t => t.kind === 'blue');
  assert.equal(red.length, 5, 'five red berries');
  assert.ok(blue.length >= 2, `${blue.length} blue ones`);
  assert.equal(spec.filter(b => b.kind === 'blue').length, 1, 'one bush of blue berries, for the birds');
  for (const t of berries.targets) {
    assert.match(t.name, /^berry_\d+_\d+$/);
    assert.equal(t.radius, 0.35);
    const [b] = t.name.split('_').slice(1).map(Number);
    const [x, y, z] = bushes[b].position;
    assert.equal(t.kind, bushes[b].kind);
    assert.ok(Math.hypot(t.point.x - x, t.point.z - z) < 0.75 * (bushes[b].size ?? 1), `${t.name} hangs on its bush`);
    assert.ok(t.point.y - y > 0.15 && t.point.y - y < 1.3, `${t.name} is ${(t.point.y - y).toFixed(2)} m up`);
  }
  // on dry hummocks, clear of the Fen's plants, and never in the water
  for (const b of bushes) {
    assert.equal(layout.water.depthAt(b.position[0], b.position[2]), 0, `the bush at ${b.position} stands on dry ground`);
    const near = plan.placements.filter(p => p.name !== 'mossHummock' && Math.hypot(p.x - b.position[0], p.z - b.position[2]) < 0.9 + (p.radius ?? 0.5));
    assert.deepEqual(near.map(p => p.name), [], `nothing grows where the bush at ${b.position} stands`);
  }
  let calls = 0;
  berries.group.traverse(o => { if (o.isMesh && o.visible) calls++; });
  assert.ok(calls <= 2, `${calls} draw calls`);
  // a picked berry flies to the point and leaves its bush; the bush shakes
  const to = new THREE.Vector3(bushes[0].position[0] + 2, bushes[0].position[1] + 0.8, bushes[0].position[2]);
  const flight = berries.pick(red[0].name, to);
  const shake = berries.shake(0);
  run(0.1);
  assert.equal(berries.picked.has(red[0].name), true);
  run(1.5);
  assert.equal(flight.done, true, 'the berry has flown');
  assert.equal(shake.done, true, 'the bush has shaken');
  assert.ok(berries.flying.position.distanceTo(to) < 0.01, 'and ends at the point');
  berries.dispose();
  assert.equal(berries.group.parent, null);
});

// The berry search from behind Egill where he picks (fen_pick), on a 16:10 screen: the camera at `from` looking at `to`, turned
// `yaw` degrees about the vertical (negative to the left, as the free look turns).
function pickView(terrain, yaw = 0) {
  const { position: [ex, , ez], heading } = EGILL_PICKS;
  const h = THREE.MathUtils.degToRad(heading);
  const local = ([x, y, z]) => [ex + x * Math.cos(h) - z * Math.sin(h), terrain.heightAt(ex, ez) + y, ez + x * Math.sin(h) + z * Math.cos(h)];
  const { position, target, fov } = FEN_PLACE.shots.fen_pick;
  const from = local(position.offset), to = local(target.offset);
  const a = THREE.MathUtils.degToRad(yaw), dx = to[0] - from[0], dz = to[2] - from[2];
  const camera = new THREE.PerspectiveCamera(fov, 1.6, 0.1, 300);
  camera.position.fromArray(from);
  camera.lookAt(from[0] + dx * Math.cos(a) - dz * Math.sin(a), to[1], from[2] + dx * Math.sin(a) + dz * Math.cos(a));
  camera.updateMatrixWorld();
  return camera;
}
const seenBy = (camera, point, margin = 0.95) => {
  const p = point.clone().project(camera);
  return p.z < 1 && Math.abs(p.x) < margin && Math.abs(p.y) < margin;
};

for (const quality of ['fallback', 'tablet', 'high']) test(`all five bunches can be seen as the free look turns, and the berry hints are true (${quality})`, async () => {
  const { layout, terrain } = planOf(FEN_PLACE);
  const spec = FEN_PLACE.layout.berries;
  const bushes = spec.map(b => ({ ...b, position: [b.position[0], terrain.heightAt(...b.position), b.position[1]] }));
  const { world } = propWorld(terrain.heightAt);
  if (quality !== 'fallback') {
    world.loadModel = loadGlb;
    world.q = PRESETS[quality];
    await loadStoryModels(world, 'kafli3');
    const basket = createBasket(world);
    const bowl = basket.group.getObjectByName('Basket bowl');
    assert.equal(bowl.geometry.index.count / 3, 1280);
    assert.ok(Math.abs(bowl.geometry.boundingBox.max.y - .122) < .01);
    basket.dispose();
  }
  const berries = createBerryBushes(world, { bushes, fruitSize: 1.81 });
  const red = berries.targets.filter(t => t.kind === 'red');
  const bushOf = t => spec[Number(t.name.split('_')[1])];
  assert.equal(red.length, 5, 'five red bunches still');
  const redBushes = spec.filter(b => b.kind === 'red');
  assert.ok(redBushes.length >= 4, `on ${redBushes.length} bushes (the owner's play of 2026-10-25: all five were on one screen)`);
  // As the search opens, the child sees at most the big bush's two; the rest are found by turning, never further than the free look
  // reaches, and each is a bunch to see, not a glint: no leaf of any bush between the camera and it.
  const opening = pickView(terrain);
  const atStart = red.filter(t => seenBy(opening, t.point));
  assert.ok(atStart.length <= 2, `${atStart.map(t => t.name).join(', ')} in the opening view`);
  const leaves = berries.group.children.find(o => o.name === 'Berry bushes'); // the leaves (the group has the name too, and holds the berries)
  const ray = new THREE.Raycaster();
  const flat = new THREE.Vector3();
  if (quality !== 'fallback') {
    assert.equal(leaves.geometry.attributes.aBush.count, leaves.geometry.attributes.uv.count);
    assert.ok(leaves.geometry.index.count / 3 <= bushes.length * (quality === 'tablet' ? 1100 : 3000));
  }
  const distant = leaves.geometry;
  berries.glimmer(true);
  if (quality === 'tablet') assert.ok(leaves.geometry.index.count > distant.index.count);
  for (const t of red) {
    const yaws = [];
    for (let yaw = PICK_LOOK.yaw[0]; yaw <= PICK_LOOK.yaw[1]; yaw += 5) if (seenBy(pickView(terrain, yaw), t.point, 0.8)) yaws.push(yaw);
    assert.ok(yaws.length, `${t.name} comes into view as the free look turns`);
    const camera = pickView(terrain, yaws[Math.floor(yaws.length / 2)]);
    const toIt = t.point.clone().sub(camera.position);
    ray.set(camera.position, toIt.clone().normalize());
    const hit = ray.intersectObject(leaves)[0];
    assert.ok(!hit || hit.distance > toIt.length() - 0.03, `${t.name} is behind a leaf ${hit ? (toIt.length() - hit.distance).toFixed(2) : 0} m in front of it`);
    flat.copy(toIt).setY(0);
    assert.ok(flat.length() < 9, `${t.name} is ${flat.length().toFixed(1)} m off: near enough to see as berries`);
  }
  berries.glimmer(false);
  assert.equal(leaves.geometry, distant);
  // Mosi's hints, one to each bush, in the order the search gives them (the first bunch not found yet): the big bush, then near the
  // water, then under the leaves, each true of its bush.
  const HINTS = ['k2_mosi_hint_berry1', 'k2_mosi_hint_berry2', 'k2_mosi_hint_berry3'];
  const order = red.map(t => HINTS.indexOf(bushOf(t).hint));
  assert.ok(order.every((k, i) => k >= 0 && (i === 0 || k >= order[i - 1])), `the hints go ${order.map(k => k + 1).join(', ')}`);
  for (const b of redBushes) {
    const water = layout.water.shape.signedAt(...b.position);
    if (b.hint === HINTS[0]) assert.ok((b.size ?? 1) > Math.max(...spec.filter(o => o !== b).map(o => o.size ?? 1)), '"Ég sé rauð ber við stóra runnann!": the biggest bush');
    if (b.hint === HINTS[1]) assert.ok(water < 1.5, `"Kíktu nær vatninu!": ${water.toFixed(2)} m from the water`);
    if (b.hint === HINTS[2]) assert.ok(b.low, '"Þarna, undir laufinu!": its bunch hangs under its leaves');
  }
  for (const t of red.filter(r => bushOf(r).low)) {
    const b = bushes[Number(t.name.split('_')[1])];
    assert.ok(t.point.y - b.position[1] < 0.35, `${t.name} hangs low, ${(t.point.y - b.position[1]).toFixed(2)} m up`);
  }
  for (const target of red) berries.pick(target.name, new THREE.Vector3());
  const blue = berries.group.getObjectByName('Berries');
  assert.equal(blue.count, 3 * 6);
  assert.ok(blue.instanceColor.getZ(0) > blue.instanceColor.getX(0), 'the remaining fruit stays blue');
  berries.dispose();
});

// ---- the look -------------------------------------------------------------------------------

test('the Fen has its own palette', () => {
  assert.equal(FEN.grassSun, '#c9b45a');
  assert.equal(FEN.grassTip, '#e3d08a');
  assert.equal(FEN.grassBase, '#6b7a3a');
  assert.equal(FEN.mud, '#4a3a2c');
  assert.equal(FEN.waterDeep, '#3f7a6e');
  assert.equal(FEN.waterSky, '#a9c9c4');
  assert.equal(FEN.bark, '#5a4636');
  assert.equal(FEN.hangingMoss, '#8aa05a');
  assert.equal(FEN.lilyPad, '#4f8a4a');
  assert.equal(FEN.mist, '#cfe0d6');
});

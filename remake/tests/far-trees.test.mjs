import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadGlb } from './glb.mjs';
import { chapter as kafli2 } from '../chapters/kafli2.js';
import { chapter as kafli3, GRAMEDLA_FAR } from '../chapters/kafli3.js';
import { SIKI_SHOTS } from '../chapters/kafli2-siki.js';
import { TEASE } from '../chapters/kafli3-lookout.js';
import { PAST_THE_TREES } from '../chapters/kafli3-valley.js';
import { PRESETS } from '../engine/quality.js';
import { pickLook } from '../engine/looks.js';
import { sunDirection } from '../engine/lighting.js';
import { createWind } from '../engine/wind.js';
import { FEN, FOREST } from '../world/forest/config.js';
import { readForestModels } from '../world/forest/painted.js';
import { createForest } from '../world/forest/forest.js';
import { createFarTreesSteps } from '../world/forest/far-trees.js';
import { createSharedUniforms } from '../world/forest/materials.js';
import { createSpeciesLibrary } from '../world/forest/species.js';
import { FRESH } from '../world/forest/slices.js';

// The far forest of a lush fen (world/forest/far-trees.js with config.js FEN.far.trees): its own conifers in loose groves where the flat
// silhouettes stood, and never in the way of what the story shows far off. And its trunks near by, lit in the shade (config.js FEN.barkFill).
const assets = readForestModels(await loadGlb(new URL('../assets/forest/skogur.glb', import.meta.url)));

async function forestOf(layout) {
  const look = pickLook('kafli3Clear');
  const world = {
    THREE, renderer: { getDrawingBufferSize: v => v.set(1280, 800), info: { render: { frame: 0, triangles: 0 } } }, scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(40, 1.6, 0.1, 1200), q: PRESETS.tablet, params: new URLSearchParams(), look,
    lighting: { direction: sunDirection(look), sun: new THREE.DirectionalLight(), focusRadius: 10 }, wind: createWind(), chapter: { look: 'kafli3Clear', actors: {} },
    heightAt: () => 0, actors: new Map(), forestModels: assets,
  };
  return createForest(world, layout);
}
const place = (chapter, name, over = {}) => forestOf({ ...chapter.locations[name].layout, actors: undefined, ...over });
const fen = await place(kafli3, 'fen');
const far = forest => forest.info.farTrees;
const toLine = ([ax, az], [bx, bz], { x, z }) => {
  const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz), along = ((x - ax) * dx + (z - az) * dz) / l;
  return { along, aside: Math.abs((x - ax) * dz - (z - az) * dx) / l };
};

test('a lush fen has its own trees far off, in a couple of triangles each; a fen that is not lush the silhouettes it had', async () => {
  const trees = far(fen), kinds = new Set(trees.map(t => t.name));
  assert.ok(trees.length > 150 && trees.length < 900, `${trees.length} trees`);
  assert.ok(kinds.has('swampConifer') && !kinds.has('broadleaf'), [...kinds].join(' '));
  const conifers = trees.filter(t => t.name === 'swampConifer').length, araucarias = trees.filter(t => t.name === 'araucaria').length;
  assert.ok(araucarias > 0 && araucarias < conifers / 4, `${conifers} conifers and a few araucarias (${araucarias})`);
  const plain = await place(kafli3, 'fen', { lush: false });
  assert.equal(far(plain), null);
  assert.equal(plain.info.farRings, FEN.far.rings);
  assert.equal(fen.info.farRings, FEN.far.trees.backdrop);
  assert.equal(FEN.far.trees.backdrop.length, 1, 'one calm ring behind them');
  assert.ok(fen.info.farTriangles + 2 * trees.length < plain.info.farTriangles, 'and it all takes fewer triangles than the silhouettes did');
});

test('the fen still opens out: its far trees stand past everything it plants, with open stretches between their groves', () => {
  const [cx, cz] = kafli3.locations.fen.layout.clearing.center, trees = far(fen).filter(t => t.name !== 'bush');
  const radius = trees.map(t => Math.hypot(t.x - cx, t.z - cz));
  assert.ok(Math.min(...radius) > kafli3.locations.fen.layout.forestEdge + FEN.reach + 15, `the nearest at ${Math.min(...radius).toFixed(0)} m`);
  const nearest = trees.filter((t, i) => radius[i] < Math.min(...radius) + 8), turns = nearest.map(t => Math.atan2(t.z - cz, t.x - cx)).sort((a, b) => a - b);
  const widest = Math.max(...turns.map((a, i) => (i ? a - turns[i - 1] : a - turns.at(-1) + Math.PI * 2)));
  assert.ok(widest > 0.3, `the widest opening in the nearest row is ${(widest * 180 / Math.PI).toFixed(0)} degrees`);
});

test('no far tree stands in water, or before or behind a friend the lookout looks for', async () => {
  for (const [chapter, name] of [[kafli2, 'siki'], [kafli3, 'fen'], [kafli3, 'dalur'], [kafli2, 'fenjaslod']]) {
    const forest = name === 'fen' ? fen : await place(chapter, name), { layout } = chapter.locations[name], trees = far(forest);
    assert.ok(trees.length > 100, `${name}: ${trees.length} trees`);
    for (const t of trees) assert.ok(!(forest.water?.depthAt?.(t.x, t.z) > 0), `${name}: a tree in the water at ${t.x.toFixed(0)}, ${t.z.toFixed(0)}`);
    const from = layout.lookout && [layout.lookout[0], layout.lookout[2]], friends = [...Object.values(layout.farFriends ?? {}), ...(layout.farOpen ?? [])];
    for (const friend of friends) for (const t of trees) {
      const { along, aside } = toLine(from, friend, t);
      assert.ok(along < 0 || (aside > 8 && aside / along > 0.07), `${name}: a tree ${aside.toFixed(1)} m off the line to ${friend}, ${along.toFixed(0)} m out`);
    }
  }
  assert.equal(kafli3.locations.fen.layout.farOpen.length, 1, 'Grameðla, whom the planner does not know of, has her line open too');
});

// The forest as the game plants it, and which of its plants have a point of their own in `box` ([left, top, right, bottom] of 1280 by 800), up to
// `within` metres from the camera.
const asPlayed = (chapter, name) => forestOf({ ...chapter.locations[name].layout, shots: chapter.locations[name].shots });
function inTheWay(forest, { position, target, fov, zoom = 1 }, [left, top, right, bottom], within) {
  const camera = new THREE.PerspectiveCamera(fov, 1.6, 0.1, 1200), at = new THREE.Vector3();
  camera.zoom = zoom; camera.position.fromArray(position); camera.lookAt(...target); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  return forest.placements.filter(({ model, scale, rot = 0, x, y, z }) => [model.solid, model.thin].some(part => {
    const c = Math.cos(rot), s = Math.sin(rot), pos = part?.pos ?? [];
    for (let k = 0; k < pos.length; k += 3) {
      at.set(x + (pos[k] * c + pos[k + 2] * s) * scale, y + pos[k + 1] * scale, z + (pos[k + 2] * c - pos[k] * s) * scale);
      if (at.distanceTo(camera.position) > within) continue;
      at.project(camera);
      const px = (at.x + 1) * 640, py = (1 - at.y) * 400;
      if (Math.abs(at.z) < 1 && px > left && px < right && py > top && py < bottom) return true;
    }
    return false;
  })).map(p => `${p.name} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`);
}

test('no planted tree stands before a friend the shot is there to show, now that their crowns are full', async () => {
  const [siki, dalur, here] = await Promise.all([asPlayed(kafli2, 'siki'), asPlayed(kafli3, 'dalur'), asPlayed(kafli3, 'fen')]);
  assert.deepEqual(inTheWay(siki, SIKI_SHOTS.ferry_back, [860, 420, 1115, 790], 20), [], 'chapter 2, over the trees from the ferry: Þórseðla in the mist, no young pine without mist in front of her');
  assert.deepEqual(inTheWay(dalur, PAST_THE_TREES, [380, 540, 760, 790], 15), [], 'chapter 3, past the trees: Þórseðla’s head as she turns and comes toward the camera');
  // Grameðla in the spyglass, from the search's camera on Þórseðla's head: side-on, 7 m of her behind where she stands and 5.4 m before it as she
  // roars, up to 5.5 m tall. The gap between the pines holds the whole of her, and there are pines on her right to go behind.
  const glass = { position: [0.56, 10.8, -6.6], target: TEASE.aim, fov: TEASE.fov, zoom: TEASE.zoom }, ahead = [Math.cos(-62.5 * Math.PI / 180), Math.sin(-62.5 * Math.PI / 180)];
  const camera = new THREE.PerspectiveCamera(glass.fov, 1.6, 0.1, 1200);
  camera.zoom = glass.zoom; camera.position.fromArray(glass.position); camera.lookAt(...glass.target); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const [tail, snout] = [-7, 5.4].map(m => (new THREE.Vector3(GRAMEDLA_FAR[0] + ahead[0] * m, 4, GRAMEDLA_FAR[1] + ahead[1] * m).project(camera).x + 1) * 640);
  assert.ok(tail > 300 && snout < 980, `all of her in the glass (${tail.toFixed(0)} to ${snout.toFixed(0)})`);
  assert.deepEqual(inTheWay(here, glass, [tail, 305, snout, 480], 138), [], 'chapter 3, Grameðla far off: her head free as she roars');
  assert.ok(inTheWay(here, glass, [snout, 305, snout + 160, 480], 138).length >= 2, 'and pines beside her, to walk in behind');
});

test('they are made a little at a time, for the story plays meanwhile: a tree\'s picture, a drawing of them all, a few dozen planted', () => {
  let drawings = 0, baked = 0, planted = 0;
  const renderer = {
    getRenderTarget: () => null, setRenderTarget() {}, getClearColor: c => c, getClearAlpha: () => 1, setClearColor() {}, clear() {},
    render(scene) { drawings++; baked = scene.children.length; },
  };
  const { layout } = kafli3.locations.fen, world = { renderer, wind: createWind() }, set = FEN.far.trees, kinds = Object.values(set.kinds).flat().length;
  const steps = createFarTreesSteps(world, {
    layout: { ...layout, keepOut: undefined }, seed: 1, terrain: { heightAt: () => { planted++; return 0; } }, library: createSpeciesLibrary(1, assets, { lush: true }),
    shared: createSharedUniforms(world, new THREE.Texture(), new THREE.Texture()), q: PRESETS.tablet, set,
  });
  const most = { planted: 0, steps: 0 };
  let fresh = false, next;
  do {
    const before = { drawings, planted };
    next = steps.next();
    const drew = drawings - before.drawings, put = planted - before.planted;
    assert.ok(drew === 0 || (drew === 1 && fresh && put === 0), `${drew} drawings in a step${fresh ? '' : ' that is not a slice of its own'}, with ${put} trees planted`);
    if (!drawings) most.steps++;
    most.planted = Math.max(most.planted, put);
    fresh = next.value === FRESH;
  } while (!next.done);
  assert.equal(drawings, 2, 'their colours and what their light needs');
  assert.equal(baked, kinds);
  assert.ok(most.steps > 2 * kinds, `${most.steps} steps before the first drawing: a tree at a time`);
  assert.ok(most.planted > 0 && most.planted <= 40, `${most.planted} trees planted in one step`);
  assert.equal(next.value.count, next.value.placements.length);
});

test('bark in a lush fen takes the light the ground throws back, the trail out of the forest too; every other place has the bark it had', async () => {
  const barks = ({ group }) => {
    const out = new Set();
    group.traverse(o => { const key = o.isMesh && o.material.customProgramCacheKey?.(); if (key && key.includes('-bark')) out.add(/-bark-fill/.test(key)); });
    return [...out];
  };
  const { light, near, nearBlended } = FEN.barkFill;
  assert.ok(light.every(v => v > 0) && light[0] > light[2] && near[0] < near[1], 'a warm light, near the camera only');
  assert.ok(nearBlended[0] < nearBlended[1] && nearBlended[0] >= near[1], 'and farther on the trail, whose camera stands farther from its trees');
  assert.deepEqual(barks(fen), [true]);
  assert.deepEqual(barks(await place(kafli3, 'fen', { lush: false })), [], 'no grain and no such light where the place is not lush');
  assert.deepEqual(barks(await place(kafli2, 'fenjaslod')), [true], 'the trunk beside Mosi\'s face at the second footprint was black');
  assert.deepEqual(barks(await place(kafli2, 'burknalaut')), [false], 'chapter 2\'s glade is forest');
});

test('the shade of a crown on a trunk\'s sunny side is filled as well, and only bark reads what the shadow took', async () => {
  const program = forest => {
    let found = null;
    forest.group.traverse(o => { if (!found && o.isMesh && o.material.customProgramCacheKey?.().includes('-bark')) found = o.material; });
    const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader, defines: found.defines };
    found.onBeforeCompile(shader);
    return shader;
  };
  const filled = program(fen), { fragmentShader: f, uniforms, defines } = filled;
  assert.ok('FOREST_BARK_FILL' in defines && uniforms.uBarkFill.value.x > 0);
  assert.deepEqual(uniforms.uBarkNear.value.toArray(), FEN.barkFill.near);
  assert.deepEqual(program(await place(kafli2, 'fenjaslod')).uniforms.uBarkNear.value.toArray(), FEN.barkFill.nearBlended);
  const taken = f.indexOf('gShaded = forestEdge'), read = f.indexOf('max( smoothstep( 0.1, 0.75, away ), gShaded )'), sum = f.indexOf('vec3 outgoingLight');
  assert.ok(taken > 0 && taken < read && read < sum, 'taken from the shadow map, then read by the bark, before the light is summed');
  assert.equal(f.split('totalEmissiveRadiance += uBarkFill').length, 2, 'once');
  assert.match(f, /float wood = 1\.0 - smoothstep\( 0\.1, 0\.45, vLeaf \);\s+totalEmissiveRadiance \+= uBarkFill [^;]*\* wood;/, 'eased out where a trunk runs up into its crown: in chapter 3 it ended in a black zigzag over Egill');
  const plain = program(await place(kafli2, 'burknalaut'));
  assert.ok(!('FOREST_BARK_FILL' in plain.defines) && !plain.fragmentShader.includes('uBarkFill'), 'no such light in the forest');
});

test('chapter 1\'s far forest is the one it had', () => {
  assert.equal(FOREST.lush.far.rows.length, 7);
  assert.ok(!FOREST.lush.far.rows.some(r => r.gaps), 'no openings in the wall round the glade');
});

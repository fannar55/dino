import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MeshBasicMaterial, PerspectiveCamera } from 'three';
import { loadGlb } from './glb.mjs';
import { chapter } from '../chapters/kafli1.js';
import { whiteTreesFor } from '../chapters/kafli4.js';
import { createStageLook } from '../world/fjall/look.js';
import { PRESETS } from '../engine/quality.js';
import { loadForestModels, readForestModels } from '../world/forest/painted.js';
import { createSpeciesLibrary } from '../world/forest/species.js';
import { shapeGround } from '../world/forest/forest.js';
import { planForest } from '../world/forest/plan.js';
import { createBatcher, cullBatches } from '../world/forest/batch.js';

const file = new URL('../assets/forest/skogur.glb', import.meta.url);
const gltf = await loadGlb(file);
const assets = readForestModels(gltf);

test('the forest is one texture-free GLB with three usable levels of each model', () => {
  const bytes = fs.readFileSync(file);
  const manifest = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
  assert.ok(bytes.length < 800000);
  assert.equal(manifest.images?.length ?? 0, 0);
  assert.equal(manifest.meshes.length, 57);
  assert.equal(assets.size, 19);
  for (const [name, levels] of assets) {
    let count = 4001;
    for (const { index, x, normals, rgb, size } of levels) {
      assert.ok(index.length / 3 < count && index.length > 0, name);
      count = index.length / 3;
      assert.ok(index.every(i => 3*i < x.length), name);
      assert.ok(x.every(Number.isFinite) && normals.every(Number.isFinite), name);
      assert.ok(rgb.every(v => v >= 0 && v <= 1), name);
      assert.ok(size.y > levels[0].size.y * .57 && size.x > levels[0].size.x * .49, name);
    }
  }
});

test('the original, broadleaf, trees and full forest previews use the expected models', async () => {
  for (const [mode, n] of [['original', 0], ['leaves', 3], ['trees', 9], ['', 19]]) {
    let calls = 0;
    const w = { params: new URLSearchParams({ wood: mode }), loadModel(url) {
      calls++;
      assert.equal(url.href, file.href);
      return loadGlb(url);
    } };
    await loadForestModels(w);
    assert.equal(w.forestModels?.size ?? 0, n);
    assert.equal(calls, n ? 1 : 0);
    if (mode === 'leaves') assert.deepEqual([...w.forestModels.keys()].sort(), ['almur','eik','lind']);
  }
  const offline = { loadModel: async () => { throw new Error('test offline'); } };
  await loadForestModels(offline);
  assert.equal(offline.forestModels, undefined);
  assert.ok(createSpeciesLibrary(11, offline.forestModels).get('broadleaf', 0).solid.triangles > 0);
});

function opening(forestModels, q = PRESETS.tablet, layout = chapter.locations.rjodur.layout) {
  const world = { chapter, q, forestModels };
  const { shots } = chapter.locations.rjodur;
  const ground = shapeGround(world, { ...layout, shots });
  const seed = layout.seed;
  return planForest({ world, q, seed, library: createSpeciesLibrary(seed, forestModels), ...ground });
}

test('Mosi’s oak towers over the other trees without moving the rest of the clearing', () => {
  const { landmarkTrees: [oak], ...without } = chapter.locations.rjodur.layout;
  const [x, z] = oak.position;
  for (const q of Object.values(PRESETS)) {
    const { placements } = opening(assets, q);
    const tree = placements.find(p => p.x === x && p.z === z);
    assert.equal(tree.model.forestAsset, 'eik');
    const others = placements.filter(p => p !== tree);
    const tallest = Math.max(...others.filter(p => p.model.trunk).map(p => p.y + p.model.height * p.scale));
    assert.ok(tree.y + tree.model.height * tree.scale > tallest + 6, q.name);
    const location = ({ name, x, z, rot, scale }) => [name, x, z, rot, scale];
    assert.deepEqual(others.map(location), opening(assets, q, without).placements.map(location));
  }
});

test('the opening preserves every original plant, actor clearance and tree anchor', () => {
  const original = opening(null), painted = opening(assets);
  const describe = ({ name, variant, x, y, z, rot, scale, model }) =>
    [name, variant, x, y, z, rot, scale, model.trunk, model.crown, model.height, model.radius];
  assert.deepEqual(painted.placements.slice(0, original.placements.length).map(describe), original.placements.map(describe));
  assert.deepEqual(painted.placements.slice(original.placements.length).map(p => p.model.forestAsset), ['stubbur','raetur']);
  for (const p of painted.placements.slice(-2)) {
    assert.ok(painted.blocked(p.x, p.z));
    assert.equal(p.models.length, 3);
    assert.ok(p.model.solid.triangles >= assets.get(p.name)[0].index.length / 3);
    if (p.name === 'stubbur') assert.ok(p.model.solid.triangles > assets.get('stubbur')[0].index.length/3 + assets.get('hreidur')[0].index.length/3);
  }
  const trees = painted.placements.filter(p => p.name === 'broadleaf');
  assert.equal(trees.length, original.stats.counts.broadleaf);
  assert.deepEqual([...new Set(trees.map(t => t.model.forestAsset))].sort(), ['almur', 'eik', 'lind']);
  for (const p of painted.placements.filter(p => p.model.forestAsset)) {
    for (const {model:m} of p.models) {
      const b = m.solid;
      assert.ok(b.pos.every(Number.isFinite) && b.nrm.every(Number.isFinite), p.name);
      if (m.trunk) {
        assert.ok(b.wind.some((v,i) => i % 3 === 0 && v > 0), p.name);
        assert.ok(Math.min(...b.pos.filter((_,i) => i%3 === 1)) < .01, p.name);
      }
    }
  }
});

test('a tree draws once per view at the right level, with the low preset skipping level zero', () => {
  const p = opening(assets).placements.find(t => t.name === 'broadleaf' && t.models.length === 3);
  const batch = createBatcher();
  batch.add(p);
  const material = new MeshBasicMaterial();
  const { meshes } = batch.build(() => ({ material }));
  const c = new PerspectiveCamera(50, 16/9, .1, 200);
  const y = p.y + p.model.height * p.scale * .5;
  for (const [dist, lod] of [[2, 0], [120, 2], [2, 0]]) {
    c.position.set(p.x, y, p.z + dist);
    c.lookAt(p.x, y, p.z);
    c.updateMatrixWorld();
    cullBatches(meshes, c);
    const drawn = meshes.flatMap(m => m.userData.cull.kept);
    assert.deepEqual(drawn.map(r => r.lod), [lod]);
    assert.equal(drawn[0].count, p.models[lod].model.solid.idx.length);
  }
  meshes.forEach(m => m.geometry.dispose());
  material.dispose();
  const low = opening(assets, PRESETS.low);
  for (const t of low.placements.filter(t => t.model.forestAsset)) assert.ok(t.models.every(l => l.level > 0));
});

// Where the vertical line through a spot meets a model.
function heightsAt({ pos, idx }, x, z) {
  const heights = [];
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i], idx[i+1], idx[i+2]].map(v => [pos[3*v] - x, pos[3*v+1], pos[3*v+2] - z]);
    const u = b[2]*c[0] - b[0]*c[2], v = c[2]*a[0] - c[0]*a[2], w = a[2]*b[0] - a[0]*b[2], area = u + v + w;
    if (area && u*area >= 0 && v*area >= 0 && w*area >= 0) heights.push((u*a[1] + v*b[1] + w*c[1]) / area);
  }
  return heights;
}

test('swamp moss hangs from the painted tree and the original movement hooks survive', () => {
  const library = createSpeciesLibrary(11, assets);
  const names = new Set();
  for (const kind of ['broadleaf', 'araucaria', 'swampConifer', 'treeFern', 'flowers', 'mushrooms', 'rock', 'log', 'waterLily']) {
    for (let variant = 0; variant < 3; variant++) {
      const model = library.get(kind, variant);
      if (model.forestAsset) names.add(model.forestAsset);
      if (kind !== 'swampConifer') continue;
      assert.ok(model.moss.length > 0);
      // Placed once: at every distance the top is hidden in the crown, at one of them just over the underside of its leaves.
      const levels = [0, 1, 2].map(lod => library.get(kind, variant, lod));
      for (const { moss } of levels) assert.deepEqual(moss, model.moss);
      for (const { p: [x, y, z] } of model.moss) {
        const under = levels.map(({ solid }, lod) => {
          const over = heightsAt(solid, x, z).map(h => h - y);
          assert.ok(over.some(h => h > 0) && over.some(h => h < 0), `${model.forestAsset} ${lod}`);
          return Math.max(...over.filter(h => h < 0));
        });
        assert.ok(Math.max(...under) > -.5, `${model.forestAsset} ${under}`);
      }
    }
  }
  assert.equal(names.size, 16);
  assert.equal(library.get('flowers', 0).solid.pivots[0].kind, 'nod');
  assert.equal(library.get('mushrooms', 1).solid.pivots[0].kind, 'hop');
  assert.equal(library.get('waterLily', 0).forestAsset, 'vatnalilja');
  assert.equal(library.get('waterLily', 1).forestAsset, undefined);
});

test('the take-off and mountain reuse the assets without changing the original preview', () => {
  const world = { q: PRESETS.tablet, params: new URLSearchParams() };
  const painted = { ...world, forestModels: assets };
  const old = whiteTreesFor(world);
  const next = whiteTreesFor(painted);
  const footprint = ({x,z,name,rot,scale}) => [x,z,name,rot,scale];
  assert.deepEqual(next.trees.map(footprint), old.trees.map(footprint));
  const conifers = next.trees.filter(t => t.name === 'swampConifer');
  assert.ok(conifers.length);
  for (const tree of conifers) assert.ok(tree.models.every(m => ['fen', 'myri'].includes(m.model.forestAsset)));
  assert.ok(whiteTreesFor(world).trees.every(t => !t.models[0].model.forestAsset));
  const original = createStageLook(world);
  const updated = createStageLook(painted);
  try {
    assert.equal(original.library.get('broadleaf', 0).forestAsset, undefined);
    assert.equal(updated.library.get('broadleaf', 0).forestAsset, 'lind');
  } finally {
    original.dispose();
    updated.dispose();
  }
});

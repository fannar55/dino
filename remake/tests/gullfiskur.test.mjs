import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Box3, Mesh, Vector3 } from 'three';
import { crowdModelFrom } from '../world/critters/crowd-models.js';
import { loadGlb } from './glb.mjs';
import { loadStoryModels, SPECIES } from '../world/story-models.js';
import { lakeFish, dressFish } from '../world/critters/lake-fish.js';

for (const name of SPECIES) test(`${name} keeps its face still through the whole tail stroke at both distances`, async () => {
  const url = new URL(`../assets/critters/${name}.glb`, import.meta.url);
  assert.ok(fs.statSync(url).size < 110 * 1024);
  const { lods, material } = crowdModelFrom(await loadGlb(url));
  assert.equal(lods.length, 2);
  for (const [level, { geometry }] of lods.entries()) {
    assert.ok(geometry.index.count / 3 <= [1800, 400][level]);
    assert.equal(geometry.attributes.uv.count, geometry.attributes.position.count);
    const mesh = new Mesh(geometry, material);
    const flex = mesh.morphTargetDictionary.flex;
    assert.ok(Number.isInteger(flex));
    const box = new Box3(), left = new Vector3(), right = new Vector3(), mid = new Vector3();
    let tail = 0, headPoints = 0;
    for (let i = 0; i < geometry.attributes.position.count; i++) {
      mesh.morphTargetInfluences[flex] = 0;
      mesh.getVertexPosition(i, left);
      mesh.morphTargetInfluences[flex] = 1;
      mesh.getVertexPosition(i, right);
      mid.lerpVectors(left, right, 0.5);
      box.expandByPoint(mid);
      if (mid.x > 0.035) {
        headPoints++;
        assert.ok(left.distanceTo(right) < 0.0001);
      }
      if (mid.x < -0.14) tail = Math.max(tail, Math.abs(left.z - right.z));
    }
    assert.ok(headPoints > 20);
    assert.ok(tail > 0.10 && tail < 0.13);
    assert.ok(Math.abs(box.max.x - box.min.x - 0.30) < 0.002);
    assert.ok(Math.abs(box.getCenter(mid).y - 0.044) < 0.003);
    geometry.dispose();
  }
  material.dispose();
});

test('book replays load the same species as their parent scenes', async () => {
  const pond = [...SPECIES, 'drekafluga'];
  for (const [chapter, names] of Object.entries({
    vaengir: ['bleikja'], kafli5: pond, tjornin: pond, djamm: pond, tjorn3d: SPECIES,
    veisla: ['gullfiskur'], stjornusmidja: ['gullfiskur'],
  })) {
    const world = { loadModel: loadGlb };
    await loadStoryModels(world, chapter);
    assert.deepEqual(Object.keys(world.storyModels).sort(), [...names].sort(), chapter);
  }
});

test('only chapter assets load and a fish changes species without changing its tap transform', async () => {
  const world = { loadModel: loadGlb, q: { name: 'tablet' } };
  await loadStoryModels(world, 'kafli2');
  assert.deepEqual(Object.keys(world.storyModels).sort(),
    ['runni', ...SPECIES, 'froskur', 'drekafluga', 'brunnklukka', 'vatnalaesingi', 'salamandra'].sort());
  const fish = lakeFish(world, 'gullfiskur', 5, true);
  fish.position.set(1, 2, 3);
  const start = fish.geometry;
  assert.ok(start.index.count / 3 > 1000, 'detailed fish swim past the camera underwater');
  for (const species of SPECIES) {
    dressFish(fish, world, species);
    assert.equal(fish.userData.species, species);
    assert.equal(fish.geometry.index.count / 3, 360);
    assert.notEqual(fish.geometry, start);
    assert.equal(fish.morphTargetInfluences[fish.morphTargetDictionary.flex], .5);
    assert.equal(fish.scale.x, 5);
    assert.deepEqual(fish.position.toArray(), [1, 2, 3]);
  }
  delete world.storyModels.gullfiskur;
  dressFish(fish, world);
  assert.equal(fish.material.vertexColors, true);
  assert.ok(fish.geometry.attributes.color);
  assert.equal(fish.morphTargetDictionary.flex, 0);
});

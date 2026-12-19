import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Scene, Vector3, Line3 } from 'three';
import { chapter } from '../chapters/kafli2.js';
import { PRINT_ANIMALS } from '../chapters/kafli2-trail.js';
import { SIKI_SHOTS, FERRY_LINE, MOSI_SWIM_LINE } from '../chapters/kafli2-siki.js';
import { fishingGuest, spottedFrog } from '../chapters/kafli2-swim.js';
import { PRESETS } from '../engine/quality.js';
import { loadForestModels } from '../world/forest/painted.js';
import { createSpeciesLibrary } from '../world/forest/species.js';
import { shapeGround } from '../world/forest/forest.js';
import { planForest } from '../world/forest/plan.js';
import { createCritters } from '../world/critters/critters.js';
import { PRINT_MODELS, loadStoryModels } from '../world/story-models.js';
import { loadGlb } from './glb.mjs';

const world = { chapter, loadModel: loadGlb };
await Promise.all([loadForestModels(world), loadStoryModels(world, chapter.id)]);
const fen = ['elfting', 'dunkefli', 'stor', 'sker', 'rekavidur', 'thufa', 'kjarr', 'hallatre'];

test('the twelve new assets fit in 512 KiB with three texture-free levels for each bank model', () => {
  const bundle = fs.readFileSync(new URL('../assets/forest/fenid.glb', import.meta.url));
  const spec = JSON.parse(bundle.toString('utf8', 20, 20 + bundle.readUInt32LE(12)));
  assert.equal(spec.meshes.length, fen.length * 3);
  assert.equal(spec.images?.length ?? 0, 0);
  let bytes = bundle.length;
  for (const id of Object.values(PRINT_MODELS)) {
    bytes += fs.statSync(new URL('../assets/critters/' + id + '.glb', import.meta.url)).size;
  }
  assert.ok(bytes < 512 * 1024, bytes + ' bytes');
  for (const name of fen) {
    const models = world.forestModels.get(name);
    assert.equal(models.length, 3, name);
    let tris = 2600;
    for (const {x, index, normals, rgb} of models) {
      assert.ok(x.every(Number.isFinite) && normals.every(Number.isFinite), name);
      assert.ok(rgb.every(v => v >= 0 && v <= 1), name);
      assert.ok(index.every(i => 3*i < x.length), name);
      assert.ok(index.length/3 < tris && index.length > 0, name);
      tris = index.length/3;
    }
  }
});

function distance([x,z], [ax,az], [bx,bz]) {
  const p = new Vector3(x,0,z);
  const line = new Line3(new Vector3(ax,0,az), new Vector3(bx,0,bz));
  return line.closestPointToPoint(p, true, new Vector3()).distanceTo(p);
}

test('the island keeps both swimmers and the shot of Þórseðla clear on low and tablet', () => {
  const place = chapter.locations.siki;
  const { position: eye, target } = SIKI_SHOTS.ferry_back;
  const xz = ([x,,z]) => [x,z];
  for (const q of [PRESETS.low, PRESETS.tablet]) {
    const ground = shapeGround(world, { ...place.layout, shots: place.shots }, place.layout.seed);
    const seed = ground.layout.seed;
    const library = createSpeciesLibrary(seed, world.forestModels);
    const { placements } = planForest({ world, q, seed, library, ...ground });
    const used = placements.filter(p => fen.includes(p.model.forestAsset));
    assert.deepEqual(new Set(used.map(p => p.model.forestAsset)), new Set(fen));
    for (const p of used) {
      for (const { model } of p.models) {
        const part = model.solid ?? model.thin;
        assert.ok(part.pos.every(Number.isFinite) && part.nrm.every(Number.isFinite), p.name);
      }
      if (p.model.forestAsset === 'hallatre') {
        assert.ok(distance([p.x,p.z], xz(eye), xz(target)) > p.model.radius*p.scale, 'clear view over the tree tops');
      }
    }
    for (const item of place.layout.shore) {
      if (item.name === 'waterLily') continue;
      for (const line of [FERRY_LINE, MOSI_SWIM_LINE]) {
        for (let i=1; i<line.length; i++) {
          assert.ok(distance(item.position, line[i-1], line[i]) > 1, item.paint + ' near ' + line[i]);
        }
      }
    }
  }
});

test('each footprint has its own moving animal with a live reaction and both dragonfly wings', () => {
  const spots = PRINT_ANIMALS.map(({name,kind,print}) => ({name,kind,position:[print,0,0]}));
  const animals = createCritters(world, { spots });
  try {
    assert.deepEqual(spots.map(p => p.position[0]+1), [3,6,9,10]);
    for (const { kind, name } of spots) {
      const mesh = animals.group.getObjectByName(kind);
      const original = world.storyModels[PRINT_MODELS[kind]].lods[0].geometry;
      assert.notEqual(mesh.geometry, original);
      assert.equal(mesh.geometry.index.count, original.index.count);
      assert.ok(mesh.geometry.index.count/3 <= 1300);
      assert.ok(mesh.geometry.morphTargetsRelative);
      for (const pose of mesh.geometry.morphAttributes.position) {
        assert.ok(pose.array.every(Number.isFinite) && pose.array.some(x => Math.abs(x) > .0001), pose.name);
      }
      if (kind === 'dragonfly') {
        const wing = mesh.geometry.attributes.aWing.array;
        assert.ok(wing.includes(1) && wing.includes(-1));
      }
      animals.react(name);
    }
    animals.update(.25, .25);
    for (const {kind} of spots) {
      const mesh = animals.group.getObjectByName(kind);
      assert.ok(mesh.morphTargetInfluences.some(v => v > 0), kind);
    }
  } finally { animals.dispose(); }
});

test('a lily tap, four celebrations and a single dive leave the horn frog and its source intact', () => {
  for (const storyModels of [world.storyModels, undefined]) {
    const scene = new Scene(), events = [], jobs = new Map();
    const c = {
      world: { storyModels, scene, forest: { water: { level: 0 } } }, reduced: true,
      s: { time: 0, sfx: name => events.push(name) },
      animate(job, key) {
        jobs.set(key, job);
        job.step(0,0);
        return { cancel() { job.end(); jobs.delete(key); } };
      },
    };
    const visitor = fishingGuest(c);
    const tick = t => { c.s.time = t; jobs.get('fishing-guest').step(t,0); };
    const home = visitor.frog.position.clone();
    visitor.tap();
    visitor.tap();
    tick(.43);
    assert.ok(visitor.frog.position.y > home.y);
    tick(1);
    for (let i=1; i<=5; i++) {
      visitor.hop(i === 5);
      tick(i+.43);
      assert.ok(visitor.frog.morphTargetInfluences[visitor.frog.morphTargetDictionary.leap] > .8);
      tick(i+1);
      assert.equal(visitor.frog.visible, i < 5);
      if (i < 5) assert.ok(visitor.frog.position.equals(home));
    }
    visitor.tap();
    assert.deepEqual(events, ['frog', 'frogSplash']);
    visitor.stop();
    assert.equal(scene.children.length, 0);
    const horn = spottedFrog(c.world);
    assert.notEqual(horn.geometry, visitor.frog.geometry);
    assert.deepEqual(horn.morphTargetDictionary, visitor.frog.morphTargetDictionary);
    if (storyModels) assert.equal(horn.material.customProgramCacheKey(), 'frog-two-gold-cheeks');
    horn.geometry.dispose();
    horn.material.dispose();
  }
});

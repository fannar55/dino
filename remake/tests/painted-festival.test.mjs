import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import { loadGlb } from './glb.mjs';
import { loadForestModels } from '../world/forest/painted.js';
import { createStage, stageWarmers } from '../chapters/hatid-stage.js';
import { createSeventh } from '../chapters/hatid-seventh.js';
import { festivalSeed } from '../chapters/hatid-fifa.js';
import { festivalLights } from '../chapters/hatid-light-show.js';
import { summitGarden } from '../chapters/hatid-garden.js';
import { FRIENDS8, partyStands } from '../chapters/hatid-route.js';

const files = [];
const loadModel = url => {
  files.push(url.pathname.split('/').pop());
  return loadGlb(new URL(url));
};
const assets = { loadModel };
await loadForestModels(assets, 'hatid');
const ids = ['vaengbord', 'kudungur', 'blomaljos', 'stjornustudull', 'glostjarna', 'sjounda'];
const heightAt = () => 1.2;

function party(name = 'tablet', reduced = false) {
  const effects = new Set(), sounds = [];
  const world = {
    ...assets, chapter: { id: 'hatid' }, q: { name }, heightAt, effects,
    scene: new T.Scene(), camera: new T.PerspectiveCamera(50, 1.6, .1, 1200),
    lighting: { sun: new T.DirectionalLight(), hemi: new T.HemisphereLight() },
    renderer: { toneMappingExposure: 1 },
  };
  const c = { world, reduced, s: { time: 0 }, sounds, sound: key => sounds.push(key),
    moth: { at: new T.Vector3(2, 2, 1) }, stands: { party: partyStands() } };
  for (const who of FRIENDS8) {
    c[who] = { raw: { root: new T.Group(), heading: 0, headPosition: out => out.set(0, 2, 0) } };
  }
  return c;
}

test('the festival, replay and studio share six painted models and just three mountain props', async () => {
  const file = fs.readFileSync(new URL('../assets/forest/hatid.glb', import.meta.url));
  const json = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
  assert.equal(json.meshes.length, 18);
  assert.equal(json.images?.length ?? 0, 0);
  assert.ok(file.length < 175 * 1024);
  for (const id of ids) {
    const models = assets.forestModels.get(id);
    assert.equal(models.length, 3);
    let limit = Infinity;
    for (const { x, normals, rgb, index } of models) {
      assert.ok(x.every(Number.isFinite) && normals.every(Number.isFinite));
      assert.ok(rgb.every(n => n >= 0 && n <= 1));
      assert.ok(index.every(n => n * 3 < x.length));
      assert.ok(index.length > 0 && index.length < limit, id);
      limit = index.length;
    }
  }
  for (const chapter of ['hatid', 'veisla', 'stjornusmidja', 'ferdin']) {
    const bank = chapter === 'hatid' ? assets : { loadModel };
    if (bank !== assets) await loadForestModels(bank, chapter);
    assert.deepEqual(files.splice(0).sort(), ['fjall.glb', 'hatid.glb']);
    assert.deepEqual([...bank.forestModels.keys()].sort(), [...ids, 'fifa', 'lambagras', 'skard'].sort());
  }
  const original = { loadModel, params: new URLSearchParams('wood=original') };
  await loadForestModels(original, 'hatid');
  assert.equal(files.length, 0);
  assert.equal(festivalSeed({ world: original }, () => {}), null);
  assert.equal(summitGarden(original, [], heightAt), null);
});

for (const name of ['tablet', 'low']) {
  test(name + ' / the stage keeps all 420 flowers and both batches share the same step lighting', () => {
    const c = party(name), { scene } = c.world;
    const warm = stageWarmers(c);
    assert.equal(scene.children.length, 0);
    warm.dispose();
    const stage = createStage(c);
    const { stones, platform, dj, floor } = stage.parts;
    stage.update(76.5);
    assert.equal(stones.mesh.count, 9);
    assert.equal(platform.lamps.length, 6);
    assert.ok(platform.triangles < 5000 && dj.triangles < 2500);
    assert.ok(stage.triangles < 23000, String(stage.triangles));
    assert.deepEqual(floor.meshes.map(o => o.geometry.instanceCount), name === 'low' ? [402, 18] : [386, 34]);
    assert.equal(floor.meshes[0].material, floor.meshes[1].material);
    const spots = new Set();
    for (const { geometry } of floor.meshes) {
      for (const attr of Object.values(geometry.attributes)) assert.ok(attr.array.every(Number.isFinite));
      const a = geometry.attributes.aSpot;
      for (let i = 0; i < a.count; i++) spots.add(a.getX(i) + ',' + a.getZ(i));
    }
    assert.equal(spots.size, 420);
    assert.deepEqual(spots, new Set(floor.spots.map(([x,,z]) => Math.fround(x) + ',' + Math.fround(z))));
    stage.dispose();
    assert.equal(scene.children.length, 0);
  });
}

test('the flowers around the summit leave clear ground for all eight dancers', () => {
  const { world } = party();
  const rim = [0,1].map(variant => ({ x: -33, z: 0, rot: 5, scale: 1, variant }));
  const garden = summitGarden(world, rim, heightAt);
  assert.equal(garden.meshes.length, 3);
  const pos = new T.Vector3(), matrix = new T.Matrix4();
  for (const mesh of garden.meshes) {
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      assert.ok(matrix.elements.every(Number.isFinite));
      pos.setFromMatrixPosition(matrix);
      for (const { at: [x,z] } of Object.values(partyStands())) assert.ok(Math.hypot(pos.x-x, pos.z-z) >= 5.4);
    }
    world.scene.add(mesh);
  }
  garden.dispose();
  assert.equal(world.scene.children.length, 0);
});

test('the seed settles, blooms, follows the quiet music once, then leaves with the seventh star', () => {
  const c = party(), { scene } = c.world;
  const story = festivalSeed(c, () => {});
  const seed = scene.getObjectByName('Fífufræið'), flower = scene.getObjectByName('Blómið hans Egils');
  Object.assign(c, { scene: 'stars', processionAt: 0 });
  c.s.time = 10.48;
  story.update();
  story.update();
  assert.deepEqual(c.sounds, ['fifa']);
  assert.ok(seed.visible && !flower.visible);
  const landing = seed.position.clone();
  c.s.time = 12;
  story.update();
  assert.ok(!seed.visible && flower.visible);
  assert.equal(landing.x, flower.position.x);
  assert.equal(landing.z, flower.position.z);
  c.inParty = true;
  c.partyBeat = 234;
  story.update();
  const paused = seed.position.clone();
  story.update();
  assert.ok(seed.visible && seed.position.equals(paused));
  assert.deepEqual(c.sounds, ['fifa'], 'the song keeps its own shimmer');
  c.partyBeat = 251;
  story.update();
  assert.ok(!seed.visible);
  c.s.seeking = true;
  for (const beat of [220, 234]) { c.partyBeat = beat; story.update(); }
  assert.deepEqual(c.sounds, ['fifa']);
  Object.assign(c, { inParty: false, scene: 'seventh', shotLabel: 'onHand', perchAt: 9 });
  story.update();
  assert.ok(seed.visible && seed.position.distanceTo(c.moth.at) < .5 && !flower.visible);
  Object.assign(c, { shotLabel: 'seventh_sky', starLookAt: 11, seventh: { point: new T.Vector3(2, 25, -20) } });
  story.update();
  assert.ok(seed.visible && seed.position.y > 0);
  c.ride = {};
  story.update();
  assert.ok(!seed.visible && !flower.visible);
  story.dispose();
  assert.equal(scene.children.length, 0);
  const seek = festivalSeed(c, () => {});
  Object.assign(c, { ride: null, scene: 'stars' });
  c.s.time = 10.6;
  seek.update();
  c.s.seeking = false;
  seek.update();
  assert.deepEqual(c.sounds, ['fifa'], 'no replay on a seek to the landing');
  seek.dispose();
});

test('both platters sparkle with the scratch. Reduced motion keeps the light and skips the flight', () => {
  for (const reduced of [false, true]) {
    const c = party('tablet', reduced);
    c.world.chapter.id = 'veisla';
    c.band = { deck: { rise: () => 1, reach: () => 1 } };
    c.stage = createStage(c);
    c.inParty = true;
    c.partyBeat = 76.5;
    c.stage.update(c.partyBeat);
    const fx = festivalLights(c);
    const tick = () => { for (const e of c.world.effects) e.update(0); };
    tick();
    const dots = c.world.scene.getObjectByName('Hátíð stardust').geometry;
    const active = dots.drawRange.count;
    c.stage.parts.dj.uniforms.uScratch.value = 0;
    tick();
    assert.equal(active - dots.drawRange.count, reduced ? 0 : 24);
    c.partyBeat = 235;
    tick();
    const seed = c.world.scene.getObjectByName('Fífufræið');
    const flower = c.world.scene.getObjectByName('Blómið hans Egils');
    assert.ok(seed.visible && flower.visible);
    if (reduced) assert.equal(seed.position.x, flower.position.x);
    fx.dispose();
    c.stage.dispose();
    assert.equal(c.world.scene.children.length, 0);
    assert.deepEqual(c.sounds, []);
    for (const id of ['stjornusmidja', 'ferdin']) {
      c.world.chapter.id = id;
      assert.equal(festivalSeed(c, () => {}), null);
    }
  }
});

test('the painted star clears the handover and the closing book but returns above Egill', () => {
  const c = party(), { world } = c;
  const seventh = createSeventh(c), gem = world.scene.getObjectByName('Sjöunda stjarnan');
  assert.equal(gem.visible, false);
  seventh.show(1);
  seventh.near(1);
  assert.ok(gem.visible && gem.position.equals(seventh.point));
  seventh.light(1);
  assert.equal(gem.visible, false);
  const at = time => seventh.ride({ from: new T.Vector3(4, 9, 7), distance: 23, degrees: 8, time });
  at(2);
  seventh.light(0);
  for (const e of world.effects) e.update(.01);
  assert.equal(gem.visible, false);
  assert.ok(world.scene.getObjectByName('Hátíð seventh star').visible);
  at(196);
  for (const e of world.effects) e.update(.01);
  assert.ok(gem.visible && gem.position.equals(seventh.point));
  at(202);
  for (const e of world.effects) e.update(.01);
  assert.equal(gem.visible, false);
  seventh.dispose();
  assert.equal(world.scene.children.length, 0);
});

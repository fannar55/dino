import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import { loadGlb } from './glb.mjs';
import { loadForestModels } from '../world/forest/painted.js';
import { FALLS } from '../chapters/kafli4-route.js';
import { GROUPS, MELODY, toneHz } from '../chapters/kafli5-song.js';
import { POINTS } from '../chapters/kafli1.js';
import { mountainScore } from '../chapters/kafli6-score.js';
import { cottonStory } from '../chapters/kafli6-fifa.js';
import { mountainLand } from '../chapters/kafli6-land.js';
import { blocksCrossing, paintedLand } from '../chapters/kafli6-garden.js';

const assets = { loadModel: url => loadGlb(new URL(url)) };
await loadForestModels(assets, 'kafli6');

function place(location, name = 'tablet') {
  return {
    ...assets, location, scene: new T.Scene(), camera: new T.PerspectiveCamera(),
    heightAt: () => 0, q: { name }, forest: { route: { falls: FALLS } },
  };
}

test('the mountain contains six painted meshes with three usable levels each and no texture payload', () => {
  const blob = fs.readFileSync(new URL('../assets/forest/fjall.glb', import.meta.url));
  const gltf = JSON.parse(blob.toString('utf8', 20, 20 + blob.readUInt32LE(12)));
  assert.equal(gltf.meshes.length, 18);
  assert.equal(gltf.images?.length ?? 0, 0);
  assert.ok(blob.length < 190 * 1024);
  for (const id of ['fjallabirki', 'stikla', 'froskasteinn', 'lambagras', 'fifa', 'skard']) {
    const models = assets.forestModels.get(id);
    assert.equal(models.length, 3);
    let limit = 2400;
    for (const { x, normals, rgb, index, size, floor } of models) {
      assert.ok(x.every(Number.isFinite) && normals.every(Number.isFinite));
      assert.ok(rgb.every(n => n >= 0 && n <= 1));
      assert.ok(index.every(n => n * 3 < x.length));
      assert.ok(index.length > 0 && index.length / 3 < limit);
      limit = index.length / 3;
      if (id === 'fifa' || id === 'fjallabirki') {
        // A high reduction ratio can collapse the whole crown to one spike.
        const crown = x.filter((v, i) => i % 3 === 1 && v > floor + size.y * .75);
        assert.ok(crown.length >= 5, id + ' kept its crown');
        assert.ok(size.y > models[0].size.y * .8, id + ' kept its height');
      }
    }
  }
  for (const id of ['studlar', 'fossbrun', 'songblom']) assert.ok(assets.forestModels.has(id), id);
  for (const id of ['sylla', 'taktdrumbur']) assert.ok(!assets.forestModels.has(id), id);
  assert.equal(paintedLand({ world: {} }), null);
});

for (const quality of ['tablet', 'low']) {
  test(quality + ' / the river stays clear, the seed tip follows the stem and the falls stay in the aerial', () => {
    const world = place('ardalur', quality);
    const c = { world, shotLabel: 'ford_across' };
    const land = mountainLand(c);
    assert.ok(blocksCrossing(-1398.74, 140.61));
    const birches = land.touches.filter(o => o.tree);
    assert.ok(birches.length > 0);
    for (const { p } of birches) assert.ok(!blocksCrossing(p.x, p.z));
    const wall = world.scene.getObjectByName('studlar · 2');
    const tuft = world.scene.getObjectByName('fifa · 0');
    land.update(1);
    assert.equal(wall.visible, false);
    const before = land.tuft.tip.clone();
    land.tuft.hit = 1;
    c.shotLabel = 'falls_edge';
    land.update(1.17);
    assert.ok(wall.visible);
    assert.ok(before.distanceTo(land.tuft.tip) > .05);
    const matrix = new T.Matrix4();
    tuft.getMatrixAt(0, matrix);
    assert.ok(land.tuft.localTip.clone().applyMatrix4(matrix).distanceTo(land.tuft.tip) < .001);
    c.reduced = true;
    const held = land.tuft.tip.clone();
    land.update(2);
    assert.ok(held.equals(land.tuft.tip));
    land.dispose();
    assert.equal(world.scene.children.length, 0);
  });

  test(quality + ' / the pass follows the final heading and never closes over either rider', () => {
    for (const heading of [-23, 36.87, 94]) {
      const world = place('sky', quality);
      const stand = { x: 32, z: 14, heading };
      const c = { world, scene: 7, meet: { stand }, shotLabel: 'riding' };
      const land = mountainLand(c);
      land.update(1);
      const pass = world.scene.getObjectByName('Skarðið');
      const ridge = world.scene.getObjectByName('skard · 2');
      assert.ok(pass.visible && !ridge.visible);
      const angle = heading * Math.PI / 180;
      const m = new T.Matrix4(), p = new T.Vector3();
      const position = pass.geometry.attributes.position;
      for (let i = 0; i < pass.count; i++) {
        pass.getMatrixAt(i, m);
        assert.ok(m.elements.every(Number.isFinite));
        for (let j = 0; j < position.count; j++) {
          p.fromBufferAttribute(position, j).applyMatrix4(m);
          const right = (p.z - stand.z) * Math.cos(angle) - (p.x - stand.x) * Math.sin(angle);
          assert.ok(right < -2 || right > 6, 'clear running lanes');
        }
      }
      c.shotLabel = 'climb_side';
      land.update(2);
      assert.ok(!pass.visible && ridge.visible);
      land.dispose();
      assert.equal(world.scene.children.length, 0);
    }
  });
}

test('the five song flowers answer the last five notes and fill an incomplete refrain', () => {
  for (const tune of [undefined, [3, 0], [1, 0, 4, 2, 2, 3], [3, 1, 0, 4, 3, 4, 1, 0, 1, 3, 3, 3, 2, 0, 4, 2]]) {
    const flowers = [], notes = [];
    const s = {
      journal: { tune }, after: (delay, fn) => [...fn()], wait: seconds => seconds,
      sfx: (id, opts) => notes.push(opts.frequency),
    };
    mountainScore({ s, scene: 1, sloedlaLife: { blow() {} },
      fx: { cotton: { note: i => flowers.push(i) } } }).horn();
    const expected = [...MELODY[3].slice(0, Math.max(0, 5 - (tune?.length ?? 0))),
      ...(tune ?? []).slice(-5).map(index => GROUPS[index])];
    assert.deepEqual(notes, expected.map(group => toneHz(group)));
    assert.deepEqual(flowers, [0, 1, 2, 3, 4]);
  }
});

for (const reduced of [false, true]) {
  test('a single seed survives the cut, the mist and the sneeze, with reduced motion ' + reduced, () => {
    const world = place('ardalur');
    const bird = { scale: 2, gather: { at: new T.Vector3(), heading: 120 } };
    world.forest.life = { pool: { visitor: bird } };
    const model = new T.Group();
    model.name = 'Head';
    const stages = [], sounds = [], eyes = [];
    const c = {
      world, reduced, scene: 1, log: e => stages.push(e.name),
      s: { time: 0, sfx: id => sounds.push(id) },
      mosi: { raw: { model }, closeEyes: () => eyes.push('close'), openEyes: () => eyes.push('open') },
      egill: { blink: () => eyes.push('blink') },
      her: { points: () => ({ snout: new T.Vector3(1, 2, 3) }) },
    };
    const f = cottonStory(c, { add() {} }, () => {});
    const seed = world.scene.getObjectByName('Fífufræ');
    function at(t) { c.s.time = t; f.update(t); }
    at(0);
    f.visit();
    at(2);
    assert.ok(bird.dance);
    at(5);
    assert.equal(bird.scale, 2);
    assert.equal(bird.dance, null);
    c.scene = 2;
    at(6);
    f.bank();
    at(8);
    assert.ok(seed.visible);
    const held = seed.position.clone();
    at(8);
    assert.ok(seed.position.equals(held));
    at(11);
    assert.equal(bird.scale, 2);
    c.scene = 3;
    f.ride();
    model.position.set(1, 0, 4);
    at(12);
    assert.ok(seed.position.equals(model.localToWorld(new T.Vector3(...POINTS.mosiHorn[1]))));
    f.release();
    at(17);
    assert.ok(!seed.visible);
    c.scene = 4;
    f.glance(new T.Vector3());
    at(18);
    assert.ok(seed.visible);
    at(21);
    assert.ok(!seed.visible);
    c.scene = 6;
    f.tickle();
    at(25);
    assert.ok(seed.position.distanceTo(c.her.points().snout) < .2);
    f.sneeze();
    at(27);
    assert.ok(!seed.visible);
    c.scene = 7;
    f.summit();
    at(31);
    at(31);
    assert.deepEqual(eyes, ['close']);
    at(34);
    assert.deepEqual(eyes, ['close', 'open', 'blink']);
    assert.ok(!seed.visible);
    assert.deepEqual(sounds, ['fifa', 'fifa', 'holdSneeze']);
    assert.deepEqual(stages, ['visitor', 'bank', 'horn', 'wind', 'mist', 'nose', 'sneeze', 'summit']);
    f.dispose();
    assert.equal(world.scene.children.length, 0);
  });
}

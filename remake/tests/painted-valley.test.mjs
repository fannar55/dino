import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import { chapter } from '../chapters/kafli3.js';
import { attach, makePads, passTrees, makeBough } from '../chapters/kafli3-land.js';
import { callOfLight, makeFirefly } from '../chapters/kafli3-fireflies.js';
import { hidingLeaf, poseFrog } from '../chapters/kafli3-paint.js';
import { loadForestModels } from '../world/forest/painted.js';
import { createSpeciesLibrary } from '../world/forest/species.js';
import { loadStoryModels } from '../world/story-models.js';
import { storyLamps } from '../engine/lamps.js';
import { whitePerchGeometry } from '../world/ardalur/canopy.js';
import { loadGlb } from './glb.mjs';

const assets = { chapter, loadModel: loadGlb };
await Promise.all([loadForestModels(assets), loadStoryModels(assets, chapter.id)]);

function scene(quality = 'tablet') {
  const jobs = [], head = new T.Group();
  head.name = 'Head';
  const world = {
    ...assets, q: { name: quality }, scene: new T.Scene(), camera: new T.PerspectiveCamera(),
    forest: { water: { level: 0 } }, effects: { add: job => jobs.push(job) },
  };
  const c = { world, trek: {}, s: { time: 0 }, thorsedla: { raw: { model: head } }, lamps: storyLamps(new T.Scene(), 2) }; // (in a scene of their own: the tests count what is left in this one)
  const step = dt => {
    c.s.time += dt;
    return jobs.filter(job => job.update(dt)).length;
  };
  return { c, world, step };
}

test('the valley, white tree, firefly and eye paint fit in 640 KiB with three untextured forest levels', () => {
  const read = path => fs.readFileSync(new URL('../assets/' + path, import.meta.url));
  const eye = fs.readFileSync(new URL(chapter.actors.thorsedla.eyePaint));
  assert.deepEqual([eye.readUInt32BE(16), eye.readUInt32BE(20)], [256, 256]);
  let bytes = eye.length + read('critters/ljosfluga.glb').length;
  for (const [file, count] of [['thokudalur', 5], ['hvitratre', 1]]) {
    const buf = read('forest/' + file + '.glb');
    const doc = JSON.parse(buf.toString('utf8', 20, 20 + buf.readUInt32LE(12)));
    assert.equal(doc.meshes.length, count * 3);
    assert.equal(doc.images?.length ?? 0, 0);
    bytes += buf.length;
  }
  assert.ok(bytes < 640 * 1024, bytes + ' bytes');
  for (const id of ['felublad', 'risarot', 'risakrona', 'mosagrein', 'hvitratre', 'ungi']) {
    const models = assets.forestModels.get(id);
    assert.equal(models.length, 3, id);
    let limit = 4100;
    for (const { x, normals, rgb, index } of models) {
      assert.ok(x.every(Number.isFinite) && normals.every(Number.isFinite), id);
      assert.ok(rgb.every(v => v >= 0 && v <= 1), id);
      assert.ok(index.every(i => 3*i < x.length), id);
      assert.ok(index.length > 0 && index.length/3 < limit, id);
      limit = index.length/3;
    }
  }
  assert.ok(assets.storyModels.butterfly.getObjectByName('WingR'));
});

test('only the painted perch travels from the valley to the flight, keeping the landing coordinates of both feet', async () => {
  const flight = { loadModel: loadGlb };
  await Promise.all([loadForestModels(flight, 'kafli4'), loadStoryModels(flight, 'kafli4')]);
  assert.ok(!flight.forestModels.has('mosagrein') && !flight.storyModels.ljosfluga);
  const seed = chapter.locations.fen.layout.seed;
  const lib = createSpeciesLibrary(seed, flight.forestModels);
  const original = createSpeciesLibrary(seed);
  for (const lod of [0,1,2]) {
    const args = ['deadSnag', 2, lod, { whitePerch: true }];
    const { solid, trunk, forestAsset } = lib.get(...args);
    assert.equal(forestAsset, 'hvitratre');
    assert.deepEqual(trunk.tip, original.get(...args).trunk.tip);
    assert.equal(trunk.top, original.get(...args).trunk.top);
    // The spread pose at heading 215 has toe centres 39 cm either side of the root.
    for (const side of [-1, 1]) {
      let nearest = Infinity;
      for (let i=0; i<solid.pos.length; i+=3) {
        nearest = Math.min(nearest, Math.hypot(
          (solid.pos[i]-trunk.tip[0])*1.5 - side*.22, (solid.pos[i+1]-trunk.top)*1.5,
          (solid.pos[i+2]-trunk.tip[1])*1.5 + side*.32));
      }
      assert.ok(nearest < (lod ? .16 : .04), 'distance from the toe at level ' + lod + ' = ' + nearest);
    }
  }
  assert.notEqual(lib.get('deadSnag', 2, 0).forestAsset, 'hvitratre');
  const flightTree = whitePerchGeometry(seed, flight.forestModels);
  flightTree.computeBoundingBox();
  assert.ok(Math.abs(flightTree.boundingBox.max.y) < .001);
  flightTree.dispose();
});

test('the four hiding leaves curl and shed their drops without modifying the shared blade', () => {
  const { c } = scene(), life = attach(c, 'Leitin');
  const before = assets.forestModels.get('felublad')[1].x.slice();
  const widths = new Set();
  for (let i=0; i<4; i++) {
    const { obj, move } = hidingLeaf(c, life.root, new T.Vector3(i,0,0), i);
    const blade = obj.children[0], drops = life.root.children.at(-1);
    assert.equal(drops.count, 3);
    assert.ok(drops.visible);
    blade.geometry.computeBoundingBox();
    widths.add(blade.geometry.boundingBox.getSize(new T.Vector3()).x.toFixed(2));
    move(.5);
    assert.equal(blade.morphTargetInfluences[0], 1);
    move(1);
    assert.ok(!drops.visible && blade.morphTargetInfluences[0] < .001);
  }
  assert.equal(widths.size, 4);
  assert.deepEqual(assets.forestModels.get('felublad')[1].x, before);
  life.dispose();
});

test('the small frog with two gold spots rides the yellow lily and each frog moves independently', () => {
  const { c } = scene(), life = attach(c, 'Froskafjölskyldan');
  const lanes = makePads(c, life.root);
  assert.equal(lanes.length, 3);
  assert.equal(lanes[1].baby.frog.name, 'Froskurinn af horninu');
  const materials = new Set();
  for (const { mum, baby } of lanes) {
    assert.ok(mum.frog.scale.x > baby.frog.scale.x);
    assert.equal(baby.g.children.length, 2);
    materials.add(mum.frog.material.color.getHex());
    poseFrog(baby.frog, .4, .75);
    const jump = baby.frog.morphTargetDictionary.leap;
    assert.equal(baby.frog.morphTargetInfluences[jump], .75);
    assert.equal(mum.frog.morphTargetInfluences[jump], 0);
  }
  assert.equal(materials.size, 3);
  life.dispose();
});

for (const quality of ['tablet', 'low']) {
  test(quality + ' shows one mesh per tree and one bending branch from near and far', () => {
    const { c, world, step } = scene(quality), life = attach(c, 'Þokudalur');
    passTrees(c, life);
    const branch = makeBough(c, life);
    const near = quality === 'low' ? 1 : 0;
    const visible = group => group.children.filter(m => m.visible);
    for (const item of life.root.children) {
      assert.equal(visible(item).length, 1);
      assert.ok(visible(item)[0].name.endsWith('-' + near));
    }
    branch.rotation.x = -.9;
    c.trek.rustleAt = 0;
    step(.12);
    assert.ok(visible(branch)[0].morphTargetInfluences[0] > .7);
    assert.ok(life.root.children[0].rotation.x * life.root.children[1].rotation.x < 0);
    world.camera.position.z = 72;
    step(.12);
    for (const item of life.root.children) {
      assert.equal(visible(item).length, 1);
      assert.ok(visible(item)[0].name.endsWith('-2'));
    }
    life.dispose();
    assert.equal(step(.1), 0);
    assert.equal(world.scene.children.length, 0);
  });

  test(quality + ' keeps the droplet on the heavy wing, dries both wings, and ends the flight on the star', () => {
    const { c, world, step } = scene(quality);
    const fly = makeFirefly(c), model = fly.root.getObjectByName('Minnsta ljósið');
    const { left, right } = model.morphTargetDictionary, weights = model.morphTargetInfluences;
    const drop = fly.root.children.find(o => o.material?.color.getHex() === 0x70c7fc);
    assert.ok(model.geometry.index.count / 3 <= 3700);
    c.scene = 5;
    fly.mode = 'board';
    step(.1);
    fly.mode = 'nose';
    fly.greeting = true;
    step(.2);
    assert.ok(fly.root.rotation.y > .7);
    fly.greeting = false;
    c.scene = 6;
    step(1);
    assert.ok(fly.root.rotation.y < -.4);
    step(.1);
    assert.ok(drop.visible && weights[right] > weights[left]+.4);
    const p = drop.position.clone();
    step(.29);
    assert.ok(p.distanceTo(drop.position) > .0001);
    fly.sunlight = c.s.time;
    step(1.74);
    assert.ok(!drop.visible && weights[left] > weights[right]+.6);
    step(.62);
    assert.ok(weights[right] > weights[left]+.6);
    fly.wings = true;
    step(.71);
    assert.equal(weights[left], weights[right]);
    fly.free.set(3,8,1);
    fly.mode = 'star';
    step(.1);
    assert.deepEqual(fly.root.position, fly.free);
    fly.fade = 0;
    step(.1);
    assert.ok(!fly.root.visible);
    fly.dispose();
    assert.equal(step(.1), 0);
    assert.equal(world.scene.children.length, 0);
  });
}

test('the call has two beats, or a single soft glow when motion is reduced', () => {
  assert.deepEqual([-.1, .17, .49, .73, 1.1].map(t => callOfLight(t)), [0,1,0,1,0]);
  const glow = [.17,.49,.73].map(t => callOfLight(t,true));
  assert.ok(glow[0] < glow[1] && glow[1] < .5 && glow[1] > glow[2]);
});

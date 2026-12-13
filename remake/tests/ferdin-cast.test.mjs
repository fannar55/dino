import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createCast } from '../chapters/ferdin-cast.js';
import { createActor } from '../engine/actor.js';
import { bodyMesh } from '../engine/clip-probe.js';
import { addPlateGlow } from '../engine/plate-glow.js';
import { CHARACTERS, emptyWorld, loadCharacter } from './characters.mjs';

const world = emptyWorld(), scene = new THREE.Scene();
let cast, plates;
before(async () => {
  for (const name of Object.keys(CHARACTERS)) {
    const gltf = await loadCharacter(name);
    const actor = await createActor(world, { name, gltf });
    actor.play('walk', { fade: 0 });
    actor.mixer.setTime(.58);
    actor.model.rotation.z = .03;
    actor.model.position.y = .2;
    world.actors.set(name, actor);
  }
  // The actual hand-over has a band shader and lids, as well as a pose to leave alone.
  plates = addPlateGlow(world.actors.get('kambedla'));
  cast = createCast(world, scene);
});
after(() => {
  cast.dispose();
  plates.dispose();
  for (const actor of world.actors.values()) actor.dispose();
});

function joints(root) {
  const all = [];
  root.traverse(o => { if (o.isBone) all.push(...o.matrixWorld.elements); });
  return all;
}

test('all eight friends seek independently of the festival and of their last pose', () => {
  for (const [name, actor] of world.actors) {
    const festival = bodyMesh(actor);
    actor.root.updateMatrixWorld(true);
    const before = joints(actor.root);
    const original = cast.pose(name, { h: 2, x: -1, time: .53 });
    const held = joints(original);
    const body = bodyMesh({ model: original });
    assert.equal(body.geometry, festival.geometry);
    assert.notEqual(body.material, festival.material);
    assert.notEqual(body.skeleton.bones[1], festival.skeleton.bones[1]);
    for (const [clip] of actor.clips) {
      const options = { h: 3, yaw: 138, clip, time: 1.18, look: 14, turn: -8, step: 1, jaw: .8, opacity: .6 };
      const first = joints(cast.pose(name, options));
      assert.ok(first.length && first.every(Number.isFinite));
      assert.deepEqual(joints(cast.pose(name, options)), first);
    }
    assert.deepEqual(joints(cast.pose(name, { h: 2, x: -1, time: .53 })), held);
    actor.root.updateMatrixWorld(true);
    assert.deepEqual(joints(actor.root), before);
    assert.equal(body.material.transparent, false);
  }
  cast.begin();
  assert.ok(scene.children.every(root => !root.visible));
});

test('the wave, the butterfly and the stomp follow the rig on either side of the screen', () => {
  const at = cast.point;
  for (const yaw of [0, 180]) {
    cast.pose('mosi', { yaw });
    const foot = at('mosi', 'foot');
    const horn = at('mosi', 'horn');
    cast.pose('mosi', { yaw, step: 1, look: 20 });
    assert.ok(at('mosi', 'foot').y > foot.y + .15);
    assert.ok(at('mosi', 'horn').y > horn.y);
    cast.pose('egill', { yaw, wave: 1, waveTime: .31 });
    assert.ok(at('egill', 'hand').y > .7);
    cast.pose('egill', { yaw, palm: 1, blink: .86 });
    const hand = at('egill', 'hand');
    assert.ok(hand.y > .64 && hand.y < at('egill', 'eye').y);
    assert.ok((yaw === 0 ? 1 : -1) * hand.x > .2);
    assert.ok(at('egill', 'hand', 0, .1, 0).equals(hand.add(new THREE.Vector3(0, .1, 0))));
  }
});

test('the rider can be pinned to either host without changing the animation', () => {
  for (const [host, clip] of [['mosi', 'walk'], ['flugedla', 'fly']]) {
    cast.pose(host, { clip, time: .8, h: 4, yaw: 79, roll: -6 });
    const seat = cast.point(host, 'saddle');
    const rider = cast.pose('egill', { h: 2, yaw: 79, roll: -6, clip: 'sit', time: 2.7 });
    rider.position.add(seat.clone().sub(cast.point('egill', 'seat')));
    assert.ok(cast.point('egill', 'seat').distanceTo(seat) < 1e-6);
    assert.ok(cast.point('egill', 'leftFoot').distanceTo(cast.point('egill', 'rightFoot')) > 1);
  }
});

test('the three plate lights are seekable without inheriting the festival shader twice', () => {
  const root = cast.pose('kambedla', { plates: [.25, .75, .5], rim: .8 });
  const material = bodyMesh({ model: root }).material;
  const shader = { ...THREE.ShaderLib.standard, uniforms: {} };
  material.onBeforeCompile(shader);
  const levels = shader.uniforms.uRowLevel.value;
  assert.deepEqual([...levels.slice(0, 3)], [.25, .75, .5]);
  assert.equal(shader.uniforms.uFerdinRim.value, .8);
  assert.equal(shader.fragmentShader.split('uniform float uRowLevel').length, 2);
  cast.pose('kambedla', { plates: [0, 0, 0] });
  assert.ok(levels.every(level => level === 0));
});

test('a second screening releases only its own materials and leaves the original actors ready', () => {
  const reprise = createCast(world, scene);
  const actor = world.actors.get('thorsedla');
  const from = reprise.pose('thorsedla', { clip: 'liftUp', time: 8 });
  const end = reprise.point('thorsedla', 'eye');
  reprise.pose('thorsedla', { clip: 'liftUp', time: 12 });
  assert.ok(reprise.point('thorsedla', 'eye').equals(end), 'the one-shot holds its last frame');
  const body = bodyMesh({ model: from });
  const disposals = [];
  body.material.addEventListener('dispose', () => disposals.push('screening'));
  bodyMesh(actor).material.addEventListener('dispose', () => disposals.push('festival'));
  bodyMesh(actor).geometry.addEventListener('dispose', () => disposals.push('skin'));
  reprise.dispose();
  assert.deepEqual(disposals, ['screening']);
  assert.equal(from.parent, null);
});

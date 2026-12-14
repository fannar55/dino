import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createEffects } from '../engine/effects.js';
import { createClock } from '../engine/clock.js';
import { addMosiCloud, createSunFace } from '../engine/sun-face.js';
import { bringClearingToLife, sceneryHit } from '../chapters/kafli1-touch.js';
import { createFirstStar, STAR_RISE } from '../chapters/kafli1-star.js';

function clearing(reduced = false) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(54, 1.6, 0.1, 1200);
  camera.position.set(0, 1.5, 5);
  camera.updateMatrixWorld();
  const clock = createClock(), effects = createEffects();
  const group = new THREE.Group();
  scene.add(group);
  const lighting = { direction: new THREE.Vector3(0, 0.24, -1).normalize() };
  const sun = createSunFace({ scene, lighting, texture: null, sheet: null });
  const mosiCloud = addMosiCloud({ scene, lighting, texture: null });
  const sound = [], gusts = [], taps = new Map(), targets = new Set();
  const touch = {
    tree: new THREE.Vector4(0, 0, 0, 0), side: new THREE.Vector2(),
    grass: new THREE.Vector4(0, 0, 0, 0), hasGrass: x => x < 0,
  };
  const world = {
    scene, clock, effects, camera, mosiCloud, sky: { nudge(...args) { gusts.push(args); } },
    forest: { group, touch }, actors: new Map(), heightAt: () => 0,
    renderer: { domElement: { getBoundingClientRect: () => ({ width: 800, height: 500 }) } },
    resolvePoint: () => sun.sprite.position.clone(),
  };
  const s = {
    sun, get time() { return clock.time; }, journal: { isOpen: false },
    target(name, spec) { if (spec) targets.add(name); else targets.delete(name); },
    onTap(name, fn) { taps.set(name, fn); return () => taps.delete(name); },
    sfx(name) { sound.push(name); },
  };
  const tick = dt => {
    effects.update(clock.step(dt));
    sun.update(clock.time, camera);
    mosiCloud.update(clock.time, camera);
    scene.updateMatrixWorld(true);
  };
  const stop = bringClearingToLife({ world, s, reduced });
  const tap = (x, y) => taps.get(null)({ x, y });
  function addTree() {
    const g = new THREE.PlaneGeometry(1, 3);
    const v = g.attributes.position.count;
    g.setAttribute('aTree', new THREE.BufferAttribute(new Uint8Array(v).fill(255), 1, true));
    g.setAttribute('aWind', new THREE.BufferAttribute(new Uint8Array(v * 4).fill(96), 4, true));
    const tree = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
    tree.position.y = 1.5;
    group.add(tree);
    tick(0);
    return tree;
  }
  tick(0.1);
  return { world, touch, tap, taps, sound, gusts, tick, stop, targets, addTree, s };
}

test('the sun answers in more than one shot, while the story waits, a held book and seeking stay quiet', () => {
  const { world, s, tick, sound, targets, taps, stop } = clearing();
  const hello = taps.get('morning-sun');
  const start = s.sun.sprite.scale.x;
  hello();
  hello();
  tick(0.12);
  assert.ok(s.sun.sprite.scale.x > start && s.sun.eyesClosed);
  tick(59);
  assert.equal(s.sun.sprite.scale.x, start);
  hello();
  tick(0.5);
  world.clock.setPaused(true);
  hello();
  world.clock.setPaused(false);
  s.seeking = true;
  hello();
  s.seeking = false;
  s.journal.isOpen = true;
  hello();
  assert.deepEqual(sound, ['sunHello', 'sunHello']);
  stop();
  assert.equal(taps.size + targets.size, 0);
  assert.equal(world.scene.getObjectByName('Sparkles'), undefined);
});

test('the visible tree bends, drops leaves occasionally and gives way to the ground when hidden', () => {
  const { world, touch, tap, sound, tick, stop, addTree } = clearing();
  const tree = addTree();
  assert.equal(sceneryHit(world, 0, 0).kind, 'tree');
  tap(400, 250);
  tick(0.11);
  assert.ok(Math.abs(touch.tree.w) > 0.1 && Math.abs(touch.tree.z - 96 / 255) < 1e-5);
  assert.ok(world.scene.getObjectByName('FallingLeaves'));
  tick(1.7);
  assert.equal(touch.tree.w, 0);
  tap(400, 250);
  tick(0.2);
  assert.equal(world.scene.getObjectByName('FallingLeaves'), undefined);
  assert.ok(world.scene.getObjectByName('FallingApple'));
  tree.visible = false;
  tap(200, 425);
  tick(0.18);
  assert.ok(touch.grass.w > 0 && world.scene.getObjectByName('Tap-grass'));
  tap(600, 425);
  tick(0.18);
  assert.ok(world.scene.getObjectByName('Tap-soil'));
  assert.deepEqual(sound, ['treeRustle', 'treeRustle', 'grassSwish', 'soilPuff']);
  stop();
  tick(2);
  assert.equal(touch.grass.w, 0);
  assert.equal(world.effects.size, 0);
  assert.equal(world.scene.children.filter(c => c.isPoints || c.isInstancedMesh).length, 0);
});

test('the same tree rewards a third visit and removes both visitors on leaving', () => {
  const { world, addTree, tap, tick, stop, sound } = clearing();
  addTree();
  for (let i = 0; i < 3; i++) {
    tap(400, 250);
    tick(0.25);
  }
  assert.ok(world.scene.getObjectByName('Peekaboo'));
  assert.equal(sound.at(-1), 'birds');
  stop();
  tick(0.2);
  assert.equal(world.scene.getObjectByName('Peekaboo'), undefined);
  assert.equal(world.scene.getObjectByName('FallingApple'), undefined);
});

test('a cloud floats back and reduced motion keeps the sounds without the bounce or falling leaves', () => {
  for (const reduced of [false, true]) {
    const { world, s, touch, tap, tick, gusts, sound, stop, addTree } = clearing(reduced);
    const p = world.mosiCloud.sprite.position.clone().project(world.camera);
    const start = s.sun.sprite.scale.x;
    tap((1 + p.x) * 400, (1 - p.y) * 250);
    tick(0.25);
    assert.equal(gusts.length, reduced ? 0 : 1);
    assert.equal(Math.abs(world.mosiCloud.sprite.material.rotation) > 0, !reduced);
    addTree();
    tap(400, 250);
    tick(0.22);
    assert.equal(Boolean(touch.tree.w), !reduced);
    assert.equal(Boolean(world.scene.getObjectByName('FallingLeaves')), !reduced);
    tick(2);
    assert.equal(Math.abs(world.mosiCloud.sprite.material.rotation), 0);
    assert.equal(s.sun.sprite.scale.x, start);
    assert.deepEqual(sound, ['cloudPuff', 'treeRustle']);
    stop();
  }
});

test('the cut star follows the camera, holds still with reduced motion and releases its geometry and materials', () => {
  const from = new THREE.Vector3(0, 3, 0);
  const camera = new THREE.PerspectiveCamera();
  camera.rotation.y = 0.42;
  const star = createFirstStar({ from, camera, reduced: true });
  const [glow, gem] = star.object.children;
  assert.ok(gem.isMesh && glow.isMesh);
  star.at(STAR_RISE.seconds);
  assert.equal(star.point.y, from.y + STAR_RISE.height);
  assert.ok(star.object.quaternion.equals(camera.quaternion));
  const pose = gem.quaternion.clone();
  const scale = star.object.scale.x;
  star.at(5.5);
  assert.ok(pose.equals(gem.quaternion));
  assert.equal(star.object.scale.x, scale);
  let count = 0;
  for (const mesh of [gem, glow]) for (const resource of [mesh.geometry, mesh.material]) {
    resource.addEventListener('dispose', () => count++);
  }
  star.dispose();
  assert.equal(count, 4);
});

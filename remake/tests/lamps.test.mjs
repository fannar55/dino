import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { fakeGl } from './fake-gl.mjs';
import { storyLamps } from '../engine/lamps.js';

// A story's lamps are in the scene from its start (engine/lamps.js). The programs are counted by three's own renderer (fake-gl.mjs),
// and where a lamp shines from is read off what three gives the shaders.

function stage() {
  const { context, canvas, built } = fakeGl();
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  camera.position.z = 5;
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshLambertMaterial()));
  return { scene, built, draw: () => renderer.render(scene, camera) };
}
/** The point lights that shine in the scene as three finds them when it draws: { colour (with its strength), reach, at }. */
function shining(scene) {
  scene.updateMatrixWorld();
  const found = [];
  scene.traverseVisible(o => {
    if (o.isPointLight && o.intensity > 0) found.push({ colour: o.color.getHex(), power: o.intensity, reach: o.distance, at: new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).toArray().map(v => +v.toFixed(4)) });
  });
  return found;
}

test('a light put into a scene that has been drawn builds every shader of it again, so there is something to mend', () => {
  const { scene, built, draw } = stage();
  draw();
  assert.equal(built.length, 1);
  scene.add(new THREE.PointLight(0xffe6b2, 6, 4));
  draw();
  assert.equal(built.length, 2);
});

test('a lamp that comes on, goes out and comes on for something else builds nothing', () => {
  const { scene, built, draw } = stage(), lamps = storyLamps(scene, 2);
  draw();
  const berries = lamps.borrow(0xffe6b2, 4.3, new THREE.Vector3(14, 1.8, -8.5));
  berries.intensity = 6.3;
  draw();
  const firefly = lamps.borrow(0xffb636, 1.08, new THREE.Vector3());
  firefly.intensity = 0.1;
  draw();
  berries.giveBack();
  firefly.giveBack();
  draw();
  assert.equal(built.length, 1);
});

test('it shines with its own colour and reach from where it is asked to, and is out until it is given a strength', () => {
  const { scene } = stage(), lamps = storyLamps(scene, 2), at = new THREE.Vector3(14, 1.8, -8.5);
  const lamp = lamps.borrow(0xffe6b2, 4.3, at);
  assert.deepEqual(shining(scene), []);
  lamp.intensity = 6.3;
  at.set(0, 0, 0); // the place it was asked for, not the vector
  assert.deepEqual(shining(scene), [{ colour: 0xffe6b2, power: 6.3, reach: 4.3, at: [14, 1.8, -8.5] }]);
  assert.equal(lamp.intensity, 6.3);
});

test('one that sits on something goes where that goes, in the same frame, whatever carries it', () => {
  const { scene } = stage(), lamps = storyLamps(scene, 1); // the lamps are first in the scene, so three moves them before the bug
  const branch = new THREE.Group(), bug = new THREE.Group(), tail = new THREE.Object3D();
  tail.position.set(-0.5, 0, 0);
  scene.add(branch.add(bug.add(tail)));
  const lamp = lamps.borrow(0xffb636, 1.08, tail);
  lamp.intensity = 0.13;
  branch.position.set(10, 2, 0);
  bug.rotation.y = Math.PI;
  bug.scale.setScalar(2);
  assert.deepEqual(shining(scene).map(l => l.at), [[11, 2, 0]]);
  branch.position.x = 20;
  assert.deepEqual(shining(scene).map(l => l.at), [[21, 2, 0]]);
});

test('a lamp given back is out and free for the next, and the one who had it can no longer light it', () => {
  const { scene } = stage(), lamps = storyLamps(scene, 1);
  const first = lamps.borrow(0xffe6b2, 4.3, new THREE.Vector3(1, 0, 0));
  first.intensity = 6;
  first.giveBack();
  assert.deepEqual(shining(scene), []);
  const second = lamps.borrow(0xffaf52, 6, new THREE.Vector3(2, 0, 0));
  second.intensity = 12;
  first.intensity = 3;
  first.giveBack();
  assert.deepEqual(shining(scene), [{ colour: 0xffaf52, power: 12, reach: 6, at: [2, 0, 0] }]);
});

test('with none free the story goes on without that light, and nothing is built', () => {
  const { scene, built, draw } = stage(), lamps = storyLamps(scene, 1);
  draw();
  const first = lamps.borrow(0xffe6b2, 4.3, new THREE.Vector3(1, 0, 0)), second = lamps.borrow(0xffaf52, 6, new THREE.Vector3(2, 0, 0));
  first.intensity = 6;
  second.intensity = 12;
  draw();
  assert.deepEqual(shining(scene).map(l => l.reach), [4.3]);
  assert.equal(built.length, 1);
  second.giveBack();
});

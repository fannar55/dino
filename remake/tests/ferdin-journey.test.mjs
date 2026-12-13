import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CHARACTERS, loadCharacter, emptyWorld } from './characters.mjs';
import { createActor } from '../engine/actor.js';
import { createCast } from '../chapters/ferdin-cast.js';
import { createJourney } from '../chapters/ferdin-journey.js';
import { SONG } from '../chapters/ferdin-song.js';

// Use the very same baked skeletons, contact points and projection as the performance.
// The stage just records where the director asked for ink and light.
const world = emptyWorld();
for (const name of Object.keys(CHARACTERS)) {
  const gltf = await loadCharacter(name);
  world.actors.set(name, await createActor(world, { name, gltf }));
}

function show(reduced = false) {
  const scene = new THREE.Scene();
  const cast = createCast(world, scene);
  const map = new THREE.Texture();
  const journey = createJourney({ scene, cast, reduced, map });
  const stage = {
    reduced, texture: () => map,
    bg(id) { this.plate = id; },
    butterfly(...p) { this.wing = p; },
    light() {}, flash() {}, shadow() {}, ring() {}, glow() {}, star() {}, speck() {},
  };
  function draw(t, aspect = 16 / 9) {
    cast.begin();
    Object.assign(stage, { aspect, width: 10 * aspect, wing: null, plate: null });
    journey.frame(t, stage);
    scene.updateMatrixWorld(true);
    assert.ok(stage.plate);
    return stage.plate;
  }
  function eye(name) {
    const p = cast.point(name, 'eye');
    const f = 1 - p.z / 18;
    return [0.5 + p.x / f / stage.width, 0.5 - p.y / f / 10];
  }
  function dispose() {
    let shared = true;
    map.addEventListener('dispose', () => { shared = false; });
    journey.dispose();
    cast.dispose();
    assert.equal(scene.children.length, 0);
    assert.equal(shared, true, 'the camera still needs the map at the end');
    map.dispose();
  }
  return { draw, eye, cast, stage, group: journey.group, dispose };
}

test('A direct seek gives the same cast and props as running through the song in either direction', () => {
  const { draw, cast, group, dispose } = show();
  function snapshot(t) {
    const plate = draw(t);
    const props = [];
    group.traverseVisible(mesh => {
      if (mesh.isInstancedMesh) {
        const matrices = mesh.instanceMatrix.array.slice(0, mesh.count * 16);
        assert.ok(matrices.every(Number.isFinite));
        props.push([mesh.name, matrices]);
      }
    });
    return { plate, props, eyes: cast.point('egill', 'eye').toArray() };
  }
  const shots = [3.7, 11.68, 15, 23.71, 32, 38, 45, 54.41, 56.16, 61.93, 68.24, 90, 103.22, 126.58, 135.07];
  const first = shots.map(snapshot);
  for (let i = shots.length - 1; i >= 0; i--) {
    draw(74.8, 0.46);
    assert.deepEqual(snapshot(shots[i]), first[i]);
  }
  dispose();
});

test('The held step freezes the boots, tracks and leaves while the butterfly flies on', () => {
  const { draw, cast, stage, group, dispose } = show();
  const still = t => {
    draw(t);
    return ['Lauf', 'Slóð'].map(name => {
      const mesh = group.getObjectByName(name);
      assert.ok(mesh.count);
      return mesh.instanceMatrix.array.slice(0, mesh.count * 16);
    }).concat(cast.point('egill', 'foot').toArray());
  };
  const first = still(46.16), wing = stage.wing;
  assert.deepEqual(still(47.06), first);
  assert.notDeepEqual(wing, stage.wing);
  assert.notDeepEqual(still(47.35), first);
  dispose();
});

test('Egill rides in contact through the bank and both faces stay above the lyrics', () => {
  const { draw, eye, cast, dispose } = show();
  for (const aspect of [390 / 844, 1, 16 / 9]) {
    for (let t = 57; t < 80; t += 0.24) {
      draw(t, aspect);
      const d = cast.point('egill', 'seat').distanceTo(cast.point('flugedla', 'saddle'));
      assert.ok(d < 1e-5, 'the seat must follow the spine through the roll');
      for (const name of ['egill', 'flugedla']) {
        const [x, y] = eye(name);
        assert.ok(x > 0.05 && x < 0.95 && y > 0.039 && y < 0.76, name + ' at ' + t);
      }
    }
  }
  dispose();
});

test('The lifting eye stays in frame and the plates wake the flowers in both motion settings', () => {
  for (const reduced of [true, false]) {
    const { draw, eye, group, dispose } = show(reduced);
    for (const aspect of [390 / 844, 16 / 9]) {
      let previous = 1;
      for (let t = SONG.liftHead; t < 92.15; t += 0.12) {
        draw(t, aspect);
        const [, y] = eye('thorsedla');
        assert.ok(y < previous && y > 0.1);
        previous = y;
      }
      const flowers = group.getObjectByName('Glóblóm');
      draw(113.5, aspect);
      assert.equal(flowers.count, 0);
      draw(126, aspect);
      assert.ok(flowers.count > 85);
    }
    dispose();
  }
});

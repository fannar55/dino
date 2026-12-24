// The dolly zoom (engine/camera/dolly-zoom.js): the one it watches keeps their size and their place in the frame while the lens opens or
// closes and the camera rolls, so that only the world behind them changes. On a tablet held upright its lens stays short of a fisheye's.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createDirector } from '../engine/camera/director.js';
import { dollyZoom, WIDEST } from '../engine/camera/dolly-zoom.js';
import { createPointResolver } from '../engine/points.js';

const DT = 1 / 30;
const HEAD = new THREE.Vector3(3, 9.6, -2);

function setUp(aspect, options) {
  const camera = new THREE.PerspectiveCamera(40, aspect, 0.1, 1000);
  const actor = { root: new THREE.Object3D(), centre: (out = new THREE.Vector3()) => out.copy(HEAD), headPosition: (out = new THREE.Vector3()) => out.copy(HEAD) };
  const world = { camera, heightAt: () => 0, actors: new Map([['egill', actor]]) };
  world.resolvePoint = createPointResolver(world);
  const director = createDirector({ camera, world, lint: false });
  let time = 0;
  const shot = dollyZoom({ way: [0.9, 0.6, -0.2], distance: 10.7, screen: [0.66, 0.28], seconds: 2, subject: 'egill.head', point: out => actor.headPosition(out),
    now: () => time, viewOf: director.viewOf, ...options });
  director.cut(shot);
  /** How tall 20 cm is in the frame `behind` metres behind his head, as a share of its height; and where his head is. */
  const see = (behind = 0) => {
    camera.updateMatrixWorld();
    const away = camera.position.clone().sub(HEAD).normalize(), up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const at = HEAD.clone().addScaledVector(away, -behind), on = p => p.clone().project(camera);
    const [head, a, b] = [on(HEAD), on(at.clone().addScaledVector(up, 0.1)), on(at.clone().addScaledVector(up, -0.1))];
    return { size: Math.hypot((a.x - b.x) * camera.aspect, a.y - b.y) / 2, u: (head.x + 1) / 2, v: (1 - head.y) / 2 };
  };
  const run = (seconds, each = () => {}) => { for (let n = Math.round(seconds / DT); n > 0; n--) { time += DT; director.update(DT); each(); } };
  return { camera, director, shot, see, run };
}

test('the one it watches keeps their size and place as the lens opens, and what is behind them falls away', () => {
  for (const aspect of [1.6, 4 / 3, 0.625]) {
    const { shot, see, run } = setUp(aspect, { from: 24, to: 78 });
    const first = see(), behind = see(12).size;
    shot.start();
    run(2.2, () => {
      const now = see();
      assert.ok(Math.abs(now.size / first.size - 1) < 0.02, `at ${aspect.toFixed(2)} he is ${(now.size / first.size).toFixed(3)} of his size`);
      assert.ok(Math.abs(now.u - 0.66) < 0.003 && Math.abs(now.v - 0.28) < 0.003, `at ${aspect.toFixed(2)} his head is at ${now.u.toFixed(3)}, ${now.v.toFixed(3)}`);
    });
    const shrunk = see(12).size / behind;
    assert.ok(shrunk < 0.62, `at ${aspect.toFixed(2)} what is 12 m behind him is still ${shrunk.toFixed(2)} of its size`);
  }
});

test('the other way the world looms up behind them', () => {
  for (const aspect of [1.6, 0.625]) {
    const { shot, see, run } = setUp(aspect, { from: 76, to: 24, distance: 3.2 });
    const first = see().size, behind = see(12).size;
    shot.start();
    run(2.2);
    assert.ok(Math.abs(see().size / first - 1) < 0.02, 'he keeps his size');
    const grown = see(12).size / behind;
    assert.ok(grown > 1.6, `at ${aspect.toFixed(2)} what is 12 m behind him is only ${grown.toFixed(2)} of its size`);
  }
});

test('it holds its first frame until it is started, and stands still on its last', () => {
  const { camera, shot, run } = setUp(1.6, { from: 24, to: 78 });
  const stands = () => [...camera.position.toArray(), camera.fov].map(x => x.toFixed(4)).join(' ');
  const first = stands();
  run(1.5);
  assert.equal(stands(), first, 'held');
  shot.start();
  run(2.1);
  const last = stands();
  assert.notEqual(last, first);
  shot.start(); // once is enough
  run(1);
  assert.equal(stands(), last, 'at rest');
  assert.ok(Math.abs(camera.fov - 78) < 0.01, `the lens it was asked for (${camera.fov.toFixed(1)})`);
});

test(`on a screen held upright the lens opens no wider than ${WIDEST} degrees up and down`, () => {
  for (const [from, to] of [[24, 78], [76, 24]]) {
    const { camera, shot, run } = setUp(0.625, { from, to });
    let most = camera.fov;
    shot.start();
    run(2.2, () => { most = Math.max(most, camera.fov); });
    assert.ok(most <= WIDEST + 0.01, `${from} to ${to}: ${most.toFixed(1)} degrees`);
    assert.ok(most > WIDEST - 1, `${from} to ${to}: it opens as far as it may (${most.toFixed(1)})`);
  }
});

test('the director has nothing against its lens or its height', () => {
  const { director, shot, run } = setUp(1.6, { from: 24, to: 78 });
  shot.start();
  run(3);
  assert.deepEqual(director.warnings, []);
});

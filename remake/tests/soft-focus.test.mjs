import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadGlb } from './glb.mjs';
import { createDirector } from '../engine/camera/director.js';
import { createPointResolver } from '../engine/points.js';
import { createSoftFocus } from '../engine/soft-focus.js';
import { depthsOf } from '../engine/character-lod.js';
import { chapter } from '../chapters/kafli1.js';

// The soft background of a close shot (engine/soft-focus.js), without a graphics card: what each part of the picture is asked to draw.
function stand(shots) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1.6, 0.1, 1000), split = [];
  const world = { camera, heightAt: () => 0, actors: new Map(), forest: { setSoft: (depth, blurred) => split.push([depth, blurred]) } };
  world.resolvePoint = createPointResolver(world);
  const director = createDirector({ camera, world, shots, lint: false });
  const passes = [];
  let target = null;
  const renderer = {
    autoClear: true, shadowMap: { autoUpdate: true }, getDrawingBufferSize: v => v.set(1280, 800),
    setRenderTarget(t) { target = t; },
    render(s, c) {
      if (s !== scene) return void passes.push({ part: 'pass', target });
      const drawn = [];
      s.traverseVisible(o => { if (o.isMesh) drawn.push(o.name); });
      passes.push({ part: target ? 'far' : 'near', drawn, near: c.near, far: c.far, shadows: this.shadowMap.autoUpdate, clear: this.autoClear, cut: { ...c.userData.cut }, size: target && [target.width, target.height] });
    },
  };
  const box = (name, z, more = {}) => {
    const m = Object.assign(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()), { name, ...more });
    m.position.set(0, 1, z);
    scene.add(m);
    return m;
  };
  const soft = createSoftFocus({ renderer, scene, camera, director, world });
  const draw = () => { passes.length = 0; scene.updateMatrixWorld(true); return soft.draw(); };
  return { scene, camera, director, soft, passes, split, box, draw, renderer };
}
const SHOTS = {
  wide: { position: [0, 2, 20], target: [0, 1, 0], fov: 40 },
  close: { position: [0, 1, 5], target: [0, 1, 0], fov: 30, soft: 9 },
  nearer: { position: [0, 1, 4], target: [0, 1, 0], fov: 30, soft: 8 },
};

test('a shot says how far off its background goes soft, and a cut is counted', () => {
  const { director } = stand(SHOTS);
  director.cut('wide');
  assert.equal(director.soft, 0);
  const { cuts } = director;
  director.cut('close');
  assert.equal(director.soft, 9);
  assert.equal(director.cuts, cuts + 1);
  director.move('nearer', { duration: 2 });
  director.update(0.1);
  assert.equal(director.soft, 8, 'on the way to a shot it is that shot\'s');
  assert.equal(director.cuts, cuts + 1, 'a move is no cut');
});

test('an orbit and a driven shot are sharp unless they ask, and an orbit that asked stays soft where it ends', () => {
  const { director } = stand(SHOTS);
  const run = seconds => { for (let t = 0; t < seconds; t += 1 / 30) director.update(1 / 30); };
  director.cut('close');
  director.orbit({ degrees: 4, duration: 2 });
  assert.equal(director.soft, 0, 'as always');
  director.cut('close');
  director.orbit({ degrees: 4, duration: 2, soft: 9 });
  assert.equal(director.soft, 9);
  run(3);
  assert.equal(director.mode, 'still');
  assert.equal(director.soft, 9, 'the focus is not let go before the next shot');
  director.drive('by hand', () => {});
  assert.equal(director.soft, 0);
  director.drive('by hand', () => {}, { soft: 6 });
  assert.equal(director.soft, 6);
  director.cut('wide');
  assert.equal(director.soft, 0);
});

test('a sharp shot is drawn as always, a soft one in a far part and a near one, each thing once', () => {
  const { director, soft, passes, box, draw, split, camera, renderer } = stand(SHOTS);
  box('hero', 0);
  box('tree', -20);
  box('path', -4, { });
  director.cut('wide');
  soft.update(1 / 30);
  assert.equal(draw(), false, 'nothing of it is used');
  assert.equal(passes.length, 0);
  director.cut('close');
  soft.update(1 / 30);
  assert.deepEqual([soft.amount, soft.depth], [1, 9], 'a cut switches at once');
  assert.deepEqual(split.at(-1), [9, true], 'and the forest sorts its triangles by it');
  assert.equal(draw(), true);
  const [far, ...rest] = passes.filter(p => p.part !== 'pass'), [near] = rest;
  assert.equal(rest.length, 1);
  assert.deepEqual(far.drawn, ['tree', 'path'], 'the one across the cut is in both');
  assert.deepEqual(near.drawn, ['hero', 'path']);
  assert.deepEqual([far.near, near.far > 9 && near.far < 9.5, far.size], [9, true, [640, 400]], 'the far picture is half as wide and half as high');
  assert.deepEqual([far.shadows, near.shadows, far.clear, near.clear], [true, false, true, false], 'the shadows are drawn once');
  assert.deepEqual([far.cut, near.cut], [{ from: 9, to: Infinity }, { from: -Infinity, to: 9 }], 'and each says which metres are its own');
  assert.equal(passes.filter(p => p.part === 'pass').length, 3, 'two small passes blur it and one lays it on the screen');
  // and nothing is left changed
  assert.deepEqual([camera.near, camera.far, camera.userData.cut, renderer.autoClear, renderer.shadowMap.autoUpdate], [0.1, 1000, null, true, true]);
});

test('behind the start button the far picture is made and drawn into as well as the passes, so the first soft shot makes nothing', () => {
  const { soft, passes, box, renderer } = stand(SHOTS);
  box('hero', 0);
  soft.warm();
  assert.deepEqual(passes.map(p => p.part), ['far', 'pass', 'pass']);
  assert.deepEqual([passes[0].size, passes[0].drawn], [[640, 400], ['hero']]);
  let last;
  renderer.setRenderTarget = target => { last = target; };
  soft.warm();
  assert.equal(last, null, 'and the screen is drawn to again after it');
});

test('the edge of a tree does not take the bright sky beside it: each point read round a pixel is sharp or soft by its own depth', () => {
  const { director, soft, draw, renderer, scene } = stand(SHOTS), laid = [];
  const own = renderer.render;
  renderer.render = function (s, c) { if (s !== scene) laid.push(s.children[0].material.fragmentShader); own.call(this, s, c); };
  director.cut('close');
  soft.update(1 / 60);
  assert.ok(draw());
  const shader = laid.find(f => f.includes('tDepth')), reads = shader.match(/vec4 at\( vec2 r \) \{[\s\S]*?\n\}/)[0];
  assert.ok(/texture2D\( tDepth, vUv \+ r \)/.test(reads) && /texture2D\( tFar, vUv \+ r \)\.rgb \* \( 1\.0 - soft \)/.test(reads), 'depth and colour from the same point');
  assert.equal(shader.match(/ at\( /g).length - 1, 4, 'at four points');
  assert.ok(!/texture2D\( tDepth, vUv \)/.test(shader), 'never by the pixel\'s own depth alone');
});

test('in a move the focus is pulled over most of a second, the picture then as large as the canvas', () => {
  const { director, soft, passes, box, draw, split } = stand(SHOTS);
  box('hero', 0);
  box('tree', -20);
  director.cut('wide');
  soft.update(1 / 30);
  director.move('close', { duration: 3 });
  const seen = [];
  for (let i = 0; i < 40; i++) { director.update(1 / 30); soft.update(1 / 30); seen.push(soft.amount); }
  assert.ok(seen[0] > 0 && seen[0] < 0.1 && seen.at(-1) === 1, `${seen[0]} to ${seen.at(-1)}`);
  assert.ok(seen.every((v, i) => !i || v >= seen[i - 1]));
  assert.deepEqual(split.find(([depth]) => depth > 0)[1], false, 'the far crowns stay fine while the focus is pulled');
  director.cut('wide');
  soft.update(1 / 30);
  assert.equal(soft.amount, 0);
  director.move('close', { duration: 3 });
  director.update(1 / 30);
  soft.update(1 / 30);
  draw();
  assert.deepEqual(passes.find(p => p.part === 'far').size, [1280, 800]);
});

test('it can be turned off and on again in the middle of a shot', () => {
  const { director, soft, box, draw } = stand(SHOTS);
  box('hero', 0);
  director.cut('close');
  soft.update(1 / 30);
  soft.enabled = false;
  assert.equal(draw(), false);
  soft.update(1 / 30);
  assert.equal(soft.amount, 0);
  soft.enabled = true;
  assert.equal(soft.amount, 1);
  assert.equal(draw(), true);
});

test('a character\'s depth is where its pose has it, with its levels of detail or without', async () => {
  const { scene } = await loadGlb(new URL('../assets/characters/mosi.glb', import.meta.url));
  let mesh = null;
  scene.traverse(o => { if (o.isSkinnedMesh && !mesh) mesh = o; });
  const at = new THREE.Vector3(0, 1, 30), forward = new THREE.Vector3(0, 0, -1), v = new THREE.Vector3();
  for (const z of [0, -12]) {
    scene.position.z = z;
    scene.updateMatrixWorld(true);
    const { min, max } = depthsOf(mesh, at, forward);
    let least = Infinity, most = -Infinity;
    for (let i = 0; i < mesh.geometry.attributes.position.count; i += 7) {
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
      const d = v.sub(at).dot(forward);
      least = Math.min(least, d);
      most = Math.max(most, d);
    }
    assert.ok(min <= least && max >= most, `${min.toFixed(2)} to ${max.toFixed(2)} holds ${least.toFixed(2)} to ${most.toFixed(2)}`);
    assert.ok(least - min < 2.5 && max - most < 2.5, 'and not by much more');
  }
});

test('chapter 1\'s soft shots are close ones', () => {
  const soft = Object.values(chapter.locations).flatMap(({ shots }) => Object.entries(shots)).filter(([, s]) => s.soft);
  assert.ok(soft.length >= 6, `${soft.length} soft shots`);
  for (const [name, s] of soft) assert.ok(s.soft >= 5 && s.soft <= 20, `${name}: ${s.soft} m`);
});

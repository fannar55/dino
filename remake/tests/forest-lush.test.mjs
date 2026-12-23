import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadGlb } from './glb.mjs';
import { chapter } from '../chapters/kafli1.js';
import { PRESETS } from '../engine/quality.js';
import { LOOKS, pickLook } from '../engine/looks.js';
import { installFog } from '../engine/fog.js';
import { sunDirection } from '../engine/lighting.js';
import { createWind } from '../engine/wind.js';
import { FOREST } from '../world/forest/config.js';
import { readForestModels } from '../world/forest/painted.js';
import { createSpeciesLibrary } from '../world/forest/species.js';
import { cullBatches, lushLevels, sideOf } from '../world/forest/batch.js';
import { joinSteps, rebuildJoined } from '../world/forest/join.js';
import { cullInstances, groupInstances } from '../world/forest/instances.js';
import { createForest } from '../world/forest/forest.js';

// A lush place (layout.lush; chapter 1 on its trial): the trees as the class-photo video shows them, as many of them fine as the frame has
// room for, and drawn in a few calls.
const assets = readForestModels(await loadGlb(new URL('../assets/forest/skogur.glb', import.meta.url)));

async function forestOf(layout, { savings = null, search = '' } = {}) {
  const look = pickLook('clearMorning');
  const world = {
    THREE, renderer: { getDrawingBufferSize: v => v.set(1280, 800), info: { render: { frame: 0, triangles: 0 } } }, scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(40, 1.6, 0.1, 1200), q: PRESETS.tablet, params: new URLSearchParams(search), look, savings,
    lighting: { direction: sunDirection(look), sun: new THREE.DirectionalLight(), focusRadius: 10 }, wind: createWind(), chapter: { look: 'clearMorning', actors: {} },
    heightAt: () => 0, actors: new Map(), forestModels: assets,
  };
  world.camera.position.set(0, 1.6, 12);
  world.camera.lookAt(0, 2, 0);
  world.camera.updateMatrixWorld();
  return { world, forest: await createForest(world, layout) };
}
const LAYOUT = { seed: 23, clearing: { center: [0, 0], radius: 9 }, forestEdge: 14, path: [[-48, 14], [-30, 9], [-16, 4], [-6, 1], [3, 0]], lush: true };
// one place in three ways, each built once: its many meshes, joined (the saving `skogur`), and as it was before (?lush=0)
const many = await forestOf(LAYOUT), few = await forestOf(LAYOUT, { savings: { skogur: true } }), old = await forestOf(LAYOUT, { search: 'lush=0' });

test('every crown in the forest file carries how open to the sky it is, darkest inside and never black', () => {
  for (const id of ['almur', 'eik', 'lind']) {
    for (const [level, { open }] of assets.get(id).entries()) {
      assert.ok(open, `${id}-${level} has no baked sky`);
      const least = Math.min(...open), most = Math.max(...open);
      assert.ok(least >= 0 && most <= 1 && most > 0.9 && least < 0.45, `${id}-${level}: ${least.toFixed(2)} to ${most.toFixed(2)}`);
    }
  }
});

test('a lush tree is its own colours, clearer and with light and dark in the crown; other places keep theirs', () => {
  const plain = createSpeciesLibrary(7, assets).get('broadleaf', 0).solid, lush = createSpeciesLibrary(7, assets, { lush: true }).get('broadleaf', 0).solid;
  assert.deepEqual(plain.pos, lush.pos, 'the shape is the same');
  assert.deepEqual(plain.idx, lush.idx);
  const { open } = ['almur', 'eik', 'lind'].map(id => assets.get(id)[0]).find(m => m.x.length / 3 === plain.count);
  const grey = ({ col }, i) => 0.3 * col[i * 3] + 0.59 * col[i * 3 + 1] + 0.11 * col[i * 3 + 2];
  // the leaves from the most shut in to the most open to the sky, a fifth of them at a time: how much lighter each is than in other places
  const leaves = Array.from({ length: plain.count }, (_, i) => i).filter(i => plain.wind[i * 3 + 2] > 0.4 && grey(plain, i) > 0.02).sort((a, b) => open[a] - open[b]);
  const mean = (list, f) => list.reduce((sum, i) => sum + f(i), 0) / list.length, fifth = Math.floor(leaves.length / 5);
  const lighter = Array.from({ length: 5 }, (_, k) => mean(leaves.slice(k * fifth, (k + 1) * fifth), i => grey(lush, i) / grey(plain, i)));
  assert.ok(lighter.every((v, k) => !k || v > lighter[k - 1] - 0.02) && lighter[4] > lighter[0] * 1.25, `darker inside, lighter out in the sky: ${lighter.map(v => v.toFixed(2)).join(' ')}`);
  const green = b => mean(leaves, i => (b.col[i * 3 + 1] - grey(b, i)) / grey(b, i));
  assert.ok(green(lush) > green(plain) * 1.08, `and a clearer green: ${green(lush).toFixed(3)} against ${green(plain).toFixed(3)}`);
});

test('the crowns get finer by their size on screen, the largest first, and never past the room the frame has', () => {
  const crown = (weight, more = {}) => ({ weight, first: 0, prev: null, level: 2, triangles: [4000, 1200, 300], ...more });
  const size = [0.1, 0.03];
  const levels = (crowns, room) => { const left = lushLevels(crowns, { size, room }); return { left, at: w => crowns.find(c => c.weight === w).level }; };
  const all = levels([crown(0.02), crown(0.05), crown(0.4)], 1e6);
  assert.deepEqual([0.4, 0.05, 0.02].map(all.at), [0, 1, 2]);
  assert.equal(all.left, 1e6 - 4000 - 1200 - 300);
  // every crown is a step finer before any is two: a wood of middling crowns, not one fine tree among coarse ones
  const some = levels([crown(0.2), crown(0.3), crown(0.4)], 13000); // three at their coarsest and a step finer are 3600, one at its finest 2800 more, and 6000 are kept back
  assert.deepEqual([0.4, 0.3, 0.2].map(some.at), [0, 1, 1]);
  const none = levels([crown(0.2), crown(0.3)], 0);
  assert.deepEqual([0.3, 0.2].map(none.at), [2, 2], 'with no room they are all at their coarsest, and drawn');
  assert.ok(none.left < 0);
  // one that was fine stays so a little under the size that made it fine, so nothing flickers at the line
  assert.equal(levels([crown(0.098, { prev: 0 })], 1e6).at(0.098), 0);
  assert.equal(levels([crown(0.098)], 1e6).at(0.098), 1);
  assert.equal(levels([crown(0.4, { first: 1 })], 1e6).at(0.4), 1, 'and none is finer than it is built');
});

// The triangles of an index as text, by where their corners are.
const triangles = (geometry, from, to, name = 'position') => {
  const { array } = geometry.index, p = geometry.getAttribute(name), out = [];
  for (let i = from; i < to; i += 3) out.push([0, 1, 2].map(k => [p.getX(array[i + k]), p.getY(array[i + k]), p.getZ(array[i + k])].map(v => v.toFixed(3)).join()).join('|'));
  return out;
};

test('the joined forest draws the same triangles as the many meshes did, in a few calls and the nearest first', () => {
  const drawn = ({ forest }) => forest.group.children.filter(m => m.isMesh && m.visible && m.userData.cull && !m.userData.caster && !m.userData.cards && m.geometry.drawRange.count > 0);
  for (const place of [many, few]) place.forest.update(1 / 30, 0);
  assert.ok(drawn(few).length <= 4 && drawn(few).length < drawn(many).length / 3, `${drawn(few).length} calls against ${drawn(many).length}`);
  const all = place => drawn(place).flatMap(m => triangles(m.geometry, 0, m.geometry.drawRange.count)).sort();
  const a = all(many), b = all(few);
  assert.equal(b.length, a.length);
  assert.deepEqual(b, a);
  for (const m of drawn(few)) {
    const normal = m.geometry.getAttribute('normal');
    assert.ok(normal.array instanceof Int8Array && normal.normalized && normal.itemSize === 4);
    // from near to far, a plant at a time: the first hundred triangles stand nearer than the last hundred
    const p = m.geometry.getAttribute('position'), { array } = m.geometry.index, n = m.geometry.drawRange.count, at = new THREE.Vector3();
    const away = (from, to) => { let s = 0; for (let i = from; i < to; i++) s += at.fromBufferAttribute(p, array[i]).distanceTo(few.world.camera.position); return s / (to - from); };
    if (n > 1200) assert.ok(away(0, 300) < away(n - 300, n), m.name);
  }
});

test('a view cut in two sorts each mesh by the part it belongs to, and draws in both only what crosses the cut', () => {
  const { world, forest } = many;
  const { camera } = world, meshes = forest.group.children.filter(m => m.isMesh && m.userData.cull && !m.userData.caster && !m.userData.twinOf);
  const lush = () => ({ size: FOREST.lush.crownSize, room: 150000, drawn: 0 });
  const whole = cullBatches(meshes, camera, undefined, null, undefined, 0, lush());
  const split = { position: camera.position.clone(), forward: camera.getWorldDirection(new THREE.Vector3()), depth: 16, slack: 1.2, blurred: false };
  assert.equal(cullBatches(meshes, camera, undefined, null, undefined, 0, lush(), split), whole, 'cut in two the view holds the same');
  let near = 0, far = 0, both = 0;
  for (const m of meshes) {
    const { kept } = m.userData.cull;
    if (!kept.length) { assert.equal(m.geometry.drawRange.count, 0); continue; } // nothing of it is in view
    const { nearEnd, farStart, end } = m.userData.split;
    assert.ok(farStart <= nearEnd && nearEnd <= end && end === m.geometry.drawRange.count, `${m.name}: ${farStart} ${nearEnd} ${end}`);
    const sum = side => kept.reduce((n, r) => n + (sideOf(r.sphere, split) === side ? r.count : 0), 0);
    assert.equal(farStart, sum(-1));
    assert.equal(end - nearEnd, sum(1));
    near += farStart; far += end - nearEnd; both += nearEnd - farStart;
  }
  assert.ok(near > 0 && far > 0 && both < (near + far) * 0.5, `near ${near / 3}, far ${far / 3}, both ${both / 3} triangles`);
  // out of focus a far crown is at its coarsest, whatever room there is
  cullBatches(meshes, camera, undefined, null, undefined, 0, lush(), { ...split, blurred: true });
  for (const m of meshes) for (const r of m.userData.cull.kept) if (r.crown && sideOf({ center: r.crown.centre, radius: r.crown.size }, split) > 0) assert.ok(r.crown.level >= Math.max(2, r.crown.first));
  cullBatches(meshes, camera, undefined, null, undefined, 0, lush());
  assert.ok(meshes.every(m => !m.userData.split), 'and a view drawn whole has no parts');
});

test('the crowns are not chosen again because the sun\'s shadows rest every other frame, and are when somebody comes in', () => {
  const { world, forest } = few, { render } = world.renderer.info;
  // what the page draws in a frame: the crowns the forest gave it, all else, and in every other one the shadows (engine/savings.js)
  const play = (frames, others, shadows) => Array.from({ length: frames }, (_, i) => {
    forest.update(1 / 30, 0);
    render.frame++;
    render.triangles = forest.stats.crowns + others + (i % 2 ? shadows : 0);
    return forest.stats.crownRoom;
  });
  play(4, 90000, 21000);
  assert.deepEqual([...new Set(play(12, 90000, 21000))], [FOREST.lush.triangles - 111000], 'the heavier of two frames is the one that has to fit');
  assert.equal(play(4, 150000, 21000).at(-1), FOREST.lush.triangles - 171000, 'less room with somebody in view');
  assert.equal(play(5, 90000, 21000).at(-1), FOREST.lush.triangles - 111000, 'and more when they have gone');
});

test('a joined index has its parts in order, grows when a view needs more, and stands still when nothing changed', () => {
  const material = new THREE.MeshBasicMaterial(), boxes = [2, 6, 10, 30].map(z => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0, -z); return g; });
  const meshes = boxes.map((g, i) => {
    const m = new THREE.Mesh(g, material), range = { start: 0, count: 36, sphere: new THREE.Sphere(new THREE.Vector3(0, 0, -[2, 6, 10, 30][i]), 0.9) };
    m.userData = { kind: 'solid', triangles: 12, cull: { master: g.index.array.slice(), ranges: [range], kept: [range], signature: 7 } };
    return m;
  });
  const steps = joinSteps(meshes);
  let step = steps.next();
  while (!step.done) step = steps.next();
  const { drawn, joined: [join] } = step.value, eye = new THREE.Vector3(), { mesh } = join;
  assert.deepEqual(drawn, [mesh]);
  assert.equal(rebuildJoined(join, eye), 48);
  const middle = i => triangles(mesh.geometry, i * 36, i * 36 + 36).join('|').split('|').reduce((s, c) => s + Number(c.split(',')[2]) / 36 / 3, 0);
  assert.ok(middle(0) > middle(1) && middle(1) > middle(2) && middle(2) > middle(3), 'near to far');
  const version = mesh.geometry.index.version;
  rebuildJoined(join, eye);
  assert.equal(mesh.geometry.index.version, version, 'nothing changed: nothing goes to the graphics card');
  const split = { position: eye, forward: new THREE.Vector3(0, 0, -1), depth: 10, slack: 1, blurred: true };
  rebuildJoined(join, eye, split);
  assert.deepEqual(mesh.userData.split, { farStart: 72, nearEnd: 108, end: 144 });
  meshes[0].userData.hidden = true; // a chapter has put one away (forest.js)
  join.dirty = true;
  assert.equal(rebuildJoined(join, eye), 36);
  mesh.geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(30), 1));
  meshes[0].userData.hidden = false;
  join.dirty = true;
  assert.equal(rebuildJoined(join, eye), 48);
  assert.ok(mesh.geometry.index.array.length >= 144, 'the index grew to what the view needs');
});

test('small things are drawn where the camera sees them, with their own places and colours', () => {
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 4, 3), new THREE.MeshBasicMaterial(), 100), m = new THREE.Matrix4(), colour = new THREE.Color();
  for (let i = 0; i < 100; i++) {
    mesh.setMatrixAt(i, m.makeTranslation((i % 10) * 4 - 18, 0, Math.floor(i / 10) * 4 - 18));
    mesh.setColorAt(i, colour.setRGB((i % 10) / 10, Math.floor(i / 10) / 10, 0.5));
  }
  groupInstances(mesh);
  const camera = new THREE.PerspectiveCamera(40, 1.6, 0.1, 1000), frustum = new THREE.Frustum();
  const look = z => {
    camera.position.set(0, 1, 0);
    camera.lookAt(0, 1, z);
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    return cullInstances(mesh, frustum, camera.position, 0.5);
  };
  const ahead = look(-10);
  assert.ok(ahead > 10 && ahead < 60, `${ahead} of 100 ahead`);
  const at = new THREE.Vector3(), seen = new Set();
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, m);
    at.setFromMatrixPosition(m);
    mesh.getColorAt(i, colour);
    assert.ok(Math.abs(colour.r - (at.x + 18) / 40) < 1e-5 && Math.abs(colour.g - (at.z + 18) / 40) < 1e-5, 'a thing keeps its own colour');
    seen.add(`${at.x},${at.z}`);
  }
  assert.equal(seen.size, ahead, 'each once');
  for (let x = -2; x <= 2; x += 4) assert.ok(seen.has(`${x},-10`), 'and what stands in the middle of the view is there');
  assert.ok(look(10) > 10);
  mesh.getMatrixAt(0, m);
  assert.ok(m.elements[14] > -4, 'turned round, those behind are the ones left out');
});

test('clouds drift over a lush place and its bark has a grain; other places have the materials they had', () => {
  const keys = ({ forest }) => {
    const out = new Set();
    forest.group.traverse(o => { if (o.isMesh && o.material.customProgramCacheKey) out.add(o.material.customProgramCacheKey()); });
    return [...out].filter(k => !k.includes('=>')).join(' ');
  };
  assert.match(keys(many), /-clouds/);
  assert.match(keys(many), /-bark/);
  assert.doesNotMatch(keys(old), /-clouds|-bark/);
});

test('the clear air and the colours are only in the look that asks for them', () => {
  const text = look => {
    const scene = new THREE.Scene();
    installFog(scene, look, sunDirection(look));
    return THREE.ShaderChunk.fog_pars_fragment;
  };
  assert.match(text(LOOKS.clearMorning), /#define FOG_CLEAR_NEAR 30\.00[\s\S]*#define GRADE_CONTRAST 0\.300/);
  for (const [name, look] of Object.entries(LOOKS)) if (!/^(clearMorning|kafli[2-6]Clear)$/.test(name)) assert.doesNotMatch(text(look), /FOG_CLEAR_NEAR|GRADE_/, name);
  assert.equal(chapter.look, 'clearMorning');
  assert.equal(chapter.savings, true);
  for (const { layout } of Object.values(chapter.locations)) assert.equal(layout.lush, true);
});

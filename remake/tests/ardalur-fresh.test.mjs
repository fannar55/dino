// Árdalurinn in chapter 1's new look (world/ardalur/index.js `fresh`): its trees with the lush paint, the largest in view with their finest
// leaves while the frame has room, and a view out of focus drawn in two parts. Every plant stands where it stood, and a valley that does
// not ask for it (the flight alone, the shows, the festival) is the valley it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { loadGlb } from './glb.mjs';
import { createRoute, FAR_POOL } from '../chapters/kafli4-route.js';
import { createArdalur } from '../world/ardalur/index.js';
import { readForestModels } from '../world/forest/painted.js';
import { FOREST } from '../world/forest/config.js';
import { PRESETS } from '../engine/quality.js';
import { pickLook } from '../engine/looks.js';
import { sunDirection } from '../engine/lighting.js';
import { createWind } from '../engine/wind.js';
import { createDusk } from '../engine/show/dusk.js';
import { LOOKS } from '../chapters/kafli5-show-score.js';

const assets = readForestModels(await loadGlb(new URL('../assets/forest/skogur.glb', import.meta.url)));
const route = createRoute();
const [px, pz] = FAR_POOL.center;
const eye = new THREE.Vector3(px, 4, pz + 14), aim = new THREE.Vector3(px, 4, pz - 30);
const stands = [FAR_POOL.center, [px - 10, pz - 47], [px + 27, pz - 28], [px + 45, pz + 2]]; // where the chapter stands: by the water, and among its trees

/** The valley round the far pool, as chapters 5 and 6 build it, seen from over the water. */
function pool(options = {}) {
  const look = pickLook('goldenAfternoon');
  const world = {
    THREE, renderer: { getDrawingBufferSize: v => v.set(1280, 800), info: { render: { frame: 1, triangles: 0 } } }, scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(40, 1.6, 0.1, 1200), q: PRESETS.tablet, look, params: new URLSearchParams(''),
    lighting: { direction: sunDirection(look), focusRadius: 10 }, wind: createWind(), actors: new Map(), forestModels: assets, flightU: null,
  };
  world.camera.position.copy(eye);
  world.camera.lookAt(aim);
  const place = createArdalur(world, { grey: false, route, at: stands, views: [{ shot: 'here', position: eye, looks: [aim] }], ...options });
  const meshes = [];
  place.group.traverse(o => { if (o.isMesh && o.userData.cull && o.material.name !== 'ardalur-ground') meshes.push(o); });
  /** The next frame, `others` thousand triangles of everything but the crowns in the last one. */
  const frame = (others = 100) => {
    const { render } = world.renderer.info;
    render.frame++;
    render.triangles = others * 1000 + (place.stats.crowns ?? 0);
    place.update(1 / 30, render.frame / 30);
  };
  return { world, place, meshes, frame };
}
const was = pool(), now = pool({ fresh: true });
const plantsOf = ({ place }) => place.stats.sections.filter(Boolean).flatMap(part => part.userData.placements);
const keysOf = ({ meshes }) => [...new Set(meshes.map(m => m.material.customProgramCacheKey()))].sort();

test('every plant stands where it stood, as large and turned as it was', () => {
  const at = p => [p.name, p.variant, p.x, p.y, p.z, p.rot, p.scale].join(' ');
  assert.ok(plantsOf(was).length > 300);
  assert.deepEqual(plantsOf(now).map(at), plantsOf(was).map(at));
});

test('a valley that does not ask for it is as it was: its paint, its two levels of trees, its shaders, and no part in a soft background', () => {
  assert.equal(was.place.setSoft, undefined);
  assert.ok(plantsOf(was).every(p => p.models.every(l => l.level >= 1)), 'no finest trees');
  assert.ok(keysOf(was).every(key => !key.includes('bark')), keysOf(was).join(', '));
  assert.ok(!('crowns' in was.place.stats));
});

test('its trees have the lush paint and the grain of bark, and those near the camera their finest leaves too', () => {
  assert.ok(keysOf(now).some(key => key.includes('bark')), keysOf(now).join(', '));
  const trees = place => plantsOf(place).filter(p => p.name === 'broadleaf');
  const finest = trees(now).filter(p => p.models[0].level === 0);
  assert.ok(finest.length >= 5, `${finest.length} trees with their finest leaves`);
  assert.ok(finest.length < plantsOf(now).length / 4, `${finest.length}: only those a camera comes near`);
  const [a, b] = [was, now].map(p => trees(p)[0].models.at(-1).model.solid.col);
  assert.equal(a.length, b.length, 'the shape is the same');
  assert.notDeepEqual(a, b, 'the paint is not');
});

test('by night its leaves are calmer: a night look asks for it, and the day has its own green back', () => {
  assert.equal(was.place.leaves, undefined);
  assert.ok(keysOf(was).every(key => !key.includes('night')));
  assert.ok(keysOf(now).filter(key => key.startsWith('ardalur-')).every(key => key.includes('night')), keysOf(now).join(', '));
  const dusk = createDusk({ ...now.world, forest: now.place });
  assert.equal(now.place.leaves.value, 1);
  dusk.mix([[LOOKS.teal, 1]]);
  assert.equal(now.place.leaves.value, LOOKS.teal.leaves);
  dusk.mix([[LOOKS.teal, 0.5]]);
  assert.ok(Math.abs(now.place.leaves.value - (1 + LOOKS.teal.leaves) / 2) < 1e-9);
  dusk.mix([[LOOKS.cool, 1]]);
  assert.equal(now.place.leaves.value, 1, 'an afternoon look leaves them as they are');
  dusk.restore();
  assert.equal(now.place.leaves.value, 1);
});

test('the crowns in view take the room the frame has, and give it back when the frame is full', () => {
  const crowns = others => { for (let i = 0; i < 4; i++) now.frame(others); return now.place.stats.crowns; };
  const empty = crowns(60), full = crowns(230);
  assert.ok(empty > full * 1.3, `${empty} triangles of crowns in a bare frame, ${full} in a full one`);
  assert.ok(60000 + empty <= FOREST.lush.triangles, `${60000 + empty} in all`);
});

test('a soft background: each mesh of plants and ground says what of it is near and what is far', () => {
  now.place.setSoft(25);
  now.frame();
  const drawn = now.meshes.filter(m => m.visible);
  assert.ok(drawn.length && drawn.every(m => m.userData.split), 'every mesh drawn is cut');
  assert.ok(drawn.some(m => m.userData.split.nearEnd < m.userData.split.end), 'something is wholly in the far part');
  now.place.setSoft(0);
  now.frame();
  assert.ok(now.meshes.filter(m => m.visible).every(m => !m.userData.split), 'and whole again');
});

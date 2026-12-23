import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFrameCap, createShadowRate, pickSavings } from '../engine/savings.js';
import { darkLightsChunk } from '../engine/dark-lights.js';
import { createVignette } from '../engine/vignette.js';

const NAMES = ['ljos', 'litur', 'skuggar', 'rammi', 'villur', 'skogur'];
const on = (search, own) => NAMES.filter(n => pickSavings(new URLSearchParams(search), own)[n]).join();

test('a chapter has the savings it asks for, and the address turns them off one by one', () => {
  assert.equal(on('', false), '');
  assert.equal(on('', true), NAMES.join());
  assert.equal(on('spar=0', true), '');
  assert.equal(on('spar=skuggar,ljos', true), 'ljos,skuggar');
  assert.equal(on('spar=skuggar', false), 'skuggar');
  assert.equal(on('spar=-ljos', true), 'litur,skuggar,rammi,villur,skogur');
  assert.deepEqual(Object.keys(pickSavings()), NAMES);
});

test('the sun\'s shadows rest every other frame while nobody walks, and never while somebody does', () => {
  const root = { position: new THREE.Vector3(), visible: true }, actors = new Map([['mosi', { root }]]);
  let time = 0;
  const due = createShadowRate({ actors, now: () => time }), focus = new THREE.Vector3();
  const next = () => { time += 1 / 60; return due(focus); };
  assert.equal(next(), true, 'the first frame has shadows');
  assert.deepEqual([next(), next(), next(), next()], [false, true, false, true]);
  const walked = [];
  for (let i = 0; i < 6; i++) { root.position.x += 0.02; walked.push(next()); }
  assert.deepEqual(walked, Array(6).fill(true), 'a walking dinosaur has its shadow under it in every frame');
  assert.equal(next(), false);
  next();
  focus.x += 5;
  assert.equal(next(), true, 'a cut to another place has its shadows at once');
  assert.equal(due(focus), true, 'a frame drawn again at the same moment (a picture, a measurement) is whole');
  actors.set('egill', { root: { position: new THREE.Vector3(3, 0, 0), visible: true } });
  next();
  next();
  root.visible = false;
  root.position.x += 9; // moved while he is not seen
  const hidden = [next(), next()];
  assert.ok(hidden.includes(false), 'one put away does not count');
});

test('evenly paced frames, whatever the display\'s own rate', () => {
  const drawn = (rate, fps) => { const due = createFrameCap(fps); let n = 0; for (let i = 0; i < rate; i++) if (due((i * 1000) / rate + (i % 3) * 0.4)) n++; return n; };
  assert.equal(drawn(120, 0), 120);
  assert.equal(drawn(120, 60), 60);
  assert.equal(drawn(60, 60), 60);
  assert.equal(drawn(120, 30), 30);
  assert.equal(drawn(60, 30), 30);
});

test('a light that is out is asked for its colour before anything is reckoned of it', () => {
  const chunk = darkLightsChunk();
  assert.match(chunk, /if \( pointLight\.color != vec3\( 0\.0 \) \) \{\s*getPointLightInfo\( pointLight, geometryPosition, directLight \);[\s\S]*?RE_Direct\([^;]*;\s*\}/);
  assert.equal(chunk.split('{').length, chunk.split('}').length);
  assert.equal(darkLightsChunk(chunk), chunk, 'once only');
  assert.equal(darkLightsChunk('something else'), 'something else', 'and three\'s chunk is left as it is if it has changed');
  // the shadow of a light that is lit is as it was
  assert.match(chunk, /getPointShadow\(/);
});

test('the dark corners are the scene\'s last triangle, and the page\'s layer comes back when the scene does not draw', () => {
  const scene = new THREE.Scene(), layer = { style: { visibility: '' } }, { mesh, drawn } = createVignette(scene, layer);
  assert.equal(mesh.parent, scene);
  assert.ok(mesh.renderOrder > 1e5 && mesh.material.transparent && !mesh.material.depthTest);
  drawn(true);
  assert.equal(layer.style.visibility, 'hidden');
  drawn(false);
  assert.equal(layer.style.visibility, '');
});

test('a chapter may ask for only some of them, by name', () => {
  const some = pickSavings(new URLSearchParams(), ['ljos', 'skogur']);
  assert.deepEqual(Object.keys(some).filter(n => some[n]), ['ljos', 'skogur']);
  assert.ok(Object.values(pickSavings(new URLSearchParams('spar=0'), ['ljos'])).every(on => !on), 'the address still turns them all off');
});

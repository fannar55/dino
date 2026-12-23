import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { fakeGl } from './fake-gl.mjs';
import { keepPrograms } from '../engine/keep-programs.js';

// A shader built once stays built (engine/keep-programs.js). These run three's own renderer on a context that draws nothing and
// count the programs it builds.

/** three's renderer as engine/renderer.js keeps it, and a scene to draw things in: draw(material) is one thing's moment in it. */
function stage({ keeps = true } = {}) {
  const { context, canvas, built } = fakeGl();
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  const keep = keeps ? keepPrograms(renderer) : () => {};
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), geometry = new THREE.BoxGeometry();
  camera.position.z = 5;
  const draw = (...materials) => {
    const meshes = materials.map(material => new THREE.Mesh(geometry, material));
    scene.add(...meshes);
    renderer.render(scene, camera);
    keep();
    scene.remove(...meshes);
  };
  return { renderer, draw, built, stop: () => keep.stop() };
}
const ring = () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true });
const glitter = (more = {}) => new THREE.ShaderMaterial({
  vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform vec3 colour; void main() { gl_FragColor = vec4(colour, 1.0); }',
  uniforms: { colour: { value: new THREE.Color() } }, ...more,
});
/** Each of `count` moments makes a material, draws with it and throws it away. */
const moments = (s, count, make) => {
  for (let i = 0; i < count; i++) {
    const material = make(i);
    s.draw(material);
    material.dispose();
  }
  return s.built.length;
};

test('three alone builds a shader again for each thing made for a moment, so there is something to mend', () => {
  assert.equal(moments(stage({ keeps: false }), 4, ring), 4);
  assert.equal(moments(stage({ keeps: false }), 4, () => glitter()), 4);
});

test('the shader of a ring on the water is built once, however many rings come and go', () => {
  assert.equal(moments(stage(), 4, ring), 1);
});

test('and so is a shader of our own, whose source three forgets with its last material', () => {
  assert.equal(moments(stage(), 4, () => glitter()), 1);
});

test('two kinds of one source, in turns, are built once each', () => {
  assert.equal(moments(stage(), 6, i => glitter(i % 2 ? { defines: { LIT: '' } } : {})), 2);
});

test('what three holds for the kept ones does not grow with the number of moments', () => {
  const s = stage();
  moments(s, 3, () => glitter());
  moments(s, 3, ring);
  const held = s.renderer.info.programs.length;
  moments(s, 30, () => glitter());
  moments(s, 30, ring);
  assert.equal(s.renderer.info.programs.length, held);
});

test('of our own shaders one material of each source stays: the rest are thrown away as before', () => {
  const s = stage(), gone = [];
  moments(s, 5, i => {
    const material = glitter();
    material.addEventListener('dispose', () => gone.push(i));
    return material;
  });
  assert.deepEqual(gone, [0, 1, 2, 3], 'each goes when the next of its kind is thrown away');
});

test('a material this renderer never drew is thrown away at once, as another view of the page asks', () => {
  stage();
  let gone = 0;
  const material = glitter();
  material.addEventListener('dispose', () => gone++);
  material.dispose();
  assert.equal(gone, 1);
});

test('thrown away twice is thrown away once', () => {
  const s = stage(), material = glitter();
  s.draw(material);
  material.dispose();
  material.dispose();
  s.draw(glitter());
  assert.equal(s.built.length, 1);
});

test('a view that is closed holds on to nothing: its materials go at once from then on', () => {
  const s = stage(), first = glitter(), second = glitter();
  s.draw(first, second);
  s.stop();
  let gone = 0;
  for (const material of [first, second]) {
    material.addEventListener('dispose', () => gone++);
    material.dispose();
  }
  assert.equal(gone, 2);
});

test('the game keeps them after every draw, until its view is closed', () => {
  const source = fs.readFileSync(new URL('../engine/renderer.js', import.meta.url), 'utf8');
  assert.match(source, /renderer\.render = \(scene, cam\) => \{[^}]*rawRender\(scene, cam\);\s*keep\(\);\s*\}/);
  assert.match(source, /keep\.stop\(\);\s*renderer\.dispose\(\);/);
});

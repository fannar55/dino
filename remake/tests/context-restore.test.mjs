// A browser that is short of memory, or a tablet that has slept, takes the WebGL context away and gives it back a little later. three
// then makes its shaders, geometry and loaded textures again by itself, but not a picture that was drawn once into a render target of
// its own: it is empty from then on. The sky's light on the characters is such a picture (Mosi and Egill were much darker for the rest
// of the visit) and so are the far trees' cards (the trees were gone). Here three itself draws, on a WebGL that draws nothing, and what
// it draws, where and with which values, is read from its renderer. The canvas's own picture goes with the context too, and what stands
// still behind the book or a card is not drawn every frame: the last tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { createRenderer } from '../engine/renderer.js';
import { createSky } from '../engine/sky.js';
import { sunDirection } from '../engine/lighting.js';
import { pickLook } from '../engine/looks.js';
import { createSpeciesLibrary } from '../world/forest/species.js';
import { createCardAtlas, createCardMaterial } from '../world/forest/cards.js';

globalThis.window ??= { devicePixelRatio: 1 };
globalThis.addEventListener ??= () => {};

/** A WebGL2 that has everything three asks for and draws nothing. */
function idleGL(canvas) {
  const constants = new Map();
  const constant = name => constants.get(name) ?? constants.set(name, constants.size + 1).get(name);
  const own = {
    canvas,
    getContextAttributes: () => ({}),
    getExtension: () => ({ getSupportedProfiles: () => [] }),
    getShaderPrecisionFormat: () => ({ precision: 23 }),
    getParameter: name => (name === constant('VERSION') ? 'WebGL 2.0'
      : name === constant('SCISSOR_BOX') || name === constant('VIEWPORT') ? [0, 0, canvas.width, canvas.height] : 16),
    isContextLost: () => false,
  };
  return new Proxy(own, {
    get: (o, name) => o[name] ?? (/^[A-Z][A-Z0-9_]*$/.test(name) ? constant(name) : /^create/.test(name) ? () => ({}) : () => null),
  });
}

const valueOf = value => (value?.isTexture ? 'a texture' : value?.toArray ? value.toArray() : Array.isArray(value) ? [...value] : value);
const valuesOf = material => Object.fromEntries(Object.entries(material.uniforms ?? {}).map(([name, u]) => [name, valueOf(u.value)]));

/** The game's renderer (engine/renderer.js) on a canvas of 1280 by 800, and all it clears and draws: `drawn`, in order. */
function stage(t, q = {}) {
  t.mock.method(console, 'log', () => {}); // three says that a context is lost, and back
  t.mock.method(console, 'warn', () => {}); // and so does the game's renderer
  const canvas = Object.assign(new EventTarget(), { width: 300, height: 150, clientWidth: 1280, clientHeight: 800, getContext: () => idleGL(canvas) });
  const { renderer, applySize, adapt } = createRenderer(canvas, { antialias: false, shadowSize: 0, pixelRatio: 1, maxPixelRatio: 1, ...q });
  const camera = new THREE.PerspectiveCamera(40, 1, 0.25, 1200);
  applySize(camera);
  const drawn = [];
  const note = what => drawn.push({ target: renderer.getRenderTarget(), viewport: renderer.getCurrentViewport(new THREE.Vector4()).toArray(), ...what });
  const clear = renderer.clear.bind(renderer);
  renderer.clear = (...what) => {
    note({ clear: what, colour: [...renderer.getClearColor(new THREE.Color()).toArray(), renderer.getClearAlpha()] });
    clear(...what);
  };
  renderer.renderBufferDirect = (_camera, _scene, geometry, material) => {
    const { array } = geometry.getAttribute('position');
    const shader = (material.fragmentShader ?? material.type).trim().split('\n')[0];
    note({ shader, values: valuesOf(material), points: array.length, middle: array.reduce((sum, x) => sum + x, 0) / array.length });
  };
  const loseContext = () => {
    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    canvas.dispatchEvent(new Event('webglcontextrestored'));
  };
  return { renderer, canvas, camera, adapt, drawn, loseContext };
}

/** What was drawn since the last look, each with `into`: the name `where` gives the picture it went into, for the target itself. */
const takeOut = (drawn, where) => drawn.splice(0).map(({ target, ...what }) => ({ into: where(target), ...what }));

test('the sky\'s light on the characters is drawn again once a lost WebGL context is back: from the sky as it was at first, whatever the story has done to it since', t => {
  const { renderer, camera, drawn, loseContext } = stage(t);
  const scene = new THREE.Scene(), look = pickLook('lateMorning');
  const sky = createSky({ renderer, scene, look, sunDir: sunDirection(look) });
  const where = target => (target === null ? 'the screen' : target.texture === scene.environment ? 'the light' : 'an aid');
  const first = takeOut(drawn, where);
  assert.equal(first.filter(d => d.into === 'the light' && d.values?.uZenith).length, 6, 'the sky is drawn into the light, all six ways');

  // the story goes on: the clouds drift and one is blown, the sun sinks, the dusk colours the dome and the characters stand in less light
  sky.update(240, camera);
  sky.nudge(new THREE.Vector3(0, 1, 0), 1);
  sky.update(240.3, camera);
  sky.setSunDrop(14);
  sky.dome.material.uniforms.uZenith.value.set('#1b2350');
  sky.dome.material.uniforms.uCover.value = 0.9;
  scene.environmentIntensity = 0.46;
  const dome = valuesOf(sky.dome.material);

  loseContext();
  assert.deepEqual(takeOut(drawn, where), first, 'the very same drawing again, into the light the scene has now');
  assert.equal(sky.environment, scene.environment);
  assert.deepEqual(valuesOf(sky.dome.material), dome, 'the sky the child sees stays where the story has it');
  assert.equal(scene.environmentIntensity, 0.46, 'and so does the strength of its light');
  loseContext();
  assert.deepEqual(takeOut(drawn, where), first, 'and again the next time');
});

test('a sky that has been let go is not drawn again, and one whose scene has another light leaves that alone', t => {
  const { renderer, drawn, loseContext } = stage(t);
  const scene = new THREE.Scene(), look = pickLook('lateMorning');
  const sky = createSky({ renderer, scene, look, sunDir: sunDirection(look) });
  const other = new THREE.Texture();
  scene.environment = other;
  loseContext();
  assert.equal(scene.environment, other);
  sky.dispose();
  drawn.length = 0;
  loseContext();
  assert.equal(drawn.length, 0);
});

test('the far trees\' pictures are drawn again once a lost WebGL context is back, into the textures their cards hold', t => {
  const { renderer, drawn, loseContext } = stage(t);
  const library = createSpeciesLibrary(4);
  const entries = ['broadleaf', 'swampConifer'].map(name => ({ name, variant: 0, model: library.get(name, 0, 2) }));
  const atlas = createCardAtlas(renderer, entries, { leafTone: 0.8 });
  const cards = createCardMaterial(atlas);
  const where = target => (target === null ? 'the screen' : target.texture === cards.map ? 'the colours' : target.texture === atlas.data ? 'the light' : 'elsewhere');
  const first = takeOut(drawn, where);
  for (const picture of ['the colours', 'the light']) {
    assert.equal(first.filter(d => d.into === picture && d.points).length, entries.length, `each tree is drawn into ${picture}`);
  }

  loseContext();
  assert.deepEqual(takeOut(drawn, where), first, 'the very same drawing again');
  assert.equal(renderer.getRenderTarget(), null, 'the next frame goes to the screen');
  assert.deepEqual([renderer.getClearColor(new THREE.Color()).getHex(), renderer.getClearAlpha()], [0, 1], 'on black, as before');
  atlas.dispose();
  loseContext();
  assert.equal(drawn.length, 0, 'not once the place is gone');
});

test('a canvas size that waits for the next frame is not set in the middle of a picture drawn aside', t => {
  const { renderer, camera, adapt, drawn } = stage(t, { dynamicResolution: true });
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(), new THREE.MeshBasicMaterial()));
  scene.children[0].frustumCulled = false;
  for (let i = 0; i < 21; i++) adapt(1 / 20, false); // a second of slow frames: the next one is to be drawn smaller
  renderer.setRenderTarget(new THREE.WebGLRenderTarget(256, 256));
  renderer.render(scene, camera);
  assert.deepEqual(drawn.at(-1).viewport, [0, 0, 256, 256], 'the picture is drawn over all of itself');
  renderer.setRenderTarget(null);
  renderer.render(scene, camera);
  assert.deepEqual(drawn.at(-1).viewport, [0, 0, 1152, 720], 'and the frame after it at the new size');
});

const source = name => fs.readFileSync(new URL(`../${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('the chapter that stands still behind the child\'s book is drawn once more when a lost WebGL context is back, and then rests again', () => {
  // main.js is the page itself and cannot be imported here: its own lines, cut out of the file, over fakes
  const main = source('main.js');
  const from = main.indexOf('let canvasCleared = false;'), to = main.indexOf('const stats = installStats(');
  assert.ok(from > 0 && to > from, 'main.js has the picture it keeps behind the book');
  const canvas = new EventTarget(), shut = { isOpen: false };
  let drawn = 0;
  const page = {
    window: new EventTarget(), canvas, clock: { paused: true }, villaOpen: false, book: { isOpen: true }, startReady: true, shadersAsked: true,
    hals: shut, eitt: shut, veiddu: shut, junior: shut, sloedla: shut, minnisspil: shut, drawNow() { drawn++; },
  };
  const render = new Function(...Object.keys(page), `${main.slice(from, to)}\nreturn render;`)(...Object.values(page));
  render();
  assert.equal(drawn, 0, 'the canvas keeps the last picture it was given');
  canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
  render();
  assert.equal(drawn, 0, 'there is nothing to draw on while the context is gone');
  canvas.dispatchEvent(new Event('webglcontextrestored'));
  render();
  render();
  assert.equal(drawn, 1);
});

for (const [game, file] of [['the memory game', 'engine/memory/world.js'], ['Litla Yatzy', 'engine/yatzy-table/world.js']]) {
  test(`the picture behind a card in ${game} is drawn once more when a lost WebGL context is back, after the light on the characters`, () => {
    const line = source(file).split('\n').find(text => text.includes("'webglcontextrestored'"));
    assert.ok(line, `${file} listens for the context`);
    const canvas = new EventTarget(), frames = [];
    let drawn = 0;
    canvas.__drawNow = () => { drawn++; };
    new Function('canvas', 'requestAnimationFrame', line)(canvas, frame => frames.push(frame));
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    assert.equal(drawn, 0, 'not at once: the sky\'s light and the shadows hear of it after this');
    frames.forEach(frame => frame(16));
    assert.equal(drawn, 1);
  });
}

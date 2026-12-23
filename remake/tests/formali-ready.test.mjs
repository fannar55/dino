import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createActor } from '../engine/actor.js';
import { keepPrograms } from '../engine/keep-programs.js';
import { createBookScene } from '../chapters/byrjun.js';
import { DOOR_CUE } from '../chapters/byrjun-score.js';
import { startOpening } from '../chapters/formali.js';
import { createFilm } from '../chapters/formali-film.js';
import { COVER_MODELS, MODELS } from '../chapters/formali-props.js';
import { LENGTH } from '../chapters/formali-score.js';
import { emptyWorld, loadCharacter, loadModel } from './characters.mjs';
import { FakeDocument } from './fake-dom.mjs';
import { fakeGl } from './fake-gl.mjs';

// The opening film on three's own renderer, over a context that draws nothing (fake-gl.mjs): which shaders it builds, and when. Each
// built as the child watches holds the picture; the cut to the yard held it for four seconds.

const brush = { addColorStop() {} };
const page = {
  createElement() {
    const g = new Proxy({}, { get: (own, name) => own[name] ?? (() => brush), set: (own, name, value) => { own[name] = value; return true; } });
    return { width: 1, height: 1, getContext: () => g };
  },
  defaultView: { matchMedia: () => ({ matches: false }) },
};

const modelPath = name => (name === 'butterfly' ? 'critters/butterfly.glb' : `${COVER_MODELS.includes(name) ? 'byrjun' : 'formali'}/${name}.glb`);
async function models(names) {
  const art = {};
  for (const name of names) {
    const { scene } = await loadModel(modelPath(name));
    art[name] = name === 'butterfly' ? scene : scene.getObjectByName(name).removeFromParent();
  }
  return art;
}

/** A world to show the film in: the renderer counts every shader it builds (`built`), and draws are told to `drawn`. */
async function screen(t, { sideBySide = true } = {}) {
  const { context, canvas, built, done } = fakeGl({ sideBySide });
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.shadowMap.enabled = true;
  const keep = keepPrograms(renderer), render = renderer.render, drawn = [];
  renderer.render = (scene, camera) => { render.call(renderer, scene, camera); keep(); drawn.push(scene.fog ? 'fog' : 'clear'); };
  const world = Object.assign(emptyWorld(), { renderer, params: new URLSearchParams(), q: { name: 'tablet', shadowSize: 1024 } });
  for (const name of ['egill', 'kambedla', 'mosi']) world.actors.set(name, await createActor(world, { name, gltf: await loadCharacter(name) }));
  t.after(() => { for (const actor of world.actors.values()) actor.dispose(); keep.stop(); });
  /** The page's next frame: whatever was asked for is built by then. */
  const tick = async () => { for (const program of built) done.add(program); };
  return { world, renderer, built, drawn, tick };
}

/** The film played through in small steps: when it built something, and how many. */
function played(film, built) {
  const late = [];
  for (let at = 0; at < LENGTH; at += 0.05) {
    const had = built.length;
    film.draw(at);
    if (built.length > had) late.push(`${at.toFixed(2)} s: ${built.length - had}`);
  }
  return late;
}
/** All that the film shows at `at`: where each thing is, and how it is painted. */
function picture(film, world, at) {
  let shown = null;
  const { render } = world.renderer;
  world.renderer.render = scene => {
    scene.updateMatrixWorld(); // as three does before it draws
    shown = [scene.fog?.color.getHex(), scene.fog?.density];
    scene.traverseVisible(o => {
      shown.push(o.name || o.type, o.matrixWorld.toArray(), o.material?.opacity, o.material?.transparent, o.material?.color?.getHex(), o.intensity,
        Object.values(o.material?.uniforms ?? {}).map(u => u.value?.toArray?.() ?? (Number.isFinite(u.value) ? u.value : null)),
        o.geometry?.instanceCount, o.geometry?.drawRange.count, o.instanceMatrix && Array.from(o.instanceMatrix.array));
    });
  };
  film.draw(at);
  world.renderer.render = render;
  return shown;
}

test('nothing is built as the opening film plays: every picture it comes to is made ready while its cover waits', async t => {
  const { world, built, drawn, tick } = await screen(t);
  const film = createFilm(world, page, true, await models(MODELS));
  t.after(() => film.dispose());
  film.draw(0); // behind the loading star
  let over = 0;
  await film.ready({ waiting: () => true, over: () => { over++; }, tick });
  assert.equal(over, drawn.length - 1, 'the cover is drawn over each at once');
  assert.ok(built.length > 20, `${built.length} shaders in all`);
  assert.deepEqual(played(film, built), []);
});

test('on a driver that builds one shader at a time the draws behind the cover build them all', async t => {
  const { world, built, tick } = await screen(t, { sideBySide: false });
  const film = createFilm(world, page, true, await models(MODELS));
  t.after(() => film.dispose());
  await film.ready({ waiting: () => true, tick });
  assert.deepEqual(played(film, built), []);
});

test('a child who taps at once: the shaders are asked for while the globe turns, and the film shows only its own pictures', async t => {
  const { world, renderer, built, drawn, tick } = await screen(t);
  const film = createFilm(world, page, true, await models(MODELS));
  t.after(() => film.dispose());
  const before = [3, 48.2, 66].map(at => picture(film, world, at));
  film.draw(3);
  drawn.length = 0;
  let frames = 0, asked = built.length;
  await film.ready({ tick: async () => { frames++; await tick(); film.draw(3); } });
  assert.ok(frames > 5);
  assert.deepEqual([...new Set(drawn)], ['clear'], 'the globe, in its clear sky, and nothing of what comes');
  asked = built.length - asked;
  assert.ok(asked > 20, `${asked} asked for`);
  // the shadows' own are left, the few the draws behind the cover build
  const { programs } = renderer.info, had = new Set(programs);
  played(film, built);
  assert.deepEqual(programs.filter(program => !had.has(program) && program.type !== 'MeshDepthMaterial').map(program => program.type), []);
  assert.deepEqual([3, 48.2, 66].map(at => picture(film, world, at)), before, 'a moment looks the same whatever was posed before it');
});

test('a film that is let go (Sleppa) asks for nothing more, and is made ready only once', async t => {
  const { world, built, tick } = await screen(t);
  const film = createFilm(world, page, true, await models(MODELS));
  film.draw(0);
  let frames = 0, left = 0;
  const done = film.ready({ tick: async () => { await tick(); if (++frames === 3) { film.dispose(); left = built.length; } } });
  assert.equal(film.ready({ waiting: () => assert.fail('not a second time') }), done);
  await done;
  assert.equal(built.length, left);
});

test('nothing is built as the cover waits, as the boy on it blinks or its things are touched, nor as its door opens', async t => {
  const { world, built } = await screen(t);
  const art = await models([...MODELS, ...COVER_MODELS]);
  for (const progress of [{}, { stars: ['k1_kambedla'], seen: [] }]) {
    const cover = createBookScene(world, page, art, progress, true);
    cover.ready(true); // under the loading star, as the first picture
    cover.draw(0, 0, true);
    const late = [];
    const see = (what, age, door) => {
      const had = built.length;
      cover.draw(age, door, true);
      if (built.length > had) late.push(`${what} ${age.toFixed(2)} s: ${built.length - had}`);
    };
    for (let age = 0; age < 21; age += 0.05) see('it waits', age, 0);
    for (const { id } of cover.targets()) {
      cover.tap(id, 21);
      for (let age = 21; age < 25; age += 0.05) see(id, age, 0);
    }
    for (let door = 0; door < DOOR_CUE.land; door += 0.03) see('the door', 25 + door, door);
    assert.deepEqual(late, []);
    cover.dispose(true);
  }
});

test('whichever way the film begins (from the cover, from the book, with no cover) it is made ready from its first frame', () => {
  let asked = 0;
  const film = { draw() {}, dispose() {}, ready: async () => { asked++; } };
  const cover = { takeFilm: () => film, draw() {}, dispose() {} };
  startOpening({ world: {}, context: null, output: null, buffer: null, finish() {}, doc: new FakeDocument([]), cover });
  assert.equal(asked, 1);
});

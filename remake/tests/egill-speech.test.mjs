import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createActor } from '../engine/actor.js';
import { egillSpeech } from '../engine/pose/egill-speech.js';
import { createScene } from '../engine/scene/scene.js';
import { createTalk } from '../engine/talk.js';
import { emptyWorld, loadCharacter, skinnedMeshOf } from './characters.mjs';

const lines = JSON.parse(fs.readFileSync(new URL('../assets/audio/lines.json', import.meta.url), 'utf8'));

function mouthOf(model) {
  const mesh = skinnedMeshOf(model);
  const shader = {
    uniforms: {},
    vertexShader: '#include <common>\n#include <begin_vertex>',
    fragmentShader: '#include <common>\n#include <roughnessmap_fragment>\n#include <lights_fragment_end>',
  };
  mesh.material.onBeforeCompile(shader);
  for (const stage of [shader.vertexShader, shader.fragmentShader]) {
    assert.equal(stage.match(/varying vec3 vBindPos;/g)?.length, 1);
    assert.ok(stage.includes('uniform float uSpeech;'));
  }
  assert.match(shader.vertexShader, /transformed\.y -=/);
  assert.match(shader.fragmentShader, /diffuseColor\.rgb = mix/);
  assert.ok(shader.uniforms.uSpeech);
  assert.ok(shader.uniforms.uExpression);
  return shader.uniforms.uSpeech;
}

test('a curious glance and a smile use Egill’s own skin and clear on a cut or with calm motion', async () => {
  const gltf = await loadCharacter('egill');
  for (const reduced of [false, true]) {
    const actor = await createActor({ ...emptyWorld(), renderer: {}, reduced }, { name: 'egill', gltf });
    const shader = { uniforms: {}, vertexShader: '#include <begin_vertex>', fragmentShader: '#include <roughnessmap_fragment>' };
    skinnedMeshOf(actor.model).material.onBeforeCompile(shader);
    const expression = shader.uniforms.uExpression.value;
    actor.talk({ ...lines.fq_egill_wait, curious: true });
    for (let i=0; i<10; i++) actor.update(.05);
    assert.equal(expression[0] > .45, !reduced);
    assert.equal(expression[1], 0);
    actor.talk({ ...lines.k1_egill_giggle, happy: true });
    for (let i=0; i<10; i++) actor.update(.05);
    assert.equal(expression[1] > .45, !reduced);
    assert.ok(expression[0] < .05);
    actor.stop();
    assert.deepEqual([...expression], [0,0]);
    actor.dispose();
  }
});

test('the boy speaks with his real track, closes his lips to hum and rests immediately after a cut', async () => {
  const gltf = await loadCharacter('egill');
  const actor = await createActor({ ...emptyWorld(), renderer: {} }, { name: 'egill', gltf });
  const lips = mouthOf(actor.model);
  const pawn = egillSpeech(gltf.scene);
  const other = mouthOf(gltf.scene);
  assert.equal(lips.value, 0);
  const record = (line) => {
    actor.talk(line);
    const openings = [];
    for (let i = 0; i < line.duration * 30; i++) {
      actor.update(1 / 30);
      openings.push(lips.value);
    }
    return openings;
  };
  const full = record(lines.k1_egill_six);
  assert.ok(Math.max(...full) > .6);
  assert.ok(full.at(-1) < .02);
  assert.equal(other.value, 0, 'a borrowed skin does not speak with him');
  const hum = record({ ...lines.k5_egill_hum, humming: true });
  assert.ok(Math.max(...hum) < .1);
  actor.talk(lines.k6_egill_wait);
  for (let i = 0; i < 10; i++) actor.update(.05);
  actor.stop();
  actor.update(1 / 30);
  assert.equal(lips.value, 0);
  assert.equal(actor.mouthOpen, 0);
  pawn.update(.75);
  assert.ok(other.value > .6);
  pawn.dispose();
  actor.dispose();
});

test('a late audio frame, a jump in playback and the end of a shared recording', () => {
  const talk = createTalk();
  let at = 0;
  talk.say({ mouth: '00000fffffff00000000', duration: 1, position: () => at });
  talk.update(.38);
  assert.equal(talk.open, 0, 'the recording has not moved yet');
  at = .4;
  talk.update(.14);
  assert.ok(talk.open > .6);
  at = .96;
  talk.update(.27);
  assert.ok(talk.open < .1);
  at = null;
  talk.update(.1);
  assert.equal(talk.speaking, false);
});

test('touch reactions yield to the story, run once and never start while the book or pause covers the scene', () => {
  const world = emptyWorld();
  const ids = ['k1_egill_leaf', 'k1_egill_giggle', 'k1_mosi_one'];
  const captions = [];
  world.chapter = { lines: Object.fromEntries(ids.map(id => [id, { text: id, audio: id }])) };
  world.clock = { paused: false };
  const journal = { isOpen: false };
  const ui = { caption(_who, text) { captions.push(text); }, clearCaption() {} };
  const voice = { play() { return null; }, stop() {} };
  const stage = createScene({ world, director: {}, ui, voice, lines, journal });
  const { s } = stage;
  const react = (index = 0) => s.react('egill', ids[index]);
  assert.equal(react(), null, 'behind start');
  stage.begin();
  journal.isOpen = true;
  assert.equal(react(), null);
  journal.isOpen = false;
  world.clock.paused = true;
  assert.equal(react(), null);
  world.clock.paused = false;
  const first = react();
  assert.ok(first);
  assert.equal(react(1), null);
  stage.update(.1);
  s.say('mosi', ids[2]);
  stage.update(.1);
  assert.ok(first.done);
  assert.equal(react(1), null);
  stage.update(3);
  assert.equal(react(1), null, 'still cooling down');
  stage.update(4);
  assert.equal(react(), null, 'same aside');
  assert.ok(react(1));
  stage.update(4);
  assert.deepEqual(captions, [ids[0], ids[2], ids[1]]);
  assert.ok(stage.idle);
});

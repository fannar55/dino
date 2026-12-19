import test from 'node:test';
import assert from 'node:assert/strict';
import { BOOKMARK, leafStage, keepLeaf, travelLeaf } from '../engine/book/travel-leaf.js';
import { TITLE_NOTES } from '../engine/audio/title-notes.js';
import { answerBell } from '../chapters/opening-audio.js';
import { SECOND_CHIME, CUE } from '../chapters/formali-score.js';
import { FakeDocument } from './fake-dom.mjs';

test('one bookmark follows the six stars, the lake landing and the reader home', () => {
  const stars = ['k1_kambedla', 'k2_uggedla', 'k2_thorsedla', 'k4_flugedla', 'k5_sloedla', 'k6_gramedla'];
  assert.equal(leafStage({}), null);
  assert.equal(leafStage({ seen: [BOOKMARK] }), 'forest');
  const crossing = { stars: stars.slice(0, 2), seen: ['ferry-invited'] };
  assert.equal(leafStage(crossing), 'forest');
  crossing.seen.push('ferry-landed');
  assert.equal(leafStage(crossing), 'water');
  for (const [i, expected] of ['forest','water','light','wing','music','frost'].entries()) {
    const stage = leafStage({ stars: stars.slice(0,i + 1) });
    assert.equal(stage, expected);
    const el = travelLeaf(new FakeDocument(), stage, 'leaf-bookmark');
    assert.equal(el.getAttribute('data-season'), stage);
    assert.equal(el.getAttribute('aria-hidden'), 'true');
  }
  assert.equal(leafStage({ stars }, true), 'home');
});

test('the forest remembers one leaf even with no visible book, and a silent seek never takes it', () => {
  const written = [];
  const s = { seeking: true, journal: { hasSeen: k => written.includes(k), seen: k => written.push(k) } };
  const c = { s, world: { page: {} } };
  keepLeaf(c);
  assert.deepEqual(written, []);
  s.seeking = false;
  keepLeaf(c);
  keepLeaf(c);
  assert.deepEqual(written, [BOOKMARK]);
});

test('before the butterfly lesson the leaf borrows the icon once without unlocking the book or talking over Mosi', () => {
  const page = new FakeDocument(['journal-button']);
  const button = page.getElementById('journal-button');
  button.hidden = true;
  button.querySelector = () => ({ cloneNode() {
    const icon = page.createElement('svg');
    icon.rect = { left: 678, top: 20, width: 44, height: 44 };
    return icon;
  } });
  let mark, animation;
  const events = [], sounds = [];
  const s = {
    journal: { hasSeen: k => mark === k, seen: k => { mark = k; } },
    after: (at, run) => events.push({ at, run }),
    sfx: (id, opts) => sounds.push([id, opts?.frequency]),
  };
  const rect = { left: 0, top: 0, width: 760, height: 480 };
  const world = { page, renderer: { domElement: { getBoundingClientRect: () => rect } } };
  const c = { s, world, animate: a => { animation = a; } };
  const gap = keepLeaf(c, { clone: () => ({ project: () => ({ x: 0, y: 0, z: .9 }) }) });
  assert.equal(keepLeaf(c), undefined);
  assert.equal(mark, BOOKMARK);
  assert.equal(page.body.children.length, 2);
  assert.equal(button.hidden, true);
  animation.step(.55);
  assert.ok(page.body.children[1].style.transform.includes('translate('));
  assert.equal(gap, animation.duration);
  for (const { at, run } of events) { assert.ok(at < gap); run(); }
  assert.deepEqual(sounds.map(([id]) => id), ['grassSwish','leafBookmark','starBell','starBell','starBell']);
  assert.deepEqual(sounds.slice(-3).map(([,hz]) => hz), TITLE_NOTES.map(note => note.hz));
  animation.end();
  assert.equal(page.body.children.length, 0);
  assert.equal(button.hidden, true);
});

test('the title answers the bell between lines on both channels and leaves the rest of the film untouched', () => {
  const rate = 8000, samples = [new Float32Array(50 * rate),new Float32Array(50 * rate)];
  const source = { numberOfChannels: 2, sampleRate: rate, getChannelData: ch => samples[ch] };
  answerBell(source);
  assert.deepEqual(samples[0], samples[1]);
  assert.ok(!samples[0].subarray(0, Math.floor(SECOND_CHIME * rate)).some(Boolean));
  assert.ok(!samples[0].subarray(46 * rate).some(Boolean));
  for (const [i, { hz, at }] of TITLE_NOTES.entries()) {
    assert.ok(Math.abs(at - (CUE.steps[i] - CUE.steps[0])) < .001);
    const start = Math.round((SECOND_CHIME + .34 + at) * rate);
    let energy = 0;
    for (let j = 0; j < rate / 8; j++) energy += samples[0][start + j] * Math.sin(2 * Math.PI * hz * j / rate);
    assert.ok(energy > 4);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { FakeDocument } from './fake-dom.mjs';
import { GIFTS, DRAW, createGreetings, memoryNotes, bookLightAt } from '../chapters/ferdin-kvedjur.js';
import { reachAt, travellerSkin } from '../chapters/ferdin-egill.js';
import { createPhotos, farewellAt } from '../chapters/ferdin-photos.js';
import { stopState, skyPlaceOf, stopOf, ORDER } from '../chapters/ferdin-stops.js';
import { textAt } from '../chapters/ferdin-words.js';
import { FRAMHALD } from '../chapters/ferdin-score.js';
import { SONG } from '../chapters/ferdin-song.js';
import { pitchOf } from '../chapters/hatid-pitches.js';

const vec = (x, y, z) => new T.Vector3(x, y, z);
const picture = [[.2, .8], [.37, .1], [.52, .6], [.75, .3]];
function show(drawing, reduced = false, memories = null) {
  const root = new T.Group();
  const chest = new T.Bone();
  chest.name = 'Chest';
  chest.position.y = .68;
  root.add(chest);
  const scene = new T.Scene();
  const rig = { position: vec(-3, -.65, -3), target: vec(0, .88, 0) };
  const egill = { root, model: root };
  const mosi = { root: new T.Group(), model: new T.Group() };
  const star = { point: vec(4, 9, 4) };
  const guide = createGreetings({ scene }, { egill, mosi, star, reduced, drawing, memories });
  const { geometry } = scene.children[0];
  const frame = (t, veins) => {
    const places = Object.fromEntries(ORDER.map(id => [id, skyPlaceOf(id, t)]));
    const flash = guide.update(t, rig, places, textAt(t, 1.6, { reduced }), 64, 1.6, veins);
    const count = geometry.drawRange.count;
    const positions = geometry.attributes.position.array.slice(0, count * 3);
    const colours = geometry.attributes.aColour.array.slice(0, count * 4);
    assert.ok(positions.every(Number.isFinite) && colours.every(Number.isFinite));
    return { flash, count, positions, colours };
  };
  return { frame, guide, scene };
}

test('each friend gives one light on the wave and all six return on the sustained lyric', () => {
  const { frame, guide, scene } = show([]);
  assert.deepEqual(GIFTS.map(g => g.id), ORDER);
  assert.equal(new Set(GIFTS.map(g => g.colour.join())).size, 6);
  for (const g of GIFTS) {
    assert.ok(stopState(g.start).wave > 0, g.id);
    assert.ok(g.land > g.start && g.land < stopOf(g.id).to);
    assert.ok(frame(g.start + .55).count > 0);
    assert.ok(frame(g.land + .07).flash > .97);
    assert.ok(g.back >= SONG.held.from && g.back < SONG.held.to);
  }
  const peak = SONG.held.to - 1.5;
  assert.ok(frame(peak).count > 6 * 116);
  assert.equal(frame(SONG.held.to).count, 0);
  assert.ok(show([], true).frame(peak).count < frame(peak).count);
  guide.dispose();
  assert.equal(scene.children.length, 0);
});

test('a remembered double blink and three notes return on the leaf without changing the melody or the sky', () => {
  const memories = { blink: true, tune: [0, 2, 1] };
  const base = show(picture);
  const special = show(picture, false, memories);
  const quiet = show(picture, true, memories);
  const still = show(picture, true);
  for (const gift of GIFTS) {
    const ages = gift.id === 'thorsedla' ? [.16, .72] : gift.id === 'kambedla' ? [.15, .68, 1.21] : [];
    for (const age of ages) {
      const t = gift.start + age;
      assert.ok(special.frame(t).count > base.frame(t).count);
      assert.deepEqual(quiet.frame(t), still.frame(t));
    }
    assert.deepEqual(special.frame(gift.back + .22), base.frame(gift.back + .22));
  }
  assert.deepEqual(special.guide.notes, base.guide.notes);
  for (const item of [base, special, quiet, still]) item.guide.dispose();
});

test('the lights land on the assigned vein and take off from it in the final chorus', () => {
  const { frame, guide } = show([]);
  for (const [i, gift] of GIFTS.entries()) {
    const tips = GIFTS.map(() => vec(0,0,0));
    const before = frame(gift.land,tips);
    const reverse = frame(gift.back + .22,tips);
    tips[i].x = -.1;
    assert.notDeepEqual(frame(gift.land,tips).positions, before.positions);
    assert.notDeepEqual(frame(gift.back + .22,tips).positions, reverse.positions);
    tips[i].x = 0;
    tips[(i+1)%6].x = -.1;
    assert.deepEqual(frame(gift.land,tips).positions, before.positions);
  }
  guide.dispose();
});

test('the pulse uses the same beats as hjartað. The hand holds the butterfly into the second photograph', () => {
  const { frame } = show([]);
  assert.ok(frame(145.3).flash > frame(145.4).flash);
  assert.equal(frame(151).flash, 0);
  assert.equal(farewellAt(145), 0);
  assert.ok(farewellAt(157) > 0 && farewellAt(157) < 1);
  assert.equal(farewellAt(159), 1);
  assert.deepEqual(reachAt(157.5), { hand: 1, perch: 1 });
  assert.equal(reachAt(162).hand, 0);
  assert.equal(reachAt(9, true).perch, 0);
  assert.ok(reachAt(9).perch > 0 && reachAt(9).perch < 1);
});

test('one frame holds both meetings and the letter only appears on a saved discovery', async () => {
  for (const letter of [false, true]) {
    const doc = new FakeDocument();
    const photos = createPhotos(doc, { letter, load: async file => {
      if (!letter && file.includes('mosi-kvedja')) throw new Error('offline');
      const el = doc.createElement('img');
      el.src = file;
      return el;
    } });
    photos.update(119);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(!!photos.element.querySelector('.ferdin-bref'), letter);
    photos.update(159);
    await new Promise(resolve => setImmediate(resolve));
    assert.ok(photos.element.querySelector('[data-photo="mosi-1"]'));
    const last = photos.element.querySelector('.ferdin-kvedja');
    if (letter) assert.equal(last.style.opacity, '1');
    else assert.equal(last, null);
    assert.deepEqual(photos.missing(), []);
    photos.dispose();
  }
});

test('the sky retraces saved points in order, at their own pitches, and stays empty without a drawing', () => {
  const original = JSON.stringify(picture);
  const { frame, guide } = show(picture);
  assert.deepEqual(guide.notes.map(n => n.freq), picture.map(pitchOf));
  assert.equal(guide.notes[0].at, DRAW.from);
  assert.equal(guide.notes.at(-1).at, DRAW.traced);
  assert.equal(frame(DRAW.from - 1).count, 0);
  const drawn = frame(DRAW.traced + .1);
  assert.ok(drawn.count > frame(DRAW.from + .2).count);
  assert.deepEqual(frame(DRAW.traced + .1), drawn);
  assert.equal(frame(DRAW.to).count, 0);
  assert.equal(reachAt(195, false, true).perch, 1);
  assert.equal(reachAt(195).perch, 0);
  assert.equal(JSON.stringify(picture), original);
  for (const blank of [null, [], [[NaN, 0], [1, -1]]]) {
    const empty = show(blank);
    assert.equal(empty.frame(195).count, 0);
    assert.equal(empty.guide.notes.length, 0);
  }
  const one = show([[.2, .9]]);
  assert.equal(one.guide.notes.length, 1);
  assert.equal(one.frame(195).count, 23);
  const full = Array.from({ length: 16 }, (_, i) => [i % 2, i % 2]);
  assert.equal(memoryNotes(full).length, 5);
  const many = show(full, true);
  assert.equal(many.frame(195).count, 16 * 23 + 15 * 47);
  assert.deepEqual(many.frame(193), many.frame(196));
});

test('the book glows only between the drawing and Framhald', () => {
  assert.equal(bookLightAt(DRAW.to), 0);
  assert.equal(bookLightAt(202), 1);
  assert.equal(bookLightAt(FRAMHALD.at), 0);
  assert.equal(bookLightAt(FRAMHALD.at + 2), 0);
});

test('Egill keeps his original skin and eye shader when the ride is over', () => {
  const source = new T.MeshStandardMaterial();
  source.onBeforeCompile = shader => { shader.uniforms.uEyes = { value: 1 }; };
  const mesh = new T.SkinnedMesh(new T.BufferGeometry(), source);
  mesh.userData.face = { eyes: [] };
  const skin = travellerSkin({ model: mesh });
  assert.equal(mesh.material, source);
  const shader = { uniforms: {}, vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <emissivemap_fragment>' };
  skin.material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.uEyes.value, 1);
  assert.equal(shader.uniforms.uRide.value, skin.values);
  assert.match(shader.vertexShader, /transformed.y/);
  assert.match(shader.fragmentShader, /totalEmissiveRadiance/);
  mesh.material = skin.material;
  skin.dispose();
  assert.equal(mesh.material, source);
});

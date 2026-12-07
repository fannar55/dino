// Ferðin til baka's photographs (chapters/ferdin-photos.js): 22 captures of the game, each rising on the first beat of a bar at its
// stop, and all of a stop's gone as the next section takes over. Lean: how many, where, and when they are up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SLOTS, PHOTOS, PHOTO, riseAt, photosAt, layoutOf, wanted, createPhotos } from '../chapters/ferdin-photos.js';
import { ORDER, STOPS, stopOf } from '../chapters/ferdin-stops.js';
import { BARS, RIDE_SECONDS } from '../chapters/ferdin-score.js';
import { SONG } from '../chapters/ferdin-song.js';
import fs from 'node:fs';
import { FakeDocument } from './fake-dom.mjs';

test('22 photographs: three a friend, two of the tracks, one big for Mosi, one of everyone', () => {
  const count = id => PHOTOS.filter(photo => photo.stop === id).length;
  assert.equal(PHOTOS.length, 22);
  for (const friend of ORDER) { assert.equal(count(friend), 3); assert.deepEqual(PHOTOS.filter(p => p.stop === friend).map(p => p.side), ['left', 'right', 'left']); }
  assert.deepEqual([count('sporin'), count('mosi'), count('allir')], [2, 1, 1]);
  assert.ok(PHOTOS.filter(p => p.big).every(p => p.side === 'centre'));
  assert.ok(PHOTOS.every(p => p.file === `${p.id}.webp`));
  assert.deepEqual(PHOTO, { rise: 0.8, away: 1.2, tilt: [-4, 3, -2] });
});
test('each rises on the first beat of a bar: two bars apart in the short stops, four in Flugeðla\'s and Kambeðla\'s', () => {
  assert.deepEqual(SLOTS, { gramedla: [2, 4, 6], sloedla: [2, 4, 6], sporin: [0, 2], flugedla: [2, 6, 10], thorsedla: [2, 4, 6], uggedla: [0, 2, 4], kambedla: [2, 6, 10], mosi: [4], allir: [4] });
  for (const photo of PHOTOS) { const stop = stopOf(photo.stop); assert.ok(BARS.includes(riseAt(photo)) && riseAt(photo) >= stop.from && riseAt(photo) < stop.to - 3, photo.id); }
});
test('the pictures the spec ties to words are up on them, and all are gone as the next section takes over', () => {
  const up = (id, t) => photosAt(t).some(photo => photo.id === id && photo.level > 0.9);
  assert.ok(up('sporin-1', 45.0)); // „Sérðu spor í moldinni? Stærri en okkar fætur“ 43.34-45.92
  assert.ok(up('uggedla-1', 100.3)); // the ten prints on „Sérðu spor í moldinni?“ 99.12-100.40
  assert.ok(up('mosi-1', 146.0)); // „hjartað mitt sem lærði loks að syngja“ 143.16-149.82
  for (const stop of STOPS) assert.deepEqual(photosAt(stop.to + 0.01).filter(photo => PHOTOS.find(p => p.id === photo.id).stop === stop.id), []);
  assert.deepEqual(photosAt(SONG.held.from + 0.01), [], 'nothing hangs before the constellations on the held note');
});
test('the sheets: six to eight captures a stop from its own chapter, the tracks from both, everyone\'s the group photograph alone', async () => {
  const { CANDIDATES, checkPicks, wordsFor } = await import('../tools/ferdin-photos.mjs');
  const CHAPTER = { gramedla: ['kafli6'], sloedla: ['kafli5'], flugedla: ['kafli4'], thorsedla: ['kafli3'], uggedla: ['kafli2'], kambedla: ['kafli1'], mosi: ['kafli1'], sporin: ['kafli6', 'kafli2'] };
  for (const [stop, chapters] of Object.entries(CHAPTER)) {
    const list = CANDIDATES[stop];
    assert.ok(list.length >= 6 && list.length <= 8, `${stop}: ${list.length}`);
    assert.deepEqual([...new Set(list.map(c => c.chapter))].sort(), [...chapters].sort(), stop);
    assert.ok(list.every(c => c.id.startsWith(`${stop}-`) && c.what && c.t >= 0), stop);
  }
  assert.equal(new Set(Object.values(CANDIDATES).flat().map(c => c.id)).size, Object.values(CANDIDATES).flat().length);
  assert.deepEqual(CANDIDATES.allir.map(c => c.file), ['allir/hopmynd.png']);
  assert.ok(wordsFor(PHOTOS.find(p => p.id === 'mosi-1')).includes('sem lærði loks að syngja'));
  const picks = Object.fromEntries(PHOTOS.map(p => [p.id, CANDIDATES[p.stop][p.n - 1].id]));
  assert.equal(Object.keys(checkPicks(picks)).length, 22);
  assert.throws(() => checkPicks({ ...picks, 'gramedla-2': picks['gramedla-1'] }), /two slots/);
  assert.throws(() => checkPicks({ ...picks, 'mosi-1': 'gramedla-a' }), /not one of/);
});
test('a photograph is not there before its bar, comes up over rise, and nothing is on screen before the first or after the last', () => {
  const first = PHOTOS[0];
  const at = riseAt(first);
  assert.deepEqual(photosAt(at - 0.01), []);
  const half = photosAt(at + PHOTO.rise / 2).find(p => p.id === first.id);
  assert.ok(half && half.level > 0 && half.level < 1 && half.u > 0 && half.u < 1);
  assert.equal(photosAt(at + PHOTO.rise + 0.01).find(p => p.id === first.id).level, 1);
  assert.deepEqual(photosAt(0), []);
  assert.deepEqual(photosAt(stopOf('endir').from + 1), []);
});

// The photographs on the screen (createPhotos): the owner's 22 files, loaded only for the stop now and the next, a missing one a gap.
const fakeDoc = () => new FakeDocument();
const tick = () => new Promise(resolve => setImmediate(resolve));
// A WebP's size from its header: lossy (VP8), lossless (VP8L) or extended (VP8X).
function webpSize(url) {
  const b = fs.readFileSync(url);
  assert.equal(b.toString('ascii', 0, 4) + b.toString('ascii', 8, 12), 'RIFFWEBP');
  const kind = b.toString('ascii', 12, 16);
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (kind === 'VP8L') { const bits = b.readUInt32LE(21); return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1]; }
  if (kind === 'VP8X') return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  throw new Error(`not a WebP I know: ${kind}`);
}
test('every photograph the map names is there: 22 files, each 800x600', () => {
  for (const photo of PHOTOS) assert.deepEqual(webpSize(new URL(`../assets/ferdin/${photo.file}`, import.meta.url)), [800, 600], photo.id);
});
test('never more in memory than two stops need, from the first second to the last', async () => {
  const photos = createPhotos(fakeDoc(), { base: '', aspect: 1.6, load: async () => ({}) });
  for (let t = 0; t < RIDE_SECONDS; t += 0.5) {
    photos.update(t); await tick();
    assert.ok(photos.loaded().length <= 6, `${t} s`);
    assert.ok(photos.loaded().every(id => wanted(t).includes(id)), `${t} s`);
  }
});
test('a file that is missing leaves a gap and nothing else: no frame, no throw, the others rise', async () => { // Review Focus 3
  const photos = createPhotos(fakeDoc(), { base: '', aspect: 1.6, load: async url => { if (url.includes('sloedla-2')) throw new Error('404'); return {}; } });
  let third = false; // Slóeðla's stop ends at its bar line (42.88 s), and her photographs go with it: the third is looked for while it is up
  for (let t = 25; t < 45; t += 1 / 30) {
    photos.update(t); await tick();
    assert.equal(photos.element.querySelector('[data-photo="sloedla-2"]'), null, `${t} s`);
    if (photos.element.querySelector('[data-photo="sloedla-3"]') && photosAt(t).some(p => p.id === 'sloedla-3' && p.level === 1)) third = true;
  }
  assert.deepEqual(photos.missing(), ['sloedla-2']);
  assert.ok(third, 'sloedla-3 rose and stood');
});
test('a seek into a stop has that stop\'s photographs at once', async () => { // update(70) on a new one: loaded() holds flugedla-1..3 after one tick
  const photos = createPhotos(fakeDoc(), { base: '', aspect: 1.6, load: async () => ({}) });
  photos.update(70); await tick();
  for (const id of ['flugedla-1', 'flugedla-2', 'flugedla-3']) assert.ok(photos.loaded().includes(id), id);
  assert.ok(photos.element.querySelector('[data-photo="flugedla-2"]'));
});
test('wide and upright: the line, the name and every photograph are inside the frame and none meets another\'s place or Egill\'s', () => { // Review Focus 4
  for (const aspect of [1.6, 0.625]) {
    const map = layoutOf(aspect);
    const apart = (a, b) => a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1];
    for (const r of [map.line, map.name, ...map.photo, map.centre, map.egill]) assert.ok(r[0] >= 0.02 && r[1] >= 0.02 && r[0] + r[2] <= 0.98 && r[1] + r[3] <= 0.98);
    for (const r of [map.name, ...map.photo, map.centre, map.egill]) assert.ok(apart(map.line, r), `the line at ${aspect}`);
    for (const r of [...map.photo, map.centre]) assert.ok(apart(map.name, r), `the name at ${aspect}`);
    for (const r of map.photo.slice(0, 2)) assert.ok(apart(map.egill, r), `Egill at ${aspect}`);
    assert.ok(Math.abs(map.photo[0][2] * aspect / map.photo[0][3] - 4 / 3) < 0.02);
  }
});

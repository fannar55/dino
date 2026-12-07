// Ferðin til baka's photographs (chapters/ferdin-photos.js): 22 captures of the game, each rising on the first beat of a bar at its
// stop, and all of a stop's gone as the next section takes over. Lean: how many, where, and when they are up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SLOTS, PHOTOS, PHOTO, riseAt, photosAt } from '../chapters/ferdin-photos.js';
import { ORDER, STOPS, stopOf } from '../chapters/ferdin-stops.js';
import { BARS } from '../chapters/ferdin-score.js';
import { SONG } from '../chapters/ferdin-song.js';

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

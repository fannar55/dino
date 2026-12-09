import test from 'node:test';
import assert from 'node:assert/strict';
import * as chart from '../engine/sloedla/chart.js';
import { DJ_LINES, endLineOf } from '../engine/sloedla/dj.js';
import { isNewBest } from '../engine/sloedla/star-motion.js';

// The playtest of 2026-12-09: a child who taps all three buttons fast all the time plays every note (58 of 58), and the end card
// said "Fullt hús!" and "Nýtt met!" under five dark stars: the stray taps had cost every star (chart.js shareOf), but the praise
// counted only the notes played. The rules here, as pure functions: an honest full play, a masher's play, an honest partial play.

const { createScore, count, fullHouse, perfectGame, pointsOf, starsFor } = chart;
const mashed = score => Boolean(chart.mashed?.(score)); // (before the fix the rule did not exist: no round was)

/** A round of `total` notes: `grades` played in turn (null: missed), `straysEach` stray taps before each note, `double` in Stjörnukraftur. */
function play(total, grades, { straysEach = 0, strays = 0, double = () => false } = {}) {
  const score = createScore(total);
  for (let i = 0; i < strays; i++) count(score, { kind: 'stray' });
  grades.forEach((grade, i) => {
    for (let k = 0; k < straysEach; k++) count(score, { kind: 'stray' });
    if (grade) count(score, { kind: 'hit', offset: 0, grade, great: grade === 'perfect' || grade === 'great', double: double(i) });
    else count(score, { kind: 'miss' });
  });
  return score;
}
/** What the end card says of a round (game.js): the stars, its word, and whether "Nýtt met!" stands under it. */
function card(score, before = { stars: 0, points: 0 }) {
  const stars = starsFor(score);
  const line = endLineOf({ stars, misses: score.misses, full: fullHouse(score), perfect: perfectGame(score) });
  return { stars, word: DJ_LINES[line][0], points: pointsOf(score), newBest: !mashed(score) && isNewBest({ stars, points: pointsOf(score) }, before) };
}
const GRADES = [...Array(20).fill('perfect'), ...Array(15).fill('great'), ...Array(15).fill('fine'), ...Array(8).fill('ok')]; // 58 notes, 35 right on
const BASE = 20 * 100 + 15 * 80 + 15 * 60 + 8 * 40; // 4420

test('an honest full play keeps "Fullt hús!", its stars, its points and its record, as before', () => {
  const clean = play(58, GRADES);
  assert.deepEqual(card(clean), { stars: 4, word: 'Fullt hús!', points: BASE, newBest: true });
  assert.equal(fullHouse(clean), true);
  assert.equal(mashed(clean), false);
  // a few stray taps (the owner's round of 2026-10-31: 95 of 95 with a stray is a full house), and the spare quarter of the notes
  const aFew = play(58, GRADES, { strays: 3 });
  assert.deepEqual(card(aFew), { stars: 4, word: 'Fullt hús!', points: BASE, newBest: true });
  const spare = play(58, GRADES, { strays: 15 });
  assert.deepEqual(card(spare), { stars: 4, word: 'Fullt hús!', points: BASE, newBest: true }, 'a quarter of the notes in strays costs nothing');
  // past the spare ones the strays cost stars, as before; while a star is left the full house stands
  const many = play(58, GRADES, { strays: 60 });
  assert.equal(starsFor(many), 2);
  assert.deepEqual(card(many), { stars: 2, word: 'Fullt hús!', points: BASE, newBest: true });
  assert.equal(mashed(many), false);
});

test('a masher who plays every note but taps away every star is not told "Fullt hús!" nor "Nýtt met!"', () => {
  // the tester's round: 58 of 58, 339 stray taps, the longest run 1, a number of points that never went down
  const masher = play(58, GRADES, { straysEach: 6, double: i => i % 30 === 0 });
  assert.equal(masher.hits, 58);
  assert.equal(masher.strays, 348);
  assert.equal(masher.best, 1);
  assert.equal(starsFor(masher), 0, 'the strays cost every star, as before');
  assert.equal(pointsOf(masher), BASE + 100 + 80, 'the number shown does not go down, as before');
  assert.equal(fullHouse(masher), false, 'no full house for a round the strays took every star from');
  assert.equal(mashed(masher), true, 'no stars, and but for the stray taps there would have been some');
  assert.deepEqual(card(masher), { stars: 0, word: 'Spilum aftur saman!', points: BASE + 180, newBest: false }, 'the word of any round with no stars; no record');
  assert.equal(card(masher, { stars: 3, points: 3000 }).newBest, false, 'nor a record over an honest round\'s fewer points');
  // tapping wildly and missing notes too: no stars for the strays, so no record either
  const wild = play(58, [...Array(20).fill('great'), ...Array(38).fill(null)], { straysEach: 4 });
  assert.equal(starsFor({ ...wild, strays: 0 }), 1, 'the notes played alone were worth a star');
  assert.deepEqual(card(wild), { stars: 0, word: 'Spilum aftur saman!', points: 1600, newBest: false });
});

test('an honest partial play is judged as before', () => {
  const half = play(58, [...Array(30).fill('perfect'), ...Array(28).fill(null)], { strays: 4 });
  assert.equal(fullHouse(half), false, '30 of 58');
  assert.equal(mashed(half), false);
  assert.deepEqual(card(half), { stars: 2, word: 'Vel gert!', points: 3000, newBest: true });
  assert.equal(card(half, { stars: 2, points: 3200 }).newBest, false, 'not past the record it had');
  // a first try with few notes and no stars: none were lost to strays, so its points are a record, as before
  const few = play(58, [...Array(5).fill('fine'), ...Array(53).fill(null)], { strays: 2 });
  assert.equal(mashed(few), false);
  assert.deepEqual(card(few), { stars: 0, word: 'Spilum aftur saman!', points: 300, newBest: true });
  // one or two missed near the top is still "Næstum fullt hús!"
  const almost = play(58, [...Array(56).fill('perfect'), null, null]);
  assert.deepEqual(card(almost), { stars: 5, word: 'Næstum fullt hús!', points: 5600, newBest: true });
});

// Ferðin til baka's stops (chapters/ferdin-stops.js): the journey backwards, one stop to a section of the owner's song, each from the
// bar line before its section's first sung word to the next one's. Lean: their order, their names and that they meet end to end.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STOPS, ORDER, stopOf, stopAt } from '../chapters/ferdin-stops.js';
import { BARS } from '../chapters/ferdin-score.js';
import { FRIENDS } from '../engine/scene/journal-data.js';

const FIRST = { gramedla: 14.44, sloedla: 28.66, sporin: 43.34, flugedla: 57.04, thorsedla: 84.74, uggedla: 99.12, kambedla: 113.40, mosi: 137.30, allir: 164.18, endir: 190.90 };
test('the stops are the journey backwards, end to end, each from the bar line before its section\'s first word', () => {
  assert.deepEqual(STOPS.map(stop => stop.id), ['upphaf', 'gramedla', 'sloedla', 'sporin', 'flugedla', 'thorsedla', 'uggedla', 'kambedla', 'mosi', 'allir', 'endir']);
  assert.deepEqual(ORDER, FRIENDS.map(f => f.key).reverse());
  STOPS.reduce((at, stop) => { assert.equal(stop.from, at, stop.id); return stop.to; }, 0);
  for (const [id, word] of Object.entries(FIRST)) {
    const { from } = stopOf(id);
    assert.ok(BARS.includes(from) && from <= word + 0.25 && word - from < 2.0, id);
  }
  for (const id of ['gramedla', 'sloedla', 'uggedla']) assert.ok(stopOf(id).to - stopOf(id).from > 12 && stopOf(id).to - stopOf(id).from < 16.5, id); // spec §3: 14 s
  assert.ok(stopOf('flugedla').to - stopOf('flugedla').from > 24 && stopOf('mosi').to - stopOf('mosi').from > 25);
});
test('six names and Mosi\'s, a word each (Task 7: the owner\'s "Já, nafnið birtist"); the tracks, all together, the start and the end have none', () => {
  assert.deepEqual(STOPS.filter(stop => stop.name).map(stop => stop.name), ['Grameðla', 'Slóeðla', 'Flugeðla', 'Þórseðla', 'Uggeðla', 'Kambeðla', 'Mosi']);
});
test('stopAt names the stop a second is in and how many bars into it', () => {
  const at = stopAt(stopOf('flugedla').from + 0.001);
  assert.equal(at.stop.id, 'flugedla');
  assert.equal(at.index, 4);
  assert.ok(at.bar >= 0 && at.bar < 0.01 && at.bars === 15);
  assert.equal(stopAt(0).stop.id, 'upphaf');
  assert.equal(stopAt(STOPS.at(-1).to + 5).stop.id, 'endir');
});

// ---------------------------------------------------------------------------------------------
// Task 6: each friend's bow (ferdin-stops.js BOWS, stopState's bow) and what it does as a pure function of the stop's bar
// (ferdin-bows.js bowOf). The played ride's bows, as drawn, are ferdin.test.mjs's.
import { BOWS, PARTS, stopState } from '../chapters/ferdin-stops.js';
import { bowOf, egillAt } from '../chapters/ferdin-bows.js';
import { barAt, secondsAtBar } from '../chapters/ferdin-score.js';
import { SONG } from '../chapters/ferdin-song.js';

const barOf = (friend, bar) => secondsAtBar(barAt(stopOf(friend).from) + bar);
const barsOf = friend => barAt(stopOf(friend).to) - barAt(stopOf(friend).from);

test('each of the six bows lies in her own stop, after her name has come and before Egill waves, and stopState\'s bow rises from 0 to 1 once through it', () => {
  assert.deepEqual(Object.keys(BOWS), ORDER);
  for (const friend of ORDER) {
    const [from, to] = BOWS[friend].bars;
    const bars = barsOf(friend);
    assert.ok(from >= PARTS.alive[0] && from < to && to <= bars + PARTS.wave[0], `${friend}: ${from} to ${to} of ${bars} bars`);
    let last = 0;
    for (let bar = 0; bar < bars; bar += 1 / 16) {
      const { friend: who, bow } = stopState(barOf(friend, bar) + 1e-6);
      assert.equal(who, friend);
      if (bar < from) assert.equal(bow, 0, `${friend} bar ${bar}`);
      if (bar >= to) assert.ok(bow === 1, `${friend} bar ${bar}: ${bow}`);
      assert.ok(bow >= last - 1e-12, `${friend}: the bow goes back at bar ${bar}`);
      last = bow;
    }
  }
  for (const id of ['upphaf', 'sporin', 'mosi', 'allir', 'endir']) assert.equal(stopState((stopOf(id).from + stopOf(id).to) / 2).bow, 0, id);
});

test('bowOf is a pure function of the stop\'s bar: the same u gives the same pose, things and clips', () => {
  for (const friend of ORDER) for (const u of [0, 0.13, 0.5, 0.77, 1]) assert.deepEqual(JSON.stringify(bowOf(friend, u)), JSON.stringify(bowOf(friend, u)), `${friend} ${u}`);
});

test('Þórseðla\'s head is all the way down as "lyftir haus" begins and comes up through it: her lowerHead clip held at its end, then her liftUp from SONG.liftHead', () => {
  const at = t => bowOf('thorsedla', (barAt(t) - barAt(stopOf('thorsedla').from) - BOWS.thorsedla.bars[0]) / (BOWS.thorsedla.bars[1] - BOWS.thorsedla.bars[0]));
  const clip = (t, name) => at(t).clips.find(c => c.name === name);
  assert.ok(clip(SONG.liftHead - 0.1, 'lowerHead')?.weight > 0.99 && clip(SONG.liftHead - 0.1, 'lowerHead').time >= 4.49, 'down by 88.70');
  assert.ok(clip(88.0, 'lowerHead').time >= 4.4, 'down by 88.0');
  assert.ok(clip(86.0, 'lowerHead').time < 2.5, 'still coming down at 86.0');
  assert.ok(clip(SONG.liftHead + 0.05, 'liftUp')?.weight > 0.99 && clip(SONG.liftHead + 0.05, 'liftUp').time < 0.2, 'liftUp from "lyftir haus"');
  assert.ok(clip(91.88, 'liftUp').time >= 4.5, 'well up by its end (91.88 s)');
});

test('Flugeðla\'s lap is one round: she leaves her place and comes back to it, and her drawing turns once round with her', () => {
  const start = bowOf('flugedla', 0).lap, end = bowOf('flugedla', 1).lap;
  assert.ok(start.g === 0 && end.g === 1 && Math.abs(bowOf('flugedla', 1).sky.turn + 360) < 1e-9 && bowOf('flugedla', 0).sky.turn === 0);
  const mid = bowOf('flugedla', 0.5);
  assert.ok(mid.lap.g > 0.3 && mid.lap.g < 0.7 && mid.clips.some(c => c.name === 'fly' && c.weight > 0.9), 'flying half way round');
  // (fix round 1) only ever flying: her fly clip whole (her beat and her hover, both her fly clip), never her idle, at every point of
  // her bow, before her lap and after it too; off her lap her wings never higher than in her traced frame (fly 0.6 to 1.04 s)
  for (let u = 0; u <= 1; u += 0.01) {
    const { clips, lap } = bowOf('flugedla', u);
    assert.ok(clips.every(c => c.name === 'fly' || c.name === 'flyHover') && Math.abs(clips.reduce((s, c) => s + c.weight, 0) - 1) < 1e-9, `flying at u ${u.toFixed(2)}`);
    const hover = clips.find(c => c.name === 'flyHover');
    assert.ok(hover.time >= 0.6 - 1e-9 && hover.time <= 1.04 + 1e-9, `hovering low at u ${u.toFixed(2)} (${hover.time.toFixed(2)})`);
    if (lap.k === 0) assert.equal(hover.weight, 1);
  }
});

test('Kambeðla\'s plates light from her head back, a row a beat, all lit and held to the end of her bow', () => {
  const beat = 60 / SONG.bpm;
  const [from, to] = BOWS.kambedla.bars;
  const firsts = [];
  for (let s = barOf('kambedla', from); s < barOf('kambedla', to); s += 1 / 120) {
    const rows = bowOf('kambedla', (barAt(s) - barAt(stopOf('kambedla').from) - from) / (to - from)).rows;
    rows.forEach((level, r) => { if (firsts[r] === undefined && level > 0.5) firsts[r] = s; });
  }
  assert.ok(firsts.length >= 6, `${firsts.length} rows`);
  for (let r = 1; r < firsts.length; r++) assert.ok(Math.abs(firsts[r] - firsts[r - 1] - beat) < 0.05, `row ${r} ${(firsts[r] - firsts[r - 1]).toFixed(3)} s after row ${r - 1}`);
  assert.ok(bowOf('kambedla', 1).rows.every(level => level > 0.9), 'all lit at the end of her bow');
});

test('Egill turns to her over the bar before he waves, waves through PARTS.wave with his wave clip, and is turned back before she is stars again', () => {
  for (const friend of ORDER) {
    const bars = barsOf(friend);
    const waving = egillAt(barOf(friend, bars + PARTS.wave[0] + 0.5));
    assert.ok(waving.turn === 1 && waving.wave.weight > 0.99 && ['wave', 'waveLeft'].includes(waving.wave.name), `${friend}: ${JSON.stringify(waving)}`);
    assert.equal(egillAt(barOf(friend, bars + PARTS.leave[0])).turn, 0, `${friend}: turned back`);
    assert.equal(egillAt(barOf(friend, BOWS[friend].bars[1] - 0.5)).turn, 0, `${friend}: not turned in her bow`);
  }
  assert.equal(egillAt(150).turn, 0);
});

// ---------------------------------------------------------------------------------------------
// Task 7: Mosi's stop (the owner's "Já, nafnið birtist": his name as the friends' are), his "Hendur upp!" and Egill's wave down;
// the tracks' look down; all six dancing as lines. As drawn and played: ferdin.test.mjs.
import { MOSI } from '../chapters/ferdin-stops.js';
import { mosiAt, danceAt } from '../chapters/ferdin-bows.js';

test('Mosi\'s stop has his name, in his own green, from its third bar to the bar before its end; the tracks still have none', () => {
  assert.deepEqual(MOSI, { name: 'Mosi', colour: '#5fae5a', bars: [3, -1] });
  assert.equal(stopOf('mosi').name, 'Mosi');
  const bars = barsOf('mosi');
  assert.equal(stopState(barOf('mosi', 2.9)).name, 0);
  assert.equal(stopState(barOf('mosi', 3.5)).name, 1);
  assert.equal(stopState(barOf('mosi', bars - 1.5)).name, 1);
  assert.equal(stopState(barOf('mosi', bars - 0.5)).name, 0);
  assert.equal(stopState(barOf('mosi', 6)).stop, 'mosi');
  for (let t = stopOf('sporin').from; t < stopOf('sporin').to; t += 0.1) assert.equal(stopState(t).name, 0);
});

test('Mosi does "Hendur upp!" from his stop\'s second bar to its last, and Egill waves down to him from its sixth', () => {
  const bars = barsOf('mosi');
  assert.equal(mosiAt(barOf('mosi', 1.5)).up, 0);
  assert.ok(mosiAt(barOf('mosi', 3)).up === 1 && mosiAt(barOf('mosi', bars - 1.5)).up === 1);
  assert.equal(mosiAt(barOf('mosi', bars + 0.5)).up, 0);
  const waving = egillAt(barOf('mosi', 6.5));
  assert.ok(waving.wave.weight > 0.99 && ['wave', 'waveLeft'].includes(waving.wave.name), JSON.stringify(waving));
  assert.equal(egillAt(barOf('mosi', 5.8)).wave.weight, 0);
  assert.equal(egillAt(barOf('mosi', 6.5)).turn, 0, 'he waves down where he floats, not turned');
});

test('with all six, each drawing hops on every second beat and twists each bar, still through the held note', () => {
  const beat = 60 / SONG.bpm;
  const t0 = barOf('allir', 2);
  const rises = [];
  for (let t = t0; t < t0 + 4 * beat; t += beat / 8) rises.push(danceAt('gramedla', t).rise);
  assert.ok(Math.max(...rises) >= 1 && Math.min(...rises) === 0);
  for (const friend of ORDER) {
    assert.deepEqual(danceAt(friend, SONG.held.from + 1), { rise: 0, turn: 0 }, `${friend} still in the held note`);
    assert.deepEqual(danceAt(friend, barOf('mosi', 4)), { rise: 0, turn: 0 }, `${friend} not dancing before all six`);
  }
});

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
test('six names, a word each; the tracks, Mosi, all together, the start and the end have none', () => {
  assert.deepEqual(STOPS.filter(stop => stop.name).map(stop => stop.name), ['Grameðla', 'Slóeðla', 'Flugeðla', 'Þórseðla', 'Uggeðla', 'Kambeðla']);
});
test('stopAt names the stop a second is in and how many bars into it', () => {
  const at = stopAt(stopOf('flugedla').from + 0.001);
  assert.equal(at.stop.id, 'flugedla');
  assert.equal(at.index, 4);
  assert.ok(at.bar >= 0 && at.bar < 0.01 && at.bars === 15);
  assert.equal(stopAt(0).stop.id, 'upphaf');
  assert.equal(stopAt(STOPS.at(-1).to + 5).stop.id, 'endir');
});

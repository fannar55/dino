// Ferðin til baka's song (chapters/ferdin-song.js, written by tools/ferdin-song.mjs from assets/audio/ferdin/song.json): the owner's
// own song "Risaeðlu-skógur" as it is, its beat map measured bar by bar, and the clock every picture of the ride reads it through
// (chapters/ferdin-score.js). Lean: the bars and sections the ride is cut to, and how loud the child hears it.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { SONG } from '../chapters/ferdin-song.js';
import { SECONDS, BARS, barAt, secondsAtBar, barBefore, sectionOf } from '../chapters/ferdin-score.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const near = (a, b, within = 1e-6) => Math.abs(a - b) < within;

const FIRST = { verse1a: 14.44, verse1b: 28.66, pre1: 43.34, chorus1: 57.04, verse2: 84.74, pre2: 99.12, chorus2: 113.40, bridge: 137.30, chorus3: 164.18, outro: 190.90 };
test('the beat map is of the file the game plays: 205.84 s, its md5, about 4.6 MB', () => {
  const file = fs.readFileSync(new URL('../assets/audio/ferdin/risaedlu-skogur.mp3', import.meta.url));
  assert.equal(crypto.createHash('md5').update(file).digest('hex'), SONG.md5);
  assert.ok(file.length > 4.4e6 && file.length < 4.8e6);
  assert.ok(Math.abs(SONG.seconds - 205.84) < 0.05);
});
test('a bar line for every bar, measured one by one: rising, each within a tenth of 1.779 s, to the end of the song', () => {
  assert.ok(BARS[0] < 2.5 && SECONDS - BARS.at(-1) < 2.0 && BARS.length >= 110 && BARS.length <= 120);
  BARS.slice(1).forEach((at, i) => assert.ok(at - BARS[i] > 1.60 && at - BARS[i] < 1.96, `bar ${i}`));
  assert.ok(SONG.about.fit.medianMs <= 25, 'the lines sit on the onsets');
  assert.notEqual(new Set(BARS.slice(1).map((at, i) => (at - BARS[i]).toFixed(3))).size, 1, 'not one even grid');
});
test('eleven sections in the spec\'s order, each with the bar line before its first sung word', () => {
  assert.deepEqual(SONG.sections.map(part => part.id), ['intro', ...Object.keys(FIRST)]);
  for (const [id, word] of Object.entries(FIRST)) {
    const part = sectionOf(id);
    assert.ok(Math.abs(part.from - word) < 0.01);
    assert.ok(BARS[part.bar] <= word + 0.25 && word - BARS[part.bar] < 2.0, id);
  }
});
test('barAt and secondsAtBar are each other\'s inverse on every bar line and between', () => {
  BARS.forEach((at, i) => {
    assert.ok(near(barAt(at), i), `barAt bar ${i}`);
    assert.ok(near(secondsAtBar(i), at), `secondsAtBar bar ${i}`);
    assert.equal(barBefore(at + 0.001), i);
  });
  for (let bar = 0; bar < BARS.length + 3; bar += 0.37) assert.ok(near(barAt(secondsAtBar(bar)), bar), `bar ${bar}`);
  for (let at = 0; at < SECONDS + 4; at += 0.53) assert.ok(near(secondsAtBar(barAt(at)), at), `${at} s`);
  // past the last line the bars run on at the last bar's length
  const last = BARS.at(-1) - BARS.at(-2);
  assert.ok(near(secondsAtBar(BARS.length) - BARS.at(-1), last));
});
test('the level makes it as loud as the festival\'s song: -15.6 LUFS measured, so about 0.955', () => {
  assert.ok(Math.abs(SONG.loudness.lufs + 15.6) < 0.3);
  assert.ok(Math.abs(20 * Math.log10(SONG.level) - (-16.0 - SONG.loudness.lufs)) < 0.05);
});
test('the last note is in the outro, and the module is the file', () => {
  assert.ok(SONG.lastNote > 190.90 && SONG.lastNote < 205.84);
  const json = JSON.parse(fs.readFileSync(path.join(ROOT, 'remake/assets/audio/ferdin/song.json'), 'utf8'));
  assert.deepEqual(SONG, json);
  execFileSync(process.execPath, [path.join(ROOT, 'remake/tools/ferdin-song.mjs'), '--check'], { stdio: 'pipe' }); // throws unless it exits 0
});

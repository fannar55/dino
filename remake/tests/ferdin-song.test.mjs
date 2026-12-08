// Ferðin til baka's song (chapters/ferdin-song.js, written by tools/ferdin-song.mjs from assets/audio/ferdin/song.json): the owner's
// own song "Risaeðlu-skógur" as it is, its beat map measured bar by bar, and the clock every picture of the ride reads it through
// (chapters/ferdin-score.js). Lean: the bars and sections the ride is cut to, how loud the child hears it, and a second for every
// sung word.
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

// The song's words (`lyrics`, written by tools/ferdin-song.mjs --words): every sung word of the whole song with its second, as the
// screen shows it. How the words stand on the screen is chapters/ferdin-words.js's (ferdin-words.test.mjs).
const STARTS = [57.0, 64.1, 74.7, 113.4, 119.8, 130.0, 164.2, 170.5, 180.6]; // spec §6
const SECTIONS = ['verse1a', 'verse1b', 'pre1', 'chorus1', 'verse2', 'pre2', 'chorus2', 'bridge', 'chorus3'];
test('every sung word of the whole song has its second: 56 lines, 284 words, rising, each line inside its own section', () => {
  const { lyrics } = SONG;
  assert.equal(lyrics.length, 56);
  assert.equal(lyrics.reduce((sum, line) => sum + line.words.length, 0), 284);
  assert.deepEqual([...new Set(lyrics.map(line => line.section))], SECTIONS);
  assert.deepEqual(SECTIONS.map(id => lyrics.filter(line => line.section === id).length), [4, 4, 4, 8, 8, 4, 8, 8, 8]);
  assert.equal(new Set(lyrics.map(line => line.id)).size, 56);
  let before = 0;
  for (const line of lyrics) {
    assert.ok(line.words.length >= 4 && line.words.length === line.at.length, line.id);
    assert.ok(line.at.every(at => Number.isFinite(at)) && Number.isFinite(line.end), `${line.id}: a second for every word`);
    assert.ok(line.at[0] >= before - 0.05, `${line.id} after the line before`);
    assert.ok(line.at.every((at, i) => i === 0 || at > line.at[i - 1]), `${line.id}: its words in order, no two at once`);
    assert.ok(line.end > line.at.at(-1) && line.end - line.at[0] < 12, `${line.id}: its end`);
    const part = sectionOf(line.section);
    assert.ok(line.at[0] >= part.from - 0.01 && line.end <= part.to + 0.01, `${line.id} in ${line.section}`);
    before = line.end;
  }
  // each section's first word is the second the ride is cut to
  for (const [id, word] of Object.entries(FIRST)) if (id !== 'outro') assert.ok(Math.abs(lyrics.find(line => line.section === id).at[0] - word) < 0.01, id);
});
test('the words are the screen\'s spelling: Egill, og, Einn skuggarisi; the three names the song sings them by are nowhere', () => {
  const said = SONG.lyrics.map(line => line.words.join(' '));
  assert.equal(said[0], 'Egill fer inn í skóg');
  assert.equal(said[3], 'og hjartað slær svo vandræðalega');
  assert.equal(said[22], 'Einn skuggarisi lyftir haus');
  assert.equal(said[24], 'Þú hvíslar: „Ekki hlaupa burt“');
  const all = said.join('\n');
  assert.ok(!/ey-yitl|skugga-risa/i.test(all) && !SONG.lyrics.some(line => line.words.some(word => /^où\W*$/i.test(word))));
  assert.ok(!/[”"]/.test(all), 'Icelandic quotation marks');
  assert.equal(said.filter(line => line === 'Egill fer í gegnum skóginn').length, 9);
  assert.equal(said.filter(line => line === 'í gegnum skóginn fullan af risaeðlum').length, 6);
});
test('the chorus line is sung nine times, three a chorus, each within 0.35 s of the spec\'s second; `line` is those nine lines of the lyric', () => {
  const sung = SONG.lyrics.filter(line => line.words.join(' ') === 'Egill fer í gegnum skóginn');
  assert.deepEqual(sung.map(line => line.section), ['chorus1', 'chorus1', 'chorus1', 'chorus2', 'chorus2', 'chorus2', 'chorus3', 'chorus3', 'chorus3']);
  sung.forEach((line, n) => {
    assert.ok(Math.abs(line.at[0] - STARTS[n]) <= 0.35, `line ${n + 1}`);
    assert.ok(line.at[0] >= sectionOf(line.section).from - 0.01 && line.end <= sectionOf(line.section).to);
  });
  assert.deepEqual(SONG.line.sung, sung.map(line => line.at));
  assert.deepEqual(SONG.line.ends, sung.map(line => line.end));
});

// (Task 8) The seventh star's two last tones (tools/hatid-lag/render.mjs --stef writes them, tools/ferdin-song.mjs --seventh carries
// them here): the ride's very last sound, after the song has gone silent.
test('SONG.seventh is the festival\'s seventh star\'s last two tones: its file there, its length the recipe\'s, and the ride ends on it', async () => {
  const { SONG: HATID } = await import('../chapters/hatid-song.js');
  const { TONES, RIDE_SECONDS, FRAMHALD } = await import('../chapters/ferdin-score.js');
  assert.deepEqual(Object.keys(SONG.seventh), ['src', 'notes', 'seconds']);
  assert.equal(SONG.seventh.src, 'seventh-two.mp3');
  assert.deepEqual(SONG.seventh.notes, HATID.seventh.notes.slice(-2));
  assert.deepEqual(SONG.seventh.notes, [1046.5, 1661.22]);
  const file = path.join(ROOT, 'remake/assets/audio/ferdin', SONG.seventh.src);
  assert.ok(fs.existsSync(file) && fs.statSync(file).size > 20e3 && fs.statSync(file).size < 200e3, 'its file, small');
  assert.ok(SONG.seventh.seconds > 3 && SONG.seventh.seconds < 6, `${SONG.seventh.seconds} s`);
  assert.ok(TONES.at >= SECONDS && TONES.at >= FRAMHALD.at + FRAMHALD.seconds, 'after the song and the word');
  assert.equal(RIDE_SECONDS, TONES.at + SONG.seventh.seconds);
});

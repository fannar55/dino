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
import { LINE, CHORUSES, lineAt, createLine } from '../chapters/ferdin-words.js';
import { FakeDocument } from './fake-dom.mjs';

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

// The chorus line "Egill fer í gegnum skóginn" (chapters/ferdin-words.js): shown in the three choruses, each word lit as it is sung.
// The fake page's text is its words' text, as the browser's textContent is.
const fakeDoc = () => {
  const doc = new FakeDocument();
  const make = doc.createElement.bind(doc);
  doc.createElement = tag => {
    const element = make(tag);
    let own = '';
    Object.defineProperty(element, 'textContent', {
      get: () => own + element.children.map(child => child.textContent).join(''),
      set: value => { own = String(value ?? ''); },
    });
    return element;
  };
  return doc;
};
const STARTS = [57.0, 64.1, 74.7, 113.4, 119.8, 130.0, 164.2, 170.5, 180.6]; // spec §6
test('the screen says Egill: the line is five words, and Ey-yitl is nowhere', () => {
  assert.deepEqual(LINE, ['Egill', 'fer', 'í', 'gegnum', 'skóginn']);
  assert.equal(createLine(fakeDoc()).element.textContent.replace(/\s+/g, ' ').trim(), 'Egill fer í gegnum skóginn');
});
test('the line is sung nine times, three a chorus, each within 0.35 s of the spec\'s second', () => {
  assert.equal(SONG.line.sung.length, 9);
  SONG.line.sung.forEach((words, n) => {
    assert.equal(words.length, 5);
    assert.ok(Math.abs(words[0] - STARTS[n]) <= 0.35, `line ${n + 1}`);
    assert.ok(words.every((at, i) => i === 0 || at >= words[i - 1]) && SONG.line.ends[n] > words[4]);
    assert.ok(CHORUSES.some(id => words[0] >= sectionOf(id).from - 0.01 && SONG.line.ends[n] <= sectionOf(id).to));
  });
});
test('it shows only in the three choruses', () => {
  for (const t of [0, 10, 30, 50, 90, 105, 150, 195, 205]) assert.equal(lineAt(t).level, 0, `${t} s`);
  for (const t of [60, 80, 116, 135, 167, 186]) assert.equal(lineAt(t).level, 1, `${t} s`);
});
test('it lights nine times, a word at a time as it is sung, and stands dim between and through the held note', () => {
  let rises = 0, was = 0;
  for (let t = 0; t < SECONDS; t += 1 / 30) { const now = lineAt(t).lit[0]; if (now && !was) rises++; was = now; }
  assert.equal(rises, 9);
  SONG.line.sung.forEach((words, n) => words.forEach((at, i) => {
    assert.equal(lineAt(at + 0.03).lit[i], 1);
    if (i > 0 && at - words[i - 1] > 0.1) assert.equal(lineAt(words[i - 1] + 0.03).lit[i], 0, 'not before its turn');
  }));
  for (const t of [62, 72, 127, 178, 184, 188.9]) assert.deepEqual(lineAt(t).lit, [0, 0, 0, 0, 0], `${t} s`);
});
test('the line is set only through opacity and transform: lit words full, the rest dim, all at the chorus\'s level', () => {
  const line = createLine(fakeDoc());
  const words = line.element.children.filter(child => child.tagName === 'SPAN');
  assert.ok(line.element.classList.contains('ferdin-lina') && words.length === 5);
  line.set(lineAt(SONG.line.sung[0][1] + 0.03));
  assert.equal(Number(line.element.style.opacity), 1);
  assert.deepEqual(words.map(word => Number(word.style.opacity)), [1, 1, 0.35, 0.35, 0.35]);
  const touched = new Set(words.flatMap(word => Object.keys(word.style).filter(key => typeof word.style[key] !== 'function')));
  for (const key of touched) assert.ok(['opacity', 'transform'].includes(key), key);
  line.set(lineAt(30));
  assert.equal(Number(line.element.style.opacity), 0);
  line.dispose();
});

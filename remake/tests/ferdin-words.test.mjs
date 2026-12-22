// Ferðin til baka's lyric on the screen (chapters/ferdin-words.js laid from chapters/ferdin-lyrics.js, spec §5): all the words of
// the owner's song, each line in its own place over the picture, each word at the second it is sung, some with an effect that
// shows what they mean. Every line of the song has its place (the sample the owner judged the style from was verse 1, pre-chorus 1
// and chorus 1; the chorus line has its one place all nine times), and every check runs over the whole song.
// Lean: what the child reads, where it stands, and that the text is a pure function of the song's second.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { SONG } from '../chapters/ferdin-song.js';
import { SECONDS, barAt, secondsAtBar } from '../chapters/ferdin-score.js';
import { LINE, LYRICS, placeOf, textAt, wordBoxAt, createText } from '../chapters/ferdin-words.js';
import { UNITS, MIN_SIZE, SAMPLE, PLACES } from '../chapters/ferdin-lyrics.js';
import { layoutOf, photosAt, PHOTOS } from '../chapters/ferdin-photos.js';
import { stopAt, stopState } from '../chapters/ferdin-stops.js';
import { heightAt, bobAt, viewAt, lensOf, PATH, mosiBoxAt, bookAt } from '../chapters/ferdin-ride.js';
import { FakeDocument } from './fake-dom.mjs';

const FRAME = 1 / 30;
const ASPECTS = [1.6, 0.625]; // 1280x800 and 800x1280
const STARTS = [57.0, 64.1, 74.7, 113.4, 119.8, 130.0, 164.2, 170.5, 180.6]; // spec §6
const sample = LYRICS.filter(line => line.at[0] >= SAMPLE.from && line.end <= SAMPLE.to);
const chorus = LYRICS.filter(line => line.chorus);
const sayOf = line => line.words.join(' ');
const rect = ([x, y, w, h]) => [x, y, x + w, y + h];
const meets = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const f3 = box => box.map(v => v.toFixed(3)).join(' ');
/** The effects that go on longer than a second and a half: beating while the line stands, rising or swelling through a held note, coming from afar. */
const LONG = ['heart', 'drum', 'rise', 'swell', 'afar'];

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
const linesOf = text => text.element.children.filter(child => child.classList.contains('ferdin-ljod'));
const stylesOf = element => Object.fromEntries(Object.entries(element.style).filter(([, value]) => typeof value !== 'function'));
/** Every style of the text's page, element by element: what a still of it would show. */
const pictureOf = text => text.element.findAll(() => true).map(stylesOf);

test('the screen says Egill, og and Einn skuggarisi: the sung spellings are nowhere in the game or on the page', () => {
  assert.deepEqual(LINE, ['Egill', 'fer', 'í', 'gegnum', 'skóginn']);
  assert.equal(sayOf(LYRICS.find(line => line.id === 'verse1a-1')), 'Egill fer inn í skóg');
  assert.equal(sayOf(LYRICS.find(line => line.id === 'verse1a-4')), 'og hjartað slær svo vandræðalega');
  assert.equal(sayOf(LYRICS.find(line => line.id === 'verse2-3')), 'Einn skuggarisi lyftir haus');
  const sung = /ey-yitl|(^|[\s"'>])où([\s"'<,.]|$)|skugga-risa/i;
  for (const file of ['chapters/ferdin-song.js', 'chapters/ferdin-words.js', 'chapters/ferdin-lyrics.js', 'chapters/ferdin-ride.js', 'assets/audio/ferdin/song.json']) {
    assert.ok(!sung.test(fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')), file);
  }
  for (const aspect of ASPECTS) {
    const text = createText(fakeDoc(), { aspect });
    const page = linesOf(text).map(line => line.children.map(word => word.textContent).join(' '));
    assert.ok(!page.some(line => sung.test(line)), 'the page');
    // each placed line reads on the page as the song has it, each word once (the glow's layer carries no text of its own)
    assert.deepEqual(page, LYRICS.filter(line => line.placed).map(sayOf));
    text.dispose();
  }
});

test('every one of the song\'s 56 lines has its place on both screens (the chorus line its one place all nine times)', () => {
  assert.deepEqual([...new Set(sample.map(line => line.section))], ['verse1a', 'verse1b', 'pre1', 'chorus1']);
  assert.equal(sample.length, 20);
  assert.equal(LYRICS.length, 56);
  for (const aspect of ASPECTS) {
    for (const line of LYRICS) assert.ok(placeOf(line.id, aspect), `${line.id} at ${aspect}`);
  }
  assert.ok(LYRICS.every(line => line.placed));
  // every line but the chorus line has its own entry, and every entry is a line of the song
  assert.deepEqual(Object.keys(PLACES).sort(), LYRICS.filter(line => !line.chorus).map(line => line.id).sort());
});

test('the repeated lines of choruses 2 and 3 come the way they came in chorus 1: the same words carry the same effects and looks', () => {
  for (const n of [2, 4, 5, 6, 8]) {
    const first = `chorus1-${n}`;
    for (const again of [`chorus2-${n}`, `chorus3-${n}`]) {
      assert.equal(sayOf(LYRICS.find(line => line.id === again)), sayOf(LYRICS.find(line => line.id === first)));
      for (const aspect of ASPECTS) {
        const mine = placeOf(again, aspect).words, theirs = placeOf(first, aspect).words;
        mine.forEach((word, i) => {
          // (the held last "skóginn" of chorus 3 is the song's peak: its own effect)
          if (again === 'chorus3-8' && word.text === 'skóginn') return;
          assert.deepEqual([word.text, word.fx, word.look], [theirs[i].text, theirs[i].fx, theirs[i].look], `${again} "${word.text}" at ${aspect}`);
        });
      }
    }
  }
});

test('"Egill fer í gegnum skóginn" is sung nine times within 0.35 s of the spec\'s seconds: one place, gold, the biggest letters, kindled the same way each time', () => {
  assert.equal(chorus.length, 9);
  chorus.forEach((line, n) => {
    assert.equal(line.chorus, n + 1);
    assert.deepEqual(line.words, LINE);
    assert.ok(Math.abs(line.at[0] - STARTS[n]) <= 0.35, `singing ${n + 1} at ${line.at[0]}`);
  });
  for (const aspect of ASPECTS) {
    const places = chorus.map(line => placeOf(line.id, aspect));
    const laid = place => ({ size: place.size, cx: place.cx, cy: place.cy, tilt: place.tilt, box: place.box, rows: place.rows, words: place.words.map(w => [w.text, w.x, w.y, w.w, w.size, w.fx, w.look]) });
    for (const place of places) assert.deepEqual(laid(place), laid(places[0]), `${place.id} at ${aspect}`);
    assert.ok(places[0].words.every(word => word.look === 'gull' && word.fx === 'kindle'));
    // the biggest: no other word of any line stands as big at rest
    for (const line of LYRICS.filter(one => !one.chorus)) {
      for (const word of placeOf(line.id, aspect).words) assert.ok(placeOf(line.id, aspect).size * word.size < places[0].size, `${line.id} "${word.text}" at ${aspect}`);
    }
    // each word kindles on its own second every time: unseen before, the same at the same moment after, whole and at rest soon
    chorus.forEach((line, n) => line.at.forEach((at, i) => {
      const wordAt = (t, id = line.id) => textAt(t, aspect).find(one => one.id === id)?.words[i];
      if (i > 0) assert.equal(wordAt(at - 0.02).o, 0, `singing ${n + 1}, "${LINE[i]}" before its second`);
      for (const d of [0.04, 0.2, 0.4]) assert.deepEqual(wordAt(at + d), textAt(chorus[0].at[i] + d, aspect).find(one => one.id === chorus[0].id).words[i], `singing ${n + 1}, "${LINE[i]}" ${d} s in`);
      assert.ok(wordAt(at + 0.04).glow > 0.2 && wordAt(at + 0.04).busy, 'it kindles');
      assert.deepEqual({ ...wordAt(at + 0.5), glow: 0 }, { o: 1, x: 0, y: 0, sx: 1, sy: 1, r: 0, k: 0, glow: 0, busy: false });
    }));
  }
});

test('no letter is smaller than the friends\' names (9 units of the screen\'s short side), on either screen', () => {
  assert.equal(MIN_SIZE, 9);
  assert.deepEqual(UNITS, { wide: [160, 100], upright: [100, 160] });
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  assert.match(css, /\.ferdin-nafn\s*\{[^}]*font-size:\s*min\(9vmin, 96px\)/, 'the names\' size');
  assert.match(css, /\.ferdin-texti\s*\{[^}]*--u:\s*min\(1vh, 0\.625vw\)/, 'a unit on the wide screen');
  assert.match(css, /\.ferdin-texti\.upprett\s*\{[^}]*--u:\s*min\(1vw, 0\.625vh\)/, 'a unit on the upright screen');
  for (const aspect of ASPECTS) {
    for (const line of LYRICS.filter(one => one.placed)) {
      const place = placeOf(line.id, aspect);
      for (const word of place.words) assert.ok(place.size * word.size >= MIN_SIZE - 1e-9, `${line.id} "${word.text}" is ${place.size * word.size} at ${aspect}`);
    }
  }
});

test('a word is not seen before it is sung, comes on its second, and stands whole whenever it is not in its effect', () => {
  for (const aspect of ASPECTS) {
    for (let t = 0; t < SECONDS; t += FRAME) {
      for (const state of textAt(t, aspect)) {
        const place = placeOf(state.id, aspect);
        state.words.forEach((w, i) => {
          const word = place.words[i];
          if (t < word.at) {
            assert.equal(w.o, 0, `${state.id} "${word.text}" at ${t.toFixed(2)} s`);
            if (w.letters) assert.ok(w.letters.every(l => l.o === 0));
          } else if (!w.busy) {
            assert.deepEqual({ ...w, glow: 0, letters: undefined }, { o: 1, x: 0, y: 0, sx: 1, sy: 1, r: 0, k: 0, glow: 0, busy: false, letters: undefined }, `${state.id} "${word.text}" at ${t.toFixed(2)} s`);
            if (w.letters) assert.ok(w.letters.every(l => l.o === 1 && l.x === 0 && l.y === 0 && l.r === 0));
          }
          // seen within a tenth of a second of its note, and at rest in a second and a half (a heart or a drum goes on beating, a held
          // note rising or swelling, a far-off line coming nearer until its last word); a word of verse 2, sung twice as fast, is at
          // rest in under 0.75 s
          if (t >= word.at + 0.1 && t < place.out[0]) assert.ok(w.letters ? w.letters[0].o === 1 : w.o > 0.2, `${state.id} "${word.text}" is seen at ${t.toFixed(2)} s`);
          if (t >= word.at + 1.5 && !LONG.includes(word.fx)) assert.equal(w.busy, false, `${state.id} "${word.text}" at rest at ${t.toFixed(2)} s`);
          if (state.id.startsWith('verse2') && t >= word.at + 0.75) assert.equal(w.busy, false, `${state.id} "${word.text}" at rest at ${t.toFixed(2)} s`);
        });
      }
    }
  }
});

test('the effects follow the words\' meaning: the heart beats on the song\'s beat, sand sifts letter by letter, and each of the table\'s words has its own', () => {
  const TABLE = { // spec §5: line, word, effect, look
    'verse1a-2': [4, 'sandi', 'sift', 'sandur'], 'verse1a-4': [1, 'hjartað', 'heart', 'hjarta'], 'verse1b-1': [3, 'glamur', 'shake', null],
    'verse1b-2': [3, 'stórt', 'grow', null], 'verse1b-3': [1, 'hlæjum', 'hop', null], 'verse1b-4': [2, 'víð', 'widen', null],
    'pre1-1': [1, 'spor', 'stamp', null], 'pre1-2': [0, 'Stærri', 'grow', null], 'pre1-3': [1, 'stöðvumst,', 'still', null],
    'pre1-4': [3, 'hærra', 'rise', null], 'chorus1-2': [5, 'risaeðlum', 'land', 'graenn'], 'chorus1-4': [2, 'snýr', 'spin', null],
    'chorus1-5': [1, 'hlaupum', 'rush', null], 'chorus1-6': [2, 'titrar', 'tremble', null], 'chorus1-8': [5, 'risaeðlum', 'land', 'graenn'],
  };
  for (const aspect of ASPECTS) {
    for (const [id, [i, text, fx, look]] of Object.entries(TABLE)) {
      const word = placeOf(id, aspect).words[i];
      assert.deepEqual([word.text, word.fx, word.look], [text, fx, look], `${id} at ${aspect}`);
    }
    const wordAt = (id, i, t) => textAt(t, aspect).find(line => line.id === id).words[i];
    // "hjartað": red, and it beats lub-dub every second beat of the song while the line stands, bigger on the beat than between
    const heart = placeOf('verse1a-4', aspect), word = heart.words[1];
    let beats = 0;
    for (let n = 1; secondsAtBar((word.beat + 2 * n) / 4) + 0.25 < heart.out[0]; n++) {
      const lub = secondsAtBar((word.beat + 2 * n + 0.2) / 4), rest = secondsAtBar((word.beat + 2 * n + 1.5) / 4);
      assert.ok(wordAt('verse1a-4', 1, lub).sx > 1.15 && wordAt('verse1a-4', 1, lub).glow > 0.8, `beat ${n} at ${aspect}`);
      if (rest < heart.out[0]) assert.deepEqual([wordAt('verse1a-4', 1, rest).sx, wordAt('verse1a-4', 1, rest).glow], [1, 0], `the rest after beat ${n}`);
      beats++;
    }
    assert.ok(beats >= 3, `${beats} heartbeats at ${aspect}`);
    assert.ok(Math.abs(barAt(word.at) * 4 - word.beat) < 0.5, 'the first on the beat the word is sung on');
    // "sandi": its letters come one after another, from above
    const sand = placeOf('verse1a-2', aspect).words[4];
    const early = wordAt('verse1a-2', 4, sand.at + 0.1).letters;
    assert.equal(early.length, 5);
    assert.ok(early[0].o === 1 && early[0].y < -0.3 && early[4].o === 0, 'the first letter falls while the last has not come');
    // "stórt" grows from small, "hærra" ends higher than it starts and stays up, "risaeðlum" comes down from above and is pressed flat
    assert.ok(wordAt('verse1b-2', 3, placeOf('verse1b-2', aspect).words[3].at + 0.05).sx < 0.6);
    const high = placeOf('pre1-4', aspect);
    assert.ok(wordAt('pre1-4', 3, high.end).y < -2.5 && wordAt('pre1-4', 3, high.words[3].at + 0.5).y > wordAt('pre1-4', 3, high.end).y + 1);
    const lands = placeOf('chorus1-2', aspect).words[5].at;
    const landing = wordAt('chorus1-2', 5, lands + 0.03);
    assert.ok(landing.y < 0 && landing.y > -0.22 && landing.sx < 0.65 && wordAt('chorus1-2', 5, lands + 0.22).sy < 0.8);
    // "Við stöðvumst": the whole line glides and has stopped dead when the word is sung
    const stops = placeOf('pre1-3', aspect);
    const line = t => textAt(t, aspect).find(one => one.id === 'pre1-3');
    assert.ok(Math.abs(line(stops.at[0] + 0.02).dx) > 0.8 && line(stops.at[1] + 0.25).dx === 0 && line(stops.at[2]).dx === 0);
  }
});

test('the rest of the song\'s effects: verse 2 short, pre-chorus 2 as the first, the drum on every beat, the bridge\'s heart the same as verse 1\'s, the held "skóginn" swelling through its note', () => {
  const TABLE = [ // spec §5: line, word, its text, effect, look (an effect hangs on its word: a word swapped by the owner's ear fails here)
    ['verse2-1', 3, 'blikar', 'blink', null], ['verse2-2', 2, 'sveiflast', 'sway', null], ['verse2-3', 1, 'skuggarisi', 'pop', 'skuggi'],
    ['verse2-3', 2, 'lyftir', 'lift', null], ['verse2-4', 1, 'andar', 'breathe', null], ['verse2-5', 3, 'hlaupa', 'still', 'hvisl'],
    ['verse2-6', 4, 'á', 'dash', null], ['verse2-6', 5, 'undan', 'dash', null], ['verse2-7', 1, 'stígum', 'step', null],
    ['verse2-8', 4, 'djörf', 'firm', null],
    ['bridge-1', 0, 'Svo', 'afar', null], ['bridge-1', 4, 'fjarri', 'afar', null], ['bridge-2', 2, 'tromma', 'drum', null],
    ['bridge-3', 4, 'hjartað', 'heart', 'hjarta'], ['bridge-4', 4, 'syngja', 'melody', 'gull'], ['bridge-5', 4, 'nær', 'near', null],
    ['bridge-6', 2, '„Komdu', 'kindle', 'hlyr'], ['bridge-6', 3, 'bara“', 'kindle', 'hlyr'], ['bridge-7', 3, 'smá', 'small', null],
    ['bridge-8', 2, 'stormur', 'storm', null], ['chorus3-8', 2, 'skóginn', 'swell', 'gull'],
  ];
  for (const aspect of ASPECTS) {
    for (const [id, i, text, fx, look] of TABLE) {
      const word = placeOf(id, aspect).words[i];
      assert.deepEqual([word.text, word.fx, word.look], [text, fx, look], `${id} at ${aspect}`);
    }
    const wordAt = (id, i, t) => textAt(t, aspect).find(line => line.id === id)?.words[i];
    // pre-chorus 2 comes as pre-chorus 1 did: the same words with the same effects, the line stopping dead on "stöðvumst"
    for (let n = 1; n <= 4; n++) {
      const [mine, theirs] = [placeOf(`pre2-${n}`, aspect), placeOf(`pre1-${n}`, aspect)];
      assert.deepEqual(mine.words.map(w => [w.text, w.fx, w.look]), theirs.words.map(w => [w.text, w.fx, w.look]), `pre2-${n} at ${aspect}`);
      assert.deepEqual(mine.motion, theirs.motion);
    }
    // the whisper is quiet by its look and its stillness, never by small letters
    for (const word of placeOf('verse2-5', aspect).words) {
      assert.equal(word.look, 'hvisl');
      assert.ok(placeOf('verse2-5', aspect).size * word.size >= MIN_SIZE);
    }
    // "blikar" blinks once (shut, then open again)
    const blink = placeOf('verse2-1', aspect).words[3];
    assert.ok(Math.min(...[0.08, 0.12, 0.16, 0.2].map(d => wordAt('verse2-1', 3, blink.at + d).sy)) < 0.35, 'shut');
    // "tromma" beats on every beat of the song while its line stands: bigger and lit on the beat, at rest between
    const drum = placeOf('bridge-2', aspect), tromma = drum.words[2];
    let hits = 0;
    for (let n = 1; secondsAtBar((tromma.beat + n + 0.6) / 4) < drum.out[0]; n++) {
      const on = wordAt('bridge-2', 2, secondsAtBar((tromma.beat + n + 0.05) / 4)), off = wordAt('bridge-2', 2, secondsAtBar((tromma.beat + n + 0.6) / 4));
      assert.ok(on.sx > 1.08 && on.glow > 0.5, `drum beat ${n} at ${aspect}: ${on.sx}`);
      assert.deepEqual([off.sx, off.sy, off.glow], [1, 1, 0], `between drum beats ${n}`);
      hits++;
    }
    assert.ok(hits >= 4, `${hits} drum beats at ${aspect}`);
    assert.ok(Math.abs(barAt(tromma.at) * 4 - tromma.beat) < 0.5);
    // "hjartað" in the bridge is the heart of verse 1: the same look, the same size, the same beat
    const [heart, first] = [placeOf('bridge-3', aspect), placeOf('verse1a-4', aspect)];
    const [h, f] = [heart.words[4], first.words[1]];
    assert.deepEqual([h.fx, h.look, heart.size * h.size], [f.fx, f.look, first.size * f.size]);
    let beats = 0;
    for (let n = 1; secondsAtBar((h.beat + 2 * n + 1.5) / 4) < heart.out[0] && secondsAtBar((f.beat + 2 * n + 1.5) / 4) < first.out[0]; n++) {
      for (const d of [0.1, 0.2, 0.7, 1.5]) {
        const a = wordAt('bridge-3', 4, secondsAtBar((h.beat + 2 * n + d) / 4)), b = wordAt('verse1a-4', 1, secondsAtBar((f.beat + 2 * n + d) / 4));
        assert.ok(Math.abs(a.sx - b.sx) < 1e-3 && Math.abs(a.glow - b.glow) < 1e-3, `heartbeat ${n} + ${d} at ${aspect}: ${a.sx} / ${b.sx}`);
      }
      beats++;
    }
    assert.ok(beats >= 2, `${beats} heartbeats of the bridge compared at ${aspect}`);
    // "Svo heyrirðu hljóð í fjarri" comes from far off, nearer word by word, whole at its last word
    const afar = placeOf('bridge-1', aspect);
    assert.ok(wordAt('bridge-1', 0, afar.at[0] + 0.1).sx < 0.7);
    assert.ok(wordAt('bridge-1', 0, afar.at[2]).sx > wordAt('bridge-1', 0, afar.at[0] + 0.1).sx);
    assert.equal(wordAt('bridge-1', 0, afar.at.at(-1) + 0.05).busy, false);
    // "smá" is small until the line's last word, then grows to its own size
    const small = placeOf('bridge-7', aspect);
    assert.ok(wordAt('bridge-7', 3, small.at[3] + 0.2).sx < 0.6 && wordAt('bridge-7', 3, small.at[4] - 0.02).sx < 0.6);
    assert.deepEqual([wordAt('bridge-7', 3, small.at[4] + 0.8).sx, wordAt('bridge-7', 3, small.at[4] + 0.8).busy], [1, false]);
    // "stormur": its letters lean and blow about, then stand; "syngja": its letters wave like a tune, then stand
    const storm = placeOf('bridge-8', aspect).words[2];
    assert.ok(wordAt('bridge-8', 2, storm.at + 0.3).letters.some(l => Math.abs(l.r) > 8));
    assert.ok(wordAt('bridge-8', 2, storm.at + 1.6).letters.every(l => l.x === 0 && l.y === 0 && l.r === 0 && l.o === 1));
    const tune = placeOf('bridge-4', aspect).words[4];
    const wave = wordAt('bridge-4', 4, tune.at + 0.4).letters.map(l => l.y);
    assert.ok(Math.max(...wave) - Math.min(...wave) > 0.15, `the tune's letters at different heights: ${wave}`);
    assert.ok(wordAt('bridge-4', 4, tune.at + 1.6).letters.every(l => l.y === 0));
    // the held last "skóginn": it glows and grows all through its note (183.82 to 189.04), is the biggest of the text at its end,
    // whole in the frame and clear of Egill there, and then stands at rest
    const held = placeOf('chorus3-8', aspect), skoginn = held.words[2];
    assert.ok(Math.abs(skoginn.at - SONG.held.from) < 0.05);
    let before = 0;
    for (let t = SONG.held.from + 0.05; t <= SONG.held.to; t += 0.1) {
      const w = wordAt('chorus3-8', 2, t);
      assert.ok(w.sx >= before - 1e-9 && w.busy, `"skóginn" grows at ${t.toFixed(2)} s: ${w.sx}`);
      before = w.sx;
    }
    assert.ok(wordAt('chorus3-8', 2, SONG.held.from + 0.2).sx < 0.8 && wordAt('chorus3-8', 2, (SONG.held.from + SONG.held.to) / 2).glow > 0.4);
    const end = textAt(SONG.held.to, aspect).find(line => line.id === 'chorus3-8');
    assert.ok(held.size * skoginn.size * end.words[2].sx > 11, 'the biggest moment of the text');
    const box = wordBoxAt(held, end, 2), body = egillBox(SONG.held.to, aspect);
    assert.ok(box[0] >= 0.01 && box[1] >= 0.008 && box[2] <= 0.99 && box[3] <= 0.992, `"skóginn" whole at its end: ${f3(box)}`);
    assert.ok(!meets(box, body), `"skóginn" over Egill at its end: ${f3(box)} on ${f3(body)}`);
    assert.deepEqual({ ...wordAt('chorus3-8', 2, SONG.held.to + 1), glow: 0 }, { o: 1, x: 0, y: 0, sx: 1, sy: 1, r: 0, k: 0, glow: 0, busy: false });
  }
});

/** The box round Egill's whole body in the frame (boots to raised hands, at his bob then or at a given one), as ferdin.test.mjs measures it. */
const BODY = { low: -0.05, top: 1.15, side: 0.3 };
function egillBox(t, aspect, bob = bobAt(t)) {
  const view = viewAt(t, aspect);
  const place = [0, heightAt(t), 0];
  const camera = new THREE.PerspectiveCamera(lensOf(view.fov, aspect), aspect, 0.1, 2000);
  camera.position.set(...view.position.map((v, i) => v + place[i]));
  camera.lookAt(...view.target.map((v, i) => v + place[i]));
  camera.updateMatrixWorld();
  const box = [1, 1, 0, 0];
  const y0 = heightAt(t) + bob;
  for (const dx of [-BODY.side, BODY.side]) for (const dz of [-BODY.side, BODY.side]) for (const dy of [BODY.low, BODY.top]) {
    const p = new THREE.Vector3(dx, y0 + dy, dz).project(camera);
    const x = (p.x + 1) / 2, y = (1 - p.y) / 2;
    box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y);
  }
  return box;
}

test('wide and upright, every 1/30 s of the whole song: at most two lines, each word whole in the frame and never over Egill, his place, a photograph in its place, the name or the other line, nor on the screen with the book\'s row', () => {
  // (fix round 1, the owner's "Já, fela hann": the book's button with its star row lay over "förum samt", "fjarri" and, upright,
  // seven more after the festival) the row is off the screen whenever a word is on it: its level, the ride's own (bookAt), is 0
  assert.equal(typeof bookAt, 'function', 'ferdin-ride.js gives bookAt, the level of the book\'s row at a second of the ride');
  for (const aspect of ASPECTS) {
    const layout = layoutOf(aspect);
    const photoRect = id => { const photo = PHOTOS.find(one => one.id === id); return rect(photo.big ? layout.centre : layout.photo[photo.n - 1]); };
    const seen = new Set();
    for (let t = 0; t < SECONDS; t += FRAME) {
      const shown = textAt(t, aspect);
      const at = `at ${t.toFixed(2)} s, ${aspect}`;
      assert.ok(shown.length <= 2, `${shown.length} lines ${at}`);
      if (!shown.length) continue;
      const body = egillBox(t, aspect);
      const friend = stopAt(t).stop.kind === 'friend';
      const mosiStop = stopState(t).stop === 'mosi';
      const named = !mosiStop && stopState(t).name > 0.02;
      const mosiNamed = mosiStop && stopState(t).name > 0.02;
      // Mosi himself while the lens holds on him (his box as it was a fifth of a second before); as it swings down to him and away
      // he slides through the frame under the words, as Egill's own place does
      const mosiHeld = (a, b) => a && b && a.every((v, i) => Math.abs(v - b[i]) < 0.005);
      const mosiBox = mosiStop && mosiHeld(mosiBoxAt(t, aspect), mosiBoxAt(t - 0.2, aspect)) ? mosiBoxAt(t, aspect) : null;
      const standing = photosAt(t).filter(photo => photo.u === 1).map(photo => photoRect(photo.id));
      const boxes = shown.map(state => {
        const place = placeOf(state.id, aspect);
        seen.add(state.id);
        const gliding = state.dx !== 0 || state.dy !== 0;
        return state.words.map((w, i) => (w.o * state.opacity > 0.03 ? { text: `${state.id} "${place.words[i].text}"`, box: wordBoxAt(place, state, i), settled: (!w.busy || ['rise', 'swell'].includes(place.words[i].fx)) && !gliding } : null)).filter(Boolean);
      });
      for (const { text, box, settled } of boxes.flat()) {
        assert.equal(bookAt(t), 0, `${text} on the screen with the book's row ${at}`);
        // (a word in its effect may come from past the edge; standing, or rising or swelling on its held note, it is whole in the frame
        // with a margin)
        if (settled) assert.ok(box[0] >= 0.01 && box[1] >= 0.008 && box[2] <= 0.99 && box[3] <= 0.992, `${text} out of the frame ${at}: ${f3(box)}`);
        assert.ok(!meets(box, body), `${text} over Egill ${at}: ${f3(box)} on ${f3(body)}`);
        if (friend) assert.ok(!meets(box, rect(layout.egill)), `${text} over Egill's place ${at}: ${f3(box)}`);
        if (named) assert.ok(!meets(box, rect(layout.name)), `${text} over the name ${at}: ${f3(box)}`);
        // (Task 7, the owner's "Já, nafnið birtist") Mosi's name in his stop, in its own place on each screen, and Mosi himself
        if (mosiNamed) assert.ok(!meets(box, rect(layout.mosi)), `${text} over Mosi's name ${at}: ${f3(box)}`);
        if (mosiBox) assert.ok(!meets(box, mosiBox), `${text} over Mosi ${at}: ${f3(box)} on ${f3(mosiBox)}`);
        for (const photo of standing) assert.ok(!meets(box, photo), `${text} over a photograph ${at}: ${f3(box)} on ${f3(photo)}`);
      }
      if (boxes.length === 2) for (const a of boxes[0]) for (const b of boxes[1]) assert.ok(!meets(a.box, b.box), `${a.text} and ${b.text} lie over each other ${at}`);
    }
    assert.equal(seen.size, LYRICS.filter(line => line.placed).length, `every placed line is seen at ${aspect}`);
  }
});

test('upright, the shelf under Egill\'s boots: his place ends at his boots and holds him whole through a friend\'s stop, and no word of the song comes within his head-to-boots box, wherever his bob has him, nor turns over his place or the other line', () => {
  const aspect = 0.625;
  const place = rect(layoutOf(aspect).egill);
  assert.ok(place[3] >= 0.68 && place[3] <= 0.70, `his place ends at ${place[3]}`);
  const whole = (t, margin = 0) => {
    const boxes = [-PATH.bob, PATH.bob].map(bob => egillBox(t, aspect, bob));
    return [Math.min(...boxes.map(b => b[0])) - margin, Math.min(...boxes.map(b => b[1])) - margin, Math.max(...boxes.map(b => b[2])) + margin, Math.max(...boxes.map(b => b[3])) + margin];
  };
  // through every friend's stop of the song (but the second in which the lens comes or leaves) his whole body is in his place,
  // with a hundredth of the frame to spare
  let held = 0;
  for (let t = 0; t < SECONDS; t += FRAME) {
    const { stop } = stopAt(t);
    if (stop.kind !== 'friend' || t < stop.from + 1 || t > stop.to - 1) continue;
    const body = whole(t, 0.01);
    assert.ok(body[0] >= place[0] && body[1] >= place[1] && body[2] <= place[2] && body[3] <= place[3], `his body ${f3(body)} in his place ${f3(place)} at ${t.toFixed(2)} s`);
    held++;
  }
  assert.ok(held > 2500, `${held} frames of friends' stops`);
  // the whole song: no word within his box (and a hundredth round it) at any height of his bob, wherever the lens has him (the
  // friends' stops, the tracks, Mosi's stop looking down, all six, the held note, the end); the shelf is used, and lies under his place
  const shelf = new Set();
  const [wide, high] = UNITS.upright;
  // (does a word's box, turned round its middle by the state's degrees, meet an upright box? By separating axes, in units.)
  const turnedMeets = (box, degrees, other) => {
    const mid = [(box[0] + box[2]) / 2 * wide, (box[1] + box[3]) / 2 * high], half = [(box[2] - box[0]) / 2 * wide, (box[3] - box[1]) / 2 * high];
    const c = Math.cos(degrees * Math.PI / 180), s = Math.sin(degrees * Math.PI / 180);
    const theirs = [(other[0] + other[2]) / 2 * wide, (other[1] + other[3]) / 2 * high], reach = [(other[2] - other[0]) / 2 * wide, (other[3] - other[1]) / 2 * high];
    const d = [theirs[0] - mid[0], theirs[1] - mid[1]];
    const axes = [[1, 0], [0, 1], [c, s], [-s, c]];
    return axes.every(([x, y]) => Math.abs(d[0] * x + d[1] * y) < half[0] * Math.abs(c * x + s * y) + half[1] * Math.abs(-s * x + c * y) + reach[0] * Math.abs(x) + reach[1] * Math.abs(y));
  };
  let turns = 0;
  for (let t = 0; t < SECONDS; t += FRAME) {
    const body = whole(t, 0.01);
    for (const state of textAt(t, aspect)) {
      const spot = placeOf(state.id, aspect);
      state.words.forEach((w, i) => {
        if (!(w.o * state.opacity > 0.03)) return;
        const box = wordBoxAt(spot, state, i);
        assert.ok(!meets(box, body), `${state.id} "${spot.words[i].text}" within Egill's box at ${t.toFixed(2)} s: ${f3(box)} on ${f3(body)}`);
        if (Math.abs(w.r) < 20 || Math.abs(w.r) > 340) return;
        // turning ("snýr"): all the way round it is over neither him, his place nor a word of the other line
        turns++;
        assert.ok(!turnedMeets(box, w.r, body) && !(stopAt(t).stop.kind === 'friend' && turnedMeets(box, w.r, place)), `${state.id} "${spot.words[i].text}" turns over Egill's place at ${t.toFixed(2)} s, at ${w.r} degrees: ${f3(box)}`);
        for (const other of textAt(t, aspect).filter(one => one.id !== state.id)) {
          const theirs = placeOf(other.id, aspect);
          other.words.forEach((o, j) => { if (o.o * other.opacity > 0.03) assert.ok(!turnedMeets(box, w.r, wordBoxAt(theirs, other, j)), `${state.id} "${spot.words[i].text}" turns over ${other.id} "${theirs.words[j].text}" at ${t.toFixed(2)} s`); });
        }
      });
      const [, top, , bottom] = spot.box;
      if (stopAt(t).stop.kind === 'friend' && top >= place[3] && bottom < 0.83) shelf.add(state.id);
    }
  }
  assert.ok([...shelf].filter(id => sample.some(line => line.id === id)).length >= 5, `lines of the sample on the shelf: ${[...shelf]}`);
  assert.ok(shelf.size >= 12, `${shelf.size} lines stand on the shelf: ${[...shelf]}`);
  assert.ok(turns >= 24, `${turns} frames of a word turning`);
});

test('a line comes with its first word and has gone before the line after the next one starts; on both screens it stands whole to be read', () => {
  for (const aspect of ASPECTS) {
    LYRICS.forEach((line, i) => {
      const place = placeOf(line.id, aspect);
      if (!place) return;
      assert.equal(place.from, line.at[0]);
      assert.deepEqual(textAt(place.from - 0.01, aspect).filter(one => one.id === line.id), []);
      assert.ok(place.out[0] < place.out[1] && place.out[1] <= (LYRICS[i + 2]?.at[0] ?? Infinity), `${line.id} at ${aspect}`);
      assert.ok(place.out[0] >= line.at.at(-1) + 0.1, `${line.id} at ${aspect}: its last word is seen before it fades`);
      assert.equal(textAt(place.out[0], aspect).find(one => one.id === line.id).opacity, 1);
      assert.deepEqual(textAt(place.out[1], aspect).filter(one => one.id === line.id), []);
    });
  }
  // every line of the song stands whole for half a second or more after its last word has come, wide and upright
  for (const aspect of ASPECTS) {
    for (const line of LYRICS) {
      const whole = placeOf(line.id, aspect).out[0] - line.at.at(-1);
      assert.ok(whole >= 0.5, `${line.id} at ${aspect}: ${whole.toFixed(2)} s`);
    }
  }
});

test('the same second gives the same picture, in any order and after a seek; from frame to frame only opacity and transform change', () => {
  for (const aspect of ASPECTS) {
    const seconds = [24.3, 62.3, 17, 80.9, 43.8, 62.3, 24.3, 0, 205];
    const first = seconds.map(t => JSON.stringify(textAt(t, aspect)));
    assert.deepEqual([...seconds].reverse().map(t => JSON.stringify(textAt(t, aspect))).reverse(), first);
    assert.equal(first[1], first[5]);
    // the page: laid once
    const text = createText(fakeDoc(), { aspect });
    assert.ok(text.element.classList.contains('ferdin-texti') && text.element.classList.contains('upprett') === aspect < 1);
    const laid = pictureOf(text);
    for (let t = 0; t < SECONDS; t += 0.1) text.update(t);
    const played = pictureOf(text);
    assert.equal(played.length, laid.length, 'no element made or dropped while it plays');
    played.forEach((style, n) => {
      for (const key of new Set([...Object.keys(style), ...Object.keys(laid[n])])) {
        if (!['opacity', 'transform'].includes(key)) assert.equal(style[key], laid[n][key], `element ${n}: ${key}`);
      }
    });
    // a seek back gives the picture a fresh page has at that second
    for (const t of [24.3, 62.3, 70.4, 10, 100]) {
      const fresh = createText(fakeDoc(), { aspect });
      fresh.update(t);
      text.update(190);
      text.update(t);
      const [mine, theirs] = [pictureOf(text), pictureOf(fresh)];
      mine.forEach((style, n) => {
        // (a hidden line's words keep their last transform: nothing of it is seen)
        if (Number(style.opacity ?? 1) === 0 && Number(theirs[n].opacity ?? 1) === 0) return;
        assert.deepEqual(style, theirs[n], `element ${n} at ${t} s`);
      });
      const seenLines = lines => lines.filter(line => Number(line.style.opacity) > 0).map(line => line.getAttribute('data-line'));
      assert.deepEqual(seenLines(linesOf(text)), textAt(t, aspect).filter(line => line.opacity > 0.0005).map(line => line.id), `the lines seen at ${t} s`);
      fresh.dispose();
    }
    text.dispose();
  }
});

test('the sung words in one block never cover each other as they arrive, in either orientation', () => {
  for (const aspect of [1.667, .625]) for (const reduced of [true, false]) {
    for (let frame = 0; frame < SECONDS * 60; frame++) {
      const t = frame / 60;
      for (const state of textAt(t, aspect, { reduced })) {
        const place = placeOf(state.id, aspect);
        const boxes = state.words.map((w, i) => w.o * state.opacity > .6 ? wordBoxAt(place, state, i) : null).filter(Boolean);
        for (let i = 0; i < boxes.length; i++) for (let j = 0; j < i; j++) {
          const a = boxes[i], b = boxes[j];
          const x = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
          const y = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
          assert.ok(x <= .25 * Math.min(a[2]-a[0], b[2]-b[0]) || y <= .4 * Math.min(a[3]-a[1], b[3]-b[1]),
            state.id + ' at ' + t + ', ' + aspect);
        }
      }
    }
  }
});

test('less motion: each word fades in at its second, in its place; nothing moves, beats or glows', () => {
  for (const aspect of ASPECTS) {
    for (let t = 0; t < SECONDS; t += 0.07) {
      for (const state of textAt(t, aspect, { reduced: true })) {
        const place = placeOf(state.id, aspect);
        assert.deepEqual([state.dx, state.dy, state.skew], [0, 0, 0]);
        state.words.forEach((w, i) => {
          assert.deepEqual([w.x, w.y, w.sx, w.sy, w.r, w.k, w.glow], [0, 0, 1, 1, 0, 0, 0], `${state.id} at ${t.toFixed(2)} s`);
          if (w.letters) assert.ok(w.letters.every(l => l.x === 0 && l.y === 0 && l.r === 0));
          const o = w.letters ? w.letters[0].o : w.o;
          if (t < place.words[i].at) assert.equal(o, 0, `${state.id} "${place.words[i].text}" at ${t.toFixed(2)} s`);
          if (t >= place.words[i].at + 0.01) assert.ok(o > 0, `${state.id} "${place.words[i].text}" at ${t.toFixed(2)} s`);
          if (t >= place.words[i].at + 0.2) assert.equal(o, 1);
        });
      }
    }
  }
});

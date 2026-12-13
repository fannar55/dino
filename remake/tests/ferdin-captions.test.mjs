import test from 'node:test';
import assert from 'node:assert/strict';
import { createCaptions } from '../chapters/ferdin-captions.js';
import { SONG } from '../chapters/ferdin-song.js';
import { widthOf } from '../chapters/ferdin-lyrics.js';
import { FakeDocument } from './fake-dom.mjs';

function film(reduced = false) {
  const doc = new FakeDocument();
  const root = doc.createElement('div');
  const captions = createCaptions(doc, root, { reduced });
  const phrase = root.querySelector('.ferdin-caption-phrase');
  const words = () => phrase.querySelectorAll('.ferdin-caption-word');
  return { ...captions, root, phrase, words };
}

test('all 56 lines are singable, with just the right word in light on every onset', () => {
  const { update, words, phrase, root, dispose } = film();
  assert.equal(SONG.lyrics.length, 56);
  for (const { id, words: text, at, end } of SONG.lyrics) {
    for (const [i, t] of at.entries()) {
      for (const second of [t, (t + (at[i + 1] ?? end)) / 2]) {
        assert.equal(update(second, 16 / 9), id);
        assert.equal(phrase.hidden, false);
        assert.equal(phrase.style.opacity, '1');
        assert.deepEqual(words().map(w => w.textContent), text);
        assert.deepEqual(words().filter(w => w.classList.contains('singing')), [words()[i]]);
        assert.deepEqual(words().filter(w => w.classList.contains('sung')), words().slice(0, i + 1));
      }
    }
  }
  for (const second of [191.7, SONG.lastNote, 0, 12, 27.8, 111]) {
    assert.equal(update(second, 16 / 9), null);
    assert.equal(phrase.hidden, true);
    assert.equal(words().length, 0);
    assert.equal(root.querySelector('.ferdin-caption-wash').style.opacity, '0');
  }
  dispose();
  assert.equal(root.children.length, 0);
});

test('a rotation reflows the current line, keeping all letters inside the picture', () => {
  const { update, phrase } = film();
  for (const line of SONG.lyrics) {
    for (const [w, h] of [[320, 568], [390, 844], [800, 1280], [600, 600], [1024, 768], [1280, 800], [640, 360], [844, 390], [1920, 800]]) {
      update(line.at[0], w / h);
      const { style } = phrase;
      const x = parseFloat(style['--cx']) * w / 100;
      const y = parseFloat(style['--cy']) * h / 100;
      const em = Number(style['--size']) * h / 100;
      const rows = phrase.querySelectorAll('.ferdin-caption-row');
      const name = `${line.id} ${w}×${h}`;
      assert.ok(em >= 24, name);
      assert.ok(rows.length > 0 && rows.length <= 2, name);
      assert.ok(y + .55 * rows.length * em < h && y - .55 * rows.length * em > 0, name);
      if (!phrase.classList.contains('in-scene')) assert.ok(y - .55 * rows.length * em > .74 * h, name);
      for (const row of rows) {
        const rowText = row.querySelectorAll('.ferdin-caption-word').map(word => word.textContent).join(' ');
        const radius = (widthOf(rowText) / 2 + .2) * em;
        assert.ok(x - radius > 0 && x + radius < w, name);
      }
    }
  }
});

test('the bridge waits for its own shot and leaves Mosi’s step visible on both screens', () => {
  const { update, phrase } = film();
  for (const [i, cut] of [140.46, 143.08, 146.57, 150.04, 153.32, 156.34, 159.66].entries()) {
    assert.notEqual(update(cut - .01, 1.6), `bridge-${i + 2}`);
  }
  for (const t of [154.9, 160.19]) {
    update(t, .47);
    assert.ok(parseFloat(phrase.style['--cy']) < 20);
    update(t, 1.6);
    assert.ok(parseFloat(phrase.style['--cx']) < 27);
  }
});

test('the heart answers twice, the long note lights the trail, and seeking gives the same frame', () => {
  const { update, phrase, words } = film();
  const at = t => {
    update(t, 1.6);
    return words().map(w => [w.className, w.style.transform, w.firstElementChild?.style['--sweep']]);
  };
  const lift = t => at(t)[4][1];
  assert.ok(lift(145.24));
  assert.ok(!lift(145.41));
  assert.ok(lift(145.54));
  const peak = at(186.07);
  const shine = phrase.querySelector('.ferdin-caption-shine');
  assert.equal(shine.dataset.word, 'skóginn');
  assert.equal(shine.style.opacity, '1');
  assert.notDeepEqual(at(187), peak);
  at(82);
  assert.deepEqual(at(186.07), peak);
  assert.deepEqual(at(46.12), at(46.99));
  assert.deepEqual(at(102.39), at(103.21));
});

test('reduced motion keeps the sung colour and suppresses movement and shimmer', () => {
  const { update, words, phrase } = film(true);
  for (const line of SONG.lyrics) {
    for (const at of line.at) {
      update(at + .07, .625);
      assert.equal(words().filter(w => w.classList.contains('singing')).length, 1);
      assert.ok(words().every(w => !w.style.transform));
      assert.equal(phrase.querySelector('.ferdin-caption-shine'), null);
    }
  }
});

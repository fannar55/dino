import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { MAP_CHAPTERS } from '../engine/book/map-chapters.js';
import { chapterFrame, chapterMark, CUES } from '../chapters/kaflaskil-score.js';
import { createChapterPage, prepareChapter } from '../chapters/kaflaskil.js';
import { GLYPHS } from '../chapters/formali-letters.js';
import { titleLines, titleOf, titleVoice } from '../engine/book/story-titles.js';
import { OPENING_NAME, captionAt } from '../chapters/formali-score.js';

test('one narrator reads the nine titles, matching the lettering and the book', async () => {
  const ids = ['formali', ...MAP_CHAPTERS.map(row => row.chapter), 'hatid', 'ferdin'];
  assert.deepEqual(ids.map(titleOf), ['Leynileiðin', 'Áður en sólin sest', 'Halló, bátur', 'Þórseðla og minnsta ljósið',
    'Hærra en skýin', 'Hvar er lagið mitt?', 'Þar sem sporin enda', 'Stjörnuhátíðin', 'Ferðin til baka']);
  const json = file => JSON.parse(readFileSync(new URL('../assets/audio/' + file, import.meta.url), 'utf8'));
  const source = json('book/lines-source.json'), lines = json('lines.json');
  for (const id of ids) {
    const voice = titleVoice(id), take = source.find(row => row.id === voice);
    assert.equal(take.speaker, 'narrator');
    assert.equal(take.text.replace(/[!.]$/, ''), titleOf(id));
    assert.ok(readFileSync(new URL('../assets/audio/book/' + voice + '.mp3', import.meta.url)).length > 4096);
    if (chapterMark(id)) {
      const { chapter } = await import('../chapters/' + id + '.js');
      assert.equal(chapter.title, titleOf(id));
      assert.ok(lines[voice].duration + .41 < CUES.land);
    }
    assert.equal(titleLines(id).join(' '), titleOf(id));
  }
  assert.equal(captionAt(OPENING_NAME.at), titleOf('formali'));
  assert.equal(OPENING_NAME.duration, lines[titleVoice('formali')].duration);
});

test('each invitation gets its map number, its own recording and every Icelandic glyph', async () => {
  const ids = [...MAP_CHAPTERS.map(row => row.chapter), 'hatid'];
  assert.deepEqual(ids.map(id => chapterMark(id).label),
    ['I. KAFLI', 'II. KAFLI', 'III. KAFLI', 'IV. KAFLI', 'V. KAFLI', 'VI. KAFLI', 'LOKAKAFLI']);
  const sounds = new Set();
  for (const id of ids) {
    const { chapter } = await import('../chapters/' + id + '.js');
    assert.equal(chapter.id, id);
    for (const c of chapterMark(id).label + chapter.title) assert.ok(GLYPHS[c], id + ' is missing ' + c);
    const mp3 = readFileSync(new URL('../assets/audio/formali/' + id + '.mp3', import.meta.url));
    assert.ok(mp3.length > 56000 && mp3.length < 110000);
    sounds.add(createHash('sha256').update(mp3.subarray(4096)).digest('hex'));
  }
  assert.equal(sounds.size, ids.length);
  for (const id of ['formali', 'ferdin', 'veisla', 'djamm', 'kafli7']) assert.equal(chapterMark(id), null);
});

test('one continuous reveal from the book or the idle screen, completely clear at handoff', () => {
  assert.equal(chapterFrame(0, 0, true).black, 1);
  assert.equal(chapterFrame(30, 0, false).appear, 1);
  assert.equal(chapterFrame(30, 0, false).black, 0);
  assert.equal(chapterFrame(30, 0, false).leave, 0);
  assert.equal(chapterFrame(CUES.chime, CUES.chime, true).flare, 1);
  assert.equal(chapterFrame(8, CUES.release, false).leave, 0);
  const end = chapterFrame(CUES.land, CUES.land, true);
  assert.equal(end.clear, 1);
  assert.equal(end.leave, 1);
  assert.equal(end.done, true);
});

function fixture() {
  const calls = [];
  const g = new Proxy({ createRadialGradient: () => ({ addColorStop() {} }) },
    { get: (target, key) => target[key] ?? (() => {}) });
  const doc = {
    createElement: () => ({ getContext: () => g, setAttribute() {}, remove() {} }),
    body: { append() {}, classList: { add() {}, remove() {} } },
    addEventListener() {}, removeEventListener() {},
  };
  const renderer = {
    domElement: { width: 1280, height: 720 },
    autoClear: true,
    clearDepth() { calls.push('depth'); },
    render(scene) { calls.push(scene); },
  };
  const world = { scene: {}, renderer, chapter: { id: 'kafli2', title: 'Halló, bátur' } };
  return { calls, doc, renderer, world };
}

test('the first shot remains under the page when rotating the device, with no stale title', () => {
  const { calls, doc, renderer, world } = fixture();
  const page = createChapterPage(world, doc);
  page.draw(2, 0, false);
  assert.equal(calls[0], world.scene);
  assert.equal(calls[1], 'depth');
  const overlay = calls[2];
  const visible = s => overlay.getObjectByName(s).visible;
  assert.ok(visible(world.chapter.title));
  renderer.domElement.width = 330;
  page.draw(2, 0, false);
  assert.ok(!visible(world.chapter.title) && visible('Halló,') && visible('bátur'));
  renderer.domElement.width = 1280;
  page.draw(3, 0, false);
  assert.ok(visible(world.chapter.title) && !visible('Halló,') && !visible('bátur'));
  assert.equal(renderer.autoClear, true);
  renderer.render = scene => { if (scene === overlay) throw Error('lost context'); };
  assert.throws(() => page.draw(4, 0, false), /lost context/);
  assert.equal(renderer.autoClear, true);
  page.dispose();
});

test('an F1 pause holds the silent fallback clock and the scene until the final frame', t => {
  const { doc, world } = fixture();
  let time = 0, started = 0;
  t.mock.method(performance, 'now', () => time);
  const card = prepareChapter(world, null, null, doc).mount();
  const player = card.play({ automatic: true, paused: false, finish: () => started++ });
  time = 1100;
  player.tick(true);
  time += 15000;
  player.tick(false);
  assert.equal(started, 0);
  time += 2500;
  player.tick(false);
  assert.equal(started, 1);
  card.dispose();
});

import test from 'node:test';
import assert from 'node:assert/strict';
import * as chapter from '../chapters/kafli6.js';
import { playUnattended } from './chapter-harness.mjs';
import { createSave, defaultChapter, mountainCheckpoint, MOUNTAIN, STORY_COMPLETE } from '../engine/save.js';
import { chapterDone, storyChapter } from '../engine/book/map-chapters.js';
import { MELODY, GROUPS } from '../chapters/kafli5-song.js';
import { tuneFor } from '../chapters/kafli6-score.js';
import { printEdge } from '../chapters/kafli6-effects.js';
import { printOutline } from '../world/props/mud-prints.js';

const toMountain = (save) =>
  ['k1_kambedla', 'k2_uggedla', 'k2_thorsedla', 'k4_flugedla', 'k5_sloedla'].forEach(save.addStar);
const star = 'k6_gramedla';

test('the sixth star belongs to the child straight away, the story stays on the mountain until the summit', () => {
  const save = createSave(null);
  toMountain(save);
  const check = (next) => {
    assert.equal(mountainCheckpoint(save.get()), next);
    assert.equal(defaultChapter(save), 'kafli6');
    assert.equal(storyChapter(save), 'kafli6');
    assert.equal(chapterDone('kafli6', save), false);
  };
  check(null);
  for (const key of ['ford', 'slope', 'prints', 'call', 'meet']) {
    save.addSeen(MOUNTAIN[key]);
    check(key);
  }
  save.addSeen(MOUNTAIN.climb);
  check('meet'); // interrupted during the star's flight
  save.addStar(star);
  check('climb');
  save.addSeen(MOUNTAIN.top);
  assert.equal(mountainCheckpoint(save.get()), null);
  assert.equal(defaultChapter(save), 'hatid');
  assert.equal(storyChapter(save), 'hatid');
  assert.equal(chapterDone('kafli6', save), true);
});

test('older saves with six stars and completed stories never revisit the climb by mistake', () => {
  const save = createSave(null);
  toMountain(save);
  save.addStar(star);
  assert.equal(defaultChapter(save), 'hatid');
  assert.equal(mountainCheckpoint(save.get()), null);
  for (const id of ['hatid', STORY_COMPLETE]) {
    assert.equal(mountainCheckpoint({ stars: [star], seen: [MOUNTAIN.climb, id] }), null);
  }
});

test('Grameðla recognises up to six notes, with repetitions, and knows the pond song without a recording', () => {
  assert.deepEqual(tuneFor([]), MELODY[3]);
  assert.deepEqual(tuneFor(undefined), MELODY[3]);
  const notes = [4, 0, 0, 1, 2, 3, 2, 1];
  assert.deepEqual(
    tuneFor(notes),
    notes.slice(0, 6).map((i) => GROUPS[i])
  );
  assert.equal(notes.length, 8);
});

test('the traced light follows the actual three-toed mud print', () => {
  const edge = printEdge(),
    outline = printOutline('theropod');
  assert.ok(edge.length > 120);
  for (const [x, y] of edge) assert.ok(Math.abs(outline(x, y)) < 0.002);
});

for (const [key, scene, location] of [
  ['ford', 2, 'ardalur'],
  ['slope', 3, 'hlid'],
  ['prints', 4, 'sky'],
  ['call', 5, 'sky'],
]) {
  test('a fresh page resumes directly at ' + key, async () => {
    const { task, world, director } = await playUnattended(chapter, {
      shaped: true,
      limit: 7,
      seeking: false,
      aspect: 0.58,
      savedWith(save) {
        toMountain(save);
        save.addSeen(MOUNTAIN[key]);
      },
    });
    const c = world.chapterState;
    assert.equal(task.failed, false, task.error?.stack);
    assert.equal(c.resume, key);
    assert.equal(world.chapterTimeline[0].scene, scene);
    assert.equal(world.location, location);
    assert.ok(c.riding);
    assert.deepEqual(director.warnings, []);
  });
}

for (const collected of [false, true]) {
  test(
    'reloading ' + (collected ? 'after' : 'before') + ' the sixth star lands still takes Egill to the summit exactly once',
    async () => {
      const { task, world, save, director, book } = await playUnattended(chapter, {
        shaped: true,
        limit: 196,
        onFrame({ world }) {
          world.gameInvite ??= { open(id) { assert.fail('Unexpected invitation on the summit: ' + id); } };
        },
        seeking: false,
        savedWith(s) {
          toMountain(s);
          s.setTune([4, 1, 1, 0, 3, 2, 4, 0]);
          s.addSeen(MOUNTAIN.meet);
          s.addSeen(MOUNTAIN.climb);
          if (collected) s.addStar(star);
        },
      });
      const c = world.chapterState,
        events = (type) => c.chapterLog.filter((e) => e.type === type);
      assert.equal(task.failed, false, task.error?.stack);
      assert.ok(task.done);
      assert.equal(c.resume, collected ? 'climb' : 'meet');
      assert.equal(events('echoStar').length, collected ? 0 : 1);
      if (!collected) assert.deepEqual(events('herTune')[0].notes, tuneFor(save.getTune()));
      assert.equal(events('seated').length, 1);
      assert.equal(events('tramped').length, 1);
      assert.deepEqual(book.played, []);
      assert.equal(book.opened.at(-1)[0], 'map');
      assert.equal(save.get().stars.length, 6);
      assert.equal(save.getTune().length, 8);
      assert.equal(defaultChapter(save), 'hatid');
      assert.deepEqual(director.warnings, []);
    }
  );
}

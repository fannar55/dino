import test from 'node:test';
import assert from 'node:assert/strict';
import { createSave, FESTIVAL, STORY_COMPLETE, starPoints, defaultChapter } from '../engine/save.js';
import { MAP_CHAPTERS } from '../engine/book/map-chapters.js';
import * as festival from '../chapters/hatid.js';
import { conductor, pitchOf } from '../chapters/stjornusmidja.js';
import { BEAT } from '../chapters/hatid-score.js';
import { playUnattended } from './chapter-harness.mjs';

const all = (save) => MAP_CHAPTERS.forEach((row) => save.addStar(row.star));

test('the book keeps a bounded drawing from the iframe without losing progress from another tab', () => {
  let raw = null;
  const storage = {
    getItem: () => raw,
    setItem: (key, next) => {
      raw = next;
    },
  };
  const parent = createSave(storage),
    frame = createSave(storage);
  all(parent);
  const points = [
    [0, 0.2],
    [0.5, 0.3],
    [0.95, 0.65],
  ];
  frame.setConstellation([...points, [1], null, [0, NaN], [-1, 0.4], [1, '1'], [1, 1, 1]]);
  parent.addSeen('hatid');
  parent.setTune([1, 0, 3]);
  const reopened = createSave(storage);
  assert.deepEqual(reopened.getConstellation(), points);
  assert.equal(reopened.get().stars.length, 6);
  assert.deepEqual(reopened.getTune(), [1, 0, 3]);
  points[0][0] = 0.9;
  parent.getConstellation()[1][0] = 0;
  assert.deepEqual(parent.getConstellation()[0], [0, 0.2]);
  assert.deepEqual(parent.getConstellation()[1], [0.5, 0.3]);
  assert.equal(starPoints(Array(22).fill([0.3, 0.4])).length, 16);
  frame.setConstellation([]);
  assert.deepEqual(parent.getConstellation(), []);
  assert.ok(parent.get().seen.includes('hatid'));
});

test('higher stars sound higher and conducting does not double-play notes on a paused beat', () => {
  assert.ok(pitchOf([0.4, 0.15]) > pitchOf([0.4, 0.95]));
  const heard = [];
  const music = conductor((i, n) => heard.push([i, n]));
  music.step(0.01);
  assert.deepEqual(heard, [
    [0, 0],
    [5, 0],
  ]);
  music.toggle(0);
  music.toggle(2);
  assert.deepEqual(heard.pop(), [2, 0]);
  music.pause();
  const t = music.beat;
  music.step(10);
  assert.equal(music.beat, t);
  music.pause();
  music.step(0);
  assert.equal(heard.length, 2);
  music.step(2 * BEAT);
  assert.deepEqual(heard.slice(2), [
    [5, 0],
    [2, 3],
  ]);
});

for (const [part, marker] of Object.entries(FESTIVAL)) {
  test('save at ' + part + ' resumes in place without awarding an ending or restarting the arrival', async () => {
    const run = await playUnattended(festival, {
      limit: 5,
      seeking: false,
      shaped: true,
      savedWith(save) {
        all(save);
        for (const id of Object.values(FESTIVAL)) {
          save.addSeen(id);
          if (marker === id) break;
        }
        if (part === 'ride') save.addSeen('hatid');
        assert.equal(defaultChapter(save), 'hatid');
      },
    });
    assert.equal(run.task.failed, false, String(run.task.error?.stack));
    const c = run.world.chapterState;
    assert.equal(c.chapterLog.find((e) => e.type === 'resume')?.section, part);
    assert.equal(
      c.chapterLog.some((e) => e.type === 'arrive'),
      false
    );
    if (part === 'ride') assert.ok(c.rideStart != null);
    else assert.equal(c.scene, part);
    assert.equal(c.inParty, part === 'party');
    assert.ok(!run.save.get().seen.includes(STORY_COMPLETE));
    assert.deepEqual(run.director.warnings, []);
  });
}

test('one tap greets the flyer and no other cinematic is interrupted', async () => {
  let tapped = false,
    waved = false;
  const run = await playUnattended(festival, {
    limit: 14,
    seeking: false,
    shaped: true,
    onFrame({ world, pointer }) {
      const c = world.chapterState;
      if (c?.shotLabel === 'wave_back') waved = true;
      if (tapped || !c?.visitor || c.s.time - c.visitor.at < 2.45) return;
      tapped = true;
      for (const part of ['head', 'body']) pointer.tap('hello-flugedla-' + part, { x: 480, y: 270 });
    },
  });
  assert.equal(run.task.failed, false, String(run.task.error?.stack));
  const c = run.world.chapterState;
  assert.equal(c.chapterLog.filter((e) => e.type === 'hello').length, 1);
  assert.ok(waved);
  assert.notEqual(c.shotLabel, 'wave_back');
  assert.equal(c.seat.grips.right.weight, 1);
  assert.equal(c.scene, 'arrival');
});

test('neither a jumped chapter nor a finished story skips to a checkpoint', () => {
  const journal = { stars: [], hasSeen: (id) => id === FESTIVAL.party };
  assert.equal(festival.festivalCheckpoint(journal), null);
  journal.stars = MAP_CHAPTERS.map((row) => row.star);
  assert.equal(festival.festivalCheckpoint(journal), 'party');
  journal.hasSeen = () => true;
  assert.equal(festival.festivalCheckpoint(journal), null);
});

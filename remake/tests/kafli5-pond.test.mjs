import test from 'node:test';
import assert from 'node:assert/strict';
import * as chapter from '../chapters/kafli5.js';
import { playUnattended } from './chapter-harness.mjs';
import { actionAt } from '../chapters/kafli5-magic.js';
import { around } from '../chapters/kafli5-pool.js';
import { FAR_POOL } from '../chapters/kafli4-route.js';
import { MELODY, TEMPO } from '../chapters/kafli5-song.js';
import { POND, TUNE_LENGTH, pondCheckpoint, createSave, defaultChapter } from '../engine/save.js';
import { chapterDone, storyChapter } from '../engine/book/map-chapters.js';

const toPool = save => ['k1_kambedla', 'k2_uggedla', 'k2_thorsedla', 'k4_flugedla'].forEach(save.addStar);
const star = 'k5_sloedla';

test('a visit to the pool resumes each phrase, the show, the star and the roar in order', () => {
  const save = createSave(null);
  toPool(save);
  const check = next => {
    assert.equal(pondCheckpoint(save.get()), next);
    assert.equal(defaultChapter(save), 'kafli5');
    assert.equal(storyChapter(save), 'kafli5');
    assert.equal(chapterDone('kafli5', save), false);
  };
  check(null);
  for (const [i, id] of POND.phrases.entries()) {
    save.addSeen(id);
    check(i + 1);
  }
  save.addSeen(POND.concert);
  check('concert');
  save.addSeen(POND.thanks);
  check('star');
  save.addStar(star);
  check('west');
  save.addSeen(POND.heard);
  assert.equal(storyChapter(save), 'kafli6');
  assert.equal(chapterDone('kafli5', save), true);
  const old = createSave(null);
  toPool(old);
  old.addStar(star);
  assert.equal(storyChapter(old), 'kafli6');
  assert.equal(pondCheckpoint(old.get()), null);
});

test('the book and its music frame keep a shared score without erasing any progress', () => {
  let raw = JSON.stringify({ tune: [0, -1, 0.1, '1', 42, null, 2, 4], stars: [star] });
  const storage = { getItem: () => raw, setItem: (key, value) => { raw = value; } };
  const page = createSave(storage), frame = createSave(storage);
  assert.deepEqual(frame.getTune(), [0,2,4]);
  const tune = Array.from({ length: 19 }, (_, i) => i % 5);
  frame.setTune(tune);
  page.addSeen('pond-play');
  page.getTune().pop();
  assert.deepEqual(page.getTune(), tune.slice(0, TUNE_LENGTH));
  assert.deepEqual(createSave(storage).getTune(), page.getTune());
  frame.setTune([]);
  assert.deepEqual(page.getTune(), []);
  assert.equal('tune' in JSON.parse(raw), false);
  assert.deepEqual(frame.get().stars, [star]);
  assert.deepEqual(frame.get().seen, ['pond-play']);
});

const resume = (seen, options = {}) => playUnattended(chapter, {
  savedWith(save) { toPool(save); seen.forEach(save.addSeen); },
  shaped: true, limit: 12, ...options,
});

test('a knock on the glowing water gets a musical answer and draws her out of the reeds', async () => {
  let knocked = null;
  const { task, world } = await resume([], {
    limit: 40, seeking: false,
    onFrame({world,pointer}) {
      const c = world.chapterState;
      if (!c?.aims.reed || knocked) return;
      const [x,z] = around(232,21);
      world.camera.updateMatrixWorld(true);
      const p = new world.THREE.Vector3(x,FAR_POOL.level,z).project(world.camera);
      knocked = c.s.time;
      pointer.tap(null, {x: 640*(1+p.x), y: 400*(1-p.y)});
    },
  });
  assert.equal(task.failed, false, task.error?.stack);
  const log = world.chapterState.choirLog;
  assert.equal(log.find(e => e.type === 'knock')?.group, MELODY[0][0]);
  const peek = log.find(e => e.type === 'peek');
  assert.ok(peek?.tapped && peek.at > knocked + .45 && peek.at < knocked + 1);
});

test('a child can play the highlighted notes themselves after resuming upright', async () => {
  let taps = 0;
  const { task, world, save, director } = await resume([POND.phrases[0]], {
    aspect: .56, limit: 5,
    onFrame({world,pointer}) {
      const c = world.chapterState;
      const target = pointer.targets.get('pond-note');
      if (!target || !c.choir?.state().waiting) return;
      const v = target.point.clone().project(world.camera);
      assert.ok(Math.abs(v.x) < .96 && Math.abs(v.y) < .96);
      pointer.tap('pond-note');
      taps++;
    },
  });
  assert.equal(task.failed, false, task.error?.stack);
  assert.equal(taps, 3);
  assert.deepEqual(world.chapterState.choirLog.filter(e => e.type === 'tap' && e.counted).map(e => e.group), MELODY[1]);
  assert.ok(save.get().seen.includes(POND.phrases[1]));
  assert.deepEqual(director.warnings, []);
});

test('a tap on an earned stamp demonstrates the whole phrase again, then accepts the remaining three rapid touches', async () => {
  let step = 0, last = -Infinity;
  const { task, world, director } = await resume(POND.phrases.slice(0, 2), {
    limit: 13,
    onFrame({world,pointer}) {
      const c = world.chapterState;
      if (!c?.choir || !c.choir.state().waiting || c.clock - last < .4 - 1e-6) return;
      if (step === 1) {
        assert.ok(pointer.targets.has('pond-replay-0'));
        pointer.tap('pond-replay-0');
      } else if (step < 5) {
        pointer.tap('choir-' + MELODY[2][step ? step-1 : 0]);
      }
      step++;
      last = c.clock;
    },
  });
  assert.equal(task.failed, false, task.error?.stack);
  const log = world.chapterState.choirLog;
  assert.deepEqual(log.filter(e => e.type === 'show').map(e => e.group), [...MELODY[2], ...MELODY[2]]);
  assert.deepEqual(log.filter(e => e.type === 'replay').map(e => e.stamps), [1]);
  assert.deepEqual(log.filter(e => e.type === 'sing' && e.counted).map(e => e.group), MELODY[2]);
  assert.deepEqual(log.filter(e => e.type === 'echo').map(e => e.group), MELODY[2]);
  assert.deepEqual(director.warnings, []);
});

test('the third phrase starts with her four notes, already out in the water', async () => {
  const { task, world, director } = await resume(POND.phrases.slice(0,2), { limit: 6 });
  const c = world.chapterState;
  assert.equal(task.failed, false, task.error?.stack);
  assert.equal(c.her.step, 2);
  assert.deepEqual(c.choirLog.filter(e => e.type === 'show').map(e => e.group), MELODY[2]);
  assert.equal(c.choir.state().waiting, true);
  assert.deepEqual(director.warnings, []);
});

test('after the final phrase she plays her solo before the first downbeat', async () => {
  const { task, world, director } = await resume(POND.phrases, { limit: 39 });
  assert.equal(task.failed, false, task.error?.stack);
  const c = world.chapterState;
  assert.ok(c.songStart > 9);
  assert.equal(c.choir, undefined);
  assert.deepEqual(director.warnings, []);
});

test('restarting at the concert accepts the call on the next beat without repeating the task', async () => {
  let tapped = false;
  const { task, world, director } = await resume([POND.concert], {
    limit: 25,
    onFrame({world, pointer}) {
      const c = world.chapterState;
      if (!tapped && c?.video?.setBeat >= 40.1) {
        tapped = true;
        pointer.tap(null);
      }
    },
  });
  assert.equal(task.failed, false, task.error?.stack);
  const c = world.chapterState;
  const calls = c.choirLog.filter(e => e.type === 'answer');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].action, 'clap');
  assert.equal(calls[0].beat, 41);
  assert.ok(Math.abs((c.jam.when - c.songStart)*TEMPO.bpm/60 - 41) < .15);
  assert.equal(actionAt(365), 'freeze');
  assert.equal(actionAt(208), 'click');
  assert.equal(actionAt(306), 'again');
  assert.equal(actionAt(296), 'jump');
  assert.equal(actionAt(389), 'jump');
  assert.equal(actionAt(404), 'yes');
  assert.equal(actionAt(424), 'again');
  assert.equal(actionAt(414), 'higher');
  assert.equal(actionAt(475), null);
  assert.deepEqual(director.warnings, []);
});

for (const gotStar of [false, true]) {
  test('the pool resumes ' + (gotStar ? 'after' : 'before') + ' the star and the roar sounds once', async () => {
    const { task, world, save, director } = await resume([POND.thanks], {
      limit: 65,
      savedWith(s) {
        toPool(s);
        s.addSeen(POND.thanks);
        if (gotStar) s.addStar(star);
      },
    });
    const c = world.chapterState;
    assert.equal(task.failed, false, task.error?.stack);
    assert.ok(task.done);
    assert.equal(c.choirLog.filter(e => e.type === 'musicStar').length, gotStar ? 0 : 1);
    assert.equal(c.choirLog.filter(e => e.type === 'roar').length, 1);
    assert.deepEqual(director.warnings, []);
    assert.equal(save.get().stars.length, 5);
    assert.equal(defaultChapter(save), 'kafli6');
  });
}

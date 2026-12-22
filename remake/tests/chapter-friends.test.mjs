// Run real scripts, actors, voices' metadata, saves and camera. Only the
// picture buttons are a stand-in. Always select the first remaining topic.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as kafli1 from '../chapters/kafli1.js';
import * as kafli2 from '../chapters/kafli2.js';
import * as kafli3 from '../chapters/kafli3.js';
import * as hatid from '../chapters/hatid.js';
import { playUnattended } from './chapter-harness.mjs';
import { FakeDocument } from './fake-dom.mjs';
import { playPlates } from '../chapters/kafli1-fx.js';
import { plateTune, remembers } from '../engine/friends/memory.js';

async function visit(mod, options = {}) {
  const calls = [];
  let open = 0;
  const { chapter } = mod;
  const script = function* (s) {
    const world = s.actor('egill').raw.world;
    world.friendTalk = {
      open({ items }) {
        assert.equal(open++, 0);
        const choice = items[0].id;
        calls.push(choice);
        return { choice, close() { open--; } };
      },
    };
    yield* chapter.script(s);
  };
  const run = await playUnattended({ ...mod, chapter: { ...chapter, script } }, {
    seeking: false, shaped: mod !== kafli1, ...options,
  });
  assert.equal(open, 0);
  assert.ifError(run.task.error);
  for (const id of calls) assert.ok(remembers(run.save, id), 'missing memory for ' + id);
  const lines = run.seen.said.map(({ id }) => id?.audio ?? id);
  return { ...run, linesById: run.lines, lines, calls };
}

test('the snail remembers waiting, and only the three played plates reach the save', async () => {
  const notes = [2, 1, 0, 1];
  const counts = new Set();
  const oakViews = [];
  let next = 0, found = false;
  const run = await visit(kafli1, {
    limit: 900,
    onFrame({ t, pointer, shot, world }) {
      if (shot === 'waitingOak') {
        const [x, z] = kafli1.chapter.locations.rjodur.layout.landmarkTrees[0].position;
        const top = new world.THREE.Vector3(x, 35, z).project(world.camera);
        const foot = new world.THREE.Vector3(x, 0, z).project(world.camera);
        oakViews.push({ top, foot, heading: world.actors.get('egill').heading });
      }
      if (!found && shot === 'rideAway') { pointer.tap('snail'); found = true; }
      const strip = world.page.body.querySelector('.k1-notes');
      if (strip) counts.add(strip.querySelectorAll('.k1-bloom').length);
      if (notes.length && t > next && pointer.targets.has('k1-plate-2-1')) {
        pointer.tap('k1-plate-' + notes.shift() + '-1');
        next = t + .26;
      }
    },
  });
  assert.deepEqual(run.calls, ['mosi_wait', 'mosi_alone', 'mosi_festival', 'kambedla_song', 'kambedla_party', 'kambedla_tickle']);
  const { cuts, said } = run.seen;
  const at = cuts.findIndex(c => c.shot === 'waitingOak');
  const line = said.find(l => l.id?.audio === 'fq_mosi_wait');
  assert.ok(at >= 0 && cuts[at].at <= line.at);
  assert.equal(cuts[at + 1].shot, 'choice');
  assert.ok(cuts[at + 1].at >= line.at + run.linesById.fq_mosi_wait.duration);
  assert.ok(oakViews.some(v => Math.cos(v.heading * Math.PI / 180) > .95), 'Egill turns to the tree');
  assert.ok(oakViews.every(({ top, foot }) =>
    top.z < 1 && Math.abs(top.x) < .8 && top.y < 1 && foot.y > -.72 && top.y - foot.y > 1.2));
  assert.ok(Math.cos(oakViews.at(-1).heading * Math.PI / 180) < -.7, 'he faces Mosi again');
  assert.deepEqual(run.lines.filter(id => id?.includes?.('_snail')), ['fq_egill_snail', 'fq_mosi_snail', 'k1_egill_snail']);
  assert.deepEqual(plateTune(run.save), [1, 0, 1]);
  assert.deepEqual([...counts], [0, 1, 2, 3]);
  assert.equal(run.world.page.body.querySelector('.k1-notes'), null);
  assert.ok(run.lines.includes('k1_egill_yes'));
  assert.ok(run.lines.includes('k1_kambedla_accept'));
});

test('a later visit plays back the keepsake, leaving the instrument free for the child', () => {
  const page = new FakeDocument(), log = [], taps = new Map();
  const c = {
    reduced: true, world: { page, effects: new Set() }, glow: { setRowColour() {} },
    s: {
      time: 0, target() {}, onTap(key, handler) { taps.set(key, handler); return () => taps.delete(key); },
      sfx(name, { index }) { if (name === 'plateNote') log.push(index); },
      after(dt, script) { for (const wait of script()) this.time += wait; },
      wait(dt) { return dt; },
    },
  };
  const instrument = playPlates(c, { remembered: [2, 0, 2] });
  assert.equal(page.body.querySelector('.k1-notes').querySelectorAll('.k1-bloom').length, 3);
  instrument.invite();
  assert.deepEqual(log, [2, 0, 2]);
  assert.equal(c.tune, undefined);
  taps.get('k1-plate-1-0')();
  assert.deepEqual(c.tune, [1]);
  instrument.stop();
  assert.equal(taps.size, 0);
  assert.equal(page.body.querySelector('.k1-notes'), null);
});

test('the promised seat comes after the invitation to fish, without taking two turns at the splash', async () => {
  const run = await visit(kafli2, { limit: 720 });
  assert.deepEqual(run.calls, ['uggedla_frog', 'uggedla_seat', 'uggedla_fish']);
  assert.deepEqual(run.lines.filter(id => /whereseat|_seat|_nose|uggedla_help|_wetter|_egill_splash/.test(id)), [
    'fq_egill_whereseat', 'fq_uggedla_seat', 'k2_uggedla_help', 'fq_egill_seat', 'fq_mosi_seat', 'fq_mosi_nose',
  ]);
  assert.ok(run.seen.cuts.some(c => c.shot === 'Litli farþeginn'));
  assert.ok(run.seen.cuts.some(c => c.shot === 'ferry_back'));
});

test('Þórseðla demonstrates the double blink and honours a slow start, then reaches full height', async () => {
  const speeds = [];
  let leaf;
  const run = await visit(kafli3, {
    limit: 500,
    onFrame({ world }) {
      const c = world.chapterState;
      if (!leaf && !speeds.length) leaf = world.scene.children.find(m => m.name === 'Fyrsta laufið');
      if (c?.phase === 'lifting') speeds.push(c.lift.action.getEffectiveTimeScale());
    },
  });
  assert.deepEqual(run.calls, ['thorsedla_high', 'thorsedla_slow', 'thorsedla_blink']);
  const replies = run.seen.cuts.filter(c => c.shot === 'fen_eyes' || c.shot === 'fen_shoulder');
  assert.deepEqual(replies.slice(-3).map(c => c.shot), ['fen_shoulder', 'fen_eyes', 'fen_shoulder']);
  assert.ok(replies.at(-1).at - replies.at(-2).at > 15, 'hold one frame for the leaf, both blinks and the reply');
  assert.ok(run.lines.includes('fq_thorsedla_blink'));
  assert.ok(run.lines.includes('k2_egill_yes'));
  assert.ok(leaf);
  assert.equal(leaf.parent, null);
  assert.ok(speeds[0] < .5);
  assert.equal(speeds.at(-1), 1);
  assert.ok(run.world.chapterTimeline.some(row => row.scene === 'dalur'));
});

test('each reunion fits before the next greeting, and the snail can be touched while riding the giant', async () => {
  let tapped = false;
  const run = await visit(hatid, {
    limit: 102,
    seenBefore: ['bird/fifa', 'thorsedla_blink', 'kambedla_song', 'plates/201', 'mosi_alone', 'uggedla_frog', 'answer/mosi', 'gramedla_softer'].map(id => 'friend/' + id),
    onFrame({ pointer }) {
      if (!tapped && pointer.targets.has('hello-snail')) {
        pointer.tap('hello-snail');
        tapped = true;
      }
    },
  });
  assert.ok(tapped);
  assert.ok(!run.pointer.targets.has('hello-snail'));
  assert.ok(run.seen.cuts.some(c => c.shot === 'ljósflugumál'));
  assert.ok(run.seen.cuts.some(c => c.shot === 'svar Egils'));
  assert.ok(run.seen.cuts.some(c => c.shot === 'sætið'));
  assert.deepEqual(run.soundLog.filter(x => x.name === 'plateNote').map(x => x.detail.index), [2, 0, 1]);
  assert.deepEqual(run.lines.filter(id => id?.startsWith?.('fq_')), [
    'fq_egill_hi_fifa', 'fq_egill_mysong', 'fq_kambedla_remember',
  ]);
  const { said } = run.seen;
  for (const [i, line] of said.entries()) {
    if (!line.id?.audio?.startsWith('fq_')) continue;
    assert.ok(said[i + 1].at >= line.at + run.linesById[line.id.audio].duration, 'overlap at ' + line.id.audio);
  }
  assert.ok(run.lines.includes('h_egill_everyone'));
});

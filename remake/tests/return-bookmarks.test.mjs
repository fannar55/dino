import test from 'node:test';
import assert from 'node:assert/strict';
import { createSave, defaultChapter, GLADE, FERRY, POND, ferryCheckpoint, pondCheckpoint } from '../engine/save.js';
import { chapterDone, chapterAsked, storyChapter, MAP_CHAPTERS } from '../engine/book/map-chapters.js';
import { playUnattended } from './chapter-harness.mjs';
import * as pond from '../chapters/kafli5.js';
import { CAMERA, danceBeatAt } from '../chapters/kafli5-video.js';
import { SONG } from '../chapters/kafli5-set.js';

const fill = (save, n, markers = []) => {
  for (const { star } of MAP_CHAPTERS.slice(0, n)) save.addStar(star);
  for (const marker of markers) save.addSeen(marker);
};

test('only an armed star waits for a decision, and the ferry ticket is not a landing', () => {
  for (const [n, flags] of [[1, GLADE], [2, FERRY], [5, POND]]) {
    const save = createSave(null);
    const row = MAP_CHAPTERS[n - 1];
    fill(save, n);
    assert.equal(defaultChapter(save), 'kafli' + (n + 1), 'older stars keep their place');
    save.addSeen(flags.invitation);
    assert.equal(storyChapter(save), row.chapter);
    assert.equal(chapterDone(row.chapter, save), false);
    assert.equal(chapterAsked(row.place, save, row.chapter), null);
    assert.equal(chapterAsked(row.place, save, n === 1 ? 'kafli2' : 'kafli1'), row);
    if (n === 2) {
      save.addSeen('k2-ferry-crossed');
      assert.equal(ferryCheckpoint(save.get()), 'ferry');
      save.addSeen(FERRY.landed);
      assert.equal(ferryCheckpoint(save.get()), 'invite');
    }
    if (n === 5) {
      save.addSeen(POND.thanks);
      assert.equal(pondCheckpoint(save.get()), 'invite');
    }
    save.addSeen(flags.answered);
    if (n === 5) {
      assert.equal(pondCheckpoint(save.get()), 'west');
      save.addSeen(POND.heard);
    }
    assert.equal(chapterDone(row.chapter, save), true);
    assert.equal(defaultChapter(save), 'kafli' + (n + 1));
  }
});

for (const [n, id, markers, play] of [
  [1, 'eitt', [GLADE.invitation], true],
  [1, 'eitt', [GLADE.invitation], false],
  [2, 'veiddu', [FERRY.invitation], true],
  [2, 'veiddu', [FERRY.invitation, 'k2-ferry-crossed'], false],
  [2, 'veiddu', [FERRY.invitation, 'k2-ferry-crossed', FERRY.landed], true],
  [5, 'sloedla', [POND.concert, POND.thanks, POND.invitation], false],
  [5, 'sloedla', [POND.concert, POND.thanks, POND.invitation], true],
]) {
  test('resume ' + id + ' at ' + markers.at(-1) + ', then ' + (play ? 'play' : 'continue'), async () => {
    let active, card, save;
    const offered = [];
    const mod = await import('../chapters/kafli' + n + '.js');
    const run = await playUnattended(mod, {
      seeking: false, shaped: n > 1, limit: 125,
      savedWith(slot) { save = slot; fill(slot, n, markers); },
      onFrame({ stage, book, world }) {
        const s = stage.s;
        if (!world.gameInvite) {
          const launch = book.playGame.bind(book);
          book.playGame = (game, options) => {
            assert.equal(defaultChapter(save), n === 5 ? 'kafli5' : 'kafli' + (n + 1), 'choice saved before the game opens');
            if (n === 5) assert.equal(pondCheckpoint(save.get()), 'west', 'the roar is still to come');
            launch(game, options);
            active = { isOpen: true, end: s.time + .6 };
            return active;
          };
          world.gameInvite = {
            open(game) {
              offered.push(game);
              assert.equal(defaultChapter(save), 'kafli' + n);
              if (n === 2) {
                assert.equal(ferryCheckpoint(save.get()), 'invite');
                const c = world.chapterState;
                assert.ok(c.land && c.riding && !c.backSeat);
                assert.ok(c.mosi.raw.root.position.x > 47);
                assert.ok(c.uggedla.raw.root.position.x > 39);
              }
              card = { ready: Infinity, choice: null, reveal() { this.ready = s.time + .5; }, close() { card = null; } };
              return card;
            },
          };
        }
        if (card && s.time >= card.ready) card.choice = play ? id : 'continue';
        if (active && s.time >= active.end) active.isOpen = false;
      },
    });
    assert.ok(run.task.done && !run.task.failed, run.task.error?.stack);
    assert.deepEqual(run.director.warnings, []);
    assert.deepEqual(offered, [id]);
    assert.equal(defaultChapter(run.save), 'kafli' + (n + 1));
    assert.equal(run.save.get().stars.length, n);
    if (n === 2) {
      assert.equal(run.seen.spoken.has('k2_uggedla_aboard'), !markers.includes(FERRY.landed));
      assert.ok(run.seen.spoken.has('k2_uggedla_berries'));
      assert.equal(run.save.get().seen.filter(m => m === 'k2-ferry-crossed').length, 1);
    }
    assert.ok(!['k1_mosi_star', 'k2_mosi_second', 'k5_mosi_star'].some(line => run.seen.spoken.has(line)));
  });
}

for (const { marker, beat, id } of pond.CONCERT_RETURNS) {
  test('resume the set on ' + id + ' with a four-beat count, matching camera, song and dancers', async () => {
    const seconds = 60 / SONG.bpm;
    const final = id === 'lastchorus';
    const run = await playUnattended(pond, {
      seeking: false, shaped: true, limit: final ? 115 : 5, reduced: id === 'freeze',
      pauses: [{ at: .83, seconds: .5 }],
      savedWith(save) { fill(save, 4, [POND.concert, marker]); },
    });
    assert.ok(!run.task.failed, run.task.error?.stack);
    const c = run.world.chapterState;
    const count = run.soundLog.filter(x => x.name === 'concertCount');
    assert.deepEqual(count.map(x => x.detail.beat), [1, 2, 3, 4]);
    for (let i = 0; i < 4; i++) assert.ok(Math.abs(count[i].at - count[0].at - i * seconds) < .04);
    const set = c.choirLog.find(event => event.type === 'set');
    assert.ok(Math.abs(set.at - count[0].at - 4 * seconds) < .04);
    assert.equal(c.choirLog.find(event => event.type === 'section').id, id);
    assert.equal(c.choirLog.find(event => event.type === 'cut').shot, CAMERA.find(x => x.beat === beat).cut);
    assert.ok(!c.choirLog.some(event => event.type === 'videoError'));
    assert.deepEqual(run.director.warnings, []);
    if (final) {
      assert.ok(run.task.done && run.save.get().stars.includes('k5_sloedla'));
      assert.equal(defaultChapter(run.save), 'kafli6');
    } else {
      assert.ok(c.video.setBeat >= beat);
      assert.ok(Math.abs(c.video.setBeat * seconds - c.song.position) < .05);
      assert.equal(c.video.beat, danceBeatAt(c.video.setBeat).beat);
    }
  });
}

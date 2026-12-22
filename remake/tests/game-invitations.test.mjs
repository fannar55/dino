import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { playUnattended } from './chapter-harness.mjs';
import { inviteGame } from '../chapters/game-invitations.js';
import { createBook } from '../engine/book/book.js';
import { createJuniorFrame } from '../engine/yatzy-junior/frame.js';
import { createSave } from '../engine/save.js';
import { FakeDocument } from './fake-dom.mjs';

const stars = ['k1_kambedla', 'k2_uggedla', 'k2_thorsedla', 'k4_flugedla', 'k5_sloedla'];
const games = ['eitt', 'veiddu', 'hals', 'minnisspil', 'sloedla'];
const json = path => JSON.parse(fs.readFileSync(new URL('../assets/audio/' + path, import.meta.url), 'utf8'));
const lines = json('lines.json');
const source = json('leikbod/lines-source.json');

test('each invitation and the exit question have a real recording with mouth timing', () => {
  assert.equal(source.length, 8);
  for (const { id } of source) {
    const { src, duration, mouth } = lines[id];
    assert.equal(src, 'assets/audio/leikbod/' + id + '.mp3');
    assert.ok(duration > 1 && mouth.length > 10);
    assert.ok(fs.statSync(new URL('../' + src, import.meta.url)).size > 10000);
  }
  const exit = source.find(row => row.id === 'bod_haetta');
  assert.equal(exit.text, 'Viltu hætta?');
  assert.equal(exit.speaker, 'mosi');
  assert.match(exit.say, /haihta/);
});

for (const [index, gameId] of games.entries()) {
  test('chapter ' + (index + 1) + ' offers ' + gameId + ' at the right moment and waits for a decision', async () => {
    const mod = await import('../chapters/kafli' + (index + 1) + '.js');
    const offered = [];
    let card;
    let active;
    const run = await playUnattended(mod, {
      seeking: false, shaped: index > 0, limit: 1360,
      savedWith(save) { for (const star of stars.slice(0, index)) save.addStar(star); },
      onFrame({ stage, book, world, seen, director }) {
        const s = stage.s;
        if (!world.gameInvite) {
          const play = book.playGame.bind(book);
          book.playGame = (id, options) => {
            assert.ok(book.isOpen && book.tab === 'games');
            play(id, options);
            active = { isOpen: true, end: s.time + .6 };
            return active;
          };
          world.gameInvite = {
            open(id) {
              offered.push(id);
              if (!book.isOpen) {
                assert.equal(director.busy, false, 'the camera has settled before the choice opens');
                const who = { 'yatzy-junior': 'mosi', eitt: 'kambedla', veiddu: 'uggedla', hals: 'thorsedla', minnisspil: 'flugedla', sloedla: 'sloedla' }[id];
                const head = world.actors.get(who).headPosition().project(world.camera);
                assert.ok(head.z < 1 && Math.abs(head.x) < 1 && Math.abs(head.y) < 1, who + ' in the invitation');
              }
              if (id !== 'yatzy-junior') assert.ok(s.journal.stars.includes(stars[index]));
              if (id === 'veiddu') {
                const c = world.chapterState;
                assert.ok(c.land && c.crossing.done && c.riding && !c.backSeat);
                assert.ok(seen.spoken.has('k2_uggedla_berries'));
                assert.ok(!seen.spoken.has('k2_mosi_thanks_ugg'));
              }
              if (id === 'sloedla') assert.ok(!seen.spoken.has('k5_mosi_gramedla'));
              card = {
                id, choice: null, ready: Infinity,
                reveal() { this.ready = s.time + 2; },
                close() { card = null; },
              };
              return card;
            },
          };
        }
        if (card && s.time >= card.ready) {
          assert.equal(book.played.length, offered.length - 1);
          card.choice = card.id;
        }
        if (active && s.time >= active.end) active.isOpen = false;
      },
    });
    assert.ok(run.task.done && !run.task.failed, run.task.error?.stack);
    assert.deepEqual(offered, index === 0 ? ['yatzy-junior', 'eitt'] : [gameId]);
    assert.deepEqual(run.book.played, offered.map(id => [id,
      ['eitt', 'veiddu'].includes(id) ? { tutorial: true, story: true } : { tutorial: true }]));
    assert.equal(run.book.lockedTutorial, null);
    assert.equal(active.isOpen, false);
    const heard = run.seen.said.map(row => row.id).filter(line => line?.audio?.startsWith('bod_'));
    for (const { audio, text } of heard) assert.equal(text, source.find(row => row.id === audio)?.text);
    assert.deepEqual(heard.map(line => line.audio), [
      ['bod_mosi', 'bod_kambedla'], ['bod_uggedla'], ['bod_thorsedla'], ['bod_flugedla'],
      ['bod_sloedla', 'bod_sloedla_song'],
    ][index]);
    if (gameId === 'sloedla') assert.ok(run.seen.spoken.has('k5_mosi_gramedla'));
  });
}

test('declining does not play or mark a game, and Slóeðla can open either of her games', () => {
  for (const choice of ['continue', 'sloedla', 'tjornin']) {
    const events = [];
    const gameInvite = { open: () => ({ choice, reveal() {}, close() {} }) };
    const journal = {
      isOpen: false, lockTutorial() {}, open(tab) { events.push(tab); },
      playGame(id) { events.push(id); }, close() { events.push('closed'); },
    };
    const s = { journal, say() {}, wait() {}, sfx() {}, until: check => assert.ok(check()) };
    const task = inviteGame(s, { world: { gameInvite } }, 'sloedla', { flourish: function* () {} });
    for (const _ of task) { /* finish the supplied handles */ }
    assert.deepEqual(events, choice === 'continue' ? [] : ['games', choice, 'closed']);
  }
});

test('Mosi points to both actions after five seconds, touching either cancels him, and he only offers once', () => {
  for (const touched of [false,true]) {
    const hints = [], voices = [];
    const card = { touched, choice: null, reveal() {}, close() {}, hint(key) { hints.push(key); } };
    const c = { world: { gameInvite: { open: () => card } }, saying: 0 };
    let stops = 0;
    const s = {
      time: 0, journal: { isOpen: false, lockTutorial() {} }, sfx() {}, wait() {},
      until: check => check,
      say(who, line) {
        if (line.audio !== 'book_mosi_leikval') return;
        voices.push([who,s.time]);
        return { done: false, cancel() { stops++; } };
      },
    };
    const task = inviteGame(s,c,'veiddu');
    for (const check of task) {
      if (typeof check !== 'function') continue;
      while (!check()) {
        s.time += .25;
        if (s.time >= 7) card.touched = true;
        if (s.time >= 8) card.choice = 'continue';
        assert.ok(s.time < 9);
      }
    }
    assert.deepEqual(voices,touched ? [] : [['mosi',5]]);
    assert.equal(stops,touched ? 0 : 1);
    assert.deepEqual([...new Set(hints)],touched ? [] : ['play','next',null]);
  }
});

test('3D games respect the stars, mark their own entry, and ask before closing, unlike movies', () => {
  const save = createSave(null);
  const win = new EventTarget();
  win.location = { search: '' };
  let confirm;
  const book = createBook(new FakeDocument(['book']), { save, win, confirmExit: done => { confirm = done; } });
  book.open('games');
  book.lockTutorial('none');
  for (const id of ['eitt', 'veiddu', 'hals', 'minnisspil', 'sloedla', 'unknown']) {
    assert.equal(book.playGame(id), null);
    assert.ok(!save.get().seen.includes(id));
  }
  assert.equal(book.playGame('tjornin'), null);
  assert.ok(!save.get().seen.includes('pond-play'));
  save.addStar(stars[4]);
  const player = book.playGame('tjornin');
  assert.ok(player.isOpen && save.get().seen.includes('pond-play'));
  assert.ok(!save.get().seen.includes('eitt'));
  player.requestClose();
  assert.ok(player.isOpen);
  confirm();
  assert.ok(!player.isOpen && book.isOpen);
  confirm = null;
  book.showPlayer.open({ chapter: 'fidrildi3d' });
  book.showPlayer.requestClose();
  assert.ok(!book.showPlayer.isOpen && !confirm);
});

test('the game frame survives a declined X or Escape and unloads only on confirmation', () => {
  const doc = new FakeDocument(['villa']);
  doc.getElementById('villa').hidden = true;
  const win = new EventTarget();
  win.location = { origin: 'https://test.invalid' };
  const prompts = [];
  const game = createJuniorFrame(doc, { win, confirmExit: (done, frame) => prompts.push({ done, frame }) });
  game.open();
  const iframe = doc.body.querySelector('iframe');
  doc.body.querySelector('.junior-close').dispatchEvent(new Event('click'));
  assert.ok(game.isOpen);
  const key = new Event('keydown');
  key.key = 'Escape';
  doc.dispatchEvent(key);
  assert.equal(prompts.length, 2);
  assert.ok(prompts.every(entry => entry.frame === iframe));
  assert.ok(game.isOpen);
  prompts[1].done();
  assert.ok(!game.isOpen);
});

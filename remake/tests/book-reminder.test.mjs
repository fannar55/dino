import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createBook } from '../engine/book/book.js';
import { parseCards } from '../engine/book/cards.js';
import { FIREFLY, TICKET, LEAF } from '../engine/book/keepsakes.js';
import { MAP_CHAPTERS } from '../engine/book/map-chapters.js';
import { offerBookReminder } from '../engine/book/reminder.js';
import { videoSeenId } from '../engine/book/videos.js';
import { createSave, STORY_COMPLETE } from '../engine/save.js';
import { createJournal, FLIGHT_SECONDS } from '../engine/scene/journal.js';
import { FakeDocument, pointerEvent } from './fake-dom.mjs';

const cards = parseCards(JSON.parse(fs.readFileSync(new URL('../assets/book/cards.json', import.meta.url), 'utf8')));

function rig(save = createSave(null)) {
  const doc = new FakeDocument(['book', 'journal-button', 'star-slots', 'journal-flights', 'journal-badge']);
  const root = doc.getElementById('book');
  const create = doc.createElement.bind(doc);
  doc.createElement = tag => {
    const node = create(tag);
    // Let the test signal actual playback independently of a play request.
    if (tag === 'video') Object.assign(node, { play() {}, pause() {} });
    return node;
  };
  const button = doc.getElementById('journal-button');
  const badge = doc.getElementById('journal-badge');
  const calls = [], stops = [], timers = new Map();
  const audio = {
    sfx() {}, stop() {},
    narrate(id) {
      calls.push(id);
      return { cancel() { stops.push(id); } };
    },
  };
  const book = createBook(doc, { cards, audio, save, onPause() {}, onPlay() {} });
  const journal = createJournal(doc, save, { book, audio });
  const win = Object.assign(new EventTarget(), {
    setTimeout(fn, ms) { timers.set(fn, ms); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  });
  const scene = { lineDuration: () => 4, say: (speaker, line) => {
    assert.equal(speaker, 'mosi');
    return audio.narrate(line.audio);
  } };
  function offer(chapter, quiet = () => true) {
    return offerBookReminder(doc, { chapter, save, book, audio, scene, quiet, win });
  }
  function advance() {
    for (const fn of [...timers.keys()]) if (timers.delete(fn)) fn();
  }
  function tap(el) {
    el.dispatchEvent(pointerEvent('pointerdown', { x: 10, y: 10 }));
    el.dispatchEvent(pointerEvent('pointerup', { x: 10, y: 10 }));
  }
  const clickBook = () => button.dispatchEvent(new Event('click'));
  const hints = () => calls.filter(id => id.startsWith('book_mosi_'));
  return { doc, root, book, journal, button, badge, save, offer, advance, audio, hints, stops, tap, clickBook };
}

test('the journal follows unread cards across the map, partial reading, reload and a second encounter', () => {
  const save = createSave(null);
  save.addFinding('frog');
  save.addFinding('turtle');
  const a = rig(save);
  assert.equal(a.badge.hidden, false);
  a.journal.open('map');
  a.journal.close();
  assert.equal(a.badge.hidden, false);
  a.clickBook();
  assert.ok(a.root.querySelector('.spread-turn.next.has-unseen'));
  a.book.openCard('frog');
  a.book.close();
  assert.equal(a.badge.hidden, false);
  const b = rig(save);
  assert.equal(b.badge.hidden, false);
  b.clickBook();
  assert.equal(b.book.spread, 2);
  b.book.openCard('turtle');
  b.book.close();
  assert.equal(b.badge.hidden, true);
  assert.equal(rig(save).badge.hidden, true);
  b.journal.addFinding('frog', null, { again: true });
  b.journal.update(FLIGHT_SECONDS + 0.1);
  assert.equal(b.badge.hidden, false);
  const c = rig(save);
  assert.equal(c.badge.hidden, false);
  c.clickBook();
  c.tap(c.root.querySelector('.tile[data-card="frog"]'));
  assert.equal(c.book.cardViewer.page, 6);
  c.book.close();
  assert.equal(c.badge.hidden, true);
  assert.equal(rig(save).badge.hidden, true);
});

test('a first tap on a frog already read through a chapter star also opens the new Fen page just once', () => {
  const a = rig();
  a.save.addStar('k1_kambedla');
  a.save.addSeen('frog');
  a.journal.addFinding('frog', null, { again: true });
  a.journal.update(FLIGHT_SECONDS + 0.1);
  a.clickBook();
  const frog = a.root.querySelector('.tile[data-card="frog"]');
  assert.ok(frog.classList.contains('new'));
  a.tap(frog);
  assert.equal(a.book.cardViewer.page, 6);
  assert.ok(!frog.classList.contains('new'));
  a.book.close();
  assert.equal(a.journal.addFinding('frog', null, { again: true }), false);
});

test('a map introduction stays new until the child touches the friend, and a replay pin needs no introduction', () => {
  const a = rig();
  a.journal.addPlace('fen');
  a.journal.update(FLIGHT_SECONDS + 0.1);
  assert.equal(a.badge.hidden, true, 'the Fen has no button');
  a.journal.addPlace('sloedla');
  a.journal.update(FLIGHT_SECONDS + 0.1);
  assert.equal(a.badge.hidden, false);
  a.clickBook();
  assert.equal(a.book.tab, 'map');
  const marker = a.root.querySelector('.map-marker[data-place="sloedla"]');
  assert.ok(marker.classList.contains('has-unseen'));
  a.tap(marker);
  assert.ok(a.save.get().seen.includes('map-place:sloedla'));
  assert.equal(a.badge.hidden, true);
  a.save.addPlace('flugedla');
  a.book.refresh();
  assert.ok(a.book.unreadTabs.includes('map'));
  a.save.addStar('k4_flugedla');
  a.book.refresh();
  assert.ok(!a.book.unreadTabs.includes('map'));
  a.book.close();
});

test('a new kind of sticker or a new song ticket points inside Safnið, a repeat win does not', () => {
  const a = rig();
  a.save.addSticker('junior');
  a.book.returnFromGame();
  assert.equal(a.badge.hidden, false);
  a.clickBook();
  assert.equal(a.book.tab, 'fossils');
  const awards = a.root.querySelector('.award-switch');
  assert.ok(awards.classList.contains('has-unseen'));
  a.tap(awards);
  assert.ok(a.save.get().seen.includes('sticker:yatzy-junior'));
  assert.equal(a.badge.hidden, true);
  a.book.close();
  a.save.addSticker('junior');
  a.book.returnFromGame();
  assert.equal(a.badge.hidden, true);
  a.save.addStar('k5_sloedla');
  a.save.addSticker('sloedla', { song: 'froskadjamm', stars: 4, best: 7, share: .9 });
  a.book.open('fossils', 'child');
  assert.ok(awards.classList.contains('has-unseen'));
  a.tap(awards);
  assert.ok(a.save.get().seen.includes('ticket:froskadjamm'));
  assert.ok(!a.book.unreadTabs.includes('fossils'));
  a.book.close();
});

test('a keepsake film stays new through a blocked start, while the firefly is read on opening', () => {
  for (const id of [TICKET, LEAF, FIREFLY]) {
    const save = createSave(null);
    save.addSeen(id);
    const a = rig(save);
    assert.equal(a.badge.hidden, false, id);
    a.clickBook();
    const item = a.root.findAll(node => node.getAttribute('data-keepsake') === id)[0];
    assert.ok(item.classList.contains('has-unseen'));
    a.tap(item);
    if (id !== FIREFLY) {
      assert.equal(a.badge.hidden, false);
      a.root.querySelector('.egill-letter-backdrop video').dispatchEvent(new Event('playing'));
    }
    assert.equal(item.classList.contains('has-unseen'), false);
    assert.equal(a.badge.hidden, true);
    a.book.close();
    assert.equal(rig(save).badge.hidden, true);
  }
});

test('Mosi can point directly at the ferry ticket when it is the only discovery left', () => {
  const a = rig();
  a.journal.seen(TICKET);
  a.journal.open('map');
  assert.deepEqual(a.book.unreadTabs, []);
  a.offer('kafli2');
  a.advance();
  assert.deepEqual(a.hints(), ['book_mosi_punktur']);
  assert.equal(a.root.querySelector('.egill-token.news-focus').getAttribute('data-keepsake'), TICKET);
  a.advance();
  assert.equal(a.root.querySelector('.news-focus'), null);
});

test('a game, a streamed movie and a fossil keep their own marks until opened', () => {
  const a = rig();
  for (const card of cards) a.save.addSeen(card.id);
  a.journal.addStar('k1_kambedla', { x: 200, y: 180 }).cancel();
  assert.equal(a.badge.hidden, false);
  assert.deepEqual(a.book.unreadTabs, ['games', 'videos']);
  a.book.playGame('eitt');
  assert.deepEqual(a.book.unreadTabs, ['videos']);
  a.clickBook();
  assert.equal(a.book.tab, 'videos');
  a.book.openVideo('grannar');
  assert.equal(a.badge.hidden, false);
  a.book.videoPlayer.screen.dispatchEvent(new Event('playing'));
  assert.equal(a.badge.hidden, true);
  a.book.close();
  a.save.addHalsFound('tooth');
  a.book.returnFromGame();
  assert.equal(a.badge.hidden, false);
  a.clickBook();
  assert.equal(a.book.tab, 'fossils');
  a.tap(a.root.querySelector('[data-fossil="tooth"]'));
  assert.deepEqual(a.book.unreadTabs, ['videos'], 'the tooth also unlocks Risaeðlutennur');
  assert.equal(a.badge.hidden, false);
  a.book.close();
  a.clickBook();
  a.book.openVideo('tennur');
  a.book.videoPlayer.screen.dispatchEvent(new Event('playing'));
  assert.equal(a.badge.hidden, true);
  a.book.close();
});

test('leaving immediately saves the first hint for chapter two, where it can be dismissed and is never repeated', () => {
  const a = rig();
  a.save.addStar('k1_kambedla');
  a.journal.open('map');
  a.offer('kafli1');
  a.doc.dispatchEvent(new Event('pointerdown'));
  a.advance();
  assert.deepEqual(a.hints(), []);
  a.offer('kafli2');
  a.advance();
  assert.deepEqual(a.hints(), ['book_mosi_punktur']);
  assert.ok(a.root.querySelector('.news-focus'));
  a.doc.dispatchEvent(new Event('keydown'));
  assert.ok(a.stops.includes('book_mosi_punktur'));
  assert.equal(a.root.querySelector('.news-focus'), null);
  assert.equal(a.book.isChildOpen, false);
  assert.equal(a.offer('kafli2'), undefined);
  const b = rig(a.save);
  b.journal.open('map');
  assert.equal(b.offer('kafli2'), undefined);
});

test('the saddle waits out a laugh, never talks over another line and stops at the end of the choice', () => {
  const save = createSave(null);
  save.addStar('k2_thorsedla');
  const a = rig(save);
  let quiet = false;
  a.offer('kafli3', () => quiet);
  a.advance();
  assert.deepEqual(a.hints(), []);
  const stop = a.offer('kafli3', () => quiet);
  quiet = true;
  a.advance();
  assert.deepEqual(a.hints(), ['book_mosi_kikja']);
  assert.ok(a.button.classList.contains('news-focus'));
  stop();
  assert.ok(a.stops.includes('book_mosi_kikja'));
  assert.equal(a.button.classList.contains('news-focus'), false);
  assert.equal(a.book.isOpen, false);
  assert.equal(a.offer('kafli3'), undefined);
});

// The play test of 2026-12-23: a tap on the bubble went through it to the book under it, which took it as the child's touch: "Næsti kafli" was
// put away until the child shut the book.
test("a tap on Mosi's bubble takes the bubble away and touches nothing under it", () => {
  const a = rig();
  a.save.addStar('k1_kambedla');
  a.journal.open('map');
  a.offer('kafli1');
  a.advance();
  const shown = () => Boolean(a.doc.body.querySelector('.mosi-reminder'));
  assert.ok(shown());
  a.doc.dispatchEvent(new Event('pointerdown')); // on the bubble, which is no part of the book
  assert.ok(!shown());
  assert.ok(a.stops.includes('book_mosi_punktur'), 'and Mosi stops talking');
  assert.equal(a.book.isChildOpen, false);
  const [rule] = /\.mosi-reminder \{[^}]*\}/.exec(fs.readFileSync(new URL('../book.css', import.meta.url), 'utf8'));
  assert.ok(!rule.includes('pointer-events: none'), "the tap is the bubble's own");
});

test('the concert invitation leads to the right shelf without starting or marking the film', () => {
  const a = rig();
  for (const { star } of MAP_CHAPTERS.slice(0, 5)) a.save.addStar(star);
  a.journal.open('map');
  a.offer('kafli5');
  a.advance();
  assert.deepEqual(a.hints(), ['book_mosi_tonleikar']);
  const ribbon = a.root.querySelector('.news-focus');
  assert.equal(ribbon.getAttribute('data-tab'), 'videos');
  a.doc.dispatchEvent(new Event('pointerdown'));
  a.book.handToChild();
  a.tap(ribbon);
  assert.equal(a.book.tab, 'videos');
  assert.equal(a.root.querySelector('[data-films-page="story"] [data-video="djamm"]').hidden, false);
  assert.equal(a.save.get().seen.includes(videoSeenId('djamm')), false);
  assert.equal(a.book.showPlayer.isOpen, false);
  a.book.close();
});

test('late audio may finish, hiding the page stops the hint, and a skipped game alone does not invite a second introduction', () => {
  const a = rig();
  const clip = { done: false, cancel() { this.cancelled = true; } };
  a.audio.narrate = () => clip;
  a.save.addStar('k1_kambedla');
  a.journal.open('map');
  const baseline = a.doc.listenerCount('visibilitychange');
  a.offer('kafli1');
  assert.equal(a.doc.listenerCount('visibilitychange'), baseline + 1);
  a.advance();
  a.advance();
  assert.ok(!clip.cancelled && a.root.querySelector('.news-focus'));
  a.doc.dispatchEvent(new Event('visibilitychange'));
  assert.ok(clip.cancelled && !a.root.querySelector('.news-focus'));
  assert.equal(a.doc.listenerCount('visibilitychange'), baseline);
  const b = rig();
  for (const card of cards) b.save.addSeen(card.id);
  b.save.addSeen(videoSeenId('grannar'));
  b.save.addStar('k1_kambedla');
  b.journal.open('games');
  assert.deepEqual(b.book.unreadTabs, ['games']);
  assert.equal(b.offer('kafli1'), undefined);
});

test('no new discoveries, a busy or muted book, a seen concert and completed games stay quiet', () => {
  const a = rig();
  a.journal.open('map');
  assert.equal(a.offer('kafli1'), undefined);
  a.save.addStar('k1_kambedla');
  a.book.refresh();
  a.audio.muted = true;
  assert.equal(a.offer('kafli1'), undefined);
  a.audio.muted = false;
  a.audio.speaking = true;
  a.offer('kafli1');
  a.advance();
  a.audio.speaking = false;
  a.book.handToChild();
  assert.equal(a.offer('kafli1'), undefined);
  assert.deepEqual(a.hints(), []);
  a.book.close();
  a.save.addStar('k5_sloedla');
  a.save.addSeen(videoSeenId('djamm'));
  a.journal.open('map');
  assert.equal(a.offer('kafli5'), undefined);
  for (const { star } of MAP_CHAPTERS) a.save.addStar(star);
  a.save.addSeen(STORY_COMPLETE);
  a.book.refresh();
  assert.equal(a.offer('kafli1'), undefined);
  a.book.close();
  assert.equal(a.offer('kafli3'), undefined);
});

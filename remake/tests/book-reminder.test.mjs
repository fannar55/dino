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
  const calls = [], stops = [], timers = new Map(), charms = [];
  const audio = {
    sfx() {}, stop() {},
    charm(id) { charms.push(id); },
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
  return { doc, root, book, journal, button, badge, save, offer, advance, audio, hints, stops, tap, clickBook, calls, charms };
}

test('the gold flag is a shortcut, the cover and a guided press still go to the requested page', () => {
  const a = rig();
  assert.equal(a.book.openDiscoveries(), false);
  assert.equal(a.root.querySelector('.discover-more').hidden, true);
  a.save.addFinding('frog');
  a.book.refresh();
  const flag = new Event('click');
  Object.defineProperty(flag, 'target', { value: a.badge });
  a.button.dispatchEvent(flag);
  assert.equal(a.book.tab, 'discovery');
  assert.equal(a.book.isChildOpen, true);
  assert.equal(a.badge.hidden, false);
  a.book.close();
  a.clickBook();
  assert.equal(a.book.tab, 'animals');
  a.book.close();
  a.journal.lockTutorial('button');
  assert.equal(a.book.openDiscoveries(), false);
  a.button.dispatchEvent(flag);
  assert.equal(a.book.isChildOpen, false);
  assert.equal(a.book.tab, 'animals');
  assert.equal(a.root.querySelector('.discover-more').hidden, true);
  a.journal.lockTutorial(null);
  a.book.close();
});

test('the spread cancels an unplayed prompt, returns to its origin, and celebrates the last read after closing the card', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const a = rig();
  a.save.addFinding('frog');
  a.book.open('contents', 'child');
  const shortcut = a.root.querySelector('.discover-more');
  a.tap(shortcut);
  assert.equal(a.book.tab, 'discovery');
  a.tap(shortcut);
  assert.equal(a.book.tab, 'contents');
  t.mock.timers.tick(1500);
  assert.ok(!a.calls.includes('book_gull_mosi_nytt'));
  a.tap(shortcut);
  t.mock.timers.tick(1500);
  assert.equal(a.calls.at(-1), 'book_gull_mosi_nytt');
  a.tap(a.root.querySelector('.discovery-lead'));
  assert.ok(a.stops.includes('book_gull_mosi_nytt'));
  assert.ok(a.book.cardViewer.isOpen);
  assert.ok(a.save.get().seen.includes('frog'));
  assert.equal(a.badge.hidden, true);
  assert.equal(a.book.discoveries.length, 0);
  assert.equal(a.book.openDiscoveries(), false);
  t.mock.timers.tick(3000);
  assert.ok(!a.calls.includes('book_gull_mosi_allt'));
  a.book.cardViewer.close(true);
  t.mock.timers.tick(1000);
  assert.equal(a.calls.at(-1), 'book_gull_mosi_allt');
  assert.ok(a.charms.includes('done'));
  assert.ok(shortcut.hidden);
  a.tap(a.root.querySelector('.discovery-again'));
  assert.equal(a.book.tab, 'contents');
  a.book.close();
});

test('browsing a keepsake is distinct from playing it and never speaks over another reader', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const id of [TICKET, LEAF, FIREFLY]) {
    const a = rig();
    a.journal.seen(id);
    a.audio.speaking = true;
    assert.ok(a.book.openDiscoveries());
    t.mock.timers.tick(1100);
    assert.ok(!a.calls.some(line => line.startsWith('book_gull_')));
    a.book.close();
    a.audio.speaking = false;
    a.book.openDiscoveries();
    t.mock.timers.tick(1100);
    assert.equal(a.calls.at(-1), 'book_gull_' + (id === LEAF ? 'egill_lauf' : id === FIREFLY ? 'mosi_vinkona' : 'egill_aftur'));
    a.tap(a.root.querySelector('.discovery-lead'));
    if (id !== FIREFLY) {
      assert.equal(a.book.discoveries.length, 1);
      assert.equal(a.badge.hidden, false);
      a.root.querySelector('.egill-letter-backdrop video').dispatchEvent(new Event('playing'));
    }
    assert.ok(a.save.get().seen.includes('keepsake:' + id));
    assert.equal(a.badge.hidden, true);
    a.book.close();
    t.mock.timers.tick(1200);
    assert.ok(!a.calls.includes('book_gull_mosi_allt'));
  }
});

test('a late movie remains new until playback while a swipe and an old button cannot start a second activity', () => {
  const a = rig();
  a.save.addStar('k1_kambedla');
  a.save.addStar('k2_uggedla');
  a.book.openDiscoveries();
  const leaf = a.root.querySelector('.discovery-leaf');
  const first = leaf.querySelector('.discovery-lead');
  const swipe = (from, to) => {
    leaf.dispatchEvent(pointerEvent('pointerdown', { x: from }));
    leaf.dispatchEvent(pointerEvent('pointerup', { x: to }));
  };
  swipe(200, 30);
  assert.notEqual(leaf.querySelector('.discovery-lead'), first);
  a.tap(first);
  assert.equal(a.book.cardViewer.isOpen, false);
  swipe(30, 200);
  const left = a.book.discoveries.length;
  for (let i = 0; i < Math.ceil(left / 5) && !leaf.querySelector('[data-discovery="video:grannar"]'); i++) swipe(200, 30);
  a.tap(leaf.querySelector('[data-discovery="video:grannar"]'));
  assert.equal(a.book.discoveries.length, left);
  assert.equal(a.book.videoPlayer.isOpen, true);
  a.tap(leaf.querySelector('.discovery-lead'));
  assert.equal(a.book.discoveries.length, left);
  a.book.videoPlayer.screen.dispatchEvent(new Event('playing'));
  assert.equal(a.book.discoveries.length, left - 1);
  assert.ok(a.save.get().seen.includes(videoSeenId('grannar')));
  a.book.close();
});

test('direct map, sticker, fossil and game choices share their original actions', () => {
  const a = rig();
  const pick = expected => {
    a.book.refresh();
    a.book.openDiscoveries();
    const main = a.root.querySelector('.discovery-lead');
    assert.equal(main.getAttribute('data-discovery'), expected);
    a.tap(main);
  };
  a.save.addPlace('sloedla');
  pick('place:sloedla');
  assert.equal(a.book.tab, 'map');
  assert.ok(a.save.get().seen.includes('map-place:sloedla'));
  a.save.addSticker('junior');
  pick('awards:awards');
  assert.ok(a.save.get().seen.includes('sticker:yatzy-junior'));
  assert.equal(a.book.tab, 'fossils');
  a.save.addHalsFound('tooth');
  pick('fossil:tooth');
  assert.ok(a.book.cardViewer.isOpen);
  a.book.cardViewer.close(true);
  a.book.close();
  a.save.addStar('k1_kambedla');
  a.book.openDiscoveries();
  a.tap(a.root.querySelector('[data-discovery="game:eitt"]'));
  assert.ok(a.save.get().seen.includes('eitt'));
  a.book.close();
});

test('hidden, locked, closed and completed books never start an unsolicited discovery line', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const condition of ['hidden', 'locked', 'closed', 'finished']) {
    const a = rig();
    a.save.addStar('k2_thorsedla');
    if (condition === 'finished') {
      for (const { star } of MAP_CHAPTERS) a.save.addStar(star);
      a.save.addSeen(STORY_COMPLETE);
    }
    a.book.openDiscoveries();
    if (condition === 'locked') a.journal.lockTutorial('none');
    if (condition === 'hidden') a.doc.hidden = true;
    if (condition === 'closed') a.book.close();
    t.mock.timers.tick(2500);
    assert.ok(!a.calls.some(id => id.startsWith('book_gull_')), condition);
    a.book.close();
  }
});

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
  assert.ok(marker.querySelector('.map-firefly'));
  a.tap(marker);
  assert.ok(a.save.get().seen.includes('map-place:sloedla'));
  assert.equal(a.root.querySelector('.map-firefly'), null);
  assert.equal(a.badge.hidden, true);
  a.save.addPlace('flugedla');
  a.book.refresh();
  assert.ok(a.book.unreadTabs.includes('map'));
  assert.ok(a.root.querySelector('.map-marker[data-place="flugedla"]').querySelector('.map-firefly'));
  a.save.addStar('k4_flugedla');
  a.book.refresh();
  assert.ok(!a.book.unreadTabs.includes('map'));
  assert.equal(a.root.querySelector('.map-firefly'), null);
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

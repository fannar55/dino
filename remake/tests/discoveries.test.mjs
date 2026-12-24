import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createBook } from '../engine/book/book.js';
import { bookState, parseCards } from '../engine/book/cards.js';
import { FIREFLY, LETTER, STAMP, TICKET, LEAF } from '../engine/book/keepsakes.js';
import { MAP_CHAPTERS } from '../engine/book/map-chapters.js';
import { BOOK_VIDEOS, BOOK_3D, BOOK_SHOWS, videoSeenId } from '../engine/book/videos.js';
import { createSave, FLIGHT, STORY_COMPLETE } from '../engine/save.js';
import { FakeDocument, pointerEvent } from './fake-dom.mjs';

const cards = parseCards(JSON.parse(fs.readFileSync(new URL('../assets/book/cards.json', import.meta.url), 'utf8')));
const films = [...BOOK_VIDEOS, ...BOOK_3D, ...BOOK_SHOWS];
const allStars = save => MAP_CHAPTERS.forEach(({ star }) => save.addStar(star));

function rig(save = createSave(null)) {
  const doc = new FakeDocument(['book']);
  const root = doc.getElementById('book');
  const audio = { sfx() {}, stop() {}, narrate() {} };
  const book = createBook(doc, { cards, audio, save });

  // Exercise the real book's marks, including choices behind a page turn,
  // rather than duplicating their unlock rules in the tests.
  function keys() {
    const before = bookState(save);
    book.refresh();
    assert.deepEqual(bookState(save), before, 'listing the discoveries must never claim them');
    const items = book.discoveries;
    const tabs = new Set(book.unreadTabs);
    if (book.hasUnreadKeepsake) tabs.add('keepsakes');
    assert.deepEqual(new Set(items.map(item => item.tab)), tabs);
    assert.equal(new Set(items.map(item => item.key)).size, items.length);
    for (const { tile, key, kind, id, name } of items) {
      assert.equal(key, kind + ':' + id);
      assert.ok(name && name !== '?', key);
      assert.equal(tile.tagName, 'BUTTON', key);
      assert.ok(tile.closest('.book') === root, key + ' links to a real button in the book');
    }
    return items.map(item => item.key);
  }
  return { save, book, keys, root };
}

test('no teaser or starting item is fresh, and a later arrival takes the lead only once', () => {
  const { book, save, keys } = rig();
  save.addPlace('fen');
  save.addSeen(LETTER);
  save.addSeen(STAMP);
  assert.deepEqual(keys(), []);
  save.addFinding('frog');
  save.addFinding('birds');
  assert.deepEqual(keys(), ['card:birds', 'card:frog']);
  save.addFinding('turtle');
  assert.deepEqual(keys(), ['card:turtle', 'card:birds', 'card:frog']);
  book.foundAgain('frog');
  assert.deepEqual(keys(), ['card:frog', 'card:turtle', 'card:birds']);
  assert.deepEqual(keys(), ['card:frog', 'card:turtle', 'card:birds']);
  save.addSeen('frog');
  assert.ok(rig(save).keys().includes('card:frog'), 'a new Fen page still belongs on the shelf');
  save.addSeen('reread:frog');
  assert.deepEqual(rig(save).keys(), ['card:turtle', 'card:birds']);
});

test('a later find on a forest replay stays ahead of earlier finds from another spread on reload', () => {
  const save = createSave(null);
  for (const id of ['waterBeetle', 'turtle', 'butterfly']) save.addFinding(id);
  const order = ['card:kalligrammatid', 'card:turtle', 'card:waterbeetle'];
  assert.deepEqual(rig(save).keys(), order);
  save.addSeen('turtle');
  assert.deepEqual(rig(save).keys(), [order[0], order[2]]);
});

test('a chapter star leads with its friend and reaches every animal spread, game and hidden movie', () => {
  const save = createSave(null);
  for (const { star } of MAP_CHAPTERS.slice(0, 3)) save.addStar(star);
  save.addFinding('butterfly');
  save.addSeen('beetle');
  const { book, keys } = rig(save);
  const items = keys();
  assert.equal(items[0], 'card:thorsedla');
  assert.deepEqual(new Set(items), new Set([
    'card:kambedla', 'card:uggedla', 'card:thorsedla',
    'card:kalligrammatid', 'card:frog', 'card:snail', 'card:birds',
    'card:waterbeetle', 'card:waterstrider', 'card:salamander', 'card:dragonfly',
    'card:turtle', 'card:fish', 'card:earlybird',
    'game:eitt', 'game:veiddu', 'game:hals',
    'video:grannar', 'video:landrek', 'video:tjorn3d', 'video:fuglar', 'video:mary',
  ]));
  assert.deepEqual(rig(save).keys(), items);
  assert.equal(book.discoveries.find(item => item.key === 'game:hals').name, 'Háls og hali');
  save.addSeen('thorsedla');
  save.addSeen('hals');
  assert.deepEqual(keys(), items.filter(key => key !== 'game:hals' && key !== 'card:thorsedla'));
});

test('map pins retire when spoken or replaced by replay, keepsakes retire independently', () => {
  const { book, save, keys } = rig();
  save.addPlace('sloedla');
  save.addPlace('flugedla');
  assert.deepEqual(keys(), ['place:flugedla', 'place:sloedla']);
  assert.deepEqual(book.discoveries.map(item => item.name), ['Flugeðla', 'Slóeðla']);
  save.addSeen('map-place:sloedla');
  assert.deepEqual(keys(), ['place:flugedla']);
  save.addStar('k4_flugedla');
  assert.ok(!keys().includes('place:flugedla'));
  for (const id of [TICKET, LEAF, FIREFLY]) save.addSeen(id);
  assert.deepEqual(keys().slice(0, 3), [FIREFLY, LEAF, TICKET].map(id => 'keepsake:' + id));
  assert.equal(book.discoveries[0].name, 'Gullna ljósflugan');
  save.addSeen('keepsake:' + LEAF);
  assert.deepEqual(keys().slice(0, 2), [FIREFLY, TICKET].map(id => 'keepsake:' + id));
});

test('a new win leads to the awards once, and earning a new type of award brings the sheet forward again', () => {
  const { save, keys } = rig();
  save.addSticker('junior');
  assert.deepEqual(keys(), ['awards:awards']);
  save.addHalsFound('ammonite');
  assert.deepEqual(keys(), ['fossil:ammonite', 'video:mary', 'awards:awards']);
  save.addSticker('junior');
  assert.equal(keys()[0], 'fossil:ammonite');
  save.addStar('k5_sloedla');
  assert.equal(keys()[0], 'card:sloedla');
  save.addSticker('sloedla', { song: 'froskadjamm', stars: 4, best: 7, share: .9 });
  assert.equal(keys()[0], 'awards:awards');
  for (const id of ['sticker:yatzy-junior', 'sticker:sloedla', 'ticket:froskadjamm']) save.addSeen(id);
  assert.ok(!keys().includes('awards:awards'));
  save.addSeen('sloedla');
  assert.ok(keys().includes('game:sloedla'));
  save.addSeen('sloedla-play');
  assert.ok(!keys().includes('game:sloedla'));
  assert.ok(keys().includes('game:tjornin'));
  save.addSeen('pond-play');
  assert.ok(!keys().includes('game:tjornin'));
});

test('the flight, festival and bonus videos obey their separate gates and watch histories', () => {
  const { book, save, keys } = rig();
  save.addSeen(FLIGHT.invitation);
  save.addStar('k4_flugedla');
  assert.ok(!keys().includes('video:vaengir'));
  save.addSeen(FLIGHT.landed);
  assert.equal(keys()[0], 'video:vaengir');
  allStars(save);
  assert.ok(!keys().includes('game:stjornusmidja'));
  save.addSeen('hatid');
  const festival = keys();
  assert.ok(festival.includes('game:stjornusmidja') && festival.includes('video:ferdin'));
  assert.ok(!festival.includes('video:formali') && !festival.includes('video:ferdin-til-baka'));
  save.addSeen(STORY_COMPLETE);
  assert.equal(keys()[0], 'video:ferdin-til-baka');
  const movies = book.discoveries.filter(item => item.kind === 'video');
  assert.deepEqual(new Set(movies.map(movie => movie.id)), new Set(films.filter(film => !film.unlock.start).map(film => film.id)));
  assert.deepEqual(new Set(movies.map(movie => movie.shelf)), new Set(['bonus', 'story', 'glasses', 'learn']));
  assert.ok(movies.some(movie => movie.tile.hidden), 'unread items inside a film category are still reachable');
  save.addSeen('festival-play');
  save.addSeen(videoSeenId('ferdin'));
  const last = keys();
  assert.ok(!last.includes('game:stjornusmidja') && !last.includes('video:ferdin'));
  assert.ok(last.includes('video:ferdin-til-baka'));
  const incomplete = createSave(null);
  incomplete.addSeen(STORY_COMPLETE);
  assert.deepEqual(rig(incomplete).keys(), []);
});

test('after the ending, a fossil guide and a real find have separate histories even on the same tile', () => {
  const save = createSave(null);
  allStars(save);
  save.addSeen(STORY_COMPLETE);
  const { keys } = rig(save);
  assert.ok(keys().includes('fossil:egg'));
  save.addSeen('guide:egg');
  assert.ok(!keys().includes('fossil:egg'));
  save.addHalsFound('egg');
  assert.equal(keys()[0], 'fossil:egg');
  save.addHalsFound('tooth');
  assert.equal(keys()[0], 'fossil:tooth', 'the real find replaces its unread guide');
  save.addSeen('fossil:tooth');
  assert.equal(keys()[0], 'fossil:egg');
});

test('the finished story can be browsed end to end without claiming anything or starting a show', () => {
  const save = createSave(null);
  allStars(save);
  save.addSeen('hatid');
  save.addSeen(STORY_COMPLETE);
  save.addSticker('junior');
  save.addHalsFound('footprint');
  const before = bookState(save);
  const { book, root, keys } = rig(save);
  const expected = keys();
  const games = {
    eitt: 'Eitt!', veiddu: 'Veiddu', hals: 'Háls og hali', minnisspil: 'Saman getum við það!',
    sloedla: 'Söngur Slóeðlu', tjornin: 'Tjörnin mín', stjornusmidja: 'Stjörnuhátíðin',
  };
  assert.deepEqual(Object.fromEntries(book.discoveries.filter(d => d.kind === 'game').map(d => [d.id, d.name])), games);
  assert.deepEqual(new Set(expected), new Set([
    ...cards.filter(card => !card.unlock.start).map(card => (card.group === 'fossil' ? 'fossil:' : 'card:') + card.id),
    ...films.filter(film => !film.unlock.start).map(film => 'video:' + film.id),
    ...Object.keys(games).map(id => 'game:' + id),
    ...[TICKET, LEAF, FIREFLY].map(id => 'keepsake:' + id),
    'awards:awards',
  ]));
  assert.ok(book.openDiscoveries());
  const spread = root.querySelector('.discovery-leaf');
  const shown = [];
  while (shown.length < expected.length) {
    const buttons = spread.querySelectorAll('.discovery-card');
    assert.ok(buttons.length && buttons.length <= 5);
    for (const button of buttons) {
      const item = book.discoveries[shown.length];
      assert.equal(button.getAttribute('data-discovery'), item.key);
      assert.equal(button.querySelector('.discovery-name').textContent, item.name);
      shown.push(item.key);
    }
    const next = spread.querySelectorAll('.discovery-arrow')[1];
    if (next.disabled) break;
    next.dispatchEvent(pointerEvent('pointerdown'));
    next.dispatchEvent(pointerEvent('pointerup'));
  }
  assert.deepEqual(shown, expected);
  assert.equal(root.querySelector('iframe'), null);
  book.close();
  assert.deepEqual(bookState(save), before);
  assert.deepEqual(rig(save).keys(), expected);
});

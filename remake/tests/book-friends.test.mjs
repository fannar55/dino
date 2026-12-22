import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSave, STORY_COMPLETE } from '../engine/save.js';
import { createBook } from '../engine/book/book.js';
import { MAP_CHAPTERS } from '../engine/book/map-chapters.js';
import { parseCards } from '../engine/book/cards.js';
import { DONE } from '../engine/handle.js';
import { FakeDocument, pointerEvent } from './fake-dom.mjs';

const cards = parseCards(JSON.parse(readFileSync(new URL('../assets/book/cards.json', import.meta.url))));
const dinosaurs = cards.filter(c => c.group === 'dinosaur');
const finish = save => {
  for (const { star } of MAP_CHAPTERS) save.addStar(star);
  save.addSeen(STORY_COMPLETE);
};
const tap = button => {
  button.dispatchEvent(pointerEvent('pointerdown'));
  button.dispatchEvent(pointerEvent('pointerup'));
};
const click = button => button.dispatchEvent(new Event('click'));
function rig(save = createSave(null)) {
  const doc = new FakeDocument(['book']);
  const win = new EventTarget();
  const make = doc.createElement.bind(doc);
  doc.createElement = tag => {
    const node = make(tag);
    node.focus = () => { doc.activeElement = node; };
    return node;
  };
  const sounds = [], spoken = [], games = [];
  const book = createBook(doc, {
    win, cards, save, audio: {
      sfx: (id, opts) => sounds.push([id, opts]),
      narrate: id => { spoken.push(id); return DONE; },
      stop() {},
    },
    onPlay: (id, options) => games.push({ id, options }),
  });
  const escape = () => win.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { key: 'Escape' }));
  const root = doc.getElementById('book');
  const find = cls => root.querySelector('.' + cls);
  const all = cls => root.querySelectorAll('.' + cls);
  return { doc, save, book, root, find, all, sounds, spoken, games, escape };
}

test('Spyrja vin belongs to unlocked dinosaur pages and returns to the same picture and keyboard control', () => {
  const { book, save, doc, find, all, escape } = rig();
  book.open('animals', 'child');
  book.openCard('frog');
  assert.ok(find('card-ask').hidden);
  book.open('dinosaurs', 'child');
  book.openCard('gramedla');
  assert.ok(find('card-ask').hidden, 'the lab can preview a locked page but cannot visit a locked friend');
  book.cardViewer.close(true);
  finish(save);
  for (const { id, name } of dinosaurs) {
    assert.ok(book.openCard(id, 1));
    const ask = find('card-ask');
    assert.equal(ask.hidden, false);
    tap(ask);
    assert.equal(find('fq-heading').querySelector('h2').textContent, name);
    assert.equal(all('fq-choices .fq-choice').length, 3);
    assert.equal(find('card').inert, true);
    assert.equal(find('book-spread').inert, true);
    const host = find('book-questions');
    const ghostClick = () => Object.assign(new Event('click', { cancelable: true }), { detail: 1 });
    assert.equal(host.dispatchEvent(ghostClick()), false, 'the touch that opened Spyrja vin cannot also close it');
    host.dispatchEvent(pointerEvent('pointerdown'));
    assert.equal(host.dispatchEvent(ghostClick()), true, 'a deliberate new tap reaches the choices');
    assert.equal(book.playGame('eitt'), null);
    assert.equal(book.openVideo('grannar'), false);
    escape();
    assert.equal(find('book-questions'), null);
    assert.equal(find('card').inert, false);
    assert.equal(find('book-spread').inert, false);
    assert.equal(doc.activeElement, ask);
    assert.equal(book.cardViewer.page, 1);
    assert.equal(book.cardViewer.card.id, id);
    book.cardViewer.close(true);
  }
  book.close();
});

test('a book preview uses only the question, saves nothing and lets a tap go straight to the answer', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1e9 });
  const { book, save, doc, find, all, spoken, escape } = rig();
  finish(save);
  book.open('dinosaurs', 'child');
  book.openCard('mosi');
  doc.defaultView = { performance: { now: () => Date.now() }, setTimeout, clearTimeout };
  tap(find('card-ask'));
  const button = all('fq-choices .fq-choice')[0];
  button.isConnected = true;
  const key = type => button.dispatchEvent(Object.assign(new Event(type), { key: ' ' }));
  const before = save.get();
  key('keydown');
  t.mock.timers.tick(500);
  assert.equal(spoken.at(-1), 'fq_egill_wait');
  assert.match(find('fq-text').textContent, /bíða lengi/);
  key('keyup');
  click(button);
  assert.equal(find('fq-still'), null);
  assert.deepEqual(save.get(), before);
  t.mock.timers.tick(1400);
  click(button);
  await Promise.resolve();
  assert.equal(spoken.filter(id => id === 'fq_egill_wait').length, 1);
  assert.equal(spoken.at(-1), 'fq_mosi_wait');
  escape();
  book.close();
});

test('a picture warms with a question and only appears beside its own answer', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1e9 });
  const { book, save, doc, find, all, spoken, escape } = rig();
  finish(save);
  book.open('dinosaurs', 'child');
  book.openCard('uggedla');
  doc.defaultView = { performance: { now: () => Date.now() }, setTimeout, clearTimeout };
  tap(find('card-ask'));
  const scene = find('fq-pair');
  const illustrated = () => scene.classList.contains('fq-illustrated');
  const advance = async () => {
    for (let i = 0; i < 10; ++i) {
      t.mock.timers.tick(1000);
      await Promise.resolve();
    }
  };
  assert.equal(find('fq-still'), null);
  click(all('fq-choices .fq-choice')[0]);
  const frog = find('fq-still');
  assert.ok(frog.src.endsWith('samtal-froskur.webp'));
  assert.equal(illustrated(), false);
  await advance();
  click(all('fq-choices .fq-choice')[1]);
  const fish = find('fq-still');
  assert.ok(fish.src.endsWith('samtal-litli-fiskur.webp'));
  for (let i = 0; i < 12 && spoken.at(-1) !== 'fq_uggedla_fish'; ++i) {
    t.mock.timers.tick(500);
    await Promise.resolve();
  }
  assert.equal(spoken.at(-1), 'fq_uggedla_fish');
  frog.dispatchEvent(new Event('load'));
  assert.equal(illustrated(), false, 'a late load leaves the portraits alone');
  fish.naturalWidth = 960;
  fish.dispatchEvent(new Event('load'));
  assert.equal(illustrated(), true);
  await advance();
  assert.equal(illustrated(), false, 'back at the menu');
  escape();
  book.close();
});

test('named flier has a speaking sticker in the book without awarding a finding or star', () => {
  for (const [id, name] of [['pila', 'Píla'], ['neisti', 'Neisti'], ['fifa', 'Fífa']]) {
    const { book, save, find, spoken } = rig();
    book.open('dinosaurs', 'child');
    assert.equal(find('friend-flier'), null);
    save.addSeen('friend/bird/' + id);
    book.refresh();
    assert.equal(find('friend-flier'), null);
    save.addStar('k4_flugedla');
    const before = save.get();
    book.refresh();
    assert.equal(find('friend-flier .tile-name').textContent, name);
    tap(find('friend-flier'));
    assert.equal(spoken.at(-1), 'fq_egill_name_' + id);
    assert.deepEqual(save.get(), before);
    book.close();
  }
});

test('a reunion postcard appears after the ending, never forces a visit, and remembers the last greeting', t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1e9 });
  const { book, doc, save, find, all, spoken, escape } = rig();
  for (const { star } of MAP_CHAPTERS) save.addStar(star);
  save.addSeen('hatid');
  book.open('animals', 'child');
  assert.equal(find('friend-visit'), null);
  book.close();
  finish(save);
  book.open('animals', 'script');
  t.mock.timers.tick(1000);
  book.close();
  book.open('animals', 'child', { find: 'turtle' });
  t.mock.timers.tick(1000);
  book.close();
  assert.equal(save.getReunionAt(), 0);
  book.open('animals', 'child');
  for (let i = 0; i < 120; ++i) t.mock.timers.tick(100);
  assert.deepEqual(spoken, ['fq_mosi_back', 'fq_egill_back', 'fq_mosi_thinking', 'fq_mosi_visit']);
  assert.equal(find('friend-picker'), null);
  const visit = find('friend-visit');
  tap(visit);
  const buttons = all('friend-portrait');
  assert.equal(buttons.length, 7);
  assert.ok(find('book-spread').inert);
  find('friend-back').focus();
  find('friend-picker').dispatchEvent(Object.assign(new Event('keydown'), { key: 'Tab', shiftKey: true }));
  assert.equal(doc.activeElement, buttons.at(-1));
  find('friend-picker').dispatchEvent(Object.assign(new Event('keydown'), { key: 'Tab' }));
  assert.equal(doc.activeElement, find('friend-back'));
  tap(buttons[0]);
  assert.equal(all('book-questions').length, 1);
  click(find('fq-close'));
  assert.equal(doc.activeElement, buttons[0]);
  escape();
  assert.equal(doc.activeElement, visit);
  assert.equal(find('book-spread').inert, false);
  assert.equal(book.isOpen, true);
  book.close();
  const next = rig(save);
  next.book.open('animals', 'child');
  t.mock.timers.tick(1100);
  assert.deepEqual(next.spoken, []);
  next.book.close();
  t.mock.timers.tick(24 * 60 * 60 * 1000);
  next.book.open('animals', 'child');
  t.mock.timers.tick(620);
  next.book.open('games', 'child');
  for (let i = 0; i < 30; ++i) t.mock.timers.tick(100);
  assert.deepEqual(next.spoken, ['fq_mosi_back'], 'turning a page cancels the rest of the exchange');
  next.book.close();
});

test('every game gets a single bookmark, and the right friend greets the child when the game closes', t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1e9 });
  const { book, save, all, find, games, spoken, doc } = rig();
  book.open('games', 'child');
  assert.equal(book.playGame('eitt'), null);
  assert.equal(save.getLastGame(), null);
  finish(save);
  book.refresh();
  for (const [id, who] of Object.entries({
    eitt: 'kambedla', veiddu: 'uggedla', hals: 'thorsedla',
    'yatzy-junior': 'mosi', minnisspil: 'flugedla', sloedla: 'sloedla',
  })) {
    book.playGame(id, { tutorial: true });
    assert.deepEqual(games.at(-1), { id, options: undefined });
    assert.equal(save.getLastGame(), id);
    assert.equal(all('last-played').length, 1);
    const last = find('last-played');
    assert.equal(last.getAttribute('data-game'), id);
    assert.equal(last.getAttribute('aria-description'), 'Síðast spilað');
    book.refresh();
    t.mock.timers.tick(900);
    assert.equal(find('last-game-bubble'), null);
    book.returnFromGame();
    t.mock.timers.tick(500);
    assert.equal(spoken.at(-1), 'fq_' + who + '_again');
    assert.equal(doc.activeElement, last);
    assert.ok(find('last-game-bubble'));
  }
  book.close();
  assert.equal(find('last-game-bubble'), null);
  book.open('games', 'child');
  t.mock.timers.tick(800);
  assert.equal(spoken.length, 6);
  for (const id of ['tjornin', 'stjornusmidja']) {
    book.playGame(id);
    assert.equal(book.showPlayer.isOpen, true);
    assert.equal(save.getLastGame(), id);
    book.showPlayer.close();
    t.mock.timers.tick(500);
    assert.equal(all('last-played').length, 1);
    assert.ok(find('last-played').classList.contains('pond-book'));
    assert.equal(spoken.length, 6);
  }
  book.close();
});

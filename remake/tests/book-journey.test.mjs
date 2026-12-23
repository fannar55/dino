import test from 'node:test';
import assert from 'node:assert/strict';
import { createBook } from '../engine/book/book.js';
import { valleyThumbnail } from '../engine/book/valley-thumbnail.js';
import { createSave, STORY_COMPLETE } from '../engine/save.js';
import { MAP_CHAPTERS } from '../engine/book/map-chapters.js';
import { FakeDocument, pointerEvent } from './fake-dom.mjs';
import { createGame, roll, hold } from '../engine/yatzy-junior/rules.js';
import { createJuniorFrame } from '../engine/yatzy-junior/frame.js';

function setup() {
  const doc = new FakeDocument(['book']);
  const root = doc.getElementById('book');
  const save = createSave(null);
  const sounds = [];
  const book = createBook(doc, { save, audio: { sfx: name => sounds.push(name), stop() {} } });
  book.open('contents', 'child');
  const ribbon = tab => root.querySelector('.ribbon[data-tab="' + tab + '"]');
  const button = cls => root.querySelector('button.' + cls);
  return { root, save, book, sounds, ribbon, button };
}

function click(el, detail = 0, pointerType = '') {
  el.dispatchEvent(Object.assign(new Event('click'), { detail, pointerType }));
}

test('Mosi hints once on a new page only after an unhurried manual turn before the last chimes', () => {
  const doc = new FakeDocument(['book']);
  const save = createSave(null);
  const root = doc.getElementById('book');
  const lines = [], timers = new Map();
  const win = {
    setTimeout(fn, delay) { timers.set(fn, delay); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
  };
  const wait = () => {
    for (const [fn] of [...timers]) {
      timers.delete(fn);
      fn();
    }
  };
  const audio = { narrate(id) { lines.push(id); return { cancel() { lines.push('stop'); } }; } };
  const book = createBook(doc, { save, win, audio });
  const turn = tab => click(root.querySelector('.ribbon[data-tab="' + tab + '"]'));
  book.open('contents', 'child');
  turn('map');
  wait();
  save.addPlace('kambedla');
  book.open('contents', 'child');
  book.open('map', 'child');
  wait();
  turn('contents');
  turn('map');
  turn('contents');
  wait();
  assert.deepEqual(lines, []);
  turn('map');
  wait();
  assert.deepEqual(lines, ['book_val_kort']);
  turn('contents');
  turn('map');
  wait();
  assert.deepEqual(lines, ['book_val_kort', 'stop']);
  save.addStar('k1_kambedla');
  turn('contents');
  book.close();
  wait();
  assert.equal(save.get().seen.includes('book-help/contents'), false);
  book.open('map', 'child');
  book.lockTutorial('tab:contents');
  turn('contents');
  book.lockTutorial(null);
  wait();
  for (const chapter of MAP_CHAPTERS) save.addStar(chapter.star);
  save.addSeen(STORY_COMPLETE);
  turn('map');
  turn('contents');
  wait();
  assert.deepEqual(lines, ['book_val_kort', 'stop']);
});

test('native book activation respects tutorial, top layer, hidden controls and pointer slop', () => {
  const { book, ribbon, button, sounds } = setup();
  const games = ribbon('games'), close = button('book-close');
  book.lockTutorial('tab:games');
  click(close);
  assert.equal(book.isOpen, true);
  click(games);
  assert.equal(book.tab, 'games');
  book.lockTutorial(null);
  click(button('chapter-open'));
  assert.equal(book.tab, 'games');
  assert.equal(book.isOpen, true);
  const before = sounds.length;
  for (const type of ['pointerdown', 'pointerup']) games.dispatchEvent(pointerEvent(type));
  click(games, 1, 'touch');
  click(games, 0, 'touch');
  assert.equal(sounds.length, before + 1);
  close.dispatchEvent(pointerEvent('pointerdown', { x: 0 }));
  close.dispatchEvent(pointerEvent('pointerup', { x: 50 }));
  click(close, 1, 'mouse');
  assert.equal(book.isOpen, true);
  click(close);
  assert.equal(book.isOpen, false);
  click(ribbon('videos'));
  assert.equal(book.tab, 'games');
});

test('only visible films get a new marker and one at a time gets the spotlight', () => {
  const { root, save, book } = setup();
  for (const chapter of MAP_CHAPTERS) save.addStar(chapter.star);
  save.addSeen('hatid');
  save.addSeen(STORY_COMPLETE);
  book.open('videos', 'child');
  const videos = root.querySelector('.book-leaf[data-tab="videos"]');
  const groups = videos.querySelectorAll('.film-group');
  assert.deepEqual(groups.map(el => el.getAttribute('data-films')), ['story', 'learn', 'glasses', 'bonus']);
  assert.ok(videos.querySelectorAll('.video-tile').every(el => el.hidden));
  click(videos.querySelector('[data-films="bonus"]'));
  const fresh = videos.querySelectorAll('.tile.new').filter(el => !el.hidden);
  assert.equal(fresh.length, 2);
  assert.ok(fresh.every(el => el.getAttribute('aria-description') === 'Nýtt!'));
  const latest = videos.querySelectorAll('.latest');
  assert.equal(latest.length, 1);
  assert.equal(latest[0].getAttribute('data-video'), 'ferdin-til-baka');
  click(latest[0]);
  assert.equal(book.videoPlayer.isOpen, true);
  assert.equal(latest[0].getAttribute('aria-description'), 'Nýtt!');
  book.videoPlayer.screen.dispatchEvent(new Event('playing'));
  click(root.querySelector('.book-close'));
  assert.equal(book.isOpen, true);
  assert.equal(latest[0].getAttribute('aria-description'), null);
  assert.equal(videos.querySelectorAll('.latest').length, 1);
  assert.equal(videos.querySelector('.latest').getAttribute('data-video'), 'formali');
});

test('12 discoveries fill three spreads, served once each and with a direct route back', () => {
  const { root, save, book, ribbon } = setup();
  for (const chapter of MAP_CHAPTERS) save.addStar(chapter.star);
  book.open('videos', 'child');
  const leaf = root.querySelector('.book-leaf[data-tab="videos"]');
  assert.equal(leaf.querySelector('[data-films="bonus"]'), null, 'the chimes are still ahead');
  save.addSeen(STORY_COMPLETE);
  book.refresh();
  click(leaf.querySelector('[data-films="learn"]'));
  const all = new Set();
  const next = leaf.findAll(el => el.getAttribute('aria-label') === 'Fleiri myndir')[0];
  for (const [page, count] of [4, 4, 4].entries()) {
    const visible = leaf.querySelectorAll('.video-tile').filter(el => !el.hidden);
    assert.equal(visible.length, count);
    assert.equal(leaf.querySelector('.film-page').textContent, (page + 1) + ' / 3');
    for (const tile of visible) all.add(tile.getAttribute('data-video'));
    if (page < 2) click(next);
  }
  assert.equal(all.size, 12);
  assert.ok(all.has('bekkjarmynd') && !all.has('thorsedla') && !all.has('gramedla'), 'one film of all the sizes, in place of the two');
  assert.equal(next.disabled, true);
  click(ribbon('videos'));
  assert.equal(leaf.getAttribute('data-films-page'), 'menu');
  assert.ok(book.isOpen);
});

test('a saved hand keeps its bookmark after a different game and loses it at the end of the round', () => {
  const { root, save, book } = setup();
  save.addStar('k1_kambedla');
  save.setEitt({ game: { hands: [[], []] }, seats: { seats: [{}, {}] } });
  save.setLastGame('yatzy-junior');
  book.open('games', 'child');
  const tile = root.querySelector('[data-game="eitt"]');
  assert.ok(tile.classList.contains('has-round'));
  assert.match(tile.getAttribute('aria-label'), /ókláruð lota/);
  save.setEitt({ game: null, seats: null });
  book.refresh();
  assert.ok(!tile.classList.contains('has-round'));
});

test('only an intact solo roll lets Egill continue directly, and a requested lesson still wins', () => {
  const doc = new FakeDocument(['book', 'villa']);
  const win = new EventTarget();
  win.location = { origin: 'https://test.invalid' };
  const save = createSave(null);
  save.setLastGame('yatzy-junior');
  const rolled = hold(roll(createGame({ seed: 872 })), 2, true);
  let kept = rolled;
  win.localStorage = { getItem(key) { return key === 'mosi.yatzy.junior.save.v1' ? JSON.stringify(kept) : null; } };
  const frame = createJuniorFrame(doc, { win });
  const book = createBook(doc, { save, win, onPlay: (id, opts) => frame.open(opts) });
  book.open('games', 'child');
  const chip = doc.getElementById('book').querySelector('.game-again');
  const address = () => new URL(doc.body.querySelector('iframe').src, win.location.origin).searchParams;
  assert.ok(chip.classList.contains('continuing'));
  click(chip);
  assert.equal(address().get('aftur'), '1');
  frame.close();
  frame.open({ tutorial: true, resume: true });
  assert.equal(address().get('tutorial'), '1');
  assert.equal(address().has('aftur'), false);
  frame.close();
  for (kept of [null, { ...rolled, held: [] }, createGame({ players: ['you', 'mosi', 'friend'] })]) {
    book.refresh();
    assert.ok(!chip.classList.contains('continuing'));
  }
});

test('the island follows Mosi’s cue, the ticket print waits for the ticket', () => {
  const { root, save, book } = setup();
  book.open('map', 'child');
  const art = () => ['map-island','map-ferry-stamp'].map(cls =>
    root.findAll(el => el.getAttribute('class') === cls)[0].getAttribute('display'));
  assert.deepEqual(art(), ['none','none']);
  save.addSeen('k2-island');
  save.addSeen('k2-ferry-crossed');
  book.refresh();
  assert.deepEqual(art(), ['inline','none']);
  save.addSeen('k2-ferry-ticket');
  book.refresh();
  assert.deepEqual(art(), ['inline','inline']);
});

test('the six chapter III sketches follow resumeValley, including old and interrupted saves', () => {
  const { root, save, book } = setup();
  const points = ['reeds','frogs','forest','branch','lake','lookout'];
  save.addStar('k1_kambedla');
  save.addStar('k2_uggedla');
  for (const point of points) {
    if (point === 'lookout') save.addStar('k2_thorsedla');
    save.setValley(point);
    book.refresh();
    const memory = root.querySelector('[data-story="kafli3"] .chapter-memory');
    assert.ok(memory.innerHTML.includes('data-valley="' + point + '"'));
  }
  assert.equal(valleyThumbnail('meadow', false), valleyThumbnail('lake', false));
  assert.equal(valleyThumbnail('lookout', false), valleyThumbnail('lake', false));
  assert.equal(valleyThumbnail('lake', true), valleyThumbnail('lookout', true));
  assert.equal(valleyThumbnail('unknown', false), '');
});

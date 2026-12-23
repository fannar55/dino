import test from 'node:test';
import assert from 'node:assert/strict';
import { createSave, FLIGHT, MOUNTAIN, POND, STORY_COMPLETE } from '../engine/save.js';
import { createBook } from '../engine/book/book.js';
import { MAP_CHAPTERS } from '../engine/book/map-chapters.js';
import { titleOf, titleVoice } from '../engine/book/story-titles.js';
import { BOOK_SHOWS } from '../engine/book/videos.js';
import { FakeDocument, pointerEvent } from './fake-dom.mjs';

const tap = el => {
  for (const type of ['pointerdown', 'pointerup']) el.dispatchEvent(pointerEvent(type));
};
const find = (root, cls) => root.findAll(el => el.classList.contains(cls));
function setup(n = 0, chapterId = 'kafli1', seen = []) {
  const save = createSave(null);
  for (const row of MAP_CHAPTERS.slice(0, n)) save.addStar(row.star);
  for (const marker of ['formali', ...seen]) save.addSeen(marker);
  const doc = new FakeDocument(['book']);
  const root = doc.getElementById('book');
  let now = 0;
  const voices = [], visits = [];
  const book = createBook(doc, {
    save, chapterId, win: { performance: { now: () => now } },
    audio: { narrate: id => voices.push(id), sfx() {}, stop: () => voices.push('stop') },
    onChapter: id => visits.push(id),
  });
  book.open('contents', 'child');
  const row = id => root.findAll(el => el.getAttribute('data-story') === id)[0];
  const control = (id, name = 'chapter-open') => find(row(id), name)[0];
  const status = id => row(id).getAttribute('data-status');
  const answer = yes => { now += 900; tap(yes ? book.mapAsk.yes : book.mapAsk.no); };
  return { save, book, root, row, control, status, answer, voices, visits };
}

test('opening the contents reveals only reached titles and gives away no images, controls or hidden names', () => {
  const { book, root, save, row, control, voices, visits } = setup();
  assert.equal(find(root, 'chapter-entry').length, 9);
  assert.deepEqual(find(root, 'chapter-name').map(el => el.textContent), ['Leynileiðin', 'Áður en sólin sest']);
  assert.equal(find(root, 'chapter-hear').length, 2);
  for (const id of ['kafli2', 'kafli3', 'kafli4', 'kafli5', 'kafli6', 'hatid', 'ferdin']) {
    assert.equal(row(id).getAttribute('data-status'), 'locked');
    assert.ok(!row(id).getAttribute('aria-label').includes(titleOf(id)));
    assert.equal(find(row(id), 'chapter-scene').length, 0);
    assert.equal(control(id), undefined);
  }
  const before = save.get();
  assert.equal(find(row('formali'), 'chapter-pin').length, 1);
  assert.equal(find(row('formali'), 'chapter-scene').length, 0);
  tap(control('formali'));
  assert.equal(book.showPlayer.frame.src, '?chapter=formali&syning=1');
  assert.equal(book.showPlayer.frame.getAttribute('title'), titleOf('formali'));
  assert.equal(voices.includes('book_titill_formali'), false);
  book.showPlayer.close();
  assert.equal(book.tab, 'contents');
  assert.deepEqual(save.get(), before);
  tap(control('formali', 'chapter-hear'));
  assert.equal(book.showPlayer.isOpen, false);
  tap(control('kafli1', 'chapter-hear'));
  assert.deepEqual(voices.slice(-2), ['book_titill_formali', 'book_titill_kafli1']);
  assert.equal(book.videoPlayer.isOpen, false);
  assert.equal(book.openVideo('formali'), false);
  book.open('map', 'child');
  assert.equal(voices.at(-1), 'stop');
  book.open('contents', 'child');
  tap(control('kafli1'));
  assert.equal(book.isOpen, false);
  assert.deepEqual(visits, []);
  assert.deepEqual(save.get(), before);
});

test('Mosi asks and waits before replay or returning to the story, and a no stays on the page', () => {
  const { book, save, voices, visits, control, status, answer } = setup(3, 'kafli2');
  assert.equal(status('kafli4'), 'current');
  assert.equal(status('kafli5'), 'locked');
  tap(control('kafli1'));
  assert.equal(voices.at(-1), 'book_mosi_kafli_1');
  tap(book.mapAsk.yes);
  assert.deepEqual(visits, []);
  answer(false);
  assert.equal(book.tab, 'contents');
  assert.equal(book.mapAsk.isOpen, false);
  tap(control('kafli4'));
  assert.equal(voices.at(-1), 'book_mosi_kafli_4');
  answer(true);
  assert.deepEqual(visits, ['kafli4']);
  assert.equal(save.get().stars.length, 3);
});

test('a star before the farewell, landing, horn or summit keeps the bookmark at the unfinished chapter', () => {
  for (const [n, flag, completed] of [[3], [4, FLIGHT.invitation, FLIGHT.finished],
    [5, POND.thanks, POND.heard], [6, MOUNTAIN.climb, MOUNTAIN.top]]) {
    const { book, save, status } = setup(n, 'kafli' + n, flag ? [flag] : []);
    const id = 'kafli' + n, next = n === 6 ? 'hatid' : 'kafli' + (n + 1);
    if (n === 3) save.setValley('lake');
    book.refresh();
    assert.equal(status(id), 'current');
    assert.equal(status(next), 'locked');
    book.open('animals', 'child');
    if (n === 3) save.setValley(null);
    else save.addSeen(completed);
    book.open('contents', 'child');
    assert.equal(status(id), 'done');
    assert.equal(status(next), 'current');
  }
});

test('the lift leaves the epilogue locked, the sixth chapter and a finished story open separate replays', () => {
  const { book, save, status, control, root, voices, answer, visits } = setup(6, 'kafli6', ['hatid']);
  assert.equal(status('hatid'), 'current');
  assert.equal(status('ferdin'), 'locked');
  assert.equal(find(root, 'leaf-bookmark')[0].getAttribute('data-season'), 'frost');
  assert.equal(book.openVideo('formali'), false);
  tap(control('hatid'));
  assert.equal(voices.at(-1), 'book_mosi_hatid');
  assert.equal(book.mapAsk.el.getAttribute('aria-label'), 'Viltu fara á Stjörnuhátíðina?');
  answer(false);
  save.addSeen(STORY_COMPLETE);
  book.refresh();
  assert.equal(find(root, 'leaf-bookmark').length, 1);
  assert.equal(find(control('ferdin'), 'leaf-bookmark')[0].getAttribute('data-season'), 'home');
  for (const [chapter, show] of [['hatid', 'veisla'], ['ferdin', 'ferdin']]) {
    assert.equal(find(control(chapter), 'chapter-scene')[0].src, BOOK_SHOWS.find(video => video.id === show).poster);
  }
  const ids = ['formali', ...MAP_CHAPTERS.map(r => r.chapter), 'hatid', 'ferdin'];
  assert.deepEqual(find(root, 'chapter-name').map(el => el.textContent), ids.map(titleOf));
  assert.equal(find(root, 'chapter-hear').length, 9);
  const before = save.get();
  for (const id of ids) {
    assert.equal(status(id), 'done');
    tap(control(id, 'chapter-hear'));
    assert.equal(voices.at(-1), titleVoice(id));
  }
  assert.deepEqual(save.get(), before);
  tap(control('ferdin'));
  assert.ok(book.showPlayer.isOpen);
  assert.match(book.showPlayer.frame.src, /chapter=ferdin(&|$)/);
  assert.ok(save.get().seen.includes('video:ferdin'));
  assert.ok(!save.get().seen.includes('video:ferdin-til-baka'));
  book.showPlayer.close();
  tap(control('hatid'));
  answer(true);
  assert.deepEqual(visits, ['hatid']);
});

test('the live prologue stays separate from the bonus film even after a genuine finish', () => {
  const { book, save, status, control } = setup(5, 'kafli6', [STORY_COMPLETE]);
  assert.equal(status('ferdin'), 'locked');
  assert.equal(book.openVideo('formali'), false);
  save.addStar(MAP_CHAPTERS[5].star);
  book.refresh();
  tap(control('formali'));
  assert.ok(book.showPlayer.isOpen);
  assert.ok(!save.get().seen.includes('video:formali'));
  book.showPlayer.close();
  book.open('videos', 'child');
  assert.ok(book.openVideo('formali'));
  assert.ok(book.videoPlayer.isOpen);
  assert.ok(!save.get().seen.includes('video:formali'), 'a film is seen once it plays, not when it opens');
  book.videoPlayer.screen.dispatchEvent(new Event('playing'));
  assert.ok(save.get().seen.includes('video:formali'));
});

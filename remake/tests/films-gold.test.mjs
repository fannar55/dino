import test from 'node:test';
import assert from 'node:assert/strict';
import { createBook } from '../engine/book/book.js';
import { MAP_CHAPTERS } from '../engine/book/map-chapters.js';
import { BOOK_VIDEOS, BOOK_3D, BOOK_SHOWS, videoSeenId } from '../engine/book/videos.js';
import { createSave, STORY_COMPLETE } from '../engine/save.js';
import { FakeDocument } from './fake-dom.mjs';

const films = [...BOOK_VIDEOS, ...BOOK_3D, ...BOOK_SHOWS];
const poster = id => films.find(film => film.id === id).poster;
const click = button => button.dispatchEvent(Object.assign(new Event('click'), { detail: 0 }));

function shelf(newIds) {
  const doc = new FakeDocument(['book']);
  const save = createSave(null);
  for (const chapter of MAP_CHAPTERS) save.addStar(chapter.star);
  save.addSeen('hatid');
  save.addSeen(STORY_COMPLETE);
  for (const film of films) if (!newIds.includes(film.id)) save.addSeen(videoSeenId(film.id));
  const book = createBook(doc, { save });
  book.open('videos', 'child');
  const page = doc.getElementById('book').querySelector('.book-leaf[data-tab="videos"]');
  const group = id => page.querySelector('.film-group[data-films="' + id + '"]');
  const named = id => page.querySelector('.video-tile[data-video="' + id + '"]');
  const back = () => click(page.querySelector('.film-toolbar .film-nav'));
  return { page, book, save, group, named, back };
}

test('discovery posters reflect a lost connection without claiming or hiding the film', () => {
  const win = Object.assign(new EventTarget(), { navigator: { onLine: true } });
  const doc = new FakeDocument(['book']);
  const save = createSave(null);
  for (const chapter of MAP_CHAPTERS) save.addStar(chapter.star);
  save.addSeen(STORY_COMPLETE);
  const book = createBook(doc, { save, win });
  const before = save.get();
  assert.ok(book.openDiscoveries());
  const film = () => doc.getElementById('book').querySelector('[data-discovery="video:ferdin-til-baka"]');
  assert.ok(film());
  assert.equal(film().querySelector('.discovery-net'), null);
  win.navigator.onLine = false;
  win.dispatchEvent(new Event('offline'));
  assert.equal(film().querySelector('.discovery-net').textContent, 'Þarf net');
  win.navigator.onLine = true;
  win.dispatchEvent(new Event('online'));
  assert.equal(film().querySelector('.discovery-net'), null);
  assert.deepEqual(save.get(), before);
  book.close();
});

test('the latest poster opens on its own page, without playing, claiming it or trapping the child there', () => {
  const { page, book, save, group, named, back } = shelf(['grannar', 'tennur']);
  const cover = group('learn');
  const before = save.get();
  assert.ok(cover.classList.contains('latest'));
  assert.equal(cover.querySelector('.pc-fill').src, poster('tennur'));
  assert.equal(cover.querySelector('.film-preview-name').textContent, 'Risaeðlutennur');
  click(cover);
  assert.equal(page.querySelector('.film-page').textContent, '3 / 3');
  assert.equal(named('tennur').hidden, false);
  assert.deepEqual(page.querySelectorAll('.latest').map(el => el.getAttribute('data-video')), ['tennur']);
  assert.equal(book.videoPlayer.isOpen, false);
  assert.deepEqual(save.get(), before);

  const [prev, next] = page.querySelectorAll('.film-arrows .film-nav');
  assert.ok(prev.classList.contains('has-unseen'));
  click(prev);
  assert.equal(page.querySelector('.film-page').textContent, '2 / 3');
  assert.ok(prev.classList.contains('has-unseen') && next.classList.contains('has-unseen'));
  book.refresh();
  assert.equal(page.querySelector('.film-page').textContent, '2 / 3');
  click(next);
  click(named('tennur'));
  assert.equal(book.videoPlayer.isOpen, true);
  assert.equal(cover.querySelector('.pc-fill').src, poster('tennur'), 'a play request alone is not a view');
  book.videoPlayer.screen.dispatchEvent(new Event('playing'));
  book.videoPlayer.close(true);
  assert.equal(page.querySelector('.film-page').textContent, '3 / 3');
  back();
  assert.ok(group('learn') === cover, 'the original cover keeps its button and keyboard focus');
  assert.equal(cover.querySelector('.pc-fill').src, poster('grannar'));
  click(cover);
  assert.equal(page.querySelector('.film-page').textContent, '1 / 3');
  assert.ok(named('grannar').classList.contains('latest'));
  save.addSeen(videoSeenId('grannar'));
  book.refresh();
  back();
  assert.equal(page.querySelector('.latest'), null);
  assert.ok(!cover.classList.contains('has-unseen'));
  assert.equal(cover.getAttribute('aria-label'), 'Fróðleikur');
  book.close();
});

test('each shelf leads to an unread poster even while another shelf has the gold bookmark', () => {
  const { page, book, save, group, named, back } = shelf(['ferdin-til-baka', 'steinn', 'tjorn3d']);
  const bonus = group('bonus');
  assert.ok(bonus.classList.contains('latest'));
  assert.equal(bonus.querySelector('.pc-fill').src, poster('ferdin-til-baka'));
  assert.equal(group('learn').querySelector('.pc-fill').src, poster('steinn'));
  assert.equal(group('glasses').querySelector('.pc-fill').src, poster('tjorn3d'));
  assert.ok(!group('story').classList.contains('has-unseen'));
  click(group('learn'));
  assert.equal(page.querySelector('.film-page').textContent, '3 / 3');
  assert.ok(named('steinn').classList.contains('latest'));
  back();
  assert.ok(bonus.classList.contains('latest'));
  save.addSeen(videoSeenId('ferdin-til-baka'));
  book.refresh();
  assert.ok(!bonus.classList.contains('has-unseen'));
  assert.equal(bonus.querySelector('.film-preview-name').hidden, true);
  assert.ok(group('learn').classList.contains('latest'));
  assert.ok(group('glasses').classList.contains('has-unseen'));
  book.close();
});

test('a five-film spread gives its advertised film the wide slot and keeps it there after playback', () => {
  const doc = new FakeDocument(['book']);
  const save = createSave(null);
  for (const chapter of MAP_CHAPTERS.slice(0, 5)) save.addStar(chapter.star);
  const book = createBook(doc, { save });
  book.open('videos', 'child');
  const page = doc.getElementById('book').querySelector('.book-leaf[data-tab="videos"]');
  const cover = page.querySelector('[data-films="learn"]');
  assert.equal(cover.querySelector('.pc-fill').src, poster('grannar'));
  click(cover);
  const film = page.querySelector('[data-video="grannar"]');
  assert.equal(page.querySelectorAll('.video-tile').filter(tile => !tile.hidden).length, 5);
  assert.ok(film.classList.contains('film-lead') && film.classList.contains('latest'));
  save.addSeen(videoSeenId('grannar'));
  book.refresh();
  assert.ok(film.classList.contains('film-lead'));
  assert.ok(!film.classList.contains('latest'));
  book.close();
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { createSave, defaultChapter, STORY_COMPLETE } from '../engine/save.js';
import { MAP_CHAPTERS, chapterDone, onwardChapter, chapterSearch } from '../engine/book/map-chapters.js';
import { BOOK_3D, BOOK_SHOWS, BOOK_VIDEOS, isVideoUnlocked } from '../engine/book/videos.js';
import { bookState, isUnlocked, parseCards } from '../engine/book/cards.js';
import { showAddress } from '../engine/book/show-player.js';
import { wantsOpening } from '../chapters/formali-score.js';
import { chapterMark } from '../chapters/kaflaskil-score.js';
import { warmRide, prepareRide } from '../chapters/ferdin-ride.js';
import { chapter as replay } from '../chapters/ferdin.js';
import { lifted } from '../chapters/hatid.js';
import { emptyWorld } from './characters.mjs';

test('the whole book opens on a story-only playthrough, even after reloading between chapters', () => {
  const cards = parseCards(JSON.parse(fs.readFileSync(new URL('../assets/book/cards.json', import.meta.url), 'utf8')));
  const videos = [...BOOK_VIDEOS, ...BOOK_SHOWS, ...BOOK_3D];
  const values = new Map();
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  const openCards = [], openVideos = [];
  function check(addedCards, addedVideos) {
    const state = bookState(createSave(storage));
    openCards.push(...addedCards);
    openVideos.push(...addedVideos);
    assert.deepEqual(cards.filter(c => isUnlocked(c, state)).map(c => c.id).sort(), openCards.sort());
    assert.deepEqual(videos.filter(v => isVideoUnlocked(v, state)).map(v => v.id).sort(), openVideos.sort());
    assert.deepEqual([state.findings, state.fossils], [[], []]);
  }
  check(['mosi'], ['heimur', 'fidrildi3d']);
  const chapters = [
    [['kambedla', 'kalligrammatid', 'beetle', 'frog', 'snail', 'birds'], ['grannar']],
    [['uggedla', 'waterbeetle', 'waterstrider', 'salamander', 'dragonfly'], ['landrek', 'tjorn3d']],
    [['thorsedla', 'turtle', 'fish', 'earlybird'], ['thorsedla', 'fuglar', 'mary']],
    [['flugedla'], ['krakkar', 'raf', 'vaengir', 'flugedla3d']],
    [['sloedla'], ['fundur', 'steinn', 'djamm']],
    [['gramedla'], ['gramedla', 'tennur', 'gramedla3d']],
  ];
  for (const [i, row] of MAP_CHAPTERS.entries()) {
    createSave(storage).addStar(row.star);
    check(...chapters[i]);
  }
  createSave(storage).addSeen('hatid');
  check([], ['loftsteinn', 'veisla', 'ferdin']);
  createSave(storage).addSeen(STORY_COMPLETE);
  check(['ammonite', 'trilobite', 'tooth', 'footprint', 'leaf', 'amber', 'egg', 'skeleton'], ['formali', 'ferdin-til-baka']);
  assert.equal(openCards.length, cards.length);
  assert.equal(openVideos.length, videos.length);
});

test('discoveries can still open videos immediately, before the corresponding chapter star', () => {
  const save = createSave(null);
  for (const [video, find] of [['fuglar', 'earlyBird'], ['mary', 'ammonite'], ['raf', 'amber'], ['steinn', 'skeleton'], ['tennur', 'tooth']]) {
    const entry = BOOK_VIDEOS.find(v => v.id === video);
    assert.equal(isVideoUnlocked(entry, bookState(save)), false, video);
    if (find === 'earlyBird') save.addFinding(find);
    else save.addHalsFound(find);
    assert.equal(isVideoUnlocked(entry, bookState(save)), true, video);
  }
});

test('a fresh game has one opening, six invitations and one finale before its two bonus videos', async () => {
  const values = new Map();
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  const bonus = save => BOOK_VIDEOS.filter(v => v.bonus && isVideoUnlocked(v, save.get())).map(v => v.id);
  const route = [...MAP_CHAPTERS.map(row => row.chapter), 'hatid'];
  let id = defaultChapter(createSave(storage));
  for (const [i, expected] of route.entries()) {
    // Following Áfram loads a new page. Check its address and what a reload
    // of the root URL would choose from the same saved progress.
    const save = createSave(storage);
    assert.equal(id, expected);
    assert.equal(defaultChapter(save), expected);
    assert.equal(wantsOpening(id, false, false, save.get().seen, null), i === 0);
    if (!i) save.addSeen('formali');
    assert.deepEqual(bonus(save), []);
    const { chapter } = await import('../chapters/' + id + '.js');
    assert.ok(chapterMark(id));
    const again = chapterDone(id, save);
    if (i < MAP_CHAPTERS.length) save.addStar(MAP_CHAPTERS[i].star);
    const next = onwardChapter({ playing: id, next: chapter.next, again, save });
    assert.equal(next, route[i + 1] ?? null);
    id = next && new URLSearchParams(chapterSearch(next)).get('chapter');
  }
  const save = createSave(storage);
  save.addSeen('hatid');
  const tile = BOOK_SHOWS.find(v => v.id === 'ferdin');
  assert.equal(isVideoUnlocked(tile, save.get()), true);
  assert.equal(showAddress(tile), '?chapter=ferdin&syning=1');
  save.addSeen('video:ferdin');
  assert.deepEqual(bonus(save), []);
  assert.equal(defaultChapter(createSave(storage)), 'hatid');
  save.addSeen(STORY_COMPLETE);
  assert.deepEqual(bonus(createSave(storage)), ['formali', 'ferdin-til-baka']);
  assert.equal(BOOK_VIDEOS.find(v => v.id === 'ferdin-til-baka').src, '/myndbond/ferdin-til-baka.mp4');
});

test('WebGL warms the live constellations and the homecoming for both festival and replay without film artwork', async t => {
  assert.equal(replay, lifted);
  const requests = [];
  t.mock.method(THREE.ImageLoader.prototype, 'loadAsync', async url => { requests.push(url); return {}; });
  for (const whole of [false, true]) {
    const world = emptyWorld();
    const compiled = [];
    world.renderer = {
      isWebGLRenderer: true,
      async compileAsync(scene, camera) {
        compiled.push({ scene, camera });
      },
    };
    const c = { world };
    const warm = warmRide(c, { whole });
    prepareRide({time: 0}, c);
    await warm.settled;
    assert.ok(warm.done);
    // warmRide deliberately recovers from shader errors. Check cameras here
    // so an assertion inside compileAsync cannot become a swallowed rejection.
    const home = compiled.filter(item => item.scene === warm.homecoming.scene);
    assert.equal(home.length, 1);
    assert.ok(home[0].camera.isOrthographicCamera);
    const ride = compiled.filter(item => item.scene !== warm.homecoming.scene);
    assert.ok(ride.every(item => item.camera === world.camera));
    assert.deepEqual(ride.map(item => item.scene.name),
      whole ? ['Ferðin: the ride warmed', world.scene.name] : ['Ferðin: the ride warmed']);
    assert.equal(ride.some(item => item.scene === world.scene), whole);
    warm.homecoming.dispose();
    assert.equal(c.cinemaArt, undefined);
    assert.deepEqual(requests, []);
  }
});

// The menu of Slóeðla's song game (lab page): the best stars kept on the device, the steps and what the DJ says and plays,
// the DJ's lines and the songs' previews and pictures on disk.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBest } from '../engine/sloedla/best.js';
import { createMenu } from '../engine/sloedla/menu.js';
import { createSeats } from '../engine/fjolspil/seats.js';
import { DJ_LINES, DJ_TAKES, createDj } from '../engine/sloedla/dj.js';
import { SONGS_V2 } from '../engine/sloedla/v2/songs/index.js';
import { createFakeContext } from './fake-audio.mjs';
import fs from 'node:fs';
import { createBrot } from '../engine/sloedla/brot.js';
import { createMenuClaps } from '../engine/sloedla/menu-claps.js';
import { timelineOf } from '../engine/sloedla/v2/format.js';

/** A storage in memory, like localStorage, with `seed` entries in it. */
function memoryStorage(seed = {}) {
  const store = new Map(Object.entries(seed));
  return { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
}

test('records: stars and points kept per song and level, each only ever higher', () => {
  const storage = memoryStorage();
  const best = createBest(storage);
  assert.deepEqual(best.get('pixel', 'barn'), { stars: 0, points: 0 });
  assert.equal(best.record('pixel', 'barn', { stars: 3, points: 6000 }), true);
  assert.equal(best.record('pixel', 'barn', { stars: 2, points: 7000 }), true, 'more points is a record');
  assert.equal(best.record('pixel', 'barn', { stars: 2, points: 5000 }), false);
  assert.deepEqual(best.get('pixel', 'fullordinn'), { stars: 0, points: 0 });
  assert.deepEqual(createBest(storage).get('pixel', 'barn'), { stars: 3, points: 7000 }, 'kept on the device');
});

test('records: the old three-star records are not read as five', () => {
  const storage = memoryStorage({ 'mosi-sloedla-best': JSON.stringify({ 'pixel/barn': 3 }) });
  assert.deepEqual(createBest(storage).get('pixel', 'barn'), { stars: 0, points: 0 });
});

test('records: a storage that throws, or none, works and remembers for the visit', () => {
  const broken = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } };
  for (const best of [createBest(broken), createBest(null)]) {
    assert.deepEqual(best.get('fonk', 'barn'), { stars: 0, points: 0 });
    assert.equal(best.record('fonk', 'barn', { stars: 4, points: 8200 }), true);
    assert.deepEqual(best.get('fonk', 'barn'), { stars: 4, points: 8200 });
  }
});

const songs = [{ id: 'pixel' }, { id: 'stattu-upp' }];

test('setup cards: solo choices take one step back at a time and retain the level and lanes', () => {
  const menu = createMenu({ songs, song: 'pixel' });
  assert.equal(menu.setup().panel, 'home');
  menu.unlock();
  menu.mode(false);
  assert.deepEqual(menu.setup(), { panel: 'level', withFriends: false });
  menu.choose('stig', 'fullordinn');
  assert.equal(menu.setup().panel, 'lanes');
  menu.choose('brautir', 2);
  menu.toSongs();
  assert.deepEqual(menu.play(), { song: 'pixel', lanes: 2, level: 'fullordinn', together: false, mine: null });
  menu.back();
  assert.equal(menu.setup().panel, 'lanes');
  menu.previous();
  assert.equal(menu.setup().panel, 'level');
  menu.previous();
  assert.equal(menu.setup().panel, 'home');
  assert.equal(menu.state().lanes, 2);
  assert.equal(menu.state().level, 'fullordinn');
});

test('setup cards: the lobby opens after the lineup and stays open while editing choices', () => {
  const seats = createSeats();
  const menu = createMenu({ songs, song: 'pixel', seats: seats.list });
  menu.mode(true);
  menu.choose('stig', 'barn');
  assert.deepEqual(menu.setup(), { panel: 'lanes', withFriends: true });
  assert.equal(menu.state().together, false);
  menu.choose('brautir', 3);
  menu.together();
  assert.equal(menu.setup().panel, 'friends');
  assert.equal(menu.toSongs(), null);
  menu.setMine('b');
  assert.equal(menu.toSongs(), null);
  seats.join({ guestId: 'anna', name: 'Anna', avatar: 'sloedla', level: 'barn' });
  assert.ok(menu.toSongs());
  menu.back();
  assert.equal(menu.setup().panel, 'friends');
  menu.previous();
  assert.equal(menu.setup().panel, 'lanes');
  assert.equal(menu.state().mine, 'b');
  assert.equal(menu.state().together, true);
  menu.previous();
  assert.equal(menu.setup().panel, 'level');
  menu.previous();
  assert.deepEqual(menu.setup(), { panel: 'home', withFriends: false });
  assert.equal(menu.state().mine, null);
  assert.equal(menu.state().together, false);
});

test('setup cards: the first concert can open the band directly or go straight to the songs', () => {
  const menu = createMenu({ songs });
  menu.toSongs();
  menu.back();
  assert.equal(menu.setup().panel, 'home');
  menu.together();
  assert.deepEqual(menu.setup(), { panel: 'friends', withFriends: true });
  assert.equal(menu.toSongs(), null);
});

test('menu: who plays, then the songs; a pick says its line and plays its bit; back and other', () => {
  const menu = createMenu({ songs });
  menu.unlock();
  assert.deepEqual(menu.choose('stig', 'fullordinn'), [{ hush: true }, { say: 'fullordinn' }]);
  menu.choose('brautir', 2);
  assert.deepEqual(menu.toSongs(), [{ hush: true }, { say: 'hvadalag' }]);
  assert.deepEqual(menu.pick('stattu-upp'), [{ hush: true }, { stop: true }, { say: 'lag-stattu-upp' }, { brot: 'stattu-upp' }]);
  assert.deepEqual(menu.pick('nope'), []);
  assert.deepEqual(menu.play(), { song: 'stattu-upp', level: 'fullordinn', lanes: 2, together: false, mine: null });
  assert.deepEqual(menu.other(), [{ say: 'hvadalag' }]);
  assert.equal(menu.state().step, 'lag');
  assert.deepEqual(menu.back(), [{ hush: true }, { stop: true }, { say: 'hverspilar' }]);
  assert.equal(menu.state().step, 'hver');
});

test('menu: a pick in step 1 is said, and the first tap that is a pick cuts the greeting', () => {
  const menu = createMenu({ songs });
  assert.deepEqual(menu.choose('stig', 'fullordinn'), [], 'nothing before the sound is open');
  assert.deepEqual(menu.unlock(), [{ say: 'hverspilar' }]);
  assert.deepEqual(menu.choose('stig', 'barn'), [{ hush: true }, { say: 'barn' }]);
  assert.deepEqual(menu.choose('stig', 'fullordinn'), [{ hush: true }, { say: 'fullordinn' }]);
  assert.deepEqual(menu.choose('brautir', 2), [{ hush: true }, { say: 'tvaer' }]);
  assert.deepEqual(menu.choose('brautir', 3), [{ hush: true }, { say: 'thrjar' }]);
});

test('menu: the same card again says and plays nothing new while its bit plays', () => {
  const menu = createMenu({ songs });
  menu.unlock();
  menu.toSongs();
  assert.equal(menu.pick('pixel').length, 4);
  assert.deepEqual(menu.pick('pixel'), []);
  menu.other();
  assert.equal(menu.pick('pixel').length, 4, 'after a round its bit is not playing: it plays again');
});

test('retry a failed preview in place, keep a newer tap ahead of a late one and cache successes', async t => {
  let release;
  const success = { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
  let times = 0;
  t.mock.method(globalThis, 'fetch', async id => {
    if (id === 'slow') return new Promise(resolve => { release = () => resolve(success); });
    return ++times === 1 ? { ok: false, status: 503 } : success;
  });
  const context = createFakeContext({ state: 'running' });
  context.decodeAudioData = async () => ({ duration: 10 });
  const brot = createBrot({ context, output: context.destination, src: id => id });
  const menu = createMenu({ songs });
  menu.unlock();
  menu.toSongs();
  menu.pick('pixel');
  const late = brot.play('slow');
  menu.previewed('pixel', await brot.play('pixel'));
  assert.equal(menu.pick('pixel').length, 4, 'retry immediately after the 503');
  menu.previewed('pixel', await brot.play('pixel'));
  release();
  assert.equal(await late, undefined);
  assert.deepEqual(menu.pick('pixel'), []);
  assert.equal(context.bufferSources.length, 1);
  brot.stop();
  assert.equal(await brot.play('pixel'), true);
  assert.equal(times, 2);
});

test('the DJ answers three claps on the next beat, in the same rhythm, until Play or another pick', t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 0 });
  const calls = [];
  const rhythm = createMenuClaps({
    now: () => Date.now() / 1000, brot: { beats: () => 1.5 },
    show: (n, echo) => { if (echo) calls.push([n, Date.now()]); },
  });
  const wait = ms => t.mock.timers.tick(ms);
  const three = () => { rhythm.tap(120); wait(200); rhythm.tap(120); wait(350); rhythm.tap(120); };
  three();
  wait(250); wait(200); wait(350);
  assert.deepEqual(calls, [[1, 800], [2, 1000], [3, 1350]]);
  three();
  rhythm.reset();
  wait(250);
  assert.equal(calls.length, 3);
});

test('menu: Spila! gets everyone ready once; Spilum aftur says nothing; no second start while one loads', () => {
  const menu = createMenu({ songs });
  menu.unlock();
  assert.equal(menu.go(), null, 'no song, no start');
  menu.pick('pixel');
  assert.deepEqual(menu.go(), [{ hush: true }, { stop: true }, { say: 'tilbuin' }]);
  assert.equal(menu.state().step, 'hlada');
  assert.equal(menu.go(), null, 'a double tap starts one round');
  assert.equal(menu.again(), null);
  menu.begun();
  assert.deepEqual(menu.again(), [{ hush: true }]);
  assert.equal(menu.again(), null);
});

test('menu: nothing before the first tap; the greeting once when it opens the sound', () => {
  const menu = createMenu({ songs });
  assert.deepEqual(menu.toSongs(), [{ hush: true }]);
  assert.deepEqual(menu.pick('pixel'), [{ hush: true }, { stop: true }]);
  menu.back();
  assert.deepEqual(menu.unlock(), [{ say: 'hverspilar' }]);
  assert.deepEqual(menu.unlock(), []);
});

test('menu: no song, no play; an address song is picked when the songs open', () => {
  assert.equal(createMenu({ songs }).play(), null);
  const menu = createMenu({ songs, song: 'pixel' });
  menu.toSongs();
  assert.equal(menu.state().song, 'pixel');
  assert.equal(createMenu({ songs, song: 'gamalt' }).state().song, null, 'an old or unknown id picks nothing');
});

test('menu: Spilum saman waits for both Egill and a friend, in either order', () => {
  const seats = createSeats();
  const menu = createMenu({ songs, seats: seats.list });
  seats.join({ guestId: 'anna', name: 'Anna', avatar: 'thorsedla', level: 'barn' });
  assert.deepEqual(menu.together(), [{ hush: true }], 'nothing said before the first tap');
  menu.unlock();
  assert.deepEqual(menu.together(), [{ hush: true }, { say: 'saman' }]);
  assert.equal(menu.state().together, true);
  assert.equal(menu.toSongs(), null, 'no songs before Egill has his dinosaur');
  assert.equal(menu.state().step, 'hver');
  assert.deepEqual(menu.setMine('a'), []);
  assert.deepEqual(menu.toSongs(), [{ hush: true }, { say: 'hvadalag' }]);
  menu.pick('pixel');
  assert.deepEqual(menu.play(), { song: 'pixel', level: 'barn', lanes: 3, together: true, mine: 'a' });
});

test('a scan, a vacant seat or the DJ alone cannot start multiplayer, including a replay', () => {
  const seats = createSeats();
  const menu = createMenu({ songs, song: 'pixel', seats: seats.list });
  menu.mode(true);
  assert.equal(menu.toSongs(), null);
  menu.choose('stig', 'barn');
  menu.choose('brautir', 2);
  menu.together();
  menu.setMine('a');
  assert.equal(menu.ready(), false);
  assert.equal(menu.toSongs(), null);
  assert.equal(menu.go(), null);
  seats.addAi({ name: 'DJ', avatar: 'kambedla' });
  assert.equal(menu.ready(), false);
  seats.removeAi();
  const guest = { guestId: 'anna', name: 'Anna', avatar: 'thorsedla', level: 'barn' };
  const n = seats.join(guest).seat;
  assert.equal(menu.ready(), true);
  assert.equal(menu.state().step, 'hver', 'a phone never advances the host');
  assert.ok(menu.toSongs());
  seats.presence(n, false);
  assert.equal(menu.go(), null, 'the phone left while the confirmation was open');
  assert.equal(menu.again(), null);
  assert.equal(menu.other(), null);
  seats.presence(n, true);
  assert.ok(menu.go());
  menu.begun();
  seats.presence(n, false);
  assert.equal(menu.again(), null);
  seats.join(guest);
  assert.ok(menu.again());
  menu.begun();
  menu.other();
  menu.back();
  seats.presence(n, false);
  menu.alone();
  menu.mode(false);
  assert.ok(menu.toSongs());
  assert.ok(menu.go(), 'solo always works');
});

test('a phone needs a different dinosaur in this lineup', () => {
  const seats = createSeats();
  const menu = createMenu({ songs, lanes: 2, seats: seats.list });
  menu.together();
  menu.setMine('a');
  for (const avatar of ['kambedla', 'sloedla', 'thorsedla']) {
    seats.join({ guestId: 'a', name: 'Anna', avatar, level: 'barn' });
    assert.equal(menu.ready(), avatar === 'thorsedla');
  }
});

test('menu: a guest joining: the DJ says kom', () => {
  const menu = createMenu({ songs });
  menu.unlock();
  assert.deepEqual(menu.joined(), [], 'nobody joins Egill playing alone');
  menu.together();
  assert.deepEqual(menu.joined(), [{ say: 'kom' }]);
});

test('menu: Spila einn: one player again, the songs open', () => {
  const menu = createMenu({ songs });
  menu.unlock();
  menu.together();
  assert.deepEqual(menu.alone(), [{ hush: true }]);
  assert.deepEqual([menu.state().together, menu.state().mine], [false, null]);
  assert.deepEqual(menu.toSongs(), [{ hush: true }, { say: 'hvadalag' }]);
  menu.pick('pixel');
  assert.deepEqual(menu.play(), { song: 'pixel', level: 'barn', lanes: 3, together: false, mine: null });
});

test('menu: self-play opens on the songs with the address song picked', () => {
  const menu = createMenu({ songs, song: 'stattu-upp', self: true });
  assert.deepEqual(menu.state(), { step: 'lag', level: 'barn', lanes: 3, song: 'stattu-upp', heard: false, together: false, mine: null });
});

test('every song has the DJ\'s line, more than one way of saying it', () => {
  for (const { id } of SONGS_V2) assert.ok(DJ_LINES[`lag-${id}`]?.length >= 2, id);
  assert.ok(DJ_LINES.hverspilar?.length >= 1 && DJ_LINES.hvadalag?.length >= 2);
  assert.equal(DJ_LINES['lag-stattu-upp'][0], 'Blár ópal! Stattu upp, svo gott að það ætti að vera bannað!');
  assert.equal(SONGS_V2.find(song => song.id === 'stattu-upp').by, undefined);
  assert.deepEqual(DJ_TAKES.filter(take => take.key === 'lag-stattu-upp').map(take => take.id),
    ['lag-stattu-upp-1', 'lag-stattu-upp-3']);
});

test('hush stops the line he is saying', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });
  try {
    const context = createFakeContext({ state: 'running' });
    const talks = [];
    const dj = createDj({ context, output: context.destination, src: id => id, onTalk: (at, seconds) => talks.push(seconds) });
    await dj.load();
    assert.ok(dj.play('hvadalag') > 0);
    const take = context.bufferSources.at(-1);
    assert.ok(DJ_LINES.hvadalag.includes(dj.said()), 'the words of the take he says, for the bubble');
    dj.hush();
    assert.ok(take.stopTime !== undefined && take.stopTime <= context.currentTime + 0.1, 'stopped at once');
    assert.equal(talks.at(-1), 0, 'the music comes back up');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('every song has its preview on disk, about ten seconds, from inside the song', async () => {
  for (const entry of SONGS_V2) {
    const song = (await entry.load()).default;
    assert.ok(entry.brot >= 0 && entry.brot + 10 <= timelineOf(song).length, entry.id);
    assert.ok(fs.statSync(new URL(`../assets/audio/sloedla/v2/${entry.id}/brot.mp3`, import.meta.url)).size > 40_000, entry.id);
  }
});

test('the preview player: one at a time, faded out on stop', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });
  try {
    const context = createFakeContext({ state: 'running' });
    const brot = createBrot({ context, output: context.destination, src: id => id });
    await brot.play('a');
    const a = context.bufferSources.at(-1);
    await brot.play('b');
    const b = context.bufferSources.at(-1);
    assert.notEqual(a, b);
    assert.ok(a.stopTime !== undefined && a.stopTime <= context.currentTime + 0.35, 'the last one goes when the next comes');
    assert.equal(b.stopTime, undefined);
    brot.stop();
    assert.ok(b.stopTime !== undefined && b.stopTime <= context.currentTime + 0.35);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('every song says its tempo in the list, the same as the song itself', async () => {
  for (const entry of SONGS_V2) assert.equal(entry.bpm, (await entry.load()).default.tempo.bpm, entry.id);
});

test('the preview goes round while its card is picked, and counts its beats from its own start', async () => {
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });
  try {
    const context = createFakeContext({ state: 'running' });
    context.decodeAudioData = async () => context.createBuffer(2, context.sampleRate * 10, context.sampleRate);
    const brot = createBrot({ context, output: context.destination, src: id => id, bpmOf: id => ({ a: 120, b: 150 })[id] ?? null });
    assert.equal(brot.beats(), null);
    await brot.play('a');
    assert.equal(context.bufferSources.at(-1).loop, true);
    context.advance(1);
    assert.ok(Math.abs(brot.beats() - 2) < 1e-6, 'two beats in a second at 120');
    await brot.play('b');
    context.advance(0.4);
    assert.ok(Math.abs(brot.beats() - 1) < 1e-6, 'the newest song, at its tempo, from its start');
    context.advance(10);
    assert.ok(Math.abs(brot.beats() - 1) < 1e-6, 'round again after its ten seconds');
    brot.stop();
    assert.equal(brot.beats(), null);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('every song has its picture on disk, its source and licence said', () => {
  const credits = fs.readFileSync(new URL('../assets/sloedla/valmynd/KREDIT.md', import.meta.url), 'utf8');
  for (const entry of [...SONGS_V2, { id: 'dj', card: 'dj.webp' }]) {
    assert.ok(fs.existsSync(new URL(`../assets/sloedla/valmynd/${entry.card}`, import.meta.url)), entry.id);
    assert.ok(credits.includes(entry.card), `KREDIT.md says where ${entry.card} is from`);
    if (entry.hue) assert.match(entry.hue, /^#[0-9a-f]{6}$/i);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SONGS_V2, loadSongV2 } from '../engine/sloedla/v2/songs/index.js';
import { concertSong, durationLabel, recordId, sourceTime } from '../engine/sloedla/concert.js';
import { timelineOf, validateSong } from '../engine/sloedla/v2/format.js';
import { sectionChart, chartProblems } from '../engine/sloedla/v2/chart.js';
import { createPlayer } from '../engine/sloedla/v2/player.js';
import { createFestival, setList } from '../engine/sloedla/festival.js';
import { createSongGame } from '../engine/sloedla/game.js';
import { LEVELS } from '../engine/sloedla/chart.js';
import { FRIENDS } from '../engine/sloedla/friends.js';
import { createBest } from '../engine/sloedla/best.js';
import { createSave, awardSticker } from '../engine/save.js';
import { createBook } from '../engine/book/book.js';
import { FakeDocument } from './fake-dom.mjs';
import { createFakeContext } from './fake-audio.mjs';

const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-6, x + ' ≠ ' + y);
const labels = {
  sloedla: ['3:12', '0:54'], 'stattu-upp': ['2:57', '0:59'],
  froskadjamm: ['2:02', '0:54'], 'jordin-hristist': ['2:00', '0:55'],
  'upp-med-vaengina': ['2:00', '0:55'],
  'eg-bid-eftir-ther': ['2:11', '0:57'],
};
// The original full-length normal charts, indexed by difficulty and number of lanes.
const classic = {
  sloedla: { barn: { 2: 107, 3: 156 }, fullordinn: { 2: 324, 3: 469 } },
  'stattu-upp': { barn: { 2: 95, 3: 141 }, fullordinn: { 2: 236, 3: 349 } },
  froskadjamm: { barn: { 2: 69, 3: 88 }, fullordinn: { 2: 211, 3: 272 } },
  'jordin-hristist': { barn: { 2: 68, 3: 85 }, fullordinn: { 2: 180, 3: 255 } },
  'upp-med-vaengina': { barn: { 2: 83, 3: 108 }, fullordinn: { 2: 247, 3: 332 } },
  'eg-bid-eftir-ther': { barn: { 2: 59, 3: 79 }, fullordinn: { 2: 187, 3: 219 } },
};
test('all songs and both arrangements keep their own records alongside old records', async () => {
  assert.deepEqual(
    SONGS_V2.map((entry) => entry.id),
    Object.keys(labels),
  );
  const best = createBest(null);
  for (const id of ['pixel', 'fonk', 'boogie']) {
    best.record(id, 'barn', { stars: 4, points: 7200 });
    assert.equal(await loadSongV2(id), null);
  }
  for (const id of Object.keys(labels)) {
    best.record(recordId(id, false), 'barn', { stars: 4, points: 16100 });
    best.record(recordId(id, true), 'barn', { stars: 5, points: 3000 });
    assert.deepEqual(best.get(id, 'barn'), { stars: 4, points: 16100 });
    assert.equal(best.get(recordId(id, true), 'barn').stars, 5);
  }
  assert.equal(best.get('fonk', 'barn').points, 7200);
});

for (const entry of SONGS_V2)
  for (const short of [false, true]) {
    const title = entry.name + (short ? ' stutt' : ' heilt');
    test(title + ' keeps the downbeats, solo, finale and both levels in sync', async () => {
      const master = await loadSongV2(entry.id);
      const before = JSON.stringify(master);
      const song = concertSong(master, short);
      const { sections, beat, length } = timelineOf(song);
      if (!short) assert.equal(song, master, 'the full recording uses the original master directly');
      const { voices, music } = setList(song);
      for (const { time } of [...voices, ...music]) assert.ok(time > 0 && time < length);
      if (!short) {
        const first = (key) => voices.find((v) => v.key === key).time;
        if (song.id === 'sloedla') {
          near(first('ludur') + beat * 5, 46.08);
          assert.equal(music.filter((e) => e.kind === 'choir').length, 14);
        } else if (song.id === 'stattu-upp') {
          near(first('platan'), 82 * beat);
          assert.equal(music.filter((e) => e.kind === 'scratch').length, 2);
          assert.ok(first('standa') > first('platan'));
        }
        assert.equal(voices.filter((e) => e.key === 'svar').length, ['sloedla', 'stattu-upp'].includes(song.id) ? 2 : 0);
      }
      assert.deepEqual(validateSong(song), []);
      assert.equal(durationLabel(entry, short), labels[entry.id][+short]);
      assert.equal(Math.round(length / beat / 4), short ? entry.shortBars : entry.bars);
      assert.notEqual(recordId(entry.id, true), recordId(entry.id, false));
      assert.equal(recordId(entry.id, false), entry.id);
      near(sourceTime(song.cuts, length - 1), timelineOf(master).length - 1);
      for (const level of ['barn', 'fullordinn'])
        for (const roles of [
          ['b', 'a', 'c'],
          ['a', 'c'],
        ]) {
          const notes = sections.flatMap((s) => sectionChart(song, s.index, 'normal', { level, roles }));
          assert.deepEqual(chartProblems(notes, { beat, level, roles }), []);
          assert.equal(notes.at(-1).role, 'a');
          const lastBeat = { 'stattu-upp': 24, 'upp-med-vaengina': 2, 'eg-bid-eftir-ther': 10 }[song.id] ?? 0;
          near(notes.at(-1).t, sections.at(-1).start + lastBeat * beat);
          for (const n of notes.filter((n) => !n.part)) {
            const original = sourceTime(song.cuts, n.t) / beat;
            assert.ok(master.chart[level].some((a) => a.owner === n.role && Math.abs(a.beat - original) < 1e-6));
          }
          if (!short) assert.equal(notes.length, classic[song.id][level][roles.length]);
          if (!short && song.id === 'sloedla') {
            const solo = sections.find((s) => s.name === 'lagid');
            const beats = notes.filter((n) => n.section === solo.index && n.part && n.role === 'a').map((n) => n.beat);
            assert.deepEqual(
              beats,
              level === 'barn' ? [96, 104, 112, 120] : [96, 97.5, 104, 105.5, 107, 112, 113.5, 115, 116, 120, 121.5, 123, 123.5, 124],
            );
          }
        }
      assert.equal(JSON.stringify(master), before);
    });
    test(title + ' plays every stem at the matching source time and uses the original miss and rejoin rules', async () => {
      const master = await loadSongV2(entry.id);
      const song = { ...concertSong(master, short) };
      song.layers = song.layers.map((layer) => (layer.stem ? { ...layer, buffer: { duration: 200, name: layer.stem } } : layer));
      const context = createFakeContext({ state: 'running' }),
        played = [];
      const clock = { start() {}, contextTimeOf: (t) => t + 0.4 };
      const player = createPlayer({
        context,
        song,
        clock,
        out: context.createGain(),
        sounds: { play() {}, oops: (role) => played.push(role) },
      });
      try {
        player.start(0.4);
        const stems = song.layers.filter((l) => l.stem);
        assert.equal(context.bufferSources.length, stems.length * (song.cuts?.length ?? 1));
        for (const layer of stems) {
          const sources = context.bufferSources.filter((b) => b.buffer === layer.buffer);
          assert.equal(sources.length, song.cuts?.length ?? 1);
          const cuts = (layer.voice && song.vocalCuts) || song.cuts || [];
          if (layer.voice && short && song.id === 'stattu-upp') {
            near(cuts[0].until, (31 * 60) / 130);
            near(cuts[0].until, cuts[1].start);
            near(cuts[1].from - cuts[1].start, song.cuts[1].from - song.cuts[1].start);
          }
          for (const [k, cut] of cuts.entries()) {
            near(sources[k].starts[0].when, 0.4 + cut.start - 0.014);
            near(sources[k].starts[0].offset, song.tempo.offset + cut.from - 0.014);
          }
        }

        while (context.currentTime < player.length + 0.4) {
          context.advance(0.1);
          player.pump();
        }
        const last = player.chart.at(-1);
        const before = played.length;
        for (let i = 0; i < 4; i++) player.miss(last);
        assert.equal(played.length, before + 4);
        assert.equal(player.isOpen('a'), false);
        assert.ok(player.hit(last));
        assert.ok(player.isOpen('a'));
      } finally {
        player.stop();
      }
    });
  }

test('classic button centres and the entire straight note path survive the concert effects', async (t) => {
  const song = await loadSongV2('sloedla');
  const samples = [];
  const g = new Proxy(
    {
      measureText: (text) => ({ width: text.length * 12 }),
      fillText(label, x, y) {
        if (label === '♪') samples.push([x, y]);
      },
    },
    { get: (target, key) => target[key] ?? (() => g) },
  );
  const canvas = { clientWidth: 960, clientHeight: 600, getContext: () => g };
  const before = Object.getOwnPropertyDescriptor(globalThis, 'document');
  t.after(() => {
    if (before) Object.defineProperty(globalThis, 'document', before);
    else delete globalThis.document;
  });
  globalThis.document = { createElement: () => ({ getContext: () => g }) };
  for (const level of ['barn', 'fullordinn'])
    for (const lanes of [2, 3]) {
      const roles = lanes === 3 ? ['b', 'a', 'c'] : ['a', 'c'];
      const { fall } = LEVELS[level];
      let time = 0;
      const clock = { time: () => time, contextTimeOf: () => null };
      const conductor = {
        chart: [{ t: 4, role: roles[0], section: 0 }],
        bpm: 125,
        expected: 1,
        length: 192,
        sectionAt: () => ({ index: 0, name: 'intro', variant: 'normal' }),
        isOpen: () => true,
      };
      const festival = createFestival({ song, clock, portraits: {}, closeInset: () => 0 });
      const game = createSongGame({
        canvas,
        cast: roles.map((role) => FRIENDS[role]),
        conductor,
        fall,
        clock,
        windows: LEVELS[level],
        festival,
      });
      const firstX = lanes === 3 ? 290.688 : 375.8784;
      for (const lane of [0, lanes - 1]) {
        const { x, y, r } = game.spot(lane);
        near(x, lane === 0 ? firstX : 960 - firstX);
        near(y, 501);
        near(r, 78);
        assert.equal(game.laneAt(x), lane);
      }
      for (const progress of [0, 0.5, 1]) {
        time = 4 - (1 - progress) * fall;
        samples.length = 0;
        game.frame(time * 1000);
        assert.equal(samples.length, 1);
        near(samples[0][0], firstX);
        // The note's glyph is centred one percent of its size below the glow's centre.
        assert.ok(Math.abs(samples[0][1] - (85 + progress * 416)) < 2);
      }
    }
});

// Offer more announcements than can fit and make sure none mask the recording.
function playWithBusyDj(song) {
  const { recorded, length } = setList(song);
  const log = [];
  const festival = createFestival({
    song, sounds: { roll() {} }, clock: { contextTimeOf: t => t },
  });
  festival.cue({ kind: 'start' }, 'byrjun', -2, () => 0);
  for (let frame = -40; frame < length * 20; frame++) {
    const t = frame / 20;
    if (frame % 10 === 0) festival.cue({ kind: 'milestone', streak: 50 }, 'r50', t, () => 0);
    festival.tick(t, .05, { playing: true, streak: 0, meter: 0 }, {
      play(key, { maxSeconds }) {
        if (maxSeconds < 1.1) return 0;
        assert.ok(!recorded.some(line => t < line.end && t + 1.1 > line.start), key + ' at ' + t);
        return 1.1;
      },
    }, log);
  }
  return { festival, log };
}

test('Ég bíð eftir þér keeps the pickup, the footsteps and both friends’ answers in both lengths', async () => {
  const master = await loadSongV2('eg-bid-eftir-ther');
  for (const short of [false, true]) {
    const song = concertSong(master, short);
    const { beat, sections, length, music, last } = setList(song);
    const light = sections.find(s => s.name === 'ljosfluga');
    if (short) {
      near(song.cuts[0].until, 15 * beat);
      near(song.cuts[1].start, 15 * beat);
      near(song.cuts[1].from, 119 * beat);
    }
    near(sourceTime(song.cuts, light.start - .19 * beat), 119.81 * beat);
    near(sourceTime(song.cuts, last.start), 136 * beat);
    assert.ok(!music.some(e => e.kind === 'roll'));
    const { festival, log } = playWithBusyDj(song);
    assert.ok(log.length > 0);
    for (const t of [beat, 6 * beat, light.start - .19 * beat, light.start + 9 * beat, length - 10 * beat]) {
      assert.equal(festival.quietBeat(t), true);
      assert.equal(festival.crowdGain(t), 0);
    }
    assert.equal(festival.quietBeat(last.start + 2 * beat), false);
    for (const chorus of sections.filter(s => s.name === 'vidlag')) {
      const step = chorus.startBeat + (chorus === last ? 18 : 17);
      for (const level of ['barn', 'fullordinn']) {
        const taps = sectionChart(song, chorus.index, 'normal', { level })
          .filter(n => n.role === 'c' && n.beat >= step && n.beat <= step + 3);
        assert.deepEqual(taps.map(n => n.beat - step), level === 'barn' ? [0, 2] : [0, 2, 2.5, 3]);
        near(song.chart[level].at(-1).beat * beat, length - 6 * beat);
      }
    }
    assert.equal(festival.coda(length - 7 * beat), false);
    assert.equal(festival.coda(length - 6 * beat), true);
  }
});

test('Jörðin hristist keeps the drum break, stomp pattern, spoken pause and encore in both lengths', async () => {
  const master = await loadSongV2('jordin-hristist');
  for (const layer of master.layers) {
    assert.ok(fs.statSync(new URL('../assets/audio/sloedla/v2/jordin-hristist/' + layer.stem, import.meta.url)).size > 1e6);
  }
  for (const short of [false, true]) {
    const song = concertSong(master, short);
    const { beat, sections, last, length } = setList(song);
    const solo = sections.find(s => s.name === 'solo');
    near(sourceTime(song.cuts, solo.start), 128 * beat);
    near(sourceTime(song.cuts, last.start), 160 * beat);
    near(solo.start, (short ? 16 : 128) * beat);
    for (const level of ['barn', 'fullordinn']) {
      const step = level === 'barn' ? ['c', 'a'] : ['c', 'b', 'a'];
      for (const section of [solo, last]) {
        const notes = sectionChart(song, section.index, 'normal', { level });
        const bar = notes.filter(n => n.beat >= section.startBeat + 4 && n.beat < section.startBeat + 7);
        assert.deepEqual(bar.map(n => n.role), step);
        assert.deepEqual(bar.map(n => n.beat - section.startBeat), level === 'barn' ? [4, 6] : [4, 5, 6]);
      }
      assert.equal(song.chart[level].some(n => n.beat > last.startBeat + 26 && n.beat < last.startBeat + 30), false);
      near(song.chart[level].at(-1).beat * beat, length - 12 * beat);
    }
    const { festival, log } = playWithBusyDj(song);
    assert.ok(log.length > 0);
    assert.ok(!log.some(([time]) => time >= solo.start && time < solo.end));
    assert.equal(festival.quietBeat(last.start + 28 * beat), true);
    assert.equal(festival.quietBeat(last.start + 30 * beat), false);
    assert.equal(festival.crowdGain(length - 2), 0);
  }
});

test('Upp með vængina keeps the ant, the final dive and the landing in both arrangements', async () => {
  const master = await loadSongV2('upp-med-vaengina');
  for (const layer of master.layers)
    assert.ok(fs.statSync(new URL('../assets/audio/sloedla/v2/' + master.id + '/' + layer.stem, import.meta.url)).size > 1e6);
  for (const short of [false, true]) {
    const song = concertSong(master, short);
    const { beat, sections, length, last, recorded, music } = setList(song);
    const ant = sections.find(s => s.name === 'maur');
    const answer = sections.find(s => s.name === 'mosi');
    near(sourceTime(song.cuts, ant.start), 112 * beat);
    near(sourceTime(song.cuts, answer.start), 144 * beat);
    near(sourceTime(song.cuts, last.start), 240 * beat);
    assert.equal(music.filter(e => e.kind === 'lights').length, short ? 1 : 3);
    const { festival, log } = playWithBusyDj(song);
    assert.ok(log.length > 0);
    assert.equal(festival.crowdGain(ant.end - beat), 0);
    assert.equal(festival.crowdGain(answer.start + 9 * beat), 0);
    assert.ok(festival.crowdGain(answer.start + 12 * beat) > 0);
    assert.ok(recorded.some(r => r.dj && r.start < last.start - beat && r.end >= last.start - .001));
    if (!short) {
      const sky = sections.find(s => s.name === 'sky');
      assert.equal(festival.quietBeat(sky.start + 6 * beat), true);
      assert.equal(festival.quietBeat(sky.end), false);
    }
    for (const level of ['barn', 'fullordinn']) {
      const notes = sectionChart(song, last.index, 'normal', { level });
      for (const call of [last.startBeat, last.startBeat + 16]) {
        const up = notes.filter(n => n.beat >= call && n.beat < call + 3);
        assert.deepEqual(up.map(n => n.beat - call), level === 'barn' ? [0, 2] : [0, 1, 2]);
        assert.ok(up.every(n => n.role === 'a'));
      }
      const final = song.chart[level].at(-1).beat * beat;
      near(final, length - 10 * beat);
      assert.equal(festival.coda(final - beat), false);
      assert.equal(festival.coda(final), true);
      assert.equal(festival.crowdGain(length - 1), 0);
    }
  }
});

test('Froskadjamm keeps both frog calls, the solo and the last croak in either edit', async () => {
  const master = await loadSongV2('froskadjamm');
  for (const short of [false, true]) {
    const song = concertSong(master, short);
    const { beat, sections, length } = setList(song);
    const calls = sections.find(s => s.name === 'kvakk');
    const solo = sections.find(s => s.name === 'solo');
    near(sourceTime(song.cuts, calls.start), 128 * beat);
    near(sourceTime(song.cuts, solo.start), 144 * beat);
    for (const level of ['barn', 'fullordinn']) {
      const notes = sectionChart(song, calls.index, 'normal', { level });
      assert.deepEqual(notes.filter(n => n.role === 'a' && n.beat < calls.startBeat + 3)
        .map(n => n.beat - calls.startBeat), level === 'barn' ? [0.5] : [0.5, 2]);
      near(song.chart[level].at(-1).beat * beat, length - 4 * beat);
    }
    const { festival, log } = playWithBusyDj(song);
    assert.ok(log.length > 1);
    assert.ok(log.every(([time]) => time >= 12 * beat && time < length - 4 * beat));
    assert.ok(!log.some(([time]) => time >= solo.start && time < solo.end));
    const coda = sections.at(-1).start;
    assert.ok(festival.crowdGain(calls.start) < festival.crowdGain(calls.start + 5 * beat));
    assert.equal(festival.crowdGain(coda), 0);
    assert.equal(festival.coda(coda - beat), false);
    assert.equal(festival.coda(coda), true);
  }
});

test('the DJ shares the mic with the crowd, drops stale streaks and calls a new record once', async () => {
  const song = await loadSongV2('stattu-upp');
  const clock = { contextTimeOf: (t) => t };
  const log = [],
    scratches = [],
    applause = [];
  const sounds = { roll() {}, whistle() {}, sparkle() {}, scratch: (t) => scratches.push(t) };
  const claps = { beat: (t) => applause.push(t) };
  const festival = createFestival({ song, clock, sounds, crowd: {}, claps, soloChild: true });
  const state = { playing: true, streak: 15, meter: 0, power: false, clapFrom: 3 };
  let busy = -1;
  const step = (time) =>
    festival.tick(
      time,
      0.05,
      state,
      {
        play(key, { answer, maxSeconds }) {
          if (maxSeconds < 1.1) return 0;
          assert.ok(time >= busy);
          assert.equal(!!answer, key === 'svar' || key === 'standa');
          busy = time + 1.1;
          return 1.1;
        },
      },
      log,
    );
  festival.cue({ kind: 'start' }, 'byrjun', 0, () => 0);
  step(0);
  festival.cue({ kind: 'milestone', streak: 50 }, 'r50', 0.2, () => 0);
  festival.miss(0.3, false);
  for (let i = 1; i <= 1060; i++) step(i / 20);
  assert.deepEqual(
    log.map((pair) => pair[1]),
    ['maettur', 'platan', 'hver', 'svar', 'heyri', 'svar'],
  );
  assert.equal(scratches.length, 2);
  assert.ok(applause.length > 0 && applause.every((t) => t < 3));
  assert.equal(
    setList(song, { soloChild: false }).voices.some((v) => v.key === 'svar'),
    false,
  );
  assert.equal(
    setList(song, { crowd: false }).voices.some((v) => v.answer),
    false,
  );
  state.playing = false;
  festival.record(178);
  step(178);
  step(184);
  assert.equal(log.filter((pair) => pair[1] === 'met').length, 1);
});

test('tickets follow the saved story, without losing the custom pond tune or accepting unknown songs', () => {
  let raw = null;
  const store = {
    getItem: () => raw,
    setItem: (key, s) => {
      raw = s;
    },
  };
  const save = createSave(store),
    elsewhere = createSave(store);
  save.addStar('k5_sloedla');
  save.setTune([0, 2, 4]);
  save.addSticker('sloedla', { song: 'sloedla', stars: 3, share: 0.62, best: 33 });
  elsewhere.addSticker('sloedla', { song: 'stattu-upp', stars: 5, share: 0.98, best: 16 });
  save.addSticker('sloedla', { song: 'sloedla', stars: 4, share: 0.78, best: 21 });
  save.addSticker('sloedla', { song: 'froskadjamm', stars: 3, share: 0.7, best: 17 });
  save.addSticker('sloedla', { song: 'jordin-hristist', stars: 2, share: 0.48, best: 12 });
  save.addSticker('sloedla', { song: 'upp-med-vaengina', stars: 2, share: 0.42, best: 10 });
  save.addSticker('sloedla', { song: 'eg-bid-eftir-ther', stars: 1, share: 0.22, best: 9 });
  save.addSticker('sloedla', { song: 'pixel', stars: 5, share: 1, best: 101 });
  const fresh = createSave(store);
  assert.deepEqual(fresh.getTickets(), [
    { song: 'stattu-upp', stars: 5, share: 0.98, best: 16 },
    { song: 'sloedla', stars: 4, share: 0.78, best: 33 },
    { song: 'froskadjamm', stars: 3, share: 0.7, best: 17 },
    { song: 'jordin-hristist', stars: 2, share: 0.48, best: 12 },
    { song: 'upp-med-vaengina', stars: 2, share: 0.42, best: 10 },
    { song: 'eg-bid-eftir-ther', stars: 1, share: 0.22, best: 9 },
  ]);
  assert.deepEqual(fresh.getTune(), [0, 2, 4]);
  const win = new EventTarget();
  win.location = { search: '' };
  const doc = new FakeDocument(['book']);
  const book = createBook(doc, { save: fresh, win });
  book.open('games');
  book.refresh();
  const tickets = doc.getElementById('book').findAll((el) => el.classList.contains('concert-ticket'));
  assert.equal(tickets.length, 6);
  assert.equal(tickets[2].children[0].textContent, 'Froskadjamm');
  assert.equal(tickets[3].children[0].textContent, 'Jörðin hristist!');
  assert.equal(tickets[4].children[0].textContent, 'Upp með vængina!');
  assert.equal(tickets[5].children[0].textContent, 'Ég bíð eftir þér');
  const sent = [];
  awardSticker(
    'sloedla',
    { parent: { postMessage: (...args) => sent.push(args) }, location: { origin: 'https://example.test' } },
    fresh.getTickets()[0],
  );
  assert.deepEqual(sent, [[{ type: 'mosi:sticker', game: 'sloedla', ticket: fresh.getTickets()[0] }, 'https://example.test']]);
});

test('each spoken cue has a locally playable take', () => {
  const source = JSON.parse(fs.readFileSync(new URL('../assets/audio/tonleikar/lines-source.json', import.meta.url)));
  const lines = JSON.parse(fs.readFileSync(new URL('../assets/audio/lines.json', import.meta.url)));
  assert.equal(source.length, 9);
  for (const { id } of source) {
    assert.ok(lines[id].duration > 1);
    assert.ok(fs.statSync(new URL('../' + lines[id].src, import.meta.url)).size > 10000);
  }
});

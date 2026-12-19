// The show follows the chart, never the other way round. Use the actual section starts
// so a second arrangement can have different verses without a second set of timestamps.
import { timelineOf } from './v2/format.js';
import { partNotes } from './v2/parts.js';
import { drawFestival, drawPortrait, drawContact } from './festival-view.js';

const answers = new Set(['svar', 'standa']);

// Beats within each phrase. The short concert removes whole phrases. A recorded
// line needs a free microphone too, including a little space for its last echo.
const pondLines = {
  inngangur: [[-6, 7], [7, 12, 'dj']],
  vidlag: [[0, 4], [16, 20]],
  svar: [[0, 4.3, 'dj'], [13, 16]],
  vers: [[23, 31]],
  kvakk: [[0, 3], [8, 12], [12, 16, 'dj']],
  solo: [[0, 12], [12, 16, 'dj']],
  hopp: [[0, 5], [5, 7.5, 'dj'], [7.5, 16]],
  utgangur: [[0, 3], [12, 14.5], [14.5, 16, 'dj']],
  endir: [[0, 4]],
};

// Keep the recorded dialogue, frog replies and drum call clear in both edits.
// The last eight beats of the two choruses have different punchlines.
const stompLines = {
  inngangur: [[-6, 7.5], [12, 16, 'dj']],
  vers: [[0, 5], [8, 13], [16, 21], [23, 31]],
  klapp: [[0, 7.5, 'dj']],
  froskur: [[0, 21], [24, 32]],
  solo: [[0, 4, 'dj'], [4, 27.5], [27.5, 32, 'dj']],
  endir: [[0, 12]],
};

// Beats relative to each cut. The second verse runs straight into Mosi's
// answer, even when the concert jumps from the introduction to the pond.
const flightLines = {
  inngangur: [[-8, 0], [0, 12, 'dj']],
  vers: [[0, 31]],
  flugtak: [[7.5, 16, 'dj']],
  vidlag: [[0, 30]],
  dyfa: [[0, 3.5]],
  maur: [[1.5, 32]],
  mosi: [[0, 16]],
  kall: [[0, 1], [8.5, 16, 'dj']],
  sky: [[0, 12]],
  flug: [[11.5, 16, 'dj']],
  endir: [[0, 12]],
};

// The firefly's first line is a pickup. Leave the walking interlude
// and the gap between the opening bells and the verse for the DJ.
const promiseLines = {
  inngangur: [[-6, 8]],
  vers: [[0, 30]],
  vidlag: [[0, 32]],
  lauf: [[2.7, 30]],
  ljosfluga: [[-1, 16]],
  endir: [[0, 16]],
};

export function setList(song, { soloChild = true, crowd = true } = {}) {
  const { beat, sections, length } = timelineOf(song);
  const title = sections.find((s) => s.name === 'lagid');
  const chorus = sections.filter((s) => s.name === 'vidlag');
  const last = sections.findLast((s) => s.name === 'lagid' || s.name === 'vidlag');
  const drop = sections.find((s) => s.name === 'drop');
  const pond = song.id === 'froskadjamm';
  const stomp = song.id === 'jordin-hristist';
  const flight = song.id === 'upp-med-vaengina';
  const promise = song.id === 'eg-bid-eftir-ther';
  function intervals(s) {
    if (promise) return promiseLines[s.name] ?? [];
    if (flight) return flightLines[s.name] ?? [];
    if (pond) return pondLines[s.name] ?? [];
    if (!stomp) return [];
    if (s.name === 'vidlag') return [[3.5, s === last ? 30 : 31]];
    return stompLines[s.name] ?? [];
  }
  const recorded = sections.flatMap(s => intervals(s).map(([from, to, who]) => ({
    start: s.start + beat * from, end: s.start + beat * to, dj: who === 'dj',
  })));
  const voices = [],
    music = [];
  const voice = (time, key, loud = false) => voices.push({ time, key, loud, answer: answers.has(key) });
  const fx = (time, kind, value) => music.push({ time, kind, value });
  const chant = (time) => {
    if (!soloChild || !crowd) return voice(time, 'skogur');
    // Five beats per question and four per answer. Leave a breath before the second call.
    voice(time, 'hver');
    voice(time + 5 * beat, 'svar');
    voice(time + 9 * beat, 'heyri');
    voice(time + 14 * beat, 'svar', true);
  };
  if (song.id === 'stattu-upp') {
    if (drop) {
      // The lead vocal trails off just after the downbeat. Drop in the DJ on beat three.
      voice(drop.start + beat * 2, 'platan');
      fx(drop.start + beat * 8, 'scratch', 4);
      fx(drop.start + beat * 12, 'scratch', 3);
      chant(drop.start + beat * 14);
    } else voice(chorus[0].start - beat * 7, 'platan');
    // The title has a short pickup. The crowd replies in the space after the held syllable.
    if (crowd)
      for (const section of chorus) {
        voice(section.start + beat * 6.5, 'standa');
        if (section === last) voice(section.start + beat * 30.5, 'standa', true);
      }
    const breakAt = sections.find((s) => s.name === 'brot');
    if (breakAt) voice(breakAt.start + 2 * beat, 'skogur');
  } else if (song.id === 'sloedla') {
    voice(title.start - 5 * beat, 'ludur');
    const flying = sections.find((s) => s.name === 'flug');
    if (flying) chant(flying.start + 2 * beat);
    const clap = sections.find((s) => s.name === 'klapp');
    if (clap && !song.short) voice(clap.start, 'skogur');
    const horn = song.layers.find((l) => l.id === 'ludur');
    if (crowd && horn) for (const note of partNotes(song, horn, last.index)) fx(note.t, 'choir', note);
  }
  for (const s of sections) {
    if (!['lagid', 'drop', 'vidlag'].includes(s.name)) continue;
    if (!stomp && !flight && !promise) fx(s.start - beat, 'roll');
    fx(s.start, 'lights');
  }
  const byTime = (a, b) => a.time - b.time;
  return { voices: voices.sort(byTime), music: music.sort(byTime), beat, length, sections, title, last, drop, pond, stomp, flight, promise, recorded };
}

// Reserve space for the next song cue. Streak announcements must never talk over a response
// or be delivered after the streak has gone. An important line can wait for the mic.
export function createFestival({ song, sounds, root, clock, crowd, claps, portraits, reduced, soloChild, preview, closeInset }) {
  const set = setList(song, { soloChild, crowd: !!crowd });
  const { beat, length, voices, music } = set;
  // Applause follows the spoken ending, on the friends' last step.
  const dialogue = set.pond || set.stomp || set.flight || set.promise;
  const landing = set.promise ? 10 : set.flight ? 2 : 0;
  const lastChord = dialogue ? set.sections.at(-1).start + landing * beat : Infinity;
  const coda = time => time >= lastChord - .001;
  const pauses = [];
  function pause(name, from, to) {
    const section = set.sections.find(s => s.name === name);
    if (section) pauses.push([section.start + from * beat, section.start + to * beat]);
  }
  if (set.stomp) pauses.push([set.last.start + 26 * beat, set.last.start + 30 * beat]);
  if (set.promise) {
    pause('inngangur', -6, 8);
    pause('vers', 12.8, 16);
    pause('ljosfluga', -1, 16);
    pause('endir', -1, 16);
  }
  if (set.flight) {
    pause('flugtak', 14, 16);
    pause('mosi', -3, 12);
    pause('sky', 0, 12);
    pause('flug', 12, 16);
  }
  const quietBeat = time => coda(time) || pauses.some(([from, to]) => time >= from - .001 && time < to - .001);
  function crowdGain(time) {
    if (!dialogue) return 1;
    if (quietBeat(time) || quietBeat(time + .35)) return 0;
    if (set.promise) return .14;
    return set.recorded.some(line => time >= line.start - .35 && time < line.end) ? .18 : .65;
  }
  let nextVoice = 0,
    nextFx = 0,
    nextBeat = 0,
    pending = null,
    until = -Infinity,
    quiet = -Infinity;
  let nextSnore = 0,
    nextBuild = 0,
    run = 0,
    lastWhistle = -Infinity,
    build = false;
  const show = {
    set,
    reduced,
    portraits,
    preview,
    closeInset,
    time: 0,
    beat,
    mood: 0,
    talking: -Infinity,
    lastHit: -Infinity,
    finale: -Infinity,
    lastRole: null,
    djLevel: 0,
    djSide: -1,
    celebrate: -Infinity,
    answer: false,
    flash: -Infinity,
    perfect: 0,
    voice: null,
  };
  function offer(key, time, priority = 1, ttl = 1.65, opts = {}) {
    if (priority < 3 && key === show.voice) return;
    if (pending && pending.until > time && pending.priority > priority) return;
    if (priority < 3 && time < quiet) return;
    pending = { key, priority, until: time + ttl, ...opts };
  }
  function cue(event, key, time, random) {
    if (event.kind === 'end') {
      pending = null;
      const full = soloChild && event.full && event.stars === 5 && !event.perfect;
      offer(full ? 'fagna' : key, time, 6, 6);
      return;
    }
    if (event.kind === 'start') {
      if (dialogue) return; // The recording already has an introduction.
      const n = random();
      offer(n < 0.4 && soloChild ? 'maettur' : n < 0.72 ? 'telja' : key, time, 3, 2.45);
    } else if (event.kind === 'milestone') {
      if (event.streak === 100) offer(soloChild ? 'hundrad' : key, time, 4, 4);
      else if (event.streak === 50) offer(key, time, 4, 3);
      else if (event.streak >= 20 && random() < 0.48 && show.voice !== (soloChild ? 'flug' : 'kraftur'))
        offer(soloChild ? 'flug' : 'kraftur', time, 2);
      else offer(key, time, event.streak === 10 && time > show.talking + 0.85 ? 3 : 2);
    } else if (event.kind === 'tier' && event.tier === 3) {
      offer(key, time, 4, 3);
    } else if (event.kind === 'clap') {
      offer(show.voice === 'skogur' || random() < 0.65 ? key : 'skogur', time, 3, 1.8);
    } else if (event.kind === 'rejoin') {
      offer(soloChild && show.voice !== 'afturmed' && (show.voice === key || random() < 0.6) ? 'afturmed' : key, time, 2);
    } else if (show.voice === key || (event.kind === 'big' && random() < 0.45 && show.voice !== 'kraftur')) offer('kraftur', time);
    else offer(key, time);
  }
  function speak(time, dj, log, playing) {
    if (!dj) return;
    if (playing) {
      while (nextVoice < voices.length && voices[nextVoice].time <= time + 0.045) {
        const { key, time: at, answer, loud } = voices[nextVoice++];
        if (time - at < 0.5) offer(key, at, 5, 0.52, { answer, loud });
      }
    }
    const line = playing ? set.recorded.find(line => time < line.end) : null;
    if (line && time >= line.start) {
      if (line.dj) {
        show.talking = line.end;
        show.answer = false;
      }
      return;
    }
    if (!pending || time < until) return;
    const event = pending;
    if (event.until < time) {
      pending = null;
      return;
    }
    // A take can use only the free time left before a scripted exchange or the final note.
    const gap = playing ? Math.min(voices[nextVoice]?.time ?? Infinity, line?.start ?? Infinity, length - 1.6) - time : Infinity;
    if (gap < 0.65) return;
    const seconds = dj.play(event.key, { answer: event.answer, loud: event.loud, maxSeconds: gap - 0.03 });
    if (!seconds) return;
    pending = null;
    show.voice = event.key;
    show.answer = !!event.answer;
    show.talking = time + seconds;
    until = show.talking + 0.07;
    quiet = show.talking + (song.id === 'stattu-upp' ? 2.65 : 1.65);
    log.push([Number(time.toFixed(2)), event.key]);
  }
  function tick(time, dt, state, dj, log) {
    const { streak, meter, power, playing, section } = state;
    Object.assign(show, state, { time });
    const live = section && ['lagid', 'drop', 'vidlag', 'klapp', 'hopp', 'flug', 'kvakk', 'solo', 'flugtak', 'dyfa', 'sky'].includes(section.name);
    const end = !!set.last && time >= set.last.start;
    const target = Math.min(
      1,
      0.04 +
        (time / length) * 0.36 +
        (live ? 0.18 : 0) +
        (end ? 0.3 : 0) +
        (power ? 0.32 : 0) +
        (streak >= 50 ? 0.46 : streak >= 25 ? 0.34 : streak >= 10 ? 0.22 : streak >= 5 ? 0.14 : 0),
    );
    show.mood += (target - show.mood) * Math.min(1, dt * 3);
    show.title = set.title ? (time - set.title.start) / beat : -Infinity;
    show.drop = section?.name === 'drop';
    show.spotlight = live;
    show.ending = end;
    speak(time, dj, log, playing);
    // Let her fly off one edge before returning on the other. The lanes stay clear.
    const side = section?.name === 'flug' || show.drop || (show.title >= -5 && show.title < 24) ? 1 : -1;
    const visible =
      dj &&
      playing &&
      (set.flight || time < 3 || live || power || time < show.talking + 0.6 || time - show.finale < 2 || time - show.celebrate < 1.6);
    if (show.djLevel === 0 || reduced) show.djSide = side;
    const direction = visible && side === show.djSide ? 1 : -1;
    show.djLevel = Math.min(1, Math.max(0, show.djLevel + direction * dt * 4));
    if (playing) {
      if (!set.promise && !power && !build && meter >= 0.77 && time > nextBuild && !quietBeat(time + beat)) {
        build = true;
        nextBuild = time + 12;
        if (soloChild) offer('spenna', time, 2, 1.1);
        sounds.roll(clock.contextTimeOf((Math.floor(time / beat) + 1) * beat), beat);
      }
      if (meter < 0.5 || power) build = false;
      while (nextFx < music.length && music[nextFx].time <= time + 0.14) {
        const { time: t, kind, value } = music[nextFx++];
        const at = clock.contextTimeOf(t);
        if (t < time - 0.15 || at === null) continue;
        if (kind === 'choir') sounds.choir(value.freq, at, value.dur);
        if (kind === 'roll') sounds.roll(at, beat);
        if (kind === 'scratch' && dj) sounds.scratch(at, beat, value);
        if (kind === 'lights') show.flash = t;
      }
      nextBeat = Math.max(nextBeat, Math.ceil((time - 0.025) / beat));
      for (; nextBeat * beat <= time + 0.14; nextBeat++) {
        if (quietBeat(nextBeat * beat)) continue;
        const at = clock.contextTimeOf(nextBeat * beat);
        if (at === null) continue;
        if (power) sounds.powerBeat(root, nextBeat, at, 0.72);
        // A few fans pick up the backbeat before the whole crowd starts clapping.
        if (streak >= 15 && (set.stomp ? nextBeat % 4 === 2 : nextBeat % 2 === 1) && nextBeat * beat < state.clapFrom)
          claps?.beat(at, Math.min(3, streak - 15));
        if (streak >= 10 && nextBeat - lastWhistle > 26 && nextBeat % 8 === 0 && crowd &&
            !set.recorded.some(line => nextBeat * beat >= line.start && nextBeat * beat < line.end)) {
          sounds.whistle(at);
          lastWhistle = nextBeat;
        }
      }
    }
  }
  return {
    show,
    tick,
    cue,
    crowdGain,
    coda,
    quietBeat,
    hit({ time, grade, role, streak, final, joined }) {
      run = grade === 'perfect' ? run + 1 : 0;
      sounds.contact(root, role, run, grade === 'great' || grade === 'perfect');
      if (joined) sounds.sparkle(root);
      show.perfect = run;
      show.lastHit = time;
      show.lastRole = role;
      if ([10, 15, 25, 50, 100].includes(streak)) {
        show.celebrate = time;
        if (streak >= 25 && crowdGain(time)) crowd?.play('fagn', { gain: (streak >= 50 ? 0.84 : 0.56) * crowdGain(time) });
        if (streak >= 50 && !(set.promise && quietBeat(time))) sounds.launch(root);
      }
      if (final) {
        show.finale = time;
        sounds.launch(root);
        if (!dialogue) crowd?.play('fagn', { gain: 0.95 });
      }
    },
    miss(time, fellAsleep) {
      run = 0;
      if (pending && (pending.priority <= 2 || /^r\d+$/.test(pending.key) || pending.key === 'hundrad')) pending = null;
      if (fellAsleep && time > nextSnore && !(set.promise && quietBeat(time))) {
        sounds.snore();
        nextSnore = time + 11;
      }
    },
    launch() {
      if (set.promise && quietBeat(show.time)) return;
      sounds.launch(root);
    },
    record(time) {
      if (preview) return;
      sounds.sparkle(root * 1.5);
      if (soloChild) offer('met', time, 6, 4);
    },
    draw(g, layout) {
      drawFestival(g, show, layout);
    },
    portrait(g, friend, index, playing, age, r) {
      drawPortrait(g, show, friend, index, playing, age, r);
    },
    contact(g, opts) {
      drawContact(g, show, opts);
    },
  };
}

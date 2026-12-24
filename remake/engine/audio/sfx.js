// The sound effects: small sounds made on the spot with Web Audio, as in the old game (dist/audio.js: the tone, noise and bell
// helpers, the footfall and the forest's wind and birds are ported from it). Nothing is recorded. The bell sounds (the plate, the
// star and their kin) are tuned to the key of the theme (theme.json), so they sit in the music instead of against it.
//
// A sound plays only when the browser has let sound begin (the first touch), nothing holds the game (the book is open, the tab is
// hidden) and the effects are not muted (a capture's silent replay). The scene asks for one by name: s.sfx(name), or with a detail
// for the sounds that take one, s.sfx(name, detail) (chapter 2's counting tone takes its number: engine/audio/fen-sounds.js).
// A bed is a loop, laid once: the forest's wind, or the Fen's water (chapter 2), which takes over from the forest with a slow
// cross-fade, and the forest from it; the small sounds that come and go over each (the forest's birds and rustles, the Fen's
// frogs, drips, bubbles and dragonflies) are scheduled by update(dt) on the game clock.
// A second instance can carry more sounds, made with the same tools in the same key: the book's (engine/book/book-sounds.js), whose
// instance is outside the game's hold, so it sounds while the game stands still behind the child's book.

import { FEN_GAPS, fenCall, fenSounds } from './fen-sounds.js';

const MAX_SOUNDS = 48; // sources sounding at once: a child tapping fast cannot pile up more than this
const BLOOM_NOTES = [0, 2, 3]; // same three notes for collecting, giving, lighting and playing the plates
// Recorded sounds, by name, beside the made ones: Grameðla's roar and breath, far off from chapter 2's lookout. Both from
// tunetank.com, free for non-commercial use with credit (the owner, 2026-10-27): "Sound Effect: Dinosaur creature moan" and
// "Sound Effect: T-rex exhale", download from https://tunetank.com (assets/audio/kafli2/CREDITS.md). `level` is the gain into the
// effects' master; a play's detail may scale it: s.sfx('gramedlaRoar', { level: 0.25 }), further off (chapter 4's flight), and put
// it to a side: { pan: -0.6 }. Chapter 4's (assets/audio/kafli4/CREDITS.md, the owner's picks of 2026-11-02) have takes (`urls`):
// one of them each time, not the one played last; until they have decoded, the made sound `instead` plays in their place.
const kafli4 = file => new URL(`../../assets/audio/kafli4/hljod/${file}`, import.meta.url).href;
const hatid = file => new URL(`../../assets/audio/hatid/hljod/${file}`, import.meta.url).href;
// Chapter 6's recordings, by sample name: its files in assets/audio/kafli6/hljod/, once the owner has picked them by ear and
// tools/kafli6-sounds.mjs has mastered them (it prints the entries to put here). A name not here has no url, so nothing is fetched for
// it (a missing file would be a failed request in the page's log) and its made sound `instead` plays every time.
export const KAFLI6_PICKED = {
  hoofStone: ['hoofStone-1.mp3', 'hoofStone-2.mp3', 'hoofStone-3.mp3'],
  stoneRock: ['stoneRock-1.mp3'],
  frogSplash: ['frogSplash-1.mp3'],
  wetStep: ['wetStep-1.mp3'],
  mountainWind: ['mountainWind-1.mp3'],
  mosiRoar: ['mosiRoar-1.mp3'],
};
const picked = name => (KAFLI6_PICKED[name] ?? []).map(file => new URL(`../../assets/audio/kafli6/hljod/${file}`, import.meta.url).href);
export const SAMPLES = {
  // The field guide: light cloth, a page, a small clasp, and two glass effects.
  bookOpen: { url: new URL('../../assets/audio/book-fx/open.mp3', import.meta.url).href, level: .34 },
  bookTurn: { url: new URL('../../assets/audio/book-fx/turn.mp3', import.meta.url).href, level: .25 },
  bookSeal: { url: new URL('../../assets/audio/book-fx/seal.mp3', import.meta.url).href, level: .40 },
  bookGlint: { url: new URL('../../assets/audio/book-fx/glint.mp3', import.meta.url).href, level: .20 },
  bookDone: { url: new URL('../../assets/audio/book-fx/done.mp3', import.meta.url).href, level: .28 },
  concertCount: { url: new URL('../../assets/audio/kafli5/song/dj-count-in.mp3', import.meta.url).href, level: .78 },
  gladeHum: { url: new URL('../../assets/audio/kafli1/k1_mosi_hum.mp3', import.meta.url).href, level: .64, instead: 'callChime' },
  festivalLaugh: { url: new URL('../../assets/audio/kafli4/k4_egill_laugh.mp3', import.meta.url).href, level: .64, instead: 'littleLight' },
  pondYes: { url: new URL('../../assets/audio/kafli4/k4_egill_yes.mp3', import.meta.url).href, level: .94, instead: 'callChime' },
  gramedlaRoar: { url: new URL('../../assets/audio/kafli2/gramedla-roar.mp3', import.meta.url).href, level: 1.3 },
  gramedlaExhale: { url: new URL('../../assets/audio/kafli2/gramedla-exhale.mp3', import.meta.url).href, level: 1.0 },
  skim: { urls: [kafli4('skim-1.mp3'), kafli4('skim-2.mp3')], level: 0.55, instead: 'splash' }, // her feet on the river
  turtleCall: { urls: [kafli4('turtle-1.mp3'), kafli4('turtle-2.mp3')], level: 0.5, instead: 'turtle' }, // the turtle answering her
  lizards: { urls: ['smalldino-1.mp3', 'smalldino-2.mp3', 'smalldino-3.mp3', 'smalldino-4.mp3'].map(kafli4), level: 0.45 }, // the small ones
  // the owner's picks of 2026-11-07: the herd answering her big call, and the gorge's flyers (as they leave their nests, and answering)
  grazers: { urls: ['grazer-1.mp3', 'grazer-2.mp3', 'grazer-3.mp3', 'grazer-4.mp3'].map(kafli4), level: 0.5 },
  flyers: { urls: ['flyer-1.mp3', 'flyer-2.mp3'].map(kafli4), level: 0.4 },
  // a beat of Flugeðla's wings (the flight's wing-1..3, engine/audio/flight-sounds.js): the festival's party plays it in her solo
  wingbeat: { urls: ['wing-1.mp3', 'wing-2.mp3', 'wing-3.mp3'].map(kafli4), level: 0.5, instead: 'blow' },
  // The festival's recordings (assets/audio/hatid/CREDITS.md, tools/hatid-sounds.mjs; the owner's "Já, sækja" and "Veldu fyrir
  // mig" of 2026-11-27): a party blower, fireworks far off, and a small crowd clapping (whole, and a short one after a solo)
  partyBlower: { url: hatid('blower.mp3'), level: 0.8, instead: 'blower' },
  fireworkFar: { urls: ['firework-1.mp3', 'firework-2.mp3'].map(hatid), level: 0.8 },
  applause: { url: hatid('applause.mp3'), level: 0.7 },
  applauseShort: { url: hatid('applause-short.mp3'), level: 0.7 },
  // Chapter 6's (assets/audio/kafli6/CREDITS.md): her footfall, "Grameðla kemur!"'s recording, played at her distance (a play's
  // detail.cutoff puts it through a low-pass: far off, duller); and six that wait for the owner's picks (KAFLI6_PICKED below).
  gramedlaThump: { url: new URL('../../assets/audio/gramedla3d/hljod/thump.mp3', import.meta.url).href, level: 1, instead: 'step' },
  mosiRoar: { urls: picked('mosiRoar'), level: 0.7, instead: 'littleRoar' }, // Mosi's little roar in the call
  hoofStone: { urls: picked('hoofStone'), level: 0.6, instead: 'step' }, // his front hooves come down on a stone of the ford
  stoneRock: { urls: picked('stoneRock'), level: 0.5, instead: 'splash' }, // a small stone rocks under a wrong tap
  frogSplash: { urls: picked('frogSplash'), level: 0.5, instead: 'splash' }, // its frog lands in the water
  wetStep: { urls: picked('wetStep'), level: 0.6, instead: 'splash' }, // Mosi steps into one of her prints
  // the wind in the belt of cloud: a loop, s.sfx('mountainWind', { level, seconds }) to `level` over `seconds` (0 fades it out and ends
  // it); until it has a file the forest's own wind stands for it (its bed with no birds, at the same level)
  mountainWind: { urls: picked('mountainWind'), level: 0.3, loop: true, instead: 'forest' },
  // the festival's seventh star's motif (tools/hatid-lag/render.mjs --stef, the pick tools/hatid-song.mjs carries): play it with
  // detail.rate 1, its notes are its own
  seventh: { url: new URL('../../assets/audio/hatid/seventh.mp3', import.meta.url).href, level: 0.7 },
  // (Ferðin til baka) its last two tones alone (render.mjs --stef's <pick>-two, tools/ferdin-song.mjs --seventh): the ride's last
  // sound, after the song; play it with detail.rate 1. Until it has decoded the same two tones made here (starPair) stand in.
  seventhTwo: { url: new URL('../../assets/audio/ferdin/seventh-two.mp3', import.meta.url).href, level: 0.7, instead: 'starPair' },
};
const SAMPLE_VARY = 0.06; // a recorded sample plays up to 6 % higher or lower each time (a play's detail.rate sets it instead)
const DEFAULT_KEY = [523.25, 587.33, 659.25, 783.99, 880]; // C major pentatonic, for a page with no theme.json
// The least time, in audio seconds, between two plays of the same sound, for the ones a child can tap again and again.
const GAPS = { frog: 0.45, snail: 0.4, beetle: 0.4, birds: 0.5, butterfly: 0.25, flower: 0.15, thorsedlaCall: 1.4,
  childStep: .17, friendHello: .6, friendReply: .22 };
const BEDS = ['forest', 'fen'];
const CROSS_FADE = 0.8; // the time constant (s) of a bed fading out as the other comes in: about three seconds
// Slóeðla's horn (the horn sound): its note (D3, Hz), how long it lasts, where it slips to (of the note: flatter than a semitone, short
// of a whole tone) and sinks to, its peak gain, and its echo off the far bank ([seconds, gain]).
const HORN = { note: 146.83, seconds: 2.8, wrong: 0.93, sinks: 0.84, level: 0.14, echo: [0.32, 0.25] };
const FEN_IN = 2.5; // seconds the Fen's water takes to come in

const sampleStores = new WeakMap(); // context → { buffers: Map<url, AudioBuffer>, loading: Set<url> }
function sampleStore(context) {
  let store = sampleStores.get(context);
  if (!store) {
    store = { buffers: new Map(), loading: new Set() };
    sampleStores.set(context, store);
  }
  return store;
}

/** A sample's files: none yet for one that waits for the owner's pick (chapter 6's, KAFLI6_PICKED). */
const sampleUrls = sample => sample.urls ?? (sample.url ? [sample.url] : []);

export function sampleReady(context, name) {
  return Boolean(context && SAMPLES[name] &&
    sampleUrls(SAMPLES[name]).some(url => sampleStore(context).buffers.has(url)));
}

/** Fetches and decodes the named recorded SAMPLES into `context`'s shared cache (idempotent). */
export function preloadSamples(context, names = Object.keys(SAMPLES)) {
  if (!context) return;
  const { buffers, loading } = sampleStore(context);
  for (const name of names) {
    const sample = SAMPLES[name];
    if (!sample) continue;
    for (const url of sampleUrls(sample)) {
      if (loading.has(url)) continue;
      loading.add(url);
      Promise.resolve()
        .then(() => globalThis.fetch(url))
        .then(response => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(`${response.status}`))))
        .then(bytes => context.decodeAudioData(bytes))
        .then(buffer => buffers.set(url, buffer))
        .catch(() => {}); // a sound that cannot be had is simply not heard (or its made one is, in its place)
    }
  }
}

/**
 * `sounds({ tone, noise, bell, key })`, when given, returns more sounds by name, which play as the game's own do, each at least
 * `gaps[name]` audio seconds after the last of its name.
 */
export function createSfx({ context = null, theme = null, output, random = Math.random, sounds = null, gaps = {}, recorded = false } = {}) {
  let muted = false;
  let paused = false;

  if (!context) {
    // No Web Audio, or a capture, which is silent by design: the same object, doing nothing.
    return {
      play: () => false,
      preload() {},
      update() {},
      stop() {},
      dispose() {},
      setPaused() {},
      get muted() { return muted; },
      set muted(value) { muted = Boolean(value); },
    };
  }

  const key = Array.isArray(theme?.key) && theme.key.length >= 5 && theme.key.every(hz => hz > 0) ? theme.key : DEFAULT_KEY;
  const between = (low, high) => low + random() * (high - low);

  const master = context.createGain(); // everything passes this, which mutes and holds the effects
  master.gain.value = 1;
  master.connect(output ?? context.destination);
  const ambience = context.createGain(); // the forest sits a little lower than the effects
  ambience.gain.value = 0.8;
  ambience.connect(master);

  const noises = new Map();
  /** Three seconds of noise: 'white', 'brown' (the wind) or 'warm' (a bit of both, for rustles that carry on a tablet's speakers). */
  function noiseBuffer(kind) {
    if (!noises.has(kind)) {
      const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
      const data = buffer.getChannelData(0);
      let brown = 0;
      for (let i = 0; i < data.length; i++) {
        const white = random() * 2 - 1;
        brown = (brown + 0.02 * white) / 1.02;
        data[i] = kind === 'white' ? white : kind === 'warm' ? white * 0.55 + brown * 1.575 : brown * 3.5;
      }
      noises.set(kind, buffer);
    }
    return noises.get(kind);
  }

  let sounding = 0; // sources playing now
  /** Lets go of a source's nodes when it ends, so nothing piles up in the graph. */
  function track(source, nodes) {
    sounding++;
    source.onended = () => {
      sounding--;
      source.disconnect();
      for (const node of nodes) node.disconnect();
    };
  }

  function outlet(volume, pan, bus) {
    if (!context.createStereoPanner) {
      volume.connect(bus);
      return [];
    }
    const panner = context.createStereoPanner();
    panner.pan.value = pan;
    volume.connect(panner);
    panner.connect(bus);
    return [panner];
  }

  /** Up to `level` in `attack` s, down to `sustain` of it a third of the way through, and to silence at the end. */
  function envelope(param, at, duration, level, attack = 0.012, body = 0.36, sustain = 0.48) {
    param.setValueAtTime(0, at);
    if (!(level > 0)) return;
    param.linearRampToValueAtTime(level, at + Math.min(attack, duration * 0.3));
    if (body) param.linearRampToValueAtTime(level * sustain, at + duration * Math.max(0.31, body));
    param.exponentialRampToValueAtTime(Math.min(0.0001, level), at + duration);
  }

  /** One note, its pitch gliding from `frequency` to `end` (Hz). `level` is its peak gain. */
  function tone({ frequency, end = frequency, duration = 0.3, level = 0.05, delay = 0, pan = 0, type = 'sine', attack, body, sustain, bus = master }) {
    const at = context.currentTime + delay;
    const source = context.createOscillator();
    const volume = context.createGain();
    source.type = type;
    source.frequency.setValueAtTime(frequency, at);
    source.frequency.exponentialRampToValueAtTime(Math.max(30, end), at + duration);
    envelope(volume.gain, at, duration, level, attack, body, sustain);
    source.connect(volume);
    track(source, [volume, ...outlet(volume, pan, bus)]);
    source.start(at);
    source.stop(at + duration + 0.015);
  }

  /** A puff of noise through a filter that sweeps from `frequency` to `end` (Hz). */
  function noise({ duration = 0.35, level = 0.05, frequency = 900, end = frequency, q = 0.7, type = 'lowpass', kind = 'warm', delay = 0, pan = 0, attack = 0.04, bus = master }) {
    const at = context.currentTime + delay;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const volume = context.createGain();
    source.buffer = noiseBuffer(kind);
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(frequency, at);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, end), at + duration);
    envelope(volume.gain, at, duration, level, attack, 0.42, 0.6);
    source.connect(filter);
    filter.connect(volume);
    track(source, [filter, volume, ...outlet(volume, pan, bus)]);
    const offset = between(0, Math.max(0, 3 - duration - 0.1));
    if (offset + duration + 0.02 > 3) source.loop = true; // never truncate longer puffs (sailRise, windHigh) at the 3 s buffer end
    source.start(at, offset);
    source.stop(at + duration + 0.02);
  }

  /** A toy glockenspiel: a round body and a quiet, quick overtone an octave up. */
  function bell(frequency, { delay = 0, level = 0.06, pan = 0, duration = 0.52 } = {}) {
    tone({ frequency, duration, level, delay, pan });
    tone({ frequency: frequency * 2, duration: duration * 0.36, level: level * 0.19, delay, pan });
  }

  /**
   * Wings going by: a soft note whose loudness flutters at a wingbeat (the key's root four octaves down, about 33 a second, so even
   * the flutter is in the key), panned from `from` to `to`. The dragonflies' (fen-sounds.js).
   */
  function hum({ frequency, end = frequency, duration = 1.2, level = 0.02, from = -0.5, to = 0.5, delay = 0, type = 'triangle', bus = master }) {
    const at = context.currentTime + delay;
    const source = context.createOscillator();
    source.type = type;
    source.frequency.setValueAtTime(frequency, at);
    source.frequency.exponentialRampToValueAtTime(Math.max(30, end), at + duration);
    const flutter = context.createGain(); // half open, and the wings open and close it the other half
    flutter.gain.setValueAtTime(0.5, at);
    const wings = context.createOscillator();
    wings.frequency.setValueAtTime(key[0] / 16, at);
    const depth = context.createGain();
    depth.gain.setValueAtTime(0.5, at);
    const volume = context.createGain();
    envelope(volume.gain, at, duration, level, duration * 0.3, 0.6, 0.85);
    wings.connect(depth);
    depth.connect(flutter.gain);
    source.connect(flutter);
    flutter.connect(volume);
    const out = [];
    if (context.createStereoPanner) {
      const panner = context.createStereoPanner();
      panner.pan.setValueAtTime(from, at);
      panner.pan.linearRampToValueAtTime(to, at + duration);
      volume.connect(panner);
      panner.connect(bus);
      out.push(panner);
    } else volume.connect(bus);
    track(source, [flutter, depth, wings, volume, ...out]);
    source.start(at);
    wings.start(at);
    source.stop(at + duration + 0.015);
    wings.stop(at + duration + 0.015);
  }

  /** Little rising chirps, as a bird makes them. */
  function chirps({ pitch = between(1350, 1850), count = 3, level, pan = between(-0.65, 0.65), delay = 0, bus }) {
    for (let i = 0; i < count; i++) tone({ frequency: pitch + i * 85, end: pitch * 1.26, duration: 0.11, level, delay: delay + i * 0.16, pan, bus });
  }

  // The beds: the forest's wind or the Fen's water, one at a time, each laid once, with its small sounds on top of it.
  let bed = null; // the one laid: { name, sources, fade, nodes }
  let wanted = null; // the one the scene asked for: it is laid as soon as sound is allowed (the context wakes a moment after the touch)
  let callIn = 0; // game seconds until the next small sound over the bed
  let calls = true; // whether the bed has its small sounds: play('fen', { calls: false }) is the water alone (chapter 5's choir)

  /** Lays the bed called `name`, fading out the other one if it is laid. Whether it laid it (not when it was laid already). */
  function startBed(name) {
    if (bed?.name === name) return false;
    if (bed) fadeOut(bed, CROSS_FADE);
    bed = name === 'fen' ? layFen() : layForest();
    callIn = name === 'fen' ? between(1.2, 2.4) : between(1.5, 3.5);
    return true;
  }

  /**
   * `param` held where it is at `now`, times `share`, with whatever was scheduled after cancelled: also halfway through a ramp
   * (cancelScheduledValues alone would drop it to the start of that, and a ramp left in place governs the time before it, so a
   * fade set over it would not be heard).
   */
  function hold(param, now, share = 1) {
    if (param.cancelAndHoldAtTime && share === 1) param.cancelAndHoldAtTime(now);
    else {
      const level = param.value * share; // where it is now, read before the cancel
      param.cancelScheduledValues(now);
      param.setValueAtTime(level, now);
    }
  }

  /**
   * A bed fades out (over about 4.6 time constants) and lets go of its nodes; from `share` of where it is (stop: the bus's), and
   * `after` is called once it has (dispose).
   */
  function fadeOut(old, tau, share = 1, after = null) {
    if (bed === old) bed = null;
    const now = context.currentTime;
    hold(old.fade.gain, now, share);
    old.fade.gain.setTargetAtTime(0, now, tau);
    const [first, ...rest] = old.sources;
    for (const source of old.sources) source.stop(now + tau * 6);
    first.onended = () => {
      for (const source of old.sources) source.disconnect();
      for (const node of old.nodes) node.disconnect();
      after?.();
    };
    for (const source of rest) source.onended = null;
  }

  // The forest: a bed of wind that swells and fades slowly, with birds and rustles on top of it.
  function layForest() {
    const now = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = noiseBuffer('brown');
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 750;
    filter.Q.value = 0.35;
    const bed = context.createGain();
    bed.gain.value = 0.018;
    const swell = context.createOscillator(); // the wind comes and goes about every nine seconds
    swell.frequency.value = 0.11;
    const depth = context.createGain();
    depth.gain.value = 0.006;
    const fade = context.createGain();
    fade.gain.setValueAtTime(0, now);
    fade.gain.linearRampToValueAtTime(1, now + 1.2);
    swell.connect(depth);
    depth.connect(bed.gain);
    source.connect(filter);
    filter.connect(bed);
    bed.connect(fade);
    fade.connect(ambience);
    source.start(now);
    swell.start(now);
    return { name: 'forest', sources: [source, swell], fade, nodes: [filter, bed, depth, fade] };
  }

  // The Fen (chapter 2): water lapping at the hummocks, a slow swell under a thin hiss of reed, coming in over FEN_IN seconds,
  // with frogs, drips, bubbles, a dragonfly going by and the early bird calling on top of it (fen-sounds.js: fenCall).
  function layFen() {
    const now = context.currentTime;
    const fade = context.createGain();
    fade.gain.setValueAtTime(0, now);
    fade.gain.linearRampToValueAtTime(1, now + FEN_IN);
    fade.connect(ambience);
    const sources = [], nodes = [fade];
    // the water: brown noise through a low filter, its level lapping about every four seconds
    const water = context.createBufferSource();
    water.buffer = noiseBuffer('brown');
    water.loop = true;
    const low = context.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 600;
    low.Q.value = 0.5;
    const lap = context.createGain();
    lap.gain.value = 0.016;
    const lapping = context.createOscillator();
    lapping.frequency.value = 0.24;
    const lapDepth = context.createGain();
    lapDepth.gain.value = 0.007;
    lapping.connect(lapDepth);
    lapDepth.connect(lap.gain);
    water.connect(low);
    low.connect(lap);
    lap.connect(fade);
    // the reed: a thin, high hiss, swelling slowly
    const reed = context.createBufferSource();
    reed.buffer = noiseBuffer('white');
    reed.loop = true;
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 3400;
    band.Q.value = 0.7;
    const hiss = context.createGain();
    hiss.gain.value = 0.0028;
    band.connect(hiss);
    reed.connect(band);
    hiss.connect(fade);
    for (const source of [water, lapping, reed]) source.start(now);
    sources.push(water, lapping, reed);
    nodes.push(low, lap, lapDepth, band, hiss);
    return { name: 'fen', sources, fade, nodes };
  }

  let stepSide = 0;
  let countVoice = null;
  const SOUNDS = {
    // the beds, laid by play and update, which treat them apart from the one-shots; they are here so that the names are known
    forest: () => startBed('forest'),
    fen: () => startBed('fen'),
    // Each friend has a little signature in this chapter's key. The book
    // plays the same intervals when the child comes back to visit.
    friendHello({ friend }) {
      const phrase = {
        mosi: [0, 2, 1], kambedla: [2, 3, 4], uggedla: [3, 1, 3],
        thorsedla: [0, 1, 4], flugedla: [4, 2, 4], sloedla: [1, 2, 0], gramedla: [2, 0, 0],
      }[friend];
      if (!phrase) return;
      const low = friend === 'gramedla' || friend === 'thorsedla';
      phrase.forEach((note, i) => {
        const frequency = key[note] * (low ? .5 : 1);
        const delay = [0, .114, .31][i];
        bell(frequency, { delay, level: .024, duration: .47 });
        tone({ frequency: frequency / 2, delay, level: .021, duration: .38, attack: .02 });
      });
    },
    // Little replies in the book which are acted out on the 3D stage.
    friendReply({ id }) {
      if (id === 'sloedla_frogs') return SOUNDS.frog();
      if (id === 'sloedla_hum') return bell(key[2], { duration: .65, level: .042 });
      if (id === 'gramedla_whisper') {
        noise({ frequency: 540, end: 100, duration: 1.14, attack: .16, level: .16 });
        for (const frequency of [106, 109]) tone({ frequency, end: 54, type: 'triangle', attack: .18, duration: 1.12, level: .052 });
      } else if (id === 'gramedla_softer') {
        noise({ frequency: 1200, end: 2700, duration: .52, attack: .1, level: .046, type: 'bandpass' });
        bell(key[3] * 2, { delay: .26, level: .017, duration: .55 });
      } else if (id === 'thorsedla_blink') {
        for (const delay of [0, .32]) bell(key[4] * 2, { delay, level: .029, duration: .36 });
      } else if (['pila','fifa','neisti'].includes(id)) SOUNDS.birds();
    },
    childBreath() {
      noise({ type: 'bandpass', frequency: 1350, end: 1940, q: .68, duration: .29, attack: .13, level: .026 });
    },
    // Egill's shorter, lighter tread, anchored to actual foot contacts.
    childStep({ surface, pan = 0, level = 1 }) {
      const soft = surface === 'grass', wet = surface === 'water';
      tone({ frequency: between(170, 192), end: soft ? 102 : 123, attack: .004, duration: .077, level: .034 * level, pan });
      noise({ frequency: soft ? 1580 : wet ? 2150 : 880, end: wet ? 3200 : 470, attack: .006,
        duration: soft || wet ? .14 : .086, level: .082 * level, pan });
      if (wet) tone({ frequency: 390, end: 820, delay: .053, level: .016 * level, duration: .076, pan });
      if (surface === 'stone') tone({ type: 'triangle', frequency: 590, end: 240, duration: .043, level: .013 * level, pan });
    },
    // Mosi's footfall: a low thump and a puff of earth, from the left and the right in turn (the old game's footstep). `level`
    // scales it: chapter 1 plays his steps softly while he trots in from far down the path, and full once he is near.
    step({ level = 1 } = {}) {
      stepSide = 1 - stepSide;
      const pan = stepSide ? 0.13 : -0.13;
      tone({ frequency: between(105, 125), end: 65, duration: 0.11, level: 0.15 * level, pan });
      noise({ duration: 0.18, level: 0.34 * level, frequency: 850, end: 350, pan, attack: 0.008 });
    },
    // The paper unfolds, with the high notes that also accompany the field stamp.
    letter() {
      noise({ type: 'bandpass', frequency: 1400, end: 3200, duration: 0.31, attack: 0.038, level: 0.055 });
      [key[0], key[2], key[3], 2 * key[0]].forEach((hz, i) => bell(hz, { delay: i * 0.087, duration: 0.82, level: 0.039 }));
    },
    stamp() {
      tone({ frequency: 170, end: 65, duration: 0.14, level: 0.09 });
      noise({ type: 'lowpass', frequency: 1150, end: 380, duration: 0.16, level: 0.135 });
      for (const hz of [key[0], key[2], key[4]]) bell(hz, { delay: 0.15, level: 0.045, duration: 0.82 });
    },
    friend({ part, pan = 0 } = {}) {
      if (part === 'horn' || part === 'horn2') {
        const hz = key[part === 'horn' ? 1 : 4];
        tone({ type: 'triangle', frequency: hz * 0.45, end: hz / 2, duration: 0.31, level: 0.04, pan });
        bell(hz, { duration: 0.8, level: 0.047, pan });
      } else if (part === 'tail') {
        noise({ type: 'bandpass', frequency: 900, end: 320, attack: 0.08, duration: 0.44, level: 0.07, pan });
        tone({ frequency: 148, end: 270, level: 0.04, duration: 0.2, pan });
      } else {
        const laugh = part === 'belly';
        for (let i = 0; i < (laugh ? 3 : 6); i++) {
          const hz = laugh ? 255 - 26 * i : 97 + 5 * Math.sin(i);
          tone({ type: 'triangle', frequency: hz, end: hz * (laugh ? 1.24 : 0.88), duration: laugh ? 0.13 : 0.18,
            delay: i * (laugh ? 0.15 : 0.078), attack: 0.035, level: 0.054, pan });
        }
      }
    },
    whooshIn() {
      noise({ type: 'bandpass', frequency: 400, end: 2100, attack: 0.54, duration: 0.82, level: 0.063 });
    },
    liftOff() {
      [0, 2, 1, 3, 2, 4, 3, 4].forEach((n, i) => bell(key[n] * (i > 4 ? 2 : 1), {
        delay: 0.2 * i, duration: 0.93, level: 0.028, pan: 0.42 * Math.sin(i),
      }));
    },
    bloom() {
      noise({ type: 'bandpass', frequency: 450, end: 3600, level: 0.094, attack: 0.57, duration: 1.4 });
      [0, 1, 2, 3, 4, 0].forEach((n, i) => bell(key[n] * (i === 5 ? 2 : 1), {
        level: 0.038, delay: 0.134 * i, duration: 1.24, pan: i * 0.15 - 0.4,
      }));
    },
    sunHello({ pan = 0, index = 0 } = {}) {
      tone({ frequency: key[index] / 2, end: key[index], duration: 0.16, level: 0.048, pan });
      bell(key[index + 1], { delay: 0.055, duration: 0.42, level: 0.045, pan });
      bell(key[index + 2] * 2, { delay: 0.16, duration: 0.59, level: 0.031, pan });
    },
    cloudPuff({ pan = 0, side = 1 } = {}) {
      noise({ type: 'bandpass', frequency: 620, end: 1750, q: 0.65, duration: 0.55, level: 0.075, attack: 0.09, pan });
      tone({ frequency: 370, end: 510 + side * 55, duration: 0.26, level: 0.027, attack: 0.055, pan });
      noise({ kind: 'white', type: 'bandpass', frequency: 2400, end: 1050, delay: 0.15, duration: 0.54, level: 0.022, pan });
    },
    treeRustle({ pan = 0, drops = false } = {}) {
      tone({ type: 'triangle', frequency: 238, end: 135, duration: 0.105, level: 0.081, pan });
      noise({ type: 'lowpass', frequency: 950, end: 440, attack: 0.004, duration: 0.16, level: 0.15, pan });
      for (let i = 0; i < (drops ? 5 : 3); i++) {
        noise({ type: 'bandpass', frequency: i % 2 ? 3650 : 1850, end: 2250, q: 0.83, delay: 0.03 + i * 0.129,
          attack: 0.038, duration: 0.28, level: 0.075 / (1 + 0.5 * i), pan });
      }
    },
    leafBookmark() {
      noise({ type: 'bandpass', frequency: 1450, end: 3200, q: .9, duration: .22, level: .039, attack: .038, pan: .3 });
      noise({ type: 'bandpass', frequency: 2900, end: 810, q: 1.1, duration: .18, level: .03, attack: .017, pan: .4, delay: .16 });
    },
    grassSwish({ pan = 0, side = 1 } = {}) {
      noise({ type: 'bandpass', frequency: 1360, end: 3860 + side * 350, duration: 0.24, level: 0.073, attack: 0.028, pan });
      noise({ kind: 'white', type: 'bandpass', frequency: 4600, end: 1800, delay: 0.11, duration: 0.26, level: 0.037, pan });
    },
    soilPuff({ pan = 0, side = 1 } = {}) {
      noise({ frequency: 1270, end: 320, duration: 0.24, level: 0.21, attack: 0.006, pan });
      tone({ frequency: 166 + 16 * side, end: 76, duration: 0.14, level: 0.088, pan });
      for (let i = 0; i < 4; i++) {
        noise({ type: 'bandpass', frequency: 1540 + i * 480, end: 730, delay: 0.04 * i, duration: 0.055,
          q: 1.4, level: 0.055 / (1 + 0.35 * i), attack: 0.002, pan });
      }
    },
    // Grameðla's voice follows the pond keys. A little scoop into each note
    // and two quiet overtones keep the bass line audible on small speakers.
    mountainVoice({ frequency = 220, level = 1, duration = .74, pan = 0 } = {}) {
      for (const [multiple, gain] of [[1, .085], [2, .034], [3, .013]]) {
        const f = frequency * multiple;
        tone({ frequency: f * .948, end: f, duration: .12, level: gain * level, attack: .06, pan });
        tone({ frequency: f, end: f * .993, duration, level: gain * level, delay: .046, attack: .068, body: .54, sustain: .73, pan });
      }
      noise({ type: 'bandpass', q: 1.8, frequency: frequency * 2.8, end: frequency, duration, level: .038 * level, pan });
    },
    mountainStrings({ frequency = 220, level = 1, duration = 3.2, choir = false, pan = 0 } = {}) {
      // Play a single bowed note through the same mute/pause bus as her calls.
      for (const side of [-1, 1]) {
        const f = frequency * (1 + side * .0024);
        tone({ type: 'triangle', frequency: f, end: f * (1 - side * .003), duration, level: .028 * level,
          attack: .52, body: .73, sustain: .78, pan: pan + .27 * side });
        if (choir) {
          tone({ frequency: f * 2, end: f * 2.004, duration, level: .012 * level, delay: .14, attack: .62,
            body: .72, sustain: .88, pan: pan - .36 * side });
        }
      }
      if (choir) noise({type: 'bandpass', kind: 'white', q: 5, frequency: 820, end: 710, duration, level: .018 * level, attack: .65, pan});
    },
    scree({pan=0}={}) {
      for(let i=0;i<5;i++){
        const delay=.034*i*i;
        noise({kind:'white',type:'bandpass',frequency:1900-i*140,end:445,attack:.004,duration:.1,level:.046-i*.006,delay,pan});
        tone({type:'triangle',frequency:349+i*42,end:136,attack:.002,duration:.075,level:.031-i*.004,delay,pan});
      }
    },
    fifa({pan=0}={}) {
      noise({type:'bandpass',frequency:1130,end:3200,attack:.21,duration:.72,level:.046,pan});
      tone({frequency:932,end:1396,attack:.09,duration:.48,level:.025,pan});
      tone({frequency:1396,end:1396,attack:.025,duration:.87,level:.018,delay:.39,pan:-pan});
    },
    holdSneeze({pan=0}={}) {
      for(const delay of [0,.48]) {
        noise({frequency:410,end:1780,attack:.24,duration:.33,level:.055,delay,pan});
        tone({type:'triangle',frequency:177,end:329,attack:.14,duration:.28,level:.036,delay,pan});
      }
      tone({frequency:235,end:149,duration:.28,delay:1.41,level:.045,pan});
      noise({frequency:1480,end:392,duration:.32,delay:1.43,level:.072,pan});
    },
    mountainSneeze({ pan = 0 } = {}) {
      noise({ type: 'bandpass', frequency: 470, end: 2100, duration: .45, attack: .21, level: .094, pan });
      tone({ frequency: 240, end: 670, duration: .4, level: .05, attack: .12, pan });
      noise({ kind: 'white', frequency: 5300, end: 310, duration: .77, delay: .52, level: .185, attack: .017, pan });
      tone({ type: 'triangle', frequency: 381, end: 89, duration: .43, delay: .53, level: .11, pan });
    },
    mountainSurge({ pan = 0, level = 1 } = {}) {
      tone({ frequency: 136, end: 46, duration: 1.38, level: .13 * level, pan, attack: .027 });
      noise({ frequency: 210, end: 990, duration: 1.45, level: .085 * level, pan, attack: .11 });
      noise({ type: 'highpass', frequency: 800, end: 3500, duration: 1.74, level: .047 * level, pan, attack: .1 });
    },
    pondClap({ pan = 0 } = {}) {
      for (let i=0; i<3; i++) noise({ kind:'white', type:'bandpass', q:1.04, frequency:1350+i*455,
        end:890, delay:.011*i, attack:.003, duration:i===2 ? .13 : .027, level:i===2 ? .078 : .145, pan });
    },
    pondBass({ pan = 0 } = {}) {
      tone({frequency:121,end:55,level:.12,duration:.32,attack:.006,pan});
      noise({frequency:430,end:114,level:.105,duration:.18,attack:.01,pan});
    },
    pondWood({ pan = 0, frequency = 494, level = 1 } = {}) {
      for (let i=0;i<2;i++) {
        tone({ frequency, end:frequency*487/494, delay:i*.105,level:.08*level, duration:.12,attack:.002,pan });
        noise({ frequency:880,end:505,delay:i*.105,level:.075*level,duration:.067,attack:.002,pan });
      }
    },
    callChime({ pan = 0 } = {}) {
      bell(key[2] * 2, { level: 0.03, pan, duration: 0.5 });
      bell(key[4] * 2, { level: 0.026, pan, delay: 0.09, duration: 0.6 });
    },
    // A breath blown out (chapter 4's wind: Mosi and Egill blow along with a gust): a soft, long "fff" of warm noise, swelling and
    // falling, from a little to one side (`pan`). No note in it.
    blow({ pan = 0, level = 1 } = {}) {
      noise({ kind: 'warm', type: 'bandpass', frequency: 1300, end: 700, q: 0.6, duration: 0.9, level: 0.045 * level, attack: 0.18, pan });
      noise({ kind: 'white', type: 'highpass', frequency: 3200, end: 2600, q: 0.5, duration: 0.7, level: 0.012 * level, attack: 0.12, pan });
    },
    // A ribbit: two throaty croaks, the second one rising; near the middle, or at `pan` (chapter 4's answers from all sides).
    frog({ pan: side } = {}) {
      const pitch = between(0.95, 1.05);
      const pan = Number.isFinite(side) ? side : between(-0.3, 0.3);
      for (const [at, from, to, length] of [[0, 190, 140, 0.1], [0.14, 150, 235, 0.13]]) {
        tone({ frequency: from * pitch, end: to * pitch, duration: length, level: 0.11, delay: at, pan, type: 'triangle', attack: 0.015 });
        tone({ frequency: from * pitch * 2, end: to * pitch * 2, duration: length, level: 0.045, delay: at, pan, type: 'triangle', attack: 0.015 });
        noise({ type: 'bandpass', frequency: 700 * pitch, end: 500, q: 1.5, duration: length, level: 0.05, delay: at, pan, attack: 0.02 });
      }
    },
    // Mosi's little roar (chapter 6's call, until its recording is picked): a young one trying to roar, a thin, squeaky "rraah" that
    // climbs and falls, with a breath of air in it. Small and funny, never fierce.
    littleRoar({ pan = 0, level = 1 } = {}) {
      const pitch = between(0.96, 1.04);
      for (const [at, from, to, length] of [[0, 330, 560, 0.28], [0.26, 560, 300, 0.62]]) {
        tone({ frequency: from * pitch, end: to * pitch, duration: length, level: 0.07 * level, delay: at, pan, type: 'triangle', attack: 0.03, body: 0 });
        tone({ frequency: from * pitch * 2, end: to * pitch * 2, duration: length, level: 0.018 * level, delay: at, pan, type: 'sawtooth', attack: 0.03, body: 0 });
      }
      noise({ kind: 'warm', type: 'bandpass', frequency: 1400, end: 800, q: 0.8, duration: 0.85, level: 0.04 * level, attack: 0.08, pan });
    },
    // A squishy bloop as the stalks draw in, and a tiny blip behind it.
    snail() {
      const pan = between(-0.3, 0.3);
      tone({ frequency: 640, end: 260, duration: 0.17, level: 0.09, pan });
      noise({ frequency: 800, end: 300, duration: 0.14, level: 0.1, pan, attack: 0.02 });
      tone({ frequency: 360, end: 540, duration: 0.1, level: 0.06, delay: 0.19, pan });
    },
    // A buzz of wings: a run of tiny saw-toothed bursts under a rasp of air.
    beetle() {
      const pan = between(-0.4, 0.4);
      for (let i = 0; i < 6; i++) tone({ frequency: between(135, 150), end: 120, duration: 0.04, level: 0.1, delay: i * 0.045, pan, type: 'sawtooth', attack: 0.005 });
      noise({ type: 'bandpass', frequency: 2600, end: 1900, q: 1.5, duration: 0.3, level: 0.12, pan, attack: 0.03 });
    },
    // Two birds, one answering the other: one on each side, or both at `pan`.
    birds({ pan } = {}) {
      const side = Number.isFinite(pan);
      chirps({ pitch: between(1350, 1700), count: 3, level: 0.1, pan: side ? pan : -0.35 });
      chirps({ pitch: between(1750, 2100), count: 2, level: 0.08, pan: side ? pan * 0.8 : 0.4, delay: 0.5 });
    },
    // A flutter of tiny high pings and a breath of air.
    butterfly() {
      const pan = between(-0.4, 0.4);
      for (let i = 0; i < 5; i++) tone({ frequency: key[(i * 2 + 1) % 5] * 4, duration: 0.09, level: 0.06, delay: i * 0.055, pan });
      noise({ kind: 'white', type: 'bandpass', frequency: 4500, end: 3000, q: 1, duration: 0.3, level: 0.05, attack: 0.1, pan });
    },
    // The three glow flowers answer one another, then the plates sing the same notes
    // an octave lower. Other uses of 'flower' keep the original four-bell flourish.
    bloomHint({ index, pan = 0 } = {}) {
      const hz = key[BLOOM_NOTES[index] ?? 0];
      bell(hz, { level: 0.026, duration: 0.69, pan });
      bell(hz * 2, { delay: 0.14, level: 0.021, duration: 0.83, pan });
    },
    flower({ index } = {}) {
      if (Number.isInteger(index) && BLOOM_NOTES[index] !== undefined) {
        const note = BLOOM_NOTES[index];
        bell(key[note] * 2, { level: 0.065, duration: 0.71 });
        bell(key[note + 1] * 2, { delay: 0.085, level: 0.032, duration: 0.47 });
        if (index === 2) bell(key[0] * 4, { delay: 0.21, level: 0.028, duration: 0.92 });
        return;
      }
      [0, 1, 2, 4].forEach((n, i) => bell(key[n] * 2, { delay: i * 0.07, level: 0.07, duration: 0.5 }));
    },
    // A soft pluck at the child's finger, even when Kambeðla is still chewing.
    petal({ index = 0 } = {}) {
      const hz = key[BLOOM_NOTES[index] ?? 0];
      tone({ frequency: hz / 2, end: hz, duration: 0.11, level: 0.042, attack: 0.008 });
      bell(hz * 2, { delay: 0.06, level: 0.028, duration: 0.31 });
    },
    // The plate itself is a little marimba. Each still rings when the next is struck.
    plateNote({ index = 0, level = 1, frequency = null } = {}) {
      const hz = frequency ?? key[BLOOM_NOTES[index] ?? 0];
      const pan = (1 - index) * 0.2;
      tone({ frequency: hz / 2, duration: 0.46, level: 0.048 * level, attack: 0.006, pan });
      bell(hz, { duration: 0.87, level: 0.082 * level, pan });
      bell(hz * 2, { delay: 0.018, duration: 0.33, level: 0.028 * level, pan });
    },
    // A row of plates lights: a glow swells under a little chord that rolls upward.
    plate({ index } = {}) {
      if (Number.isInteger(index) && BLOOM_NOTES[index] !== undefined) {
        const notes = [...key, key[0] * 2, key[2] * 2];
        const chord = [[0, 2, 3], [2, 3, 5], [3, 5, 6]][index];
        tone({ frequency: key[0] / 2, duration: 1.46, level: 0.044, attack: 0.18, body: 0.5, sustain: 0.6 });
        chord.forEach((n, i) => bell(notes[n], { delay: 0.18 + i * 0.2, level: 0.054 - i * 0.006, duration: 1.06 }));
        return;
      }
      tone({ frequency: key[0], duration: 1.3, level: 0.05, attack: 0.25, body: 0.5, sustain: 0.6 });
      tone({ frequency: key[0] * 2, duration: 1.2, level: 0.03, attack: 0.3, body: 0.5, sustain: 0.6 });
      [2, 3, 4].forEach((n, i) => bell(key[n], { delay: 0.25 + i * 0.12, level: 0.07, duration: 0.9 }));
    },
    // The star rises: one bell for each note of the key, climbing, a high one to finish, and a glitter of air.
    firstStarRise({ tune = [] } = {}) {
      // Start low at the plates, spiral upwards, strike the glass as the
      // bevel faces the camera. Leave space for Mosi at 1.4 seconds.
      tone({ frequency: key[0] / 4, end: key[0] / 2, level: 0.1, duration: 0.46, attack: 0.025 });
      noise({ type: 'bandpass', frequency: 410, end: 4300, level: 0.082, attack: 0.35, duration: 1.04 });
      const climb = [key[0] / 2, key[2] / 2, key[4] / 2, key[1], key[2], key[4], key[3], key[0] * 2];
      // Answer the player's last notes, keeping the final resolution.
      tune.slice(-5).forEach((index, i) => { climb[2 + i] = key[BLOOM_NOTES[index] ?? 0]; });
      climb.forEach((hz, i) => bell(hz, {
        delay: 0.05 + i * 0.11, level: 0.047 + i * 0.002, duration: 0.53, pan: 0.38 * Math.sin(i * 1.25),
      }));
      for (const hz of [key[0], key[3], key[2] * 2]) bell(hz, { delay: 1.04, level: 0.045, duration: 1.03 });
      noise({ kind: 'white', type: 'bandpass', frequency: 5500, end: 2000, delay: 1.04, duration: 0.55, level: 0.026 });
    },
    // The white tree. Short plucked notes follow each stroke, resolving into
    // the same chord when the child catches the wind star.
    windStroke({ index = 0, pan = 0 } = {}) {
      const hz = key[index % 5] * (index >= 5 ? 2 : 1);
      tone({ frequency: hz, type: 'triangle', duration: .39, level: .049, pan });
      bell(hz * 2, { delay: .065, duration: .55, level: .022, pan });
    },
    windStar() {
      for (let i = 0; i < 10; i++) {
        const delay = .066*i, pan = .56*Math.sin(1.33*i);
        const frequency = key[i%5] * (i < 5 ? .5 : 1);
        tone({ frequency, type: 'triangle', attack: .009, duration: .68, level: .023, pan, delay });
        bell(frequency*2, { delay: delay+.015, duration: 1.03, level: .017, pan });
      }
      noise({ type: 'bandpass', frequency: 490, end: 5400, attack: .5, duration: 1.22, level: .052 });
      [key[0], key[2], key[3], 2*key[0]].forEach((hz,i) => bell(hz, { delay: .72+.041*i, level: .029, duration: 1.68 }));
    },
    seedSneeze({ pan = -.37 } = {}) {
      tone({ frequency: 132, end: 293, type: 'triangle', attack: .1, duration: .23, level: .065, pan });
      tone({ frequency: 326, end: 112, type: 'triangle', delay: .31, duration: .28, level: .093, pan });
      noise({ frequency: 4220, end: 420, type: 'bandpass', attack: .014, delay: .31, duration: .46, level: .21, pan });
    },
    wingSkim({ pan = 0 } = {}) {
      noise({ frequency: 7200, end: 2200, type: 'bandpass', level: .08, duration: .93, attack: .09, pan });
      for (let i = 0; i < 6; i++) tone({ frequency: 380 + i*92, end: 960 + i*157, duration: .072, delay: .07*i, level: .016, pan: pan*.6 });
    },
    // The same upward chirp at the nest and above the falls, answered
    // with a softer downward one when the little flier hops on the bank.
    littleFlier({pan=0, unsure=false, home=false} = {}) {
      const motif = home ? [3,2,0] : unsure ? [1,2] : [1,3,4];
      motif.forEach((note,i) => {
        const delay = i * (unsure ? .235 : .113);
        const hz = key[note]*2;
        const last = i===motif.length-1;
        const level = unsure ? .026 : home ? .033 : .036;
        tone({ frequency:hz*(home?1.13:.78), end:hz, duration:last?.201:.11, attack:.021, delay, level, pan });
        noise({ type:'bandpass', frequency:hz*1.3, end:hz*1.8, duration:.079, level:level*.55, delay, pan });
      });
    },
    gorgeStones({pan=0} = {}) {
      for (const [i,delay] of [0,.084,.257,.41].entries()) {
        const frequency = [395,740,520,905][i];
        tone({ type:'triangle', frequency, end:frequency*.59, duration:.117, delay, level:.027, pan });
        noise({ type:'bandpass', frequency:frequency*3, end:280, duration:.17, delay, level:.084, pan });
      }
    },
    meadowBreeze() {
      for (const [i,pan] of [-.7,-.12,.51].entries()) {
        noise({ type:'bandpass', frequency:1700, end:490, attack:.44, duration:1.55, level:.068, pan, delay:i*.55 });
        noise({ type:'bandpass', frequency:6700, end:3200, attack:.31, duration:1.21, level:.032, pan, delay:i*.55+.18 });
      }
    },
    jumpLog({ pan = 0 } = {}) {
      tone({ frequency: 90, end: 260, duration: .32, type: 'triangle', level: .084, pan });
      noise({ frequency: 350, end: 110, duration: .23, delay: .67, level: .19, pan });
    },
    sprayRise({ pan = 0 } = {}) {
      noise({ type: 'bandpass', frequency: 400, end: 3800, duration: 3.82, attack: 3.13, level: .11, pan });
      noise({ kind: 'brown', frequency: 250, end: 110, duration: 3.85, attack: 3.04, level: .19, pan: -pan });
    },
    crestLight() {
      for (let i = 0; i < 5; i++) bell(key[i]*4, { pan: .72 - .36*i, level: .012, duration: 1.56, delay: i*.11 });
    },
    starClaim() {
      tone({ frequency: key[0] / 2, end: key[0] / 4, type: 'triangle', duration: 0.15, level: 0.095 });
      [key[3], key[0] * 2, key[4], key[2] * 2].forEach((hz, i) => {
        bell(hz, { delay: i * 0.081, pan: 0.1 * i, level: 0.064, duration: 0.72 });
      });
      noise({ type: 'bandpass', frequency: 680, end: 3500, delay: 0.22, level: 0.042, attack: 0.19, duration: 0.72, pan: 0.38 });
    },
    // At the fen the ten prints, five catches and the sail use the same five pitches.
    pearl({ index = 0, pan = 0, level = 1, frequency = null } = {}) {
      const hz = frequency ?? key[index % 5];
      tone({ frequency: hz * 0.54, end: hz * 1.2, duration: 0.103, level: 0.071 * level, pan });
      bell(hz, { delay: 0.027, level: 0.043 * level, duration: 0.66, pan });
    },
    sailCall() {
      for (const n of [1, 1.5, 2]) tone({ frequency: key[0] * n / 3.8, end: key[0] * n / 4,
        type: 'triangle', duration: 0.86, level: 0.078 / n, attack: 0.09 });
    },
    leafStar() {
      key.forEach((f, i) => {
        const delay = i * .15625, pan = Math.sin(i * 2.4) * .44;
        bell(f, { delay, duration: 1.14, pan, level: .052 });
        noise({ frequency: 1160, end: 4400, duration: .44, attack: .13, delay, level: .031, pan, type: 'bandpass' });
      });
      [key[0] / 2, key[3], 2 * key[0], 2 * key[2], 2 * key[3], 4 * key[0]].forEach((frequency, i) =>
        bell(frequency, { delay: 1.07 + .063 * i, level: .067 - .006 * i, duration: 2.08 }));
    },
    spyglass() {
      [180, 310, 540].forEach((frequency, i) => {
        noise({ frequency: 2200, end: frequency, duration: .11, delay: i * .105, level: .055 });
        tone({ frequency, end: frequency * .83, type: 'triangle', duration: .08, delay: i * .105, level: .059 });
      });
      bell(key[3] * 2, { delay: .32, duration: .64, level: .034 });
    },
    canopy({ seconds = 4 } = {}) {
      [0, 2, 1, 3, 2, 4, 3, 0].forEach((n, i) =>
        bell(key[n] * (i === 7 ? 2 : 1), { delay: i * seconds / 8, level: .038, duration: 1.42, pan: (i - 4) * .12 }));
      noise({ frequency: 320, end: 2300, type: 'bandpass', attack: seconds * .71, duration: seconds, level: .051 });
    },
    // A soft low call with the same two intervals as the little light, four octaves down.
    thorsedlaCall({ pan = 0 } = {}) {
      const lo = key[2] / 8, hi = key[3] / 8;
      for (const n of [1, 2, 3, 5]) {
        const level = .127 / n;
        const type = n === 1 ? 'triangle' : 'sine';
        tone({ frequency: lo*n*.97, end: hi*n, duration: .72, attack: .18, level, pan, type });
        tone({ frequency: hi*n, end: lo*n*.88, delay: .49, duration: 1.08, attack: .17, level, pan, type });
      }
      noise({ frequency: 580, end: 175, type: 'bandpass', duration: 1.54, attack: .4, level: .052, pan });
    },
    // Footfalls play a bass response to the cello in Hátt yfir trjánum.
    valleyStep({ index = 0, pan = 0 } = {}) {
      const f = key[[0, 0, 3, 1, 0, 2, 1, 3][index % 8]] / 8;
      tone({ frequency: f * 1.95, end: f * .72, duration: .39, level: .133, attack: .018, pan });
      tone({ frequency: f, duration: .89, type: 'triangle', level: .11, attack: .066, pan });
      tone({ frequency: f * 2, duration: .68, level: .049, attack: .042, pan });
      noise({ duration: .42, frequency: 530, end: 119, attack: .018, level: .098, pan });
    },
    littleLight({ pan = 0 } = {}) {
      bell(key[2] * 2, { level: .042, duration: .64, pan });
      bell(key[3] * 2, { level: .039, duration: 1.3, delay: .216, pan });
    },
    fireflyChoir() {
      // The flock answers the two short flashes, spreading from left to right.
      [0, 2, 3, 4, 3, 1, 2, 0].forEach((n, i) => {
        const delay = i * .625;
        const pan = Math.sin(i * 1.7) * .55;
        for (const h of [1, 2, 3, 4]) {
          tone({ frequency: key[n] * h / 4, duration: 2.45, delay, level: .049 / h, type: 'triangle', attack: .44, pan });
        }
        bell(key[n], { duration: 2.4, delay, level: .042, pan });
        bell(key[(n + 2) % 5] * 2, { duration: 1.4, delay: delay + .3125, level: .029, pan: -pan });
      });
      noise({ frequency: 490, end: 3100, duration: 5.2, attack: 3.7, level: .048, type: 'bandpass' });
    },
    giantStep() {
      tone({ frequency: 148, end: 48, duration: 1.12, level: 0.19, attack: 0.023 });
      tone({ frequency: 210, end: 93, duration: 0.56, type: 'triangle', level: 0.071 });
      noise({ duration: 0.95, frequency: 510, end: 94, attack: 0.013, level: 0.125 });
    },
    below() {
      noise({ frequency: 320, end: 170, duration: 3.2, level: 0.083, attack: 0.3 });
      for (let i = 0; i < 13; i++) {
        const f = key[i % 5] * between(0.35, 0.72);
        tone({ frequency: f, end: 2 * f, duration: 0.13, delay: i * 0.225, pan: Math.cos(i * 5) * 0.55, level: 0.038 });
      }
    },
    waterStar() {
      const tick = 30 / 133.321;
      key.forEach((f, i) => {
        const pan = (i - 2) * 0.22, delay = i * tick;
        tone({ frequency: f * 0.56, end: f * 1.23, delay, duration: 0.12, level: 0.068, pan });
        bell(f, { delay: delay + 0.035, duration: 0.9, level: 0.054, pan });
      });
      noise({ frequency: 650, end: 4800, attack: 0.46, duration: 1.13, delay: 0.48, level: 0.058, type: 'bandpass' });
      [key[0] / 2, key[3], key[0] * 2, key[2] * 2, key[3] * 2, key[0] * 4].forEach((f, i) =>
        bell(f, { delay: 1.18 + i * 0.075, duration: 1.63, level: 0.067 - i * 0.006 }));
    },
    star() {
      const notes = [...key, key[0] * 2];
      notes.forEach((hz, i) => bell(hz, { delay: i * 0.15, level: 0.055 + i * 0.005, duration: i === notes.length - 1 ? 1.4 : 0.6 }));
      noise({ kind: 'white', type: 'bandpass', frequency: 3000, end: 6000, q: 1.2, duration: 0.9, level: 0.02, attack: 0.3 });
    },
    // The star lands in the book: a soft thump, a warm bell and a small sparkle after it.
    journal() {
      tone({ frequency: key[0] / 4, end: key[0] / 8, duration: 0.14, level: 0.12, type: 'triangle' });
      bell(key[2], { delay: 0.06, level: 0.08, duration: 1.1 });
      bell(key[4], { delay: 0.2, level: 0.05, duration: 0.8 });
      bell(key[3] * 2, { delay: 0.32, level: 0.035, duration: 0.6 });
    },
    // The saddle appears with a pop and a sparkle of high notes.
    saddle() {
      noise({ kind: 'white', type: 'bandpass', frequency: 1400, end: 3200, q: 1.2, duration: 0.08, level: 0.14, attack: 0.004 });
      tone({ frequency: key[2], end: key[2] / 2, duration: 0.07, level: 0.1 });
      [1, 2, 3, 4].forEach((n, i) => tone({ frequency: key[n] * 4, duration: 0.12, level: 0.04, delay: 0.05 + i * 0.05 }));
    },
    // Egill floats up: a soft chime climbing the key, slowly, with a shimmer rising an octave under it.
    float() {
      [0, 1, 2, 3, 4].forEach((n, i) => bell(key[n], { delay: i * 0.32, level: 0.045, duration: 1.1, pan: (i - 2) * 0.12 }));
      tone({ frequency: key[0] * 2, end: key[0] * 4, duration: 1.8, level: 0.025, attack: 0.5, body: 0.6, sustain: 0.8 });
      bell(key[0] * 2, { delay: 1.7, level: 0.05, duration: 1.2 });
    },
    // A star of the festival's sky lit (chapters/hatid.js starTone): the bell at `frequency` (Hz: its note of the festival's song,
    // SONG.motif), a soft octave over it and a breath of air, long enough to ring under the next.
    starBell({ frequency = key[0] * 2, level = 1, pan = 0 } = {}) {
      const hz = Number.isFinite(frequency) && frequency > 30 ? frequency : key[0] * 2;
      bell(hz, { level: 0.075 * level, pan, duration: 1.3 });
      bell(hz * 2, { level: 0.022 * level, pan, delay: 0.04, duration: 0.7 });
      noise({ kind: 'white', type: 'bandpass', frequency: 4200, end: 6500, q: 1.2, duration: 0.5, level: 0.012 * level, attack: 0.05, pan });
    },
    // The title's three rising notes in the chapter's key. Only .77 s
    // before Þórseðla speaks, so the low answer takes half a beat per pulse.
    travelReply({ place = 'lake' }) {
      const step = (place === 'giant' ? 30 : 60) / (theme?.bpm || 100);
      for (const [i, beat] of [0, .75, 1.25].entries()) {
        const delay = beat * step;
        const pan = (i - 1) * .28;
        const hz = key[i];
        if (place === 'giant') {
          // A low fundamental with enough of the octave for a tablet speaker.
          tone({ frequency: hz / 4, duration: .35, level: .141, attack: .043, delay, pan });
          tone({ frequency: hz / 2, duration: .29, level: .084, attack: .032, delay, pan });
          tone({ frequency: hz * .75, duration: .23, level: .04, attack: .029, delay, pan });
        } else if (place === 'summit') {
          // A hollow strike on stone with a softer, pitched tail in the wind.
          tone({ frequency: hz / 2, duration: .57, level: .143, attack: .005, delay, pan });
          tone({ frequency: hz * 1.51, duration: .2, level: .078, attack: .003, delay, pan });
          noise({ frequency: 3600, end: hz * 2, kind: 'white', type: 'bandpass', q: 2, duration: .12, level: .17, attack: .003, delay, pan });
        } else {
          tone({ frequency: hz * .67, end: hz, duration: .063, level: .146, attack: .005, delay, pan });
          bell(hz, { delay: delay + .044, duration: .38, level: .17, pan });
          noise({ frequency: 1400, end: 3200, type: 'bandpass', duration: .12, level: .104, attack: .005, delay, pan });
        }
      }
    },
    // A resumed concert counts one bar on wooden sticks. The high fourth
    // click leaves the downbeat clear for the band.
    concertCount({ beat = 1 }) {
      // Take one 125 bpm word per tick so a book pause between numbers
      // never runs the voice ahead of the picture. A late load waits for
      // the next count-in instead of joining halfway through the numbers.
      if (beat === 1) countVoice = store?.buffers.get(SAMPLES.concertCount.url);
      if (countVoice && beat >= 1 && beat <= 4) {
        const voice = context.createBufferSource(), gain = context.createGain();
        voice.buffer = countVoice;
        gain.gain.value = SAMPLES.concertCount.level;
        voice.connect(gain);
        gain.connect(master);
        track(voice, [gain]);
        const word = 60 / 125;
        voice.start(context.currentTime, (beat - 1) * word, word);
        if (beat === 4) countVoice = null;
      }
      const hz = beat === 4 ? key[3] : key[0];
      tone({ frequency: hz, type: 'triangle', duration: .12, level: .095, attack: .002, sustain: .18 });
      tone({ frequency: hz * 2, duration: .066, level: .047, attack: .002 });
      noise({ kind: 'white', type: 'bandpass', frequency: 2150, end: 1350, duration: .075, level: .10, attack: .002 });
    },
    // (Ferðin til baka) The seventh star's last two tones made here, where its recording (SAMPLES.seventhTwo) has not decoded: two
    // glass bells `gap` s apart, C6 then Ab6 (its motif's, outside the songs' key), each ringing long, from either side a little.
    starPair({ notes = [1046.5, 1661.22], gap = 0.55, level = 1 } = {}) {
      notes.forEach((hz, i) => bell(hz, { delay: 0.05 + i * gap, level: 0.08 * level, duration: 2.4, pan: i % 2 ? 0.35 : -0.35 }));
    },
    // A party blower (the festival's moon: its "Tút!"): a stand-in made here until a recording is picked (chunk 8, with the owner's
    // word): a papery unrolling, then a reedy buzz that swells up a little and stops, a rasp of air in it.
    blower({ pan = 0, level = 1 } = {}) {
      noise({ kind: 'white', type: 'highpass', frequency: 2400, end: 3600, q: 0.6, duration: 0.12, level: 0.03 * level, attack: 0.01, pan });
      tone({ frequency: key[0] * 2, end: key[0] * 2.12, duration: 0.62, level: 0.034 * level, delay: 0.06, pan, type: 'sawtooth', attack: 0.04, body: 0.7, sustain: 0.8 });
      tone({ frequency: key[0] * 4, end: key[0] * 4.24, duration: 0.6, level: 0.012 * level, delay: 0.07, pan, type: 'square', attack: 0.05, body: 0.7, sustain: 0.8 });
      noise({ kind: 'warm', type: 'bandpass', frequency: 1800, end: 2300, q: 2, duration: 0.6, level: 0.03 * level, delay: 0.06, attack: 0.05, pan });
    },
    // Slóeðla's horn from the reed across the far pool (chapter 4's end; chapter 5 begins with it): she cannot remember her song, and
    // the one long note through her hollow crest will not hold. It comes in from a little under, holds, slips flat (less than a whole
    // tone: false, not another note) with a wobble that widens, and sinks away. Low and dull, far off, from the side `pan` says.
    sloedlaHorn({ pan = 0, level = HORN.level, note = HORN.note } = {}) {
      const at = context.currentTime + 0.02;
      const f = note; // chapter 5 names a note of its song's key, so the slip lands between two of its tones (choir-sounds.js)
      const end = at + HORN.seconds;
      const volume = context.createGain();
      const g = volume.gain;
      g.setValueAtTime(0, at);
      g.linearRampToValueAtTime(level, at + 0.18);
      g.linearRampToValueAtTime(level * 0.9, at + 1.0);
      g.linearRampToValueAtTime(level * 0.75, at + 2.0);
      g.exponentialRampToValueAtTime(0.0001, end);
      const crest = context.createBiquadFilter(); // her crest: a closed, ringing lowpass that opens with her breath and closes as it sinks
      crest.type = 'lowpass';
      crest.Q.value = 3;
      crest.frequency.setValueAtTime(380, at);
      crest.frequency.linearRampToValueAtTime(900, at + 0.25);
      crest.frequency.linearRampToValueAtTime(700, at + 1.6);
      crest.frequency.linearRampToValueAtTime(300, end);
      crest.connect(volume);
      const wobble = context.createOscillator();
      wobble.frequency.setValueAtTime(5.2, at);
      const depth = context.createGain();
      depth.gain.setValueAtTime(0, at);
      depth.gain.linearRampToValueAtTime(0, at + 0.5);
      depth.gain.linearRampToValueAtTime(f * 0.012, at + 1.0);
      depth.gain.linearRampToValueAtTime(f * 0.03, at + 1.8);
      wobble.connect(depth);
      // the note, and the hollow an octave under it
      const voices = [['sawtooth', 1, 1], ['sine', 0.5, 0.7]].map(([type, share, gain]) => {
        const voice = context.createOscillator();
        voice.type = type;
        const hz = voice.frequency;
        hz.setValueAtTime(f * share * 0.94, at);
        hz.linearRampToValueAtTime(f * share, at + 0.12);
        hz.setValueAtTime(f * share, at + 0.9);
        hz.linearRampToValueAtTime(f * share * HORN.wrong, at + 1.6);
        hz.setValueAtTime(f * share * HORN.wrong, at + 2.1);
        hz.linearRampToValueAtTime(f * share * HORN.sinks, end);
        depth.connect(hz);
        const mix = context.createGain();
        mix.gain.value = gain;
        voice.connect(mix);
        mix.connect(crest);
        return [voice, mix];
      });
      const out = [crest, volume, ...outlet(volume, pan, master)];
      // and an echo off the far bank, when the page can make one
      if (context.createDelay) {
        const delay = context.createDelay(1);
        delay.delayTime.value = HORN.echo[0];
        const back = context.createGain();
        back.gain.value = HORN.echo[1];
        volume.connect(delay);
        delay.connect(back);
        out.push(delay, back, ...outlet(back, pan * 0.5, master));
      }
      track(wobble, [depth]);
      voices.forEach(([voice, mix], i) => track(voice, i === 0 ? [mix, ...out] : [mix]));
      for (const source of [wobble, ...voices.map(([voice]) => voice)]) {
        source.start(at);
        source.stop(end + HORN.echo[0] + 0.2); // with the echo's tail
      }
      // her breath into the crest as the note begins
      noise({ kind: 'white', type: 'bandpass', frequency: 1100, end: 700, q: 1, duration: 0.45, level: level * 0.25, attack: 0.05, pan });
    },
    // The map is laid out over the game (the map in the journey, engine/book/map-moment.js, which asks the journal's audio for it as
    // the map slides up in 0.6 s): a soft paper unroll, a band of noise that swells and climbs for half a second, and the last rustle
    // of the edge settling. Quiet, and with no note in it: it comes under Mosi's line.
    mapOpen() {
      noise({ kind: 'warm', type: 'bandpass', frequency: 450, end: 1700, q: 0.8, duration: 0.5, level: 0.05, attack: 0.28 });
      noise({ kind: 'white', type: 'bandpass', frequency: 2800, end: 2000, q: 1.4, duration: 0.12, level: 0.018, attack: 0.01, delay: 0.38 });
    },
    // A pen draws a piece of the trail (asked for as each piece begins, which takes 2 s): a faint scratch under a run of short, light
    // ticks, a hair higher or lower each time, drifting across the speakers as the line goes on. Always ten ticks, over 1.8 s.
    mapPen() {
      noise({ kind: 'white', type: 'bandpass', frequency: 3600, end: 2400, q: 1, duration: 2.4, level: 0.012, attack: 0.1 });
      for (let i = 0; i < 13; i++) {
        noise({
          kind: 'white', type: 'bandpass', frequency: between(2800, 4200), end: between(1900, 2600), q: 1.8, duration: 0.05 + (i % 3) * 0.01,
          level: 0.04 + (i % 3) * 0.006, delay: 0.02 + i * 0.18 + between(0, 0.04), pan: -0.25 + i * 0.042, attack: 0.004,
        });
      }
    },
    // Concert stage rising out of the mountain over bar 1: deep warm stone swell + soft D-major fifth glow + light-rig click
    stageRise({ level = 1 } = {}) {
      const k = Number.isFinite(level) ? level : 1;
      noise({ kind: 'warm', type: 'lowpass', frequency: 190, end: 380, q: 0.9, duration: 2.1, level: 0.16 * k, attack: 0.45 });
      tone({ type: 'triangle', frequency: 73.42, end: 110, duration: 1.9, level: 0.14 * k, attack: 0.5 });
      tone({ type: 'sine', frequency: 293.66, end: 440, duration: 1.5, level: 0.07 * k, attack: 0.4, delay: 0.45 });
      bell(587.33, { duration: 1.1, level: 0.055 * k, delay: 1.65 });
    },
    // Uggeðla's playful cartoonish swallow of the fifth fish ("bloop-GULP!")
    fishGulp({ level = 1 } = {}) {
      const k = Number.isFinite(level) ? level : 1;
      tone({ type: 'sine', frequency: 490, end: 175, duration: 0.14, level: 0.22 * k, attack: 0.01 });
      tone({ type: 'sine', frequency: 185, end: 460, duration: 0.16, level: 0.24 * k, attack: 0.015, delay: 0.12 });
      noise({ kind: 'white', type: 'bandpass', frequency: 1200, end: 650, q: 2.2, duration: 0.09, level: 0.08 * k, attack: 0.005, delay: 0.11 });
    },
    // Soft pentatonic D-major starlight chimes as the fireflies gather and spiral skyward in the quiet part
    starShimmer({ level = 1 } = {}) {
      const k = Number.isFinite(level) ? level : 1;
      const notes = [587.33, 659.25, 739.99, 880, 987.77, 1174.66];
      notes.forEach((freq, i) => {
        bell(freq, { duration: 1.2, level: (0.045 + i * 0.004) * k, delay: i * 0.26, pan: -0.35 + i * 0.14 });
      });
    },
    // Six pre-drop firework rockets whistling upward through the hushed quiet silence right into the beat-252 chorus explosion
    fireworkWhistle({ level = 1 } = {}) {
      const k = Number.isFinite(level) ? level : 1;
      const pans = [-0.55, -0.25, 0.12, 0.48];
      pans.forEach((pan, i) => {
        const d = i * 0.11;
        const dur = 1.28 - i * 0.08;
        noise({ kind: 'white', type: 'bandpass', frequency: 900 + i * 160, end: 2900 + i * 240, q: 3.2, duration: dur, level: 0.065 * k, attack: 0.22, delay: d, pan });
        tone({ type: 'sine', frequency: 580 + i * 75, end: 1850 + i * 150, duration: dur, level: 0.055 * k, attack: 0.28, delay: d, pan });
      });
    },
  };

  // An instance's own sounds (`sounds`) may not take a name of the ones above. Chapter 2's (engine/audio/fen-sounds.js) are the
  // game's as well, but give way to an instance's own of the same name: Háls og hali's table has a splash of its own, and never plays
  // the Fen's.
  const own = sounds?.({ tone, noise, bell, key }) ?? {};
  for (const name of Object.keys(own)) {
    if (Object.hasOwn(SOUNDS, name)) throw new TypeError(`createSfx: "${name}" is one of the game's own sounds`);
  }
  const fen = Object.entries(fenSounds({ tone, noise, bell, hum, key, between })).filter(([name]) => !Object.hasOwn(own, name));
  Object.assign(SOUNDS, Object.fromEntries(fen), own);
  // The recorded ones, for the chapter's page only (`recorded`: main.js; the games make effects of their own and have no use for
  // them): loaded lazily on demand (or preloaded via preloadSamples(context, names) / recorded: ['name', ...]) so chapters that do
  // not use recorded samples never decode all the MP3s. One asked for before its file has decoded plays its `instead` sound or nothing.
  // They play through the master like the rest, so they mute and hold with them.
  // A play's detail may also ask for `cutoff` (Hz: through a low-pass, as createShowSounds does per play, chapters/gramedla3d/sounds.js)
  // and `tail` (s: an echo that dies away over that long after it, off the mountain round her far off: chapter 6's call).
  // A sample with `loop` (chapter 6's mountain wind) is one voice that runs until asked for at level 0 (see loopSample).
  const store = recorded ? sampleStore(context) : null;
  /** The files of the sample `name` asked for, if they have not been (all of them, on the chapter's page: `recorded: true`). */
  const fetchFor = (name, urls) => {
    if (urls.every(url => store.loading.has(url))) return;
    if (recorded === true) preloadSamples(context);
    else preloadSamples(context, [name]);
  };
  const lastTake = new Map(); // name → the url it played last
  const loops = new Map(); // name → { source, volume } of a looped sample sounding now
  const standing = new Set(); // names of looped samples whose made bed stands in for them now (no file decoded when asked)
  const waiting = new Map(); // name → detail of a looped sample asked for before sound was allowed: laid by update() when it is
  const looped = new Set(); // the names of the looped samples, which play() treats as it treats the beds
  let silence = null; // one silent sample, which an echo's keeper loops (see echo)
  for (const [name, sample] of recorded ? Object.entries(SAMPLES) : []) {
    if (Object.hasOwn(SOUNDS, name)) continue;
    const urls = sampleUrls(sample);
    if (sample.loop) looped.add(name);
    SOUNDS[name] = sample.loop ? (detail = {}) => loopSample(name, sample, urls, detail) : (detail = {}) => {
      fetchFor(name, urls);
      const ready = urls.filter(url => store.buffers.has(url));
      const fresh = ready.length > 1 ? ready.filter(url => url !== lastTake.get(name)) : ready;
      if (!fresh.length) {
        if (sample.instead) SOUNDS[sample.instead](detail);
        return;
      }
      const url = fresh[Math.floor(random() * fresh.length) % fresh.length];
      lastTake.set(name, url);
      const source = context.createBufferSource();
      source.buffer = store.buffers.get(url);
      // a little higher or lower each time (as the flight's one-shots vary), so the same take never sounds the same twice
      source.playbackRate.value = Number.isFinite(detail.rate) && detail.rate > 0 ? detail.rate : between(1 - SAMPLE_VARY, 1 + SAMPLE_VARY);
      const volume = context.createGain();
      volume.gain.value = sample.level * (Number.isFinite(detail.level) ? detail.level : 1);
      if (Number.isFinite(detail.fadeAfter) && detail.fadeAfter >= 0) {
        const at = context.currentTime + detail.fadeAfter;
        volume.gain.setValueAtTime(volume.gain.value, at);
        volume.gain.linearRampToValueAtTime(0, at + .55);
      }
      const nodes = [volume];
      let into = source;
      if (Number.isFinite(detail.cutoff) && detail.cutoff > 0) {
        const filter = context.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = detail.cutoff;
        filter.Q.value = 0.7;
        source.connect(filter);
        into = filter;
        nodes.push(filter);
      }
      into.connect(volume);
      const pan = Number.isFinite(detail.pan) ? detail.pan : 0;
      track(source, [...nodes, ...outlet(volume, pan, master)]);
      source.start(context.currentTime);
      if (Number.isFinite(detail.tail) && detail.tail > 0) echo(volume, detail.tail, pan, source.buffer.duration / source.playbackRate.value);
    };
  }
  if (Array.isArray(recorded)) preloadSamples(context, recorded);

  /**
   * An echo of `input` that dies away over `seconds` after a sound `heard` s long: a short delay fed back into itself through a
   * low-pass (each repeat duller and softer), to `pan`. Its nodes are let go once it has died away. Not on a page with no delay.
   */
  function echo(input, seconds, pan, heard) {
    if (!context.createDelay) return;
    const now = context.currentTime;
    const gap = 0.17;
    const delay = context.createDelay(1);
    delay.delayTime.value = gap;
    const back = context.createGain(); // each repeat this much of the one before: down by 60 dB over `seconds`
    back.gain.value = Math.min(0.7, 0.001 ** (gap / seconds));
    const dull = context.createBiquadFilter();
    dull.type = 'lowpass';
    dull.frequency.value = 1200;
    const send = context.createGain();
    send.gain.value = 0.35;
    input.connect(send);
    send.connect(delay);
    delay.connect(dull);
    dull.connect(back);
    back.connect(delay);
    // Silent: it ends when the echo has died away, and lets go of its nodes. It loops its one sample, as a source that does not
    // loop ends when its buffer has played (at once, here), whatever stop() says; and it is connected (to nothing, through a
    // closed gain), so the browser pulls it and its end is fired.
    const keeper = context.createBufferSource();
    keeper.buffer = silence ??= context.createBuffer(1, 1, context.sampleRate);
    keeper.loop = true;
    const sink = context.createGain();
    sink.gain.value = 0;
    keeper.connect(sink);
    sink.connect(master);
    track(keeper, [sink, send, delay, dull, back, ...outlet(dull, pan * 0.6, master)]);
    keeper.start(now);
    keeper.stop(now + heard + seconds);
  }

  /**
   * A looped sample (`sample.loop`), to `detail.level` of its own level over `detail.seconds`: started when it is not sounding, faded
   * out and ended at level 0. With no file decoded yet its made bed (`sample.instead`, the forest's wind) stands for it: that bed,
   * with no small sounds over it, to the same level.
   */
  function loopSample(name, sample, urls, detail) {
    const level = Number.isFinite(detail.level) ? Math.max(0, detail.level) : 1;
    const seconds = Number.isFinite(detail.seconds) ? Math.max(0, detail.seconds) : 0;
    const now = context.currentTime;
    const playing = loops.get(name);
    fetchFor(name, urls);
    const url = urls.find(u => store.buffers.has(u));
    if (!playing && !url) {
      if (BEDS.includes(sample.instead)) {
        if (level > 0) standing.add(name);
        else standing.delete(name);
        askBed(sample.instead, { calls: false, level, seconds });
      } else if (level > 0) SOUNDS[sample.instead]?.(detail);
      return;
    }
    if (playing) {
      const gain = playing.volume.gain;
      hold(gain, now);
      gain.linearRampToValueAtTime(sample.level * level, now + Math.max(0.05, seconds));
      if (level === 0) {
        loops.delete(name);
        playing.source.stop(now + Math.max(0.05, seconds) + 0.05);
      }
      return;
    }
    // its file has come since its bed stood in for it: the bed gives way to it (or goes, at level 0), as the scene had it before
    if (standing.delete(name)) askBed(sample.instead, { calls: false, level: 0, seconds });
    if (level === 0) return;
    const source = context.createBufferSource();
    source.buffer = store.buffers.get(url);
    source.loop = true;
    const volume = context.createGain();
    volume.gain.setValueAtTime(0, now);
    volume.gain.linearRampToValueAtTime(sample.level * level, now + Math.max(0.05, seconds));
    source.connect(volume);
    // into the master, not the beds' bus: the chapter takes the forest away under it
    track(source, [volume, ...outlet(volume, Number.isFinite(detail.pan) ? detail.pan : 0, master)]);
    source.start(now, between(0, Math.max(0, source.buffer.duration - 1)));
    loops.set(name, { source, volume });
  }

  /** The bed `name` asked for (play's own branch for the forest and the Fen): `detail.calls`, and `detail.level` over `detail.seconds`. */
  function askBed(name, detail) {
    wanted = name;
    calls = detail?.calls !== false;
    // { level, seconds }: the bed (and its small sounds) to `level` of where the game lays it, over `seconds` (Grameðla kemur!
    // drops the forest away for her thumps and for its stillness)
    if (Number.isFinite(detail?.level)) bedLevel(Math.max(0, detail.level), Number.isFinite(detail.seconds) ? Math.max(0, detail.seconds) : 0);
    return allowed() && startBed(name);
  }
  /**
   * A looped sample asked for (play's own branch for them, as for the beds): one asked to sound before sound is allowed waits, and
   * is laid by update() as soon as it is; one asked to stop (level 0) stops whatever holds the game, and takes back one waiting.
   * Not counted against MAX_SOUNDS: it is one voice, laid once.
   */
  function askLoop(name, detail) {
    if (!(Number.isFinite(detail.level) && detail.level <= 0) && !allowed()) {
      waiting.set(name, detail);
      return false;
    }
    waiting.delete(name);
    SOUNDS[name](detail);
    return true;
  }
  const least = { ...GAPS, ...Object.fromEntries(fen.map(([name]) => [name, FEN_GAPS[name] ?? 0])), ...gaps };

  const lastPlayed = new Map();
  const allowed = () => !muted && !paused && context.state === 'running';
  const applyLevel = () => master.gain.setTargetAtTime(muted || paused ? 0 : 1, context.currentTime, 0.015);
  const AMBIENCE = 0.8; // the ambience's gain as the game lays it
  /** The beds' bus to `level` of AMBIENCE, in a straight line over `seconds` from where it is now. */
  function bedLevel(level, seconds) {
    const now = context.currentTime, gain = ambience.gain;
    hold(gain, now);
    if (seconds > 0) gain.linearRampToValueAtTime(AMBIENCE * level, now + seconds);
    else gain.setValueAtTime(AMBIENCE * level, now);
  }

  return {
    /**
     * Plays the sound called `name`, handing it `detail` (a sound that takes one: chapter 2's counting tone its number). Returns
     * whether it did: not for an unknown name, a page the browser has not let sound begin, a muted or held game, or a tap too soon
     * after the last one. A bed (the forest, the Fen) is the exception that waits instead of being dropped: asked for before sound
     * is allowed, it is laid by update() as soon as it is, and the last one asked for is the one laid.
     */
    play(name, detail) {
      if (typeof name !== 'string' || !Object.hasOwn(SOUNDS, name)) return false;
      if (BEDS.includes(name)) return askBed(name, detail);
      if (looped.has(name)) return askLoop(name, detail ?? {});
      if (!allowed() || sounding >= MAX_SOUNDS) return false;
      const now = context.currentTime;
      if (now - (lastPlayed.get(name) ?? -Infinity) < (least[name] ?? 0)) return false;
      lastPlayed.set(name, now);
      SOUNDS[name](detail ?? {});
      return true;
    },
    /**
     * Each frame, with the game clock's step: the small sounds over the bed, the forest's birds and rustles every 4 to 8 seconds of
     * game time, the Fen's frogs, drips, bubbles and dragonflies every 1.2 to 3.4.
     */
    update(dt) {
      if (!allowed()) return;
      if (wanted && bed?.name !== wanted) startBed(wanted);
      for (const [name, detail] of waiting) {
        waiting.delete(name);
        SOUNDS[name](detail);
      }
      if (!bed || !calls) return;
      callIn -= dt;
      if (callIn > 0) return;
      if (bed.name === 'fen') {
        callIn = between(1.2, 3.4);
        fenCall({ tone, noise, hum, key, between }, ambience);
        return;
      }
      callIn = between(4.3, 7.6);
      if (random() > 0.4) {
        chirps({ level: 0.018, bus: ambience });
      } else {
        const pan = between(-0.7, 0.7);
        noise({ kind: 'brown', duration: 1.4, level: 0.032, frequency: 1600, end: 550, attack: 0.25, pan, bus: ambience });
        for (let i = 0; i < 3; i++) noise({ kind: 'white', type: 'bandpass', frequency: 3900, q: 5, duration: 0.08, level: 0.015, delay: 0.8 + i * 0.17, bus: ambience });
      }
    },
    /** Preloads the named recorded SAMPLES (or all of them) into this context's cache. */
    preload(names) {
      preloadSamples(context, names);
    },
    /**
     * Ends the bed's loop (the scene is over), or the wish for one, and the looped samples; the effects that are playing finish by
     * themselves. The beds' bus is back at the game's level for the next scene's bed: the bed going fades from where the bus had
     * it (a scene that turned the beds down leaves them down as they go, and not for ever after).
     */
    stop() {
      wanted = null;
      waiting.clear();
      standing.clear();
      const now = context.currentTime;
      const share = ambience.gain.value / AMBIENCE;
      hold(ambience.gain, now);
      ambience.gain.setValueAtTime(AMBIENCE, now);
      if (bed) fadeOut(bed, 0.2, share);
      for (const [name, { source, volume }] of loops) {
        loops.delete(name);
        hold(volume.gain, now);
        volume.gain.setTargetAtTime(0, now, 0.1);
        source.stop(now + 0.6);
      }
    },
    /** Ends any active bed and disconnects this instance's buses so replaced instances do not linger in the audio graph. */
    dispose() {
      wanted = null;
      waiting.clear();
      standing.clear();
      const now = context.currentTime;
      for (const [name, { source, volume }] of loops) {
        loops.delete(name);
        hold(volume.gain, now);
        volume.gain.setTargetAtTime(0, now, 0.05);
        source.stop(now + 0.3);
      }
      const release = () => {
        ambience.disconnect();
        master.disconnect();
      };
      if (bed) fadeOut(bed, 0.2, 1, release);
      else release();
    },
    /** Held with the game clock: silent while the book is open or the tab is hidden, and back after. */
    setPaused(value) {
      paused = Boolean(value);
      applyLevel();
    },
    get muted() { return muted; },
    set muted(value) {
      muted = Boolean(value);
      applyLevel();
    },
  };
}

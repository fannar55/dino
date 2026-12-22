import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHold, holdLater } from '../engine/audio/hold.js';
import { createAudioContext, createOutput, wakeOnTouch } from '../engine/audio/output.js';
import { createVoice } from '../engine/scene/voice.js';
import { createFakeContext, FakeContext } from './fake-audio.mjs';

/** Runs `run` with console.warn caught, and says what it was told. */
async function warned(run) {
  const original = console.warn;
  const told = [];
  console.warn = (...args) => told.push(args.join(' '));
  try {
    await run();
  } finally {
    console.warn = original;
  }
  return told;
}

// ---------------------------------------------------------------------------------------------
// The voice ducks the music

class FakeAudio extends EventTarget {
  static made = [];
  static rejection = null;
  constructor(src) {
    super();
    this.src = src;
    this.paused = true;
    this.ended = false;
    FakeAudio.made.push(this);
  }

  play() {
    this.paused = false;
    return FakeAudio.rejection ? Promise.reject(FakeAudio.rejection) : Promise.resolve();
  }

  pause() { this.paused = true; }
  finish() {
    this.ended = true;
    this.paused = true;
    this.dispatchEvent(new Event('ended'));
  }
}

async function withAudio(run) {
  const original = globalThis.Audio;
  globalThis.Audio = FakeAudio;
  FakeAudio.made = [];
  FakeAudio.rejection = null;
  try {
    await run();
  } finally {
    globalThis.Audio = original;
  }
}

test('a line ducks the music while it plays and lets it up when it ends or is stopped', () => withAudio(async () => {
  const told = [];
  const voice = createVoice({ onSpeaking: on => told.push(on) });
  assert.deepEqual(told, []);

  voice.play('a.mp3');
  assert.deepEqual(told, [true]);
  FakeAudio.made[0].finish();
  assert.deepEqual(told, [true, false], 'the music is back as the line ends, not after the hold the scene adds');

  const second = voice.play('b.mp3');
  voice.stop(second);
  assert.deepEqual(told, [true, false, true, false]);
  voice.stop();
  assert.deepEqual(told, [true, false, true, false], 'stopping what is not playing says nothing');
}));

test('a line that follows another keeps the music down instead of letting it swell between them', () => withAudio(async () => {
  const told = [];
  const voice = createVoice({ onSpeaking: on => told.push(on) });
  const first = voice.play('a.mp3');
  const second = voice.play('b.mp3');
  assert.deepEqual(told, [true], 'ducked once');
  voice.stop(first);
  assert.deepEqual(told, [true], 'the scene stopping the old line (its own, already replaced) does not let the music up');
  assert.equal(FakeAudio.made[1].paused, false, 'and the new line plays on');
  voice.stop(second);
  assert.deepEqual(told, [true, false]);
}));

test('a muted voice makes no sound and ducks nothing', () => withAudio(async () => {
  const told = [];
  const voice = createVoice({ onSpeaking: on => told.push(on) });
  voice.muted = true;
  assert.equal(voice.play('a.mp3'), null);
  assert.equal(voice.play(''), null);
  assert.deepEqual(told, []);

  voice.muted = false;
  voice.play('b.mp3');
  voice.muted = true; // the replay of a capture starting while a line plays
  assert.deepEqual(told, [true, false]);
}));

test('a line the browser will not play does not leave the music down', () => withAudio(async () => {
  const told = [];
  const voice = createVoice({ onSpeaking: on => told.push(on) });
  FakeAudio.rejection = new DOMException('play() failed because the user didn\'t interact', 'NotAllowedError');
  voice.play('a.mp3');
  assert.deepEqual(told, [true]);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(told, [true, false], 'the music is let up when the line proves silent');

  // A pause that interrupts a play() request rejects it with AbortError: the line is only paused, still ducked.
  told.length = 0;
  FakeAudio.rejection = new DOMException('The play() request was interrupted by a call to pause()', 'AbortError');
  voice.play('b.mp3');
  voice.setPaused(true);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(told, [true]);
}));

test('the voice works as before without a music, and a paused line stays a line', () => withAudio(async () => {
  const voice = createVoice();
  const sound = voice.play('a.mp3');
  assert.equal(sound, FakeAudio.made[0]);
  voice.setPaused(true);
  assert.equal(sound.paused, true);
  voice.setPaused(false);
  assert.equal(sound.paused, false);
  FakeAudio.made[0].finish();
  voice.setPaused(false); // a line that has ended is not replayed
  assert.equal(FakeAudio.made.length, 1);
}));

// ---------------------------------------------------------------------------------------------
// What holds the sound

test('the book and a hidden tab each hold the sound, which goes on only when both let go', () => {
  const log = [];
  const part = name => ({ setPaused: paused => log.push(`${name}:${paused}`) });
  const hold = createHold([part('voice'), part('music')]);

  hold('hidden', false); // the page opens in a visible tab
  assert.deepEqual(log, []);

  hold('book', true);
  assert.deepEqual(log, ['voice:true', 'music:true']);
  hold('hidden', true);
  hold('hidden', false); // the tab comes back, but the child is still in the book
  hold('book', true);
  assert.deepEqual(log, ['voice:true', 'music:true'], 'no change, no call');

  hold('book', false);
  assert.deepEqual(log, ['voice:true', 'music:true', 'voice:false', 'music:false']);
  hold('hidden', true);
  hold('hidden', true);
  assert.equal(log.length, 6);
  hold('hidden', false);
  assert.deepEqual(log.slice(6), ['voice:false', 'music:false']);
});

test('a chapter\'s own sound is held with the rest, and one added while held starts held (chapter 4\'s wind bed)', () => {
  const log = [];
  const part = name => ({ setPaused: paused => log.push(`${name}:${paused}`) });
  const later = holdLater();
  const hold = createHold([part('music'), later]);
  const letGo = later.add(part('wind'));
  hold('book', true);
  assert.deepEqual(log, ['music:true', 'wind:true']);
  later.add(part('falls')); // made while the book is open
  assert.deepEqual(log.slice(2), ['falls:true']);
  hold('book', false);
  assert.deepEqual(log.slice(3), ['music:false', 'wind:false', 'falls:false']);
  letGo(); // the flight is over
  hold('hidden', true);
  assert.deepEqual(log.slice(6), ['music:true', 'falls:true']);
});

test('a touch reaches the chapter\'s own sounds that ask for one (chapter 4\'s flight song, which a browser may start only from a touch)', () => {
  const touched = [];
  const later = holdLater();
  later.add({ setPaused() {}, touch: () => touched.push('song') });
  const letGo = later.add({ setPaused() {}, touch: () => touched.push('other') });
  later.add({ setPaused() {} }); // the wind bed has no touch
  later.touch();
  assert.deepEqual(touched, ['song', 'other']);
  letGo();
  later.touch();
  assert.deepEqual(touched, ['song', 'other', 'song']);
});

test('the page updates the chapter\'s own sounds that ask for it every frame, held or not (a song stops its element once its fade is out)', () => {
  const updated = [];
  const later = holdLater();
  const hold = createHold([later]);
  later.add({ setPaused() {}, update: () => updated.push('song') });
  later.add({ setPaused() {} }); // the wind bed has no update
  later.update();
  hold('book', true);
  later.update();
  assert.deepEqual(updated, ['song', 'song'], 'held too');
});

// ---------------------------------------------------------------------------------------------
// The audio context and its output

test('the page gets an audio context when the browser has one, and none when it has not', async () => {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'AudioContext');
  const hadWebkit = Object.getOwnPropertyDescriptor(globalThis, 'webkitAudioContext');
  try {
    delete globalThis.AudioContext;
    delete globalThis.webkitAudioContext;
    assert.equal(createAudioContext(), null, 'no Web Audio');

    globalThis.webkitAudioContext = FakeContext; // older Safari
    assert.ok(createAudioContext() instanceof FakeContext);

    globalThis.AudioContext = class { constructor() { throw new Error('the device has no audio output'); } };
    const told = await warned(async () => {
      assert.equal(createAudioContext(), null, 'a context the device refuses to make is no context');
    });
    assert.equal(told.length, 1, 'and it says so once');
  } finally {
    for (const [name, descriptor] of [['AudioContext', had], ['webkitAudioContext', hadWebkit]]) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  }
});

test('the first touch anywhere on the page wakes the sound: a finger lifted, a click or a key', () => {
  for (const type of ['pointerup', 'touchend', 'click', 'keydown']) {
    const context = createFakeContext(); // asleep, as a browser keeps it until a touch
    const page = new EventTarget();
    wakeOnTouch(context, page);
    assert.equal(context.state, 'suspended');
    page.dispatchEvent(new Event(type));
    assert.equal(context.state, 'running', type);
  }
});

test('a touch leaves the sound asleep where it may not wake (a show over the book, a hidden tab)', () => {
  const context = createFakeContext();
  const page = new EventTarget();
  let may = false;
  wakeOnTouch(context, page, () => may);
  page.dispatchEvent(new Event('click'));
  assert.equal(context.state, 'suspended');
  may = true;
  page.dispatchEvent(new Event('click'));
  assert.equal(context.state, 'running');
});

test('a touch wakes the sound an iPad has interrupted, and asks nothing of one that runs or is closed', () => {
  const page = new EventTarget();
  const context = createFakeContext({ state: 'interrupted' });
  wakeOnTouch(context, page);
  page.dispatchEvent(new Event('touchend'));
  assert.equal(context.state, 'running');
  page.dispatchEvent(new Event('click'));
  assert.equal(context.resumes, 1, 'awake: not asked again');
  context.setState('closed');
  page.dispatchEvent(new Event('click'));
  assert.equal(context.resumes, 1);
});

test('a page with no sound, or a browser that refuses, takes the touch without an error', async () => {
  const page = new EventTarget();
  wakeOnTouch(null, page);
  wakeOnTouch(createFakeContext({ blocked: true }), page);
  page.dispatchEvent(new Event('click'));
  await new Promise(resolve => setTimeout(resolve, 0)); // a refusal nobody caught would fail the run here
});

test('everything is heard through one output that leaves headroom and limits peaks', () => {
  const context = createFakeContext();
  const output = createOutput(context);
  const [limiter] = context.of('compressor');
  assert.ok(output.reaches(limiter) && limiter.outputs.includes(context.destination), 'headroom, then a limiter, then the speakers');
  assert.ok(output.gain.valueAt(0) < 1);
  assert.ok(limiter.threshold.valueAt(0) < 0 && limiter.ratio.valueAt(0) > 1);
});

// ---------------------------------------------------------------------------------------------
// main.js: the wiring that cannot run in Node

const MAIN = fs.readFileSync(new URL('../main.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('main.js lets the beat read the music\'s playhead, and ducks the music under the voice', () => {
  assert.match(MAIN, /const musicTime = \(\) => music\.position;/, 'one source for the beat: the music\'s playhead on the game clock');
  assert.match(MAIN, /createVoice\(\{ onSpeaking: on => \{ lineSounding = on; music\.duck\(on\); \}[,} ]/, 'a line ducks the theme');
  assert.match(MAIN, /get speaking\(\) \{ return lineSounding; \}/, 'and the chapter\'s own song hears of it (world.sound.speaking)');
  assert.match(MAIN, /music\.update\(\)/, 'and the sound is kept on the playhead each frame');
  assert.match(MAIN, /updateMusic\(\);[^\n]*\n\s*updateChapterSound\(\);/, 'with the chapter\'s own song after it');
  assert.match(MAIN, /guard\('chapter sound', \(\) => chapterSound\.update\(\)\)/);
  assert.match(MAIN, /sfx\.update\(dt\)/, 'the forest\'s birds are scheduled on the game clock');
});

test('main.js starts sound on touch and keeps the theme in the book until another player takes over', () => {
  assert.match(MAIN, /button\.addEventListener\('click', \(\) => \{[^}]*music\.start\(\)/, 'the start button is the first touch');
  assert.match(MAIN, /window\.addEventListener\('pointerup', \(\) => \{\s*if \(!stage\.started \|\| showOpen\) return;[^\n]*\s*music\.start\(\);\s*chapterSound\.touch\(\);/, 'any later touch wakes sound the system put to sleep, and a chapter\'s own song; not under a 3D show, whose opening touch would wake the sound just put to sleep');
  assert.match(MAIN, /\nwakeOnTouch\(audio, window, \(\) => !stage\.started && !showOpen && !document\.hidden\);/, 'and so does any touch before it, on the loading star too: the start screen comes up with its music');
  assert.match(MAIN, /onShow: open => \{\s*showOpen = open;\s*if \(open\) audio\?\.suspend\?\.\(\)/, 'a show over the book puts this page\'s sound to sleep');
  assert.match(MAIN, /document\.addEventListener\('visibilitychange', \(\) => \{\s*hold\('hidden', document\.hidden\);[^}]*holdClock\('hidden', document\.hidden\);/, 'a hidden tab holds the sound, questions and the song clock through the ascent');
  assert.match(MAIN, /\nhold\('hidden', document\.hidden\);/, 'also one that opens hidden');
  assert.match(MAIN, /createStoryHold\(\[voice, sfx, chapterSound\], music\)/);
  assert.match(MAIN, /onVideo: open => hold\('video', open\)/);
  assert.match(MAIN, /onSpeaking: music\.narrate/);
  assert.match(MAIN, /world\.sound = \{ context: audio, output, hold: chapterSound\.add, get speaking\(\) \{ return lineSounding; \} \};/, 'a chapter makes its own sound on the page\'s output, held with the rest');
  assert.match(MAIN, /world\.music = music;/, 'and may raise the theme (chapter 4\'s flight)');
});

test('main.js keeps captures and review shots silent and gives the scene its effects', () => {
  assert.match(MAIN, /voice\.muted = true;\s*music\.muted = true;\s*sfx\.muted = true;/, 'the seek replay is silent');
  assert.match(MAIN, /const playing = \(params\.get\('t'\) === null \|\| params\.get\('play'\) === '1'\) && params\.get\('shot'\) === null && Boolean\(chapter\.script\);/, 'a capture (t without play=1) and a review shot are not played');
  assert.match(MAIN, /if \(playing\) \{[^}]*clock\.setPaused\(true\);\s*addEventListener\('pointerdown', \(\) => \{\s*voice\.muted = music\.muted = sfx\.muted = bookAudio\.muted = false;\s*music\.start\(\);\s*clock\.setPaused\(false\);/, 'a review from a time (t with play=1) holds at t and plays on, with sound, from the first touch');
  assert.match(MAIN, /\} else clock\.freeze\(\);/, 'a capture freezes at t');
  assert.match(MAIN, /const audio = playing \? createAudioContext\(\) : null;/, 'a capture or a review shot makes no audio context at all');
  assert.match(MAIN, /createScene\(\{[^}]*\bsfx\b[^}]*\}\)/, 'the scene can play effects');
  assert.match(MAIN, /theme, clock, base: themeUrl/, 'the music reads its file against theme.json\'s own URL');
});

// Chapter 4's flight film: her call in a call shot from her side (engine/scene/voice.js `pan`). The page's panner routes a line's
// <audio> through a stereo panner straight to the speakers (not the output's limiter: a line sounds as loud as before), and lets go.
test('panElement sends an <audio> through a stereo panner to the speakers, and lets go of it', async () => {
  const { panElement } = await import('../engine/audio/output.js');
  const context = createFakeContext({ state: 'running' });
  const element = { src: 'a.mp3' };
  const release = panElement(context, element, 0.5);
  const [source] = context.mediaSources;
  const panner = context.nodes.find(node => node.kind === 'panner');
  assert.ok(source && source.element === element, 'from the element');
  assert.equal(panner.pan.value, 0.5);
  assert.ok(source.reaches(panner) && panner.outputs.includes(context.destination), 'through the panner to the speakers');
  release();
  assert.equal(source.outputs.length + panner.outputs.length, 0, 'let go');
  assert.doesNotThrow(() => release(), 'twice is fine');
  assert.equal(panElement(context, { src: 'b.mp3' }, 7) !== null, true);
  assert.equal(context.nodes.filter(node => node.kind === 'panner').at(-1).pan.value, 1, 'no further than a side');
  assert.equal(panElement(null, element, 0.5), null, 'no audio: nothing');
});

test('a centred call over the waterfall gets 2 dB without panning or altering the next line', async () => {
  const { panElement } = await import('../engine/audio/output.js');
  const context = createFakeContext({ state: 'running' });
  await withAudio(() => {
    const voice = createVoice({ pan: (...args) => panElement(context, ...args) });
    voice.play('falls.mp3', { gain: 10 ** .1 });
    const [source] = context.mediaSources;
    const [trim] = source.outputs;
    assert.ok(Math.abs(20 * Math.log10(trim.gain.value) - 2) < .001);
    assert.ok(trim.outputs.includes(context.destination));
    voice.play('normal.mp3');
    assert.equal(context.mediaSources.length, 1);
    assert.equal(source.outputs.length + trim.outputs.length, 0);
  });
});

test('main.js gives the voice the page\'s panner', () => {
  const main = fs.readFileSync(new URL('../main.js', import.meta.url), 'utf8');
  assert.match(main, /createVoice\(\{ onSpeaking: .*, pan: audio \? \(element, value, gain\) => panElement\(audio, element, value, gain\) : null \}\)/);
});

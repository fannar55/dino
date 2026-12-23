// A line's caption and the child's book (the second playtest's F3: "the caption of a line cut by the book does not come back").
// A line owns its caption: scene.js's sayTask puts it up (ui.caption) and takes it down when the line is over (ui.clearCaption with
// the line's id), on the game's clock. The book the child opens holds that clock and the voice, and the caption is out of sight
// under it; when the book is shut the voice goes on, and so must the caption, for as long as its line still runs.
// main.js is the page itself and cannot be imported here: this runs its own onPause lines, cut out of the file, over the real
// stage UI and the real scene.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createStageUI } from '../engine/scene/ui.js';
import { createScene } from '../engine/scene/scene.js';
import { createEffects } from '../engine/effects.js';
import { createBook } from '../engine/book/book.js';
import { createSave } from '../engine/save.js';
import { DONE } from '../engine/handle.js';
import { FakeDocument, pointerEvent } from './fake-dom.mjs';

const read = name => fs.readFileSync(new URL(`../${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

/** The page's caption box and the little else the stage UI asks for. */
function page() {
  const els = {
    caption: {
      hidden: true,
      querySelector(sel) { return sel === '.caption-speaker' ? this.speaker : this.text; },
      speaker: { textContent: '', style: {} },
      text: { textContent: '', style: {} },
    },
    choices: { hidden: true, replaceChildren() {} },
    fade: { style: { opacity: '0' } },
    tray: { hidden: true, replaceChildren() {} },
    view: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }) },
  };
  const doc = { getElementById: id => els[id] ?? null, addEventListener() {}, removeEventListener() {} };
  const seen = () => (els.caption.hidden ? null : `${els.caption.speaker.textContent}: ${els.caption.text.textContent}`);
  return { doc, seen };
}

function withComputedStyle(run) {
  const before = globalThis.getComputedStyle;
  globalThis.getComputedStyle = () => ({ opacity: '0' });
  try { return run(); } finally { globalThis.getComputedStyle = before; }
}

/** main.js's own answer to the book's hold (createBook's onPause), over this ui, a clock and the sound's hold. */
function bookHold(ui, atHome = false) {
  const main = read('main.js');
  const lines = /\/\/ A book the child opens holds the whole game[^\n]*\n(?:  \/\/[^\n]*\n)*  (onPause: paused => \{\n[\s\S]*?\n  \}),\n\}\);/.exec(main)?.[1];
  assert.ok(lines, 'main.js gives the book its onPause');
  const state = { paused: false, held: [] };
  const clock = { setPaused: paused => { state.paused = paused; } };
  const hold = (who, on) => state.held.push([who, on]);
  const { onPause } = new Function('ui', 'clock', 'hold', 'atHome', `return { ${lines} };`)(ui, clock, hold, atHome);
  return { onPause, state };
}

test('the completed cover gives the book its own background music and takes it back on close', () => {
  const { state, onPause } = bookHold({ coverCaption() {} }, true);
  onPause(true);
  assert.equal(state.paused, true);
  onPause(false);
  assert.equal(state.paused, false);
  assert.deepEqual(state.held, [['book', true], ['home', false], ['book', false], ['home', true]]);
});

/** A scene that says `lines` one after another, on a clock the book can hold (as main.js's frame does: no time while it is held). */
function playing(lines) {
  const { doc, seen } = page();
  const ui = createStageUI(doc);
  const world = { chapter: { lines: {} }, actors: new Map(), effects: createEffects() };
  const voice = { play: () => null, stop() {}, started: () => false, done: () => true };
  const stage = createScene({ world, director: { stop() {}, cut() {}, blend() {} }, ui, voice, cast: { mosi: { name: 'Mosi' }, egill: { name: 'Egill' } } });
  const { onPause, state } = bookHold(ui);
  let over = false;
  stage.start(function* (s) {
    for (const [who, text, options] of lines) yield s.say(who, text, options);
    over = true;
  });
  stage.begin();
  const run = seconds => { for (let i = 0; i < Math.round(seconds * 20); i++) stage.update(state.paused ? 0 : 0.05); };
  return { ui, stage, seen, run, state, onPause, openBook: () => onPause(true), shutBook: () => onPause(false), get over() { return over; } };
}

/** The real book (engine/book/book.js) on a page of its own, holding `game` through main.js's onPause. */
function bookOver(game) {
  const doc = new FakeDocument(['book']);
  const book = createBook(doc, { save: createSave(null), audio: { sfx: () => true, stop() {}, narrate: () => DONE }, onPause: game.onPause });
  const root = doc.getElementById('book');
  const shut = () => {
    const x = root.findAll(e => e.classList.contains('book-close'))[0];
    x.dispatchEvent(pointerEvent('pointerdown', { x: 10, y: 10 }));
    x.dispatchEvent(pointerEvent('pointerup', { x: 10, y: 10 }));
  };
  const touchInside = () => root.dispatchEvent(pointerEvent('pointerdown', { x: 400, y: 300 }));
  return { book, shut, touchInside };
}

// "Stærri en þú?" has three words: 0.6 + 3 × 0.42 = 1.86 s with no recording, and 0.5 s of hold after it (scene.js).
const LINE = ['egill', 'Stærri en þú?'];
const LINE_SECONDS = 1.86 + 0.5;

test('a caption the book cut comes back when the book is shut, and goes when its line is over', () => withComputedStyle(() => {
  const game = playing([LINE]);
  game.run(0.5);
  assert.equal(game.seen(), 'Egill: Stærri en þú?', 'the line shows its caption');
  game.openBook();
  assert.equal(game.state.paused, true, 'the book holds the clock');
  assert.deepEqual(game.state.held, [['book', true]], 'and the sound');
  assert.equal(game.seen(), null, 'no caption under the child\'s book');
  game.run(5); // the child reads in the book: no game time passes
  assert.equal(game.seen(), null);
  assert.equal(game.over, false, 'the line waits');
  game.shutBook();
  assert.equal(game.state.paused, false);
  assert.equal(game.seen(), 'Egill: Stærri en þú?', 'the rest of the line is said under its caption');
  game.run(LINE_SECONDS - 0.5 - 0.2);
  assert.equal(game.seen(), 'Egill: Stærri en þú?', 'for as long as the line still runs');
  game.run(0.4);
  assert.equal(game.over, true);
  assert.equal(game.seen(), null, 'and it goes when it would have gone');
}));

test('a caption never comes back for a line that is over', () => withComputedStyle(() => {
  const game = playing([LINE]);
  game.run(LINE_SECONDS + 0.2);
  assert.equal(game.over, true);
  assert.equal(game.seen(), null);
  game.openBook();
  game.shutBook();
  assert.equal(game.seen(), null, 'nothing was showing when the book opened: nothing shows when it is shut');
  game.run(3);
  assert.equal(game.seen(), null);
}));

test('the book opened and shut again and again in one line: the caption each time, and never for good', () => withComputedStyle(() => {
  const game = playing([LINE, ['mosi', 'Já!']]);
  for (let i = 0; i < 4; i++) {
    game.run(0.3);
    game.openBook();
    assert.equal(game.seen(), null);
    game.run(1);
    game.shutBook();
    assert.equal(game.seen(), 'Egill: Stærri en þú?', `back after book ${i + 1}`);
  }
  game.run(LINE_SECONDS - 1.2 + 0.3); // into Mosi's line
  assert.equal(game.seen(), 'Mosi: Já!', 'the next line shows its own');
  game.openBook();
  game.shutBook();
  assert.equal(game.seen(), 'Mosi: Já!');
  game.run(3);
  assert.equal(game.over, true);
  assert.equal(game.seen(), null, 'nothing stays up after the last line');
}));

test('the book a script opens holds nothing and the caption stands over it; once the child taps inside it is the child\'s', () => withComputedStyle(() => {
  const game = playing([LINE]);
  const { book, shut, touchInside } = bookOver(game);
  game.run(0.5);
  book.open('dinosaurs', 'script'); // s.journal.open: the scene's last line plays on over the book
  assert.equal(game.state.paused, false, 'the script\'s book holds nothing');
  assert.equal(game.seen(), 'Egill: Stærri en þú?', 'and the caption stands, as before');
  game.run(0.3);
  assert.equal(game.seen(), 'Egill: Stærri en þú?');
  touchInside();
  assert.equal(game.state.paused, true, 'the child\'s now: the game is held');
  assert.equal(game.seen(), null, 'and the caption is out of sight');
  shut();
  assert.equal(book.isOpen, false);
  assert.equal(game.state.paused, false);
  assert.equal(game.seen(), 'Egill: Stærri en þú?', 'back for the rest of the line');
  game.run(LINE_SECONDS);
  assert.equal(game.seen(), null, 'and gone with it');

  // a script's book shut by the child without a tap inside: nothing was held, the caption never left
  const other = playing([LINE]);
  const second = bookOver(other);
  other.run(0.5);
  second.book.open('dinosaurs', 'script');
  second.shut();
  assert.equal(other.state.paused, false);
  assert.deepEqual(other.state.held, [], 'the hold was never asked for');
  assert.equal(other.seen(), 'Egill: Stærri en þú?');
}));

test('the book the child opens with its button, the real book: caption out of sight, and back with the X', () => withComputedStyle(() => {
  const game = playing([LINE]);
  const { book, shut } = bookOver(game);
  game.run(0.5);
  book.open('animals', 'child');
  assert.equal(game.state.paused, true);
  assert.equal(game.seen(), null);
  shut();
  assert.equal(game.state.paused, false);
  assert.equal(game.seen(), 'Egill: Stærri en þú?');
  game.run(LINE_SECONDS);
  assert.equal(game.seen(), null);
}));

test('the stage UI: a caption put out of sight is the same caption when it is back, and a cleared one stays away', () => withComputedStyle(() => {
  const { doc, seen } = page();
  const ui = createStageUI(doc);
  const first = ui.caption('Mosi', 'Góðan daginn!');
  ui.coverCaption(true);
  assert.equal(seen(), null);
  ui.coverCaption(false);
  assert.equal(seen(), 'Mosi: Góðan daginn!');
  ui.pageCaption(first, 'Komdu með mér!', false);
  assert.equal(seen(), 'Mosi: Komdu með mér!');
  ui.coverCaption(true);
  ui.pageCaption(first, 'Hingað!', true);
  assert.equal(seen(), null);
  ui.coverCaption(false);
  assert.equal(seen(), 'Mosi: Hingað!');

  // its line ends while it is out of sight (a scene stopped under the book): it does not come back
  ui.coverCaption(true);
  ui.clearCaption(first);
  ui.coverCaption(false);
  assert.equal(seen(), null);

  // a line that begins while the caption is out of sight shows when it may, and an older line's end does not take it
  ui.coverCaption(true);
  const second = ui.caption('Egill', 'Vá!');
  assert.equal(seen(), null, 'out of sight while covered');
  ui.clearCaption(first);
  ui.coverCaption(false);
  assert.equal(seen(), 'Egill: Vá!');
  ui.clearCaption(second);
  assert.equal(seen(), null);

  // the whole stage cleared under the cover (scene.js stop → ui.reset): nothing comes back
  ui.caption('Mosi', 'Bless!');
  ui.coverCaption(true);
  ui.reset();
  ui.coverCaption(false);
  assert.equal(seen(), null);

  // uncovering twice, or with nothing covered, shows nothing that was not showing
  ui.coverCaption(false);
  assert.equal(seen(), null);
}));

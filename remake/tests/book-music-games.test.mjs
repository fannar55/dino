import test from 'node:test';
import assert from 'node:assert/strict';
import { studioControls } from '../chapters/stjornusmidja.js';
import { pitchOf } from '../chapters/hatid-pitches.js';
import { FakeDocument, pointerEvent } from './fake-dom.mjs';

const tap = el => el.dispatchEvent(new Event('click'));

function drawing(initial = [], framed = true) {
  const doc = new FakeDocument(), heard = [], saves = [];
  const page = { location: { search: framed ? '?syning=1' : '' } };
  const events = new EventTarget();
  page.addEventListener = events.addEventListener.bind(events);
  page.removeEventListener = events.removeEventListener.bind(events);
  page.parent = framed ? {} : page;
  doc.defaultView = page;
  const create = doc.createElement.bind(doc);
  doc.createElement = tag => {
    const el = create(tag);
    if (tag === 'canvas') el.getContext = () => new Proxy({}, { get: () => () => {} });
    return el;
  };
  const s = {
    time: 0,
    journal: { constellation: structuredClone(initial), setConstellation: points => saves.push(structuredClone(points)) },
    sfx: (...args) => heard.push(args),
  };
  const ui = studioControls({ s }, doc);
  const sky = doc.body.querySelector('.fest-sky');
  sky.rect = { left: 10, top: 20, width: 800, height: 400 };
  const [undo, play, clear] = doc.body.querySelectorAll('.fest-tools button');
  return {
    doc, ui, heard, saves, sky, undo, play, clear,
    resize(w, h) {
      sky.clientWidth = w;
      sky.clientHeight = h;
      events.dispatchEvent(new Event('resize'));
    },
    time(t) { s.time = t; ui.frame(); },
    place(x, y) { sky.dispatchEvent(pointerEvent('pointerdown', { x: 10 + 800 * x, y: 20 + 400 * y })); },
  };
}

test('the festival opens directly on the drawing with just one way out through the book', () => {
  const { doc, ui, sky, play, undo, clear } = drawing();
  assert.ok(sky && !sky.hidden);
  for (const selector of ['.fest-tabs', '.fest-back', '.fest-band', '.fest-lamps', '.fest-photo', '.fest-download']) {
    assert.equal(doc.body.querySelector(selector), null, selector);
  }
  assert.equal(doc.body.querySelectorAll('button').length, 3);
  assert.ok(undo.disabled && play.disabled && clear.disabled);
  ui.dispose();
  assert.equal(doc.body.children.length, 0);
  const standalone = drawing([], false);
  assert.ok(standalone.doc.body.querySelector('.fest-back'));
  standalone.ui.dispose();
});

test('changing orientation preserves the stars, their pitches and the canvas pixel budget', () => {
  const points = [[.2, .75], [.5, .2]];
  const { resize, ui, sky, time, play, heard, saves } = drawing(points);
  tap(play);
  time(0);
  for (const [w, h] of [[350, 280], [860, 310], [990, 395]]) {
    resize(w, h);
    assert.ok(Math.abs(sky.width / sky.height - w / h) < .01);
    assert.ok(sky.width * sky.height < 488000);
  }
  time(.5);
  assert.deepEqual(heard.map(([, options]) => options.frequency), points.map(pitchOf));
  assert.equal(saves.length, 0);
  ui.dispose();
  const width = sky.width;
  resize(300, 240);
  assert.equal(sky.width, width);
});

test('each saved star rings once in drawing order with no second performance', () => {
  const points = [[.2,.8], [.5,.2], [.91,.5]];
  const { play, heard, time, ui, saves } = drawing(points);
  assert.equal(play.disabled, false);
  tap(play);
  time(0); time(0); time(.44); time(.87); time(1.30); time(4); time(40);
  assert.deepEqual(heard.map(([name]) => name), ['starBell','starBell','starBell']);
  assert.deepEqual(heard.map(([, options]) => options.frequency), points.map(pitchOf));
  assert.match(play.textContent, /Spila/);
  assert.equal(saves.length, 0);
  tap(play);
  time(40.01);
  tap(play);
  time(41);
  assert.equal(heard.length, 4);
  tap(play);
  ui.dispose();
  time(41.2);
  assert.equal(heard.length, 4);
});

test('stars persist on every edit, including undo after clearing, and never exceed sixteen', () => {
  const { play, undo, clear, heard, place, saves, time, doc } = drawing();
  place(.5, .25);
  place(.25, .75);
  const pair = [[.5, .25], [.25, .75]];
  assert.deepEqual(saves.at(-1), pair);
  assert.ok(!undo.disabled && !play.disabled && !clear.disabled);
  assert.doesNotMatch(doc.body.querySelector('.fest-hint').textContent, /hátíðarmynd/i);
  tap(play);
  time(0);
  tap(clear);
  time(.55);
  assert.equal(heard.length, 3);
  assert.deepEqual(saves.at(-1), []);
  assert.ok(play.disabled && !undo.disabled);
  tap(undo);
  assert.deepEqual(saves.at(-1), pair);
  tap(undo);
  assert.deepEqual(saves.at(-1), pair.slice(0, 1));
  for (let i = 0; i < 17; i++) place(.3, .4);
  assert.equal(saves.at(-1).length, 16);
  assert.equal(saves.length, 20);
  assert.match(doc.body.querySelector('.fest-hint').textContent, /full/);
});

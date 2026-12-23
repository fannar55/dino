// A child who taps Byrja before the rest of the start place has been drawn (main.js: warmTheRest) waits for it, but never for long: the
// title stands and twinkles meanwhile, and then neither its flight nor the story's first scene holds still while a shader is built.
// main.js is the page itself and cannot be imported here: these tests run its own lines, cut out of the file, over fakes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const main = fs.readFileSync(new URL('../main.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const settled = () => new Promise(resolve => setImmediate(resolve)); // every promise that can has gone on

/** What Byrja's tap does, with `rest` still being drawn (null: nothing to wait for). `log`: the card as it plays, the story as it begins. */
function tapRig({ rest = null, card = true, startsItself = false } = {}) {
  const from = main.indexOf("button.addEventListener('click', () => {\n      button.hidden = true;");
  const to = main.indexOf('    getReady().catch(', from);
  assert.ok(from > 0 && to > from, "main.js has Byrja's tap before the warm-up it waits for");
  const wait = Number(main.match(/^const REST_WAIT = (\d+);/m)?.[1]);
  const log = [];
  const page = {
    REST_WAIT: wait, restDrawn: rest, chapter: { startsItself },
    button: { hidden: false, addEventListener(type, tap) { page.tap = tap; } },
    card: card ? { ready: Promise.resolve(), play({ finish }) { log.push('card'); page.landed = finish; return {}; }, dispose() {} } : null,
    cover: null, opening: null, prologue: false, introduction: null, villaOpen: false,
    ui: { setFade() {} }, voice: {}, music: { start() {} }, forrit: { started() {} }, hold() {}, holdClock() {},
    soundAwake: async () => true, audio: null, output: null, world: {}, save: {}, rememberOpening() {},
    stage: { begin() { log.push('story'); } },
  };
  new Function('page', `with (page) { ${main.slice(from, to)} }`)(page);
  return { log, page, wait };
}
/** A rest that is drawn when the test says so. */
function drawing() {
  let done;
  const rest = new Promise(resolve => { done = resolve; });
  return { rest, done };
}

test('a tap before the rest is drawn: the title stands until it is, then flies, and the story follows', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { rest, done } = drawing();
  const { log, page } = tapRig({ rest });
  page.tap();
  await settled();
  assert.deepEqual(log, [], 'the title stands');
  assert.equal(page.button.hidden, true, 'the tap is taken at once');
  done();
  await settled();
  assert.deepEqual(log, ['card']);
  page.landed();
  assert.deepEqual(log, ['card', 'story']);
});

test('it waits for four seconds at most, on a slow tablet too', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { log, page, wait } = tapRig({ rest: drawing().rest });
  assert.ok(wait >= 2000 && wait <= 4000);
  page.tap();
  t.mock.timers.tick(wait - 1);
  await settled();
  assert.deepEqual(log, []);
  t.mock.timers.tick(1);
  await settled();
  assert.deepEqual(log, ['card']);
});

test('nothing to wait for: the card plays at once when the rest is drawn, and in a chapter that has none', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const rest of [Promise.resolve(), null]) {
    const { log, page } = tapRig({ rest });
    page.tap();
    await settled();
    assert.deepEqual(log, ['card']);
  }
});

test('with no card the story waits in the same way, behind the black; a show that starts itself never waits', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { rest, done } = drawing();
  const story = tapRig({ rest, card: false }), show = tapRig({ rest, card: false, startsItself: true });
  story.page.tap();
  show.page.tap();
  await settled();
  assert.deepEqual([story.log, show.log], [[], ['story']]);
  done();
  await settled();
  assert.deepEqual(story.log, ['story']);
});

test('handed over from the chapter before, with no tap here: the rest begins before the title is told to fly, so the title waits for it too', async () => {
  const from = main.indexOf('if (handoff && leaf'), to = main.indexOf('ownStart.then(own => {', from);
  assert.ok(from > 0 && to > from, "main.js has the hand-over before the start button's own way");
  const order = [];
  const page = {
    handoff: true, leaf: {}, soundAwake: async () => true, audio: null, document: { hidden: false }, villaOpen: false, book: { isOpen: false }, startReady: false,
    button: { click() { order.push('the title'); } }, async prepareLater() { order.push('the rest'); }, console,
  };
  await new Function('page', `with (page) { return (async () => { ${main.slice(from, to)} })(); }`)(page);
  assert.deepEqual(order, ['the rest', 'the title']);
  assert.equal(page.startReady, true);
});

test('the wait is known as soon as the rest begins, and the frames it takes from the card do not lower the sharpness', () => {
  const later = main.slice(main.indexOf('async function prepareLater()'), main.indexOf('function update(dt)'));
  assert.match(later, /if \(chapter\.things\) warmed\.push\(\{ label: 'rest', \.\.\.await \(restDrawn = warmTheRest\(\)\) \}\);/);
  assert.ok(later.indexOf('restDrawn = ') < later.indexOf('for (const name of locations'), 'before anything that takes a frame');
  const loop = main.slice(main.indexOf('renderer.setAnimationLoop('));
  assert.match(loop, /if \(opening\) \{[\s\S]*?adapt\(real, villaOpen \|\| document\.hidden \|\| slicedInFrame\);\s*slicedInFrame = false;\s*return;/);
});

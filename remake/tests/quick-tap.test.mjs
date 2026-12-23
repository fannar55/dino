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

/** What is done once the button shows (prepareLater), for a chapter that makes something later: `log` says what, in turn. */
function laterRig({ things = true, make = async () => {}, tapped = false, film = null } = {}) {
  const from = main.indexOf('/** What the chapter makes later'), to = main.indexOf('function update(dt)');
  assert.ok(from > 0 && to > from);
  const log = [];
  const page = {
    restDrawn: null, world: {}, stage: { started: tapped }, ui: { fadeLevel: 0 }, slicing: {},
    console: { info() {}, warn() { log.push('said'); } },
    chapter: {
      ...(things ? { things() {} } : {}), prepare: ['dalur'],
      later: { fetch() { log.push('fetched'); }, async make() { log.push('made'); await make(); } },
    },
    cover: film && { film }, hals: { isOpen: false }, drawNow() { log.push('the cover'); },
    warmDrawing() {}, describeWarm: () => '',
    warmTheRest: async () => { log.push('the rest'); return {}; },
    warmChapterInParts: async () => { log.push('drawn'); return {}; },
    warmPrepared: async () => ({}), shadersAhead: async () => { log.push('shaders'); return 0; },
    locations: { prepare: async name => { log.push(name); return {}; }, isAlive: () => true },
  };
  new Function('page', `with (page) { ${main.slice(from, to)}; page.prepareLater = prepareLater; }`)(page);
  return { log, page };
}

test('what the chapter makes later may stand in the first view (chapter 3: Slóeðla far off), so the tap waits for that too, and the places come after', async () => {
  const { rest: made, done } = drawing();
  const { log, page } = laterRig({ make: () => made });
  const all = page.prepareLater();
  assert.ok(page.restDrawn, 'the wait is known at once, before anything that takes a frame');
  let waits = true;
  page.restDrawn.then(() => { waits = false; });
  await settled();
  assert.deepEqual([log, waits], [['fetched', 'the rest', 'made'], true]);
  done();
  await all;
  assert.deepEqual([log, waits], [['fetched', 'the rest', 'made', 'drawn', 'dalur'], false]);
});

test('what cannot be made ahead is said once, and holds neither the tap nor the places', async () => {
  const { log, page } = laterRig({ make: async () => { throw new Error('no file'); } });
  await page.prepareLater();
  await page.restDrawn;
  assert.deepEqual(log, ['fetched', 'the rest', 'made', 'said', 'dalur']);
});

test('once the story plays, the chapter makes what comes later itself, and a place built then has its shaders asked for; a chapter with no things has no wait', async () => {
  const { log, page } = laterRig({ things: false, tapped: true });
  await page.prepareLater();
  assert.equal(page.restDrawn, null);
  assert.deepEqual(log, ['fetched', 'dalur', 'shaders']);
});

test('the opening film is made ready after the first place and before the later ones; the tap does not wait for it, for it begins with its globe', async () => {
  const { rest: ready, done } = drawing();
  let given;
  const film = { ready(options) { given = options; log.push('the film'); return ready; } };
  const { log, page } = laterRig({ film });
  const all = page.prepareLater();
  await page.restDrawn;
  await settled();
  assert.deepEqual(log, ['fetched', 'the rest', 'made', 'drawn', 'the film']);
  assert.equal(given.waiting(), true);
  given.over();
  assert.equal(log.pop(), 'the cover', 'what it draws the cover goes over');
  page.hals.isOpen = true;
  assert.equal(given.waiting(), false, 'not over the board of a game');
  page.hals.isOpen = false;
  page.cover = { film: null }; // the door is open: the film shows itself
  assert.equal(given.waiting(), false);
  done();
  await all;
  assert.equal(log.at(-1), 'dalur');
});

test('a film that cannot be made ready is said once, and the places come after it', async () => {
  const { log, page } = laterRig({ film: { ready: async () => { throw new Error('no picture'); } } });
  await page.prepareLater();
  assert.deepEqual(log, ['fetched', 'the rest', 'made', 'drawn', 'said', 'dalur']);
});

/** The black before the start button: the loop's own draw (render) and getReady, over fakes. `asked()`: the start place's shaders are built. */
function blackRig({ startReady = false, warmUp = () => ({ shots: [], objects: [], dispose() {} }) } = {}) {
  const cut = (from, to) => { const i = main.indexOf(from), j = main.indexOf(to, i); assert.ok(i > 0 && j > i, from); return main.slice(i, j); };
  const log = [], { rest: built, done: asked } = drawing();
  const page = {
    startReady, shadersAsked: false, drew: true, canvasCleared: false, sceneCovered: () => false, vignette: null, softFocus: null, hals: { isOpen: false },
    drawNow() { log.push('frame'); }, chapter: { warmUp }, world: { loading: null }, scene: {}, locations: null, slicing: {}, ui: { tray: {} },
    characterLodsReady: async () => {}, nextFrames: async () => {}, settled: async () => {}, describeWarm: () => '', console: { info() {} },
    shadersAhead: async () => { log.push('asked for'); await built; return 3; }, warmViews: () => { log.push('drawn ahead'); return { programs: 0 }; },
  };
  new Function('page', `with (page) { ${cut('async function getReady() {', 'const describeWarm')}; ${cut('function render() {', 'const stats = installStats(')}; page.render = render; page.getReady = getReady; }`)(page);
  return { log, page, asked };
}

test('behind the black before the button nothing is drawn until its shaders have been built side by side: drawn first, each would hold the page still in turn', async () => {
  const { log, page, asked } = blackRig();
  page.render();
  const ready = page.getReady();
  await settled();
  page.render();
  assert.deepEqual(log, ['asked for'], 'not a frame yet');
  assert.equal(page.drew, false, 'and the frame says so (the sharpness is not measured by it)');
  asked();
  await ready;
  page.render();
  assert.deepEqual(log, ['asked for', 'drawn ahead', 'frame', 'frame'], 'then all of it, and the loop goes on drawing');
});

test('a capture, which has no start button, draws from its first frame, and so does the game when the start could not be made ready', async () => {
  const capture = blackRig({ startReady: true });
  capture.page.render();
  assert.deepEqual(capture.log, ['frame']);
  const broken = blackRig({ warmUp: () => { throw new Error('no such shot'); } });
  await assert.rejects(broken.page.getReady(), /no such shot/);
  broken.page.startReady = true; // as main.js does then
  broken.page.render();
  assert.deepEqual(broken.log, ['frame']);
});

test('the frames the wait takes from the card do not lower the sharpness', () => {
  const loop = main.slice(main.indexOf('renderer.setAnimationLoop('));
  assert.match(loop, /if \(opening\) \{[\s\S]*?adapt\(real, villaOpen \|\| document\.hidden \|\| slicedInFrame\);\s*slicedInFrame = false;\s*return;/);
});

test('models that come while the scene stands in view are shown once their shaders are built, a few meshes of them drawn a frame', async () => {
  const cut = (from, to) => { const a = main.indexOf(from), b = main.indexOf(to, a); assert.ok(a > 0 && b > a, from); return main.slice(a, b); };
  const log = [], { rest: shaders, done } = drawing(), friends = { name: 'friends', visible: true };
  const page = {
    world: {}, ui: { fadeLevel: 0 }, stage: { started: true }, hals: { isOpen: false }, canvasFree: async () => {}, nextFrames: async () => { log.push('frame'); },
    shadersAhead: roots => { log.push(`shaders of ${roots.map(o => o.name)}`); return shaders.then(() => 2); },
    warmParts: () => [['a'], ['b', 'c']], warmPart: (views, meshes) => { log.push(`draws ${meshes}`); return { draws: 1, programs: 0, ms: 5 }; }, drawNow: () => log.push('the view'),
  };
  new Function('page', `with (page) { ${cut('async function warmInParts(', '/** The chapter\'s warm-up for `place`')}\n${cut('world.warmObjectsInParts = ', '\n};\n')}\n}; }`)(page);
  const warmed = page.world.warmObjectsInParts([friends]);
  await settled();
  assert.deepEqual([log, friends.visible], [['shaders of friends'], false], 'the scene goes on without them meanwhile');
  done();
  await warmed;
  assert.deepEqual(log.slice(1), ['draws a', 'the view', 'frame', 'draws b,c', 'the view', 'frame']);
  assert.equal(friends.visible, true);
  assert.equal(page.world.warmUps.length, 1);
});

test('chapter 3: the far friends are put out in the Fen when they have been drawn once, for they show themselves in the next frame', async () => {
  const chapter3 = fs.readFileSync(new URL('../chapters/kafli3.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  const from = chapter3.indexOf('function arriveInTheFen('), lines = chapter3.slice(from, chapter3.indexOf('\n}\n', from) + 2);
  const arrive = async (isReady, seeking = false) => {
    const log = [], far = { isReady, group: {}, show: on => log.push(`show ${on}`), load: async () => { log.push('made'); far.isReady = true; } };
    const world = { warmObjectsInParts: async ([group]) => { assert.equal(group, far.group); log.push('warming'); await settled(); log.push('warmed'); } };
    const holding = new Function('fenAnimals', 'berryBushes', 'createBasket', `${lines}; return arriveInTheFen;`)(() => {}, () => {}, () => {})({ sfx() {}, seeking }, { world, farFriends: far });
    log.push(holding ? 'held' : 'on');
    await holding;
    return log;
  };
  assert.deepEqual(await arrive(false), ['made', 'held', 'warming', 'warmed', 'show true']);
  assert.deepEqual(await arrive(true), ['show true', 'on'], 'made behind the start button: at once');
  assert.deepEqual(await arrive(false, true), ['show true', 'on'], 'a capture holds nothing');
});

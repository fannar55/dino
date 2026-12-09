// The small gold loading star (#loading, style.css .loading): when it breathes and when it must not.
//   - from the page's first paint, through the whole load (index.html un-hides it itself: main.js runs only once every module it
//     imports has come), but never in a review picture (shot=, t=), and gone as a scene that starts with no button begins;
//   - under a black the scene holds while it waits for something, but not under the black a chapter's script leaves as it ends
//     (the festival's ride back ends in black and the book opens over it): nothing more comes, so that black is no wait.
// main.js is the page itself and cannot be imported here: these tests run its own lines, cut out of the file, over fakes.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = name => fs.readFileSync(new URL(`../${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

/** A stand-in for #loading: `hidden` and a class list. */
function fakeStar() {
  const classes = new Set();
  return {
    hidden: true,
    classList: { add: name => classes.add(name), remove: name => classes.delete(name), contains: name => classes.has(name) },
    get showing() { return !this.hidden && !classes.has('done'); },
  };
}

/** main.js's own starInTheBlack, over a fake scene: `frame(ms)` is one frame of the page at that time. */
function starRig() {
  const main = read('main.js');
  const from = main.indexOf('const STAR_AFTER');
  const to = main.indexOf('let last = performance.now();');
  assert.ok(from > 0 && to > from, 'main.js has the star of the black before its frame loop');
  const star = fakeStar();
  const timers = [];
  const rig = {
    star,
    stage: { started: true },
    ui: { fadeLevel: 0 },
    scriptTask: { done: false, failed: false, cancelled: false },
    endCard: null,
    /** Run what the page has set to happen later (the star's hiding, once it has faded). */
    later() { for (const run of timers.splice(0)) run(); },
  };
  const document = { getElementById: id => (id === 'loading' ? star : null), querySelector: () => rig.endCard };
  const make = new Function('stage', 'ui', 'document', 'scriptTask', 'setTimeout', `${main.slice(from, to)}\nreturn starInTheBlack;`);
  rig.frame = make(rig.stage, rig.ui, document, rig.scriptTask, run => { timers.push(run); return timers.length; });
  return rig;
}

test('a black the scene holds while it waits shows the star after a second, and the star goes with the black', () => {
  const rig = starRig();
  rig.frame(0);
  rig.ui.fadeLevel = 1;
  rig.frame(100);
  rig.frame(1000);
  assert.equal(rig.star.showing, false, 'not in the first second of a black');
  rig.frame(1100);
  assert.equal(rig.star.showing, true, 'a wait under the black: the star');
  rig.ui.fadeLevel = 0.5;
  rig.frame(5000);
  assert.equal(rig.star.showing, false, 'let go as the black lifts');
  rig.later();
  assert.equal(rig.star.hidden, true);
});

test('the black a chapter\'s script leaves as it ends is no wait: no star behind the book after the festival\'s ride back', () => {
  // as the festival ends (chapters/hatid.js): the ride leaves the screen black, the book opens, a second later the script is over
  const rig = starRig();
  rig.frame(0);
  rig.ui.fadeLevel = 1;
  rig.frame(100);
  rig.frame(900);
  rig.scriptTask.done = true;
  for (let ms = 1000; ms <= 30000; ms += 100) {
    rig.frame(ms);
    assert.equal(rig.star.showing, false, `no star ${ms} ms into the black after the end`);
  }
  assert.equal(rig.star.hidden, true, 'never shown');
});

test('a star that came just before the script ended (a long frame held the game\'s clock) goes as it ends, and stays away', () => {
  const rig = starRig();
  rig.ui.fadeLevel = 1;
  rig.frame(0);
  rig.frame(1200);
  assert.equal(rig.star.showing, true, 'the script still runs: a wait');
  rig.scriptTask.done = true;
  rig.frame(1300);
  assert.equal(rig.star.showing, false, 'the script is over: let go');
  rig.later();
  assert.equal(rig.star.hidden, true, 'and put away once it has faded');
  for (let ms = 1400; ms <= 30000; ms += 100) rig.frame(ms);
  rig.later();
  assert.equal(rig.star.hidden, true, 'the black stays, the star does not come back');
});

test('a 3D show\'s end card still stands on a black with no star', () => {
  const rig = starRig();
  rig.endCard = {};
  rig.ui.fadeLevel = 1;
  for (let ms = 0; ms <= 5000; ms += 100) rig.frame(ms);
  assert.equal(rig.star.hidden, true);
});

// ---- from the first paint of the page -----------------------------------------------------------------------------------------

/** index.html's own small script after #loading, run over an address: is the star showing once the page has been read? */
function firstPaint(search) {
  const html = read('index.html');
  const found = /<div id="loading"[^>]*><\/div>\s*<script>([\s\S]*?)<\/script>/.exec(html);
  assert.ok(found, 'index.html has a script of its own right after #loading');
  const star = fakeStar();
  new Function('document', 'location', found[1])({ getElementById: id => (id === 'loading' ? star : null) }, { search });
  return !star.hidden;
}

test('the star breathes from the page\'s first paint: index.html shows it itself, before main.js and all it imports have come', () => {
  const html = read('index.html');
  const element = /<div id="loading"[^>]*><\/div>/.exec(html);
  assert.match(element[0], /\bhidden\b/, 'put away in the markup: a review picture never shows it');
  const script = html.indexOf('<script>', element.index);
  assert.ok(script > 0 && script < html.indexOf('<script type="module"'), 'the script runs as the page is read, before the game\'s module is asked for');
  assert.equal(html.slice(element.index + element[0].length, script).trim(), '', 'right after the star');
  for (const search of ['', '?chapter=kafli1&quality=tablet', '?chapter=hatid', '?chapter=kafli1&play=1', '?syning=1&chapter=fidrildi3d', '?nyr=1', '?shot=']) {
    assert.equal(firstPaint(search), true, `"${search}": the star from the first paint`);
  }
});

test('a review picture (shot=, t=) never has the star: tools take their pictures of those pages', () => {
  for (const search of ['?shot=hero', '?chapter=kafli1&shot=hero&t=2', '?chapter=kafli1&t=3', '?chapter=kafli1&t=3&play=1', '?chapter=kafli1&t=', '?t=abc']) {
    assert.equal(firstPaint(search), false, `"${search}": no star`);
  }
});

/** main.js's own line that puts the star away for every page but the start screen's, asked for one page. */
function putAway({ shot = null, t = null, play = null, script = true }) {
  const main = read('main.js');
  const line = /^if \((.+)\) loading\.hidden = true;/m.exec(main);
  assert.ok(line, 'main.js puts the star away in one line');
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries({ shot, t, play })) if (value !== null) params.set(name, value);
  const seekTo = t !== null ? Math.min(1800, Math.max(0, Number(t) || 0)) : null; // as main.js reads it
  return new Function('shotName', 'chapter', 'seekTo', 'params', `return Boolean(${line[1]});`)(params.get('shot'), script ? { script() {} } : {}, seekTo, params);
}

test('main.js puts the star away before a review picture, a seek or a scene with no start button; only the start screen keeps it', () => {
  const main = read('main.js');
  const line = /^if \((.+)\) loading\.hidden = true;/m.exec(main);
  assert.ok(line, 'main.js puts the star away in one line');
  // before the page plays or holds anything, and so before the frame loop can say the page is ready (window.__demoReady)
  assert.ok(line.index < main.indexOf('if (shotName || !chapter.script) {'), 'before the review shot is held or the scene started');
  assert.ok(line.index < main.indexOf('renderer.setAnimationLoop('), 'before the first frame');
  assert.ok(main.lastIndexOf("const loading = document.getElementById('loading');", line.index) > 0, 'the star it names is #loading');
  assert.equal(putAway({}), false, 'the start screen: the star stays until Byrja shows');
  assert.equal(putAway({ shot: 'hero' }), true, 'a review shot');
  assert.equal(putAway({ shot: 'hero', t: '2' }), true);
  assert.equal(putAway({ t: '3' }), true, 'a frozen second');
  assert.equal(putAway({ t: '0' }), true, 'second 0 is a frozen second too');
  assert.equal(putAway({ t: '3', play: '1' }), true, 'a second held until a tap');
  assert.equal(putAway({ play: '1' }), true, 'the scene begins at once: the star goes as it does');
  assert.equal(putAway({ script: false }), true, 'a chapter with no script is held as a picture');
  // the start screen still lets it go with the black, as the button shows (tests/warm-up.test.mjs holds the rest of that)
  const start = main.slice(main.indexOf('// Wait for a tap'), main.indexOf("if (params.get('orbit') === '1')"));
  assert.match(start, /loading\.classList\.add\('done'\);[\s\S]*ui\.setFade\(0\.35\);/);
});

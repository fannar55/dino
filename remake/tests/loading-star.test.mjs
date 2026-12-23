// The small gold loading star (#loading, style.css .loading): when it breathes and when it must not.
//   - from the page's first paint, through the whole load (index.html un-hides it itself: main.js runs only once every module it
//     imports has come), but never in a review picture (shot=, t=), and gone as a scene that starts with no button begins;
//   - under a black the scene holds while it waits for something, but not under the black the story's end leaves (the festival's
//     ride back ends in black and the book opens over it; the chapter says so, world.storyOver): nothing more comes, so that black
//     is no wait.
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
    world: {},
    endCard: null,
    /** Run what the page has set to happen later (the star's hiding, once it has faded). */
    later() { for (const run of timers.splice(0)) run(); },
  };
  const document = { getElementById: id => (id === 'loading' ? star : null), querySelector: () => rig.endCard };
  const make = new Function('stage', 'ui', 'document', 'world', 'setTimeout', `${main.slice(from, to)}\nreturn starInTheBlack;`);
  rig.frame = make(rig.stage, rig.ui, document, rig.world, run => { timers.push(run); return timers.length; });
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

test('the black the story\'s end leaves is no wait: no star behind the book after the festival\'s ride back', () => {
  // as the festival ends (chapters/hatid.js): the ride leaves the screen black and the chapter says the story is over, in that frame
  const rig = starRig();
  rig.frame(0);
  rig.ui.fadeLevel = 1;
  rig.world.storyOver = true;
  for (let ms = 100; ms <= 30000; ms += 100) {
    rig.frame(ms);
    assert.equal(rig.star.showing, false, `no star ${ms} ms into the black after the end`);
  }
  assert.equal(rig.star.hidden, true, 'never shown');
});

test('a star already showing as the story ends is let go, and stays away on the black that stays', () => {
  const rig = starRig();
  rig.ui.fadeLevel = 1;
  rig.frame(0);
  rig.frame(1200);
  assert.equal(rig.star.showing, true, 'the story still runs: a wait');
  rig.world.storyOver = true;
  rig.frame(1300);
  assert.equal(rig.star.showing, false, 'the story is over: let go');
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

test('the festival says its story is over as the ride back leaves the screen black, before the book opens; nothing else says so', () => {
  const hatid = read('chapters/hatid.js');
  // in the festival's own script, in the frame the ride returns (the screen has just gone black): before the book opens and the
  // second the script still waits, in which the star would otherwise come
  assert.match(hatid, /c\.hand = hand;\n  checkpoint\(s, 'ride'\);\n  yield\* finishRide\(s, c, hand\);/);
  const finish = /function\* finishRide\(s, c, hand\) \{([^]*?)\n\}/.exec(hatid)?.[1] ?? '';
  assert.match(finish, /yield\* rideBack\(s, c, hand\);\n(?:  \/\/[^\n]*\n)*  c\.world\.storyOver = true;\n(?:  \/\/[^\n]*\n)*  if \(hasAllChapterStars\(s\.journal\.stars\)\) s\.journal\.seen\(STORY_COMPLETE\);\n  mark\(c, 'end'\);\n  s\.journal\.open\('dinosaurs'\);/);
  // only there: the ride alone (the book's tile) ends on its end card, and "Aftur" sets it again behind a black that is a wait
  const chapters = fs.readdirSync(new URL('../chapters/', import.meta.url)).filter(name => name.endsWith('.js'));
  const says = chapters.flatMap(name => (read(`chapters/${name}`).match(/storyOver\s*=/g) ?? []).map(() => name));
  assert.deepEqual(says, ['hatid.js']);
  // and the page reads it in two places: for the star, and to go home to the front page once the story is over
  const code = read('main.js').split('\n').filter(line => !line.trim().startsWith('//')).join('\n');
  assert.equal((code.match(/storyOver/g) ?? []).length, 2);
  assert.match(code, /if \(world\.storyOver && !atHome && playing && !syning && seekTo === null\) goHome\(true\);/);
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
  assert.match(start, /loading\.classList\.add\('done'\);[\s\S]*ui\.setFade\(cover \|\| card \? 0 : \.35\);/,
    'the book and chapter cards control their own lighting, other starts still dim the scene');
});

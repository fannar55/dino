import test from 'node:test';
import assert from 'node:assert/strict';
import { caveGame } from '../chapters/bergmal.js';
import { studioControls, constellationScore, pitchOf } from '../chapters/stjornusmidja.js';
import { FRIENDS } from '../engine/scene/journal-data.js';
import { BEAT } from '../chapters/hatid-score.js';
import { FakeDocument } from './fake-dom.mjs';

for (const slow of [true, false]) {
  test('two misses bring Mosi, a longer echo and a choice to continue ' + (slow ? 'slowly' : 'normally'), () => {
    let t = 0;
    const sounds = [];
    const game = caveGame((i, who, delay, guided) => sounds.push({ i, who, guided, t }), () => {});
    function listen() {
      sounds.length = 0;
      for (let k = 0; k < 1500 && !game.ready; k++) game.update(t += .01);
      assert.equal(game.ready, true);
      return sounds.map(x => x.i);
    }
    game.copy(t);
    assert.deepEqual(listen(), [0,2]);
    game.hit(1, t += .2);
    assert.deepEqual(listen(), [0,2]);
    assert.equal(sounds[0].who, 'her');
    game.hit(0, t += .2);
    game.hit(1, t += .2);
    assert.deepEqual(listen(), [0,2]);
    assert.ok(sounds.every(({ who, guided }) => who === 'mosi' && guided));
    assert.ok(sounds[1].t - sounds[0].t >= 1.54);
    game.hit(0, t += .2);
    game.hit(2, t += .2);
    game.update(t += 2.1);
    assert.equal(game.choosing, true);
    const before = sounds.length;
    game.hit(2, t += .3);
    game.repeat(t);
    game.update(t += 80);
    assert.equal(sounds.length, before, 'no hurry while deciding');
    game.pace(slow, t);
    game.pace(!slow, t);
    assert.deepEqual(listen(), [2,1,0]);
    assert.ok(sounds.every(({ guided }) => guided === slow));
    game.free();
    game.copy(t);
    assert.deepEqual(listen(), [0,2]);
    assert.equal(sounds[0].who, 'her');
  });
}

test('all 64 ensembles can handle 0–16 stars, including a one-star chord and no instruments', () => {
  for (let bits = 0; bits < 64; bits++) {
    const active = FRIENDS.map((_, i) => i).filter(i => bits & 1 << i);
    for (let n = 0; n <= 16; n++) {
      const points = Array.from({ length:n }, (_, i) => [i / 16, (15 - i) / 16]);
      const score = constellationScore(points, new Set(active));
      assert.deepEqual(score.map(e => e.point), active.length ? points : []);
      assert.deepEqual(new Set(score.flatMap(e => e.voices)), new Set(n ? active : []));
      assert.ok(score.every(e => e.voices.length && e.voices.length === new Set(e.voices).size));
    }
  }
});

test('playing the drawing gives one response by the chosen band and stops on a tab change', () => {
  const doc = new FakeDocument(), heard = [], points = [[.2,.8], [.5,.2], [.91,.5]];
  const create = doc.createElement.bind(doc);
  doc.createElement = tag => {
    const el = create(tag);
    if (tag === 'canvas') el.getContext = () => new Proxy({}, { get: () => () => {} });
    return el;
  };
  const actors = ['mosi','egill',...FRIENDS.map(f => f.key)];
  const c = {
    s: { time: 0, journal: { constellation: points }, camera:{cut(){}}, sfx: (...args) => heard.push(args) },
    stands: { party: Object.fromEntries(actors.map(k => [k, { at:[0,0], heading:0 }])) },
    figures:{set(){}}, stars: {uggedla:{sprite:{}}}, reduced: true, frame() {},
  };
  actors.forEach(k => { c[k] = {raw:{place(){}}}; });
  const ui = studioControls(c, doc);
  const tap = el => el.dispatchEvent(new Event('click'));
  const time = t => { c.s.time = t; ui.frame(.02); };
  const tabs = doc.body.querySelector('.fest-tabs').children;
  const lamps = doc.body.querySelector('.fest-lamps');
  tap(doc.body.querySelector('.fest-pads').children[5]);
  tap(doc.body.querySelector('.fest-pads').children[1]);
  heard.length = 0;
  tap(tabs[1]);
  const play = doc.body.querySelector('.fest-drawing').querySelector('.fest-tools').children[1];
  tap(play);
  time(0); time(.44); time(.87);
  assert.deepEqual(heard.map(([name]) => name), ['starBell','starBell','starBell']);
  time(1.30);
  assert.equal(lamps.hidden, false);
  assert.equal(lamps.children[0].classList.contains('lit'), true);
  assert.equal(lamps.children[1].classList.contains('lit'), false);
  assert.equal(lamps.children[5].hidden, true);
  time(1.30 + BEAT * 2/3);
  assert.equal(lamps.children[1].classList.contains('lit'), true);
  time(1.30 + BEAT * 4/3);
  time(4); time(40);
  assert.equal(lamps.hidden, true);
  assert.deepEqual(heard.slice(3).map(([name]) => name), ['plateNote','pearl','plateNote']);
  assert.deepEqual(heard.slice(3).map(([,options]) => options.frequency), points.map(pitchOf));
  tap(play);
  time(40.01);
  tap(tabs[2]);
  time(50);
  assert.equal(heard.length, 7);
  assert.equal(c.shotLabel, 'portrait');
  assert.ok(c.s.journal.constellation === points);
  ui.dispose();
  assert.equal(doc.body.children.length, 0);
});

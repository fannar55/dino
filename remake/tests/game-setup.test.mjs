import test from 'node:test';
import assert from 'node:assert/strict';
import { FakeDocument, pointerEvent } from './fake-dom.mjs';
import { createGameSetup } from '../engine/book/game-setup.js';
import { createEittGame } from '../engine/eitt/table.js';
import { SHORT_MINDS, TUTORIAL, tutorialStack } from '../engine/veiddu/table.js';
import { newGame, ask, fish } from '../engine/veiddu/rules.js';
import { SHORT_KINDS } from '../engine/veiddu/cards.js';
import { SEAT } from '../engine/veiddu/minds.js';

function setup(name, kept = false) {
  const doc = new FakeDocument(['setup']);
  const el = doc.getElementById('setup');
  el.hidden = false;
  const actions = [];
  const picker = createGameSetup(doc, el, name, {
    active: () => true, tap() {}, onStart: choice => actions.push(choice),
    onResume: () => actions.push('resume'), onExit: () => actions.push('exit'),
  });
  picker.show(kept);
  let x = 20;
  const tap = (selector, index = 0) => {
    const button = el.querySelectorAll(selector)[index];
    assert.ok(button, selector);
    x += 50;
    for (const type of ['pointerdown', 'pointerup']) button.dispatchEvent(pointerEvent(type, { x, y: 10 }));
  };
  return { actions, tap, picker, el };
}

test('the mountain asks for a player count only on a shared tablet', () => {
  const { tap, actions, el } = setup('hals');
  tap('.hd-share');
  assert.equal(el.querySelectorAll('.hd-choice').length, 3);
  tap('.hd-choice', 1);
  tap('.hd-short');
  assert.match(el.querySelector('.round-title').textContent, /upp fjallið/);
  tap('.round-no');
  tap('.hd-full');
  assert.deepEqual(actions, []);
  tap('.round-yes');
  assert.deepEqual(actions, [{ players: 3, short: false, online: false }]);
});

for (const [game, prefix, multi] of [['hals', 'hd', 'multi'], ['eitt', 'eitt', 'multi'], ['veiddu', 'veiddu', 'multi-button']]) {
  test(game + ' can back out to a saved game or open a short lobby without losing the choice', () => {
    const { tap, actions, picker } = setup(game, true);
    tap('.' + prefix + '-fresh');
    tap('.' + prefix + '-solo');
    tap('.' + prefix + '-full');
    assert.ok(picker.back());
    tap('.round-back');
    tap('.round-back');
    tap('.' + prefix + '-continue');
    assert.deepEqual(actions, ['resume']);
    picker.show(false);
    tap('.' + prefix + '-' + multi);
    tap('.' + prefix + '-short');
    tap('.round-yes');
    assert.deepEqual(actions[1], { players: 1, short: true, online: true });
    tap('.' + prefix + '-full');
    tap('.round-no');
    assert.equal(actions.length, 2);
  });
}

test('the six moves in short Veiddu use only the six animals in the little shoal', () => {
  const stack = tutorialStack(true);
  assert.equal(new Set(stack.map(card => card.id)).size, 24);
  assert.deepEqual(new Set(stack.map(card => card.kind)), new Set(SHORT_KINDS));
  const { child, uggedla, mosi } = SEAT;
  let { game } = newGame({ short: true, stack });
  const request = (seat, { target, kind }) => { game = ask(game, seat, target, kind).game; };
  const draw = seat => { game = fish(game, seat).game; };
  request(child, TUTORIAL[1].live);
  request(child, TUTORIAL[3].live);
  draw(child);
  request(uggedla, SHORT_MINDS[uggedla][0]);
  draw(uggedla);
  request(mosi, SHORT_MINDS[mosi][0]);
  request(mosi, SHORT_MINDS[mosi][1]);
  draw(mosi);
  request(child, TUTORIAL[5].live);
  assert.equal(game.pairs[child].length, 3);
});

for (const short of [true, false]) {
  const size = short ? 4 : 7;
  test('Eitt! teaches the ' + size + '-card game all the way through to the matching first round', async t => {
    t.mock.method(console, 'warn', () => {}); // The fake document has no live character renderer.
    t.mock.timers.enable({ apis: ['Date', 'setTimeout'] });
    const doc = new FakeDocument(['eitt']);
    const root = doc.getElementById('eitt');
    const kept = {};
    const save = { getEitt: () => kept, setEitt: change => Object.assign(kept, change) };
    const game = createEittGame(doc, { save, fjolspil: { onAct() {}, closeGame() {} } });
    t.after(() => game.close());
    let x = 10;
    const touch = el => {
      assert.ok(el, game.phase);
      x += 50;
      for (const type of ['pointerdown', 'pointerup']) el.dispatchEvent(pointerEvent(type, { x, y: 30 }));
    };
    game.open();
    touch(root.querySelector('.eitt-solo'));
    touch(root.querySelector(short ? '.eitt-short' : '.eitt-full'));
    touch(root.querySelector('.round-yes'));
    assert.equal(game.game.hands[0].length, size);
    const visited = new Set();
    const checks = ['red-9-a', 'red-6-a', 'green-6-a'];
    for (let i = 0; i < 2500 && game.phase !== 'child'; i++) {
      t.mock.timers.tick(100);
      await Promise.resolve();
      const [, step, live] = game.phase.split(' ');
      if (!live || game.phase.endsWith(' busy')) continue;
      visited.add(step);
      if (live === 'deck') touch(root.querySelector('.eitt-deck'));
      else if (live === 'colours') touch(root.querySelector('.eitt-colours .red'));
      else if (live === 'eitt') touch(root.querySelector('.eitt-eitt'));
      else {
        const id = live === 'check' ? checks.shift() : live;
        const el = root.querySelectorAll('.eitt-hand .eitt-card').find(el => el.dataset.id === id);
        touch(el);
      }
    }
    assert.equal(game.phase, 'child');
    assert.equal(kept.tutorialDone, true);
    assert.equal(game.game.hands[0].length, size);
    assert.equal(visited.has('draw2'), !short);
    assert.equal(visited.has('wild4'), !short);
    for (const key of ['colour', 'number', 'skip', 'reverse', 'wild', 'draw', 'catch', 'check']) assert.ok(visited.has(key), key);
  });
}

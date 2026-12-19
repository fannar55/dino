import test from 'node:test';
import assert from 'node:assert/strict';
import { seededRandom, createGame, applyTurn } from '../engine/hals/rules.js';
import { trackFinds, offerFor } from '../engine/hals/imprint.js';

test('the same 1,000 races with and without sharing keep their winners, rolls and positions', () => {
  let noFind = 0, stillNone = 0, sharedOnBoard = 0;
  for (let seed = 20261219; seed < 20262219; seed++) {
    const random = seededRandom(seed);
    let state = createGame({ players: 2, random }), control = state;
    let direct = false, met = false;
    while (state.winner === null && state.turnNumber < 500) {
      const roll = Math.floor(random() * 6) + 1;
      const turn = applyTurn(state,roll);
      control = applyTurn(control,roll).state;
      const mine = turn.outcome.player === 0;
      if (mine && turn.outcome.fossilFound) direct = true;
      const record = trackFinds(state.finds, turn.outcome, mine, !mine);
      state = { ...turn.state, finds: record };
      assert.deepEqual(state.positions, control.positions);
      const kind = offerFor(record, mine && turn.outcome.fossilKind, state.winner !== null);
      if (kind) {
        if (state.winner === null) met = true;
        if (seed === 20261225) assert.equal(state.turnNumber, 33);
        record.asked.push(kind);
        record.mine.push(kind);
        assert.equal(offerFor(record, kind, false), null);
      }
      if (random() < .15) state = JSON.parse(JSON.stringify(state));
    }
    assert.equal(state.winner, control.winner);
    assert.notEqual(state.winner, null);
    if (!direct) noFind++;
    if (!state.finds.mine.length) stillNone++;
    if (met) sharedOnBoard++;
  }
  assert.deepEqual({ noFind, stillNone, sharedOnBoard }, { noFind: 306, stillNone: 81, sharedOnBoard: 103 });
});

test('legacy saves cannot invent an owner and a declined print never comes back at the finish', () => {
  const record = trackFinds(undefined, {}, false, false);
  assert.equal(offerFor(record, null, true), null);
  const asked = { mine: [], theirs: ['a','b'], asked: ['a'] };
  assert.equal(offerFor(asked, 'a', false), null);
  assert.equal(offerFor(asked, null, true), 'b');
  asked.asked.push('b');
  assert.equal(offerFor(asked, null, true), null);
});

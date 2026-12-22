import test from 'node:test';
import assert from 'node:assert/strict';
import * as eitt from '../engine/eitt/rules.js';
import * as veiddu from '../engine/veiddu/rules.js';
import { keptGameOf } from '../engine/veiddu/remote.js';
import { makeDeck, SHORT_KINDS } from '../engine/veiddu/cards.js';
import { applyTurn, createGame, seededRandom, validateGame } from '../engine/hals/rules.js';
import { replayChoice } from '../engine/sloedla/concert.js';
import { countIn } from '../engine/sloedla/concert-audio.js';
import { SONGS_V2 } from '../engine/sloedla/v2/songs/index.js';

test('short Eitt! deals four, no forced draws, and the original deal still has seven', () => {
  for (const players of [2,3,4]) {
    const normal = eitt.newGame({ players, random: seededRandom(42) });
    assert.ok(normal.hands.every(h => h.length === 7));
    assert.deepEqual(normal, eitt.newGame({ players, random: seededRandom(42), short: false }));
    const g = eitt.newGame({ players, random: seededRandom(42), short: true });
    assert.ok(g.hands.every(h => h.length === 4));
    const deck = [...g.deck, ...g.pile, ...g.hands.flat()];
    assert.equal(new Set(deck.map(c => c.id)).size, 96);
    assert.ok(deck.every(c => !['draw2', 'wild4'].includes(c.kind)));
  }
});

test('Veiddu: all 12 short pairs can be made and the save cannot mix the two decks', () => {
  assert.equal(makeDeck().length, 52);
  assert.equal(SHORT_KINDS.length, 6);
  for (const seats of [2,3,4]) {
    const random = seededRandom(23 + seats);
    let { game } = veiddu.newGame({ seats, random, short: true });
    assert.equal(game.pond.length, 24 - seats * 5);
    for (let k = 0; k < 500 && !game.winners; k++) {
      assert.deepEqual(keptGameOf(JSON.parse(JSON.stringify(game))), game);
      assert.equal(keptGameOf({ ...game, short: false }), null);
      const seat = game.turn;
      const targets = veiddu.legalTargets(game, seat);
      const pick = list => list[Math.floor(random() * list.length)];
      const result = game.phase === 'fish' ? veiddu.fish(game, seat)
        : veiddu.ask(game, seat, pick(targets), pick(game.hands[seat]).kind);
      game = result.game;
    }
    assert.ok(game.winners);
    assert.equal(game.pairs.flat().length, 12);
    assert.equal(keptGameOf(game), null);
  }
});

test('short Háls og hali: five upper tiers, initial shields, no tail returns below camp, all three shards available', () => {
  for (let seed = 0; seed < 200; seed++) {
    const random = seededRandom(seed);
    let g = createGame({ players: 2 + seed % 3, short: true, random });
    assert.ok(g.positions.every(p => p === 51));
    assert.ok(g.shields.every(Boolean));
    assert.ok(validateGame(g));
    assert.equal(g.layout.starShards.length, 3);
    assert.ok(g.layout.starShards.every(p => p > 51));
    assert.ok(g.layout.dinos.every(d => !d.tail || d.tail.to > 51));
    let i = 0;
    while (g.winner === null && ++i <= 200) g = applyTurn(g, Math.floor(random() * 6) + 1).state;
    assert.equal(g.positions[g.winner], 100);
    assert.ok(validateGame(g));
  }
  assert.deepEqual(createGame().positions, [1, 1]);
});

test('book replay validates saved performance, ignores later previews and reads legacy settings', () => {
  const valid = { song: 'froskadjamm', lanes: 2, level: 'barn' };
  const played = { ...valid, short: true };
  const get = save => replayChoice(save, SONGS_V2);
  assert.deepEqual(get(valid), { ...valid, short: false });
  assert.deepEqual(get({ song: 'sloedla', played }), played);
  for (const other of [null, {}, { ...valid, short: 'false' }, { ...valid, level: 'unknown' }, { ...valid, lanes: 4 }, { ...valid, song: 'hello' }]) assert.equal(get(other), null);
});

test('DJ voice has three beats in tempo with every song and each spoken number fits', () => {
  for (const { bpm } of SONGS_V2) {
    const { interval, words } = countIn(bpm);
    assert.ok([60/bpm, 120/bpm].includes(interval));
    assert.equal(words.length, 3);
    assert.ok(words.every(([, duration]) => duration <= interval));
  }
});

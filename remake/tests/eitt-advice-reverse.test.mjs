// remake/tests/eitt-advice-reverse.test.mjs
// Mosi's advice in "Eitt!" names the card he lights (the playtest of 2026-12-09, tester "leikir", finding 1): when two play, a
// reverse gives the child another turn just as a skip does, but it is the Flugeðla's card, not the tail swing. So the reverse has a
// reason of its own, with its own words in his bubble and its own recording; the skip keeps its sentence and its take.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { FakeDocument, pointerEvent } from './fake-dom.mjs';
import { createEittGame } from '../engine/eitt/table.js';
import { makeDeck } from '../engine/eitt/rules.js';
import { advise, REASONS } from '../engine/eitt/advice.js';
import { createSeats } from '../engine/fjolspil/seats.js';

const SKIP_WORDS = 'Með halasveiflunni færðu aftur að gera!';
const REVERSE_WORDS = 'Með flugeðlunni færðu aftur að gera!';

const deck = makeDeck();
const card = id => deck.find(c => c.id === id);
const readJson = relative => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url), 'utf8'));

/** A round in a chosen state, cards by id: `hands` one list per seat (0 is the child's), the rest of the deck as the deck. */
function round({ top, hands, turn = 0 }) {
  const used = new Set([top, ...hands.flat()]);
  return {
    deck: deck.filter(c => !used.has(c.id)), pile: [card(top)], hands: hands.map(hand => hand.map(card)), colour: card(top).colour,
    turn, direction: 1, drew: false, unsaid: null, winner: null,
  };
}

test('when two play, Mosi\'s reason for a reverse is its own, and the skip keeps its reason', () => {
  assert.ok(REASONS.includes('reverse'), '"reverse" is one of his reasons');
  assert.ok(REASONS.includes('skip'));
  const her = ['green-1-a', 'green-2-a', 'green-3-a', 'green-4-a'];
  const reverse = advise(round({ top: 'red-5-a', hands: [['red-reverse-a', 'red-1-a', 'blue-2-a'], her] }), 0);
  assert.deepEqual(reverse, { type: 'play', cardId: 'red-reverse-a', reason: 'reverse' }, 'the reverse card is not the tail swing');
  const skip = advise(round({ top: 'red-5-a', hands: [['red-skip-a', 'red-1-a', 'blue-2-a'], her] }), 0);
  assert.deepEqual(skip, { type: 'play', cardId: 'red-skip-a', reason: 'skip' });
  // Where the player about to move is a guest (a round of Fjölspil of two), the same.
  assert.equal(advise(round({ top: 'red-5-a', hands: [['red-reverse-a', 'red-1-a'], her] }), 0, { attackable: false }).reason, 'reverse');
  // With three at the table a reverse gives no second turn: it is played for its colour, as before.
  const three = advise(round({ top: 'red-5-a', hands: [['red-reverse-a', 'blue-2-a'], her, ['yellow-1-a', 'yellow-2-a', 'yellow-3-a']] }), 0);
  assert.deepEqual(three, { type: 'play', cardId: 'red-reverse-a', reason: 'colour' });
});

/**
 * The table for a round of two kept under way (Egill and one guest), Egill's turn, with `hand` his cards on a red 5; opened and taken
 * up. `asked` collects the ids of the lines the table asks its voices for (none is recorded here, so nothing sounds).
 */
async function tableOfTwo(t, hand) {
  t.mock.method(console, 'warn', () => {}); // Kambeðla's live view needs a real page; her picture stands in
  const doc = new FakeDocument(['eitt']);
  const root = doc.getElementById('eitt');
  const seats = createSeats({});
  seats.join({ guestId: '1'.repeat(32), name: 'Ásta', avatar: 'kambedla' });
  const game = round({ top: 'red-5-a', hands: [hand, ['green-1-a', 'green-2-a', 'green-3-a', 'green-4-a']] });
  const fjolspil = { seats, send() {}, onAct() {}, async resume() {}, async openLobby() { return null; }, async waitFor() { return 'back'; }, closeGame() {} };
  const snapshot = seats.snapshot();
  const save = { getEitt: () => ({ tutorialDone: true, game, seats: { ...snapshot, seats: snapshot.seats.slice(0, 2) } }), setEitt() {} };
  const asked = [];
  const lines = new Proxy({}, { get: (_, id) => { asked.push(id); return undefined; } });
  const eitt = createEittGame(doc, { save, fjolspil, win: undefined, audio: { lines } });
  t.after(() => eitt.close());
  eitt.open();
  const tap = el => { for (const type of ['pointerdown', 'pointerup']) el.dispatchEvent(pointerEvent(type, { x: 10, y: 10 })); };
  tap(root.querySelector('.eitt-continue'));
  for (let waited = 0; waited < 5000 && eitt.phase !== 'child'; waited += 50) await new Promise(resolve => setTimeout(resolve, 50));
  assert.equal(eitt.phase, 'child', 'the table waits for Egill');
  assert.equal(eitt.game.hands.length, 2, 'two play');
  return { root, asked, tap };
}

test('at the table, asked about a reverse, Mosi says the Flugeðla\'s sentence in his bubble and in his voice, not the tail swing\'s', async t => {
  const { root, asked, tap } = await tableOfTwo(t, ['red-reverse-a', 'red-1-a', 'blue-2-a']);
  asked.length = 0;
  tap(root.querySelector('.eitt-mosi'));
  assert.equal(root.querySelector('.eitt-advice').hidden, false, 'Mosi is up');
  assert.equal(root.querySelector('.eitt-advice p').textContent, REVERSE_WORDS);
  assert.deepEqual(asked, ['eitt_why_reverse'], 'and the line he says is the reverse card\'s own');
  assert.ok(root.querySelector('.eitt-hand .eitt-card.reverse'), 'the card he means is in the hand');
});

test('at the table, asked about a skip, Mosi still says the tail swing\'s sentence', async t => {
  const { root, asked, tap } = await tableOfTwo(t, ['red-skip-a', 'red-1-a', 'blue-2-a']);
  asked.length = 0;
  tap(root.querySelector('.eitt-mosi'));
  assert.equal(root.querySelector('.eitt-advice p').textContent, SKIP_WORDS);
  assert.deepEqual(asked, ['eitt_why_skip']);
});

test('the reverse card\'s line is Mosi\'s, written as his bubble has it, and recorded; the skip\'s line is as it was', () => {
  const source = new Map(readJson('../assets/audio/eitt/lines-source.json').map(line => [line.id, line]));
  assert.deepEqual(source.get('eitt_why_skip'), { id: 'eitt_why_skip', speaker: 'mosi', text: SKIP_WORDS });
  const line = source.get('eitt_why_reverse');
  assert.ok(line, 'eitt_why_reverse is in eitt/lines-source.json');
  assert.equal(line.speaker, 'mosi');
  assert.equal(line.text, REVERSE_WORDS);
  assert.doesNotMatch(line.text, /(?<!\p{L})(hann|hún|það|honum|henni|hana|hans|hennar)(?!\p{L})/iu, 'the sentence names the card and uses no pronoun for Flugeðla');
  const entry = readJson('../assets/audio/lines.json').eitt_why_reverse;
  assert.equal(entry?.src, 'assets/audio/eitt/eitt_why_reverse.mp3', 'lines.json knows its recording');
  assert.ok(entry.duration > 1 && entry.duration < 8, `a sentence's length (${entry.duration} s)`);
  assert.ok(fs.existsSync(new URL('../assets/audio/eitt/eitt_why_reverse.mp3', import.meta.url)), 'and the MP3 is there');
});

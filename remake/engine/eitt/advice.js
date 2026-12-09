// Mosi's advice for the child. It is always good: the move a sharp Kambeðla would make with the child's cards
// (kambedla.js), the same every time he is asked, so asking again never changes his mind. And he says why (task 3b, the
// owner's wish that he teach): each piece of advice carries a reason, whose line he speaks while his card glows. The
// lines are recorded once (assets/audio/eitt/lines-source.json, eitt_why_<reason>), so they name no card: the glowing
// card shows which one he means. He advises one seat, the child's (seat 0 unless said otherwise; spec §7.3 of the Fjölspil
// design: Mosi advises Egill alone), and his attack is on the player about to move next, as hers is. His two lines about the
// attack ('attack', 'keep-attack') name Kambeðla, so where the player about to move is not her (a round of Fjölspil) the table
// asks for advice with `attackable: false`: the move is the same, and he gives the card's plain reason instead.

import { canDraw, canPlay, isWild, playable } from './rules.js';
import { ATTACK_AT, bestColour, nextAfter, sharpMove } from './kambedla.js';

/** Why Mosi advises what he does; each is a line of his, eitt_why_<reason> with its dashes as underscores. */
export const REASONS = Object.freeze([
  'colour', // a card of the table's colour
  'number', // a card of the same number (or symbol), in another colour
  'keep-wild', // a plain card while the child also holds a wild, which is better kept
  'only-wild', // the wild is the only card that fits
  'attack', // a +2 or +4 while the next player (Kambeðla, at a table of two) has 2 cards or fewer
  'keep-attack', // a plain card while the child holds a +2 that is better kept
  'skip', // a skip when two play, which lets the child play again (the tail swing's card)
  'reverse', // a reverse when two play, which does the same, with words of its own: its card is the Flugeðla's, not the tail swing
  'most-colour', // the colour to pick after a wild (the colour picker's, adviseColour)
  'change-colour', // a card that switches to the colour the child holds most of
  'draw', // nothing fits
  'eitt', // the child played down to one card and has not called it
  'play-drawn', // the card just drawn fits
]);

/**
 * Why a sharp player plays `move` (a play) with the cards of `who`, whose turn it is. Not `attackable`: never 'attack' or
 * 'keep-attack' (a wild played to attack is then the colour change it also is, unless nothing else fits).
 */
function reasonFor(game, who, move, attackable) {
  if (game.drew) return 'play-drawn';
  const hand = game.hands[who];
  const card = hand.find(held => held.id === move.cardId);
  const rest = hand.filter(held => held !== card);
  const attack = attackable && game.hands[nextAfter(game, who)].length <= ATTACK_AT;
  if (game.hands.length === 2 && (card.kind === 'skip' || card.kind === 'reverse')) return card.kind; // each names its own card
  if (attack && (card.kind === 'draw2' || card.kind === 'wild4')) return 'attack';
  if (isWild(card)) { // a sharp player plays a wild only when nothing else fits (or to attack)
    return attackable || playable(game, who).every(isWild) ? 'only-wild' : 'change-colour';
  }
  if (rest.some(isWild)) return 'keep-wild';
  if (attackable && !attack && rest.some(held => held.kind === 'draw2' && canPlay(held, game))) return 'keep-attack';
  if (card.colour !== game.colour && card.colour === bestColour(rest)) return 'change-colour';
  return card.colour === game.colour ? 'colour' : 'number';
}

/**
 * The best move now for the child in seat `who`, and why, or null when there is nothing to advise (the round is over, or it is
 * another player's turn):
 *  - { type: 'play', cardId, colour?, reason }: play this card. `colour` is there when it is a wild that is not the last
 *    card: the colour the child holds most of.
 *  - { type: 'draw', reason: 'draw' }: nothing can be played.
 *  - { type: 'eitt', reason: 'eitt' }: the child played down to one card and has not called "Eitt!" yet. (Before that play
 *    he advises the card, and "Eitt!" comes after it.)
 * `reason` is one of REASONS. `attackable: false` (the player about to move is not Kambeðla, whom his attack lines name) never
 * gives 'attack' or 'keep-attack': the same move, with its plain reason.
 */
export function advise(game, who = 0, { attackable = true } = {}) {
  if (game.winner !== null) return null;
  if (game.unsaid === who) return { type: 'eitt', reason: 'eitt' };
  if (game.turn !== who) return null;
  const move = sharpMove(game, who);
  if (move.type === 'draw') return canDraw(game, who) ? { ...move, reason: 'draw' } : null;
  return { ...move, reason: reasonFor(game, who, move, attackable) };
}

/** The colour Mosi suggests when the child in seat `who` plays the wild `cardId`: the one held most of the rest ('most-colour'). */
export function adviseColour(game, cardId, who = 0) {
  return bestColour(game.hands[who].filter(card => card.id !== cardId));
}

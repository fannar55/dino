import { pressable, reducedMotion } from './fx.js';
import { isUnlocked, isNew, bookState, FIND_ME } from './cards.js';
import { friendOf } from '../scene/journal-data.js';
import { SLOT_ART } from '../scene/star-cut.js';

// The animals page (spec section 3.2), which the book makes twice: the Dýrin pages' (the animal cards, one taped photo of each in card
// order, the critters) and the Risaeðlur page's (the dinosaur cards: one leaf of two pages, four tiles on the left and three on the
// right). Each card's spread (cards.js) is a leaf of two pages of its own: chapter 1's animals on the first, the Fen's on the second
// (book.js turns between them). A tile shows its card's picture (cards.js `picture`) and its name in big letters, and it is one of three:
//   found    full colour, with an earned star for a dinosaur friend
//   new      found but not opened yet: it wears the journal's new marker until its card is opened
//   unfound  the same picture as a dark silhouette with a big "?"; a tap wiggles it and the narrator says where it is (its spread's
//            find-me line: "Finndu mig í skóginum!", or "Finndu mig í Feninu!" for the Fen's; the page's own `findMe` when it is
//            given: Mosi's "Hana hittum við seinna!" on the Risaeðlur page) and no card opens
// A tap on a found tile sounds `tile`, marks the card seen and hands the card to onOpenCard with the rectangle of the tile's
// picture, which the card grows out of. A found teaser, a dinosaur whose card is not written yet (no pages, cards.js), opens no card:
// its tap marks it seen, nods it and has Mosi say the card's `say` line (his map line about her). What the unlocks read from the save
// is cards.js's bookState. All the look is book.css's; the tiles are made once and render() only changes their state.

const PER_PAGE = 4; // the left page of a spread holds four photos, two rows of two; the right page takes the rest
const SAME_TAP_MS = 700; // a second tap this soon after a card opened is the same tap (a double tap)
const WIGGLE_MS = 560;
const NOD_MS = 620;
const MISSING = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48' fill='none' stroke='%236b5a4a' stroke-width='1.5' opacity='.5'%3E%3Cellipse cx='24' cy='34' rx='10.5' ry='9.5'/%3E%3Cellipse cx='24' cy='11' rx='5.4' ry='7.2'/%3E%3Cellipse cx='11.6' cy='16.6' rx='5.2' ry='7' transform='rotate(-30 11.6 16.6)'/%3E%3Cellipse cx='36.4' cy='16.6' rx='5.2' ry='7' transform='rotate(30 36.4 16.6)'/%3E%3C/svg%3E";

/**
 * The animals page, rendered into the two `.book-tiles` boxes inside each of `roots` (the Dýrin leaves, one for each spread of the
 * cards in order, see book.js; one leaf alone may be given as it is, as the Risaeðlur page's), over the book's `cards` (parseCards), their
 * pictures (`media`, parseManifest) and the `save`, with the book's sound (`audio`). `onOpenCard(card, fromRect)` shows a found card.
 * `findMe`, when given, is the narrator's line for every tile not found yet, in place of its card's. Returns
 *   render()          shows what the save holds now: which animals are found, which are new
 *   enter(id, rect)   opens an available card from another part of the book, e.g. the discoveries spread
 *   nod(id, delay)    the card's tile nods, after `delay` ms (a new animal, where the book has opened for it)
 *   dispose()         takes the page away
 */
export function createAnimalsPage(doc, roots, { cards = [], media = new Map(), save, audio = null, onOpenCard = null, onChange = null, findMe = null, refound = null, win = globalThis.window } = {}) {
  const freshCard = (card, state) => isNew(card, state) || !!refound?.has(card.id);
  const leaves = (Array.isArray(roots) ? roots : [roots]).map(root => [...root.querySelectorAll('.book-tiles')]);
  const spreads = [...new Set(cards.map(card => card.spread ?? 1))].sort((a, b) => a - b); // leaves[i] is spreads[i]'s
  const make = (tag, className) => {
    const element = doc.createElement(tag);
    element.className = className;
    return element;
  };
  const tiles = new Map(); // card id -> { card, el, picture, name, badge, undo }
  let lastOpen = -Infinity;
  let findLine = null; // the narrator saying where an animal is, or Mosi saying his line of a teaser, so a second tap does not start it over

  /** A tile: a taped photo of the card's picture, with the animal's name. */
  function build(card) {
    const el = make('button', 'tile');
    el.setAttribute('type', 'button');
    el.setAttribute('data-card', card.id);
    const picture = make('span', 'tile-picture');
    const image = media.get(card.picture);
    const img = doc.createElement('img');
    img.decoding = 'async';
    img.src = image?.thumb ?? image?.src ?? MISSING;
    img.alt = '';
    img.draggable = false;
    picture.append(img);
    const star = card.group === 'dinosaur' && !card.unlock?.start ? make('span', 'friend-star') : null;
    if (star) {
      star.setAttribute('aria-hidden', 'true');
      star.innerHTML = SLOT_ART;
      picture.append(star);
    }
    const name = make('span', 'tile-name');
    name.textContent = card.name;
    el.append(picture, name);
    const badge = make('span', 'badge-new');
    badge.textContent = 'Nýtt!';
    badge.setAttribute('aria-hidden', 'true');
    const tile = { card, el, picture, name, badge, star, undo: null };
    tile.undo = pressable(el, { audio, sound: null, win, onTap: () => tap(tile) }); // the tile plays its own sound
    return tile;
  }

  function tap(tile, fromRect) {
    if (!isUnlocked(tile.card, bookState(save))) {
      wiggle(tile);
      return false;
    }
    if (tile.card.pages.length) return openCard(tile, fromRect);
    say(tile);
    return true;
  }

  function enter(id, fromRect) {
    const tile = tiles.get(id);
    if (!tile || !isUnlocked(tile.card, bookState(save))) return false;
    return tap(tile, fromRect);
  }

  /** A teaser found (a dinosaur whose card is not written yet): it is seen, nods, and Mosi says what the card says. No card opens. */
  function say(tile) {
    audio?.sfx?.('tile');
    const wasNew = save.addSeen(tile.card.id);
    if (!findLine || findLine.done) findLine = audio?.narrate?.(tile.card.say) ?? null;
    nod(tile.card.id);
    render(); // "Nýtt!" is gone
    if (wasNew) onChange?.();
  }

  function openCard(tile, fromRect) {
    const now = Date.now();
    if (now - lastOpen < SAME_TAP_MS) return false; // a double tap opens one card
    lastOpen = now;
    audio?.sfx?.('tile');
    const wasNew = save.addSeen(tile.card.id) || refound?.has(tile.card.id);
    onOpenCard?.(tile.card, fromRect ?? tile.picture.getBoundingClientRect());
    render(); // "Nýtt!" is gone behind the card
    if (wasNew) onChange?.();
    return true;
  }

  /** An animal not found yet: it wiggles, the narrator says where it is (or Mosi's map teaser for far friends spotted in chapter 3), and the card stays shut. */
  const MAP_TEASER = new Set(['flugedla', 'sloedla']);
  function wiggle(tile) {
    audio?.sfx?.('wiggle');
    const state = bookState(save);
    const line = MAP_TEASER.has(tile.card.id) && state.places.includes(tile.card.id)
      ? `k2_mosi_map_${tile.card.id}`
      : (findMe ?? tile.card.findMe ?? FIND_ME);
    if (!findLine || findLine.done) findLine = audio?.narrate?.(line) ?? null;
    if (typeof tile.el.animate !== 'function') return;
    const turns = reducedMotion(win)
      ? [{ opacity: 1 }, { opacity: 0.55 }, { opacity: 1 }]
      : [{ rotate: '0deg' }, { rotate: '-7deg' }, { rotate: '6deg' }, { rotate: '-4deg' }, { rotate: '2.5deg' }, { rotate: '0deg' }];
    tile.el.animate(turns, { duration: WIGGLE_MS, easing: 'ease-in-out' });
  }

  /** A new animal where the book has opened for it: its tile swells and settles, as the journal's button nods for a find. */
  function nod(id, delay = 0) {
    const tile = tiles.get(id);
    if (typeof tile?.el.animate !== 'function') return;
    const keyframes = reducedMotion(win)
      ? [{ opacity: 1 }, { opacity: 0.6 }, { opacity: 1 }]
      : [{ scale: '1', rotate: '0deg' }, { scale: '1.14', rotate: '-3deg' }, { scale: '0.97', rotate: '2deg' }, { scale: '1', rotate: '0deg' }];
    tile.el.animate(keyframes, { duration: NOD_MS, delay, easing: 'cubic-bezier(.3, 1.4, .5, 1)' });
  }

  function render() {
    const state = bookState(save);
    const ordered = [...cards].sort((a, b) => a.order - b.order);
    const placed = new Map(); // spread -> how many of its tiles are placed so far
    ordered.forEach(card => {
      const spread = card.spread ?? 1;
      const i = placed.get(spread) ?? 0;
      placed.set(spread, i + 1);
      if (!tiles.has(card.id)) tiles.set(card.id, build(card));
      const tile = tiles.get(card.id);
      const found = isUnlocked(card, state);
      const fresh = found && freshCard(card, state);
      tile.el.classList.toggle('found', found && !fresh);
      tile.el.classList.toggle('new', fresh);
      tile.el.classList.toggle('unfound', !found);
      tile.name.textContent = found ? card.name : '?';
      if (tile.star) tile.star.hidden = !found || !state.stars.some(id => friendOf(id) === card.id);
      tile.el.setAttribute('aria-label', found ? card.name : `${card.name} (ófundið)`);
      if (fresh && tile.badge.parentNode !== tile.el) tile.el.append(tile.badge);
      if (!fresh) tile.badge.remove();
      const boxes = leaves[Math.min(spreads.indexOf(spread), leaves.length - 1)] ?? [];
      const box = boxes[i < PER_PAGE ? 0 : Math.min(1, boxes.length - 1)];
      if (box && tile.el.parentNode !== box) box.append(tile.el); // placed once: a tile that moves would start its idle life over
    });
  }

  function hasNew() {
    const state = bookState(save);
    return cards.some(card => freshCard(card, state));
  }

  function dispose() {
    for (const tile of tiles.values()) {
      tile.undo?.();
      tile.el.remove();
    }
    tiles.clear();
  }

  render();
  return { render, enter, hasNew, nod, dispose };
}

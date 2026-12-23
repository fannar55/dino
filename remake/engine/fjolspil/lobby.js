// The lobby and the waiting card of "Fjölspil" on the big screen (spec §4 and §8). The lobby is the card a game opens when
// "Fjölspil" is tapped: the QR code a phone scans (the phone page's address with the room's code, `spil.html?r=GULL`), the
// four letters under it for a PC to type, the four seats with Egill in the first, the game's own character to add or take
// out ("Bæta við Þórseðlu" / "Taka Þórseðlu út", the words the game passes, already declined) and "Byrjum!", which waits for
// a connected guest. The waiting card is the one a game shows over its board when the guest whose turn it is has gone
// (spec §4 step 6): "Bíðum eftir Anna…" with her picture, the same QR code and letters, and after COVER_AFTER_MS the button
// "Halda áfram án Anna". Names are shown as they were typed, never declined, and always put in as text, never as markup.
//
// It only shows. The seats are the host session's (seats.js), which changes them and calls refresh(); a slot that was empty
// and has a guest now sparkles, with the tap sound. Every button says what was pressed through its callback: the character
// button calls onAddAi or onRemoveAi and shows the seats again, "Byrjum!" and the X hide the lobby and then call onStart or
// onClose, and "Halda áfram án …" calls onContinue(seat) once; hiding the waiting card is the caller's (hideWaiting).
// Taps are the book's (book/fx.js: the squash, the sparkle and the sound `tap` through audio.sfx, as the games pass it), and
// the look is fjolspil.css, of one family with Háls og hali's setup card.
//
// A private-hand setup shows the lobby with `hostOnPhone`: Egill's seat is waiting for his own phone
// (data-state "waiting", his picture dim, "Egill…") until one is bound to it (host.guestId), "Byrjum!" waits for that phone too,
// and the waiting card for his seat says "Bíðum eftir Agli…" and "Halda áfram án Egils", the names in their cases.

import { COVER_AFTER_MS, MAX_SEATS } from './protocol.js';
import { avatarOf, canStartTogether } from './seats.js';
import { qrSvg } from './qr.js';
import { pressable, sparkle } from '../book/fx.js';

const REMAKE = new URL('../../', import.meta.url);
const asset = path => new URL(path, REMAKE).href;
const TITLE_PICTURE = asset('assets/book/images/mosi-kambedla-render-thumb.webp'); // two friends playing together

const BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12H3m8-8-8 8 8 8" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5l12 7.5-12 7.5z" fill="#fffaf0" stroke="#3b2f25" stroke-width="2.6" stroke-linejoin="round"/></svg>';

// Wrapped, so a page's timers are called as functions and never as methods of another object.
const PAGE_TIMERS = { setTimeout: (fn, ms) => setTimeout(fn, ms), clearTimeout: id => clearTimeout(id) };

/**
 * How a seat shows in its slot: 'host' (Egill), 'taken' (a guest who is there), 'absent', 'ai' (the game's character) or 'empty'.
 * With `hostOnPhone` Egill's seat is 'waiting' until his phone is bound to it, then a guest's ('taken', or 'absent' while it is away).
 */
function stateOf(seat, hostOnPhone = false) {
  if (!seat) return 'empty';
  if (seat.kind === 'host' && hostOnPhone) return seat.guestId == null ? 'waiting' : seat.present ? 'taken' : 'absent';
  if (seat.kind === 'host') return 'host';
  if (seat.kind === 'ai' && !seat.covered) return 'ai';
  return seat.present ? 'taken' : 'absent'; // a guest's seat, played by the guest or covered by the computer
}

const hasOwnAi = list => list.some(seat => seat.kind === 'ai' && !seat.covered);

/**
 * The lobby and the waiting card in `root` (#fjolspil). `seats` is seats.js's; `audio` is { sfx(name) }; `timers` holds the
 * waiting card's delay. Returns { show, refresh, hide, isOpen, waitFor, hideWaiting, needsNet }: needsNet(true) puts
 * "Fjölspil þarf net" in the QR code's place while the room was never reached (the installed app with no net).
 */
export function createLobby(doc, {
  root = doc.getElementById('fjolspil'), seats, win = globalThis.window, audio = null, timers = PAGE_TIMERS,
  onAddAi = null, onRemoveAi = null, onStart = null, onClose = null, onContinue = null,
} = {}) {
  if (!root) throw new Error('"Fjölspil" needs #fjolspil on the page (see index.html)');
  const make = (tag, className, html = '') => {
    const el = doc.createElement(tag);
    if (className) el.className = className;
    if (tag === 'button') el.type = 'button';
    if (html) el.innerHTML = html;
    return el;
  };
  let isOpen = false;
  let ai = null; // the game's character: { name, avatar, add, remove }, or null when it offers none
  let hostOnPhone = false, localOnly = false;
  let waiting = null; // the waiting card while it is up: { el, who, seat, name, timer, done, block }
  let netNeeded = false; // the room was never reached: "Fjölspil þarf net" stands in the QR code's place

  /** The QR code and the four letters under it, for a card to hold, and the words that stand in their place with no net. */
  function joinBlock() {
    const el = make('div', 'fjolspil-join');
    const qr = make('div', 'fjolspil-qr');
    const need = make('p', 'fjolspil-needs-net');
    need.textContent = 'Fjölspil þarf net';
    const letters = make('div', 'fjolspil-code');
    el.append(qr, need, letters);
    const block = { el, qr, need, letters };
    showNet(block);
    return block;
  }

  function showNet({ qr, need, letters }) {
    qr.hidden = netNeeded || localOnly;
    letters.hidden = netNeeded;
    need.hidden = !netNeeded;
  }

  function fillJoin({ qr, letters }, joinUrl, code) {
    qr.innerHTML = qrSvg(`${joinUrl}?r=${code}`);
    letters.setAttribute('aria-label', `Kóðinn ${code}`);
    letters.replaceChildren(...[...code].map(letter => {
      const span = make('span', 'fjolspil-letter');
      span.textContent = letter;
      return span;
    }));
  }

  /** A round picture of an avatar, in its colour; `picture` is the img. */
  function face(className = 'fjolspil-face') {
    const el = make('span', className);
    const picture = make('img', 'fjolspil-picture');
    picture.alt = '';
    el.append(picture);
    return { el, picture };
  }

  // ---- The lobby ------------------------------------------------------------------------------------------------------

  const lobbyEl = make('div', 'fjolspil-lobby');
  const lobbyCard = make('div', 'fjolspil-card');
  const closeEl = make('button', 'fjolspil-close', BACK);
  closeEl.setAttribute('aria-label', 'Til baka');
  const titleEl = make('h2', 'fjolspil-title', `<img src="${TITLE_PICTURE}" alt="">`);
  const greeting = make('span', 'fjolspil-greeting');
  greeting.setAttribute('role', 'status');
  titleEl.append(greeting);
  const join = joinBlock();
  const noteEl = make('p', 'fjolspil-note');
  const hint = make('p', 'fjolspil-scan');
  hint.textContent = 'Vinur skannar með síma';
  noteEl.textContent = 'Hér er bara hægt að tengjast á þessari tölvu.';
  join.el.append(hint, noteEl);
  const tableEl = make('div', 'fjolspil-table');
  const seatsEl = make('div', 'fjolspil-seats');
  seatsEl.setAttribute('aria-label', 'Sætin');
  const slots = Array.from({ length: MAX_SEATS }, () => {
    const el = make('div', 'fjolspil-seat');
    const { el: faceEl, picture } = face();
    const name = make('span', 'fjolspil-name');
    el.append(faceEl, name);
    seatsEl.append(el);
    return { el, face: faceEl, picture, name, src: null, state: null };
  });
  const actionsEl = make('div', 'fjolspil-actions');
  const aiEl = make('button', 'fjolspil-ai');
  const startEl = make('button', 'fjolspil-start', `${PLAY}<span>Byrjum!</span>`);
  actionsEl.append(aiEl, startEl);
  tableEl.append(seatsEl, actionsEl);
  lobbyCard.append(closeEl, titleEl, join.el, tableEl);
  lobbyEl.append(lobbyCard);

  root.classList.add('fjolspil');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Spilum saman');
  root.replaceChildren(lobbyEl);
  root.hidden = true;
  lobbyEl.hidden = true;

  /** The seats as they are now, one per slot; with `arrive`, a slot a guest has just taken sparkles and the tap sounds. */
  function render({ arrive = false } = {}) {
    const list = seats.list();
    let arrived = false;
    slots.forEach((slot, index) => {
      const seat = list[index] ?? null;
      const state = stateOf(seat, hostOnPhone);
      const avatar = seat ? avatarOf(seat.avatar) : undefined;
      const src = avatar ? asset(avatar.picture) : null;
      slot.el.setAttribute('data-state', state);
      slot.name.textContent = seat ? seat.name : 'Laust';
      if (state === 'waiting') slot.name.textContent = `${seat.name}…`;
      if (src && src !== slot.src) slot.picture.src = src; // the same picture is not set again, so it never blinks
      slot.src = src ?? slot.src;
      slot.picture.hidden = !src;
      slot.el.style.setProperty('--c', avatar?.colour ?? 'transparent');
      if (arrive && (slot.state === 'empty' || slot.state === 'waiting') && state === 'taken') {
        sparkle(slot.face, undefined, win);
        arrived = true;
      }
      slot.state = state;
    });
    if (arrived) audio?.sfx?.('tap');
    const guests = list.filter(seat => seat.kind === 'remote' && seat.present);
    const ready = canStartTogether(list, hostOnPhone) && !netNeeded;
    const message = netNeeded ? 'Bíðum eftir netinu' : !ready ? 'Bíðum eftir vini…'
      : guests.length === 1 ? `${guests[0].name} er með!` : 'Spilum saman!';
    if (greeting.textContent !== message) greeting.textContent = message;
    hint.hidden = netNeeded || localOnly;
    noteEl.hidden = netNeeded || !localOnly;
    startEl.disabled = !ready;
    aiEl.hidden = !ai;
    if (ai) {
      const sits = hasOwnAi(list);
      aiEl.textContent = sits ? ai.remove : ai.add;
      aiEl.disabled = !sits && list.length >= MAX_SEATS; // a full table has no seat for it
      aiEl.setAttribute('data-state', sits ? 'remove' : 'add');
    }
  }

  function hide() {
    isOpen = false;
    win?.removeEventListener?.('keydown', onKey, true);
    lobbyEl.hidden = true;
    root.hidden = !waiting;
  }

  function goBack() {
    if (!isOpen || waiting) return;
    hide();
    onClose?.();
  }

  function onKey(event) {
    if (!isOpen || waiting || event.defaultPrevented || doc.querySelector?.('dialog[open]')) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) goBack();
    } else if (event.key === 'Tab') {
      const choices = [closeEl, aiEl, startEl].filter(el => !el.hidden && !el.disabled);
      const n = choices.indexOf(doc.activeElement);
      event.preventDefault();
      choices[(n + (event.shiftKey ? -1 : 1) + choices.length) % choices.length].focus?.();
    }
  }

  function action(button, handler) {
    const run = () => {
      if (isOpen && !waiting && !button.hidden && !button.disabled) handler();
    };
    pressable(button, { audio, win, onTap: run });
    // Keyboard and switch devices issue a zero-detail click. Pointer taps are handled above.
    button.addEventListener('click', event => {
      if (event.detail === 0 && !event.pointerType && !event.defaultPrevented) run();
    });
  }
  action(closeEl, goBack);
  action(aiEl, () => {
    if (hasOwnAi(seats.list())) onRemoveAi?.(); else onAddAi?.();
    render({ arrive: true });
  });
  action(startEl, () => {
    if (!netNeeded && canStartTogether(seats.list(), hostOnPhone) && onStart?.() !== false) hide();
  });

  // ---- The waiting card -------------------------------------------------------------------------------------------------

  /** Egill's name in the cases the waiting card needs: "eftir Agli", "án Egils" (a guest's, as typed, is never declined). */
  const waitedFor = (seat, name) => (seat === 0 ? 'Agli' : name);
  const without = (seat, name) => (seat === 0 ? 'Egils' : name);

  /** Shows "Halda áfram án …" on the waiting card that is up. */
  function offerContinue(card) {
    const button = make('button', 'fjolspil-continue');
    button.textContent = `Halda áfram án ${without(card.seat, card.name)}`;
    pressable(button, {
      audio, win, onTap: () => {
        if (waiting !== card || card.done) return;
        card.done = true;
        onContinue?.(card.seat);
      },
    });
    card.who.append(button);
  }

  function hideWaiting() {
    if (!waiting) return;
    if (waiting.timer !== null) timers.clearTimeout(waiting.timer);
    waiting.el.remove();
    waiting = null;
    lobbyEl.hidden = !isOpen;
    root.hidden = !isOpen;
  }

  return {
    /** Opens the lobby with the room's join address and code, and the game's character (null: no computer player). */
    show({ joinUrl, code, ai: character = null, lanMissing = false, hostOnPhone: onPhone = false }) {
      ai = character;
      hostOnPhone = onPhone === true;
      localOnly = lanMissing;
      fillJoin(join, joinUrl, code);
      showNet(join);
      const picture = ai && avatarOf(ai.avatar);
      if (picture) aiEl.style.setProperty('--fjolspil-ai-picture', `url("${asset(picture.picture)}")`);
      else aiEl.style.removeProperty('--fjolspil-ai-picture');
      render(); // the seats that are there are simply there: no sparkle
      const opening = !isOpen;
      isOpen = true;
      lobbyEl.hidden = Boolean(waiting);
      root.hidden = false;
      if (opening) {
        win?.addEventListener?.('keydown', onKey, true);
        closeEl.focus?.({ preventScroll: true });
      }
    },

    /** Shows the seats again after a change (seats.js's onChange, the host's hello). */
    refresh: () => render({ arrive: isOpen && !waiting }), // a lobby under the waiting card is hidden: nothing to sparkle

    hide,
    get isOpen() { return isOpen; },

    /** The waiting card over the game for `seat`, whose guest has gone; "Halda áfram án …" after COVER_AFTER_MS. */
    waitFor({ seat, joinUrl, code }) {
      hideWaiting();
      const sitting = seats.bySeat(seat);
      const avatar = sitting ? avatarOf(sitting.avatar) : undefined;
      const el = make('div', 'fjolspil-wait');
      const waitCard = make('div', 'fjolspil-wait-card');
      const who = make('div', 'fjolspil-wait-who');
      const { el: faceEl, picture } = face('fjolspil-face fjolspil-wait-face');
      if (avatar) picture.src = asset(avatar.picture);
      picture.hidden = !avatar;
      faceEl.style.setProperty('--c', avatar?.colour ?? 'transparent');
      const words = make('p', 'fjolspil-wait-words');
      const name = sitting?.name ?? '';
      words.textContent = `Bíðum eftir ${waitedFor(seat, name)}…`;
      who.append(faceEl, words);
      const block = joinBlock();
      fillJoin(block, joinUrl, code);
      waitCard.append(who, block.el);
      el.append(waitCard);
      const card = { el, who, seat, name, timer: null, done: false, block };
      waiting = card;
      card.timer = timers.setTimeout(() => {
        card.timer = null;
        if (waiting === card) offerContinue(card);
      }, COVER_AFTER_MS);
      root.append(el);
      lobbyEl.hidden = true;
      root.hidden = false;
    },

    hideWaiting,

    /** Updates the active waiting card's QR code and room code without resetting its cover timer. */
    updateJoin({ joinUrl, code }) {
      if (waiting) fillJoin(waiting.block, joinUrl, code);
    },

    /** With `on`, the lobby and the waiting card say "Fjölspil þarf net" in place of the QR code and the letters. */
    needsNet(on) {
      netNeeded = Boolean(on);
      showNet(join);
      if (isOpen) render();
      if (waiting) showNet(waiting.block);
    },
  };
}

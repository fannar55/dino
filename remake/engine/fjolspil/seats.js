// The seats at the table (spec §5): who plays a minigame of "Fjölspil" together, Egill at the big screen in seat 0, up to
// three guests from their phones and at most one computer player, with the names and the avatars the screens show. The
// seats are the host's alone (the meeting point never sees a name, spec §6.1, §6.5) and outlive one game: a group that
// finished Háls og hali goes on to Eitt! in the same seats (spec §4 step 8). Pure: no DOM, no timers, no randomness, so the
// lobby, the host session, the games and the tests all hold the same object.
//
// A seat is { seat, name, avatar, kind, guestId, present, covered }. `seat` is its place in the list, which the games take
// in order as their players; only a removal renumbers (the lobby's dropAbsent at "Byrjum!", removeAi). `kind` is 'host'
// (Egill, always present), 'remote' (a guest, known by the id its phone keeps) or 'ai': the game's own character, or a
// guest's seat the computer plays while the guest is away ("Halda áfram án Önnu", spec §4 step 6, §7.1), which is
// `covered` and keeps its guest, name and avatar until uncover gives it back. A guest that goes keeps its seat, absent.
//
// Older saves may have Egill on a device of his own. In that case bindHost
// gives seat 0 the guest id of his phone. The seat stays 'host' with his name and portrait, so every game that does not ask for
// this is unchanged (nothing binds unless a lobby opens for it, and every other lobby unbinds), and from then on it is a guest's
// in every other way: his phone is present or absent, the computer can cover him, and a kept game finds his phone by its id.
//
// The six friends are the avatars a guest picks from; no two seats share one, and the game's own character is reserved
// (not on offer, spec §4 step 4). Mosi is an avatar no guest picks either: Litla Yatzy's own character, who plays at the
// junior table as its computer player (the owner's decision, 2026-10-24), with the book's picture of him; Egill's seat,
// which had Eitt!'s Mosi, shows Egill's own portrait so the two are told apart at that table (the owner's decision,
// 2026-10-25). Names are text, never markup: the screens put them in with textContent.

import { MAX_SEATS, NAME_MAX } from './protocol.js';

const avatar = (id, name, colour, picture) => Object.freeze({ id, name, colour, picture });

/** The six friends, in the order the phone offers them, with Háls og hali's colours; the pictures are paths under remake/. */
export const AVATARS = Object.freeze([
  avatar('kambedla', 'Kambeðla', '#ab85c1', 'assets/book/images/kambedla-render.webp'),
  avatar('sloedla', 'Slóeðla', '#6793d0', 'assets/eitt/parasaurolophus.webp'),
  avatar('gramedla', 'Grameðla', '#d69a6e', 'assets/eitt/trex.webp'),
  avatar('thorsedla', 'Þórseðla', '#e9b14d', 'assets/eitt/brontosaurus.webp'),
  avatar('flugedla', 'Flugeðla', '#8ec5d6', 'assets/eitt/pteranodon.webp'),
  avatar('uggedla', 'Uggeðla', '#d47a8a', 'assets/eitt/spinosaurus.webp'),
]);

/** Egill's, at the big screen: his own picture (2026-10-25); not one a guest can pick. */
export const HOST_AVATAR = avatar('egill', 'Egill', '#79c7a1', 'assets/book/images/egill-render.webp');

/** Mosi's, for the junior table's computer player (Litla Yatzy's own character): the book's picture, and not a guest's. */
export const MOSI_AVATAR = avatar('mosi', 'Mosi', '#868862', 'assets/book/images/mosi-render.webp');

const EVERY_AVATAR = Object.freeze([...AVATARS, HOST_AVATAR, MOSI_AVATAR]);

/** The avatar with this id, Egill's and Mosi's included; undefined for any other. */
export const avatarOf = id => EVERY_AVATAR.find(a => a.id === id);

/** Only the six friends: Egill's and Mosi's are never a guest's. */
const isGuestAvatar = id => AVATARS.some(a => a.id === id);

/**
 * A typed name as a seat keeps it: trimmed, every run of whitespace one space, at most NAME_MAX letters (counted by code
 * point, so twelve Icelandic letters stay whole); null when nothing is left or it is not text.
 */
export function cleanName(text) {
  if (typeof text !== 'string') return null;
  const name = [...text.trim().replace(/\s+/g, ' ')].slice(0, NAME_MAX).join('').trimEnd();
  return name === '' ? null : name;
}

const hostSeat = () => ({ seat: 0, name: HOST_AVATAR.name, avatar: HOST_AVATAR.id, kind: 'host', guestId: null, present: true, covered: false });

/** A guest's seat, played by the guest or covered by the computer; Egill's too when his phone is bound to it (bindHost). */
const isGuestSeat = seat => seat.kind === 'remote' || seat.covered || (seat.kind === 'host' && seat.guestId !== null);

/** The game's own computer player (not a covered guest). */
const isOwnAi = seat => seat.kind === 'ai' && !seat.covered;

const refused = reason => ({ ok: false, reason });

/** A guest's level in Söngur Slóeðlu ("Krakki" or "Fullorðinn"); a seat has the key only once it was given one. */
const LEVEL_IDS = new Set(['barn', 'fullordinn']);

/**
 * Whether this seat is played from a phone that is there: a guest's, or Egill's when his phone is bound to seat 0. A covered seat is
 * the computer's, and so is one whose phone is away. (The host session hears acts only from these.)
 */
export const playsFromPhone = seat => Boolean(seat) && seat.present === true && (seat.kind === 'remote' || (seat.kind === 'host' && seat.guestId !== null));

/** Guest-only start gate, shared by the lobby controls and the session. A computer or Egill's own phone is not a guest. */
export function canStartTogether(list, hostOnPhone = false) {
  return (!hostOnPhone || playsFromPhone(list[0]))
    && list.some(seat => seat.kind === 'remote' && seat.guestId != null && playsFromPhone(seat));
}

/**
 * The seats, Egill alone in seat 0; `reserved` are the avatar ids not on offer. With `from` (a snapshot, for a kept game)
 * they are the snapshot's, every guest absent until its phone says hello again.
 */
export function createSeats({ max = MAX_SEATS, reserved = [], from = null } = {}) {
  let limit = from ? (from.max ?? MAX_SEATS) : max;
  let held = [...(from ? (from.reserved ?? []) : reserved)];
  let seats = [hostSeat()];
  for (const kept of from?.seats ?? []) {
    if (kept.kind === 'host' || kept.seat === 0) { // Egill's seat, with his phone's id when it was bound to one: absent until it says hello again
      const phone = typeof kept.guestId === 'string' && kept.guestId !== '' ? kept.guestId : null;
      if (phone !== null) {
        const covered = kept.covered === true;
        Object.assign(seats[0], { guestId: phone, present: false, covered, kind: covered ? 'ai' : 'host' });
      }
      continue;
    }
    const { name, avatar, kind, guestId = null, covered = false } = kept;
    seats.push({ seat: seats.length, name, avatar, kind, guestId, present: !isGuestSeat(kept), covered, ...(LEVEL_IDS.has(kept.level) ? { level: kept.level } : {}) });
  }
  const listeners = new Set();

  const changed = () => { for (const fn of [...listeners]) fn(); };
  const copy = seat => (seat ? { ...seat } : null);
  const guestSeat = guestId => (guestId == null ? undefined : seats.find(seat => seat.guestId === guestId));
  const isTaken = id => seats.some(seat => seat.avatar === id);
  const away = id => seats.find(seat => seat.seat !== 0 && isGuestSeat(seat) && !seat.present && (id == null || seat.avatar === id));

  /** Sets these fields on a seat, and tells the listeners when any of them was different. */
  function update(seat, fields) {
    if (Object.keys(fields).every(key => seat[key] === fields[key])) return;
    Object.assign(seat, fields);
    changed();
  }

  /** Takes out the seats `which` picks and closes the gaps; the numbers they had, in order. */
  function remove(which) {
    const gone = seats.filter(which).map(seat => seat.seat);
    if (gone.length === 0) return gone;
    seats = seats.filter(seat => !which(seat));
    seats.forEach((seat, index) => { seat.seat = index; });
    changed();
    return gone;
  }

  return {
    get count() { return seats.length; },
    list: () => seats.map(copy),
    bySeat: n => copy(seats[n]),
    byGuest: guestId => copy(guestSeat(guestId)),

    /**
     * A guest's hello: a seat for a new guest, or its own again with the name and avatar it sends now, present.
     * { ok: true, seat, name } with the name as the screens show it, or { ok: false, reason }. A `level` (Söngur Slóeðlu's)
     * is kept with the seat; a hello without one leaves the level she had.
     */
    join({ guestId, name, avatar, level } = {}, { replaceAbsent = false } = {}) {
      const cleaned = cleanName(name);
      if (cleaned === null) return refused('bad-name');
      if (!isGuestAvatar(avatar)) return refused('bad-avatar');
      const own = guestSeat(guestId);
      if (own === seats[0]) return refused('bad-avatar'); // Egill's phone is Egill's: he keeps his name and portrait (bindHost)
      // In an open lobby a confirmed guest can take an absent friend's place. Prefer the selected avatar,
      // otherwise reclaim an empty seat only when the table is full. The other phones stay paired.
      const vacant = !own && replaceAbsent && (away(avatar) || (seats.length >= limit && away()));
      if (!own && !vacant && seats.length >= limit) return refused('full');
      if (avatar !== own?.avatar) { // the avatar a guest already has is never refused it, so a reconnect always seats it
        if (held.includes(avatar)) return refused('avatar-reserved');
        if (vacant?.avatar !== avatar && isTaken(avatar)) return refused('avatar-taken');
      }
      const others = seats.filter(seat => seat !== own && seat !== vacant).map(seat => seat.name);
      let unique = cleaned;
      for (let n = 2; others.includes(unique); n++) unique = `${cleaned} ${n}`;
      const levelled = LEVEL_IDS.has(level) ? { level } : {};
      if (own) {
        update(own, { name: unique, avatar, present: true, ...levelled });
        return { ok: true, seat: own.seat, name: unique };
      }
      const n = vacant ? vacant.seat : seats.length;
      seats[n] = { seat: n, name: unique, avatar, kind: 'remote', guestId, present: true, covered: false, ...levelled };
      changed();
      return { ok: true, seat: n, name: unique };
    },

    /** The game's character as a computer player, in the next free seat: { ok: true, seat } or { ok: false, reason }. */
    addAi({ name, avatar } = {}) {
      if (seats.some(isOwnAi)) return refused('ai-already');
      if (seats.length >= limit) return refused('full');
      seats.push({ seat: seats.length, name, avatar, kind: 'ai', guestId: null, present: true, covered: false });
      changed();
      return { ok: true, seat: seats.length - 1 };
    },

    /** Takes the computer player out (a covered guest stays); the seats after it move up one. */
    removeAi() {
      remove(isOwnAi);
    },

    /** Whether a guest's phone is there (the computer always is, and so is Egill unless his phone is bound). */
    presence(n, present) {
      const seat = seats[n];
      if (seat && isGuestSeat(seat)) update(seat, { present: Boolean(present) });
    },

    /** A guest's level in Söngur Slóeðlu, 'barn' or 'fullordinn' (Egill's is the menu's, never a seat's). */
    setLevel(n, level) {
      const seat = seats[n];
      if (seat && isGuestSeat(seat) && LEVEL_IDS.has(level)) update(seat, { level });
    },

    /** At most `max` seats from now on, Egill's among them: a guest past it is refused 'full'; nobody seated leaves. */
    setLimit(max) {
      limit = max;
    },

    /** The computer plays a guest's seat until uncover (spec §4 step 6), or Egill's when his phone is bound. */
    cover(n) {
      const seat = seats[n];
      if (seat?.kind === 'remote' || (seat?.kind === 'host' && seat.guestId !== null)) update(seat, { kind: 'ai', covered: true });
    },

    /** The guest plays its seat again (Egill his, on his phone). */
    uncover(n) {
      const seat = seats[n];
      if (seat?.covered) update(seat, { kind: n === 0 ? 'host' : 'remote', covered: false });
    },

    /**
     * Egill's own device: the phone with this guest id plays seat 0, which stays his (kind 'host', his name and portrait) and is
     * present at once. { ok: true, seat: 0, name }, or { ok: false, reason }: 'host-taken' (another phone has the seat) or
     * 'already-seated' (this phone is a guest's seat at the table). The same phone again is its own seat again.
     */
    bindHost(guestId) {
      if (typeof guestId !== 'string' || guestId === '') return refused('bad-id');
      const host = seats[0];
      if (host.guestId !== null && host.guestId !== guestId) return refused('host-taken');
      if (guestSeat(guestId) && guestSeat(guestId) !== host) return refused('already-seated');
      update(host, { guestId, present: true });
      return { ok: true, seat: 0, name: host.name };
    },

    /** Egill is at the big screen again: no phone, and no computer in his place. */
    unbindHost() {
      const host = seats[0];
      if (host.guestId === null) return;
      update(host, { guestId: null, present: true, covered: false, kind: 'host' });
    },

    /** The lobby at "Byrjum!" (spec §4): drops the guests that are not there and renumbers; the numbers they had. Egill's seat stays. */
    dropAbsent: () => remove(seat => seat.seat !== 0 && isGuestSeat(seat) && !seat.present),

    /** The avatar ids not on offer from now on (the game's own character), in place of the ones before. */
    reserve(ids) {
      const next = [...ids];
      if (next.length === held.length && next.every((id, index) => id === held[index])) return;
      held = next;
      changed();
    },

    /** The avatar ids a guest may pick now, in AVATARS order: neither taken nor reserved. */
    available: ({ replaceAbsent = false } = {}) => AVATARS.map(a => a.id)
      .filter(id => !held.includes(id) && (!isTaken(id) || (replaceAbsent && away(id)))),

    /** Everything a kept game needs to seat the same people again (createSeats({ from })). */
    snapshot: () => ({ max: limit, reserved: [...held], seats: seats.map(copy) }),

    /** Calls fn() after every call that changed the seats; returns the unsubscribe. */
    onChange(fn) {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
  };
}

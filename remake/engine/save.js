// What the child has earned, kept in the browser so it is still there next time: the stars from the
// friends who accepted the invitation, the animals found along the way, and the book's cards the child
// has opened (a card is "Nýtt!" until it is seen). A save from before the book has no seen list, and
// reads as having seen nothing. Kambeðla's card game, "Eitt!", keeps its own: her skill, the rounds the
// child has lost in a row, the stickers won and whether the tutorial has been through (engine/eitt/table.js), and a round of
// "Fjölspil" left under way with its seats (eitt.game: the rules' data, which table.js checks before it offers "Halda áfram",
// and eitt.seats: the seats' snapshot, fjolspil/seats.js), the two kept together and forgotten together;
// it is stored only once the game has been played, so a save from before the game reads as it always did. Uggeðla's card game,
// "Veiddu", keeps the same, as veiddu: { skill, losses, wins, tutorialDone } (engine/veiddu/table.js; a tie the child is in counts as a
// win), and the same `game` and `seats` for a round of "Fjölspil" under way (veiddu.game and veiddu.seats, kept and forgotten together);
// it is stored only once it has been played too.
// "Háls og hali" keeps the fossil kinds the child has found, as hals: { found: [...] }, in the same way: stored with
// the first find, and a save without it loads as before (engine/hals/rules.js has the kinds). Beside them it keeps the game
// left under way (hals.game: the rules' state and who plays, which engine/hals/game.js checks with validateGame before it
// offers "Halda áfram") and whether Mosi has said his intro and Þórseðla her hello (hals.intro, hals.hello), each only
// once it is there, and hals.played, set for good once a game has been kept (nothing clears it, so the book's tile stays open:
// book.js halsOpen). Beside the stars and the finds it keeps the places on the book's map (Kortið, engine/book/map-page.js): the
// friends found far away from Þórseðla's head in chapter 2 (sloedla, flugedla, uggedla) and the places themselves (fen), each once;
// a save from before the map has none.
//
// Storage can fail in many ways (blocked site data, a full disk, a private window, even reading
// globalThis.localStorage can throw), and the game must not stop for any of them: every call to the
// storage sits in try/catch, and the save then lives in memory for as long as the page does.

/** The browser's storage, or nothing when it cannot even be looked at. */
function defaultStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

// A reset starts a different story. Keep its identity outside the save so even
// the interval between removing the old save and winning the first item is safe.
// No token on an existing installation is the original, shared generation.
function generationOf(storage, key) {
  const token = storage?.getItem(`${key}:generation`);
  return token?.startsWith('story-') ? token : null;
}

// A game running on its own page also belongs to the story in which it was
// opened. Binding this at the win would silently move a win to a newer game.
let standaloneGeneration = null;
try { standaloneGeneration = generationOf(defaultStorage(), 'mosi-remake-v1'); }
catch { /* Storage is optional, as it is for createSave. */ }

/** Forgets the child's save (the address ?nyr=1: the game starts from the first chapter again). Never throws. */
export function forgetSave(storage = defaultStorage(), key = 'mosi-remake-v1') {
  const token = `story-${Date.now()}-${Math.random()}`;
  const change = () => storage?.setItem(`${key}:generation`, token);
  let retry = false;
  try { change(); } catch { retry = true; }
  try {
    storage?.removeItem(key);
    if (retry) change(); // removing the old save may have freed enough space
  } catch {
    // nothing to forget, or a storage that cannot be touched: the game starts over in memory anyway
  }
}

/** The ids of a stored list: strings only, each once. */
const idsOf = value => (Array.isArray(value) ? [...new Set(value.filter(id => typeof id === 'string' && id))] : []);

const count = value => (Number.isInteger(value) && value > 0 ? value : 0);
const gameOf = id => ['eitt', 'veiddu', 'hals', 'yatzy-junior', 'minnisspil', 'sloedla', 'tjornin', 'stjornusmidja'].includes(id) ? id : null;

/** A plain object as stored (not a list), or null. */
const objectOf = value => (value && typeof value === 'object' && !Array.isArray(value) ? value : null);

/** A deep copy of what is kept as JSON, so nobody outside holds the save's own objects. */
const copied = value => JSON.parse(JSON.stringify(value));

/**
 * The game's state as stored: { skill (0 to 1, or null before the first round), losses, wins, tutorialDone }, and `game` and
 * `seats` (plain objects) while a round of "Fjölspil" is kept, the seats only with a game; or null.
 */
function eittOf(value) {
  if (!value || typeof value !== 'object') return null;
  const skill = Number.isFinite(value.skill) && value.skill >= 0 && value.skill <= 1 ? value.skill : null;
  const game = objectOf(value.game);
  const seats = game ? objectOf(value.seats) : null;
  return { skill, losses: count(value.losses), wins: count(value.wins), tutorialDone: value.tutorialDone === true, ...(game && { game }), ...(seats && { seats }) };
}

/** "Veiddu"'s state as stored: the same shape as Eitt!'s (eittOf), for Uggeðla's game; or null. */
const veidduOf = eittOf;

/**
 * The fossil collection as stored: { found } with the ids of the kinds found, in the order they came, and what else the
 * game keeps: `game` (the game under way, a plain object: game.js validates it), `intro` and `hello` (true once said) and
 * `played` (true once a game has been kept); or null.
 */
function halsOf(value) {
  if (!value || typeof value !== 'object') return null;
  const game = value.game && typeof value.game === 'object' && !Array.isArray(value.game) ? value.game : null;
  return { found: idsOf(value.found), ...(game && { game }), ...(value.intro === true && { intro: true }), ...(value.hello === true && { hello: true }), ...(value.played === true && { played: true }) };
}

const STICKER_GAMES = ['hals', 'junior', 'sloedla', 'minnisspil'];

/** Stickers won in the other minigames (Eitt! and Veiddu keep theirs in eitt.wins and veiddu.wins); or null when none yet. */
function stickersOf(value) {
  if (!value || typeof value !== 'object') return null;
  const kept = {};
  for (const game of STICKER_GAMES) {
    const n = count(value[game]);
    if (n) kept[game] = n;
  }
  return Object.keys(kept).length ? kept : null;
}

/**
 * Tells the book over an iframe game ({ type: 'mosi:sticker', game }) that a round was won, or records it directly in
 * localStorage when the game is played on its own tab. Never throws.
 */
export function awardSticker(game, win = globalThis.window, ticket = null) {
  if (!STICKER_GAMES.includes(game)) return;
  try {
    if (win && win.parent && win.parent !== win) {
      win.parent.postMessage({ type: 'mosi:sticker', game, ...(ticket && { ticket }) }, win.location.origin);
      return;
    }
  } catch {
    // fall back to localStorage
  }
  try {
    if (standaloneGeneration === generationOf(defaultStorage(), 'mosi-remake-v1')) createSave().addSticker(game, ticket);
  } catch {
    // storage blocked
  }
}

export const CONCERT_TITLES = {
  sloedla: 'Lag Slóeðlu', 'stattu-upp': 'Stattu upp', froskadjamm: 'Froskadjamm', 'jordin-hristist': 'Jörðin hristist!',
  'upp-med-vaengina': 'Upp með vængina!',
  'eg-bid-eftir-ther': 'Ég bíð eftir þér',
};

// A ticket is the child's best concert for a song, independent of how long the arrangement was.
export function concertTickets(values) {
  const found = [];
  for (const t of Array.isArray(values) ? values : []) {
    if (typeof t?.song !== 'string' || !Object.hasOwn(CONCERT_TITLES, t.song) || !Number.isInteger(t.stars) || t.stars < 1 || t.stars > 5 ||
        !Number.isFinite(t.share) || t.share < 0 || !Number.isInteger(t.best) || t.best < 0) continue;
    const ticket = { song: t.song, stars: t.stars, share: Math.min(1, t.share), best: Math.min(10000, t.best) };
    const i = found.findIndex(x => x.song === t.song);
    if (i === -1) found.push(ticket);
    else {
      const prev = found[i];
      if (ticket.stars > prev.stars || ticket.stars === prev.stars && ticket.share > prev.share) found[i] = ticket;
      found[i].best = Math.max(prev.best, ticket.best);
    }
  }
  return found.sort((a, b) => b.stars - a.stars || b.share - a.share);
}

/**
 * `get()` is a copy of { stars, findings, seen, places }, each a list of ids in the order they came. `addStar(id)`,
 * `addFinding(id)`, `addSeen(id)` and `addPlace(id)` keep an id once however often they are called, and say whether it was new.
 * `getEitt()` is a copy of the card game's { skill, losses, wins, tutorialDone, game, seats } (skill null before the first
 * round; game and seats deep copies of the round of "Fjölspil" kept, or null), and `setEitt(changes)` keeps what it is given and
 * leaves the rest as it was (game: null forgets the round kept, its seats with it).
 * `getVeiddu()` and `setVeiddu(changes)` are the same for "Veiddu", Uggeðla's card game: { skill, losses, wins, tutorialDone, game, seats },
 * kept in the same way and apart from Eitt!'s.
 * `getHals()` is a copy of the fossil collection, { found }, and `addHalsFound(kind)` adds a kind of fossil, once however
 * often it is called, and says whether it was new (get() leaves the collection out, so its shape stays the same).
 * `getHalsPlay()` is { game, intro, hello, played }: the game left under way (or null), whether the intro and the hello have
 * been said, and whether a game has ever been kept; `setHalsPlay(changes)` keeps what it is given (game: null forgets the game)
 * and leaves the rest as it was. `played` is set by any call while a game is kept, before it or after it (or by played: true),
 * and nothing clears it: a game won, "Nýr leikur" and a game forgotten leave it.
 */
export function createSave(storage = defaultStorage(), key = 'mosi-remake-v1') {
  const data = { stars: [], findings: [], seen: [], places: [] }; // all there is when the storage does not work
  let eitt = null; // the card game's, once a round has been played
  let veiddu = null; // Uggeðla's card game's, once a round has been played
  let hals = null; // the fossil collection, once the first fossil has been found
  let stickers = null; // stickers won in Háls og hali, Litla Yatzy, Söngur Slóeðlu and Saman getum við það!
  let valley = null; // Last safe landing in chapter 3. Older saves have none.
  let tune = []; // Animal keys in Tjörnin mín. Never audio from the microphone.
  let tuneBackup = []; // The last score cleared by the child, never played by the story.
  let constellation = [];
  let tickets = [];
  let lastGame = null, reunionAt = 0;
  let lastRaw = null; // last JSON string read from or written to `storage`, to detect cross-tab/iframe writes
  let storageWritable = true; // cleared if storage refuses/ignores writes (quota full or read-only mock)
  let generation = null;

  function applyStored(stored, preserve = null) {
    if (!stored || typeof stored !== 'object') return;
    for (const list of ['stars', 'findings', 'seen', 'places']) {
      const ext = idsOf(stored[list]);
      data[list] = preserve === list ? idsOf([...ext, ...data[list]]) : idsOf([...data[list], ...ext]);
    }
    if (preserve !== 'eitt') {
      const ext = eittOf(stored.eitt);
      if (ext) eitt = ext;
    }
    if (preserve !== 'veiddu') {
      const ext = veidduOf(stored.veiddu);
      if (ext) veiddu = ext;
    }
    if (preserve !== 'hals') {
      const ext = halsOf(stored.hals);
      if (ext) hals = ext;
    } else if (stored.hals) {
      const ext = halsOf(stored.hals);
      if (ext?.found.length) hals = halsOf({ ...hals, found: idsOf([...ext.found, ...(hals?.found ?? [])]) });
    }
    if (preserve !== 'stickers') {
      const ext = stickersOf(stored.stickers);
      if (ext) stickers = ext;
    }
    if (preserve !== 'valley') valley = typeof stored.valley === 'string' ? stored.valley : null;
    if (preserve !== 'lastGame') lastGame = gameOf(stored.lastGame);
    if (preserve !== 'reunionAt') reunionAt = count(stored.reunionAt);
    if (preserve !== 'tune') {
      tune = pondTune(stored.tune);
      tuneBackup = pondTune(stored.tuneBackup);
    }
    if (preserve !== 'constellation') constellation = starPoints(stored.constellation);
    tickets = concertTickets([...tickets, ...concertTickets(stored.tickets)]);
  }

  function sync(preserve = null) {
    if (!storageWritable) return;
    try {
      const raw = storage?.getItem(key);
      if (generationOf(storage, key) !== generation || (raw == null && lastRaw !== null)) {
        storageWritable = false; // this tab can keep playing in memory, but it no longer owns the save
        return;
      }
      if (typeof raw !== 'string' || raw === lastRaw) return;
      lastRaw = raw;
      applyStored(JSON.parse(raw), preserve);
    } catch {
      // storage unreadable or invalid JSON: keep in-memory state
    }
  }

  // Initial read from storage
  try {
    generation = generationOf(storage, key);
    const raw = storage?.getItem(key);
    if (typeof raw === 'string') {
      lastRaw = raw;
      const stored = JSON.parse(raw);
      if (stored && typeof stored === 'object') {
        data.stars = idsOf(stored.stars);
        data.findings = idsOf(stored.findings);
        data.seen = idsOf(stored.seen); // none in a save from before the book
        data.places = idsOf(stored.places); // none in a save from before the map
        eitt = eittOf(stored.eitt); // none in a save from before the game
        veiddu = veidduOf(stored.veiddu); // none in a save from before Veiddu
        hals = halsOf(stored.hals); // none in a save from before the fossils
        stickers = stickersOf(stored.stickers);
        valley = typeof stored.valley === 'string' ? stored.valley : null;
        lastGame = gameOf(stored.lastGame);
        reunionAt = count(stored.reunionAt);
        tune = pondTune(stored.tune);
        tuneBackup = pondTune(stored.tuneBackup);
        constellation = starPoints(stored.constellation);
        tickets = concertTickets(stored.tickets);
      }
    }
  } catch {
    // nothing stored, or nothing that can be read: start empty
  }

  function write(section = null) {
    // Merge any external iframe/tab writes before persisting so we never silently clobber another window's progress.
    sync(section);
    if (!storageWritable) return;
    try {
      const nextRaw = JSON.stringify({ ...data, ...(tickets.length && { tickets }), ...(constellation.length && { constellation }),
        ...(lastGame && { lastGame }), ...(reunionAt && { reunionAt }),
        ...(tune.length && { tune }), ...(tuneBackup.length && { tuneBackup }),
        ...(valley && { valley }), ...(eitt && { eitt }), ...(veiddu && { veiddu }), ...(hals && { hals }), ...(stickers && { stickers }) });
      if (generationOf(storage, key) !== generation) {
        storageWritable = false;
        return;
      }
      storage?.setItem(key, nextRaw);
      // Confirm storage retained the write; read-only/no-op/quota-full stores must not clobber live memory on next sync().
      if (storage && storage.getItem(key) === nextRaw) {
        lastRaw = nextRaw;
      } else if (storage) {
        storageWritable = false;
      }
    } catch (error) {
      storageWritable = false;
      if (error?.name === 'QuotaExceededError') console.warn('[save] storage quota exceeded; keeping save in memory');
    }
  }

  function add(list, id) {
    if (typeof id !== 'string' || !id) throw new TypeError(`A save keeps ids, which are names, not ${String(id)}`);
    sync();
    if (data[list].includes(id)) return false;
    data[list].push(id);
    write(list);
    return true;
  }

  const getCardGame = state => ({
    skill: state?.skill ?? null,
    losses: state?.losses ?? 0,
    wins: state?.wins ?? 0,
    tutorialDone: state?.tutorialDone ?? false,
    game: state?.game ? copied(state.game) : null,
    seats: state?.seats ? copied(state.seats) : null,
  });
  const mergeCardGame = (current, changes) => {
    const next = { ...current, ...changes };
    if ('game' in changes) next.game = changes.game ? copied(changes.game) : null;
    if ('seats' in changes) next.seats = changes.seats ? copied(changes.seats) : null;
    return eittOf(next) ?? eittOf({});
  };

  return {
    get currentStory() {
      try { return generationOf(storage, key) === generation; }
      catch { return true; }
    },
    get: () => { sync(); return { stars: [...data.stars], findings: [...data.findings], seen: [...data.seen], places: [...data.places] }; },
    addStar: id => add('stars', id),
    addFinding: id => add('findings', id),
    addSeen: id => add('seen', id),
    addPlace: id => add('places', id),
    getLastGame() { sync(); return lastGame; },
    setLastGame(id) {
      sync();
      if (!gameOf(id) || id === lastGame) return;
      lastGame = id;
      write('lastGame');
    },
    getReunionAt() { sync(); return reunionAt; },
    setReunionAt(at) {
      sync();
      if (!count(at) || at === reunionAt) return;
      reunionAt = at;
      write('reunionAt');
    },
    getValley() { sync(); return valley; },
    getTune() { sync(); return [...tune]; },
    getTuneBackup() { sync(); return [...tuneBackup]; },
    setTune(notes, backup) {
      tune = pondTune(notes);
      tuneBackup = pondTune(backup);
      write('tune'); // one write for clearing the score and retaining its copy
    },
    getConstellation() { sync(); return starPoints(constellation); },
    setConstellation(points) { constellation = starPoints(points); write('constellation'); },
    setValley(point) {
      sync();
      if (point === valley) return;
      valley = typeof point === 'string' ? point : null;
      write('valley');
    },
    getEitt: () => { sync(); return getCardGame(eitt); },
    setEitt(changes = {}) {
      sync();
      eitt = mergeCardGame(eitt, changes);
      write('eitt');
    },
    getVeiddu: () => { sync(); return getCardGame(veiddu); },
    setVeiddu(changes = {}) {
      sync();
      veiddu = mergeCardGame(veiddu, changes);
      write('veiddu');
    },
    getHals: () => { sync(); return { found: [...(hals?.found ?? [])] }; },
    addHalsFound(kind) {
      if (typeof kind !== 'string' || !kind) throw new TypeError(`A save keeps ids, which are names, not ${String(kind)}`);
      sync();
      if (hals?.found.includes(kind)) return false;
      hals = { ...hals, found: [...(hals?.found ?? []), kind] };
      write('hals');
      return true;
    },
    getHalsPlay: () => {
      sync();
      return {
        game: hals?.game ? copied(hals.game) : null,
        intro: hals?.intro === true,
        hello: hals?.hello === true,
        played: hals?.played === true,
      };
    },
    setHalsPlay(changes = {}) {
      sync();
      const next = { ...hals, found: hals?.found ?? [] };
      if ('game' in changes) next.game = changes.game ? copied(changes.game) : null;
      if ('intro' in changes) next.intro = changes.intro === true;
      if ('hello' in changes) next.hello = changes.hello === true;
      if (changes.played === true || hals?.game || next.game) next.played = true; // a game kept has been played, for good
      hals = halsOf(next);
      write('hals');
    },
    getStickers: () => {
      sync();
      return {
        hals: stickers?.hals ?? 0,
        junior: stickers?.junior ?? 0,
        sloedla: stickers?.sloedla ?? 0,
        minnisspil: stickers?.minnisspil ?? 0,
      };
    },
    setStickers(changes = {}) {
      sync();
      stickers = stickersOf({ ...stickers, ...changes });
      write('stickers');
    },
    getTickets() { sync(); return concertTickets(tickets); },
    addSticker(game, ticket = null) {
      if (!STICKER_GAMES.includes(game)) throw new TypeError(`Unknown sticker game ${String(game)}`);
      sync();
      if (game === 'sloedla' && ticket) tickets = concertTickets([...tickets, ticket]);
      stickers = stickersOf({ ...stickers, [game]: (stickers?.[game] ?? 0) + 1 });
      write('stickers');
    },
  };
}

// 'hatid' records the lift. The story is complete only after the last two chimes.
export const STORY_COMPLETE = 'story-complete';

// Keep the drawing independent of the screen size and of the parent book's save.
export function starPoints(points) {
  if (!Array.isArray(points)) return [];
  return points.filter(p => Array.isArray(p) && p.length === 2 &&
    p.every(v => Number.isFinite(v) && v >= 0 && v <= 1))
    .slice(0, 16).map(([x, y]) => [x, y]);
}

export const FESTIVAL = Object.freeze({
  stars: 'festival-night', party: 'festival-concert', seventh: 'festival-thanks', ride: 'festival-flight',
});

// Arm the farewell before the star can enter the book. Old stars, and new
// replays of a completed chapter, must never acquire a new obligation.
export const GLADE = Object.freeze({ invitation: 'glade-invited', answered: 'glade-answered' });
export const FERRY = Object.freeze({
  invitation: 'ferry-invited', landed: 'ferry-landed', answered: 'ferry-answered',
});

export function gladeCheckpoint({ stars = [], seen = [] }) {
  return stars.includes('k1_kambedla') && seen.includes(GLADE.invitation) && !seen.includes(GLADE.answered)
    ? 'invite' : null;
}

export function ferryCheckpoint({ stars = [], seen = [] }) {
  if (!stars.includes('k2_uggedla') || !seen.includes(FERRY.invitation) || seen.includes(FERRY.answered)) return null;
  return seen.includes(FERRY.landed) ? 'invite' : 'ferry';
}

// Her star lands before the climb. Only a run that began on this version can
// have an unfinished ascent. Older six-star saves still open the festival.
export const MOUNTAIN = Object.freeze({
  ford: 'mountain-ford', slope: 'mountain-slope', prints: 'mountain-prints',
  call: 'mountain-call', meet: 'mountain-meet', climb: 'mountain-climb', top: 'mountain-top',
});

export function mountainCheckpoint({ stars = [], seen = [] }) {
  if ([MOUNTAIN.top, 'hatid', STORY_COMPLETE].some(id => seen.includes(id))) return null;
  if (stars.includes('k6_gramedla')) return seen.includes(MOUNTAIN.climb) ? 'climb' : null;
  return ['meet', 'call', 'prints', 'slope', 'ford'].find(k => seen.includes(MOUNTAIN[k])) ?? null;
}

// Monotonic milestones. A star from before this sequence existed still counts as a
// completed chapter. A map replay never puts the original journey on hold again.
export const FLIGHT = Object.freeze({
  invitation: 'flight-invited', boarded: 'flight-boarded', landed: 'flight-landed', finished: 'flight-finished',
});

export function flightCheckpoint({ stars = [], seen = [] }) {
  if (!stars.includes('k4_flugedla') || stars.includes('k5_sloedla') ||
      !seen.includes(FLIGHT.invitation) || seen.includes(FLIGHT.finished)) return null;
  return seen.includes(FLIGHT.landed) ? 'pool' : seen.includes(FLIGHT.boarded) ? 'flight' : 'board';
}

// The third star lands at Spegilvatn before the return to the lookout. "lake" covers the
// frame between the book writing the star and the chapter writing its next landing.
export function valleyUnfinished(save, stars = save.get().stars) {
  return !stars.includes('k4_flugedla') && ['lake', 'lookout'].includes(save.getValley?.());
}

export const TUNE_LENGTH = 16;
const pondTune = notes => Array.isArray(notes)
  ? notes.filter(n => Number.isInteger(n) && n >= 0 && n < 5).slice(0, TUNE_LENGTH) : [];

// Monotonic markers keep the journal, map and a second open tab in agreement.
// Saves from before the pond had checkpoints already finished with their star.
export const POND = Object.freeze({
  phrases: ['pond-duet', 'pond-trio', 'pond-quartet', 'pond-choir'],
  concert: 'pond-concert', thanks: 'pond-thanks', heard: 'pond-heard',
  invitation: 'pond-invited', answered: 'pond-answered',
});
export function pondCheckpoint({ stars = [], seen = [] }) {
  if (stars.includes('k6_gramedla') || seen.includes(POND.heard)) return null;
  if (stars.includes('k5_sloedla')) {
    if (seen.includes(POND.invitation) && !seen.includes(POND.answered)) return 'invite';
    return seen.includes(POND.thanks) ? 'west' : null;
  }
  if (seen.includes(POND.thanks)) return 'star';
  if (seen.includes(POND.concert)) return 'concert';
  const completed = POND.phrases.findLastIndex(id => seen.includes(id)) + 1;
  return completed || null;
}

/**
 * The chapter a page plays when its address names none (main.js), from the stars the child has: chapter 1 through Kambeðla's
 * invitation to play, then chapter 2 through Uggeðla's ferry and invitation, then chapter 3 until Þórseðla's star and farewell, then
 * chapter 4 through Flugeðla's flight and the horn at the pool, then chapter 5 until Slóeðla's (k5_sloedla), then chapter 6 until Grameðla's
 * (k6_gramedla), then the festival (hatid) until Egill's ascent is complete. A child who left during the song can still finish
 * the story from the festival. After the ending the last numbered chapter is available again. A save from the old chapter 2,
 * which has Þórseðla's star but not Uggeðla's, plays the new chapter 2 and meets Uggeðla; nothing in it is lost. A star won out of
 * order never skips a chapter: Grameðla's without Slóeðla's still plays chapter 5.
 */
export function defaultChapter(save) {
  const { stars, seen } = save.get();
  if (!stars.includes('k1_kambedla') || gladeCheckpoint({ stars, seen })) return 'kafli1';
  if (!stars.includes('k2_uggedla') || ferryCheckpoint({ stars, seen })) return 'kafli2';
  if (!stars.includes('k2_thorsedla') || valleyUnfinished(save, stars)) return 'kafli3';
  if (!stars.includes('k4_flugedla') || flightCheckpoint({ stars, seen })) return 'kafli4';
  if (!stars.includes('k5_sloedla') || pondCheckpoint({ stars, seen })) return 'kafli5';
  return stars.includes('k6_gramedla') && !mountainCheckpoint({stars, seen}) &&
    !(seen ?? []).includes(STORY_COMPLETE) ? 'hatid' : 'kafli6';
}

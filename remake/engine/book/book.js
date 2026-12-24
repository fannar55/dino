import { pressable, reducedMotion } from './fx.js';
import { pictureButton, gamePictures } from './picture.js';
import { CONCERT_TITLES } from '../save.js';
import { createKeepsakes } from './keepsakes.js';
import { createDiscoveries } from './discoveries.js';
import { createDiscoverySpread } from './discovery-spread.js';
import { ICONS } from './icons.js';
import { createZoom } from './zoom.js';
import { createCardViewer } from './card-viewer.js';
import { createBookFriends } from './book-friends.js';
import { createAnimalsPage } from './animals-page.js';
import { isUnlocked, bookState } from './cards.js';
import { renderMap, MAP_PICTURES } from './map-page.js';
import { createMapAsk } from './map-ask.js';
import { createContents } from './contents-page.js';
import { chapterAsked, hasAllChapterStars, storyComplete, STORY_COMPLETE } from './map-chapters.js';
import { placeHue } from '../scene/journal-data.js';
import { createMuseumPage } from './museum-page.js';
import { BOOK_VIDEOS, BOOK_3D, BOOK_SHOWS, FRIEND_CLIPS, createVideosPage, isVideoUnlocked, videoSeenId } from './videos.js';
import { createVideoPlayer } from './video-player.js';
import { createFavourite } from './favourite.js';
import { createShowPlayer } from './show-player.js';
import { validateGame } from '../hals/rules.js';
import { restoreSolo } from '../yatzy-junior/rules.js';

// The living book (spec sections 3.1 and 4): Egill's journal opened over the paused game as a full-screen, illustrated two-page
// spread, with Task 1's look (book.css). This is its shell: the spread, the ribbons that turn between its pages, the close, and the
// open and close that grow it out of the journal's button and shrink it back in.
//
// The ribbons are Risaeðlur, Dýrin, Leikir, Kortið, Safnið, Myndbönd and Kaflar.
// The contents show earned stars and the next chapter, following the map's checkpoints. Each ribbon
// has a leaf (.book-leaf[data-tab]) of two pages, each with a .book-tiles box for what the page shows. The Risaeðlur leaf, first, is
// the animals page (animals-page.js) over the dinosaur cards (cards.js, group 'dinosaur'): seven tiles, four on the left page and
// three on the right, Mosi, Kambeðla and the five friends in order. A friend the child has met (her star, or her place on the map,
// cards.js unlock) is in colour, and "Nýtt!" until tapped. Her card opens over the spread when it has pages (Mosi's, Kambeðla's); a
// friend whose card is not written yet (a teaser) opens none, and her tap has Mosi say his map line about her (k2_mosi_map_<id>). A
// friend not met is a dark silhouette with a "?", which wiggles, and Mosi says "Hana hittum við seinna!" (book_mosi_later). The Risaeðlur
// ribbon's icon is Mosi's render. The Dýrin ribbon has a leaf for each spread of the animal cards (cards.js, group 'animal': chapter
// 1's animals on the first, the Fen's on the second), the animals page's again, whose tiles open a card (card-viewer.js) over the
// spread, and a card's picture zooms (zoom.js). A dog-eared corner turns to the next spread, on the right page's outer corner (the
// lower page's, on a tablet held upright), and one on the left turns back, with the ribbons' page turn and its sound; the corner on
// shows once an animal of a later spread is found, so chapter 1's book is as it was. The Dýrin ribbon remembers no spread between
// opens. A tap can jump to an unread spread. An explicit find (open's `find`, the journal's newest find) takes priority and
// its tile nods. Open's `nod` (a card's id, the dinosaur or animal) nods that tile on the page the book shows, once the
// book has grown. Only earned games appear on the two Leikir pages. Their pictures follow the player from
// the invitation into the book. Wins and concert tickets share the collection with fossils.
// The Kortið leaf is the map (map-page.js): the forest and the Fen painted across the spread, the trail the child has travelled drawn
// along it in ink (each piece draws itself in the first time the page is on view), with a slot for each of the six friends that
// fills with the friend's sticker once found and wears a star once done; a tap on a filled one has Mosi say its name and a
// sentence (k2_mosi_map_<id>), an empty one only taps. The Fen has no slot and no name on the map: its painted reed is the Fen.
// The place of a chapter the child can go to (map-chapters.js: a finished chapter's, which twinkles in gold, and the place the story
// has come to while an older chapter is played) asks instead, "Viltu fara í kafla 2?", on a card with "Já!" and "Nei" (map-ask.js),
// Mosi saying it aloud; a yes hands the chapter to onChapter (main.js goes to its page), a no puts the card away.
// The Safnið leaf is the fossil collection, Steingervingasafn, which museum-page.js makes: the eight finds of "Háls og hali" as
// taped stickers, a found one new ("Nýtt!") until tapped, a tap opening its card when the book has one, and a full collection
// celebrated once. The Safnið ribbon wears a small "Nýtt!" (.ribbon-new) while a fossil is new. The celebration is for a book the
// child holds only: it runs when the child opens the book on Safnið, or turns to it (see "Who holds it").
//
// Who holds it. A book the child opens (the journal's button) holds the game: onPause(true) as it opens and onPause(false) when it
// is shut, however it is shut. A book a script opens (the chapter's last scene) holds nothing, so the scene's last line plays on,
// until the child's first touch inside it, other than its close, makes it the child's: onPause(true) then, and onPause(false) when
// it is shut. So the narrator, who reads only in a book the child holds, never talks over a chapter line or the music.
//
// Motion is transform and opacity only, through the Web Animations API: the spread grows from the button's little book and shrinks
// back into it, and a ribbon turns the page, the old one folding up over the spine and the new one folding down on the other side.
// A fast second tap cuts the motion under way short and starts its own from there. Where the page has no animations, or the tablet
// asks for less motion, the book opens and turns at once (it fades in and out).

const TABS = ['dinosaurs', 'animals', 'games', 'map', 'fossils', 'videos', 'contents'];
const LABELS = { dinosaurs: 'Risaeðlur', animals: 'Dýrin', games: 'Leikir', map: 'Kortið', fossils: 'Safnið', videos: 'Myndbönd', contents: 'Kaflar', discovery: 'Nýtt í bókinni' };
const festivalOpen = state => hasAllChapterStars(state.stars) &&
  (state.seen.includes('hatid') || state.seen.includes(STORY_COMPLETE));
const DINOSAUR_FIND_ME = 'book_mosi_later'; // Mosi, for a dinosaur not met yet: "Hana hittum við seinna!"
const MOSI_RIBBON_PICTURE = new URL('../../assets/book/images/mosi-render-thumb.webp', import.meta.url).href; // the Risaeðlur ribbon's icon
const EITT_STAR = 'k1_kambedla'; // the star that opens "Eitt!": Kambeðla's
const EITT_SEEN = 'eitt'; // kept in the save's seen list once the game has been opened, so the tile is new no more
export const VEIDDU_STAR = 'k2_uggedla'; // the star that opens "Veiddu": Uggeðla's (chapter 2's friend; the chapter adds it)
const VEIDDU_SEEN = 'veiddu'; // kept in the save's seen list once the game has been opened, so its tile is new no more
const STICKERS_SHOWN = 20; // the sticker page holds this many; a child who has won more sees the count
const STICKERS_EACH = 5; // and when it is full, a game that has won keeps up to this many of its stickers on it
const STICKER_KINDS = [
  { game: 'eitt', cls: 'book-sticker', one: 'kambeðlulímmiði', many: 'kambeðlulímmiðar', read: save => save.getEitt?.().wins ?? 0 },
  { game: 'veiddu', cls: 'book-sticker uggedla', one: 'uggeðlulímmiði', many: 'uggeðlulímmiðar', read: save => save.getVeiddu?.().wins ?? 0 },
  { game: 'hals', cls: 'book-sticker thorsedla', one: 'þórseðlulímmiði', many: 'þórseðlulímmiðar', read: save => save.getStickers?.().hals ?? 0 },
  { game: 'yatzy-junior', cls: 'book-sticker mosi', one: 'mosalímmiði', many: 'mosalímmiðar', read: save => save.getStickers?.().junior ?? 0 },
  { game: 'sloedla', cls: 'book-sticker sloedla', one: 'slóeðlulímmiði', many: 'slóeðlulímmiðar', read: save => save.getStickers?.().sloedla ?? 0 },
  { game: 'minnisspil', cls: 'book-sticker flugedla', one: 'flugeðlulímmiði', many: 'flugeðlulímmiðar', read: save => save.getStickers?.().minnisspil ?? 0 },
];

function stickersShown(counts, max = STICKERS_SHOWN, each = STICKERS_EACH) {
  const total = counts.reduce((sum, n) => sum + n, 0);
  if (total <= max) return counts.slice();
  const active = counts.filter(n => n > 0).length;
  const floor = Math.min(each, Math.floor(max / active));
  let remaining = max;
  return counts.map((n, i) => {
    if (!n) return 0;
    let reserved = 0;
    for (let j = i + 1; j < counts.length; j++) reserved += Math.min(counts[j], floor);
    const take = Math.min(n, Math.max(0, remaining - reserved));
    remaining -= take;
    return take;
  });
}
const KAMBEDLA_PICTURE = new URL('../../assets/book/images/kambedla-render.webp', import.meta.url).href;
const UGGEDLA_PICTURE = new URL('../../assets/book/images/uggedla-render.webp', import.meta.url).href;
const THORSEDLA_PICTURE = new URL('../../assets/eitt/brontosaurus.webp', import.meta.url).href;
const MOSI_PICTURE = new URL('../../assets/eitt/mosi.webp', import.meta.url).href;
export const MINNISSPIL_STAR = 'k4_flugedla'; // the star that opens "Saman getum við það!": Flugeðla's (chapter 4's friend)
const MINNISSPIL_SEEN = 'minnisspil'; // kept in the save's seen list once the game has been opened, so its tile is new no more
const FLUGEDLA_PICTURE = new URL('../../assets/eitt/pteranodon.webp', import.meta.url).href; // the art the map has for her
export const HALS_STAR = 'k2_thorsedla'; // the star that opens "Háls og hali": Þórseðla's (spec section 7)
const HALS_SEEN = 'hals'; // kept in the save's seen list once the game has been opened, so its tile is new no more
const JUNIOR_SEEN = 'yatzy-junior'; // kept in the save's seen list once Litla Yatzy has been opened
export const SLOEDLA_STAR = 'k5_sloedla'; // the star that opens "Söngur Slóeðlu": Slóeðla's (chapter 5)
const SLOEDLA_SEEN = 'sloedla-play'; // 'sloedla' belongs to her dinosaur card, which can be read independently
const SLOEDLA_PICTURE = new URL('../../assets/eitt/parasaurolophus.webp', import.meta.url).href;
const GAME_TILES = [
  {
    id: 'yatzy-junior', friend: 'mosi', name: 'Litla Yatzy', seen: JUNIOR_SEEN, hue: '#868862', picture: MOSI_PICTURE,
    ariaOpen: 'Litla Yatzy við Mosa', isOpen: () => true, ribbonNew: false, lockable: false,
  },
  {
    id: 'eitt', friend: 'kambedla', name: 'Eitt!', seen: EITT_SEEN, hue: '#8f6aa3', picture: KAMBEDLA_PICTURE,
    ariaOpen: 'Eitt!, spil við Kambeðlu', ariaLocked: 'Eitt! (opnast með stjörnu Kambeðlu)',
    isOpen: state => state.stars.includes(EITT_STAR), ribbonNew: true, lockable: true,
  },
  {
    id: 'veiddu', friend: 'uggedla', name: 'Veiddu', seen: VEIDDU_SEEN, hue: '#47908a', picture: UGGEDLA_PICTURE,
    ariaOpen: 'Veiddu, spil við Uggeðlu', ariaLocked: 'Veiddu (opnast með stjörnu Uggeðlu)',
    isOpen: state => state.stars.includes(VEIDDU_STAR), ribbonNew: true, lockable: true,
  },
  {
    id: 'hals', friend: 'thorsedla', name: 'Háls og hali', seen: HALS_SEEN, hue: '#e9b14d', picture: THORSEDLA_PICTURE,
    ariaOpen: 'Háls og hali, spil við Þórseðlu', ariaLocked: 'Háls og hali (opnast með stjörnu Þórseðlu)',
    isOpen: (state, save) => halsOpen(save), ribbonNew: true, lockable: true,
  },
  {
    id: 'minnisspil', friend: 'flugedla', name: 'Saman getum við það!', seen: MINNISSPIL_SEEN, hue: '#dc8090', picture: FLUGEDLA_PICTURE,
    ariaOpen: 'Saman getum við það!, minnisspil Flugeðlu',
    isOpen: state => state.stars.includes(MINNISSPIL_STAR), ribbonNew: true, lockable: false,
  },
  {
    id: 'sloedla', friend: 'sloedla', name: 'Söngur Slóeðlu', seen: SLOEDLA_SEEN, hue: '#6793d0', picture: SLOEDLA_PICTURE,
    ariaOpen: 'Söngur Slóeðlu, tónlistarleikur', ariaLocked: 'Söngur Slóeðlu (opnast með stjörnu Slóeðlu)',
    isOpen: state => state.stars.includes(SLOEDLA_STAR), ribbonNew: true, lockable: false,
  },
];
const OPEN_MS = 460;
const CLOSE_MS = 340;
const FADE_MS = 160; // the open and close with less motion
const TURN_MS = 560; // both halves of a page turn
const SAFETY_MS = 120; // fallback when a throttled Android tab drops WAAPI onfinish
const OPEN_EASE = 'cubic-bezier(.2, .9, .3, 1.12)'; // out of the button, a little past full size and back, like a game's window
const CLOSE_EASE = 'cubic-bezier(.55, 0, .8, .25)';
const PERSPECTIVE = 'perspective(2400px)';
// A page's corner turned up, the page under it peeping out, with the card's big arrow on it (book.css .spread-turn); the corner
// back is the same, mirrored.
const CORNER_SVG = '<svg class="corner-curl" viewBox="0 0 100 100" aria-hidden="true"><path class="corner-under" d="M100 20L20 100H100Z"/>'
  + '<path class="corner-flap" d="M100 20C76 24 52 28 30 30C28 52 24 76 20 100Z"/><path class="corner-crease" d="M97 23L23 97"/></svg>';

/**
 * Whether "Háls og hali" is open: with Þórseðla's star in the `save`, or once a game of it has been played (the save's
 * hals.played, which nothing clears: once open, it stays open, the owner on 22 October), or, in a save from before that mark,
 * while it keeps a game under way that engine/hals/game.js would go on with (valid, with its setup, and nobody has won). The
 * tile asks it, and so does main.js before it builds the board on the Leikir page.
 */
export function halsOpen(save) {
  const play = save.getHalsPlay?.();
  if (save.get().stars.includes(HALS_STAR) || play?.played) return true;
  return hasBoardRound(play?.game);
}

function hasBoardRound(kept) {
  if (!kept) return false;
  try {
    if (validateGame(kept) && kept.winner === null) return true;
    if (kept.state && kept.setup && validateGame(kept.state) && kept.state.winner === null) return true;
    return false;
  } catch {
    return false;
  }
}

/**
 * The book in `doc`'s #book, over `cards` (parseCards), `media` (parseManifest), the 3D pages' `models` (parseModels) and the `save`, with the book's sound (`audio`,
 * createBookAudio). `onPause(paused)` holds the game; `onPlay('eitt' | 'veiddu' | 'hals' | 'yatzy-junior' | 'minnisspil')` opens a game from the Leikir page;
 * `onShow(open)` is told when a "3D myndbönd" show (videos.js BOOK_3D) opens over the book in its show player (show-player.js) and when it
 * closes (main.js draws nothing meanwhile); `onTab(tab)` is told
 * the page an open book shows each time it opens or turns (main.js starts building "Háls og hali" on the Leikir page); `chapterId` is the chapter
 * this page plays (null where it plays none: the lab) and `onChapter(id)` hears the child's yes to the map's question, with the chapter to go to
 * ('kafli2'); `win` is the window (less
 * motion, the screen's shape); `liveMap` makes the map's living layers (createLiveMap's signature, map-life.js: a test gives its own). Returns
 *   open(tab, by, { find, nod })  opens it on any of TABS, as the child's (by 'child', which
 *                      holds the game) or a script's (by 'script', which does not); an open book turns to the tab instead, and a child's
 *                      open makes it the child's. On the animals, `find` (a finding's id, the journal's newest) opens the spread of the
 *                      card it unlocks and nods its tile; without it the first spread. `nod` is a card's id (a dinosaur's, on
 *                      'dinosaurs'): its tile nods once the book has grown (or turned there)
 *   close()            shuts it, and stops the narration, the card and the zoom
 *   isOpen, tab        whether it is open, and the page it shows (or showed last)
 *   spread             the Dýrin spread shown (or shown last), from 1
 *   refresh()          shows what the save holds now (a star that has landed, an animal that has come)
 *   pictureOf(findId)  the thumbnail of the card that find unlocks (its tile's picture), or null
 *   openCard(id, page) shows a card with pages on the page of its group (the dinosaurs' or the animals'), from its own place, as a
 *                      tap on its tile would (the lab uses it)
 *   foundAgain(findId) the animal of a find the book has already was found again in a new place (the journal tells it): the next
 *                      time the child opens its card, it opens on the page that new place added (the card's refind, cards.js)
 *   cardViewer, zoom   the card and the zoom, for the lab and for probes
 *   mapAsk             the map's question card (map-ask.js), for the lab and for probes
 */
export function createBook(doc, { cards = [], media = new Map(), models = new Map(), save, audio = null, onPause = null, onPlay = null, isGameOpen = null, onShow = null, onVideo = null, onTab = null, chapterId = null, onChapter = null, win = globalThis.window, liveMap = null, confirmExit } = {}) {
  const root = doc.getElementById('book');
  if (!root) throw new Error('The book needs #book on the page (see index.html)');
  const make = (tag, className) => {
    const element = doc.createElement(tag);
    element.className = className;
    return element;
  };

  let isOpen = false;
  let holder = null; // 'child' or 'script', while it is open
  let tab = 'animals'; // the page it shows, and while it is shut the one it showed last
  let moving = null; // the open or close under way: { animations }
  let turning = null; // the page turn under way: { animations, pages }
  const dinosaurCards = cards.filter(card => card.group === 'dinosaur'); // the Risaeðlur page's: one spread, and no corners
  const animalCards = cards.filter(card => (card.group ?? 'animal') === 'animal'); // the Dýrin page's spreads
  const spreadNumbers = [...new Set(animalCards.map(card => card.spread ?? 1))].sort((a, b) => a - b);
  if (!spreadNumbers.length) spreadNumbers.push(1);
  let spreadIndex = 0; // the Dýrin spread shown: spreadNumbers[spreadIndex]

  // The ribbons, each a tab standing up out of the pages.
  const ribbonsEl = make('div', 'book-ribbons');
  ribbonsEl.setAttribute('role', 'tablist');
  const ribbons = new Map(TABS.map(name => {
    const ribbon = make('button', 'ribbon');
    ribbon.setAttribute('type', 'button');
    ribbon.setAttribute('role', 'tab');
    ribbon.setAttribute('data-tab', name);
    const icon = name === 'dinosaurs' ? `<img class="book-icon ribbon-pic" src="${MOSI_RIBBON_PICTURE}" alt="" draggable="false">` : ICONS[name];
    ribbon.innerHTML = `${icon}<span class="ribbon-label">${LABELS[name]}</span>`;
    ribbonsEl.append(ribbon);
    return [name, ribbon];
  }));

  // Each ribbon's leaf: a left and a right page (an upper and a lower one on a tablet held upright), each with its tiles' box. The
  // Dýrin ribbon has one for each spread of the cards, each with its corners: on to the next spread, and back to the one before.
  function makeLeaf(name) {
    const el = make('div', 'book-leaf');
    el.setAttribute('data-tab', name);
    const pages = ['left', 'right'].map(side => {
      const page = make('section', `book-page ${side}`);
      page.setAttribute('role', 'tabpanel');
      page.setAttribute('aria-label', LABELS[name]);
      page.append(make('div', 'book-tiles'));
      return page;
    });
    el.append(...pages);
    return { el, pages, tiles: pages.map(page => page.children[0]) };
  }
  const animalLeaves = spreadNumbers.map((spread, i) => {
    const leaf = makeLeaf('animals');
    leaf.el.setAttribute('data-spread', String(spread));
    leaf.corners = {};
    for (const [way, label, to] of [['prev', 'Fyrri dýr', i - 1], ['next', 'Fleiri dýr', i + 1]]) {
      if (to < 0 || to >= spreadNumbers.length) continue;
      const corner = make('button', `spread-turn ${way}`);
      corner.setAttribute('type', 'button');
      corner.setAttribute('aria-label', label);
      corner.innerHTML = `${CORNER_SVG}${ICONS.arrow}`;
      leaf.el.append(corner);
      leaf.corners[way] = corner;
    }
    return leaf;
  });
  const leaves = new Map(TABS.map(name => [name, name === 'animals' ? animalLeaves[0] : makeLeaf(name)]));
  // This is the inside cover, before the seven permanent tabs.
  leaves.set('discovery', makeLeaf('discovery'));
  const allLeaves = [...[...leaves.values()].filter(leaf => leaf !== animalLeaves[0]), ...animalLeaves];
  /** The leaf a ribbon shows now: its own, or for the Dýrin ribbon the spread's. */
  const leafOf = name => (name === 'animals' ? animalLeaves[spreadIndex] : leaves.get(name));

  // Reflow only when a game unlocks. Keeping the same buttons preserves focus,
  // earned badges and the identity of the last friend who greeted the player.
  const [gamesLeft, gamesRight] = leaves.get('games').tiles;
  const gameEntries = GAME_TILES.map(spec => {
    const tile = pictureButton(doc, { ...gamePictures[spec.id], label: spec.name, className: 'game-tile' });
    tile.setAttribute('data-game', spec.id);
    tile.setAttribute('aria-label', spec.ariaOpen);
    const badge = make('span', 'badge-new');
    badge.textContent = 'Nýtt!';
    badge.setAttribute('aria-hidden', 'true');
    const slot = make('div', 'game-slot');
    slot.append(tile);
    gamesLeft.append(slot);
    return { spec, tile, badge, slot };
  });
  const activity = (id, label, description) => {
    const tile = pictureButton(doc, { ...gamePictures[id], label,
      className: id === 'tjornin' ? 'pond-book' : 'pond-book festival-book' });
    tile.setAttribute('data-activity', id);
    tile.setAttribute('aria-label', label + ', ' + description);
    const badge = make('span', 'badge-new');
    badge.textContent = 'Nýtt!';
    badge.setAttribute('aria-hidden', 'true');
    tile.append(badge);
    const slot = make('div', 'game-slot');
    slot.append(tile);
    gamesRight.append(slot);
    return { tile, badge, slot };
  };
  const brook = activity('tjornin', 'Tjörnin mín', 'búðu til lag');
  const stage = activity('stjornusmidja', 'Stjörnuhátíðin', 'teiknaðu stjörnur og spilaðu lagið þitt');
  const { tile: pond, badge: pondBadge } = brook;
  const { tile: festival, badge: festivalBadge } = stage;
  const guide = make('img', 'game-guide');
  guide.alt = '';
  guide.src = new URL('../../assets/book/images/egill-render.webp', import.meta.url).href;
  guide.draggable = false;
  gamesRight.append(guide);
  const sheet = make('div', 'sticker-sheet');
  sheet.setAttribute('role', 'img');
  const tickets = make('div', 'concert-tickets');
  tickets.setAttribute('aria-label', 'Tónleikar Egils');
  const again = make('button', 'game-again');
  again.type = 'button';
  const cover = make('img', 'again-picture');
  cover.alt = '';
  cover.draggable = false;
  const label = make('span', 'again-copy');
  const prompt = make('strong', 'again-action');
  const title = make('span', 'again-name');
  const arrow = make('span', 'again-play');
  arrow.setAttribute('aria-hidden', 'true');
  arrow.innerHTML = ICONS.play;
  label.append(prompt, title);
  again.append(cover, label, arrow);
  let quickPlay = null;
  pressable(again, { audio, win, onTap: () => {
    if (quickPlay) playGame(quickPlay.id, quickPlay.options);
  } });
  gamesRight.append(again);
  let gameLayout = '';

  // Each content ribbon's own "Nýtt!", while a newly unlocked card, game, fossil or video has not been tapped yet (renderRibbonNew).
  const ribbonBadges = new Map(TABS.filter(name => name !== 'contents').map(name => {
    const badge = make('span', 'ribbon-new');
    badge.textContent = 'Nýtt!';
    badge.setAttribute('aria-hidden', 'true');
    return [name, badge];
  }));
  let unreadTabs = [];
  let notifyJournal = null;
  let suggestedVideo = null;

  const spine = make('div', 'book-spine');
  spine.setAttribute('aria-hidden', 'true');
  const closeEl = make('button', 'book-close chunky');
  closeEl.setAttribute('type', 'button');
  closeEl.setAttribute('aria-label', 'Loka bókinni');
  closeEl.innerHTML = ICONS.close;
  const spread = make('div', 'book-spread');
  spread.append(ribbonsEl, ...allLeaves.map(leaf => leaf.el), spine, closeEl);
  root.classList.add('book');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Landkönnuðabók Egils');
  root.replaceChildren(spread);
  const keepsakes = createKeepsakes(doc, {
    root, spread, save, audio, claim, onChange: () => renderRibbonNew(),
    onClose: () => shelf.resume(),
    press: (button, onTap) => pressable(button, { audio, win, sound: null, onTap }),
  });
  const friends = createBookFriends(doc, {
    root, win, audio, save, media, cards: dinosaurCards,
    reunionPage: animalLeaves[0].tiles[1],
    birdPage: leaves.get('dinosaurs').tiles[1],
  });
  root.hidden = true;

  // Registered before child players so Escape always closes the topmost active layer cleanly (zoom → show → video → card → book).
  let zoom = null;
  let cardViewer = null;
  let videosPage = null;
  let videoPlayer = null;
  let showPlayer = null;
  let mapAsk = null;
  win?.addEventListener?.('keydown', event => {
    if (event.defaultPrevented || event._bookHandled || !isOpen || event.key !== 'Escape') return;
    if (event.repeat) return;
    if (isGameOpen?.()) return;
    if (tutorialTarget !== null && tutorialTarget !== 'close') return;
    event._bookHandled = true;
    event.preventDefault?.();
    if (friends.front) friends.back();
    else if (keepsakes.isOpen) keepsakes.close();
    else if (zoom?.isOpen) zoom.close();
    else if (mapAsk?.isOpen) mapAsk.close();
    else if (showPlayer?.isOpen) showPlayer.requestClose();
    else if (videoPlayer?.isOpen) videoPlayer.back();
    else if (cardViewer?.isOpen) cardViewer.close();
    else if (!backInBook()) close();
  });

  // The card, the video player and the zoom lie over the spread (in #book, so the book's container units size them); the animals page fills the Dýrin
  // leaf with its tiles. A card that is shut tells the page, whose tile is no longer new.
  zoom = createZoom(doc, { audio, win, root });
  const favourite = createFavourite(win, () => {
    videoPlayer?.refresh();
    videosPage?.render();
    shelf.render();
  });
  const onWatchVideo = (video, fromRect) => {
    videoPlayer.close(true);
    videoPlayer.open(video, fromRect);
  };
  cardViewer = createCardViewer(doc, root, {
    media,
    models,
    videos: [...FRIEND_CLIPS, ...BOOK_VIDEOS], // a friend's card plays the friend's own clip
    save,
    audio,
    zoom,
    win,
    onWatch: onWatchVideo,
    onAsk: friends.ask,
    nextDiscovery: current => tab === 'discovery' ? newItems.find(item => item.kind !== 'card' || item.id !== current.id) : null,
    onFindMore: () => shelf.findMore(),
    onClose: () => { friends.close(); animals.render(); dinosaurs.render(); renderRibbonNew(); shelf.resume(); },
  });
  videoPlayer = createVideoPlayer(doc, root, {
    audio, win, favourite,
    onPlaying(video) {
      if (!save.addSeen(videoSeenId(video.id))) return;
      videosPage?.render();
      renderRibbonNew();
    },
    onOpen: () => onVideo?.(true),
    onClose: () => { onVideo?.(false); videosPage?.render(); renderRibbonNew(); shelf.resume(); },
  });
  // A "3D myndbönd" show plays in a frame of its own chapter over the open book (show-player.js); closing it is the Myndbönd page again.
  showPlayer = createShowPlayer(doc, root, {
    confirmExit,
    audio,
    win,
    onOpen: () => onShow?.(true),
    onClose: entry => {
      videosPage?.render();
      renderRibbonNew();
      onShow?.(false);
      if (entry.play) returnFromGame();
      else shelf.resume();
    },
  });
  // The new page on a familiar animal (the frog in the Fen) is its own
  // discovery. Keep it across chapter loads until the card is opened.
  const refound = new Set();
  const seen = save.get().seen ?? [];
  for (const { id } of animalCards) {
    if (seen.includes('refind:' + id) && !seen.includes('reread:' + id)) refound.add(id);
  }
  function readRefind(card) {
    if (refound.delete(card.id)) save.addSeen('reread:' + card.id);
  }
  const onOpenCard = (card, fromRect) => {
    const page = refound.has(card.id) ? card.refind : 0; // found again: its newest page, once
    readRefind(card);
    cardViewer.open(card, fromRect, page);
  };
  // The Safnið leaf: the fossil collection (museum-page.js), whose cards (group 'fossil', when the data has them) open as an animal's do.
  const museum = createMuseumPage(leaves.get('fossils'), { save, audio, win, cards, onOpenCard, onChange: () => renderRibbonNew() });
  const collection = leaves.get('fossils');
  const awards = [sheet, tickets].map((body, i) => {
    const page = make('div', 'award-page');
    const title = make('h2', 'award-title');
    title.textContent = i ? 'Tónleikar Egils' : 'Límmiðarnir mínir';
    page.append(title, body);
    collection.pages[i].append(page);
    return page;
  });
  const emptyTickets = make('img', 'award-song');
  emptyTickets.alt = '';
  emptyTickets.src = new URL('../../assets/sloedla/valmynd/egill-syngur.webp', import.meta.url).href;
  awards[1].append(emptyTickets);
  const awardsButton = make('button', 'award-switch');
  awardsButton.type = 'button';
  collection.pages[1].append(awardsButton);
  let inAwards = false;
  function showAwards(on) {
    inAwards = on && !awardsButton.hidden;
    for (const [i, page] of awards.entries()) {
      page.hidden = !inAwards;
      collection.tiles[i].hidden = inAwards;
    }
    collection.el.classList.toggle('show-awards', inAwards);
    awardsButton.setAttribute('aria-expanded', String(inAwards));
    awardsButton.textContent = inAwards ? '← Steingervingar' : 'Límmiðar og miðar';
    if (inAwards) museum.stop();
  }
  let newAwards = [];
  function toggleAwards() {
    showAwards(!inAwards);
    if (inAwards && newAwards.length) {
      for (const id of newAwards) save.addSeen(id);
      newAwards = [];
    }
    renderRibbonNew();
  }
  pressable(awardsButton, { win, audio, sound: 'turn', onTap: toggleAwards });

  function backInBook() {
    if (tab === 'discovery') {
      leaveDiscoveries();
      return true;
    }
    if (tab === 'videos' && videosPage.back()) return true;
    if (tab !== 'fossils' || !inAwards) return false;
    showAwards(false);
    renderRibbonNew();
    audio?.sfx?.('turn');
    return true;
  }
  // Myndbönd combines educational videos, live shows and bonus films earned when the story ends.
  videosPage = createVideosPage(leaves.get('videos'), {
    save, favourite,
    audio,
    win,
    videos: BOOK_VIDEOS,
    shows: BOOK_3D,
    own: BOOK_SHOWS,
    onOpenShow: entry => {
      videoPlayer.close(true);
      showPlayer.open(entry);
    },
    onOpenVideo: (video, fromRect) => {
      videoPlayer.close(true);
      videoPlayer.open(video, fromRect);
    },
    onChange: () => renderRibbonNew(),
  });
  const animals = createAnimalsPage(doc, animalLeaves.map(leaf => leaf.el), { cards: animalCards, media, save, audio, win, onOpenCard, refound, onChange: () => renderRibbonNew() });
  // The Risaeðlur leaf: the same page over the dinosaur cards, whose friends not met yet have Mosi say he will meet them later.
  const dinosaurs = createAnimalsPage(doc, [leaves.get('dinosaurs').el], { cards: dinosaurCards, media, save, audio, win, onOpenCard, findMe: DINOSAUR_FIND_ME, onChange: () => renderRibbonNew() });
  // The Kortið page: a tap on a place found has Mosi say its name and a sentence (the chapter's line, through the book's sound). The
  // place of a chapter the child can go to asks instead (map-ask.js), and a yes is handed to onChapter. A callback that fails must
  // not leave the card standing with nothing to tap: it is put away, and the map is as it was.
  mapAsk = createMapAsk(doc, root, {
    audio,
    win,
    onYes: row => {
      try {
        onChapter?.(row.chapter);
      } catch (error) {
        console.error('[book]', error);
        mapAsk.close();
      }
    },
  });
  function visitPlace(id) {
    const row = chapterAsked(id, save, chapterId);
    if (row) mapAsk.open(row, { picture: MAP_PICTURES[id], hue: placeHue(id) });
    else {
      audio?.narrate?.(id === 'gramedla' ? DINOSAUR_FIND_ME : `k2_mosi_map_${id}`);
      if (save.addSeen('map-place:' + id)) renderRibbonNew();
    }
  }
  const map = renderMap(leaves.get('map'), {
    save,
    audio,
    win,
    asks: id => chapterAsked(id, save, chapterId),
    onTap: visitPlace,
    ...(liveMap ? { liveMap } : {}),
  });

  const contents = createContents(leaves.get('contents'), {
    save, audio, win, chapterId, onResume: close,
    onReplay: (id, title) => {
      // The opening runs live over the book. Its bonus video stays on Myndbönd.
      if (id === 'formali') showPlayer.open({ chapter: id, title });
      else videosPage.replay(id);
    },
    onAsk: row => mapAsk.open(row, row.place
      ? { picture: MAP_PICTURES[row.place], hue: placeHue(row.place) }
      : { picture: MOSI_RIBBON_PICTURE, hue: '#dd9836' }),
  });
  const discoveries = createDiscoveries({ cards, videos: [...BOOK_VIDEOS, ...BOOK_3D, ...BOOK_SHOWS] });
  let newItems = [];
  let previousTab = 'dinosaurs';
  const bookInFront = () => isOpen && holder === 'child' && tutorialTarget === null &&
    !friends.front && !keepsakes.isOpen && !isGameOpen?.() && !zoom.isOpen && !mapAsk.isOpen &&
    !showPlayer.isOpen && !videoPlayer.isOpen && !cardViewer.isOpen;
  const shelf = createDiscoverySpread(doc, {
    win, audio, root, leaf: leaves.get('discovery'), bar: keepsakes.bar,
    open: openDiscoveries, back: leaveDiscoveries, enter: visitDiscovery,
    ready: () => tab === 'discovery' && bookInFront(),
  });
  // The film page has already updated its network markers at this point.
  win?.addEventListener?.('online', shelf.render);
  win?.addEventListener?.('offline', shelf.render);
  function openDiscoveries() {
    if (tutorialTarget !== null || isGameOpen?.() || (isOpen && !bookInFront())) return false;
    renderIfNeeded();
    if (!newItems.length) return false;
    if (tab !== 'discovery') previousTab = tab;
    open('discovery', 'child');
    return true;
  }
  function leaveDiscoveries() {
    if (tab === 'discovery' && bookInFront()) turnTo(previousTab);
  }
  // Go through each item's real entry point. Merely seeing a poster here
  // must never claim a discovery or mark a film with a blocked start as seen.
  function visitDiscovery(item, rect) {
    if (!bookInFront() || tab !== 'discovery' || !newItems.some(row => row.key === item.key)) return;
    const { kind, id } = item;
    switch (kind) {
      case 'card': return (item.tab === 'dinosaurs' ? dinosaurs : animals).enter(id, rect);
      case 'keepsake': return keepsakes.enter(id);
      case 'video': return videosPage.enter(id, rect);
      case 'game': return playGame(id);
      case 'fossil': return museum.enter(id, rect);
      case 'place':
        turnTo('map');
        return visitPlace(id);
      case 'awards':
        turnTo('fossils');
        return toggleAwards();
    }
  }

  const stateKey = () => JSON.stringify([bookState(save), save.getValley?.(), STICKER_KINDS.map(kind => kind.read(save)), halsOpen(save), save.getLastGame?.()]);
  let renderedKey = null;

  /** Shows what the save holds: the dinosaurs met and the animals found and new, the games that are open and their stickers, the fossils, the videos. */
  function render() {
    const state = bookState(save);
    keepsakes.render();
    dinosaurs.render();
    animals.render();
    friends.render(state);
    renderCorners(state);
    renderGameTiles(state);
    map.render();
    museum.render();
    collection.el.classList.toggle('has-awards', !awardsButton.hidden);
    emptyTickets.hidden = !tickets.hidden;
    showAwards(inAwards);
    videosPage.render();
    if (tab === 'contents') contents.render(state);
    renderRibbonNew(state);
    renderedKey = stateKey();
  }

  function renderIfNeeded() {
    if (renderedKey !== stateKey()) render();
    else if (tab === 'contents') contents.render(bookState(save));
  }

  /** A spread the child can turn to: the first always, and a later one once an animal on it is found. */
  function canShow(i, state) {
    return i === 0 || animalCards.some(card => (card.spread ?? 1) === spreadNumbers[i] && isUnlocked(card, state));
  }

  /** The nearest spread the child can turn to from spread `i`, the way `step` goes (+1 on, -1 back), or -1 when there is none. */
  function nextShown(i, step, state = bookState(save)) {
    for (let j = i + step; j >= 0 && j < spreadNumbers.length; j += step) if (canShow(j, state)) return j;
    return -1;
  }

  /** The corner on shows once a later spread has an animal found; the corner back always. */
  function renderCorners(state) {
    animalLeaves.forEach((leaf, i) => {
      if (leaf.corners.next) leaf.corners.next.hidden = nextShown(i, 1, state) < 0;
    });
  }

  // Keep the new marks and accessible names on *all* unread tiles, but let
  // just one find sparkle per spread. A later discovery takes precedence;
  // on reopening, use saved find order and the story order of the tiles.
  const cardUnlocks = new Map(cards.map(item => [item.id, item.unlock]));
  const filmUnlocks = new Map([...BOOK_VIDEOS, ...BOOK_3D, ...BOOK_SHOWS].map(item => [item.id, item.unlock]));
  const freshSince = new WeakMap();
  let batch = 0;
  function findOrder(tile, state) {
    const film = filmUnlocks.get(tile.getAttribute('data-video'));
    if (film?.seen === STORY_COMPLETE) return Infinity;
    if (film?.seen === 'hatid') return state.stars.length;
    if (film) return state.stars.indexOf(film.star);
    const card = cardUnlocks.get(tile.getAttribute('data-card'));
    if (card?.found) return state.findings.indexOf(card.found);
    if (card?.place) return state.places.indexOf(card.place);
    if (card?.star) return state.stars.indexOf(card.star);
    return state.fossils.indexOf(tile.getAttribute('data-fossil'));
  }

  function highlightFinds(leaf, state) {
    let best = null;
    const fresh = new Set();
    for (const badge of leaf.el.querySelectorAll('.badge-new')) {
      const tile = badge.parentNode;
      if (badge.hidden || tile.hidden) continue;
      fresh.add(tile);
      tile.setAttribute('aria-description', 'Nýtt!');
      if (!freshSince.has(tile)) freshSince.set(tile, batch);
      if (!best || freshSince.get(tile) > freshSince.get(best)
          || (freshSince.get(tile) === freshSince.get(best) && findOrder(tile, state) >= findOrder(best, state))) best = tile;
    }
    for (const tile of leaf.fresh ?? []) {
      if (fresh.has(tile)) continue;
      freshSince.delete(tile);
      if (tile.classList.contains('last-played')) tile.setAttribute('aria-description', 'Síðast spilað');
      else tile.removeAttribute('aria-description');
    }
    leaf.fresh = fresh;
    if (leaf.el.getAttribute('data-tab') === 'videos') best = videosPage.preferred(fresh) ?? best;
    if (leaf.latest !== best) {
      leaf.latest?.classList.remove('latest');
      best?.classList.add('latest');
      leaf.latest = best;
    }
  }

  function markNew(el, fresh) {
    el.classList.toggle('has-unseen', fresh);
    if (fresh) el.setAttribute('aria-description', 'Nýtt!');
    else el.removeAttribute('aria-description');
  }

  /** Link the outer badge to each reachable, unopened item. */
  function renderRibbonNew(state = bookState(save)) {
    const freshGames = GAME_TILES.some(spec => spec.ribbonNew && spec.isOpen(state, save) && !state.seen.includes(spec.seen))
      || (state.stars.includes(SLOEDLA_STAR) && !state.seen.includes('pond-play'))
      || (festivalOpen(state) && !state.seen.includes('festival-play'));
    // The map's far friends tell a short story only until their own
    // chapter replaces it with a replay button. The Fen has no button.
    let newPlace = false;
    for (const [id, marker] of map.markers) {
      const fresh = map.stateOf(id) === 'found' && !map.asking(id) && !state.seen.includes('map-place:' + id);
      markNew(marker, fresh);
      if (fresh) newPlace = true;
    }
    const newFossil = museum.hasNew();
    markNew(awardsButton, inAwards ? newFossil : newAwards.length > 0);
    const status = [
      ['dinosaurs', dinosaurs.hasNew()],
      ['animals', animals.hasNew()],
      ['games', freshGames],
      ['map', newPlace],
      ['fossils', newFossil || newAwards.length > 0],
      ['videos', videosPage?.hasNew?.() ?? false],
    ];
    for (const [name, fresh] of status) {
      const ribbon = ribbons.get(name);
      const badge = ribbonBadges.get(name);
      if (fresh && badge.parentNode !== ribbon) ribbon?.append(badge);
      if (fresh) ribbon.setAttribute('aria-description', 'Nýtt!');
      else {
        badge.remove();
        ribbon.removeAttribute('aria-description');
      }
    }
    ++batch;
    for (const leaf of allLeaves) highlightFinds(leaf, state);
    // The dot on Dýrin can refer to an animal on the other side of a
    // page turn. Keep a trail to it even after a manual swipe back.
    for (const [i, leaf] of animalLeaves.entries()) {
      for (const [way, corner] of Object.entries(leaf.corners)) {
        const fresh = animalLeaves.some((other, j) => (way === 'next' ? j > i : j < i) && other.latest);
        markNew(corner, fresh);
      }
    }
    // The closed journal and the open book always report the same discoveries,
    // including the ones on another spread or inside a film category.
    unreadTabs = status.filter(([, fresh]) => fresh).map(([name]) => name);
    newItems = discoveries.update({
      state, leaves: allLeaves, map, newAwards, awardsButton,
      keepsakes: root.querySelectorAll('.egill-token'), videos: videosPage.tiles(),
    });
    videosPage.highlight(newItems.find(item => item.kind === 'video')?.id);
    map.pointAt(newItems.find(item => item.kind === 'place')?.id);
    shelf.update(newItems, state);
    notifyJournal?.(hasUnread());
  }

  const hasUnread = () => unreadTabs.length > 0 || keepsakes.hasNew();

  /**
   * The full fossil collection is celebrated, once (museum-page.js), in a book the child holds that shows Safnið: a book a script
   * opened holds nothing and keeps quiet. `delay` is how long the sparkles wait, for a book still growing or turning to the page.
   */
  function celebrateIfShown(delay = 0) {
    if (isOpen && holder === 'child' && tab === 'fossils') museum.celebrate({ delay });
  }

  // Previewing a different song must not replace the child's last performance.
  function lastSong() {
    try {
      const choice = JSON.parse(win.localStorage.getItem('mosi-sloedla-val'));
      const song = (choice?.played ?? choice)?.song;
      return typeof song === 'string' && Object.hasOwn(CONCERT_TITLES, song) ? song : null;
    } catch { return null; }
  }
  function hasSavedRound(id) {
    const cards = id === 'eitt' ? save.getEitt?.() : id === 'veiddu' ? save.getVeiddu?.() : null;
    const hands = cards?.game?.hands;
    if (id === 'yatzy-junior') {
      try {
        return restoreSolo(win.localStorage.getItem('mosi.yatzy.junior.save.v1'))?.status === 'playing';
      } catch { return false; }
    }
    return id === 'hals' ? hasBoardRound(save.getHalsPlay?.()?.game)
      : Array.isArray(hands) && hands.length >= 2 && hands.length === cards?.seats?.seats?.length &&
        !cards.game.winners?.length && cards.game.winner == null;
  }

  function renderAgain(id, opened) {
    const game = GAME_TILES.find(spec => spec.id === id);
    const extra = Object.hasOwn(extraGames, id) ? extraGames[id] : null;
    again.hidden = !opened.has(id) && !extra?.unlocked();
    const owner = gameEntries.find(entry => entry.spec.id === id) ?? (id === 'tjornin' ? brook : id === 'stjornusmidja' ? stage : null);
    if (owner && again.parentNode !== owner.slot) owner.slot.append(again);
    quickPlay = null;
    if (again.hidden) return;
    const song = id === 'sloedla' ? lastSong() : null;
    const round = hasSavedRound(id);
    quickPlay = { id, options: round || song ? { resume: true } : undefined };
    const picture = song ? new URL('../../assets/sloedla/valmynd/' + song + '.webp', import.meta.url).href
      : game?.picture ?? (id === 'tjornin' ? SLOEDLA_PICTURE : MOSI_PICTURE);
    if (cover.src !== picture) cover.src = picture;
    again.classList.toggle('record', Boolean(song));
    again.style.setProperty('--game-hue', game?.hue ?? '#7565a8');
    again.setAttribute('data-again', id);
    title.textContent = song ? CONCERT_TITLES[song] : game?.name ?? extra.title;
    prompt.textContent = round ? 'Halda áfram' : 'Spila aftur';
    again.classList.toggle('continuing', round);
    again.setAttribute('aria-label', prompt.textContent + ' · ' + title.textContent);
  }

  /** Renders all Leikir game tiles, their badges and slot visibility/order. */
  function renderGameTiles(state) {
    const opened = new Set();
    const last = save.getLastGame?.();
    for (const { spec, tile, badge, slot } of gameEntries) {
      const open = spec.isOpen(state, save);
      if (open) opened.add(spec.id);
      const fresh = open && spec.ribbonNew && !state.seen.includes(spec.seen);
      friends.mark(tile, open && spec.id === last);
      tile.classList.toggle('found', open && !fresh);
      tile.classList.toggle('new', fresh);
      if (spec.lockable) tile.classList.toggle('unfound', !open);
      const resume = open && spec.id !== last && hasSavedRound(spec.id);
      tile.classList.toggle('has-round', resume);
      tile.setAttribute('aria-label', open ? spec.ariaOpen + (resume ? ', ókláruð lota' : '') : spec.ariaLocked ?? spec.ariaOpen);
      if (fresh && badge.parentNode !== tile) tile.append(badge);
      if (!fresh) badge.remove();
      slot.hidden = !open;
      slot.setAttribute('data-place', String(open ? opened.size : 0));
    }
    gamesLeft.setAttribute('data-open', String(opened.size));
    const wins = renderStickerSheet(opened);
    pond.hidden = !opened.has('sloedla');
    const concerts = pond.hidden ? [] : save.getTickets?.() ?? [];
    // A first sticker of each kind and a first ticket per song count.
    // Winning again or improving a score does not keep calling Egill back.
    newAwards = [
      ...STICKER_KINDS.filter((_, i) => wins[i]).map(kind => 'sticker:' + kind.game),
      ...concerts.map(ticket => 'ticket:' + ticket.song),
    ].filter(id => !state.seen.includes(id));
    tickets.hidden = !concerts.length;
    awardsButton.hidden = !wins.some(Boolean) && tickets.hidden;
    tickets.replaceChildren(...concerts.map(({ song, stars, best }) => {
      const stub = make('span', 'concert-ticket');
      stub.setAttribute('data-track', song);
      const title = make('strong', 'ticket-name');
      title.textContent = CONCERT_TITLES[song];
      const detail = make('small', 'ticket-detail');
      detail.textContent = '★'.repeat(stars) + ' · ' + best + ' í röð';
      stub.setAttribute('aria-label', title.textContent + ', ' + stars + ' af 5 stjörnum, ' + best + ' í röð');
      stub.append(title, detail);
      return stub;
    }));
    pondBadge.hidden = state.seen.includes('pond-play');
    festival.hidden = !festivalOpen(state);
    for (const [id, { tile }] of Object.entries(extraGames)) friends.mark(tile, !tile.hidden && id === last);
    festivalBadge.hidden = state.seen.includes('festival-play');
    brook.slot.hidden = pond.hidden;
    stage.slot.hidden = festival.hidden;
    const visible = [...gameEntries, brook, stage].filter(entry => !entry.slot.hidden);
    const key = visible.map(entry => entry.spec?.id ?? (entry === brook ? 'pond' : 'festival')).join('/');
    if (gameLayout !== key) {
      gameLayout = key;
      // Four per side when full. On the first visit Mosi gets an entire page.
      const split = Math.ceil(visible.length / 2);
      const left = visible.slice(0, split);
      const right = visible.slice(split);
      gamesLeft.setAttribute('data-count', String(left.length));
      gamesRight.setAttribute('data-count', String(right.length));
      for (const entry of left) gamesLeft.append(entry.slot);
      for (const entry of right) gamesRight.append(entry.slot);
      guide.hidden = right.length > 0;
      for (const part of [left, right]) {
        part.forEach((entry, i) => entry.slot.classList.toggle('wide-game', part.length === 3 && !i));
      }
    }
    renderAgain(last, opened);
  }

  /**
   * Each round won is a sticker in Safnið. The page holds STICKERS_SHOWN: past it a game keeps at least STICKERS_EACH of
   * its own on it (the newest game does not push the older one's off, nor the other way round) and the count says how many there are.
   */
  function renderStickerSheet(opened) {
    // Older saves can have wins ahead of the story. Keep them until the game's tile opens.
    const counts = STICKER_KINDS.map(kind => opened.has(kind.game) ? kind.read(save) : 0);
    const key = counts.join('/');
    if (sheet.getAttribute('data-wins') === key) return counts; // nothing new for the sticker sheet
    sheet.setAttribute('data-wins', key);
    const total = counts.reduce((sum, n) => sum + n, 0);
    const shown = stickersShown(counts);
    const stickers = STICKER_KINDS.flatMap((kind, i) => Array.from({ length: shown[i] }, () => make('span', kind.cls)));
    if (!total) stickers.push(make('span', 'book-sticker empty')); // where the first one will go
    if (total > STICKERS_SHOWN) {
      const count = make('span', 'sticker-count');
      count.textContent = String(total);
      stickers.push(count);
    }
    sheet.replaceChildren(...stickers);
    const parts = STICKER_KINDS.flatMap((kind, i) => (counts[i] ? [counts[i] === 1 ? `einn ${kind.one}` : `${counts[i]} ${kind.many}`] : []));
    const label = !parts.length
      ? 'Engir límmiðar enn'
      : parts.length <= 2 ? parts.join(' og ') : `${parts.slice(0, -1).join(', ')} og ${parts.at(-1)}`;
    sheet.setAttribute('aria-label', label[0].toUpperCase() + label.slice(1));
    return counts;
  }

  /** A tile that is not open yet wiggles (and says so with its sound), as a tile does that waits for its star. */
  function wiggle(tile) {
    audio?.sfx?.('wiggle');
    if (typeof tile.animate === 'function') {
      tile.animate(reducedMotion(win)
        ? [{ opacity: 1 }, { opacity: 0.55 }, { opacity: 1 }]
        : [{ rotate: '0deg' }, { rotate: '-7deg' }, { rotate: '6deg' }, { rotate: '-4deg' }, { rotate: '2.5deg' }, { rotate: '0deg' }], { duration: 560, easing: 'ease-in-out' });
    }
  }

  /** A tap on a game tile: opens its game if unlocked (marking it seen), or wiggles while locked. */
  function tapGameTile({ spec, tile }) {
    if (spec.lockable && !spec.isOpen(bookState(save), save)) {
      wiggle(tile);
      return;
    }
    audio?.sfx?.('tile');
    playGame(spec.id);
  }

  /** Tiles and story invitations use the same unlock, badge and game lifetime. */
  function playGame(game, options) {
    if (friends.front || showPlayer.isOpen || isGameOpen?.()) return null;
    const extra = Object.hasOwn(extraGames, game) ? extraGames[game] : null;
    if (extra) {
      if (!extra.unlocked()) return null;
      friends.stop();
      save.setLastGame?.(game);
      save.addSeen(extra.seen);
      render();
      showPlayer.open({ chapter: game, title: extra.title, play: true });
      return showPlayer;
    }
    const spec = GAME_TILES.find(entry => entry.id === game);
    const state = bookState(save);
    if (!spec?.isOpen(state, save)) return null;
    friends.stop();
    save.setLastGame?.(game);
    save.addSeen(spec.seen);
    render();
    // A replay must also open frame games without the forced lesson URL.
    // The game's own Kennsla button remains available.
    return onPlay?.(game, options?.tutorial && storyComplete(state) ? undefined : options) ?? null;
  }

  // Wins refresh the sticker sheet while the game is still in front. Only
  // its close callback brings the friend back to the page for a greeting.
  function returnFromGame() {
    render();
    greetLastGame(true);
    shelf.resume();
  }

  function greetLastGame(returned = false) {
    if (!isOpen || holder !== 'child' || tab !== 'games' || tutorialTarget !== null || isGameOpen?.()) return;
    const id = save.getLastGame?.();
    const entry = gameEntries.find(({ spec }) => spec.id === id);
    const tile = entry?.tile ?? extraGames[id]?.tile;
    if (!tile?.classList.contains('last-played')) return;
    const friend = entry?.spec.friend ?? extraGames[id].friend;
    friends.greetGame(id, friend, tile, returned);
  }

  /**
   * Locks or unlocks the book for a guided tutorial step (`target` is `'none'`, `'close'`, `'button'`, `'tab:<name>'`, `'game:<id>'`,
   * or `null` to unlock). While locked, only the specified control responds to presses and stray taps inside the book never claim it.
   */
  let tutorialTarget = null;
  function lockTutorial(target = null) {
    stopPageHint();
    tutorialTarget = target;
    shelf.lock(target !== null);
    root.classList.toggle('guiding', target !== null);
    if (target?.startsWith('tab:')) ribbons.get(target.slice(4))?.scrollIntoView?.({ inline: 'center', block: 'nearest' });
    root._tutorialAllow = target === null ? null : el => {
      if (showPlayer.isOpen && el.classList?.contains('show-close')) return true;
      if (target === 'close') return el === closeEl;
      if (target.startsWith('tab:')) return el === ribbons.get(target.slice(4));
      if (target.startsWith('game:')) return el.getAttribute?.('data-game') === target.slice(5);
      return false;
    };
  }

  /** The card, the video player and what is zoomed are put away at once, as the book is shut or turns to another page. */
  function putCardAway() {
    if (inAwards) {
      showAwards(false);
      renderRibbonNew();
    }
    videosPage?.reset();
    keepsakes.close();
    mapAsk.close();
    zoom.close(true);
    videoPlayer.close(true);
    showPlayer.close();
    friends.close();
    cardViewer.close(true);
  }

  /** The page an open book shows, told to onTab (a callback that fails must not stop the book). On the map the trail not yet seen
   *  draws itself in once the page has settled (the book's growing or turning); on any other page it is off view. */
  function tellTab() {
    shelf.show(tab === 'discovery');
    greetLastGame();
    if (tab === 'videos' && holder === 'child' && !storyComplete(bookState(save))) videosPage.greet();
    if (tab === 'map') map.show(TURN_MS);
    else map.hide();
    try {
      onTab?.(tab);
    } catch (error) {
      console.error('[book]', error);
    }
  }

  function showTab(keep = null) {
    root.setAttribute('data-tab', tab);
    for (const [name, ribbon] of ribbons) ribbon.setAttribute('aria-selected', String(name === tab));
    const shown = leafOf(tab);
    for (const leaf of allLeaves) leaf.el.hidden = leaf !== shown && leaf !== keep;
  }

  /** Pre-decodes hidden pages' images off the main thread once the open animation settles, caching already-decoded images. */
  const decodedImgs = new WeakMap();
  function predecodeImages() {
    if (!canAnimate()) return;
    const timer = setTimeout(() => {
      if (!isOpen) return;
      for (const img of root.querySelectorAll?.('img') ?? []) {
        const src = img.currentSrc || img.src;
        if (!src || decodedImgs.get(img) === src) continue;
        decodedImgs.set(img, src);
        img.decode?.().catch(() => { if (decodedImgs.get(img) === src) decodedImgs.delete(img); });
      }
    }, reducedMotion(win) ? FADE_MS + 40 : OPEN_MS + 40);
    timer?.unref?.();
  }

  /** The game holds still for the child's book. A callback that fails must not leave the book half open. */
  function pause(paused) {
    try {
      onPause?.(paused);
    } catch (error) {
      console.error('[book]', error);
    }
  }

  /** The child touched a book a script opened: it is the child's now, and holds the game until it is shut. */
  function claim() {
    if (!isOpen || holder !== 'script' || tutorialTarget !== null) return;
    holder = 'child';
    root.classList.add('child-open');
    pause(true);
  }

  // ---- Motion ----------------------------------------------------------------------------------------------------------

  const canAnimate = () => typeof spread.animate === 'function';

  /** Where the open or close under way has the spread now, and how strongly the book shows; null when none is under way. */
  function here() {
    if (!moving || !win?.getComputedStyle) return null;
    return { transform: win.getComputedStyle(spread).transform, opacity: Number(win.getComputedStyle(root).opacity) };
  }

  /** Stops the open or close under way where it is, and says where that was. */
  function halt() {
    const at = here();
    clearTimeout(moving?.timer);
    for (const animation of moving?.animations ?? []) animation.cancel();
    moving = null;
    return at;
  }

  /** The little book on the journal's button, which the spread grows out of; the screen's top right corner without one. */
  function origin() {
    const button = doc.getElementById('journal-button');
    const rect = button && !button.hidden ? (button.querySelector?.('.journal-icon') ?? button).getBoundingClientRect() : null;
    if (rect?.width > 0) return rect;
    return { left: (win?.innerWidth ?? 1280) - 64, top: 16, width: 44, height: 44 };
  }

  /** The transform that lays the open spread over `rect`, as small as it is there. Measured with no animation on the spread. */
  function over(rect) {
    const box = spread.getBoundingClientRect();
    const dx = rect.left + rect.width / 2 - (box.left + box.width / 2);
    const dy = rect.top + rect.height / 2 - (box.top + box.height / 2);
    const scale = Math.max(0.02, Math.min(rect.width / box.width, rect.height / box.height));
    return `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${scale.toFixed(4)})`;
  }

  /** The book grows out of the button into the full spread, from wherever a close cut short had it. */
  function grow() {
    const at = halt();
    root.classList.remove('closing');
    root.hidden = false;
    if (!canAnimate()) return;
    const calm = reducedMotion(win);
    const fadeIn = duration => root.animate([{ opacity: at?.opacity ?? 0 }, { opacity: 1 }], { duration, easing: 'ease-out' });
    const animations = calm
      ? [fadeIn(FADE_MS)]
      : [spread.animate([
        { transform: at?.transform ?? over(origin()) + ' rotate(9deg) rotateY(-26deg)' },
        { transform: 'none' },
      ], { duration: OPEN_MS, easing: OPEN_EASE }), fadeIn(OPEN_MS * 0.4)];
    const mine = { animations, timer: null };
    moving = mine;
    const settle = () => {
      if (moving !== mine) return;
      clearTimeout(mine.timer);
      moving = null;
    };
    animations[0].onfinish = settle;
    mine.timer = setTimeout(settle, (calm ? FADE_MS : OPEN_MS) + SAFETY_MS);
    mine.timer?.unref?.();
  }

  /** The book shrinks back into the button and is put away; taps go through it to the game meanwhile. */
  function shrink() {
    const at = halt();
    if (!canAnimate() || root.hidden) {
      root.hidden = true;
      return;
    }
    root.classList.add('closing');
    const from = at?.opacity ?? 1;
    const calm = reducedMotion(win);
    const animations = calm
      ? [root.animate([{ opacity: from }, { opacity: 0 }], { duration: FADE_MS, fill: 'forwards' })]
      : [
        spread.animate([{ transform: at?.transform ?? 'none' }, { transform: over(origin()) + ' rotate(8deg) rotateY(-28deg)' }], { duration: CLOSE_MS, easing: CLOSE_EASE, fill: 'forwards' }),
        root.animate([{ opacity: from }, { opacity: from, offset: 0.6 }, { opacity: 0 }], { duration: CLOSE_MS, fill: 'forwards' }), // solid until it is small
      ];
    const mine = { animations, timer: null };
    moving = mine;
    const settle = () => {
      if (moving !== mine) return; // opened again meanwhile
      clearTimeout(mine.timer);
      moving = null;
      for (const animation of animations) animation.cancel();
      root.hidden = true;
      root.classList.remove('closing');
    };
    animations[0].onfinish = settle;
    mine.timer = setTimeout(settle, (calm ? FADE_MS : CLOSE_MS) + SAFETY_MS);
    mine.timer?.unref?.();
  }

  /** How a page turns over the spine: round which edge, and the angle at which it stands edge-on (it lies flat at 0). */
  function hinge(page) {
    const right = page.classList.contains('right'); // the right page, or the lower one on a tablet held upright
    if (win?.matchMedia?.('(max-aspect-ratio: 1/1)')?.matches) {
      return { origin: right ? '50% 0%' : '50% 100%', at: deg => `${PERSPECTIVE} rotateX(${deg}deg)`, edge: right ? 90 : -90 };
    }
    return { origin: right ? '0% 50%' : '100% 50%', at: deg => `${PERSPECTIVE} rotateY(${deg}deg)`, edge: right ? -90 : 90 };
  }

  /**
   * The page turn from one leaf to another (a ribbon's, or a Dýrin spread's), on (`forward`) or back: the old page lifts over the
   * spine, and the new one comes down.
   */
  function pageTurn(old, next, forward) {
    if (!canAnimate() || reducedMotion(win) || old === next) return;
    const out = old.pages[forward ? 1 : 0]; // the old right page going on, the old left one going back
    const into = next.pages[forward ? 0 : 1]; // and the new page on the other side of the spine
    old.el.hidden = false; // the old pages stay while one of them turns
    spread.classList.add('page-turning'); // the corners keep out of the way of a turning page
    shelf.dust(forward);
    const half = TURN_MS / 2;
    const [lift, land] = [hinge(out), hinge(into)];
    out.style.setProperty('transform-origin', lift.origin);
    into.style.setProperty('transform-origin', land.origin);
    out.classList.add('turning');
    into.classList.add('turning');
    const animations = [
      out.animate([{ transform: lift.at(0) }, { transform: lift.at(lift.edge) }], { duration: half, easing: 'cubic-bezier(.45, 0, .9, .5)', fill: 'forwards' }),
      into.animate([{ transform: land.at(land.edge) }, { transform: land.at(0) }], { duration: half, delay: half, easing: 'cubic-bezier(.1, .5, .55, 1)', fill: 'backwards' }),
    ];
    const mine = { animations, pages: [out, into], timer: null };
    turning = mine;
    const settle = () => { if (turning === mine) finishTurn(); };
    animations[1].onfinish = settle;
    mine.timer = setTimeout(settle, TURN_MS + SAFETY_MS);
    mine.timer?.unref?.();
  }

  /** Ends the page turn under way where it was going. */
  function finishTurn() {
    const done = turning;
    if (!done) return;
    clearTimeout(done.timer);
    turning = null;
    for (const animation of done.animations) animation.cancel();
    for (const page of done.pages) {
      page.classList.remove('turning');
      page.style.removeProperty('transform-origin');
    }
    spread.classList.remove('page-turning');
    const shown = leafOf(tab);
    for (const leaf of allLeaves) leaf.el.hidden = leaf !== shown;
  }

  // ---- What it does ------------------------------------------------------------------------------------------------------

  function turnTo(next) {
    stopPageHint();
    ribbons.get(next)?.classList.remove('beckon');
    if (next === tab) return;
    shelf.cancel();
    const from = tab;
    const film = next === 'videos' && suggestedVideo;
    suggestedVideo = null;
    audio?.stop?.({ fade: true });
    finishTurn(); // a turn still under way lands where it was going
    putCardAway();
    museum.stop(); // a celebration's sparkles still to come do not follow the child to another page
    const old = leafOf(from);
    tab = next;
    const nextLeaf = leafOf(next);
    const willTurn = isOpen && canAnimate() && !reducedMotion(win) && old !== nextLeaf;
    renderIfNeeded();
    if (film) videosPage.reveal(film, willTurn ? TURN_MS : 0);
    showTab(willTurn ? old : null);
    audio?.sfx?.('turn');
    audio?.charm?.('turn');
    if (willTurn) pageTurn(old, nextLeaf, TABS.indexOf(next) > TABS.indexOf(from));
    if (isOpen) tellTab();
    celebrateIfShown(canAnimate() && !reducedMotion(win) ? TURN_MS : 0); // once the page has landed
  }

  /** A card's tile nods, on the page the book shows (the dinosaurs' or the animals'), after `delay` ms; nothing when it is on another. */
  function nodTile(id, delay) {
    const card = cards.find(c => c.id === id);
    if (!card) return;
    if (card.group === 'dinosaur' && tab === 'dinosaurs') dinosaurs.nod(id, delay);
    else if ((card.group ?? 'animal') === 'animal' && tab === 'animals') animals.nod(id, delay);
  }

  /** The Dýrin page turns to spread number `i` (from 0), at a corner: as a ribbon turns a page, with its sound. */
  function turnSpread(i) {
    if (tab !== 'animals' || i < 0 || i >= animalLeaves.length || i === spreadIndex) return;
    finishTurn();
    putCardAway();
    const old = leafOf('animals');
    const forward = i > spreadIndex;
    spreadIndex = i;
    const nextLeaf = leafOf('animals');
    const willTurn = isOpen && canAnimate() && !reducedMotion(win) && old !== nextLeaf;
    renderIfNeeded();
    showTab(willTurn ? old : null);
    audio?.sfx?.('turn');
    audio?.charm?.('turn');
    if (willTurn) pageTurn(old, nextLeaf, forward);
  }

  /** The card a find unlocks, if the book has it. */
  const cardOfFind = find => (find ? animalCards.find(card => card.unlock.found === find) ?? null : null);

  /** A find the book has already, made again in a new place: its card opens on its newest page the next time the child opens it. */
  function foundAgain(findId) {
    const card = cardOfFind(findId);
    if (card && save.addSeen('refind:' + card.id)) refound.add(card.id);
  }

  let returnFocus = null;
  function open(next = tab, by = 'script', { find = null, nod = null, preferUnread = false } = {}) {
    if (!leaves.has(next)) throw new TypeError(`The book has no page "${next}": it has ${TABS.slice(0, -1).join(', ')} and ${TABS.at(-1)}`);
    const found = next === 'animals' ? cardOfFind(find) : null; // a find asks for its spread, and its tile nods there
    if (isOpen) {
      if (by === 'child') claim();
      if (!found) {
        const turns = next !== tab;
        turnTo(next);
        celebrateIfShown(); // a script's book on Safnið the child has just opened is the child's now
        if (nod) nodTile(nod, turns && canAnimate() && !reducedMotion(win) ? TURN_MS : 0);
        return;
      }
      // One turn, straight to the find's spread (from another ribbon's page or another spread), and the nod once it has settled.
      const target = Math.max(0, spreadNumbers.indexOf(found.spread ?? 1));
      const turns = tab !== 'animals' || target !== spreadIndex;
      if (tab !== 'animals') {
        spreadIndex = target; // the ribbon's turn lands on the find's spread
        turnTo('animals');
      } else {
        turnSpread(target);
      }
      animals.nod(found.id, turns && canAnimate() && !reducedMotion(win) ? TURN_MS : 0);
      return;
    }
    returnFocus = doc.activeElement ?? null;
    isOpen = true;
    holder = by === 'child' ? 'child' : 'script';
    root.classList.toggle('child-open', holder === 'child');
    tab = next;
    spreadIndex = found ? Math.max(0, spreadNumbers.indexOf(found.spread ?? 1)) : 0; // the Dýrin page remembers no spread
    render();
    if (preferUnread && tab === 'animals' && !found) preferNewAnimals();
    showTab();
    if (holder === 'child') pause(true);
    audio?.sfx?.('open');
    audio?.charm?.('open');
    grow();
    if (holder === 'child') {
      try { closeEl.focus?.({ preventScroll: true }); } catch {}
    }
    predecodeImages();
    if (found) animals.nod(found.id, reducedMotion(win) ? FADE_MS : OPEN_MS); // once the book has grown
    else if (nod) nodTile(nod, reducedMotion(win) ? FADE_MS : OPEN_MS);
    celebrateIfShown(canAnimate() ? (reducedMotion(win) ? FADE_MS : OPEN_MS) : 0); // once the book has grown
    if (holder === 'child' && tab === 'animals' && !find && !nod && tutorialTarget === null) friends.greet();
    tellTab();
  }

  function close() {
    stopPageHint();
    suggestedVideo = null;
    closeEl.classList.remove('beckon');
    for (const ribbon of ribbons.values()) ribbon.classList.remove('beckon');
    if (!isOpen) return;
    const was = holder;
    isOpen = false;
    shelf.show(false);
    holder = null;
    root.classList.remove('child-open');
    audio?.stop?.(); // nothing reads on after the book is shut
    museum.stop();
    putCardAway();
    finishTurn();
    map.hide(); // a trail still drawing in is finished: the page is off view
    audio?.sfx?.('close');
    audio?.charm?.('seal');
    shrink();
    const back = returnFocus?.isConnected !== false ? returnFocus : doc.getElementById?.('journal-button');
    returnFocus = null;
    try { back?.focus?.({ preventScroll: true }); } catch {}
    if (was === 'child') pause(false);
  }

  function pictureOf(findId) {
    const card = cards.find(c => c.unlock.found === findId);
    const image = card ? media.get(card.picture) : null;
    return image?.thumb ?? image?.src ?? null;
  }

  /**
   * A card with pages shown from its own place on the page of its group (no tile to grow from), seen as it is shown. False if it is
   * not in the book, has no pages (a teaser) or is not on the page the book shows.
   */
  function openCard(id, page = 0) {
    const card = cards.find(c => c.id === id);
    if (!card || !card.pages.length || !isOpen || friends.front) return false;
    const dinosaur = card.group === 'dinosaur';
    if (tab !== (dinosaur ? 'dinosaurs' : 'animals') || (!dinosaur && (card.group ?? 'animal') !== 'animal')) return false;
    friends.stop();
    const onSpread = dinosaur ? spreadIndex : spreadNumbers.indexOf(card.spread ?? 1);
    if (!dinosaur && onSpread !== spreadIndex) { // its tile's spread lies under the card
      finishTurn();
      spreadIndex = onSpread;
      showTab();
    }
    save.addSeen(card.id);
    readRefind(card);
    (dinosaur ? dinosaurs : animals).render();
    renderRibbonNew();
    return cardViewer.open(card, null, page);
  }

  /** Opens a video by id in the video player (used by the lab and tests). */
  function openVideo(id) {
    const video = [...BOOK_VIDEOS, ...FRIEND_CLIPS].find(v => v.id === id);
    if (!video || !isOpen || friends.front || (video.bonus && !isVideoUnlocked(video, bookState(save)))) return false;
    friends.stop();
    videoPlayer.close(true);
    return videoPlayer.open(video, null);
  }

  // Only a deliberate turn and a pause invite Mosi to help. A quick look
  // through the tabs neither speaks nor uses up the one hint for that page.
  let hintTimer = null, hintVoice = null;
  function stopPageHint() {
    if (hintTimer !== null) win.clearTimeout(hintTimer);
    hintTimer = null;
    hintVoice?.cancel?.();
    hintVoice = null;
  }
  function pageHint(name) {
    if (!isOpen || tab !== name || holder !== 'child' || tutorialTarget !== null || doc.hidden ||
        audio?.muted || isGameOpen?.() || spread.inert || cardViewer.isOpen || friends.front || keepsakes.isOpen) return;
    const state = bookState(save);
    if (storyComplete(state) || state.seen.includes('book-help/' + name)) return;
    if (name === 'dinosaurs' && dinosaurs.hasNew()) return 'book_val_vinir';
    if (name === 'map' && state.places.length) return 'book_val_kort';
    if (name === 'contents' && state.stars.length) return 'book_val_kaflar';
    if (name === 'fossils' && !inAwards && state.fossils.length && state.fossils.length < 8 && museum.hasNew()) return 'book_val_safn';
  }
  function offerPageHint(name) {
    if (!win?.setTimeout || !audio?.narrate || !pageHint(name)) return;
    hintTimer = win.setTimeout(() => {
      hintTimer = null;
      const line = pageHint(name);
      if (!line) return;
      hintVoice = audio.narrate(line);
      save.addSeen('book-help/' + name);
    }, 2400);
  }

  // A ribbon or an unprompted tap on the journal can take the shortcut.
  // A script or a specific find always gets the spread it asked for.
  function preferNewAnimals() {
    if (animalLeaves[spreadIndex].latest) return;
    const unread = animalLeaves.findIndex(leaf => leaf.latest);
    if (unread >= 0) spreadIndex = unread;
  }

  for (const [name, ribbon] of ribbons) {
    pressable(ribbon, { audio, sound: null, win, onTap: () => {
      if (name !== tab) {
        if (name === 'animals') preferNewAnimals();
        turnTo(name);
        offerPageHint(name);
      } else if (!backInBook()) audio?.sfx?.('tap');
    } });
  }
  animalLeaves.forEach((leaf, i) => {
    if (leaf.corners.next) pressable(leaf.corners.next, { audio, sound: null, win, onTap: () => turnSpread(nextShown(i, 1)) }); // the turn sounds
    if (leaf.corners.prev) pressable(leaf.corners.prev, { audio, sound: null, win, onTap: () => turnSpread(nextShown(i, -1)) });
    // The corner stays tappable. A clear horizontal swipe across a picture
    // turns the same page. pressable already discards a moving finger.
    let finger = null;
    const canTurn = () => isOpen && tab === 'animals' && spreadIndex === i && !turning &&
      holder === 'child' && tutorialTarget === null && !spread.inert && !cardViewer.isOpen &&
      !friends.front && !keepsakes.isOpen && !isGameOpen?.();
    leaf.el.addEventListener('pointerdown', event => {
      finger = canTurn() && !finger && event.isPrimary !== false && event.button === 0
        ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
    });
    leaf.el.addEventListener('pointercancel', () => { finger = null; });
    leaf.el.addEventListener('pointerup', event => {
      const start = finger;
      finger = null;
      if (!start || event.pointerId !== start.id || !canTurn()) return;
      const dx = event.clientX - start.x, dy = event.clientY - start.y;
      if (Math.abs(dx) >= 55 && Math.abs(dx) > 1.65 * Math.abs(dy)) turnSpread(nextShown(i, dx < 0 ? 1 : -1));
    });
  });
  for (const entry of gameEntries) pressable(entry.tile, { audio, sound: null, win, onTap: () => tapGameTile(entry) });
  const extraGames = {
    stjornusmidja: { tile: festival, friend: 'mosi', title: 'Stjörnuhátíðin', seen: 'festival-play', unlocked: () => festivalOpen(bookState(save)) },
    tjornin: { tile: pond, friend: 'sloedla', title: 'Tjörnin mín', seen: 'pond-play', unlocked: () => save.get().stars.includes(SLOEDLA_STAR) },
  };
  for (const [game, { tile }] of Object.entries(extraGames)) {
    pressable(tile, { audio, win, onTap: () => playGame(game) });
  }
  pressable(closeEl, { audio, sound: null, win, onTap: () => close() }); // close() plays its own sound
  function claimControl(target) {
    shelf.cancel();
    stopPageHint();
    if (tutorialTarget !== null) return; // a locked book tutorial never pauses the scene or lets stray taps claim the book
    if (target === closeEl || closeEl.contains?.(target)) return; // shutting a script's book does not make it the child's
    if ([...ribbons.values()].some(r => r.classList.contains('beckon') && (target === r || r.contains?.(target)))) return;
    claim();
  }
  root.addEventListener('pointerdown', event => claimControl(event.target), true);
  root.addEventListener('pointerup', event => {
    if (bookInFront()) shelf.remember(event.target);
  }, true);
  root.addEventListener('keydown', event => {
    shelf.cancel();
    stopPageHint();
    if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
  }, true);
  // A stale focus on the spread must never launch a second activity behind
  // a card, film or question, nor activate the outgoing side of a page turn.
  root._keyboardAllow = el => {
    if (!isOpen || keepsakes.isOpen || isGameOpen?.() || el.disabled) return false;
    const front = friends.front ?? (zoom.isOpen ? 'zoom' : mapAsk.isOpen ? 'map-ask' : showPlayer.isOpen ? 'show-player'
      : videoPlayer.isOpen ? 'video-player' : cardViewer.isOpen ? 'card' : 'book-spread');
    let node = el;
    while (node && node !== root) {
      if (node.hidden || node.inert || (node.classList.contains('book-leaf') && node !== leafOf(tab).el)) return false;
      if (node.parentNode === root && !node.classList.contains(front)) return false;
      node = node.parentNode;
    }
    if (node !== root) return false;
    claimControl(el);
    if (bookInFront()) shelf.remember(el);
    return true;
  };
  root.addEventListener('contextmenu', event => event.preventDefault()); // a long press is a tap, never the browser's menu
  render();
  showTab();

  return {
    open,
    openDiscoveries,
    get discoveries() { return newItems; },
    close,
    /** The close pulses to be tapped (on), as when a scene has opened the book and waits for the child to shut it. */
    beckonClose(on = true) { closeEl.classList.toggle('beckon', Boolean(on)); },
    /** A ribbon pulses to be tapped (`name`, or null to clear), as when a scene tutorial guides the child through the book's tabs. */
    beckonTab(name = null) {
      for (const [key, ribbon] of ribbons) ribbon.classList.toggle('beckon', key === name);
      if (name) ribbons.get(name)?.scrollIntoView?.({ inline: 'center', block: 'nearest' });
    },
    lockTutorial,
    handToChild: () => claim(),
    playGame,
    returnFromGame,
    refresh: render,
    suggestVideo(id) { suggestedVideo = id; },
    get unreadTabs() { return unreadTabs; },
    get hasUnreadKeepsake() { return keepsakes.hasNew(); },
    watchUnread(listener) {
      notifyJournal = listener;
      listener(hasUnread());
    },
    pictureOf,
    openCard,
    openVideo,
    foundAgain,
    cardViewer,
    videoPlayer,
    showPlayer,
    zoom,
    mapAsk,
    get isOpen() { return isOpen; },
    get isChildOpen() { return isOpen && holder === 'child'; },
    get tab() { return tab; },
    get spread() { return spreadNumbers[spreadIndex]; },
  };
}

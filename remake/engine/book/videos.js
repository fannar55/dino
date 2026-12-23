import { pressable, reducedMotion } from './fx.js';
import { ICONS } from './icons.js';
import { isUnlocked, bookState, FIND_ME } from './cards.js';
import { STORY_COMPLETE, storyComplete } from './map-chapters.js';
import { FLIGHT } from '../save.js';
import { titleOf, OPENING_MIX } from './story-titles.js';
import { videoUrl } from './video-assets.js';

// Myndbönd has eight story videos on the left, in nine places: the biggest class photo in the world takes two of them. The right page
// holds four fossil videos, the game's four live shows (BOOK_SHOWS), two recordings after the story ends and a column of shows for
// red/cyan glasses (BOOK_3D). Each friend's own piece of the class photo's film (FRIEND_CLIPS) has no tile: it plays from the friend's card.
// Only "Heimur risaeðlanna" and "Fiðrildadansinn" (3D) are open from the start (without a "Nýtt!" badge) so the child can try both
// a video and 3D glasses immediately without spoiling later chapters; every other video, 3D show and game show unlocks progressively
// through play, and linked cards in the card viewer get a button to open their video directly.

const WIGGLE_MS = 560;
const NOD_MS = 620;
const SAME_TAP_MS = 500;
const LEFT_PLACES = 9; // the left page's tiles: three rows of three (book.css)

export const BOOK_VIDEOS = [
  // ---- Left page (8): story progression in chapter order (start -> K1 -> K2 -> K3 -> K4 -> K5 -> K6 -> Festival) ----
  {
    id: 'heimur',
    name: 'Heimur risaeðlanna',
    title: 'Hvernig var heimur risaeðlanna?',
    src: '/myndbond/heimur.mp4',
    poster: videoUrl('heimur-thumb.webp'),
    hue: '#868862',
    unlock: { start: true },
    cards: ['mosi'],
    findMe: 'book_mosi_later',
  },
  {
    id: 'grannar',
    name: 'Grannar risaeðlanna',
    title: 'Hverjir bjuggu með risaeðlunum?',
    src: '/myndbond/grannar.mp4',
    poster: videoUrl('grannar-thumb.webp'),
    hue: '#8f6aa3',
    unlock: { star: 'k1_kambedla' },
    cards: ['kambedla', 'turtle', 'frog', 'dragonfly'],
    findMe: 'book_mosi_later',
  },
  {
    id: 'landrek',
    name: 'Færast löndin?',
    title: 'Færast löndin?',
    src: '/myndbond/landrek.mp4',
    poster: videoUrl('landrek-thumb.webp'),
    hue: '#47908a',
    unlock: { place: 'uggedla' },
    altUnlock: { star: 'k2_uggedla' },
    cards: ['uggedla'],
    findMe: 'book_mosi_later',
  },
  {
    id: 'fuglar',
    name: 'Fuglar eru risaeðlur',
    title: 'Af hverju eru fuglar risaeðlur?',
    src: '/myndbond/fuglar.mp4',
    poster: videoUrl('fuglar-thumb.webp'),
    hue: '#d8a23a',
    unlock: { found: 'earlyBird' },
    altUnlock: { star: 'k2_thorsedla' },
    cards: ['earlybird', 'birds'],
    findMe: 'book_find_me_fen',
  },
  {
    id: 'krakkar', // true stories of children who found fossils: unlocks with chapter 4 (or finding the dinosaur egg fossil in Háls og hali)
    name: 'Krakkarnir sem fundu risaeðlur',
    title: 'Krakkarnir sem fundu risaeðlur',
    src: '/myndbond/krakkar.mp4',
    poster: videoUrl('krakkar-thumb.webp'),
    hue: '#b7552f',
    unlock: { star: 'k4_flugedla' },
    altUnlock: { fossil: 'egg' },
    cards: ['egg'],
    findMe: 'book_mosi_later',
  },
  {
    id: 'fundur', // how people found the dinosaurs: unlocks with chapter 5 (or finding the footprint fossil in Háls og hali)
    name: 'Hvernig fundum við risaeðlurnar?',
    title: 'Hvernig fundum við risaeðlurnar?',
    src: '/myndbond/fundur.mp4',
    poster: videoUrl('fundur-thumb.webp'),
    hue: '#8c3f4f',
    unlock: { star: 'k5_sloedla' },
    altUnlock: { fossil: 'footprint' },
    cards: ['footprint'],
    findMe: 'book_mosi_later',
  },
  {
    // all seven friends, measured in children and photographed: opens with chapter 6, when the child has met them all. It took the
    // place of two films, "Lengd Þórseðlu" and "Stærð Grameðlu", and their two places on the page.
    id: 'bekkjarmynd',
    name: 'Stærsta bekkjarmynd í heimi',
    title: 'Stærsta bekkjarmynd í heimi',
    src: '/myndbond/bekkjarmynd.mp4',
    poster: videoUrl('bekkjarmynd-thumb.webp'),
    hue: '#e4484d',
    unlock: { star: 'k6_gramedla' },
    altUnlock: { star: 'k3_gramedla' },
    cards: [],
    findMe: 'book_mosi_later',
    wide: true,
  },
  {
    id: 'loftsteinn', // the asteroid: the story's end, unlocked once the Star Festival has been seen
    name: 'Hvað varð um risaeðlurnar?',
    title: 'Hvað varð um risaeðlurnar?',
    src: '/myndbond/loftsteinn.mp4',
    poster: videoUrl('loftsteinn-thumb.webp'),
    hue: '#4a6fa5',
    unlock: { seen: 'hatid' },
    cards: [],
    findMe: 'book_mosi_later',
  },
  // Fossil finds open these early. The stars from chapters 3–6 also
  // open one film each, even if the child skips Háls og hali.
  {
    id: 'mary', // Mary Anning and the sea reptiles of her shore: unlocked with the ammonite fossil
    name: 'Stelpan sem fann sæskrímslið',
    title: 'Stelpan sem fann sæskrímslið',
    src: '/myndbond/mary.mp4',
    poster: videoUrl('mary-thumb.webp'),
    hue: '#5c9469',
    unlock: { fossil: 'ammonite' },
    altUnlock: { star: 'k2_thorsedla' },
    cards: ['ammonite'],
    findMe: 'book_mosi_later',
  },
  {
    id: 'raf',
    name: 'Flugan í rafinu',
    title: 'Flugan í rafinu',
    src: '/myndbond/raf.mp4',
    poster: videoUrl('raf-thumb.webp'),
    hue: '#e2833a',
    unlock: { fossil: 'amber' },
    altUnlock: { star: 'k4_flugedla' },
    cards: ['amber'],
    findMe: 'book_mosi_later',
  },
  {
    id: 'steinn',
    name: 'Bein verður að steini',
    title: 'Hvernig verður bein að steini?',
    src: '/myndbond/steinn.mp4?v=5b1005b5',
    poster: videoUrl('steinn-thumb.webp'),
    hue: '#b9824a',
    unlock: { fossil: 'skeleton' },
    altUnlock: { star: 'k5_sloedla' },
    cards: ['skeleton'],
    findMe: 'book_mosi_later',
  },
  {
    id: 'tennur',
    name: 'Risaeðlutennur',
    title: 'Af hverju voru risaeðlur með svona ólíkar tennur?',
    src: '/myndbond/tennur.mp4?v=d7336718',
    poster: videoUrl('tennur-thumb.webp'),
    hue: '#c4604a',
    unlock: { fossil: 'tooth' },
    altUnlock: { star: 'k6_gramedla' },
    cards: ['tooth'],
    findMe: 'book_mosi_later',
  },
  // The two recordings have their own watch history, separate from the playable opening and closing chapters.
  {
    id: 'formali',
    name: titleOf('formali'),
    title: 'Formáli · ' + titleOf('formali'),
    src: '/myndbond/formali.mp4' + OPENING_MIX,
    poster: videoUrl('formali-thumb.webp'),
    hue: '#206173',
    unlock: { seen: STORY_COMPLETE },
    bonus: true,
    description: 'Formáli',
    duration: '1:11',
    label: 'Bónusefni, Formáli, Leynileiðin, 1 mínúta og 11 sekúndur',
  },
  {
    id: 'ferdin-til-baka',
    name: titleOf('ferdin'),
    title: titleOf('ferdin'),
    src: '/myndbond/ferdin-til-baka.mp4',
    poster: videoUrl('ferdin-til-baka-thumb.webp'),
    hue: '#444782',
    unlock: { seen: STORY_COMPLETE },
    bonus: true,
    description: 'Syngdu með',
    duration: '3:32',
    label: 'Bónusefni, Ferðin til baka, myndband með söngtexta, 3 mínútur og 32 sekúndur',
  },
];

/**
 * The friends' own pieces of "Stærsta bekkjarmynd í heimi", one for each of the seven: played from the friend's card, so the child sees
 * something new on the day they meet, long before the whole film opens. A card is only there once its friend is met.
 */
export const FRIEND_CLIPS = [
  ['flugedla', 'Hversu stór var Flugeðla?', '#d97a8c'],
  ['kambedla', 'Hversu stór var Kambeðla?', '#8f6aa3'],
  ['mosi', 'Hversu stór er Mosi?', '#7da24a'],
  ['sloedla', 'Hversu stór var Slóeðla?', '#5b6fb5'],
  ['gramedla', 'Hversu stór var Grameðla?', '#b37955'],
  ['uggedla', 'Hversu stór var Uggeðla?', '#47908a'],
  ['thorsedla', 'Hversu langur var Þórseðla?', '#e9b14d'],
].map(([friend, title, hue]) => ({
  id: `bekkjarmynd-${friend}`,
  name: title,
  title,
  src: `/myndbond/bekkjarmynd-${friend}.mp4`,
  hue,
  unlock: { start: true },
  cards: [friend],
}));

/** "3D myndbönd": shows for red/cyan glasses, in story order. Fiðrildadansinn is open from the start; the others unlock with their friends. */
export const BOOK_3D = [
  {
    id: 'fidrildi3d',
    name: 'Fiðrildadansinn',
    title: 'Fiðrildadansinn',
    chapter: 'fidrildi3d',
    poster: videoUrl('fidrildi3d-thumb.webp'),
    hue: '#9cb24a',
    unlock: { start: true },
    label: 'Fiðrildadansinn, þrívíddarmyndband, með rauðum og bláum gleraugum',
  },
  {
    // a show for a screen lying flat on a table (chapters/tjorn3d.js): unlocks with Uggeðla's star (chapter 2)
    id: 'tjorn3d',
    name: 'Uggeðla í tjörninni',
    title: 'Uggeðla í tjörninni',
    chapter: 'tjorn3d',
    poster: videoUrl('tjorn3d-thumb.webp'),
    hue: '#4f8fc0',
    unlock: { star: 'k2_uggedla' },
    label: 'Uggeðla í tjörninni, þrívíddarsýning á borði, skjárinn lagður flatur, með rauðum og bláum gleraugum',
  },
  {
    id: 'flugedla3d',
    name: 'Flugeðla og fiðrildið',
    title: 'Flugeðla og fiðrildið',
    chapter: 'flugedla3d',
    poster: videoUrl('flugedla3d-thumb.webp'),
    hue: '#d97a8c',
    unlock: { star: 'k4_flugedla' },
    label: 'Flugeðla og fiðrildið, þrívíddarmyndband, með rauðum og bláum gleraugum',
  },
  {
    id: 'gramedla3d',
    name: 'Grameðla kemur!',
    title: 'Grameðla kemur!',
    chapter: 'gramedla3d',
    poster: videoUrl('gramedla3d-thumb.webp'),
    hue: '#c27a3e',
    unlock: { star: 'k6_gramedla' },
    altUnlock: { star: 'k3_gramedla' },
    label: 'Grameðla kemur!, þrívíddarmyndband, með rauðum og bláum gleraugum',
  },
];

/**
 * Shows of the game's own, with no glasses: played alone in the show player's frame.
 * The first flight unlocks on landing at the far pool. Older saves have only the star.
 * "Djamm skógarins" (chapter 5's music show) unlocks with Slóeðla's star (`k5_sloedla`), and "Stjörnuhátíðin" (the festival's party)
 * and "Ferðin til baka" (the ride back, the story's credits) unlock once the festival has been seen (`seen: 'hatid'`).
 */
export const BOOK_SHOWS = [
  {
    id: 'vaengir',
    name: 'Vængir yfir dalnum',
    title: 'Vængir yfir dalnum',
    chapter: 'vaengir',
    poster: videoUrl('vaengir-thumb.webp'),
    hue: '#26776f',
    unlock: { seen: FLIGHT.landed },
    label: 'Vængir yfir dalnum, flug Egils og Flugeðlu yfir skóginn og fossinn',
  },
  {
    id: 'djamm',
    name: 'Djamm skógarins',
    title: 'Djamm skógarins',
    chapter: 'djamm',
    poster: videoUrl('djamm-thumb.webp'),
    hue: '#e2833a',
    unlock: { star: 'k5_sloedla' },
    label: 'Djamm skógarins, tónlistarmyndband úr leiknum',
  },
  {
    id: 'veisla',
    name: titleOf('hatid'),
    title: titleOf('hatid'),
    chapter: 'veisla',
    poster: videoUrl('veisla-thumb.webp'),
    hue: '#3d4f9a',
    unlock: { seen: 'hatid' },
    label: 'Stjörnuhátíðin, veislan úr leiknum',
  },
  {
    // the ride back after the festival (chapters/ferdin.js): the festival from Egill's lift, the owner's song to its end
    id: 'ferdin',
    name: titleOf('ferdin'),
    title: titleOf('ferdin'),
    chapter: 'ferdin',
    poster: videoUrl('ferdin-thumb.webp'),
    hue: '#2a3a7a',
    unlock: { seen: 'hatid' },
    label: 'Ferðin til baka, lokalagið úr leiknum',
  },
];

export const videoSeenId = id => `video:${id}`;

export function isVideoUnlocked(video, state) {
  if (!video?.unlock) return false;
  // A finished save also covers missing individual scene markers.
  if (storyComplete(state)) return true;
  if (video.bonus) return false;
  if (video.id === 'vaengir') {
    const seen = state?.seen ?? [];
    return !!state?.stars?.includes('k4_flugedla') &&
      (!seen.includes(FLIGHT.invitation) || seen.includes(FLIGHT.landed) || state.stars.includes('k5_sloedla'));
  }
  return isUnlocked(video, state);
}

export function isVideoNew(video, state) {
  return !video?.unlock?.start && isVideoUnlocked(video, state) && !(state?.seen ?? []).includes(videoSeenId(video.id));
}

export function videoForCard(cardId, videos = BOOK_VIDEOS) {
  if (!cardId) return null;
  return videos.find(video => Array.isArray(video.cards) && video.cards.includes(cardId)) ?? null;
}

/**
 * The Myndbönd page on `leaf` (book.js's { el, pages, tiles }), over the `save` and the book's `audio`.
 * `onOpenVideo(video, fromRect)` opens a found video in the player; `onOpenShow(entry)` plays an entry that is a chapter (`shows`,
 * BOOK_3D, and `own`, BOOK_SHOWS: the game's own shows, above the bonus films); `onChange()` is told when a tile's seen
 * state changes.
 */
export function createVideosPage(leaf, { save, favourite = null, audio = null, win = globalThis.window, videos = BOOK_VIDEOS, shows = BOOK_3D, own = BOOK_SHOWS, onOpenVideo = null, onOpenShow = null, onChange = null } = {}) {
  const doc = leaf.el.ownerDocument;
  const make = (tag, className) => {
    const element = doc.createElement(tag);
    element.className = className;
    return element;
  };
  let lastOpen = -Infinity;
  let findLine = null;

  const tileOf = (video, threeD) => {
    const tile = make('button', threeD ? 'tile video-tile video-tile-3d' : 'tile video-tile');
    tile.setAttribute('type', 'button');
    tile.setAttribute('data-video', video.id);
    tile.style.setProperty('--hue', video.hue);
    if (video.wide) tile.classList.add('video-tile-wide');
    const picture = make('span', 'tile-picture');
    const img = doc.createElement('img');
    img.decoding = 'async';
    if (!video.bonus) img.src = video.poster;
    img.alt = '';
    img.draggable = false;
    const playBadge = make('span', 'video-play-badge');
    playBadge.setAttribute('aria-hidden', 'true');
    playBadge.innerHTML = ICONS.play;
    picture.append(img, playBadge);
    if (threeD) {
      const glasses = make('span', 'video-3d-badge');
      glasses.textContent = '3D';
      glasses.setAttribute('aria-hidden', 'true');
      picture.append(glasses);
    }
    const name = make('span', 'tile-name');
    name.textContent = video.name;
    const badge = make('span', 'badge-new');
    badge.textContent = 'Nýtt!';
    badge.setAttribute('aria-hidden', 'true');
    tile.append(picture, name);
    return { video, tile, picture, img, name, badge, playBadge, threeD };
  };
  const regular = videos.filter(video => !video.bonus).map(video => tileOf(video, false));
  const bonus = videos.filter(video => video.bonus).map(video => {
    const item = tileOf(video, false);
    item.tile.classList.add('video-bonus');
    const tag = make('span', 'video-bonus-tag');
    tag.textContent = 'Bónusefni';
    const duration = make('span', 'video-bonus-time');
    duration.textContent = `${video.description} · ${video.duration}`;
    item.tile.append(tag, duration);
    return item;
  });
  const threeDs = shows.map(video => tileOf(video, true));
  // the game's own shows: a video's tile (no 3D mark), marked as a show for the page's style and the tests
  const ownShows = own.map(video => {
    const item = tileOf(video, false);
    item.tile.classList.add('video-tile-show');
    return item;
  });
  const items = [...regular, ...ownShows, ...bonus, ...threeDs];

  const [left, right] = leaf.tiles;
  left.classList.add('video-tiles');
  right.classList.add('video-tiles');
  // Only the educational videos count towards the places on the left (a wide one takes two) and the four on the right.
  // Both bonus films share a row, so unlocking them never moves the fossil videos to another page.
  const leftCount = threeDs.length ? Math.max(regular.length - 4, Math.ceil(regular.length / 2)) : 4;
  const wide = regular.slice(0, leftCount).filter(item => item.video.wide).length;
  const showsOnLeft = !ownShows.length || leftCount + wide + ownShows.length <= LEFT_PLACES;
  left.append(...regular.slice(0, leftCount).map(item => item.tile), ...(showsOnLeft ? ownShows : []).map(item => item.tile));
  right.append(...regular.slice(leftCount).map(item => item.tile), ...(showsOnLeft ? [] : ownShows).map(item => item.tile));
  if (!showsOnLeft) right.classList.add('with-show');
  if (!showsOnLeft && ownShows.length === 4) right.classList.add('four-shows');
  let column = null;
  if (threeDs.length) {
    // The 3D column has its own heading.
    right.classList.add('with-3d');
    column = make('div', 'video-3d-column');
    const head = make('h3', 'video-3d-head');
    const mark = make('span', 'glasses-3d');
    mark.textContent = '3D';
    head.append(mark, doc.createTextNode(' myndbönd'));
    column.append(head, ...threeDs.map(item => item.tile));
    right.append(column);
  }

  function render() {
    const state = bookState(save);
    for (const { video, tile, img, name, badge, playBadge } of items) {
      const open = isVideoUnlocked(video, state);
      if (video.bonus) {
        // Keep even the poster and the accessible button out of the book until the story is complete.
        if (!open) { tile.remove(); continue; }
        if (!tile.parentNode) {
          img.src = video.poster;
          right.insertBefore(tile, column);
        }
      }
      const fresh = isVideoNew(video, state);
      tile.classList.toggle('found', open && !fresh);
      tile.classList.toggle('new', fresh);
      tile.classList.toggle('unfound', !open);
      playBadge.hidden = !open;
      name.textContent = open ? video.name : '?';
      const kept = open && favourite?.matches(video);
      const needsNet = open && video.src?.startsWith('/myndbond/') && !kept && win?.navigator?.onLine === false;
      tile.classList.toggle('needs-net', !!needsNet);
      tile.classList.toggle('kept', !!kept);
      const hint = needsNet ? ', þarf net' : kept ? ', í tækinu' : '';
      tile.setAttribute('aria-label', open ? (video.label ?? `${video.name}, myndband`) + hint : `${video.name} (ólæst síðar)`);
      if (fresh && badge.parentNode !== tile) tile.append(badge);
      if (!fresh) badge.remove();
    }
  }

  function hasNew() {
    const state = bookState(save);
    return items.some(({ video }) => isVideoNew(video, state));
  }

  function wiggle(item) {
    audio?.sfx?.('wiggle');
    if (!findLine || findLine.done) findLine = audio?.narrate?.(item.video.findMe ?? FIND_ME) ?? null;
    if (typeof item.tile.animate !== 'function') return;
    const turns = reducedMotion(win)
      ? [{ opacity: 1 }, { opacity: 0.55 }, { opacity: 1 }]
      : [{ rotate: '0deg' }, { rotate: '-7deg' }, { rotate: '6deg' }, { rotate: '-4deg' }, { rotate: '2.5deg' }, { rotate: '0deg' }];
    item.tile.animate(turns, { duration: WIGGLE_MS, easing: 'ease-in-out' });
  }

  function nod(id, delay = 0) {
    const item = items.find(entry => entry.video.id === id);
    if (typeof item?.tile.animate !== 'function') return;
    const keyframes = reducedMotion(win)
      ? [{ opacity: 1 }, { opacity: 0.6 }, { opacity: 1 }]
      : [{ scale: '1', rotate: '0deg' }, { scale: '1.14', rotate: '-3deg' }, { scale: '0.97', rotate: '2deg' }, { scale: '1', rotate: '0deg' }];
    item.tile.animate(keyframes, { duration: NOD_MS, delay, easing: 'cubic-bezier(.3, 1.4, .5, 1)' });
  }

  function tap(item, fromContents = false) {
    const state = bookState(save);
    if (!isVideoUnlocked(item.video, state)) {
      wiggle(item);
      return;
    }
    const now = Date.now();
    if (now - lastOpen < SAME_TAP_MS) return;
    lastOpen = now;
    audio?.sfx?.('tile');
    if (item.video.chapter) {
      const wasNew = save.addSeen(videoSeenId(item.video.id));
      render();
      if (wasNew) onChange?.();
      onOpenShow?.(item.video);
    } else onOpenVideo?.(item.video, fromContents ? null : item.picture.getBoundingClientRect());
  }

  for (const item of items) pressable(item.tile, { audio, sound: null, win, onTap: () => tap(item) });
  win?.addEventListener?.('online', render);
  win?.addEventListener?.('offline', render);
  render();
  function replay(id) {
    const item = items.find(entry => entry.video.id === id);
    if (item && storyComplete(bookState(save))) tap(item, true);
  }
  return { render, hasNew, nod, replay };
}

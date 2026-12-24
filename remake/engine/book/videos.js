import { pressable, reducedMotion } from './fx.js';
import { pictureButton } from './picture.js';
import { ICONS } from './icons.js';
import { isUnlocked, bookState, FIND_ME } from './cards.js';
import { STORY_COMPLETE, storyComplete } from './map-chapters.js';
import { FLIGHT } from '../save.js';
import { titleOf, OPENING_MIX } from './story-titles.js';
import { videoUrl } from './video-assets.js';

// A new reader can touch the two available films directly. As the library grows
// the same tiles live inside illustrated collections, with at most five per spread.
// Each friend's own piece of "Stærsta bekkjarmynd í heimi" (FRIEND_CLIPS) has no tile: it plays from the friend's card.
// Only "Heimur risaeðlanna" and "Fiðrildadansinn" (3D) are open from the start (without a "Nýtt!" badge) so the child can try both
// a video and 3D glasses immediately without spoiling later chapters; every other video, 3D show and game show unlocks progressively
// through play, and linked cards in the card viewer get a button to open their video directly.

const WIGGLE_MS = 560;
const NOD_MS = 620;
const SAME_TAP_MS = 500;
const FILMS_PER_SPREAD = 5;

export const BOOK_VIDEOS = [
  // ---- The story's films, in chapter order (start -> K1 -> K2 -> K3 -> K4 -> K5 -> K6 -> Festival) ----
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
    // place of two films, "Lengd Þórseðlu" and "Stærð Grameðlu".
    id: 'bekkjarmynd',
    name: 'Stærsta bekkjarmynd í heimi',
    title: 'Stærsta bekkjarmynd í heimi',
    src: '/myndbond/bekkjarmynd.mp4?v=901cb22c',
    poster: videoUrl('bekkjarmynd-thumb.webp'),
    hue: '#e4484d',
    unlock: { star: 'k6_gramedla' },
    altUnlock: { star: 'k3_gramedla' },
    cards: [],
    findMe: 'book_mosi_later',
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

const REMADE = { uggedla: '?v=f08ac383' }; // a clip made again gets a new address: browsers keep a film for a day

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
  src: `/myndbond/bekkjarmynd-${friend}.mp4${REMADE[friend] ?? ''}`,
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
    let stars;
    if (video.id === 'ferdin') {
      stars = make('span', 'film-symbol');
      stars.setAttribute('aria-hidden', 'true');
      stars.innerHTML = '<svg viewBox="0 0 32 32" fill="currentColor"><path d="M5 22 13 8l12 9" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="5" cy="22" r="4"/><circle cx="13" cy="8" r="4"/><path d="m23 9 2.8 6.2L32 18l-6.2 2.8L23 27l-2.8-6.2L14 18l6.2-2.8z"/></svg>';
    }
    const badge = make('span', 'badge-new');
    badge.textContent = 'Nýtt!';
    badge.setAttribute('aria-hidden', 'true');
    tile.append(picture, name);
    return { video, tile, picture, img, name, badge, playBadge, threeD, stars };
  };
  const regular = videos.filter(video => !video.bonus).map(video => tileOf(video, false));
  const bonus = videos.filter(video => video.bonus).map(video => {
    const item = tileOf(video, false);
    item.tile.classList.add('video-bonus');
    const tag = make('span', 'video-bonus-tag');
    tag.textContent = 'Bónusefni';
    const duration = make('span', 'video-bonus-time');
    duration.textContent = `${video.description} · ${video.duration}`;
    if (video.id === 'ferdin-til-baka') {
      const mic = make('span', 'film-symbol');
      mic.setAttribute('aria-hidden', 'true');
      mic.innerHTML = '<svg viewBox="0 0 32 32" fill="currentColor"><rect x="10" y="1" width="12" height="19" rx="6"/><path d="M5 14a11 11 0 0 0 22 0M16 25v5m-6 0h12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
      duration.prepend(mic);
    }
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
  const pages = [left, right];
  const toolbar = make('div', 'film-toolbar');
  const nav = (label, glyph, action) => {
    const button = make('button', 'film-nav');
    button.type = 'button';
    button.setAttribute('aria-label', label);
    button.textContent = glyph;
    pressable(button, { audio, win, sound: 'turn', onTap: action });
    return button;
  };
  const up = nav('Aftur í myndbönd', '←', () => reset(true));
  const heading = make('strong', 'film-heading');
  heading.setAttribute('aria-live', 'polite');
  const arrows = make('div', 'film-arrows');
  const prev = nav('Fyrri myndir', '←', () => turn(-1));
  const counter = make('span', 'film-page');
  const next = nav('Fleiri myndir', '→', () => turn(1));
  toolbar.append(up, heading);
  arrows.append(prev, counter, next);
  leaf.pages[0].append(toolbar);
  leaf.pages[1].append(arrows);
  for (const page of pages) page.classList.add('film-grid');
  const categories = [
    { id: 'story', name: 'Úr sögunni', color: 'night', entries: ownShows },
    { id: 'learn', name: 'Fróðleikur', color: 'green', entries: regular },
    { id: 'glasses', name: '3D með gleraugum', color: 'lake', entries: threeDs },
    { id: 'bonus', name: 'Bónusefni', color: 'plum', entries: bonus },
  ];
  let section = null, pageIndex = 0, greeted = false, grouped = false;
  let latest = null, landing = null;
  const unread = row => row.tile.classList.contains('new');
  // Spreads are balanced (12 posters become 4 + 4 + 4). Invert the same
  // boundaries for both Mosi's invitation and the poster on a shelf.
  const pageOf = (list, item) => Math.floor(list.indexOf(item) * Math.ceil(list.length / FILMS_PER_SPREAD) / list.length);
  const preferred = fresh => {
    if (fresh.has(landing?.tile)) return landing.tile;
    return fresh.has(section?.preview?.tile) ? section.preview.tile : null;
  };
  function showCategory(group) {
    audio?.stop?.();
    section = group;
    landing = group.preview;
    pageIndex = landing ? pageOf(group.available, landing) : 0;
    arrange();
    onChange?.();
    up.focus?.({ preventScroll: true });
  }
  function turn(delta) {
    pageIndex += delta;
    arrange();
    onChange?.();
    (next.disabled ? prev : next).focus?.({ preventScroll: true });
  }
  function reset(focus = false) {
    if (!section) return false;
    const previous = section;
    section = null;
    landing = null;
    pageIndex = 0;
    arrange();
    onChange?.();
    if (focus) previous.button?.focus?.({ preventScroll: true });
    return true;
  }
  function back() {
    if (!reset(true)) return false;
    audio?.sfx?.('turn');
    return true;
  }
  function greet() {
    if (greeted || section || !grouped || !categories[0].available.length) return;
    greeted = true;
    audio?.narrate?.('book_val_myndir');
  }

  // The cover previews the actual film the child will see on opening this
  // shelf. Change just the image, so focus stays on the same button.
  function updateCover(group, create = false) {
    const featured = group.available.includes(latest) && unread(latest);
    group.preview = featured ? latest : group.available.find(unread);
    const hero = group.preview ?? group.available.find(row => row.video.id === 'veisla') ?? group.available[0];
    // Never mount a bonus thumbnail before the last chimes.
    if (!hero || (!group.button && !create)) return;
    if (!group.button) {
      group.poster = hero.video.poster;
      group.button = pictureButton(doc, { art: group.poster, color: group.color, label: group.name, className: 'film-group' });
      group.button.setAttribute('data-films', group.id);
      group.caption = make('small', 'film-preview-name');
      group.button.querySelector('.pc-label').append(group.caption);
      if (group.id === 'glasses') {
        const lenses = make('span', 'film-glasses');
        lenses.setAttribute('aria-hidden', 'true');
        group.button.querySelector('.pc-art').append(lenses);
      }
      pressable(group.button, { audio, win, sound: 'turn', onTap: () => showCategory(group) });
    } else if (group.poster !== hero.video.poster) {
      group.poster = hero.video.poster;
      group.button.querySelector('.pc-fill').src = group.poster;
    }
    group.button.classList.toggle('has-unseen', !!group.preview);
    group.button.classList.toggle('latest', featured && !section && grouped);
    group.caption.hidden = !featured;
    group.caption.textContent = featured ? hero.video.name : '';
    group.button.setAttribute('aria-label', group.name + (group.preview ? ', nýtt, ' + hero.video.name : ''));
    return group.button;
  }

  function arrange() {
    const unlocked = items.filter(item => item.available);
    for (const group of categories) group.available = group.entries.filter(item => item.available);
    const groups = categories.filter(group => group.available.length);
    grouped = unlocked.length > 4 && groups.length > 1;
    if (!grouped || !section?.available.length) section = null;
    const list = section ? section.available : grouped ? [] : unlocked;
    const total = Math.max(1, Math.ceil(list.length / FILMS_PER_SPREAD));
    pageIndex = Math.max(0, Math.min(total - 1, pageIndex));
    const start = Math.ceil(pageIndex * list.length / total);
    const end = Math.ceil((pageIndex + 1) * list.length / total);
    const spread = grouped && !section ? groups.map(group => updateCover(group, true)) : list.slice(start, end).map(row => row.tile);
    prev.classList.toggle('has-unseen', list.slice(0, start).some(unread));
    next.classList.toggle('has-unseen', list.slice(end).some(unread));
    toolbar.hidden = !section;
    heading.textContent = section?.name ?? '';
    arrows.hidden = total < 2;
    counter.textContent = (pageIndex + 1) + ' / ' + total;
    prev.disabled = pageIndex === 0;
    next.disabled = pageIndex >= total - 1;
    leaf.el.classList.toggle('film-inside', Boolean(section));
    leaf.el.setAttribute('data-films-page', section?.id ?? (grouped ? 'menu' : 'all'));
    for (const group of categories) if (group.button) group.button.hidden = !spread.includes(group.button);
    // Keep references for linked cards, watch history and in-place updates.
    for (const item of items) {
      item.tile.hidden = !spread.includes(item.tile);
      if (!item.tile.parentNode && (!item.video.bonus || item.available)) right.append(item.tile);
    }
    const split = Math.ceil(spread.length / 2);
    for (const [i, page] of pages.entries()) {
      const row = i ? spread.slice(split) : spread.slice(0, split);
      // On a five-film spread, the first three share a page. Give the
      // advertised poster the wide slot and hold it there through playback.
      if (row.length === 3 && row.includes(landing?.tile)) {
        row.splice(row.indexOf(landing.tile), 1);
        row.unshift(landing.tile);
      }
      page.setAttribute('data-count', String(row.length));
      // Keep native keyboard order aligned with the two illustrated pages.
      const current = Array.from(page.children).filter(el => row.includes(el));
      const moved = row.some((el, j) => current[j] !== el);
      for (const [j, tile] of row.entries()) {
        tile.hidden = false;
        tile.classList.toggle('film-lead', j === 0 && row.length === 3);
        tile.style.order = String(j);
        if (moved) page.append(tile);
      }
    }
  }

  function render() {
    const state = bookState(save);
    for (const item of items) {
      const { video, tile, img, name, badge, playBadge } = item;
      const open = isVideoUnlocked(video, state);
      item.available = open;
      if (video.bonus) {
        if (!open) { tile.remove(); continue; }
        if (!tile.parentNode) img.src = video.poster;
      }
      const fresh = isVideoNew(video, state);
      tile.classList.toggle('found', open && !fresh);
      tile.classList.toggle('new', fresh);
      tile.classList.toggle('unfound', !open);
      playBadge.hidden = !open;
      name.textContent = open ? video.name : '?';
      if (open && item.stars) name.prepend(item.stars);
      const kept = open && favourite?.matches(video);
      const needsNet = open && video.src?.startsWith('/myndbond/') && !kept && win?.navigator?.onLine === false;
      tile.classList.toggle('needs-net', !!needsNet);
      tile.classList.toggle('kept', !!kept);
      const hint = needsNet ? ', þarf net' : kept ? ', í tækinu' : '';
      tile.setAttribute('aria-label', open ? (video.label ?? `${video.name}, myndband`) + hint : `${video.name} (ólæst síðar)`);
      if (fresh && badge.parentNode !== tile) tile.append(badge);
      if (!fresh) badge.remove();
    }
    arrange();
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

  // Follow Mosi's invitation to the right shelf. The child still chooses
  // whether to play the film. Nothing is marked seen by this shortcut.
  function reveal(id, delay) {
    const item = items.find(row => row.video.id === id);
    if (!item || !isVideoNew(item.video, bookState(save))) return;
    const group = categories.find(g => g.available.includes(item));
    if (!group) return;
    const list = grouped ? group.available : items.filter(row => row.available);
    section = grouped ? group : null;
    landing = item;
    pageIndex = pageOf(list, item);
    arrange();
    onChange?.();
    nod(id, delay);
  }

  function tap(item, fromContents = false, fromRect = null) {
    const state = bookState(save);
    if (!isVideoUnlocked(item.video, state)) {
      wiggle(item);
      return;
    }
    const now = Date.now();
    if (now - lastOpen < SAME_TAP_MS) return;
    lastOpen = now;
    audio?.stop?.();
    audio?.sfx?.('tile');
    if (item.video.chapter) {
      const wasNew = save.addSeen(videoSeenId(item.video.id));
      render();
      if (wasNew) onChange?.();
      onOpenShow?.(item.video);
    } else onOpenVideo?.(item.video, fromContents ? null : fromRect ?? item.picture.getBoundingClientRect());
  }

  for (const item of items) pressable(item.tile, { audio, sound: null, win, onTap: () => tap(item) });
  win?.addEventListener?.('online', render);
  win?.addEventListener?.('offline', render);
  render();
  function replay(id) {
    const item = items.find(entry => entry.video.id === id);
    if (item && storyComplete(bookState(save))) tap(item, true);
  }
  function enter(id, fromRect) {
    const item = items.find(row => row.video.id === id);
    if (item) tap(item, false, fromRect);
  }
  function highlight(id) {
    latest = id ? items.find(row => row.video.id === id && row.available && unread(row)) : null;
    for (const group of categories) updateCover(group);
  }
  const tiles = items.map(item => item.tile);
  return { render, hasNew, nod, reveal, replay, reset, back, greet, enter, highlight, preferred, tiles: () => tiles };
}

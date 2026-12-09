// Ferðin til baka's photographs (spec §4): 22 captures of the game itself, three at each friend's stop, two of the giant tracks, one
// big of Mosi and Egill's first meeting and one of everyone at the festival. Each rises from below on the first beat of a bar, stays,
// and all of a stop's sink away together as the stop ends. Pure: which, where and when; the pictures themselves are
// assets/ferdin/<id>.webp (800x600, picked by the owner from tools/ferdin-photos.mjs's sheets), drawn in a later task.
//
//   SLOTS            bars after a stop's first bar line at which its photographs rise, in order
//   PHOTOS           [{ id: '<stop>-<n>', stop, n, side, big, file }]: a friend's three left, right, left; the rest centre and big
//   PHOTO            { rise, away, tilt }: seconds to come up, seconds to sink away, each slot's tilt in degrees
//   riseAt(photo)    the second of the bar line it rises on
//   goneAt(photo)    the second it has sunk away by: its stop's end (everyone's: the bar line before the held note)
//   photosAt(t)      [{ id, level, u }] the ones on the screen: level 0..1 how far in (eased), u 0..1 while it rises, 1 while it
//                    stays, 1..2 while it sinks away
//   layoutOf(aspect) { line, name, mosi, photo: [r0, r1, r2], centre, egill }: each [x, y, w, h] in fractions of the frame from its top
//                    left; wide at aspect >= 1, upright below; a photograph is 4:3 at both
//   wanted(seconds)  the ids of the photographs of the stop a second is in and of the next: all that may be in memory then
//   createPhotos(doc, { base, aspect, reduced, load })
//                    { element, update(seconds), loaded(), missing(), dispose() }: div.ferdin-myndir holding a framed img
//                    (div.ferdin-mynd[data-photo]) only for a wanted photograph that has decoded; asked for when its stop becomes
//                    the next, dropped as soon as it is no longer wanted (it has sunk away by its stop's end). A load that fails is
//                    missing: warned of once, never drawn, never asked for again. Moved only through opacity and transform.
import { BARS, barBefore, sectionOf } from './ferdin-score.js';
import { SONG } from './ferdin-song.js';
import { ORDER, STOPS, stopOf, stopAt } from './ferdin-stops.js';

export const SLOTS = { gramedla: [2, 4, 6], sloedla: [2, 4, 6], sporin: [0, 2], flugedla: [2, 6, 10], thorsedla: [2, 4, 6], uggedla: [0, 2, 4], kambedla: [2, 6, 10], mosi: [4], allir: [4] };
export const PHOTO = { rise: 0.8, away: 1.2, tilt: [-4, 3, -2] };

const SIDES = ['left', 'right', 'left'];
export const PHOTOS = Object.entries(SLOTS).flatMap(([stop, bars]) => bars.map((_, i) => {
  const friend = ORDER.includes(stop);
  const id = `${stop}-${i + 1}`;
  return { id, stop, n: i + 1, side: friend ? SIDES[i] : 'centre', big: !friend, file: `${id}.webp` };
}));

export const riseAt = photo => BARS[sectionOf(stopOf(photo.stop).section).bar + SLOTS[photo.stop][photo.n - 1]];

// All of a stop's photographs are gone by its end; everyone's photograph already by the bar line before the held note, so the sky
// is clear for the constellations then.
const endOf = stop => (stop === 'allir' ? BARS[barBefore(SONG.held.from)] : stopOf(stop).to);
export const goneAt = photo => endOf(photo.stop);
const ease = x => x * x * (3 - 2 * x);
const TIMES = PHOTOS.map(photo => ({ id: photo.id, start: riseAt(photo), end: endOf(photo.stop) }));

export function photosAt(seconds) {
  const shown = [];
  for (const { id, start, end } of TIMES) {
    if (!(seconds >= start) || seconds >= end) continue;
    const rising = (seconds - start) / PHOTO.rise;
    const going = (end - seconds) / PHOTO.away;
    const level = ease(Math.min(1, rising, going));
    const u = rising < 1 ? rising : going < 1 ? 2 - going : 1;
    shown.push({ id, level, u });
  }
  return shown;
}

// Where things sit on the screen (first values, spec §4 and §5): the chorus line low, the friend's name high, a friend's photographs
// left, right and left again (the third laid over the first), the big ones in the middle, and Egill's place between, kept clear.
// The wide centre is a fifth wider than a friend's photograph and no more: Egill floats whole between it and the line (ferdin-ride.js).
const WIDE = {
  line: [0.08, 0.80, 0.84, 0.14], name: [0.25, 0.05, 0.50, 0.13],
  photo: [[0.03, 0.22, 0.30, 0.36], [0.67, 0.22, 0.30, 0.36], [0.05, 0.30, 0.30, 0.36]],
  centre: [0.32, 0.19, 0.36, 0.432], egill: [0.38, 0.48, 0.24, 0.30],
  mosi: [0.25, 0.05, 0.50, 0.13], // (Task 7) Mosi's name: where a friend's is (the top band is free once the bridge's first line has gone)
};
// Upright, Egill's place ends at his boots: at a friend's stop his body (raised hands to soles, whatever his bob) is drawn between
// 0.453 and 0.661 of the frame's height, so 0.42 to 0.69 holds him with a margin, and the sky under it is free for the song's words.
const UPRIGHT = {
  line: [0.04, 0.86, 0.92, 0.09], name: [0.10, 0.04, 0.80, 0.09],
  photo: [[0.03, 0.15, 0.44, 0.206], [0.53, 0.15, 0.44, 0.206], [0.05, 0.19, 0.44, 0.206]],
  centre: [0.06, 0.15, 0.88, 0.4125], egill: [0.27, 0.42, 0.46, 0.27],
  mosi: [0.10, 0.585, 0.80, 0.065], // (Task 7) Mosi's name: under the big photograph, over him (the bridge's lines hold both bands)
};
export function layoutOf(aspect) {
  const map = aspect >= 1 ? WIDE : UPRIGHT;
  return { line: [...map.line], name: [...map.name], mosi: [...map.mosi], photo: map.photo.map(r => [...r]), centre: [...map.centre], egill: [...map.egill] };
}

export function wanted(seconds) {
  const { index } = stopAt(seconds);
  const stops = [STOPS[index]?.id, STOPS[index + 1]?.id];
  return PHOTOS.filter(photo => stops.includes(photo.stop)).map(photo => photo.id);
}

const decode = doc => url => {
  const img = doc.createElement('img');
  img.decoding = 'async';
  img.src = url;
  return img.decode().then(() => img);
};
const round = x => Math.round(x * 1000) / 1000;

export function createPhotos(doc, { base = 'assets/ferdin/', aspect = 16 / 10, reduced = false, load = decode(doc) } = {}) {
  const element = doc.createElement('div');
  element.className = 'ferdin-myndir';
  element.setAttribute('aria-hidden', 'true');
  // One layer of its own (style.css places it, so this z-index makes it a stacking context), under the names and the song's words
  // that come after it on the ride's page. A frame's own z-index (frameOf) orders a stop's three among themselves; left to the
  // page it was weighed against the words, which have none, and a photograph on its way in or out lay over every line it passed
  // (the playtest of 2026-12-09: "því leiðin kallar" under the sinking tracks at 56 s, "risaeðlum" under Kambeðla's at 136 s).
  // Rising from below and sinking away below, every photograph crosses a line's place: now it passes behind the words.
  element.style.zIndex = '0';
  const map = layoutOf(aspect);
  const frames = new Map(); // id -> { frame, photo, drop, shown } for each decoded, wanted photograph
  const asked = new Set(); // ids whose load is under way
  const failed = []; // ids whose load failed, in the order they failed
  let want = new Set();
  let gone = false;

  const place = photo => (photo.big ? map.centre : map.photo[photo.n - 1]);
  function frameOf(photo, image) {
    const frame = doc.createElement('div');
    frame.className = photo.big ? 'ferdin-mynd stor' : 'ferdin-mynd';
    frame.setAttribute('data-photo', photo.id);
    const [x, y, w, h] = place(photo);
    Object.assign(frame.style, { left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%`, zIndex: String(photo.n), opacity: '0' });
    const img = image && image.tagName === 'IMG' ? image : doc.createElement('img');
    if (img !== image) img.src = base + photo.file;
    img.alt = '';
    frame.append(img);
    // from wholly under the frame's bottom edge (in its own heights, and a little more for the tilt and the shadow) up into its place
    const drop = ((1 - y) / h) * 100 + 12;
    const tilt = PHOTO.tilt[(photo.n - 1) % PHOTO.tilt.length] * (photo.big ? 0.5 : 1);
    return { frame, img, photo, drop, tilt, shown: '' };
  }
  // off the page, and its pixels let go now rather than at the next collection
  const letGo = entry => { entry.frame.remove(); entry.img.removeAttribute?.('src'); };

  function ask(id) {
    if (asked.has(id) || frames.has(id) || failed.includes(id)) return;
    const photo = PHOTOS.find(p => p.id === id);
    asked.add(id);
    Promise.resolve()
      .then(() => load(base + photo.file))
      .then(image => {
        asked.delete(id);
        if (gone || !want.has(id) || frames.has(id)) return; // no longer wanted by the time it decoded: let it go
        const entry = frameOf(photo, image);
        frames.set(id, entry);
        element.append(entry.frame);
        draw(entry);
      }, error => {
        asked.delete(id);
        if (failed.includes(id)) return;
        failed.push(id);
        console.warn(`ferðin: photograph ${id} did not load (${error?.message ?? error}); its place stays empty`);
      });
  }

  let shownNow = new Map(); // id -> photosAt state at the last update
  function draw(entry) {
    const state = shownNow.get(entry.photo.id);
    let opacity = 0;
    let lift = entry.drop;
    if (state) {
      opacity = reduced ? state.level : Math.min(1, state.level * 2);
      const into = state.u <= 1 ? state.u : 2 - state.u; // 0 below the edge, 1 in place
      lift = reduced ? 0 : entry.drop * (1 - ease(Math.max(0, Math.min(1, into))));
    }
    const look = `${round(opacity)}|${round(lift)}`;
    if (look === entry.shown) return;
    entry.shown = look;
    entry.frame.style.opacity = String(round(opacity));
    entry.frame.style.transform = `translateY(${round(lift)}%) rotate(${entry.tilt}deg)`;
  }

  return {
    element,
    update(seconds) {
      if (gone) return;
      want = new Set(wanted(seconds));
      for (const [id, entry] of frames) {
        if (want.has(id)) continue;
        letGo(entry);
        frames.delete(id);
      }
      for (const id of want) ask(id);
      shownNow = new Map(photosAt(seconds).map(state => [state.id, state]));
      for (const entry of frames.values()) draw(entry);
    },
    loaded: () => [...frames.keys()],
    missing: () => [...failed],
    dispose() {
      gone = true;
      for (const entry of frames.values()) letGo(entry);
      frames.clear();
      element.remove?.();
    },
  };
}

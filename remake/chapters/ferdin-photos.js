// Ferðin til baka's photographs: 22 frames, three at each friend's stop, two of the giant tracks, one
// big of Mosi and Egill's first and last meeting and one of everyone at the festival. Each rises from below on the first beat of a bar, stays,
// and all of a stop's sink away together as the stop ends. Pure: which, where and when; the pictures themselves are
// assets/ferdin/<id>.webp (800x600, see assets/ferdin/SOURCES.md).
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
import { medallion, RELIEFS } from '../engine/book/medallions.js';
import { placeOf } from './ferdin-words.js';
import { envelope } from '../engine/book/keepsakes.js';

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
// The same print dissolves from the clearing to the mountain on "Við erum ekki smá lengur".
const farewell = SONG.lyrics.find(line => line.id === 'bridge-7');
export const farewellAt = seconds => ease(Math.min(1, Math.max(0,
  (seconds - farewell.at[0]) / (farewell.at[3] - farewell.at[0]))));
const backOut = (x, s = 1.15) => { const q = Math.max(0, Math.min(1, x)) - 1; return 1 + (s + 1) * q * q * q + s * q * q; };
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
  photo: [[0.03, 0.22, 0.30, 0.36], [0.67, 0.22, 0.30, 0.36], [0.03, 0.22, 0.30, 0.36]],
  centre: [0.32, 0.19, 0.36, 0.432], egill: [0.38, 0.48, 0.24, 0.30],
  mosi: [0.25, 0.05, 0.50, 0.13], // (Task 7) Mosi's name: where a friend's is (the top band is free once the bridge's first line has gone)
};
// Upright, Egill's place ends at his boots: at a friend's stop his body (raised hands to soles, whatever his bob) is drawn between
// 0.453 and 0.661 of the frame's height, so 0.42 to 0.69 holds him with a margin, and the sky under it is free for the song's words.
const UPRIGHT = {
  line: [0.04, 0.86, 0.92, 0.09], name: [0.10, 0.04, 0.80, 0.09],
  photo: [[0.03, 0.15, 0.44, 0.206], [0.53, 0.15, 0.44, 0.206], [0.03, 0.15, 0.44, 0.206]],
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

export function createPhotos(doc, { base = 'assets/ferdin/', aspect = 16 / 10, reduced = false, gifts = [], letter = false, load = decode(doc) } = {}) {
  const element = doc.createElement('div');
  element.className = 'ferdin-myndir';
  element.setAttribute('aria-hidden', 'true');
  // One layer of its own (style.css places it, so this z-index makes it a stacking context), under the names and the song's words
  // that come after it on the ride's page. A frame's own z-index (frameOf) orders a stop's three among themselves; left to the
  // page it was weighed against the words, which have none, and a photograph on its way in or out lay over every line it passed
  // (the playtest of 2026-12-09: "því leiðin kallar" under the sinking tracks at 56 s, "risaeðlum" under Kambeðla's at 136 s).
  // The new short reveal stays in its own slot. Keep this layer below the text on every aspect.
  element.style.zIndex = '0';
  const map = layoutOf(aspect);
  // These outgoing lyrics occupy the incoming frame. Give the last word
  // its full decay before revealing the new print, including in still mode.
  const after = { 'allir-1': 'chorus3-2' };
  if (aspect >= 1) Object.assign(after, { 'sloedla-2': 'verse1b-2', 'uggedla-2': 'pre2-2' });
  const frames = new Map(); // id -> { frame, photo, shown } for each decoded, wanted photograph
  const asked = new Set(); // ids whose load is under way
  const failed = []; // ids whose load failed, in the order they failed
  let want = new Set();
  let gone = false;

  const place = photo => {
    if (!photo.big) return map.photo[photo.n - 1];
    // Wider group portrait, still clear of the six constellations on the sides.
    if (photo.stop === 'allir' && aspect >= 1.4) return [.297, .2, .406, .39];
    return map.centre;
  };
  const timeOf = Object.fromEntries(TIMES.map(t => [t.id, t]));
  function frameOf(photo, image, goodbye) {
    const frame = doc.createElement('div');
    frame.className = photo.big ? 'ferdin-mynd stor' : 'ferdin-mynd';
    frame.setAttribute('data-photo', photo.id);
    const [x, y, w, h] = place(photo);
    Object.assign(frame.style, { left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%`, zIndex: String(photo.n), opacity: '0' });
    const pin = photo.n === 2 && RELIEFS[photo.stop] ? medallion(doc, photo.stop, 'ferdin-merki') : null;
    const gift = pin && gifts.find(g => g.id === photo.stop);
    const wrap = doc.createElement('span');
    wrap.className = 'ferdin-mynd-rammi';
    const img = image && image.tagName === 'IMG' ? image : doc.createElement('img');
    if (img !== image) img.src = base + photo.file;
    img.alt = '';
    wrap.append(img);
    if (goodbye) {
      goodbye.alt = '';
      goodbye.className = 'ferdin-kvedja';
      goodbye.style.opacity = '0';
      wrap.append(goodbye);
    }
    if (letter && photo.id === 'kambedla-1') {
      const stamp = doc.createElement('span');
      stamp.className = 'ferdin-bref';
      stamp.innerHTML = envelope;
      frame.append(stamp);
    }
    const glint = doc.createElement('span');
    glint.className = 'ferdin-mynd-glampi';
    glint.style.opacity = '0';
    frame.append(wrap, glint);
    if (pin) frame.append(pin);
    const tilt = PHOTO.tilt[(photo.n - 1) % PHOTO.tilt.length] * (photo.big ? 0.5 : 1);
    const clear = after[photo.id] ? placeOf(after[photo.id], aspect).out[1] : null;
    return { frame, img, goodbye, glint, photo, pin, gift, clear, tilt, shown: '', imgShown: '', glintShown: '' };
  }
  // off the page, and its pixels let go now rather than at the next collection
  const letGo = entry => {
    entry.frame.remove();
    entry.img.removeAttribute?.('src');
    entry.goodbye?.removeAttribute?.('src');
  };

  function ask(id) {
    if (asked.has(id) || frames.has(id) || failed.includes(id)) return;
    const photo = PHOTOS.find(p => p.id === id);
    asked.add(id);
    // Both sides use the same load window, including seeks directly into the goodbye.
    // A missing second picture leaves the first meeting on screen.
    const after = id === 'mosi-1' ? load(base + 'mosi-kvedja.webp').catch(() => null) : null;
    Promise.all([load(base + photo.file), after])
      .then(([image, goodbye]) => {
        asked.delete(id);
        if (gone || !want.has(id) || frames.has(id)) return; // no longer wanted by the time it decoded: let it go
        const entry = frameOf(photo, image, goodbye?.tagName === 'IMG' ? goodbye : null);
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
  let clockSec = 0;
  function draw(entry) {
    const state = shownNow.get(entry.photo.id);
    let opacity = 0;
    let lift = 0;
    let tilt = entry.tilt;
    let kbScale = 1;
    let glintOp = 0;
    let glintScale = 0.5;
    let glintX = 0;
    if (state) {
      opacity = reduced ? state.level : Math.min(1, state.level * 2);
      if (entry.clear) opacity *= ease(Math.min(1, Math.max(0, (clockSec - entry.clear) / .42)));
      const tInfo = timeOf[entry.photo.id];
      const age = tInfo ? Math.max(0, clockSec - tInfo.start) : 0;
      const life = tInfo ? Math.max(1, tInfo.end - tInfo.start) : 6;
      // Crossfade in the same slot instead of piling prints on top of the words.
      // Keep the first view if the replacement has not decoded.
      const last = entry.photo.stop + (entry.photo.big ? '-2' : '-3');
      if (entry.photo.n === 1 && frames.has(last) && shownNow.has(last)) {
        const u = shownNow.get(last).u;
        opacity *= 1 - ease(Math.min(1, u * 1.6));
      }
      if (!reduced) {
        const phase = entry.photo.n * 2.1;
        const enter = backOut(Math.min(state.u, 1), .45);
        lift = -3.2 * (1 - enter) - 2.2 * Math.max(0, state.u - 1) + .28 * Math.sin(age * 1.4 + phase);
        tilt += .31 * Math.cos(age * 1.15 + phase);
        const focus = ease(Math.min(1, age / life));
        kbScale = 1 + (entry.photo.big ? .058 : .078) * focus;
        if (entry.pin) {
          const ping = entry.gift ? Math.max(0, 1 - Math.abs(clockSec - entry.gift.start) / .77) : 0;
          entry.pin.style.transform = `scale(${round(.65 + .35 * enter + .095 * ping)}) rotateY(${round(52 * (1 - enter) + 12 * ping)}deg) rotate(${round(-6 + 4 * ping)}deg)`;
        }
        // Quick golden star sparkle in the frame's corner right as the photo lands!
        const sparkAge = entry.gift && clockSec >= entry.gift.start - .62
          ? clockSec - entry.gift.start + .62 : clockSec - Math.max(tInfo.start, entry.clear ?? 0) - .12;
        if (sparkAge >= 0 && sparkAge < 0.85) {
          const su = sparkAge / 0.85;
          glintX = round(100 - ease(su) * (entry.pin ? 88 : 100));
          glintOp = Math.sin(Math.PI * su) * 0.95;
          glintScale = 0.45 + 0.75 * Math.sin(Math.PI * su);
        }
      }
    }
    if (entry.goodbye) {
      const k = farewellAt(clockSec);
      entry.goodbye.style.opacity = String(round(k));
      entry.goodbye.style.transform = reduced ? 'none' : `scale(${round(1.09 - k * 0.06)})`;
    }
    const look = `${round(opacity)}|${round(lift)}|${round(tilt)}`;
    if (look !== entry.shown) {
      entry.shown = look;
      entry.frame.style.opacity = String(round(opacity));
      entry.frame.style.transform = `translateY(${round(lift)}%) rotate(${round(tilt)}deg)`;
    }
    const imgLook = String(round(kbScale));
    if (imgLook !== entry.imgShown && entry.img?.style) {
      entry.imgShown = imgLook;
      entry.img.style.transform = kbScale > 1.0005 ? `scale(${imgLook})` : 'none';
    }
    const gLook = `${round(glintOp)}|${round(glintScale)}|${glintX}`;
    if (gLook !== entry.glintShown && entry.glint?.style) {
      entry.glintShown = gLook;
      entry.glint.style.opacity = String(round(glintOp));
      entry.glint.style.left = glintX + '%';
      entry.glint.style.transform = `scale(${round(glintScale)}) rotate(${round(glintScale * 40)}deg)`;
    }
  }

  return {
    element,
    update(seconds) {
      if (gone) return;
      clockSec = seconds;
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

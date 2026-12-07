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
import { BARS, barBefore, sectionOf } from './ferdin-score.js';
import { SONG } from './ferdin-song.js';
import { ORDER, stopOf } from './ferdin-stops.js';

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

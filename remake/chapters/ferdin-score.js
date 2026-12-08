// Ferðin til baka's clock: every picture of the ride reads the owner's song through these helpers, and they read only its beat map
// (ferdin-song.js, which is assets/audio/ferdin/song.json). Pure: no three.js, no clock of its own, no audio. The song's tempo is
// not fixed: its bar lines were measured one by one (tools/ferdin-song.mjs --measure), and a bar is the stretch between two of
// them, split into four even beats. Times are seconds of the song file.
//
//   SECONDS, BARS, BEATS_PER_BAR   the song's length, the second of every bar line, four beats a bar
//   barAt(seconds)                 fractional bar (bar line i is i); before the first line and past the last it runs on at the
//                                  first's / the last bar's length
//   secondsAtBar(bar)              its inverse
//   barBefore(seconds)             the index of the last bar line at or before `seconds` (-1 before the first)
//   pulseAt(seconds)               1 on a beat, falling to the next; 0 outside the bars
//   sectionOf(id)                  a section of the song ({ id, from, to, bar }: first and last sung second, its bar line)
//   sectionAt(seconds)             { id, u } with u 0..1 from a section's first sung second to the next one's; null outside the song
//   FRAMHALD, TONES, BLACK         "Framhald…" from the last note for 4 s; the seventh star's tones after both; the picture goes to
//                                  black over the ride's last 1.5 s
//   RIDE_SECONDS                   the whole ride: to the end of the tones (TONES.at + SONG.seventh.seconds)
import { SONG } from './ferdin-song.js';

export const SECONDS = SONG.seconds;
export const BARS = SONG.bars;
export const BEATS_PER_BAR = SONG.beatsPerBar;

const FIRST_LENGTH = BARS[1] - BARS[0];
const LAST_LENGTH = BARS.at(-1) - BARS.at(-2);

export function barBefore(seconds) {
  if (!(seconds >= BARS[0])) return -1;
  let lo = 0, hi = BARS.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (BARS[mid] <= seconds) lo = mid; else hi = mid - 1;
  }
  return lo;
}

export function barAt(seconds) {
  if (seconds < BARS[0]) return (seconds - BARS[0]) / FIRST_LENGTH;
  const i = barBefore(seconds);
  if (i >= BARS.length - 1) return BARS.length - 1 + (seconds - BARS.at(-1)) / LAST_LENGTH;
  return i + (seconds - BARS[i]) / (BARS[i + 1] - BARS[i]);
}

export function secondsAtBar(bar) {
  if (bar < 0) return BARS[0] + bar * FIRST_LENGTH;
  if (bar >= BARS.length - 1) return BARS.at(-1) + (bar - (BARS.length - 1)) * LAST_LENGTH;
  const i = Math.floor(bar);
  return BARS[i] + (bar - i) * (BARS[i + 1] - BARS[i]);
}

export function pulseAt(seconds) {
  if (!(seconds >= BARS[0]) || seconds >= SECONDS) return 0;
  const beat = barAt(seconds) * BEATS_PER_BAR;
  return Math.exp(-4 * (beat - Math.floor(beat)));
}

export const sectionOf = id => SONG.sections.find(part => part.id === id) ?? null;

export function sectionAt(seconds) {
  if (!(seconds >= 0) || seconds >= SECONDS) return null;
  const { sections } = SONG;
  for (let i = sections.length - 1; i >= 0; i--) {
    if (seconds < sections[i].from) continue;
    const end = i + 1 < sections.length ? sections[i + 1].from : SECONDS;
    return { id: sections[i].id, u: (seconds - sections[i].from) / (end - sections[i].from) };
  }
  return null;
}

export const FRAMHALD = { at: SONG.lastNote, seconds: 4 };
export const TONES = { at: Math.max(SECONDS, FRAMHALD.at + FRAMHALD.seconds) };
export const BLACK = 1.5;
/** The ride ends as the seventh star's two last tones (SONG.seventh, assets/audio/ferdin/seventh-two.mp3) have rung out. */
export const RIDE_SECONDS = TONES.at + SONG.seventh.seconds;

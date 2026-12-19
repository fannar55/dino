// The book map owns the order. The celebration is a finale, outside
// the six invitations, and has no corresponding numbered star.
import { chapterRow } from '../engine/book/map-chapters.js';
import { chapterLabel } from '../engine/book/story-titles.js';

const hues = [0x349e96, 0x278cca, 0xd89053, 0x79bbed, 0x956ddd, 0xd35762];
export const CUES = { chime: 1.38, release: 2.19, land: 3.48 };

export function chapterMark(id) {
  if (id === 'hatid') return { label: 'LOKAKAFLI', color: 0xf3aa4d };
  const row = chapterRow(id);
  if (!row) return null;
  const i = row.number - 1;
  return { label: chapterLabel(row.number), color: hues[i] };
}

// Waiting at Byrja and playing the transition have independent clocks.
// Coming through the book, the child sees both in a single musical cue.
function ease(a, b, t) {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x*x*(3 - 2*x);
}

export function chapterFrame(age, play, automatic) {
  const { release, land } = CUES;
  return {
    black: automatic ? 1 - ease(0, .55, age) : 0,
    appear: ease(.03, .61, age),
    leave: ease(release, land - .38, play),
    clear: ease(release + .1, land, play),
    flare: ease(.85, CUES.chime, play) * (1 - ease(CUES.chime, release, play)),
    done: play >= land,
  };
}

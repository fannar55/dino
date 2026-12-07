// Ferðin til baka's stops: the journey backwards, one stop to each section of the owner's song (spec §2 and §3). A stop runs from the
// bar line before its section's first sung word to the next stop's; the ride's start from 0, its end to the end of the ride. Pure data
// and helpers (the pictures of each stop come in later tasks).
//
//   ORDER            the six friends as the ride meets them: the journey's order (engine/scene/journal-data.js FRIENDS) reversed
//   STOPS            [{ id, section, kind, friend?, name?, from, to }]; kind is start, friend, tracks, mosi, all or end
//   stopOf(id)       a stop by its id (null if none)
//   stopAt(seconds)  { stop, index, bar, bars }: the stop a second is in, the bars into it (fractional) and the bars it has
import { BARS, barAt, sectionOf, RIDE_SECONDS } from './ferdin-score.js';
import { FRIENDS } from '../engine/scene/journal-data.js';

export const ORDER = ['gramedla', 'sloedla', 'flugedla', 'thorsedla', 'uggedla', 'kambedla'];

const nameOf = key => FRIENDS.find(friend => friend.key === key).name;
const PLAN = [
  { id: 'upphaf', section: 'intro', kind: 'start' },
  { id: 'gramedla', section: 'verse1a', kind: 'friend' },
  { id: 'sloedla', section: 'verse1b', kind: 'friend' },
  { id: 'sporin', section: 'pre1', kind: 'tracks' },
  { id: 'flugedla', section: 'chorus1', kind: 'friend' },
  { id: 'thorsedla', section: 'verse2', kind: 'friend' },
  { id: 'uggedla', section: 'pre2', kind: 'friend' },
  { id: 'kambedla', section: 'chorus2', kind: 'friend' },
  { id: 'mosi', section: 'bridge', kind: 'mosi' },
  { id: 'allir', section: 'chorus3', kind: 'all' },
  { id: 'endir', section: 'outro', kind: 'end' },
];

const fromOf = section => (section === 'intro' ? 0 : BARS[sectionOf(section).bar]);

export const STOPS = PLAN.map((stop, i) => ({
  ...stop,
  ...(stop.kind === 'friend' ? { friend: stop.id, name: nameOf(stop.id) } : {}),
  from: fromOf(stop.section),
  to: i + 1 < PLAN.length ? fromOf(PLAN[i + 1].section) : RIDE_SECONDS,
}));

export const stopOf = id => STOPS.find(stop => stop.id === id) ?? null;

export function stopAt(seconds) {
  let index = 0;
  while (index + 1 < STOPS.length && seconds >= STOPS[index + 1].from) index++;
  const stop = STOPS[index];
  return { stop, index, bar: barAt(seconds) - barAt(stop.from), bars: barAt(stop.to) - barAt(stop.from) };
}

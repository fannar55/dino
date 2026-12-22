import { BIRD_NAMES, ANSWERS } from './words.js';

// Accept the book's save or a running scene. Memories are ordinary, once-only
// bookmarks. They grant no stars or discoveries, and go away with a new story.
const mark = id => 'friend/' + id;
export function remembers(source, id) {
  if (source?.journal) return Boolean(source.journal.hasSeen?.(mark(id)));
  return Boolean(source?.get?.().seen?.includes(mark(id)));
}
export function remember(source, id) {
  if (!source || remembers(source, id)) return;
  if (source.journal) source.journal.seen?.(mark(id));
  else source.addSeen?.(mark(id));
}
export function birdName(source) {
  return Object.keys(BIRD_NAMES).find(id => remembers(source, 'bird/' + id)) ?? null;
}
export function courage(source) {
  return ANSWERS.find(q => remembers(source, 'answer/' + q.id))?.id ?? null;
}

export function plateTune(source) {
  const notes = source?.journal?.friendNotes ?? source?.get?.().seen;
  const code = notes?.find(id => /^friend\/plates\/[012]{3}$/.test(id));
  return code ? [...code.slice(-3)].map(Number) : [];
}
export function rememberPlates(source, notes) {
  if (plateTune(source).length || !Array.isArray(notes) || notes.length < 3) return;
  const last = notes.slice(-3);
  if (last.every(n => [0, 1, 2].includes(n))) remember(source, 'plates/' + last.join(''));
}

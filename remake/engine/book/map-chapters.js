import { defaultChapter, gladeCheckpoint, ferryCheckpoint, valleyUnfinished, flightCheckpoint, pondCheckpoint, mountainCheckpoint, STORY_COMPLETE } from '../save.js';

// The chapters on the book's map (the owner, 2026-11-23): once a chapter is finished the child can tap its place on the map to go
// to that chapter again. A tap first asks ("Viltu fara í kafla 2?", map-ask.js) and only a yes starts the chapter.
//
// Each chapter waits for its own closing scenes after the star.
//   Kambeðla 1, Uggeðla 2, Þórseðla 3, Flugeðla 4, Slóeðla 5, Grameðla 6.
// (A star's number is not its chapter's: Þórseðla's, k2_thorsedla, is from the days when hers was chapter 2.)
//
// A place asks when
//   - her star and any remaining farewell are in the save: the chapter can be played again; or
//   - it is the place the story has come to (the first chapter not finished, engine/save.js defaultChapter) while the page plays
//     an older chapter: the way back to where the story is. On the page of that chapter itself its place does what it always did.
// Every other place does what it did before (a found one has Mosi say its name and a sentence, an empty one only taps): nothing
// says no. Returning to an unfinished journey uses its last saved checkpoint.
//
// The same table says where "Áfram" leads when a chapter ends (main.js): on, to the next chapter, as it always did; but a chapter
// played again (its star was in the save before this page began) leads to where the story has come to, while a chapter is left
// unfinished.

export const MAP_CHAPTERS = [
  { place: 'kambedla', chapter: 'kafli1', number: 1, star: 'k1_kambedla' },
  { place: 'uggedla', chapter: 'kafli2', number: 2, star: 'k2_uggedla' },
  { place: 'thorsedla', chapter: 'kafli3', number: 3, star: 'k2_thorsedla' },
  { place: 'flugedla', chapter: 'kafli4', number: 4, star: 'k4_flugedla' },
  { place: 'sloedla', chapter: 'kafli5', number: 5, star: 'k5_sloedla' },
  { place: 'gramedla', chapter: 'kafli6', number: 6, star: 'k6_gramedla' },
];

// The festival's 'hatid' mark is earlier than the ending. Only the story can earn this one,
// after all six chapter stars and the last frame of the journey home.
export { STORY_COMPLETE };
export const hasAllChapterStars = (stars = []) => MAP_CHAPTERS.every(row => stars.includes(row.star));
export const storyComplete = state => !!state?.seen?.includes(STORY_COMPLETE) && hasAllChapterStars(state.stars);

/** A chapter's row of the table, by its id ('kafli3'); null for a page that is no chapter of the story (a show, the lab). */
export const chapterRow = id => MAP_CHAPTERS.find(row => row.chapter === id) ?? null;

/** Mosi's question for a chapter, as the card writes it and as his line says it (book_mosi_kafli_<n>). */
export const askText = number => `Viltu fara í kafla ${number}?`;
export const askLine = number => `book_mosi_kafli_${number}`;

/**
 * The first unfinished chapter, including the festival and ascent. The festival
 * has no numbered map pin but Áfram can still take the child back there.
 */
export function storyChapter(save) {
  const chapter = defaultChapter(save);
  return chapterDone(chapter, save) ? null : chapter;
}

/**
 * The chapter a tap on a place of the map asks about, as its row ({ place, chapter, number, star }), or null when the place asks
 * nothing. `playing` is the chapter this page plays (main.js's chapterId; null on a page that plays none).
 */
export function chapterAsked(place, save, playing = null) {
  const row = MAP_CHAPTERS.find(entry => entry.place === place);
  if (!row) return null;
  if (chapterDone(row.chapter, save)) return row; // finished: it can be played again
  const story = storyChapter(save);
  return row.chapter === story && chapterRow(playing) && playing !== story ? row : null; // the way back to where the story is
}

/**
 * Where "Áfram" leads when the chapter `playing` has ended: `next` (the chapter's own, chapter.next), unless the chapter was played
 * again (`again`: already complete before the page began) and the story has an unfinished chapter, which it then leads to.
 * Null when there is nowhere to go on to.
 */
export function onwardChapter({ playing, next = null, again = false, save }) {
  const story = again ? storyChapter(save) : null;
  return story && story !== playing ? story : next ?? null;
}

/** Whether the numbered chapter `id` is finished in the save, including its closing scene. */
export function chapterDone(id, save) {
  const row = chapterRow(id);
  if (!row) return false;
  const state = save.get();
  return state.stars.includes(row.star) &&
    !(id === 'kafli1' && gladeCheckpoint(state)) && !(id === 'kafli2' && ferryCheckpoint(state)) &&
    !(id === 'kafli3' && valleyUnfinished(save)) &&
    !(id === 'kafli4' && flightCheckpoint(state)) && !(id === 'kafli5' && pondCheckpoint(state)) &&
    !(id === 'kafli6' && mountainCheckpoint(state));
}

/** The address of a chapter's page from this one: `search` (location.search) with its chapter changed, and nothing kept but the quality and the debug switch. */
export function chapterSearch(chapter, search = '') {
  const from = new URLSearchParams(search);
  const to = new URLSearchParams();
  for (const key of ['quality', 'debug']) if (from.get(key)) to.set(key, from.get(key));
  to.set('chapter', chapter);
  return `?${to}`;
}

import { titleOf } from '../engine/book/story-titles.js';

// Seconds from the first note. Also used by the offline mixer.
export const OPENING_NAME = { start: 1, at: 1.52, duration: 1.37, end: 4.55 };
export const LENGTH = 71;
export const TITLE = ['Ævintýri Egills: Bók I', 'Risaeðluleiðangurinn'];
// The orchestra returns at the top of the climb. Both the mixer and the
// title animation use the downbeat and the last three rising notes.
export const CUE = {
  lift: 61.35, cut: 62.18, book: 62.66, sweep: 63.18,
  steps: [64.08,64.38,64.59], land: 64.8, glint: 66.7, fade: 69.58,
};
// The lettering is the caption. Let the star land in the gap after Egill's name.
export const TITLE_VOICE = [
  { id: 'book_formali_nafn', at: CUE.book + .24 },
  { id: 'book_formali_bok', at: CUE.land + .33 },
  { id: 'book_formali_leidangur', at: CUE.glint + .26 },
];
// seventh-two.mp3 has 50 ms of lead-in and a 550 ms gap between strikes.
export const BELLS = { globe: 1.4, path: 43.1, sky: 60.35 };
export const LEAD_IN = .05, CHIME_GAP = .55;
export const STEP = 45.01;
export const FIRST_CHIME = BELLS.path + LEAD_IN;
export const SECOND_CHIME = FIRST_CHIME + CHIME_GAP;
export const LINES = [
  [6.1, 3.77, 'Á lítilli eyju langt norður í hafi,'],
  [14.55, 4.41, 'í húsi með rauðu þaki, bjó strákur sem hét Egill.'],
  [20.65, 2.49, 'Egill var nýorðinn sex ára.'],
  [25.1, 3.21, 'Hann vissi ótrúlega margt um risaeðlur.'],
  [38.5, 2.89, 'En það var eitt sem hann vissi ekki.'],
  [48.75, 2.81, 'Að ein þeirra hafði beðið eftir honum …'],
  [55.45, 3.371, '… í mjög, mjög langan tíma.'],
];

export function captionAt(t) {
  if (t >= OPENING_NAME.start && t < OPENING_NAME.end) return titleOf('formali');
  return LINES.find(([start, duration]) => t >= start && t < start + duration)?.[2] ?? '';
}

export function wantsOpening(chapter, show, replay, seen, option) {
  return chapter === 'kafli1' && !show &&
    (option === '1' || (option !== '0' && !replay && !seen.includes('formali')));
}

// Keep the normal continue marker, including when a small finger taps
// Sleppa. This second, optional route never changes a story checkpoint.
export function rememberOpening(save, skippedEarly) {
  save.addSeen('formali');
  if (skippedEarly) save.addSeen('formali-skipped');
  else if (save.get().seen.includes('formali-skipped')) save.addSeen('formali-revisited');
}

export function offerOpeningAgain(chapter, visited, { stars, seen }, option) {
  return chapter === 'kafli1' && !visited && !stars.length && option == null &&
    seen.includes('formali-skipped') && !seen.includes('formali-revisited');
}

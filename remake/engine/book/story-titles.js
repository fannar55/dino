// The same words appear on the brass title, in the contents and on replays.
// The line break is also the natural pause on a narrow portrait screen.
const lines = {
  formali: ['Leynileiðin'],
  kafli1: ['Áður en', 'sólin sest'],
  kafli2: ['Halló,', 'bátur'],
  kafli3: ['Þórseðla og', 'minnsta ljósið'],
  kafli4: ['Hærra en', 'skýin'],
  kafli5: ['Hvar er', 'lagið mitt?'],
  kafli6: ['Þar sem', 'sporin enda'],
  hatid: ['Stjörnuhátíðin'],
  ferdin: ['Ferðin til baka'],
};

export const titleOf = id => lines[id].join(' ');
export const titleLines = id => lines[id];
export const titleVoice = id => 'book_titill_' + id;
// These tracks and the R2 film replace files cached for a day under the same names.
export const TITLE_MIX = '?v=lestur1';
export const OPENING_MIX = '?v=lauf1';
export const chapterLabel = number => ['I', 'II', 'III', 'IV', 'V', 'VI'][number - 1] + '. KAFLI';

// Ferðin til baka's lyric on the screen, the data (spec §5): where each sung line of the owner's song stands on the wide and on the
// upright screen, how it is set in rows, and which of its words carry an effect that shows what they mean. Pure data and the
// typeface's measure: ferdin-words.js turns it into the picture of a second. The words and their times are the song's own
// (ferdin-song.js `lyrics`). Every sung line has its entry, the chorus line "Egill fer í gegnum skóginn" its one place for all nine
// singings (CHORUS); the sample the owner judged the style from was verse 1, pre-chorus 1 and chorus 1 (SAMPLE).
//
//   UNITS             the screen in units: the wide one is 160 x 100, the upright one 100 x 160 (a unit is 1 vmin at 1280x800 and
//                     at 800x1280); every place and size below is in them
//   MIN_SIZE          9: no letter smaller than the friends' names (style.css .ferdin-nafn: min(9vmin, 96px))
//   widthOf(text)     a word's width in em of Nunito 900 (the sum of its letters' advances, measured in the browser: kerning moves
//                     a word by under half a percent)
//   LOOKS             a word's fixed look: the class it wears (colour, glow and shadow never change while the song plays)
//   CHORUS            the chorus line's one place and look
//   PLACES            { [lyric id]: { words, line, wide, upright } }
//
// A place (`wide`, `upright`): { rows, size, cx | left | right, cy | top | bottom, align, tilt, nudge, words, out }. `rows` how
// many words stand in each row; `size` the letters' size in units; the block's middle (`cx`, `cy`) or an edge of it; `align` of the
// rows in the block ('centre' unless said); `tilt` in degrees; `nudge` { word: [dx, dy] } moves a word in em; `words` adds to the
// line's own word effects for this screen; `out` [from, to] seconds, the line's fade when the usual one does not suit.
// A word (`words` { index: {...} }): `fx` its effect (ferdin-words.js EFFECTS), `size` its letters against the line's, `look`,
// `spacing` extra room between its letters in em, and what its effect asks (`dur`, `from`, `rise`, `foot`, `drop`).
//
// Upright, a friend's stop leaves two places for a line under Egill (his place, ferdin-photos.js layoutOf(aspect).egill, ends at
// his boots): the shelf in the sky right under them (y 111 to 132 of the 160) and the band at the bottom (y 134 to 157). The lines
// take them in turn, so two stand at once and each stands its full time.

export const UNITS = { wide: [160, 100], upright: [100, 160] };
export const MIN_SIZE = 9;
/** The sample the owner judges the style from (seconds of the song). */
export const SAMPLE = { from: 14.4, to: 83.4 };

// Nunito 900, advance widths in em (measured with canvas measureText at 1000 px in the game's own font file).
const ADVANCE = {
  ' ': 0.286, '!': 0.272, ',': 0.272, '-': 0.445, '.': 0.272, ':': 0.272, ';': 0.272, '?': 0.478, '“': 0.502, '„': 0.502, '…': 0.816,
  A: 0.763, B: 0.702, C: 0.688, D: 0.786, E: 0.614, F: 0.579, G: 0.747, H: 0.786, I: 0.312, J: 0.39, K: 0.712, L: 0.585, M: 0.884,
  N: 0.758, O: 0.807, P: 0.676, Q: 0.807, R: 0.706, S: 0.651, T: 0.644, U: 0.748, V: 0.742, W: 1.128, X: 0.698, Y: 0.645, Z: 0.625,
  a: 0.568, b: 0.62, c: 0.484, d: 0.62, e: 0.555, f: 0.402, g: 0.626, h: 0.606, i: 0.281, j: 0.287, k: 0.58, l: 0.348, m: 0.902,
  n: 0.606, o: 0.602, p: 0.62, q: 0.62, r: 0.434, s: 0.496, t: 0.426, u: 0.601, v: 0.542, w: 0.868, x: 0.572, y: 0.541, z: 0.487,
  Á: 0.763, Æ: 1.006, É: 0.614, Í: 0.312, Ð: 0.786, Ó: 0.807, Ö: 0.807, Ú: 0.748, Ý: 0.645, Þ: 0.679,
  á: 0.568, æ: 0.87, é: 0.555, í: 0.281, ð: 0.606, ó: 0.602, ö: 0.602, ú: 0.601, ý: 0.541, þ: 0.62,
};
export function widthOf(text) {
  let width = 0;
  for (const letter of text) {
    if (!(letter in ADVANCE)) throw new Error(`ferdin-lyrics: no width for "${letter}" (measure it and add it to ADVANCE)`);
    width += ADVANCE[letter];
  }
  return width;
}

export const LOOKS = { gull: 'gull', hjarta: 'hjarta', sandur: 'sandur', graenn: 'graenn', skuggi: 'skuggi', hvisl: 'hvisl', hlyr: 'hlyr' };

// "Egill fer í gegnum skóginn": the biggest text of all, gold, in the same place every time; its words kindle one at a time.
const KINDLE = { fx: 'kindle', look: 'gull' };
export const CHORUS = {
  words: { 0: KINDLE, 1: KINDLE, 2: KINDLE, 3: KINDLE, 4: KINDLE },
  wide: { rows: [5], size: 11, cx: 80, cy: 91 },
  upright: { rows: [3, 2], size: 11, cx: 50, cy: 145.4 },
};

export const PLACES = {
  // ---- verse 1, first half: Grameðla's stop ----
  'verse1a-1': { // Egill fer inn í skóg
    words: { 0: { look: 'gull' } },
    wide: { rows: [2, 3], size: 10, cx: 130, cy: 39, tilt: -3 },
    upright: { rows: [2, 3], size: 9.5, cx: 74.6, cy: 43, tilt: -3 },
  },
  'verse1a-2': { // með sokka fulla af sandi
    words: { 4: { fx: 'sift', look: 'sandur', size: 1.2 } },
    wide: { rows: [2, 2, 1], size: 9, cx: 130, cy: 80, tilt: 2 },
    upright: { rows: [2, 3], size: 9, cx: 50, cy: 145.4, tilt: -1 },
  },
  'verse1a-3': { // Ég held á korti, þú á steini
    wide: { rows: [2, 2, 3], size: 9, cx: 30.5, cy: 80, tilt: -2.5 },
    upright: { rows: [4, 3], size: 9, cx: 50, cy: 121.4, tilt: 1 },
  },
  'verse1a-4': { // og hjartað slær svo vandræðalega
    words: { 1: { fx: 'heart', look: 'hjarta', size: 1.2 } },
    wide: { rows: [2, 2, 1], size: 9, right: 155, cy: 80, align: 'right', nudge: { 0: [-0.4, 0] } },
    upright: { rows: [3, 2], size: 9, cx: 50, cy: 145.4, nudge: { 0: [-0.3, 0], 2: [0.3, 0] } },
  },
  // ---- verse 1, second half: Slóeðla's stop ----
  'verse1b-1': { // Milli trjánna heyrist glamur
    words: { 3: { fx: 'shake', size: 1.2 } },
    wide: { rows: [2, 1, 1], size: 9, cx: 130.4, cy: 40, tilt: -2 },
    upright: { rows: [1, 1, 1, 1], size: 9, cx: 75, cy: 44, tilt: -2 },
  },
  'verse1b-2': { // eins og eitthvað stórt sé að vakna
    words: { 3: { fx: 'grow', size: 1.2, dur: 0.7 }, 6: { fx: 'wake' } },
    wide: { rows: [2, 1, 1, 3], size: 9, cx: 130, cy: 77.4, tilt: 1.5 },
    upright: { rows: [3, 4], size: 9, cx: 50, cy: 121.4 },
  },
  'verse1b-3': { // Við hlæjum hátt, en öll erum við
    words: { 0: { fx: 'hop' }, 1: { fx: 'hop' }, 2: { fx: 'hop' } },
    wide: { rows: [2, 3, 2], size: 9, cx: 30.5, cy: 80, tilt: -2 },
    upright: { rows: [3, 4], size: 9, cx: 50, cy: 146, tilt: 1 },
  },
  'verse1b-4': { // með augun víð af forvitni
    words: { 2: { fx: 'widen', spacing: 0.2, size: 1.1 } },
    wide: { rows: [2, 2, 1], size: 9, cx: 130, cy: 79, tilt: 2 },
    upright: { rows: [3, 2], size: 9, cx: 50, cy: 121.4, tilt: -1, out: [41.8, 42.3] }, // (gone before the lens leaves for the tracks)
  },
  // ---- pre-chorus 1: the giant tracks ----
  'pre1-1': { // Sérðu spor í moldinni?
    words: { 0: { fx: 'stamp', foot: -1 }, 1: { fx: 'stamp', foot: 1 }, 2: { fx: 'stamp', foot: 1 }, 3: { fx: 'stamp', foot: -1 } },
    wide: { rows: [1, 2, 1], size: 9, cx: 25, cy: 41, tilt: -3, nudge: { 0: [-0.5, 0], 1: [0.55, 0], 2: [0.55, 0] } },
    upright: { rows: [2, 2], size: 9, cx: 50, cy: 140, tilt: -2, nudge: { 0: [-0.3, 0], 1: [-0.3, 0], 2: [0.3, 0], 3: [0.3, 0] } },
  },
  'pre1-2': { // Stærri en okkar fætur
    words: { 0: { fx: 'grow', size: 1.2, dur: 0.5 } },
    wide: { rows: [1, 2, 1], size: 9, cx: 135, cy: 41, tilt: 3 },
    upright: { rows: [1, 2, 1], size: 9, cx: 78, cy: 108.6 },
  },
  'pre1-3': { // Við stöðvumst, en förum samt
    line: { fx: 'slide', from: -1.2, stop: 1 },
    words: { 1: { fx: 'still' }, 2: { fx: 'step' }, 3: { fx: 'step' }, 4: { fx: 'step' } },
    wide: { rows: [5], size: 9, cx: 80, cy: 9.6 },
    upright: { rows: [2, 3], size: 9, cx: 50, cy: 140 },
  },
  'pre1-4': { // því leiðin kallar hærra
    words: { 3: { fx: 'rise', size: 1.15 } },
    wide: { rows: [4], size: 9, right: 156.5, cy: 92.4, align: 'right', words: { 3: { rise: 4.6 } }, out: [56.98, 57.6] },
    upright: { rows: [2, 2], size: 9, right: 97, cy: 141, align: 'right', nudge: { 0: [-3.7, 0], 1: [-3.7, 0] }, words: { 3: { rise: 3.6 } }, out: [56.7, 57.0] },
  },
  // ---- chorus 1: Flugeðla's stop (the chorus line itself is CHORUS) ----
  'chorus1-2': { // í gegnum skóginn fullan af risaeðlum
    words: { 5: { fx: 'land', look: 'graenn', size: 1.2 } },
    wide: { rows: [2, 1, 2, 1], size: 9, cx: 129.8, cy: 45.6, tilt: -2 },
    upright: { rows: [2, 1, 2, 1], size: 9, cx: 74.6, cy: 42, words: { 5: { size: 1.04 } } },
  },
  'chorus1-4': { // og enginn snýr við núna
    words: { 2: { fx: 'spin', size: 1.15 } },
    wide: { rows: [5], size: 9, cx: 80, cy: 91.4 },
    // (upright "snýr" ends the first row, right of Egill's place: there its turn has clear sky, over neither his place nor the chorus line)
    upright: { rows: [3, 2], size: 9, cx: 62.5, cy: 121.4, tilt: -1 },
  },
  'chorus1-5': { // Við hlaupum áfram, höldum fast
    words: { 1: { fx: 'rush', from: -7 }, 2: { fx: 'rush', from: -7 }, 4: { fx: 'squeeze', spacing: -0.03 } },
    wide: { rows: [2, 1, 2], size: 9, left: 2.6, cy: 76.6, align: 'left' },
    upright: { rows: [3, 2], size: 9, cx: 50, cy: 145.4 },
  },
  'chorus1-6': { // þegar jörðin titrar undir
    words: { 2: { fx: 'tremble', size: 1.12 } },
    wide: { rows: [2, 2], size: 9, cx: 130.4, cy: 72.4, tilt: 1.5 },
    upright: { rows: [2, 2], size: 9, cx: 50, cy: 121.4, tilt: 1 },
  },
  'chorus1-8': { // í gegnum skóginn fullan af risaeðlum
    words: { 5: { fx: 'land', look: 'graenn', size: 1.2 } },
    wide: { rows: [2, 1, 3], size: 9, right: 155, bottom: 97.2, align: 'right' },
    upright: { rows: [3, 3], size: 9, cx: 50, cy: 121.4, words: { 5: { size: 1.1, drop: 0.9 } } },
  },

  // ---- verse 2: Þórseðla's stop, sung twice as fast (a line every 1.5 to 2 s): two places in turn, few and short effects ----
  // Wide: right-high while it is free (her second photograph rises at 90.4 s), then left-low and right-low in turn, beside and under
  // Egill. Upright: the top right while free, then the shelf and the band in turn, as at the first stops.
  'verse2-1': { // Bak við runna blikar auga
    words: { 3: { fx: 'blink', size: 1.1 } },
    wide: { rows: [2, 1, 2], size: 9, cx: 130, cy: 40, tilt: -2 },
    upright: { rows: [2, 1, 1, 1], size: 9, cx: 74.6, cy: 43, tilt: -2 },
  },
  'verse2-2': { // og greinar sveiflast hægt
    words: { 1: { fx: 'sway' }, 2: { fx: 'sway' }, 3: { fx: 'sway' } },
    wide: { rows: [2, 1, 1], size: 9, cx: 30.5, cy: 80, tilt: -2 },
    upright: { rows: [2, 2], size: 9, cx: 50, cy: 121.4, tilt: 1 },
  },
  'verse2-3': { // Einn skuggarisi lyftir haus
    words: { 1: { look: 'skuggi', size: 1.1 }, 2: { fx: 'lift' } },
    wide: { rows: [1, 1, 2], size: 9, cx: 128, cy: 80, tilt: 2 },
    upright: { rows: [2, 2], size: 9, cx: 50, cy: 145.4, tilt: -1 },
  },
  'verse2-4': { // og andar yfir lyngið
    words: { 1: { fx: 'breathe', size: 1.1 } },
    // ("og" stands a little off, so the breath does not touch it)
    wide: { rows: [2, 2], size: 9, cx: 30.5, cy: 80, tilt: -2, nudge: { 0: [-0.3, 0] } },
    upright: { rows: [2, 2], size: 9, cx: 50, cy: 121.4, tilt: 1, nudge: { 0: [-0.3, 0] } },
  },
  'verse2-5': { // Þú hvíslar: „Ekki hlaupa burt“ (a whisper: pale and still, never small)
    words: Object.fromEntries([0, 1, 2, 3, 4].map(i => [i, { fx: 'still', dur: 0.35, look: 'hvisl' }])),
    wide: { rows: [2, 2, 1], size: 9, cx: 129.5, cy: 81, tilt: 1.5 },
    upright: { rows: [2, 3], size: 9, cx: 50, cy: 145.4 },
  },
  'verse2-6': { // en þú ert samt á undan mér
    words: { 4: { fx: 'dash' }, 5: { fx: 'dash' } },
    wide: { rows: [3, 1, 3], size: 9, cx: 30.5, cy: 82.6, tilt: -2 },
    upright: { rows: [3, 4], size: 9, cx: 50, cy: 121.4, tilt: 1 },
  },
  'verse2-7': { // Við stígum létt á rætur
    words: Object.fromEntries([0, 1, 2, 3, 4].map(i => [i, { fx: 'step' }])),
    wide: { rows: [2, 3], size: 9, cx: 126, cy: 80, tilt: 2 },
    upright: { rows: [2, 3], size: 9, cx: 50, cy: 145.4, tilt: -1 },
  },
  'verse2-8': { // og lærum að vera djörf
    words: { 4: { fx: 'firm', size: 1.2, spacing: -0.02 } },
    wide: { rows: [2, 2, 1], size: 9, cx: 30.5, cy: 82.6, tilt: -2 },
    upright: { rows: [3, 2], size: 9, cx: 50, cy: 121.4, tilt: 1 },
  },
  // ---- pre-chorus 2: Uggeðla's stop (her first photograph rises as it starts); the effects of pre-chorus 1 ----
  'pre2-1': { // Sérðu spor í moldinni?
    words: { 0: { fx: 'stamp', foot: -1 }, 1: { fx: 'stamp', foot: 1 }, 2: { fx: 'stamp', foot: 1 }, 3: { fx: 'stamp', foot: -1 } },
    wide: { rows: [1, 2, 1], size: 9, cx: 126, cy: 80, tilt: 3, nudge: { 0: [-0.5, 0], 1: [0.55, 0], 2: [0.55, 0] } },
    upright: { rows: [1, 2, 1], size: 9, cx: 74.6, cy: 43, tilt: -2, nudge: { 0: [-0.5, 0], 1: [0.4, 0], 2: [0.4, 0] } },
  },
  'pre2-2': { // Stærri en okkar fætur ((wide) gone as her second photograph rises into that place)
    words: { 0: { fx: 'grow', size: 1.2, dur: 0.5 } },
    wide: { rows: [1, 2, 1], size: 9, cx: 135, cy: 41, tilt: 3, out: [102.45, 102.85] },
    upright: { rows: [2, 2], size: 9, cx: 50, cy: 145.4 },
  },
  'pre2-3': { // Við stöðvumst, en förum samt
    line: { fx: 'slide', from: -1.2, stop: 1 },
    words: { 1: { fx: 'still' }, 2: { fx: 'step' }, 3: { fx: 'step' }, 4: { fx: 'step' } },
    wide: { rows: [5], size: 9, cx: 80, cy: 91.4 },
    upright: { rows: [2, 3], size: 9, cx: 50, cy: 121.4 },
  },
  'pre2-4': { // því leiðin kallar hærra ("hærra" held shorter here: it rises less)
    words: { 3: { fx: 'rise', size: 1.15 } },
    wide: { rows: [4], size: 9, right: 156.5, cy: 92.4, align: 'right', words: { 3: { rise: 2.5 } } }, // (as pre-chorus 1: "hærra" rises up the free right side)
    upright: { rows: [2, 2], size: 9, right: 97, cy: 145, align: 'right', nudge: { 0: [-3.7, 0], 1: [-3.7, 0] }, words: { 3: { rise: 2.6 } } },
  },
  // ---- the bridge: Mosi's stop. The lens looks down on the glowing top far below (Egill on it, in the middle low); one big
  // photograph rises in the middle on "hjartað mitt". Wide: the top band, then the columns left and right of the photograph in turn;
  // upright: the top band and the bottom band in turn. Mosi himself (chunk 4) will be on the top, under the photograph. ----
  'bridge-1': { // Svo heyrirðu hljóð í fjarri (far off, coming nearer)
    words: Object.fromEntries([0, 1, 2, 3, 4].map(i => [i, { fx: 'afar' }])),
    wide: { rows: [5], size: 9, cx: 80, cy: 9.5 },
    upright: { rows: [2, 3], size: 9, cx: 50, cy: 12.6 },
  },
  'bridge-2': { // eins og tromma í djúpum bergi
    words: { 2: { fx: 'drum', size: 1.15 } },
    wide: { rows: [2, 1, 2, 1], size: 9, cx: 26.5, cy: 46, tilt: -2 },
    upright: { rows: [3, 3], size: 9, cx: 50, cy: 145.4, nudge: { 0: [-0.15, 0], 1: [-0.15, 0], 2: [0.2, 0] } }, // the beating drum clear of "og"
  },
  'bridge-3': { // En það er bara hjartað mitt (the heart of verse 1)
    words: { 4: { fx: 'heart', look: 'hjarta', size: 1.2 } },
    wide: { rows: [2, 2, 1, 1], size: 9, cx: 133.5, cy: 46, tilt: 2 },
    upright: { rows: [3, 3], size: 9, cx: 50, cy: 12.6, nudge: { 3: [-0.3, 0], 5: [0.3, 0] } },
  },
  'bridge-4': { // sem lærði loks að syngja
    words: { 4: { fx: 'melody', look: 'gull', size: 1.15 } },
    wide: { rows: [2, 2, 1], size: 9, cx: 26.5, cy: 46, tilt: -2 },
    upright: { rows: [3, 2], size: 9, cx: 50, cy: 145.4 },
  },
  'bridge-5': { // Og ef hún kemur nær í nótt
    words: { 4: { fx: 'near', size: 1.15 } },
    wide: { rows: [3, 1, 1, 2], size: 9, cx: 133.5, cy: 46, tilt: 2 },
    upright: { rows: [3, 4], size: 9, cx: 50, cy: 12.6, words: { 4: { peak: 1.15 } }, nudge: { 3: [-0.25, 0], 5: [0.2, 0], 6: [0.2, 0] } }, // (upright it grows less: the photograph is right under it; its neighbours stand aside)
  },
  'bridge-6': { // segjum við: „Komdu bara“ (big and warm)
    words: { 2: { fx: 'kindle', look: 'hlyr', size: 1.2 }, 3: { fx: 'kindle', look: 'hlyr', size: 1.2 } },
    wide: { rows: [1, 1, 1, 1], size: 9, cx: 26.5, cy: 46, tilt: -2 },
    upright: { rows: [2, 2], size: 9, cx: 50, cy: 145.4 },
  },
  'bridge-7': { // Við erum ekki smá lengur
    words: { 3: { fx: 'small' }, 4: { fx: 'grow', size: 1.15, dur: 0.6 } },
    wide: { rows: [2, 2, 1], size: 9, cx: 133.5, cy: 46, tilt: 2 },
    upright: { rows: [3, 2], size: 9, cx: 50, cy: 12.6 },
  },
  'bridge-8': { // við erum stormur í skógi
    words: { 2: { fx: 'storm', size: 1.1 }, 3: { fx: 'rush', from: -2.5 }, 4: { fx: 'rush', from: -2.5 } },
    wide: { rows: [2, 1, 2], size: 9, cx: 27, cy: 83, tilt: -2 },
    upright: { rows: [2, 3], size: 9, cx: 50, cy: 145.4 },
  },

  // ---- chorus 2: Kambeðla's stop, a friend's stop with the same photograph slots as Flugeðla's: chorus 1's places ----
  'chorus2-2': { words: { 5: { fx: 'land', look: 'graenn', size: 1.2 } }, wide: { rows: [2, 1, 2, 1], size: 9, cx: 129.8, cy: 45.6, tilt: -2 }, upright: { rows: [2, 1, 2, 1], size: 9, cx: 74.6, cy: 42, words: { 5: { size: 1.04 } } } },
  'chorus2-4': { words: { 2: { fx: 'spin', size: 1.15 } }, wide: { rows: [5], size: 9, cx: 80, cy: 91.4 }, upright: { rows: [3, 2], size: 9, cx: 62.5, cy: 121.4, tilt: -1 } },
  'chorus2-5': { words: { 1: { fx: 'rush', from: -7 }, 2: { fx: 'rush', from: -7 }, 4: { fx: 'squeeze', spacing: -0.03 } }, wide: { rows: [2, 1, 2], size: 9, left: 2.6, cy: 76.6, align: 'left' }, upright: { rows: [3, 2], size: 9, cx: 50, cy: 145.4 } },
  'chorus2-6': { words: { 2: { fx: 'tremble', size: 1.12 } }, wide: { rows: [2, 2], size: 9, cx: 130.4, cy: 72.4, tilt: 1.5 }, upright: { rows: [2, 2], size: 9, cx: 50, cy: 121.4, tilt: 1 } },
  // (its last line: as the stop ends the lens turns down to Mosi's and Egill sinks through the low middle, so wide it keeps to the
  // right of him, under the right photograph's place, and upright it has gone from the shelf before he comes down into it)
  'chorus2-8': { words: { 5: { fx: 'land', look: 'graenn', size: 1.2 } }, wide: { rows: [2, 1, 2, 1], size: 9, cx: 129.5, cy: 78.8, tilt: 1.5 }, upright: { rows: [3, 3], size: 9, cx: 50, cy: 121.4, words: { 5: { size: 1.1, drop: 0.9 } }, out: [136.6, 137.0] } },

  // ---- chorus 3: all six. The big group photograph stands in the middle (171.3 to 182.2 s), the six constellations three a side;
  // Egill lower in the middle. Wide: the middle over him while the photograph is not there, else low left and low right beside him
  // (under the lowest drawings); upright: the middle top while the photograph is not there, else the top band, and the bottom band.
  // The held last "skóginn" glows and grows in the middle of the sky, the song's peak. ----
  'chorus3-2': { // í gegnum skóginn fullan af risaeðlum (gone as the group photograph rises)
    words: { 5: { fx: 'land', look: 'graenn', size: 1.2 } },
    wide: { rows: [2, 1, 2, 1], size: 9, cx: 80, cy: 39, out: [170.3, 170.75] },
    upright: { rows: [2, 1, 2, 1], size: 9, cx: 50, cy: 24, out: [170.3, 170.75], words: { 5: { size: 1.1 } } },
  },
  'chorus3-4': { // og enginn snýr við núna
    words: { 2: { fx: 'spin', size: 1.15 } },
    wide: { rows: [3, 2], size: 9, right: 156, cy: 85, align: 'right' },
    upright: { rows: [3, 2], size: 9, cx: 50, cy: 12.6 },
  },
  'chorus3-5': { // Við hlaupum áfram, höldum fast
    words: { 1: { fx: 'rush', from: -7 }, 2: { fx: 'rush', from: -7 }, 4: { fx: 'squeeze', spacing: -0.03 } },
    wide: { rows: [2, 1, 2], size: 9, left: 2.6, cy: 84, align: 'left' },
    upright: { rows: [3, 2], size: 9, cx: 50, cy: 145.4 },
  },
  'chorus3-6': { // þegar jörðin titrar undir ((wide) gone before the chorus line's words come under it)
    words: { 2: { fx: 'tremble', size: 1.12 } },
    wide: { rows: [2, 2], size: 9, right: 156, cy: 85, align: 'right', out: [181.0, 181.5] },
    upright: { rows: [2, 2], size: 9, cx: 50, cy: 12.6 },
  },
  'chorus3-8': { // í gegnum skóginn fullan af risaeðlum (the held "skóginn": the peak)
    words: { 2: { fx: 'swell', look: 'gull', size: 1.2 }, 5: { fx: 'land', look: 'graenn', size: 1.2 } },
    wide: { rows: [2, 1, 2, 1], size: 9, cx: 80, cy: 39 },
    upright: { rows: [2, 1, 2, 1], size: 9, cx: 50, cy: 24, words: { 5: { size: 1.1 } } },
  },
};

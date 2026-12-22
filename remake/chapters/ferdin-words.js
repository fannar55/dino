// Ferðin til baka's lyric on the screen (spec §5): all the words of the owner's song, each line in its own place here and there over
// the picture, each word coming at the second it is sung, some with an effect that shows what they mean ("hjartað" beats red like a
// heart). Egill is learning to read and the song is about him: he should be able to read and sing along.
//
// Pure in time: textAt(seconds, aspect) is the whole picture of the text at a second of the song, and the same second gives the
// same picture. A line's place, rows, size and looks are laid once (placeOf: ferdin-lyrics.js's data measured with the typeface's
// own widths, so the page never has to be asked); from frame to frame only opacity and transform change (a glow that grows is a
// second layer whose opacity changes). The words and their seconds are the song's own (ferdin-song.js `lyrics`).
//
//   LINE                 the chorus line's five words as the screen shows them (Egill, never anything else)
//   LYRICS               every sung line: { id, section, words, at, end, chorus: 0 | n (which of the nine singings), placed }
//   TEXT                 the numbers of a line's life and setting (gap between words, row pitch, fades)
//   EFFECTS              a word's effect by name: (seconds since it is sung, the word, the line) -> its state
//   placeOf(id, aspect)
//                        how a line is laid on a screen of that shape, or null if it has no place: { id, size (units), cx, cy
//                        (fractions of the frame), tilt, box, from, out: [from, to], words: [{ text, at, size, spacing, look, fx,
//                        x, y, w, h (em of the line, from its middle), box }] }; a box is [x0, y0, x1, y1] in fractions of the frame
//   textAt(seconds, aspect, { reduced })
//                        the lines on the screen now: [{ id, opacity, dx, dy (em), skew, words: [{ o, x, y (em of the word), sx,
//                        sy, r, k (degrees), glow, busy, letters? }] }]; a word not yet sung has o 0; a word that is not `busy`
//                        stands whole: o 1, scale 1, no turn (a word that has risen stays busy: it never comes back down)
//   wordBoxAt(place, state, i)   a word's box in the frame as that state draws it (its place moved and scaled; turns not counted)
//   createText(doc, { aspect, reduced })
//                        { element: div.ferdin-texti, update(seconds), dispose() }: every placed line laid once, then set only
//                        through opacity and transform
import { SONG } from './ferdin-song.js';
import { barAt } from './ferdin-score.js';
import { UNITS, widthOf, LOOKS, CHORUS, PLACES } from './ferdin-lyrics.js';

export const LINE = ['Egill', 'fer', 'í', 'gegnum', 'skóginn'];
const LINE_TEXT = LINE.join(' ');

// gap: em between two words of a row; pitch: a row's height in em of its biggest word; baseline: under a word's top, em.
// A line's life: it stands whole until the next line is `under` s under way (or `share` of that line's own time, if it is short),
// or `linger` s after its own last note where nothing follows soon, and then fades over `fade`; it is gone `clear` s before the
// line after that starts (never three at once). Where the next line would lie over it, it is gone by `clear` s before that line
// starts, fading over `hand`.
export const TEXT = { gap: 0.3, pitch: 1.04, baseline: 0.829, under: 0.9, share: 0.4, linger: 1.6, fade: 0.6, clear: 0.05, hand: 0.3 };

let chorusCount = 0;
export const LYRICS = SONG.lyrics.map(line => {
  const chorus = line.words.join(' ') === LINE_TEXT ? ++chorusCount : 0;
  const spec = chorus ? CHORUS : PLACES[line.id] ?? null;
  return { ...line, chorus, spec, placed: Boolean(spec) };
});

const rad = Math.PI / 180;
const c01 = x => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const smooth = x => { const k = c01(x); return k * k * (3 - 2 * k); };
const easeOut = x => 1 - (1 - c01(x)) ** 3;
const backOut = (x, s = 1.7) => { const q = c01(x) - 1; return 1 + (s + 1) * q * q * q + s * q * q; };
const bump = x => (x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x));
const noise = (i, seed) => { const v = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
const r4 = x => Math.round(x * 10000) / 10000 + 0; // (+ 0: never a minus zero)
const keyOf = aspect => (aspect >= 1 ? 'wide' : 'upright');

// ---------------------------------------------------------------------------------------------
// Effects. Each is (u: seconds since the word is sung, >= 0; word; env { seconds, line }) -> what differs from a word standing whole
// ({ o: 1, x: 0, y: 0, sx: 1, sy: 1, r: 0, k: 0, glow: 0, busy: false }). x and y are em of the word, r and k degrees.
const ENTER = 0.3;
function pop(u) {
  const q = u / ENTER;
  return { o: c01(u / 0.09), sx: 0.7 + 0.3 * backOut(q, 2.2), sy: 0.7 + 0.3 * backOut(q, 2.2), y: 0.22 * (1 - easeOut(q)), busy: u < ENTER };
}
export const EFFECTS = {
  pop,
  /** The chorus line: the word kindles, a flash of light that settles into its gold. */
  kindle(u) {
    const s = 0.82 + 0.18 * backOut(u / 0.45, 2.6);
    return { o: c01(u / 0.08), sx: s, sy: s, glow: u < 0.12 ? u / 0.12 : Math.max(0, 1 - (u - 0.12) / 0.9), busy: u < 0.45 };
  },
  /** "hjartað": a heartbeat, two beats at a time (lub-dub, then a rest), every second beat of the song while the line stands. */
  heart(u, word, { seconds, line }) {
    const come = 0.15, enter = 0.75 + 0.25 * easeOut(u / come);
    const cycle = (barAt(seconds) * 4 - word.beat) % 2; // beats since the last lub (the first is on the beat the word is sung on)
    const beats = cycle >= 0 && seconds < line.out[0];
    const lub = beats ? bump(cycle / 0.4) : 0, dub = beats ? bump((cycle - 0.6) / 0.36) : 0;
    const s = enter * (1 + 0.17 * lub + 0.1 * dub);
    return { o: c01(u / 0.07), sx: s, sy: s, glow: Math.max(lub, 0.7 * dub), busy: u < come || lub > 0 || dub > 0 };
  },
  /** "sandi": its letters sift down like sand, one after another, and settle. */
  sift(u, word) {
    const n = word.letters.length;
    const fall = 0.34, settle = 0.25, each = 0.06;
    const letters = word.letters.map((_, i) => {
      const v = u - each * i;
      if (v < 0) return { o: 0, x: 0, y: 0, r: 0 };
      const q = c01(v / fall), left = 1 - q * q;
      return { o: c01(v / 0.07), x: 0.12 * noise(i, 1) * left, y: -0.55 * left + 0.07 * bump((v - fall) / settle), r: 14 * noise(i, 2) * left };
    });
    return { letters, busy: u < each * (n - 1) + fall + settle };
  },
  /** "glamur": it rattles. */
  shake(u) {
    const d = 0.8, left = (1 - c01(u / d)) ** 2;
    return { o: c01(u / 0.06), x: 0.09 * Math.sin(2 * Math.PI * 11 * u) * left, r: u < d ? 5 * Math.sin(2 * Math.PI * 9 * u + 1) * left : 0, busy: u < d };
  },
  /** "stórt", "Stærri": it grows from small to its own big size. */
  grow(u, word) {
    const d = word.dur ?? 0.6;
    const s = 0.3 + 0.7 * backOut(u / d, 2.0);
    return { o: c01(u / 0.1), sx: s, sy: s, busy: u < d };
  },
  /** "vakna": it starts dim and brightens, as something waking. */
  wake(u) {
    const d = 1.3, k = smooth(u / d);
    return { o: 0.22 + 0.78 * k, sx: 0.95 + 0.05 * k, sy: 0.95 + 0.05 * k, glow: 0.9 * bump(u / 2.0), busy: u < d };
  },
  /** "Við hlæjum hátt": the word hops twice, the second hop smaller (ha-ha). */
  hop(u, word) {
    const a = 0.3, b = 0.22;
    const y = u < a ? -0.45 * Math.sin((Math.PI * u) / a) : u < a + b ? -0.22 * Math.sin((Math.PI * (u - a)) / b) : 0;
    const s = 0.85 + 0.15 * c01(u / 0.1);
    const height = word.firstRow ? 1 : 0.24;
    return { o: c01(u / 0.07), y: height * y, sx: s, sy: s, busy: u < a + b };
  },
  /** "víð": it opens wide (its letters stand wide apart: a fixed look). */
  widen(u) {
    const d = 0.6;
    return { o: c01(u / 0.08), sx: 0.45 + 0.55 * backOut(u / d, 2.4), busy: u < d };
  },
  /** "Sérðu spor í moldinni?": the word stamps down like a footprint, from above and big, and is pressed flat for a moment. */
  stamp(u, word) {
    const fall = 0.12, press = 0.22;
    if (u < fall) {
      const q = u / fall, left = 1 - q * q;
      // Lower rows press from small to wide in their own space, with the same footfall.
      const high = word.firstRow;
      return { o: c01(u / 0.05), sx: 1 + (high ? 0.2 : -0.19) * left, sy: 1 + (high ? 0.5 : -0.32) * left,
        y: -(high ? 0.55 : 0.15) * left, r: (high ? 8 : 3) * (word.foot ?? 1) * left, busy: true };
    }
    const left = (1 - c01((u - fall) / press)) ** 2;
    return { sx: 1 + 0.14 * left, sy: 1 - 0.22 * left, y: 0.11 * left, busy: u < fall + press };
  },
  /** A word that comes with no motion of its own (the line it rides in is what moves; a whisper fades in over its `dur`). */
  still(u, word) {
    const d = word.dur ?? 0.06;
    return { o: c01(u / d), busy: u < d };
  },
  /** "en förum samt": the word steps in from behind, going on. */
  step(u) {
    const q = u / ENTER;
    return { o: c01(u / 0.09), x: -0.4 * (1 - easeOut(q)), busy: u < ENTER };
  },
  /** "hærra": it lifts and keeps rising for as long as the note is held (`rise` em in all), and stays up. */
  rise(u, word, { line }) {
    const enter = pop(u);
    const held = Math.max(0.5, line.end - word.at);
    const up = (word.rise ?? 1.5) * (0.14 * easeOut(u / 0.45) + 0.86 * c01(u / held));
    return { ...enter, y: (enter.y ?? 0) - up, glow: 0.55 * c01(u / 0.3) * (1 - smooth((u - held) / 0.6)), busy: true }; // (it never comes back down)
  },
  /** "risaeðlum": grow into the landing, keeping the top edge below the previous row. Then squash, bounce and glow. */
  land(u, word) {
    const fall = 0.2, after = 0.42;
    if (u < fall) {
      const q = u / fall, left = 1 - q * q;
      const size = 1 - 0.43 * left;
      return { o: c01(u / 0.06), y: -0.19 * left, sx: size, sy: size, busy: true };
    }
    const p = c01((u - fall) / after), left = (1 - p) ** 2, swing = Math.cos(3 * Math.PI * p);
    const sy = 1 - 0.28 * left * swing;
    return { sx: 1 + 0.16 * left * swing, sy, y: 0.5 * (1 - sy), glow: 1 - p, busy: u < fall + after };
  },
  /** "snýr": it turns once round. */
  spin(u) {
    const d = 0.62, q = u / d;
    const s = 1 + 0.12 * bump(q);
    return { o: c01(u / 0.07), r: q < 1 ? 360 * smooth(q) : 0, sx: s, sy: s, busy: u < d };
  },
  /** "hlaupum áfram": it rushes in from the side (`from` em), leaning into its run, and straightens up. */
  rush(u, word) {
    // At a free edge it can run in from off-screen. After another word the run starts at the
    // preceding space, picking up its full width as it straightens.
    const from = word.firstInRow ? (word.from ?? -6) : -0.16 - 0.23 * word.w;
    const left = 1 - backOut(u / 0.3, 0.5);
    return { o: c01(u / 0.06), x: from * left, sx: word.firstInRow ? 1 : 1 - 0.46 * left,
      k: Math.sign(from) * 18 * (1 - smooth((u - 0.2) / 0.3)), busy: u < 0.5 };
  },
  /** "fast": it is squeezed together (its letters stand tight: a fixed look), a firm grip. */
  squeeze(u) {
    const d = 0.42, q = u / d;
    return { o: c01(u / 0.07), sx: 1 + 0.5 * (1 - easeOut(q)) - 0.1 * bump(q), sy: 1 + 0.08 * bump(q), busy: u < d };
  },
  /** "titrar": it trembles. */
  tremble(u) {
    const d = 1.0, left = (1 - c01(u / d)) ** 1.5;
    return {
      o: c01(u / 0.06), x: 0.05 * Math.sin(2 * Math.PI * 17 * u) * left, y: 0.04 * Math.sin(2 * Math.PI * 23 * u + 1) * left,
      r: u < d ? 2.6 * Math.sin(2 * Math.PI * 13 * u + 2) * left : 0, busy: u < d,
    };
  },
  // ---- verse 2 (sung twice as fast: each of these is over in about half a second) ----
  /** "blikar": it blinks once, like an eye: shut flat, and open again. */
  blink(u) {
    const d = 0.36, shut = bump((u - 0.06) / (d - 0.06));
    return { o: c01(u / 0.06), sy: 1 - 0.9 * shut, sx: 1 + 0.06 * shut, busy: u < d };
  },
  /** "sveiflast hægt": it sways once like a branch, slowly over and back. */
  sway(u) {
    const d = 0.65, q = c01(u / d), left = 1 - q;
    return { o: c01(u / 0.1), r: u < d ? 7 * Math.sin(2 * Math.PI * q) * left : 0, x: u < d ? 0.08 * Math.sin(2 * Math.PI * q) * left : 0, busy: u < d };
  },
  /** "lyftir": it is lifted up into its place from below. */
  lift(u) {
    const d = 0.45;
    return { o: c01(u / 0.08), y: 0.7 * (1 - backOut(u / d, 1.4)), busy: u < d };
  },
  /** "andar": it breathes in and out once (swells and shrinks). */
  breathe(u) {
    const d = 0.55, s = 1 + 0.16 * bump(u / d);
    return { o: c01(u / 0.08), sx: s, sy: s, busy: u < d };
  },
  /** "á undan": it shoots out ahead along its line (`ahead` em) and comes back to its place. */
  dash(u, word) {
    const d = 0.45, q = c01(u / d), ahead = word.ahead ?? 0.6;
    return { o: c01(u / 0.05), x: ahead * Math.sin(Math.PI * q) * (1 - q * 0.3), k: u < d ? -14 * bump(q) : 0, busy: u < d };
  },
  /** "djörf": it stands down firmly, big, with one solid thud. */
  firm(u) {
    const d = 0.32, left = (1 - c01(u / d)) ** 2;
    return { o: c01(u / 0.04), sx: 1 + 0.12 * left, sy: 1 - 0.14 * left * Math.cos(Math.PI * c01(u / d)), busy: u < d };
  },
  // ---- the bridge ----
  /** "Svo heyrirðu hljóð í fjarri": the whole line is far off and comes nearer, from small towards its own size, whole at its last word. */
  afar(u, word, { seconds, line }) {
    const from = line.at[0], to = line.at.at(-1);
    const k = smooth((seconds - from) / Math.max(0.3, to - from));
    const s = 0.5 + 0.5 * k;
    // the block is scaled round its own middle: each word nearer that middle while the line is small
    const mx = (word.x + word.w / 2) / word.size, my = (word.y + word.h / 2) / word.size;
    return { o: c01(u / 0.12) * (0.55 + 0.45 * k), sx: s, sy: s, x: (s - 1) * mx, y: (s - 1) * my, busy: k < 1 || u < 0.12 };
  },
  /** "tromma": it beats like a drum on every beat of the song while its line stands. */
  drum(u, word, { seconds, line }) {
    const come = 0.12, enter = 0.8 + 0.2 * easeOut(u / come);
    const into = barAt(seconds) * 4 - word.beat;
    const k = into - Math.floor(into); // the beat's own fraction (its first on the beat the word is sung on)
    const hit = into >= 0 && seconds < line.out[0] && k < 0.45 ? (1 - k / 0.45) ** 3 : 0;
    const s = enter * (1 + 0.16 * hit);
    return { o: c01(u / 0.06), sx: s, sy: enter * (1 - 0.05 * hit), y: 0.06 * hit, glow: hit, busy: u < come || hit > 0 };
  },
  /** "syngja": its letters wave like a tune, up and down one after another, and settle. */
  melody(u, word) {
    const d = 1.3, each = 0.07;
    const letters = word.letters.map((_, i) => {
      const v = u - each * i;
      if (v < 0) return { o: 0, x: 0, y: 0, r: 0 };
      const left = 1 - c01(v / (d - each * i));
      return { o: c01(v / 0.08), x: 0, y: v < d ? -0.22 * Math.sin(2 * Math.PI * 1.6 * v) * left : 0, r: 0 };
    });
    return { letters, busy: u < d };
  },
  /** "nær": it grows towards the one watching, past its own size, and settles back. */
  near(u, word) {
    const d = 0.9, up = 0.55, peak = word.peak ?? 1.35;
    const s = u < up ? 0.5 + (peak - 0.5) * easeOut(u / up) : peak - (peak - 1) * smooth((u - up) / (d - up));
    return { o: c01(u / 0.1), sx: s, sy: s, busy: u < d };
  },
  /** "smá": it is small (`small` of its size) until its line's last word is sung, then grows to its own size. */
  small(u, word, { seconds, line }) {
    const at = line.at.at(-1), grow = 0.5, low = word.small ?? 0.5;
    const s = seconds < at ? low : low + (1 - low) * backOut((seconds - at) / grow, 1.8);
    return { o: c01(u / 0.08), sx: s, sy: s, busy: seconds < at + grow };
  },
  /** "stormur": its letters lean and blow about in the wind, and then stand. */
  storm(u, word) {
    const d = 1.2, each = 0.04;
    const letters = word.letters.map((_, i) => {
      const v = u - each * i;
      if (v < 0) return { o: 0, x: 0, y: 0, r: 0 };
      const left = (1 - c01(v / (d - each * i))) ** 1.5;
      if (v >= d - each * i) return { o: 1, x: 0, y: 0, r: 0 };
      return {
        o: c01(v / 0.06), x: (0.25 * Math.sin(2 * Math.PI * 2.2 * v + i) + 0.2) * left, y: 0.1 * Math.sin(2 * Math.PI * 3.1 * v + 2 * i) * left,
        r: (22 * Math.sin(2 * Math.PI * 1.7 * v + 0.9 * i) + 10) * left,
      };
    });
    return { letters, busy: u < d };
  },
  // ---- chorus 3 ----
  /** The held last "skóginn": it glows and grows slowly through the whole held note (from `low` to `peak` of its size), and settles. */
  swell(u, word) {
    const held = Math.max(1, (word.held ?? 5) ), low = word.low ?? 0.6, peak = word.peak ?? 1.15, settle = 0.7;
    if (u < held) {
      const k = smooth(u / held) * 0.85 + 0.15 * (u / held);
      const s = low + (peak - low) * k;
      return { o: c01(u / 0.1), sx: s, sy: s, glow: Math.min(1, 0.25 + 0.75 * (u / held)), busy: true };
    }
    const q = c01((u - held) / settle), s = peak + (1 - peak) * smooth(q);
    return { sx: s, sy: s, glow: 1 - q, busy: q < 1 };
  },
};
/** The effects that light a second layer over the word. */
const GLOWS = ['kindle', 'heart', 'wake', 'rise', 'land', 'drum', 'swell'];
/** The effects that move a word's letters one by one. */
const LETTERED = ['sift', 'melody', 'storm'];

/** A whole line's own motion: { dx, dy (em of the line), skew (degrees) }. */
const LINE_EFFECTS = {
  /** "Við stöðvumst": the line glides in from the side and stops dead as its word `stop` is sung, with a lurch. */
  slide(seconds, line, spec) {
    const from = line.at[0], dead = line.at[spec.stop] + 0.22;
    if (seconds < dead) return { dx: spec.from * (1 - c01((seconds - from) / (dead - from))) };
    const p = c01((seconds - dead) / 0.4);
    return { skew: -10 * (1 - p) ** 2 * Math.cos(1.5 * Math.PI * p) };
  },
};

// ---------------------------------------------------------------------------------------------
// Laying a line: its rows measured with the typeface's own widths, round the block's middle, in em of the line's size; then onto
// the screen in units, turned by its tilt.
function layOut(line, spec, key) {
  const [width, height] = UNITS[key];
  const own = i => ({ ...(line.spec.words?.[i] ?? {}), ...(spec.words?.[i] ?? {}) });
  if (spec.rows.reduce((sum, n) => sum + n, 0) !== line.words.length) throw new Error(`ferdin-lyrics: ${line.id} (${key}) sets ${spec.rows} words in rows, the line has ${line.words.length}`);
  const words = line.words.map((text, i) => {
    const w = own(i);
    const size = w.size ?? 1, spacing = w.spacing ?? 0;
    const fx = w.fx ?? 'pop';
    if (!EFFECTS[fx]) throw new Error(`ferdin-lyrics: ${line.id}: no effect "${fx}"`);
    return {
      ...w, text, at: line.at[i], size, spacing, fx, look: w.look ? LOOKS[w.look] : null, glows: GLOWS.includes(fx),
      letters: LETTERED.includes(fx) ? [...text] : null, beat: Math.round(barAt(line.at[i]) * 4),
      // (a swelling word swells for as long as the song holds its note)
      ...(fx === 'swell' ? { held: w.held ?? SONG.held.to - line.at[i] } : {}),
      w: (widthOf(text) + spacing * [...text].length) * size, h: size,
    };
  });
  // rows
  let k = 0, top = 0, wide = 0;
  const rows = spec.rows.map(count => {
    const row = words.slice(k, k + count);
    k += count;
    const big = Math.max(...row.map(w => w.size));
    const length = row.reduce((sum, w) => sum + w.w, 0) + TEXT.gap * (count - 1);
    const placed = { row, big, length, top, height: big * TEXT.pitch };
    top += placed.height;
    wide = Math.max(wide, length);
    return placed;
  });
  const tall = top;
  for (const { row, big, length, top: rowTop, height: rowHeight } of rows) {
    let x = spec.align === 'left' ? -wide / 2 : spec.align === 'right' ? wide / 2 - length : -length / 2;
    const baseline = rowTop + (rowHeight - big) / 2 + TEXT.baseline * big;
    for (const w of row) {
      w.firstInRow = w === row[0];
      w.firstRow = rowTop === 0;
      const [nx, ny] = spec.nudge?.[words.indexOf(w)] ?? [0, 0];
      w.x = x + nx;
      w.y = baseline - TEXT.baseline * w.size - tall / 2 + ny;
      x += w.w + TEXT.gap;
    }
  }
  const size = spec.size;
  const cx = spec.cx ?? (spec.left !== undefined ? spec.left + (wide * size) / 2 : spec.right - (wide * size) / 2);
  const cy = spec.cy ?? (spec.top !== undefined ? spec.top + (tall * size) / 2 : spec.bottom - (tall * size) / 2);
  const tilt = spec.tilt ?? 0;
  const cos = Math.cos(tilt * rad), sin = Math.sin(tilt * rad);
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const w of words) {
    // its middle from the block's, turned; its box the turned rectangle's bounds
    const mx = (w.x + w.w / 2) * size, my = (w.y + w.h / 2) * size;
    const hx = (w.w * size) / 2, hy = (w.h * size) / 2;
    w.mid = [cx + mx * cos - my * sin, cy + mx * sin + my * cos];
    w.half = [Math.abs(hx * cos) + Math.abs(hy * sin), Math.abs(hx * sin) + Math.abs(hy * cos)];
    w.box = [(w.mid[0] - w.half[0]) / width, (w.mid[1] - w.half[1]) / height, (w.mid[0] + w.half[0]) / width, (w.mid[1] + w.half[1]) / height];
    box[0] = Math.min(box[0], w.box[0]); box[1] = Math.min(box[1], w.box[1]); box[2] = Math.max(box[2], w.box[2]); box[3] = Math.max(box[3], w.box[3]);
  }
  return {
    id: line.id, chorus: line.chorus, key, units: [width, height], size, cx: cx / width, cy: cy / height, tilt, box, words, rows: spec.rows,
    at: line.at, end: line.end, from: line.at[0], out: null, motion: line.spec.line ?? null, fixedOut: spec.out ?? null,
  };
}

const meets = (a, b, pad = 0) => a[0] < b[2] + pad && a[2] > b[0] - pad && a[1] < b[3] + pad && a[3] > b[1] - pad;

/** Every placed line of a screen, laid, with its life's end worked out. */
const SETS = {};
function setOf(key) {
  if (SETS[key]) return SETS[key];
  const placed = LYRICS.map(line => {
    if (!line.spec) return null;
    const spec = line.spec[key] ?? null;
    return spec ? layOut(line, spec, key) : null;
  });
  placed.forEach((place, i) => {
    if (!place) return;
    const next = LYRICS[i + 1] ?? null, after = LYRICS[i + 2] ?? null;
    const last = after ? after.at[0] - TEXT.clear : Infinity;
    let from = place.end + TEXT.linger;
    if (next) from = Math.min(from, next.at[0] + Math.min(TEXT.under, TEXT.share * ((after?.at[0] ?? Infinity) - next.at[0])));
    let out = [from, Math.min(from + TEXT.fade, last)];
    // where the next line would lie over this one while both are seen, this one has gone when that one starts
    const then = placed[i + 1];
    if (then) {
      let over = false;
      for (let t = then.from; t < out[1] && !over; t += 1 / 30) {
        if (1 - smooth((t - out[0]) / (out[1] - out[0])) < 0.1) break;
        const coming = then.words.filter(w => w.at <= t), standing = place.words.filter(w => w.at <= t);
        over = coming.some(a => standing.some(b => meets(a.box, b.box, 0.004)));
      }
      if (over) {
        const to = then.from - TEXT.clear;
        out = [Math.max(Math.min(place.at.at(-1) + 0.15, to - 0.1), to - TEXT.hand), to];
      }
    }
    place.out = place.fixedOut ? [...place.fixedOut] : out;
  });
  SETS[key] = { key, lines: placed.filter(Boolean), byId: new Map(placed.filter(Boolean).map(place => [place.id, place])) };
  return SETS[key];
}

export function placeOf(id, aspect = 1.6) {
  return setOf(keyOf(aspect)).byId.get(id) ?? null;
}

const WHOLE = { o: 1, x: 0, y: 0, sx: 1, sy: 1, r: 0, k: 0, glow: 0, busy: false };
const HIDDEN = { ...WHOLE, o: 0 };
function wordAt(word, seconds, place, reduced) {
  const u = seconds - word.at;
  if (u < 0) return word.letters ? { ...HIDDEN, letters: word.letters.map(() => ({ o: 0, x: 0, y: 0, r: 0 })) } : HIDDEN;
  if (reduced) {
    // less motion: the word fades in at its second, in place; nothing moves or pulses
    const o = r4(c01(u / 0.2));
    return word.letters ? { ...WHOLE, letters: word.letters.map(() => ({ o, x: 0, y: 0, r: 0 })) } : { ...WHOLE, o, busy: o < 1 };
  }
  const made = { ...WHOLE, ...EFFECTS[word.fx](u, word, { seconds, line: place }) };
  const state = { o: r4(made.o), x: r4(made.x), y: r4(made.y), sx: r4(made.sx), sy: r4(made.sy), r: r4(made.r), k: r4(made.k), glow: r4(made.glow), busy: Boolean(made.busy) };
  if (made.letters) state.letters = made.letters.map(l => ({ o: r4(l.o), x: r4(l.x), y: r4(l.y), r: r4(l.r) }));
  return state;
}

export function textAt(seconds, aspect = 1.6, { reduced = false } = {}) {
  const t = Number(seconds);
  const shown = [];
  for (const place of setOf(keyOf(aspect)).lines) {
    if (!(t >= place.from) || t >= place.out[1]) continue;
    const motion = !reduced && place.motion ? LINE_EFFECTS[place.motion.fx](t, place, place.motion) : null;
    shown.push({
      id: place.id,
      opacity: r4(1 - smooth((t - place.out[0]) / (place.out[1] - place.out[0]))),
      dx: r4(motion?.dx ?? 0), dy: r4(motion?.dy ?? 0), skew: r4(motion?.skew ?? 0),
      words: place.words.map(word => wordAt(word, t, place, reduced)),
    });
  }
  return shown;
}

/** A word's box in the frame as a state draws it: its place moved by the line's and its own motion and scaled (turns not counted). */
export function wordBoxAt(place, state, i) {
  const word = place.words[i], w = state.words[i];
  const [width, height] = place.units;
  const mx = word.mid[0] + state.dx * place.size + w.x * word.size * place.size;
  const my = word.mid[1] + state.dy * place.size + w.y * word.size * place.size;
  const hx = word.half[0] * Math.abs(w.sx), hy = word.half[1] * Math.abs(w.sy);
  return [(mx - hx) / width, (my - hy) / height, (mx + hx) / width, (my + hy) / height];
}

// ---------------------------------------------------------------------------------------------
const num = x => String(Math.round(x * 1000) / 1000);
const wordTransform = w => `translate(${num(w.x)}em, ${num(w.y)}em) rotate(${num(w.r)}deg) skewX(${num(w.k)}deg) scale(${num(w.sx)}, ${num(w.sy)})`;

export function createText(doc, { aspect = 16 / 10, reduced = false } = {}) {
  const set = setOf(keyOf(aspect));
  const element = doc.createElement('div');
  element.className = aspect >= 1 ? 'ferdin-texti' : 'ferdin-texti upprett';
  element.setAttribute('aria-hidden', 'true');
  // every line laid once: its middle on the screen, its letters' size, each word in its place and look
  const drawn = set.lines.map(place => {
    const line = doc.createElement('div');
    line.className = 'ferdin-ljod';
    line.setAttribute('data-line', place.id);
    Object.assign(line.style, { left: `${num(place.cx * 100)}%`, top: `${num(place.cy * 100)}%`, fontSize: `calc(${place.size} * var(--u))`, opacity: '0', transform: `rotate(${place.tilt}deg)` });
    const words = place.words.map(word => {
      const span = doc.createElement('span');
      span.className = word.look ? `ferdin-ord ${word.look}` : 'ferdin-ord';
      const fixed = { left: `${num(word.x / word.size)}em`, top: `${num(word.y / word.size)}em`, width: `${num(word.w / word.size)}em`, opacity: '0' };
      if (word.size !== 1) fixed.fontSize = `${word.size}em`;
      if (word.spacing) fixed.letterSpacing = `${word.spacing}em`;
      Object.assign(span.style, fixed);
      let letters = null;
      if (word.letters) {
        letters = word.letters.map(letter => {
          const one = doc.createElement('span');
          one.className = 'ferdin-stafur';
          one.textContent = letter;
          one.style.opacity = '0';
          span.append(one);
          return { element: one, shown: '' };
        });
      } else span.textContent = word.text;
      let glow = null;
      if (word.glows) {
        // the glow is a second layer over the word (its text comes from the style sheet, so the page says each word once)
        glow = doc.createElement('span');
        glow.className = 'ferdin-ljomi';
        glow.setAttribute('data-o', word.text);
        glow.style.opacity = '0';
        span.append(glow);
      }
      line.append(span);
      return { element: span, letters, glow, shown: '', glowing: '0' };
    });
    element.append(line);
    return { place, line, words, shown: '', on: false };
  });

  function hide(entry) {
    if (!entry.on) return;
    entry.on = false;
    entry.shown = '';
    entry.line.style.opacity = '0';
    for (const word of entry.words) {
      if (word.shown !== '') { word.shown = ''; word.element.style.opacity = '0'; }
      if (word.glow && word.glowing !== '0') { word.glowing = '0'; word.glow.style.opacity = '0'; }
      for (const letter of word.letters ?? []) if (letter.shown !== '') { letter.shown = ''; letter.element.style.opacity = '0'; }
    }
  }

  return {
    element,
    update(seconds) {
      const now = new Map(textAt(seconds, aspect, { reduced }).map(state => [state.id, state]));
      for (const entry of drawn) {
        const state = now.get(entry.place.id);
        if (!state) { hide(entry); continue; }
        entry.on = true;
        const look = `${num(state.opacity)}|${num(state.dx)}|${num(state.dy)}|${num(state.skew)}`;
        if (look !== entry.shown) {
          entry.shown = look;
          entry.line.style.opacity = num(state.opacity);
          entry.line.style.transform = `translate(${num(state.dx)}em, ${num(state.dy)}em) rotate(${entry.place.tilt}deg) skewX(${num(state.skew)}deg)`;
        }
        state.words.forEach((w, i) => {
          const word = entry.words[i];
          const transform = wordTransform(w);
          const key = `${num(w.o)}|${transform}`;
          if (key !== word.shown) {
            word.shown = key;
            word.element.style.opacity = num(w.o);
            word.element.style.transform = transform;
          }
          if (word.glow) {
            const glow = num(w.glow);
            if (glow !== word.glowing) { word.glowing = glow; word.glow.style.opacity = glow; }
          }
          if (word.letters) {
            w.letters.forEach((l, n) => {
              const letter = word.letters[n];
              const lk = `${num(l.o)}|${num(l.x)}|${num(l.y)}|${num(l.r)}`;
              if (lk === letter.shown) return;
              letter.shown = lk;
              letter.element.style.opacity = num(l.o);
              letter.element.style.transform = `translate(${num(l.x)}em, ${num(l.y)}em) rotate(${num(l.r)}deg)`;
            });
          }
        });
      }
    },
    dispose() {
      element.remove?.();
    },
  };
}

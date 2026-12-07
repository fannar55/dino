// Ferðin til baka's chorus line: "Egill fer í gegnum skóginn", shown in the song's three choruses and lit word by word as it is
// sung (nine times, three a chorus). Its times are the owner's song's own (ferdin-song.js `line`: the second each word starts, and
// when the last one ends). Pure in time: lineAt(seconds) is the whole state; createLine(doc) draws it and is set only through
// opacity and transform (the lit word's warm colour is a class: paint, never layout).
//
//   LINE                  the five words as the screen shows them (Egill, never anything else)
//   CHORUSES              the sections the line shows in
//   LINE_LOOK             dim: an unlit word's opacity; hold: s a sung line stays lit after its last word ends; fade: s in and out
//   lineAt(seconds)       { level 0..1, lit: [5 x 0|1], sung: how many times the line has begun (0..9) }
//   createLine(doc)       { element: div.ferdin-lina with five spans, set(state), dispose() }
import { SONG } from './ferdin-song.js';
import { BARS, sectionOf } from './ferdin-score.js';

export const LINE = ['Egill', 'fer', 'í', 'gegnum', 'skóginn'];
export const CHORUSES = ['chorus1', 'chorus2', 'chorus3'];
export const LINE_LOOK = { dim: 0.35, hold: 0.4, fade: 0.6 };

const SPANS = CHORUSES.map(id => {
  const part = sectionOf(id);
  return { from: BARS[part.bar], to: part.to };
});
const smooth = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const DARK = [0, 0, 0, 0, 0];

export function lineAt(seconds) {
  const t = Number(seconds);
  let level = 0;
  for (const { from, to } of SPANS) {
    // in over `fade` from the chorus's bar line, out over `fade` after its last sung second
    level = Math.max(level, Math.min(smooth((t - from) / LINE_LOOK.fade), smooth((to + LINE_LOOK.fade - t) / LINE_LOOK.fade)));
  }
  const { sung: lines, ends } = SONG.line;
  let sung = 0;
  while (sung < lines.length && lines[sung][0] <= t) sung++;
  const n = sung - 1; // the last line begun
  const lit = n >= 0 && t < ends[n] + LINE_LOOK.hold ? lines[n].map(at => (t >= at ? 1 : 0)) : DARK.slice();
  return { level, lit, sung };
}

export function createLine(doc) {
  const element = doc.createElement('div');
  element.className = 'ferdin-lina';
  element.setAttribute('aria-hidden', 'true');
  const words = LINE.map((text, i) => {
    const word = doc.createElement('span');
    word.textContent = text;
    if (i > 0) element.append(doc.createTextNode(' '));
    element.append(word);
    return word;
  });
  let shown = null;
  const was = [];
  return {
    element,
    set({ level = 0, lit = DARK } = {}) {
      const opacity = String(Math.round(level * 1000) / 1000);
      if (opacity !== shown) { element.style.opacity = opacity; shown = opacity; }
      words.forEach((word, i) => {
        const on = lit[i] ? 1 : 0;
        if (was[i] === on) return;
        was[i] = on;
        word.style.opacity = String(on ? 1 : LINE_LOOK.dim);
        word.style.transform = on ? 'translateY(-0.06em) scale(1.06)' : 'none';
        word.classList.toggle('lit', !!on);
      });
    },
    dispose() {
      element.remove?.();
    },
  };
}

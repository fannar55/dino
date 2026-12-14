import { MOUTH_RATE } from '../talk.js';

// Prefer a phrase boundary to a hard wrap. Use the nearest quiet point in
// the recorded mouth track, with a word-length estimate for silent play.
export function captionPages(text, duration, mouth, limit = 58) {
  const words = text.trim().split(/\s+/);
  const pages = [];
  let offset = 0;
  for (let start = 0; start < words.length;) {
    let end = start + 1, pause = 0, n = words[start].length;
    while (end < words.length && n + 1 + words[end].length <= limit) {
      if (n > limit * 0.44 && /[,.!?…]$/.test(words[end - 1])) pause = end;
      n += 1 + words[end++].length;
    }
    // Leave enough of a thought on the next card. In particular, keep
    // short Icelandic instructions such as "í kringum þig" together.
    if (end < words.length && pause && words.length - pause >= 2) end = pause;
    else if (end < words.length && words.length - end < 4 && end - start > 4) {
      end = Math.min(end, start + Math.ceil((words.length - start) / 2));
    }
    const phrase = words.slice(start, end).join(' ');
    const estimate = duration * offset / text.length;
    let at = estimate;
    if (offset && mouth) {
      let best = Infinity;
      for (let i = 1; i < mouth.length - 1; i++) {
        const t = i / MOUTH_RATE;
        const delta = Math.abs(t - estimate);
        if (delta > 0.63 || t < pages.at(-1).at + 0.94 || t > duration - 0.7) continue;
        const cost = delta + (parseInt(mouth[i - 1], 16) + 2 * parseInt(mouth[i], 16) + parseInt(mouth[i + 1], 16)) / 12;
        if (cost < best) { at = t; best = cost; }
      }
    }
    pages.push({ text: phrase, at });
    offset += phrase.length + 1;
    start = end;
  }
  return pages;
}

// One phrase at a time. The words, song position, and even the light moving along the last
// “skóginn” all come from the song clock, so a held frame or a seek has no animation of its own.
import { SONG } from './ferdin-song.js';
import { widthOf } from './ferdin-lyrics.js';

// Where a phrase can break on two lines. Keep “í gegnum skóginn” and “fullan af risaeðlum”
// together, including on a phone. The bridge has its own space between Egill and Mosi.
const BREAKS = {
  verse1a: [2, 2, 4, 3],
  verse1b: [2, 3, 3, 3],
  pre:     [2, 2, 2, 2],
  chorus:  [2, 3, 2, 2, 3, 2, 2, 3],
  verse2:  [3, 2, 2, 2, 2, 4, 2, 2],
  bridge:  [2, 3, 4, 2, 4, 2, 3, 2],
};

// The cut in ferdin-return, centre in the shot, maximum width, size in vh and which word
// stays warm. A line in open sky must wait for that sky, even when the singer takes a breath.
const BRIDGE = [
  { cut: 136.75, x: .646, y: .205, space: .570, size:  9.45, focus: 2, sky: true },
  { cut: 140.46, x: .263, y: .770, space: .450, size:  8.60, focus: 2 },
  { cut: 143.08, x: .737, y: .565, space: .444, size:  9.05, focus: 4 },
  { cut: 146.57, x: .234, y: .444, space: .400, size:  9.30, focus: 4 },
  { cut: 150.04, x: .696, y: .663, space: .485, size:  8.75, focus: 3 },
  { cut: 153.32, x: .263, y: .353, space: .427, size: 10.85, focus: 2, sky: true },
  { cut: 156.34, x: .698, y: .671, space: .470, size:  9.05, focus: 2 },
  { cut: 159.66, x: .225, y: .210, space: .370, size:  9.00, focus: 2, sky: true },
];
const WIDE = 1.35;
const PHONE = .68;

const cues = SONG.lyrics.map((line, i, lyrics) => {
  const start = line.at[0], end = line.end;
  const gap = start - (lyrics[i - 1]?.end ?? 0);
  const rest = (lyrics[i + 1]?.at[0] ?? SONG.seconds) - end;
  const kind = line.section.replace(/^(chorus|pre)\d$/, '$1');
  const n = Number(line.id.split('-')[1]) - 1;
  const split = BREAKS[kind][n];
  const refrain = kind === 'chorus' && [0, 2, 6].includes(n);
  const reply = kind === 'chorus' && [1, 7].includes(n);
  const bridge = kind === 'bridge' ? BRIDGE[n] : null;
  // Fast lines in verse two trade places directly. A fade there would flicker on every cut.
  const from = Math.max(start - Math.min(.26, gap / 2), bridge?.cut ?? 0);
  const to = end + Math.min(.58, rest / 2);
  const attack = gap < .24 ? 0 : Math.min(.16, start - from);
  const release = rest < .24 ? 0 : Math.min(.28, to - end);
  const width = widthOf(line.words.join(' '));
  const rows = Math.max(widthOf(line.words.slice(0, split).join(' ')), widthOf(line.words.slice(split).join(' ')));
  return { line, from, to, attack, release, split, refrain, reply, bridge, width, rows };
});

// Keep the wash behind the words steady across fast lines. Let the picture open up
// between verses and in the bridge where the words move out into the sky.
function inScene(bridge, aspect) {
  return Boolean(bridge && (aspect >= WIDE || (bridge.sky && aspect <= PHONE)));
}

function washRanges(aspect) {
  const ranges = [];
  for (const { line, bridge } of cues) {
    if (inScene(bridge, aspect)) continue;
    const last = ranges.at(-1);
    if (last && line.at[0] - last.end < 1.4) last.end = line.end;
    else ranges.push({ start: line.at[0], end: line.end });
  }
  return ranges;
}
const wideWash = washRanges(WIDE);
const phoneWash = washRanges(PHONE);
const fullWash = washRanges(1);
const clamp = x => Math.max(0, Math.min(1, x));
function ease(x) {
  const u = clamp(x);
  return u * u * (3 - 2 * u);
}
function wash(t, aspect) {
  const ranges = aspect >= WIDE ? wideWash : aspect <= PHONE ? phoneWash : fullWash;
  for (const { start, end } of ranges) {
    if (t >= start - .58 && t <= end + .76) {
      return ease((t - start + .58) / .48) * ease((end + .76 - t) / .58);
    }
  }
  return 0;
}

// Letter advances are the game's measurements of its own Nunito 900. No layout reads in a frame.
function placement(cue, aspect) {
  const { bridge, split, refrain, reply, width, rows } = cue;
  if (bridge && aspect >= WIDE) {
    const { x, y, space, size } = bridge;
    return { x, y, size: Math.min(size, space * 100 * aspect / rows), width: rows, split, inScene: true };
  }
  const size = refrain ? 10.4 : 9.1;
  const two = aspect < 1 || reply || width * size > 86 * aspect;
  const w = two ? rows : width;
  const sky = inScene(bridge, aspect);
  const bottom = two && aspect > PHONE ? .845 : .875;
  return {
    x: .5, y: sky ? .15 : bottom,
    size: Math.min(two ? 9.1 : size, 89 * aspect / w, 10.5 * aspect),
    width: w, split: two ? split : 0, inScene: sky,
  };
}

function drawnWords(doc, phrase, cue, aspect, reduced) {
  const { x, y, size, width, split, inScene } = placement(cue, aspect);
  const { line, bridge, refrain, reply } = cue;
  phrase.classList.toggle('in-scene', inScene);
  phrase.style.setProperty('--cx', `${100 * x}%`);
  phrase.style.setProperty('--cy', `${100 * y}%`);
  phrase.style.setProperty('--size', String(size));
  phrase.style.setProperty('--radius', `${width / 2 + .2}em`);
  phrase.style.setProperty('--edges', `${split ? 1.13 : .64}em`);
  phrase.setAttribute('data-line', line.id);
  phrase.replaceChildren();
  let row;
  return line.words.map((text, i) => {
    if (i === 0 || i === split) {
      if (i) phrase.append(doc.createTextNode(' '));
      row = doc.createElement('span');
      row.className = 'ferdin-caption-row';
      phrase.append(row);
    } else row.append(doc.createTextNode(' '));

    const word = doc.createElement('span');
    word.className = 'ferdin-caption-word';
    word.textContent = text;
    const heart = text === 'hjartað';
    const warm = refrain || (reply && i >= 3) || i === bridge?.focus || text === 'Egill';
    if (warm) word.classList.add('warm');
    if (heart) word.classList.add('heart');
    const still = reduced || line.id === 'verse2-5' || (i < 2 && line.words[1] === 'stöðvumst,');
    let shine;
    if (line.at[i] === SONG.held.from && !reduced) {
      shine = doc.createElement('span');
      shine.className = 'ferdin-caption-shine';
      shine.setAttribute('aria-hidden', 'true');
      shine.setAttribute('data-word', text);
      word.append(shine);
    }
    row.append(word);
    return { word, heart, still, shine };
  });
}

const pulse = x => Math.sin(Math.PI * clamp(x)) ** 2;
function sing({ word, heart, still, shine }, dt, current) {
  word.classList.toggle('sung', dt >= 0);
  word.classList.toggle('singing', current);
  if (still) return;

  // A small lift on each word's attack. “hjartað” answers the two lights in the picture.
  const lift = dt >= 0 && dt < .2 ? pulse(dt / .2) : 0;
  const beat = heart ? .088 * pulse(dt / .18) + .065 * pulse((dt - .27) / .23) : 0;
  let swell = 0;
  if (shine) {
    const u = clamp(dt / (SONG.held.to - SONG.held.from));
    swell = .082 * ease(u * 3) * ease((1 - u) * 4);
    shine.style.opacity = String(ease(u * 6) * ease((1 - u) * 6));
    shine.style.setProperty('--sweep', `${100 * (1 - u)}%`);
  }
  const grow = heart ? beat : lift * .05 + swell;
  const move = grow > .0001 ? `translateY(${-.05 * lift - .65 * swell}em) scale(${1 + grow})` : '';
  if (word.style.transform !== move) word.style.transform = move;
}

/** Mount into the transparent cinema overlay. The child can read one complete phrase ahead
 * as its words light up. update returns the displayed line's id, or null between phrases. */
export function createCaptions(doc, root, { reduced = false } = {}) {
  const layer = doc.createElement('div');
  layer.className = 'ferdin-captions';
  const shade = doc.createElement('div');
  shade.className = 'ferdin-caption-wash';
  const phrase = doc.createElement('p');
  phrase.className = 'ferdin-caption-phrase';
  phrase.setAttribute('lang', 'is');
  phrase.hidden = true;
  layer.append(shade, phrase);
  root.append(layer);
  let shown = null, shape, words;

  function update(t, aspect) {
    shade.style.opacity = String(wash(t, aspect));
    const cue = cues.find(entry => t >= entry.from && t < entry.to);
    if (!cue) {
      if (shown) {
        phrase.hidden = true;
        phrase.replaceChildren();
        phrase.removeAttribute('data-line');
        shown = null;
        words = null;
      }
      return null;
    }
    if (shown !== cue || shape !== aspect) {
      shown = cue;
      shape = aspect;
      words = drawnWords(doc, phrase, cue, aspect, reduced);
      phrase.hidden = false;
    }
    const { line, from, to, attack, release } = cue;
    const rise = attack ? ease((t - from) / attack) : 1;
    const fall = release ? ease((to - t) / release) : 1;
    phrase.style.opacity = String(rise * fall);
    for (let i = 0; i < words.length; i++) {
      const dt = t - line.at[i];
      sing(words[i], dt, dt >= 0 && t < (line.at[i + 1] ?? line.end));
    }
    return line.id;
  }

  return { update, dispose: () => layer.remove() };
}

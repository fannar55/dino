import { defaultChapter } from '../save.js';
import { chapterDone, MAP_CHAPTERS, storyComplete } from './map-chapters.js';
import { chapterLabel, titleOf, titleVoice } from './story-titles.js';
import { ICONS } from './icons.js';
import { leafStage, travelLeaf } from './travel-leaf.js';
import { pressable } from './fx.js';
import { valleyThumbnail } from './valley-thumbnail.js';
import { videoUrl } from './video-assets.js';

const rows = [
  { chapter: 'formali', label: 'Formáli' },
  ...MAP_CHAPTERS,
  { chapter: 'hatid', label: 'Lokakafli' },
  { chapter: 'ferdin', label: 'Eftirmáli' },
];
// Only use a memory from later in a chapter after the child has finished it.
const memories = {
  kafli1: 'kambedla-3', kafli2: 'uggedla-3', kafli3: 'thorsedla-1',
  kafli4: 'flugedla-3', kafli5: 'sloedla-1', kafli6: 'sporin-2',
};
const posters = { formali: 'formali', hatid: 'veisla', ferdin: 'ferdin' };
const star = '<svg aria-hidden="true" viewBox="0 0 40 40"><path d="M20 3 25.5 13.7 37.5 15.6 29 24.3 30.8 36 20 30.7 9.2 36 11 24.3 2.5 15.6 14.5 13.7Z" stroke-linejoin="round"/></svg>';
const lock = '<svg aria-hidden="true" viewBox="0 0 40 40"><path d="M12 18v-5a8 8 0 0 1 16 0v5" fill="none" stroke="currentColor" stroke-width="4"/><rect x="7" y="16" width="26" height="19" rx="5" fill="currentColor"/><path d="M20 24v4" stroke="#fff4d8" stroke-linecap="round" stroke-width="4"/></svg>';

// The page mirrors the map's checkpoints. Looking up or hearing a name never
// awards a star, a video view or a story marker.
export function createContents(leaf, { save, audio, win, chapterId, onResume, onAsk, onReplay }) {
  const doc = leaf.el.ownerDocument;
  function make(tag, className, text = '') {
    const el = doc.createElement(tag);
    el.className = className;
    if (text) el.textContent = text;
    return el;
  }
  function control(className, label, action) {
    const button = make('button', className);
    button.setAttribute('type', 'button');
    button.setAttribute('aria-label', label);
    pressable(button, { audio, win, sound: null, onTap: action });
    return button;
  }

  const heading = make('h2', 'contents-heading', 'Efnisyfirlit');
  function entry(row, state, next, finished) {
    const id = row.chapter;
    const film = id === 'formali' || id === 'ferdin';
    const current = next === id;
    const done = finished || (row.number && chapterDone(id, save));
    const known = current || done || (id === 'formali' && (state.seen.includes('formali') || state.stars.length > 0 || chapterId === 'kafli1'));
    const label = row.label ?? chapterLabel(row.number);
    const outer = make('div', 'chapter-entry');
    outer.setAttribute('data-story', id);
    outer.setAttribute('data-status', current ? 'current' : !known ? 'locked' : done ? 'done' : 'heard');
    if (!known) {
      outer.setAttribute('aria-label', label + ' · Læst');
      const seal = make('span', 'chapter-seal');
      seal.innerHTML = lock;
      outer.append(seal, make('span', 'chapter-number', label), make('span', 'chapter-dots'));
      return outer;
    }

    const title = titleOf(id);
    const listen = () => audio?.narrate?.(titleVoice(id), { chapter: id });
    const resume = current && chapterId === id;
    const open = control('chapter-open', (resume ? 'Halda áfram' : 'Spila') + ' · ' + title, () => {
      audio?.stop?.();
      if (film) onReplay(id, title);
      else if (resume) onResume();
      else onAsk(row);
    });
    const picture = make('span', 'chapter-memory');
    const valley = current && id === 'kafli3' && valleyThumbnail(save.getValley?.(), state.stars.includes('k2_thorsedla'));
    if (valley) picture.innerHTML = valley;
    else if (film && !finished) picture.innerHTML = ICONS.contents;
    else {
      const image = make('img', 'chapter-scene');
      image.alt = '';
      image.draggable = false;
      const scene = id === 'kafli6' ? 'sporin-1' : row.place + '-1';
      image.src = row.place
        ? new URL('../../assets/ferdin/' + (done ? memories[id] : scene) + '.webp', import.meta.url).href
        : videoUrl(posters[id] + '-thumb.webp');
      picture.append(image);
    }
    const seal = make('span', 'chapter-pin');
    seal.innerHTML = row.number && done ? star : ICONS.play;
    picture.append(seal);
    const stage = finished && id === 'ferdin' ? leafStage(state, true) : current && leafStage(state);
    if (stage) picture.append(travelLeaf(doc, stage, 'leaf-bookmark'));
    const words = make('span', 'chapter-words');
    words.append(make('span', 'chapter-number', label + (current ? ' · Núna' : '')),
      make('span', 'chapter-name', title));
    open.append(picture, words);
    const speaker = control('chapter-hear', 'Hlusta á heitið · ' + title, listen);
    speaker.innerHTML = ICONS.speaker;
    outer.append(open, speaker);
    return outer;
  }

  function render(state) {
    const finished = storyComplete(state);
    const next = finished ? null : defaultChapter(save);
    const entries = rows.map(row => entry(row, state, next, finished));
    leaf.tiles[0].replaceChildren(heading, ...entries.slice(0, 4));
    leaf.tiles[1].replaceChildren(...entries.slice(4));
  }
  return { render };
}

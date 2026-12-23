// The first press of Byrja starts the prologue. A single decoded mix keeps
// the storyteller, the music and the cuts together even on a missed frame.
import { createFilm } from './formali-film.js';
import { CUE, LENGTH, TITLE, OPENING_NAME, captionAt } from './formali-score.js';
import { DOOR_CUE } from './byrjun-score.js';
import { openingClock } from './opening-audio.js';
export { openingSound, openingClock } from './opening-audio.js';

export function startOpening({ world, context, output, buffer, finish, doc = document,
  cover = null, doorSound = null, prologue = true, paused = false, replay = false }) {
  const film = prologue ? cover?.takeFilm() ?? createFilm(world, doc) : null;
  const lead = cover ? { buffer: doorSound, duration: DOOR_CUE.land } : null;
  const player = openingClock(context, output, buffer, undefined, lead);
  const offset = lead?.duration ?? 0;
  let book = cover;
  const layer = doc.createElement('div');
  layer.className = 'formali';
  const skip = doc.createElement('button');
  skip.type = 'button';
  skip.className = 'formali-sleppa';
  skip.textContent = 'Sleppa';
  skip.setAttribute('aria-label', 'Sleppa formála');
  const caption = doc.createElement('p');
  const introTitle = doc.createElement('span');
  introTitle.setAttribute('role','status');
  introTitle.className = 'formali-titill';
  caption.className = 'formali-texti';
  caption.hidden = true;
  if (!replay) layer.append(skip); // the book's player has its own close button here
  layer.append(caption, introTitle);
  doc.body.append(layer);
  let closed = false, held = paused;
  function close(seen, skippedEarly = false) {
    if (closed) return;
    closed = true;
    doc.removeEventListener('visibilitychange', sync);
    layer.remove();
    try {
      player.pause();
      book?.dispose();
      film?.dispose();
    } finally {
      finish(seen, skippedEarly);
    }
  }
  function sync() {
    if (closed) return;
    if (doc.hidden || held) player.pause();
    else player.resume();
  }
  function draw() {
    const elapsed = player.time;
    const time = elapsed - offset;
    skip.hidden = time < 0 || !film;
    if (book) {
      if (time < 0) return book.draw(elapsed);
      book.dispose();
      book = null;
    }
    if (!film) return close(false);
    if (time >= LENGTH) return close(true);
    film.draw(time);
    if (time >= CUE.land && !introTitle.textContent) {
      introTitle.textContent = TITLE.join(' · ');
      doc.title = TITLE.join(' — ');
    }
    const line = captionAt(time);
    if (caption.textContent !== line) {
      caption.className = line && time < OPENING_NAME.end ? 'formali-heiti' : 'formali-texti';
      caption.textContent = line;
      caption.hidden = !line;
    }
    if (time < OPENING_NAME.end) {
      const fade = Math.min((time - OPENING_NAME.start) / .55, (OPENING_NAME.end - time) / .75);
      caption.style.opacity = String(Math.max(0, Math.min(1, fade)));
    } else if (caption.style.opacity) caption.style.opacity = '';
  }
  skip.addEventListener('click', () => close(true, player.time - offset < CUE.land));
  doc.addEventListener('visibilitychange', sync);
  // The cover has already warmed the globe. This also primes a direct start.
  try {
    draw();
    sync();
  } catch (error) { close(false); throw error; }
  // What the cover had no time for, or had no part in, is asked for while the globe turns.
  film?.ready().catch(error => console.warn('[formáli]', error));
  return {
    draw,
    tick(paused) {
      try {
        if (held !== paused) { held = paused; sync(); }
        if (!paused && !doc.hidden) draw();
      } catch (error) {
        console.error('[formáli]', error);
        close(false);
      }
    },
  };
}

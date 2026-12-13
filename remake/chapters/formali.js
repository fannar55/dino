// The first press of Byrja starts the prologue. A single decoded mix keeps
// the storyteller, the music and the cuts together even on a missed frame.
import { createFilm } from './formali-film.js';
import { CUE, LENGTH, TITLE, captionAt } from './formali-score.js';
import { DOOR_CUE } from './byrjun-score.js';

const track = new URL('../assets/audio/formali/formali.mp3', import.meta.url);

export async function openingSound(context, url = track) {
  if (!context) return null;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 12000);
  try {
    const response = await fetch(url, { signal: abort.signal });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return await context.decodeAudioData(await response.arrayBuffer());
  } catch (error) {
    console.warn('[formáli] Hljóðið náðist ekki. Skjátextinn er áfram með.', error);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// The wall clock is used only when there is no playable sound. Restart a
// one-shot source at the exact sample held when the tab went into the background.
export function openingClock(context, output, buffer, wall = () => performance.now() / 1000, lead = null) {
  const audible = Boolean(context && (buffer || lead?.buffer) && context.state === 'running');
  const now = () => audible ? context.currentTime : wall();
  const sources = [];
  let elapsed = 0, start = null;
  function pause() {
    if (start === null) return;
    elapsed += Math.max(0, now() - start);
    start = null;
    for (const source of sources.splice(0)) {
      source.stop();
      source.disconnect();
    }
  }
  // Schedule both on the same timeline. The last resonance through the
  // door sustains under the first piano notes, even after a tab switch.
  function schedule(clip, at) {
    if (!clip || elapsed >= at + clip.duration) return;
    const source = context.createBufferSource();
    source.buffer = clip;
    source.connect(output ?? context.destination);
    source.start(start + Math.max(0, at - elapsed), Math.max(0, elapsed - at));
    sources.push(source);
  }
  function resume() {
    if (start !== null) return;
    start = now();
    if (audible) {
      schedule(lead?.buffer, 0);
      schedule(buffer, lead?.duration ?? 0);
    }
  }
  return {
    pause, resume,
    get time() { return elapsed + (start === null ? 0 : Math.max(0, now() - start)); },
  };
}

export function startOpening({ world, context, output, buffer, finish, doc = document,
  cover = null, doorSound = null, prologue = true, paused = false }) {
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
  layer.append(skip, caption, introTitle);
  doc.body.append(layer);
  let closed = false, held = paused;
  function close(seen) {
    if (closed) return;
    closed = true;
    doc.removeEventListener('visibilitychange', sync);
    layer.remove();
    try {
      player.pause();
      book?.dispose();
      film?.dispose();
    } finally {
      finish(seen);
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
      caption.textContent = line;
      caption.hidden = !line;
    }
  }
  skip.addEventListener('click', () => close(true));
  doc.addEventListener('visibilitychange', sync);
  // The cover has already warmed the globe. This also primes a direct start.
  try {
    draw();
    sync();
  } catch (error) { close(false); throw error; }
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

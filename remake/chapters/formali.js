// The first press of Byrja starts the prologue. A single decoded mix keeps
// the storyteller, the music and the cuts together even on a missed frame.
import { createFilm } from './formali-film.js';
import { CUE, LENGTH, TITLE, captionAt } from './formali-score.js';

const track = new URL('../assets/audio/formali/formali.mp3', import.meta.url);

export async function openingSound(context) {
  if (!context) return null;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 12000);
  try {
    const response = await fetch(track, { signal: abort.signal });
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
export function openingClock(context, output, buffer, wall = () => performance.now() / 1000) {
  const audible = Boolean(context && buffer && context.state === 'running');
  const now = () => audible ? context.currentTime : wall();
  let elapsed = 0, start = null, source = null;
  function pause() {
    if (start === null) return;
    elapsed += Math.max(0, now() - start);
    start = null;
    source?.stop();
    source?.disconnect();
    source = null;
  }
  function resume() {
    if (start !== null) return;
    start = now();
    if (audible && elapsed < buffer.duration) {
      source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(output ?? context.destination);
      source.start(start, elapsed);
    }
  }
  return {
    pause, resume,
    get time() { return elapsed + (start === null ? 0 : Math.max(0, now() - start)); },
  };
}

export function startOpening({ world, context, output, buffer, finish, doc = document }) {
  const film = createFilm(world, doc);
  const player = openingClock(context, output, buffer);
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
  let closed = false, held = false;
  function close(seen) {
    if (closed) return;
    closed = true;
    doc.removeEventListener('visibilitychange', sync);
    layer.remove();
    try {
      player.pause();
      film.dispose();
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
    const time = player.time;
    if (time >= LENGTH) return close(true);
    film.draw(time);
    if (time >= CUE.land && !introTitle.textContent) introTitle.textContent = TITLE.join(' · ');
    const line = captionAt(time);
    if (caption.textContent !== line) {
      caption.textContent = line;
      caption.hidden = !line;
    }
  }
  skip.addEventListener('click', () => close(true));
  doc.addEventListener('visibilitychange', sync);
  // Warm the globe before starting the audio clock.
  try { draw(); sync(); } catch (error) { close(false); throw error; }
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

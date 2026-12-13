import { createBookScene } from './byrjun.js';
import { createFilm } from './formali-film.js';
import { openingSound, startOpening } from './formali.js';
import { LOOP_SECONDS } from './byrjun-score.js';
import { TITLE } from './formali-score.js';

const tune = new URL('../assets/audio/formali/forsida.mp3', import.meta.url);
const chimes = new URL('../assets/audio/formali/dyr.mp3', import.meta.url);

// Begin the downloads alongside the chapter warm-up. Only the interactive
// start screen owns this music. A browser may require a deliberate tap.
export function prepareCover(context, prologue) {
  const door = openingSound(context, chimes);
  const film = prologue ? openingSound(context) : null;
  const melody = openingSound(context, tune);
  return {
    sound: Promise.all([door, film]),
    mount(options) {
      return mount({ ...options, context, prologue, melody });
    },
    start: startOpening,
  };
}

function mount({ world, context, output, prologue, melody, button, resume, doc = document }) {
  const stage = createBookScene(world, doc);
  let film;
  const door = doc.getElementById('byrjun-dyr');
  const note = doc.getElementById('byrjun-stef');
  let waiting = null, waitTimer = null;
  const events = new AbortController();
  const options = { signal: events.signal };
  const dom = world.renderer.domElement;
  let age = 0, lastSize = '', held = false, tapped = false, disposed = false;
  let sound = null, playing = null, wanted = true, position = 0;
  function hush(fade = .12) {
    if (!playing) return;
    const { source, gain, start } = playing;
    position = (position + context.currentTime - start) % LOOP_SECONDS;
    playing = null;
    const now = context.currentTime;
    const level = gain.gain.value;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(level, now);
    gain.gain.linearRampToValueAtTime(0, now + fade);
    source.stop(now + fade);
  }
  function sync() {
    if (disposed || tapped) return;
    const allowed = wanted && !held && !doc.hidden && context?.state === 'running';
    if (!allowed) hush();
    if (allowed && sound && !playing) {
      const source = context.createBufferSource();
      source.buffer = sound;
      source.loop = true;
      source.loopEnd = LOOP_SECONDS;
      const gain = context.createGain();
      const start = context.currentTime;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(.84, start + .58);
      source.connect(gain).connect(output ?? context.destination);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
      source.start(start, position);
      playing = { source, gain, start };
    }
    note.setAttribute('aria-pressed', String(Boolean(playing)));
    note.setAttribute('aria-label', playing ? 'Slökkva á tónlist forsíðunnar' : 'Spila tónlist forsíðunnar');
  }
  function clearWait() {
    clearTimeout(waitTimer);
    waitTimer = null;
    waiting?.remove();
    waiting = null;
  }
  function draw(elapsed) {
    if (disposed) return;
    if (elapsed !== undefined && waitTimer !== null) clearWait();
    const t = elapsed ?? 0;
    const target = stage.draw(age + t, t, prologue);
    const size = dom.width + '/' + dom.height;
    if (tapped || lastSize === size) return;
    lastSize = size;
    door.style.left = target.x * 100 + '%';
    door.style.top = target.y * 100 + '%';
    door.style.width = target.width * 100 + '%';
    door.style.height = target.height * 100 + '%';
  }
  function hide() {
    tapped = true;
    events.abort();
    door.hidden = note.hidden = true;
    note.setAttribute('aria-pressed', 'false');
    doc.body.classList.add('byrjun-fer');
    hush(.42);
    sound = null;
    // On a slow connection the story may still be downloading. Leave the
    // book animated and show the same gold star as during the first load.
    waitTimer = setTimeout(() => {
      waiting = doc.createElement('div');
      waiting.className = 'loading byrjun-bid';
      waiting.setAttribute('role', 'status');
      waiting.setAttribute('aria-label', 'Augnablik, bókin er að opnast');
      doc.body.append(waiting);
    }, 850);
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    if (!tapped) hide();
    clearWait();
    doc.body.classList.remove('byrjun', 'byrjun-fer');
    film?.dispose();
    stage.dispose();
  }
  try {
    // Warm the globe under the loading star, before the child can press
    // the door. Shader compilation must not interrupt the first harp note.
    if (prologue) {
      film = createFilm(world, doc, true);
      film.draw(0);
    }
    draw();
    doc.body.classList.add('byrjun');
    door.hidden = false;
    door.addEventListener('click', () => button.click(), options);
    if (resume) button.textContent = 'Halda áfram';
    button.setAttribute('aria-label', button.textContent + ' · ' + TITLE[0]);
    note.addEventListener('click', () => {
      wanted = !playing;
      if (wanted && context.state !== 'running') context.resume().then(sync).catch(() => {});
      sync();
    }, options);
    context?.addEventListener('statechange', sync, options);
    doc.addEventListener('visibilitychange', sync, options);
    melody.then(buffer => {
      if (!buffer || tapped) return;
      sound = buffer;
      note.hidden = false;
      sync();
    }).catch(error => console.warn('[forsíða]', error));
    return {
      draw, dispose,
      takeFilm() {
        const prepared = film;
        film = null;
        return prepared;
      },
      enter: hide,
      tick(dt, paused) {
        if (held !== paused) { held = paused; sync(); }
        if (!paused && !doc.hidden) age += Math.max(0, Math.min(.09, dt));
      },
    };
  } catch (error) {
    dispose();
    throw error;
  }
}

import { createBookScene } from './byrjun.js';
import { coverArt, openingArt, MODELS } from './formali-props.js';
import { coverSounds } from './byrjun-sound.js';
import { createFilm } from './formali-film.js';
import { openingSound, startOpening } from './formali.js';
import { LOOP_SECONDS } from './byrjun-score.js';
import { TITLE } from './formali-score.js';

const tune = new URL('../assets/audio/formali/forsida.mp3', import.meta.url);
const chimes = new URL('../assets/audio/formali/dyr.mp3', import.meta.url);

// Begin the downloads alongside the chapter warm-up. Only the interactive
// start screen owns this music. A browser may require a deliberate tap.
export async function prepareCover(context, prologue) {
  const door = openingSound(context, chimes);
  const film = prologue ? openingSound(context) : null;
  const melody = openingSound(context, tune);
  const art = await coverArt(prologue);
  return {
    sound: Promise.all([door, film]),
    mount(options) {
      return mount({ ...options, context, prologue, art, melody, doorSound: door });
    },
    start: startOpening,
  };
}

function mount({ world, context, output, prologue, art, melody, doorSound, button, resume, progress, offerReplay, doc = document }) {
  const stage = createBookScene(world, doc, art, progress, prologue);
  const responses = coverSounds(context, output, stage.chimes);
  const touches = new Map();
  let film, handedOff = false, replayButton, replaySound;
  const door = doc.getElementById('byrjun-dyr');
  let waiting = null, waitTimer = null;
  const events = new AbortController();
  const options = { signal: events.signal };
  const dom = world.renderer.domElement;
  let age = 0, lastSize = '', held = false, tapped = false, disposed = false;
  let sound = null, playing = null, position = 0;
  function hush(fade = .12) {
    responses.hush();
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
    const allowed = !held && !doc.hidden && context?.state === 'running';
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
  }
  function clearWait() {
    clearTimeout(waitTimer);
    waitTimer = null;
    waiting?.remove();
    waiting = null;
  }
  function placeTarget(el, target) {
    el.style.left = target.x * 100 + '%';
    el.style.top = target.y * 100 + '%';
    el.style.width = target.width * 100 + '%';
    el.style.height = target.height * 100 + '%';
  }
  function draw(elapsed) {
    if (disposed) return;
    if (elapsed !== undefined && waitTimer !== null) clearWait();
    const t = elapsed ?? 0;
    const target = stage.draw(age + t, t, prologue);
    const size = dom.width + '/' + dom.height;
    if (tapped || lastSize === size) return;
    lastSize = size;
    placeTarget(door, target);
    for (const zone of stage.targets()) {
      if (!touches.has(zone.id)) {
        const part = doc.createElement('button');
        part.className = 'byrjun-hlutur';
        part.type = 'button';
        part.dataset.part = zone.id;
        part.setAttribute('aria-label', zone.label);
        part.addEventListener('click', () => {
          if (tapped || held || doc.hidden || !stage.tap(zone.id, age)) return;
          responses.tap(zone.id);
        }, options);
        touches.set(zone.id, part);
        doc.body.append(part);
      }
      placeTarget(touches.get(zone.id), zone);
    }
  }
  function hide() {
    tapped = true;
    events.abort();
    for (const part of touches.values()) part.remove();
    touches.clear();
    replayButton?.remove();
    door.hidden = true;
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
    stage.dispose(handedOff);
  }
  try {
    // Warm the globe under the loading star, before the child can press
    // the door. Shader compilation must not interrupt the first harp note.
    if (prologue) {
      film = createFilm(world, doc, true, art);
      film.draw(0);
    }
    stage.ready(prologue);
    draw();
    doc.body.classList.add('byrjun');
    door.hidden = false;
    door.addEventListener('click', () => button.click(), options);
    if (resume) button.textContent = 'Halda áfram';
    button.setAttribute('aria-label', button.textContent + ' · ' + TITLE[0]);
    if (resume && offerReplay) {
      replayButton = doc.createElement('button');
      replayButton.type = 'button';
      replayButton.className = 'byrjun-aftur';
      replayButton.textContent = 'Horfa frá byrjun';
      replayButton.setAttribute('aria-label', 'Horfa frá byrjun · Formáli');
      replayButton.addEventListener('click', () => {
        if (held || tapped || doc.hidden || button.hidden) return;
        // A normal resume still downloads neither the film nor its props.
        // Reuse the warm garden and start through the same single tap gate.
        prologue = true;
        replaySound = Promise.all([doorSound, openingSound(context),
          openingArt(false, MODELS.filter(id => !art[id])).then(extra => {
            if (!disposed) film = createFilm(world, doc, true, { ...art, ...extra });
          }),
        ]);
        button.click();
      }, options);
      button.after(replayButton);
    }
    // Where the browser wants a touch first, main.js wakes the context (wakeOnTouch) and the theme begins here.
    context?.addEventListener('statechange', sync, options);
    doc.addEventListener('visibilitychange', sync, options);
    melody.then(buffer => {
      if (!buffer || tapped) return;
      sound = buffer;
      sync();
    }).catch(error => console.warn('[forsíða]', error));
    return {
      draw, dispose,
      get replaySound() { return replaySound; },
      /** The film behind the door until it begins, for main.js to make ready while the cover waits. */
      get film() { return film; },
      takeFilm() {
        const prepared = film;
        handedOff = Boolean(prepared);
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

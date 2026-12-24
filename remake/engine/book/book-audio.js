import { createVoice } from '../scene/voice.js';
import { createSfx } from '../audio/sfx.js';
import { DUCK_DB } from '../audio/music.js';
import { Handle, DONE } from '../handle.js';
import { bookSounds, BOOK_GAPS } from './book-sounds.js';
import { TITLE_MIX } from './story-titles.js';

// The book's sound (spec sections 3.3 and 3.5): the narrator, who reads a card's pages, and the book's small effects.
//
// Both are the book's own instances of the chapter's parts: a voice (engine/scene/voice.js) and the effects
// (engine/audio/sfx.js) with the book's sounds (book-sounds.js). Neither is in main.js's hold, so both sound while the game
// stands still behind the child's book; main.js mutes them wherever it mutes the game's sound (captures and review shots).
// The effects pass a gain of their own, which dips by DUCK_DB while the narrator speaks, as the music does under a line.
//
// A line the narrator has no recording for (not in lines.json yet: the recordings come with Task 12) is silent: its Handle is done
// at once, and it is said once in the console.

const DIP_SECONDS = 0.08; // how quickly the effects dip under the narrator and come back (a time constant)
const FOLEY = { open: 'bookOpen', turn: 'bookTurn', seal: 'bookSeal', glint: 'bookGlint', done: 'bookDone' };

/**
 * The book's narrator and effects on `context` (an AudioContext, or null for silent effects), heard through `output`, tuned to
 * `theme` (theme.json) and reading recordings from `lines` (lines.json). Returns
 *   narrate(lineId)  plays the line's recording; its Handle is done when the recording ends and cancelled by stop(), by the next
 *                    narrate, or by muting. A line with no recording gives DONE (and stops what was playing).
 *   stop()           ends the narration
 *   sfx(name, detail) plays a book or shared game sound; says whether it did (not muted, sound allowed, not too soon after the last)
 *   muted            silences both, and ends the narration
 */
export function createBookAudio({ context = null, output = null, theme = null, lines = {}, onSpeaking = null } = {}) {
  let muted = false;
  let line = null;
  const warned = new Set();

  const own = context ? context.createGain() : null; // the effects' own gain, which dips under the narrator
  if (own) {
    own.gain.value = 1;
    own.connect(output ?? context.destination);
  }
  const effects = createSfx({
    context, theme, output: own, sounds: bookSounds, recorded: Object.values(FOLEY),
    gaps: { ...BOOK_GAPS, bookOpen: .4, bookTurn: .32, bookSeal: .26, bookGlint: .35, bookDone: 2 },
  });

  function dip(on) {
    own?.gain.setTargetAtTime(on ? 10 ** (DUCK_DB / 20) : 1, context.currentTime, DIP_SECONDS);
  }

  /** The line is over: its recording ended (done), or it was stopped or replaced (cancelled). The caller sees to the voice. */
  function end(cancelled) {
    const over = line;
    if (!over) return;
    line = null;
    clearTimeout(over.timer);
    over.sound?.removeEventListener?.('playing', over.started);
    if (cancelled) over.handle.cancel();
    else over.handle.finish();
  }

  const voice = createVoice({
    onSpeaking: on => {
      dip(on);
      onSpeaking?.(on);
      if (!on) end(false); // the recording ended, or the browser would not play it: either way the line is done
    },
  });

  function stop({ fade = false } = {}) {
    const sound = line?.sound;
    end(true);
    if (!fade || !sound || sound.paused || !(sound.currentTime > 0) || !(sound.volume > 0)) {
      voice.stop();
      return;
    }
    // Let the departing page fall silent over the first 36 ms of its turn.
    // A faster tap on the new page replaces the old voice immediately.
    const volume = sound.volume;
    let steps = 3;
    function soften() {
      if (voice.done(sound)) return;
      if (!steps) return voice.stop(sound);
      sound.volume = volume * --steps / 3;
      setTimeout(soften, 12);
    }
    soften();
  }

  function wake() {
    if (!context || muted || context.state === 'running') return;
    try {
      context.resume()?.catch?.(() => {});
    } catch {
      // A browser that cannot resume here leaves the book's effects silent.
    }
  }

  function narrate(lineId, { chapter } = {}) {
    // The short chapter transitions already contain the narrator and the scene's
    // soundscape. The prologue and the return only have a standalone title line.
    const mix = /^kafli[1-6]$/.test(chapter) || chapter === 'hatid';
    const recording = lines?.[lineId];
    const src = mix
      ? new URL('../../assets/audio/formali/' + chapter + '.mp3' + TITLE_MIX, import.meta.url).href
      : recording?.src;
    if (!src) {
      if (!warned.has(lineId)) {
        warned.add(lineId);
        console.warn(`[book] no recording for ${lineId}`);
      }
      stop();
      return DONE;
    }
    end(true); // the line before gives way, and the voice replaces its sound below without a gap in the dip
    if (muted) return DONE;
    wake();
    const handle = new Handle(`book:${lineId}`, () => {
      if (line?.handle !== handle) return; // already over
      stop();
    });
    const current = { handle };
    line = current;
    const sound = voice.play(src);
    if (line !== current) return handle;
    current.sound = sound;
    // A stalled request can report neither an error nor a start. Release the
    // tap and the music duck in both that case and a stall during playback.
    function deadline(ms) {
      clearTimeout(current.timer);
      current.timer = setTimeout(() => {
        if (line === current) stop();
      }, ms);
      current.timer?.unref?.();
    }
    current.started = () => {
      if (line !== current) return;
      const expected = mix ? 3.48 : recording.duration;
      const seconds = Number.isFinite(expected) && expected > 0 ? expected : 30;
      deadline((seconds + 1.5) * 1000);
    };
    deadline(3000);
    sound?.addEventListener?.('playing', current.started, { once: true });
    if (voice.started(sound)) current.started();
    return handle;
  }

  return {
    narrate,
    preload: id => voice.preload([lines[id]?.src]),
    stop,
    sfx(name, detail) {
      wake();
      return effects.play(name, detail);
    },
    get muted() { return muted; },
    charm(name) {
      if (muted || !Object.hasOwn(FOLEY, name)) return false;
      wake();
      return effects.play(FOLEY[name], { rate: 1 });
    },
    get speaking() { return line !== null; },
    set muted(value) {
      muted = Boolean(value);
      if (muted) stop();
      voice.muted = muted;
      effects.muted = muted;
    },
  };
}

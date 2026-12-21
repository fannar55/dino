// Plays recorded lines. Browsers allow sound only after the player has touched the page (the start
// button does that); before it, lines still run silently with their captions.
//
// `onSpeaking(on)` is told when a line starts to sound and when it has ended, so the music can lower itself under it
// (main.js ducks the theme). A line that follows another keeps it on, and one the browser will not play never turns it on for long.
//
// Over the network a recording asked for at its cue starts late (a page on Cloudflare: a few tenths of a second to two seconds),
// so the scene keeps time with the sound itself: `started(sound)` says when it is heard and `done(sound)` when it is over
// (scene.js sayTask), and `preload(srcs)` fetches a chapter's recordings ahead, in the background, so a line starts the moment it
// is asked for (the owner's bug reports of 2026-10-25: mouths ahead of voices, lines cut short by the next).
//
// A line can come from one side: `play(src, { pan })` (-1 left to 1 right; chapter 4's flight film: her call in a call shot from
// her side as the camera sees her) sends its <audio> through `pan(element, value)`, the page's panner (main.js: output.js
// panElement), which returns its letting go, called when the line is over. Lines at normal gain in the centre play straight out.
const SILENT_WAV = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

// A browser may still have yesterday's take. Use the first eight SHA-256 digits
// of the replacement both on a cold play and when fetching a chapter ahead.
const revisions = {
  'k1_egill_leaf.mp3': 'dc4d4f02',
  'book_thorsedla_1.mp3': 'ef6fc540',
  'book_thorsedla_2.mp3': '9d1a21c7',
  'book_thorsedla_4.mp3': '729a949b',
  'book_thorsedla_5.mp3': '488507fa',
  'book_thorsedla_6.mp3': '7a51c894',
  'book_thorsedla_9.mp3': '6c6a22bf',
  'halsd_kambedla_neck.mp3': '9d5f0cdb',
  'k2_mosi_berries.mp3': 'afe2052a',
  'k2_mosi_canthear.mp3': 'f51eaebf',
  'k2_mosi_map_thorsedla.mp3': '5788ae04',
  'k2_mosi_next.mp3': '1d2258b2',
  'k2_mosi_tenprints.mp3': 'ba9f5bcd',
  'k2_mosi_there.mp3': '802f8f17',
  'k2_thorsedla_accept.mp3': '1532b428',
  'k2_uggedla_berries.mp3': '280a38cd',
  'k3_mosi_last.mp3': '4991b949',
  'k6_mosi_thorsedla.mp3': '404b5b4e',
};

function takeUrl(src) {
  if (typeof src !== 'string' || !src.endsWith('.mp3')) return src;
  const version = revisions[src.slice(src.lastIndexOf('/') + 1)];
  return version ? src + '?v=' + version : src;
}

export function createVoice({ onSpeaking, fetchFn = (...args) => fetch(...args), makeUrl = blob => URL.createObjectURL(blob), revokeUrl = url => URL.revokeObjectURL?.(url), pan = null } = {}) {
  let current = null; // active HTMLAudioElement
  let currentToken = null; // opaque token returned from play() (same as audio unless reusing sharedEl)
  let sharedEl = null; // single gesture-unlocked <audio> reused for non-panned lines on iOS Safari
  let sharedCleanup = null;
  let muted = false;
  let paused = false;
  let speaking = false;
  const states = new WeakMap(); // token -> { started, done, release }
  const ready = new Map(); // src -> an object URL of its bytes, fetched ahead
  const fetching = new Set();

  function detachShared() {
    sharedCleanup?.();
    sharedCleanup = null;
  }

  function speak(on) {
    if (on === speaking) return;
    speaking = on;
    onSpeaking?.(on);
  }

  /** A line's sound is over: its panner let go of (`pan`). */
  function over(state) {
    if (!state) return;
    state.done = true;
    const release = state.release;
    state.release = null;
    release?.();
  }

  /** The line is over, one way or another: it ended, it was stopped, or it could not be played. */
  function finish(token) {
    over(states.get(token));
    if (currentToken !== token) return;
    if (current === sharedEl) detachShared();
    current = null;
    currentToken = null;
    speak(false);
  }

  /** Stop a line: the one `play` returned, or whatever plays when called without one. */
  function stop(sound) {
    if (!current || (sound && sound !== currentToken)) return;
    const audio = current;
    const token = currentToken;
    if (audio === sharedEl) detachShared();
    audio.pause();
    current = null;
    currentToken = null;
    over(states.get(token));
    speak(false);
  }

  return {
    get muted() { return muted; },
    /** The recording playing now, { src, time }, or null: for the bug report. */
    get current() { return current ? { src: current.src, time: current.currentTime } : null; },
    set muted(value) {
      muted = Boolean(value);
      if (muted) stop();
    },
    /** Prime a single reusable <audio> element inside a user gesture so iOS Safari allows later lines to play. */
    unlock() {
      if (sharedEl || typeof Audio !== 'function') return;
      try {
        const el = new Audio();
        el.preload = 'auto';
        el.muted = true;
        el.src = SILENT_WAV;
        sharedEl = el;
        const p = el.play?.();
        if (p?.then) p.then(() => {
          if (current !== el) { el.pause?.(); el.muted = false; }
        }).catch(() => { el.muted = false; });
        else { el.pause?.(); el.muted = false; }
      } catch {
        sharedEl = null;
      }
    },
    /** Play a recording, from one side with `pan` (-1..1); returns a token for stop(), or null when muted. */
    play(src, { pan: side = 0, gain = 1 } = {}) {
      if (current) {
        // The newer line replaces it; the music stays down between them instead of swelling and ducking again.
        const older = current;
        const olderToken = currentToken;
        if (older === sharedEl) detachShared();
        older.pause();
        if (older !== sharedEl) older.src = '';
        over(states.get(olderToken));
        current = null;
        currentToken = null;
      }
      if (muted || !src) {
        speak(false);
        return null;
      }
      const url = ready.get(src) ?? takeUrl(src);
      const usePan = Boolean(pan && Number.isFinite(side) && (side !== 0 || gain !== 1));
      const reuse = Boolean(sharedEl && !usePan);
      const audio = reuse ? sharedEl : new Audio(url);
      if (reuse) {
        audio.muted = false;
        audio.src = url;
      } else {
        audio.preload = 'auto';
      }
      const token = reuse ? { audio, src: url } : audio;
      const state = { started: false, done: false, release: null };
      states.set(token, state);
      if (usePan) {
        try {
          state.release = pan(audio, side, gain) ?? null;
        } catch {
          // a panner that cannot take it: the line plays straight out
        }
      }
      const onPlaying = () => { state.started = true; };
      const onEnded = () => finish(token);
      const onError = () => finish(token);
      audio.addEventListener('playing', onPlaying, { once: true });
      audio.addEventListener('ended', onEnded);
      audio.addEventListener('error', onError);
      if (reuse) {
        sharedCleanup = () => {
          audio.removeEventListener('playing', onPlaying);
          audio.removeEventListener('ended', onEnded);
          audio.removeEventListener('error', onError);
        };
      }
      if (!paused) {
        audio.play().catch(error => {
          // A pause that comes before the play request is answered rejects it with AbortError: the line is only paused.
          if (error?.name !== 'AbortError') finish(token);
        });
      }
      current = audio;
      currentToken = token;
      speak(true);
      return token;
    },
    stop,
    /** Whether the sound `play` returned is heard yet (its first frames have played). */
    started: sound => states.get(sound)?.started ?? false,
    /** The position of this take only. A replacement can reuse the same audio element. */
    position: sound => currentToken === sound && current ? current.currentTime : null,
    /** Whether that sound is over: ended, stopped, replaced, or never playable. */
    done: sound => states.get(sound)?.done ?? true,
    /**
     * Fetches these recordings ahead, a few at a time, and plays them from memory afterwards. Nothing waits for it, and a
     * recording that cannot be fetched is simply asked for at its cue as before. Returns when all are tried.
     */
    async preload(srcs, { atOnce = 4 } = {}) {
      const queue = [...new Set(srcs)].filter(src => typeof src === 'string' && src && !ready.has(src) && !fetching.has(src));
      for (const src of queue) fetching.add(src);
      const worker = async () => {
        for (let src = queue.shift(); src !== undefined; src = queue.shift()) {
          try {
            const response = await fetchFn(takeUrl(src));
            if (response.ok) ready.set(src, makeUrl(await response.blob()));
          } catch {
            // left for its cue
          } finally {
            fetching.delete(src);
          }
        }
      };
      await Promise.all(Array.from({ length: Math.min(atOnce, queue.length) }, worker));
    },
    /** How many recordings are in memory (tests, the bug report). */
    get preloaded() { return ready.size; },
    /** Follow the game clock's pause; a line that has ended is not replayed. */
    setPaused(value) {
      paused = Boolean(value);
      const audio = current;
      const token = currentToken;
      if (!audio) return;
      if (audio.ended) {
        finish(token);
        return;
      }
      if (paused) audio.pause();
      else audio.play().catch(error => {
        if (error?.name !== 'AbortError') finish(token);
      });
    },
    dispose() {
      stop();
      detachShared();
      if (sharedEl) {
        try { sharedEl.pause?.(); sharedEl.src = ''; } catch {}
        sharedEl = null;
      }
      for (const url of ready.values()) {
        try { revokeUrl(url); } catch {}
      }
      ready.clear();
      fetching.clear();
    },
  };
}

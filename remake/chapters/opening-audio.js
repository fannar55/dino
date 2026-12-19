import { TITLE_MIX } from '../engine/book/story-titles.js';

const track = new URL('../assets/audio/formali/formali.mp3' + TITLE_MIX, import.meta.url);

export async function openingSound(context, url = track) {
  if (!context) return null;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 12000);
  try {
    const response = await fetch(url, { signal: abort.signal });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return await context.decodeAudioData(await response.arrayBuffer());
  } catch (error) {
    console.warn('[hljóð] Ekki tókst að spila ' + url.pathname.split('/').pop(), error);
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

// The page's one audio context, and the one chain every sound goes through on its way to the speakers.

// Some browsers leave resume() pending until a touch in the frame. Show a play button then.
export async function soundAwake(context, ms = 500) {
  if (!context || context.state === 'running') return true;
  try {
    await Promise.race([context.resume(), new Promise(resolve => setTimeout(resolve, ms))]);
  } catch { /* refused: it waits for a touch */ }
  return context.state === 'running';
}

/**
 * A new audio context, or null where the browser has none or will not make one: the game then goes on without sound.
 * A browser may keep it asleep until the player touches the page (wakeOnTouch, and after the start button music.start, wake it).
 */
export function createAudioContext() {
  const Context = globalThis.AudioContext || globalThis.webkitAudioContext; // webkit: Safari before 14.1
  if (!Context) return null;
  try {
    return new Context();
  } catch (error) {
    console.warn('No sound: the browser would not make an audio context.', error);
    return null;
  }
}

/**
 * A browser tab, and every iPad, keeps a page's sound asleep until the page is touched. This wakes it at the first touch, click or
 * key anywhere, from the moment the page runs: a child who taps the loading star gets the start screen with its music. Asked for
 * at both ends of a touch, as browsers differ in which of them counts. `may` says when the sound must stay asleep.
 */
export function wakeOnTouch(context, page = globalThis.window, may = () => true) {
  if (!context) return;
  const wake = () => {
    if (context.state === 'running' || context.state === 'closed' || !may()) return;
    context.resume()?.catch?.(() => { /* refused: the next touch asks again */ });
  };
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) page.addEventListener(type, wake, { capture: true, passive: true });
}

/**
 * What the music and the effects are both heard through: a little headroom, then a limiter, so the two together never clip
 * (the old game's settings, dist/audio.js). Returns the node to connect them to.
 */
/**
 * A line's <audio> heard from one side (engine/scene/voice.js `pan`): the element through a stereo panner straight to the speakers,
 * not through the output (a line sounds as loud as one played straight out, which the output's limiter does not touch). Returns
 * its letting go (once is enough; twice is fine), or null with no audio context. -1 is left, 1 right.
 */
export function panElement(context, element, pan, gain = 1) {
  if (!context?.createMediaElementSource || (pan && !context.createStereoPanner)) return null;
  // A mono call at centre must retain its original level before the boost.
  // An equal-power panner would first attenuate it by 3 dB on each channel.
  const panner = pan ? context.createStereoPanner() : null;
  const trim = Number.isFinite(gain) && gain !== 1 ? context.createGain() : null;
  const source = context.createMediaElementSource(element);
  if (panner) {
    panner.pan.value = Math.max(-1, Math.min(1, Number(pan) || 0));
    source.connect(panner);
  }
  if (trim) {
    trim.gain.value = gain;
    (panner ?? source).connect(trim);
  }
  (trim ?? panner ?? source).connect(context.destination);
  return () => {
    source.disconnect();
    panner?.disconnect();
    trim?.disconnect();
  };
}

export function createOutput(context) {
  const master = context.createGain();
  master.gain.value = 0.9;
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -5;
  limiter.knee.value = 12;
  limiter.ratio.value = 4;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.22;
  master.connect(limiter);
  limiter.connect(context.destination);
  return master;
}

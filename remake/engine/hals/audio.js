import { loopOf } from '../eitt/eitt-sounds.js';

// "Háls og hali — Fjalladalurinn" Audio Engine:
// - Uses Þórseðla's real C-major track (`assets/audio/hals/music.mp3`, NEVER eitt's music!)
// - Height-aware filter & lift across all 8 mountain tiers (cool valley floor -> bright sunlit summit)
// - Smooth -11.7 dB voice ducking + gentle waterfall/mountain breeze + woodland birds
// - Tactile foley & C-major pentatonic SFX for dice, hops, necks, tails, Glóblóm, Froskahopp,
//   Gullna eggið, Fiðrildaskjöldur, Shield Save, Star Shards (1/2/3), Fossils, and Summit Fireworks.

const DEFAULT_MUSIC = new URL('../../assets/audio/hals/music.mp3', import.meta.url).href;
const MUSIC_BASE_LEVEL = 0.27;
const DUCK_RATIO = 0.26;
const MAX_VOICES = 36;
const MUSIC_RATE = 16000;
const C_PENTATONIC = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99, 880.00, 1046.50];
const STEP_NOTES = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50];

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const finite = (n, fallback = 0) => (Number.isFinite(n) ? n : fallback);
const random = (lo, hi) => lo + Math.random() * (hi - lo);

function decodeAtOwnRate(context, bytes) {
  try {
    if (globalThis.OfflineAudioContext) return new globalThis.OfflineAudioContext(1, 1, MUSIC_RATE).decodeAudioData(bytes);
  } catch { /* fallback to active context */ }
  return context.decodeAudioData(bytes);
}

export function createDalurAudio({
  context: sharedContext = null,
  output: sharedOutput = null,
  musicUrl = DEFAULT_MUSIC,
  muted: initialMuted = false,
} = {}) {
  const ownsContext = !sharedContext;
  let context = sharedContext;
  let master, effects, nature, musicBus, musicFilter, compressor, reverb, wet;
  let musicBuffer = null, musicSpan = null, musicLoading = null, musicSource = null, musicFading = null;
  let unlocked = false, muted = Boolean(initialMuted), paused = false, disposed = false;
  let windIn = 0, birdIn = 2.6, stepSide = 0, gripSide = 0, rideState = null;
  let voiceSpeaking = false, sfxDuckUntil = 0, sfxDuckFactor = 1, currentTier = 0;
  const voices = new Map(), lastCue = new Map(), noiseBuffers = new Map(), foleyBuffers = new Map();
  const page = globalThis.document;
  const eligible = () => unlocked && !muted && !paused && !disposed && !page?.hidden;
  const audible = () => eligible() && context?.state === 'running';
  const safe = p => p?.catch?.(() => {});

  function targetMusicGain() {
    if (!eligible()) return 0;
    const u = clamp(currentTier / 9, 0, 1);
    const tierBoost = 0.92 + u * 0.24;
    const base = MUSIC_BASE_LEVEL * tierBoost;
    const duck = voiceSpeaking ? DUCK_RATIO : (context && context.currentTime < sfxDuckUntil ? sfxDuckFactor : 1);
    return base * duck;
  }

  function applyMusicState(fade = 0.18) {
    if (!context || !musicBus || !musicFilter) return;
    const now = context.currentTime;
    musicBus.gain.cancelScheduledValues(now);
    musicBus.gain.setTargetAtTime(targetMusicGain(), now, fade);
    const u = clamp(currentTier / 9, 0, 1);
    const cutoff = 5200 + u * 11600;
    const rate = 1.0 + u * 0.04;
    musicFilter.frequency.setTargetAtTime(cutoff, now, 0.38);
    if (musicSource) musicSource.playbackRate.setTargetAtTime(rate, now, 0.45);
  }

  function initialize() {
    if (master || disposed) return Boolean(context && master);
    if (!context) {
      const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AudioContext) return false;
      try { context = new AudioContext(); } catch { return false; }
    }
    try {
      master = context.createGain();
      master.gain.value = 0;
      const dest = sharedOutput ?? context.destination;
      if (ownsContext && context.createDynamicsCompressor) {
        compressor = context.createDynamicsCompressor();
        compressor.threshold.value = -13;
        compressor.knee.value = 18;
        compressor.ratio.value = 3.5;
        compressor.attack.value = 0.005;
        compressor.release.value = 0.21;
        master.connect(compressor).connect(dest);
      } else {
        master.connect(dest);
      }
      effects = context.createGain();
      effects.gain.value = 0.84;
      effects.connect(master);
      nature = context.createGain();
      nature.gain.value = 0.36;
      nature.connect(master);
      musicFilter = context.createBiquadFilter();
      musicFilter.type = 'lowpass';
      musicFilter.frequency.value = 5400;
      musicFilter.Q.value = 0.5;
      musicBus = context.createGain();
      musicBus.gain.value = 0;
      musicFilter.connect(musicBus).connect(master);

      if (context.createConvolver) {
        reverb = context.createConvolver();
        wet = context.createGain();
        wet.gain.value = 0.12;
        const impulse = context.createBuffer(2, Math.floor(context.sampleRate * 0.62), context.sampleRate);
        for (let ch = 0; ch < 2; ch++) {
          const data = impulse.getChannelData(ch);
          for (let i = 0; i < data.length; i++) {
            data[i] = i < context.sampleRate * 0.025 ? 0 : random(-1, 1) * Math.pow(1 - i / data.length, 3.4) * 0.35;
          }
        }
        reverb.buffer = impulse;
        effects.connect(reverb).connect(wet).connect(master);
      }
      return true;
    } catch {
      for (const node of [effects, nature, musicFilter, musicBus, reverb, wet, master, compressor]) {
        try { node?.disconnect(); } catch {}
      }
      master = effects = nature = musicBus = musicFilter = compressor = reverb = wet = null;
      if (ownsContext) { safe(context?.close()); context = null; }
      return false;
    }
  }

  function loadMusic() {
    if (!context || !musicUrl || disposed || !globalThis.fetch) return Promise.resolve(null);
    if (musicBuffer) return Promise.resolve(musicBuffer);
    musicLoading ??= fetch(musicUrl)
      .then(res => { if (!res.ok) throw new Error(`${musicUrl}: ${res.status}`); return res.arrayBuffer(); })
      .then(bytes => (disposed ? null : decodeAtOwnRate(context, bytes)))
      .then(decoded => {
        if (!decoded || disposed) return null;
        musicBuffer = decoded;
        musicSpan = loopOf(decoded);
        return decoded;
      })
      .catch(() => { musicLoading = null; return null; });
    return musicLoading;
  }

  function startMusicLoop() {
    if (!eligible() || !musicBuffer || !musicFilter || musicSource) return;
    if (musicFading) { try { musicFading.stop(); } catch {} musicFading = null; }
    const src = context.createBufferSource();
    src.buffer = musicBuffer;
    src.loop = true;
    src.loopStart = musicSpan.start;
    src.loopEnd = musicSpan.end;
    src.playbackRate.value = 1.0 + clamp(currentTier / 9, 0, 1) * 0.04;
    src.connect(musicFilter);
    src.start(context.currentTime + 0.04, musicSpan.start);
    musicSource = src;
    applyMusicState(0.35);
  }

  function stopMusicLoop(fadeOut = 0.45) {
    if (!musicSource) return;
    const node = musicSource;
    musicSource = null;
    musicFading = node;
    node.onended = () => { node.disconnect(); if (musicFading === node) musicFading = null; };
    try { node.stop(context.currentTime + fadeOut); } catch {}
  }

  function synchronize() {
    if (!context || !master || disposed) return;
    const now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    if (!eligible()) {
      if (rideState?.bed) {
        rideState.bed.gain.gain.cancelScheduledValues(now);
        rideState.bed.gain.gain.setValueAtTime(0, now);
        rideState.level = 0;
        rideState.controlAt = -Infinity;
      }
      master.gain.setValueAtTime(0, now);
      applyMusicState(0.06);
      stopMusicLoop(0.18);
      if (ownsContext) safe(context.suspend());
      return;
    }
    master.gain.setTargetAtTime(0.84, now, 0.065);
    if (context.state === 'suspended') safe(context.resume());
    loadMusic().then(() => { if (eligible()) startMusicLoop(); });
    applyMusicState(0.22);
  }

  function sfxDuck(factor, duration) {
    if (!context) return;
    const now = context.currentTime;
    sfxDuckFactor = now >= sfxDuckUntil ? factor : Math.min(sfxDuckFactor, factor);
    sfxDuckUntil = Math.max(sfxDuckUntil, now + duration);
    applyMusicState(0.06);
  }

  function releaseVoice(source, stop = false) {
    const voice = voices.get(source);
    if (!voice) return;
    voices.delete(source);
    source.onended = null;
    if (rideState?.bed?.source === source) rideState.bed = null;
    if (stop) { try { source.stop(); } catch {} }
    source.disconnect();
    for (const node of voice.nodes) node.disconnect();
  }

  function connectVoice(source, gain, { pan = 0, bus = effects, filter = null, category = 'action' } = {}) {
    while (voices.size >= MAX_VOICES) {
      const candidate = [...voices].find(([, v]) => v.category === 'nature')?.[0]
        || [...voices].find(([, v]) => v.category !== 'ride-bed')?.[0]
        || voices.keys().next().value;
      releaseVoice(candidate, true);
    }
    const nodes = [gain];
    if (filter) { source.connect(filter).connect(gain); nodes.push(filter); } else source.connect(gain);
    let panner;
    if (context.createStereoPanner) {
      panner = context.createStereoPanner();
      panner.pan.value = clamp(finite(pan), -0.72, 0.72);
      gain.connect(panner).connect(bus);
      nodes.push(panner);
    } else {
      gain.connect(bus);
    }
    voices.set(source, { nodes, category });
    source.onended = () => releaseVoice(source);
    return { source, gain, filter, panner };
  }

  function envelope(gain, at, duration, level, attack = 0.008) {
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), at + Math.min(attack, duration / 3));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  }

  function tone(frequency, { delay = 0, duration = 0.22, level = 0.1, end = frequency, type = 'sine', pan = 0, bus = effects, attack = 0.008, category = 'action' } = {}) {
    const at = context.currentTime + delay;
    const source = context.createOscillator();
    const gain = context.createGain();
    source.type = type;
    source.frequency.setValueAtTime(frequency, at);
    source.frequency.exponentialRampToValueAtTime(Math.max(20, end), at + duration);
    envelope(gain, at, duration, level, attack);
    connectVoice(source, gain, { pan, bus, category });
    source.start(at);
    source.stop(at + duration + 0.025);
  }

  function noiseBuffer(kind = 'leaf') {
    if (noiseBuffers.has(kind)) return noiseBuffers.get(kind);
    const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const data = buffer.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < data.length; i++) {
      const white = random(-1, 1);
      brown = (brown + 0.02 * white) / 1.02;
      data[i] = kind === 'air' ? brown * 3.5 : kind === 'grit' ? white * 0.66 : white * 0.37 + brown * 1.7;
    }
    noiseBuffers.set(kind, buffer);
    return buffer;
  }

  function foleyBuffer(name, variant = 0) {
    const key = `${name}:${variant}`;
    if (foleyBuffers.has(key)) return foleyBuffers.get(key);
    const continuous = name.startsWith('bed-');
    const duration = continuous ? 1.6 : name === 'land' ? 0.30 : name === 'grip' ? 0.26 : name === 'slide' ? 0.15 : 0.16;
    const rate = Math.min(24000, context.sampleRate);
    const count = Math.ceil(rate * duration);
    const buffer = context.createBuffer(1, count, rate);
    const data = buffer.getChannelData(0);
    let seed = 23891 + variant * 3571;
    for (const ch of name) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
    const noise = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 2147483648 - 1; };
    const pitch = 0.94 + variant * 0.055;
    let low = 0, mid = 0, peak = 0.0001;
    for (let i = 0; i < count; i++) {
      const t = i / rate, white = noise();
      low += 0.045 * (white - low);
      mid += 0.30 * (white - mid);
      const grit = white - mid, turn = Math.PI * 2 * t * pitch;
      let value;
      if (name === 'stone') {
        value = Math.sin(turn * (245 - t * 380)) * Math.exp(-t * 31) * 0.42
          + Math.sin(turn * 880) * Math.exp(-t * 75) * 0.15 + grit * Math.exp(-t * 40) * 0.43;
      } else if (name === 'soil') {
        value = Math.sin(turn * (96 - t * 75)) * Math.exp(-t * 24) * 0.34
          + low * Math.exp(-t * 16) * 2.1 + mid * Math.exp(-t * 14) * 0.7;
      } else if (name === 'grip') {
        const squeeze = Math.sin(Math.PI * Math.min(1, t / duration));
        value = Math.sin(turn * (126 - t * 90)) * Math.exp(-t * 31) * 0.38
          + Math.sin(turn * (190 + t * 210)) * squeeze * Math.exp(-t * 10) * 0.19
          + mid * Math.exp(-t * 14) * 0.85 + grit * squeeze * Math.exp(-t * 11) * 0.20;
      } else if (name === 'land') {
        value = Math.sin(turn * (104 - t * 100)) * Math.exp(-t * 17) * 0.58
          + low * Math.exp(-t * 13) * 2 + mid * Math.exp(-t * 21) * 0.8;
      } else if (name === 'slide') {
        value = mid * Math.exp(-t * 23) * 0.9 + grit * Math.exp(-t * 35) * 0.35
          + Math.sin(turn * (138 - t * 130)) * Math.exp(-t * 22) * 0.2;
      } else if (name === 'bed-tail') {
        const roll = 0.72 + 0.28 * Math.sin(Math.PI * 2 * t * 6.25);
        value = low * 1.9 + mid * 0.24 + grit * 0.035 + Math.sin(Math.PI * 2 * t * 60) * 0.10 * roll;
      } else {
        value = low * 0.8 + mid * 0.45 + grit * 0.12 * (0.65 + 0.35 * Math.sin(Math.PI * 2 * t * 5));
      }
      if (!continuous) value *= Math.min(1, t / 0.0018) * Math.min(1, (duration - t) / 0.025);
      data[i] = value;
      peak = Math.max(peak, Math.abs(value));
    }
    if (continuous) {
      const seam = Math.floor(rate * 0.025);
      for (let i = 0; i < seam; i++) {
        const u = i / (seam - 1), mix = u * u * (3 - 2 * u);
        data[count - seam + i] = data[count - seam + i] * (1 - mix) + data[0] * mix;
      }
    }
    for (let i = 0; i < count; i++) data[i] *= 0.82 / peak;
    foleyBuffers.set(key, buffer);
    return buffer;
  }

  function prepareFoley() {
    if (foleyBuffers.size) return;
    for (const name of ['stone', 'soil', 'grip', 'land']) {
      for (let v = 0; v < 3; v++) foleyBuffer(name, v);
    }
    for (const name of ['slide', 'bed-neck', 'bed-tail']) foleyBuffer(name);
  }

  function foley(name, { variant = 0, level = 0.4, rate = 1, pan = 0, category = 'action' } = {}) {
    const source = context.createBufferSource();
    const gain = context.createGain();
    const at = context.currentTime;
    source.buffer = foleyBuffer(name, variant);
    source.playbackRate.value = rate;
    gain.gain.value = level;
    connectVoice(source, gain, { pan, category });
    source.start(at);
    source.stop(at + source.buffer.duration / rate + 0.025);
    return source;
  }

  function texture({ delay = 0, duration = 0.12, level = 0.1, frequency = 950, end = frequency * 0.6, pan = 0, kind = 'leaf', attack = 0.006, q = 1.2, bus = effects, category = 'action' } = {}) {
    const at = context.currentTime + delay;
    const source = context.createBufferSource();
    const gain = context.createGain();
    const filter = context.createBiquadFilter();
    source.buffer = noiseBuffer(kind);
    source.loop = true;
    source.playbackRate.value = random(0.9, 1.1);
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(frequency, at);
    filter.frequency.linearRampToValueAtTime(end, at + duration);
    envelope(gain, at, duration, level, attack);
    connectVoice(source, gain, { pan, bus, filter, category });
    source.start(at, random(0, 0.8));
    source.stop(at + duration + 0.025);
  }

  function bell(frequency, delay = 0, level = 0.08, duration = 0.42, pan = 0) {
    tone(frequency, { delay, level, duration, pan });
    tone(frequency * 2.0, { delay, level: level * 0.15, duration: duration * 0.45, pan });
  }

  function marimba(frequency, delay = 0, level = 0.085, duration = 0.22, pan = 0) {
    tone(frequency, { delay, level, duration, type: 'triangle', attack: 0.003, pan });
    tone(frequency * 4, { delay, level: level * 0.14, duration: 0.045, type: 'sine', attack: 0.002, pan });
  }

  function animalCall({ pan = 0, level = 1, tail = false, delay = 0 } = {}) {
    const base = tail ? 98.0 : 130.81;
    tone(base, { delay, duration: 0.60, end: base * 1.24, level: 0.08 * level, type: 'triangle', pan, attack: 0.075 });
    tone(base * 2.0, { delay: delay + 0.035, duration: 0.48, end: base * 2.45, level: 0.028 * level, pan, attack: 0.09 });
    tone(base * 1.5, { delay: delay + 0.40, duration: 0.45, end: base, level: 0.065 * level, type: 'triangle', pan, attack: 0.06 });
    texture({ delay, duration: 0.72, frequency: tail ? 290 : 590, end: 310, level: 0.10 * level, kind: 'air', attack: 0.15, pan, q: 0.6 });
  }

  function cue(type, valueOrObject = 0) {
    if (!audible()) return false;
    const gap = {
      tap: 0.06, brush: .48, dice: 0.35, rollSix: 0.35, rollOne: 0.35, step: 0.055, stepNote: 0.08,
      neck: 0.45, tail: 0.45, land: 0.08, turn: 0.15, anticipation: 0.3,
      globlom: 0.4, froskur: 0.4, gullegg: 0.4, fidrildi: 0.4, shieldSave: 0.45,
      shard: 0.35, fossil: 0.45, cameraWhoosh: 0.25, poke: 0.18, firework: 0.12, win: 1.5,
    }[type];
    const now = context.currentTime;
    if (gap === undefined || now - (lastCue.get(type) ?? -Infinity) < gap) return false;
    lastCue.set(type, now);

    const options = valueOrObject && typeof valueOrObject === 'object' ? valueOrObject : { value: valueOrObject };
    const number = finite(options.value, finite(options.step));
    const pan = clamp(finite(options.pan), -0.7, 0.7);
    const strength = clamp(finite(options.intensity, 1), 0.25, 1.4);
    const level = v => v * strength;

    if (['win', 'fossil', 'shard', 'neck', 'tail', 'gullegg', 'fidrildi', 'shieldSave'].includes(type)) {
      sfxDuck(type === 'win' ? 0.42 : 0.60, type === 'win' ? 2.4 : 1.0);
    }

    if (type === 'brush') {
      texture({ duration: .34, frequency: 2850, end: 810, level: level(.103), kind: 'grit', attack: .064, pan: -.18 });
      texture({ duration: .21, delay: .23, frequency: 1650, end: 640, level: level(.066), kind: 'grit', pan: .21 });
      bell(659.25, .31, level(.063), .44, pan);
      bell(987.77, .44, level(.062), .65, pan);
    } else if (type === 'tap') {
      marimba(659.25, 0, level(0.07), 0.10, pan);
      texture({ duration: 0.03, level: level(0.05), frequency: 2400, kind: 'grit', pan });
    } else if (type === 'dice') {
      for (let i = 0; i < 7; i++) {
        const delay = i * 0.052 + i * i * 0.006;
        const side = pan + (i % 2 ? 0.1 : -0.1);
        texture({ delay, duration: 0.045, level: level(0.15 - i * 0.009), frequency: 1450 + (i % 3) * 340, pan: side, kind: 'grit' });
        marimba(C_PENTATONIC[i % 5], delay, level(0.065), 0.07, side);
      }
      bell(392, 0.62, level(0.045), 0.18, pan);
      bell(523.25, 0.72, level(0.052), 0.24, pan);
    } else if (type === 'rollSix') {
      [523.25, 659.25, 783.99, 1046.50].forEach((hz, i) => bell(hz, i * 0.055, level(0.078), 0.50, pan + (i - 1.5) * 0.08));
      texture({ duration: 0.42, level: level(0.055), frequency: 4200, end: 7600, kind: 'grit', attack: 0.08, pan });
    } else if (type === 'rollOne') {
      tone(392, { duration: 0.085, end: 261.63, level: level(0.08), type: 'triangle', attack: 0.003, pan });
      marimba(261.63, 0.06, level(0.055), 0.14, pan);
    } else if (type === 'step') {
      stepSide = (stepSide + 1) % 3;
      foley(number % 5 === 0 ? 'soil' : 'stone', { variant: stepSide, rate: random(0.96, 1.04), level: level(0.50), pan });
    } else if (type === 'stepNote') {
      const idx = clamp((Math.round(options.step ?? number) || 1) - 1, 0, STEP_NOTES.length - 1);
      marimba(STEP_NOTES[idx], 0, level(0.07), 0.21, pan);
    } else if (type === 'anticipation') {
      texture({ duration: 0.38, level: level(0.07), frequency: 480, end: 1320, attack: 0.12, kind: 'air', pan });
      tone(261.63, { duration: 0.34, end: 392.0, level: level(0.04), pan, attack: 0.08 });
    } else if (type === 'neck') {
      animalCall({ pan, level: 0.8 * strength });
      [261.63, 329.63, 392.00, 523.25, 659.25].forEach((hz, i) => bell(hz, 0.10 + i * 0.095, level(0.062), 0.48, pan));
      texture({ duration: 0.95, level: level(0.12), frequency: 700, end: 1900, kind: 'leaf', attack: 0.12, pan });
    } else if (type === 'tail') {
      animalCall({ pan, level: 0.85 * strength, tail: true });
      tone(659.25, { delay: 0.10, duration: 0.72, end: 196.0, level: level(0.078), pan });
      texture({ duration: 0.78, level: level(0.12), frequency: 880, end: 420, kind: 'air', attack: 0.15, pan });
    } else if (type === 'land') {
      endRide();
      foley('land', { variant: stepSide, rate: random(0.96, 1.03), level: level(0.64), pan });
      marimba(523.25, 0.07, level(0.052), 0.24, pan);
    } else if (type === 'globlom') {
      [523.25, 659.25, 783.99, 1046.50, 1318.51].forEach((hz, i) => bell(hz, i * 0.075, level(0.062), 0.50, pan + (i - 2) * 0.07));
      texture({ duration: 0.75, level: level(0.10), frequency: 900, end: 2800, attack: 0.10, kind: 'leaf', pan });
    } else if (type === 'froskur') {
      tone(165, { duration: 0.11, end: 495, level: level(0.11), type: 'triangle', attack: 0.004, pan });
      tone(495, { delay: 0.11, duration: 0.15, end: 295, level: level(0.095), type: 'triangle', attack: 0.004, pan });
      tone(295, { delay: 0.25, duration: 0.22, end: 587.33, level: level(0.085), type: 'triangle', attack: 0.004, pan });
      bell(783.99, 0.18, level(0.052), 0.34, pan);
    } else if (type === 'gullegg') {
      [523.25, 659.25, 783.99, 1046.50, 1318.51, 1567.98].forEach((hz, i) => bell(hz, i * 0.065, level(0.075), 0.60, pan + (i - 2.5) * 0.06));
      texture({ duration: 0.55, level: level(0.07), frequency: 3400, end: 7200, kind: 'grit', attack: 0.08, pan });
    } else if (type === 'fidrildi') {
      for (let i = 0; i < 5; i++) texture({ delay: i * 0.06, duration: 0.07, level: level(0.07), frequency: 1500 + i * 260, end: 900, pan });
      [587.33, 783.99, 880.00, 1174.66].forEach((hz, i) => bell(hz, i * 0.08, level(0.06), 0.50, pan));
    } else if (type === 'shieldSave') {
      [523.25, 783.99, 1046.50, 1318.51].forEach((hz, i) => bell(hz, i * 0.06, level(0.085), 0.65, pan));
      tone(392, { duration: 0.48, end: 783.99, level: level(0.06), type: 'triangle', attack: 0.04, pan });
    } else if (type === 'shard') {
      const count = clamp(Math.round(number) || 1, 1, 3);
      const base = count === 3 ? 659.25 : count === 2 ? 587.33 : 523.25;
      [1, 1.25, 1.5, 2].forEach((mult, i) => bell(base * mult, i * 0.07, level(0.078), 0.64, pan));
    } else if (type === 'fossil') {
      [523.25, 659.25, 783.99, 1046.50].forEach((hz, i) => bell(hz, i * 0.09, level(0.072), 0.70, pan + (i - 1.5) * 0.06));
      texture({ duration: 0.55, level: level(0.08), frequency: 3200, end: 6400, kind: 'grit', attack: 0.1, pan });
    } else if (type === 'turn') {
      marimba(392, 0, level(0.05), 0.16, pan);
      bell(523.25, 0.085, level(0.045), 0.22, pan);
    } else if (type === 'cameraWhoosh') {
      texture({ duration: 0.28, level: level(0.075), frequency: 520, end: 1180, kind: 'air', attack: 0.06, pan });
    } else if (type === 'poke') {
      const kind = options.kind || 'sauropod';
      if (kind === 'sauropod') { animalCall({ pan, level: 0.65 * strength }); bell(523.25, 0.06, level(0.035), 0.28, pan); }
      else if (kind === 'froskur') { tone(190, { duration: 0.12, end: 420, level: level(0.08), type: 'triangle', pan }); }
      else { [659.25, 783.99, 1046.50].forEach((hz, i) => bell(hz, i * 0.06, level(0.05), 0.4, pan)); }
    } else if (type === 'firework') {
      tone(580, { duration: 0.20, end: 1120, level: level(0.034), attack: 0.02, pan });
      texture({ delay: 0.20, duration: 0.34, level: level(0.14), frequency: 920, end: 240, kind: 'air', attack: 0.01, pan });
      [783.99, 1046.50, 1318.51].forEach((hz, i) => bell(hz, 0.21 + i * 0.055, level(0.052), 0.55, pan + (i - 1) * 0.12));
    } else if (type === 'win') {
      endRide();
      animalCall({ pan: -0.25, level: 0.65 * strength, delay: 0.40 });
      [523.25, 659.25, 783.99, 659.25, 783.99, 1046.50].forEach((hz, i) => bell(hz, i * 0.15, level(0.095), i === 5 ? 1.2 : 0.42, pan + (i - 2.5) * 0.05));
      [261.63, 329.63, 392.00, 523.25].forEach(hz => tone(hz, { delay: 0.82, duration: 1.3, level: level(0.04), type: 'triangle', attack: 0.06, pan }));
      texture({ delay: 0.70, duration: 0.75, level: level(0.11), frequency: 2000, end: 800, attack: 0.12, pan });
    }
    return true;
  }

  function startRideBed(type, pan) {
    const source = context.createBufferSource();
    const gain = context.createGain();
    const filter = context.createBiquadFilter();
    source.buffer = foleyBuffer(`bed-${type}`);
    source.loop = true;
    gain.gain.value = 0;
    filter.type = type === 'tail' ? 'lowpass' : 'bandpass';
    filter.Q.value = 0.7;
    filter.frequency.value = type === 'tail' ? 900 : 1200;
    const bed = connectVoice(source, gain, { pan, filter, category: 'ride-bed' });
    source.start(context.currentTime, random(0, 0.5));
    source.stop(context.currentTime + 9);
    rideState.bed = bed;
    rideState.controlAt = -Infinity;
  }

  function target(param, val, t, smoothing = 0.055) {
    param.cancelScheduledValues(t);
    param.setTargetAtTime(val, t, smoothing);
  }

  function ride(type, progress, options = {}) {
    if (!audible() || !['neck', 'tail'].includes(type) || !Number.isFinite(progress)) return false;
    const value = clamp(progress, 0, 1);
    const now = context.currentTime;
    const pan = clamp(finite(options?.pan), -0.7, 0.7);
    const intensity = clamp(finite(options?.intensity, 1), 0.25, 1.4);
    if (!rideState || rideState.type !== type || value < rideState.progress - 0.01) {
      endRide();
      rideState = { type, progress: -1, time: now, gripAt: -Infinity, controlAt: -Infinity, bucket: -1, bed: null, level: 0 };
    }
    const previous = rideState.progress;
    if (value <= previous + 0.00001) return false;
    const speed = previous < 0 ? 0.4 : clamp((value - previous) / Math.max(0.016, now - rideState.time), 0.08, 2);
    rideState.progress = value;
    rideState.time = now;
    sfxDuck(0.58, 0.4);
    if (!rideState.bed) startRideBed(type, pan);
    if (rideState.bed && now - rideState.controlAt >= 1 / 30) {
      rideState.controlAt = now;
      const bed = rideState.bed;
      const arc = 0.4 + Math.sin(Math.PI * value) * 0.6;
      rideState.level = intensity * (type === 'tail' ? (0.14 + speed * 0.16) * arc : 0.075 * (0.65 + speed * 0.2));
      target(bed.gain.gain, rideState.level, now);
      target(bed.filter.frequency, type === 'tail' ? 700 + speed * 1000 : 1150 + speed * 120, now, 0.075);
      target(bed.source.playbackRate, type === 'tail' ? 0.88 + speed * 0.15 : 0.96 + speed * 0.07, now, 0.09);
      if (bed.panner) target(bed.panner.pan, pan, now, 0.065);
    }
    const bucket = Math.floor(value * (type === 'neck' ? 7 : 5));
    if (bucket !== rideState.bucket && now - rideState.gripAt >= 0.08) {
      rideState.bucket = bucket;
      rideState.gripAt = now;
      if (type === 'neck') foley('grip', { variant: bucket % 3, level: 0.38 * intensity, rate: 0.97, pan, category: 'ride' });
      else foley('slide', { level: 0.20 * intensity, rate: random(0.95, 1.08), pan, category: 'ride' });
    }
    return true;
  }

  function endRide() {
    rideState = null;
    for (const [source, voice] of [...voices]) {
      if (voice.category === 'ride' || voice.category === 'ride-bed') releaseVoice(source, true);
    }
  }

  function cancelAction() {
    endRide();
    for (const [source, voice] of [...voices]) {
      if (voice.category === 'action') releaseVoice(source, true);
    }
    lastCue.clear();
    sfxDuckUntil = 0;
    sfxDuckFactor = 1;
    applyMusicState(0.25);
  }

  function update(dt) {
    if (!audible() || !Number.isFinite(dt) || dt <= 0) return;
    if (rideState?.bed && context.currentTime - rideState.time > 0.14) {
      if (rideState.level !== 0) {
        rideState.level = 0;
        target(rideState.bed.gain.gain, 0, context.currentTime, 0.035);
      }
      if (context.currentTime - rideState.time > 0.45) releaseVoice(rideState.bed.source, true);
    }
    if (context.currentTime >= sfxDuckUntil && sfxDuckFactor !== 1) {
      sfxDuckFactor = 1;
      applyMusicState(0.45);
    }
    const elapsed = Math.min(dt, 0.25);
    windIn -= elapsed;
    birdIn -= elapsed;
    if (windIn <= 0) {
      windIn = 5.4;
      // Soft mountain breeze + distant waterfall rush
      texture({ duration: 6.8, level: 0.068, frequency: random(340, 480), end: 640, pan: random(-0.35, 0.35), kind: 'air', attack: 2.2, q: 0.55, bus: nature, category: 'nature' });
    }
    if (birdIn <= 0) {
      birdIn = random(6.5, 11.5);
      const base = [1567.98, 1760.0, 2093.0][Math.floor(Math.random() * 3)];
      const pan = random(-0.55, 0.55);
      tone(base, { duration: 0.12, end: base * 1.25, level: 0.020, pan, bus: nature, category: 'nature' });
      tone(base * 1.12, { delay: 0.16, duration: 0.16, end: base, level: 0.016, pan, bus: nature, category: 'nature' });
    }
  }

  function setTier(tier = 0) {
    const next = clamp(Math.floor(Number(tier) || 0), 0, 9);
    if (next === currentTier) return;
    currentTier = next;
    applyMusicState(0.42);
  }

  function setSpeaking(on) {
    const next = Boolean(on);
    if (next === voiceSpeaking) return;
    voiceSpeaking = next;
    applyMusicState(next ? 0.08 : 0.35);
  }

  function mute(value) {
    const next = Boolean(value);
    if (next === muted || disposed) return;
    muted = next;
    if (muted) {
      cancelAction();
      stopMusicLoop(0.25);
      for (const source of [...voices.keys()]) releaseVoice(source, true);
      windIn = 0;
    }
    synchronize();
  }

  function setPaused(value) {
    const next = Boolean(value);
    if (next === paused || disposed) return;
    paused = next;
    synchronize();
  }

  async function unlock() {
    if (disposed || !initialize()) return false;
    unlocked = true;
    synchronize();
    if (!eligible()) return false;
    prepareFoley();
    try {
      if (context.state === 'suspended') await context.resume();
      if (!eligible()) { if (ownsContext) safe(context.suspend()); return false; }
      loadMusic().then(() => { if (eligible()) startMusicLoop(); });
      return context.state === 'running';
    } catch {
      return false;
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    page?.removeEventListener?.('visibilitychange', synchronize);
    stopMusicLoop(0.05);
    for (const source of [...voices.keys()]) releaseVoice(source, true);
    for (const node of [effects, nature, musicFilter, musicBus, reverb, wet, master, compressor]) node?.disconnect();
    if (ownsContext) safe(context?.close());
    noiseBuffers.clear();
    foleyBuffers.clear();
    lastCue.clear();
    rideState = null;
  }

  page?.addEventListener?.('visibilitychange', synchronize);
  return {
    unlock, mute, setPaused, setTier, setSpeaking, cue, ride, endRide, cancelAction, update, dispose,
    get muted() { return muted; },
    get tier() { return currentTier; },
  };
}

export { DEFAULT_MUSIC, C_PENTATONIC, STEP_NOTES };

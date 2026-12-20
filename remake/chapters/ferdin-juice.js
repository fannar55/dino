// Ferðin til baka's visual & musical "juice" (pure in the song's second, zero new shaders, zero layout thrash):
//   - shootingStarsAt(seconds, { reduced })   timed shooting stars & bursts in each friend's hue across the night sky (engine/night-sky.js shoot)
//   - auroraColoursAt(seconds, { reduced })   three aurora curtain hues gliding smoothly through the six friends' colours in "Allir saman"
//   - stopColourAt(seconds)                   blended warm sRGB [r, g, b] + hex hue for the stop at `seconds`
//   - mothRideAt(seconds, { reduced })        expressive song-timed butterfly orbit (calm in Mosi's bridge, lively in choruses, rising in outro)
//   - cameraJuiceAt(seconds, { reduced })     gentle dreamy camera roll, subtle musical breath & micro-rumble (zero at t=0, zero under reduced)
//   - createRideParticles(world, { reduced }) single createLightPoints layer (already warmed in warmRide) for 3D downward-streaming stardust,
//                                             tractor-beam motes, and the hero butterfly's fairy trail
//   - createRideChimes({ context, output, reduced }) subtle D-major pentatonic WebAudio shimmer chimes (moon tip, 7th star bloom, touch twinkle)
//   - createTouchMagic(doc, root, { reduced, colourAt, onChime }) harmless night-sky star-glitter bursts when a child taps anywhere during the ride
import * as THREE from 'three';
import { TITLE_NOTES } from '../engine/audio/title-notes.js';
import { FRIEND_LIGHTS } from '../engine/book/medallions.js';
import { BARS, barAt, secondsAtBar, pulseAt, FRAMHALD, TONES } from './ferdin-score.js';
import { SONG } from './ferdin-song.js';
import { ORDER, STOPS, VIEW, MOSI, stopOf, stopAt } from './ferdin-stops.js';
import { SEVENTH } from './hatid-seventh.js';
import { FRIENDS } from '../engine/scene/journal-data.js';
import { createLightPoints } from '../engine/show/lights.js';
import { seededRandom } from '../engine/random.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = x => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const mix = (a, b, k) => a + (b - a) * k;
const TAU = Math.PI * 2;

const FRIEND_HEX = Object.fromEntries(FRIENDS.map(f => [f.key, f.colour]));
export const STOP_COLOURS = Object.freeze({
  upphaf: SEVENTH.colour,
  ...FRIEND_HEX,
  sporin: '#ffd978',
  mosi: MOSI.colour,
  allir: '#ffe699',
  endir: '#fff3c4',
});

const toRgb = hex => {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
};
const STOP_RGB = Object.fromEntries(Object.entries(STOP_COLOURS).map(([k, v]) => [k, toRgb(v)]));
const WARM_WHITE = [1, 0.97, 0.88];
const GOLD_RGB = [1, 0.91, 0.62];

/** Smoothly blended stop hue at `seconds`: { hex, rgb: [r, g, b] }. Pure in `seconds`. */
export function stopColourAt(seconds) {
  const { stop, index } = stopAt(seconds);
  const curr = STOP_RGB[stop.id] ?? GOLD_RGB;
  const blendSec = 1.6;
  let rgb = curr;
  if (index > 0 && seconds - stop.from < blendSec) {
    const prev = STOP_RGB[STOPS[index - 1].id] ?? GOLD_RGB;
    const k = smooth((seconds - stop.from) / blendSec);
    rgb = [mix(prev[0], curr[0], k), mix(prev[1], curr[1], k), mix(prev[2], curr[2], k)];
  }
  const c = new THREE.Color(rgb[0], rgb[1], rgb[2]);
  return { rgb, hex: `#${c.getHexString()}` };
}

// ---------------------------------------------------------------------------------------------
// Timed shooting stars for engine/night-sky.js `night.shoot(list)` (0 extra draw calls!).
// Each event: { at, fly, burst, from: [az, el], to: [az, el], colour, spread?, size?, calm? }
const SHOOT_EVENTS = (() => {
  const out = [];
  const az = VIEW.azimuth;
  const el = VIEW.elevation;
  const add = (at, from, to, colour, { fly = 1.05, burst = 1.15, spread = 4.6, size = 0.92, calm = false } = {}) => {
    out.push({ at, fly, burst, from, to, colour, spread, size, calm });
  };

  // Intro: gentle golden meteor arcing above the moon right after it tips its hat
  add(BARS[3] + 0.35, [az - 36, el + 26], [az - 6, el + 16], '#ffe8a3', { fly: 1.25, burst: 1.1, spread: 4.0, size: 0.9, calm: true });

  // Each of the 6 friend stops: welcoming meteor on arrival + farewell sparkle meteor mid-stop
  ORDER.forEach((friend, i) => {
    const stop = stopOf(friend);
    const colour = FRIEND_HEX[friend] ?? '#ffe8a3';
    const side = i % 2 === 0 ? -1 : 1; // opposite side of the constellation so it frames the sky cleanly
    add(stop.from + 0.35, [az + side * 42, el + 34], [az + side * 18, el + 20], colour, { fly: 0.95, burst: 1.05, spread: 4.8, size: 0.95, calm: true });
    const mid = (stop.from + stop.to) * 0.52;
    add(mid, [az - side * 40, el + 28], [az - side * 20, el + 15], colour, { fly: 0.9, burst: 0.95, spread: 4.2, size: 0.85 });
  });

  // Tracks (sporin): one warm amber meteor drifting high over the big footprint memories
  const sporin = stopOf('sporin');
  add(sporin.from + 2.2, [az - 38, el + 36], [az + 14, el + 26], '#ffd978', { fly: 1.35, burst: 1.0, spread: 4.0, size: 0.85 });

  // Mosi (bridge): two serene emerald-gold meteors (seen only if high enough; kept quiet while camera looks down)
  const mosi = stopOf('mosi');
  add(mosi.from + 1.1, [az + 34, el + 30], [az + 8, el + 18], MOSI.colour, { fly: 1.3, burst: 1.1, spread: 4.0, size: 0.85 });

  // Allir (Chorus 3): rhythmic colourful meteors every 2 bars, building to a 6-colour sky burst during the held "skóginn"!
  const allir = stopOf('allir');
  const allirStartBar = barAt(allir.from);
  for (let k = 0; k < 6; k++) {
    const friend = ORDER[k];
    const side = k % 2 === 0 ? -1 : 1;
    const at = secondsAtBar(allirStartBar + 1 + k * 1.5);
    if (at + 1.5 < SONG.held.from) {
      add(at, [az + side * 44, el + 38 - (k % 3) * 6], [az + side * 14, el + 24 - (k % 3) * 5], FRIEND_HEX[friend], {
        fly: 0.85, burst: 1.1, spread: 5.2, size: 1.0, calm: k % 2 === 0,
      });
    }
  }
  // Held "skóginn" climax (SONG.held.from..SONG.held.to): staggered 6-colour firework-like shooting stars arching across the top!
  const heldSpan = Math.max(2.5, SONG.held.to - SONG.held.from);
  ORDER.forEach((friend, k) => {
    const side = k % 2 === 0 ? -1 : 1;
    const lane = Math.floor(k / 2); // 0, 1, 2
    const at = SONG.held.from + 0.12 + k * (heldSpan * 0.105);
    add(
      at,
      [az + side * (42 - lane * 6), el + 42 - lane * 4],
      [az + side * (16 - lane * 3), el + 26 + lane * 4],
      FRIEND_HEX[friend],
      { fly: 0.78, burst: 1.45, spread: 6.4, size: 1.15, calm: k < 3 },
    );
  });

  // Outro (endir): two golden-lime meteors curving up toward the growing 7th star before the white-gold bloom
  const endir = stopOf('endir');
  add(endir.from + 1.2, [az - 34, el + 18], [az - 6, el + 34], '#ffe9a8', { fly: 1.15, burst: 1.2, spread: 4.8, size: 0.95, calm: true });
  add(endir.from + 3.0, [az + 34, el + 18], [az + 6, el + 34], SEVENTH.colour, { fly: 1.15, burst: 1.2, spread: 4.8, size: 0.95 });

  return out;
})();

/** Active shooting stars at `seconds` for `night.shoot(list)`. Pure in `seconds`. */
export function shootingStarsAt(seconds, { reduced = false } = {}) {
  const active = [];
  for (const ev of SHOOT_EVENTS) {
    if (reduced && !ev.calm) continue;
    const age = seconds - ev.at;
    if (age < 0 || age >= ev.fly + ev.burst) continue;
    if (age < ev.fly) {
      active.push({ from: ev.from, to: ev.to, u: smooth(age / ev.fly), burst: 0, colour: ev.colour, spread: ev.spread, size: ev.size });
    } else {
      active.push({ from: ev.from, to: ev.to, u: 1, burst: (age - ev.fly) / ev.burst, colour: ev.colour, spread: ev.spread, size: ev.size });
    }
  }
  return active;
}

// ---------------------------------------------------------------------------------------------
// Aurora curtain palette cycling gently through all 6 friends' bright colours during "Allir saman".
const AURORA_STAGES = [
  ['#5effa0', '#4fd8ff', '#b07cff'], // classic luminous green, sky, violet
  FRIEND_LIGHTS.slice(0, 3),
  FRIEND_LIGHTS.slice(3),
  ['#c8ff5e', '#ffe680', '#70e4ff'], // held "skóginn" radiant gold-emerald-sky!
];
const _cA = new THREE.Color(), _cB = new THREE.Color();
const lerpHex = (a, b, k) => `#${_cA.set(a).lerp(_cB.set(b), k).getHexString()}`;

export function auroraColoursAt(seconds, { reduced = false } = {}) {
  if (reduced) return AURORA_STAGES[3];
  const allir = stopOf('allir');
  const heldK = smooth((seconds - (SONG.held.from - 1.5)) / 1.5) * (1 - smooth((seconds - SONG.held.to) / 1.8));
  const phase = clamp((seconds - allir.from) / Math.max(1, SONG.held.from - allir.from), 0, 1) * 2;
  const idx = Math.min(1, Math.floor(phase));
  const frac = smooth(phase - idx);
  const base = [0, 1, 2].map(i => lerpHex(AURORA_STAGES[idx][i], AURORA_STAGES[idx + 1][i], frac));
  if (heldK <= 0) return base;
  // Two waves of colour follow the lights going back to the drawings, resolving to gold.
  const u = (seconds - SONG.held.from) / (SONG.held.to - SONG.held.from);
  return base.map((colour, i) => {
    const friends = lerpHex(AURORA_STAGES[1][i], AURORA_STAGES[2][i], smooth((u - .15) / .48));
    return lerpHex(colour, lerpHex(friends, AURORA_STAGES[3][i], smooth((u - .62) / .38)), heldK);
  });
}

// ---------------------------------------------------------------------------------------------
// Expressive song-timed moth flight around Egill (stays cleanly < 1.8m from egill.root in outro).
export function mothRideAt(seconds, { reduced = false } = {}) {
  const { stop } = stopAt(seconds);
  const t = Math.max(0, seconds);
  let loop = 0.85, up = 0.55, amp = 0.25, speed = 0.35, flapHz = 4.5;
  if (stop.id === 'flugedla' || stop.id === 'kambedla' || stop.id === 'allir') {
    loop = 1.08; up = 0.68; amp = 0.32; speed = 0.48; flapHz = 5.4;
  } else if (stop.id === 'mosi') {
    loop = 0.58; up = 0.82; amp = 0.12; speed = 0.22; flapHz = 3.4;
  } else if (stop.id === 'endir') {
    const k = smooth((t - stop.from) / Math.max(1, FRAMHALD.at - stop.from));
    loop = mix(0.88, 0.42, k);
    up = mix(0.62, 1.38, k);
    amp = mix(0.22, 0.10, k);
    speed = mix(0.42, 0.55, k);
    flapHz = 5.0;
  }
  if (reduced) { amp = 0; speed = 0.16; flapHz = 2.4; }
  // Continuous monotonic angle from song time (uses smooth base speed so there is never a snap on stop boundaries)
  const angle = TAU * 0.38 * t + (reduced ? 0 : 0.35 * Math.sin(t * 0.55));
  return { time: t, angle, loop, up, amp, speed, flapHz };
}

// ---------------------------------------------------------------------------------------------
// Gentle dreamy camera roll & micro-rumble (zero at t=0, zero under reduced, zero on Mosi/outro framing).
const RUMBLES = [
  // Grameðla's roar (peaks ~18–20 s)
  { from: secondsAtBar(barAt(stopOf('gramedla').from) + 1.8), dur: 1.5, amp: 0.032 },
  // "risaeðlum" heavy landing in choruses + "titrar"
  ...SONG.lyrics.flatMap(line => line.words.flatMap((w, i) => {
    const clean = w.toLowerCase().replace(/[^a-záéíóúýþæöð]/g, '');
    if (clean === 'risaeðlum') return [{ from: line.at[i] + 0.18, dur: 0.55, amp: 0.026 }];
    if (clean === 'titrar') return [{ from: line.at[i], dur: 0.85, amp: 0.028 }];
    return [];
  })),
];

/** Pure dreamy camera roll (radians) & gentle micro-rumble offset [dx, dy, dz] (metres). */
export function cameraJuiceAt(seconds, { reduced = false } = {}) {
  if (reduced || !(seconds > 0)) return { roll: 0, rumble: [0, 0, 0] };
  const { stop } = stopAt(seconds);
  const introIn = smooth(seconds / 3.5);
  const mosi = stopOf('mosi');
  const mosiMute = smooth((mosi.from - seconds) / 2.3) + smooth((seconds - mosi.to) / 2.3);
  const endMute = stop.id === 'endir' ? 1 - smooth((seconds - stop.from) / 3) : 1;
  // Smooth dreamy ±1.15° roll rocking gently over 2 bars (zero at t=0, muted cleanly in Mosi & Outro)
  const rollDeg = 1.15 * Math.sin(TAU * (barAt(seconds) / 4)) * introIn * mosiMute * endMute;
  let rx = 0, ry = 0;
  for (const r of RUMBLES) {
    const age = seconds - r.from;
    if (age < 0 || age >= r.dur) continue;
    const env = (1 - age / r.dur) ** 2 * smooth(age / 0.05);
    rx += Math.sin(age * 41) * r.amp * env;
    ry += Math.cos(age * 53 + 1.1) * r.amp * 0.85 * env;
  }
  return { roll: THREE.MathUtils.degToRad(rollDeg), rumble: [rx, ry, 0] };
}

// ---------------------------------------------------------------------------------------------
// 3D Rising Stardust + Tractor-Beam Motes + Butterfly Fairy Trail (1 createLightPoints draw call!).
const DUST_COUNT = 84;
const BEAM_COUNT = 12;
const TRAIL_COUNT = 16;
const TOTAL_POINTS = DUST_COUNT + BEAM_COUNT + TRAIL_COUNT * 3;

export function createRideParticles(world, { reduced = false } = {}) {
  if (!world?.scene) return { update() {}, dispose() {} };
  const points = createLightPoints(world, { capacity: TOTAL_POINTS, name: 'Ferðin stardust' });
  const rand = seededRandom('ferdin-stardust-v1');
  const dust = Array.from({ length: DUST_COUNT }, (_, i) => ({
    angle: rand() * TAU,
    radius: (i % 3 === 0 ? 1.2 : i % 3 === 1 ? 4.1 : 8) + rand() * 2.7,
    y0: rand() * 26,
    parallax: [1.32, .76, .35][i % 3] + rand() * .12,
    size: .064 + rand() * .11,
    phase: rand() * TAU,
    tintMix: 0.25 + rand() * 0.55,
  }));
  const beamMotes = Array.from({ length: BEAM_COUNT }, (_, i) => ({
    angle: (i / BEAM_COUNT) * TAU + rand() * 0.4,
    radius: 0.45 + rand() * 0.95,
    y0: rand() * 5.5,
    speed: 0.55 + rand() * 0.5,
    size: 0.07 + rand() * 0.09,
    phase: rand() * TAU,
  }));

  function update(seconds, { place, egillPos, height, endingLight = 0, mothOrigin = egillPos, perch = 0 }) {
    points.begin();
    const fadeOut = 1 - smooth(endingLight / 0.85);
    if (fadeOut <= 0.004 || !place) { points.end(); return; }

    // Dim foreground stardust softly during Mosi's look-down so the top below reads crystal clear
    const mosi = stopOf('mosi');
    const mosiDim = 1 - .75 * smooth((seconds - mosi.from + 1.8) / 1.8) * smooth((mosi.to + 1.8 - seconds) / 1.8);
    const { rgb } = stopColourAt(seconds);
    const beat = reduced ? 0 : pulseAt(seconds) * 0.25;
    const span = 26;

    // 1. 3D Parallax Stardust streaming downward past Egill as he climbs!
    const dustCount = reduced ? Math.floor(DUST_COUNT * 0.4) : DUST_COUNT;
    for (let i = 0; i < dustCount; i++) {
      const d = dust[i];
      const wrapped = (((d.y0 - height * d.parallax) % span) + span) % span; // 0..26 around Egill
      const relY = wrapped - span * 0.5;
      const edgeFade = smooth(1 - Math.abs(relY) / (span * 0.5));
      const drift = reduced ? 0 : 0.18 * Math.sin(seconds * 0.45 + d.phase);
      const a = d.angle + drift;
      const x = place.x + Math.cos(a) * d.radius;
      const y = place.y + relY;
      const z = place.z + Math.sin(a) * d.radius;
      const twinkle = reduced ? 0.8 : 0.65 + 0.35 * Math.sin(seconds * 2.1 + d.phase);
      const r = mix(WARM_WHITE[0], rgb[0], d.tintMix);
      const g = mix(WARM_WHITE[1], rgb[1], d.tintMix);
      const b = mix(WARM_WHITE[2], rgb[2], d.tintMix);
      const alpha = fadeOut * mosiDim * edgeFade * twinkle * (0.62 + beat);
      if (alpha > 0.01) points.add(x, y, z, d.size * (1 + beat * 0.4), r, g, b, alpha, 0);
    }

    // 2. Tractor-beam light motes gently lifting around Egill
    const center = egillPos ?? place;
    const seventhRgb = STOP_RGB.upphaf;
    for (let i = 0; i < BEAM_COUNT; i++) {
      const m = beamMotes[i];
      const u = ((m.y0 + seconds * m.speed) % 5.5) / 5.5;
      const relY = -1.6 + u * 5.5;
      const env = Math.sin(Math.PI * u);
      const a = m.angle + (reduced ? 0 : seconds * 0.35);
      const r = mix(seventhRgb[0], rgb[0], 0.3);
      const g = mix(seventhRgb[1], rgb[1], 0.3);
      const b = mix(seventhRgb[2], rgb[2], 0.3);
      const alpha = fadeOut * env * 0.68;
      if (alpha > 0.01) points.add(center.x + Math.cos(a) * m.radius, center.y + relY, center.z + Math.sin(a) * m.radius, m.size, r, g, b, alpha, 0);
    }

    // 3. Hero Butterfly Fairy Trail (purely reconstructed from mothRideAt at past timestamps!)
    if (!reduced && egillPos) {
      for (let k = 1; k <= TRAIL_COUNT; k++) {
        const pt = seconds - k * 0.075;
        if (pt < 0) continue;
        const m = mothRideAt(pt, { reduced: false });
        const fade = (1 - k / (TRAIL_COUNT + 1)) ** 1.65;
        const tx = mothOrigin.x + Math.cos(m.angle) * m.loop;
        const ty = mothOrigin.y + m.up + m.amp * Math.sin(m.time * 1.9) - k * 0.018;
        const tz = mothOrigin.z + Math.sin(m.angle) * m.loop;
        const r = mix(GOLD_RGB[0], rgb[0], 0.25);
        const g = mix(GOLD_RGB[1], rgb[1], 0.25);
        const b = mix(GOLD_RGB[2], rgb[2], 0.25);
        const trail = fadeOut * fade * (1 - perch) ** 3 * (1 - smooth((seconds - 200.1) / .64));
        points.add(tx, ty, tz, 0.095 * (0.45 + 0.55 * fade), r, g, b, trail * .78, 0);
        const spread = .081 + .027 * Math.sin(pt * 23) + .008 * k;
        for (const sign of [-1, 1]) {
          points.add(tx + sign * spread * Math.cos(m.angle), ty + .039 * Math.sin(k * 3.9 + sign * seconds * 7),
            tz + sign * spread * Math.sin(m.angle), .032 + .024 * fade, 1, .77, .23, trail * .76, .15);
        }
      }
    }

    points.end();
  }

  return {
    update,
    dispose() { points.dispose(); },
  };
}

// ---------------------------------------------------------------------------------------------
// Subtle D-major pentatonic WebAudio shimmer chimes (never touches s.sfx / soundLog!).
// Plays ONLY during non-vocal moments (moon tip in intro, 7th star bloom in outro) + delicate touch twinkle.
const D_MAJOR_PENTA = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66, 1318.51, 1479.98]; // D5..F#6

export function createRideChimes({ context = null, output = null, reduced = false } = {}) {
  let bus = null;
  let disposed = false;
  let lastTapAt = -Infinity;

  function ensureBus() {
    if (disposed || !context || context.state === 'closed') return null;
    if (!bus && typeof context.createGain === 'function') {
      try {
        bus = context.createGain();
        bus.gain.value = 0.085;
        bus.connect(output ?? context.destination);
      } catch {
        bus = null;
      }
    }
    return bus;
  }

  function note(freq, { delay = 0, dur = 0.55, level = 0.42, type = 'sine' } = {}) {
    const dest = ensureBus();
    if (!dest || context.state !== 'running') return;
    try {
      const now = context.currentTime + delay;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), now + 0.016);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain).connect(dest);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    } catch { /* audio context may be mocked or suspended */ }
  }

  return {
    heartbeat() {
      if (reduced) return;
      note(98, { dur: .31, level: .32 });
      note(82.41, { delay: .16, dur: .24, level: .23 });
      note(196, { dur: .21, level: .095 });
    },
    door() {
      // The glass pitches of the two bells in the prologue. A single quiet
      // latch here leaves the full recorded pair for the end of the credits.
      const hz = SONG.seventh.notes[0];
      note(146.83, { dur: .19, level: .14, type: 'triangle' });
      note(hz, { delay: .04, dur: 1.27, level: .24 });
      note(hz * 2.003, { delay: .05, dur: .54, level: .067 });
    },
    memory(freq) {
      note(freq, { dur: .88, level: .16 });
      note(freq * 2, { dur: .44, level: .045 });
    },
    /** Feather-soft 3-note twinkle when the moon tips its hat during the quiet intro (0:04). */
    moonTip() {
      note(880.0, { delay: 0, dur: 0.42, level: 0.32 });      // A5
      note(987.77, { delay: 0.14, dur: 0.46, level: 0.36 });  // B5
      note(1174.66, { delay: 0.28, dur: 0.72, level: 0.42 }); // D6
    },
    /** Ethereal D-major crystalline shimmer rising as the 7th star blooms into "Framhald…". */
    starBloom() {
      note(587.33, { dur: 1.94, level: reduced ? .13 : .2 });
      for (const { hz, at } of TITLE_NOTES) {
        note(hz, { delay: .19 + at, dur: 1.35, level: reduced ? .105 : .184 });
      }
      if (!reduced) note(1174.66, { delay: .91, dur: 1.45, level: .133 });
    },
    /** Delicate single D-major pentatonic droplet when a child taps the night sky (throttled to windchime pace). */
    touch(xNorm = 0.5) {
      const now = globalThis.performance?.now?.() ?? Date.now();
      if (now - lastTapAt < 120) return;
      lastTapAt = now;
      const idx = clamp(Math.floor(xNorm * D_MAJOR_PENTA.length), 0, D_MAJOR_PENTA.length - 1);
      const hz = D_MAJOR_PENTA[idx];
      note(hz, { delay: 0, dur: 0.48, level: 0.30, type: 'sine' });
      note(hz * 2, { delay: 0.03, dur: 0.28, level: 0.10, type: 'sine' });
    },
    dispose() {
      disposed = true;
      try { bus?.disconnect(); } catch {}
      bus = null;
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Item 6: Harmless Magic Star-Glitter Touch (purely cosmetic DOM sparkles on pointerdown).
// Never registers pointer targets, never alters rideFrame / rideLog / save / camera / timing!
const SPARK_ANGLES = [0, 52, 108, 160, 215, 268, 316];
const MAX_BURSTS = 6;

export function createTouchMagic(doc, root, { reduced = false, colourAt = () => '#ffe699', onChime = null } = {}) {
  if (!doc || !root || typeof doc.addEventListener !== 'function') return { dispose() {} };
  const layer = doc.createElement('div');
  layer.className = 'ferdin-snerting';
  layer.setAttribute('aria-hidden', 'true');
  root.append(layer);

  const timers = new Set();
  const active = [];
  let disposed = false;

  function spawn(x, y) {
    if (disposed) return;
    while (active.length >= MAX_BURSTS) {
      const oldest = active.shift();
      oldest?.remove?.();
    }
    const burst = doc.createElement('span');
    burst.className = reduced ? 'ferdin-neisti kyrr' : 'ferdin-neisti';
    const hue = colourAt() || '#ffe699';
    burst.style.left = `${Math.round(x)}px`;
    burst.style.top = `${Math.round(y)}px`;
    burst.style.setProperty?.('--litur', hue);

    const ring = doc.createElement('i');
    ring.className = 'ferdin-neisti-hringur';
    burst.append(ring);

    if (!reduced) {
      SPARK_ANGLES.forEach((deg, idx) => {
        const star = doc.createElement('i');
        star.className = 'ferdin-neisti-stjarna';
        const rad = (deg * Math.PI) / 180;
        const dist = 28 + (idx % 3) * 14;
        star.style.setProperty?.('--dx', `${Math.round(Math.cos(rad) * dist)}px`);
        star.style.setProperty?.('--dy', `${Math.round(Math.sin(rad) * dist)}px`);
        star.style.setProperty?.('--delay', `${idx * 22}ms`);
        burst.append(star);
      });
    }

    layer.append(burst);
    active.push(burst);
    const id = setTimeout(() => {
      timers.delete(id);
      const k = active.indexOf(burst);
      if (k >= 0) active.splice(k, 1);
      burst.remove?.();
    }, 950);
    timers.add(id);
  }

  function onPointerDown(e) {
    if (disposed || !e) return;
    const x = Number(e.clientX), y = Number(e.clientY);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    // Ignore taps on buttons or dialogs (e.g. if the book or end card is open over the ride)
    if (e.target?.closest?.('button, a, #book:not([hidden]), #villa:not([hidden])')) return;
    spawn(x, y);
    const w = globalThis.innerWidth || 1280;
    onChime?.(clamp(x / w, 0, 1));
  }

  doc.addEventListener('pointerdown', onPointerDown, { passive: true });

  return {
    layer,
    spawn,
    dispose() {
      disposed = true;
      doc.removeEventListener?.('pointerdown', onPointerDown);
      for (const id of timers) clearTimeout(id);
      timers.clear();
      active.length = 0;
      layer.remove?.();
    },
  };
}

export { SHOOT_EVENTS, D_MAJOR_PENTA };

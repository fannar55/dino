// Ferðin til baka's bows (spec §3, 1, 4 and 5; Task 6): at each friend's stop her constellation comes alive and she bows with her own
// move, and Egill turns to her and waves. The owner chose "Bara línurnar" (2026-12-08): her model is never seen in the ride, so every
// bow is read in her drawing of light. Her model stays on its stand on the top, out of sight far below, and does the move there (her
// own clips and the festival's moves, timed by the song's second); her drawing follows her bones (constellations.follow live), and
// what a bow has that is not her bones (a roar, a horn's notes, a fish, her plates) is light in the drawing itself: its own lines
// brightening (constellations.shine points) and loose points of light like its stars (shine glints). Everything is a pure function
// of the song's second; no friend makes a sound.
//
//   bowOf(friend, u, out)    her bow u (0 to 1 through BOWS[friend].bars): { pose (a hatid-dance.js pose), clips [{ name, time,
//                            weight }], light (what of her shines, 0 to 1 each), roar, notes, fish, rows, lap, sky }
//   HAND                     which hand Egill waves to each friend with: the side of the view her drawing lies on
//   egillAt(seconds)         { friend, turn (0 to 1: turned to her), wave { name, time, weight } }
//   createBows(c, hand, { viewAt, aspect })  { shift(friend, seconds, place), update(seconds, places), heading(seconds), state(), dispose() }
//
// Task 7: Mosi's stop, the tracks and all six together.
//   mosiAt(seconds)          { up (0 to 1: his "Hendur upp!"), n (dance beats into it), look (0 to 1: his head up at Egill), spot
//                            (0 to 1: the fireflies' light on him) }: Mosi stays on his gather stand on the top and does the festival's
//                            "Hendur upp!" (moveOf 'mosi' 'up': his head and horn up on the dance beat) with the festival's look up
//                            (LOOK_UP.mosi) from his stop's second bar; he has no wave of his own (idle and walk are his only clips)
//   downAt(seconds)          0 to 1: Egill looks down (at his own feet from the tracks' second photograph to their last bar; at Mosi
//                            through Mosi's stop)
//   danceAt(friend, seconds) { rise (degrees), turn (degrees) }: with all six, each drawing hops on every second beat and twists
//                            each bar about its own middle, from the last stop's second bar to the held note (still through it); lines only
import * as THREE from 'three';
import { barAt, secondsAtBar } from './ferdin-score.js';
import { SONG } from './ferdin-song.js';
import { ORDER, BOWS, PARTS, VIEW, stopOf, stopAt, stopState, fromView } from './ferdin-stops.js';
import { rigOf, lay, moveOf, grooveOf, LOOK_UP } from './hatid-dance.js';
import { soloPose, lapAt, trickOf } from './hatid-band.js';
import { SONG as PARTY } from './hatid-song.js';
import { HEAD, partyStands } from './hatid-route.js';
import { NOD } from './kafli6-gramedla.js';
import { BLOW } from './kafli5-sloedla.js';
import { FIGURES } from '../engine/constellation-figures.js';
import { createRings } from '../engine/show/rings.js';
import { createLightPoints } from '../engine/show/lights.js';
import { PHOTOS, riseAt } from './ferdin-photos.js';

const BEAT = 60 / SONG.bpm;
const rad = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = x => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const fract = x => x - Math.floor(x);
/** 1 between `a` and `b` (seconds), in over `rise` and out over `fall`. */
const between = (t, a, b, rise, fall) => smooth((t - a) / rise) * (1 - smooth((t - (b - fall)) / fall));
const bump = v => (v > 0 && v < 1 ? Math.sin(Math.PI * v) ** 2 : 0);

/** The second of `bar` bars from a friend's stop's bar line. */
const atBar = (friend, bar) => secondsAtBar(barAt(stopOf(friend).from) + bar);
/** Her bow's bar at u, and its second. */
function whenOf(friend, u) {
  const [from, to] = BOWS[friend].bars;
  const bar = from + clamp(u, 0, 1) * (to - from);
  return { bar, t: atBar(friend, bar) };
}
/** A pose with nothing in it (hatid-dance.js's shape). */
const blank = (out = {}) => grooveOf('egill', 0, out, 0);
/** Turns and feet of `b` times k into `a` (poses). */
function addScaled(a, b, k) {
  for (const [bone, t] of Object.entries(b.turns)) {
    const to = (a.turns[bone] ??= [0, 0, 0]);
    to[0] += t[0] * k; to[1] += t[1] * k; to[2] += t[2] * k;
  }
  a.feet.L += b.feet.L * k;
  a.feet.R += b.feet.R * k;
  a.dip += b.dip * k;
  a.lift += b.lift * k;
  return a;
}
const turnOf = (out, bone, pitch, k = 1) => { const t = (out.turns[bone] ??= [0, 0, 0]); t[0] += pitch * k; };

// ---------------------------------------------------------------------------------------------
// Each bow's numbers. Grameðla: her roar clip at its own pace from bar 1 (her jaws open 1.0 to 2.2 s into it), then chapter 6's nod
// twice (NOD: her lean and her head tipped down, NOD.seconds each, NOD.gap apart); her roar's light: her head's lines brighten while
// her jaws are open and an arc of light goes out from them every `wave` s. Slóeðla: her call clip from bar 1.25 at its own pace, her
// head up BLOW.raise as she blows (chapter 5's); a note of light rises from her crest's tip on every beat. Flugeðla: lapAt's twelve
// solo beats laid over six bars (her stop's bars 4 to 10), her fly clip while she is in the air. Þórseðla: her lowerHead clip from
// half a bar into her stop to its end (her head on the ground) by 88.0 s, held, then her liftUp from "lyftir haus" (SONG.liftHead) a
// little quicker than its own pace, back to her idle over her bow's last bar. Uggeðla: the festival's "Hendur upp!" (moveOf 'up': her
// arms up, her sail waving) for two bars, her sail's lines lit in a wave along it, then her solo's catch (the band's soloPose: her
// head, neck and jaws, and its fish, the last leaping one and the one she snaps out of the air; a fish is a light, its leap brought
// FISH_NEAR of the way in to her so it is seen beside her drawing, not 58 m off). Kambeðla: her tail up (moveOf 'up') while her
// plates light from her head back, a row a beat from bar 2, all held lit.
const ROAR = { at: 1, open: [0.85, 2.3], wave: 0.55, life: 0.8, reach: 7 }; // (wave: an arc each 0.55 s, under two a second)
const NODS = { at: 3.25 };
const CALL = { at: 1.25, seconds: 5 };
const LAP_BARS = [4, 10];
const THOR = { down: 0.5, low: 88.0, lift: SONG.liftHead, pace: 1.9, rest: 1 }; // pace: her liftUp at 6 s (her head above its idle height) by 91.88, as "lyftir haus" ends
const UGG = { up: [1, 3], catch: [3, 5], from: 4.4, to: 12 };
const FISH_NEAR = 0.2;
const FISH_DOWN = 0.8;
const KAMB = { rows: 8, at: 2, up: [1.75, 4.75] };
const CLIP = { roar: 3.6, lowerHead: 4.5, liftUp: 8, fly: 1.4, call: 5 };
/** Flugeðla's hover (fix round 1): her fly clip's time rocked mid ± half (s): 0.6 to 1.04, her wings from below her traced frame's
 * (1.015) down through their lowest (0.8) and back. ALIAS: a second action on one of her own clips (the mixer has one per clip). */
const HOVER = { mid: 0.82, half: 0.22 };
const ALIAS = { flyHover: 'fly' };
const SOLO_UGG = PARTY.song.solos.find(s => s.who === 'uggedla');
const STAND_UGG = partyStands().uggedla;
const GROUND = 1.2; // the top's flat, as hatid-band.js's trickOf has it with no ground given

/** A band fish's place (world, the festival's party) in Uggeðla's own root's frame, as she stood for her solo. */
function inHerFrame([x, y, z]) {
  const { at, heading } = STAND_UGG;
  const c = Math.cos(heading * rad), s = Math.sin(heading * rad);
  const dx = x - at[0], dz = z - at[1];
  return [c * dx + s * dz, y - GROUND, -s * dx + c * dz];
}
const SNAP_LOCAL = [HEAD.uggedla[0] + 0.5, HEAD.uggedla[1] + 0.85, 0];

/**
 * Her bow at u (0 to 1 through BOWS[friend].bars). Pure: the same u gives the same pose, clips and lights.
 */
export function bowOf(friend, u, out = {}) {
  const { t } = whenOf(friend, u);
  const pose = blank(out.pose ?? {});
  const clips = [];
  const r = { pose, clips, light: {}, roar: null, notes: [], fish: [], rows: null, lap: null, sky: null };
  switch (friend) {
    case 'gramedla': {
      const t0 = atBar(friend, ROAR.at);
      const into = t - t0;
      clips.push({ name: 'roar', time: clamp(into, 0, CLIP.roar), weight: between(t, t0, t0 + CLIP.roar, 0.3, 0.45) });
      const open = between(into, ROAR.open[0], ROAR.open[1], 0.2, 0.3);
      r.light.head = open;
      // arcs of light out of her jaws: each `wave` s while they are open, living `life` s
      const waves = [];
      for (let k = 0; ROAR.open[0] + k * ROAR.wave < ROAR.open[1]; k++) {
        const age = into - (ROAR.open[0] + k * ROAR.wave);
        if (age >= 0 && age < ROAR.life) waves.push({ age: age / ROAR.life });
      }
      r.roar = { open, waves };
      // two nods: her lean forward and her head tipped down (NOD), NOD.gap apart
      const n0 = atBar(friend, NODS.at);
      const nod = bump((t - n0) / NOD.seconds) + bump((t - n0 - NOD.gap) / NOD.seconds);
      turnOf(pose, 'Neck', -NOD.theta / rad, nod);
      turnOf(pose, 'Head', NOD.pitch / rad, nod);
      break;
    }
    case 'sloedla': {
      const t0 = atBar(friend, CALL.at);
      const w = between(t, t0, t0 + CALL.seconds, BLOW.in, BLOW.out);
      clips.push({ name: 'call', time: clamp(t - t0, 0, CLIP.call), weight: w });
      turnOf(pose, 'Head', BLOW.raise, w);
      const beat = (t - t0) / BEAT;
      r.light.crest = w * (0.55 + 0.45 * Math.exp(-2 * fract(Math.max(0, beat) / 2))); // on every second beat (never two flashes a second)
      // a note on every second beat from her first full one to the last before her horn comes down, rising 1.6 s
      for (let k = 1; 2 * k * BEAT < CALL.seconds - BLOW.out; k++) {
        const age = (t - (t0 + 2 * k * BEAT)) / 1.6;
        if (age >= 0 && age < 1) r.notes.push({ k, age });
      }
      break;
    }
    case 'flugedla': {
      const bar = barAt(t) - barAt(stopOf(friend).from);
      const b = clamp((bar - LAP_BARS[0]) / (LAP_BARS[1] - LAP_BARS[0]), 0, 1) * 12;
      const l = lapAt(b);
      r.lap = { g: l.g, k: l.k, air: l.air, lift: l.lift };
      r.sky = { turn: -360 * l.g };
      // only ever flying (the owner, fix round 1: "nota bara flogið og sleppa þessu"): her fly clip whole through her stop, never her
      // idle under it. Her drawing was traced from a frame of this clip seen from above (FIGURES.flugedla.view tilt 45), so her
      // standing pose (wings folded) knotted it into crossing lines before and after her lap; as she comes alive and becomes stars
      // again her drawing blends between two flying shapes (the traced frame and her wings now), which never knots. Off her lap she
      // hovers: her fly clip rocked about its downstroke (HOVER: her wings never higher than in her traced frame, so her raised wing
      // keeps off her name), under her full beat as she flies round Egill (lapAt's k)
      clips.push({ name: 'fly', time: fract(t / CLIP.fly) * CLIP.fly, weight: l.k });
      clips.push({ name: 'flyHover', time: HOVER.mid + HOVER.half * Math.sin((2 * Math.PI * t) / CLIP.fly), weight: 1 - l.k });
      break;
    }
    case 'thorsedla': {
      const t0 = atBar(friend, THOR.down);
      const down = CLIP.lowerHead / (THOR.low - t0); // her lowerHead a little quicker than its own pace
      const end = atBar(friend, BOWS.thorsedla.bars[1]);
      if (t < THOR.lift) clips.push({ name: 'lowerHead', time: clamp((t - t0) * down, 0, CLIP.lowerHead), weight: smooth((t - t0) / 0.5) });
      else clips.push({ name: 'liftUp', time: clamp((t - THOR.lift) * THOR.pace, 0, CLIP.liftUp), weight: 1 - smooth((t - secondsAtBar(barAt(end) - THOR.rest)) / (end - secondsAtBar(barAt(end) - THOR.rest))) });
      break;
    }
    case 'uggedla': {
      const [u0, u1] = UGG.up.map(bar => atBar(friend, bar));
      const up = between(t, u0, u1, 0.4, 0.5);
      if (up > 0) addScaled(pose, moveOf('uggedla', 'up', (t - u0) / (BEAT * PARTY.danceBeats), {}), up);
      // her sail lit in a wave along it while it waves
      r.light.sail = up;
      r.light.sailPhase = fract((t - u0) / (BEAT * PARTY.danceBeats));
      const [c0, c1] = UGG.catch.map(bar => atBar(friend, bar));
      if (t >= c0) {
        const b = UGG.from + clamp((t - c0) / (c1 - c0), 0, 1) * (UGG.to - UGG.from);
        const k = between(t, c0, c1, 0.4, 0.4);
        addScaled(pose, soloPose('uggedla', SOLO_UGG.startBeat + b, {}), k);
        const trick = trickOf('uggedla', b / 12);
        for (const fish of trick.fish) {
          if (!fish.shown || fish.k < 3) continue;
          const local = inHerFrame(fish.at);
          const near = local.map((v, i) => SNAP_LOCAL[i] + (v - SNAP_LOCAL[i]) * FISH_NEAR);
          // her drawing is seen from her side, so a fish's way across her (her z) would not show: laid down the picture instead, the
          // leap seen coming up from under her snout
          near[1] -= near[2] * FISH_DOWN;
          near[2] = 0;
          r.fish.push({ k: fish.k, at: near, caught: Boolean(fish.caught), b });
        }
      }
      break;
    }
    case 'kambedla': {
      const t0 = atBar(friend, KAMB.at);
      r.rows = Array.from({ length: KAMB.rows }, (_, k) => smooth((t - (t0 + k * BEAT)) / 0.08));
      r.sparks = r.rows.map((_, k) => { const age = t - (t0 + k * BEAT); return age >= 0 ? Math.exp(-3.5 * age) : 0; });
      const [a, b] = KAMB.up.map(bar => atBar(friend, bar));
      const w = between(t, a, b, 0.5, 0.8);
      if (w > 0) addScaled(pose, moveOf('kambedla', 'up', (t - a) / (BEAT * PARTY.danceBeats), {}), w);
      break;
    }
    default: break;
  }
  return r;
}

// ---------------------------------------------------------------------------------------------
// Egill's answer (spec §3, 5): over the wave bar's first part he turns round to her (his back to the lens, her drawing over him),
// waves with the hand on her side (his wave clip at its own pace, 2.4 s), and turns back to the lens before she is stars again.
// HAND: her drawing's middle lies right of the view's middle (wave, his right) or left of it (waveLeft): measured on the drawings.
export const HAND = { gramedla: 'wave', sloedla: 'waveLeft', flugedla: 'wave', thorsedla: 'waveLeft', uggedla: 'wave', kambedla: 'waveLeft' };
const TURN = { in: [0, 0.3], wave: 0.15, back: [1.5, 1.9], fade: 0.25, out: 0.3, clip: 2.4 };
export function egillAt(seconds) {
  const { stop, bar, bars } = stopAt(seconds);
  if (stop.kind === 'mosi') {
    const into = seconds - atStop('mosi', MOSI_STOP.wave);
    const weight = into > -TURN.fade && into < TURN.clip ? between(into, -TURN.fade, TURN.clip, TURN.fade, TURN.out) : 0;
    return { friend: null, turn: 0, wave: { name: MOSI_STOP.hand, time: clamp(into, 0, TURN.clip - 1e-3), weight } };
  }
  if (stop.kind !== 'friend') return { friend: null, turn: 0, wave: { name: null, time: 0, weight: 0 } };
  const b = bar - (bars + PARTS.wave[0]); // bars into the wave bar
  const turn = smooth((b - TURN.in[0]) / (TURN.in[1] - TURN.in[0])) * (1 - smooth((b - TURN.back[0]) / (TURN.back[1] - TURN.back[0])));
  const t0 = secondsAtBar(barAt(stop.from) + bars + PARTS.wave[0] + TURN.wave);
  const into = seconds - t0;
  const weight = into > -TURN.fade && into < TURN.clip ? between(into, -TURN.fade, TURN.clip, TURN.fade, TURN.out) : 0;
  return { friend: stop.friend, turn, wave: { name: HAND[stop.friend], time: clamp(into, 0, TURN.clip - 1e-3), weight } };
}

// ---------------------------------------------------------------------------------------------
// Task 7. Mosi's stop, in bars from its bar line (an end's from its end): his "Hendur upp!" from the second bar to the last, his look
// up at Egill over the first bar and down over the last half, the fireflies' spot on him, Egill's wave down from the sixth bar (the
// hand on Mosi's side of him on the screen); the spot: a disc of the fireflies' light on the ground round him and SPOT.count
// fireflies circling over him. The tracks: Egill looks down at his own feet from the second photograph's rise to the stop's last
// bar. All six: a hop of DANCE_HOP degrees on every second beat and a twist each bar (DANCE_TWIST degrees each way about her
// drawing's middle), from the last stop's second bar until a bar before the held note, eased in and out over a bar.
// Kambeðla: on the wide screen her drawing a little lower through her stop (KAMB_DROP degrees as she is alive), so her raised plates keep clear of her name.
export const MOSI_STOP = { up: [2, -1], look: [1, -0.5], spot: [0.5, -0.5], wave: 6, hand: 'wave' };
const SPOT = { count: 28, radius: 4.6, height: 3.6, size: 0.55, disc: 5.2, discLevel: 0.5, colour: [1, 0.851, 0.541] }; // FIREFLIES.colour
const MOSI_MIDDLE = new THREE.Vector3(0.18, 2.35, 0); // m: his body's middle over his root (his model's box at his gather stand, measured)
const KAMB_DROP = 3;
const DANCE_BARS = { from: 1, before: 1 };
const DANCE_HOP = 1.1; // degrees: a little under the festival's sky hop (DANCE.skyHop 1.5), so the top row hops whole in the wide frame
const DANCE_TWIST = 20; // degrees each way
const atStop = (id, bar) => (bar < 0 ? secondsAtBar(barAt(stopOf(id).to) + bar) : secondsAtBar(barAt(stopOf(id).from) + bar));
const SPORIN_DOWN = [riseAt(PHOTOS.find(p => p.id === 'sporin-2')), atStop('sporin', -1)];

export function mosiAt(seconds) {
  const stop = stopOf('mosi');
  if (!(seconds >= stop.from) || seconds >= stop.to) return { up: 0, n: 0, look: 0, spot: 0 };
  const bar = secondsAtBar(barAt(stop.from) + 1) - stop.from;
  const [u0, u1] = MOSI_STOP.up.map(b => atStop('mosi', b));
  const [l0, l1] = MOSI_STOP.look.map(b => atStop('mosi', b));
  const [s0, s1] = MOSI_STOP.spot.map(b => atStop('mosi', b));
  return {
    up: between(seconds, u0, u1, BEAT, BEAT),
    n: Math.max(0, (seconds - u0) / (BEAT * PARTY.danceBeats)),
    look: between(seconds, l0, l1, bar, bar / 2),
    spot: between(seconds, s0, s1, bar, bar / 2),
  };
}

export function downAt(seconds) {
  const [a, b] = SPORIN_DOWN;
  if (seconds >= a && seconds < b) return between(seconds, a, b, 0.5, 0.5);
  const stop = stopOf('mosi');
  if (seconds >= stop.from && seconds < stop.to) return between(seconds, atStop('mosi', 2), atStop('mosi', -1), 0.5, 0.5);
  return 0;
}

const ALLIR_FROM = atStop('allir', DANCE_BARS.from);
const DANCE_TO = secondsAtBar(barAt(SONG.held.from) - DANCE_BARS.before);
export function danceAt(friend, seconds) {
  if (!(seconds > ALLIR_FROM) || seconds >= SONG.held.from) return { rise: 0, turn: 0 };
  const bar = secondsAtBar(barAt(ALLIR_FROM) + 1) - ALLIR_FROM;
  const w = between(seconds, ALLIR_FROM, DANCE_TO + bar, bar, bar);
  if (!(w > 0)) return { rise: 0, turn: 0 };
  const beats = (barAt(seconds) - barAt(ALLIR_FROM)) * 4;
  const u = 2 * fract(beats / 2); // 0 to 2 over each pair of beats: up and down over the first, still on the second
  const rise = u < 1 ? DANCE_HOP * 4 * u * (1 - u) * w : 0;
  const f = fract(beats / 4); // a bar
  const index = ORDER.indexOf(friend);
  // the right column turns one way and the left the other, each one the other way from the one over her (neighbours swing apart)
  const side = (index % 2 === 0 ? -1 : 1) * (Math.floor(index / 2) % 2 === 0 ? 1 : -1);
  // a twist a bar: round DANCE_TWIST degrees one way and back through the other, the six together (a whole turn of a long drawing
  // would not fit between its neighbours in the approved arrangement: Uggeðla's nose would cross Flugeðla, her tail the frame's top)
  const turn = side * DANCE_TWIST * Math.sin(2 * Math.PI * f) * w;
  return { rise, turn };
}

// ---------------------------------------------------------------------------------------------
/** The view's own flat picture (degrees right and up of VIEW's middle) of a sky place: fromView's inverse. */
function toView({ azimuth, elevation }) {
  const a = VIEW.azimuth * rad, e = VIEW.elevation * rad;
  const d = [Math.cos(elevation * rad) * Math.cos(azimuth * rad), Math.sin(elevation * rad), Math.cos(elevation * rad) * Math.sin(azimuth * rad)];
  const f = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)];
  const r = [-Math.sin(a), 0, Math.cos(a)];
  const up = [-Math.sin(e) * Math.cos(a), Math.cos(e), -Math.sin(e) * Math.sin(a)];
  const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  return [Math.atan(dot(d, r) / dot(d, f)) / rad, Math.atan(dot(d, up) / dot(d, f)) / rad];
}
/** A place `x`, `y` degrees right and up of `home` on the sky (the tangent plane there, as engine/constellations.js lays a drawing). */
function skyFrom(home, x, y) {
  const a = home.azimuth * rad, e = home.elevation * rad;
  const h = new THREE.Vector3(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a));
  const east = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
  const north = new THREE.Vector3().crossVectors(east, h).normalize();
  const d = h.addScaledVector(east, Math.tan(x * rad)).addScaledVector(north, Math.tan(y * rad)).normalize();
  return { azimuth: Math.atan2(d.z, d.x) / rad, elevation: Math.asin(clamp(d.y, -1, 1)) / rad };
}
/** Degrees right and up of `home` of a sky place (skyFrom's inverse). */
function flatFrom(home, p) {
  const a = home.azimuth * rad, e = home.elevation * rad;
  const h = new THREE.Vector3(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a));
  const east = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
  const north = new THREE.Vector3().crossVectors(east, h).normalize();
  const d = new THREE.Vector3(Math.cos(p.elevation * rad) * Math.cos(p.azimuth * rad), Math.sin(p.elevation * rad), Math.cos(p.elevation * rad) * Math.sin(p.azimuth * rad));
  const k = d.dot(h);
  return [Math.atan2(d.dot(east), k) / rad, Math.atan2(d.dot(north), k) / rad];
}

/**
 * Her drawing's parts, from her drawing as traced (her own star at the middle, degrees at span 20): her head (the points on her Head
 * and Jaw), her jaw's point (the foremost on her Jaw), Slóeðla's crest and its tip, Uggeðla's sail, Kambeðla's plates in rows from
 * her head back, and her drawing's middle. First values read off the traced drawings (qa/remake/ferdin/butur4/fig-*.txt).
 */
function partsOf(friend, flat) {
  const figure = FIGURES[friend];
  const boneOf = i => figure.bones[figure.points[9 * i]];
  const all = flat.map((p, i) => ({ i, x: p[0], y: p[1], bone: boneOf(i) }));
  const parts = { head: all.filter(p => p.bone === 'Head' || p.bone === 'Jaw').map(p => p.i) };
  const jaws = all.filter(p => p.bone === 'Jaw');
  parts.jaw = (jaws.length ? jaws : all.filter(p => p.bone === 'Head')).reduce((a, b) => (b.x > a.x ? b : a)).i;
  if (friend === 'sloedla') {
    const crest = all.filter(p => p.bone === 'Head' && p.y > 1.2);
    parts.crest = crest.map(p => p.i);
    parts.tip = crest.reduce((a, b) => (b.y - b.x > a.y - a.x ? b : a)).i;
  }
  if (friend === 'uggedla') parts.sail = all.filter(p => p.y > 0.6 && p.x > -7 && p.x < -0.3 && p.bone !== 'Head' && p.bone !== 'Jaw').map(p => ({ i: p.i, x: p.x }));
  if (friend === 'kambedla') {
    const plates = all.filter(p => p.y > 0.3 && p.x > -15.5 && p.x < -2.5);
    parts.rows = Array.from({ length: KAMB.rows }, () => []);
    for (const p of plates) parts.rows[clamp(Math.floor(((-2.5 - p.x) / 13) * KAMB.rows), 0, KAMB.rows - 1)].push(p.i);
    parts.rows = parts.rows.filter(row => row.length);
    parts.tops = parts.rows.map(row => row.reduce((a, b) => (flat[b][1] > flat[a][1] ? b : a), row[0]));
  }
  if (friend === 'flugedla') {
    const minX = all.reduce((a, b) => (b.x < a.x ? b : a), all[0]);
    const maxX = all.reduce((a, b) => (b.x > a.x ? b : a), all[0]);
    const maxY = all.reduce((a, b) => (b.y > a.y ? b : a), all[0]);
    parts.wings = [...new Set([minX.i, maxX.i, maxY.i])];
  }
  if (friend === 'thorsedla') {
    parts.neck = all.filter(p => p.bone === 'Neck' || p.bone === 'Head' || p.bone === 'Jaw').map(p => p.i);
  }
  parts.radial = all.map(p => Math.hypot(p.x, p.y));
  parts.maxRadial = Math.max(1, ...parts.radial);
  let mx = 0, my = 0;
  for (const p of all) { mx += p.x; my += p.y; }
  parts.middle = [mx / all.length, my / all.length];
  return parts;
}

/**
 * The bows in the world, each frame from the song's second: the stop's friend taken (her root held where she stands, her clips set
 * from the second, her bow's pose laid after them: actor.control), her drawing following her bones as she is alive, its lights,
 * Flugeðla's drawing round Egill (shift), Egill's wave clip and his turn (heading). dispose() gives everyone back.
 */
export function createBows(c, hand, { viewAt, aspect = () => 1.6 } = {}) {
  const figures = hand?.constellations ?? c.figures ?? null;
  const egill = hand?.egill ?? c.egill?.raw ?? null;
  const parts = {};
  let taken = null; // { friend, actor, rig, pose, at, heading, actions }
  let mosiTaken = null; // (Task 7) { actor, rig, pose, at, idle }
  let spot = null; // (Task 7) { rings, lights }
  let spotNow = { level: 0, at: null };
  let looking = null; // (Task 7) Egill's look target: feet, MOSI_HEAD, or friend sky target
  const feet = out => out.set(1, 0, 0).applyQuaternion(egill.root.quaternion).setY(0).normalize().multiplyScalar(0.6).add(egill.root.position).setY(egill.root.position.y - 0.8); // (Task 7) a point at his feet, a little ahead of him: where he looks at the tracks
  const friendSkyPos = new THREE.Vector3();
  const friendSkyTarget = out => out.copy(friendSkyPos);
  const MOSI_HEAD = { actor: 'mosi', part: 'head' };
  const MOSI_LOOK = { weight: 0.8, maxPitch: 40 }; // (down to Mosi: he looks down and to his side, so a little less, his head over his body)
  let now = { friend: null, bow: 0, live: 0, lives: Object.fromEntries(ORDER.map(f => [f, 0])), egill: egillAt(0) };
  const scratch = {};

  function partsFor(friend, place) {
    if (parts[friend] || !figures) return parts[friend] ?? null;
    try {
      figures.follow(friend, { live: 0 });
      const star = figures.starOf(friend);
      const span = place?.span ?? 20;
      const flat = figures.drawingOf(friend).map(p => flatFrom(star, p).map(v => (v * 20) / span));
      parts[friend] = partsOf(friend, flat);
    } catch { parts[friend] = null; }
    return parts[friend];
  }

  function take(friend) {
    const actor = c[friend]?.raw;
    if (!actor) return null;
    const rig = rigOf(friend, actor);
    const pose = blank({});
    const at = actor.root.position.clone();
    const heading = actor.heading;
    actor.mixer.stopAllAction();
    actor.control(() => { actor.root.position.copy(at); }, () => lay(rig, pose));
    return { friend, actor, rig, pose, at, heading, actions: new Map() };
  }
  function release() {
    if (!taken) return;
    const { actor, rig, friend } = taken;
    actor.control(null);
    rig.guard.release();
    actor.model.position.set(0, 0, 0);
    actor.model.rotation.set(0, 0, 0);
    actor.mixer.stopAllAction();
    actor.play(actor.clips.has('happy') ? 'happy' : 'idle', { fade: 0 });
    try { figures?.follow(friend, { live: 0 }); figures?.shine(friend); } catch { /* not in the sky */ }
    taken = null;
  }
  /** Her clips at the second: her idle under what her bow plays (its time the second's), the bow's own at theirs; none by its own clock. */
  function clipsAt(seconds, list) {
    const { actor, actions } = taken;
    const action = name => {
      if (!actions.has(name)) {
        // her own clip without its scale tracks (Slóeðla's call breathes by scaling her Spine and Chest): no bone is scaled in the ride
        // (an ALIAS is a copy of her own clip under another name, for a second action on it: Flugeðla's hover under her beat)
        const clip = actor.clips.get(ALIAS[name] ?? name);
        const bare = clip && (ALIAS[name] || clip.tracks.some(t => t.name.endsWith('.scale')))
          ? new THREE.AnimationClip(`${clip.name} (${ALIAS[name] ? name : 'no scale'})`, clip.duration, clip.tracks.filter(t => !t.name.endsWith('.scale')))
          : clip;
        actions.set(name, bare ? actor.mixer.clipAction(bare) : null);
      }
      return actions.get(name);
    };
    const put = (a, time, weight) => {
      if (!a) return;
      if (!a.isScheduled()) { a.reset(); a.play(); }
      a.enabled = true;
      a.setEffectiveTimeScale(0);
      a.setEffectiveWeight(weight);
      const d = a.getClip().duration;
      a.time = d > 0 ? clamp(time, 0, d - 1e-4) : 0;
    };
    const own = list.reduce((sum, cl) => sum + cl.weight, 0);
    const idle = action('idle');
    put(idle, fract(seconds / idle.getClip().duration) * idle.getClip().duration, Math.max(0, 1 - own));
    for (const cl of list) put(action(cl.name), cl.time, cl.weight);
    // a clip of her bow not playing at this second has no say (Þórseðla's lowerHead once her liftUp has begun)
    for (const [name, a] of actions) if (a && name !== 'idle' && !list.some(cl => cl.name === name) && a.isScheduled()) a.stop();
  }

  /** (Task 7) Mosi taken for his stop: his root held on his stand, his idle at the song's second, his "Hendur upp!" and look up laid after. */
  function takeMosi() {
    const actor = c.mosi?.raw ?? hand?.mosi ?? null;
    if (!actor) return null;
    const rig = rigOf('mosi', actor);
    const pose = blank({});
    const at = actor.root.position.clone();
    actor.lookAt(null); // his look up after Egill (the festival's) is laid as a pose now, on the song's second
    actor.mixer.stopAllAction();
    const idle = actor.mixer.clipAction(actor.clips.get('idle'));
    actor.control(() => { actor.root.position.copy(at); }, () => lay(rig, pose));
    return { actor, rig, pose, at, idle };
  }
  function releaseMosi() {
    if (!mosiTaken) return;
    const { actor, rig } = mosiTaken;
    actor.control(null);
    rig.guard.release();
    actor.model.position.set(0, 0, 0);
    actor.model.rotation.set(0, 0, 0);
    actor.mixer.stopAllAction();
    actor.play('idle', { fade: 0 });
    actor.lookAt(MOSI_HEAD_UP, { weight: 0.9, maxPitch: 45 }); // as the festival left him: looking up after Egill
    mosiTaken = null;
  }
  function mosiFrame(seconds) {
    const m = mosiAt(seconds);
    const inStop = stopAt(seconds).stop.kind === 'mosi';
    if (inStop && !mosiTaken) mosiTaken = takeMosi();
    if (!inStop && mosiTaken) releaseMosi();
    if (mosiTaken) {
      const { actor, pose, idle } = mosiTaken;
      blank(pose);
      if (m.up > 0) addScaled(pose, moveOf('mosi', 'up', m.n, {}), m.up);
      for (const [bone, d] of Object.entries(LOOK_UP.mosi)) turnOf(pose, bone, d, m.look);
      if (idle) {
        if (!idle.isScheduled()) { idle.reset(); idle.play(); }
        idle.enabled = true;
        idle.setEffectiveTimeScale(0);
        idle.setEffectiveWeight(1);
        const d = idle.getClip().duration;
        idle.time = fract(seconds / d) * d;
      }
      void actor;
    }
    // the fireflies' spot on him
    if (m.spot > 0 && !spot && c.world?.scene) spot = { rings: createRings(c.world, { capacity: 1, name: 'Ferðin Mosi spot' }), lights: createLightPoints(c.world, { capacity: SPOT.count, name: 'Ferðin Mosi fireflies' }) };
    const actor = c.mosi?.raw ?? hand?.mosi ?? null;
    if (spot && actor) {
      const p = actor.root.position;
      const mid = MOSI_MIDDLE.clone().applyQuaternion(actor.root.quaternion).add(p);
      const cx = mid.x, cz = mid.z;
      const [r, g, b] = SPOT.colour;
      spot.rings.begin();
      if (m.spot > 0) spot.rings.disc(cx, p.y + 0.06, cz, SPOT.disc, r, g, b, SPOT.discLevel * m.spot);
      spot.rings.end();
      spot.lights.begin();
      if (m.spot > 0) {
        for (let i = 0; i < SPOT.count; i++) {
          const a = (2 * Math.PI * i) / SPOT.count + 0.22 * seconds + 0.4 * Math.sin(i * 1.7);
          const radius = SPOT.radius + 0.7 * Math.sin(i * 2.3 + 0.5 * seconds);
          const y = p.y + SPOT.height + 1.1 * Math.sin(i * 1.3 + 0.7 * seconds);
          spot.lights.add(cx + radius * Math.cos(a), y, cz + radius * Math.sin(a), SPOT.size, r, g, b, m.spot * (0.75 + 0.25 * Math.sin(i * 3.1 + 0.9 * seconds)), 0);
        }
      }
      spot.lights.end();
      spotNow = { level: m.spot, at: [cx, p.y + 0.06, cz] };
    } else spotNow = { level: m.spot, at: null };
  }
  /** (Task 7 + Juice) Egill's gaze: down to his feet at the tracks, down to Mosi in Mosi's stop, or softly up at each friend's constellation! */
  function lookGaze(seconds, places) {
    if (!egill) return;
    let want = null;
    let opts = null;
    if (downAt(seconds) > 0) {
      want = stopAt(seconds).stop.kind === 'mosi' ? MOSI_HEAD : feet;
      opts = want === MOSI_HEAD ? MOSI_LOOK : { weight: 1, maxPitch: 50 };
    } else {
      const st = stopState(seconds);
      const p = st.friend ? places?.[st.friend] : null;
      if (st.friend && st.alive > 0.35 && p) {
        const a = p.azimuth * rad, e = p.elevation * rad;
        friendSkyPos.set(
          egill.root.position.x + Math.cos(e) * Math.cos(a) * 24,
          egill.root.position.y + 0.9 + Math.sin(e) * 24,
          egill.root.position.z + Math.cos(e) * Math.sin(a) * 24,
        );
        want = friendSkyTarget;
        opts = { weight: 0.58, maxPitch: 30 };
      }
    }
    if (want === looking) return;
    looking = want;
    if (want) egill.lookAt(want, opts);
    else egill.lookAt(null);
  }
  /** (Task 7) A drawing with all six: twisted about its own middle (her star laid off it, as Flugeðla's lap), and Kambeðla's drop. */
  function dancePlace(friend, seconds, place) {
    const k = parts[friend];
    if (!k) return place;
    const scale = (place.span ?? 20) / 20;
    const [mx, my] = k.middle.map(v => v * scale);
    const [sx, sy] = toView(place);
    const { turn } = danceAt(friend, seconds);
    if (!turn) return place;
    const a = turn * rad, cs = Math.cos(a), sn = Math.sin(a);
    return { ...place, ...fromView(sx + mx - (mx * cs - my * sn), sy + my - (mx * sn + my * cs)) };
  }

  /** Flugeðla's lap: her drawing round Egill (the view's flat picture), from her ladder place and back, turned once round as she goes. */
  function lapPlace(seconds, place) {
    const { lap } = bowOf('flugedla', stopState(seconds).bow);
    if (!lap || !(lap.g > 0) || lap.g >= 1 || !viewAt) return place;
    const view = viewAt(seconds, aspect());
    const toHead = [-view.position[0], 0.89 - 0.45 - view.position[1], -view.position[2]]; // his chest from the lens
    const chest = toView({ azimuth: Math.atan2(toHead[2], toHead[0]) / rad, elevation: Math.atan2(toHead[1], Math.hypot(toHead[0], toHead[2])) / rad });
    // her drawing's middle goes round (not her star, which is her head): the star is laid off the middle's path by the middle's
    // offset turned as her drawing is turned (follow's turn, counter-clockwise in the sky's plane)
    const k = partsFor('flugedla', place);
    const scale = (place.span ?? 20) / 20;
    const [mx, my] = k ? k.middle.map(v => v * scale) : [0, 0];
    const [sx, sy] = toView(place);
    const cx = sx + mx, cy = sy + my;
    const ry = (cy - chest[1]) / 2;
    const rx = LAP_RX;
    const phi = Math.PI / 2 - 2 * Math.PI * lap.g; // round from over him, to his right on the screen first
    const x = cx + rx * Math.cos(phi), y = cy - ry + ry * Math.sin(phi);
    const a = -2 * Math.PI * lap.g, cs = Math.cos(a), sn = Math.sin(a);
    return { ...place, ...fromView(x - (mx * cs - my * sn), y - (mx * sn + my * cs)) };
  }

  function lights(friend, bow, live, p, seconds) {
    const k = parts[friend];
    if (!k || !figures) return;
    const count = FIGURES[friend].points.length / 9;
    const points = new Float32Array(count);
    const glints = [];
    const home = p;
    const span = (p.span ?? 20) / 20;
    let any = false;
    const lit = (list, v) => { if (!(v > 0)) return; any = true; for (const i of list) points[i] = Math.max(points[i], v * live); };
    const drawing = figures.drawingOf(friend);
    const flat = i => flatFrom(home, drawing[i]);

    // Wake-up shimmer sweep from the friend's eye star outward along her lines over her stop's first ~1.6 s
    const stopAge = seconds - stopOf(friend).from;
    if (stopAge >= 0 && stopAge < 1.85 && k.radial) {
      const front = stopAge / 1.45;
      for (let i = 0; i < count; i++) {
        const d = k.radial[i] / k.maxRadial;
        const wave = Math.max(0, 1 - Math.abs(d - front) / 0.28);
        if (wave > 0.01) {
          any = true;
          points[i] = Math.max(points[i], wave * wave * 0.68 * live);
        }
      }
    }

    if (friend === 'gramedla' && bow.roar) {
      lit(k.head, bow.roar.open);
      const [jx, jy] = flat(k.jaw);
      for (const wave of bow.roar.waves) {
        for (let n = 0; n < 7; n++) {
          const a = (-60 + 20 * n) * rad;
          const reach = (1.2 + ROAR.reach * wave.age) * span;
          glints.push({ sky: skyFrom(home, jx + reach * Math.cos(a), jy + reach * Math.sin(a)), light: (1 - wave.age * wave.age) * live, size: 0.85, what: 'roar' });
        }
      }
    }
    if (friend === 'sloedla') {
      lit(k.crest, bow.light.crest);
      const [tx, ty] = flat(k.tip);
      for (const note of bow.notes) glints.push({ sky: skyFrom(home, tx + (-1.2 * note.age + 0.5 * Math.sin(note.k + note.age * 6)) * 3 * span, ty + 10 * note.age * span), light: (1 - note.age * note.age) * live, size: 0.95, what: 'note' });
    }
    if (friend === 'flugedla' && bow.lap && bow.lap.k > 0.12 && k.wings) {
      // Sparkling wingtip star wake as Flugeðla swoops round Egill (light <= 0.86 so it shimmers smoothly without flashing!)
      lit(k.wings, 0.55 * bow.lap.k);
      for (let step = 1; step <= 4; step++) {
        const age = step / 4;
        const prevT = seconds - step * 0.11;
        const trail = lapPlace(prevT, home);
        const [ox, oy] = flatFrom(home, trail);
        for (const wi of k.wings.slice(0, 2)) {
          const [wx, wy] = flat(wi);
          glints.push({
            sky: skyFrom(home, wx + ox * 0.65, wy + oy * 0.65),
            light: (1 - age * 0.72) * 0.82 * bow.lap.k * live,
            size: (1.05 - age * 0.45) * span,
            what: 'wing',
          });
        }
      }
    }
    if (friend === 'thorsedla' && k.neck) {
      // Golden rising neck & head glow + ascending sparkles on "lyftir haus" (SONG.liftHead)!
      const liftAge = seconds - THOR.lift;
      if (liftAge >= 0 && liftAge < 3.6) {
        const env = between(liftAge, 0, 3.6, 0.35, 0.9);
        lit(k.neck, 0.72 * env);
        const [hx, hy] = flat(k.jaw);
        for (let m = 0; m < 5; m++) {
          const u = ((liftAge * 0.55 + m * 0.2) % 1);
          const sway = Math.sin(u * 5.2 + m * 1.9) * 1.6 * span;
          glints.push({
            sky: skyFrom(home, hx + sway + (m - 2) * 0.9 * span, hy + (0.6 + u * 7.5) * span),
            light: Math.sin(Math.PI * u) * 0.84 * env * live,
            size: (0.85 + 0.35 * (1 - u)) * span,
            what: 'lift',
          });
        }
      }
    }
    if (friend === 'uggedla') {
      if (bow.light.sail > 0) {
        any = true;
        for (const { i, x } of k.sail) points[i] = Math.max(points[i], live * bow.light.sail * (0.35 + 0.65 * Math.max(0, Math.sin(2 * Math.PI * bow.light.sailPhase + x * 0.5))));
      }
      for (const fish of bow.fish) {
        if (fish.caught) {
          glints.push({ point: k.jaw, light: live, size: 1.4, what: 'fish' });
        } else {
          const sky = figures.skyOf(friend, new THREE.Vector3(...fish.at));
          glints.push({ sky, light: live, size: 1.4, what: 'fish' });
        }
      }
    }
    if (friend === 'kambedla' && bow.rows) {
      bow.rows.forEach((v, r) => lit(k.rows[r], v));
      bow.sparks.forEach((v, r) => { if (v > 0.02) glints.push({ point: k.tops[r], light: v * live, size: 1.7, what: 'spark' }); });
    }
    if (any || glints.length) figures.shine(friend, { points: any ? points : null, glints });
    else figures.shine(friend);
  }

  /** Held "skóginn" climax (SONG.held): soft celebratory glints rising around all 6 friends' stars! */
  let heldLit = false;
  function heldLights(seconds, places) {
    if (!figures) return;
    const inHeld = seconds >= SONG.held.from - 0.3 && seconds <= SONG.held.to + 0.6;
    if (!inHeld) {
      if (heldLit) {
        for (const f of ORDER) { try { figures.shine(f); } catch {} }
        heldLit = false;
      }
      return;
    }
    heldLit = true;
    const env = between(seconds, SONG.held.from - 0.3, SONG.held.to + 0.6, 0.45, 0.55);
    for (let fi = 0; fi < ORDER.length; fi++) {
      const f = ORDER[fi];
      const home = places[f];
      if (!home) continue;
      const span = (home.span ?? 13) / 20;
      const glints = [];
      for (let j = 0; j < 3; j++) {
        const u = ((seconds * 0.42 + fi * 0.19 + j * 0.33) % 1);
        const angle = fi * 1.1 + j * 2.1 + u * 2.4;
        const radDeg = (1.5 + u * 5.2) * span;
        glints.push({
          sky: skyFrom(home, Math.cos(angle) * radDeg, Math.sin(angle) * radDeg + u * 3.5 * span),
          light: Math.sin(Math.PI * u) * 0.80 * env,
          size: 0.9 * span,
          what: 'held',
        });
      }
      try { figures.shine(f, { points: null, glints }); } catch {}
    }
  }

  return {
    /** Where a drawing is: its ladder place, but Flugeðla's lap round Egill. */
    shift(friend, seconds, place) {
      const stop = stopAt(seconds).stop.id;
      if (stop === 'allir') {
        if (!parts[friend] && !danceAt(friend, seconds).turn) partsFor(friend, place); // (read as traced, before she twists)
        return dancePlace(friend, seconds, place);
      }
      if (friend === 'kambedla' && stop === 'kambedla' && aspect() >= 1) {
        const [sx, sy] = toView(place);
        return { ...place, ...fromView(sx, sy - KAMB_DROP * stopState(seconds).alive) };
      }
      if (friend !== 'flugedla' || stop !== 'flugedla') return place;
      return lapPlace(seconds, place);
    },
    /** The stop's friend's bow at the song's second, after the ladder has placed the drawings (`places`). */
    update(seconds, places = {}) {
      const state = stopState(seconds);
      const friend = state.friend;
      if (taken && taken.friend !== friend) release();
      if (friend && !taken) taken = take(friend);
      const lives = Object.fromEntries(ORDER.map(f => [f, f === friend ? state.alive : 0]));
      let bow = null;
      if (taken) {
        bow = bowOf(friend, state.bow, scratch);
        // the pose laid after her clips (her actor's control), copied whole so a later bow's frame does not change this one's
        blank(taken.pose);
        addScaled(taken.pose, bow.pose, 1);
        clipsAt(seconds, bow.clips);
      }
      if (taken && places[friend]) partsFor(friend, places[friend]); // (read with her drawing as traced: before it follows her)
      const dance = Object.fromEntries(ORDER.map(f => [f, danceAt(f, seconds)]));
      for (const f of ORDER) {
        try {
          figures?.follow(f, { live: lives[f], turn: f === friend && bow?.sky ? bow.sky.turn : dance[f].turn, rise: dance[f].rise });
        } catch { /* not in the sky */ }
      }
      mosiFrame(seconds);
      lookGaze(seconds, places);
      if (taken && figures && places[friend]) lights(friend, bow, state.alive, places[friend], seconds);
      else heldLights(seconds, places);
      // her festival star sprite stays where her traced head was: out while her drawing is alive (its own star moves with her head)
      const sprite = friend ? c.skyStars?.stars?.[friend]?.sprite : null;
      if (sprite) sprite.material.opacity *= 1 - state.alive;
      // Egill: his wave clip over his lifted (the float's own) as egillAt has it
      const e = egillAt(seconds);
      if (egill) {
        const lifted = egill.mixer.existingAction(egill.clips.get('lifted'));
        for (const name of ['wave', 'waveLeft']) {
          const clip = egill.clips.get(name);
          if (!clip) continue;
          const action = egill.mixer.clipAction(clip);
          const w = e.wave.name === name ? e.wave.weight : 0;
          if (w > 0) {
            if (!action.isScheduled()) { action.reset(); action.play(); }
            action.enabled = true;
            action.setEffectiveTimeScale(0);
            action.setEffectiveWeight(w);
            action.time = e.wave.time;
          } else if (action.isScheduled()) action.stop();
        }
        if (lifted) lifted.setEffectiveWeight(1 - e.wave.weight);
      }
      now = { friend, bow: state.bow, live: state.alive, lives, egill: e, rows: friend === 'kambedla' ? parts.kambedla?.rows ?? null : null, jaw: friend === 'uggedla' ? parts.uggedla?.jaw : undefined, dance, spot: spotNow, mosi: mosiAt(seconds) };
    },
    /** Degrees Egill is turned from the ride's own heading (toward the stop's friend's drawing's middle, by the side of his hand). */
    heading(seconds, base, places = {}) {
      const e = egillAt(seconds);
      if (!(e.turn > 0) || !e.friend) return 0;
      const k = parts[e.friend];
      const place = places[e.friend];
      if (!k || !place) return 0;
      const middle = skyFrom(place, ...k.middle.map(v => (v * (place.span ?? 20)) / 20));
      const d = (((middle.azimuth - base) % 360) + 360) % 360; // 0 to 360, the way round to her
      const offset = e.wave.name === 'waveLeft' ? d : d - 360; // round by the side of his waving hand
      return offset * e.turn;
    },
    state: () => ({ ...now, lives: { ...now.lives } }),
    dispose() {
      release();
      releaseMosi();
      if (spot) { spot.rings.dispose(); spot.lights.dispose(); spot = null; }
      if (looking && egill) { egill.lookAt(null); looking = null; }
      for (const f of ORDER) { try { figures?.follow(f, { live: 0 }); figures?.shine(f); } catch { /* not in the sky */ } }
      if (egill) {
        for (const name of ['wave', 'waveLeft']) { const clip = egill.clips.get(name); if (clip) egill.mixer.existingAction(clip)?.stop(); }
        egill.mixer.existingAction(egill.clips.get('lifted'))?.setEffectiveWeight(1);
      }
    },
  };
}
const LAP_RX = 12; // degrees: half her lap's width round Egill (first value, by eye from the stills)
const MOSI_HEAD_UP = { actor: 'egill', part: 'head' }; // (Task 7) what Mosi looks up at after his stop, as the festival has him (hatid.js EGILL_HEAD)

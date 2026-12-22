// Ferðin til baka. The festival and its replay in the book always share this constellation ride.
// The separate sing-along film is a recorded bonus video in engine/book/videos.js.
//
// The constellation ride (spec docs/superpowers/specs/2026-11-23-ferdin-til-baka-design.md): the seventh star lifts Egill
// from the festival's top up through the night past the six constellations, the journey backwards, locked to the owner's song. It
// takes over from the festival's last shot with no cut (hatid.js: the hand-over `hand`, the `rise_above` shot) and is a show:
// everything that moves is a pure function of the song's second, no tap does anything, it saves nothing, nobody speaks.
//
// In grey (this file's first build): his rise, the lens, the sky's ladder (ferdin-stops.js), the names, the photographs
// (ferdin-photos.js) and the song's words on the screen (ferdin-words.js, ferdin-lyrics.js: the first verse, pre-chorus and
// chorus so far) are whole; the stops' own life (bows, models coming alive, Egill's answers), Mosi's stop and the ending came
// in their own tasks (the ending, Task 8: ENDING below).
//
//   RIDE             { seconds, lead, fadeIn }: the ride's length; the tile's seconds before the song starts; its fade from black
//   rideTime(s)      the tile's second of the ride's (the song's) second `s`: for ?chapter=ferdin&t=
//   PATH             { intro, climb, bob }: m over the top's ground at the first stop and at the outro's first bar; his bob (m)
//   heightAt(s)      his height over the ground under him (m): never down, never quicker than 6 m/s
//   bobAt(s)         his bob on it (m), a bar long; none with less motion
//   viewAt(s, aspect, mosi)  { position, target, fov }: the lens round his place on his way (offsets in m from his root there, no
//                    bob); `mosi` where Mosi stands from the point under him: { bearing, distance, ground } (MOSI_AT if not given)
//   MOSI_AT          Mosi's gather stand from under Egill's lift, as the festival's stands have it (measured)
//   mosiBoxAt(s, aspect)  Mosi's box on the screen through viewAt's lens ([x0, y0, x1, y1], fractions from the top left) in his
//                    stop, his head up included; null outside it (tests/ferdin-words.test.mjs keeps the lyric off him)
//   AURORA_RIDE, auroraRideAt(s)  the northern lights with all six: up over the last stop's first two bars, fullest through the
//                    held note, gone over the outro's first two bars
//   lensOf(fov, aspect)  the lens the director draws that fov with on a screen of that shape (its effectiveFov)
//   starAt(s, aspect)  { degrees, distance, height }: the seventh star, `distance` m along SKY.seventh's way from the point
//                    `height` m over the ground under him, `degrees` across from there (in the outro it grows to fill the frame's
//                    upper half by the last note, on each shape of screen)
//   ENDING, endingAt(s, { reduced })  the ending's seconds; its white-gold light, "Framhald…" and the word's size at a second
//   moonRideAt(s)    { azimuth, elevation, shown }: the moon's place in its pose while it tips its hat, and when it is put away
//   BOOK, bookAt(s)  the level of the book's button and its star row on the page while the ride runs: gone after BOOK.out s
//   createRide(c, hand, { doc, aspect, reduced, log })  { element, photos, frame(seconds), state(), dispose() }: state().shine is
//                    the sky's light (0 to 1: the drawings' light and swell and the northern lights; 1 only through the held note);
//                    state().light and .word the ending's (endingAt)
//   warmRide(c)      (Task 9) what the ride draws that the festival never has, handed to compileAsync before it (c.rideWarm)
//   prepareRide(s, c)  (Task 9) the song made and held, its file asked for, the two tones fetched, before the ride (c.ridePrepared)
//   ride(s, c, hand) the scene: the song (prepareRide's) started, the frames, the log (c.rideLog), the seventh star's two tones
//                    (sample seventhTwo) as the log hears 'tone', the black at the end
//   rideFrame(c)     what a frame of it is (the tests compare a seek with playback)
import * as THREE from 'three';
import { BARS, barAt, secondsAtBar, pulseAt, FRAMHALD, TONES, BLACK, RIDE_SECONDS } from './ferdin-score.js';
import { SONG } from './ferdin-song.js';
import { ORDER, stopOf, stopAt, VIEW, STOP_LOOK, BELOW, createStops } from './ferdin-stops.js';
import { textAt, createText } from './ferdin-words.js';
import { createBows } from './ferdin-bows.js';
import { photosAt, layoutOf, createPhotos } from './ferdin-photos.js';
import { createGreetings, GIFTS, BOOK_MARK, bookLightAt } from './ferdin-kvedjur.js';
import { createHomecoming, HEART_SOUND, HOME_SOUND } from './ferdin-heim.js';
import { travellerSkin, createTraveller, reachAt } from './ferdin-egill.js';
import { LETTER } from '../engine/book/keepsakes.js';
import { titleOf, titleVoice } from '../engine/book/story-titles.js';
import {
  shootingStarsAt, auroraColoursAt, stopColourAt, mothRideAt, cameraJuiceAt,
  createRideParticles, createRideChimes, createTouchMagic,
} from './ferdin-juice.js';
import { STAR_SVG } from '../engine/scene/journal-data.js';
import { SEVENTH } from './hatid-seventh.js';
import { SKY, BEARING, partyPlace } from './hatid-route.js';
import { createTint } from './kafli6-gramedla.js';
import { SKY_DISTANCE, createNightSky } from '../engine/night-sky.js';
import { createConstellations } from '../engine/constellations.js';
import { createRings } from '../engine/show/rings.js';
import { createLightPoints } from '../engine/show/lights.js';
import { MOON_ACTS } from '../engine/moon-face.js';
import { createSong } from '../engine/audio/song.js';
import { preloadSamples } from '../engine/audio/sfx.js';
import { floatTo } from '../engine/riding.js';

const SONG_BASE = new URL('../assets/audio/ferdin/', import.meta.url).href;
// In the story only, over the instrumental opening. No extra cut or wait
// between Mosi's farewell and the climb. The standalone singalong stays clean.
const EPILOGUE_AT = 2.15;

/** `lead`: the one frame the tile's asLifted takes before the song starts (the tests hold it against the run). */
export const RIDE = { seconds: RIDE_SECONDS, lead: 1 / 30, fadeIn: 0.8 };
export const rideTime = seconds => RIDE.lead + seconds;

const rad = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = x => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const mix = (a, b, k) => a + (b - a) * k;

/**
 * (Fix round 1, the owner's "Já, fela hann") The book's button with its star row while the ride runs: whole as the festival hands
 * over, gone BOOK.out s later, under the lift's light (it lay over words of the song), and gone to the ride's last second. A pure
 * function of the ride's second, only opacity. createRide puts the class BOOK.page on the page's body while the ride runs and this
 * level in BOOK.level there; style.css draws the button by it and takes its taps away. Both are off the page with the ride
 * (dispose), so the button is back as the book opens. (The tile has no such row: main.js hides the button for a book show.)
 */
export const BOOK = { out: 0.5, page: 'ferdin-i-gangi', level: '--ferdin-bok' };
export const bookAt = seconds => 1 - smooth(seconds / BOOK.out);
/** The unit vector toward `azimuth`, `elevation` (degrees), as engine/night-sky.js skyDirection: [x, y, z]. */
const way = (azimuth, elevation) => [Math.cos(elevation * rad) * Math.cos(azimuth * rad), Math.sin(elevation * rad), Math.cos(elevation * rad) * Math.sin(azimuth * rad)];

// ---------------------------------------------------------------------------------------------
// His way up. From the festival's lift (SEVENTH.height) to PATH.intro through the intro, eased out of rest and into the even speed
// he keeps from the first stop to the outro's first bar (PATH.climb there) and on to the end.
export const PATH = { intro: 70, climb: 240, bob: 0.12 };
const FIRST = stopOf('gramedla').from; // the first stop's bar line: the intro's end
const OUTRO = stopOf('endir').from;
const SPEED = (PATH.climb - PATH.intro) / (OUTRO - FIRST); // m/s from the first stop on

export function heightAt(seconds) {
  const t = Math.max(0, seconds);
  if (t >= FIRST) return PATH.intro + SPEED * (t - FIRST);
  // a cubic from rest at the lift's height to the even speed at the first stop
  const u = t / FIRST;
  const rise = PATH.intro - SEVENTH.height;
  return SEVENTH.height + rise * (3 * u * u - 2 * u * u * u) + SPEED * FIRST * (u * u * u - u * u);
}

/** His bob on his way: a bar up and down, grown in over the first two seconds (he is taken over at rest). */
const BOB_IN = 2;
export const bobAt = (seconds, { reduced = false } = {}) => (reduced ? 0 : PATH.bob * Math.sin(Math.PI * 2 * barAt(seconds)) * smooth(seconds / BOB_IN));

// ---------------------------------------------------------------------------------------------
// The lens. A view is where the lens stands round his head and where it looks: `haz`, `hel` the way from the lens to his head
// (degrees, as the sky's places), `dist` m from it; `az`, `el` the way it looks, `far` m to its target; `fov`. The start is the
// festival's rise_above (hatid.js liftCut): 4 m behind him from Mosi and 3.5 m over him, looking at the ground 10 m toward Mosi.
const HEAD = 0.89; // m: his head over his root in the festival's lifted pose (measured: 0.888)
/** Mosi's bearing from Egill at the gathering (hatid-route.js RING.mosi: -130 from the stage's), where no stands are given. */
const TO_MOSI = BEARING.stage - 130;
/** Where Mosi stands from the point under Egill's lift: his bearing, m away, and his ground over the lift's (the festival's stands, measured: 8 m, 0.40 m). */
export const MOSI_AT = { bearing: TO_MOSI, distance: 8, ground: 0.4 };
/** Mosi's box round his root at his stand (m, the world's axes as he stands there: his model's box, measured) and room for his head up. */
const MOSI_BODY = { min: [-1.7, 0, -4.14], max: [1.67, 4.68, 4.49], pad: 0.4, up: 0.8 };
const MOSI_MID = [0, 2.35, 0.18];
const ABOVE = { back: 4, up: 3.5, ahead: 10, fov: 58 };
const startOf = mosi => ({
  az: mosi, el: Math.atan2(-(SEVENTH.height + ABOVE.up), ABOVE.back + ABOVE.ahead) / rad, far: Math.hypot(SEVENTH.height + ABOVE.up, ABOVE.back + ABOVE.ahead),
  haz: mosi, hel: Math.atan2(HEAD - ABOVE.up, ABOVE.back) / rad, dist: Math.hypot(HEAD - ABOVE.up, ABOVE.back), fov: ABOVE.fov,
});
// First values, set by eye from the grey stills: his head in layoutOf(aspect).egill at the friends' stops, the photographs and the
// name over and beside him; at the tracks further off and lower, so he floats whole under the big photographs; at Mosi's from over
// him, the top glowing far below; wide for all six, and further off and lower again, so he floats whole between the big photograph
// and the chorus line (never behind a photograph: layoutOf's centre is sized for it); up at the seventh star at the end (wide only
// a little up, and with the same lens as for all six: the six stay whole in the frame to the end, three a side of him and the star).
export const VIEWS = { // (exported for the tools that search a view)
  wide: {
    friend: { az: VIEW.azimuth, el: VIEW.elevation, far: 20, haz: VIEW.azimuth, hel: 26.2, dist: 4.0, fov: 58 },
    sporin: { az: VIEW.azimuth, el: VIEW.elevation, far: 20, haz: VIEW.azimuth, hel: 17, dist: 6.5, fov: 58 },
    mosi: { mosi: true, haz: -30, hel: -85, dist: 42, fov: 13, aim: [0.5, 0.83] },
    allir: { az: VIEW.azimuth, el: VIEW.elevation, far: 20, haz: VIEW.azimuth, hel: 16.5, dist: 6.4, fov: 64 },
    endir: { az: VIEW.azimuth, el: 40, far: 20, haz: VIEW.azimuth, hel: 23.3, dist: 4.1, fov: 64 },
    star: { az: VIEW.azimuth, el: 40, far: 20, haz: VIEW.azimuth, hel: 23.3, dist: 4.1, fov: 64 },
  },
  upright: {
    friend: { az: VIEW.azimuth, el: VIEW.elevation, far: 20, haz: VIEW.azimuth, hel: 26.8, dist: 3.0, fov: 58 },
    sporin: { az: VIEW.azimuth, el: VIEW.elevation, far: 20, haz: VIEW.azimuth, hel: 5.6, dist: 4.0, fov: 58 },
    mosi: { mosi: true, haz: 90, hel: -85, dist: 28, fov: 7, aim: [0.45, 0.75] },
    allir: { az: VIEW.azimuth, el: VIEW.elevation, far: 20, haz: VIEW.azimuth, hel: 2.9, dist: 4.2, fov: 64 },
    endir: { az: VIEW.azimuth, el: 46, far: 20, haz: VIEW.azimuth, hel: 19, dist: 3.4, fov: 58 },
    star: { az: VIEW.azimuth, el: 24, far: 20, haz: VIEW.azimuth, hel: 19, dist: 3.4, fov: 58 },
  },
};
// The intro: the lens comes round him over its first six bars and tilts up a little quicker (the moon and the star are met looking
// up); then each later view over so many bars, begun so many bars before its stop's bar line (the tracks' and back again as
// the next stop begins).
const TURN = { around: BARS[6], up: 6.5 };
// (Task 8) and in the outro, from its bar 1.5 over six bars, to the star's own view (`star`, begun from the outro's bar line)
const MOVES = [['sporin', 1, 2, true], ['mosi', 1, 3.5], ['allir', 2, 3], ['endir', 0.5, 3], ['star', -1.5, 6, false, 'endir']].map(([id, before, bars, back = false, at = id]) => ({
  id, from: barAt(stopOf(at).from) - before, bars, back: back ? barAt(stopOf(at).to) - before : null,
}));
const KEYS = ['az', 'el', 'far', 'haz', 'hel', 'dist', 'fov'];
const TILTED = ['el', 'hel'];

/**
 * (Task 7) Mosi's view at a second: the lens high over Egill (`haz` degrees round from Mosi's bearing, `hel`, `dist` m from his head),
 * a long lens (`fov`) looking down at Mosi on the top far below, turned so his middle lies at `aim` of the frame (under the big
 * photograph; Egill floats whole beside him where no line of the song stands).
 */
function mosiView(v, seconds, aspect, mosi) {
  const height = heightAt(seconds);
  const haz = mosi.bearing + v.haz;
  const toHead = way(haz, v.hel);
  const lens = [-toHead[0] * v.dist, HEAD - toHead[1] * v.dist, -toHead[2] * v.dist];
  const b = mosi.bearing * rad;
  const mid = [Math.cos(b) * mosi.distance + MOSI_MID[0] - lens[0], -height + mosi.ground + MOSI_MID[1] - lens[1], Math.sin(b) * mosi.distance + MOSI_MID[2] - lens[2]];
  const far = Math.hypot(...mid);
  const d = mid.map(x => x / far);
  // turn the lens so that point lies at aim (the camera's up from the world's, as lookAt has it)
  const tv = Math.tan((lensOf(v.fov, aspect) * rad) / 2), th = tv * aspect;
  const want = [2 * v.aim[0] - 1, 1 - 2 * v.aim[1]];
  let f = d.slice();
  for (let k = 0; k < 8; k++) {
    const right = norm(cross(f, [0, 1, 0])); // the camera's right as three's lookAt makes it (forward x up)
    const up = cross(right, f);
    const along = dot(d, f);
    const x = dot(d, right) / along / th, y = dot(d, up) / along / tv;
    f = norm(f.map((c, i) => c + right[i] * (x - want[0]) * th + up[i] * (y - want[1]) * tv));
  }
  return { az: Math.atan2(f[2], f[0]) / rad, el: Math.asin(clamp(f[1], -1, 1)) / rad, far, haz, hel: v.hel, dist: v.dist, fov: v.fov };
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const n = Math.hypot(...a); return a.map(x => x / n); };

function viewOf(seconds, aspect, mosi) {
  const set = aspect >= 1 ? VIEWS.wide : VIEWS.upright;
  if (typeof mosi === 'number') mosi = { ...MOSI_AT, bearing: mosi };
  const start = startOf(mosi.bearing);
  const around = smooth(seconds / TURN.around), up = smooth(seconds / TURN.up);
  const p = {};
  for (const key of KEYS) p[key] = mix(start[key], set.friend[key], TILTED.includes(key) ? up : around);
  const bar = barAt(seconds);
  for (const { id, from, bars, back } of MOVES) {
    const k = smooth((bar - from) / bars) * (back === null ? 1 : 1 - smooth((bar - back) / bars));
    const v = set[id].mosi ? mosiView(set[id], seconds, aspect, mosi) : set[id];
    if (k > 0) for (const key of KEYS) p[key] = mix(p[key], v[key], k);
  }
  return p;
}

/** The lens at the ride's second on a screen of `aspect`: offsets from his root on his way (no bob). `mosi`: Mosi's bearing from him. */
export function viewAt(seconds, aspect = 1.6, mosi = MOSI_AT, reduced = false) {
  const p = viewOf(Math.max(0, seconds), aspect, mosi);
  if (!reduced) {
    for (const id of ['flugedla', 'kambedla']) {
      const u = (seconds - stopOf(id).from + 1.1) / 6.2;
      if (u > 0 && u < 1) {
        const swing = Math.sin(Math.PI * u) ** 2;
        p.haz += (id === 'flugedla' ? 1 : -1) * 2.4 * swing;
        p.dist *= 1 - .052 * swing;
      }
    }
    const wide = smooth((seconds - SONG.held.from + 1) / 3.8) * (1 - smooth((seconds - SONG.held.to + .5) / 3.2));
    p.dist *= 1 + .091 * wide;
    p.fov += 2.1 * wide;
  }
  const toHead = way(p.haz, p.hel), look = way(p.az, p.el);
  const position = [-toHead[0] * p.dist, HEAD - toHead[1] * p.dist, -toHead[2] * p.dist];
  return { position, target: position.map((v, i) => v + look[i] * p.far), fov: p.fov };
}

/** (Task 7) Mosi's box on the screen in his stop through viewAt's lens (his stand from MOSI_AT), his head up and a margin included. */
export function mosiBoxAt(seconds, aspect = 1.6, mosi = MOSI_AT) {
  const stop = stopOf('mosi');
  if (!(seconds >= stop.from) || seconds >= stop.to) return null;
  const view = viewAt(seconds, aspect, mosi);
  const camera = new THREE.PerspectiveCamera(lensOf(view.fov, aspect), aspect, 0.1, 3000);
  camera.position.set(...view.position);
  camera.lookAt(...view.target);
  camera.updateMatrixWorld();
  const b = mosi.bearing * rad;
  const root = [Math.cos(b) * mosi.distance, -heightAt(seconds) + mosi.ground, Math.sin(b) * mosi.distance];
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  const v = new THREE.Vector3();
  const { min, max, pad, up } = MOSI_BODY;
  for (const x of [min[0] - pad, max[0] + pad]) for (const y of [min[1], max[1] + up]) for (const z of [min[2] - pad, max[2] + pad]) {
    v.set(root[0] + x, root[1] + y, root[2] + z).project(camera);
    box[0] = Math.min(box[0], (v.x + 1) / 2); box[1] = Math.min(box[1], (1 - v.y) / 2); box[2] = Math.max(box[2], (v.x + 1) / 2); box[3] = Math.max(box[3], (1 - v.y) / 2);
  }
  return box;
}

/** The vertical lens the director draws `fov` with on a screen of `aspect` (engine/camera/director.js effectiveFov). */
export function lensOf(fov, aspect) {
  if (aspect >= 1.6) return fov;
  const halfWidth = Math.atan(Math.tan((fov * rad) / 2) * 1.6);
  return (2 * Math.atan(Math.tan(halfWidth) / Math.max(aspect, 0.625))) / rad;
}

/** Which way he faces: the stage's as the festival leaves him, then round to the lens over the intro's turn. */
const headingAt = seconds => BEARING.stage + 180 * smooth(seconds / TURN.around);

// ---------------------------------------------------------------------------------------------
// The seventh star. The festival leaves it LOOK.close (10) degrees across LOOK.distance (46) m from the ground under him. While the
// lens looks down in the intro it goes out to the sky's distance, 2 degrees across from where he is.
// Keep the points above the names inside the narrow band of sky. Once the lens
// leaves the friends, the star can fill more of the sky before the final note.
// (Task 8) Through the outro it grows on from 10 until, on the song's last note (FRAMHALD.at), it fills the frame's upper half:
// `full` degrees across on each shape of screen (the upright lens is taller), eased in and out on a log scale (so it seems to come
// evenly nearer), and stays so to the end.
const STAR = { from: { degrees: 10, distance: 46 }, far: 2, aboveNames: 2.45, close: 10, away: 2.5, full: { wide: 41, upright: 70 } };
const LAST_NAME = stopOf('kambedla').to;
export function starAt(seconds, aspect = 1.6) {
  const t = Math.max(0, seconds);
  const k = smooth(t / STAR.away);
  const approach = t < LAST_NAME
    ? mix(STAR.far, STAR.aboveNames, smooth((t - FIRST) / (LAST_NAME - FIRST)))
    : STAR.aboveNames * (STAR.close / STAR.aboveNames) ** smooth((t - LAST_NAME) / (OUTRO - LAST_NAME));
  const full = aspect >= 1 ? STAR.full.wide : STAR.full.upright;
  const near = smooth((t - OUTRO) / (FRAMHALD.at - OUTRO));
  return {
    degrees: k < 1 ? mix(STAR.from.degrees, STAR.far, k) : near > 0 ? STAR.close * (full / STAR.close) ** near : approach,
    distance: STAR.from.distance * (SKY_DISTANCE / STAR.from.distance) ** k,
    height: heightAt(t) * k,
  };
}

// ---------------------------------------------------------------------------------------------
// The moon's goodbye. It tips its hat on the intro's third bar; so it is whole in frame for that while the lens turns and tilts, it
// comes along for those two seconds, beside him (its place rides in its pose, as in the party): `side` and `over` degrees from the
// middle of the view. Before that it waits where the lens will find it; after, it stays behind and sinks, and is put away.
const MOON_RIDE = { tip: BARS[2], side: -22, over: 8, after: 0.2, sink: 5, down: -25 };
const beside = seconds => {
  const p = viewOf(seconds, 1.6, TO_MOSI);
  return { azimuth: p.az + MOON_RIDE.side, elevation: p.el + MOON_RIDE.over };
};
export function moonRideAt(seconds) {
  const t = Math.max(0, seconds);
  const let_go = MOON_RIDE.tip + MOON_ACTS.tipHat + MOON_RIDE.after;
  if (t <= let_go) return { ...beside(Math.max(t, MOON_RIDE.tip)), shown: true };
  const last = beside(let_go);
  const k = smooth((t - let_go) / MOON_RIDE.sink);
  return { azimuth: last.azimuth, elevation: mix(last.elevation, MOON_RIDE.down, k), shown: t < let_go + MOON_RIDE.sink };
}

// ---------------------------------------------------------------------------------------------
// (Task 7) The northern lights with all six (engine/night-sky.js aurora): up to `allir` over the last stop's first two bars, up to
// full over the bar before the held note and full through it, back to `allir` over its last half bar, gone over the outro's first two
// bars; waving on the song's second. So the sky is at its brightest only through the held "skóginn".
export const AURORA_RIDE = { allir: 0.6, held: 1 };
const ALLIR_AT = stopOf('allir').from;
// RMS × 1000 of risaedlu-skogur.mp3 in consecutive 250 ms windows centred
// on 162, 162.25, … seconds. FFmpeg -ss 161.875 -t 34 -ar 8000 -ac 1 -f f32le.
// The same light on a paused or muted frame, without decoding another song.
const SUNG = [
  275, 254, 269, 246, 239, 273, 288, 270, 148, 123, 59, 120, 95, 50, 118, 116,
  126, 46, 130, 99, 71, 165, 151, 85, 61, 121, 124, 156, 165, 121, 134, 156,
  150, 136, 186, 108, 215, 163, 158, 189, 116, 211, 172, 171, 182, 161, 171, 147,
  176, 179, 159, 183, 199, 172, 169, 204, 183, 211, 183, 192, 191, 209, 169, 183,
  216, 157, 202, 187, 196, 196, 167, 228, 174, 223, 217, 154, 220, 143, 194, 203,
  145, 232, 179, 200, 211, 209, 212, 209, 213, 200, 175, 218, 168, 209, 193, 196,
  202, 192, 214, 214, 238, 229, 226, 229, 213, 226, 200, 226, 134, 96, 96, 79,
  228, 165, 201, 183, 228, 161, 219, 228, 180, 244, 207, 196, 232, 233, 224, 230,
  223, 233, 165, 244, 187, 199, 223, 183,
];
function sungStrength(seconds) {
  const index = Math.max(0, Math.min(SUNG.length - 1, (seconds - 162) * 4));
  const i = Math.floor(index);
  const rms = j => (SUNG[j - 1] + 2 * SUNG[j] + SUNG[j + 1]) / 4;
  if (i < 1 || i + 2 >= SUNG.length) return .5;
  return smooth((mix(rms(i), rms(i + 1), smooth(index - i)) - 90) / 135);
}
export function auroraRideAt(seconds, reduced = false) {
  const up = smooth((seconds - ALLIR_AT) / (secondsAtBar(barAt(ALLIR_AT) + 2) - ALLIR_AT));
  const toHeld = smooth((seconds - secondsAtBar(barAt(SONG.held.from) - 1)) / (SONG.held.from - secondsAtBar(barAt(SONG.held.from) - 1)));
  const fromHeld = smooth((seconds - SONG.held.to) / (secondsAtBar(barAt(SONG.held.to) + 0.5) - SONG.held.to));
  const down = 1 - smooth((seconds - OUTRO) / (secondsAtBar(barAt(OUTRO) + 2) - OUTRO));
  const level = up * down * (AURORA_RIDE.allir + (AURORA_RIDE.held - AURORA_RIDE.allir) * toHeld * (1 - fromHeld));
  if (level <= 1e-4) return 0;
  return reduced ? level : level + .55 * level * (1 - level) * (sungStrength(seconds) - .5);
}
/** The sky's light, 0 to 1, from the drawings' places (their light and breath) and the northern lights. */
function skyShineOf(places, aurora) {
  let sum = 0;
  for (const friend of ORDER) { const p = places[friend]; sum += (p?.level ?? 0) * (0.75 + 0.25 * (p?.breath ?? 0)); }
  return (sum / ORDER.length) * (0.7 + 0.3 * aurora);
}

// ---------------------------------------------------------------------------------------------
// (Task 8) The ending (spec §7 "Endirinn"). The six fade below (ferdin-stops.js BELOW) and the star grows (starAt) through the outro;
// over the bar before the song's last note a white-gold light (div.ferdin-birta) comes up over the whole picture, full on the note,
// as Egill reaches the star; "Framhald…" (div.ferdin-framhald) comes out of it on the note, a little small at first, and stands to
// FRAMHALD's end; at TONES.at, the song silent, the seventh star's two last tones (SONG.seventh: the sample seventhTwo) are heard
// once, and the picture goes to black over the ride's last BLACK s (ride()). The light rises once and never falls before the black.
//   ENDING           { six: { from, to }, light: { from, to }, word: { from, until, in, out, grow } }: seconds of the song
//   endingAt(s, { reduced })  { light, word, scale }: the light's and the word's opacity (0 to 1) and the word's size (1 with less motion)
// The light comes from the star: its core (div.ferdin-birta-kjarni, round the star's place) comes up first, from two bars before the
// note, and the light over the whole picture after it, slowly at first (so the night never looks grey under a thin veil of it).
export const ENDING = {
  six: { from: BELOW.from, to: BELOW.to },
  core: { from: secondsAtBar(barAt(FRAMHALD.at) - 2), to: FRAMHALD.at },
  light: { from: secondsAtBar(barAt(FRAMHALD.at) - 1), to: FRAMHALD.at },
  word: { from: FRAMHALD.at, until: FRAMHALD.at + FRAMHALD.seconds, in: 0.9, out: 0.6, grow: 0.9 },
};
export function endingAt(seconds, { reduced = false } = {}) {
  const { core, light, word } = ENDING;
  const up = seconds >= light.to ? 1 : smooth((seconds - light.from) / (light.to - light.from));
  const coming = smooth((seconds - word.from) / word.in);
  const shown = Math.min(coming, smooth((word.until - seconds) / word.out));
  return {
    core: seconds >= core.to ? 1 : smooth((seconds - core.from) / (core.to - core.from)),
    light: up * up, word: shown, scale: reduced ? 1 : mix(word.grow, 1, coming),
  };
}
const CARD = { text: 'Framhald…' };
const NO_PAGE = { createElement: () => ({ style: {}, setAttribute() {}, append() {}, remove() {} }) }; // a world with no page: nothing is drawn on it
const askedLook = () => (/[?&]ferdin=model\b/.test(globalThis.location?.search ?? '') ? 'model' : STOP_LOOK);

/**
 * The ride on the screen and in the world, set whole by frame(seconds): Egill on his way (the festival's float holds him: his seat
 * and his heading are the ride's), the lens (driven: the director draws it after the scene's frame), the sky's ladder and the name
 * (createStops), the seventh star, the moon, and the page's overlay (div.ferdin under the black: the photographs, the name, the
 * song's words, the ending's light and "Framhald…"). `log(type, extra)` hears each thing as it comes. A screen that changes shape is laid out again.
 * dispose() puts back every place, level and pose it changed and takes its overlay off the page.
 */
export function createRide(c, hand, { doc = null, aspect = null, reduced = false, log = () => {}, onTouchChime = null } = {}) {
  const { world } = c;
  const egill = hand.egill;
  const star = hand.seventh.star;
  const moth = hand.seventh.moth ?? c.moth ?? null;
  const base = star.base.clone();
  const home = { at: egill.root.position.clone(), heading: egill.heading };
  // Mosi's bearing from him as the festival's stands have it (rise_above's own line)
  const stand = c.stands?.gather?.mosi?.at ?? null;
  const mosiActor = c.mosi?.raw ?? hand.mosi ?? null;
  const mosi = stand ? {
    bearing: Math.atan2(stand[1] - base.z, stand[0] - base.x) / rad, distance: Math.hypot(stand[1] - base.z, stand[0] - base.x),
    ground: mosiActor ? mosiActor.root.position.y - base.y : MOSI_AT.ground,
  } : MOSI_AT;
  const night = hand.sky ?? c.night ?? null;
  let aurora = 0;
  const shape = () => aspect ?? world.camera?.aspect ?? 1.6;

  // Egill: the festival's own float, taken over where he is (no new move, no clip begun: he is in `lifted` already)
  const seat = egill.root.position.clone();
  const traveller = createTraveller(egill, reduced);
  const greetings = createGreetings(world, {
    egill, mosi: mosiActor, star, reduced, drawing: c.s.journal?.constellation, memories: c.memories,
  });
  const homecoming = c.rideWarm?.homecoming ?? (world.renderer?.isWebGLRenderer ? createHomecoming(world) : null);
  if (c.rideWarm?.homecoming) c.rideWarm.homecoming = null;
  else if (homecoming && world.renderer.compileAsync) homecoming.warm(moth).catch(() => {});
  const cues = [...HEART_SOUND.map(at => ({at,kind:'heartbeat'})), {at:HOME_SOUND,kind:'door'}];
  const mothOrigin = new THREE.Vector3();
  const restAngle = t => -mothRideAt(t, { reduced }).angle / rad - 90;
  const firstRest = restAngle(9.2), lastRest = restAngle(157.6);
  let reach = reachAt(0, reduced);
  const holder = { heading: egill.heading, lookYawLimit: Infinity, lookUpLimit: Infinity };
  floatTo(egill, { seat, update: () => seat, host: holder }, { duration: 0, sit: false });
  const place = new THREE.Vector3().copy(base);
  const from = new THREE.Vector3();
  let view = viewAt(0, shape(), mosi);
  let second = 0;
  let camJuice = cameraJuiceAt(0, { reduced });
  world.director?.drive?.('ferdin', rig => {
    rig.position.set(place.x + view.position[0], place.y + view.position[1], place.z + view.position[2]);
    rig.target.set(
      place.x + view.target[0] + camJuice.rumble[0],
      place.y + view.target[1] + camJuice.rumble[1],
      place.z + view.target[2] + camJuice.rumble[2],
    );
    rig.fov = view.fov;
    rig.roll = camJuice.roll;
    // Both the actors and the seventh star have moved for this frame. Sample
    // their bones here so the butterfly and the lights don't trail the pose.
    traveller.pose(reach.hand);
    moth?.update(second);
    const fov = lensOf(view.fov, laid);
    const veins = homecoming?.frame(second, laid, rig, fov, moth, greetings.notes.length > 0, reduced);
    const flash = greetings.update(second, rig, stops.places(), now.text, fov, laid, veins);
    traveller.light(second, flash, reach.hand);
    particles.update(second, {
      place, egillPos: seat, height: heightAt(second), endingLight: ending.light,
      mothOrigin: egill.centre?.(mothOrigin) ?? seat, perch: reach.perch,
    });
  });

  // 3D rising parallax stardust, tractor-beam motes & butterfly fairy trail (uses already-warmed createLightPoints!)
  const particles = createRideParticles(world, { reduced });

  // the moon: its hat tipped on the intro's third bar, on the scene's clock (its acts' own)
  const moon = c.moon ?? null;
  const tip = moon ? { kind: 'tipHat', at: c.s.time + MOON_RIDE.tip, ride: c.s.time } : null;
  if (tip) moon.acts.push(tip);

  // the page: one overlay under the black
  const root = doc?.createElement('div') ?? null;
  const epilogue = world.chapter?.id === 'hatid' ? doc?.createElement('p') : null;
  if (epilogue) {
    epilogue.className = 'ferdin-titill';
    epilogue.textContent = titleOf('ferdin');
    root.append(epilogue);
  }
  let laid = null, stops = null, photos = null, text = null, card = null, light = null, core = null, rays = null, bookMark = null, seventhBadge = null;
  const words = { reduced };
  const loading = (world.loading ??= new Set());
  // Wait on each actual decode, including both sides of Mosi's print. A resize
  // may request the same file again before the previous layout's decode ends.
  const tickets = new Set();
  function load(url) {
    const img = doc.createElement('img');
    img.decoding = 'async';
    img.src = url;
    const done = (typeof img.decode === 'function' ? img.decode() : Promise.resolve()).then(() => img);
    const ticket = done.catch(() => null);
    tickets.add(ticket);
    loading.add(ticket);
    ticket.then(() => { loading.delete(ticket); tickets.delete(ticket); });
    return done;
  }
  const PHOTO_BASE = 'assets/ferdin/';
  // the bows (ferdin-bows.js): the stop's friend's move, her drawing alive and lit, Flugeðla's lap, Egill's wave and turn
  const bows = createBows(c, hand, { viewAt: (seconds, a) => viewAt(seconds, a, mosi, reduced), aspect: () => laid ?? shape() });
  function lay() {
    laid = shape();
    const layout = layoutOf(laid);
    stops?.dispose();
    photos?.dispose();
    text?.dispose();
    stops = createStops(c, hand, { doc: doc ?? NO_PAGE, aspect: laid, reduced, layout, look: askedLook(), tint: createTint, shift: bows.shift });
    if (!root) return;
    root.classList.toggle('upprett', laid < 1);
    photos = createPhotos(doc, { base: PHOTO_BASE, aspect: laid, reduced, load, gifts: GIFTS, letter: c.s.journal?.hasSeen?.(LETTER) });
    text = createText(doc, { aspect: laid, ...words });
    root.append(photos.element, stops.element, stops.mosiName, text.element);
    if (core) root.append(core);
    if (light) root.append(light); // (Task 8) over the picture and the page's words, under "Framhald…"
    if (rays) root.append(rays);
    if (bookMark) root.append(bookMark);
    if (card) root.append(card);
    if (seventhBadge) root.append(seventhBadge);
    if (touchMagic?.layer) root.append(touchMagic.layer);
  }
  let touchMagic = null;
  if (root) {
    root.className = 'ferdin';
    root.setAttribute('aria-hidden', 'true');
    card = doc.createElement('div');
    card.className = 'ferdin-framhald';
    card.textContent = CARD.text;
    card.style.opacity = '0';
    light = doc.createElement('div');
    light.className = 'ferdin-birta';
    light.style.opacity = '0';
    core = doc.createElement('div');
    core.className = 'ferdin-birta-kjarni';
    core.style.opacity = '0';
    rays = doc.createElement('div');
    rays.className = 'ferdin-birta-geislar';
    rays.style.opacity = '0';
    if (!homecoming) {
      bookMark = doc.createElement('div');
      bookMark.className = 'ferdin-bokarljos';
      bookMark.innerHTML = BOOK_MARK;
    }
    seventhBadge = doc.createElement('div');
    seventhBadge.className = 'ferdin-sjounda';
    seventhBadge.innerHTML = STAR_SVG;
    seventhBadge.style.opacity = '0';
    touchMagic = createTouchMagic(doc, root, {
      reduced,
      colourAt: () => stopColourAt(second).hex,
      onChime: xNorm => onTouchChime?.(xNorm),
    });
    const fade = doc.getElementById?.('fade') ?? null;
    if (fade?.parentNode) fade.parentNode.insertBefore(root, fade);
    else doc.body.append(root);
  }
  // (fix round 1) the book's button and its star row: the page knows the ride runs, and the row's level is the ride's (bookAt)
  const page = root ? doc.body ?? null : null;
  let rowShown = '';
  function row(seconds) {
    const level = String(Math.round(bookAt(seconds) * 1000) / 1000);
    if (!page || level === rowShown) return;
    rowShown = level;
    page.style?.setProperty?.(BOOK.level, level);
  }
  row(0); // (before the class: the button is never drawn with the class and no level)
  page?.classList?.add(BOOK.page);
  lay();

  // what has come, for the log
  const seen = { stop: null, name: null, photos: new Set(), lyrics: new Set(), card: false, tone: false, moonTip: false, starBloom: false };
  let cardShown = '', lightShown = '', coreShown = '', raysShown = '', seventhShown = '', grown = '';
  let ending = endingAt(0, { reduced });
  const now = { stop: null, text: [], photos: [], star: null, moon: null };

  function frame(seconds) {
    second = seconds;
    if (Math.abs(shape() - laid) > 1e-3) lay();
    // Egill on his way, and the lens round his way's point
    const height = heightAt(seconds);
    place.set(base.x, base.y + height, base.z);
    seat.set(place.x, place.y + bobAt(seconds, { reduced }), place.z);
    view = viewAt(seconds, laid, mosi, reduced);
    camJuice = cameraJuiceAt(seconds, { reduced });
    const { stop } = stopAt(seconds);
    const stopCol = stopColourAt(seconds);
    // the sky: the ladder and the name, the seventh star, shooting stars, the moon; the stop's friend's bow, and Egill turned to her as he waves
    stops.update(seconds);
    // Keep tiny clock drift from the preceding festival out of the bones'
    // and points' Float32 values. Audio and lyrics keep the exact playhead.
    bows.update(Math.round(seconds * 1e8) / 1e8, stops.places());
    holder.heading = headingAt(seconds) + bows.heading(seconds, headingAt(seconds), stops.places());
    aurora = auroraRideAt(seconds, reduced);
    night?.aurora?.(aurora, seconds, auroraColoursAt(seconds, { reduced }));
    night?.shoot?.(shootingStarsAt(seconds, { reduced }));
    const far = starAt(seconds, laid);
    from.set(base.x, base.y + far.height, base.z);
    const beatPulse = reduced ? 0 : pulseAt(seconds) * (stop.id === 'flugedla' || stop.id === 'kambedla' || stop.id === 'allir' ? 0.85 : 0.35);
    star.ride({ from, distance: far.distance, degrees: far.degrees, level: 1, time: seconds, pulse: beatPulse, tint: stopCol.rgb });
    now.star = far;
    if (moth) {
      reach = reachAt(seconds, reduced, greetings.notes.length > 0);
      // On the long rest, choose the same heading one orbit nearer the
      // departure. Only change the equivalent angle when fully perched.
      const watching = seconds > 180;
      const angle = watching ? restAngle(191.2) - (seconds > 194 ? 2 * 360 : 0) : seconds < 20 ? firstRest : lastRest;
      moth.ride({
        point: 'egill', ...mothRideAt(seconds, { reduced }), finger: traveller.finger,
        perch: reach.perch, restAngle: angle,
      });
    }
    if (moon) {
      const at = moonRideAt(seconds);
      c.rideMoon = { azimuth: at.azimuth, elevation: at.elevation };
      moon.face.sprite.visible = at.shown;
      moon.face.overlay.visible = at.shown;
      moon.update(c.s.time);
      now.moon = at;
    }
    // the page
    const sung = textAt(seconds, laid, words);
    if (epilogue) {
      const age = seconds - EPILOGUE_AT;
      epilogue.style.opacity = String(Math.max(0, Math.min(1, (age + .66) / .66, (3.18 - age) / .85)));
    }
    const up = photosAt(seconds);
    text?.update(seconds);
    photos?.update(seconds);
    // the ending: the light, starburst rays, "Framhald…", and the 7th star twin-blink on the two final tones
    ending = endingAt(seconds, { reduced });
    if (bookMark) {
      const glow = bookLightAt(seconds);
      if (glow || bookMark.style.opacity !== '0') {
        bookMark.style.opacity = String(Math.round(glow * 860) / 1000);
        const scale = reduced ? 1 : .9 + .16 * smooth((seconds - FRAMHALD.at + 3.3) / 3.3);
        bookMark.style.transform = 'translate(-50%, -50%) scale(' + scale + ')';
      }
    }
    if (rays) {
      const rayLevel = ending.core * (1 - 0.55 * ending.light);
      const rKey = `${Math.round(rayLevel * 1000) / 1000}|${reduced ? 0 : Math.round(seconds * 12)}`;
      if (rKey !== raysShown) {
        raysShown = rKey;
        rays.style.opacity = String(Math.round(rayLevel * 1000) / 1000);
        rays.style.transform = reduced ? 'none' : `rotate(${(seconds * 6).toFixed(1)}deg) scale(${(0.85 + 0.3 * ending.core).toFixed(3)})`;
      }
    }
    if (core) {
      const clearBook = homecoming ? bookLightAt(seconds) : 0;
      const level = String(Math.round(ending.core * (1 - .93 * clearBook) * 1000) / 1000);
      if (level !== coreShown) { coreShown = level; core.style.opacity = level; }
    }
    if (light) {
      // Leave the bedroom window time to shine before the final white-out.
      const veil = homecoming ? ending.light * ending.light : ending.light;
      const level = String(Math.round(veil * 1000) / 1000);
      if (level !== lightShown) { lightShown = level; light.style.opacity = level; }
    }
    if (card) {
      const level = String(Math.round(ending.word * 1000) / 1000);
      if (level !== cardShown) { cardShown = level; card.style.opacity = level; }
      const size = reduced ? 'none' : `scale(${Math.round(ending.scale * 1000) / 1000})`;
      if (size !== grown) { grown = size; card.style.transform = size; }
    }
    if (seventhBadge) {
      // Twin-blink of the lime-gold 7th star synced to the two tones of seventhTwo (TONES.at & +0.58 s) before black!
      const tSince = seconds - TONES.at;
      let bOp = 0, bScale = 0.7;
      if (tSince >= 0 && tSince < SONG.seventh.seconds) {
        const p1 = tSince < 0.75 ? Math.sin(Math.PI * clamp(tSince / 0.75, 0, 1)) : 0;
        const p2 = tSince >= 0.52 && tSince < 1.9 ? Math.sin(Math.PI * clamp((tSince - 0.52) / 1.38, 0, 1)) : 0;
        bOp = Math.max(p1, p2);
        bScale = reduced ? 1 : 0.72 + 0.42 * bOp;
      }
      const sKey = `${Math.round(bOp * 1000) / 1000}|${Math.round(bScale * 1000) / 1000}`;
      if (sKey !== seventhShown) {
        seventhShown = sKey;
        seventhBadge.style.opacity = String(Math.round(bOp * 1000) / 1000);
        seventhBadge.style.transform = reduced ? 'none' : `scale(${Math.round(bScale * 1000) / 1000})`;
      }
    }
    row(seconds);
    // the log
    if (stop.id !== seen.stop) { seen.stop = stop.id; log('stop', { id: stop.id }); }
    const named = stops.named;
    if (named && named !== seen.name) { seen.name = named; log('name', { text: named }); }
    for (const p of up) if (!seen.photos.has(p.id)) { seen.photos.add(p.id); log('photo', { id: p.id }); }
    for (const line of sung) if (!seen.lyrics.has(line.id)) { seen.lyrics.add(line.id); log('lyric', { id: line.id }); }
    if (!seen.card && seconds >= FRAMHALD.at) { seen.card = true; log('card', { text: CARD.text, until: FRAMHALD.at + FRAMHALD.seconds }); }
    if (!seen.tone && seconds >= TONES.at) { seen.tone = true; log('tone', { sample: 'seventhTwo' }); } // ride() plays it as this is heard
    if (!seen.moonTip && seconds >= MOON_RIDE.tip) { seen.moonTip = true; log('chime', { kind: 'moonTip' }); }
    if (!seen.starBloom && seconds >= ENDING.core.from) { seen.starBloom = true; log('chime', { kind: 'starBloom' }); }
    for (const cue of cues) {
      if (cue.played || seconds < cue.at) continue;
      cue.played = true;
      if (seconds - cue.at < .22) log('chime', { kind: cue.kind });
    }
    for (const cue of greetings.notes) {
      if (!cue.played && seconds >= cue.at) {
        cue.played = true;
        if (seconds - cue.at < .22) log('chime', { kind: 'memory', freq: cue.freq });
      }
    }
    now.stop = stop.id;
    now.text = sung;
    now.photos = up;
  }

  return {
    element: root,
    get photos() { return photos; },
    get second() { return second; },
    drawHome: homecoming?.draw,
    bows,
    frame,
    state: () => ({
      second, stop: now.stop, text: now.text, photos: now.photos, star: now.star, moon: now.moon, view, bow: bows.state(),
      sky: Object.fromEntries(ORDER.map(friend => [friend, { ...stops.places()[friend] }])),
      aurora, shine: skyShineOf(stops.places(), aurora), dance: bows.state().dance, spot: bows.state().spot,
      light: ending.light, core: ending.core, word: ending.word, book: bookAt(second),
    }),
    dispose() {
      for (const ticket of tickets) loading.delete(ticket);
      tickets.clear();
      touchMagic?.dispose();
      greetings.dispose();
      homecoming?.dispose();
      traveller.dispose();
      particles.dispose();
      bows.dispose();
      stops.dispose();
      photos?.dispose();
      text?.dispose();
      root?.remove?.();
      page?.classList?.remove(BOOK.page);
      page?.style?.removeProperty?.(BOOK.level);
      star.ride(null);
      moth?.ride?.(null);
      night?.aurora?.(0, 0);
      night?.shoot?.([]);
      if (moon) {
        c.rideMoon = null;
        const k = moon.acts.indexOf(tip);
        if (k >= 0) moon.acts.splice(k, 1);
        moon.face.sprite.visible = true;
        moon.face.overlay.visible = true;
        moon.update(c.s.time);
      }
      // the drawings back at their party places, Egill back in the light where the festival lifted him
      const skyStars = c.skyStars ?? null;
      if (skyStars) {
        skyStars.gather(partyPlace, { seconds: 0, span: SKY.party.span });
        skyStars.update(world.camera, c.s.time);
      }
      for (const friend of ORDER) {
        try {
          if (!skyStars) hand.constellations?.place(friend, { ...partyPlace(friend), span: SKY.party.span });
          hand.constellations?.set(friend, { drawn: 1, level: 1 });
        } catch { /* not in the sky */ }
      }
      seat.copy(home.at);
      holder.heading = home.heading;
      world.director?.stop?.();
    },
  };
}

/**
 * The festival's last scene, and the book tile's whole show (hatid.js `lifted`): the owner's song made, held with the game's sound
 * and started as the ride takes over; every frame frame(s.time - c.rideStart), after the festival's own frames (scene 4's and the
 * sky's: this one's task is begun after theirs); c.rideLog hears each thing as it comes ({ type, at } in the song's seconds:
 * 'stop' { id }, 'name' { text }, 'photo' { id }, 'lyric' { id } as each sung line's first word comes, 'card' { text, until },
 * 'tone', 'black'). It ends at RIDE.seconds with the screen black.
 */
/**
 * (Task 9) What the ride draws that the festival never has, built before it with nothing drawn: a throwaway set of the six's
 * drawings (their glints: a bow's loose lights, first lit at the first stop), of the night sky (its northern lights, first up with
 * all six) and of the fireflies' spot at Mosi's stop (a ring and its lights), out of any scene, handed to three's
 * renderer.compileAsync (which links them off the frame, as warmParty's are) and let go once it has stopped waiting on them. The
 * festival calls it behind its start button (chapter.later), the tile behind its black. c.rideWarm { at, done, settled }.
 * `whole`: the tile's, once asLifted has set the festival from the lift: the whole scene is handed too (the page's warm-up draws
 * only the start shot, and the ride flies over ground, cloud sea, moon and crowd it never framed), once the files the scene waits
 * on are in (the moth's model; not the song's), and the page waits for it (world.loading) before the tile plays.
 */
export function warmRide(c, { whole = false } = {}) {
  const { world } = c;
  const renderer = world.renderer;
  if (c.rideWarm || !renderer?.compileAsync || !world.scene || !world.camera) return c.rideWarm ?? null;
  const group = new THREE.Group();
  group.name = 'Ferðin: the ride warmed';
  const into = { scene: group };
  const made = [];
  const skin = travellerSkin(c.egill?.raw);
  if (skin) {
    const preview = skin.mesh.clone(false);
    preview.material = skin.material;
    group.add(preview);
    made.push(skin);
  }
  for (const make of [
    () => createConstellations(into, { capacity: 1 }),
    () => createNightSky(into, { count: 8 }),
    () => createRings(into, { capacity: 1, name: 'Ferðin warm spot' }),
    () => createLightPoints(into, { capacity: 1, name: 'Ferðin warm fireflies' }),
  ]) {
    try { made.push(make()); } catch { /* one that cannot be made here is made as the ride draws it */ }
  }
  const free = () => { for (const part of made) { try { part.dispose?.(); } catch { /* gone */ } } group.clear(); };
  const warm = { at: c.s?.time ?? 0, done: false };
  const compile = root => renderer.compileAsync(root, world.camera, world.scene);
  // the whole scene once the files it waits on are in (the moth's model), but not the song's (it has no shader)
  const waiting = whole ? [...(world.loading ?? [])].filter(p => p !== c.ridePrepared?.ticket) : [];
  const scene = whole ? Promise.allSettled(waiting).then(() => compile(world.scene)) : null;
  if (renderer.isWebGLRenderer) warm.homecoming = createHomecoming(world);
  warm.settled = Promise.all([compile(group), scene, warm.homecoming?.warm(c.moth)])
    .then(() => { warm.done = true; free(); }, () => { warm.done = true; free(); });
  if (whole) {
    const loading = (world.loading ??= new Set());
    loading.add(warm.settled);
    warm.settled.then(() => loading.delete(warm.settled));
  }
  c.rideWarm = warm;
  return warm;
}

/** (Task 9) Seconds the page waits at most for the song's file before the tile plays (world.loading): a slow network starts it late, not never. */
const SONG_WAIT = 10;

/**
 * (Task 9) The ride's sound made ready before it is wanted: the owner's song made (its <audio> element asks for its file at once,
 * preload 'auto') and held with the game's sound, and the seventh star's two last tones (SAMPLES.seventhTwo) fetched. The festival
 * calls it as its scene 4 begins, a minute before the ride; the tile behind its black, where the page waits for the song's file
 * (world.loading, as main.js does before the tile plays; at most SONG_WAIT s). Silent until ride() plays it. Once per ride:
 * ride() takes what is made (c.ridePrepared) or makes it then.
 */
export function prepareRide(s, c) {
  const { world } = c;
  if (c.ridePrepared) return c.ridePrepared;
  const clock = world.clock ?? { get time() { return s.time; } };
  const make = world.sound?.createElement ?? null;
  let element = null;
  const song = createSong({
    context: world.sound?.context ?? null, output: world.sound?.output ?? null, clock, src: SONG.src, base: SONG_BASE,
    speaking: () => Boolean(world.sound?.speaking),
    ...(make ? { createElement: () => (element = make()) } : {}),
  });
  // held with the game's sound (a book open, a hidden tab): its playhead and the ride's second stand still and go on together
  const release = world.sound?.hold?.(song) ?? null;
  song.setLevel(SONG.level, 0);
  preloadSamples(world.sound?.context ?? null, ['seventhTwo']);
  // the page waits for enough of the file to begin (canplay), or for its failure, or SONG_WAIT s
  if (element) {
    const loading = (world.loading ??= new Set());
    const waiting = new Promise(resolve => {
      if (element.readyState >= 3) { resolve(); return; }
      const done = () => resolve();
      element.addEventListener?.('canplay', done, { once: true });
      element.addEventListener?.('error', done, { once: true });
      setTimeout(done, SONG_WAIT * 1000);
    });
    loading.add(waiting);
    waiting.then(() => loading.delete(waiting));
    c.ridePrepared = { song, release, element, ticket: waiting };
    return c.ridePrepared;
  }
  c.ridePrepared = { song, release, element };
  return c.ridePrepared;
}

export function* ride(s, c, hand) {
  const { world } = c;
  // (Task 9) on the frame's own time, in this same frame: the festival hands over at a wait's exact deadline, a part of a frame
  // after the frame began, so its ride's seconds fell between the tile's (and between the song's, which counts from the frame)
  yield s.until(() => true);
  c.log?.({ type: 'ride', lifted: hand?.lifted ?? null });
  const doc = world.page ?? globalThis.document ?? null;
  const { song, release } = prepareRide(s, c);
  c.ridePrepared = null; // a song plays once: the next ride ("Aftur") makes its own
  c.rideStart = s.time;
  c.rideLog = [];
  c.rideSong = song;
  if (world.chapter?.id === 'hatid') {
    s.after(EPILOGUE_AT, () => s.say('narrator', { text: titleOf('ferdin'), audio: titleVoice('ferdin') },
      { caption: false, listen: false, hold: 0 }));
  }
  // (Task 9) not while a capture seeks (?t=): its element would play on, unheard but busy, under the frozen playhead and be pulled
  // back to it again and again until the tap that lets the game go on (a stutter on a page that may sound before a touch); it starts
  // on the first frame that plays, on the ride's second there
  let begun = !s.seeking;
  if (begun) song.play(0);
  const chimes = createRideChimes({
    context: world.sound?.context ?? null,
    output: world.sound?.output ?? null,
    reduced: Boolean(world.reduced ?? c.reduced),
  });
  const second = () => s.time - c.rideStart;
  const made = createRide(c, hand, {
    doc, reduced: Boolean(world.reduced ?? c.reduced),
    onTouchChime: xNorm => { if (!s.seeking && !world.clock?.paused) chimes.touch(xNorm); },
    log: (type, extra) => {
      if (type === 'chime') {
        if (!s.seeking) {
          if (extra?.kind === 'moonTip') chimes.moonTip();
          else if (extra?.kind === 'starBloom') chimes.starBloom();
          else if (extra?.kind === 'heartbeat') chimes.heartbeat();
          else if (extra?.kind === 'door') chimes.door();
          else if (extra?.kind === 'memory') chimes.memory(extra.freq);
        }
        return;
      }
      c.rideLog.push({ type, at: second(), ...extra });
      if (type === 'tone') s.sfx('seventhTwo', { rate: 1 });
    },
  });
  c.ride = made;
  let running = true;
  made.frame(0);
  s.after(0, function* rideFrames() {
    while (running && !c.ended) {
      if (!begun && !s.seeking) { begun = true; song.play(second()); }
      if (!release) song.update(); // nothing holds it (no page): its frame is the scene's
      made.frame(second());
      yield;
    }
  });
  try {
    yield s.until(() => second() >= RIDE.seconds - BLACK - 1e-9);
    s.fade(1, BLACK);
    yield s.until(() => second() >= RIDE.seconds - 1e-9);
    yield s.fade(1, 0);
    c.rideLog.push({ type: 'black', at: second() });
  } finally {
    running = false;
    chimes.dispose();
    made.dispose();
    c.ride = null;
    song.stop(0.2);
    release?.();
  }
}

/** A frame of the ride as the tests compare it: where Egill and the lens are, the sky's ladder, the song's words, the photographs, the stop. */
export function rideFrame(c) {
  const made = c?.ride;
  if (!made) return null;
  const { world } = c;
  const state = made.state();
  const rig = world.director?.rig ?? null;
  return {
    second: state.second, stop: state.stop,
    egill: world.actors.get('egill').root.position.toArray(),
    camera: { position: world.camera.position.toArray(), target: rig?.target.toArray() ?? null, fov: rig?.fov ?? null },
    sky: Object.fromEntries(ORDER.map(friend => [friend, { azimuth: state.sky[friend].azimuth, elevation: state.sky[friend].elevation, level: state.sky[friend].level }])),
    text: state.text, photos: state.photos,
    // (Task 6) each friend's Head, Neck and Tail1 in the world, and the light beyond her drawing's stars
    bones: Object.fromEntries(ORDER.map(friend => [friend, bonesOf(world.actors.get(friend), ['Head', 'Neck', 'Tail1'])])),
    // (Task 9) and the same bones in her root's own frame, where each friend stands, and her heading
    local: Object.fromEntries(ORDER.map(friend => {
      const actor = world.actors.get(friend);
      const bones = bonesOf(actor, ['Head', 'Neck', 'Tail1']);
      if (actor) actor.root.updateWorldMatrix(true, false);
      return [friend, Object.fromEntries(Object.entries(bones).map(([name, p]) => [name, actor.root.worldToLocal(new THREE.Vector3(...p)).toArray()]))];
    })),
    roots:Object.fromEntries(ORDER.map(friend => [friend, [...(world.actors.get(friend)?.root.position.toArray() ?? []), world.actors.get(friend)?.heading ?? null]])),
    shine: Object.fromEntries(ORDER.map(friend => [friend, shineOf(c.figures ?? null, friend)])),
  };
}
/** Bones of an actor by name, each its world place: { name: [x, y, z] }. */
function bonesOf(actor, names) {
  const out = {};
  actor?.model.traverse(o => { if (o.isBone && names.includes(o.name) && !out[o.name]) out[o.name] = o.getWorldPosition(new THREE.Vector3()).toArray(); });
  return out;
}
/** A drawing's light beyond its stars as plain numbers (null where it has none). */
function shineOf(figures, friend) {
  try {
    const { points, glints } = figures.shineOf(friend);
    return { points: points ? Array.from(points, v => Math.round(v * 1e6) / 1e6) : null, glints: glints.map(g => JSON.stringify(g, (k, v) => (typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v))) };
  } catch { return null; }
}

// Ferðin til baka's stops: the journey backwards, one stop to each section of the owner's song (spec §2 and §3). A stop runs from the
// bar line before its section's first sung word to the next stop's; the ride's start from 0, its end to the end of the ride. Pure data
// and helpers first; then the sky's ladder of constellations and the stops on the screen in grey (the bows, the models coming alive
// and Egill's answers come in the stops' own tasks).
//
//   ORDER            the six friends as the ride meets them: the journey's order (engine/scene/journal-data.js FRIENDS) reversed
//   STOPS            [{ id, section, kind, friend?, name?, from, to }]; kind is start, friend, tracks, mosi, all or end
//   stopOf(id)       a stop by its id (null if none)
//   stopAt(seconds)  { stop, index, bar, bars }: the stop a second is in, the bars into it (fractional) and the bars it has
//
//   STOP_LOOK        'lines' (her drawing alone lights up) or 'model' (her model stands in it, tinted her hue): the owner picks from
//                    the grey stills; 'lines' ships until he has, 'model' is seen with ?ferdin=model
//   VIEW             the middle of the lens's view through the friends' stops: the seventh star's azimuth, and up
//   LADDER           degrees: rung (from one constellation to the next up the sky), lean (the ladder's own middle, right of the
//                    view's) and side (left or right of that, sides in turn from Grameðla on the right), eye (the stop's own
//                    over the view's middle), span (its size)
//   ALL              the last stop, all six at once, by the screen's shape: upright right, left and rows (degrees of sky from the
//                    view's middle); wide each friend's own star in the view's flat picture (degrees right and up of its middle); span
//   climbAt(seconds) 0 to 6: how many rungs Egill has risen; k as ORDER[k]'s stop starts (eased over the two bars before it),
//                    between 1 and 2 through the tracks, 6 from Mosi's stop on (all six below)
//   skyPlaceOf(friend, seconds, aspect = 1.6)  { azimuth, elevation, span, level }: her constellation (her own star) on the sky and
//                    its light; the screen's shape tells only where the six stand together
//   BELOW, belowAt(s)  (Task 8) the six fade below in the outro: { bars, drop, from, to }, and 0 to 1 how far they have gone
//   PARTS            a friend's stop in bars (negative: from its end): alive, name, wave, leave
//   BOWS             { friend: { bars: [from, to] } }: her bow, in bars from her stop's bar line (ferdin-bows.js does it)
//   stopState(seconds)  { stop, friend, alive, name, bow, wave }: pure (bow 0 to 1 through BOWS[friend].bars, 1 after it); in Mosi's
//                    stop `name` is his name's (MOSI.bars)
//   MOSI             { name, colour, bars }: Mosi's name in his stop (the owner's "Já, nafnið birtist", 2026-12-08), in his own green
//                    (the festival's light of him, hatid-stage.js OTHER_COLOURS), from `bars` [from, to] of his stop (to: from its end)
//   fromView(x, y)   a place in the view's own flat picture (degrees right and up of VIEW's middle) on the sky
//   createStops(c, hand, { doc, aspect, reduced, layout, look, shift })  { element, update(seconds), state(), dispose() }
import { BARS, barAt, secondsAtBar, pulseAt, sectionOf, RIDE_SECONDS } from './ferdin-score.js';
import { SONG } from './ferdin-song.js';
import { FRIENDS, STAR_SVG } from '../engine/scene/journal-data.js';

export const ORDER = ['gramedla', 'sloedla', 'flugedla', 'thorsedla', 'uggedla', 'kambedla'];

const nameOf = key => FRIENDS.find(friend => friend.key === key).name;
const PLAN = [
  { id: 'upphaf', section: 'intro', kind: 'start' },
  { id: 'gramedla', section: 'verse1a', kind: 'friend' },
  { id: 'sloedla', section: 'verse1b', kind: 'friend' },
  { id: 'sporin', section: 'pre1', kind: 'tracks' },
  { id: 'flugedla', section: 'chorus1', kind: 'friend' },
  { id: 'thorsedla', section: 'verse2', kind: 'friend' },
  { id: 'uggedla', section: 'pre2', kind: 'friend' },
  { id: 'kambedla', section: 'chorus2', kind: 'friend' },
  { id: 'mosi', section: 'bridge', kind: 'mosi' },
  { id: 'allir', section: 'chorus3', kind: 'all' },
  { id: 'endir', section: 'outro', kind: 'end' },
];

const fromOf = section => (section === 'intro' ? 0 : BARS[sectionOf(section).bar]);

export const STOPS = PLAN.map((stop, i) => ({
  ...stop,
  ...(stop.kind === 'friend' ? { friend: stop.id, name: nameOf(stop.id) } : {}),
  ...(stop.kind === 'mosi' ? { name: 'Mosi' } : {}),
  from: fromOf(stop.section),
  to: i + 1 < PLAN.length ? fromOf(PLAN[i + 1].section) : RIDE_SECONDS,
}));

export const stopOf = id => STOPS.find(stop => stop.id === id) ?? null;

export function stopAt(seconds) {
  let index = 0;
  while (index + 1 < STOPS.length && seconds >= STOPS[index + 1].from) index++;
  const stop = STOPS[index];
  return { stop, index, bar: barAt(seconds) - barAt(stop.from), bars: barAt(stop.to) - barAt(stop.from) };
}

// ---------------------------------------------------------------------------------------------
// The sky's ladder (spec §2: the six constellations hang in the sky and Egill passes them, Grameðla first). The sky hangs from the
// lens, so nothing on it is passed by flying: the ladder is the six set one over another, and as Egill rises a rung the whole ladder
// comes a rung down the sky. The stop's own drawing stands a little over the middle of the view, the one before it a rung below on
// the other side, the next a rung above. This file has no three.js (tools read its data): angles are numbers, in degrees.
export const STOP_LOOK = 'lines';
/** The view's middle through the friends' stops: hatid-route.js SKY.seventh's azimuth (tests/ferdin.test.mjs holds them equal). */
export const VIEW = { azimuth: 45, elevation: 30 };
// (Set by eye from the grey stills: a drawing lies to the left of its own star, her head, and the photographs stand left and right
// of the view's middle, so the ladder leans `lean` degrees right of the middle and its sides are only `side` either way of that: a
// drawing then lies whole between the photographs, over Egill. The plan's first value was side 15 and no lean: the right ones' heads
// and the left ones whole were then behind the photographs.)
export const LADDER = { rung: 30, side: 3, lean: 8, eye: 16, span: 20 };
// All six at once (the last stop): three a side of the big photograph, in rows over one another, each side's stars so far out that
// its drawings lie clear of the photograph (first values: the stop's own task makes them dance). Upright: right, left and rows in
// degrees of sky from the view's middle. Wide the frame is low, and a row set high on the sky and far to the side leaves it by its top
// (the lens looks up, so the sky's rows bend up toward the frame's corners): there each friend's own star has its place in the
// view's own flat picture, degrees right and up of its middle (VIEW), so the two columns stand straight on the screen and every
// drawing whole inside it, under the frame's top and over the chorus line.
export const ALL = {
  wide: { span: 13, stars: { gramedla: [38, -8], sloedla: [-28, -9.5], flugedla: [36, 9.5], thorsedla: [-27.5, 7.5], uggedla: [37, 27], kambedla: [-28, 20] } },
  upright: { span: 13, right: 37, left: -24, rows: [-6, 11, 28] },
};
/** A place in the view's own flat picture (degrees right and up of VIEW's middle) on the sky: { azimuth, elevation }. */
export function fromView(x, y) {
  const a = VIEW.azimuth * rad, e = VIEW.elevation * rad;
  const tx = Math.tan(x * rad), ty = Math.tan(y * rad);
  // the view's middle, its right (east) and its up (north), as engine/constellations.js lays a drawing about its own star
  const d = [
    Math.cos(e) * Math.cos(a) - Math.sin(a) * tx - Math.sin(e) * Math.cos(a) * ty,
    Math.sin(e) + Math.cos(e) * ty,
    Math.cos(e) * Math.sin(a) + Math.cos(a) * tx - Math.sin(e) * Math.sin(a) * ty,
  ];
  return { azimuth: Math.atan2(d[2], d[0]) / rad, elevation: Math.atan2(d[1], Math.hypot(d[0], d[2])) / rad };
}
/** Where a friend's own star stands with all six, on a screen of that shape: { azimuth, elevation, span }. */
function allOf(friend, aspect) {
  if (aspect >= 1) return { ...fromView(...ALL.wide.stars[friend]), span: ALL.wide.span };
  const k = ORDER.indexOf(friend);
  const elevation = VIEW.elevation + ALL.upright.rows[k >> 1];
  return { azimuth: VIEW.azimuth + (k % 2 === 0 ? ALL.upright.right : ALL.upright.left) / Math.cos(elevation * rad), elevation, span: ALL.upright.span };
}
export const PARTS = { alive: [0, 1], name: [1, -1], wave: [-3, -2], leave: [-1, 0] };
/**
 * Mosi's name (Task 7): as a friend's comes and goes, but from his stop's third bar (the bridge's first line stands in the wide
 * screen's top band until then) to the bar before its end. No star beside it: he has no constellation.
 */
export const MOSI = { name: 'Mosi', colour: '#5fae5a', bars: [3, -1] };
/**
 * Each friend's bow (spec §3, 4), bars from her stop's bar line, ending before Egill waves (PARTS.wave): Grameðla roars and nods,
 * Slóeðla blows her horn, Flugeðla flies once round Egill (the long chorus: the lap is six bars of it), Þórseðla's head goes all
 * the way down and comes up on "lyftir haus" (so it begins half a bar into her stop: her lowerHead takes 4.5 s to the ground),
 * Uggeðla waves her sail and catches a fish, Kambeðla lights her plates one row a beat and holds them lit through Egill's wave.
 */
export const BOWS = {
  gramedla: { bars: [1, 5] },
  sloedla: { bars: [1, 5] },
  flugedla: { bars: [3.5, 11] },
  thorsedla: { bars: [0.5, 6] },
  uggedla: { bars: [1, 5] },
  kambedla: { bars: [1.5, 11] },
};
// A drawing that is not the stop's own; how far up or down the ladder one is still seen (rungs: whole inside `far - fade`, gone at
// `far`: the neighbours a rung off are seen, and one a rung and a half off, as two are all through the tracks, is gone rather than
// left half out of the frame); how long the name takes to come and go (s)
const DIM = 0.35;
const RANGE = { far: 1.5, fade: 0.5 };
const NAME_FADE = 0.4;
const rad = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = x => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const mix = (a, b, k) => a + (b - a) * k;
const twoBefore = seconds => secondsAtBar(barAt(seconds) - 2);
/** 1 on every second beat, falling to the next but one; 0 outside the bars (pulseAt at half the pace: never over two swells a second). */
const halfPulseAt = seconds => (pulseAt(seconds) > 0 ? Math.exp(-2 * (((barAt(seconds) * 4) / 2) % 1)) : 0);

const CLIMB = [
  ...ORDER.map((friend, k) => ({ at: stopOf(friend).from, value: k })),
  { at: stopOf('sporin').from, value: 1.5 }, // between Slóeðla and Flugeðla: he floats on between constellations
  { at: stopOf('mosi').from, value: ORDER.length }, // past them all
].sort((a, b) => a.at - b.at).map(key => ({ ...key, start: twoBefore(key.at) }));

export function climbAt(seconds) {
  let climb = 0, before = 0;
  for (const key of CLIMB) {
    climb += (key.value - before) * smooth((seconds - key.start) / (key.at - key.start));
    before = key.value;
  }
  return climb;
}

/** How alive a friend's drawing is (0 to 1): up over her stop's first bar, down over its last. */
function aliveOf(friend, seconds) {
  const stop = stopOf(friend);
  if (!(seconds >= stop.from) || seconds >= stop.to) return 0;
  const bar = barAt(seconds) - barAt(stop.from);
  const bars = barAt(stop.to) - barAt(stop.from);
  const up = smooth((bar - PARTS.alive[0]) / (PARTS.alive[1] - PARTS.alive[0]));
  const down = smooth((bars + PARTS.leave[1] - bar) / (PARTS.leave[1] - PARTS.leave[0]));
  return Math.min(up, down);
}
const ALLIR = stopOf('allir');
const ENDIR = stopOf('endir');
/** All six together: 0 to 1 over the two bars before the last stop; `sunk`: 0 to 1 over the outro's first two bars (they dim below). */
const togetherAt = seconds => smooth((seconds - twoBefore(ALLIR.from)) / (ALLIR.from - twoBefore(ALLIR.from)));
const sunkAt = seconds => smooth((seconds - ENDIR.from) / (secondsAtBar(barAt(ENDIR.from) + 2) - ENDIR.from));
/**
 * (Task 8) The six fade below as the seventh star grows: from the outro's bar `bars[0]` to its bar `bars[1]` each drawing goes down
 * the sky `drop` degrees and out (its light from the dim of `sunk` to nothing over the first `out` of that span, so a drawing is
 * faint before it reaches the frame's edge). `from` and `to` are those bars' seconds.
 */
export const BELOW = (() => {
  const bars = [1, 6];
  return { bars, drop: 14, out: 0.6, from: secondsAtBar(barAt(ENDIR.from) + bars[0]), to: secondsAtBar(barAt(ENDIR.from) + bars[1]) };
})();
export const belowAt = seconds => smooth((seconds - BELOW.from) / (BELOW.to - BELOW.from));

export function skyPlaceOf(friend, seconds, aspect = 16 / 10) {
  const k = ORDER.indexOf(friend);
  const side = k % 2 === 0 ? 1 : -1; // Grameðla on the right, then in turn
  const rung = k - climbAt(seconds);
  const seen = smooth((RANGE.far - Math.abs(rung)) / RANGE.fade);
  const ladder = {
    azimuth: VIEW.azimuth + (LADDER.lean + side * LADDER.side) / Math.cos((VIEW.elevation + LADDER.eye) * rad),
    elevation: clamp(VIEW.elevation + LADDER.eye + rung * LADDER.rung, -85, 85),
    span: LADDER.span,
    level: seen * (DIM + (1 - DIM) * aliveOf(friend, seconds)),
  };
  const together = togetherAt(seconds);
  if (together <= 0) return ladder;
  const below = belowAt(seconds);
  const at = allOf(friend, aspect);
  const out = smooth((seconds - BELOW.from) / ((BELOW.to - BELOW.from) * BELOW.out)); // the light goes before they have gone far
  const all = { ...at, elevation: at.elevation - BELOW.drop * below, level: mix(1, DIM, sunkAt(seconds)) * (1 - out) };
  return {
    azimuth: mix(ladder.azimuth, all.azimuth, together), elevation: mix(ladder.elevation, all.elevation, together),
    span: mix(ladder.span, all.span, together), level: mix(ladder.level, all.level, together),
  };
}

/** The stop a second is in and how far its parts have come: pure. `bow`: 0 to 1 through her BOWS bars (and 1 after them). */
export function stopState(seconds) {
  const { stop, bar, bars } = stopAt(seconds);
  const named = ([from, to]) => {
    const nameFrom = secondsAtBar(barAt(stop.from) + from);
    const nameTo = secondsAtBar(barAt(stop.to) + to);
    return Math.min(smooth((seconds - nameFrom) / NAME_FADE), smooth((nameTo - seconds) / NAME_FADE));
  };
  if (stop.kind === 'mosi') return { stop: stop.id, friend: null, alive: 0, name: named(MOSI.bars), bow: 0, wave: 0 };
  if (stop.kind !== 'friend') return { stop: stop.id, friend: null, alive: 0, name: 0, bow: 0, wave: 0 };
  const name = named(PARTS.name);
  const wave = bar >= bars + PARTS.wave[0] && bar < bars + PARTS.wave[1] ? 1 : 0;
  const [from, to] = BOWS[stop.friend].bars;
  const bow = clamp((bar - from) / (to - from), 0, 1);
  return { stop: stop.id, friend: stop.friend, alive: aliveOf(stop.friend, seconds), name, bow, wave };
}

/**
 * The stops on the screen, in grey: the six constellations on their ladder (hand.constellations; the six stars with them where the
 * festival's are at hand, c.skyStars), the stop's own lit and breathing on the song's beat, the others dim; and the friend's name
 * (div.ferdin-nafn in `layout.name`, her hue, the journal's star beside it); in Mosi's stop his (`mosiName`, Task 7); the tracks
 * show none. `home`
 * ({ placeOf(friend), span }) is where dispose() puts the drawings back; `look` 'model' stands her model in her drawing while it
 * is alive, tinted her hue with `tint` (chapter 6's createTint) and side on to the lens: a stand-in for the stops' own task, seen
 * only when asked for. `shift(friend, seconds, place)`, if given, may move a drawing off its ladder place (Flugeðla's lap: the bows,
 * ferdin-bows.js), the star with it. No friend makes a sound.
 */
export function createStops(c, hand, { doc, aspect = 16 / 10, reduced = false, layout = null, look = STOP_LOOK, home = null, tint = null, shift = null } = {}) {
  const figures = hand?.constellations ?? null;
  const skyStars = c?.skyStars ?? null;
  const sprites = skyStars?.stars ?? {};
  const element = doc.createElement('div');
  element.className = 'ferdin-nafn';
  element.setAttribute('aria-hidden', 'true');
  const [x, y, w, h] = layout?.name ?? (aspect >= 1 ? [0.25, 0.05, 0.5, 0.13] : [0.1, 0.04, 0.8, 0.09]);
  Object.assign(element.style, { left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%`, opacity: '0' });
  const star = doc.createElement('span');
  star.className = 'ferdin-nafn-stjarna';
  star.innerHTML = STAR_SVG;
  const word = doc.createElement('span');
  element.append(star, word);
  // Mosi's name (Task 7): the same look and the same coming and going, his own green, no star, in its own place on each screen
  // (layout.mosi: wide where a friend's is; upright under the big photograph, the top band being the bridge's lines')
  const mosiName = doc.createElement('div');
  mosiName.className = 'ferdin-nafn ferdin-nafn-mosi';
  mosiName.setAttribute('aria-hidden', 'true');
  const [mx, my, mw, mh] = layout?.mosi ?? layout?.name ?? [x, y, w, h];
  Object.assign(mosiName.style, { left: `${mx * 100}%`, top: `${my * 100}%`, width: `${mw * 100}%`, height: `${mh * 100}%`, opacity: '0', color: MOSI.colour });
  mosiName.textContent = MOSI.name;
  let named = null, shown = '', mosiShown = '', starShown = '';
  let state = stopState(0);
  const places = {};
  const placeOf = friend => places[friend];

  // 'model': her own model up in her drawing, as big as the drawing and turned as it was traced (seen from her right side, her
  // root where the drawing has it): the drawing's own map from her root's frame to the sky (constellations.skyOf) says where
  let stood = null;
  function unstand() {
    if (!stood) return;
    const { actor, at, heading, shade } = stood;
    shade?.dispose?.();
    actor.root.rotation.set(0, 0, 0);
    actor.place(at[0], at[1], heading);
    stood = null;
  }
  const wayOf = ({ azimuth, elevation }) => [Math.cos(elevation * rad) * Math.cos(azimuth * rad), Math.sin(elevation * rad), Math.cos(elevation * rad) * Math.sin(azimuth * rad)];
  function stand(friend, alive) {
    if (stood && stood.friend !== friend) unstand();
    const actor = friend ? c?.[friend]?.raw : null;
    if (!actor || !figures || !(alive > 0)) { unstand(); return; }
    const hue = FRIENDS.find(f => f.key === friend).colour;
    stood ??= { friend, actor, at: [actor.root.position.x, actor.root.position.z], heading: actor.heading, shade: tint?.(actor.model, { colour: hue, white: '#ffffff' }) ?? null };
    const camera = c.world.camera.position;
    // (this file has no three.js: a point of her frame is all skyOf reads through `dot`, and the model's own classes make the turn)
    const origin = wayOf(figures.skyOf(friend, { dot: () => 0 }));
    const over = wayOf(figures.skyOf(friend, { dot: v => v.y }));
    const perMetre = Math.acos(clamp(origin[0] * over[0] + origin[1] * over[1] + origin[2] * over[2], -1, 1)); // radians a metre of her
    const distance = 1 / Math.tan(Math.max(perMetre, 1e-4));
    actor.root.position.set(camera.x + origin[0] * distance, camera.y + origin[1] * distance, camera.z + origin[2] * distance);
    // her nose to the right of the view, her back up the screen, her right side to the lens
    const a = places[friend].azimuth * rad;
    const Vector = actor.root.position.constructor, Matrix = actor.root.matrix.constructor;
    const east = new Vector(-Math.sin(a), 0, Math.cos(a));
    const toLens = new Vector(-origin[0], -origin[1], -origin[2]);
    const north = new Vector().crossVectors(toLens, east).normalize();
    east.crossVectors(north, toLens).normalize();
    actor.root.quaternion.setFromRotationMatrix(new Matrix().makeBasis(east, north, toLens));
    stood.shade?.set(0.55 * alive, 1);
  }

  return {
    element,
    update(seconds) {
      state = stopState(seconds);
      const beat = reduced ? 0 : halfPulseAt(seconds);
      const held = seconds >= SONG.held.from && seconds < SONG.held.to ? 1 : 0; // the last "skóginn": all six at their brightest
      for (const friend of ORDER) places[friend] = shift ? shift(friend, seconds, skyPlaceOf(friend, seconds, aspect)) : skyPlaceOf(friend, seconds, aspect);
      if (skyStars) {
        skyStars.gather(placeOf, { seconds: 0, span: LADDER.span });
        skyStars.update(c.world.camera, c.s.time);
      }
      for (const friend of ORDER) {
        const p = places[friend];
        try {
          figures?.place(friend, p);
          p.breath = clamp((p.level - DIM) / (1 - DIM), 0, 1) * Math.max(beat, held);
          figures?.set(friend, { drawn: 1, level: p.level, breath: p.breath });
        } catch { /* not in the sky */ }
        const sprite = sprites[friend]?.sprite;
        if (sprite) sprite.material.opacity *= p.level; // her own star dims with her drawing
      }
      if (look === 'model') stand(state.friend, state.alive);
      if (state.friend && state.friend !== named && state.name > 0) {
        named = state.friend;
        const { name, colour } = FRIENDS.find(f => f.key === named);
        word.textContent = name;
        element.style.color = colour;
      }
      const mosi = state.stop === 'mosi' ? state.name : 0;
      const mosiScale = reduced ? 1 : 0.92 + 0.08 * mosi + 0.02 * beat * mosi;
      const mosiLevel = `${Math.round(mosi * 1000) / 1000}|${Math.round(mosiScale * 1000) / 1000}`;
      if (mosiLevel !== mosiShown) {
        mosiShown = mosiLevel;
        mosiName.style.opacity = String(Math.round(mosi * 1000) / 1000);
        mosiName.style.transform = reduced ? 'none' : `translateY(${Math.round((1 - mosi) * 18)}%) scale(${Math.round(mosiScale * 1000) / 1000})`;
      }
      const nameAlpha = state.stop === 'mosi' ? 0 : state.name;
      const nameScale = reduced ? 1 : 0.92 + 0.08 * nameAlpha;
      const level = `${Math.round(nameAlpha * 1000) / 1000}|${Math.round(nameScale * 1000) / 1000}`;
      if (level !== shown) {
        shown = level;
        element.style.opacity = String(Math.round(nameAlpha * 1000) / 1000);
        element.style.transform = reduced ? 'none' : `translateY(${Math.round((1 - nameAlpha) * 18)}%) scale(${Math.round(nameScale * 1000) / 1000})`;
      }
      if (!reduced && nameAlpha > 0) {
        const sScale = 0.65 + 0.35 * nameAlpha + 0.10 * beat;
        const sRot = -28 * (1 - nameAlpha) + 6 * Math.sin(seconds * 2.2);
        const sKey = `${Math.round(sScale * 100)}|${Math.round(sRot * 10)}`;
        if (sKey !== starShown) {
          starShown = sKey;
          star.style.transform = `scale(${Math.round(sScale * 1000) / 1000}) rotate(${Math.round(sRot * 10) / 10}deg)`;
        }
      }
    },
    state: () => ({ ...state }),
    /** Where the ladder has each drawing now, and its light: { friend: { azimuth, elevation, span, level } }. */
    places: () => places,
    get named() { return state.name > 0 ? (state.stop === 'mosi' ? MOSI.name : word.textContent) : null; },
    /** Mosi's name on the page (put beside `element` by the ride). */
    mosiName,
    dispose() {
      unstand();
      element.remove?.();
      mosiName.remove?.();
      if (home) {
        if (skyStars) {
          skyStars.gather(home.placeOf, { seconds: 0, span: home.span });
          skyStars.update(c.world.camera, c.s.time);
        }
        for (const friend of ORDER) {
          try {
            if (!skyStars) figures?.place(friend, { ...home.placeOf(friend), span: home.span });
            figures?.set(friend, { drawn: 1, level: 1 });
          } catch { /* not in the sky */ }
        }
      }
    },
  };
}

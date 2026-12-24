// Chapter 4's flight on Flugeðla's back (spec 5): beats A to G in 170 s, as a film for a child who touches nothing.
//
//   yield* theFlight(s, c);   // c: { world, flugedla, egill, mosi, route, flier, camera, sounds, say, speaking, mark }
//                             // c.say and c.speaking: kafli4-flight-play.js lineQueue
//
// Two things run side by side. The frames put her where the flight is at its own time (the flier: engine/flier.js) with Egill on her
// back, and let the wind bed follow her speed, bank and the water under her. The beats cut the shots (engine/camera/flight-camera.js),
// say the lines, run Mosi's two cameos and the slow second at the crest of the falls. Everything is timed from the flight's start,
// so the big moments come at their times whatever the frame rate, a pause holds them (the game clock stands still) and a seek
// lands on them. Under reduced motion the orbit is the still vista and there is no slow second.
//
// From the crest of E to the end the far land shows round the valley (world/ardalur/far-land.js, in the real look: the whole map,
// the mountains, Grameðla's shadow in the mist and Kambeðla's plates blinking as the land answers), and from the burst out of the
// spray the light goes golden (spec 2: "Gullna ljósið yfir fossinum er hámark hennar") and back as she glides down in G.
//
// Egill watches it and touches nothing in it (the owner, 2026-11-15: the steering, „Hraðar!“, the skim and the taps on the animals went).
// Her calls to the animals are kafli4-flight-play.js, switched on and off here beat by beat; the animals' answers are the game's sounds
// and the owner's recordings (Task 16), as are the wind and the water.
//
// The flight has a song of its own (c.song, made by createFlightSong): it starts with the flight, half a second in, whatever came
// before, and the page's theme goes out under it (the full chapter brings the theme back at the far pool: kafli4.js).
//
// The juice review of 2026-11-07 added: a wingbeat on each downstroke of her fly clip (kafli4-flugedla.js wingFlaps), the falls'
// roar from where they are, the snag's leaves and seeds puffed off as she leaps, the forest's bed from C (the full chapter's: c.beds),
// splashes you can see where Mosi runs in the shallows, Egill's „Sjáðu, þau fljúga með okkur!“ as the gorge's flyers join her (D:
// now his answer to the ledge's call shot, EGILL_ANSWERS), his „Vááá!“ again as they burst out of the spray into the gold (E), and her „Nú lendum við! Haltu þér!“ before the far pool (G).
import * as THREE from 'three';
import { BEATS, LEAP, FALLS, GORGE, STILLS, CALL_SHOTS } from './kafli4-route.js';
import { whiteAt } from '../world/ardalur/river.js';
import { LOOKS, pickLook } from '../engine/looks.js';
import { createSong } from '../engine/audio/song.js';
import { flightPlay, PLAY, panOf } from './kafli4-flight-play.js';
import { wingFlaps } from './kafli4-flugedla.js';
import { leafPuff } from './kafli4-wind.js';
import { splash } from '../world/props/splash.js';
import { flightShots, overTheFalls, passSounds } from './kafli4-shots.js';
import { createWake } from './kafli4-wake.js';

// The flight's lines (plan Task 15's WORDS, verbatim from spec 5 and 6; the full chapter adds the rest). The three marked * are the plan's
// own additions, which the owner hears first and may cut.
export const FLIGHT_WORDS = {
  k4_flugedla_hold: 'Haltu þér fast!',
  k4_egill_wow: 'Vááá!',
  k4_flugedla_call1: 'Hátíð í kvöld! Komið öll!',
  k4_flugedla_call2: 'Komið á Stjörnuhátíðina!', // *
  k4_flugedla_call3: 'Allir á hátíðina í kvöld!', // *
  k4_mosi_wait: 'Bíðið eftir mér!',
  k4_egill_vaa: 'Vá!',
  k4_mosi_shortcut: 'Ég fer styttri leiðina!',
  k4_egill_falls: 'Sjáðu fossinn!',
  k4_flugedla_up: 'Upp með honum!',
  k4_flugedla_gramedla: 'Þarna, handan fjallanna, býr Grameðla.',
  k4_egill_big: 'Er hún stór?',
  k4_flugedla_biggest: 'Stærsta rándýrið!',
  k4_egill_all: 'Ég sé allt!',
  k4_flugedla_wind: 'Takk fyrir vindinn, Egill.',
  k4_flugedla_pool: 'Sjáðu, fjarlæga tjörnin. Þar býr Slóeðla.',
  k4_egill_mosi: 'Ég sé Mosa!',
  // Egill, once a kind, at a group she has called
  k4_egill_frogs: 'Froskarnir svara!',
  k4_egill_birds: 'Fuglarnir fljúga!',
  k4_egill_turtles: 'Skjaldbökurnar heyrðu!',
  k4_egill_lizards: 'Eðlurnar hlaupa með!',
  k4_egill_dragonflies: 'Drekaflugurnar elta okkur!',
  // D's flyers round her, G's landing, and Egill's laugh at the splash as she lands in the far pool (scene 7: kafli4.js)
  k4_egill_flyers: 'Sjáðu, þau fljúga með okkur!',
  k4_flugedla_landing: 'Nú lendum við! Haltu þér!',
  k4_egill_laugh2: 'Hí hí hí!',
};

const MOSI_RUN = 4; // m/s: Mosi runs (the walk at about twice its own pace)
// The first shot, close in front of Egill: perched, she holds her head high, so a little higher and wider than the flight's own close-up.
// The full chapter holds it on the white tree before the cut into the flight (kafli4.js), so the two must be the one framing.
export const TAKE_OFF_FACE = { raise: 0.45, fov: 52 };
// The music (spec 8: louder through the flight, quieter as she glides down; it plays on through the slow second, the owner's ruling
// of 2026-11-04 over the spec's silence there). The levels are the flight's song's when it has one, the theme's when not.
export const MUSIC = { flight: 1.5, glide: 0.8 };
// The orchestra peaks here. Keep the song's dynamics and lift only these three calls by 2 dB.
const FALLS_CALL = { gain: 10 ** (2 / 20) };
// The flight's own song, the owner's pick of 2026-11-05 from four made for it: "Vængir yfir dalnum", an orchestral theme made with
// ElevenLabs Music to the flight's seconds (125 beats a minute, D major), with 5 s cut from the breath at the crest so the full
// orchestra comes in as they burst out of the spray (assets/audio/kafli4/CREDITS.md). It is `at` seconds in as the flight starts, and
// plays `seconds` long: through the flight and her landing in the far pool, and quietly out before the horn. `themeOut`: the seconds
// over which the page's theme goes out under it.
export const SONG = { src: 'flugstef.mp3', at: 0.5, seconds: 184.71, themeOut: 2 };
export const SLOW = { at: 116.2, scale: 0.25, seconds: 1 }; // the crest of the falls: one second of the room's time at a quarter speed
// The golden light: from the chapter's look toward LOOKS.golden over `rise` seconds from the burst out of the spray (the end of the
// slow second, as the music comes back), and back over `back` seconds from the start of G. Its sun, fill, haze and sky; not where
// the sun is (the shadows keep still), nor the haze's glow round the sun, which engine/fog.js compiles into every material.
export const GOLDEN = { at: SLOW.at + SLOW.seconds * SLOW.scale, rise: 2, back: 4 };
// Grameðla's roar (spec 5F: "lágt, fjarlægt öskur"): the recorded one of chapter 2, at a quarter of its level, once her name is said.
export const ROAR = { at: 129.4, level: 0.25 };
// The juice review's lines and splashes, at the flight's seconds: the „Vááá!“ out of the spray, the landing line; Mosi's splashes every
// `every` s while he runs in the shallows (`from`, `to`), each `size` (splash.js). (Its flyers' line is Egill's answer to the
// ledge's call shot now: EGILL_ANSWERS.)
export const JUICE = { wow: 119.4, landing: 166.5, shallows: { from: 57.8, to: 62.6, every: 0.42, size: 0.6 } };
/**
 * Egill's answer to a call shot (the route's CALL_SHOTS, by id; the Flugmynd spec's list), said once as the camera cuts back to her
 * after it, when no other line waits its turn (`ifFree`): rows 1, 2, 3 and 5; or at its own second (EGILL_ANSWER_AT).
 */
export const EGILL_ANSWERS = { 'kall-edlur': 'k4_egill_lizards', 'kall-froskar': 'k4_egill_frogs', 'kall-fuglar': 'k4_egill_birds', 'kall-sylla': 'k4_egill_flyers' };
/**
 * The answers said at a second of their own instead of at the cut back. The ledge's: Mosi's rim cameo follows the ledge at once
 * (his line at 96.5 s), and on the gorge's chase after it no flyer is in the frame; so it comes in the ledge's own shot, as the
 * flyers of nests 3 and 4 fly with her (93.2 s), and is done, with its half second's hold, by his line (as the juice review had it).
 */
export const EGILL_ANSWER_AT = { 'kall-sylla': 93.2 };
/**
 * Whether the flight's valley is the lush one (world/ardalur/banks.js LUSH: groves of forest, thick understory, forest on the horizon
 * and round the snag; the owner's word of 2026-11-19): yes, but with ?skogur=0 (the valley as it was, to compare) or a test's
 * world.lush false. The full chapter (kafli4.js) and the review chapter (flug.js, lit) both ask.
 */
export function lushValley(world) {
  if (typeof world.lush === 'boolean') return world.lush;
  return new URLSearchParams(globalThis.location?.search ?? '').get('skogur') !== '0';
}
// the call shots' cameras stand down on the ground (or a ledge) with the group, not on her back: the wind in Egill's ears goes down
const GROUND_SHOTS = new Set(CALL_SHOTS.map(row => row.shot));
const clamp = THREE.MathUtils.clamp;

/**
 * What she hears of the river at p (her body): { water, rapids, gorge }, each 0..1. The water is near when she is low over it (full
 * 2 m over it, none 22 m up), and it is the river's own sound where the river runs lazy, the rapids' as it whitens (world/ardalur/
 * river.js whiteAt); over the far pool it is still water. Between the gorge's walls, under their top, everything echoes (gorge 1).
 */
export function riverSound(route, p) {
  const near = route.river.nearest(p.x, p.z);
  const here = route.river.at(near.d);
  const walls = near.d >= GORGE.from && near.d <= GORGE.to && near.dist <= here.half + 25 && p.y - here.level < GORGE.wall[1];
  const level = route.waterAt(p.x, p.z, 2);
  if (level === null) return { water: 0, rapids: 0, gorge: walls ? 1 : 0 };
  const close = clamp(1 - (p.y - level - 2) / 20, 0, 1);
  const pool = Math.hypot(p.x - route.pool.center[0], p.z - route.pool.center[1]) < route.pool.radius + 2;
  const white = pool ? 0 : whiteAt(route, near.d);
  return { water: close * (1 - white), rapids: close * white, gorge: walls ? 1 : 0 };
}
const smooth = x => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };

/** How golden the light is at the flight's time t: 0 the chapter's look, 1 LOOKS.golden. */
export function goldenAt(t) {
  if (t < GOLDEN.at) return 0;
  if (t < BEATS.G) return smooth((t - GOLDEN.at) / GOLDEN.rise);
  return 1 - smooth((t - BEATS.G) / GOLDEN.back);
}

/** The world's light `k` of the way from the chapter's look to golden: the sun's colour and strength, the fill, the haze, the sky. */
function lightAt(world, look, k, scratch) {
  const gold = LOOKS.golden;
  const colour = (out, from, to) => out.set(from).lerp(scratch.set(to), k);
  const { sun, hemi } = world.lighting ?? {};
  if (sun) {
    colour(sun.color, look.sun.color, gold.sun.color);
    sun.intensity = THREE.MathUtils.lerp(look.sun.intensity, gold.sun.intensity, k);
  }
  if (hemi) {
    colour(hemi.color, look.hemi.sky, gold.hemi.sky);
    colour(hemi.groundColor, look.hemi.ground, gold.hemi.ground);
    hemi.intensity = THREE.MathUtils.lerp(look.hemi.intensity, gold.hemi.intensity, k);
  }
  if (world.scene?.fog) colour(world.scene.fog.color, look.fog.color, gold.fog.color);
  const sky = world.sky?.dome?.material?.uniforms;
  if (sky) {
    for (const [name, key] of [['uZenith', 'zenith'], ['uHorizon', 'horizon'], ['uGlow', 'glow'], ['uCloud', 'cloud'], ['uCloudShade', 'cloudShade']]) {
      colour(sky[name].value, look.sky[key], gold.sky[key]);
    }
    colour(sky.uFogColor.value, look.fog.color, gold.fog.color);
    colour(sky.uFogSun.value, look.fog.sunColor, gold.fog.sunColor);
    sky.uFogSunStrength.value = THREE.MathUtils.lerp(look.fog.sunStrength, gold.fog.sunStrength, k);
  }
}

/**
 * The flight's song (SONG) on the page's sound (world.sound: none in a capture, where it is a playhead only), held with the game's
 * sound; the page updates it every frame with the chapter's other sounds (main.js: chapterSound), the game held or not, through the
 * flight and on to its end. It does not dip under the lines (the owner's word of 2026-11-16: in the flight the music is not lowered
 * when someone talks); the wind and the water still do (flight-sounds.js duck). Made as the chapter starts, so its file is there
 * when the flight is; theFlight plays it.
 */
export function createFlightSong(world) {
  if (!world.clock) return null;
  const sound = world.sound ?? null;
  const song = createSong({
    context: sound?.context ?? null, output: sound?.output ?? null, clock: world.clock, src: SONG.src,
    base: new URL('../assets/audio/kafli4/', import.meta.url),
    ...(sound?.createElement ? { createElement: sound.createElement } : {}),
  });
  const release = sound?.hold?.(song) ?? null;
  let released = false;
  let started = false;
  const releaseOnce = () => {
    if (released) return;
    released = true;
    release?.();
  };
  const play = song.play;
  song.play = at => {
    started = true;
    return play(at);
  };
  const update = song.update;
  song.update = () => {
    update();
    if (started && !song.playing) releaseOnce();
  };
  song.dispose = () => {
    song.stop(0);
    releaseOnce();
  };
  return song;
}

/** The flight: returns at BEATS.END with her over the far pool. */
export function* theFlight(s, c) {
  const { world, flier, camera, sounds } = c;
  c.flight = { beat: null, started: s.time, ended: null };
  flier.update(0);
  const play = (c.play = flightPlay(s, c));
  const release = s.seeking ? null : world.sound?.hold?.(sounds);
  if (!s.seeking) sounds.start();
  // the flight's song from its cue, and the theme out under it (c.music is what the flight's levels move)
  const song = c.song ?? null;
  c.music = song ?? world.music ?? null;
  if (song) {
    world.music?.setLevel?.(0, SONG.themeOut);
    song.play(SONG.at);
  }
  const far = world.forest?.farLand ?? null;
  far?.show(true);
  // down on the ground with a group (a call shot) the wind in Egill's ears dips, and comes back as the camera cuts back to her
  const offCut = camera.onCut?.(name => sounds.ground(GROUND_SHOTS.has(name))) ?? null;
  const passes = s.seeking ? null : s.after(0, () => passSounds(s, c));
  const wake = createWake(c);
  try {
    yield s.all(frames(s, c, wake), beats(s, c));
  } finally {
    wake?.dispose();
    passes?.cancel?.();
    offCut?.();
    sounds.ground(false);
    c.flight.ended ??= s.time;
    play.stop();
    world.clock?.setScale?.(1);
    camera.stop();
    sounds.stop();
    release?.();
    if (!song) world.music?.setLevel?.(1, 2); // with a song of its own, the song goes on into the landing
    world.flightTime = null;
    far?.show(false);
    far?.update(BEATS.END + 1, world.camera); // hidden, and the camera's own far plane back
    lightAt(world, world.look ?? pickLook(world.chapter?.look), 0, new THREE.Color());
  }
  return c.flight;
}

// Every frame: her place at the flight's time, the far land and the golden light at it, and the wind bed after her (a few times a
// second: its levels glide anyway).
function* frames(s, c, wake) {
  const { world, flier, sounds, route } = c;
  const fallsAt = new THREE.Vector3(FALLS.face, (FALLS.top + FALLS.base) / 2, FALLS.z);
  const look = world.look ?? pickLook(world.chapter?.look);
  const scratch = new THREE.Color();
  let lastGolden = null;
  let lastShade = 0;
  let lastSun = null;
  let lastHemi = null;
  let clip = null;
  let n = 0;
  const flap = c.flugedla ? wingFlaps(c.flugedla.raw) : () => false; // a beat on each downstroke of her fly clip
  world.flightReduced = Boolean(c.reduced); // the life in the flight holds still what would circle (world/ardalur/life.js: the flyers)
  while (c.flight.ended === null) {
    const t = Math.min(BEATS.END, s.time - c.flight.started);
    flier.update(t);
    wake?.update(t);
    c.play.update(t);
    const golden = goldenAt(t);
    const lighting = world.lighting;
    // Broad gaps between the six crowns, timed to the opening branches.
    // Always restore the authored intensity on leaving the last one.
    const shade = c.reduced || t<14.5 || t>=20 ? 0 :
      THREE.MathUtils.smoothstep(t,14.5,15.2) * (1-THREE.MathUtils.smoothstep(t,19.1,20))
      * (.18+.117*Math.cos((t-15.06)*7.6)+.036*Math.sin(t*5));
    if (shade !== lastShade || golden !== lastGolden || lighting?.sun !== lastSun || lighting?.hemi !== lastHemi) {
      lightAt(world, look, golden, scratch);
      if (shade && lighting?.sun) lighting.sun.intensity *= 1-shade;
      lastShade = shade;
      lastGolden = golden;
      lastSun = lighting?.sun;
      lastHemi = lighting?.hemi;
    }
    world.flightTime = s.time - c.flight.started; // the far land follows it on the place's own frames (world/ardalur/index.js)
    if (flier.clip !== clip) {
      if (!s.seeking && (flier.clip === 'takeOff' || flier.clip === 'fly')) sounds.wingbeat();
      clip = flier.clip;
    }
    if (flap() && !s.seeking) sounds.flap?.();
    if (!s.seeking && n++ % 3 === 0) {
      const p = flier.pose.position;
      sounds.setSpeed(flier.speed);
      sounds.setPan(flier.bank / 50);
      const river = riverSound(route, p);
      sounds.water(river.water);
      sounds.rapids(river.rapids);
      sounds.gorge(river.gorge);
      sounds.duck(Boolean(c.speaking)); // the wind and the water dip under every line
      sounds.falls(Math.min(1, (35 / Math.max(1, p.distanceTo(fallsAt))) ** 2), world.camera?.updateMatrixWorld ? panOf(world, fallsAt) : null);
    }
    yield;
  }
}

// The beats of spec 5, cue by cue, each at its time on the flight's clock.
function* beats(s, c) {
  const { world, camera, sounds, route, say, mark, play } = c;
  const mosi = c.mosi;
  const at = function* (time) {
    const left = time - (s.time - c.flight.started);
    if (left > 1e-9) yield s.wait(left);
  };
  const sfx = name => { if (name) s.sfx(name); };
  const whoosh = side => { if (!s.seeking) sounds.whoosh(side); };
  const hideMosi = () => { mosi.raw.root.visible = false; };
  const run = (path, heading) => {
    mosi.place(path[0][0], path[0][1], heading);
    mosi.raw.root.visible = true;
    return mosi.walkTo(path.slice(1), { speed: MOSI_RUN });
  };
  const headingAlong = path => THREE.MathUtils.radToDeg(Math.atan2(path[1][1] - path[0][1], path[1][0] - path[0][0]));
  hideMosi();
  const snagTop = c.flugedla?.raw.root.position.clone() ?? null; // her feet on the snag, before she leaps
  // the still shots, from the route's list (STILLS): the n-th of a name, when it begins and ends, and the cut to it
  const still = (name, n = 0) => {
    const [, from, to, options] = STILLS.filter(row => row[0] === name)[n];
    return { from, to, cut: (extra = {}) => camera.shot(name, { ...options, ...extra }) };
  };
  const takeOff = still('belowTakeOff');
  const water = still('waterLevel');
  const bank = still('mosiBank');
  const rim = still('mosiRim');
  const fallsSide = still('fallsSide');
  const fallsTop = still('fallsTop');
  // the call shots of D and F (the route's CALL_SHOTS): the ledge in the gorge, the herd as the big call comes
  const callShot = kind => {
    const row = CALL_SHOTS.find(r => r.shot === kind);
    return { ...row, cut: () => camera.shot(row.shot, { ...row.options, callShot: row.id }) };
  };
  const ledge = callShot('ledge');
  const herd = callShot('herd');

  // A. The take-off (0:00–0:15): close in front of Egill as she turns to him, then from below as she leaps and drops and her wings
  // snap open, and beside her as she climbs away.
  mark('A');
  camera.shot('face', TAKE_OFF_FACE); // perched, she holds her head high: a little higher and wider
  s.fade(0, 0.8); // up out of the black the review chapter starts in (a capture too: it starts black)
  yield* at(0.8);
  say('flugedla', 'k4_flugedla_hold');
  yield* at(takeOff.from);
  takeOff.cut();
  yield* at(LEAP);
  c.music?.setLevel?.(MUSIC.flight, 2); // the music rises as she leaps
  // her wings' downbeat blows the snag's dry leaves and seeds off it
  if (snagTop && !s.seeking) leafPuff(world, snagTop, { way: [0, -1.5, 0], share: 1, seed: 'take-off' });
  yield* at(LEAP + 1);
  whoosh(1);
  yield* at(5.2);
  say('egill', 'k4_egill_wow');
  yield* at(takeOff.to);
  camera.shot('side', { travel: flightShots.leap });

  // B. Down to the river (0:15–0:35): the Fen rushes by, then low over the water ahead of her as she levels out over it.
  yield* at(BEATS.B);
  mark('B');
  camera.shot('chase', { travel: flightShots.tunnel });
  if (!c.reduced) {
    yield* at(20.76);
    camera.shot('side', { travel: flightShots.wing });
  }
  yield* at(water.from);
  water.cut(); // ended a second before she shoots past it: a still shot pans 40 deg/s at most
  yield* at(water.to);
  camera.shot('chase', { travel: flightShots.river });

  // C. Up the river and the call (0:35–1:20): she calls to each group on the banks as she comes to it, and it answers
  // (kafli4-flight-play.js). Between the chases on her back, the call shots (the route's CALL_SHOTS): a still camera down with a
  // group as she calls and sweeps past it, and Mosi in the shallows (his first cameo).
  yield* at(BEATS.C);
  mark('C');
  play.enable('call', true);
  if (c.beds) s.sfx('forest'); // out of the Fen: the forest's bed, till the far pool (kafli4.js)
  const calls = CALL_SHOTS.filter(row => row.from >= BEATS.C && row.from < BEATS.D);
  const cues = [
    // Mosi's first cameo: placed out of sight, he runs up the shallows splashing, seen from across the river as she passes him
    { t: bank.from, act: () => {
      run(route.cameos.bank.path, headingAlong(route.cameos.bank.path));
      bank.cut({ fov: 36, look: out => out.copy(c.flier.pose.position).lerp(mosi.raw.root.position, .36).setY(c.flier.pose.position.y) });
    } },
    { t: 58.2, act: () => sfx('splash') },
    { t: JUICE.shallows.from, act: () => { if (!s.seeking) s.after(0, () => shallows(s, c)); } },
    { t: 59.8, act: () => say('mosi', 'k4_mosi_wait') },
    { t: 60.2, act: () => whoosh(-1) },
    { t: 61, act: () => sfx('splash') },
    { t: bank.to, act: hideMosi },
    // each call shot, and back on her back after it (the gorge's first shot is D's own), with Egill's answer to it
    ...calls.flatMap(row => [
      { t: row.from, act: () => camera.shot(row.shot, { ...row.options, callShot: row.id }) },
      ...(row.to < BEATS.D ? [{ t: row.to, act: () => camera.shot('chase') }] : []),
      ...(EGILL_ANSWERS[row.id] ? [{ t: EGILL_ANSWER_AT[row.id] ?? row.to, act: () => say('egill', EGILL_ANSWERS[row.id], { ifFree: true }) }] : []),
    ]),
  ].sort((a, b) => a.t - b.t);
  for (const cue of cues) {
    yield* at(cue.t);
    cue.act();
  }

  // D. The gorge (1:20–1:45): walls close in; Egill's face in the wind, three quick shots between the rocks, then on a ledge beside one
  // of the gorge's flyers as she comes up the gorge and it leaves (a call shot), and Mosi up on the rim (his second cameo) taking the
  // shorter way.
  yield* at(BEATS.D);
  mark('D');
  play.enable('call', false);
  camera.shot('chase', { travel: flightShots.narrows });
  yield* at(83);
  camera.shot('face');
  yield* at(84);
  say('egill', 'k4_egill_vaa');
  c.flugedla?.raw.lookAt?.({ actor: 'egill', part: 'head' }, { weight: .55, maxAngle: 42, maxPitch: 19 });
  // Leave each short shot a frame of margin even at the 100 ms clock cap.
  yield* at(85.7);
  c.flugedla?.raw.lookAt?.(null);
  camera.shot('side', { quick: true, travel: flightShots.wing });
  whoosh(1);
  yield* at(87.3);
  camera.shot('face', { quick: true, fromHead: true, travel: flightShots.eyes });
  whoosh(-1);
  yield* at(88.9);
  camera.shot('chase', { quick: true, travel: flightShots.low });
  whoosh(1);
  yield* at(ledge.from);
  ledge.cut();
  yield* at(EGILL_ANSWER_AT[ledge.id]);
  say('egill', EGILL_ANSWERS[ledge.id], { ifFree: true }); // the ledge's answer, as the flyers fly with her, done by Mosi's line
  yield* at(rim.from - 0.5);
  run(route.cameos.rim.path, headingAlong(route.cameos.rim.path)); // up on the rim, out of sight from down in the gorge
  yield* at(rim.from);
  const mosiHead = new THREE.Vector3();
  rim.cut({ look: out => out.copy(c.flier.pose.position).setY(c.flier.pose.position.y + 1).lerp(mosi.raw.headPosition(mosiHead), 0.5) });
  yield* at(96.5);
  say('mosi', 'k4_mosi_shortcut', FALLS_CALL);
  yield* at(rim.to);
  hideMosi();
  camera.shot('chase');

  // E. The falls (1:45–2:05): the roar grows; she flies at the falls and up with the falling water, seen from the side by the cliff;
  // at the crest one slow second with only the wind, and then they burst out of the spray.
  yield* at(BEATS.E);
  mark('E');
  yield* at(106);
  say('egill', 'k4_egill_falls', FALLS_CALL);
  const friend = world.forest?.life?.friend;
  if (friend) c.egill?.raw.lookAt?.(friend.position, {weight:.82, maxAngle:52, maxPitch:19});
  yield* at(108.3);
  say('flugedla', 'k4_flugedla_up', FALLS_CALL);
  yield* at(fallsSide.from);
  if (friend) c.egill?.raw.lookAt?.(null);
  fallsSide.cut();
  yield* at(fallsTop.from);
  fallsTop.cut({ tall: 1.48 }); // the last of the climb from over the lip: the rainbow in the spray (flight-camera.js)
  yield* at(fallsTop.to);
  camera.shot('chase', { travel: overTheFalls(SLOW) });
  yield* at(SLOW.at);
  if (!c.reduced) {
    // the music plays on through the slow second (the owner, 2026-11-04: it going down there sounded wrong). Its playhead belongs to
    // the game clock, which runs at a quarter now, so a lenient window lets the playhead follow the sound instead of dipping and
    // moving it back (engine/audio/music.js): the music comes out of the second 0.75 s further on than the clock.
    c.music?.lenient?.(SLOW.seconds * SLOW.scale + 0.25);
    world.clock?.setScale?.(SLOW.scale);
    try {
      yield s.wait(SLOW.seconds * SLOW.scale); // a second of the room's time, a quarter of one of the game's
    } finally {
      world.clock?.setScale?.(1);
    }
    if (!s.seeking) sounds.wingbeat();
  }

  yield* at(JUICE.wow);
  say('egill', 'k4_egill_wow', { ifQuiet: true }); // out of the spray into the gold
  if (!c.reduced) {
    yield* at(120);
    camera.shot('side', { travel: flightShots.wonder }); // round them, from their faces to what they see
  }

  // F. Up into the golden light (2:05–2:30): the whole land wide; Grameðla beyond the mountains; her biggest call over the land, seen
  // from down among the herd (a call shot), and the answers from everywhere; then the last part of a slow circle round them as the
  // music peaks (the still vista under reduced motion). Her lines wait for each other, so none is cut.
  yield* at(BEATS.F);
  mark('F');
  camera.shot('vista');
  yield* at(126.5);
  say('flugedla', 'k4_flugedla_gramedla');
  yield* at(ROAR.at);
  // her shadow in the mist roars, low and far (world/ardalur/far-land.js)
  s.sfx('gramedlaRoar', { level: ROAR.level });
  world.forest?.farLand?.gramedla.roar();
  yield* at(130);
  say('egill', 'k4_egill_big');
  yield* at(131);
  camera.shot('side');
  yield* at(132.3);
  say('flugedla', 'k4_flugedla_biggest');
  yield* at(herd.from);
  herd.cut();
  yield* at(PLAY.bigCall);
  play.bigCall(); // the biggest call (Task 15: louder, with an echo)
  // The voice queue waits for earlier lines. The camera must stay with
  // the music even if a recording takes unusually long to start.
  yield* at(herd.to);
  camera.shot('orbit', { seconds: BEATS.G - herd.to }); // the circle's last part, at its own pace, ending as it did
  yield* at(Math.min(BEATS.G - 2.7, Math.max(herd.to, (play.big.at ?? herd.to) + 6)));
  say('egill', 'k4_egill_all');

  // G. Gliding down (2:30–2:50): calmer, the music quieter; her thanks, the far pool ahead, and Mosi tiny below on his way there.
  yield* at(BEATS.G);
  mark('G');
  const gift = !c.reduced && c.riding?.wind;
  if (gift) {
    camera.shot('side', { fromHead: true, targetHead: true, travel: flightShots.gift, soft: 12 }); // (the two of them alone, so the land behind is out of focus)
    // Both targets are moving at flight speed. Keep his gaze relative to the
    // seat, so the usual world-space smoothing does not leave him looking back.
    c.egill.raw.setOverlay?.((_, pose) => pose.pitchHead(-17 * c.riding.wind.reach));
  } else camera.shot('chase');
  c.flugedla?.raw.lookAt?.({ actor: 'egill', part: 'head' }, { weight: .68, maxAngle: 57, maxPitch: 21 });
  c.music?.setLevel?.(MUSIC.glide, 4);
  placeMosiBelow(c);
  yield* at(150.5);
  say('flugedla', 'k4_flugedla_wind');
  yield* at(153.75);
  c.flugedla?.raw.lookAt?.(null);
  if (gift) {
    c.egill.raw.setOverlay?.(null);
    camera.shot('chase');
  }
  yield* at(154);
  say('flugedla', 'k4_flugedla_pool');
  yield* at(159);
  say('egill', 'k4_egill_mosi');
  yield* at(162);
  camera.shot('side');
  yield* at(JUICE.landing);
  say('flugedla', 'k4_flugedla_landing', { ifQuiet: true });
  yield* at(BEATS.END);
  c.flight.ended = s.time;
}

// Mosi on the ground ahead of her as she glides down, off to her left so she does not hide him, running toward the far pool.
function placeMosiBelow(c) {
  const { route } = c;
  const u = route.progressAt(161);
  const p = route.pointAt(u);
  const tangent = route.tangentAt(u);
  const right = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
  const x = p.x - right.x * 22;
  const z = p.z - right.z * 22;
  const [px, pz] = route.pool.center;
  const toPool = new THREE.Vector2(px - x, pz - z);
  const run = Math.max(0, Math.min(40, toPool.length() - route.pool.radius - 4));
  toPool.normalize();
  c.mosi.place(x, z, THREE.MathUtils.radToDeg(Math.atan2(toPool.y, toPool.x)));
  c.mosi.raw.root.visible = true;
  if (run > 1) c.mosi.walkTo([[x + toPool.x * run, z + toPool.y * run]], { speed: MOSI_RUN });
}

/** Mosi's splashes as he runs up the shallows: one at his feet every so often, where there is water under him. */
function* shallows(s, c) {
  const { world, route, mosi } = c;
  const { to, every, size } = JUICE.shallows;
  const at = new THREE.Vector3();
  let k = 0;
  while (c.flight.ended === null && s.time - c.flight.started < to) {
    const feet = mosi.raw.root.position;
    const level = mosi.raw.root.visible ? route.waterAt(feet.x, feet.z, 1) : null;
    const t = s.time - c.flight.started;
    if (level !== null && (t < 58.77 || t > 59.92) && world.effects && world.scene) {
      splash(world, at.set(feet.x, level, feet.z), { size, count: 18, seed: `mosi ${k++}` });
    }
    yield s.wait(every);
  }
}

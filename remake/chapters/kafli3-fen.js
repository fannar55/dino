// Chapter 3's Fen staging (remake/chapters/kafli3.js, scenes 3 to 5): the Fen's own animals, the berry bushes and Egill's basket,
// what scene 4 does with them, and the data they stand on:
//   fenAnimals(s, c)        the frog, the turtle, the fish and the early bird, a tap on one makes it react and puts it in the book
//   berryBushes(world)      the bushes round the bank where Egill picks (BERRY_BUSHES)
//   pickBerries(s, c)       the search for the five red bunches, each flying into the basket and counted; the blue ones the birds'
//   holdUpBasket(s, c)      the child drags the basket up over Egill (or taps him; after 6 s he holds it up himself)
//   eatFromBasket(s, c)     she eats the berries out of it, chewing
// `c` is the chapter's shared state; `c.say(speaker, id)` says a line one voice at a time (kafli3.js).
import { Vector3 } from 'three';
import { visitor } from './kafli1-visitors.js';
import { light } from './kafli3-island.js';
import { sparkleBurst } from '../world/props/sparkles.js';
import { createCritters } from '../world/critters/critters.js';
import { createBerryBushes } from '../world/props/berries.js';
import { tapOrWait } from '../engine/scene/tap-or-wait.js';
import { mouthOf } from './kafli3-thorsedla.js';

// The marsh berry bushes (world/props/berries.js), round the bank where Egill picks, clear of the Fen's plants and its water, so the
// search is a search (the owner's play of 2026-10-25: all five were on one screen, and the last only to be found by its glint). From
// behind Egill (fen_pick) the child sees the big bush with two red bunches and the blue one (the birds') before it; the other three
// red bunches are each on a bush of their own that the child turns the free look to find: one by the water beside the moss hummock
// on the left, one on the channel's bank further left, and one hanging low under its leaves on the right, past the horsetail reed
// at the edge of Mosi's hummock. Every bunch hangs where it is seen as a bunch when the camera looks its way. In the list's order they are the
// order Mosi's hints take (s.search hints the first not found yet), each hint the one that is true of its bush: "Ég sé rauð ber við
// stóra runnann!", "Kíktu nær vatninu!" twice, "Þarna, undir laufinu!". `facing` is the side their berries hang on: toward where
// the child looks from; `size` and `low` as berries.js has them.
export const BERRY_BUSHES = [
  { position: [16.6, -9.8], kind: 'red', count: 2, facing: 180, size: 1.4, hint: 'k2_mosi_hint_berry1' },
  { position: [15.4, -13.2], kind: 'red', count: 1, facing: 150, hint: 'k2_mosi_hint_berry2' },
  { position: [13.2, -13.6], kind: 'red', count: 1, facing: 131, hint: 'k2_mosi_hint_berry2' },
  { position: [12.6, -3.6], kind: 'red', count: 1, facing: 250, low: true, hint: 'k2_mosi_hint_berry3' },
  { position: [15.0, -7.8], kind: 'blue', count: 3, facing: 185 },
];

// The child drags the basket up to over Egill's head, or taps him (scene 4).
const OVER_EGILL = { actor: 'egill', part: 'head', offset: [0.15, 0.45, 0], local: true };
// The berry search: the free look's limits round the view behind Egill (fen_pick), wide enough to turn to the channel's bank on the
// left, where a bush stands by the water and the frog sits, and to the hummock at the edge of Mosi's on the right.
export const PICK_LOOK = { yaw: [-70, 70], pitch: [-12, 16] };

// The Fen's own animals (critters.js), where the child sees them: the early bird in the reed on the west shore of p4, where the
// camera's rise over the Fen starts, and flies up as it pans; by the berry hummocks a turtle on the bank of the channel and a fish in
// the channel; and chapter 1's frog, hidden: on the channel's bank north-west of where Egill picks the berries, at the edge of the
// water among the reed, out of sight of every shot until the child turns the berry search's free look all the way left (it was in
// the third footprint, an animal the child had found already: the owner's play of 2026-10-25). A tap on it finds it again in a new
// place (`again`: its card has a page for the Fen, journal.js), and it hops along the bank, never into the water. `up` is metres
// above the ground, or the water (`water`).
export const FEN_CRITTERS = [
  { name: 'fen-bird', kind: 'earlyBird', at: [5.4, 8.0], up: 0, heading: 150 },
  { name: 'fen-turtle', kind: 'turtle', at: [13.2, -10.4], up: 0, heading: -145, scale: 1.8 },
  { name: 'fen-fish', kind: 'fish', at: [16.5, -15.4], up: 0, water: true, heading: 10 },
  { name: 'fen-frog', kind: 'frog', at: [11.0, -14.25], up: 0, heading: 10, scale: 1.6, again: true },
];

// The sound each of the chapter's animals makes when it reacts (engine/audio/fen-sounds.js, and chapter 1's frog): the Fen's four
// when tapped, and the dragonfly over the third print as it darts up (kafli2-trail.js, chapter 2's). The others in the prints only splash.
export const CRITTER_SOUNDS = { earlyBird: 'earlyBird', dragonfly: 'dragonfly', turtle: 'turtle', fish: 'fish', frog: 'frog' };

/**
 * The Fen's own animals where FEN_CRITTERS puts them, on the ground or the water, each a tap target: a tap makes it react, with its
 * sound, and puts it in the book. They ring the water through `c.ring` (at most three of the script's rings at once). Returns
 * { critters, spots, quiet() }: quiet() takes them off the pointer (as Egill goes up her neck, where a tap is for the far friends).
 */
export function fenAnimals(s, c) {
  const { world } = c;
  const ground = (x, z) => world.heightAt(x, z);
  const spots = FEN_CRITTERS.map(({ name, kind, at: [x, z], up, water, heading, scale }) => ({
    name, kind, heading, ...(scale ? { scale } : {}),
    position: [x, (water ? world.forest?.water?.level ?? ground(x, z) : ground(x, z)) + up, z],
  }));
  const critters = createCritters(world, { spots, ripple: (point, strength) => c.ring(point, strength) });
  const unhear = critters.targets.map(t => {
    const { kind, again = false } = FEN_CRITTERS.find(f => f.name === t.name);
    s.target(t.name, t);
    const sound = CRITTER_SOUNDS[kind];
    return s.onTap(t.name, tap => {
      critters.react(t.name);
      if (sound) s.sfx(sound);
      s.found(kind, tap, again ? { again } : undefined);
    });
  });
  // they can be tapped on the ground until Egill goes up her neck (scene 6), where a tap is for the far friends, not for them
  const quiet = () => {
    for (const t of critters.targets) s.target(t.name, null);
    for (const stop of unhear.splice(0)) stop();
  };
  return { critters, spots: FEN_CRITTERS, quiet };
}

export const FRUIT_SIZE = 1.81; // times a berry's own: a six-year-old finds them by sight
/** The berry bushes round the bank, on the ground as it is there. */
export function berryBushes(world) {
  return createBerryBushes(world, { fruitSize: FRUIT_SIZE, bushes: BERRY_BUSHES.map(b => ({ ...b, position: [b.position[0], world.heightAt(...b.position), b.position[1]] })) });
}

/**
 * The search (scene 4): the child looks round the hummocks and taps the red bunches; each flies into the basket and Mosi counts
 * it. Each blue bunch feeds a bird. Hints at 12, 24 and 36 s, each the one true of where the next bunch is (its bush's) and
 * each turning the camera to it; at 48 s Egill picks it himself, and the next sooner.
 */
export function* pickBerries(s, c) {
  const { egill } = c;
  c.berries.glimmer(true);
  c.picking = true;
  const { world } = c;
  const doc = world.page ?? globalThis.document;
  const basket = doc?.body?.append && doc.createElement('div');
  if (basket) {
    basket.className = 'k3-basket';
    basket.setAttribute('role', 'status');
    basket.setAttribute('aria-label', 'Finndu fimm rauð ber');
    for (let i = 0; i < 5; i++) basket.append(doc.createElement('i'));
    doc.body.append(basket);
  }
  const lamp = light(c, new Vector3(14.05, 1.77, -8.45), 6.3, 4.3, 600);
  let rustle = -1;
  c.brush = ray => {
    const bush = BERRY_BUSHES.findIndex(({ position: [x,z], size = 1 }) =>
      ray.distanceToPoint(new Vector3(x, world.heightAt(x,z) + .43 * size, z)) < .61 * size);
    if (bush < 0) return false;
    if (s.time - rustle < .33) return true;
    rustle = s.time;
    c.berries.shake(bush);
    s.sfx('treeRustle', { drops: true });
    const target = c.berries.targets.find(t => bushOf(t.name) === bush && !c.berries.picked.has(t.name));
    if (target) sparkleBurst(world, target.point.clone(), { count: 8, size: .17, spread: .26, colour: '#fff5a8' });
    return true;
  };
  const blue = c.berries.targets.filter(t => t.kind === 'blue');
  // Leave the screen-space tap allowance to the picker so adjacent blue bunches stay distinct.
  for (const t of blue) s.target(t.name, { ...t, radius: .15 });
  let telling = null;
  c.fed = new Set();
  const unhear = blue.map(t => s.onTap(t.name, () => {
    if (c.fed.has(t.name)) return;
    c.fed.add(t.name);
    s.target(t.name, null);
    c.berries.shake(bushOf(t.name));
    const i = c.fed.size;
    const perch = new Vector3(14.87 + .09 * i, .85, -8.22 + .27 * i);
    const beak = perch.clone().add(new Vector3(-.14, .14, .04));
    if (!c.reduced) c.animate(visitor(world, out => out.copy(perch), 1.48, i % 2 ? 1 : -1), 'guest' + i);
    s.sfx('birds', { pan: .3 });
    if (i === blue.length) c.discover('bird', beak);
    const flight = c.berries.pick(t.name, beak);
    s.after(0, function* feed() {
      yield flight;
      s.sfx('pearl', { index: i });
    });
    if (!telling) telling = s.after(0, function* birds() { yield s.until(() => !c.saying); yield* c.say('mosi', 'k2_mosi_blue'); });
  }));
  let counting = null;
  const red = c.berries.targets.filter(t => t.kind === 'red');
  try {
    yield s.search({
      explore: PICK_LOOK, queueTaps: true,
      targets: red.map(t => ({ name: t.name, point: t.point, radius: t.radius, hint: BERRY_BUSHES[bushOf(t.name)].hint })),
      quick: { hintAfter: 6, helpAfter: 1 },
      onRepeatHint: ({ name, point }) => {
        const bush = bushOf(name);
        egill.lookAt(point, { weight: .76, maxPitch: 40 });
        if (!c.reduced) {
          c.berries.shake(bush);
          sparkleBurst(world, point.clone(), { count: 8, size: .17, spread: .26, colour: '#fff5a8' });
        }
        s.sfx('treeRustle', { pan: .6 * Math.sign(point.clone().project(world.camera).x), drops: true });
      },
      onFound: (name, index, how) => {
        const by = how === 'tapped' ? 'child' : 'egill';
        c.picks.push({ name, by, kind: 'red', at: s.time });
        if (by === 'egill') s.after(0, () => egill.lookAt(c.berries.berry(name).point, { weight: 0.8, maxPitch: 40 }));
        c.berries.shake(bushOf(name));
        s.sfx('berryPop', { index: index + 1 }); // a step higher for each berry, as Mosi counts them
        const flight = c.berries.pick(name, c.basket.point);
        const before = counting;
        counting = s.after(0, function* count() {
          yield flight;
          yield c.basket.add('red');
          if (basket) {
            basket.children[index].classList.add('ripe');
            basket.setAttribute('aria-label', (index + 1) + ' af 5 berjum');
          }
          if (before) yield before;
          yield s.until(() => !c.saying);
          yield* c.say('mosi', `k2_mosi_${index + 1}`, { hold: 0.3 });
        });
        return flight;
      },
    });
    if (counting) yield counting;
  } finally {
    c.berries.glimmer(false);
    c.picking = false;
    c.brush = null;
    lamp.cancel();
    basket?.remove();
    for (const t of blue) s.target(t.name, null);
    for (const stop of unhear) stop();
  }
  if (telling && !telling.done) yield telling;
}

/** The child drags the basket up over Egill, or taps him; after 6 s he holds it up himself. Resolves 'drag', 'tap' or 'idle'. */
export function* holdUpBasket(s, c) {
  s.tray.show([{ id: 'basket', icon: 'basket' }]);
  try {
    const how = yield* tapOrWait(s, 'egill', s.drag('basket', OVER_EGILL, { radius: 170, idle: 6 }));
    return how === 'egill' ? 'tap' : how === 'dropped' ? 'drag' : 'idle';
  } finally {
    s.tray.hide();
  }
}

/** She eats the berries out of the basket, chewing: "Mmm… rauðber!" */
export function* eatFromBasket(s, c) {
  const her = c.thorsedla.raw;
  her.talk({ text: 'namm namm namm', duration: 1.6 });
  s.sfx('chew');
  yield c.basket.empty(out => mouthOf(her, out));
  yield* c.say('thorsedla', 'k2_thorsedla_mmm');
}

/** The bush a berry hangs on, from its name (berry_<bush>_<i>). */
const bushOf = name => Number(name.split('_')[1]);

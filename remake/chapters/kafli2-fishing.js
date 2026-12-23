// Chapter 2's fishing (remake/chapters/kafli2.js, scene 4; docs/superpowers/specs/2026-10-31-kafli-2-bod-til-uggedlu-design.md, section 4):
// Uggeðla is hungry and the fish are quick. They jump out of the channel in front of her one at a time, in an arc of 1.5 s; a big one
// (a metre and a half long, glittering) is the child's to tap, a small one (60 cm, not glittering) is to be left alone. A tapped big fish hangs in the air
// for a moment, her head darts to it, her jaws snap shut on it and she swallows it (kafli2-uggedla.js: catchFish), and Mosi counts it in
// the masculine, fiskur being masculine: Einn, tveir, þrír, fjórir, fimm. A tapped small fish is told it is too small by her and
// swims off with a splash. A child who taps no big fish for 8 s is given a hint (Mosi), and at 13 s she catches the next big fish herself,
// and Mosi counts it. With the fifth fish counted the task ends (the scene says her thanks).
//   fishing(s, c)         the whole task, a generator for the scheduler; it returns { caught: [{ at, how: 'tapped' | 'helped', doneAt }],
//                         smallTaps }: when each fish was caught (the moment her jaws shut), how, and when she was back as she was
//   getUp(s, c)           she is ready to fish: the sail risen and her head up and turned to the bank (nothing, if she is already: scene 3
//                         has done it by the time the fishing begins; a test that plays the fishing alone brings her up with it)
//   jumpOrder(count)      the jumps, one after the other: [{ kind: 'big' | 'small', spot }], the same every time
//   jumpPath(spot, kind, way)   the arc of one jump: { at(u, out) } the fish's middle at u (0 to 1) of the way, over the spot FISHING_SPOTS[spot]
// `c` is the chapter's shared state (kafli2.js): c.say(speaker, id) says a line (one voice at a time), c.uggedla the actor. While it runs
// c.fish is the fish in the air, { point, size, kind, spot, phase, launched, caught() }: phase 'air' (leaping, a tap target), 'held' (tapped, or
// hers, hanging in the air while she comes), 'caught', 'shooed' (a small one that was tapped, on its way) or 'gone'; it is null between jumps.
//
// How it runs. The task is one fish after another: a short gap (and, after a tap on a small fish, her line), the jump (a tap target named
// 'fish' that moves with the fish: radius TAP_RADIUS, bigger than the fish itself, for a finger on a tablet held upright, where a metre is
// 17 to 24 px), then the end of it: caught, swum off, or gone back into the water. A tap is read once for each fish, by the frame loop, so
// two in one frame, a second during the catch and one on a fish that is gone count nothing more. Her own catch (HELP_AFTER) takes the next
// big fish in the air, or a big fish is the next to jump if a small one was to: the child's waiting is made of big catches only.
import * as THREE from 'three';
import { seededRandom } from '../engine/random.js';
import { ringsFor } from '../engine/neck-ride.js';
import { dressFish, lakeFish } from '../world/critters/lake-fish.js';
import { sparkleTrail } from '../world/props/sparkles.js';
import { waterShape } from '../world/props/water.js';
import { SIKI_LAYOUT, FISHING_SPOTS, FISH_ARC } from './kafli2-siki.js';
import { riseSail, headUpWithFish, catchFish, SINK } from './kafli2-uggedla.js';

/** Uggeðla closes her jaws on the very beat the next bubble lights up. */
function catchBubbles(c) {
  const doc = c.world.renderer?.domElement?.ownerDocument;
  if (!doc?.body || c.screening) return null;
  const row = doc.createElement('div');
  row.className = 'catch-bubbles';
  row.setAttribute('role', 'progressbar');
  row.setAttribute('aria-label', 'Fiskar Uggeðlu');
  row.setAttribute('aria-valuemin', '0');
  row.setAttribute('aria-valuemax', String(FISH_COUNT));
  row.setAttribute('aria-valuenow', '0');
  const bubbles = Array.from({ length: FISH_COUNT }, () => doc.createElement('span'));
  row.append(...bubbles);
  doc.body.append(row);
  return {
    add(n, species) {
      bubbles[n - 1].className = species;
      row.setAttribute('aria-valuenow', String(n));
    },
    remove() { row.remove(); },
  };
}

const V3 = THREE.Vector3;
const clamp = THREE.MathUtils.clamp;
const smooth = t => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
const TAU = Math.PI * 2;

// ---------------------------------------------------------------------------------------------
// The numbers

/**
 * The length of a fish in metres, nose to tail: a big one the Fen's fish (30 cm) stretched five times, a small one twice. They were a metre and
 * 30 cm; on the screen a six-year-old could not tell big from small (the small one was a speck, only its ring showed), so now a metre and a half
 * and 60 cm: on a 1280x800 screen a small one is 27 to 40 px long and a big one 2.5 times that.
 */
export const FISH_SIZES = { big: 1.5, small: 0.6 };
export const JUMP_SECONDS = 1.2; // in the air, from the water to the water
export const HINT_AFTER = 8; // seconds without a big catch before Mosi's hint
export const HELP_AFTER = 13; // and before she catches the next big fish herself
export const FISH_COUNT = 5; // big fish to catch
/** How far a tap may be from a fish's middle, in metres: the finger's, not the fish's (a big one is a metre and a half long). */
export const TAP_RADIUS = { big: 2.2, small: 1.3 };
const APEX = { big: 2.6, small: 1.6 }; // m over the water at the top of a jump
const ARC = { big: 2.4, small: 1.5 }; // m along FISH_ARC from the water to the water
const FIRST_AFTER = 1.2; // s before the first jump
const GAP = [0.65, 1.25]; // s between one fish gone and the next jump
const SWIM_OFF = 0.7; // s a small fish swims on at the water's top before it is gone
const COUNT_LINES = ['k2_mosi_einn', 'k2_mosi_tveir', 'k2_mosi_thrir', 'k2_mosi_fjorir', 'k2_mosi_5'];
const LEVEL = waterShape(SIKI_LAYOUT.water).level;
const LIFTED = 1.6; // m over the water: a tapped fish hangs at this height at least, where her snout reaches
const FLEX_BEATS = 5; // a fish's tail beats a second in the air
const SMALL_LIGHT = '#a8d4e6', SMALL_GLOW = 0.55; // a small fish's silver

// ---------------------------------------------------------------------------------------------
// The jumps

/**
 * The jumps, one after the other: about one in three small and never two in a row (the next small is two, three or four jumps after
 * the last), the first big (a first success), and each over another spot than the last. The same every time (the chapter's own seed).
 */
export function jumpOrder(count, seed = 'kafli2 fishing') {
  const random = seededRandom(seed);
  const order = [];
  let small = 1; // the second fish is the first small one
  let spot = Math.floor(random() * FISHING_SPOTS.length);
  for (let i = 0; i < count; i++) {
    if (i) spot = (spot + 1 + Math.floor(random() * (FISHING_SPOTS.length - 1))) % FISHING_SPOTS.length;
    const kind = i === small ? 'small' : 'big';
    if (kind === 'small') small = i + [2, 2, 2, 3][Math.floor(random() * 4)];
    order.push({ kind, spot });
  }
  return order;
}

/**
 * One jump's arc: the fish's middle from the water on one side of the spot to the water on the other along FISH_ARC (`way` 1 or -1),
 * over JUMP_SECONDS, a parabola APEX high. at(u, out) puts the middle at u (0 to 1) of the way into `out` and returns it; `velocity`
 * is the way it is going then (not unit), for the fish to point its nose along.
 */
export function jumpPath(spot, kind, way = 1) {
  const [cx, cz] = FISHING_SPOTS[spot];
  const half = (ARC[kind] / 2) * way;
  return {
    at(u, out = new V3()) {
      const k = clamp(u, 0, 1);
      return out.set(cx + FISH_ARC[0] * half * (2 * k - 1), LEVEL + APEX[kind] * 4 * k * (1 - k), cz + FISH_ARC[1] * half * (2 * k - 1));
    },
    velocity(u, out = new V3()) {
      const k = clamp(u, 0, 1);
      return out.set(FISH_ARC[0] * half * 2, APEX[kind] * 4 * (1 - 2 * k), FISH_ARC[1] * half * 2);
    },
  };
}

// ---------------------------------------------------------------------------------------------
// The fish we see: the Fen's fish (world/critters/models.js), 0.3 m long, drawn at the size of the one that jumps

function makeView(world) {
  const mesh = lakeFish(world, 'gullfiskur', 1, world.q?.name === 'high');
  const material = mesh.material;
  material.roughness = .36;
  material.metalness = .08;
  material.name = 'fishing fish';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  const group = new THREE.Group();
  group.name = 'Fishing fish';
  group.visible = false;
  group.add(mesh);
  world.scene.add(group);
  const flex = mesh.morphTargetDictionary?.flex;
  const velocity = new V3();
  const view = {
    group,
    choose(species) { dressFish(mesh, world, species); },
    /** The fish of a kind, shown at `point`, nose along `heading` (a vector, or null: level, as it was). */
    show(kind, point, heading, { shine = 0, beat = 0 } = {}) {
      group.visible = true;
      group.scale.setScalar(FISH_SIZES[kind] / 0.3);
      group.position.set(point.x, point.y - 0.044 * group.scale.x, point.z);
      if (heading) {
        velocity.copy(heading);
        group.rotation.set(0, -Math.atan2(velocity.z, velocity.x), Math.atan2(velocity.y, Math.hypot(velocity.x, velocity.z)), 'YXZ');
      }
      if (flex !== undefined) mesh.morphTargetInfluences[flex] = 0.5 + 0.5 * Math.sin(TAU * beat);
      // a big one shines gold, glittering; a small one has a cool silver light on it (it does not glitter): on the Fen's gold reed a
      // plain small fish is gold on gold and cannot be seen
      material.emissive.set(kind === 'small' ? SMALL_LIGHT : '#ffbf4a');
      material.emissiveIntensity = kind === 'small' ? SMALL_GLOW : shine;
    },
    hide() { group.visible = false; },
    dispose() {
      group.removeFromParent();
      mesh.geometry.dispose();
      material.dispose();
    },
  };
  return view;
}

// ---------------------------------------------------------------------------------------------
// Uggeðla points out one of the little silhouettes before fishing starts.
// Borrow a single fish for the jump. It gets neither a tap target nor a
// place in the sequence of catches. Its landing is the camera's destination.
export function littleLeap(c, point) {
  const view = makeView(c.world);
  view.choose('bleikja');
  const start = point.clone().setY(LEVEL);
  const way = start.z < 2.35 ? 1 : -1;
  const end = start.clone().add(new V3(.82 * way, 0, 1.48 * way));
  const at = new V3(), heading = end.clone().sub(start);
  c.animate({
    duration: 1.15,
    step(age, u) {
      at.lerpVectors(start, end, u);
      at.y += 4 * u * (1 - u);
      heading.y = 4 * (1 - 2 * u);
      view.show('small', at, heading, { beat: age * FLEX_BEATS });
    },
    end() { view.dispose(); },
  }, 'littleLeap');
  return end;
}

// She gets up

/**
 * She is ready to fish: her sail risen out of the reed and her head up, turned to the bank where Mosi stands (what riseSail and
 * headUpWithFish leave her as). A scene that has her up already (the one where she shows herself) leaves nothing for it to do.
 */
export function* getUp(s, c) {
  const rig = c.uggedlaRig;
  if (!rig) return;
  if (rig.v.sink > SINK.sail + 0.5) yield* riseSail(s, c, { seconds: 3 });
  if (rig.v.tuck < 0.99) yield* headUpWithFish(s, c);
}

// ---------------------------------------------------------------------------------------------
// The fishing

export function* fishing(s, c) {
  const { world } = c;
  const order = jumpOrder(60);
  const random = seededRandom('kafli2 fishing gaps');
  const view = makeView(world);
  const ring = (x, z, strength) => { c.ring ??= ringsFor(world, { most: 3 }); return c.ring([x, 0, z], strength); };
  // what the child's waiting is made of: the last big catch, whether the hint has been said for it, her line about a small fish
  const state = { caught: [], smallTaps: 0, since: s.time, hinted: false, herLine: null, count: null, fish: null, big: 0, small: 0 };
  state.bubbles = catchBubbles(c);
  const unhear = s.onTap('fish', tap => {
    const fish = state.fish;
    if (fish?.phase === 'air') fish.tap ??= tap; // the first tap on a fish in the air; any other (second, in the same frame, on one that is gone) counts nothing
  });
  const hint = s.after(0, () => hinting(s, c, state));
  c.fish = null;
  try {
    let index = 0;
    yield s.wait(FIRST_AFTER);
    while (state.caught.length < FISH_COUNT) {
      const plan = order[index % order.length];
      const wayRandom = random();
      index++;
      // her own catch is due: the next to jump is a big one
      const kind = plan.kind === 'small' && s.time - state.since >= HELP_AFTER ? 'big' : plan.kind;
      yield* jump(s, c, state, view, ring, { kind, spot: plan.spot, way: wayRandom < 0.5 ? 1 : -1, seed: index });
      if (state.caught.length >= FISH_COUNT) break;
      yield s.until(() => !state.herLine || state.herLine.done); // she has said her piece about a small one
      yield s.wait(GAP[0] + (GAP[1] - GAP[0]) * random());
    }
    // the last count, said before the scene thanks him
    if (state.count) yield state.count;
  } finally {
    hint.cancel();
    unhear();
    s.target('fish', null);
    state.bubbles?.remove();
    view.dispose();
    c.fish = null;
  }
  return { caught: state.caught, smallTaps: state.smallTaps };
}

/** Explain it once. Later the next big jump carries the cue itself. */
function* hinting(s, c, state) {
  let first = true;
  for (;;) {
    yield s.until(() => !state.hinted && s.time - state.since >= HINT_AFTER);
    state.hinted = true;
    const count = state.caught.length;
    if (first) {
      yield s.until(() => !c.saying);
      if (state.caught.length !== count) continue;
      first = false;
      yield* c.say('mosi', 'k2_mosi_hint_fish');
    } else state.guide = true;
  }
}

/** One fish: it leaps, and ends caught, swum off, or back in the water. */
function* jump(s, c, state, view, ring, { kind, spot, way, seed }) {
  const { world } = c;
  const path = jumpPath(spot, kind, way);
  const last = kind === 'big' && state.caught.length === FISH_COUNT - 1;
  const seconds = JUMP_SECONDS * (last && !c.reduced ? 1.46 : 1);
  if (c.sail) {
    c.shoal?.warn(path.at(0), last ? 0.54 : 0.39);
    c.sail.bubbles(path.at(0), last);
    yield s.wait(last ? 0.54 : 0.39);
  }
  // Keep the first and final big jump golden. Both sizes occur in more than
  // one colour. This rotation never consumes the random sequence for the leaps.
  const kinds = kind === 'big' ? ['gullfiskur', 'aborri', 'bleikja'] : ['bleikja', 'gullfiskur'];
  const species = last ? 'gullfiskur' : kinds[state[kind]++ % kinds.length];
  view.choose(species);
  const fish = { point: new V3(), size: FISH_SIZES[kind], species, kind, spot, phase: 'air', launched: s.time, tap: null, helped: false, caught: null };
  const heading = new V3();
  path.at(0, fish.point);
  state.fish = c.fish = fish;
  if (kind === 'big') {
    c.egill?.lookAt?.(fish.point, { weight: .68, maxPitch: 36, maxAngle: 54 });
    if (state.guide) {
      state.guide = false;
      s.sfx('pearl', { index: 3, level: .52, pan: way * .24 });
      c.mosi?.lookAt?.(fish.point, { weight: .62, maxPitch: 29 });
      s.react?.('egill', 'k2_egill_spark');
    }
  }
  if (kind === 'big') {
    sparkleTrail(world, () => fish.point, { duration: seconds + 0.19, count: c.reduced ? 7 : 31, life: 0.61, colour: last ? '#ffe07a' : '#c7efff', size: last ? 0.38 : 0.26, seed: `fishing glitter ${seed}` });
  }
  s.target('fish', { point: fish.point, radius: TAP_RADIUS[kind] });
  s.sfx('fish', { part: 'out' });
  ring(fish.point.x, fish.point.z, 0.5);
  const shine = kind === 'big' ? 0.51 : 0;
  c.sail?.launch(fish.point, last);
  // in the air
  let u = 0;
  while (fish.phase === 'air') {
    u = (s.time - fish.launched) / seconds;
    if (fish.tap) {
      if (kind === 'big') break;
      fish.phase = 'shooed';
      break;
    }
    if (kind === 'big' && u >= 0.3 && s.time - state.since >= HELP_AFTER) { fish.helped = true; break; } // her own catch
    if (u >= 1) break;
    path.at(u, fish.point);
    path.velocity(u, heading);
    if (last) {
      fish.point.y += 0.82 * 4 * u * (1 - u);
      heading.y += 0.82 * 4 * (1 - 2 * u);
    }
    view.show(kind, fish.point, heading, { shine: shine * (0.8 + 0.2 * Math.sin(TAU * 3 * u)), beat: FLEX_BEATS * u * JUMP_SECONDS });
    yield;
  }
  if (fish.phase === 'air' && (fish.tap || fish.helped)) {
    yield* take(s, c, state, view, ring, fish, shine, heading);
  } else if (fish.phase === 'shooed') {
    yield* letGo(s, c, state, view, ring, fish, path, u);
  } else {
    // gone back into the water, not caught: a splash
    path.at(1, fish.point);
    splash(s, ring, fish.point);
    view.hide();
  }
  s.target('fish', null);
  fish.phase = fish.phase === 'caught' ? 'caught' : 'gone';
  state.fish = c.fish = null;
}

function splash(s, ring, point) {
  s.sfx('fish', { part: 'in' });
  ring(point.x, point.z, 0.7);
  s.after(0.25, () => { ring(point.x + 0.3, point.z, 0.4); });
}

/**
 * A big fish is taken, by a tap or by her (help): it hangs where it is, wriggling, as her head comes to it, and when her jaws shut on it
 * (catchFish's caught()) it is hers, counted. Resolves when she is back as she was.
 */
function* take(s, c, state, view, ring, fish, shine, heading) {
  fish.phase = 'held';
  s.target('fish', null);
  const how = fish.tap ? 'tapped' : 'helped';
  const entry = { at: null, how, doneAt: null };
  const hold = fish.point.clone();
  const level = heading.clone().setY(0); // level, the way it was going
  fish.caught = () => {
    fish.phase = 'caught';
    view.hide();
    entry.at = s.time;
    state.caught.push(entry);
    state.since = s.time; // the child's waiting begins again from the catch
    state.hinted = false;
    state.guide = false;
    const n = state.caught.length;
    state.bubbles?.add(n, fish.species);
    c.guest?.hop(n === FISH_COUNT);
    c.sail?.light(n - 1, fish.point);
    ring(hold.x, hold.z, 0.6);
    s.sfx('countTone', { index: n });
    state.count = s.after(0, function* count() {
      yield* c.say('mosi', COUNT_LINES[n - 1]);
      if (n === 1 && state.caught.length === 1) s.react?.('egill', 'k2_egill_fish');
    });
  };
  const catching = s.after(0, () => catchFish(s, c, fish));
  const heldAt = s.time;
  const up = Math.max(hold.y, LEVEL + LIFTED) - hold.y; // a fish tapped low (as it leaves the water) is lifted a little, to where her neck reaches it
  while (!catching.done) {
    const t = s.time - heldAt;
    if (fish.phase === 'held') {
      fish.point.set(hold.x, hold.y + up * smooth(t / 0.3) + 0.04 * Math.sin(TAU * 1.6 * t), hold.z);
      view.show(fish.kind, fish.point, level, { shine, beat: 4 * t });
    }
    yield;
  }
  if (fish.phase !== 'caught') fish.caught(); // (never: the jaws shut on every fish she is sent for)
  entry.doneAt = s.time;
}

/**
 * A small fish that was tapped: it flicks over and falls back into the water with a small splash, and swims off a little way
 * along the water, ringing it, before it is gone. She says it is too small.
 */
function* letGo(s, c, state, view, ring, fish, path, from) {
  state.smallTaps++;
  s.target('fish', null);
  s.sfx('pearl', { index: 4, pan: -0.46 });
  if (state.smallTaps === 1 && !c.saying) state.herLine = s.after(0, () => c.say('uggedla', 'k2_uggedla_small'));
  const heading = new V3();
  const began = s.time;
  const left = Math.max(0.25, (1 - from) * JUMP_SECONDS * 0.7); // it falls faster than it rose
  const start = fish.point.clone();
  const end = path.at(1, new V3());
  while (s.time - began < left) {
    const k = (s.time - began) / left;
    fish.point.lerpVectors(start, end, k);
    fish.point.y = LEVEL + (start.y - LEVEL) * (1 - k * k);
    heading.subVectors(end, start).setY(-1.2);
    view.show('small', fish.point, heading, { beat: 7 * (s.time - began) });
    yield;
  }
  fish.point.copy(end);
  splash(s, ring, fish.point);
  // swimming off along the top of the water, away from where it fell
  const away = new V3(FISH_ARC[0], 0, FISH_ARC[1]).multiplyScalar(Math.sign(end.x - start.x || 1) * 1.4);
  const from2 = fish.point.clone().setY(LEVEL - 0.03);
  const swum = s.time;
  heading.copy(away);
  s.after(SWIM_OFF * 0.5, () => { ring(from2.x + away.x * 0.5, from2.z + away.z * 0.5, 0.3); });
  while (s.time - swum < SWIM_OFF) {
    const k = smooth((s.time - swum) / SWIM_OFF);
    fish.point.copy(from2).addScaledVector(away, k);
    fish.point.y = LEVEL - 0.03 - 0.25 * k * k;
    view.show('small', fish.point, heading, { beat: 8 * (s.time - swum) });
    yield;
  }
  view.hide();
}

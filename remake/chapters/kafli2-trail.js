// Chapter 2's trail (remake/chapters/kafli2.js, scenes 1 and 2): where Þórseðla's ten prints lie down the fen half of it, where
// Mosi waits by each and where the camera stands, and the counting itself, one to ten, that scene 2 calls:
//   arriveOnTheTrail(s, c)   under the black: Mosi at the top of the trail with Egill on his back, the prints and their animals
//   countPrints(s, c)        the child counts the ten, the camera following Mosi from print to print
// with the places and shots the scene uses (TRAIL_PATH, TRAIL_PRINTS, RIDE_POINTS, RIDE_CAMERA, mosiAt, printsLow, printShot,
// printFollow). `c` is the chapter's shared state; `c.say(speaker, id)` says a line one voice at a time (kafli2.js).
import * as THREE from 'three';
import { holdWithHands } from '../engine/hand-hold.js';
import { createCritters } from '../world/critters/critters.js';
import { createMudPrints, printsKeepOut } from '../world/props/mud-prints.js';
import { sparkleTrail } from '../world/props/sparkles.js';
import { CRITTER_SOUNDS } from './kafli3-fen.js'; // the animals' sounds, one table for both chapters

// The path from the glade's side in the north-west down to the Fen in the south-east (the trail's layout path, kafli2.js).
export const TRAIL_PATH = [[-46, -30], [-26, -17], [-12, -8], [0, 0], [12, 7], [26, 14], [46, 24]];

// Þórseðla's ten footprints down the fen half of the trail, the way she walked to the Fen. Each is drawn PRINT_SIZE times a real
// 22 m sauropod's (world/props/mud-prints.js: 1.6 m long and 1.1 m wide here), so that beside Mosi they read as the giant's that
// Mosi says they are; at real size they were no bigger than his own feet (the owner's play of 2026-10-25). Her walk is the narrow
// gauge of her kin (Brontosaurus left narrow trackways): her hind feet in turn, left and right, PRINT_PACE m along the path apart
// and PRINT_GAUGE m either side of its middle, so close that a print's inner edge reaches over the middle and the next print, the
// other foot's, lies a pace on, clear of it; each toe turned a little out, as a sauropod's were. The first is 4 m past the middle
// of the blend, where the trail is all fen; the ten end 27 m on, in the mist.
export const PRINT_SIZE = 1.6;
const PRINT_FROM = 57.5; // m along the path to the first print
const PRINT_PACE = 3.0; // m along the path from one print to the next: her front foot's crescent and the next heel never touch
const PRINT_GAUGE = 0.35; // m from the middle of the path to the middle of a print: the prints keep to the path and its worn edge
const PRINT_TURN = 8; // degrees a print's toes turn out
/** Where a path is `s` metres along it, and its way there (unit). */
export function pathAt(path, s) {
  let i = 0;
  for (; i < path.length - 2; i++) {
    const leg = Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]);
    if (s <= leg) break;
    s -= leg;
  }
  const [ax, az] = path[i], [bx, bz] = path[i + 1];
  const leg = Math.hypot(bx - ax, bz - az);
  return { x: ax + ((bx - ax) * s) / leg, z: az + ((bz - az) * s) / leg, dx: (bx - ax) / leg, dz: (bz - az) / leg };
}
/** The prints: the first is her right foot's, on the south-west side of the path (the camera's), and so on in turn. */
function printsAlong(path) {
  return Array.from({ length: 10 }, (_, k) => {
    const p = pathAt(path, PRINT_FROM + PRINT_PACE * k);
    const right = k % 2 === 0 ? 1 : -1; // her right foot on the right of the way down: (-dz, dx)
    const heading = (Math.atan2(p.dz, p.dx) * 180) / Math.PI + right * PRINT_TURN;
    return { position: [p.x - p.dz * PRINT_GAUGE * right, p.z + p.dx * PRINT_GAUGE * right], heading, foot: right > 0 ? 'right' : 'left' };
  });
}
export const TRAIL_PRINTS = printsAlong(TRAIL_PATH);
// The ground her prints leave bare, the trail's keepOut: the reed and grass of the verge keep out of them, where a print's outer
// edge reaches past the path.
export const TRAIL_BARE = printsKeepOut(TRAIL_PRINTS, { size: PRINT_SIZE });

// Scene 2. Mosi rides Egill down from the forest half (RIDE_FROM m along the path) to the first print, then waits beside each print
// in turn on its north-east side (the left of the way down), his head over it: MOSI_BACK m back along the path from it and MOSI_SIDE
// m out, clear of the path, so his feet are never in her prints. The camera stands across the path from him, low, with the print
// near it and Mosi with Egill on his back beyond (printShot: PRINT_SHOT, metres along the path from the print, out from its middle
// and up from the ground).
export const RIDE_FROM = 44;
const MOSI_BACK = 3.2;
const MOSI_SIDE = 2.9; // his near feet (0.9 m in from his line, 0.3 m across) stay clear of her left prints' mud, out to 1.4 m
export const RIDE_POINTS = [49, 52].map((s, i) => {
  const p = pathAt(TRAIL_PATH, s);
  const out = [0.6, 1.4][i];
  return [p.x + p.dz * out, p.z - p.dx * out];
});
export const TRAIL_ON = [91, 97].map(s => { const p = pathAt(TRAIL_PATH, s); return [p.x + p.dz * MOSI_SIDE, p.z - p.dx * MOSI_SIDE]; });
// The ride's camera: behind Mosi on his right, a little above Egill, looking past Mosi's head down the trail.
export const RIDE_CAMERA = { offset: [-6.2, 3.0, 2.8], local: true, look: 'head', lookOffset: [1.6, -1.0, 1.1], stiffness: 1.4, fov: 50 };
const PRINT_SHOT = { along: 3.6, out: 3.4, up: 1.8, aimAlong: -1.5, aimIn: 1.5, aimUp: 0.55, fov: 56 };
const TALL_CLOSER = 0.15; // of the way in to the print the print camera comes on a tall screen (printFollow): a big print needs little
// The ten ahead, as Mosi says what they are ("Þau eru risastór!"): low on the path behind the first, about a child's height up, the
// first print big in the near third, Mosi's front foot and leg beside it for its size, and the row on down the trail into the mist
// (shotAlong: metres along the path from print 1, out from its middle to the south-west, negative toward Mosi; up from the ground).
const PRINTS_LOW = { along: -3.2, out: 1.05, up: 1.2, aimAlong: 4, aimIn: 2.8, aimUp: -0.2, fov: 46 };
const PRINT_ON = 1.0; // s after a count before Mosi and the camera go on to the next: the number is up first
const PRINT_WALK = 1.2; // m/s Mosi walks to the next: her 3 m pace in about the time a quick child takes to count on
// Seconds the child may be idle before the hint, and before Egill taps the print himself; the quick ones once he has.
const PRINT_WAIT = { hint: 8, help: 16, quickHint: 3.4, quickHelp: 6.7 };
const NOD_DIP = { x: 0, y: -0.6, z: 0 };
// The animals that live in four of her prints (critters.js), each where it lives in its print (metres along it from its middle and
// to its right, as a real-size print's: mud-prints.js pointIn keeps them in their place in a larger one; on its floor, in the water,
// on its water; `up` m over that), which way it faces from the print's own way, and how large it is drawn when not ANIMAL_SIZE: a
// dragonfly hanging low over the third's water, as dragonflies hang over a puddle, drawn larger so a child sees it there, which
// darts up and away as its print splashes and comes back; a diving beetle swimming round in the sixth; a water strider on the
// ninth's water, which shoots off toward the toes; and a salamander in the tenth, near enough the toes that its crawl of two
// lengths takes it out over them, and back. None of them is an animal chapter 1 finds (the owner's play of 2026-10-25: its frog
// was in the third, and is in the Fen now, where the child has to look for it: kafli3-fen.js).
export const PRINT_ANIMALS = [
  { print: 2, kind: 'dragonfly', name: 'print-dragonfly', along: 0.1, across: 0.12, on: 'water', up: 0.28, turn: 40, scale: 1.6 },
  { print: 5, kind: 'waterBeetle', name: 'print-beetle', along: -0.05, across: 0, on: 'water', turn: 0, scale: 1.72 },
  { print: 8, kind: 'waterStrider', name: 'print-strider', along: -0.1, across: 0, on: 'water', turn: 0 },
  { print: 9, kind: 'salamander', name: 'print-salamander', along: 0.26, across: 0.02, on: 'floor', turn: 0 },
];
// The animals in her prints larger again than the critters' own (already larger than life), so they still show in prints 1.6
// times a real one's, seen from as far as before.
const ANIMAL_SIZE = 1.3;
const BUZZ_AFTER = 0.08; // s after its print's splash that the dragonfly over it buzzes, darting up off the water

/** Where Mosi waits by print k: back along the path from it and out on its north-east side, facing down the trail. */
export function mosiAt(k) {
  const p = pathAt(TRAIL_PATH, PRINT_FROM + PRINT_PACE * k - MOSI_BACK);
  return { x: p.x + p.dz * MOSI_SIDE, z: p.z - p.dx * MOSI_SIDE, heading: (Math.atan2(p.dz, p.dx) * 180) / Math.PI };
}

/** The ten ahead from low behind the first, Mosi's front foot beside it (PRINTS_LOW). */
export function printsLow(c) {
  return shotAlong(c, 'prints low', 0, PRINTS_LOW);
}

/**
 * The camera for print k: a little way on down the trail and across the path from Mosi, low, looking back up it: the print near
 * and big in the lower middle, Mosi beyond it beside the path looking down at it, his face toward us, Egill on his back, and the
 * prints counted already behind them in the mud.
 */
export function printShot(c, k) {
  return shotAlong(c, `print ${k + 1}`, k, PRINT_SHOT);
}

/**
 * The same camera as it follows Mosi from print to print (director.follow: smooth, never faster than the style guide's dolly): where
 * print 1's shot stands, in Mosi's own frame as he waits there, and looking where the shot of the print it is on (c.focus) looks.
 */
export function printFollow(c) {
  const shot = printShot(c, 0), at = mosiAt(0);
  const h = THREE.MathUtils.degToRad(at.heading);
  const dx = shot.position[0] - at.x, dz = shot.position[2] - at.z;
  const local = (x, z) => [(x - at.x) * Math.cos(h) + (z - at.z) * Math.sin(h), -(x - at.x) * Math.sin(h) + (z - at.z) * Math.cos(h)];
  const [ox, oz] = local(shot.position[0], shot.position[2]);
  const offset = [ox, shot.position[1] - c.world.heightAt(at.x, at.z), oz];
  // On a tall screen the lens is wider up and down (director.js keeps the frame's width): the camera comes TALL_CLOSER of the way
  // in to the print and a little lower, and looks at the print and its number, so the print is big in the lower middle and Mosi
  // above it, not over an empty foreground.
  const [px, pz] = local(...TRAIL_PRINTS[0].position);
  const tall = [THREE.MathUtils.lerp(ox, px, TALL_CLOSER), offset[1] - 0.2, THREE.MathUtils.lerp(oz, pz, TALL_CLOSER)];
  const isTall = () => c.world.camera.aspect < 1;
  const lift = new THREE.Vector3(0, 0.45, 0);
  let cachedFocus = -1;
  const cachedTarget = new THREE.Vector3();
  const look = out => {
    if (isTall()) return out.copy(c.prints.targets[c.focus].point).add(lift);
    if (c.focus !== cachedFocus) {
      cachedFocus = c.focus;
      cachedTarget.fromArray(printShot(c, c.focus).target);
    }
    out.copy(cachedTarget);
    // Keep the visitor on Mosi's horn clear of the book in landscape.
    out.y += c.wingLift ?? 0;
    return out;
  };
  return { offset: () => (isTall() ? tall : offset), local: true, look, fov: PRINT_SHOT.fov, stiffness: 1.5 };
}

/** A shot set along the trail from print k (S: metres along the path from it, out from its middle, up from the ground). */
function shotAlong(c, label, k, S) {
  const at = pathAt(TRAIL_PATH, PRINT_FROM + PRINT_PACE * k + S.along);
  const aim = pathAt(TRAIL_PATH, PRINT_FROM + PRINT_PACE * k + S.aimAlong);
  const x = at.x - at.dz * S.out, z = at.z + at.dx * S.out; // across the path from Mosi (its south-west side)
  const tx = aim.x + aim.dz * S.aimIn, tz = aim.z - aim.dx * S.aimIn; // toward Mosi's side
  const ground = c.world.heightAt;
  return { label, position: [x, ground(x, z) + S.up, z], target: [tx, ground(tx, tz) + S.aimUp, tz], fov: S.fov };
}

/**
 * Waits for print k to be counted: a tap on it (the child's), or after a while Egill's. A tap on another print splashes it, and
 * Mosi says the next is there and nods to it. Idle PRINT_WAIT.hint s: the hint; PRINT_WAIT.help s: Egill taps it himself, and the
 * next waits only the quick times, until the child taps again. Resolves 'child' or 'egill'.
 */
function* waitForPrint(s, c, k, quick) {
  const names = c.prints.targets.map(t => t.name);
  const next = names[k];
  const queued = c.queuedTap;
  c.queuedTap = null;
  if (queued?.name === next) { c.lastTap = queued; return 'child'; } // tapped while the last number was said
  c.lastTap = null;
  c.waitingPrint = true;
  try {
    return yield* waitingForPrint(s, c, k, quick, names, next);
  } finally {
    c.waitingPrint = false;
  }
}

function* waitingForPrint(s, c, k, quick, names, next) {
  const wait = quick ? { hint: PRINT_WAIT.quickHint, help: PRINT_WAIT.quickHelp } : PRINT_WAIT;
  let since = s.time;
  let hinted = false;
  let telling = null;
  for (;;) {
    const left = (hinted ? wait.help : wait.hint) - (s.time - since);
    const tapped = yield s.race(s.tap(names, { auto: next }), s.wait(Math.max(0, left)));
    if (tapped === next) return 'child';
    if (tapped !== undefined) {
      const wrong = names.indexOf(tapped);
      splashPrint(s, c, wrong, 'child');
      nod(s, c, k);
      if (!telling) telling = s.after(0, () => c.say('mosi', 'k2_mosi_nextprint'));
      since = s.time;
      hinted = false;
      continue;
    }
    if (!hinted) {
      hinted = true;
      nod(s, c, k);
      if (!c.saying && !c.printHintHeard) {
        c.printHintHeard = true;
        s.after(0, () => c.say('mosi', 'k2_mosi_hint_print'));
      } else {
        c.egill.lookAt(c.prints.targets[k].point, { weight: .77, maxPitch: 48 });
        s.sfx('pearl', { index: k % 5, pan: k % 2 ? .2 : -.2, level: .4 });
      }
      continue;
    }
    yield* egillTaps(s, c, k);
    return 'egill';
  }
}

/** A print splashes (a tap on it, the right one or not: a soft splash, never a buzzer), and the animal in it reacts and is found. */
function splashPrint(s, c, k, by) {
  c.printLog.push({ what: 'splash', index: k, at: s.time, by });
  c.prints.splash(k, 0.89 + 0.045 * k + (k === 4 ? 0.38 : 0));
  s.sfx('splash');
  const animal = PRINT_ANIMALS.find(a => a.print === k);
  if (animal) {
    c.printCritters.react(animal.name);
    const sound = CRITTER_SOUNDS[animal.kind];
    if (sound) s.after(BUZZ_AFTER, () => s.sfx(sound));
    s.found(animal.kind, by === 'child' ? c.lastTap : null); // each is new to the book: none is chapter 1's
  }
}

/**
 * Print k is counted: a splash, its number rising out of the water as Mosi says it with its tone, a step up the key for each number
 * (engine/audio/fen-sounds.js: countTone, so the ten are a scale climbed), the rings spreading, and its water still and gold. A task.
 */
function countPrint(s, c, k, by) {
  splashPrint(s, c, k, by);
  c.printLog.push({ what: 'count', index: k, at: s.time, by });
  c.prints.count(k);
  c.counted?.(k);
  s.sfx('countTone', { index: k + 1 });
  s.sfx('ripple');
  s.after(0.5, () => { c.prints.done(k); });
  return s.all(c.say('mosi', `k2_mosi_${k + 1}`, { hold: 0.35 }), s.wait(1.2));
}

/** Mosi nods toward the next print: his look dips to it and comes back up. */
function nod(s, c, k) {
  const at = c.prints.targets[k].point;
  const low = out => out.copy(at).add(NOD_DIP);
  c.mosi.lookAt(low, { weight: 0.9, maxPitch: 45 });
  s.after(0.45, () => c.mosi.lookAt(at, { weight: 0.8, maxPitch: 40 }));
}

/** Egill taps print k himself: he points at it from the saddle, and glints fly from his hand to it. */
export function* egillTaps(s, c, k) {
  const { world, egill } = c;
  const at = c.prints.targets[k].point;
  yield egill.lookAt(at, { weight: 0.85, maxPitch: 50 });
  const shoulder = egill.raw.model.getObjectByName('RightUpperArm');
  const from = new THREE.Vector3();
  const reach = out => {
    shoulder.getWorldPosition(from);
    return out.copy(at).sub(from).normalize().multiplyScalar(0.25).add(from);
  };
  const hand = egill.raw.model.getObjectByName('RightHand');
  const pointing = holdWithHands(world, egill.raw, { right: reach }).grip(0.3);
  yield s.wait(0.35);
  const start = hand.getWorldPosition(new THREE.Vector3());
  let u = 0;
  const glint = new THREE.Vector3();
  sparkleTrail(world, () => { u = Math.min(1, u + 1 / 12); return glint.lerpVectors(start, at, u); }, { duration: 0.4, count: 12, seed: `egill taps ${k}` });
  yield s.wait(0.4);
  s.after(0.5, () => { pointing.release(0.35); });
  s.after(0.9, () => egill.lookAt(null));
}

/** On the trail, under the black: Kambeðla stays in her glade; Mosi with Egill on his back at the top of the trail, in the forest;
 * Þórseðla's prints in the mud below, and the animals in four of them. */
export function arriveOnTheTrail(s, c) {
  const { world, kambedla, mosi } = c;
  kambedla.raw.root.visible = false;
  c.leavingWalk?.cancel();
  const start = pathAt(TRAIL_PATH, RIDE_FROM);
  mosi.place(start.x, start.z, (Math.atan2(start.dz, start.dx) * 180) / Math.PI);
  c.prints = createMudPrints(world, { prints: TRAIL_PRINTS, heightAt: world.heightAt, size: PRINT_SIZE });
  const animals = PRINT_ANIMALS.map(({ print, kind, name, along, across, on, up = 0, turn, scale = ANIMAL_SIZE }) => {
    const [x, y, z] = c.prints.pointIn(print, along, across, on);
    return { name, kind, position: [x, y + up, z], heading: TRAIL_PRINTS[print].heading + turn, scale };
  });
  c.printCritters = createCritters(world, { spots: animals, heightAt: c.prints.groundAt, ripple: (point, strength) => c.prints.rippleAt(point, strength) });
  s.camera.cut({ label: 'trail ride', position: { actor: 'mosi', part: 'feet', offset: RIDE_CAMERA.offset, local: true }, target: 'mosi.head', fov: RIDE_CAMERA.fov });
}

/**
 * The count (scene 2): every print is a target; the next to count glimmers, and the child taps it, or Egill does when the child
 * does not (waitForPrint); each counted, Mosi and the camera go on to the next. Ends with the ten counted, Mosi by the last.
 */
export function* countPrints(s, c) {
  const { mosi, egill } = c;
  // Every print is a target from now on; the next to count glimmers. A tap on the next splashes, its number rises out of the water
  // and Mosi says it; a tap on another splashes and Mosi nods to the right one.
  const names = c.prints.targets.map(t => t.name);
  for (const t of c.prints.targets) s.target(t.name, t);
  // A tap while Mosi says a number is not lost: on the next print it counts as soon as he has said it; on another, a splash.
  const unhear = names.map((name, i) => s.onTap(name, tap => {
    c.lastTap = tap;
    if (c.waitingPrint) return; // waitForPrint hears it
    if (i === c.nextPrint) c.queuedTap = tap;
    else splashPrint(s, c, i, 'child');
  }));
  let quick = false;
  let walking = null;
  try {
    for (let k = 0; k < names.length; k++) {
      c.prints.glimmer(k);
      c.nextPrint = k;
      const by = yield* waitForPrint(s, c, k, quick);
      quick = by === 'egill';
      c.prints.glimmer(null);
      c.nextPrint = k + 1;
      const counting = countPrint(s, c, k, by);
      if (k < names.length - 1) {
        // on to the next once the number is up: Mosi to his place beside it, the camera following him and turning to it
        const next = mosiAt(k + 1);
        walking = s.after(PRINT_ON, () => { c.focus = k + 1; return mosi.walkTo([next.x, next.z], { speed: PRINT_WALK }); });
        s.after(PRINT_ON + 0.3, () => mosi.lookAt(c.prints.targets[k + 1].point, { weight: 0.8, maxPitch: 40 }));
        s.after(PRINT_ON + 0.5, () => egill.lookAt(c.prints.targets[k + 1].point, { weight: 0.7, maxPitch: 45 }));
      }
      yield counting;
    }
  } finally {
    c.prints.glimmer(null);
    for (const name of names) s.target(name, null);
    for (const stop of unhear) stop();
  }
  if (walking) yield walking;
}

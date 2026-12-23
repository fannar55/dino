import * as T from 'three';
import { createSeat, ride } from '../engine/riding.js';
import { SEAT, tapOnHer, thorsedlaLife } from './kafli3-thorsedla.js';
import { haze } from './kafli3-lookout.js';
import { sparkleBurst } from '../world/props/sparkles.js';
import { flockBird, wave, wet } from './kafli2-swim.js';
import { familyFrog, hidingLeaf, poseFrog, hornLeaf } from './kafli3-paint.js';
import { lakeFish } from '../world/critters/lake-fish.js';
import { canAskFriend, remembers } from '../engine/friends/story.js';
import { awardLeaf, gust, leafStar, liftMagic } from './kafli3-island.js';
import { makeFirefly, makeFlock, mist } from './kafli3-fireflies.js';
import { attach, feet, kickLeaves, leafFan, makeBough, makePads, makeSurge, passTrees, steerNeck, VALLEY } from './kafli3-land.js';
import { animate, ask, bone, cue, here, line, mosiLane, shot, spot, stretch, travel, walkView } from './kafli3-play.js';
export { VALLEY };
/** From above the south bank as she backs out of the trees and comes round toward the camera (its bank is kept clear below: VALLEY.leaveOut). */
export const PAST_THE_TREES = { position: [-6, 16.8, 25.1], target: [-6.8, 2.4, 6.7], fov: 49, aerial: true, label: 'Fram hjá trjánum' };

const V = T.Vector3, { sin, cos, PI } = Math;
const { lerp, smoothstep } = T.MathUtils;
// Finish a task before saving the start of the next. No timers, poses or references go into storage.
const landings = {
  reeds: [-35, 0],
  frogs: [-24.65, 0],
  forest: [-10, 0],
  branch: [5, 6],
  lake: [24, 1],
  lookout: null,
};
const stops = Object.keys(landings);
const welcomeBack = {
  reeds: 'Manstu? Við vorum komin að sefinu.',
  frogs: 'Manstu? Við ætluðum að heilsa froskunum.',
  forest: 'Hér vorum við. Í skóginum!',
  branch: 'Manstu eftir greininni?',
  lake: 'Manstu? Við vorum komin að vatninu.',
  lookout: 'Nú sjáum við allan dalinn aftur!',
};

function* remind(c, where) {
  const { s, passenger } = c;
  const text = welcomeBack[where];
  const audio = 'book_thorsedla_' + (where === 'lake' ? 'vatn' : where);
  const hello = s.say('thorsedla', { text, audio }, { listen: false, hold: .18 });
  if (!c.reduced) {
    // At the last stop our passenger has already joined the flock. One
    // firefly waves us home, then settles out of view before the search.
    const fly = passenger ?? makeFirefly(c);
    const was = { wings: fly.wings, mode: fly.mode, weight: fly.weight };
    fly.mode = 'fly';
    fly.wings = true;
    const watching = out => out.copy(fly.root.position);
    c.thorsedla.raw.lookAt(watching, { maxAngle: 10, maxPitch: 7, weight: .63 });
    c.egill.raw.lookAt(watching, { maxAngle: 31, maxPitch: 28, weight: .8 });
    try {
      yield* animate(c, 2.26, (u, t) => {
        fly.weight = sin(PI * u);
        fly.free.copy(fly.face);
        fly.free.x += 1.65;
        fly.free.z += .5 + 1.33 * sin(2 * PI * t);
        fly.free.y += 1.08 + .25 * sin(t * PI * 3);
      });
    } finally {
      Object.assign(fly, was);
      if (!passenger) fly.dispose();
      c.thorsedla.raw.lookAt(null);
      c.egill.raw.lookAt(null);
    }
  }
  yield hello;
  if (c.reduced) return;
  const beside = c.egill.raw.headPosition(new V()).add(new V(-.82, where === 'branch' ? 8.6 : 2.95, 4.5));
  const below = c.mosi.raw.headPosition(new V());
  c.egill.raw.lookAt('mosi.head', { weight: .88, maxAngle: 55, maxPitch: 42 });
  c.mosi.raw.lookAt('egill.head', { weight: .82, maxAngle: 55, maxPitch: 48 });
  try {
    yield* shot(c, { position: beside.toArray(), target: below.toArray(), aerial: true, fov: 47, label: 'Þarna er Mosi' });
    yield s.wait(2.56);
  } finally {
    c.egill.raw.lookAt(null);
    c.mosi.raw.lookAt(null);
  }
}

function init(c) {
  c.trek = { steps: 0, helped: 0, log: [], action: null, targets: [], visits: [] };
}

export function checkpoint(c, point) {
  if (point) c.trek.visits.push(point);
  if (!c.s.seeking && (!c.trek.replay || point === null)) c.s.journal.setValley(point);
}

export function* resumeValley(c) {
  init(c);
  const { s } = c;
  const saved = s.journal.valley;
  const stars = s.journal.stars;
  const earned = stars.includes('k2_thorsedla');
  c.trek.replay = earned && (stars.includes('k4_flugedla') || (saved !== 'lookout' && saved !== 'lake'));
  if (s.seeking || c.trek.replay) return null;
  // Old saves reached the meadow and the lookout before earning the star.
  // A save made on the exact frame the star lands may still say lake.
  const from = earned ? 'lookout' : saved === 'meadow' || saved === 'lookout' ? 'lake' : saved;
  if (!stops.includes(from)) return null;
  const offered = s.time;
  const choice = yield s.race(
    s.choose([{ label: 'Halda áfram', value: 'continue' }, { label: 'Frá byrjun', value: 'again' }]),
    s.wait(18),
  );
  if (choice === 'again') {
    // A restart never loses an already earned star or skips the unfinished goodbye on reload.
    if (!earned) checkpoint(c, null);
    c.trek.replay = earned;
    return null;
  }
  if (from === 'lookout' && s.time - offered < .7) yield s.wait(.7 - (s.time - offered));
  yield s.fade(1, .72);
  c.travelling = true;
  thorsedlaLife(s, c).hold();
  c.fenCritters.quiet();
  c.swish = () => tapOnHer(s, c);
  c.seat = createSeat(c.thorsedla.raw, SEAT);
  c.riding = ride(c.egill.raw, c.seat, { settle: 0 });
  c.trek.resumed = from;
  c.phase = 'aboard';
  return from;
}

export function* helpFirefly(c) {
  const { s, world } = c;
  c.travelling = true;
  yield s.camera.cut('fen_eyes');
  if (!c.reduced) s.camera.move({
    position: [7.5, 1.17, -11.12], target: [7.03, 1.12, -9.03], fov: 40, soft: 12.5,
  }, { duration: 4, ease: 'smooth' });
  yield* line(c, 'thorsedla_wait');
  if (!c.reduced) yield s.camera.cut({
    label: 'fen_who', position: [6.3, 1.06, -10.47], target: [7.62, 1.09, -9], fov: 33, soft: 12,
  });
  yield* line(c, 'egill_who');
  // Hear "Ljósfluga" on Egill, then look back over his shoulder. Both
  // delays belong to their lines, so a skip cannot move the search camera.
  const answer = !c.reduced && s.after(.54, () => {
    s.camera.cut({
      label: 'fen_missing', position: [9.04, 1.3, -9.87], target: [6.78, 1.09, -9.01], fov: 35,
    });
    s.camera.move({
      position: [9.18, 1.29, -9.8], target: [6.67, 1.06, -8.97], fov: 31,
    }, { duration: 5.85, ease: 'smooth' });
  });
  try { yield* line(c, 'thorsedla_missing'); }
  finally { if (answer) answer.cancel(); }
  // Place the hiding spots before we look down. The close-up must show
  // the same patch of water the child just saw from a distance.
  yield s.camera.cut('fen_two_shot');
  const life = attach(c, 'Við tærnar á Þórseðlu');
  const level = world.forest.water.level;
  const p = here(c, bone(c, 'FrontFootR')).setY(level + .051);
  const patch = p.clone().add(new V(.48, 0, 1.71));
  const props = [
    ['leaf', -1.91, .54],
    ['bush', -1.23, -.88],
    ['print', .08, .94],
    ['light', 1.24, -.39],
  ].map(([id, x, z], i) => {
    const at = patch.clone().add(new V(x, 0, z));
    const leaf = hidingLeaf(c, life.root, at, i);
    if (leaf) return { id, at, ...leaf };
    const obj = leafFan(life.root, at, [1, 1.26, .86, 1.1][i]);
    obj.rotation.y = i * 1.63;
    if (i === 1) leafFan(obj, new V(0, .15, 0), .78).rotation.y = .52;
    if (i === 3) leafFan(obj, new V(0, .16, 0), .7).rotation.y = .5;
    return { id, at, obj };
  });
  const lamp = props[3].at.clone().add(new V(.07, .135, 0));
  const fly = c.passenger = makeFirefly(c);
  fly.mode = 'waiting';
  fly.root.position.copy(lamp);
  fly.root.scale.setScalar(.12);
  const frog = familyFrog(world, 0, false);
  frog.scale.multiplyScalar(.84);
  frog.position.copy(props[0].at);
  frog.position.y -= .51;
  life.root.add(frog);
  const fish = lakeFish(world, 'aborri', 2.35);
  fish.position.copy(props[2].at);
  fish.position.y -= .3;
  life.root.add(fish);
  const target = patch.clone().add(new V(0, .24, -.14));
  try {
    const feet = !c.reduced && s.after(1.34, () => {
      s.camera.move({
        position: [.48, 2.1, 1.01], target: [.28, .86, -7.76], fov: 35,
      }, { duration: 4.55, ease: 'smooth' });
    });
    try { yield* line(c, 'thorsedla_toes'); }
    finally { if (feet) feet.cancel(); }
    yield* shot(c, { position: patch.clone().add(new V(.72, 2.38, 4.76)), target, fov: 44, label: 'Undir laufinu' });
    yield* line(c, 'egill_peek');
    const left = [...props];
    const light = props[3];
    const shimmer = s.after(0, function* () {
      while (true) {
        fly.signal = s.time;
        s.sfx('littleLight', { pan: .34 });
        sparkleBurst(world, lamp, { count: 9, spread: .29, colour: '#ffed65', size: .105 });
        if (!c.reduced) yield* animate(c, .86, (_, t) => {
          light.obj.rotation.z = .13 * sin(PI * t) * sin(PI * 3 * t);
        });
        yield s.wait(Math.max(0, 4.85 - (s.time - fly.signal)));
      }
    });
    try {
      while (left.length) {
        const name = yield* ask(c, 'search', 'Hvar blikkar ljósið?', left.map((o) => spot(o.id, o.at, .79)), {
          // Both the hint and the first idle assist use this same leaf.
          hint: left.indexOf(light),
          after: 5,
          voice: left.length === 4 ? 'thorsedla_blink' : null,
          help: 13,
        });
        const entry = left.splice(left.findIndex((o) => o.id === name), 1)[0];
        const from = entry.at;
        if (name === 'leaf') s.sfx('frog');
        if (name === 'bush') s.sfx('birds');
        s.sfx('treeRustle', { drops: true });
        wave(c, from, .89);
        if (name === 'light') break;
        yield* animate(c, 1.42, (u, t) => {
          entry.move?.(u);
          entry.obj.rotation.z = .82 * sin(PI * u);
          entry.obj.position.y = from.y + .48 * sin(PI * t);
          if (name === 'leaf' || name === 'print') {
            const animal = name === 'leaf' ? frog : fish;
            if (animal === frog) poseFrog(frog, 0, sin(PI*t));
            if (animal === fish) fish.morphTargetInfluences[0] = .5 + .48 * sin(6 * PI * t);
            animal.position.copy(from);
            animal.position.x += 1.36 * u;
            animal.position.y += 1.32 * sin(PI * t) - .54 * u;
          }
        });
        if (name === 'print' || name === 'leaf') wet(c, from, .6);
      }
    } finally {
      shimmer.cancel();
      light.obj.rotation.z = 0;
    }
    yield* animate(c, 1.43, (u, t) => {
      props[3].move?.(u);
      props[3].obj.position.x = props[3].at.x + u * 1.35;
      props[3].obj.rotation.z = .88 * sin(PI * t);
      fly.root.position.y = lamp.y + .11 * u;
      fly.root.scale.setScalar(.12 + .88 * u);
    });
    fly.signal = s.time;
    s.sfx('littleLight');
    yield* shot(c, {
      position: lamp.clone().add(new V(.4, .54, 1.51)),
      target: lamp.clone().add(new V(0, .16, 0)),
      fov: 36,
      label: 'Blautir vængir',
    });
    yield* line(c, 'egill_wings');
    yield* shot(c, { position: [-.86, 2.28, -2.3], target: [4.38, .85, -8.04], fov: 41, label: 'Vinkonan' });
    yield* line(c, 'thorsedla_nose');
    yield* ask(c, 'board', 'Hjálpaðu henni upp á snoppuna', [
      spot('passenger', fly.root.position, .91),
      spot('nose', 'thorsedla.head', 1.18),
    ], {
      drag: (e) => e.dy < 0 ? 'passenger' : null,
      help: 10,
    });
    fly.from.copy(fly.root.position);
    fly.mode = 'board';
    s.sfx('float');
    gust(c, () => fly.root.position, 2.85, .32);
    yield* animate(c, 2.66, (u) => {
      fly.weight = u;
    });
    fly.mode = 'nose';
    fly.greeting = true;
    c.thorsedla.raw.blink();
    s.sfx('littleLight');
    yield* shot(c, 'fen_eyes');
    yield* line(c, 'thorsedla_together');
    fly.greeting = false;
  } finally {
    life.dispose();
    c.travelling = false;
  }
}

function* reeds(c) {
  yield* shot(c, 'reeds');
  c.s.sfx('birds');
  yield* line(c, 'thorsedla_valley');
  c.trek.goal = .52;
  yield* line(c, 'thorsedla_walk');
  yield* travel(c, [landings.frogs]);
}

function* sendWave(c, lane, end, surge) {
  const { s, trek, reduced, world } = c;
  const level = world.forest.water.level;
  const p = lane.baby.g.position, x = p.x;
  // Sample the planted ankle before the lift. The last stride and a resume
  // leave the foot in different places in the pond.
  const foot = here(c, bone(c, 'FrontFootR')).setY(level);
  wave(c, p.clone().add(new V(-.84, 0, 0)), .76, 'aim');
  yield* animate(c, .92, (_, t) => {
    const lift = smoothstep(t, 0, .61) * (1 - smoothstep(t ** 2, .47, 1));
    trek.pawLift = lift * (reduced ? .69 : 1);
  });
  trek.stampAt = s.time;
  s.sfx('giantStep');
  s.sfx('splash');
  wet(c, foot, 1.83, 'stamp');
  wave(c, foot, 3.86, 'stamp-ring');
  c.ripple(foot, 5);
  // The crest first crosses the open water, then carries just this family.
  const dx = x - .94 - foot.x, dz = p.z - foot.z;
  const approach = Math.hypot(dx, dz) / 9;
  const ride = 1.23;
  yield* animate(c, approach + ride, (_, t) => {
    const age = t * (approach + ride);
    const a = Math.min(1, age / approach);
    const b = Math.max(0, (age - approach) / ride);
    const u = smoothstep(b, 0, 1), bob = sin(PI * b) ** 2;
    const height = (reduced ? .37 : .94) * smoothstep(a, 0, .7) * (1 - smoothstep(b, .54, 1));
    p.x = lerp(x, end, u);
    p.y = level + .08 + (reduced ? .19 : .62) * bob;
    lane.pitch = reduced ? 0 : .21 * sin(2 * PI * b);
    lane.baby.frog.position.y = .084 + (reduced ? 0 : .21 * sin(PI * b));
    surge(foot, foot.x + dx * a + p.x - x, foot.z + dz * a, age, Math.atan2(dz, dx) * (1 - smoothstep(a, .3, 1)), height);
  });
  wave(c, p, 1.54, 'landing');
}

function* frogs(c) {
  const { s, world, trek } = c;
  const life = attach(c, 'Froskafjölskyldan');
  const lanes = makePads(c, life.root);
  trek.goal = .19;
  const surge = makeSurge(life.root, c.reduced);
  const view = VALLEY.shots.pads;
  yield* shot(c, {
    ...view,
    label: 'Á liljublöðunum',
    position: (out) => {
      out.fromArray(view.position);
      const age = s.time - (trek.stampAt ?? -10);
      if (!c.reduced && age < .64) out.y -= .23 * sin(28 * age) * Math.exp(-6 * age);
      return out;
    },
  });
  const level = world.forest.water.level;
  life.run(() => {
    for (const [i, lane] of lanes.entries()) {
      lane.mum.g.position.y = level + .08 + .026 * sin(s.time * 2 + i);
      lane.baby.g.rotation.z = .031 * sin(s.time * 3 + i) + (lane.pitch ?? 0);
      const age = s.time-(lane.reunion ?? -10);
      const breath = c.reduced ? 0 : .46+.29*sin(s.time*3+i*1.6);
      const leap = age < 1.13 ? sin(PI*age/1.13) : 0;
      poseFrog(lane.mum.frog,breath,0,.49*leap);
      poseFrog(lane.baby.frog,breath,leap,.67*Math.abs(lane.pitch ?? 0));
    }
  });
  try {
    s.sfx('frog');
    yield* line(c, 'egill_frogs');
    yield* line(c, 'thorsedla_wave');
    trek.pads = [0, 0, 0];
    while (lanes.some((l) => l.steps < 2)) {
      const open = lanes.filter((l) => l.steps < 2);
      const points = open.map((l) => {
        const p = l.baby.g.position.clone();
        p.x -= .84;
        return spot('frog' + lanes.indexOf(l), p, .71);
      });
      const hit = yield* ask(c, 'wave', 'Ýttu laufinu með öldu', points, {
        voice: trek.pads.every((n) => n === 0) ? 'thorsedla_pad' : null,
        tap: ({ x, y }) => {
          const { width, height } = world.renderer.domElement.getBoundingClientRect();
          let nearest = 1.62, chosen = null;
          for (const l of open) {
            const q = l.baby.g.position.clone().project(world.camera);
            const d = Math.hypot((q.x - x * 2 / width + 1) * 1.3, q.y + y * 2 / height - 1);
            if (d < nearest && d < .26) {
              nearest = d;
              chosen = 'frog' + lanes.indexOf(l);
            }
          }
          return chosen;
        },
      });
      const i = +hit.slice(4), l = lanes[i];
      const end = ++l.steps === 1 ? (l.start - 14.11) * .5 : -14.11;
      trek.pads[i] = l.steps;
      yield* sendWave(c, l, end, surge);
      s.sfx('frog', { pan: (i - 1) * .44 });
      if (l.steps === 2) {
        l.reunion = s.time;
        yield* animate(c, 1.13, (u, t) => {
          const a = l.baby.frog;
          a.position.x = .123 + 1.13*u;
          a.position.z = .158 + .39*u;
          a.position.y = .084 + .89 * sin(t * PI);
          l.mum.frog.position.y = .085 + .15 * sin(t * PI) ** 2;
        });
        sparkleBurst(world, l.mum.g.position, { count: 16, spread: .71, colour: '#fff078' });
        s.sfx('pearl', { index: i + 1 });
      }
    }
    yield* line(c, 'egill_frogwin');
    yield* travel(c, [[-17.5, 0], landings.forest]);
  } finally {
    life.dispose();
  }
}

// Approach the outside of the back leg on the count, then recoil on "úff".
// Keep the horns clear of the belly and back out along the same line.
function* giveAPush(c) {
  const { s, mosi } = c;
  const { x, z } = mosi.raw.root.position;
  yield s.wait(1.65);
  yield mosi.walkTo([-12.35, 4.51], { speed: 1.24, fade: .26 });
  s.sfx('giantStep');
  yield s.wait(.41);
  yield mosi.walkTo([x, z], { speed: 1.87, fade: .26, backwards: true });
}

function* forest(c) {
  const { s, trek: t, thorsedla: her, mosi } = c;
  t.goal = .15;
  yield* shot(c, 'trunks');
  yield* line(c, 'thorsedla_trees');
  yield* ask(c, 'squeeze', 'Kemst Þórseðla á milli?', [spot('trees', [-3.2, 2.41, 0], 2.42)]);
  yield* shot(c, { position: [4, 2.9, 17.8], target: [-3, 3.8, 0], fov: 46, label: 'Maginn minn!' });
  yield her.walkTo([-6.46, 0], { speed: 1.04 });
  t.rustleAt = s.time;
  s.sfx('treeRustle', { drops: true });
  kickLeaves(c, new V(-3.2, 6.35, 1.78));
  if (!c.reduced) {
    s.sfx('birds', { pan: -.31 });
    for (let i=0; i<4; i++) s.after(.07+i*.094, () => {
      flockBird(c, i, new V(-3.1+i*.36, 5.87+i*.21, 2.62), i%3 ? 1 : -1);
    });
  }
  yield* line(c, 'thorsedla_belly');
  yield* shot(c, { position: [-6, 4.2, 12.92], target: [-10.2, 2.5, 2], fov: 36, label: 'Mosi ýtir' });
  yield s.all(line(c, 'mosi_belly'), giveAPush(c));
  yield* shot(c, { position: [11.8, 3.8, 6.7], target: [-.86, 5.06, 0], fov: 49, label: 'Stærri en skógurinn' });
  yield* line(c, 'thorsedla_over');
  yield* stretch(c, 'over', 'Lyftu höfðinu', 1);
  yield* shot(c, { position: [.1, 12.1, 15.7], target: [2, .5, 6.1], fov: 53, label: 'Leiðin fram hjá trjánum', aerial: true });
  yield* line(c, 'egill_path');
  yield* ask(c, 'stream', 'Finndu lækinn', [spot('creek', [2, .25, 6], 3.1)]);
  // Duck before turning. A long neck needs space beneath the canopy.
  yield* shot(c, { position: [10.8, 5.86, 4.56], target: [.45, 5.74, 0], fov: 48, label: 'Undir greinarnar' });
  yield s.all(
    stretch(c, 'duck', 'Dragðu niður til að beygja hálsinn', .13, 'under', [1.86, 2.54, .36]),
    mosi.turnTo(49, { rate: 54 }),
  );
  s.sfx('treeRustle', { drops: true });
  t.rustleAt = s.time;
  kickLeaves(c, new V(-2.87, 5.6, 2.42));
  // Clear the full length of her neck before turning. Mosi leads around the outside.
  yield* shot(c, { position: [6.7, 2.54, 1.16], target: [-4, 3.49, 0], fov: 43, label: 'Til baka milli stofnanna' });
  const around = mosi.walkTo([[-9.65, 11.12], [-5.4, 13.07], [1.3, 12.5]], { speed: 2.46 });
  yield her.walkTo([-14.3, 0], { speed: 1.72, backwards: true });
  yield* shot(c, PAST_THE_TREES);
  yield her.turnTo(78, { rate: 34 });
  yield around;
  yield her.walkTo([[-13.16, 5.85], [-10.2, 7.12], [-5.2, 7.12]], { speed: 1.96, turnRate: 42 });
  yield her.turnTo(0, { rate: 37 });
  yield* travel(c, [[.8, 6.72], [5, 6]]);
}

function* branch(c, bough) {
  const { s, trek: t } = c;
  t.goal = 0;
  yield* shot(c, 'bough');
  yield c.mosi.walkTo([8.86, 10.54], { speed: 2.1 });
  yield c.mosi.turnTo(0, { rate: 54 });
  yield* line(c, 'mosi_branch');
  yield* line(c, 'thorsedla_branch');
  yield* ask(c, 'branch', 'Snertu greinina', [
    spot('bough', [15.93, 2.22, 8.24], 2.31),
    spot('tip', [16.21, 1.93, 10.77], 1.31),
    spot('limb', [15.7, 2.57, 4.68], 2.27),
  ]);
  yield* shot(c, { position: [11.6, 5.72, 19.7], target: [13.9, 5.15, 6.28], fov: 45, label: 'Greinin lyftist' });
  t.lifting = true;
  const passenger = c.passenger.root;
  s.after(0, function* () {
    yield s.until(() => t.height > .025);
    gust(c, () => passenger.position, 3.2, .81);
  });
  yield* stretch(c, 'lift-branch', 'Lyftu greininni', .88, 'raise', [15.93, 3.55, 7.45]);
  t.lifting = false;
  s.sfx('treeRustle', { drops: true });
  kickLeaves(c, new V(15.96, 7.3, 7.5));
  yield* shot(c, { position: [20.48, 1.26, 17.7], target: [14.3, 4.24, 7.88], fov: 49, label: 'Mosi kemst undir' });
  t.goal = .33;
  if (!c.reduced) hornLeaf(c);
  yield c.mosi.walkTo([22.58, 10.13], { speed: 2.55 });
  const raised = bough.rotation.x;
  t.releasedAt = s.time;
  yield* animate(c, 1.15, (u) => {
    bough.rotation.x = lerp(raised, -1.34, u);
  });
  yield* c.say('egill', 'k2_egill_yes');
  yield* travel(c, [[11.1, 6], [18.1, 6], [24, 1]]);
}

function* lake(c, flock, fog) {
  const { s, trek: t, world } = c;
  t.goal = .06;
  fog.thick = 1;
  flock.mode = 'lake';
  yield* shot(c, 'reflections');
  c.passenger.signal = s.time;
  flock.signal = s.time+1.15;
  s.sfx('littleLight', { pan: -.28 });
  s.after(1.15, () => s.sfx('littleLight', { pan: .31 }));
  yield* line(c, 'egill_mirror');
  yield* line(c, 'thorsedla_mirror');
  for (let n = 0; n < 3; n++) {
    const choices = flock.refPoints.map((p, i) => spot('pond' + i, p, 1.27)).filter((_, i) => flock.reflection[i] > 0);
    const id = yield* ask(c, 'reflection', 'Snertu ljósin í vatninu', choices);
    const i = +id.slice(4);
    s.sfx('littleLight', { pan: (i - 1) * .54 });
    wave(c, flock.refPoints[i], 2.12);
    yield* animate(c, 1.35, (u) => {
      flock.reflection[i] = 1 - u;
    });
  }
  yield* line(c, 'egill_lost');
  yield* shot(c, 'haven');
  yield* line(c, 'thorsedla_reflect');
  yield* ask(c, 'sky', 'Hvar eru þær?', [spot('sky', [27, 9, 0], 2.1)], {
    tap: ({ y }) => y < world.renderer.domElement.getBoundingClientRect().height * .49 ? 'sky' : null,
    drag: (e) => e.dy < 0 ? 'sky' : null,
  });
  flock.mode = 'sky';
  flock.signal = s.time;
  s.sfx('littleLight');
  yield* line(c, 'egill_sky');
  yield* reunion(c, flock, fog);
}

function* reunion(c, flock, fog) {
  const { world, s, trek: t, passenger: fly } = c;
  const here = c.thorsedla.raw.root.position;
  const view = {
    position: (out) => out.set(here.x + 5.61 + t.height * 1.46, 2.64 + t.height * 1.85, here.z + 16.47 + t.height * 1.89),
    target: (out) => out.set(here.x + 4.24, 4.57 + t.height * .62, here.z),
    fov: 45,
    label: 'Upp fyrir þokuna',
  };
  yield* shot(c, view);
  world.music?.setLevel?.(.08, 2.1);
  yield* line(c, 'thorsedla_rise');
  s.sfx('thorsedlaCall', { pan: .32 });
  yield s.wait(.86);
  s.sfx('littleLight');
  yield s.wait(1.38);
  s.after(0, function* () {
    yield s.until(() => t.height > .17);
    liftMagic(c, 3.8, new V(20.3, 1.6, 10.6));
  });
  yield* stretch(c, 'rise', 'Upp fyrir þokuna', 1, 'rise', [30.62, 6.83, 1]);
  world.music?.setLevel?.(1.16, 4);
  yield* shot(c, {
    position: [32.27, 10.05, 5.28],
    target: (out) => c.egill.raw.headPosition(out).add(new V(.22, -.51, 0)),
    fov: 41,
    aerial: true,
    label: 'Sólin á vængjunum',
  });
  s.sfx('windHigh');
  fly.sunlight = s.time;
  s.after(1.43, () => s.sfx('ripple', { level: .34 }));
  yield* line(c, 'egill_sun');
  yield s.until(() => s.time-fly.sunlight > 2.68);
  fly.wings = true;
  yield* line(c, 'thorsedla_fly');
  fly.from.copy(fly.root.position);
  fly.mode = 'fly';
  fly.weight = 0;
  yield* shot(c, 'haven');
  s.sfx('fireflyChoir');
  fly.signal = s.time;
  flock.signal = s.time + 1.15;
  c.thorsedla.raw.blink();
  if (canAskFriend(s, c) && remembers(s, 'thorsedla_blink')) {
    s.after(.56, () => { c.thorsedla.raw.blink(); });
    s.after(1.15, () => { c.egill.raw.blink(); });
    s.after(1.71, () => { c.egill.raw.blink(); });
  }
  yield* animate(c, 6.3, (u, k) => {
    fly.weight = smoothstep(k, 0, .54);
    fly.free.copy(fly.from).add(new V(sin(PI * k * 3) * 1.29 - 2.65 * u, .81 + sin(k * PI) * .96, cos(k * PI * 4)));
    fog.thick = 1 - u * .58;
    flock.join = u;
  });
  sparkleBurst(world, fly.root.position, { count: 17, size: .24, spread: 1.33, colour: '#ffec7d' });
  c.discover('firefly', fly.root.position);
  fly.from.copy(fly.root.position);
  fly.free.copy(fly.from);
  fly.mode = 'star';
  c.egill.lookAt(flock.center, { maxAngle: 42, maxPitch: 32 });
  yield* shot(c, {
    position: (out) => out.set(34.55, 7.45, 13.82 - (c.reduced ? 0 : .56 * (1 - flock.fade))),
    target: [31.58, 9.41, 1],
    fov: 36,
    aerial: true,
    label: 'Stjarna úr ljósflugum',
  });
  s.sfx('littleLight');
  const egill = s.after(1.18, () => line(c, 'egill_lights'));
  const last = new V();
  const formation = s.after(0, () =>
    animate(c, 3.14, (u) => {
      flock.form = u;
      last.set(.065,1.46,0).applyQuaternion(world.camera.quaternion).add(flock.center);
      const a = smoothstep(u,.18,.83);
      fly.free.lerpVectors(fly.from,last,a);
      if (!c.reduced) fly.free.x += 1.85*sin(PI*a);
    }));
  // The outline becomes recognizable a little before the last few lights settle.
  yield s.until(() => flock.form >= .83);
  fly.signal = s.time;
  s.sfx('littleLight');
  if (!c.reduced) sparkleBurst(world,last,{ count: 9, spread: .59, colour: '#ffe486', size: .135 });
  flock.passenger = fly;
  t.reunited = true;
  const guide = cue(c, 'Snertu stjörnuna');
  try {
    const star = s.star('k2_thorsedla', flock.center, leafStar(c, flock, guide));
    yield s.all(formation, egill);
    yield s.until(() => flock.fade < 1 || star.done);
    yield s.all(line(c, 'mosi_third'), star);
  } finally {
    c.egill.lookAt(null);
    guide?.remove();
    fly.dispose();
    c.passenger = flock.passenger = null;
  }
  flock.mode = 'off';
  checkpoint(c, 'lookout');
  awardLeaf(c);
  yield* shot(c, {
    position: [34.5, 9.12, 6.23],
    target: (out) => c.egill.raw.headPosition(out).add(new V(.14, -.71, 0)),
    fov: 34,
    aerial: true,
    label: 'Ofan við þokuna',
  });
  yield* line(c, 'thorsedla_leaf');
  yield* shot(c, 'haven');
}

function stage(c, where) {
  const { mosi, thorsedla: her, trek: t } = c;
  const [x, z] = landings[where];
  her.place(x, z, 0);
  her.raw.play('idle', { fade: .18 });
  mosi.place(...mosiLane(x, z, where === 'branch'), 0);
  t.first = where !== 'reeds';
  c.passenger ??= makeFirefly(c);
  t.goal = t.height = (where === 'lake' || where === 'branch') ? .06 : 1;
}

function restoreFen(c) {
  const { world } = c;
  c.thorsedla.place(-2, -9, 0);
  c.mosiComing = c.mosi.place(4.6, -4.2, 180); // already in place, including a direct resume at the lookout
  const a = c.thorsedla.raw.play('liftUp', { fade: .08 });
  a.time = a.getClip().duration - .0001;
  a.paused = false;
  a.setEffectiveTimeScale(0);
  c.farFriends.show(true);
  c.travelling = false;
  if (world.scene.fog && c.fogDensity) world.scene.fog.density = c.fogDensity * 1.6;
}

export function* visitValley(c, resume) {
  const { s, world, trek: t } = c;
  const from = resume || 'reeds';
  yield c.farFriends.ready();
  if (!resume) yield s.fade(1, 1.08);
  c.egill.lookAt(null);
  c.mosi.lookAt(null);
  c.travelling = true;
  c.phase = 'valley';
  c.fogDensity ??= world.scene.fog?.density;
  const props = [c.fenCritters.critters.group, c.berries.group, c.basket.group];
  const visible = props.map((o) => o.visible);
  for (const g of props) g.visible = false;
  c.farFriends.show(false);
  if (from !== 'lookout') {
    yield s.goTo('dalur', { fade: 0 });
    const life = attach(c, 'Þokudalur');
    const release = steerNeck(c);
    try {
      stage(c, from);
      feet(c, life.root);
      passTrees(c, life);
      const fog = mist(c, life);
      const bough = makeBough(c, life);
      bough.visible = stops.indexOf(from) <= stops.indexOf('branch');
      life.run(() => {
        if (t.lifting) bough.rotation.x = -.96 * smoothstep(t.height, 0, .85);
      });
      const flock = makeFlock(c, life);
      haze(c, 1.34, .53);
      yield s.wait(.4);
      const startView = ['reeds', 'pads', 'trunks', 'bough', 'reflections'][stops.indexOf(from)];
      s.camera.cut(resume && !c.reduced ? walkView(c, 'shoulder') : startView, { check: false });
      yield s.fade(0, 1.16);
      if (resume) yield* remind(c, from);
      for (const name of stops.slice(stops.indexOf(from), -1)) {
        checkpoint(c, name);
        t.place = name;
        if (name === 'reeds') yield* reeds(c);
        if (name === 'frogs') yield* frogs(c);
        if (name === 'forest') yield* forest(c);
        if (name === 'branch') yield* branch(c, bough);
        if (name === 'lake') yield* lake(c, flock, fog);
      }
      yield* line(c, 'thorsedla_home');
      yield s.fade(1, 1.12);
    } finally {
      release();
      c.thorsedla.raw.setStepListener();
      c.mosi.raw.setStepListener();
      life.dispose();
      world.music?.setLevel?.(1, .78);
    }
    yield s.goTo('fen', { fade: 0 });
  } else {
    checkpoint(c, 'lookout');
    awardLeaf(c);
  }
  props.forEach((g, i) => {
    g.visible = visible[i];
  });
  restoreFen(c);
  s.releaseLocation('dalur');
  yield s.wait(.43);
  c.lookout = c.egill.raw.headPosition(new V());
  c.phase = 'lookout';
  s.camera.cut(from === 'lookout' && !c.reduced ? walkView(c, 'shoulder') : {
    position: { actor: 'egill', part: 'feet', offset: [-4.1, 1.9, -4.2] },
    target: 'egill.head',
    fov: 48,
    aerial: true,
    label: 'Heima í Feninu',
  });
  yield s.fade(0, 1.16);
  if (from === 'lookout') yield* remind(c, from);
  else s.sfx('travelReply', { place: 'giant' });
  yield s.wait(.77);
}

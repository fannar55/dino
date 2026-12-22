// Chapter 1. The same warm flecks lead from Egill's wave to the little animals, the
// flowers and the first star. Use the already warmed points material on the game clock.
import * as THREE from 'three';
import { FLOWER_ICON } from '../engine/scene/ui.js';
import { STAR_RISE } from './kafli1-star.js';
import { glints, run, sparkleBurst, sparkleTrail } from '../world/props/sparkles.js';

export function glint({ world, reduced }, point, reach, seed) {
  if (reduced) return;
  sparkleBurst(world, point, {
    count: 8, duration: 0.94, size: reach * 0.84, spread: reach, seed: 'k1 ' + seed,
  });
}

// A silver line in the grass, long after the snail itself has moved on.
// Both points are [x, z] in metres. Call the returned function on an early cut.
export function snailTrail({ world, reduced }, from = [4.02, 1.86], to = [5.44, 1.48]) {
  if (reduced) return () => {};
  const set = glints(world, {
    count: 18, life: 1.45, spread: .04, fall: .01, size: .13,
    colour: '#d3fff2', seed: 'snigill',
  });
  for (let i = 0; i < set.birth.length; i++) {
    const t = i / (set.birth.length - 1);
    const x = THREE.MathUtils.lerp(from[0], to[0], t);
    const z = THREE.MathUtils.lerp(from[1], to[1], t) + .14 * Math.sin(2 * Math.PI * t);
    set.position.set([x, world.heightAt(x, z) + .13, z], i * 3);
    set.birth[i] = 1.6 * t;
  }
  const trail = run(world, set, 3.05, 'slóð snigilsins');
  return () => trail.cancel();
}

// Collecting is visible even with Egill's back to the camera. The flowers are the same
// ones the child can give away a few seconds later. No hit areas over the search.
export function flowerCounter({ world, flowers, reduced }) {
  const doc = world.page ?? globalThis.document;
  const strip = doc.createElement('div');
  strip.className = 'k1-flowers';
  strip.setAttribute('role', 'status');
  strip.setAttribute('aria-atomic', 'true');
  const label = doc.createElement('span');
  label.className = 'k1-total';
  const score = n => { label.textContent = 'Glóblóm ' + n + ' af ' + flowers.length; };
  score(0);
  const buds = flowers.map(() => {
    const bud = doc.createElement('span');
    bud.className = 'k1-bud';
    bud.innerHTML = FLOWER_ICON;
    return bud;
  });
  strip.append(label, ...buds);
  doc.body.append(strip);
  return {
    collect(index) {
      score(index + 1);
      const bud = buds[index];
      bud.classList.add('k1-bloom');
      if (!reduced) bud.animate?.([
        { transform: 'scale(.68) rotate(-23deg)' },
        { transform: 'scale(1.25) rotate(8deg)', offset: 0.48 },
        { transform: 'scale(.96) rotate(-2deg)', offset: 0.82 },
        { transform: 'none' },
      ], { duration: 500, easing: 'ease-out' });
    },
    remove() { strip.remove(); },
  };
}

export function flowerFlight({ world, reduced }, flower, index) {
  if (reduced) return;
  // Leave the last stretch clear: a point too close to the camera would cover Egill.
  sparkleBurst(world, flower.point, { count: 15, duration: 0.72, spread: 0.68, colour: '#ffd36e', size: 0.29, seed: 'picked ' + index });
  sparkleTrail(world, () => flower.point, {
    duration: 0.48, count: 30, life: 0.42, size: 0.16, colour: '#e9b5ff', seed: 'stem ' + index,
  });
}

// Crests on the baked model in actor-local metres, from neck to tail. One light
// runs along the tips of the row the child just lit and lifts off the last crest.
const CRESTS = [
  [[1.63, 2.64, 0.12], [1.32, 2.91, 0.3], [0.87, 3.36, 0.34]],
  [[0.21, 3.77, 0.05], [-0.39, 3.57, 0.08], [-0.91, 3.67, 0.04]],
  [[-1.42, 3.09, 0.13], [-1.76, 3.11, 0.1], [-2.2, 2.61, 0.12], [-2.61, 2.23, 0.12]],
];

// The same three pockets that held the flowers now collect three notes.
// A lower or higher note sits lower or higher on its stem.
function musicCounter(c, remembered) {
  const doc = c.world.page ?? globalThis.document;
  const strip = doc.createElement('div');
  strip.className = 'k1-flowers k1-notes';
  strip.setAttribute('role', 'status');
  const notes = CRESTS.map(() => {
    const bud = doc.createElement('span');
    bud.className = 'k1-bud';
    bud.setAttribute('aria-hidden', 'true');
    bud.innerHTML = '<svg viewBox="0 0 42 42" fill="#6b4385"><path d="M25 29V6c0 3 6 6 9 10" fill="none" stroke="#6b4385" stroke-width="3.6" stroke-linecap="round"/><ellipse cx="19" cy="30" rx="8" ry="5.6" transform="rotate(-20 19 30)"/></svg>';
    return bud;
  });
  strip.append(...notes);
  doc.body.append(strip);
  function draw(tune) {
    const last = tune.slice(-3);
    strip.setAttribute('aria-label', 'Lagið mitt. ' + last.length + ' af 3');
    notes.forEach((note, i) => {
      note.classList.toggle('k1-bloom', i < last.length);
      if (i < last.length) note.children[0]?.style.setProperty('transform', 'translateY(' + (1 - last[i]) * 8 + '%)');
    });
  }
  // The first complete tune is a keepsake. On later visits leave its
  // three notes up as a reminder while the child plays along freely.
  draw(remembered);
  return {
    ring(index, demoStep) {
      if (!remembered.length && demoStep < 0) draw(c.tune);
      if (c.reduced) return;
      notes.forEach((note, i) => {
        const pulse = demoStep >= 0 ? remembered.length && i === demoStep
          : remembered.length ? remembered[i] === index : i === Math.min(2, c.tune.length - 1);
        if (pulse) note.animate?.([{ transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 340, easing: 'ease-out' });
      });
    },
    remove: () => strip.remove(),
  };
}

// Down from each tip to the face of the plate, in the same frame as the flower glints.
// The larger plates have a wider hit area. Taps follow the orbit through
// the normal world picker, including on narrow screens. No extra wait in the script.
export function playPlates(c, { composing = false, remembered = [] } = {}) {
  const { s, glow, world } = c;
  const counter = composing || remembered.length ? musicCounter(c, remembered) : null;
  const touched = [0, 0, 0];
  const gold = new THREE.Color('#ffcb6e');
  const tint = new THREE.Color();
  let playing = true;
  let child = false;
  let last = -Infinity;
  function ring(index, demoStep = -1) {
    const demo = demoStep >= 0;
    if (!playing || (!demo && s.time - last < 0.105)) return;
    if (!demo) {
      child = true;
      last = s.time;
      (c.tune ??= []).push(index);
      if (c.tune.length > 5) c.tune.shift();
    }
    counter?.ring(index, demoStep);
    touched[index] = 0.7;
    glow.setRowColour(index, gold);
    s.sfx('plateNote', { index, level: demo ? 0.46 : 1 });
    const [x, y, z] = CRESTS[index][1];
    glint(c, { actor: 'kambedla', part: 'feet', offset: [x, y, z], local: true }, 0.53, 'chime ' + index);
  }
  const stops = [];
  CRESTS.forEach((tips, index) => {
    tips.forEach(([x, y, z], i) => {
      const name = 'k1-plate-' + index + '-' + i;
      s.target(name, {
        point: { actor: 'kambedla', part: 'feet', offset: [x, y - 0.31, z], local: true },
        radius: index === 1 ? 0.57 : 0.43,
      });
      const off = s.onTap(name, () => ring(index));
      stops.push(() => { off(); s.target(name, null); });
    });
  });
  world.effects.add({
    update(dt) {
      if (!playing) return false;
      for (let i = 0; i < touched.length; i++) {
        if (touched[i] <= 0) continue;
        touched[i] = Math.max(0, touched[i] - dt);
        const k = THREE.MathUtils.smoothstep(touched[i], 0, 0.56);
        glow.setRowColour(i, k ? tint.copy(glow.colour).lerp(gold, k) : null);
      }
      return true;
    },
  });
  let echo;
  let demoEnd = Infinity;
  return {
    resting: () => s.time > Math.max(last + .92, demoEnd),
    invite() {
      echo = s.after(0.35, function* echoNotes() {
        for (let i = 0; i < CRESTS.length && !child; i++) {
          ring(remembered[i] ?? i, i);
          yield s.wait(0.53);
        }
        demoEnd = s.time + .47;
      });
    },
    stop() {
      playing = false;
      counter?.remove();
      echo?.cancel();
      for (const stop of stops) stop();
      for (let i = 0; i < CRESTS.length; i++) glow.setRowColour(i, null);
    },
  };
}

export function lightRow({ world, reduced }, index) {
  if (reduced) return;
  const tips = CRESTS[index];
  const set = glints(world, {
    count: tips.length * 8, life: 0.86, spread: 0.35, fall: 0.06, size: 0.33,
    colour: '#ffcb68', seed: 'plate ' + index, look: { rise: 0.4, swirl: 1.1, vary: 1 },
  });
  tips.forEach((offset, i) => {
    const top = world.resolvePoint({ actor: 'kambedla', part: 'feet', offset, local: true });
    for (let j = 0; j < 8; j++) {
      const k = i * 8 + j;
      top.toArray(set.position, k * 3);
      set.birth[k] = 0.21 + 0.4 * i / (tips.length - 1) + j * 0.021;
    }
  });
  run(world, set, 1.64, 'glow flower on plates');
}

// Two strands of pollen twine around the first star's path, leaving its face clear.
export function risingStardust({ world, reduced }, source) {
  if (reduced) return;
  const origin = world.resolvePoint(source);
  const set = glints(world, {
    count: 88, life: 0.85, spread: 0.24, size: 0.27, fall: 0.17, seed: 'first star',
    colour: '#ffb342', look: { rise: 0.3, vary: 1, swirl: 0.75 },
  });
  const point = new THREE.Vector3();
  for (let i = 0; i < set.birth.length; i++) {
    const t = Math.floor(i / 2) / 43;
    const turn = 2.6 * Math.PI * t + (i % 2) * Math.PI;
    const radius = 0.24 + 0.47 * Math.sin(Math.PI * t);
    point.set(radius * Math.cos(turn), STAR_RISE.height * t * t * (3 - 2 * t), radius * Math.sin(turn)).add(origin);
    point.toArray(set.position, i * 3);
    set.birth[i] = STAR_RISE.seconds * t;
  }
  run(world, set, STAR_RISE.seconds + 0.85, 'first stardust');
}

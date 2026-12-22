// Short replies in the unscored spaces between arrivals. All use scene time
// and the existing cast, including the first flyer and frog in the crowd.
import * as T from 'three';
import { canAskFriend, remembers, birdName, plateTune, friendLine, courage } from '../engine/friends/story.js';
import { createModel } from '../world/critters/models.js';
import { sparkleBurst } from '../world/props/sparkles.js';
import { eyesOf } from '../engine/neck-ride.js';
import { NOSE_SEAT } from './kafli2-frog-seat.js';

const V = T.Vector3;

export function friendsAtTheTop(c) {
  const { s } = c;
  if (!canAskFriend(s, c)) return;
  c.memories = {
    name: birdName(s), tune: plateTune(s),
    blink: remembers(s, 'thorsedla_blink'), snail: remembers(s, 'mosi_alone'),
    frog: remembers(s, 'uggedla_frog'), puff: remembers(s, 'gramedla_softer'),
    together: courage(s) === 'mosi',
  };
  if (c.memories.together) {
    // Use the little spare room between the stands. Keep the star targets.
    for (const seats of [c.stands.farewell, c.stands.dark]) {
      const { mosi, sloedla } = seats;
      sloedla.at = sloedla.at.map((x, i) => T.MathUtils.lerp(x, mosi.at[i], .052));
    }
  }
}

export function whisper(c) {
  if (!c.memories?.puff) return;
  c.sound('gramedlaExhale', { level: .19 });
  c.gramedla.raw.blink();
  sparkleBurst(c.world, c.her.points().snout, {
    colour: '#fff6e4', count: c.reduced ? 4 : 12, size: .13, spread: .62, duration: 1.14, seed: 'fífan heyrir',
  });
}

// Share the chapter's speaking slot. If a browser starts an audio file
// late the following greeting can wait for it.
function* say(c, ...ids) {
  if (c.saying) yield c.s.until(() => !c.saying);
  c.saying++;
  try {
    for (const id of ids) yield* friendLine(c.s, id);
  } finally { c.saying--; }
}

function* song(c, tune) {
  const { s, plates } = c;
  for (const index of tune) {
    c.sound('plateNote', { index, level: .92 });
    plates?.setRowColour(index, '#ffcb6e');
    try { yield s.wait(.4); }
    finally { plates?.setRowColour(index, null); }
    yield s.wait(.13);
  }
  yield s.wait(.37);
  c.egill.lookAt('kambedla.head', { weight: .69, maxAngle: 55, maxPitch: 36 });
  try {
    const reply = remembers(s, 'kambedla_song') ? ['fq_kambedla_remember'] : [];
    yield* say(c, 'fq_egill_mysong', ...reply);
  } finally { c.egill.lookAt(null); }
}

// Fly across her path, bank through the foreground and rejoin the flock
// on the next cut. No extra model and no change to the crowd budget.
function* littleFlier(c, name) {
  const { s, top } = c;
  const start = s.time;
  const p = new V();
  if (!c.reduced) top.guests?.ride((group, k) => {
    if (group !== 'flyers' || k !== 0 || c.shotLabel !== 'flier_pass') return;
    const u = T.MathUtils.clamp((s.time - start) / 3.38, 0, 1);
    c.flugedla.raw.centre(p);
    return {
      at: [p.x - 12 + 15*u, p.y - 1.71 + .62*Math.sin(Math.PI*u), p.z + 1.4 + 11*u],
      heading: 36, pitch: .12 * Math.cos(Math.PI*u), roll: .29 * Math.sin(2*Math.PI*u), moving: true,
    };
  });
  try {
    c.sound('littleFlier', { pan: -.39, home: true });
    c.egill.lookAt('flugedla.head', { weight: .73, maxAngle: 60, maxPitch: 46 });
    yield* say(c, 'fq_egill_hi_' + name);
    yield s.until(() => c.shotLabel !== 'flier_pass');
  } finally {
    c.egill.lookAt(null);
    if (!c.reduced) top.guests?.ride(null);
  }
}

function shot(c, label, position, target, fov) {
  c.shotLabel = label;
  c.s.camera.cut({ label, position, target, fov, aerial: true }, { check: false });
}

// Another hop onto the horn. The butterfly still has its original seat.
function* frog(c) {
  const { s, top, mosi } = c;
  const head = mosi.raw.model.getObjectByName('Head');
  if (!head || !top.guests?.counts.frogs) return;
  const start = s.time;
  const at = out => head.localToWorld(out.set(...NOSE_SEAT));
  const p = new V();
  const offset = new V(2.29, .72, -1.43).applyQuaternion(mosi.raw.root.quaternion);
  const jump = new V(.03, 0, 1.75).applyQuaternion(mosi.raw.root.quaternion);
  top.guests.ride((group, k) => {
    if (group !== 'frogs' || k !== 0) return;
    const age = s.time - start;
    const u = c.reduced ? 1 : T.MathUtils.clamp(age / .66, 0, 1);
    at(p);
    p.addScaledVector(jump, 1 - u);
    p.y += .72 * 4 * u * (1 - u);
    return { at: p.toArray(), heading: mosi.raw.heading - 10, moving: u < 1, scale: 2.3 };
  });
  try {
    shot(c, 'sætið', out => at(out).add(offset), at, 40);
    yield s.wait(.69);
    c.sound('frog', { level: .66 });
    mosi.raw.blink();
    yield s.until(() => c.shotLabel !== 'sætið');
  } finally { top.guests.ride(null); }
}

function* hello(c) {
  const { s, thorsedla, egill } = c;
  const eyes = eyesOf(thorsedla.raw);
  const side = new V(3.75, .41, 2.26).applyQuaternion(thorsedla.raw.root.quaternion);
  if (!c.reduced) shot(c, 'ljósflugumál', out => eyes(out).add(side), eyes, 35);
  thorsedla.raw.blink();
  yield s.wait(.56);
  thorsedla.raw.blink();
  yield s.wait(.66);
  if (!c.reduced && c.shotLabel === 'ljósflugumál') {
    const from = new V(2.84, .09, 1.05).applyQuaternion(egill.raw.root.quaternion);
    shot(c, 'svar Egils', out => egill.raw.headPosition(out).add(from), out => egill.raw.headPosition(out), 31);
  }
  yield s.wait(.14);
  egill.raw.blink();
  yield s.wait(.56);
  egill.raw.blink();
  // The new wide shot arrives just as he clears the ridge.
}

// His feet are finally clear of the cloud. The snail sits across the
// slope of his right forefoot and tucks away when tapped, as on the path.
function* snail(c) {
  const { s } = c;
  const foot = c.thorsedla.raw.model.getObjectByName('FrontFootR');
  if (!foot) return;
  const mesh = new T.Mesh(createModel('snail').geometry, new T.MeshStandardMaterial({ vertexColors: true, roughness: .8 }));
  mesh.name = 'Snigillinn sem beið með Mosa';
  mesh.position.set(.976, .19, .092);
  mesh.scale.setScalar(1.42);
  mesh.rotation.set(0, -Math.PI / 2, -.84, 'ZYX');
  foot.add(mesh);
  const point = out => foot.localToWorld(out.set(1.05, .26, .092));
  const lens = out => foot.localToWorld(out.set(2.24, 1.06, .55));
  let tapped = -5;
  const start = s.time;
  const key = 'hello-snail';
  s.target(key, { point, radius: .26 });
  const off = s.onTap(key, () => {
    if (s.time - tapped < .92) return;
    tapped = s.time;
    c.sound('littleLight', { level: .64 });
  });
  try {
    shot(c, key, lens, point, 32);
    while (c.shotLabel === key && !c.ended) {
      const age = s.time - tapped;
      mesh.morphTargetInfluences[0] = age < .9 ? Math.sin(Math.PI * age / .9) : c.reduced ? 0 : .064 * (1 + Math.cos(5 * (s.time - start)));
      yield;
    }
  } finally {
    off();
    s.target(key, null);
    mesh.removeFromParent();
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
}

export function arrivalMemories(c, who) {
  const { memories: m, s } = c;
  if (!m) return;
  if (who === 'flugedla' && m.name) s.after(5.61, () => littleFlier(c, m.name));
  if (who === 'kambedla' && m.tune.length === 3) s.after(.72, () => song(c, m.tune));
  if (who === 'uggedla' && m.frog) s.after(13.45, () => frog(c));
  if (who === 'thorsedla') {
    if (m.blink) s.after(4.79, () => hello(c));
    if (m.snail) s.after(12.4, () => snail(c));
  }
  if (who === 'sloedla' && m.together) s.after(11, function* sideBySide() {
    c.sloedla.lookAt('mosi.head', { weight: .76, maxAngle: 50 });
    c.mosi.lookAt('sloedla.head', { weight: .81, maxAngle: 48 });
    yield s.wait(3.52);
    c.sloedla.lookAt(null);
    c.mosi.lookAt(null);
  });
}

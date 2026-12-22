// Small performances between the scored cues. All motion follows the chapter
// clock, including while a save is restored or the player is in the book.
import { CatmullRomCurve3, MathUtils, Quaternion, Vector3 } from 'three';
import { rotateBoneWorld } from '../engine/actor.js';
import { holdWithHands } from '../engine/hand-hold.js';
import { hornOf } from './hatid-seventh.js';
import { seatedWave, ARRIVAL_LINE } from './hatid-arrival.js';
import { SHOTS, LENGTH, floorPoint } from './hatid-route.js';

// Look across the clear aisle from in front of the lowered head. The same
// mark holds his takeoff, the whole arc of sparkles and his shoes at landing.
export function dismountView(c) {
  const root = c.gramedla.raw.root;
  const point = (x, y, z) => root.localToWorld(new Vector3(x, y, z));
  // Leave the top right corner to the book and the six stars. The director
  // already preserves the width of this frame when the screen is upright.
  view(c, 'egill_down', point(12, 4.1, 3.8), point(3, 2.23, 3.4), 43);
}

// The big dinosaur crosses the foreground. Look down over his back, then
// pick up Egill coming round to stand with Mosi on the near side.
export function processionView(c) {
  c.processionAt = c.s.time;
  const floor = (across, depth, y) => {
    const [x, z] = floorPoint(across, depth);
    return new Vector3(x, y, z);
  };
  view(c, 'crossing', floor(5, -29, 26), floor(3, -1, 1.6), 50);
  c.s.after(8, () => {
    if (c.shotLabel === 'crossing') {
      view(c, 'together', floor(5, -19, 1.7), floor(1, -9, 2.2), 40);
    }
    return null;
  });
}

const smooth = (t) => {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
};
const offset = (bearing, distance, y = 0) =>
  new Vector3(distance * Math.cos((bearing * Math.PI) / 180), y, distance * Math.sin((bearing * Math.PI) / 180));

function view(c, label, position, target, fov) {
  c.shotLabel = label;
  c.s.camera.cut({ position, target, fov, label, aerial: true }, { check: false });
}

// Same flowers in the foreground on both visits. The empty stretch to
// Egill's left becomes the line of friends, all the way to Þórseðla.
export function summitView(c, label) {
  view(c, label, [-27, 6, -37], [-2, 4, 3], 57);
}

export function closeView(c, name, { distance, bearing, height, fov }) {
  const egill = c.egill.raw;
  const from = offset(bearing, distance, height),
    to = new Vector3(0, -0.21, 0);
  view(
    c,
    name,
    (out) => egill.headPosition(out).add(from),
    (out) => egill.headPosition(out).add(to),
    fov
  );
}

export function wave(c, seconds) {
  const egill = c.egill.raw,
    clip = seatedWave(egill);
  if (!clip) return;
  const start = c.s.time,
    hand = c.seat.grips.right;
  const token = (c.waveId = (c.waveId ?? 0) + 1);
  egill.play(clip, { fade: 0.3 });
  c.s.after(0, function* releaseHand() {
    while (c.waveId === token && c.riding && !c.ended) {
      const t = c.s.time - start;
      hand.weight = 1 - smooth(t / 0.28) * smooth((seconds - t) / 0.32);
      if (t >= seconds) {
        egill.play('sit', { fade: 0.4 });
        return;
      }
      yield;
    }
  });
}

const FLY_BY = 5.5;

// Cut back only during a clear stretch of the walk. The director's next
// framing always takes priority, even if a friend reaches the rim early.
function waveBack(c, who) {
  const { s, visitor } = c;
  if (c.reduced || c.saying || visitor.who !== who) return;
  const age = s.time - visitor.at;
  const next = who === 'flugedla' ? FLY_BY : ARRIVAL_LINE[who];
  if (age < 1.6 || age + 1.65 > next || s.time - (c.lastReaction ?? -10) < 6) return;
  const previous = c.shotLabel;
  if (previous !== 'arrive_' + who && previous !== 'home_' + who) return;
  c.lastReaction = s.time;
  s.after(0.14, function* answer() {
    if (c.shotLabel !== previous || c.saying || c.ended) return;
    // The saddle can tip through the Euler angle wrap while she turns.
    const facing = new Vector3(1, 0, 0).applyQuaternion(c.egill.raw.root.quaternion);
    const bearing = (Math.atan2(facing.z, facing.x) * 180) / Math.PI;
    closeView(c, 'wave_back', { distance: 3.65, height: 0.06, bearing: bearing + 23, fov: 31 });
    yield s.wait(1.22);
    if (!c.ended && c.shotLabel === 'wave_back') c.cut(previous);
  });
}

// Head and body are both easy to tap. These targets expire before the sun's
// mandatory prompt and never interrupt an arrival, its line, or its walk.
export function greet(c, who) {
  const { s } = c;
  c.visitor = { who, at: s.time };
  const cues = {
    kambedla: [2.4, 'plateNote', { index: 2, level: 0.64 }],
    uggedla: [4, 'frogSplash', { level: 0.72 }],
    thorsedla: [4.4, 'littleLight', { level: 0.58 }],
  };
  if (cues[who] && !(who === 'kambedla' && c.memories?.tune.length === 3)) {
    const [delay, name, options] = cues[who];
    s.after(delay, () => {
      c.sound(name, options);
      return null;
    });
  }
  const off = [];
  const previous = c.endGreetings;
  c.endGreetings = () => {
    for (const fn of off) fn();
    previous?.();
    c.endGreetings = null;
  };
  for (const part of ['head', 'body']) {
    const key = 'hello-' + who + '-' + part;
    const point = part === 'head' ? { actor: who, part } : who;
    s.target(key, { point, radius: part === 'head' ? 2.1 : LENGTH[who] * 0.34 });
    off.push(
      () => s.target(key, null),
      s.onTap(key, () => {
        if (!c[who].raw.root.visible || s.time - (c.hello?.at ?? -10) < 1) return;
        c.hello = { who, at: s.time };
        c.log({ type: 'hello', who });
        c.sound('littleLight');
        wave(c, 1.65);
        waveBack(c, who);
      })
    );
  }
}

export function overhead(c) {
  // The lap takes her behind the first lens. Meet her over the sea
  // before the low angle over Egill, keeping the horizon level.
  c.s.after(FLY_BY, () => {
    if (c.reduced) {
      view(c, 'flier_pass', [-70, 14, 61], [-8, 19, -27], 60);
    } else {
      const flier = c.flugedla.raw,
        vantage = new Vector3(-9, -1.7, 11);
      view(
        c,
        'flier_pass',
        (out) => flier.centre(out).add(vantage),
        (out) => flier.centre(out),
        43
      );
    }
    return null;
  });
  c.s.after(9.1, () => {
    if (c.reduced) return null;
    const p = c.egill.raw.headPosition();
    // The shadow runs in from the left and clears his head before the landing.
    view(c, 'overhead', p.clone().add(new Vector3(12, -0.3, 8.5)), p.clone().add(new Vector3(-1, 4, 0)), 58);
    return null;
  });
  c.s.after(10.18, () => {
    c.sound('wingSkim', { pan: -0.55 });
    c.sound('wingbeat', { pan: 0.25, level: 0.8 });
    return null;
  });
}

export function cloudChase(c, { from }, speed, seconds) {
  const start = c.s.time;
  c.front = { at: start, from, speed };
  if (c.reduced) return;
  const point = (out, ahead, y) => {
    const k = smooth((c.s.time - start) / seconds);
    return out.set(from[0] - 4 - ahead - (c.s.time - start) * speed, y + 7 * k, from[1] + 27 + k * 21);
  };
  view(
    c,
    'sea_ring',
    (out) => point(out, -5, 14),
    (out) => point(out, 8, -5).setZ(from[1] - 16),
    58
  );
}

export function* skyFlight(c) {
  const { s } = c;
  const start = s.time,
    duration = 6.6;
  const origin = c.world.camera.position.clone(),
    centre = origin.clone().add(offset(34, 27, 13.3));
  c.ascent = { at: start, duration, origin, centre };
  c.log({ type: 'starPath' });
  c.sound('canopy', { seconds: 4 });
  const end = new Vector3(-3, 68, -2),
    summit = new Vector3(1, 1, 4);
  if (c.reduced) {
    view(c, 'summit', end, summit, 60);
  } else {
    const path = new CatmullRomCurve3([origin, centre, centre.clone().add(offset(34, 12, 10)), end]);
    const progress = () => (s.time - start) / duration;
    const from = (out) => path.getPoint(smooth(progress()), out);
    const aim = (out) => {
      const t = progress(),
        pitch = 0.45 - 1.89 * smooth((t - 0.4) / 0.56);
      return from(out).add(offset(34 + smooth(t) * 11, Math.cos(pitch) * 30, Math.sin(pitch) * 30));
    };
    view(c, 'starPath', from, aim, 60);
  }
  yield s.wait(c.reduced ? 3 : duration);
  c.ascent = null;
  c.gemsDone = true;
}

// Fixed floor marks keep Egill's shoes on screen even as he hops. A smaller
// second arc leaves room for Mosi on the answering line of the chorus.
export function concertView(c, shot, beat) {
  const quiet = shot === 'quiet_egill';
  const dance = shot === 'dance_egill' || shot === 'dance_egill_b';
  const t = () => (c.reduced ? 0.5 : smooth((c.partyBeat - beat) / 6));
  if (dance || quiet) {
    if (shot === 'dance_egill_b' && beat >= 252) return false;
    const [x, z] = c.stands.party.egill.at;
    const p = new Vector3(x, c.world.heightAt(x, z), z);
    const side = shot === 'dance_egill_b' ? 1 : -1;
    const aim = p.clone();
    aim.y += quiet ? 0.82 : 0.67;
    const from = (out) =>
      out
        .copy(p)
        .add(offset(-135 + side * (9 + 16 * t()), quiet ? 1.86 - t() * 0.35 : 2.72 - t() * 0.18, quiet ? 0.63 : 0.52));
    view(c, shot, from, aim, quiet ? 37 : 39);
    return true;
  }
  if (shot === 'solo_thorsedla' && beat === 160 && !c.reduced) {
    const high = c.thorsedla.raw.headPosition();
    const aim = high.clone();
    aim.y -= 1.5;
    view(c, shot, (out) => out.copy(high).add(offset(-175 + 24 * t(), 6.8, -6.85 + t() * 3.15)), aim, 54);
    return true;
  }
  if (beat >= 136 && beat < 208 && !c.reduced && !shot.endsWith('flugedla')) {
    const { position, target, fov } = SHOTS.toppur[shot];
    const from = new Vector3(...position),
      aim = new Vector3(...target);
    const axis = new Vector3(0, 1, 0);
    const reverse = shot.startsWith('trick');
    view(
      c,
      shot,
      (out) =>
        out
          .copy(from)
          .sub(aim)
          .applyAxisAngle(axis, (t() - 0.5) * (reverse ? -0.17 : 0.21))
          .multiplyScalar(1.05 - 0.11 * t())
          .add(aim),
      aim,
      fov
    );
    return true;
  }
  return false;
}

export function fingerOf(egill) {
  const hand = egill.model.getObjectByName('RightHand');
  return (out) => {
    hand.getWorldPosition(out);
    out.y += 0.06;
    return out;
  };
}

// Skin point on the near side of Mosi's muzzle, measured in the Head bone's
// frame. His bow and Egill's reach share a target, even on uneven ground.
export function muzzleOf(mosi) {
  const head = mosi.model.getObjectByName('Head');
  return (out) => head.localToWorld(out.set(-0.303, 0.749, 0.209));
}

// The pivot rig has a single bone between each shoulder and foot. Rotate
// the trunk around the hips and fold the forelegs back under the chest.
// Footing restores the four legs before the next animation frame. Keep the
// rear feet planted, and take each front sole to its own patch of ground.
function kneel(mosi, height, muzzle) {
  const { root, model, world } = mosi;
  const hip = new Vector3(0, 1.8, 0);
  const legs = ['Back', 'Front'].flatMap((pair) =>
    ['L', 'R'].map((side) => {
      const foot = model.getObjectByName(pair + 'Foot' + side);
      return { front: pair === 'Front', foot, leg: foot.parent, at: new Vector3(), sole: new Quaternion() };
    })
  );
  const axis = new Vector3(0, 0, 1).applyQuaternion(root.quaternion);
  const q = new Quaternion(),
    p = new Vector3(),
    tip = new Vector3();

  return (pose, bow) => {
    for (const { foot, at, sole } of legs) {
      foot.getWorldPosition(at);
      foot.getWorldQuaternion(sole);
    }
    const pitch = -0.36 * bow;
    model.rotation.z = pitch;
    model.position.copy(hip).applyQuaternion(model.quaternion).negate().add(hip);
    model.updateMatrixWorld(true);
    for (const { front, foot, leg, at, sole } of legs) {
      const turn = front ? -1.19 * bow : 0;
      rotateBoneWorld(leg, q.setFromAxisAngle(axis, turn - pitch));
      foot.getWorldPosition(p);
      if (front) {
        at.x = p.x;
        at.z = p.z;
        at.y += (world.heightAt(p.x, p.z) + 0.19 - at.y) * bow + Math.sin(bow * Math.PI) * 0.14;
      }
      // Move the leg in its parent's frame and keep the sole level.
      leg.parent.worldToLocal(at);
      leg.position.add(at.sub(leg.parent.worldToLocal(p)));
      foot.quaternion.copy(leg.getWorldQuaternion(q).invert()).multiply(sole);
      leg.updateMatrixWorld(true);
    }
    // Compensate for breathing and the difference in ground height with
    // the neck. The child's hand follows the last small nod as Mosi speaks.
    pose.neck.getWorldPosition(p);
    muzzle(tip).sub(p);
    const radius = Math.sqrt(tip.lengthSq() - tip.dot(axis) ** 2);
    const angle =
      Math.asin(MathUtils.clamp((height - p.y) / radius, -1, 1)) - Math.asin(MathUtils.clamp(tip.y / radius, -1, 1));
    pose.pitchNeck(MathUtils.radToDeg(angle) * bow);
  };
}

export function* goodbye(c) {
  const { s } = c,
    mosi = c.mosi.raw,
    egill = c.egill.raw;
  const foot = egill.root.position.clone(),
    stand = c.stands.gather.mosi;
  const direction = stand.heading - 180;
  // Egill stands a little to the side of the nose horn, facing the cheek.
  const meet = foot
    .clone()
    .add(offset(direction, 4.45))
    .add(offset(stand.heading + 90, 0.6));
  const portrait = c.world.camera.aspect < 1;
  const focus = foot.clone().add(offset(direction, portrait ? 1.5 : 2.14, 1.55));
  view(c, 'comeClose', focus.clone().add(offset(-14, 8.5, 0.06)), focus, 39);
  yield s.all(egill.turnTo(direction - 19, { rate: 90 }), mosi.walkTo([[meet.x, meet.z]], { speed: 1.65, turnRate: 55 }));
  yield mosi.turnTo(stand.heading, { rate: 60 });
  const muzzle = muzzleOf(mosi),
    bend = kneel(mosi, foot.y + 0.83, muzzle),
    there = new Vector3();
  const start = s.time;
  c.thanksAt = start;
  let finish = Infinity,
    fly = Infinity;
  const part = () => smooth((s.time - fly) / 1.38);
  const turn = new Quaternion(),
    up = new Vector3(0, 1, 0);
  mosi.setOverlay((dt, pose) => {
    const bow = smooth((s.time - start) / 1.85) * (1 - smooth((s.time - finish) / 1.6));
    bend(pose, bow);
    // Turn the nose away from his hair before raising it for the butterfly.
    const away = bow * part();
    rotateBoneWorld(pose.neck, turn.setFromAxisAngle(up, -0.35 * away));
    pose.pitchNeck(15 * away * away * away);
  });
  // Let the whole kneel read in profile before cutting in for the touch.
  yield s.wait(1.85);
  const eye = foot.clone().add(offset(direction, portrait ? 0.48 : 0.9, 1.11));
  view(c, 'thanks', eye.clone().add(offset(24, 4.45, -0.43)), eye, portrait ? 29 : 36);
  // Clear the background between Egill's hand and Mosi's muzzle just for
  // these two close-ups. The singer stays on her mark for the hand-off.
  const singer = c.sloedla?.raw?.model;
  const wasVisible = singer?.visible;
  if (singer) singer.visible = false;
  try {
    // The hand constraint runs after the actor mixer, so sample the animated
    // fingers after this constraint, not the idle hand at the start of a frame.
    const palm = foot
      .clone()
      .add(offset(direction, 0.21, 0.7))
      .add(offset(direction + 90, 0.23));
    const reach = holdWithHands(c.world, egill, { right: (out) => muzzle(out).lerp(palm, part()) }).grip(0.6);
    c.onHand = true;
    c.world.effects.add({
      update() {
        if (c.lifted || c.ended) {
          c.onHand = false;
          return false;
        }
        c.moth.update(s.time);
        return true;
      },
    });
    yield s.wait(0.65);
    c.log({ type: 'touch' });
    yield* c.say('mosi', 'h_mosi_thanks');
    const reply = s.after(.06, () => c.say('egill', 'h_egill_mine', { hold: .12, listen: false }));
    c.sound('gladeHum', { rate: 1, level: 0.34, fadeAfter: 3.78 });
    fly = s.time;
    const horn = hornOf(mosi),
      hand = fingerOf(egill);
    c.log({ type: 'perch' });
    c.perchAt = fly;
    c.moth.sitOn((out) => {
      const k = smooth((s.time - fly) / 2.35);
      horn(out).lerp(hand(there), k);
      out.y += Math.sin(k * Math.PI) * 0.44;
      out.x += Math.sin(k * Math.PI) * 0.6;
      return out;
    });
    yield s.wait(1.52);
    const near = foot.clone().add(offset(direction, 0.28, 0.87));
    view(c, 'onHand', near.clone().add(offset(27, 2.55, -0.15)), near, portrait ? 30 : 35);
    yield s.all(s.wait(0.85), reply);
    c.sound('littleLight');
    yield s.wait(1.85);
    finish = s.time;
    reach.release(0.68);
  } finally {
    if (singer) singer.visible = wasVisible;
  }
  // The camera follows Þórseðla. Restore the original blocking before lift-off.
  s.after(1.65, function* back() {
    mosi.setOverlay(null);
    egill.turnTo(c.stands.gather.egill.heading, { rate: 85 });
    yield mosi.walkTo([stand.at], { speed: 1.8, turnRate: 60, backwards: true });
    yield mosi.turnTo(stand.heading, { rate: 170 });
  });
}

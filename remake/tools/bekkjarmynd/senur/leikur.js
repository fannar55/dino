// Acting and camera work for the film's shots. Everything is a function of the film's time, so a shot can be drawn at any moment.
import * as T from 'three';
import { egillArms, layHands, reach, turnBone } from '../../../engine/pose/egill-hands.js';
import { reachTwoBones } from '../../../engine/ik.js';

export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const { sin, cos, PI, min, max, abs, hypot, atan2 } = Math;
const rad = d => d * PI / 180, deg = r => r * 180 / PI;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const mix = (a, b, k) => (Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * k) : a + (b - a) * k);

/** Easings, 0 to 1. */
export const E = {
  line: k => k, io: k => k * k * (3 - 2 * k), io5: k => k * k * k * (k * (6 * k - 15) + 10), in: k => k * k, out: k => 1 - (1 - k) ** 2, out3: k => 1 - (1 - k) ** 3, in3: k => k ** 3,
  back: k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2,
  bounce: k => { const n = 7.5625, d = 2.75; if (k < 1 / d) return n * k * k; if (k < 2 / d) return n * (k -= 1.5 / d) * k + 0.75; if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + 0.9375; return n * (k -= 2.625 / d) * k + 0.984375; },
};
/** 0 before `a`, 1 after `b`. */
export const ramp = (t, a, b, e = E.io) => e(clamp((t - a) / (b - a)));
/** Up between `a` and `b`, down again between `c` and `d`. */
export const hump = (t, a, b, c, d, e = E.io) => ramp(t, a, b, e) * (1 - ramp(t, c, d, e));
/** A number or a list of numbers through moments: [[time, value], …]; an easing of its own may stand third (how it is reached). */
export function keys(t, list, e = E.io) {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) if (t < list[i][0]) { const [a, v] = list[i - 1], [b, w, own] = list[i]; return mix(v, w, (own ?? e)((t - a) / (b - a))); }
  return list[list.length - 1][1];
}
/** A slow wandering between -1 and 1, its own for each seed. */
export const drift = (t, seed = 0) => 0.5 * sin(t * 1.13 + seed * 12.9) + 0.3 * sin(t * 2.31 + seed * 4.7 + 1) + 0.2 * sin(t * 4.07 + seed * 7.3 + 2);
export const chance = seed => { const s = sin(seed * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** Which way to turn the head (`turn`, `look`, degrees) from someone at `me` to see `at`: [x, y, z]. */
export function gaze(me, at, { eye = 1.02, most = 62, up = 48, share = 1 } = {}) {
  const dx = at[0] - me.x, dz = at[2] - me.z, dy = at[1] - (me.y ?? 0) - eye;
  let turn = deg(atan2(dz, dx)) - (me.yaw ?? 0); turn = ((turn + 540) % 360) - 180;
  return { turn: clamp(turn, -most, most) * share, look: clamp(deg(atan2(dy, hypot(dx, dz))), -40, up) * share };
}

/** Nobody sets off or stops from one picture to the next: a change of pace is spread this many seconds to each side of its moment. */
export const SOFT = 0.17;
const turnTo = (from, to, k) => from + ((((to - from) % 360) + 540) % 360 - 180) * k;
/**
 * Along a way: [[time, x, z], …], one pace on each leg, softly begun and ended (from SOFT before the first time to SOFT after the last).
 * Where one is, which way one faces, how far one has gone and how fast one goes. `begin`, `faces`: the yaw before setting off and after
 * arriving. Someone big needs longer to get going (`soft`) and to turn (`swing`), in seconds.
 */
export function way(t, points, { faces = null, begin = null, soft = SOFT, swing = null } = {}) {
  const last = points[points.length - 1], legs = points.slice(1).map((b, i) => ({ a: points[i], b, long: hypot(b[1] - points[i][1], b[2] - points[i][2]) }));
  const at = s => { // on the way as it is written, no softness: x, z and the metres gone
    let gone = 0;
    for (const { a, b, long } of legs) { if (s >= b[0]) { gone += long; continue; } const k = clamp((s - a[0]) / (b[0] - a[0])); return [mix(a[1], b[1], k), mix(a[2], b[2], k), gone + long * k]; }
    return [last[1], last[2], gone];
  };
  const moments = [t - soft, ...points.map(p => p[0]).filter(s => s > t - soft && s < t + soft), t + soft], here = [0, 0, 0];
  for (let i = 1; i < moments.length; i++) { const p = at(moments[i - 1]), q = at(moments[i]), share = (moments[i] - moments[i - 1]) / (4 * soft); for (let k = 0; k < 3; k++) here[k] += (p[k] + q[k]) * share; }
  const p0 = at(t - soft), p1 = at(t + soft), dx = p1[0] - p0[0], dz = p1[1] - p0[1], speed = (p1[2] - p0[2]) / (2 * soft);
  const { a, b } = t >= last[0] ? legs[legs.length - 1] : legs[0]; let yaw = hypot(dx, dz) > 1e-3 ? deg(atan2(dz, dx)) : deg(atan2(b[2] - a[2], b[1] - a[1]));
  if (begin !== null) yaw = turnTo(begin, yaw, ramp(t, points[0][0] - soft, points[0][0] + (swing ?? 0.2)));
  if (faces !== null) yaw = turnTo(yaw, faces, ramp(t, last[0] - (swing ?? 0.28), last[0] + (swing ?? 0.3)));
  return { x: here[0], z: here[1], yaw, far: here[2], speed, pace: legs.reduce((sum, l) => sum + l.long, 0) / Math.max(0.1, last[0] - points[0][0]) };
}
/** Clapping hands: `k` of it (0 none, 1 all), everyone in a time of their own. */
export const claps = (k, t, i = 0) => ({ clap: k * (0.5 + 0.5 * sin(t * 15 + i)), open: 0.3 * k });

const rigs = new WeakMap(), X = V(1, 0, 0), Z = V(0, 0, 1), axis = V(), q = new T.Quaternion(), goal = V(), pole = V(), own = new T.Quaternion();
const armsOf = root => { let a = rigs.get(root); if (!a) rigs.set(root, a = { arms: egillArms(root), head: root.getObjectByName('Head') }); return a; };
/**
 * Laid on Egill's or a classmate's pose. `relax`: the arms hang at the sides (the clips hold them well out). `hands`: { right: { up,
 * pump, open, clap, cup }, left } as engine/pose/egill-hands.js. `touch`: { right: { at: [ahead, up, to that side], k } , … } in his own
 * metres, or { world: [x, y, z], k }.
 */
export function act(root, { relax = 0, hands = null, touch = null, bent = 14 } = {}) {
  const { arms, head } = armsOf(root);
  root.updateMatrixWorld(true); root.getWorldQuaternion(own);
  if (relax) for (const arm of arms) {
    turnBone(arm.upper, q.setFromAxisAngle(axis.copy(X).applyQuaternion(own), rad(27 * relax) * arm.sign));
    turnBone(arm.lower, q.setFromAxisAngle(axis.copy(Z).applyQuaternion(own), rad(bent * relax)));
  }
  if (hands) layHands({ matrix: root.matrixWorld, quaternion: own, head }, arms, hands);
  if (touch) for (const arm of arms) {
    const to = touch[arm.key]; if (!to || !(to.k > 0)) continue;
    if (to.world) goal.set(...to.world); else goal.set(to.at[0], to.at[1], to.at[2] * arm.sign).applyMatrix4(root.matrixWorld);
    const from = arm.hand.getWorldPosition(V()); goal.lerpVectors(from, goal, to.k);
    const [a, b, c] = to.elbow ?? [-0.25, -0.55, 0.8];
    reach(arm, goal, pole.set(a, b, c * arm.sign).applyQuaternion(own));
  }
  root.updateMatrixWorld(true);
  return root;
}
/** Turns a bone over what the clip gave it, in degrees about the friend's own axes (roll, turn, lift). */
export function bend(root, name, x = 0, y = 0, z = 0) {
  const bone = root.getObjectByName(name), turn = root.getWorldQuaternion(new T.Quaternion());
  for (const [d, a] of [[x, V(1, 0, 0)], [y, V(0, 1, 0)], [z, V(0, 0, 1)]]) if (d) turnBone(bone, q.setFromAxisAngle(a.applyQuaternion(turn), rad(d)));
  root.updateMatrixWorld(true);
}

/**
 * Walking and running: Egill's walk at the place in its stride where the way he has gone puts him, with a spring in the step when fast.
 * `pace` is the pace of the whole run: the stride keeps its length while he starts and stops, or his legs would whirl.
 */
export const STRIDE = 0.86; // metres a cycle of his walk carries him when he is 1.2 m tall
export function gait(far, speed, { long = 1, pace = speed } = {}) {
  const fast = clamp((speed - 0.9) / 1.6), stride = STRIDE * (1 + 0.75 * clamp((pace - 0.9) / 1.6)) * long, cycle = far / stride;
  return { clip: 'walk', time: cycle * 0.8, y: fast * 0.055 * abs(sin(cycle * 2 * PI)), pitch: -7 * fast };
}

/** The photographer's camera: from, to, fov, with a hand's unrest. `roll` in degrees. */
export function lens(film, t, { from, to, fov, shake = 1, roll = 0, near = 0.1, far = 1, seed = 1 }) {
  const { camera } = film.stage;
  camera.position.set(from[0] + 0.012 * shake * drift(t * 0.9, seed), from[1] + 0.012 * shake * drift(t * 1.1, seed + 1), from[2] + 0.012 * shake * drift(t, seed + 2));
  camera.up.set(0, 1, 0); camera.fov = fov; camera.near = near; camera.far = 1400; camera.updateProjectionMatrix(); camera.lookAt(...to);
  const wide = fov / 34;
  camera.rotateX(rad(0.28 * shake * wide * drift(t, seed + 3))); camera.rotateY(rad(0.3 * shake * wide * drift(t * 0.93, seed + 4))); camera.rotateZ(rad(roll + 0.25 * shake * wide * drift(t * 0.8, seed + 5)));
  camera.updateMatrixWorld(true);
  film.far(far);
}
/** Between two poses of the same one: `a` and `b` each pose it and answer with its root; 0 is a, 1 is b. */
export function cross(k, a, b) {
  if (k <= 0.001) return a();
  if (k >= 0.999) return b();
  const root = a(), kept = [], at = root.position.clone(), turned = root.quaternion.clone();
  root.traverse(o => { if (o.isBone) kept.push([o, o.position.clone(), o.quaternion.clone()]); });
  b();
  const p1 = V(), q1 = new T.Quaternion();
  for (const [o, p, q0] of kept) { p1.copy(o.position); o.position.lerpVectors(p, p1, k); q1.copy(o.quaternion); o.quaternion.slerpQuaternions(q0, q1, k); }
  p1.copy(root.position); root.position.lerpVectors(at, p1, k); q1.copy(root.quaternion); root.quaternion.slerpQuaternions(turned, q1, k);
  root.updateMatrixWorld(true);
  return root;
}

const HIP = 0.42, ANKLE = [-0.015, 0.0875, 0.0895]; // where his hips and ankles are, in his own heights
/**
 * From standing to lying on the back, k 0 to 1: down on the seat, then the back. `pose(options)` poses the child; its head will be at
 * x and its heels at x + tall, as lying() has it.
 */
export function recline(pose, k, { x, z, tall = 1.2, y = 0, ...o }) {
  if (k >= 0.999) return pose({ ...o, pitch: 90, yaw: 0, x: x + tall, y: y + 0.09 * tall, z });
  const heel = x + tall, down = E.io(clamp(k / 0.52)), back = E.io(clamp((k - 0.42) / 0.58)), hip = HIP * tall;
  const hx = heel - 0.345 * tall * down - 0.075 * tall * back, hy = y + mix(hip, 0.1 * tall, down) + 0.012 * sin(PI * back), p = -34 * sin(PI * clamp(k / 0.6)) * (1 - back) + 90 * back;
  const root = pose({ ...o, yaw: 0, pitch: p, x: hx + hip * sin(rad(p)), y: hy - hip * cos(rad(p)), z });
  for (const [side, s] of [['Left', -1], ['Right', 1]]) {
    const foot = root.getObjectByName(`${side}Foot`), upper = root.getObjectByName(`${side}UpperLeg`), from = upper.getWorldPosition(V());
    reachTwoBones(upper, root.getObjectByName(`${side}LowerLeg`), foot, V(mix(heel + ANKLE[0] * tall, heel - ANKLE[1] * tall, back), y + mix(ANKLE[1], 0.075, back) * tall, z + s * ANKLE[2] * tall), V(from.x + 0.35, from.y + 0.75, z + s * 0.12));
    const parent = foot.parent.getWorldQuaternion(new T.Quaternion()), want = new T.Quaternion().setFromAxisAngle(Z, rad(90 * back));
    foot.quaternion.copy(parent.invert().multiply(want));
  }
  root.updateMatrixWorld(true);
  return root;
}
export { rad, deg };

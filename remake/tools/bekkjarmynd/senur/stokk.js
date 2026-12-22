// How Flugeðla goes into the air: not from her two feet, like a bird, but from all four. She crouches, her legs push first and her body
// swings forward over her hands, then her arms, by far the stronger, throw her up; only then do the wings open. (The quad launch of
// Habib 2008; "líklega" in the line, for nobody saw it.) A pose for every moment T of the leap, in seconds of real time: she
// stands until 0, her feet leave the ground at 0.47 and her hands at 0.69.
import * as T3 from 'three';
import { reachTwoBones } from '../../../engine/ik.js';
import { V, E, clamp, cross, keys, mix, ramp } from './leikur.js';

const ARM = ['UpperArm', 'Forearm', 'Wrist', 'Claws', 'Finger1', 'Finger2', 'Finger3'], SIDES = [['Left', -1], ['Right', 1]];
export const FEET_OFF = 0.47, HANDS_OFF = 0.69;
const Z = V(0, 0, 1);

/** A smooth way through points: [[time, [x, y, …]], …], without stopping at any of them. */
export function flow(t, list) {
  const n = list.length; if (t <= list[0][0]) return [...list[0][1]];
  const slope = i => { const a = list[Math.max(0, i - 1)], b = list[Math.min(n - 1, i + 1)]; return i === 0 ? a[1].map(() => 0) : b[1].map((v, k) => (v - a[1][k]) / (b[0] - a[0])); };
  for (let i = 1; i < n; i++) if (t < list[i][0]) {
    const [t0, p0] = list[i - 1], [t1, p1] = list[i], h = t1 - t0, s = (t - t0) / h, m0 = slope(i - 1), m1 = slope(i);
    return p0.map((p, k) => (2 * s ** 3 - 3 * s ** 2 + 1) * p + (s ** 3 - 2 * s ** 2 + s) * h * m0[k] + (3 * s ** 2 - 2 * s ** 3) * p1[k] + (s ** 3 - s ** 2) * h * m1[k]);
  }
  const m = slope(n - 1), [end, p] = list[n - 1]; return p.map((v, k) => v + m[k] * (t - end));
}

export function vaulter(film) {
  const { friends } = film, home = { arm: null }, pose = o => friends.pose('flugedla', o), at = (root, name) => root.getObjectByName(name).getWorldPosition(V());
  const shoulders = root => at(root, 'LeftUpperArm').add(at(root, 'RightUpperArm')).multiplyScalar(0.5);
  function learn() { // how she stands: where her hands and feet are, and how her folded wings lie
    if (home.arm) return;
    const root = pose({ clip: 'idle', time: 0 }); home.arm = new Map(); home.hold = new Map();
    for (const [side] of SIDES) {
      for (const part of ARM) home.arm.set(side + part, root.getObjectByName(side + part).quaternion.clone());
      for (const part of ['Wrist', 'Foot']) { const bone = root.getObjectByName(side + part); home.hold.set(side + part, [bone.getWorldPosition(V()), bone.getWorldQuaternion(new T3.Quaternion())]); }
    }
    home.shoulders = shoulders(root);
  }
  const turned = new T3.Quaternion(), about = new T3.Quaternion();
  /** The bone's own turn in the world set to `want`. */
  const face = (bone, want, k = 1) => { const parent = bone.parent.getWorldQuaternion(turned).invert(), own = parent.multiply(want); if (k >= 1) bone.quaternion.copy(own); else bone.quaternion.slerp(own, k); bone.updateMatrixWorld(true); };
  // the way of the middle between her shoulders, forward and up
  const WAY = [[0, [0, 0]], [0.16, [-0.09, -0.27]], [0.33, [-0.13, -0.46]], [0.47, [0.18, -0.24]], [0.58, [0.52, 0.0]], [0.69, [0.93, 0.27]], [0.85, [1.72, 0.86]], [1.1, [3.35, 1.72]], [1.4, [5.7, 2.45]], [1.8, [9.2, 3.1]]];
  const LEVEL = [[0, 0], [0.3, 0.06], [0.47, 0.62], [0.6, 0.95], [0.72, 1]], PITCH = [[0, 0], [0.32, -3], [0.47, -13], [0.6, -9], [0.72, 9], [0.95, 24], [1.35, 12], [1.9, 5]];
  /**
   * Her leap at T, from where she stands (x, z). `idle`: her time while she stands (a whole turn of the clip, 4 s, as T passes 0). `heading`, `aside`, `lift`: a turn of her way once
   * she is in the air (degrees, and metres to the side and up over the way above). The rest as friends.pose.
   */
  return function vault(T, { x = 0, z = 0, idle = 0, heading = 0, aside = 0, lift = 0, roll = 0, look = 0, beat = 1.5, ...o } = {}) {
    learn();
    const level = keys(T, LEVEL), open = ramp(T, HANDS_OFF - 0.01, 1.0), [dx, dy] = flow(T, WAY), pitch = keys(T, PITCH), flap = T < 0.8 ? 0 : (T - 0.8) * beat;
    const stance = () => pose({ clip: 'idle', time: T > 0 ? 0 : idle, yaw: 0, pitch, look, roll, ...o });
    const root = cross(level, stance, () => pose({ clip: 'fly', time: flap, yaw: -heading, pitch, look: look + 6 * level, roll, ...o }));
    if (open < 1) for (const [name, q] of home.arm) { const bone = root.getObjectByName(name); bone.quaternion.copy(q.clone().slerp(bone.quaternion, open)); }
    root.updateMatrixWorld(true);
    const S = home.shoulders.clone().add(V(x + dx, dy + lift, z - aside)); root.position.add(S.sub(shoulders(root)).multiplyScalar(T > 0 ? 1 : 0)); if (T <= 0) root.position.set(x, 0, z);
    root.updateMatrixWorld(true);
    const place = V(x, 0, z), hands = 1 - ramp(T, HANDS_OFF, HANDS_OFF + 0.09), feet = 1 - ramp(T, FEET_OFF, FEET_OFF + 0.16);
    for (const [side, s] of SIDES) {
      if (hands > 0 && T > 0) { // the hand stays where it stood and rolls up on its knuckles
        const [spot, stood] = home.hold.get(side + 'Wrist'), over = ramp(T, 0.42, HANDS_OFF, E.in), hand = root.getObjectByName(side + 'Wrist'), arm = root.getObjectByName(side + 'UpperArm'), from = arm.getWorldPosition(V());
        const goal = spot.clone().add(place).add(V(0.06 * over, 0.13 * over, 0)); goal.lerpVectors(hand.getWorldPosition(V()), goal, hands);
        reachTwoBones(arm, root.getObjectByName(side + 'Forearm'), hand, goal, from.clone().add(V(-1, 0.1, s * 0.45)));
        face(hand, about.setFromAxisAngle(Z, -0.62 * over).multiply(stood), hands);
      }
      if (feet > 0 && T > 0) {
        const [spot, stood] = home.hold.get(side + 'Foot'), over = ramp(T, 0.33, FEET_OFF + 0.05, E.in), foot = root.getObjectByName(side + 'Foot'), thigh = root.getObjectByName(side + 'Thigh'), from = thigh.getWorldPosition(V());
        const goal = spot.clone().add(place).add(V(0.10 * over, 0.17 * over, 0)); goal.lerpVectors(foot.getWorldPosition(V()), goal, feet);
        reachTwoBones(thigh, root.getObjectByName(side + 'Shin'), foot, goal, from.clone().add(V(1, 0.05, s * 0.15)));
        face(foot, about.setFromAxisAngle(Z, -0.9 * over).multiply(stood), feet);
      }
    }
    root.updateMatrixWorld(true);
    return root;
  };
}

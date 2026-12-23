// What the later parts of the film share: the big friends on their feet, the bird on somebody's back, wind and dust, and children who
// lie down in the measuring row, duck or strike a pose.
import * as T from 'three';
import { V, E, chance, clamp, claps, cross, hump, rad, ramp, way } from './leikur.js';
import { reachTwoBones } from '../../../engine/ik.js';
import { EGILL } from './hluti1.js';

const { sin, cos, PI, min } = Math;

/** One turn of each friend's walk: its seconds and the metres it carries them (measured from the foot that stands on the ground). */
export const STEP = { kambedla: [2.43, 2.21], mosi: [2.92, 3.83], sloedla: [2.67, 3.39], gramedla: [2.5, 2.75], uggedla: [2.8, 3.11], thorsedla: [3.77, 3.92], flugedla: [1.6, 0.94] };
/** From the root to the tip of the tail behind it and to the nose in front of it, standing (metres): who is measured stands between two marks. */
export const REACH = { kambedla: [4.26, 2.74], mosi: [4.31, 4.69], sloedla: [5.48, 3.52], gramedla: [6.87, 5.13], uggedla: [8.23, 5.77], thorsedla: [13.51, 8.49] };

/** The lens of the measuring shots, 40 m away: from close by the row, which lies in front of the friend, would look a child longer than it is. `KIDS` is where the row lies, `behind` where the friend stands and how big it is drawn there, so that a metre of it is a metre of the row. */
export const LONG_LENS = { from: [0, 2.7, 40], near: 22, far: 0.34, KIDS: 1.95, behind: { z: -0.35, yaw: 0 } };

/** The old world in its evening sun, with deeper shadows; the tall trees behind the camera do not shade the meadow. */
export function evening(film, { fill = 0.45, sun = 1.25 } = {}) {
  const { stage } = film; film.world('old'); stage.fillTo(fill);
  const sunny = stage.sun.intensity; stage.sun.intensity = sunny * sun; film.later(() => { stage.sun.intensity = sunny; });
  film.old.group.traverse(o => { if (o.isInstancedMesh && (o.count === 9 || o.count === 6) && o.castShadow) { o.castShadow = false; film.later(() => { o.castShadow = true; }); } });
}

const LEAF = ['#7da23c', '#93b347', '#a9b84e', '#6b9136', '#c2b35a'];
export function gusts({ wind }) {
  return {
    /** `k` leaves in the air (0 to 1), swept round a middle; `lift` how high, `blow` metres a second they are carried along [x, z]. */
    leaves(t, k, { x = 0, z = 0, n = 46, wide = 3.4, lift = 1.5, spin = 2.1, blow = [0, 0], since = 0, size = 0.075, seed = 0 } = {}) {
      for (let i = 0; i < n; i++) {
        const c = chance(i * 3.1 + seed), d = chance(i * 7.7 + seed + 1), f = chance(i * 5.3 + seed + 2), a = i * 2.4 + (t - since) * spin * (0.6 + 0.8 * c), r = wide * (0.25 + 0.95 * d), s = t - since;
        const y = 0.03 + lift * k * (0.15 + f) * (0.75 + 0.25 * sin(t * (2 + 2 * c) + i));
        wind.leaf(x + r * cos(a) + blow[0] * s * (0.6 + 0.8 * c), y, z + r * 0.8 * sin(a) + blow[1] * s * (0.6 + 0.8 * f), size * (0.7 + 0.6 * c) * min(1, k * 3), [t * (5 + 4 * c) + i, t * (3 + 5 * d), t * (4 + 3 * f)], LEAF[i % 5]);
      }
    },
    /** A ring of dust that rolls out from (x, z) at the moment `at`. */
    dust(t, at, { x = 0, z = 0, far = 4.5, long = 1.5, n = 22, size = 1.5, alpha = 0.34, tone = '#cfc6b4' } = {}) {
      const k = (t - at) / long; if (k <= 0 || k >= 1) return;
      for (let i = 0; i < n; i++) { const a = i / n * 2 * PI + 0.4 * chance(i), r = far * E.out(k) * (0.75 + 0.5 * chance(i + 9)) + 0.5; wind.puff(x + r * cos(a), 0.16 + 0.55 * k * chance(i + 20), z + r * sin(a) * 0.9, size * (0.5 + 1.1 * k), alpha * (1 - k) ** 1.4, { tone, turn: i + t * 0.6 }); }
    },
  };
}

export function crew(film, us) {
  const { friends, pupils, props, project, HOOP } = film, { kid, go, lie, both, leap, H } = us;

  /**
   * A big friend walks along [[time, x, z], …] and stands before and after. `begin`, `faces`: the yaw before and after. The rest goes to
   * the pose; `idle` is the friend's own time while it stands.
   */
  function stroll(name, t, points, { faces = null, begin = null, idle = t, soft = 0.55, swing = 1.1, ...o } = {}) {
    const p = way(t, points, { faces, begin, soft, swing }), [long, far] = STEP[name], k = clamp(p.speed / Math.max(0.25, 0.55 * p.pace)), at = { x: p.x, z: p.z, yaw: p.yaw, ...o };
    return cross(E.io(k), () => friends.pose(name, { ...at, clip: 'idle', time: idle }), () => friends.pose(name, { ...at, clip: 'walk', time: p.far / far * long }));
  }

  /** A place on a friend's skin, named by where it is when the friend stands on the origin at idle 0 (yaw 0): `pin()` says where it is now. */
  function pin(name, bone, at) {
    let local = null, root = null;
    return { learn() { if (!local) { root = friends.pose(name, { clip: 'idle', time: 0 }); local = root.getObjectByName(bone).worldToLocal(V(...at)); } return this; }, now: () => root.getObjectByName(bone).localToWorld(local.clone()) };
  }

  const bird = {
    hoop: (t, size = 3.2) => props.bird.sit(t, HOOP.x - 0.17, 3.068, HOOP.z + 1.265, 112, { size, seed: 1 }),
    /** On somebody: `at` is a point (friends.point or pin().now()). */
    on: (t, at, { yaw = 60, size = 2.4, seed = 4, up = 0, ...o } = {}) => props.bird.sit(t, at.x, at.y + up, at.z, yaw, { size, seed, ...o }),
  };

  /**
   * The measuring row: `who` lie down one after another with their heads to the left, the first at `x0`. `downs`: when each begins to lie
   * down; `from(n)`: where each waits, [x, z, yaw]; `lead`: how long before that they set off (or a function of n and the metres);
   * `waits(i, n, off)` and `more(i, n)`: what somebody waiting and somebody lying does besides (look, touch …).
   */
  function row(t, { who, x0, z, downs, from, lead = 1.15, long = 1.05, at = null, path = null, waits = () => ({}), more = () => ({}) }) {
    who.forEach((i, n) => {
      const x = x0 + n * H, down = downs[n], [ax, az, facing = 250 + n * 17] = from(n), off = down - (typeof lead === 'function' ? lead(n, Math.hypot(x + H - ax, z - az)) : lead);
      if (t < down) go(i, t, [[off, ax, az], ...(path ? path(n, off, down) : []), [down - 0.16, x + H, z]], { faces: 0, begin: facing, at: at ? [[at, 1 - ramp(t, off, off + 0.3)], [[x, 0.2, z], ramp(t, off, off + 0.3)]] : [x, 0.2, z], ...waits(i, n, off) });
      else lie(i, t, ramp(t, down, down + long, E.line), { x, z, look: -4, ...more(i, n) });
    });
  }
  /** Where the number under the n-th child of a row goes. */
  const under = (n, x0, z, drop = 0.052) => { const [a, b] = project([x0 + (n + 0.5) * H, 0, z]); return [n + 1, a, b + drop]; };

  /** One of the class ducks, `k` 0 to 1: down on bent knees with a round back and the hands over the head. */
  function duck(i, t, k, { x, z, y = 0, yaw = 90, ...o }) {
    if (k <= 0.001) return kid(i, t, { x, z, y, yaw, sway: 0.4, ...o });
    const a = rad(yaw), feet = [], upright = kid(i, t, { x, z, y, yaw, sway: 0.4 * (1 - k), ...o, touch: null });
    for (const side of ['Left', 'Right']) { const foot = upright.getObjectByName(`${side}Foot`); feet.push([side, foot.getWorldPosition(V()), foot.getWorldQuaternion(new T.Quaternion())]); }
    const back = 0.17 * k, root = kid(i, t, { ...o, x: x - back * cos(a), z: z - back * sin(a), y: y - 0.27 * k, yaw, sway: 0.4 * (1 - k), pitch: -34 * k, look: (o.look ?? 0) - 6 * k, touch: both({ at: [0.05, 1.04, 0.1], k: ramp(k, 0.15, 0.8), elbow: [0.35, 0.1, 1] }), hands: null });
    for (const [side, at, turned] of feet) {
      const s = side === 'Left' ? -1 : 1, foot = root.getObjectByName(`${side}Foot`), upper = root.getObjectByName(`${side}UpperLeg`), hip = upper.getWorldPosition(V());
      reachTwoBones(upper, root.getObjectByName(`${side}LowerLeg`), foot, at, V(hip.x + 0.9 * cos(a) - 0.25 * s * sin(a), hip.y - 0.05, hip.z + 0.9 * sin(a) + 0.25 * s * cos(a)));
      foot.quaternion.copy(foot.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(turned));
    }
    root.updateMatrixWorld(true);
    if (i !== EGILL) pupils.dress(i);
    return root;
  }

  /** What the class does for the photograph, `k` 0 to 1: hands on hips, both arms up, a wave with a hand on the hip, a fist in the air. */
  const HIP = { at: [0.02, 0.51, 0.185], elbow: [-0.5, 0.15, 1] };
  const strike = (n, k) => [{ touch: both({ ...HIP, k }) }, { hands: both({ up: 0.92 * k }) }, { touch: { left: { ...HIP, k } }, hands: { right: { up: 0.94 * k, open: k } } }, { touch: { right: { ...HIP, k } }, hands: { left: { pump: 0.95 * k } } }][n % 4];
  /** Glad children: jumping with their arms up or clapping from `from` until `to`. */
  const cheer = (i, t, from, to, { high = 0.18, y = 0 } = {}) => { const c = from + 0.16 * chance(i + 6); return t < c ? { y } : i % 3 === 1 ? { y, hands: both(claps(hump(t, c, c + 0.22, to, to + 0.4), t, i)) } : { y: y + leap(t, c, { high }) + leap(t, c + 0.6, { high: high * 0.7 }), hands: both({ up: hump(t, c, c + 0.3, to, to + 0.5) * (0.88 + 0.12 * sin(t * 12 + i)) }) }; };

  return { stroll, pin, bird, row, under, duck, strike, cheer, ...gusts(film) };
}

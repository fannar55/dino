// Part 2 of the script, Flugeðla (lines 11-20): the shadow comes back, she lands in the middle of the yard, five children lie down
// under her wings, the seesaw finds its balance, a bone is hollow, the old world, and her photograph. Shots as in hluti1.js.
import { V, E, SOFT, act, bend, chance, clamp, claps, cross, drift, gait, hump, keys, lens, mix, ramp } from './leikur.js';
import { EGILL, company } from './hluti1.js';
import { FEET_OFF, HANDS_OFF, vaulter } from './stokk.js';

const { sin, cos, PI, exp, abs, max, min, floor, hypot, atan2 } = Math;
const WING = ['UpperArm', 'Forearm', 'Wrist', 'Claws', 'Finger1', 'Finger2', 'Finger3'].flatMap(p => ['Left' + p, 'Right' + p]);

/** What the later parts need of her too: standing with her wings out, and coming down. */
export function flyer(film) {
  const { friends, boxOf } = film;
  let spread = null; // her wing bones' turns when she glides: laid on a standing pose they are the whole span
  const pose = o => friends.pose('flugedla', o);
  const wide = o => { const root = pose({ clip: 'happy', time: 0.75, ...o }); for (const [name, q] of spread.wing) root.getObjectByName(name).quaternion.copy(q); root.updateMatrixWorld(true); return root; };
  const learn = () => {
    if (spread) return spread;
    const root = pose({ clip: 'glide', time: 1.2 }), wing = new Map(WING.map(name => [name, root.getObjectByName(name).quaternion.clone()]));
    spread = { wing, low: 0 };
    spread.low = boxOf(wide({ yaw: 90 })).min.y; // how far her toes are above the ground in it
    return spread;
  };
  /**
   * On the ground, wings from folded (k 0) to all the way out (k 1). `flap` lifts the wing tips a little (0 to 1), `idle` is her time
   * while she stands on all four.
   */
  function stand(k, { idle = 0, flap = 0, y = 0, ...o }) {
    const { low } = learn(), up = clamp(k / 0.45), out = clamp((k - 0.3) / 0.7);
    const root = cross(E.io(up), () => pose({ clip: 'idle', time: idle, y, ...o }), () => {
      if (out <= 0) return pose({ clip: 'happy', time: 0.75, y: y - low, ...o });
      return cross(E.io(out), () => pose({ clip: 'happy', time: 0.75, y: y - low, ...o }), () => wide({ y: y - low, ...o }));
    });
    if (flap) for (const [side, s] of [['Left', -1], ['Right', 1]]) { bend(root, `${side}UpperArm`, 9 * flap * -s, 0, 0); bend(root, `${side}Wrist`, 11 * flap * -s, 0, 0); }
    return root;
  }
  return { pose, stand, learn };
}

export function flugedla(film, say, us = company(film, say)) {
  const { stage, friends, pupils, props, things, chalk, wind, light, project, HOOP, SEESAW } = film;
  const { kid, go, leap, lie, both, away, headOf, faceOf, ALL, H } = us, { camera } = stage, she = flyer(film);
  const w = say.word, e = say.wordEnd, OTHERS = ALL.filter(i => i !== EGILL);
  const bird = { hoop: (t, size = 3.2) => props.bird.sit(t, HOOP.x - 0.17, 3.068, HOOP.z + 1.265, 112, { size, seed: 1 }) };
  /** Where she is, `high` up, when the middle of her shadow falls on (x, z). (Her body glides 1.6 m over her own origin.) */
  const above = (x, z, high, scale = 1) => { const d = stage.direction, k = (high + 1.6 * scale) / d.y; return { x: x + d.x * k, y: high, z: z + d.z * k }; };

  // leaves of the birches, thrown about: each a way of its own round (cx, cz)
  const LEAF = ['#7da23c', '#93b347', '#a9b84e', '#6b9136', '#c2b35a'];
  /** `k` leaves in the air (0 to 1), swept round a middle; `lift` how high, `blow` metres a second they are carried along [x, z]. */
  function leaves(t, k, { x = 0, z = 0, n = 46, wide = 3.4, lift = 1.5, spin = 2.1, blow = [0, 0], since = 0, size = 0.075, seed = 0 } = {}) {
    for (let i = 0; i < n; i++) {
      const c = chance(i * 3.1 + seed), d = chance(i * 7.7 + seed + 1), f = chance(i * 5.3 + seed + 2), a = i * 2.4 + (t - since) * spin * (0.6 + 0.8 * c), r = wide * (0.25 + 0.95 * d), s = t - since;
      const y = 0.03 + lift * k * (0.15 + f) * (0.75 + 0.25 * sin(t * (2 + 2 * c) + i));
      wind.leaf(x + r * cos(a) + blow[0] * s * (0.6 + 0.8 * c), y, z + r * 0.8 * sin(a) + blow[1] * s * (0.6 + 0.8 * f), size * (0.7 + 0.6 * c) * min(1, k * 3), [t * (5 + 4 * c) + i, t * (3 + 5 * d), t * (4 + 3 * f)], LEAF[i % 5]);
    }
  }
  /** A ring of dust that rolls out from (x, z) at the moment `at`. */
  function dust(t, at, { x = 0, z = 0, far = 4.5, long = 1.5, n = 22, size = 1.5, alpha = 0.34, tone = '#cfc6b4' } = {}) {
    const k = (t - at) / long; if (k <= 0 || k >= 1) return;
    for (let i = 0; i < n; i++) { const a = i / n * 2 * PI + 0.4 * chance(i), r = far * E.out(k) * (0.75 + 0.5 * chance(i + 9)) + 0.5; wind.puff(x + r * cos(a), 0.16 + 0.55 * k * chance(i + 20), z + r * sin(a) * 0.9, size * (0.5 + 1.1 * k), alpha * (1 - k) ** 1.4, { tone, turn: i + t * 0.6 }); }
  }

  // ---- 10: the shadow comes back and grows -----------------------------------------------------------------------------------------------------------
  // a loose crowd in the middle of the yard; at the end they draw back to both sides
  const CROWD = new Map(), SIDES = new Map();
  ALL.forEach((i, n) => { const a = n * 2.4 + 0.6, r = 0.62 * Math.sqrt(n + 0.35); CROWD.set(i, [r * cos(a), 1.1 + r * 0.72 * sin(a)]); });
  { // where each stands when she has come down: to the side it is nearest to
    const by = [...ALL].sort((a, b) => CROWD.get(a)[0] - CROWD.get(b)[0]);
    by.forEach((i, n) => { const left = n < 9, m = left ? n : n - 9, row = m % 3, col = floor(m / 3); SIDES.set(i, [(left ? -1 : 1) * (2.15 + (left ? 2 - col : col) * 0.72 + 0.2 * row), 1.55 - row * 0.86 + 0.1 * chance(i + 4)]); });
    SIDES.set(EGILL, [1.42, 1.72]);
  }
  const spiral = t => { const s = ramp(t, 54.6, 60.4, E.line), a = 3.5 - 7.6 * s, r = mix(9.2, 0.1, E.io(clamp(s * 1.04))); return { x: r * cos(a), z: 0.6 + r * 0.78 * sin(a), a }; };
  function skuggi(t, s, long) {
    const k = s / long;
    lens(film, t, { from: [mix(1.7, 2.3, k), mix(9.4, 10.2, k), mix(11.2, 11.9, k)], to: [0.05, 0.2, 0.75], fov: mix(38, 36.5, k), shake: 1.1 });
    light(0, 0.6, 0.8, 13);
    const p = spiral(t), ahead = t < 59.8 ? t : 59.8 + 0.4 * (1 - exp(-(t - 59.8) / 0.4)), p0 = spiral(ahead - 0.04), next = spiral(ahead + 0.04), grow = mix(0.6, 1.3, ramp(t, 55, 60.4)), high = mix(14, 11.5, ramp(t, 55, 60.6)), at = above(p.x, p.z, high, grow);
    she.pose({ ...at, yaw: atan2(next.z - p0.z, next.x - p0.x) * 180 / PI, roll: -18 * (1 - ramp(t, 59.4, 60.6)), clip: 'glide', time: t * 0.8, scale: grow });
    const sky = [at.x, at.y, at.z];
    for (const i of ALL) {
      const d = chance(i + 50), part = 59.1 + 0.5 * d, [ax, az] = CROWD.get(i), [bx, bz] = SIDES.get(i), seen = ramp(t, 55.0 + 0.7 * d, 55.45 + 0.7 * d), points = [2, 5, 10, 15, 7, 0].includes(i) ? hump(t, 55.6 + 0.6 * d, 56.0 + 0.6 * d, 58.2 + d, 58.7 + d) : 0;
      go(i, t, [[part, ax, az], [part + 0.35 + hypot(bx - ax, bz - az) / 2.6, bx, bz]], { faces: 88, begin: 84 + (i * 37) % 60 - 30, at: [[[p.x, 0.1, p.z], 1 - seen], [sky, seen]], hands: points ? { [ax < 0 ? 'right' : 'left']: { up: 0.9 * points } } : i === EGILL ? both({ up: 0.85 * hump(t, 58.4, 58.8, 60.2, 60.6) * (0.85 + 0.15 * sin(t * 12)) }) : null, y: i === EGILL ? leap(t, 58.5, { high: 0.16 }) + leap(t, 59.05, { high: 0.16 }) : 0 });
    }
    leaves(t, ramp(t, 57.6, 60.6), { z: 0.7, wide: 4.4, lift: 1.1, spin: -2.4, n: 60 });
    friends.face(0, 0.7, 0.9);
    bird.hoop(t, 3.4);
    return { dark: 0.13 * ramp(t, 55.4, 60.6), sharp: 14, aperture: 0, track: { meters: away([0, 0.6, 0.8]) } };
  }

  // ---- 11: she lands ----------------------------------------------------------------------------------------------------------------------------------------
  const TOUCH = 62.42, SPOT = { x: 0, z: -0.95 };
  const kick = (t, at, size = 1) => (t < at ? 0 : size * exp(-(t - at) * 5.5) * sin((t - at) * 46));
  /** The caps that the wind of her wings takes: when each goes and which way. */
  const BLOWN = new Map([[1, [61.62, -1.9, 4.6]], [3, [61.78, -0.7, 5.4]], [10, [61.7, 1.9, 4.9]], [15, [61.9, 2.7, 4.2]]]);
  function blown(i, t, cap) {
    const [at, vx, vz] = BLOWN.get(i), s = t - at; if (s <= 0) return false;
    const m = pupils.headgear(i), p = V().setFromMatrixPosition(m), one = new film.T.Matrix4(), q = new film.T.Quaternion().setFromEuler(new film.T.Euler(s * 7 + i, s * 5, s * 6));
    const h = p.y + 3.4 * s - 2.1 * s * s; if (h < 0.06 && s > 0.3) { q.setFromEuler(new film.T.Euler(0.3, i, 0.2)); }
    pupils.cap(i, one.compose(V(p.x + vx * s, max(0.05, h), p.z + vz * s), q, V(0.9, 0.9, 0.9)), 0);
    return true;
  }
  function lending(t, s, long) {
    const shake = kick(t, TOUCH, 0.075), come = ramp(t, 60.9, TOUCH, E.out);
    lens(film, t, { from: [mix(2.5, 2.1, s / long), 0.86 + shake, mix(8.3, 7.7, s / long)], to: [mix(0.75, 0.1, come), mix(3.6, 1.62, ramp(t, 61.2, 62.7)), -0.6], fov: 43, shake: 1.6 + 3 * hump(t, 61.2, 61.8, 62.6, 63.4), roll: 14 * kick(t, TOUCH, 0.1) });
    light(0, 1.4, 0, 11);
    // out of the sky behind the yard, wings wide, feet first
    const x = mix(5.4, SPOT.x, come), z = keys(t, [[60.9, -25], [TOUCH, SPOT.z, E.out]]), y = keys(t, [[60.9, 9.6], [61.75, 2.6, E.io], [TOUCH, 0, E.io]]);
    she.pose({ x, y, z, yaw: mix(108, 84, come), clip: 'land', time: clamp(t - 60.72, 0, 3), roll: 9 * (1 - come), look: -8 * hump(t, 62.8, 63.3, 64.6, 65), turn: 10 * sin((t - 63) * 1.7) * ramp(t, 63, 63.4) });
    const gust = hump(t, 61.3, 61.85, 62.7, 63.4);
    for (const i of OTHERS) {
      const [bx, bz] = SIDES.get(i), side = bx < 0 ? 1 : -1, gone = BLOWN.has(i) && t > BLOWN.get(i)[0], joy = 62.9 + 0.5 * chance(i + 12);
      kid(i, t, { x: bx + 0.12 * gust * -side, z: bz + 0.22 * gust, yaw: -90 + side * 26 + 16 * chance(i), pitch: -6 * gust + 9 * gust * (0.5 + 0.5 * sin(t * 17 + i)), at: [x, y + 2, z], cap: !gone, hands: both({ up: max(0.62 * gust * (i % 3 ? 1 : 0), hump(t, joy, joy + 0.3, 64.3, 64.8) * (i % 4 === 3 ? 0 : 0.95)) }), y: i % 4 === 3 ? 0 : leap(t, joy + 0.05, { high: 0.16 }) + leap(t, joy + 0.6, { high: 0.13 }) });
      if (gone) blown(i, t);
    }
    kid(EGILL, t, { x: 1.42, z: 1.72, yaw: -128, at: [x, y + 2, z], pitch: 7 * gust, hands: both({ up: ramp(t, 61.6, 62.0) * (0.8 + 0.2 * sin(t * 13)) }), y: leap(t, 62.75, { high: 0.22 }) + leap(t, 63.3, { high: 0.18 }) });
    leaves(t, gust + 0.25 * ramp(t, 60.9, 61.3), { z: 0.4, wide: 3.6, lift: 2.2, spin: 1.6, blow: [0.1, 2.0], since: 61.1, n: 80, size: 0.085 });
    dust(t, TOUCH - 0.62, { x: SPOT.x, z: SPOT.z + 0.4, far: 4.6, long: 1.9, alpha: 0.13, tone: '#b3ab9d' }); dust(t, TOUCH, { x: SPOT.x, z: SPOT.z, far: 5.6, long: 1.7, n: 34, size: 1.8, alpha: 0.2, tone: '#b3ab9d' });
    friends.face(0.5 * hump(t, 62.0, 62.2, 63.4, 63.9), 0.8, 1);
    bird.hoop(t);
    return { sharp: 8.6, aperture: 0.004, track: { meters: away([0, 1.4, -0.9]) } };
  }

  // ---- 12: stand or fly? ---------------------------------------------------------------------------------------------------------------------------------------
  function spurning(t, s, long) {
    const fly = w('standa', 4) - 0.12, tilt = hump(t, fly, fly + 0.4, 67.9, 68.6);
    lens(film, t, { from: [1.35, 1.7, mix(5.1, 4.8, s / long)], to: [0.3, 1.72, -0.4], fov: 35, shake: 1 });
    light(0.4, 1.7, 0, 5);
    const eye = [1.35, 1.9, 4.9];
    she.stand(0.34 * hump(t, fly - 0.1, fly + 0.35, 67.8, 68.5), { x: -0.42, z: -0.95, yaw: 62, idle: t, look: -11 - 5 * tilt, turn: 3 + 5 * drift(t * 0.8, 5), tilt: 5 * drift(t * 0.6, 3) - 15 * tilt, jaw: say.mouth('flugedla', t), blink: hump(t, 65.02, 65.09, 65.13, 65.24) + hump(t, 67.42, 67.49, 67.53, 67.64) });
    const beak = friends.point('flugedla', 'head');
    kid(EGILL, t, { x: 1.02, z: 0.72, yaw: 150, at: [[[beak.x, beak.y, beak.z], 1]], hands: { left: { up: 0 } } });
    for (const [n, i] of [16, 8, 13, 9, 14].entries()) kid(i, t, { x: 1.9 + n * 0.5 + (n % 2) * 0.1, z: -1.6 - 0.5 * (n % 3), yaw: 140, at: [beak.x, beak.y, beak.z] });
    friends.face(0, 0.4, 1);
    bird.hoop(t);
    return { sharp: 5.1, aperture: 0.022, track: { meters: away([0, 1.9, -0.6]), focus: project([beak.x + 0.1, beak.y, beak.z + 0.12]), lock: 1 } };
  }

  // ---- 13 and 14: wings out, five children lie down under them, and they are counted -----------------------------------------------------------------
  const X0 = -3, KIDS = 2.05, FIVE = [EGILL, 0, 1, 5, 9], ROOM = { x: 0, z: 0.75, yaw: 90 };
  const LOOKERS = [[2, -4.35, -0.55], [4, -3.75, -1.35], [10, -4.95, -1.15], [12, -4.45, -1.95], [16, 4.55, -0.45], [6, 5.2, -0.95], [14, 4.15, -1.25], [3, 4.85, -1.75], [8, 5.7, -1.8]];
  const seesawBehind = () => { things.seesaw.position.set(5.6 - SEESAW.x, 0, -5.2 - SEESAW.z); things.plank.rotation.z = 0.2; };
  /** The picture of the owner's approved still: her whole span, the children's row, the mountain. */
  const across = (t, k = 0) => { lens(film, t, { from: [0.35, 2.3, 21], to: [0.35, mix(1.42, 1.3, k), 0.8], fov: mix(17.6, 16.4, k), shake: 0.42, far: 0.62 }); light(0, 1, 0, 9); props.goal.visible = false; };
  const seat = n => X0 + n * H;
  /** Standing with her wings out; k as she.stand. She looks along the row under her. */
  const underWings = (t, k, o = {}) => she.stand(k, { ...ROOM, idle: t, flap: 0.35 * k * sin(t * 2.2) + (o.flap ?? 0), ...o, look: o.look ?? -10 });
  function vaengir(t) {
    across(t);
    seesawBehind(); props.bird.sit(t, 5.6 + 1.53, 0.98, -5.2, 140, { size: 2.9, seed: 5 });
    const out = ramp(t, 69.55, 71.0, E.io5), whoosh = hump(t, 70.2, 70.5, 70.9, 71.5);
    underWings(t, out, { flap: 0.9 * hump(t, 70.6, 70.95, 71.0, 71.5), look: -8 - 8 * hump(t, 73, 73.6, 80, 81), turn: 24 * hump(t, 72.6, 73.2, 73.8, 74.4) - 24 * hump(t, 74.4, 75, 75.4, 75.9), tilt: 3 * drift(t, 4) });
    FIVE.forEach((i, n) => {
      const from = 71.95 + 0.16 * n, x = seat(n), down = 73.05 + 0.32 * n, start = [mix(-4.2, 4.6, n / 4) + (n === 2 ? 0.9 : 0), 3.1 + 0.25 * (n % 2)];
      if (t < down) go(i, t, [[from, ...start], [down - 0.2, x + H, KIDS]], { faces: 0, begin: 236 + n * 17, at: [[[0, 2, 0.7], 1 - ramp(t, from, from + 0.4)], [[x, 0.2, KIDS], ramp(t, from, from + 0.4)]], hands: whoosh > 0 ? both({ up: 0.55 * whoosh }) : null });
      else lie(i, t, ramp(t, down, down + 1.2, E.line), { x, z: KIDS, look: -4, turn: 0 });
    });
    lookers(t, i => ({ hands: whoosh > 0 ? both({ up: 0.5 * whoosh }) : null, at: t < 72 ? [0, 2.2, 0.7] : [0, 0.3, KIDS] }));
    leaves(t, 0.8 * whoosh, { z: 1.4, wide: 3.2, lift: 0.7, spin: 1.2, blow: [0, 1.2], since: 70.2, n: 26, size: 0.07 });
    dust(t, 70.35, { z: 1.2, far: 4.4, long: 1.3, alpha: 0.2 });
    friends.face(0, 0.3, 1);
    return { sharp: 19.5, track: { meters: away([0, 1.4, 0.75]) } };
  }
  const lookers = (t, more = () => ({})) => LOOKERS.forEach(([i, x, z]) => kid(i, t, { x, z, yaw: x < 0 ? 62 : 118, ...more(i) }));
  function telja(t) {
    const words = [2, 3, 4, 5, 6].map(n => w('telja', n)), five = w('fimm', 0), out = ramp(t, 84.75, 85.2);
    across(t, ramp(t, 76.4, 83.2));
    seesawBehind(); props.bird.sit(t, 5.6 + 1.53, 0.98, -5.2, 140, { size: 2.9, seed: 5 });
    const now = words.reduce((n, at, i) => (t >= at - 0.25 ? i + 1 : n), 0), eyes = keys(t, [[words[0] - 0.4, 0], ...words.map((at, i) => [at, (i - 2) * 1.2])]);
    underWings(t, 1, { flap: 1.1 * hump(t, five, five + 0.2, five + 0.25, five + 0.5) - 0.7 * hump(t, five + 0.35, five + 0.5, five + 0.55, five + 0.85), look: -17 + 12 * ramp(t, five - 0.1, five + 0.3), turn: -eyes * 13 * (1 - ramp(t, five, five + 0.4)), tilt: 3 * drift(t, 4) });
    FIVE.forEach((i, n) => {
      const at = words[n], x = seat(n), hand = hump(t, at - 0.12, at + 0.12, at + 0.55, at + 0.95) + hump(t, five + 0.05 * n, five + 0.25 + 0.05 * n, 84.6, 85.1);
      lie(i, t, 1, { x, z: KIDS, look: -4 + 10 * hump(t, at - 0.1, at + 0.1, at + 0.6, at + 0.9), touch: { right: { at: [0.42, 0.72 + 0.05 * sin(t * 13 + n), 0.14], k: hand } } });
    });
    lookers(t, i => ({ at: [seat(now) - 0.6, 0.2, KIDS], hands: t > five ? both(i % 2 ? { up: hump(t, five, five + 0.3, 84.5, 85) } : claps(ramp(t, five, five + 0.22), t, i)) : { [i % 2 ? 'left' : 'right']: { pump: 0.6 * hump(t, words[0], words[0] + 0.2, five - 0.3, five) * (0.5 + 0.5 * cos((t - words[0]) * 2 * PI / 0.96)) } }, y: t > five ? leap(t, five + 0.1 * chance(i), { high: 0.16 }) : 0 }));
    friends.face(0, 0.3, 1);
    const numbers = []; for (let n = 0; n < 5; n++) if (t >= words[n] - 0.03) { const [a, b] = project([seat(n) + 0.6, 0, KIDS]); numbers.push([n + 1, a, b + 0.052]); }
    return { sharp: 19.5, out: 0.0 * out, track: { meters: away([0, 1.4, 0.75]), numbers, ends: [project([X0, 0, KIDS + 0.3]), project([X0 + 5 * H, 0, KIDS + 0.3])] } };
  }

  // ---- 15: on the seesaw, she and Egill ----------------------------------------------------------------------------------------------------------------------
  const LOW = 0.2, HOP = 90.25, ON = 90.95, CUT = 96.35;
  /** The plank's lean: + is Egill's (left) end down. It tips to her side when she comes, and swings until it lies level. */
  const lean = t => keys(t, [[88.9, LOW], [ON, LOW], [91.7, -0.235, E.io], [92.75, 0.165, E.io], [93.65, -0.105, E.io], [94.35, 0.055, E.io], [94.9, -0.02, E.io], [95.25, 0, E.io]]);
  /** A place on the plank: `u` metres from its middle (- is Egill's end), `up` over its top. */
  const plank = (u, a, up = 0) => { const c = cos(a), s = sin(a); return [SEESAW.x + u * c - (0.045 + up) * s, SEESAW.high + u * s + (0.045 + up) * c]; };
  function onSeesaw(t, { spread = 0 } = {}) {
    const a = lean(t); things.plank.rotation.z = a;
    const z = SEESAW.z, camAt = [SEESAW.x, 1.2, z + 6.6];
    // Egill: comes running, sits down on the low end and holds the handle
    const sit = 89.05, seatAt = plank(-1.5, a), herHead = [SEESAW.x + 1.0, 2.6, z], joy = say.at('jafnvaegi');
    if (t < sit) go(EGILL, t, [[86.7, SEESAW.x - 5.2, z + 2.1], [88.85, plank(-1.72, a)[0], z + 0.34]], { faces: 0, at: [[herHead, 0.6 * ramp(t, 88, 88.5)]] });
    else {
      const k = ramp(t, sit, sit + 0.55), tip = -a * 180 / PI, hop = t > ON ? 0.05 * max(0, sin((t - ON) * 7)) * hump(t, 91.0, 91.3, 91.6, 91.9) : 0;
      const seated = () => { const root = us.kid(EGILL, t, { x: seatAt[0], y: seatAt[1] - 0.349 + hop, z, yaw: 0, pitch: tip * 0.8, clip: 'sit', time: t * 0.8, sway: 0.4, at: spread > 0.5 ? [herHead[0], 2.4, z] : [[herHead, 0.8], [camAt, 0.2]], tilt: 4 * drift(t, 8) }); return root; };
      const root = k >= 1 ? seated() : cross(k, () => go(EGILL, t, [[86.7, SEESAW.x - 5.2, z + 2.1], [88.85, plank(-1.72, a)[0], z + 0.34]], { faces: 0 }), seated);
      const grip = 1 - hump(t, joy + 0.05, joy + 0.35, 96.2, 96.5) * (t < CUT ? 1 : 0), bar = plank(-1.25, a, 0.4);
      act(root, { touch: { right: { world: [bar[0], bar[1], z + 0.12], k: k * grip }, left: { world: [bar[0], bar[1], z - 0.12], k: k * grip } } });
      if (grip < 1) act(root, { hands: both({ up: (1 - grip) * (0.86 + 0.14 * sin(t * 13)) }) });
    }
    // Flugeðla: waits by her end, looks at it, hops up on her two feet
    const seatHer = plank(1.5, a), ground = { x: SEESAW.x + 2.75, z: z - 0.1 };
    if (t < HOP) she.stand(0.42 * ramp(t, HOP - 0.55, HOP - 0.05), { x: ground.x, z: ground.z, yaw: 180, idle: t, look: keys(t, [[85, -4], [87.2, -4], [88.3, -26], [89.6, -26], [90.1, -8]]), turn: 12 * drift(t, 6), tilt: 9 * hump(t, 87.6, 88.1, 89.2, 89.7) });
    else {
      const k = ramp(t, HOP, ON, E.line), y = mix(0, seatHer[1], E.io(k)) + 0.42 * 4 * k * (1 - k), x = mix(ground.x, seatHer[0], k), wave = t < ON ? 0.42 + 0.3 * sin(PI * k) : 0.44 + 0.13 * hump(t, 91.0, 91.4, 91.8, 92.3) + 0.12 * hump(t, 92.6, 92.9, 93.2, 93.7), open = mix(wave, 1, spread);
      she.stand(open, { x: x + 0.08 * spread, y, z: mix(ground.z, z, k), yaw: 180, pitch: a * 180 / PI * 0.35 * ramp(t, ON, ON + 0.3), idle: t, look: -10 - 6 * spread + 5 * drift(t, 7), tilt: 5 * drift(t * 0.8, 9), turn: 6 * drift(t, 6), flap: t < ON ? 0.6 * sin(k * PI) : 0.5 * abs(a) * 5 * sin(t * 9) });
    }
    if (t > ON && t < 92.6) dust(t, ON + 0.62, { x: SEESAW.x + 1.7, z, far: 1.1, long: 0.8, n: 10, size: 0.6, alpha: 0.3 });
    props.bird.sit(t, plank(0.02, a)[0], plank(0.02, a, 0.0)[1], z + 0.02, 78, { size: 2.6, seed: 6, roll: 0 });
    // the others behind it
    const back = [0, 2, 4, 5, 6, 8, 9, 12, 13, 14, 16, 11, 7];
    back.forEach((i, n) => {
      const x = SEESAW.x + (n < 3 ? -4.25 + n * 0.52 : -0.62 + (n - 3) * 0.56), zz = z - 2.5 - 0.75 * (n % 2), cheer = joy + 0.12 * chance(i + 3), sway = lean(t) * 6;
      kid(i, t, { x, z: zz, yaw: 90, at: [SEESAW.x + (t > ON && t < joy ? -sway : 0.3), 1.1, z], tilt: t > ON && t < joy ? -a * 40 : 0, hands: t > cheer ? both(n % 3 === 1 ? claps(ramp(t, cheer, cheer + 0.22), t, i) : { up: hump(t, cheer, cheer + 0.3, 96.4, 96.9) }) : null, y: t > cheer && n % 3 !== 1 ? leap(t, cheer, { high: 0.18 }) + leap(t, cheer + 0.6, { high: 0.12 }) : 0 });
    });
  }
  function salt(t) {
    const k = ramp(t, 85.3, 95.2), spread = t < CUT ? 0 : ramp(t, CUT + 0.05, CUT + 0.75, E.back);
    const back = ramp(t, 88.4, 90.8); if (t < CUT) lens(film, t, { from: [SEESAW.x + 0.25, mix(1.5, 1.62, back), SEESAW.z + mix(mix(7.9, 7.2, k), 9.5, back)], to: [SEESAW.x + 0.2, mix(1.36, 1.72, back), SEESAW.z], fov: 36, shake: 1 });
    else { const q = ramp(t, CUT, 100.4, E.line); lens(film, t, { from: [SEESAW.x - mix(4.5, 4.8, q), mix(1.62, 1.5, q), SEESAW.z + mix(1.35, 1.6, q)], to: [SEESAW.x + 0.9, 1.78, SEESAW.z - 0.12], fov: 46, shake: 1 }); }
    light(SEESAW.x, 1.2, SEESAW.z - 0.4, t < CUT ? 7 : 7.5);
    onSeesaw(t, { spread: clamp(spread, 0, 1.0) });
    friends.face(0.55 * hump(t, 91.0, 91.3, 92.1, 92.5) + 0.5 * hump(t, 95.3, 95.5, 96.0, 96.3), hump(t, 90.8, 91.1, 94.6, 95.2), 0.95);
    return { sharp: t < CUT ? camera.position.z - SEESAW.z : 6.0, aperture: t < CUT ? 0.008 : 0.006, out: 0, track: { meters: away([SEESAW.x, 1, SEESAW.z]), level: t < CUT ? lean(t) : undefined } };
  }

  // ---- 16: her bones are hollow: Egill has one for a telescope ------------------------------------------------------------------------------------------
  function bein(t, s, long) {
    const spot = { x: 0.1, z: 1.9 }, front = V(0.42, 1.06, 6.4), into = ramp(t, 101.5, 102.95, E.io5), deep = ramp(t, 102.55, 104.13, E.out), within = into > 0.94;
    const look = keys(t, [[100.4, -26], [100.95, 9], [101.25, 0]]), up = keys(t, [[100.4, 13], [100.95, 3], [101.25, 0]]);
    const aim = V(front.x - 2.2 * look / 26, front.y + 1.6 * up / 13, front.z);
    const pose = blink => kid(EGILL, t, { ...spot, yaw: 86, sway: 0.25, at: aim.toArray(), blink });
    pose(0);
    const eye = friends.point('egill', 'rightEye').clone(), way = aim.clone().sub(eye).normalize(), start = eye.clone().addScaledVector(way, 0.062);
    props.bone.set(start, way, 0.5);
    const grip = start.clone().addScaledVector(way, 0.075), hold = grip.clone().add(V(0.0, -0.045, 0.0));
    act(friends.pose('egill', { ...spot, x: spot.x, z: spot.z, yaw: 86 + 0.25 * 3.5 * drift(t * 0.6, 1), clip: 'idle', time: t + 0.77, blink: hump(t, 103.42, 103.49, 103.53, 103.64) }), { relax: 1, touch: within ? null : { right: { world: hold.toArray(), k: 1, elbow: [0.1, -1, 0.7] }, left: { world: grip.clone().addScaledVector(way, 0.05).add(V(0, -0.05, 0)).toArray(), k: 0.85, elbow: [0.1, -1, 0.7] } } });
    props.bone.shades(!within);
    const end = props.bone.along(1), inside = props.bone.along(mix(1.02, 0.2, deep)), out = V(0.36, 1.05, 4.55);
    const cam = out.clone().lerp(inside, into);
    lens(film, t, { from: cam.toArray(), to: mix([0.12, 1.0, 1.9], eye.toArray(), ramp(t, 101.4, 102.3)), fov: mix(27, 52, into), shake: 0.7 * (1 - into), near: mix(0.1, 0.006, into) });
    light(spot.x, 1, spot.z + 0.2, mix(3.2, 1.0, into));
    for (const [n, i] of [3, 10, 8, 5, 16].entries()) kid(i, t, { x: -2.3 + n * 1.05 + (n > 1 ? 0.5 : 0), z: -1.2 - 0.7 * (n % 2), at: [spot.x, 1, spot.z] });
    friends.face(0, 0.75, 0.95);
    bird.hoop(t);
    return { sharp: max(0.05, cam.distanceTo(into > 0.6 ? eye : end)), aperture: mix(0.012, 0.0, clamp(into * 1.3)), track: { meters: into < 0.5 ? away([spot.x, 1, spot.z]) : undefined, inside: into } };
  }

  // ---- 17: how she went into the air: the cliff by the sea ----------------------------------------------------------------------------------------------
  const vault = vaulter(film), AGAIN = 109.8;
  /** Slowly first: her time T in the leap while the line says how, word by word; then once more as fast as it went. */
  const leapTime = t => (t < AGAIN ? keys(t, [[106.35, -0.01], [107.2, 0.31, E.io], [w('loft', 8), 0.35, E.line], [w('loft', 10) - 0.05, 0.49, E.line], [w('loft', 12) + 0.6, 0.63, E.line], [109.8, 0.9, E.in]]) : t - 110.22);
  function others(t, near = false) {
    // in the last picture they are out there where she is going
    if (near) { for (const [n, x, y, z, vx, vz, lean] of [[0, 27, 15.5, -25, 2.6, -1.6, 7], [1, 42, 15, -31, 3.0, -0.8, -5], [2, 33, 10.6, -41, 2.4, -2.2, 4]]) { const s = t - 112.4; film.old.pose(n, { x: x + vx * s, y: y + 0.5 * sin(t * 0.9 + n * 2), z: z + vz * s, yaw: atan2(vz, vx) * 180 / PI, roll: lean + 5 * sin(t * 0.8 + n), time: t + n * 0.4, clip: n === 1 ? 'fly' : 'glide' }); } return; }
    for (const [n, r, high, off, speed, size] of [[0, 26, 7.5, 0.4, 0.27, 1], [1, 38, 13, 2.6, -0.2, 1], [2, 60, 4, 4.4, 0.13, 1]]) {
      const a = off + t * speed, cx = 44, cz = -52, beat = (t * 0.23 + n * 0.37) % 1, one = clip => film.old.pose(n, { x: cx + r * cos(a), y: high + 1.2 * sin(t * 0.7 + n), z: cz + r * 0.7 * sin(a), yaw: a * 180 / PI + (speed > 0 ? 90 : -90), roll: speed > 0 ? 16 : -16, time: t * 0.8 + n, clip, scale: size }); cross(hump(beat, 0.02, 0.12, 0.34, 0.46), () => one('glide'), () => one('fly'));
    }
  }
  function flugtak(t) {
    film.world('old');
    const T = leapTime(t), slow = t < AGAIN;
    others(t, !slow);
    if (slow) {
      const near = ramp(t, 104.13, 107.4), follow = ramp(t, 107.6, 109.8, E.in);
      lens(film, t, { from: [mix(-1.7, 0.1, near) + 0.7 * follow, mix(1.75, 1.05, near), mix(9.8, 7.0, near)], to: [mix(1.25, 0.62, near) + 1.0 * follow, mix(1.55, 1.42, near) + 0.4 * follow, 0], fov: mix(37, 34, near), shake: 0.7 });
      light(0.6, 0.8, -0.6, mix(11, 5.5, near));
      vault(T, { idle: t - 106.35 + 8, look: T < 0 ? -2 + 5 * drift(t * 0.7, 2) * (1 - ramp(t, 105.9, 106.35)) : mix(-2, 4, clamp(T)), turn: T < 0 ? 16 * drift(t * 0.6, 6) * (1 - ramp(t, 105.8, 106.35)) : 0 });
      // grains and dust from under her hands and feet as they let go
      for (const [at, px, n] of [[FEET_OFF - 0.02, -0.25, 9], [HANDS_OFF - 0.05, 0.78, 14]]) { const k = (T - at) / 0.42; if (k > 0 && k < 1) for (let i = 0; i < n; i++) { const c = chance(i + 5), d = chance(i + 17); wind.puff(px - 0.9 * E.out(k) * (c - 0.3), 0.04 + 0.3 * k * d, (i % 2 ? 0.44 : -0.44) * (px > 0 ? 1 : 0.65) + 0.9 * E.out(k) * (d - 0.5), 0.3 + 0.75 * k, 0.17 * min(1, k * 8) * (1 - k) ** 1.4, { tone: '#c9a878', turn: i }); wind.leaf(px - 0.6 * k * c, 0.04 + 1.1 * k * d - 1.3 * k * k * c, (i % 2 ? 0.44 : -0.44) + 0.5 * k * (d - 0.5), 0.022 + 0.02 * c, [i + 9 * k, i * 2, 5 * k], '#a98660'); } }
      return { sharp: mix(9.8, 7.0, near), aperture: 0.006, track: { old: 1, slow: ramp(t, 106.9, 107.3) } };
    }
    // as fast as it was: from out over the edge, she comes over us and away to the others
    const turn = ramp(T, 0.95, 2.4), S = flowOut(T), lag = flowOut(max(-0.4, T - 0.14));
    lens(film, t, { from: [5.6, 0.1 + 0.02 * sin(t * 40) * hump(T, 0.5, 0.72, 0.9, 1.2), 4.3], to: [mix(0.4, lag[0], ramp(T, 0.4, 0.75)), mix(1.25, lag[1], ramp(T, 0.35, 0.75)), mix(-0.1, lag[2], ramp(T, 0.4, 0.8))], fov: mix(44, 38, ramp(T, 1.2, 2.6)), shake: 1.2 + 3 * hump(T, 0.6, 0.75, 1.0, 1.5) });
    light(mix(1, S[0], ramp(T, 0.7, 1.1)), mix(0.8, S[1], ramp(T, 0.7, 1.1)), mix(-0.4, S[2], ramp(T, 0.7, 1.1)), 7);
    vault(T, { idle: T + 8, heading: 62 * turn, aside: S[3], roll: -26 * hump(T, 0.95, 1.5, 2.0, 2.8), look: 3, beat: 1.25 });
    for (const [at, px] of [[FEET_OFF, -0.25], [HANDS_OFF, 0.78]]) { const k = (T - at) / 0.9; if (k > 0 && k < 1) for (let i = 0; i < 12; i++) { const c = chance(i + 5), d = chance(i + 17); wind.puff(px - 1.0 * E.out(k) * (0.4 + c), 0.08 + 0.7 * k * d, 1.5 * E.out(k) * (d - 0.5), 0.35 + 1.3 * k, 0.26 * (1 - k) ** 1.5, { tone: '#c9a878', turn: i }); } }
    return { sharp: 5.5, aperture: 0, track: { old: 1 } };
  }
  /** Where her shoulders are in the fast leap: x, y, z, and how far to the side of her first way (she turns away over the water). */
  function flowOut(T) { const aside = 5.2 * ramp(T, 0.95, 3.4, E.in) * 2.1, x = keys(T, [[0, 0.44], [0.33, 0.31, E.io], [0.69, 1.37, E.in], [1.1, 3.8, E.line], [1.8, 9.6, E.line], [2.8, 15.5, E.line]]), y = keys(T, [[0, 1.66], [0.33, 1.2, E.io], [0.69, 1.93, E.in], [1.1, 3.38, E.line], [1.8, 4.76, E.line], [2.8, 6.2, E.line]]); return [x, y, -aside, aside]; }

  // ---- 18: a cousin of the dinosaurs, and of course she may join -----------------------------------------------------------------------------------------
  const GROUP = [[9, -3.0, -1.0], [10, -2.35, -1.45], [2, -2.5, 0.35], [14, -3.35, 0.15], [0, -1.8, 0.95], [13, 2.9, -1.2], [15, 3.35, -0.35], [4, 2.35, 0.2], [16, 1.75, -1.75], [12, 1.95, 1.0], [7, 3.05, 0.75], [5, -1.55, -1.75], [6, 2.55, 1.45], [1, -2.6, 1.4]];
  function fraenka(t, s, long) {
    const sad = hump(t, 113.95, 114.6, 116.5, 117.1), glad = w('fraenka', 6), join = w('fraenka', 11) - 0.05;
    lens(film, t, { from: [mix(0.75, 0.55, s / long), 1.45, mix(8.8, 8.1, s / long)], to: [0.1, mix(1.55, 1.68, sad), 0], fov: 35, shake: 1 });
    light(0, 1.1, -0.2, 7);
    const eye = camera.position.toArray(), open = 0.96 * hump(t, join - 0.2, join + 0.7, 119.4, 120.2, E.io5), up = leap(t, join + 0.12, { high: 0.32, long: 0.6 });
    she.stand(open, { x: 0.1, z: -0.7, y: up, yaw: 76, idle: t, look: mix(-8, -38, sad) + 9 * hump(t, glad, glad + 0.4, 117.9, 118.3), turn: mix(6, -14, sad), tilt: mix(0, 9, sad) + 4 * drift(t, 4), flap: 0.8 * sin((t - join) * 9) * open, blink: hump(t, 114.7, 114.8, 114.88, 115.0) + hump(t, 116.3, 116.37, 116.41, 116.5) });
    const h = friends.point('flugedla', 'head'), hers = [h.x, h.y, h.z];
    const pat = hump(t, 114.7, 115.2, 116.8, 117.3), cheer = join + 0.05;
    kid(EGILL, t, { x: 0.98, z: 0.42, yaw: mix(118, 196, pat), at: [[hers, 0.4 + 0.6 * pat], [eye, 1 - pat]], tilt: 5 * pat, touch: pat > 0 ? { right: { at: [0.33, 0.93 + 0.035 * sin(t * 8), 0.05], k: pat } } : null, hands: t > cheer ? both({ up: hump(t, cheer, cheer + 0.25, 119.3, 119.8) }) : null, y: leap(t, cheer, { high: 0.26 }) + leap(t, cheer + 0.55, { high: 0.18 }) });
    for (const [i, x, z] of GROUP) { const c = cheer + 0.16 * chance(i + 6), nod = hump(t, glad, glad + 0.15, glad + 0.2, glad + 0.4) + hump(t, glad + 0.4, glad + 0.55, glad + 0.6, glad + 0.8); kid(i, t, { x, z, yaw: x < 0 ? 66 : 112, look: -9 * nod - 6 * sad, at: [[hers, 0.8 * ramp(t, 113.6, 114.3) * (1 - ramp(t, 118.0, 118.4))], [eye, 0.35]], hands: t > c ? both(i % 3 === 1 ? claps(ramp(t, c, c + 0.22), t, i) : { up: hump(t, c, c + 0.3, 119.3, 119.8) }) : null, y: t > c ? leap(t, c, { high: 0.2 }) + leap(t, c + 0.6, { high: 0.14 }) : 0 }); }
    friends.face(0.6 * hump(t, cheer, cheer + 0.2, 119, 119.5), mix(0.2, 0.7, sad), mix(0.85, 0.15, sad));
    bird.hoop(t);
    return { sharp: 8.6, aperture: 0.012, track: { meters: away([0, 1.3, -0.4]), focus: project([h.x + 0.08, h.y, h.z + 0.1]) } };
  }

  // ---- 19: her photograph -----------------------------------------------------------------------------------------------------------------------------------------
  const CLICK = say.click?.flugedla ?? 125.57;
  const NEAR = [[EGILL, 0.98, 1.05], [0, -1.05, 0.95], [6, -1.75, 0.5], [7, 1.75, 0.55], [2, 2.45, 0.1], [4, -2.4, 0.1], [10, -3.0, -0.4], [15, 3.1, -0.35]];
  function smellur(t, s, long) {
    const k = ramp(t, 119.6, 125.4), out = ramp(t, w('met', 7) - 0.45, w('met', 7) + 0.75, E.io5), pose_ = ramp(t, w('met', 9) - 0.2, w('met', 9) + 0.2);
    lens(film, t, { from: [mix(0.9, 0.35, k), mix(1.5, 1.4, k), mix(9.6, 11.4, k)], to: [0.05, mix(1.5, 1.52, k), 0], fov: mix(33, 27, k), shake: 0.8 * (1 - 0.7 * pose_) });
    light(0, 1.2, -0.2, 8);
    const eye = camera.position.toArray();
    she.stand(out, { x: 0, z: -0.85, yaw: 88, idle: t, look: -7 + 3 * drift(t, 3), tilt: 4 * drift(t, 4) + 5 * pose_, turn: 4 * drift(t, 5), flap: 0.35 * sin(t * 2.3) * (1 - pose_) + 0.9 * hump(t, w('met', 7) + 0.4, w('met', 7) + 0.72, w('met', 7) + 0.78, w('met', 7) + 1.25), blink: hump(t, 121.0, 121.07, 121.12, 121.24) });
    for (const [n, [i, x, z]] of NEAR.entries()) { const d = 0.2 * chance(i + 2), strike = ramp(t, w('met', 8) + d, w('met', 8) + 0.35 + d); kid(i, t, { x, z, yaw: 90 - x * 4, at: eye, hands: n % 4 === 3 ? both({ up: 0.9 * strike }) : both({ pump: 0 }), touch: n % 4 !== 3 ? both({ at: [0.02, 0.62, 0.46], k: strike }) : null, tilt: 5 * strike * (n % 2 ? 1 : -1) }); }
    friends.face(0, 0.2, 1);
    bird.hoop(t);
    return { sharp: 11, aperture: 0.004, glare: hump(t, CLICK - 0.02, CLICK + 0.02, CLICK + 0.05, CLICK + 0.4), track: { meters: away([0, 1.4, -0.4]), focus: faceOf(EGILL), lock: pose_ } };
  }

  return { skuggi, lending, spurning, vaengir, telja, salt, bein, flugtak, fraenka, smellur };
}

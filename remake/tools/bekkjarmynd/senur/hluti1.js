// Part 1 of the film, the class (lines 1-10): the shots by name, each a function of the film's time t, the shot's own time s and its
// length. A shot poses everybody, places the camera and answers with how the picture is drawn and with `track`: where things are in it,
// for what is laid over it (the counter, the numbers, the square on a face).
import { V, E, SOFT, act, clamp, claps, cross, drift, gait, gaze, hump, keys, lens, mix, ramp, recline, way, chance } from './leikur.js';

export const EGILL = -1;

/** What every part of the film shares: the class as actors. */
export function company(film, say) {
  const { stage, friends, pupils, props } = film, { camera } = stage;
  const H = friends.heights.egill;
  const put = (i, o) => (i === EGILL ? friends.pose('egill', o) : pupils.pose(i, o));
  const both = pose => ({ right: pose, left: pose });
  /** Where somebody looks: one point, or several with their shares. */
  const eyes = (me, at) => { if (!at) return { turn: 0, look: 0 }; const list = Array.isArray(at[0]) ? at : [[at, 1]]; let turn = 0, look = 0, sum = 0; for (const [point, k] of list) if (k > 0) { const g = gaze(me, point); turn += g.turn * k; look += g.look * k; sum += k; } return sum > 1 ? { turn: turn / sum, look: look / sum } : { turn, look }; };
  /**
   * One of the class at a moment: a clip, and laid over it a slow unrest of their own, where they look (`at`), arms that hang (`relax`)
   * and hands (`hands`, `touch`: see act()).
   */
  function kid(i, t, { x, z, y = 0, yaw = 90, clip = 'idle', time = t + (i + 2) * 0.77, at = null, turn = 0, look = 0, tilt = 0, relax = 1, sway = 1, hands = null, touch = null, ...o }) {
    const seed = i + 2, facing = yaw + sway * 3.5 * drift(t * 0.6, seed), g = eyes({ x, y, z, yaw: facing }, at);
    const root = put(i, { x, y, z, yaw: facing, clip, time, turn: turn + g.turn + sway * 5 * drift(t * 0.5, seed + 30), look: look + g.look, tilt: tilt + sway * 4 * drift(t * 0.43, seed + 60), ...o });
    act(root, { relax: clip === 'idle' ? relax : 0, hands, touch });
    if (i !== EGILL) pupils.dress(i);
    return root;
  }
  /**
   * Stands, runs or walks along [[time, x, z], …] (from SOFT before the first time) and stands there after. `begin` and `faces`: which
   * way before and after. `running`: what the arms and eyes do on the way. `soft`: seconds to start and stop in.
   */
  function go(i, t, points, { faces = 90, begin = null, running = null, soft = SOFT, ...o } = {}) {
    const p = way(t, points, { faces, begin, soft }), k = clamp(p.speed / 1.5), stand = () => kid(i, t, { x: p.x, z: p.z, yaw: p.yaw, ...o });
    if (k <= 0.01) return stand();
    const g = gait(p.far, p.speed, { pace: p.pace }), root = cross(E.io(k), stand, () => kid(i, t, { x: p.x, z: p.z, yaw: p.yaw, clip: 'walk', time: g.time, y: (o.y ?? 0) + g.y, pitch: g.pitch, sway: 0, at: o.at, ...running }));
    if (i !== EGILL) pupils.dress(i);
    return root;
  }
  /** A leap at `at`, `high` metres: how high just now, and how far the arms are up. */
  const leap = (t, at, { long = 0.5, high = 0.24 } = {}) => { const k = (t - at) / long; return k <= 0 || k >= 1 ? 0 : 4 * high * k * (1 - k); };
  /** Somebody lying in the measuring row, or on the way down into it (k 0 to 1); their head at x. */
  const lie = (i, t, k, { x, z, at = null, look = 0, turn = 0, tilt = 0, hands = null, touch = null, ...o }) => {
    const root = recline(p => { const r = put(i, { tall: 1, clip: 'idle', time: t * 0.8 + (i + 2) * 0.77, turn, look, tilt, ...p }); return act(r, { relax: 0.75 }); }, k, { x, z, tall: H, ...o });
    if (hands || touch) act(root, { hands, touch });
    if (i !== EGILL) pupils.dress(i);
    return root;
  };
  // the class in two rows: nine in front with Egill in the middle, nine on the bench behind
  const FRONT = [0, 1, 2, 3, EGILL, 4, 5, 6, 7], BACK = [8, 9, 10, 11, 12, 13, 14, 15, 16], ROW = new Map();
  FRONT.forEach((i, k) => ROW.set(i, { x: (k - 4) * 0.62, z: 2.35, y: 0, yaw: 90 - (4 - k) * 2.6 }));
  BACK.forEach((i, k) => ROW.set(i, { x: (k - 4) * 0.62 - 0.2, z: 1.63, y: 0.297, yaw: 90 - (4 - k) * 2.2 }));
  const setBench = () => { props.bench.visible = true; props.bench.position.set(-0.2, 0, 1.63); };
  /** How far off a photographer with one ordinary lens would stand to get this picture: as far as it is wide where the friends are. */
  const away = at => 2 * Math.tan(camera.fov * Math.PI / 360) * camera.aspect * camera.position.distanceTo(V(...at));
  const headOf = i => (i === EGILL ? friends.point('egill', 'head') : pupils.point(i, 'head'));
  /** The middle of somebody's face in the picture. */
  const faceOf = i => { const p = headOf(i), q = film.project([p.x, p.y + 0.02, p.z + 0.06]); return q; };
  return { H, ALL: [...FRONT, ...BACK], FRONT, BACK, ROW, kid, go, leap, lie, both, setBench, away, headOf, faceOf, put };
}

export function hluti1(film, say, us = company(film, say)) {
  const { T, stage, friends, pupils, props, things, chalk, wind, light, project, HOOP, SEESAW } = film;
  const { kid, go, leap, lie, both, setBench, away, headOf, faceOf, ROW, ALL, FRONT, BACK } = us, { camera } = stage;
  const w = say.word, e = say.wordEnd;

  // ---- the cap that is put on and taken: number 1 puts it on, number 2 beside him takes it --------------------------------------------
  const one = new T.Matrix4(), P0 = V(), P1 = V(), Q0 = new T.Quaternion(), Q1 = new T.Quaternion(), S0 = V(), S1 = V();
  const between = (a, b, k, lift = 0) => { a.decompose(P0, Q0, S0); b.decompose(P1, Q1, S1); return one.compose(P0.lerp(P1, k).add(V(0, lift * 4 * k * (1 - k), 0)), Q0.slerp(Q1, k), S0.lerp(S1, k)); };
  /** The cap in his hands, in front of him. */
  const inHands = root => new T.Matrix4().multiplyMatrices(root.matrixWorld, new T.Matrix4().compose(V(0.2, 0.56, 0), new T.Quaternion().setFromEuler(new T.Euler(0, 0, -0.5)), V(0.9, 0.9, 0.9)));

  // ---- 1: the yard in the morning; they play, he says good morning, they run into two rows ------------------------------------------------
  // where each plays, when it sets off and by which way
  const PLAY = {
    0: [-5.2, -2.2], 1: [-2.6, 0.2], 2: [-1.7, 0.1], 3: [1.6, -1.2], 4: [6.6, -5.4], 5: [8.4, -5.0], 6: [7.6, -7.2], 7: [5.6, 0.2],
    8: [-8.4, -5.6], 9: [-7.6, -4.9], 10: [-4.4, -8.6], 11: [-3.6, -8.2], 12: [2.4, -1.0], 13: [0.4, -5.6], 14: [4.6, -8.8], 15: [9.6, -1.6], 16: [3.4, -5.0], [EGILL]: [0.4, 1.2],
  };
  function morgunn(t) {
    setBench();
    const cam = keys(t, [[0, [3.3, 1.9, 14.7]], [2.6, [2.5, 1.72, 12.3]], [8.37, [0.7, 1.44, 9.3]]], E.io), aim = keys(t, [[0, [-1.3, 2.5, -4]], [2.4, [-1.0, 2.3, -4]], [8.37, [0.32, 1.24, 0]]], E.io);
    lens(film, t, { from: cam, to: aim, fov: keys(t, [[0, 41], [2.6, 38.5], [8.37, 34]]), shake: 1.3 });
    light(0, 1, -1, 17);
    const call = say.at('daginn'), eye = [cam[0], cam[1], cam[2]];
    for (const i of ALL) {
      const spot = ROW.get(i), [px, pz] = PLAY[i], near = i === 1 || i === 2 || i === EGILL, off = near ? 3.95 + 0.12 * (i + 1) : 4.35 + 0.55 * chance(i + 3), far = Math.hypot(spot.x - px, spot.z - pz);
      const there = Math.min(7.95 + 0.2 * chance(i), off + 0.35 + far / 3.1), seen = ramp(t, call + 0.15 + 0.5 * chance(i + 9), call + 0.6 + 0.5 * chance(i + 9));
      const others = [px + 2 * Math.cos(i * 2.4), 0.9, pz + 2 * Math.sin(i * 2.4)], look = [[others, 1 - seen], [eye, seen]];
      const waves = i % 3 !== 1 ? hump(t, call + 0.3 + 0.4 * chance(i + 20), call + 0.7 + 0.4 * chance(i + 20), off - 0.3, off + 0.1) : 0, hands = waves > 0 ? { [i % 2 ? 'right' : 'left']: { up: waves * (0.8 + 0.2 * Math.sin(t * 13 + i)) } } : null;
      const over = off + (there - off) * (1.63 - pz) / (spot.z - pz); // three of them hop over the bench on their way
      const y = i >= 8 ? spot.y * ramp(t, there - 0.34, there - 0.06, E.io) + leap(t, there - 0.4, { long: 0.42, high: 0.14 }) : near ? leap(t, over - 0.25, { long: 0.5, high: 0.44 }) : 0;
      const chase = [0, 9, 13].includes(i), halt = call + 0.3 + 0.12 * (i % 3), side = (i * 97) % 360, facing = mix(side, 82 + (side > 180 ? 360 : 0), seen), ring = s => { const a = s * 2.1 + i; return [px + 1.15 * Math.cos(a), pz + 1.15 * Math.sin(a), a]; }, start = chase ? ring(halt) : [px, pz];
      if (t < off - SOFT) { // at play: hopping, chatting, running round one another
        const still = () => kid(i, t, { x: start[0], z: start[1], yaw: chase ? 82 : facing, at: look, hands });
        if (chase && t < halt + 0.3) { // round and round, and slower as he calls
          const u = clamp((t - halt + 0.3) / 0.6), [x, z, a] = ring(t < halt - 0.3 ? t : halt - 0.3 + 0.6 * (u - u * u / 2)), g = gait(a * 1.15, 2.4 * (1 - u), { pace: 2.4 }), run = a * 180 / Math.PI + 90, yaw = run + ((((82 - run) % 360) + 540) % 360 - 180) * E.io(u);
          cross(E.io(clamp(u * 1.3 - 0.3)), () => kid(i, t, { x, z, yaw, clip: 'walk', time: g.time, y: g.y, pitch: g.pitch, sway: 0 }), () => kid(i, t, { x, z, yaw, at: look, hands }));
        } else if ([3, 6, 11, 15].includes(i)) cross(ramp(seen, 0.25, 0.8), () => kid(i, t, { x: px, z: pz, yaw: facing, at: look, clip: 'hop', time: t * 0.9 + i }), still);
        else still();
        if (i !== EGILL) pupils.dress(i);
        continue;
      }
      const path = i >= 8 ? [[off, ...start], [there, spot.x, spot.z]] : [[off, ...start], ...(start[1] < 1.6 && Math.abs(spot.x) < 2.2 && !near ? [[off + (there - off) * 0.72, spot.x + Math.sign(spot.x || 1) * (3.0 - Math.abs(spot.x)) * 0.9, 1.4]] : []), [there, spot.x, spot.z]];
      go(i, t, path, { faces: spot.yaw, begin: chase ? 82 : facing, y, at: [[eye, 1 - hump(t, off - SOFT, off + 0.15, there - 0.4, there)]], hands, running: { hands } });
    }
    // the cap
    const on = [6.05, 6.65], grab = [7.15, 7.42], home = 7.95, his = pupils.headgear(1), hers = pupils.headgear(2);
    if (t < on[1] + 0.34) { // he runs with it in his right hand, and puts it on when he has come to his place
      const hold = hump(t, 5.72, 6.0, on[1], on[1] + 0.32), root = hold > 0 ? kid(1, t, { ...ROW.get(1), at: eye, touch: both({ at: [mix(0.2, 0.05, ramp(t, ...on)), mix(0.6, 1.02, ramp(t, ...on)), 0.13], k: hold }) }) : pupils.root(1);
      const fist = root.getObjectByName('RightHand').getWorldPosition(V()), carried = new T.Matrix4().compose(fist.add(V(0, -0.075, 0.02)), root.getWorldQuaternion(new T.Quaternion()).multiply(new T.Quaternion().setFromEuler(new T.Euler(0.2, 0, -1.9))), V(0.9, 0.9, 0.9));
      pupils.cap(1, between(between(carried, inHands(root), ramp(t, 5.72, 6.0)).clone(), pupils.headgear(1), ramp(t, ...on)), ramp(t, on[1] - 0.15, on[1]));
    } else if (t >= grab[0]) {
      const k = ramp(t, grab[1], home - 0.12), spot = ROW.get(2);
      const m = between(his, hers, k, 0.16).clone(), at = V().setFromMatrixPosition(m), hold = hump(t, grab[0] - 0.05, grab[1], home, home + 0.3);
      kid(2, t, { ...spot, at: [[[at.x, at.y, at.z], 0.6 * (1 - k)], [eye, k]], touch: { right: { world: [at.x + 0.05, at.y - 0.02, at.z + 0.08], k: hold } } });
      kid(1, t, { ...ROW.get(1), at: [[[at.x, at.y + 0.1, at.z], ramp(t, grab[1], grab[1] + 0.2)], [eye, 1 - ramp(t, grab[1], grab[1] + 0.2)]], cap: false, hands: { left: { up: hump(t, grab[1] + 0.1, grab[1] + 0.35, 8.2, 8.6) * 0.8 } } });
      pupils.cap(1, between(pupils.headgear(1), pupils.headgear(2), k, 0.16), t < grab[1] ? 1 : 0); pupils.press(2, ramp(t, home - 0.2, home));
    }
    props.bird.sit(t, HOOP.x - 0.17, 3.068, HOOP.z + 1.265, 112, { size: 3.2, seed: 1 });
    if (t < 4.6) { const k = (t * 0.85) % 1; props.ball.visible = true; props.ball.position.set(mix(6.9, 8.2, Math.floor(t * 0.85) % 2 ? 1 - k : k), 0.5 + 1.0 * 4 * k * (1 - k), -5.0); }
    friends.face(0, 0.2, 0.8);
    return { sharp: 8, aperture: 0.006, out: keys(t, [[0, 0.03], [0.55, 0.016], [0.95, 0.0], [1.2, 0.006], [1.55, 0]]), glare: keys(t, [[0, 0.9], [0.55, 0]]), track: { meters: away([0, 1, 2.3]), focus: t > 1.0 ? faceOf(EGILL) : undefined } };
  }

  // ---- 2: the class photograph ----------------------------------------------------------------------------------------------------------------
  /** Everybody in the two rows, looking into the lens. `more(i)` adds to one of them. */
  function rows(t, more = () => ({})) { setBench(); for (const i of ALL) kid(i, t, { ...ROW.get(i), ...more(i) }); }
  function rod(t, s, long) {
    const cam = [0.55, 1.42, mix(9.1, 8.75, s / long)], back = [9.55, 9.8], back2 = 10.35;
    lens(film, t, { from: cam, to: [0.32, 1.22, 0], fov: mix(34, 32.6, E.io(s / long)), shake: 1 });
    light(0, 1, 1.5, 13);
    const eye = [cam[0], cam[1] + 0.05, cam[2]];
    rows(t, i => {
      if (i === 1) return { at: eye, cap: false };
      const hops = { 6: 9.5, 12: 9.7, 15: 9.35 }[i];
      return { at: eye, y: ROW.get(i).y + (hops ? leap(t, hops, { high: 0.12, long: 0.4 }) : 0), hands: { 9: { left: { up: hump(t, 9.0, 9.3, 11.0, 11.4) } }, 4: { right: { pump: hump(t, 9.8, 10.1, 11.9, 12.3) } } }[i] ?? null };
    });
    // he takes his cap back
    const k = ramp(t, back[1], back2), hers = pupils.headgear(2);
    { const spot = ROW.get(1), m = between(hers, pupils.headgear(1), k, 0.14).clone(), at = V().setFromMatrixPosition(m), hold = hump(t, back[0] - 0.1, back[1], back2 + 0.05, back2 + 0.35);
      kid(1, t, { ...spot, at: [[eye, 1 - hold], [[at.x, at.y, at.z], hold * 0.7]], cap: false, touch: { left: { world: [at.x - 0.05, at.y - 0.02, at.z + 0.08], k: hold } } });
      pupils.cap(1, between(hers, pupils.headgear(1), k, 0.14), ramp(t, back2 - 0.2, back2)); pupils.press(2, 1 - ramp(t, back[1], back[1] + 0.15)); }
    props.bird.sit(t, HOOP.x - 0.17, 3.068, HOOP.z + 1.265, 112, { size: 3.2, seed: 1 });
    friends.face(0, 0, ramp(t, 9.6, 10.1));
    return { sharp: 6.6, aperture: 0.02, track: { meters: away([0, 1, 2.35]), focus: faceOf(EGILL), lock: ramp(t, 9.9, 10.1) } };
  }

  // ---- 3: a shadow slides over them ---------------------------------------------------------------------------------------------------------------
  /** Flugeðla so high that only her shadow is seen: its middle falls at (x, z). */
  const over = (t, x, z, high, { yaw = 0, scale = 1, bank = 0 } = {}) => { const d = stage.direction, k = high / d.y; return friends.pose('flugedla', { x: x + d.x * k, y: high, z: z + d.z * k, yaw, roll: bank, clip: 'glide', time: t * 0.8, scale }); };
  function sol(t) {
    const x = keys(t, [[12.2, -7.4], [13.75, -0.7, E.out], [17.0, 0.5, E.line], [18.4, 9.5, E.in]]), dark = 0.4 * hump(t, 12.75, 13.6, 17.0, 17.75);
    over(t, x, 3.1, 11, { scale: 1.3, bank: 6 * drift(t, 3) });
    const up = [x * 0.8 - 1.5, 7.5, 9.5], cut = 14.5;
    if (t < cut) lens(film, t, { from: [0.5, 3.5, 11.2], to: [-0.1, 0.45, 1.3], fov: 35, shake: 1.2 + 2.2 * ramp(t, 13.2, 13.8) });
    else lens(film, t, { from: [mix(0.9, 0.7, ramp(t, cut, 18.2)), 1.24, mix(7.3, 6.9, ramp(t, cut, 18.2))], to: [0.18, 1.3, 1.8], fov: 33, shake: 2.2, roll: 1.2 * Math.sin((t - cut) * 5) * Math.exp(-(t - cut) * 1.6) });
    light(0, 1, 1.5, 13);
    const eye = camera.position.toArray();
    rows(t, i => {
      const d = 0.75 * chance(i + 40), seen = hump(t, 12.85 + d * 0.8, 13.25 + d * 0.8, 17.9 + d * 0.3, 18.4 + d * 0.3), points = [2, 6, 10, 13, 7].includes(i) ? hump(t, 14.0 + d, 14.4 + d, 16.6 + d * 0.5, 17.0 + d * 0.5) : 0, side = ROW.get(i).x > 0 ? 'right' : 'left';
      if (i === EGILL) return { at: [[eye, 1 - seen], [up, seen]], hands: { right: { up: hump(t, 15.2, 15.6, 17.2, 17.7) * (0.82 + 0.18 * Math.sin(t * 11)) } } };
      return { at: [[eye, 1 - seen], [up, seen]], hands: points ? { [side]: { up: points * 0.92 } } : [3, 8, 14].includes(i) ? both({ cup: 0.0, pump: 0.75 * seen }) : null };
    });
    friends.face(0, 0.4 * ramp(t, 13.4, 13.8), ramp(t, 14.6, 15.2));
    props.bird.sit(t, HOOP.x - 0.17, 3.068, HOOP.z + 1.265, 112, { size: 3.2, seed: 1 });
    return { dark, sharp: t < cut ? 11 : 5, aperture: t < cut ? 0 : 0.012, out: t < cut ? 0 : 0.006 * hump(t, cut, cut + 0.15, cut + 0.45, cut + 0.8), track: { meters: away([0, 1, 2.35]), focus: t < cut ? undefined : faceOf(EGILL) } };
  }

  // ---- 4: Egill asks ------------------------------------------------------------------------------------------------------------------------------------
  const FRONTSPOT = [0.1, 4.7];
  function vinir(t) {
    const yes = say.at('audvitad'), nod = 3.4 * (hump(t, yes, yes + 0.16, yes + 0.16, yes + 0.4) + hump(t, yes + 0.42, yes + 0.58, yes + 0.58, yes + 0.85));
    const cam = [0.62, 1.13, 7.2];
    lens(film, t, { from: cam, to: [0.13, 1.0 - 0.045 * nod, FRONTSPOT[1]], fov: keys(t, [[18.2, 29], [21.0, 26.5], [23.5, 25.5], [26.7, 27]]), shake: 1.1 });
    light(0, 1, 2.6, 12);
    const eye = [cam[0], cam[1] + 0.03, cam[2]], sky = [-2.5, 6.5, 8.5];
    const q = say.word('vinir', 5), joy = yes + 0.3, think = w('audvitad', 1);
    rows(t, i => (i === EGILL ? {} : { at: [[headOf(EGILL).toArray(), 0.75], [eye, 0.25]], hands: t > joy && [0, 5, 9, 12].includes(i) ? both({ up: hump(t, joy + 0.1 * (i % 4), joy + 0.3 + 0.1 * (i % 4), joy + 1.0, joy + 1.5) }) : null, y: ROW.get(i).y + (i % 2 ? leap(t, joy + 0.05 * (i % 5), { high: 0.14 }) : 0) }));
    const pointing = hump(t, 18.95, 19.3, 20.15, 20.55), open = hump(t, q - 0.2, q + 0.2, 22.75, 23.2), hop = leap(t, joy, { high: 0.2, long: 0.46 }) + leap(t, joy + 0.5, { high: 0.1, long: 0.36 }), up = hump(t, joy - 0.05, joy + 0.18, joy + 0.8, joy + 1.15);
    const beat = hump(t, think + 0.2, think + 0.45, 26.75, 27.1), tap = 0.5 + 0.5 * Math.sin((t - think) * 9);
    const point = { right: { up: 0.96 * pointing } };
    go(EGILL, t, [[18.0, 0, 2.35], [19.05, ...FRONTSPOT]], { running: { hands: point },
      faces: 80, y: hop + 0.016 * open * Math.abs(Math.sin(t * 6.5)), at: [[eye, 1 - 0.75 * pointing - 0.7 * beat], [sky, 0.75 * pointing], [[0.6, 1.75, 6.4], 0.7 * beat]], tilt: -7 * open + 6 * beat,
      hands: { right: { up: Math.max(up, 0.96 * pointing), open, clap: beat * tap }, left: { up, open: open + beat * (1 - tap) * 0.4, clap: beat } },
    });
    friends.face(say.mouth('egill', t), 0.9 * open + 0.6 * beat, Math.max(0.45, up, 0.9 * ramp(t, 22.6, 23)));
    props.bird.sit(t, HOOP.x - 0.17, 3.068, HOOP.z + 1.265, 112, { size: 3.2, seed: 1 });
    return { sharp: 2.55, aperture: 0.017, track: { meters: away([0.1, 1, 4.7]), focus: faceOf(EGILL), lock: 1 } };
  }

  // ---- 5: "a little big", and somebody looks round the corner of the school ----------------------------------------------------------------
  /** Þórseðla standing behind the school: k 0 hidden, 1 with her head and neck out past the corner. */
  const peeking = (t, k, { blink } = {}) => friends.pose('thorsedla', { x: mix(-24.5, -14.6, k), z: -24.6, yaw: 4, clip: 'idle', time: t * 0.8, turn: 46 * ramp(k, 0.55, 1), look: -8 + 3 * drift(t, 8), tilt: 7 * drift(t * 0.7, 9) + 8 * ramp(k, 0.8, 1), ...(blink === undefined ? {} : { blink }) });
  const SIDE = { from: [2.25, 1.08, 7.45], to: [-6.35, 2.02, -10.2], fov: 35 }, HERE = { x: 0.86, z: 5.62, yaw: 56 };
  function atSchool(t, { gap, seven = 0, k = 1, blink }) {
    const eye = [SIDE.from[0], SIDE.from[1] + 0.08, SIDE.from[2]], small = { at: [0.29, 0.67, mix(0.2, 0.05, gap)], k: gap, elbow: [-0.2, -0.75, 0.6] };
    peeking(t, k, { blink });
    kid(EGILL, t, { ...HERE, at: eye, tilt: 6 * gap, touch: gap > 0 ? { right: small, left: small } : null, hands: seven > 0 ? both({ up: 0.82 * seven }) : null });
  }
  function stor(t) {
    lens(film, t, { ...SIDE, shake: 0.9 });
    light(-4, 3, -7, 23);
    const seven = hump(t, 26.85, 27.15, 27.7, 28.05), gap = ramp(t, w('sjo', 4) - 0.3, w('sjo', 4) + 0.15), k = ramp(t, 28.2, 30.1, E.io5);
    atSchool(t, { gap, seven, k });
    friends.face(say.mouth('egill', t), Math.max(0.5 * seven, gap), 0.5 + 0.4 * gap);
    props.bird.sit(t, -5.5, 0.72, -13.28, 70, { size: 3.4, seed: 2 });
    return { sharp: 2.3, aperture: 0.004, track: { meters: away([HERE.x, 1, HERE.z]), focus: faceOf(EGILL), lock: 1 } };
  }

  // ---- 6: a quick look at that head, then the line to measure from ----------------------------------------------------------------------------------
  const ROWZ = 2.75, LINEZ = 3.6, RED = '#d23a3c';
  function maela(t) {
    const cut = 34.5;
    if (t < cut) {
      const k = ramp(t, 32.4, 32.85, E.io5), gone = ramp(t, 33.55, 34.45, E.in);
      atSchool(t, { gap: 1, k: 1 - gone, blink: hump(t, 33.12, 33.2, 33.27, 33.37) });
      const h = friends.point('thorsedla', 'head'), at = [mix(-7.0, h.x, 0.25), 8.0, -24.2];
      lens(film, t, { from: SIDE.from, to: mix(SIDE.to, at, k), fov: mix(35, 9.6, k), shake: 0.9 + 1.4 * k });
      light(mix(-4, -10, k), mix(3, 6, k), mix(-7, -23, k), mix(23, 13, k));
      friends.face(0, 1, 0.8);
      props.bird.sit(t, -5.5, 0.72, -13.28, 70, { size: 3.4, seed: 2 });
      return { sharp: mix(2.3, 34, k), aperture: 0.004 * (1 - k), out: 0.008 * hump(t, 32.5, 32.7, 32.8, 33.05), track: { meters: mix(3, 34, k), focus: k > 0.9 && gone < 0.5 ? project([h.x + 0.7, h.y + 0.1, h.z + 0.4]) : undefined } };
    }
    // one of the class pushes the cart along the strip and leaves a line; the others come to see
    const x = keys(t, [[34.4, -4.2], [38.4, 7.7, E.line]]), cam = [mix(-0.9, 1.7, ramp(t, 34.5, 38, E.line)), 2.2, 8.7];
    lens(film, t, { from: cam, to: [cam[0] + 0.25, 0.55, 2.4], fov: 35, shake: 1.2 });
    light(1, 0.5, 2.4, 9);
    chalk.line(-8, LINEZ, x, LINEZ, 0.11, { tone: RED });
    const eye = [x, 0.5, LINEZ], far = x + 10, g = gait(far, 2.7);
    props.cart.set(x, LINEZ, 0, far);
    kid(4, t, { x: x - 0.66, z: LINEZ, yaw: 0, clip: 'walk', time: g.time, y: g.y * 0.6, pitch: -9, sway: 0, touch: { right: { world: props.cart.grip(1), k: 1 }, left: { world: props.cart.grip(-1), k: 1 } }, at: [x + 3, 0.6, LINEZ] });
    const order = ALL.filter(i => i !== 4);
    order.forEach((i, k) => { const sx = -4.6 + k * 0.68, sz = 0.35 - 0.55 * (k % 2); go(i, t, [[34.2 + 0.4 * chance(i), sx * 0.75 + 0.4, sz - 1.7], [35.6 + 0.7 * chance(i + 5), sx, sz]], { faces: 88, at: eye, hands: [3, 9].includes(i) ? { left: { up: hump(t, 36, 36.4, 37.4, 37.8) } } : i === 7 ? both({ clap: 0.5 + 0.5 * Math.sin(t * 14) }) : null, y: [5, 12].includes(i) ? leap(t, 36.4 + 0.2 * (i % 3), { high: 0.13 }) : 0 }); });
    friends.face(0, 0.3, 0.8);
    props.bird.sit(t, 2.95, 0.012, 5.0, 100, { size: 2, seed: 3 });
    return { sharp: 6.6, aperture: 0.008, track: { meters: away([1, 0.5, 2.5]) } };
  }

  // ---- 7: Egill lies down: one child ----------------------------------------------------------------------------------------------------------------
  const WATCH = ALL.filter(i => i !== EGILL), HEADX = -0.6;
  /** The class behind the strip, watching. */
  function watching(t, at, more = () => ({})) { WATCH.forEach((i, k) => { const row = k % 2, x = -4.3 + k * 0.54; kid(i, t, { x, z: 0.55 - 0.66 * row, yaw: 90 - x * 5, at, ...more(i, k) }); }); }
  const DOWN = [39.35, 40.75];
  function leggstu(t, s, long) {
    const k = ramp(t, 38, 44.3), cam = [mix(0.4, 0.1, k), mix(2.45, 2.65, k), mix(6.5, 6.15, k)];
    lens(film, t, { from: cam, to: [0.02, 0.3, 1.9], fov: 32.5, shake: 1 });
    light(0, 0.5, 1.6, 6.5);
    chalk.line(-9, LINEZ, 12, LINEZ, 0.11, { tone: RED });
    const tick = (x, at) => { const g = ramp(t, at, at + 0.28, E.out); if (g > 0) chalk.line(x, LINEZ + 0.12, x, mix(LINEZ + 0.12, ROWZ - 0.62, g), 0.11, { tone: RED }); };
    tick(HEADX, w('leggstu', 4) + 0.05); tick(HEADX + 1.2, w('leggstu', 5) + 0.02);
    const wave = hump(t, 42.7, 43.0, 43.9, 44.2);
    if (t < DOWN[0]) go(EGILL, t, [[37.6, 2.6, 1.7], [39.1, HEADX + 1.2, ROWZ]], { faces: 0, at: [[camera.position.toArray(), 0.4 * ramp(t, 38.7, 39.1)]] });
    else lie(EGILL, t, ramp(t, ...DOWN, E.line), { x: HEADX, z: ROWZ, look: -4, turn: 14 * ramp(t, 41, 41.6), touch: { right: { at: [0.34, 0.86 + 0.07 * Math.sin(t * 12), 0.16], k: wave } } });
    const cheer = 42.35;
    watching(t, [0, 0.2, ROWZ], (i, n) => ({ hands: t > cheer && n % 3 === 0 ? both({ up: hump(t, cheer + 0.05 * (n % 5), cheer + 0.3, 43.4, 43.9) }) : t > cheer && n % 3 === 1 ? both(claps(ramp(t, cheer, cheer + 0.22), t, n)) : null, y: t > cheer && n % 3 !== 2 ? leap(t, cheer + 0.06 * (n % 6), { high: 0.12, long: 0.4 }) : 0 }));
    friends.face(0, 0, 0.9);
    props.bird.sit(t, 2.15, 0.012, 4.6, 120, { size: 2, seed: 3 });
    const at = project([HEADX + 0.6, 0, ROWZ + 0.55]);
    return { sharp: 5.3, aperture: 0.006, track: { meters: 1.2, numbers: [[1, at[0], at[1] + 0.055]], ends: [project([HEADX, 0, ROWZ - 0.62]), project([HEADX + 1.2, 0, ROWZ - 0.62])] } };
  }

  // ---- 8: how many children long? -------------------------------------------------------------------------------------------------------------------
  const TONES = ['#2f6fd0', '#d23a3c', '#2f9147', '#e07a1f', '#7f46b5', '#d2408c'];
  function radir(t, s, long) {
    const k = ramp(s, 0, long * 0.96, E.io);
    film.dry();
    lens(film, t, { from: [mix(0.1, 7.9, k), mix(2.65, 7.4, k), mix(6.15, 14.2, k)], to: [mix(0.02, 6.7, k), mix(0.3, 0.05, k), mix(1.9, 1.5, k)], fov: mix(32.5, 38, k), shake: 1 });
    light(mix(0, 6, k), 0.4, 2, mix(6.5, 14, k));
    chalk.line(-9, LINEZ, 22, LINEZ, 0.11, { tone: RED }); chalk.line(HEADX, LINEZ + 0.12, HEADX, ROWZ - 0.62, 0.11, { tone: RED }); chalk.line(HEADX + 1.2, LINEZ + 0.12, HEADX + 1.2, ROWZ - 0.62, 0.11, { tone: RED });
    lie(EGILL, t, 1, { x: HEADX, z: ROWZ, look: -4, turn: 14 });
    const first = 44.9, step = 0.26, n = 10;
    for (let i = 0; i < n; i++) { const a = ramp(t, first + i * step, first + i * step + 0.22, E.out); if (a > 0) chalk.child(HEADX + (i + 1) * 1.2, ROWZ, { alpha: a, tone: TONES[i % 6] }); }
    const q = ramp(t, 47.9, 48.25, E.back); if (t > 47.9) chalk.sign('?', HEADX + (n + 1.8) * 1.2, ROWZ - 0.15, 2.3 * Math.max(0.01, q), { tone: RED });
    const front = HEADX + 1.2 + Math.min(n, Math.max(0, (t - first) / step)) * 1.2;
    WATCH.forEach((i, m) => { const x0 = -4.3 + m * 0.54, z0 = 0.55 - 0.66 * (m % 2), x1 = m < 5 ? x0 : -2.6 + m * 1.02, z1 = m < 5 ? z0 : 0.4 - 0.5 * (m % 2), go1 = 45.1 + 0.05 * m; go(i, t, m < 5 ? [[44, x0, z0], [44.1, x0, z0]] : [[go1, x0, z0], [go1 + 0.8 + Math.abs(x1 - x0) / 3.0, x1, z1]], { faces: 86, begin: 90 - x0 * 5, at: [front, 0.1, ROWZ] }); });
    friends.face(0, 0.5, 0.9);
    props.bird.sit(t, 2.15, 0.012, 4.6, 120, { size: 2.4, seed: 3 });
    return { track: { meters: away([mix(0, 6.7, k), 0, 2.4]) } };
  }

  // ---- 9: the biggest class photograph in the world -----------------------------------------------------------------------------------------------
  function titill(t, s, long) {
    lens(film, t, { from: [0.25, mix(0.62, 0.5, s / long), mix(9.3, 8.7, s / long)], to: [0.12, 2.18, 0], fov: 41, shake: 1 });
    light(0, 1.2, 1.4, 13);
    const eye = [0.25, 1.5, 9], big = w('staersta', 2) - 0.1, jumps = [big, w('staersta', 5) - 0.05, 53.15, 53.95];
    rows(t, i => {
      const d = 0.09 * chance(i + 70), y = jumps.reduce((sum, at, n) => sum + leap(t, at + d + 0.05 * n * chance(i), { high: 0.3 - 0.03 * n, long: 0.56 }), 0), up = hump(t, big - 0.15 + d, big + 0.15 + d, 54.3, 54.7);
      return { at: eye, y: ROW.get(i).y + y, hands: both({ up: up * (0.86 + 0.14 * Math.sin(t * 12 + i * 2)) }) };
    });
    friends.face(0.5 * ramp(t, big, big + 0.2), 0.5, 1);
    props.bird.sit(t, HOOP.x - 0.17, 3.068, HOOP.z + 1.265, 112, { size: 3.2, seed: 1 });
    return { sharp: 7, aperture: 0.008, track: { meters: away([0, 1, 2.35]) } };
  }

  return { morgunn, rod, sol, vinir, stor, maela, leggstu, radir, titill };
}

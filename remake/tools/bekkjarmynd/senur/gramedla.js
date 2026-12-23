// Part 6 of the script, Grameðla (lines 55-64): rings run over the puddle, a roar, she has to stand still, ten children and a bus are as
// long as she is, a newborn child weighed more than she did newly hatched, she ate and grew, her bite, an elephant on a sandwich, a smile
// with all her teeth, and her photograph. Shots as in hluti1.js.
import * as T from 'three';
import { V, E, bend, chance, clamp, cross, drift, hump, keys, lens, mix, ramp, way } from './leikur.js';
import { topAt } from '../gamli.js';
import { EGILL, company } from './hluti1.js';
import { flyer } from './flugedla.js';
import { LONG_LENS, REACH, STEP, crew, evening } from './vinir.js';
import { ferns } from './ungar.js';

const { sin, cos, PI, max, min, abs, exp } = Math;

/** What Uggeðla's shots need too: the bus with the bird on its mirror, and where Grameðla's face is. */
export function tyrant(film, my) {
  const { friends, props } = film;
  /** The bus with its middle at (x, z), its front towards +x; answers with where the mirror nearest to us is. */
  const bus = (x, z, { y = 0, scale = 1, roll = 0 } = {}) => { const { bus } = props; bus.visible = true; bus.position.set(x, y, z); bus.scale.setScalar(scale); bus.rotation.set(roll * PI / 180, 0, 0); bus.updateMatrixWorld(true); film.later(() => { bus.scale.setScalar(1); bus.rotation.set(0, 0, 0); }); return bus.localToWorld(bus.userData.mirror.clone()); };
  const snout = my.pin('gramedla', 'Head', [4.35, 4.42, -0.02]).learn(), mouth = my.pin('gramedla', 'Head', [4.2, 3.72, -0.02]).learn(), teeth = my.pin('gramedla', 'Head', [4.42, 3.5, -0.02]).learn();
  return { bus, snout: () => snout.now(), mouth: () => mouth.now(), teeth: () => teeth.now() };
}
/** A thump: the camera and what lies loose tremble for a moment after `at`. */
export const jolt = (t, at, size) => (t > at ? size * exp(-(t - at) * 7) * sin((t - at) * 44) : 0);
export const blinks = (t, ...list) => list.reduce((sum, b) => sum + hump(t, b, b + 0.07, b + 0.13, b + 0.25), 0);

export function gramedla(film, say, us = company(film, say)) {
  const { stage, friends, pupils, props, light, project, wind } = film;
  const { kid, go, lie, both, away, faceOf, headOf, leap, H, ALL, ROW, setBench } = us, { camera } = stage;
  const she = flyer(film), my = crew(film, us), rex = tyrant(film, my), w = say.word, M = say.moments, at3 = v => v.toArray(), point = (name, key) => friends.point(name, key).clone();
  const her = o => friends.pose('gramedla', { clip: 'idle', ...o });
  /** Her head's own turn when she stands on the origin and looks ahead. */
  const headRest = friends.pose('gramedla', { clip: 'idle', time: 0 }).getObjectByName('Head').getWorldQuaternion(new T.Quaternion());

  /** Her walk by hand: where she is (x) when each foot comes down; the clip's 0 is her left foot landing, half of it her right one. */
  const STRIDE = STEP.gramedla[1] / 2, HALF_STEP = STEP.gramedla[0] / 2;

  // ---- 55: something comes ----------------------------------------------------------------------------------------------------------------------------------
  const STEPS = M.skrefG, HEAVY = [0.22, 0.34, 0.6, 0.9, 1, 1.35];
  function pollur(t, s, long) {
    const k = s / long, shaken = STEPS.reduce((sum, at, i) => sum + jolt(t, at, 0.035 * HEAVY[i] ** 1.5), 0), P = [9.6, 7.5];
    lens(film, t, { from: [mix(10.1, 9.8, k), 0.58 + shaken, mix(12.0, 11.45, k)], to: [9.7, 0.5 + 0.6 * shaken + 0.14 * ramp(t, 404.2, 405.8), 6.6], fov: 34, shake: 0.6 });
    light(9.7, 0.8, 6.6, 6.5);
    film.rings(STEPS.map((at, i) => [P[0] + 0.1 * i % 0.3, P[1], t - at, t > at ? 1.15 * HEAVY[i] ** 0.7 : 0]));
    STEPS.forEach((at, i) => { if (i > 1) props.water.burst(t, at, { x: P[0], z: P[1], n: 26 + 60 * i, fast: 0.7 + 0.28 * i, up: 1.9, wide: 1.7, size: 0.011, long: 0.05, seed: i * 31 }); });
    // she comes from behind us: her shadow first, then her foot
    const [, , c, d, e, f] = STEPS, X = 7.9, x = keys(t, [[396, -16], [c - 1.4, -9], [c, -0.6, E.out], [c + 0.9, -0.6], [d, X - 2 * STRIDE, E.out], [e, X - STRIDE, E.io], [f, X, E.io], [f + 1.2, X + 0.5, E.out]]);
    if (t > c - 1.4) her({ x, z: 10.3, yaw: 0, clip: 'walk', time: ((x - X) / STRIDE + 40) * HALF_STEP });
    my.dust(t, f, { x: X + 0.9, z: 8.9, far: 1.5, long: 1.1, n: 16, size: 0.7, alpha: 0.4 });
    // the ball comes first, then those who run after it
    const roll = keys(t, [[396.4, 0], [398.6, 1, E.out]]), hop = STEPS.reduce((sum, at, i) => sum + leap(t, at, { high: 0.07 * HEAVY[i], long: 0.22 + 0.06 * i }), 0), { ball } = props;
    ball.visible = true; ball.position.set(mix(15.5, 10.95, roll), 0.11 + hop, mix(2.6, 6.02, roll)); ball.rotation.set(0, 0.6, mix(50, 0, roll)); film.later(() => ball.rotation.set(0, 0, 0));
    const water = [P[0], 0, P[1]], hers = [5.5, 5.2, 13];
    [[EGILL, 9.7, 5.45, 396.2, 398.45], [5, 8.95, 4.95, 396.6, 399.1], [12, 10.5, 5.2, 396.5, 398.9], [7, 11.35, 4.8, 396.9, 399.4], [0, 8.05, 5.3, 397.1, 399.8]].forEach(([i, ax, az, off, here], n) => {
      const sees = ramp(t, 398.5 + 0.2 * n, 398.9 + 0.2 * n), up = ramp(t, d + 0.12 + 0.1 * n, d + 0.6 + 0.1 * n), jump = STEPS.reduce((sum, at, m) => sum + (m > 1 ? leap(t, at + 0.02, { high: 0.035 * HEAVY[m] ** 1.6, long: 0.2 }) : 0), 0), hush = i === 5 ? hump(t, 400.35, 400.7, 402.2, 402.6) : 0;
      go(i, t, [[off, ax + 6.5, az - 3.2 - 0.3 * n], [here, ax, az]], { faces: 90 + (ax - 9.7) * 14, begin: 160, running: true, y: jump, at: [[[ball.position.x, 0.1, ball.position.z], 1 - sees], [water, sees * (1 - up)], [hers, up]], tilt: 5 * hump(t, 402.8 + 0.15 * n, 403.2 + 0.15 * n, 404, 404.4) * (n % 2 ? 1 : -1), look: 6 * up, touch: hush ? { right: { at: [0.19, 0.98, 0.01], k: hush, elbow: [0.2, -0.8, 0.7] } } : i === 12 ? both({ at: [0.17, 0.98, 0.06], k: up, elbow: [0.1, -0.7, 0.8] }) : null });
    });
    friends.face(0.5 * ramp(t, d + 0.1, e), 1, 0);
    return { sharp: 6.6, aperture: 0.006, track: { meters: away([P[0], 0, P[1]]) } };
  }

  // ---- her roar -----------------------------------------------------------------------------------------------------------------------------------------------------
  function oskur(t, s, long) {
    const from = M.oskur, loud = hump(t, from - 0.1, from + 0.18, from + 1.35, from + 2.0), shaken = 0.028 * loud;
    lens(film, t, { from: [0.55 + shaken * sin(t * 71), 1.15 + shaken * sin(t * 83), 8.7 - 0.25 * s], to: [0.25 + shaken * sin(t * 67), 2.16 + shaken * sin(t * 91), 0], fov: 44, shake: 0.6 });
    light(0, 2, 0, 8);
    her({ x: -0.9, z: -2.9, yaw: 78, clip: 'roar', time: t - from + 0.98, blink: 0 });
    my.leaves(t, ramp(t, from, from + 0.3), { x: 0.2, z: 1.5, n: 60, wide: 3, lift: 2.6, spin: 0.4, blow: [0.3, 3.6], since: from, size: 0.07 });
    for (let i = 0; i < 12; i++) { const age = (t - from - 0.13 * i) / 0.9; if (age > 0 && age < 1 && t < from + 2.2) wind.puff(0.1 + (chance(i) - 0.5) * 4.6 * age, 3.3 - 1.4 * age + chance(i + 5) * 0.6, 1.3 + 5.4 * age, 0.5 + 1.7 * age, 0.2 * (1 - age) * hump(age, 0, 0.15, 0.6, 1), { tone: '#ffffff', turn: i + t }); }
    [[EGILL, 0.1, 3.5], [5, -1.0, 3.25], [12, 1.15, 3.3], [7, -2.05, 2.75], [9, 2.2, 2.8], [0, -3.1, 2.2], [14, 3.25, 2.25]].forEach(([i, x, z], n) => {
      const c = ramp(t, from - 0.02 + 0.035 * n, from + 0.3 + 0.035 * n);
      kid(i, t, { x: x + 0.012 * loud * sin(t * 60 + n), z: z + 0.2 * ramp(t, from, from + 0.7), yaw: 90 - x * 5, sway: 0.3, at: [0.5, 1.0, 9], look: -12 * c + 6 * ramp(t, 408.9, 409.3), tilt: 7 * c * (n % 2 ? 1 : -1) * (0.8 + 0.2 * loud * sin(t * 37 + n)), touch: both({ at: [0.05, 1.04, 0.1], k: c, elbow: [0.35, 0.1, 1] }) });
    });
    friends.face(0.9 * loud, 0.2, 0);
    return { sharp: 5.2, aperture: 0.004, track: { meters: away([0, 2.4, 0]) } };
  }

  // ---- 56: stand quite still ------------------------------------------------------------------------------------------------------------------------------------------------
  const HALT = w('kyrr', 3), STOPS = -0.35; // where she is when the word comes, one foot in the air
  function kyrr(t, s, long) {
    const k = ramp(t, 411.6, 413.7), x = keys(t, [[409.4, STOPS - 2.9, E.line], [HALT - 0.05, STOPS, E.line]]), still = ramp(t, HALT, HALT + 0.12), tremble = still * (0.35 + 0.65 * ramp(t, 412.6, 415.2));
    lens(film, t, { from: [mix(0.9, 2.7, k), 1.7, 13.4], to: [mix(0.5, 2.25, k), mix(2.42, 2.55, k), 0], fov: mix(35.5, 27.5, k), shake: 0.7 });
    light(0.6, 2, 0, 10);
    const lands = 413.35, there = ramp(t, lands - 0.1, lands + 0.05), root = her({ x, z: 0, yaw: 0, clip: 'walk', time: ((x - STOPS) / STEP.gramedla[1]) * STEP.gramedla[0] + 0.8, turn: mix(4, 26, ramp(t, HALT - 0.4, HALT - 0.1)) + 0.5 * tremble * sin(t * 47), look: -12 * ramp(t, HALT - 0.5, HALT) + 5 * ramp(t, lands - 0.9, lands - 0.3), jaw: 0.16 * hump(t, HALT - 0.4, HALT - 0.1, HALT + 0.5, HALT + 0.7), blink: blinks(t, 413.9, 414.25) });
    const lift = ramp(t, HALT - 0.55, HALT); bend(root, 'RightThigh', 0, 0, 45 * lift + tremble * 2.2 * sin(t * 39)); bend(root, 'RightShin', 0, 0, -50 * lift); bend(root, 'RightFoot', 0, 0, 20 * lift + 5 * tremble * sin(t * 31)); bend(root, 'Tail3', 0, tremble * 1.2 * sin(t * 43), 0); root.updateMatrixWorld(true);
    // the bird comes and sits down on her snout: she may not even shake it off
    const nose = rex.snout(), c = 1 - ramp(t, lands - 1.3, lands, E.out); if (t > lands - 1.3) { if (c > 0.012) props.bird.set(nose.x + 5 * c, nose.y + 2.4 * c * c + 0.3 * sin(PI * c), nose.z + 1.5 * c, 175, { size: 3, tail: 20 * sin(t * 60) * c, tilt: 12 * c }); else my.bird.on(t, nose, { yaw: 176, size: 3.6 }); }
    // Egill holds up his hand
    const stop = hump(t, 409.95, 410.35, 412.4, 412.9), eye = at3(point('gramedla', 'rightEye'));
    kid(EGILL, t, { x: 6.55, z: 1.0, yaw: 186, at: eye, touch: { right: { at: [0.42, 0.95, 0.12], k: stop, elbow: [-0.1, -0.7, 0.7] } }, hands: { right: { open: stop } } });
    [[5, -2.2, 3.1, 409.7, 411.6, -3.3, 1.9], [9, -1.3, 3.5, 409.9, 412.0, -2.2, 2.2], [12, 4.3, 3.6, 410.3, 412.2, 3.6, 2.4], [7, 8.0, 2.3, 409.6, 411.0, 7.3, 2.0]].forEach(([i, ax, az, off, here, bx, bz], n) => go(i, t, [[off, ax + (n < 2 ? -3 : 2.5), az + 0.4], [here, bx, bz]], { faces: n < 2 ? 40 : 190, begin: n < 2 ? 20 : 180, at: eye, ...(t > here + 0.3 && i === 7 ? { touch: both({ at: [0.17, 0.98, 0.06], k: hump(t, 413.0, 413.4, 415.2, 415.6), elbow: [0.1, -0.7, 0.8] }) } : {}) }));
    friends.face(0.3 * stop, 0.6, 0.3 + 0.5 * ramp(t, HALT, HALT + 0.5));
    return { sharp: 13.2, aperture: 0.004, track: { meters: away([0.6, 1.6, 0]) } };
  }

  // ---- 57 and 58: ten children, as long as a bus --------------------------------------------------------------------------------------------------------------------------
  const X0 = -6, NOSE = 6, KIDS = LONG_LENS.KIDS, TEN = [EGILL, 5, 12, 9, 7, 3, 0, 14, 13, 1], ROOM = { ...LONG_LENS.behind, scale: 1.045 }, ROOT = X0 + REACH.gramedla[0] * 1.0;
  const marks = () => { for (const x of [X0, NOSE]) film.chalk.line(x, 1.25, x, 2.75, 0.07); };
  function tiu(t, s) {
    const words = M.tiu, ten = words[9], down = words.map(at => at - 0.86), k = ramp(t, 418, 427);
    lens(film, t, { ...LONG_LENS, near: 15, to: [0, 2.25, 0.8], fov: mix(14.6, 13.9, k), shake: 0.5 }); light(0.3, 1.6, 0, 11.5); marks(); props.goal.visible = false;
    const now = words.reduce((n, at, i) => (t >= at - 0.4 ? i + 1 : n), 0), watch = keys(t, [[words[0] - 0.8, 24], ...words.map((at, i) => [at, 34 - i * 2.4])]);
    her({ ...ROOM, x: ROOT, time: 0.5 + 0.4 * sin(t * 0.7), look: -10 + 2 * drift(t, 3) + 8 * ramp(t, ten, ten + 0.3), turn: watch, jaw: 0.25 * hump(t, ten, ten + 0.2, ten + 1.2, ten + 1.7), blink: blinks(t, 417.2, 420.3, 423.6, 427.6) });
    my.bird.on(t, rex.snout(), { yaw: 120, size: 3.4 });
    my.row(t, { who: TEN, x0: X0, z: KIDS, downs: down, from: n => [X0 + (n + 1) * H + 0.5, 3.75 + 0.22 * (n % 2), 262], lead: 0.75, long: 0.72, at: [0.5, 2.6, 0], waits: (i, n, off) => ({ hands: t < off ? { right: { pump: 0.5 * hump(t, words[0] - 0.1, words[0] + 0.1, off - 0.4, off) * (0.5 + 0.5 * cos((t - words[0]) * 2 * PI / 0.83)) } } : null }), more: (i, n) => ({ look: -4 + 8 * hump(t, words[n] - 0.05, words[n] + 0.12, words[n] + 0.5, words[n] + 0.8), touch: { right: { at: [0.42, 0.72 + 0.05 * sin(t * 13 + n), 0.14], k: hump(t, words[n] - 0.05, words[n] + 0.15, words[n] + 0.45, words[n] + 0.8) + hump(t, ten + 0.05 * n, ten + 0.25 + 0.05 * n, 428.4, 428.9) } } }) });
    for (const [n, [i, x, z, yaw]] of [[2, -6.9, 0.9, 20], [10, -7.35, 1.7, 5], [6, 6.95, 1.0, 165], [16, 7.4, 1.8, 180]].entries()) kid(i, t, { x, z, yaw, at: [X0 + now * H - 0.6, 0.2, KIDS], ...my.cheer(i, t, ten + 0.05 * n, 428.6) });
    friends.face(0, 0.4, 0.9);
    return { sharp: 38.4, track: { meters: away([0, 1.4, 0.8]), numbers: words.flatMap((at, n) => (t >= at - 0.03 ? [my.under(n, X0, KIDS, 0.036)] : [])), ends: [project([X0, 0, KIDS]), project([NOSE, 0, KIDS])] } };
  }

  // from high above, she and the bus and the children side by side, each drawn so that a metre of one is a metre of the others
  const HIGH = { from: [0, 62.5, 79.4], near: 40, to: [0, 1.5, -0.55] }, BUS = { z: -5.6, scale: 0.975 }, HONK = M.bibb;
  function straeto(t, s, long) {
    lens(film, t, { ...HIGH, fov: mix(6.75, 6.45, ramp(t, 429.4, 434)), shake: 0.12 }); light(0, 1.4, -0.5, 13); props.goal.visible = false;
    const stops = M.straetoStopp, hop = leap(t, HONK + 0.06, { high: 0.42, long: 0.46 }), land = HONK + 0.52, startled = hump(t, HONK, HONK + 0.12, HONK + 0.9, HONK + 1.4);
    for (const x of [X0, NOSE]) film.chalk.line(x, -8.6, x, 4.6, 0.13);
    her({ x: 0.75, z: 0.1, yaw: 0, scale: 0.946, y: hop, clip: 'idle', time: 0.5 + 0.4 * sin(t * 0.7), turn: keys(t, [[429.4, 16], [429.9, 16], [430.5, -20], [431.0, -18], [431.6, 4], [HONK, 4], [HONK + 0.16, -22, E.out], [434.2, -10]]), look: 14 * startled, jaw: 0.5 * startled, blink: blinks(t, 430.2) });
    const x = keys(t, [[428.6, -27], [stops - 0.05, 0, p => 1 - (1 - p) ** 2.2]]), mirror = rex.bus(x, BUS.z, { scale: BUS.scale });
    my.bird.on(t, mirror, { yaw: 60, size: 3.4, up: 0.5 * leap(t, HONK, { high: 0.5, long: 0.4 }) });
    TEN.forEach((i, n) => { const bump = leap(t, land + 0.012 * n, { high: 0.16, long: 0.3 }); lie(i, t, 1, { x: X0 + n * H, z: KIDS + 1.45, y: bump, look: -4 + 7 * drift(t + n, n) + 9 * startled }); });
    my.dust(t, land, { x: -0.2, z: 0.1, far: 3, long: 1.2, n: 18, size: 1.2, alpha: 0.35 });
    for (const [n, [i, ax, z, yaw]] of [[2, -6.85, -1.2, 20], [10, -7.2, 1.9, 5], [6, 6.9, -1.0, 165], [16, 7.3, 2.0, 180]].entries()) kid(i, t, { x: ax, z, yaw, at: [ax < 0 ? -6 : 6, 1.2, -5], ...my.cheer(i, t, stops + 0.2 + 0.06 * n, 434.2) });
    return { sharp: 101, track: { meters: 12, numbers: TEN.map((_, n) => my.under(n, X0, KIDS + 1.45, 0.05)), ends: [project([X0, 0, KIDS + 1.45]), project([NOSE, 0, KIDS + 1.45])] } };
  }

  // ---- 59: a newborn child and a newly hatched one -----------------------------------------------------------------------------------------------------------------------
  const SINKS = M.sigur, MID = { x: 0.4, z: 1.3 }, turned = new T.Quaternion(), whole = new T.Matrix4(), ONE = V(1, 1, 1), e = new T.Euler();
  /** Laid on the little plank, leaning with it: `own` is how far they turn. */
  const onPlank = (at, lean, own, up = 0) => { turned.setFromEuler(e.set(0, -own * PI / 180, lean * PI / 180, 'ZYX')); return whole.compose(V(at.x, at.y + up, at.z), turned, ONE); };
  function barnid(t, s, long) {
    const near = ramp(t, 436.9, 438.6), hit = SINKS + 0.42;
    lens(film, t, { from: mix([1.5, 1.5, 7.0], [mix(0.62, 0.5, ramp(t, 438.6, 443)), 0.78, 4.35], near), to: mix([0.1, 2.35, 0.2], [0.4, 0.5, 1.3], near), fov: mix(41, 27, near), shake: 0.8 });
    light(0.2, mix(2, 0.6, near), 0.4, mix(7, 2.6, near));
    her({ x: -3.2, z: -2.9, yaw: 44, time: 0.8 + 0.4 * sin(t * 0.8), look: -24 + 3 * drift(t, 3), turn: 4, blink: blinks(t, 435.6) });
    // it wobbles, and nobody can tell; then the child sinks
    const { tiny, newborn, hatchling } = props; tiny.place(MID.x, 0, MID.z); film.later(() => tiny.tilt(0));
    const tilt = keys(t, [[438.2, 0], [SINKS, 0], [hit, 1, E.in], [hit + 0.1, 0.86, E.out], [hit + 0.2, 1, E.in], [hit + 0.27, 0.95, E.out], [hit + 0.34, 1, E.in]]) + 0.2 * sin((t - SINKS) * 3.1) * (1 - ramp(t, SINKS, SINKS + 0.12)) * ramp(t, 434, 435), lean = tiny.tilt(tilt);
    const left = tiny.end(-1), right = tiny.end(1), giggle = hump(t, 440.7, 441.1, 442.7, 443.1), down = ramp(t, hit, hit + 0.3);
    newborn.hold(onPlank(left, lean, 48 + 26 * giggle)); newborn.look(-16 + 30 * hump(t, 436.2, 436.8, 438.2, 438.8), 3 + 10 * down + 3 * sin(t * 13) * giggle, 4 * sin(t * 6.5) * giggle);
    const flung = leap(t, hit - 0.03, { high: 0.13, long: 0.34 }), skips = leap(t, 441.35, { high: 0.05, long: 0.24 }) + leap(t, 441.7, { high: 0.05, long: 0.24 });
    hatchling.hold(onPlank(V(right.x - 0.02, right.y, right.z), lean * 0.55, 132 - 14 * giggle, flung + skips)); hatchling.look(-14 + 34 * giggle, -4 - 22 * down * (1 - giggle) + 10 * hump(t, hit - 0.05, hit + 0.1, hit + 0.4, hit + 0.6), 10 * hump(t, 437.6, 438, 439.2, 439.5)); hatchling.tail(16 * sin(t * 4.1) * (0.4 + giggle), 8 * flung / 0.13);
    const eye = at3(camera.position), lap = both({ at: [0.2, 0.47, 0.13], k: 1, elbow: [-0.2, 0.1, 1] });
    [[EGILL, -0.55, 0.05, 76], [12, 1.5, 0.0, 104], [9, 0.45, -0.45, 90]].forEach(([i, x, z, yaw], n) => kid(i, t, { x, z, yaw, sway: 0.4, look: -8, at: [[[MID.x + (t < SINKS ? 0.5 * sin(t * 0.9) : -0.5), 0.5, MID.z], 1 - 0.6 * giggle], [eye, 0.6 * giggle]], tilt: 4 * (n - 1), touch: lap }));
    friends.face(0.25 * hump(t, SINKS, SINKS + 0.2, SINKS + 0.9, SINKS + 1.3), 0.8 * down, 0.9);
    return { sharp: camera.position.distanceTo(V(MID.x, mix(2, 0.4, near), MID.z)), aperture: mix(0.004, 0.012, near), track: { meters: away([MID.x, 0.4, MID.z]) } };
  }

  // ---- 60: she eats and grows ----------------------------------------------------------------------------------------------------------------------------------------------------
  const BITES = M.bitar, GROWS = M.staekkar, FERNS = [[1.3, 0.9, 0.42, 1], [-1.6, 1.3, 0.5, 2.4], [1.75, 0.8, 0.4, 4], [-3.4, 0.9, 0.6, 0.4], [1.45, -1.5, 0.55, 5.2], [-0.75, -2.0, 0.6, 3], [2.0, -0.4, 0.36, 2], [-2.6, 1.9, 0.46, 5], [0.3, -1.75, 0.45, 0.2]];
  /** Something to eat, thrown to her in an arc from the right: at her mouth at the moment `at`, and gone when she has swallowed. */
  const thrown = (t, at, mouth, size, far) => { const k = (t - at + 0.75) / 0.75; if (k < 0 || t > at + 0.42) return; const c = max(0, 1 - k); props.ham.place(mouth.x + far * c, mouth.y + far * (1.1 * c - 1.25 * c * c), mouth.z + 0.9 * far * c, { yaw: 30 + 200 * c, pitch: -300 * c, size: size * (1 - ramp(t, at + 0.14, at + 0.42)) }); };
  function vex(t) {
    evening(film, { fill: 0.95, sun: 1.3 }); ferns(film, FERNS, topAt);
    const pop = (n, long = 0.42) => [GROWS[n] - 0.06, GROWS[n] - 0.06 + long], size = keys(t, [[pop(0)[0], 0.7], [pop(0)[1], 1.95, E.back], [pop(1)[0], 1.95], [pop(1)[1], 4.5, E.back], [pop(2)[0], 4.5], [pop(2)[1], 8.4, E.back], [pop(3)[0], 8.4], [pop(3)[1], 12, E.back]]);
    const back = keys(t, [[pop(0)[0], 2.05], [pop(0)[1] + 0.2, 3.9], [pop(1)[0], 4.0], [pop(1)[1] + 0.2, 6.3], [pop(2)[0], 6.3], [pop(2)[1] + 0.3, 8.7]]), high = keys(t, [[pop(0)[0], 0.27], [pop(0)[1] + 0.2, 0.62], [pop(1)[0], 0.62], [pop(1)[1] + 0.2, 1.15], [pop(2)[0], 1.15], [pop(2)[1] + 0.3, 1.75]]), ground = topAt(0, 0);
    lens(film, t, { from: [0.35 + 0.02 * back, ground + 0.72 * high + 0.1, back], to: [mix(0.12, -0.5, ramp(back, 3, 8.7)), ground + high, 0], fov: 36, shake: 0.2 + 0.06 * back });
    light(-0.2, ground + high, 0, 1.6 + 0.85 * back);
    const chew = (at, k = 1) => 0.22 * k * hump(t, at + 0.06, at + 0.12, at + 0.55, at + 0.7) * (0.5 + 0.5 * sin((t - at) * 30)), yaw = 26, c = cos(yaw * PI / 180), sn = sin(yaw * PI / 180);
    if (t < pop(1)[0] + 0.07) {
      const big = size / 0.7, x = 0.12 - 0.3 * size * c, z = -0.3 * size * sn, y = topAt(x, z), at = t < 445.4 ? BITES[0] : BITES[1], open = hump(t, at - 0.6, at - 0.2, at - 0.04, at + 0.06), nod = 9 * hump(t, at + 0.06, at + 0.14, at + 0.5, at + 0.7) * sin((t - at) * 26), hop = leap(t, at - 0.16, { high: 0.12 * size, long: 0.3 });
      props.hatchling.place(x, y + hop, z, { yaw, size: big, pitch: 9 * open }); props.hatchling.look(26 - 12 * open, 16 * open + nod + 8 * hump(t, GROWS[0], GROWS[0] + 0.4, 445.7, 446), 6 * drift(t * 2, 3)); props.hatchling.tail(14 * sin(t * 5)); 
      thrown(t, at, V(x + 0.62 * size * c * 0.78, y + hop + 0.36 * size, z + 0.62 * size * sn * 0.78), at === BITES[0] ? 0.75 : 2.1, 1.6 * size);
    } else {
      const scale = size / 12, x = 0.3 - 3.4 * scale * c, z = -3.4 * scale * sn, y = topAt(x, z), at = BITES[2], open = hump(t, at - 0.6, at - 0.2, at - 0.05, at + 0.05), peeks = ramp(t, 453.25, 453.9), wait = hump(t, GROWS[3] + 0.1, GROWS[3] + 0.4, 453.2, 453.6);
      const root = her({ x, z, y, yaw, scale, time: 0.6 + t * mix(1.5, 0.6, ramp(size, 4, 12)), look: 10 * open - 16 * peeks - 8 * wait, turn: 24 - 10 * open + 8 * peeks, tilt: 14 * peeks, jaw: 0.62 * open + chew(at) + 0.12 * peeks, blink: blinks(t, 447.95, 449.6, 451.3) });
      if (peeks) { bend(root, 'Chest', 0, 0, -13 * peeks); bend(root, 'Neck', 0, 0, -30 * peeks); bend(root, 'Head', 0, 0, 14 * peeks); root.updateMatrixWorld(true); }
      if (t < 449.5) thrown(t, at, rex.mouth(), 5.2, 4.2);
    }
    GROWS.forEach((at, n) => { const k = [0.16, 0.38, 0.7, 1][n]; my.dust(t, at - 0.05, { x: -0.3 - 2.2 * k, z: -1.2 * k, far: 3.2 * k, long: 0.9, n: 18, size: 1.2 * k, alpha: 0.32, tone: '#d8bd8c' }); });
    return { sharp: back, aperture: 0.002 + 0.0004 * back, track: { old: 1 } };
  }

  // ---- 61: her bite, and an elephant who sits down on his lunch --------------------------------------------------------------------------------------------------------------
  const CRUNCH = M.bitur, SITS = M.fillSest;
  function bit(t, s, long) {
    evening(film, { fill: 0.95, sun: 1.3 });
    const k = s / long, x = -2.6, z = -1.6, y = topAt(x, z), yaw = 40, c = cos(yaw * PI / 180), sn = sin(yaw * PI / 180), face = [x + 4.2 * c, y + 4.15, z + 4.2 * sn], shaken = jolt(t, CRUNCH, 0.09);
    lens(film, t, { from: [face[0] + mix(2.0, 1.7, k), face[1] - 0.55 + shaken, face[2] + mix(5.9, 4.9, k)], to: [face[0] - 0.1, face[1] - 0.1 + 0.6 * shaken, face[2]], fov: 36, shake: 0.7 });
    light(face[0] - 0.4, face[1], face[2], 3.6);
    const strain = ramp(t, 456.6, CRUNCH - 0.05), shut = ramp(t, CRUNCH - 0.03, CRUNCH + 0.03), chews = hump(t, 458.35, 458.45, 459, 459.1), root = her({ x, z, y, yaw, time: 0.7 + 0.3 * sin(t * 0.8), turn: 12 + 1.2 * strain * (1 - shut) * sin(t * 61), look: -3 - 5 * strain + 9 * shut * hump(t, CRUNCH, CRUNCH + 0.08, CRUNCH + 0.3, CRUNCH + 0.6), tilt: 3 * drift(t, 4), jaw: mix(0.46 - 0.06 * strain, 0, shut) + 0.16 * chews * (0.5 + 0.5 * sin(t * 25)), blink: 0.55 * strain * (1 - ramp(t, CRUNCH + 0.25, CRUNCH + 0.45)) + blinks(t, 455.5) });
    // the bone lies across her mouth: at the crunch it is two, and splinters
    const head = root.getObjectByName('Head'), q = head.getWorldQuaternion(new T.Quaternion()).multiply(headRest.clone().invert()), hold = rex.teeth(), age = max(0, t - CRUNCH), bone = props.thighbone; bone.whole();
    bone.group.visible = true; bone.group.matrixAutoUpdate = true; bone.group.position.copy(hold); bone.group.quaternion.copy(q); bone.group.scale.setScalar(1.35); film.later(() => { bone.group.quaternion.identity(); bone.group.scale.setScalar(1); });
    bone.halves.forEach((h, i) => { const s = i ? 1 : -1; h.position.set(0.7 * age, 1.6 * age - 3.6 * age * age, s * (0.03 * shut + 1.5 * age)); h.rotation.set(s * 3.8 * age, 0, 0); }); bone.group.updateMatrixWorld(true);
    if (age > 0 && age < 1.2) for (let i = 0; i < 70; i++) { const a = chance(i) * 2 * PI, v = 1 + 2.6 * chance(i + 7), up = 1.5 + 3 * chance(i + 13); wind.leaf(hold.x + v * cos(a) * age, hold.y + up * age - 4.9 * age * age, hold.z + 0.2 + v * sin(a) * age * 0.8 + 0.6 * age, 0.09 + 0.1 * chance(i + 3), [t * 9 + i, t * 7 + i, i], i % 3 ? '#f4e8cd' : '#dcc79c'); }
    return { sharp: camera.position.distanceTo(V(...face)) - 0.3, aperture: 0.012, track: { old: 1 } };
  }
  /** The elephant on his way: hops on his behind from the right, and the last one lands on the lunch. */
  const HOPS = [[458.5, 8.4, 0], [459.12, 5.9, 0.75], [459.68, 3.7, 0.7], [SITS, 0, 1.5]];
  function fill(t, s, long) {
    const k = s / long, shaken = jolt(t, SITS, 0.1) + jolt(t, HOPS[1][0], 0.03) + jolt(t, HOPS[2][0], 0.04);
    lens(film, t, { from: [mix(0.9, 0.6, k), 1.25 + shaken, mix(9.4, 8.6, k)], to: [mix(0.5, 0.1, k), 1.62 + 0.6 * shaken, 0.6], fov: 36, shake: 0.8 });
    light(0.3, 1.4, 0.4, 6.4);
    const n = max(1, HOPS.findIndex(([at]) => t < at)), over = t >= SITS, [t0, x0] = HOPS[n - 1], [t1, x1, high] = HOPS[over ? 3 : n], f = over ? 1 : clamp((t - t0) / (t1 - t0)), sank = ramp(t, SITS - 0.02, SITS + 0.09, E.out), top = 0.86, spring = over ? exp(-(t - SITS) * 5) * cos((t - SITS) * 17) : 0;
    const lands = HOPS.slice(1, 3).reduce((sum, [at]) => sum + hump(t, at - 0.02, at + 0.04, at + 0.05, at + 0.22), 0), x = over ? 0 : mix(x0, x1, f), y = over ? mix(top, 0.19, sank) + 0.07 * max(0, -spring) : 4 * high * f * (1 - f) + top * (n === 3 ? f * f : 0);
    props.sandwich.place(0, 0, 0.6, { yaw: 24 }); props.sandwich.squash(sank * (1 - 0.06 * max(0, -spring))); film.later(() => props.sandwich.squash(0));
    props.elephant.place(x, y, 0.6, { yaw: -22 * (1 - ramp(t, SITS - 0.5, SITS)) - 4, roll: over ? 0 : 6 * sin(f * PI), pitch: over ? 2 * spring : -7 * sin(f * 2 * PI) }); props.elephant.sit(over ? 0.55 * max(0, spring) : lands - 0.35 * hump(f, 0.1, 0.4, 0.7, 0.95)); film.later(() => props.elephant.sit(0));
    const age = t - SITS; if (age > 0) for (let i = 0; i < 90; i++) { const a = i * 2.4 + chance(i), v = 1.6 + 3.4 * chance(i + 7), up = 1.2 + 4.2 * chance(i + 13), fall = min(age, (up + Math.sqrt(up * up + 2 * 9.8 * 0.4)) / 9.8), r = 1.0 + v * fall; wind.leaf(r * cos(a), max(0.03, 0.4 + up * fall - 4.9 * fall * fall), 0.6 + r * sin(a) * 0.8, 0.1 + 0.1 * chance(i + 3), fall < age ? [1.5, 0, i] : [t * 8 + i, t * 6 + i, i], ['#7fb23a', '#93c247', '#d8382c', '#ffc93c', '#7fb23a', '#ef8f8a'][i % 6]); }
    my.dust(t, SITS, { x: 0, z: 0.6, far: 2.6, long: 1.1, n: 20, size: 1, alpha: 0.35, tone: '#efe3c6' }); for (const [at, hx] of HOPS.slice(1, 3)) my.dust(t, at, { x: hx, z: 0.6, far: 1.3, long: 0.7, n: 12, size: 0.6, alpha: 0.3 });
    // it was to be her lunch
    her({ x: -7.2, z: -3.4, yaw: 34, time: 0.8 + 0.3 * sin(t * 0.8), turn: 6, look: -20 + 6 * ramp(t, SITS + 0.5, SITS + 1), jaw: 0.5 * hump(t, SITS + 0.05, SITS + 0.25, SITS + 1.3, SITS + 1.8), tilt: 8 * ramp(t, SITS + 0.9, SITS + 1.4), blink: blinks(t, SITS + 1.25) });
    const him = [x, 1.4 + y, 0.6];
    [[EGILL, -2.75, 1.7, 10], [5, -3.65, 1.1, 10], [12, 2.9, -1.7, 150], [9, 3.8, -1.2, 160], [7, 1.9, -2.3, 120]].forEach(([i, ax, z, yaw], m) => kid(i, t, { x: ax, z, yaw: ax < 0 ? 40 : 110, y: HOPS.slice(1).reduce((sum, [at], j) => sum + leap(t, at + 0.02, { high: [0.05, 0.07, 0.24][j], long: [0.2, 0.2, 0.36][j] }), 0), at: him, tilt: 4 * (m % 2 ? 1 : -1), touch: i === 5 || i === 7 ? both({ at: [0.17, 0.98, 0.06], k: ramp(t, SITS + 0.05, SITS + 0.35), elbow: [0.1, -0.7, 0.8] }) : null, hands: i === 5 || i === 7 ? null : both({ up: 0.8 * hump(t, SITS - 0.02, SITS + 0.15, SITS + 0.8, SITS + 1.3) }) }));
    const hair = headOf(EGILL), fell = ramp(t, SITS + 0.1, SITS + 1.0, E.line); if (age > 0.1) wind.leaf(hair.x + 0.6 * (1 - fell) * sin(fell * 9), hair.y + 0.2 + 1.7 * (1 - fell) ** 1.5, hair.z + 0.04, 0.3, [1.35 + 0.8 * (1 - fell) * sin(fell * 11), 0.4, 0.3], '#7fb23a');
    friends.face(0.6 * hump(t, SITS, SITS + 0.15, SITS + 0.8, SITS + 1.2), 1, 0.5);
    return { sharp: 8.4, aperture: 0.004, track: { meters: away([0, 1.2, 0.6]) } };
  }

  // ---- 62 and 63: a nice smile, please ------------------------------------------------------------------------------------------------------------------------------------------
  const GRIN = M.brosir, RUN = M.hlaupa, FRONT = [[EGILL, 1.0, 3.7], [5, 0.0, 3.85], [9, 2.0, 3.6], [12, -1.0, 3.6], [3, 3.0, 3.2], [7, -2.0, 3.2], [14, 3.95, 2.7], [1, -2.95, 2.75]];
  function bros(t, s, long) {
    const near = ramp(t, GRIN - 0.3, GRIN + 0.5), close = ramp(t, 467.9, 469.3) * (1 - ramp(t, 470.1, 471.2)), less = ramp(t, 469.35, 469.95), cam = (a, b, c) => mix(mix(a, b, near), c, close);
    lens(film, t, { from: [cam(1.25, 1.5, 1.8), cam(2.1, 2.2, 2.85), cam(13.6, 12.1, 9.6)], to: [cam(0.95, 1.2, 1.6), cam(2.45, 2.5, 3.3), 0], fov: 32, shake: 0.8 });
    light(0.6, 2.2, 0.6, 9);
    const eye = at3(camera.position), wide = ramp(t, GRIN - 0.08, GRIN + 0.14, E.back), glances = 11 * sin((t - 467.7) * 3.4) * hump(t, 467.7, 468.0, 469.0, 469.3);
    const smile = keys(t, [[469.3, 0.62], [469.75, 0.03], [470.15, 0.03], [470.45, 0.3, E.back], [470.95, 0.3], [471.2, 0.1], [471.5, 0.16]]), root = her({ x: -0.9 + 0.35 * wide * (1 - less), z: 0.1, yaw: 36, time: 0.9 + 0.35 * sin(t * 0.7), turn: 22 + 6 * near + glances, look: 6 * hump(t, 463.4, 464, GRIN - 0.4, GRIN - 0.1) - 9 * wide * (1 - less) - 5 * less, tilt: 9 * hump(t, 468.2, 468.5, 469.0, 469.3) - 9 * hump(t, 470.2, 470.5, 470.9, 471.1) + 7 * ramp(t, 471.05, 471.4), jaw: t < 469.3 ? 0.62 * wide : smile, blink: blinks(t, 463.3, 465.2, 468.05, 468.3, 470.05, 471.55) });
    void root;
    // the bird was on her nose
    const nose = rex.snout(), flies = ramp(t, GRIN + 0.2, GRIN + 1.6, E.in); if (flies <= 0) my.bird.on(t, nose, { yaw: 70, size: 3 }); else if (flies < 1) props.bird.set(nose.x + 7 * flies, nose.y + 0.4 + 2.6 * flies, nose.z + 1.4 * flies, 10, { size: 3, tail: 22 * sin(t * 62), tilt: 14 });
    FRONT.forEach(([i, x, z], n) => {
      const sees = ramp(t, GRIN + 0.25 + 0.03 * n, GRIN + 0.5 + 0.03 * n), off = RUN + 0.05 * chance(i + 4) + 0.02 * n, out = x >= 1 ? 1 : -1, hop = leap(t, GRIN + 0.35 + 0.04 * n, { high: 0.16, long: 0.3 }), at = [[eye, 1 - sees], [at3(point('gramedla', 'head')), sees]];
      if (i === EGILL) { const sigh = hump(t, 467.4, 467.8, 468.8, 469.2); kid(i, t, { x, z, yaw: mix(90, 62, 0.5 * sees), y: hop, at: [[eye, 1 - sees + 0.8 * ramp(t, 470.6, 471.0)], [at3(point('gramedla', 'head')), sees]], tilt: -6 * sigh, touch: both({ at: [0.02, 0.51, 0.185], elbow: [-0.5, 0.15, 1], k: ramp(t, 467.2, 467.6) * (1 - ramp(t, 470.8, 471.2)) }) }); return; }
      const back = 470.55 + 0.11 * n; // and they come back when she tries again
      if (t < back) go(i, t, [[off, x, z], [off + 0.35, x + out * 0.8, z + 0.3], [off + 1.7, x + out * 7.5, z + 0.5 + 0.2 * (n % 3)]], { faces: out > 0 ? 0 : 180, begin: 90 - 40 * sees * (out > 0 ? 1 : -1), running: true, y: hop, at: t < off + 0.2 ? at : null, hands: both({ up: 0.95 * ramp(t, off, off + 0.2) }) });
      else go(i, t, [[back, x + out * 4.6, z + 0.2], [back + 1.25, x + out * 1.1, z]], { faces: 90, begin: out > 0 ? 180 : 0, at: at3(point('gramedla', 'head')) });
    });
    friends.face(0.5 * hump(t, GRIN + 0.3, GRIN + 0.5, 467.2, 467.5), 0.9, 0.4 + 0.4 * less);
    void s; void long;
    return { sharp: cam(13, 11.4, 9), aperture: 0.005, track: { meters: away([0.8, 2, 0]), focus: project(at3(point('gramedla', 'rightEye'))) } };
  }

  // ---- 64: her photograph ---------------------------------------------------------------------------------------------------------------------
  const CLICK = say.click.gramedla, CLASS = [[EGILL, 1.35, 3.6], [5, 0.45, 3.75], [9, 2.35, 3.3], [12, -0.45, 3.5], [3, 3.3, 2.9], [7, -1.4, 3.15], [14, 4.25, 2.4], [1, -2.35, 2.75], [6, 5.2, 1.9]];
  function smellurG(t, s, long) {
    const k = s / long, on = w('metGramedla', 2), snap = ramp(t, on - 0.05, on + 0.35), grin = ramp(t, CLICK - 0.16, CLICK - 0.02);
    lens(film, t, { from: [mix(1.0, 1.2, k), mix(2.3, 2.5, k), mix(16.4, 17.6, k)], to: [0.95, 2.5, 0], fov: 29, shake: 0.8 * (1 - 0.7 * snap) });
    light(0.4, 2, 0, 10.5);
    const eye = at3(camera.position);
    her({ x: -0.3, z: 0.2, yaw: 30, time: 1.0 + 0.3 * sin((t - CLICK) * 0.8), turn: mix(14, 26, snap), look: 2 - 4 * snap, jaw: 0.14 * snap + 0.42 * grin, blink: blinks(t, CLICK - 2.1) });
    my.bird.on(t, rex.bus(0.9, -4.9), { yaw: 70, size: 3.7 });
    she.stand(0, { x: -4.0, z: -4.9, y: 3.26, yaw: 58, idle: t, turn: 10, look: -6 });
    friends.pose('mosi', { x: 14.6, z: -16.4, yaw: 124, clip: 'idle', time: 0.6 + 0.3 * sin(t * 0.8), look: 2 });
    CLASS.forEach(([i, x, z], n) => { const c = on + 0.04 * n; kid(i, t, { x, z, yaw: 90 - x * 3, at: eye, tilt: 5 * snap * (n % 2 ? 1 : -1), ...my.strike(n + 2, ramp(t, c - 0.05, c + 0.28)) }); });
    friends.face(0.12 * snap, 0.4, 1);
    return { sharp: 16.4, aperture: 0.004, glare: hump(t, CLICK - 0.02, CLICK + 0.02, CLICK + 0.05, CLICK + 0.4), track: { meters: away([0, 1.4, 0]), focus: project(at3(point('gramedla', 'rightEye'))), lock: snap } };
  }

  return { pollur, oskur, kyrr, tiu, straeto, barnid, vex, bit, fill, bros, smellurG };
}

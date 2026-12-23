// Part 6 of the script, Grameðla (lines 55-64): rings run over the puddle, a roar, she has to stand still, ten children and a bus are as
// long as she is, a newborn child weighed more than she did newly hatched, she ate and grew, her bite, an elephant on a sandwich, a smile
// with all her teeth, and her photograph. Shots as in hluti1.js.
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
  const snout = my.pin('gramedla', 'Head', [4.35, 4.42, -0.02]).learn(), mouth = my.pin('gramedla', 'Head', [4.2, 3.72, -0.02]).learn();
  return { bus, snout: () => snout.now(), mouth: () => mouth.now() };
}
export const blinks = (t, ...list) => list.reduce((sum, b) => sum + hump(t, b, b + 0.07, b + 0.13, b + 0.25), 0);

export function gramedla(film, say, us = company(film, say)) {
  const { stage, friends, pupils, props, light, project, wind } = film;
  const { kid, go, lie, both, away, faceOf, leap, H, ALL, ROW, setBench } = us, { camera } = stage;
  const she = flyer(film), my = crew(film, us), rex = tyrant(film, my), w = say.word, M = say.moments, at3 = v => v.toArray(), point = (name, key) => friends.point(name, key).clone();
  const her = o => friends.pose('gramedla', { clip: 'idle', ...o });

  /** A thump: the camera and what lies loose tremble for a moment after `at`. */
  const jolt = (t, at, size) => (t > at ? size * exp(-(t - at) * 7) * sin((t - at) * 44) : 0);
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

  return { pollur, oskur, kyrr, tiu, straeto, smellurG };
}

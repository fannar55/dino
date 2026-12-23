// Part 7 of the script, Uggeðla (lines 65-73): a sail goes by behind the fence, she says hello, almost twelve children and longer than the
// bus, a sail taller than Egill, Grameðla is jealous, the river in the old world, one foot in the puddle and everybody is wet, and her
// photograph. Shots as in hluti1.js.
import { V, E, bend, chance, clamp, cross, drift, hump, keys, lens, mix, ramp, way } from './leikur.js';
import { topAt } from '../gamli.js';
import { EGILL, company } from './hluti1.js';
import { flyer } from './flugedla.js';
import { LONG_LENS, REACH, STEP, crew, evening } from './vinir.js';
import { blinks, jolt, tyrant } from './gramedla.js';

const { sin, cos, PI, max, min, abs, exp } = Math;

/** Wet through: `k` 0 to 1 makes the clothes and the hair of these children dark and glossy, and lays their hair flat. */
export function soak(film, who, k) {
  for (const i of who) if (i === EGILL) film.friends.soak(k); else { film.pupils.wet(i, k); if (!film.pupils.capped.includes(i)) film.pupils.press(i, 0.8 * k); }
}

export function uggedla(film, say, us = company(film, say)) {
  const { stage, friends, pupils, props, light, project, wind, PUDDLE: _ } = film;
  const { kid, go, lie, both, away, faceOf, headOf, leap, H, ALL, ROW, setBench } = us, { camera } = stage;
  const she = flyer(film), my = crew(film, us), rex = tyrant(film, my), w = say.word, M = say.moments, at3 = v => v.toArray(), point = (name, key) => friends.point(name, key).clone();
  const her = o => friends.pose('uggedla', { clip: 'idle', ...o }), sail = my.pin('uggedla', 'Spine', [0.17, 7.05, 0]).learn(), back = my.pin('uggedla', 'Spine', [1.02, 4.74, 0.56]).learn(), base = my.pin('uggedla', 'Spine', [0.2, 4.68, 0.4]).learn();
  const PX = 9.6, PZ = 7.6; // the puddle's middle

  /** Drops that fall off somebody who is wet: from the hands, the hair and the hem. */
  const drips = (t, x, z, seed, k = 1) => { for (let n = 0; n < 7; n++) { const c = chance(seed * 5.3 + n), beat = (t * (1.1 + 0.6 * c) + c * 7) % 1, high = [0.95, 0.5, 0.52, 0.3, 0.9, 0.62, 0.4][n], a = c * 40; if (beat < 0.75 * k) { const f = beat * 0.62, y = high - 4.9 * f * f; if (y > 0) props.water.put(x + 0.17 * cos(a), y, z + 0.17 * sin(a), 0.012, 0, -9.8 * f - 0.1, 0); } } };

  // ---- 65: a sail goes by -----------------------------------------------------------------------------------------------------------------------------------------------
  /** Behind the fence the land falls to the bay: whoever walks there is hidden up to the back. */
  const LOW = -38, AWAY = [[EGILL, 7.1, -21.6], [5, 8.25, -21.9], [12, 5.85, -21.8], [7, 9.5, -21.5], [0, 4.55, -21.5]];
  function segl(t, s, long) {
    const k = s / long, nei = w('batur', 0), boat = w('batur', 3);
    lens(film, t, { from: [7.4, 1.5, mix(-12.4, -13.0, k)], to: [mix(7.6, 6.9, k), 1.72, -24], fov: mix(33, 29, k), shake: 0.7 });
    light(7.2, 0.8, -21, 6.5);
    const x = keys(t, [[484.6, 19.5, E.line], [495.4, 7.2, E.line]]), y = film.heightAt(x, LOW), root = her({ x, z: LOW, y, yaw: 180, clip: 'walk', time: (19.5 - x) / STEP.uggedla[1] * STEP.uggedla[0], look: -14 });
    bend(root, 'Neck', 0, 0, -44); bend(root, 'Head', 0, 0, 30); root.updateMatrixWorld(true);
    my.bird.on(t, sail.now(), { yaw: 150, size: 3.6 });
    // they were on their way across, and stop
    const at = [x + 0.2, 2.2, LOW], eye = at3(camera.position);
    AWAY.forEach(([i, ax, az], n) => {
      const here = [487.6, 488.9, 488.7, 489.6, 489.9][n], turns = i === 5 ? hump(t, 488.45, 488.8, 489.9, 490.3) : 0, points = i === 5 || i === 12 ? ramp(t, boat - 0.1 + 0.4 * n, boat + 0.25 + 0.4 * n) : 0;
      go(i, t, [[here - 2.1, ax + (n % 2 ? 3.4 : -3.6), az + 5.2], [here, ax, az]], { faces: 270 + 110 * turns, begin: 268, running: i !== EGILL, at: [[at, 1 - turns], [eye, turns]], y: leap(t, nei + 0.05 + 0.1 * n, { high: i === 5 ? 0.14 : 0, long: 0.3 }), hands: points || turns ? { right: { up: 0.72 * points }, left: { up: 0.9 * turns, open: 1 } } : null });
    });
    return { sharp: 9, aperture: 0.002, track: { meters: away([x, 2, LOW]) } };
  }

  // ---- 66: it was no boat -------------------------------------------------------------------------------------------------------------------------------------------------
  const UP = M.uppUr;
  function batur(t, s, long) {
    const k = s / long, up = ramp(t, UP - 0.12, UP + 0.36, E.back), hello = w('hallo', 4), ha = hump(t, w('hallo', 1) - 0.05, w('hallo', 1) + 0.1, 497.4, 497.7);
    lens(film, t, { from: [mix(7.6, 7.3, k), 1.5, mix(-13.4, -14.2, k)], to: [6.6, 2.5, -26], fov: mix(31, 27.5, k), shake: 0.8 });
    light(6.6, 1.4, -23, 7);
    const talk = say.mouth('uggedla', t), nod = ha * sin((t - 496.5) * 17), root = her({ x: 9.6, z: -32.6, y: mix(-6.6, -2.55, up), yaw: 124, time: 0.5 + 0.7 * t, look: -12 * up + 5 * nod - 3 * talk + 10 * (1 - up), turn: -4 + 14 * ramp(t, hello - 0.25, hello + 0.2), tilt: 3 * nod + 6 * ramp(t, hello, hello + 0.4), jaw: 0.5 * talk + 0.12 * ha, blink: blinks(t, 495.9, 498.0) });
    void root;
    my.bird.on(t, sail.now(), { yaw: 100, size: 3.4 });
    const face = at3(point('uggedla', 'head'));
    AWAY.forEach(([i, ax, az], n) => {
      const c = UP + 0.02 + 0.05 * n, back = ramp(t, c, c + 0.5, E.out), hop = leap(t, c, { high: 0.3, long: 0.42 }), laugh = hump(t, 496.7 + 0.1 * n, 496.95 + 0.1 * n, 498.1, 498.5), wave = i === EGILL ? ramp(t, hello + 0.35, hello + 0.65) : 0;
      kid(i, t, { x: ax + 0.12 * (n - 2) * back, z: az + 0.75 * back, yaw: 270 + (i === EGILL ? 0 : (n - 2) * 9), y: hop + 0.03 * laugh * abs(sin(t * 11 + n)), at: face, look: 5, hands: i === EGILL && wave ? { right: { up: 0.95 * wave, open: 1 } } : both({ up: 0.85 * hump(t, c, c + 0.16, c + 0.6, c + 1.0) }), tilt: wave ? 6 * sin(t * 9) : 0 });
    });
    return { sharp: mix(12, 13.5, up), aperture: 0.003, track: { meters: away([6.6, 2.5, -28]), ...(up > 0.6 ? { focus: project(at3(point('uggedla', 'leftEye'))) } : {}) } };
  }

  // ---- 67: beside the bus, almost twelve -----------------------------------------------------------------------------------------------------------------------------------
  const HIGH = { from: [0, 62.5, 79.4], near: 40, to: [0, 1.75, -0.7] }, X0 = -7, NOSE = 7, KIDS = 3.4, TWELVE = [EGILL, 5, 12, 9, 7, 3, 0, 14, 13, 1, 2, 10], ROOM = { scale: 0.945, x: 0.42, z: 0.1 };
  function tolf(t) {
    const pops = M.tolf, comes = [pops[10] - 0.62, pops[11] - 0.62], over = ramp(t, pops[11] + 0.15, pops[11] + 0.45), longer = hump(t, 508.75, 509.1, 510.6, 511);
    lens(film, t, { ...HIGH, fov: mix(6.75, 6.55, ramp(t, 499.7, 508)), shake: 0.12 }); light(0, 2, -0.5, 14); props.goal.visible = false;
    const drawn = ramp(t, 502.3, 502.9); film.chalk.line(X0, -8.6, X0, 4.6, 0.13); if (drawn) film.chalk.line(NOSE, -8.6, NOSE, mix(-8.6, 4.6, drawn), 0.13);
    my.bird.on(t, rex.bus(-1.0 + 0.14, -5.7, { scale: 0.975 }), { yaw: 60, size: 3.4 });
    my.stroll('uggedla', t, [[497.4, -9.6, 0.6], [502.4, ROOM.x, ROOM.z]], { faces: 0, begin: 0, scale: ROOM.scale, idle: 0.3 + 0.4 * sin((t - 502.4) * 0.7), look: -4 * ramp(t, 502.4, 503) + 2 * drift(t, 3), turn: 8 * hump(t, 503, 503.5, 505.6, 506) + 16 * ramp(t, pops[11], pops[11] + 0.4), blink: blinks(t, 500.9, 503.9, 507.4) });
    TWELVE.slice(0, 10).forEach((i, n) => lie(i, t, 1, { x: X0 + n * H, z: KIDS, look: -4 + 7 * drift(t + n, n), touch: { right: { at: [0.42, 0.72, 0.14], k: hump(t, pops[n], pops[n] + 0.15, pops[n] + 0.35, pops[n] + 0.6) } } }));
    [10, 11].forEach((n, m) => { const i = TWELVE[n], x = X0 + n * H, c = comes[m]; if (t < c) go(i, t, [[c - (m ? 1.6 : 1.5), 9.3 + 0.7 * m, 1.6 + 1.5 * m], [c - 0.14, x + H, KIDS]], { faces: 0, begin: 180, running: true, at: [x, 0.2, KIDS] }); else lie(i, t, ramp(t, c, c + 0.72, E.line), { x, z: KIDS, look: -4 + 16 * (m ? hump(t, pops[11] + 0.3, pops[11] + 0.6, 508.6, 509) : 0) }); });
    for (const [n, [i, x, z, yaw]] of [[6, 8.6, -0.9, 170], [16, 9.0, 0.3, 178], [8, -8.0, -1.2, 15], [4, -8.3, 1.9, 0]].entries()) kid(i, t, { x, z, yaw, at: [x < 0 ? -7 : t < comes[0] ? 5 : 7.2, 0.3, KIDS], ...my.cheer(i, t, 508.6 + 0.06 * n, 509.9) });
    const y0 = KIDS + 0.02;
    return { sharp: 101, track: { meters: 14, numbers: pops.flatMap((at, n) => (t >= at - 0.03 ? [my.under(n, X0, KIDS, 0.05)] : [])), ends: [project([X0, 0, KIDS]), t > 502.6 ? project([NOSE, 0, KIDS]) : null], gaps: [...(over ? [[...project([NOSE, 0.42, y0]), ...project([X0 + 12 * H, 0.42, y0]), over * (1 - ramp(t, 508.3, 508.6)), 'langt']] : []), ...(longer ? [[...project([5, 1.9, -4.4]), ...project([NOSE, 1.9, -4.4]), longer, 'langt']] : [])] } };
  }

  // ---- 68: the sail is taller than Egill -----------------------------------------------------------------------------------------------------------------------------------
  function seglid(t, s, long) {
    const k = s / long, taller = w('seglid', 10), show = hump(t, 510.6, 511.0, 513.8, 514.1);
    lens(film, t, { from: [mix(1.9, 1.6, k), mix(6.1, 6.3, k), mix(11.6, 10.9, k)], to: [mix(1.0, 0.85, k), 5.62, 0], fov: 25, shake: 0.7 });
    light(0.8, 5, 0, 4.6);
    her({ x: 0, z: 0, yaw: 0, time: 0.25 * sin(t * 0.8), turn: 20 + 30 * hump(t, 511.6, 512.1, 513.6, 514), look: 6, blink: blinks(t, 511.4, 513.2) });
    const foot = back.now(), top = sail.now(), up = hump(t, 511.0, 511.4, 513.4, 513.7), rise = ramp(t, taller - 0.05, taller + 0.35);
    my.bird.on(t, top, { yaw: 50, size: 2 });
    kid(EGILL, t, { x: foot.x, y: foot.y, z: foot.z, yaw: 90, at: [[at3(camera.position), 1 - rise], [at3(top), rise]], look: 8 * rise, sway: 0.4, tilt: -5 * rise, touch: { right: { at: [0.06, 1.26, 0.1], k: up * (1 - rise), elbow: [0.35, 0.1, 1] } }, hands: { left: { up: 0.95 * rise } } });
    friends.face(0.2 * rise, 0.9 * rise, 0.9);
    const low = base.now(), a = project(at3(low)), b = project([low.x, top.y, low.z]), c = project([foot.x + 0.36, foot.y, foot.z]), d = project([foot.x + 0.36, foot.y + 1.17, foot.z]);
    return { sharp: 10.9, aperture: 0.005, track: { meters: away([1, 5, 0]), bars: show ? [[...a, ...b, show, 0], [...c, ...d, show, 0]] : [] } };
  }

  // ---- 69: Grameðla is jealous --------------------------------------------------------------------------------------------------------------------------------------------
  function urr(t, s, long) {
    const k = s / long, longer = w('thyngri', 5), heavy = w('thyngri', 11), STAMP = heavy + 0.55, growl = hump(t, 514.25, 514.6, 515.7, 516.1), proud = ramp(t, heavy - 0.05, heavy + 0.45), sulk = hump(t, 516.6, 517.2, 519.7, 520.2), lift = hump(t, STAMP - 0.42, STAMP - 0.14, STAMP - 0.12, STAMP, E.io), shaken = jolt(t, STAMP, 0.06) + 0.006 * growl * sin(t * 80);
    lens(film, t, { from: [mix(0.5, 0.2, k), 2.3 + shaken, mix(15.2, 14.2, k)], to: [0.1, 2.95 + 0.6 * shaken, 0], fov: 33, shake: 0.7 });
    light(0, 2.4, 0, 10);
    const g = friends.pose('gramedla', { x: -4.6, z: -1.6, yaw: 52, clip: 'idle', time: 0.8 + 0.25 * sin(t * 0.8), turn: 26 * growl - 30 * sulk + 14 * proud, look: -10 * growl - 14 * sulk + 9 * proud, tilt: 5 * growl - 5 * sulk, jaw: (0.13 + 0.03 * sin(t * 47)) * growl + 0.22 * proud, blink: 0.45 * growl + 0.35 * sulk + blinks(t, 520.3, 522.5) });
    if (lift) { bend(g, 'RightThigh', 0, 0, 30 * lift); bend(g, 'RightShin', 0, 0, -34 * lift); bend(g, 'RightFoot', 0, 0, 12 * lift); g.updateMatrixWorld(true); }
    const bounce = leap(t, STAMP + 0.02, { high: 0.3, long: 0.4 }); her({ x: 5.4, z: -2.2, yaw: 128, y: bounce, time: 0.5 * t, turn: -16 * hump(t, 516.9, 517.4, 519.2, 519.8) + 20 * proud, look: -5 + 10 * hump(t, STAMP, STAMP + 0.12, STAMP + 0.6, STAMP + 1), jaw: 0.12 + 0.4 * hump(t, STAMP, STAMP + 0.1, STAMP + 0.5, STAMP + 0.9), blink: blinks(t, 515.4, 518.6, STAMP + 1.1) });
    my.bird.on(t, sail.now(), { yaw: 120, size: 3, up: leap(t, STAMP + 0.02, { high: 0.3, long: 0.4 }) });
    my.dust(t, STAMP, { x: -4.0, z: 0.1, far: 3, long: 1.2, n: 22, size: 1.2, alpha: 0.42 });
    const hersG = at3(point('gramedla', 'head')), hersU = at3(point('uggedla', 'head'));
    [[EGILL, 0.15, 2.2], [5, -0.85, 1.7], [12, 1.1, 1.75], [9, 2.1, 1.3], [7, -1.8, 1.2]].forEach(([i, x, z], n) => { const step = ramp(t, 514.3, 514.7) * (1 - ramp(t, 516.2, 516.8)); kid(i, t, { x: x + 0.25 * step, z, yaw: 90 + (x < 0 ? 20 : -20) * 0 + (n % 2 ? 25 : -20), y: leap(t, STAMP + 0.02 + 0.01 * n, { high: 0.26, long: 0.38 }), at: [[hersG, 0.2 + growl + proud], [hersU, sulk]], look: 6, hands: both({ up: 0.7 * hump(t, STAMP, STAMP + 0.14, STAMP + 0.4, STAMP + 0.8) }) }); });
    friends.face(0.5 * hump(t, STAMP, STAMP + 0.1, STAMP + 0.6, STAMP + 0.9), 0.7, 0.5);
    return { sharp: 14.4, aperture: 0.004, track: { meters: away([0, 2, 0]), focus: project(at3(point('gramedla', 'rightEye'))) } };
  }

  // ---- 71: out into the river ---------------------------------------------------------------------------------------------------------------------------------------------
  const LAKE = 1.25;
  function ain(t, s, long) {
    evening(film, { fill: 0.8, sun: 1.25 });
    const k = s / long, x = mix(-5.6, -1.9, k), z = -0.6, deep = mix(-0.15, -0.55, k); props.lake.rise(LAKE, t);
    lens(film, t, { from: [mix(4.6, 3.6, k), LAKE + 1.0, mix(15.6, 14.4, k)], to: [mix(-0.8, 0.4, k), LAKE + 1.75, 0], fov: 32, shake: 0.8 });
    light(-0.5, 2.6, 0, 10);
    her({ x, z, y: deep, yaw: 20, clip: 'wade', time: s * 1.25, turn: 14, look: -4 + 4 * sin(t * 1.3), blink: blinks(t, 541.2, 543.3) });
    my.bird.on(t, sail.now(), { yaw: 80, size: 3 });
    // the water breaks white round her legs and runs out in rings behind her
    for (const [side, dz] of [['left', -0.95], ['right', 1.0]]) { const f = friends.point('uggedla', `${side}Foot`); for (let i = 0; i < 9; i++) { const age = (t * 0.9 + i / 9 + dz) % 1, a = i * 2.4; wind.puff(f.x - 0.4 - 1.6 * age + 0.3 * cos(a), LAKE + 0.03, f.z + (0.3 + 1.1 * age) * sin(a), 0.4 + 1.1 * age, 0.4 * (1 - age), { tone: '#ffffff', turn: a }); } }
    for (let n = -1; n < 5; n++) { const at = 539.4 + n * 1.05; props.water.burst(t, at, { x: x + 0.9, y: LAKE, z: z + (n % 2 ? 1.2 : -0.9), n: 46, fast: 2.2, up: 1.3, wide: 0.5, size: 0.03, lean: [0.5, 0], long: 0.2, seed: n * 17, floor: LAKE }); }
    return { sharp: 14.6, aperture: 0.003, track: { old: 1 } };
  }

  // ---- 72: may I stand in the puddle? -----------------------------------------------------------------------------------------------------------------------------------------
  const SPLASH = M.skvett, SHAKES = M.hristir, CUTS = SHAKES - 0.45;
  /** Who gets wet: beside and behind the puddle. */
  const WET = [[EGILL, 11.9, 9.0, 205], [5, 13.0, 8.4, 200], [12, 7.3, 9.3, -25], [9, 6.3, 8.7, -20], [3, 14.0, 7.5, 190], [7, 5.4, 7.8, -5]];
  function pollurinn(t, s, long) {
    const lift = ramp(t, SPLASH - 0.62, SPLASH - 0.16, E.io) * (1 - ramp(t, SPLASH - 0.12, SPLASH, E.in)), wet = ramp(t, SPLASH + 0.22, SPLASH + 0.6), talk = say.mouth('uggedla', t), shaken = jolt(t, SPLASH, 0.12), X = 9.35, Z = 4.6;
    const g = { x: X + 0.75 * ramp(t, SPLASH - 0.5, SPLASH, E.io), z: Z + 1.55 * ramp(t, SPLASH - 0.5, SPLASH, E.io), yaw: 62, time: 0.8 + 0.3 * sin(t * 0.8), look: -20 + 3 * talk - 6 * lift + 14 * ramp(t, SPLASH + 0.5, SPLASH + 0.9), turn: -14 + 26 * hump(t, 544.7, 545.1, 546.4, 546.8) + 20 * ramp(t, SPLASH + 0.5, SPLASH + 1), jaw: 0.45 * talk + 0.3 * ramp(t, SPLASH + 0.1, SPLASH + 0.3), blink: blinks(t, 546.5, SPLASH + 0.9) };
    const root = her(g), top = sail.now();
    if (t < CUTS) {
      lens(film, t, { from: [mix(10.6, 10.3, s / 5), 1.5 + shaken, mix(20.6, 19.8, s / 5)], to: [9.9, 2.75 + 0.6 * shaken, 7.0], fov: 36, shake: 0.8 });
      light(9.8, 2, 6.8, 9.5);
      if (lift) { bend(root, 'RightThigh', 0, 0, 34 * lift); bend(root, 'RightShin', 0, 0, -30 * lift); bend(root, 'RightFoot', 0, 0, 10 * lift); root.updateMatrixWorld(true); }
      my.bird.on(t, top, { yaw: 60, size: 3, up: leap(t, SPLASH + 0.03, { high: 0.35, long: 0.4 }) });
      film.rings([[9.7, 7.6, t - SPLASH, t > SPLASH ? 2 : 0], [9.5, 7.5, t - SPLASH - 0.25, t > SPLASH + 0.25 ? 1.8 : 0], [9.8, 7.7, t - SPLASH - 0.6, t > SPLASH + 0.6 ? 1.4 : 0]]);
      // a crown of water, then rain
      props.water.burst(t, SPLASH, { x: 9.65, z: 7.55, n: 1500, fast: 7.2, up: 1.12, wide: 1.5, size: 0.06, long: 0.1, seed: 3 }); props.water.burst(t, SPLASH + 0.04, { x: 9.65, z: 7.55, n: 800, fast: 5.0, up: 1.75, wide: 1.1, size: 0.045, long: 0.22, seed: 11 });
      const age = t - SPLASH; if (age > 0 && age < 1.5) for (let i = 0; i < 46; i++) { const a = i * 2.4, r = (1.2 + 3.6 * chance(i)) * E.out(min(1, age / 0.6)), up = 3.3 * chance(i + 9); wind.puff(9.65 + r * cos(a), max(0.2, 0.3 + up * E.out(min(1, age / 0.45)) - 2.6 * max(0, age - 0.4) ** 2), 7.55 + 0.75 * r * sin(a), 0.7 + 1.5 * min(1, age), 0.42 * (1 - age / 1.5) ** 1.3, { tone: '#eaf6fc', turn: a }); }
      WET.forEach(([i, x, z, yaw], n) => {
        const c = SPLASH + 0.08 + 0.02 * n, shy = hump(t, c, c + 0.16, SPLASH + 0.95, SPLASH + 1.35), looks = ramp(t, SPLASH + 1.1 + 0.05 * n, SPLASH + 1.5 + 0.05 * n), nod = i === EGILL ? hump(t, 546.0, 546.2, 546.6, 546.8) : 0;
        kid(i, t, { x: x + (x > 9.6 ? 0.18 : -0.18) * ramp(t, c, c + 0.3), z, yaw: mix(yaw, 90, looks), at: [[at3(point('uggedla', 'head')), 1 - looks], [at3(camera.position), looks]], look: -10 * shy - 9 * nod * sin(t * 15), tilt: 8 * looks * (n % 2 ? 1 : -1), y: leap(t, c, { high: 0.12, long: 0.28 }), touch: shy ? both({ at: [0.16, 0.95, 0.07], k: shy, elbow: [0.1, -0.6, 0.9] }) : null, hands: looks ? both({ up: 0.35 * looks }) : null });
        if (wet > 0.5) drips(t, x, z, n);
      });
      soak(film, WET.map(([i]) => i), wet);
      friends.face(0.5 * hump(t, SPLASH, SPLASH + 0.1, SPLASH + 0.8, SPLASH + 1.1), 0.9, 0.5);
      return { sharp: 12.6, aperture: 0.004, track: { meters: away([9.6, 1.4, 7.6]) } };
    }
    // and the smallest one of all, on top of her sail
    const shake = hump(t, SHAKES, SHAKES + 0.1, SHAKES + 0.85, SHAKES + 1.05), after = ramp(t, SHAKES + 1.05, SHAKES + 1.25);
    lens(film, t, { from: [top.x + 0.12, top.y + 0.2, top.z + 0.95], to: [top.x + 0.01, top.y + 0.075, top.z], fov: 19, near: 0.02, shake: 0.12 }); light(top.x, top.y, top.z, 0.6);
    props.bird.set(top.x, top.y + 0.014, top.z, 70 + 24 * shake * sin(t * 52), { size: 1.25, roll: 16 * shake * sin(t * 57 + 1), turn: 26 * shake * sin(t * 61) + 18 * after, crouch: 0.4 * (1 - after) + 0.2 * shake * sin(t * 50), tail: 14 * shake * sin(t * 66), look: -8 + 14 * after });
    for (let i = 0; i < 110; i++) { const born = SHAKES + 0.04 + 0.85 * chance(i + 2), a = t - born; if (a < 0 || a > 0.5) continue; const d = chance(i) * 2 * PI, v = 0.55 + 0.75 * chance(i + 5), up = 0.3 + 0.9 * chance(i + 8); props.water.put(top.x + 0.03 * cos(d) + v * cos(d) * a, top.y + 0.08 + up * a - 4.9 * a * a, top.z + 0.03 * sin(d) + v * sin(d) * a, 0.002 + 0.002 * chance(i + 4), v * cos(d), up - 9.8 * a, v * sin(d)); }
    return { sharp: 0.95, aperture: 0.004, track: { meters: 1, focus: project([top.x, top.y + 0.08, top.z]) } };
  }

  // ---- 73: her photograph ----------------------------------------------------------------------------------------------------------------------
  const CLICK = say.click.uggedla, CLASS = [[EGILL, 1.75, 9.0], [9, 2.6, 8.8], [3, 3.45, 8.45], [14, 4.3, 7.95], [5, -1.1, 9.0], [12, -1.95, 8.8], [7, -2.8, 8.45], [1, -3.65, 7.95]].map(([i, x, z]) => [i, x + PX - 0.6, z + PZ - 0.6]);
  function smellurU(t, s, long) {
    const k = s / long, on = w('metUggedla', 2), snap = ramp(t, on - 0.05, on + 0.35), X = PX - 0.6, Z = PZ - 0.5;
    lens(film, t, { from: [X + mix(0.7, 0.9, k), mix(3.5, 3.6, k), Z + mix(18.4, 19.2, k)], to: [X + 0.5, 2.2, Z], fov: 33.5, shake: 0.8 * (1 - 0.7 * snap) });
    light(X + 0.4, 2.6, Z, 11.5);
    const eye = at3(camera.position), step = 0.16 * sin(t * 1.4);
    her({ x: X, z: Z, yaw: 28, time: 0.8 + 0.3 * sin((t - CLICK) * 0.8), turn: mix(12, 24, snap), look: 2 * snap, jaw: 0.3 * snap, blink: blinks(t, CLICK - 2.0) });
    film.rings([[X + 0.2, Z + 1.2, 0.6 + (t % 1.7), 0.5], [X - 0.3, Z - 0.9, 0.3 + ((t + 0.8) % 1.9), 0.45]]);
    my.bird.on(t, sail.now(), { yaw: 60, size: 3 });
    her2(t, X, Z);
    CLASS.forEach(([i, x, z], n) => { const c = on + 0.04 * n;
      kid(i, t, { x, z, yaw: 90 - (x - X) * 3, at: eye, tilt: 5 * snap * (n % 2 ? 1 : -1), ...my.strike(n + 1, ramp(t, c - 0.05, c + 0.28)) }); drips(t, x, z, n); });
    soak(film, CLASS.map(([i]) => i), 1);
    friends.face(0.14 * snap, 0.5, 1);
    return { sharp: 18.4, aperture: 0.004, glare: hump(t, CLICK - 0.02, CLICK + 0.02, CLICK + 0.05, CLICK + 0.4), track: { meters: away([X, 1.4, Z]), focus: project(at3(point('uggedla', 'rightEye'))), lock: snap } };
  }
  /** Those who look on behind her: Grameðla and the bus. */
  const her2 = (t, X, Z) => { friends.pose('gramedla', { x: X - 10.2, z: Z - 7.4, yaw: 42, clip: 'idle', time: 0.8 + 0.4 * sin(t * 0.8), turn: 18, look: 0, blink: blinks(t, 552.6) }); friends.pose('sloedla', { x: X + 10.4, z: Z - 9.6, yaw: 126, clip: 'idle', time: t * 0.8, look: 0, blink: blinks(t, 553.0) }); };

  return { segl, batur, tolf, seglid, urr, ain, pollurinn, smellurU };
}

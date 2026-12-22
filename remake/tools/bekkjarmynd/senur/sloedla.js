// Part 5 of the script, Slóeðla (lines 43-54): a deep tone empties the school yard, she hides behind a lamp post, she and Mosi are equally
// long, her crest is a part of her nose and the air turns round in it as in a trombone, once it was only a bump, her photograph, and the
// photographer who backs into a goal and cannot find who tweeted. Shots as in hluti1.js.
import { V, E, bend, chance, clamp, drift, hump, keys, lens, mix, ramp, way } from './leikur.js';
import { topAt } from '../gamli.js';
import { EGILL, company } from './hluti1.js';
import { flyer } from './flugedla.js';
import { crew, evening } from './vinir.js';
import { horned } from './mosi.js';
import { ferns, youngSloedla } from './ungar.js';

const { sin, cos, PI, max, abs, hypot, atan2, exp } = Math, rad = d => d * PI / 180, deg = r => r * 180 / PI;

export function sloedla(film, say, us = company(film, say)) {
  const { stage, friends, pupils, props, light, project, xrays, wind } = film;
  const { kid, go, lie, both, away, faceOf, leap, H, ALL, ROW, setBench } = us, { camera } = stage;
  const she = flyer(film), my = crew(film, us), horns = horned(my), w = say.word;
  const her = o => friends.pose('sloedla', { clip: 'idle', ...o }), at3 = v => v.toArray(), point = (name, key) => friends.point(name, key).clone();
  const blinks = (t, ...list) => list.reduce((sum, b) => sum + hump(t, b, b + 0.07, b + 0.13, b + 0.25), 0);
  /** The top of her crest, where the bird can sit. */
  const crest = my.pin('sloedla', 'Head', [1.2, 4.99, 0.08]).learn();

  // ---- 43: a deep tone, and the yard is empty ----------------------------------------------------------------------------------------------
  const BELL = V(-16.2, 4.14, -9.8), BELLS = [-16.2, 3.75, -9.6], DOOR = [-21.6, -8.75], TONE = 302.0, HIDE = { x: -8.4, z: -14.2, yaw: 90 };
  /** The ground before the door: two steps. */
  const step = (x, z) => (0.1 * clamp((-7.7 - z) / 0.2) + 0.08 * clamp((-8.1 - z) / 0.2)) * clamp((2.3 - abs(x + 21.6)) / 0.2);
  const runs = (i, t, points, o = {}) => { const p = way(t, points, { faces: o.faces ?? 90, begin: o.begin ?? null, ...(o.soft ? { soft: o.soft } : {}) }); return go(i, t, points, { ...o, y: (o.y ?? 0) + step(p.x, p.z) }); };
  // the five with the ball and when it is at whose feet; the others by where they are when the tone comes, some of them running until then
  const TEAM = [[3, -12.6, -2.0], [EGILL, -15.3, -0.5], [7, -18.0, -2.4], [12, -16.9, -5.0], [5, -13.5, -4.8]], HUB = [-15.3, -2.9], PASS = [[298.05, 0], [298.8, 2], [299.6, 4], [300.4, 1], [301.2, 3], [302.0, 0]];
  const SPOTS = new Map([...TEAM.map(([i, x, z]) => [i, [x, z]]), [1, [-19.6, -7.0]], [2, [-19.0, -7.1]], [0, [-11.4, -0.4]], [4, [-10.7, -1.3]], [6, [-14.6, -8.7]], [8, [-13.9, -8.8]], [9, [-13.1, -8.6]], [10, [-24.4, -6.0]], [11, [-23.8, -5.6]], [13, [-20.6, -4.2]], [14, [-21.4, -4.7]], [15, [-17.4, -8.6]], [16, [-16.8, -8.4]]]);
  const RUN = { 0: [[297.0, -19.4, 1.0], [299.6, -13.8, 1.6], [301.9, -11.4, -0.4]], 4: [[296.7, -20.2, 0.2], [299.4, -14.6, 1.0], [301.8, -10.7, -1.3]], 13: [[298.2, -26.0, -3.2], [301.6, -20.6, -4.2]], 14: [[298.6, -27.2, -3.6], [302.0, -21.4, -4.7]] };
  const OFF = 0.36, farOff = ([x, z]) => hypot(x - DOOR[0], z - DOOR[1]), ORDER = [...SPOTS.keys()].sort((a, b) => farOff(SPOTS.get(a)) - farOff(SPOTS.get(b)));
  const GOES = new Map(ORDER.map((i, n) => { const far = farOff(SPOTS.get(i)), arrives = max(303.75 + 0.15 * n, 302.85 + 0.3 * chance(i) + far / 4.9); return [i, { arrives, leaves: arrives - far / 4.9, side: n % 2 ? 0.45 : -0.45 }]; }));
  function bolti(t) {
    const pans = keys(t, [[298.1, [-16.2, 1.5, -7.0]], [298.7, [-15.2, 1.2, -7.4], E.io], [299.4, [-16.4, 1.75, -7.4], E.io], [303.2, [-16.6, 1.75, -7.6]], [305.6, [-17.6, 1.7, -8.0], E.io], [307.0, [-15.6, 1.4, -7.0], E.io], [307.3, [-15.6, 1.4, -7.0]], [308.7, BELLS, E.io5], [309.75, BELLS], [311.5, [-1.2, 2.0, -11.0], E.io], [312.35, [-0.2, 1.9, -11.0]], [312.95, [-8.3, 2.55, -11.4], E.io5]]);
    const zoom = keys(t, [[298.1, 33], [298.6, 47, E.io], [299.2, 38, E.io], [299.8, 42, E.io], [306.6, 40], [307.3, 40], [308.7, 14, E.io5], [309.75, 14], [310.6, 29, E.io], [312.35, 29], [312.95, 24, E.io5]]), hunts = hump(t, 298.0, 298.05, 298.5, 299.3) + 0.6 * hump(t, 299.35, 299.5, 299.6, 299.95);
    lens(film, t, { from: [-9.5, 1.6, 3.0], to: pans, fov: zoom, shake: 1.1, roll: 3.4 * hump(t, 298.0, 298.3, 298.7, 299.5) - 1.6 * hump(t, 299.0, 299.4, 299.8, 300.4) });
    if (t < 307.2) light(-16.4, 1.2, -5.2, 11.5); else if (t < 310.1) light(-16.2, 3.4, -9.8, 3); else light(-7, 2.4, -11.4, 9);
    my.bird.on(t, BELL, { yaw: 60, size: 2.6 });
    // the ball, from foot to foot and then on by itself until it lies still
    const place = n => { const [, x, z] = TEAM[n], a = atan2(HUB[1] - z, HUB[0] - x); return [x + 0.42 * cos(a), z + 0.42 * sin(a)]; }, ball = s => {
      if (s >= 302.0) { const [ax, az] = place(0), k = E.out3(clamp((s - 302.0) / 4.8)); return [mix(ax, -15.6, k), 0.11, mix(az, -3.6, k), 3.1 * k]; } // a poor kick, for the tone has come
      for (let n = PASS.length - 1; n > 0; n--) { const [a, from] = PASS[n - 1], [b, to] = PASS[n]; if (s < a) continue; const p = place(from), q = place(to), k = 1 - (1 - clamp((s - a - 0.06) / (b - a - 0.06))) ** 1.5; return [mix(p[0], q[0], k), 0.11 + 0.34 * max(0, sin(PI * k)) * (n % 2) + 0.06 * abs(sin(3 * PI * k)) * (1 - k), mix(p[1], q[1], k), hypot(q[0] - p[0], q[1] - p[1]) * k]; }
      return [...place(0).toSpliced(1, 0, 0.11), 0];
    }, now = ball(t), next = ball(t + 0.05);
    props.ball.visible = true; props.ball.position.set(now[0], now[1], now[2]); { const a = atan2(next[2] - now[2], next[0] - now[0]); props.ball.rotation.set(0, 0, 0); props.ball.rotateOnWorldAxis(V(sin(a), 0, -cos(a)), now[3] / 0.11); }
    const hears = i => ramp(t, TONE + 0.22 + 0.2 * chance(i + 3), TONE + 0.55 + 0.2 * chance(i + 3)), bell = at3(BELL);
    props.doorway.place(-21.6, 0, -9.83); props.doorway.open(ramp(t, 303.35, 303.95));
    for (const i of ALL) {
      const spot = SPOTS.get(i), { arrives, leaves, side } = GOES.get(i), hub = deg(atan2(HUB[1] - spot[1], HUB[0] - spot[0])), team = TEAM.findIndex(([who]) => who === i), k = hears(i), out = [[leaves, ...spot], [arrives, DOOR[0] + side, DOOR[1]], [arrives + 0.5, DOOR[0] + side * 0.8, DOOR[1] - 2.4]];
      if (t > arrives + 0.42) continue;
      if (t > leaves - OFF) { runs(i, t, out, { soft: OFF, begin: team >= 0 ? hub : t0yaw(i), faces: -90, at: [DOOR[0], 1.4, -10], running: i % 3 === 0 ? { hands: both({ up: 0.7 }) } : null }); continue; }
      const eyes = [[bell, k], [team >= 0 || [6, 8, 9].includes(i) ? now.slice(0, 3) : [spot[0] + cos(rad(t0yaw(i))), 1, spot[1] + sin(rad(t0yaw(i)))], 1 - k]], points = i === 6 ? hump(t, 302.65, 302.95, leaves - OFF - 0.3, leaves - OFF) : 0;
      if (RUN[i]) { go(i, t, RUN[i], { faces: t0yaw(i), at: eyes, running: { hands: i === 4 || i === 14 ? { right: { up: 0.8 } } : null } }); continue; }
      const root = kid(i, t, { x: spot[0], z: spot[1], y: step(...spot) + (team >= 0 ? 0 : [6, 8, 9].includes(i) ? leap(t, 299.0 + 0.15 * (i % 3), { high: 0.14 }) + leap(t, 300.9 + 0.2 * (i % 3), { high: 0.16 }) : 0), yaw: team >= 0 ? hub : t0yaw(i), at: eyes, touch: points ? { right: { world: bell, k: 0.85 * points } } : null, hands: i === 1 || i === 2 ? both({ clap: (1 - k) * (0.5 + 0.5 * sin(t * 9)), open: 0.5 }) : [6, 8, 9].includes(i) ? both({ up: 0.85 * (hump(t, 299.0, 299.2, 299.5, 299.9) + hump(t, 300.9, 301.1, 301.4, 301.8)) }) : null });
      if (team >= 0) for (const [at, who] of PASS.slice(0, -1)) if (who === team) { const back = hump(t, at - 0.26, at - 0.08, at - 0.05, at + 0.02), fore = hump(t, at - 0.05, at + 0.05, at + 0.12, at + 0.4); if (back || fore) { bend(root, 'RightUpperLeg', 0, 0, 52 * fore - 34 * back); bend(root, 'RightLowerLeg', 0, 0, -46 * back); } }
    }
    if (t > 307.2) her({ ...HIDE, time: 0.4, look: -1, blink: 1 - ramp(t, 313.1, 313.25), turn: 4 * hump(t, 313.1, 313.3, 314, 314.2) });
    friends.face(0.3 * hears(EGILL), 0.8 * hears(EGILL), 0.8);
    return { sharp: 13, aperture: 0.002, out: 0.007 * hunts, track: { meters: away([-15, 1.4, -5]) } };
  }
  /** Which way those face who neither play with the ball nor run. */
  function t0yaw(i) { return { 1: 0, 2: 180, 6: 95, 8: 88, 9: 100, 10: 25, 11: 215, 15: 20, 16: 200, 0: 40, 4: 60, 13: 20, 14: 10 }[i] ?? 90; }

  // ---- 44: it was only she -----------------------------------------------------------------------------------------------------------------------------------------
  function kikir(t, s, long) {
    const k = s / long, near = ramp(t, 314.0, 317.4, E.io);
    lens(film, t, { from: [mix(-8.3, -7.95, k), mix(2.35, 2.6, near), mix(-3.2, -4.7, near)], to: [mix(-8.4, -8.3, k), mix(3.45, 3.6, near), -12], fov: mix(32, 28.5, near), shake: 0.7 });
    light(-8.4, 2.8, -12.6, 4.6);
    // she looks past the post on one side, then on the other, and is ashamed
    const turn = keys(t, [[313.75, 0], [314.3, 25, E.io], [315.2, 27], [315.75, -24, E.io], [317.2, -22], [317.7, -8, E.io]]), shy = hump(t, 315.9, 316.3, 317.3, 317.8);
    her({ ...HIDE, time: 0.4 + 0.5 * sin(t * 0.8), turn: turn + 2 * drift(t, 3), tilt: -0.3 * turn, look: -5 - 9 * shy + 5 * ramp(t, 317.4, 317.9) + 1.5 * drift(t, 5), jaw: 0.75 * say.mouth('sloedla', t), blink: blinks(t, 314.05, 315.45, 316.6, 316.95, 318.2) });
    my.bird.on(t, V(-8.19, 4.52, -9.26), { yaw: 70, size: 2.4 });
    return { sharp: 8.6, aperture: 0.008, track: { meters: away([-8.4, 3, -11.5]), focus: project(at3(point('sloedla', turn > 0 ? 'rightEye' : 'leftEye'))) } };
  }

  // ---- 45: come out again ---------------------------------------------------------------------------------------------------------------------------------------------
  function fallegt(t, s, long) {
    const k = s / long, calls = w('fallegt', 4), RING = [[-7.9, -4.6], [-8.8, -5.2], [-6.9, -4.2], [-9.6, -6.0], [-5.8, -4.3], [-10.1, -7.0], [-4.9, -4.9], [-8.4, -3.7], [-7.2, -3.3], [-9.6, -4.4], [-6.0, -3.2], [-10.7, -5.7], [-11.2, -7.2], [-4.6, -3.7], [-10.6, -4.4], [-8.9, -2.8], [-5.0, -2.8], [-11.8, -6.0]];
    lens(film, t, { from: [mix(-0.6, -1.2, k), 1.75, mix(1.0, 0.5, k)], to: [mix(-10.4, -11.4, k), mix(2.4, 2.15, k), -10], fov: mix(39, 41, k), shake: 0.9 });
    light(-9.5, 1.8, -7.5, 12.5);
    my.stroll('sloedla', t, [[318.4, -7.4, -13.4], [323.6, -6.6, -8.4]], { begin: 90, faces: 128, look: keys(t, [[319.4, 0], [320.2, -10, E.io], [321.6, -10], [322.4, 2, E.io], [324.6, -12, E.io]]), turn: keys(t, [[319.2, -10], [320.4, 16, E.io], [322.4, 16], [323.2, 34, E.io]]), tilt: 7 * hump(t, 320.2, 320.8, 321.6, 322.2), blink: blinks(t, 319.6, 321.2, 321.55, 323.5) });
    my.bird.on(t, BELL, { yaw: 60, size: 2.6 });
    props.doorway.place(-21.6, 0, -9.83); props.doorway.open(1);
    const nose = at3(point('sloedla', 'head'));
    ALL.forEach((_, n) => { const i = [EGILL, 0, 5, 3, 7, 12, 9, 1, 4, 2, 6, 13, 8, 10, 14, 11, 16, 15][n], out = calls + 0.12 + 0.155 * n, side = n % 2 ? 0.5 : -0.5, [x, z] = RING[n], gate = [DOOR[0] + side, DOOR[1] + 0.9], far = hypot(x - gate[0], z - gate[1]); if (t < out) return; runs(i, t, [[out - 0.1, DOOR[0] + side * 0.8, -10.6], [out + 0.45, ...gate], [out + 0.45 + far / 4.7, x, z]], { begin: 90, faces: -60, at: nose, running: { hands: n % 3 === 0 ? both({ up: 0.9 }) : n % 3 === 1 ? { right: { up: 0.85, open: 1 } } : null } }); });
    friends.face(0.6, 0.8, 1);
    return { sharp: 13, aperture: 0.0025, track: { meters: away([-9, 2, -8]) } };
  }

  // ---- 46 and 47: who is longer? -------------------------------------------------------------------------------------------------------------------------------------
  /** From high up and far away with a very long lens: what lies on the ground in the picture's front, middle and back is drawn at one scale. */
  const HIGH = { from: [0, 62.5, 79.4], near: 40, to: [0, 1.05, -0.45] }, X0 = -4.5, KIDS = 3.45, LYING = [5, 9, EGILL, 1, 14, 3, 7];
  const LANES = { mosi: { x: -0.2, z: -3.9, scale: 0.955 }, sloedla: { x: 0.86, z: 0.9, scale: 0.955 } };
  function hlidina(t) {
    const tie = w('jafntefli', 0), seven = w('jafntefli', 4), DOWN = LYING.map((_, n) => tie + 0.35 + 0.15 * n), POPS = LYING.map((_, n) => seven - 0.15 + 0.09 * n), half = w('jafntefli', 6), comes = tie + 1.0;
    lens(film, t, { ...HIGH, fov: mix(6.1, 5.85, ramp(t, 326, 336)), shake: 0.12 }); light(0, 1.2, 0, 12); props.goal.visible = false;
    const drawn = [ramp(t, 326.4, 327.6), ramp(t, 328.0, 329.2)]; for (const [n, x] of [X0, -X0].entries()) if (drawn[n]) film.chalk.line(x, -8.2, x, mix(-8.2, 4.6, drawn[n]), 0.13);
    friends.pose('mosi', { ...LANES.mosi, yaw: 0, clip: 'idle', time: 0.6 + 0.4 * sin(t * 0.7), turn: 26 + 7 * hump(t, 329.4, 330, 332.4, 333), look: 2, blink: blinks(t, 327.4, 330.6, 334.2) });
    my.stroll('sloedla', t, [[324.0, -10.4, 1.6], [330.3, LANES.sloedla.x, LANES.sloedla.z]], { faces: 0, begin: 0, scale: LANES.sloedla.scale, idle: 0.3 + 0.4 * sin((t - 330.3) * 0.7), turn: -9 * hump(t, 330.6, 331.2, 332.6, 333.2), look: 0, blink: blinks(t, 328.2, 331.8, 335.4) });
    my.bird.on(t, crest.now(), { yaw: 60, size: 3 });
    // one at each line sees who reaches it
    for (const [i, x, z, yaw] of [[2, -5.35, -1.8, 20], [16, -5.55, 3.0, -40], [10, -5.9, 0.6, 5], [0, 5.35, -1.6, 160], [6, 5.6, 3.1, 215], [12, 5.9, 0.9, 175]]) { const jumps = my.cheer(i, t, tie, 335.2, { high: 0.16 }); kid(i, t, { x, z, yaw, at: [x < 0 ? -4.5 : 4.5, 1.4, t < 331.4 ? 1.0 : -2.5], ...jumps }); }
    const sit = LYING.map((_, n) => [X0 + (n + 1) * H - 0.1, 4.75, 268]);
    my.row(t, { who: LYING, x0: X0, z: KIDS, downs: DOWN, from: n => sit[n], lead: 0.7, long: 0.8, at: [0, 1.4, 0], more: (i, n) => ({ look: -4 + 5 * drift(t + n, n) }) });
    const sis = way(t, [[comes, 6.2, 4.3], [comes + 1.0, X0 + 7 * H + 0.31, KIDS]], { begin: 200, faces: 180 }); if (t > comes - 0.6) { props.sister.place(sis.x, 0, sis.z, { yaw: sis.yaw }); props.sister.crawl(sis.far, clamp(sis.speed / 0.4), { look: 6 }); }
    const [a, b] = project([X0 + 7 * H + 0.3, 0, KIDS]);
    return { sharp: 101, track: { meters: 9, numbers: [...POPS.flatMap((at, n) => (t >= at ? [my.under(n, X0, KIDS, 0.058)] : [])), ...(t >= half - 0.05 ? [['½', a, b + 0.058]] : [])] } };
  }

  // ---- 48 and 49: the crest is a part of her nose --------------------------------------------------------------------------------------------------------
  // from the air outside in through the nostril, up over the brow, back along the top of the crest, round and forward again below, and down
  // the neck (measured on her standing on the origin): the first two are outside her
  const AIR = [[4.05, 2.98, 0.4], [3.62, 3.18, 0.3], [3.27, 3.35, 0.17], [3.05, 3.56, 0.08], [2.8, 3.8, 0.05], [2.55, 4.06, 0.05], [2.3, 4.3, 0.06], [2.0, 4.56, 0.07], [1.65, 4.77, 0.07], [1.25, 4.885, 0.07], [0.9, 4.87, 0.08], [0.62, 4.76, 0.08], [0.43, 4.6, 0.08], [0.385, 4.5, 0.08], [0.46, 4.43, 0.08], [0.62, 4.52, 0.08], [0.85, 4.64, 0.07], [1.15, 4.71, 0.07], [1.5, 4.66, 0.07], [1.8, 4.48, 0.06], [2.02, 4.2, 0.05], [2.12, 3.85, 0.03], [2.08, 3.5, 0], [1.95, 3.15, 0], [1.72, 2.8, 0], [1.5, 2.4, 0]];
  const pins = AIR.map((at, n) => my.pin('sloedla', n < 23 ? 'Head' : n < 25 ? 'Neck2' : 'Neck', at).learn()), inside = () => pins.map(p => p.now());
  const PROFILE = { from: [1.75, 3.95, 10.4], to: [1.72, 3.98, 0], fov: 19.5 };
  function kamburinn(t, s, long) {
    const k = s / long, shown = w('kamburinn', 1), nose = w('kamburinn', 7);
    lens(film, t, { from: [mix(2.3, 1.75, E.io(k)), mix(3.7, 3.95, E.io(k)), mix(12.6, 10.4, E.io(k))], to: PROFILE.to, fov: PROFILE.fov, shake: 0.6 });
    light(1.6, 3.6, 0, 3.4);
    her({ x: 0, z: 0, yaw: 0, time: 0.3 * sin(t * 0.8), look: 13 * hump(t, shown - 0.1, shown + 0.35, 340.9, 341.4) + 1.2 * drift(t, 3), turn: 12 * hump(t, 338.4, 338.6, 339.0, 339.4) + 1.5 * drift(t, 4), tilt: 5 * hump(t, shown, shown + 0.4, 340.8, 341.3), blink: blinks(t, 338.9, 341.3) });
    my.bird.on(t, crest.now(), { yaw: 50, size: 2.6 });
    // light runs from the nostril to the end of the crest
    const line = inside(), up = line.slice(2, 14), to = ramp(t, nose - 0.35, nose + 0.55, E.io);
    if (to > 0) { const lit = 1 - 0.45 * ramp(t, 342.5, 343.05); props.airway.draw(up, { to, r: 0.075, tone: '#ffb021', core: 0.85, alpha: 0.95 * lit }); props.airway.run(up, stream(t, to * 1.35, { n: 60, gap: 0.02, wide: 0.05, big: lit }), { size: 0.02, tone: '#fff3b0', long: 1.6 }); }
    return { sharp: 10.6, aperture: 0.008, track: { meters: away([1.7, 3.9, 0]) } };
  }
  /** Lights that follow one another along a way, the first at `front` (0 to 1 and on): a stream with a beginning. */
  const stream = (t, front, { n = 90, gap = 0.0125, wide = 0.045, big = 1 } = {}) => Array.from({ length: n }, (_, j) => { const u = front - (j + 0.7 * chance(j)) * gap; return [u, big * (0.55 + 0.7 * chance(j + 60)) * clamp((front - u) * 60 + 0.4), 2 * PI * chance(j + 20), wide * chance(j + 40)]; });
  function loftid(t) {
    const nostrils = w('loftid', 4), up = w('loftid', 9), turns = w('loftid', 12), down = w('loftid', 17), brass = w('loftid', 21), TWO = { from: [1.1, 0.95, 10.6], to: [0.98, 2.86, 0], fov: 28 }, k = ramp(t, 349.3, 350.55, E.io);
    lens(film, t, { from: mix(PROFILE.from, TWO.from, k), to: mix(PROFILE.to, TWO.to, k), fov: mix(PROFILE.fov, TWO.fov, k), shake: 0.6 });
    if (k < 0.02) light(1.6, 3.6, 0, 3.4); else light(1.2, 2.4, 2.6, 6);
    const toots = hump(t, brass - 0.1, brass + 0.1, 352.2, 352.5), her0 = { x: 0, z: 0, yaw: 0, time: 0.3 * sin(t * 0.8), look: 6 * toots, turn: 0, jaw: 0.35 * toots, blink: blinks(t, 345.4, 348.9) };
    her(her0);
    my.bird.on(t, crest.now(), { yaw: 50, size: 2.6 });
    const line = inside(), end = 0.012 + props.airway.share(line, 13), front = keys(t, [[nostrils - 0.55, 0], [nostrils + 0.25, 0.12, E.line], [up + 0.3, 0.34, E.line], [turns - 0.1, end - 0.03, E.line], [turns + 0.55, end + 0.04, E.line], [down + 0.35, 1.0, E.line], [353, 1.5, E.line]]), see = ramp(t, 343.2, 343.9);
    xrays.sloedla.look(V(1.12, 4.78, 0.08), 1.62, see);
    props.airway.draw(line.slice(2), { r: 0.078, tone: '#ff9fb4', alpha: 0.62 * see }); props.airway.run(line, stream(t, front, { n: 260, gap: 0.0062, wide: 0.042 }), { size: 0.017, long: 2.6 });
    // and a child with a trombone, whose air goes the same way
    if (t > 348.8) {
      const i = 12, me = { x: 2.3, z: 6.4, y: 0.32 }, lips = V(me.x - 0.152, me.y + 0.94, me.z), out = 0.12 + 0.2 * (0.5 - 0.5 * cos((t - brass) * 5.2)) * toots; props.trombone.place(...lips.toArray(), { yaw: 180, pitch: 3 }); props.trombone.slide(out);
      const { left, right } = props.trombone.grips(); kid(i, t, { ...me, yaw: 180, sway: 0.2, look: -2, touch: { left: { world: at3(left), k: 1, elbow: [0.1, -0.8, 0.6] }, right: { world: at3(right), k: 1, elbow: [0.1, -0.9, 0.5] } } });
      const tube = props.trombone.line(), blown = (t - brass + 0.15) * 1.15; if (blown > 0) props.airway.run(tube, stream(t, blown, { n: 40, gap: 0.022, wide: 0 }), { size: 0.0125, long: 2 });
    }
    return { sharp: mix(10.6, 7.6, k), aperture: 0.004, track: { meters: away([1.5, 3.6, 0]) } };
  }

  // ---- 50: once it was only a bump ------------------------------------------------------------------------------------------------------------------------------------
  const PEEP = 361.32;
  function kula(t) {
    evening(film, { fill: 0.95, sun: 1.3 });
    ferns(film, [[1.35, 1.15, 0.5, 1], [-0.95, 1.55, 0.42, 2.4], [1.75, 0.35, 0.46, 4], [-0.5, -0.9, 0.55, 0.4], [1.25, -1.0, 0.5, 5.2], [0.45, -1.5, 0.6, 3], [-1.5, 0.7, 0.35, 2], [0.75, 1.75, 0.32, 5]], topAt);
    const bump = w('kula', 7), shrill = w('kula', 14), near = ramp(t, bump - 0.9, bump + 0.3, E.io), last = ramp(t, 359.4, 360.8, E.io), young = youngSloedla(film), size = 0.19, x = 0.35, z = 0.45, y = topAt(x, z) - 0.005;
    const wide = { from: [0.55, 0.95, 6.6], to: [-0.35, 0.95, 0] }, close = { from: [1.15, 1.0, 3.5], to: [0.72, 0.78, 0.45] }, third = { from: [1.35, 0.92, 3.9], to: [0.62, 0.72, 0.45] };
    lens(film, t, { from: mix(mix(wide.from, close.from, near), third.from, last), to: mix(mix(wide.to, close.to, near), third.to, last), fov: 27, shake: 0.5 });
    light(-0.2, 0.9, 0.2, 3.6);
    const toot = hump(t, PEEP, PEEP + 0.08, PEEP + 0.42, PEEP + 0.6), draws = hump(t, PEEP - 0.55, PEEP - 0.12, PEEP - 0.05, PEEP + 0.06), looksUp = hump(t, 354.0, 354.6, 355.6, 356.1), shows = hump(t, bump - 0.3, bump + 0.1, 358.2, 358.7);
    young.pose({ x, z, y: y + 0.03 * leap(t, PEEP, { long: 0.4, high: 1 }), yaw: 28, scale: size, time: t * 1.6, look: 20 * looksUp - 20 * shows + 14 * toot - 12 * draws + 2 * drift(t * 1.4, 3), turn: 34 * looksUp + 8 * shows + 14 * toot + 5 * drift(t, 6), tilt: 9 * looksUp - 8 * shows, jaw: 0.95 * toot, blink: blinks(t, 354.9, 357.6, 359.5) + 0.8 * draws });
    // her mother grazes beside her, with the crest that will come
    const mum = keys(t, [[352.9, 0.05], [354.6, 0.9, E.io], [356.4, 1.5, E.io], [361.3, 2.2]]); friends.pose('sloedla', { x: -4.15, z: -0.75, y: topAt(-2.2, -0.75) - 0.05, yaw: 6, clip: 'eat', time: mum, turn: 8, blink: blinks(t, 355.8, 358.9) + 0.6 * ramp(t, 356, 357) * 0 });
    my.bird.on(t, V(-0.05, topAt(-0.05, 1.05) + 0.0, 1.05), { yaw: 20, size: 1.5 });
    if (toot || t > PEEP) { const c = (t - PEEP) / 0.6, tip = young.nose(); if (c > 0 && c < 1) for (let j = 0; j < 5; j++) wind.puff(tip.x + 0.05 + 0.4 * c * (0.6 + 0.5 * chance(j)), tip.y + 0.12 * c * (chance(j + 5) - 0.3), tip.z + 0.16 * c * (chance(j + 9) - 0.2), 0.1 + 0.22 * c, 0.34 * (1 - c), { tone: '#fff7e4', turn: j + t }); }
    return { sharp: mix(mix(6.4, 3.1, near), 3.6, last), aperture: 0.004, track: { old: 1 } };
  }

  // ---- everybody laughs ----------------------------------------------------------------------------------------------------------------------------------------------------
  function hlatur(t, s, long) {
    const k = s / long, GROUP = [[EGILL, 0.05, 2.75, 2], [5, -0.68, 2.45, 0], [12, 0.78, 2.4, 1], [3, -1.42, 2.75, 2], [9, 1.5, 2.8, 1], [1, -0.35, 1.7, 1], [7, -2.05, 2.1, 0], [14, 2.2, 2.2, 0]];
    lens(film, t, { from: [mix(0.45, 0.3, k), 1.3, mix(8.3, 7.8, k)], to: [0.3, 1.86, 0], fov: 33.5, shake: 1 });
    light(0, 1.8, 0.4, 7);
    const ha = sin(t * 21), big = hump(t, 362.15, 362.5, 364.2, 364.8); her({ x: 3.7, z: -1.7, yaw: 156, time: 0.6 + 0.4 * sin(t * 1.2), look: -24 + 15 * big + 5 * big * ha, turn: -14, tilt: 6 * sin(t * 5), jaw: big * (0.95 + 0.35 * ha), blink: big });
    my.bird.on(t, crest.now(), { yaw: 80, size: 2.6 });
    // they rock back and forth with it: some hold their bellies, some clap their thighs, some lean back
    for (const [i, x, z, kind] of GROUP) {
      const on = ramp(t, 361.95 + 0.14 * chance(i), 362.3 + 0.14 * chance(i)), beat = t * (18 + 3 * chance(i + 4)) + 6 * chance(i), h = sin(beat), sway = sin(t * (3.1 + chance(i)) + 5 * chance(i + 2)), low = kind === 2 ? 0.5 + 0.5 * sin(t * 4.2 + i) : 0;
      kid(i, t, { x, z, y: 0.03 * on * (0.5 + 0.5 * h), yaw: 90 + 9 * sway * on, pitch: on * (kind === 1 ? -11 + 7 * sway : kind === 2 ? 7 + 12 * low : 6 + 8 * sway) + 2.4 * on * h, look: on * (kind === 1 ? 20 : -4 + 14 * sway) + 5 * h * on, tilt: on * (11 * sin(t * 2.7 + i * 1.3)), sway: 0.3,
        touch: kind === 2 ? both({ at: [0.2, mix(0.62, 0.42, low * (0.5 + 0.5 * h)), 0.1], k: on, elbow: [-0.2, -0.2, 1] }) : kind === 1 ? both({ at: [0.16, 0.6, 0.05], k: on, elbow: [-0.3, -0.2, 1] }) : { left: { at: [0.16, 0.6, 0.04], k: on, elbow: [-0.3, -0.2, 1] } }, hands: kind === 0 ? { right: { up: on * (0.45 + 0.3 * h * 0.4), open: on } } : null });
    }
    friends.face(0.7 + 0.25 * ha, 0.3, 1);
    return { sharp: 4.5, aperture: 0.006, track: { meters: away([0, 1.5, 1.5]), focus: faceOf(EGILL) } };
  }

  // ---- 51: her photograph ------------------------------------------------------------------------------------------------------------------------------------------------------
  const CLICK = say.click.sloedla, CLASS = [[EGILL, 1.05, 3.1], [5, 0.25, 3.3], [9, 1.9, 2.75], [12, -0.6, 3.0], [3, 2.75, 2.3], [7, -1.45, 2.65], [14, 3.6, 1.8], [1, -2.3, 2.3]];
  function smellurS(t, s, long) {
    const k = s / long, on = w('metSloedla', 2), snap = ramp(t, on - 0.05, on + 0.35);
    lens(film, t, { from: [mix(1.2, 1.4, k), mix(2.4, 2.6, k), mix(14.4, 15.6, k)], to: [0.4, 2.45, 0], fov: 27, shake: 0.8 * (1 - 0.7 * snap) });
    light(0.2, 1.8, 0, 9);
    const eye = at3(camera.position);
    her({ x: 0, z: 0, yaw: 28, time: 1.2 + 0.3 * sin((t - CLICK) * 0.8), turn: mix(12, 24, snap), look: 3 * snap, blink: blinks(t, 365.7) });
    my.bird.on(t, crest.now(), { yaw: 70, size: 2.4 });
    friends.pose('mosi', { x: 6.6, z: -5.4, yaw: 118, clip: 'idle', time: 0.6 + 0.3 * sin(t * 0.8), look: 2 }); friends.pose('kambedla', { x: -6.8, z: -4.6, yaw: 46, clip: 'idle', time: t, turn: 24, look: 2 });
    const g = t - CLICK; she.pose({ x: -3.55 + 0.75 * g, y: 4.6 - 0.22 * g + 0.05 * sin(t * 1.7), z: -11 + 1.5 * g, yaw: 66, roll: 7 + 3 * sin(t * 0.9), clip: 'glide', time: t * 0.8, look: -4, turn: -4 }); // over the flag, where nobody hides her
    CLASS.forEach(([i, x, z], n) => { const c = on + 0.045 * n; kid(i, t, { x, z, yaw: 90 - x * 3, at: eye, tilt: 5 * snap * (n % 2 ? 1 : -1), ...my.strike(n + 1, ramp(t, c - 0.05, c + 0.28)) }); });
    friends.face(0.12 * snap, 0.4, 1);
    return { sharp: 15, aperture: 0.004, glare: hump(t, CLICK - 0.02, CLICK + 0.02, CLICK + 0.05, CLICK + 0.4), track: { meters: away([0, 1.4, 0]), focus: project(at3(point('sloedla', 'rightEye'))), lock: snap } };
  }

  // ---- 52: backwards, until … ----------------------------------------------------------------------------------------------------------------------------------------------
  const BONK = say.bonk ?? 385.45, GOAL = -0.4, BAR = 17.4;
  function bakka(t) {
    const steps = [[377.8, 7.4], [378.9, 7.4], [380.9, 10.4], [381.55, 10.4], [383.0, 13.2], [383.3, 13.2], [BONK, 16.85, k => k ** 1.25]], z = keys(t, steps), goes = clamp((keys(t + 0.05, steps) - keys(t - 0.05, steps)) / 0.12), hit = t > BONK ? exp(-(t - BONK) * 4.2) : 0, ring = sin((t - BONK) * 34);
    props.goal.position.set(GOAL, 0, BAR);
    lens(film, t, { from: [GOAL + 0.55 * (1 - clamp((z - 7.4) / 9.4)) + 0.03 * sin(t * 6.2) * goes, 1.62 + 0.035 * abs(sin(t * 6.2)) * goes - 0.1 * hit * abs(ring), z - 0.16 * hit * ring], to: [0.35, mix(1.6, 2.35, clamp((z - 7.4) / 9.4)) + 2.4 * hit * ring, 0], fov: 41, shake: 1 + 3 * goes, roll: 9 * hit * sin((t - BONK) * 27) });
    light(0.2, 2, -1.5, 13);
    const eye = [0.2, 1.5, z], jolt = ramp(t, BONK + 0.12, BONK + 0.4); setBench();
    friends.pose('sloedla', { x: -1.2, z: -6.0, yaw: 66, clip: 'idle', time: t * 0.8, look: -4, turn: 12, blink: blinks(t, 380.2, 383.9) });
    friends.pose('mosi', { x: 5.9, z: -2.6, yaw: 122, clip: 'idle', time: 0.6 + 0.4 * sin(t * 0.7), look: 0, turn: -6, blink: blinks(t, 379.4, 384.4) });
    friends.pose('kambedla', { x: -6.6, z: -1.9, yaw: 52, clip: 'idle', time: t, turn: 20, look: 2, blink: blinks(t, 381.6) }); she.stand(0.35 * hump(t, 381.9, 382.4, 383.4, 384), { x: 8.6, z: 1.6, yaw: 128, idle: t, turn: 6 });
    for (const i of ALL) { const spot = ROW.get(i), wave = i % 4 === 1 ? hump(t, 380.7 + 0.6 * chance(i), 381.4 + 0.6 * chance(i), 384.3, 385) : 0; kid(i, t, { ...spot, at: eye, hands: jolt ? { left: { at: null }, ...both({ up: 0 }) } : wave ? { right: { up: 0.9 * wave, open: clamp(1.6 * wave), pump: 0 } } : null, touch: jolt && i % 2 ? both({ at: [0.2, 1.0, 0.07], k: jolt, elbow: [0, -0.8, 0.8] }) : null }); }
    friends.face(0.7 * jolt, 0.8, 0.8 - 0.6 * jolt);
    // the bird flies over him to the goal
    const f = clamp((t - 382.2) / 1.9); if (f > 0 && f < 1) props.bird.set(mix(-6.5, GOAL + 0.9, f), 3.1 + 1.0 * sin(PI * f) - 0.35 * f + 0.12 * sin(t * 26), mix(-3.0, 15.8, f), 72, { size: 2.6, tail: 10, tilt: 10 * sin(t * 26) }); else if (f <= 0) my.bird.on(t, crest.now(), { yaw: 70, size: 2.6 });
    return { sharp: mix(6.5, 17, clamp((z - 7.4) / 9.4)), aperture: 0.003, out: 0.012 * hit, track: { meters: away([0, 1.6, 0]) } };
  }

  // ---- 53 and 54: who put this here, and who tweeted? -------------------------------------------------------------------------------------------------------------
  const LANDS = 389.75;
  function mark(t) {
    const round = ramp(t, 386.25, 386.72, E.io5), a = 180 * round, still = exp(-max(0, t - 386.7) * 2.2), eye = [GOAL + 0.02, mix(1.62, 1.98, round), mix(16.85, 16.42, round)], up = keys(t, [[386.7, 0.5], [387.4, -1, E.io], [388.0, -1], [388.6, 5, E.io], [391.0, 3, E.io]]), across = keys(t, [[386.7, 4], [387.3, -7, E.io], [388.4, 7, E.io], [389.4, 0, E.io], [391.3, 0], [392.1, -9, E.io], [392.7, -9], [393.6, 8, E.io], [394.3, 8], [395.0, 0, E.io]]), yaw = rad(a + across * round), high = rad(-4 * (1 - round) + up * round);
    props.goal.position.set(GOAL + 0.004 * still * sin(t * 70), 0.012 * still * abs(sin(t * 52)), BAR);
    lens(film, t, { from: eye, to: [eye[0] + sin(yaw) * cos(high), eye[1] + sin(high), eye[2] - cos(yaw) * cos(high)], fov: 41, shake: 1, near: 0.04 });
    if (round > 0.5) { light(GOAL, 1.4, 18, 4.5); stage.fillTo(1.35); } else light(0.2, 2, -1.5, 13);
    if (round < 0.6) { setBench(); friends.pose('sloedla', { x: -1.2, z: -6.0, yaw: 66, clip: 'idle', time: t * 0.8, look: -4, turn: 12 }); friends.pose('mosi', { x: 5.9, z: -2.6, yaw: 122, clip: 'idle', time: 0.6 }); friends.pose('kambedla', { x: -6.6, z: -1.9, yaw: 52, clip: 'idle', time: t, turn: 20, look: 2 }); for (const i of ALL) kid(i, t, { ...ROW.get(i), at: eye }); }
    // it comes down on the bar right before the lens, tweets, looks in, and tweets again
    const f = clamp((t - LANDS + 0.75) / 0.75), tweets = hump(t, 390.2, 390.28, 390.6, 390.7) + hump(t, 390.75, 390.82, 391.0, 391.1) + hump(t, 394.75, 394.83, 395.15, 395.25) + hump(t, 395.3, 395.37, 395.6, 395.7), at = V(GOAL + 0.03, 2.05, BAR), look = ramp(t, 391.8, 392.0), hop = 0.035 * leap(t, 393.0, { long: 0.16, high: 1 });
    if (f > 0) { const c = 1 - E.out(f), quiver = tweets * sin(t * 90); props.bird.set(at.x - 0.9 * c, at.y + hop + 0.55 * c * c + 0.02 * c * sin(t * 40), at.z + 0.5 * c, keys(t, [[LANDS, -38], [390.0, -50, E.io], [391.7, -50], [391.85, -86, E.io], [393.0, -86], [393.16, -96, E.io]]), { size: 2.3, tilt: 9 * tweets + 14 * c * sin(t * 40), look: keys(t, [[390.1, 0], [390.25, 16, E.io], [391.1, 14], [391.3, 0, E.io], [394.7, 0], [394.8, 15, E.io]]) + 3 * quiver, turn: look * keys(t, [[392.0, 0], [392.5, 0], [392.6, 24, E.io], [393.4, 24], [393.5, -22, E.io], [394.4, -22], [394.5, 0, E.io]]), tail: 14 * max(0, sin(t * 7)) ** 6 + 6 * tweets, roll: 12 * hump(t, 395.9, 396.1, 396.9, 397.2) }); }
    return { sharp: mix(1.2, 6, ramp(t, 389.9, 390.6)), aperture: 0.0018, track: { meters: mix(16, 3, round), hunts: round > 0.9 ? 1 : 0 } };
  }

  return { bolti, kikir, fallegt, hlidina, kamburinn, loftid, kula, hlatur, smellurS, bakka, mark };
}

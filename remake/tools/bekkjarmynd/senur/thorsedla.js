// Part 8 of the script, Þórseðla (lines 74-86): a head in the window on the second floor, a neck that goes on and on, eighteen children
// lie down beside him, two buses, a giant's seesaw with seven hundred children, a footprint with room for a lunch, his photograph.
// Shots as in hluti1.js.
import * as T from 'three';
import { V, E, bend, chance, clamp, cross, drift, hump, keys, lens, mix, ramp, way } from './leikur.js';
import { topAt } from '../gamli.js';
import { EGILL, company } from './hluti1.js';
import { flyer } from './flugedla.js';
import { crew, evening } from './vinir.js';
import { horned } from './mosi.js';
import { SEAT } from '../gestir-b.js';

const { sin, cos, PI, max, min, abs, hypot, exp } = Math, rad = d => d * PI / 180;

/** The crown of his head, where the bird can sit (standing on the origin at idle 0). */
export const CROWN = [7.55, 8.74, 0.0];

export function thorsedla(film, say, us = company(film, say)) {
  const { stage, friends, pupils, props, light, project, wind } = film;
  const { kid, go, lie, both, away, faceOf, headOf, leap, H, ALL, ROW, setBench } = us, { camera } = stage;
  const she = flyer(film), my = crew(film, us), w = say.word, M = say.moments;
  const him = o => friends.pose('thorsedla', { clip: 'idle', ...o }), at3 = v => v.toArray(), point = (name, key) => friends.point(name, key).clone();
  const blinks = (t, ...list) => list.reduce((sum, b) => sum + hump(t, b, b + 0.07, b + 0.13, b + 0.25), 0);
  const crown = my.pin('thorsedla', 'Head', CROWN).learn();

  // ---- 74: a head in the window ----------------------------------------------------------------------------------------------------------------------------------------
  // a classroom on the second floor, its window looks along +x over the yard. The teacher pours himself coffee; a head as big as the window
  // comes into it, and he forgets to stop
  const ROOM = [-8, 3.35, 1.5], KAFFI = M.kaffi, GLUGGI = M.gluggi, OVER = M.flaedir;
  function kennari(t, s, long) {
    const inn = ([x, y, z]) => [ROOM[0] + x, ROOM[1] + y, ROOM[2] + z], cup = [-1.86, 0.763, 0.06], near = ramp(t, OVER - 0.5, OVER + 0.9, E.io), back = ramp(t, GLUGGI - 0.5, GLUGGI + 1.6, E.io);
    lens(film, t, { from: inn(mix(mix([-5.0, 1.55, -0.35], [-5.3, 1.5, 0.1], back), [-3.95, 1.44, 0.12], near)), to: inn(mix(mix([-1.2, 1.24, -0.42], [0, 1.45, 0.12], back), [-0.6, 1.2, -0.12], near)), fov: mix(mix(32, 35, back), 36, near), shake: 0.6 });
    light(ROOM[0] - 1, ROOM[1] + 1.4, ROOM[2], 5);
    props.room.place(...ROOM); props.goal.visible = false;
    // he
    const sees = ramp(t, GLUGGI + 0.35, GLUGGI + 0.65), blink = 0, stiff = 1 - sees, spot = inn([-1.72, 0, -1.02]), T_ = props.kennari;
    T_.place(...spot, { yaw: 112 }); T_.arm(true, 27 + 1.2 * sin(t * 1.3) * stiff, 4, 62); T_.arm(false, -4, 6, 18 + 6 * sees); T_.head(mix(4 + 3 * drift(t, 2), -62, sees), mix(-24, 5, sees), 4 * sees); T_.settle();
    const pours = hump(t, KAFFI - 0.25, KAFFI + 0.02, 576, 577), tip = mix(8, -34, ramp(t, KAFFI - 0.7, KAFFI, E.io));
    props.mug.place(...inn(cup), { yaw: 60 }); props.mug.fill(0.08 + 0.92 * ramp(t, KAFFI, OVER, E.line), max(0, t - OVER));
    // he stands where the spout is over the mug
    const lay = () => { const h = T_.hand(true); return props.pot.place(h.x, h.y - 0.01, h.z, { yaw: 112, pitch: tip }); }, spout = lay().localToWorld(props.pot.spout.clone()), over = inn(cup);
    T_.place(spot[0] + over[0] - spout.x, spot[1], spot[2] + over[2] - spout.z, { yaw: 112 }); T_.settle(); props.mug.pour(lay().localToWorld(props.pot.spout.clone()), pours);
    // the head: comes in from the right, looks at the teacher, at the cup, at us
    const come = ramp(t, GLUGGI - 0.35, GLUGGI + 1.0, E.io), to = inn([0, 0, 0.82]), A = 32, ahead = 8.62 - 0.3 * ramp(t, GLUGGI + 1.0, GLUGGI + 2.4, E.io);
    if (t > GLUGGI - 0.4) {
      him({ x: to[0] + ahead * cos(rad(A)) + 0.4, y: ROOM[1] + 1.62 - 8.38 + 0.03 * sin(t * 1.2), z: to[2] + ahead * sin(rad(A)) + 6.2 * (1 - come), yaw: 180 + A, time: 0.6 + 0.3 * sin(t * 0.9), turn: -A + keys(t, [[GLUGGI, 24], [GLUGGI + 1.2, 0, E.io], [570.9, 0], [571.4, 26, E.io], [573.3, 26], [573.9, 4, E.io]]), look: keys(t, [[GLUGGI, 0], [572.4, 0], [573.0, -12, E.io], [574.0, -4, E.io]]), tilt: keys(t, [[570.8, 0], [571.4, -7, E.io], [573.4, -7], [574, 6, E.io]]), blink: blinks(t, 570.5, 571.7, 573.6), jaw: 0.16 * ramp(t, 574, 574.5) });
      my.bird.on(t, crown.now(), { yaw: 235, size: 3.4 });
    }
    return { sharp: mix(3.7, 3.2, near), aperture: 0.006, track: { meters: 3, focus: t > GLUGGI + 0.8 ? project(at3(point('thorsedla', 'rightEye'))) : undefined } };
  }

  /** The long neck bent from its foot to the head, in degrees all in all (turn as a yaw, lift up): nothing kinks, each joint takes its part. */
  const neck = (root, { turn = 0, lift = 0, roll = 0 }) => { const N = ['Neck', 'Neck2', 'Neck3', 'Neck4', 'Neck5', 'Head'], S = [0.1, 0.17, 0.2, 0.2, 0.18, 0.15]; N.forEach((name, i) => bend(root, name, roll * S[i], -turn * S[i], lift * S[i])); return root; };

  /**
   * One of the class sitting: hips `seat` metres over y, thighs forward, `knees` degrees bent (90 on a bench, 12 on the ground), legs that
   * swing a little (`swing`). Everything else as kid().
   */
  const seated = (i, t, { y = 0, seat = 0.37, knees = 88, apart = 5, swing = 0, ...o }) => {
    const pose = () => kid(i, t, { ...o, y: y + seat - 0.504 }), root = pose(), legs = r_ => { for (const [side, s] of [['Left', -1], ['Right', 1]]) { bend(r_, `${side}UpperLeg`, 0, -s * apart, 84); bend(r_, `${side}LowerLeg`, 0, 0, -knees + swing * sin(t * 2.6 + i * 1.7 + s)); } return r_; };
    return legs(root);
  };

  // ---- 75: come into the row ---------------------------------------------------------------------------------------------------------------------------------------------
  const HEAR = w('thorsedla', 0) + 0.35;
  function komdu(t, s, long) {
    const up = ramp(t, HEAR, HEAR + 0.9, E.io), round = ramp(t, HEAR + 0.25, HEAR + 1.5, E.io);
    lens(film, t, { from: [mix(1.6, 1.0, s / long), 2.0, mix(15.6, 15.0, s / long)], to: [mix(-9.6, -9.0, round), mix(4.1, 4.7, up), -5], fov: 40, shake: 1 });
    light(-6, 2.5, -1, 16); props.goal.visible = false;
    const root = him({ x: -14.7, z: -1.6, yaw: 270, clip: 'lowerHead', time: mix(2.1, 0.35, up), blink: blinks(t, HEAR + 0.2, HEAR + 1.6), jaw: 0.3 * ramp(t, HEAR + 1.3, HEAR + 1.8) });
    neck(root, { turn: 112 * round, lift: 6 * round }); my.bird.on(t, crown.now(), { yaw: 60, size: 3.4 });
    const seen = at3(point('thorsedla', 'head'));
    for (const [n, [i, x, z]] of [[0, -5.3, 6.0], [7, -4.2, 6.9], [12, -3.2, 5.7], [3, -2.3, 6.8], [EGILL, -1.2, 7.4], [9, 0.1, 6.2], [2, 0.9, 7.6], [14, -6.4, 7.2]].entries()) kid(i, t, { x, z, yaw: 235 + 6 * (n % 3), at: seen, ...my.cheer(i, t, HEAR + 0.75 + 0.05 * n, 580, { high: 0.2 }) });
    return { sharp: mix(26, 22, round), aperture: 0.004, track: { meters: away([-9, 2, -5]), focus: round > 0.8 ? project(seen) : undefined } };
  }

  // ---- 76: the head, and the neck, and the neck, and the neck ---------------------------------------------------------------------------------------------------------------
  const HEAD_BY = w('halsinn', 2) + 0.75, PACE = 1.2;
  function hals(t, s, long) {
    const X = -14.7, z = -7.9, far = (t - HEAD_BY) * PACE, x = X - 7.9 + far, d = X - x; // d: how far ahead of his middle the picture is
    const y = keys(d, [[2.4, 4.5], [3.3, 4.75], [4.2, 5.2], [5.0, 5.75], [5.7, 6.35], [6.5, 6.95], [7.2, 7.35], [8.4, 7.5]]);
    lens(film, t, { from: [X, y + 0.1, 4.2], to: [X, y, -8], fov: 20.5, shake: 0.6 });
    light(X, 5, -8, 8);
    him({ x, z, yaw: 0, clip: 'walk', time: (far + 20) / 3.92 * 3.77, turn: 26 * hump(t, 579.8, 580.6, 581.3, 582.2), look: -3, blink: blinks(t, 580.95), jaw: 0.14 * hump(t, 580.2, 580.6, 581.6, 582) });
    my.bird.on(t, crown.now(), { yaw: 50, size: 3.4 });
    return { sharp: 11.6, aperture: 0.004, track: { meters: away([X, y, z]), focus: d > 6.4 ? project(at3(point('thorsedla', 'rightEye'))) : undefined } };
  }

  // ---- 77: they wait, and Egill is hungry -------------------------------------------------------------------------------------------------------------------------------------
  const BITE = M.munnur, CAUGHT = w('ekkiBorda', 0) + 0.12, SITS = [[0, -1.32], [7, -0.66], [EGILL, 0], [12, 0.66], [3, 1.34], [14, -1.98], [5, 2.0]];
  function nesti(t, s, long) {
    const near = ramp(t, 586.3, 587.6, E.io);
    lens(film, t, { from: [mix(1.0, 0.62, near), mix(1.12, 0.96, near), mix(5.6, 4.75, near)], to: [mix(0.1, 0.06, near), mix(0.85, 0.74, near), 1.6], fov: 27, shake: 0.8 });
    light(0, 1.6, -0.4, 6.5); setBench(); props.goal.visible = false;
    // his legs go by behind them
    const far = (t - 586.27) * 1.04; him({ x: -4.6 + far, z: -4.1, yaw: 0, clip: 'walk', time: (far + 2.2) / 3.92 * 3.77 });
    const me = { x: 0, y: 0, z: 1.66, yaw: 52 }, c = cos(rad(me.yaw)), sn = sin(rad(me.yaw)), own = (a, h, b) => V(me.x + a * c - b * sn, me.y + h, me.z + a * sn + b * c), cam = at3(camera.position);
    const open = ramp(t, 586.35, 586.75), takes = ramp(t, 586.72, 586.98), up = hump(t, 586.98, BITE - 0.05, CAUGHT + 0.95, 589.95), lets = ramp(t, 589.95, 590.2), scared = ramp(t, CAUGHT, CAUGHT + 0.12), shut = ramp(t, 590.2, 590.55);
    const box = own(0.2, 0.455, 0); props.lunchbox.place(box.x, box.y, box.z, { yaw: me.yaw, pitch: 5 }); props.lunchbox.open(E.back(open) * (1 - shut));
    const inBox = props.lunchbox.group.localToWorld(props.lunchbox.plum.clone()), grip = V(0.012, -0.055, 0), root = seated(EGILL, t, { ...me, sway: 0.2 });
    const h = headOf(EGILL), mouth = V(h.x + 0.225 * c, h.y - 0.06, h.z + 0.225 * sn), way = inBox.clone().sub(grip).lerp(mouth.clone().sub(grip), up).add(V(0, 0.05 * up * (1 - up) * 4, 0.05 * up * (1 - up) * 4));
    seated(EGILL, t, { ...me, sway: 0.2, at: [[at3(box), (1 - ramp(t, 586.95, 587.3)) + 0.9 * lets], [cam, scared * (1 - lets) + 0.02]], look: 6 * up * (1 - scared), tilt: 5 * scared * (1 - lets), touch: { left: { world: at3(own(0.17, 0.44, -0.13)), k: 1, elbow: [-0.3, -0.6, 0.6] }, right: takes > 0 ? { world: at3(way), k: takes * (1 - ramp(t, 590.2, 590.6)) } : null } });
    const hand = point('egill', 'rightHand').sub(grip).add(V(0, 0, 0.03)), held = takes >= 1 ? 1 - lets : 0, plum = inBox.clone().lerp(hand, held); props.plum.place(plum.x, plum.y, plum.z, { yaw: 40, roll: 8 * up });
    friends.face(0.75 * hump(t, BITE - 0.45, BITE - 0.1, CAUGHT, CAUGHT + 0.35), 0.2 + 0.8 * scared * (1 - 0.6 * lets), mix(0.8, 0.35 + 0.65 * ramp(t, CAUGHT + 0.7, CAUGHT + 1.2), scared));
    for (const [i, x] of SITS) if (i !== EGILL) { const glance = ramp(t, CAUGHT + 0.1 + 0.25 * chance(i), CAUGHT + 0.4 + 0.25 * chance(i)), side = x < 0 ? 1 : -1; seated(i, t, { x, z: 1.66, yaw: 90 + 5 * drift(1, i), swing: 14, at: glance > 0.01 ? [[[0, 0.95, 1.9], glance], [[x * 2, 1.0, 6], 1 - glance]] : [x * 2 + 2 * drift(t * 0.4, i), 0.9, 6], tilt: abs(x) < 1 ? 7 * side * (1 - glance) : 0 }); }
    return { sharp: camera.position.distanceTo(V(0.02, 0.9, 1.85)), aperture: 0.009, track: { meters: away([0, 0.8, 1.7]), focus: faceOf(EGILL), lock: ramp(t, CAUGHT, CAUGHT + 0.2) } };
  }

  // ---- 78 and 79: is my tail here? ---------------------------------------------------------------------------------------------------------------------------------------------
  function halinn(t, s, long) {
    const asks = w('halinnMinn', 0), says = w('neiEkki', 0), pan = ramp(t, 595.3, 597.0, E.io);
    lens(film, t, { from: [mix(-7.2, -7.8, pan), 1.75, 9.6], to: [mix(-0.4, -6.4, pan), mix(3.3, 2.7, pan), mix(-1.6, -2.6, pan)], fov: 46, shake: 1 });
    light(-1, 2.5, -2, 15); props.goal.visible = false;
    const root = him({ x: 0.6, z: -3.4, yaw: 0, time: t * 0.8, jaw: 0.9 * say.mouth('thorsedla', t), blink: blinks(t, 591.1, 593.6, 595.6) }), looks = ramp(t, 590.2, 591.5, E.io);
    neck(root, { turn: 148 * looks, lift: 4 + 2 * sin(t * 0.9) }); my.bird.on(t, crown.now(), { yaw: 150, size: 3.4 });
    const his = at3(point('thorsedla', 'head')), calls = hump(t, says - 0.15, says + 0.15, 596.1, 596.5), left = hump(t, says - 0.05, says + 0.4, says + 0.85, says + 1.2), talk = say.mouth('egill', t);
    kid(EGILL, t, { x: -5.75, z: 6.3, yaw: 20 + 60 * left, at: [[his, 1 - left], [[-12, 3, -3.4], left]], hands: { right: { up: 0.62 * calls, open: 1 }, left: { up: 0.62 * calls, open: 1 } } });
    friends.face(talk, 0.4 + 0.4 * calls, 0.9 - 0.3 * talk);
    for (const [i, x, z] of [[7, -3.4, 4.6], [12, -2.3, 3.9], [3, -1.2, 4.8], [0, 0, 4.1]]) kid(i, t, { x, z, yaw: 60, at: t < says ? his : [-9, 3, -3] });
    return { sharp: 6, aperture: 0.0015, track: { meters: away([0, 2, -2]), focus: t < says - 0.1 ? project(his) : faceOf(EGILL) } };
  }

  // ---- 80 and 81: eighteen children, and two buses -------------------------------------------------------------------------------------------------------------------------------
  const WIDE = { from: [0, 36, 95], near: 55, aim: 3.0 }, X0 = -10.85, KIDS = 3.7, NOSE = 10.99, TAIL = -11.01, ALL18 = [5, 9, 0, 14, 3, 7, 12, 1, EGILL, 16, 6, 10, 2, 13, 8, 11, 4, 15], NUMBER = M.atjan;
  const wide = (t, x, y, wideness) => lens(film, t, { from: [WIDE.from[0] + x, WIDE.from[1] + y, WIDE.from[2]], near: WIDE.near, to: [x, y, 0], fov: 2 * Math.atan(wideness / camera.aspect / 2 / hypot(WIDE.from[1], WIDE.from[2])) / rad(1), shake: 0.12 });
  function atjan(t, s, long) {
    const n = 17 * clamp((t - NUMBER[0]) / (NUMBER[17] - NUMBER[0])), head = X0 + (n + 0.5) * H, follow = ramp(t, 600.9, 602.2, E.io), out = ramp(t, NUMBER[14], NUMBER[17] + 0.4, E.io5);
    const size = mix(mix(26.5, 12.2, follow), 26.5, out), x = mix(mix(0, clamp(head + 1.6, -5.4, 6.2), follow), 0, out);
    wide(t, x, mix(mix(3.3, 1.0, follow), 3.3, out), size); light(x, 2, 1.5, 9 + size * 0.35); props.goal.visible = false;
    const done = ramp(t, NUMBER[17] + 0.2, NUMBER[17] + 0.8);
    him({ x: 2.5, z: 0, yaw: 0, time: 0.6 + 0.4 * sin(t * 0.7), turn: 18 + 14 * done, look: -4 - 8 * done, blink: blinks(t, 598.6, 602.8, 606.1, 610.2, 614.4, 617.9), jaw: 0.25 * done }); my.bird.on(t, crown.now(), { yaw: 60, size: 3.4 });
    my.row(t, { who: ALL18, x0: X0, z: KIDS, downs: NUMBER.map(at => at - 0.32), from: k => [X0 + (k + 1) * H + 7.6, 5.6 + 0.35 * (k % 2), 182], lead: (k, far) => far / 3.6 + 0.2, long: 0.85, at: [0, 1.5, 1.5], path: (k, off, down) => [[down - 0.5, X0 + (k + 1) * H + 0.85, KIDS + 0.55]], more: (i, k) => ({ look: -4 + 5 * drift(t + k, k), ...(done > 0 ? { hands: both({ up: done * (0.5 + 0.25 * sin(t * 9 + k)) }) } : {}) }) });
    return { sharp: 101, track: { meters: 25, numbers: NUMBER.flatMap((at, k) => (t >= at ? [my.under(k, X0, KIDS, mix(0.075, 0.05, max(1 - follow, out)))] : [])), ends: t > NUMBER[17] + 0.3 ? [project([X0, 0, KIDS]), project([X0 + 18 * H, 0, KIDS])] : undefined } };
  }
  function straetoar(t, s, long) {
    const [one, two] = M.straetoar; wide(t, 0, 3.55, 27); light(0, 2, 3, 18); props.goal.visible = false;
    const nods = hump(t, two + 0.2, two + 0.5, two + 0.9, two + 1.3);
    him({ x: 2.5, z: 0, yaw: 0, time: 0.6 + 0.4 * sin(t * 0.7), turn: 26, look: -14 - 6 * nods, blink: blinks(t, 621.7, 624.4), jaw: 0.2 * ramp(t, two, two + 0.4) }); my.bird.on(t, crown.now(), { yaw: 60, size: 3.4 });
    const Z = 7.9, stop = (at, long_) => { const k = clamp((at - t) / long_); return k * k * 0.5 + k * 0.5; }, a = 6 - 30 * stop(one, 2.4), b = -6 - 36 * stop(two, 2.9), dip = at => 0.35 * hump(t, at - 0.3, at - 0.05, at, at + 0.35);
    props.bus.visible = true; props.bus.position.set(a, 0, Z); props.bus2.place(b, 0, Z, { pitch: -dip(two) });
    for (const [i, x, z, yaw] of [[2, 12.6, 2.6, 175], [16, 13.2, 4.2, 185], [EGILL, 12.4, 5.6, 190], [0, -12.7, 2.8, 5], [7, -13.2, 4.4, -5]]) kid(i, t, { x, z, yaw, at: [x > 0 ? 8 : -8, 2, 6], ...my.cheer(i, t, two + 0.1, 626, { high: 0.16 }) });
    const near = ramp(t, two + 0.15, two + 0.6), top = 3.6;
    return { sharp: 101, track: { meters: 27, ends: [project([TAIL, 0, Z - 1.4]), project([NOSE, 0, Z - 1.4])], gaps: near > 0 ? [[...project([NOSE, top, Z]), ...project([12, top, Z]), near, 'stutt'], [...project([-12, top, Z]), ...project([TAIL, top, Z]), near, 'stutt']] : [] } };
  }

  // ---- 82 to 84: how heavy is he? A giant's seesaw ----------------------------------------------------------------------------------------------------------------------------
  // The seesaw lies with the children's end down. Egill sits on it; Þórseðla lays only his chin on the other end, ever so carefully, and Egill
  // goes up into the sky, where Flugeðla catches him. Then Þórseðla stands on his tray and children come leaping from all sides until it is level.
  const PIVOT = [-1, 1.5], DOWN = Math.asin((SEAT.high - 0.36) / -SEAT.left[0]) / rad(1), UP = Math.asin((SEAT.high - 0.36) / SEAT.right[1]) / rad(1), SEST = M.sest, LEVEL = M.jafnt, FLOW = M.streyma;
  const seesaw = tilt => { film.seesaw.position.set(0, -60, 0); props.goal.visible = false; film.dry(); props.giantSeesaw.place(PIVOT[0], 0, PIVOT[1]); props.giantSeesaw.tilt(tilt); return props.giantSeesaw.at; };
  const CHIN = { x: PIVOT[0] + SEAT.right[1] + 8.9, z: PIVOT[1] };
  function thungur(t, s, long) {
    const goes = clamp((t - SEST) / 0.34), tilt = goes <= 0 ? DOWN : t < SEST + 0.34 ? mix(DOWN, -UP, goes * goes) : -UP + 1.1 * exp(-(t - SEST - 0.34) * 6) * abs(sin((t - SEST - 0.34) * 15)), at = seesaw(tilt), whip = ramp(t, SEST + 0.12, 632.88, E.io);
    const talks = w('thungur', 5), sits = [talks + 1.5, talks + 1.95], place = at(-17.0, 0, SEAT.wide - 0.06), in_ = ramp(t, 625.87, talks + 1.4, E.io);
    lens(film, t, { from: [mix(-22.4, -23.4, in_), mix(3.4, 2.5, in_), mix(19.4, 14.6, in_)], to: [mix(mix(-0.4, -0.6, in_), -14.5, whip), mix(mix(2.6, 1.75, in_), 10.4, whip), mix(mix(-3.4, -3.2, in_), 5.0, whip)], fov: 34, shake: 1 + 3 * hump(t, SEST, SEST + 0.1, SEST + 0.3, SEST + 0.5) });
    light(-1, 3, 0, 29);
    // he: his head comes down, slowly, slowly
    const down = keys(t, [[626, 0.25], [talks + 0.4, 0.25], [SEST - 0.05, 2.5, E.io], [SEST + 0.32, 3.62, E.in], [633.4, 3.66]]);
    him({ x: CHIN.x, z: CHIN.z, yaw: 180, clip: 'lowerHead', time: down, blink: blinks(t, 627.2, 630.2) + ramp(t, SEST - 0.7, SEST - 0.4) * (1 - ramp(t, SEST + 0.05, SEST + 0.15)) * 0.7 }); my.bird.on(t, crown.now(), { yaw: 200, size: 3.4 });
    // Egill: runs to the low end, and sits down on its edge
    const his = at3(point('thorsedla', 'head')), fly = max(0, t - SEST - 0.26), spot = { x: place[0], y: place[1] - 0.235, z: place[2] + 0.17, yaw: 58 }, eye = at3(camera.position), path = [[talks - 0.05, -27.0, 13.2], [sits[0] - 0.05, spot.x + 0.17, spot.z + 0.3]];
    const wave = hump(t, 631.0, 631.25, 631.95, 632.2), shock = ramp(t, SEST + 0.05, SEST + 0.15), us_ = 0.8 * hump(t, 630.8, 631.0, 631.2, 631.45), look = [[his, 1 - us_], [eye, us_ + 0.01]];
    if (t < sits[0]) go(EGILL, t, path, { faces: 58, begin: -20, at: t < sits[0] - 0.4 ? [spot.x + 2, 1, spot.z] : his });
    else {
      const k = ramp(t, ...sits), low = () => seated(EGILL, t, { ...spot, y: spot.y + 15 * fly, seat: 0.37, knees: 84 - 40 * shock, apart: 8, swing: 10 * (1 - shock), sway: 0.4, at: look, hands: wave > 0 || shock > 0 ? { right: { up: 0.95 * max(wave, shock), open: 1 }, left: { up: 0.9 * shock, open: 1 } } : null });
      if (k < 1) cross(E.io(k), () => kid(EGILL, t, { x: spot.x + 0.17, z: spot.z + 0.3, y: 0, yaw: 58, at: his }), low); else low();
    }
    friends.face(0.9 * shock, 0.5 + 0.5 * shock, 1);
    for (const [n, [i, x, z]] of [[7, -7.6, 9.3], [12, -6.3, 8.8], [3, -5.2, 9.4], [14, -4.0, 8.9]].entries()) kid(i, t, { x, z, yaw: 200, at: t < SEST ? (t < 629 ? his : t < 630.6 ? at(-17, 1, 6) : his) : [spot.x, 12 * ramp(t, SEST, 632.9), 6], hands: both({ up: 0.8 * ramp(t, SEST + 0.1, SEST + 0.35), open: 1 }) });
    if (t > SEST + 0.3) my.dust(t, SEST + 0.33, { x: PIVOT[0] + SEAT.right[1], z: PIVOT[1], far: 4.5, long: 1.2, n: 22, size: 1.7, alpha: 0.4 });
    return { sharp: 11, aperture: 0.0015, track: { meters: away([-17, 1, 8]), focus: t > sits[0] && t < SEST ? faceOf(EGILL) : t < talks ? project(his) : undefined } };
  }
  // up in the sky: once round in the air, and onto Flugeðla's back
  const LEAN = 34;
  const CATCH = M.gripur, SPOT = [-15.5, 17.6, 3.0]; let caught = null;
  function upp(t, s, long) {
    const at = seesaw(-UP);
    him({ x: PIVOT[0] + 11.5, y: at(11.5)[1], z: PIVOT[1], yaw: 180, pitch: UP, time: 1, look: 24 });
    // she comes from the left and below, leans over so that we see her back, and carries on to the right with him
    const S = o => she.pose({ clip: t < CATCH - 0.45 ? 'fly' : 'glide', time: t < CATCH - 0.45 ? t * 1.7 : 1.2 + 0.3 * sin(t * 3), ...o });
    const hers = t_ => { const dive = CATCH - t_, after = max(0, -dive); return { x: SPOT[0] - 8.6 * dive, y: SPOT[1] - 1.15 - (dive > 0 ? 1.5 * dive : 0) - 0.55 * hump(t_, CATCH, CATCH + 0.16, CATCH + 0.22, CATCH + 0.7) + 1.1 * after * after, z: SPOT[2] + 1.0 * dive, yaw: 4, pitch: dive > 0 ? 9 : 9 * exp(-after * 3) + 6 * after, roll: LEAN * ramp(t_, CATCH - 0.5, CATCH) + 5 * sin(t_ * 3), look: dive > 0.1 ? 26 : 4, turn: 14 * hump(t_, CATCH + 0.15, CATCH + 0.4, 636, 637) }; };
    const seatOf = o => { friends.pose('egill', { x: 0, z: 0, clip: 'sit', time: t, ...o }); return point('egill', 'seat'); };
    if (!caught) { S(hers(CATCH)); const saddle = point('flugedla', 'saddle'), seat = seatOf({ yaw: 4 }); caught = [saddle.x - seat.x, saddle.y - seat.y, saddle.z - seat.z]; }
    const h_ = hers(t), on = t >= CATCH ? 1 : 0, after = max(0, t - CATCH), top = CATCH - 0.34, y = caught[1] + 4.5 * 0.34 * 0.34 - 4.5 * (top - t) ** 2; S(h_);
    const rides = () => { const saddle = point('flugedla', 'saddle'), o = { yaw: h_.yaw, pitch: h_.pitch, roll: h_.roll * 0.75 }, seat = seatOf(o); return kid(EGILL, t, { x: saddle.x - seat.x, y: saddle.y - seat.y + 0.02, z: saddle.z - seat.z, ...o, clip: 'sit', time: t, sway: 0.3, at: [[at3(camera.position), 0.8]], hands: both({ up: ramp(t, CATCH + 0.12, CATCH + 0.36) * (0.85 + 0.12 * sin(t * 14)), open: 1 }) }); };
    const turn = clamp((t - 632.93) / (CATCH - 0.08 - 632.93)), flies = () => { const a_ = 360 * E.io(turn), c = 0.6, r_ = rad(a_), root = kid(EGILL, t, { x: caught[0] + c * sin(r_), y: y + c - c * cos(r_), z: caught[2], yaw: 4, pitch: a_, sway: 0, look: 8, hands: both({ up: 0.62 + 0.2 * sin(t * 17), open: 1 }) }); for (const [side, s_] of [['Left', -1], ['Right', 1]]) { bend(root, `${side}UpperLeg`, 0, -s_ * 12, 26 + 26 * sin(t * 15 + s_ * 1.6)); bend(root, `${side}LowerLeg`, 0, 0, -30 - 20 * sin(t * 15 + s_ * 1.6 + 1)); } return root; };
    const follow = 5.4 * after, seen = E.io(clamp((t - 632.93) / 1.2)); lens(film, t, { from: [-12.9 + 0.6 * follow, mix(y + 0.9, caught[1] - 0.5, seen), 12.4], to: [caught[0] + 1.0 + follow, mix(y + 0.7, caught[1] + 1.0 + 0.5 * after, seen), SPOT[2]], fov: 41, shake: 1.4 + 2 * hump(t, CATCH, CATCH + 0.05, CATCH + 0.12, CATCH + 0.4) });
    light(caught[0], y, SPOT[2], 9);
    if (on) rides(); else flies();
    friends.face(mix(0.9, 0.8, on), 1, 1);
    return { sharp: 11, aperture: 0.003, track: { meters: away(SPOT), focus: t > CATCH + 0.1 ? faceOf(EGILL) : undefined } };
  }

  // seven hundred children: where each stands, when it is there, and by which way it comes
  const TRAY = (() => { const list = []; for (let a = 0; a < 30; a++) for (let b = 0; b < 27; b++) list.push([SEAT.left[0] + 0.3 + a * 0.425 + (b % 2) * 0.2, -6.15 + b * 0.473]); return list; })(), HERE = [[EGILL, -17.6, 6.0], [7, -16.5, 6.05], [12, -15.3, 5.95], [0, -14.2, 6.05], [3, -13.0, 6.0], [14, -11.8, 5.95], [5, -10.7, 6.05], [1, -9.5, 6.0], [9, -8.4, 6.0], [10, -7.2, 6.05]];
  const CROWD = TRAY.map(([x, z], n) => ({ x: x + 0.1 * (chance(n) - 0.5), z: z + 0.1 * (chance(n + 0.5) - 0.5), late: chance(n * 1.7 + 3) })).filter(({ x, z }) => !HERE.some(([, a, b]) => hypot(x - a, z - b) < 0.62)).sort((a, b) => a.late - b.late).slice(0, 690).map((c, n) => {
    const share = n / 690, there = mix(FLOW + 0.95, LEVEL - 0.1, share ** 0.8), mid = Math.atan2(c.z, c.x + 12) + (chance(n + 40) - 0.5) * 1.3; let a = mid; if (abs(a) < 0.95) a = a < 0 ? -0.95 - 0.5 * chance(n + 9) : 0.95 + 0.5 * chance(n + 9); // nobody comes over the plank
    const edge = 1 / max(abs(cos(a)) / 6.5, abs(sin(a)) / 6.5), jump = edge + 2.4 + 1.2 * chance(n + 60), far = 34 + 8 * chance(n + 70);
    return { ...c, there, long: 0.85 + 0.3 * chance(n + 80), off: [-12 + jump * cos(a), jump * sin(a)], from: [-12 + far * cos(a), far * sin(a)], fast: 5.2 + 1.6 * chance(n + 90), face: a, who: Math.floor(chance(n * 2.3 + 11) * 13), size: 0.92 + 0.14 * chance(n + 100), n };
  });
  const come = t => { let k = 0; for (const c of CROWD) if (t >= c.there) k++; return k; };
  const SINK = t => { if (t >= LEVEL) return 0.55 * exp(-(t - LEVEL) * 2.4) * sin((t - LEVEL) * 7); const k = clamp((t - FLOW - 1.0) / (LEVEL - FLOW - 1.0)); return -UP * (1 - k ** 1.35); };
  /** The children on their way and on the tray at t. `yay(x, z)`: 0 to 1, how much one there cheers. */
  function swarm(t, at, yay) {
    const C = props.crowd, [px, pz] = PIVOT; C.begin();
    for (const c of CROWD) {
      const { n } = c, take = c.there - c.long;
      if (t >= c.there) { const joy = yay(c.x, c.z, n), hop = joy > 0.35 ? 0.16 * abs(sin(t * 6.2 + n * 1.9)) * joy : 0, land = 0.1 * hump(t, c.there, c.there + 0.08, c.there + 0.1, c.there + 0.3), p = at(c.x, 0, c.z), pose = joy > 0.35 ? [C.UP, C.UP, C.WAVE, C.FIST][n % 4] : C.STAND; C.add(c.who, pose, p[0], p[1] + hop - land, p[2], 20 + 70 * chance(n + 5) + 8 * sin(t + n), c.size); continue; }
      const way_ = hypot(c.off[0] - c.from[0], c.off[1] - c.from[1]), yaw = Math.atan2(c.z - c.off[1], c.x - c.off[0]) / rad(1);
      if (t >= take) { const k = (t - take) / c.long, p = at(c.x, 0, c.z), up = 1.6 + 2.6 * chance(n + 21); C.add(c.who, C.UP, mix(px + c.off[0], p[0], k), mix(0, p[1], k) + 4 * up * k * (1 - k), mix(pz + c.off[1], p[2], k), yaw, c.size); continue; }
      const left = (take - t) * c.fast; if (left > way_) continue; const k = 1 - left / way_, run = left / 1.5 + n * 0.37; C.add(c.who, Math.floor(((run % 1) + 1) % 1 * C.RUN), px + mix(c.from[0], c.off[0], k), 0.05 * abs(sin(run * 2 * PI)), pz + mix(c.from[1], c.off[1], k), Math.atan2(c.off[1] - c.from[1], c.off[0] - c.from[0]) / rad(1), c.size);
    }
    C.done();
  }
  /** He on his tray, standing as it lies. */
  const onTray = (tilt, at, o) => { const p = at(11.7); return him({ x: p[0], y: p[1], z: p[2], yaw: 180, pitch: -tilt, ...o }); };
  function fleiri(t, s, long) {
    const tilt = SINK(t), at = seesaw(tilt), wide_ = ramp(t, FLOW - 0.5, FLOW + 1.3, E.io), oops = w('fleiri', 0);
    lens(film, t, { from: [mix(-22.5, -2.2, wide_), mix(5.6, 10.4, wide_), mix(14.5, 43, wide_)], to: [mix(-11, 0.6, wide_), mix(4.9, 3.7, wide_), mix(0, 0, wide_)], fov: mix(38, 36.5, wide_), shake: 1 + 0.8 * hump(t, FLOW + 0.4, FLOW + 1.4, LEVEL, LEVEL + 1) });
    light(mix(-10, 0, wide_), 3, 1, mix(20, 29, wide_));
    onTray(tilt, at, { time: t * 0.8, look: mix(-6, -12, wide_), turn: 8 * drift(t * 0.5, 3), blink: blinks(t, 635.9, 638.6, 641.2) }); my.bird.on(t, crown.now(), { yaw: 120, size: 3.4 });
    // Egill alone on the high end, and Flugeðla on her way again
    const p = at(-17.6, 0, 6.0), shrug = hump(t, oops, oops + 0.25, 636.6, 637.0), glad = ramp(t, FLOW + 0.4, FLOW + 0.8), his = [PIVOT[0] + 4, 7.4, PIVOT[1]];
    kid(EGILL, t, { x: p[0], y: p[1] + (t > FLOW + 1 ? 0.12 * abs(sin(t * 6)) : 0), z: p[2], yaw: 35, at: [[his, 1 - shrug - 0.4 * glad], [at3(camera.position), shrug], [[-24, 0, 14], 0.4 * glad]], tilt: 6 * shrug, hands: both({ open: max(shrug, 0.01), up: 0.25 * shrug + 0.75 * glad }) }); friends.face(0, 0.4 + 0.5 * shrug, 0.5 + 0.5 * glad);
    const f = t - 635.23; if (f < 3.4) she.pose({ x: -14.5 + 5.6 * f, y: 6.9 + 0.75 * f, z: -1.5 - 6.4 * f, yaw: -49, pitch: 7, roll: -8, clip: 'fly', time: t * 1.6 });
    HERE.slice(1).forEach(([i, x, z], n) => { const there = FLOW + 0.7 + 0.22 * n, q = at(x, 0, z), k = clamp((t - there + 0.8) / 0.8); if (k <= 0) go(i, t, [[there - 2.6, PIVOT[0] + x - 2, 19 + n], [there - 0.8, PIVOT[0] + x - 0.4, 11.0]], { faces: -90 }); else kid(i, t, { x: mix(PIVOT[0] + x - 0.4, q[0], k), y: q[1] * k + 4 * 2.0 * k * (1 - k) + (k >= 1 ? 0.12 * abs(sin(t * 6 + n)) : 0), z: mix(11.0, q[2], k), yaw: k < 1 ? -90 : 70, hands: both({ up: k < 1 ? 0.9 : 0.8, open: 1 }) }); });
    swarm(t, at, (x, z, n) => (chance(n + 7) < 0.55 ? 1 : 0));
    const n = come(t) + HERE.length; return { sharp: mix(12, 41, wide_), aperture: 0.002, track: { meters: away([-1, 2, 0]), crowd: t > FLOW ? n : undefined, focus: t < FLOW ? faceOf(EGILL) : undefined } };
  }
  function sjohundrud(t, s, long) {
    const tilt = SINK(t), at = seesaw(tilt), up = ramp(t, 643.4, 646.6, E.io), out = ramp(t, 646.6, 649.7, E.io);
    const wave = x => { const u = ((t - 643.0) * 0.55 - (x + 18.5) / 13 * 0.55) % 1; return hump(u < 0 ? u + 1 : u, 0, 0.12, 0.3, 0.46); };
    lens(film, t, { from: mix(mix([-22.6, 3.9, 14.4], [-18.6, 8.6, 17.6], up), [1.8, 10.6, 43.5], out), to: mix(mix([-10.4, 2.9, 1.0], [-11.9, 2.3, 1.0], up), [0.9, 3.9, 0], out), fov: mix(mix(38, 37, up), 36.5, out), shake: 0.9 });
    light(mix(-9, 1, out), 3, 1, mix(17, 29, out));
    onTray(tilt, at, { time: t * 0.8, look: -12 + 10 * hump(t, 646.6, 647.4, 649, 650), turn: 6 * drift(t * 0.5, 3), blink: blinks(t, 643.6, 647.3, 649.4), jaw: 0.25 * ramp(t, LEVEL + 0.2, LEVEL + 0.7) }); my.bird.on(t, crown.now(), { yaw: 120, size: 3.4 });
    HERE.forEach(([i, x, z], n) => { const q = at(x, 0, z), k = wave(x), hop = 0.2 * abs(sin(t * 6.2 + n * 1.4)) * max(k, hump(t, LEVEL, LEVEL + 0.2, LEVEL + 1.4, LEVEL + 1.8)); kid(i, t, { x: q[0], y: q[1] + hop, z: q[2], yaw: 82, at: at3(camera.position), hands: both({ up: max(0.96 * k, 0.9 * hump(t, LEVEL, LEVEL + 0.2, LEVEL + 1.4, LEVEL + 1.8)), open: 1 }) }); }); friends.face(0.3, 0.5, 1);
    swarm(t, at, (x, z, n) => max(wave(x), chance(n + 7) < 0.42 ? 0.6 : 0, hump(t, LEVEL, LEVEL + 0.2, LEVEL + 1.2, LEVEL + 1.7)));
    return { sharp: mix(mix(10, 16, up), 42, out), aperture: 0.002, track: { meters: away([-1, 2, 0]), crowd: min(700, come(t) + HERE.length), focus: t > 644.4 && t < 645.9 ? faceOf(EGILL) : undefined } };
  }

  // ---- 85: his footprint ------------------------------------------------------------------------------------------------------------------------------------------------------------
  // The old world, a bank of wet clay. His left hind foot comes down in it, goes on, and Egill walks into the print with his lunch and sits
  // down in it as in a bath.
  const SPOR = M.spor, CLAY = [-2.6, -6.4], LAND = 3.775, STRIDE = 1.42, LIFTS = SPOR + 2.38 / STRIDE, DEEP = 0.27; let hind = null, bare = null;
  /** No plants and rocks round the clay and between it and us. */
  const weed = () => {
    if (!bare) { bare = []; film.old.group.traverse(o => { if (!o.isInstancedMesh || !o.count || !o.visible) return; const full = o.instanceMatrix.array.slice(), less = full.slice(); for (let i = 0; i < o.count; i++) { const x = full[i * 16 + 12] - CLAY[0], z = full[i * 16 + 14] - CLAY[1]; if (hypot(x, z) < 4.6 || (abs(x) < 5.4 && z > -1.5 && z < 9)) less.fill(0, i * 16, i * 16 + 16); } bare.push([o, full, less]); }); }
    const lay = n => { for (const one of bare) { one[0].instanceMatrix.array.set(one[n]); one[0].instanceMatrix.needsUpdate = true; } }; lay(2); film.later(() => lay(1));
  };
  function spor(t, s, long) {
    evening(film, { fill: 0.95, sun: 1.3 }); weed();
    const [cx, cz] = CLAY, down = ramp(t, SPOR - 0.12, SPOR + 0.04, E.in), top = props.clay.place(cx, cz, down * (0.97 + 0.03 * ramp(t, SPOR, SPOR + 0.4)), 180), floor = top - DEEP, up = ramp(t, LIFTS - 0.3, LIFTS + 1.3, E.io), near = ramp(t, 655.2, 658.6, E.io);
    lens(film, t, { from: mix(mix([cx + 1.9, top + 0.85, cz + 6.6], [cx + 0.5, top + 3.7, cz + 3.6], up), [cx + 0.35, top + 2.35, cz + 2.95], near), to: mix(mix([cx - 0.3, top + 1.15, cz], [cx + 0.02, top + 0.05, cz], up), [cx, top + 0.18, cz - 0.02], near), fov: mix(41, 35, up), shake: 1 + 5 * hump(t, SPOR - 0.02, SPOR + 0.06, SPOR + 0.16, SPOR + 0.55) });
    light(cx, 2.2, cz, mix(9, 5, up));
    // he: walks to the left, and this one foot of his lands in the middle of the clay
    const tau = LAND + STRIDE * (t - SPOR), v = 3.92 / 3.77 * STRIDE, walk = o => him({ clip: 'walk', yaw: 180, ...o });
    if (!hind) { const root = walk({ x: 0, z: 0, time: LAND }); hind = root.getObjectByName('BackFootL').getWorldPosition(V(0, 0, 0)); }
    const y = floor + DEEP * (1 - down * (1 - ramp(t, LIFTS - 0.02, LIFTS + 0.22)));
    if (t < LIFTS + 6) walk({ x: cx - hind.x + 0.12 - v * (t - SPOR), y, z: cz - hind.z, time: tau });
    if (t > SPOR) for (let i = 0; i < 26; i++) { // clay thrown up round the foot
      const a = i * 2.4, q = (t - SPOR) / (0.45 + 0.35 * chance(i)); if (q >= 1) continue; const d = 0.75 + (0.5 + 0.9 * chance(i + 40)) * q, h = (0.5 + 0.9 * chance(i + 70)) * 4 * q * (1 - q);
      wind.leaf(cx + d * cos(a), top + 0.05 + h, cz + d * 0.85 * sin(a), 0.05 + 0.05 * chance(i + 9), [t * 9 + i, i, t * 7], ['#5a3c26', '#6d4a30', '#7c5839'][i % 3]);
    }
    // Egill: walks in from the right, steps down, sits, opens the box
    const IN = [653.2, 654.75], sits = [654.95, 655.4], opens = ramp(t, 656.25, 656.65), takes = ramp(t, 656.55, 656.85), me = { x: cx - 0.02, y: floor + 0.03, z: cz - 0.3, yaw: 74 }, c = cos(rad(me.yaw)), sn = sin(rad(me.yaw)), own = (a, h, b) => V(me.x + a * c - b * sn, me.y + h, me.z + a * sn + b * c), cam = at3(camera.position), box = own(0.31, 0.235, 0);
    if (t > IN[0] - 0.1) {
      const k = ramp(t, ...sits), ground = (x, z) => top + (abs(x - cx) < 1.5 ? props.clay.print(cx - x, cz - z, 1) : 0) + 0.02;
      const come = () => { const p = way(t, [[IN[0], cx + 5.2, cz + 0.9], [IN[1], me.x + 0.12, me.z + 0.16]], { faces: me.yaw, begin: 190, soft: 0.3 }); return go(EGILL, t, [[IN[0], cx + 5.2, cz + 0.9], [IN[1], me.x + 0.12, me.z + 0.16]], { faces: me.yaw, begin: 190, soft: 0.3, y: ground(p.x, p.z), at: [[[cx, top, cz], 0.8 * (1 - ramp(t, 654.6, 654.9))], [cam, ramp(t, 654.7, 655)]], running: { hands: { left: { open: 0 } } } }); };
      const bites = [657.35, 658.45], bite = bites.reduce((m, b) => max(m, hump(t, b - 0.35, b - 0.05, b + 0.05, b + 0.4)), 0), n = t < bites[0] ? 0 : t < bites[1] ? 1 : 2, chew = t > bites[0] ? 0.16 * abs(sin((t - bites[0]) * 9)) * (1 - bite) : 0;
      const rest = () => seated(EGILL, t, { ...me, seat: 0.1, knees: 20, apart: 9, sway: 0.3 });
      if (k <= 0) { come(); const hand = point('egill', 'leftHand'); props.oldBox.place(hand.x, hand.y - 0.11, hand.z, { yaw: 10, roll: 0 }); props.oldBox.open(0); }
      else {
        const h = (rest(), headOf(EGILL)), mouth = V(h.x + 0.235 * c, h.y - 0.075, h.z + 0.235 * sn), inBox = own(0.29, 0.31, 0.05), hold = own(0.27, 0.44, 0.12), hand = inBox.clone().lerp(hold, ramp(t, 656.75, 657.0)).lerp(mouth, bite);
        const low = () => seated(EGILL, t, { ...me, seat: 0.1, knees: 20, apart: 9, sway: 0.3, at: [[at3(box), ramp(t, 655.9, 656.2) * (1 - ramp(t, 656.8, 657.1))], [cam, (t < 656.2 ? 1 - ramp(t, 655.9, 656.2) : ramp(t, 657.5, 657.8) * (1 - 0.8 * bite)) + 0.02]], look: 6 * bite, touch: k >= 1 ? { left: { world: at3(own(0.28, 0.23, -0.13)), k: ramp(t, 655.4, 655.7), elbow: [-0.3, -0.6, 0.6] }, right: takes > 0 ? { world: at3(hand.clone().add(V(-0.02, -0.03, 0))), k: takes } : null } : null });
        if (k < 1) cross(E.io(k), come, low); else low();
        const lap = ramp(t, 655.15, 655.45, E.io), left = point('egill', 'leftHand'); props.oldBox.place(mix(left.x, box.x, lap), mix(left.y - 0.11, box.y, lap), mix(left.z, box.z, lap), { yaw: mix(10, me.yaw, lap), pitch: 4 * lap }); props.oldBox.open(E.back(opens));
        if (takes > 0) { const right = point('egill', 'rightHand'), at_ = inBox.clone().lerp(right.add(V(0.02 * c, 0.03, 0.02 * sn)), takes); props.lunchBread.place(at_.x, at_.y, at_.z, { yaw: me.yaw + 200, roll: 12 }); props.lunchBread.bites(n); }
      }
      friends.face(max(0.85 * hump(t, bites[0] - 0.3, bites[0] - 0.08, bites[0], bites[0] + 0.12), 0.85 * hump(t, bites[1] - 0.3, bites[1] - 0.08, bites[1], bites[1] + 0.12), chew), 0.5, 1);
    }
    return { sharp: camera.position.distanceTo(V(cx, top + 0.4, cz)), aperture: 0.005, track: { meters: away([cx, top, cz]), old: true, focus: t > 655 ? faceOf(EGILL) : undefined } };
  }

  // ---- 86: his photograph -------------------------------------------------------------------------------------------------------------------------------
  const CLICK = say.click.thorsedla, CLASS = [[4, -5.0, 10.4], [9, -4.2, 9.9], [0, -3.35, 10.5], [12, -2.5, 10.0], [2, -1.65, 10.6], [EGILL, 1.35, 10.9], [7, 2.2, 10.3], [14, 3.0, 10.7], [3, 3.85, 10.1], [16, 4.65, 10.6], [6, 5.5, 10.2]];
  function smellurT(t, s, long) {
    const k = s / long, on = w('metThorsedla', 2), snap = ramp(t, on - 0.05, on + 0.35);
    lens(film, t, { from: [mix(2.6, 2.9, k), mix(2.3, 2.7, k), mix(27.0, 28.6, k)], to: [-1.2, 4.25, 0], fov: 32, shake: 0.7 * (1 - 0.7 * snap) });
    light(-1, 3, -2, 17);
    const eye = at3(camera.position);
    him({ x: -0.6, z: -1.2, yaw: 20, time: 1.2 + 0.3 * sin((t - CLICK) * 0.8), turn: mix(16, 34, snap), look: -10 - 6 * snap, blink: blinks(t, 659.6) });
    my.bird.on(t, crown.now(), { yaw: 70, size: 3.4 });
    props.goal.visible = false;
    // the largest until now looks up at him, and Flugeðla comes past behind his back
    friends.pose('gramedla', { x: 14.2, z: -5.2, yaw: 192, clip: 'idle', time: t * 0.9, look: 16, turn: -14 + 30 * snap, blink: blinks(t, 660.9) });
    const g = t - CLICK; she.pose({ x: -9.4 + 0.9 * g, y: 10.9 - 0.3 * g + 0.05 * sin(t * 1.7), z: -9 + 1.2 * g, yaw: 58, roll: 8 + 3 * sin(t * 0.9), clip: 'glide', time: t * 0.8, look: -6 });
    CLASS.forEach(([i, x, z], n) => { const c = on + 0.045 * n; kid(i, t, { x, z, yaw: 90 - x * 2.2, at: eye, tilt: 5 * snap * (n % 2 ? 1 : -1), ...my.strike(n + 2, ramp(t, c - 0.05, c + 0.28)) }); });
    friends.face(0.12 * snap, 0.4, 1);
    return { sharp: 26, aperture: 0.004, glare: hump(t, CLICK - 0.02, CLICK + 0.02, CLICK + 0.05, CLICK + 0.4), track: { meters: away([0, 1.4, -1]), focus: project(at3(point('thorsedla', 'rightEye'))), lock: snap } };
  }

  return { kennari, komdu, hals, nesti, halinn, atjan, straetoar, thungur, upp, fleiri, sjohundrud, spor, smellurT };
}

// Part 8 of the script, Þórseðla (lines 74-86): a head in the window on the second floor, a neck that goes on and on, eighteen children
// lie down beside him, two buses, a giant's seesaw with seven hundred children, a footprint with room for a lunch, his photograph.
// Shots as in hluti1.js.
import * as T from 'three';
import { V, E, bend, chance, clamp, drift, hump, keys, lens, mix, ramp, way } from './leikur.js';
import { topAt } from '../gamli.js';
import { EGILL, company } from './hluti1.js';
import { flyer } from './flugedla.js';
import { crew, evening } from './vinir.js';
import { horned } from './mosi.js';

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
    const me = { x: 0, y: -0.03, z: 1.72, yaw: 84 }, c = cos(rad(me.yaw)), sn = sin(rad(me.yaw)), own = (a, h, b) => V(me.x + a * c - b * sn, me.y + h, me.z + a * sn + b * c), cam = at3(camera.position);
    const open = ramp(t, 586.35, 586.75), takes = ramp(t, 586.72, 586.98), up = hump(t, 586.98, BITE - 0.05, CAUGHT + 0.95, 589.95), lets = ramp(t, 589.95, 590.2), scared = ramp(t, CAUGHT, CAUGHT + 0.12), shut = ramp(t, 590.2, 590.55);
    const box = own(0.235, 0.475, 0); props.lunchbox.place(box.x, box.y, box.z, { yaw: me.yaw, pitch: 5 }); props.lunchbox.open(E.back(open) * (1 - shut));
    const inBox = props.lunchbox.group.localToWorld(props.lunchbox.plum.clone()), grip = V(0.012, -0.055, 0), root = kid(EGILL, t, { ...me, clip: 'sit', sway: 0.2 });
    const h = headOf(EGILL), mouth = V(h.x + 0.185 * c, h.y - 0.045, h.z + 0.185 * sn), way = inBox.clone().sub(grip).lerp(mouth.clone().sub(grip), up).add(V(0, 0.05 * up * (1 - up) * 4, 0.05 * up * (1 - up) * 4));
    kid(EGILL, t, { ...me, clip: 'sit', sway: 0.2, at: [[at3(box), (1 - ramp(t, 586.95, 587.3)) + 0.9 * lets], [cam, scared * (1 - lets) + 0.02]], look: 6 * up * (1 - scared), tilt: 5 * scared * (1 - lets), touch: { left: { world: at3(own(0.2, 0.44, -0.13)), k: 1, elbow: [-0.3, -0.6, 0.6] }, right: takes > 0 ? { world: at3(way), k: takes * (1 - ramp(t, 590.2, 590.6)) } : null } });
    const hand = point('egill', 'rightHand').sub(grip).add(V(0, 0, 0.03)), held = takes >= 1 ? 1 - lets : 0, plum = inBox.clone().lerp(hand, held); props.plum.place(plum.x, plum.y, plum.z, { yaw: 40, roll: 8 * up });
    friends.face(0.75 * hump(t, BITE - 0.45, BITE - 0.1, CAUGHT, CAUGHT + 0.35), 0.2 + 0.8 * scared * (1 - 0.6 * lets), mix(0.8, 0.35 + 0.65 * ramp(t, CAUGHT + 0.7, CAUGHT + 1.2), scared));
    for (const [i, x] of SITS) if (i !== EGILL) { const glance = ramp(t, CAUGHT + 0.1 + 0.25 * chance(i), CAUGHT + 0.4 + 0.25 * chance(i)), side = x < 0 ? 1 : -1; kid(i, t, { x, y: -0.03, z: 1.72, yaw: 90, clip: 'sit', at: glance > 0.01 ? [[[0, 0.95, 1.9], glance], [[x * 2, 1.0, 6], 1 - glance]] : [x * 2 + 2 * drift(t * 0.4, i), 0.9, 6], tilt: abs(x) < 1 ? 7 * side * (1 - glance) : 0 }); }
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
    kid(EGILL, t, { x: -5.1, z: 4.0, yaw: 20 + 60 * left, at: [[his, 1 - left], [[-12, 3, -3.4], left]], hands: { right: { up: 0.62 * calls, open: 1 }, left: { up: 0.62 * calls, open: 1 } } });
    friends.face(talk, 0.4 + 0.4 * calls, 0.9 - 0.3 * talk);
    for (const [i, x, z] of [[7, -3.6, 5.2], [12, -2.6, 4.5], [3, -1.5, 5.4], [0, -0.4, 4.7]]) kid(i, t, { x, z, yaw: 60, at: t < says ? his : [-9, 3, -3] });
    return { sharp: mix(9, 7, 0.5), aperture: 0.002, track: { meters: away([0, 2, -2]), focus: t < says - 0.1 ? project(his) : faceOf(EGILL) } };
  }

  // ---- 80 and 81: eighteen children, and two buses -------------------------------------------------------------------------------------------------------------------------------
  const WIDE = { from: [0, 36, 95], near: 55, aim: 3.0 }, X0 = -10.85, KIDS = 3.7, NOSE = 10.99, TAIL = -11.01, ALL18 = [5, 9, 0, 14, 3, 7, 12, 1, EGILL, 16, 6, 10, 2, 13, 8, 11, 4, 15], NUMBER = M.atjan;
  const wide = (t, x, y, wideness) => lens(film, t, { from: [WIDE.from[0] + x, WIDE.from[1] + y, WIDE.from[2]], near: WIDE.near, to: [x, y, 0], fov: 2 * Math.atan(wideness / camera.aspect / 2 / hypot(WIDE.from[1], WIDE.from[2])) / rad(1), shake: 0.12 });
  function atjan(t, s, long) {
    const n = keys(t, [[NUMBER[0], 0], ...NUMBER.slice(1).map((at, i) => [at, i + 1])]), head = X0 + (n + 0.5) * H, follow = ramp(t, 600.9, 602.2, E.io), out = ramp(t, NUMBER[14], NUMBER[17] + 0.4, E.io5);
    const size = mix(mix(25.5, 12.2, follow), 25.5, out), x = mix(mix(0, clamp(head + 1.6, -5.4, 6.2), follow), 0, out);
    wide(t, x, mix(mix(4.0, 2.15, follow), 4.0, out), size); light(x, 2, 1.5, 9 + size * 0.35); props.goal.visible = false;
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

  return { kennari, komdu, hals, nesti, halinn, atjan, straetoar, smellurT };
}

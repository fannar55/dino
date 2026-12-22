// Part 3 of the script, Kambeðla (lines 21-31): plates behind the bicycle shed, six children beside her, a plate like a school desk, the
// tail with its four spikes, a hungry one in the old world, a brain the size of a plum, and her photograph. Shots as in hluti1.js.
import * as T from 'three';
import { V, E, bend, chance, clamp, cross, drift, hump, keys, lens, mix, ramp } from './leikur.js';
import { EGILL, company } from './hluti1.js';
import { flyer } from './flugedla.js';
import { LONG_LENS, crew } from './vinir.js';
import { topAt } from '../gamli.js';

const { sin, cos, PI, max } = Math, rad = d => d * PI / 180;

/** What the later parts need of her too: her tail low, her tail in a swing, the tips of her spikes. */
export function thagomizer(my) {
  const TIPS = [[-4.26, 2.42, 0.16], [-4.23, 2.26, -0.45], [-4.14, 1.93, 0.56], [-4.0, 1.93, -0.81]], FEET = [[-3.66, 1.83, 0.1], [-3.68, 1.74, -0.36], [-3.68, 1.66, 0.28], [-3.66, 1.7, -0.5]];
  const tips = TIPS.map(at => my.pin('kambedla', 'Tail6', at)), feet = FEET.map(at => my.pin('kambedla', 'Tail6', at));
  return {
    learn() { for (const p of [...tips, ...feet]) p.learn(); }, tips: () => tips.map(p => p.now()), feet: () => feet.map(p => p.now()),
    /** Down towards the ground, `k` 0 to 1; the spikes keep their slope. */
    low(root, k) { if (k) for (const [n, d] of [['Tail1', 17], ['Tail2', 18], ['Tail3', 6], ['Tail4', -11], ['Tail5', -16], ['Tail6', -10]]) bend(root, n, 0, 0, d * k); },
    /** Swung to a side: `a` degrees all in all, the tip after the root by `whip` (degrees, the bend of its last part). */
    swing(root, a, whip = 0) { ['Tail1', 'Tail2', 'Tail3', 'Tail4', 'Tail5', 'Tail6'].forEach((n, i) => bend(root, n, 0, a * [0.24, 0.22, 0.18, 0.14, 0.12, 0.1][i] + whip * [-0.1, 0, 0.15, 0.25, 0.35, 0.35][i], 0)); },
  };
}

export function kambedla(film, say, us = company(film, say)) {
  const { stage, friends, pupils, props, light, project, xrays } = film;
  const { kid, go, leap, both, away, headOf, H } = us, { camera } = stage;
  const she = flyer(film), my = crew(film, us), tail = thagomizer(my), w = say.word;
  const kamb = o => friends.pose('kambedla', { clip: 'idle', ...o });
  const onPlate = (t, o = {}) => my.bird.on(t, friends.point('kambedla', 'plate2'), { yaw: 60, size: 2.2, ...o });
  const point = (name, key) => friends.point(name, key).clone(), at3 = v => v.toArray();

  // ---- 21: something behind the bicycle shed ------------------------------------------------------------------------------------------------------
  const LANE = -17.7;
  function plotur(t, s, long) {
    const k = s / long, x = 23.9 - 1.22 * (t - 136.0);
    lens(film, t, { from: [mix(16.8, 17.2, k), mix(3.0, 2.85, k), mix(0.8, -0.8, k)], to: [mix(16.95, 17.2, k), mix(2.62, 2.5, k), -14.6], fov: 19.2, shake: 0.9 });
    light(17, 1.6, -14, 8.5); props.boards.place(0, 0, 0);
    // (she walks on a little rise back there, so that more of her plates come over the roof)
    my.stroll('kambedla', t, [[132, 23.9 + 1.22 * 4, LANE], [148, 23.9 - 1.22 * 12, LANE]], { faces: 180, y: 0.3, look: 6 + 5 * drift(t, 3) });
    onPlate(t, { yaw: 120, size: 2.6 });
    const seen = [x - 0.4, 3.3, LANE], first = 136.7;
    for (const [n, [i, px, pz, yaw]] of [[3, 14.9, -11.9, 210], [8, 15.62, -12.3, 300], [12, 19.3, -12.1, 235], [5, 20.05, -11.7, 280]].entries()) {
      const saw = first + 0.35 * n + 0.2, k = ramp(t, saw, saw + 0.35), ask = hump(t, 140.3 + 0.3 * n, 140.6 + 0.3 * n, 142.4, 142.8), point_ = n === 0 || n === 3 ? hump(t, saw + 0.45, saw + 0.75, 141.4, 141.9) : 0;
      kid(i, t, { x: px, z: pz, yaw: mix(yaw, -90 + (yaw > 90 ? 360 : 0), 0.85 * k), at: [[[17.4, 0.9, -9.5], 1 - k], [seen, k * (1 - 0.6 * ask)], [[17.3, 1.4, 0], 0.55 * ask]], hands: n === 1 || n === 2 ? both({ open: 0.8 * ask, pump: 0.5 * ask }) : null, touch: point_ ? { [n === 0 ? 'right' : 'left']: { world: [mix(px, seen[0], 0.12), 1.28, pz - 0.42], k: point_ } } : null });
    }
    return { sharp: 14, aperture: 0.004, track: { meters: away([17.4, 1.5, -14]) } };
  }

  // ---- 22: she comes ----------------------------------------------------------------------------------------------------------------------------------------
  function kemur(t, s, long) {
    const k = s / long;
    lens(film, t, { from: [mix(1.0, 1.3, k), mix(1.35, 1.5, k), mix(5.6, 5.9, k)], to: [mix(7.0, 5.4, E.io(k)), mix(2.0, 1.85, k), -5.5], fov: mix(37, 32, E.io(k)), shake: 1.1 });
    light(6, 1.5, -5, 8.5);
    const eye = at3(camera.position), hi = ramp(t, 144.5, 145.3), walk = [[139.6, 13.6, -13.4], [143.0, 11.6, -10.6], [147.9, 6.7, -5.6]];
    my.stroll('kambedla', t, walk, { look: 4 + 4 * drift(t, 3), turn: -22 * hi + 8 * drift(t * 0.8, 5), jaw: 0.35 * hump(t, 145.7, 145.95, 146.5, 146.9), blink: hump(t, 144.2, 144.27, 144.33, 144.45) + hump(t, 146.6, 146.67, 146.73, 146.85) });
    onPlate(t, { yaw: 150 });
    const hers = at3(point('kambedla', 'head'));
    she.stand(0.4 * hump(t, 144.8, 145.4, 146.6, 147.2), { x: -0.4, z: -3.4, yaw: 12, idle: t, look: 2, turn: 14, flap: 0.6 * sin(t * 9) * hump(t, 144.8, 145.4, 146.6, 147.2) });
    for (const [n, [i, x, z]] of [[EGILL, 3.2, 0.2], [0, 2.35, 0.75], [2, 1.75, -0.35], [7, 4.15, 1.15], [9, 0.95, 0.2], [15, 8.9, -0.6], [13, 9.6, -1.5], [6, 8.3, 0.35], [11, 1.3, -1.8]].entries()) {
      const on = 143.7 + 0.25 * chance(i + 4), up = hump(t, on, on + 0.3, 146.4 + 0.4 * chance(i), 146.9 + 0.4 * chance(i));
      kid(i, t, { x, z, yaw: Math.atan2(hers[2] - z, hers[0] - x) / PI * 180, at: hers, hands: n % 3 === 2 ? null : { [n % 2 ? 'right' : 'left']: { up: up * (0.84 + 0.16 * sin(t * 12 + n)) } }, y: n % 3 === 2 ? leap(t, on + 0.3, { high: 0.2 }) + leap(t, on + 0.95, { high: 0.16 }) : 0 });
    }
    friends.face(0.3 * hump(t, 143.8, 144.1, 146, 146.5), 0.4, 1);
    return { sharp: mix(13.4, 11.6, k), aperture: 0.01, track: { meters: away([6.5, 1.5, -6]), focus: project([hers[0], hers[1], hers[2]]) } };
  }

  // ---- 23 and 24: six children, and the viewer counts them -------------------------------------------------------------------------------------------------------
  const ROOM = { x: 0.66, z: 0.2, yaw: 0 }, X0 = -3.6, KIDS = LONG_LENS.KIDS, SIX = [4, 9, EGILL, 1, 14, 7], DOWN = [149.95, 151.1, 152.25, 153.4, 154.55, 155.7], COUNT = DOWN.map(at => at + 0.66);
  const across = (t, k = 0) => { lens(film, t, { ...LONG_LENS, to: [0.15, mix(1.68, 1.6, k), 0.8], fov: mix(9.3, 8.8, k), shake: 0.5 }); light(0, 1, 0, 9); props.goal.visible = false; };
  const BESIDE = [[2, -4.55, 0.75, 20], [10, -4.95, -0.1, 10], [12, -4.2, -0.75, 25], [16, -5.35, 0.55, 14], [0, 3.95, 1.05, 170], [6, 4.5, 0.6, 165]];
  const folded = (t, o = {}) => she.stand(0, { x: 5.5, z: -2.6, yaw: 122, idle: t, ...o });
  function sexkrakkar(t) {
    const well = w('sex', 2) - 0.1; across(t, ramp(t, 148.5, 157));
    const now = COUNT.reduce((n, at, i) => (t >= at - 0.2 ? i + 1 : n), 0), eyes = keys(t, [[148.6, 0], ...COUNT.map((at, i) => [at, -1 + i * 0.4]), [158.6, 0]]);
    kamb({ ...LONG_LENS.behind, x: 0.83, scale: 1.057, time: t, look: -3 - 9 * hump(t, 149, 149.6, 156.8, 157.4) + 3 * drift(t, 3), turn: 34 * hump(t, 149, 149.8, 157.2, 158) + 26 * hump(t, 158.6, 159, 160.3, 160.6) + 5 * eyes, tilt: 5 * hump(t, 158.7, 159, 159.6, 160), jaw: 0.4 * hump(t, 158.9, 159.05, 159.6, 159.9), blink: hump(t, 152.9, 152.97, 153.03, 153.15) + hump(t, 156.6, 156.67, 156.73, 156.85) });
    onPlate(t);
    const queue = n => [3.75 + 0.42 * n, 3.15 + 0.12 * (n % 2), 185];
    my.row(t, { who: SIX, x0: X0, z: KIDS, downs: DOWN, from: queue, lead: (n, far) => 0.32 + far / 3.3, at: [0.6, 1.5, 1.5], path: (n, off, down) => [[down - 0.62, X0 + (n + 1) * H + 0.6, KIDS + 0.55]], more: (i, n) => ({ look: -4 + 8 * hump(t, COUNT[n], COUNT[n] + 0.15, COUNT[n] + 0.6, COUNT[n] + 0.9), touch: { right: { at: [0.42, 0.72 + 0.05 * sin(t * 13 + n), 0.14], k: hump(t, COUNT[n], COUNT[n] + 0.2, COUNT[n] + 0.7, COUNT[n] + 1.05) + hump(t, well, well + 0.25, 160.4, 160.8) } } }) });
    for (const [i, x, z, yaw] of BESIDE) { const nod = COUNT.reduce((s, at) => s + hump(t, at - 0.08, at + 0.05, at + 0.12, at + 0.3), 0); kid(i, t, { x, z, yaw, at: [X0 + (now - 0.5) * H, 0.2, KIDS], look: -7 * nod, ...my.cheer(i, t, well, 160.3) }); }
    folded(t, { look: -10, turn: 26 - 5 * eyes, tilt: 4 * drift(t, 6) });
    friends.face(0, 0.3, 1);
    return { sharp: 38.4, track: { meters: away([0, 1.4, 0.8]), numbers: SIX.flatMap((_, n) => (t >= COUNT[n] ? [my.under(n, X0, KIDS)] : [])), ends: [project([X0, 0, KIDS]), project([X0 + 6 * H, 0, KIDS])] } };
  }

  /** Flugeðla in the air facing us, her feet drawn forward under her, holding something at `at`. */
  function carrying(t, at, o) {
    const one = p => { const root = friends.pose('flugedla', { clip: 'carry', time: t * 1.5, yaw: 90, ...o, ...p }); for (const side of ['Left', 'Right']) bend(root, `${side}Thigh`, 0, 0, 62); return root; };
    one({ x: 0, y: 0, z: 0 }); const feet = point('flugedla', 'leftFoot').add(point('flugedla', 'rightFoot')).multiplyScalar(0.5);
    return one({ x: at.x - feet.x, y: at.y - feet.y, z: at.z - feet.z });
  }

  // ---- 25: her biggest plate and a school desk --------------------------------------------------------------------------------------------------------------------
  function bordid(t, s, long) {
    const k = s / long, big = w('platan', 0), desk = w('platan', 8);
    lens(film, t, { from: [mix(1.75, 1.6, k), mix(2.7, 2.95, k), mix(10.6, 9.7, k)], to: [1.55, mix(3.45, 3.55, k), 0.3], fov: 30.5, shake: 0.7 });
    light(1.5, 2.6, 0.2, 5.5);
    const glow = 0.24 + 0.5 * hump(t, big, big + 0.35, 163.4, 164.2);
    kamb({ ...ROOM, time: t, look: 14, turn: 30 * hump(t, 161.6, 162.2, 164.8, 165.4), blink: hump(t, 163.1, 163.17, 163.23, 163.35), plates: [0.24, glow, 0.24] });
    onPlate(t);
    // Flugeðla has fetched one from the classroom, and holds it beside the plate by the edge of its top
    const come = ramp(t, 160.4, desk - 0.55, E.out3), hang = 1 - ramp(t, desk - 0.2, desk + 0.25), spot = V(mix(5.2, 2.05, come), mix(5.4, 3.3, come) + 0.03 * sin(t * 4.4), mix(0.7, 0.42, come)), sway = 7 * hang * sin((t - 160.4) * 3.1);
    const g = props.desk.place(spot.x, spot.y, spot.z, { size: 1.17 }); g.rotation.set(rad(90), 0, rad(90 + sway), 'ZXY'); g.position.set(spot.x, spot.y, spot.z - 0.76 * 1.17); g.updateMatrixWorld(true);
    carrying(t, V(spot.x, spot.y + 0.43, spot.z - 0.03), { roll: 0.5 * sway, look: -24 * ramp(t, 162.6, 163.2), turn: 18 * ramp(t, 162.6, 163.2) });
    const plate = [project([0.85, 2.78, 0.31]), project([0.85, 3.76, 0.31])], top = [project([spot.x, spot.y - 0.41, 0.36]), project([spot.x, spot.y + 0.41, 0.36])], show = hump(t, desk + 0.1, desk + 0.5, 165.5, 165.85);
    return { sharp: 9.3, aperture: 0.004, track: { meters: away([1.5, 3, 0.3]), bars: show ? [[...plate[0], ...plate[1], show, -0.032], [...top[0], ...top[1], show, 0.036]] : [], focus: project([0.85, 3.3, 0.3]) } };
  }

  // ---- 26: mind the tail! ---------------------------------------------------------------------------------------------------------------------------------------------
  function passid(t, s, long) {
    const k = s / long, off = ramp(t, 167.35, 168.3, E.in);
    lens(film, t, { from: [mix(3.0, 2.85, k), mix(1.95, 2.0, k), mix(4.7, 4.3, k)], to: [mix(2.0, 1.9, k), 2.0, 0.4], fov: 31, shake: 1 });
    light(1.4, 1.5, 0.2, 5);
    kamb({ x: 0.3, z: 0, yaw: 24 - 26 * off, time: t, turn: 30 + 10 * off, look: -2 + 4 * drift(t, 3), tilt: 5 * hump(t, 166.3, 166.6, 167.1, 167.5), jaw: say.mouth('kambedla', t), blink: hump(t, 167.6, 167.67, 167.73, 167.85) });
    for (const [i, x, z] of [[2, -1.3, -2.6], [5, -0.5, -3.1], [9, 0.45, -3.3], [13, 3.7, -2.7], [16, 4.5, -3.0], [6, 3.1, -3.4]]) kid(i, t, { x, z, yaw: 90, at: at3(point('kambedla', 'head')) });
    onPlate(t);
    const h = point('kambedla', 'eye');
    return { sharp: camera.position.distanceTo(h), aperture: 0.03, track: { meters: away([2, 1.9, 0.4]), focus: project([h.x + 0.1, h.y - 0.06, h.z]), lock: 1 } };
  }

  // ---- the tail over their heads ----------------------------------------------------------------------------------------------------------------------------------------
  const STAND = { x: 0.2, z: -1.25 }, WHO = [2, 8, 1, EGILL, 10, 5, 13], ARC = WHO.map((i, n) => { const a = rad((n - 3) * 14.5); return [i, 0.2 + 3.05 * sin(a), -0.35 + 3.05 * cos(a), 90 - (n - 3) * 5]; }), OVER = 169.13;
  /** The tail's way across, degrees from straight at us: from the right to the left, and a little back. */
  const sweep = t => keys(t, [[168.0, 46], [168.62, 60, E.io], [169.62, -58, E.io], [170.5, -40, E.io], [171.5, -46, E.io]]);
  const cap = new T.Matrix4();
  function sveifla(t) {
    const dip = hump(t, 168.72, 168.98, 169.4, 170.1), a = sweep(t), fast = (sweep(t + 0.03) - sweep(t - 0.03)) / 0.06;
    lens(film, t, { from: [0.05, 1.42 - 0.62 * dip, 6.7], to: [0.1, 1.22 - 0.2 * dip, 0], fov: 38, shake: 1.2 + 2.4 * dip, roll: -3.5 * dip });
    light(0, 1.2, 1, 6);
    tail.learn();
    const root = kamb({ ...STAND, yaw: -90 - 0.24 * a, time: t, look: 6, turn: -20 });
    tail.low(root, 0.62); tail.swing(root, 0.76 * a, -0.05 * fast);
    onPlate(t, { yaw: 90 - 0.2 * a });
    const tips = tail.tips(), eye = [0, 1.4, 6.7], hit = OVER - 0.11, taken = ramp(t, hit, hit + 0.13);
    for (const [n, [i, x, z, yaw]] of ARC.entries()) {
      const down = 168.52 + 0.05 * (6 - n) + 0.05 * chance(i + 3), up = 169.78 + 0.05 * (6 - n) + 0.15 * chance(i), k = hump(t, down, down + 0.27, up, up + 0.6, E.io), scare = ramp(t, 168.3, 168.45);
      my.duck(i, t, k, { x, z, yaw, at: [[eye, 1 - 0.5 * scare], [at3(tips[0]), 0.8 * scare * (1 - k)]], ...(i === 1 ? { cap: false } : {}), ...my.strike(n, 1 - ramp(t, 168.3, 168.56)), ...(k > 0 ? { touch: null, hands: null } : {}) });
    }
    // number 1's cap goes along on a spike
    const head = pupils.headgear(1).clone(), spiked = onSpike(0);
    pupils.cap(1, taken < 1 ? between(head, spiked, taken) : spiked, 1 - ramp(t, hit, hit + 0.05));
    friends.face(0.9 * hump(t, 168.4, 168.6, 170.3, 170.8), 0.9, 0.5);
    return { sharp: 4.6, aperture: 0.006, track: { meters: away([0, 1.2, 2.4]) } };
  }
  const P0 = V(), P1 = V(), Q0 = new T.Quaternion(), Q1 = new T.Quaternion(), S0 = V(), S1 = V(), Y = V(0, 1, 0);
  const between = (a, b, k) => { a.decompose(P0, Q0, S0); b.decompose(P1, Q1, S1); return cap.compose(P0.lerp(P1, k), Q0.slerp(Q1, k), S0.lerp(S1, k)); };
  /** A cap hanging on the n-th spike. */
  const onSpike = n => { const tip = tail.tips()[n], foot = tail.feet()[n], up = tip.clone().sub(foot).normalize(); return new T.Matrix4().compose(tip.clone().addScaledVector(up, -0.07), new T.Quaternion().setFromUnitVectors(Y, up), V(1, 1, 1)); };

  // ---- 27: four spikes, long as arms ------------------------------------------------------------------------------------------------------------------------------------------
  const SPIKES = [3, 1, 0, 2]; // from the left, as we see them from behind her
  function gaddar(t, s, long) {
    const four = w('gaddar', 3), arms = w('gaddar', 10), k = ramp(t, 171.0, 174.2), round = ramp(t, 174.35, 175.2, E.io5);
    // from behind her, where they stand out like a fan; then round to the side
    const a = rad(mix(80, 3, round)), r = mix(mix(4.7, 3.9, k), 4.6, round), mid = [mix(0.28, 0.2, round), mix(mix(1.12, 1.18, k), 1.24, round), mix(2.35, 2.5, round)];
    lens(film, t, { from: [mid[0] + r * cos(a), mix(1.62, 1.5, round), mid[2] + r * sin(a)], to: mid, fov: mix(33, 21.5, round), shake: 0.9 - 0.3 * round });
    light(0.3, 1.1, 2.2, 4.4);
    tail.learn();
    const calm = ramp(t, 170.4, 172.0, E.out), root = kamb({ x: 0.2, z: -1.6, yaw: -90, time: t, look: 4, turn: 20 });
    tail.low(root, 1.25); tail.swing(root, 5 * sin(t * 2.1) * (1 - calm) + 1.2 * sin(t * 1.3), 0);
    onPlate(t);
    const tips = tail.tips(), feet = tail.feet();
    // number 1 fetches his cap
    const grab = [172.0, 172.3], home = 172.95, leaves = 173.35, spot = { x: tips[0].x + 0.86, z: tips[0].z + 0.02 }, front = [1.2, 1.5, 6.5];
    const cape = onSpike(0), at = V().setFromMatrixPosition(cape), hold = hump(t, 171.5, grab[0], home, home + 0.3), hand = V();
    if (t < 175.0) {
      const pose = () => go(1, t, [[leaves, spot.x, spot.z], [leaves + 1.2, spot.x + 3.1, spot.z + 0.5]], { begin: 168, faces: 20, at: [[at3(at), 1 - ramp(t, home, home + 0.35)], [front, ramp(t, home, home + 0.35)]], cap: false, y: 0.03 * hump(t, 171.7, 172, 172.3, 172.6), touch: hold > 0 ? both({ world: at3(hand), k: hold }) : null });
      let m = cape; const off = ramp(t, grab[1], home); hand.copy(at); pose();
      if (off > 0) { m = between(cape, pupils.headgear(1).clone(), off).clone(); hand.setFromMatrixPosition(m).add(V(0, 0.03, 0)); pose(); if (off >= 1) m = pupils.headgear(1); }
      pupils.cap(1, m, off >= 1 ? 1 : 0);
    }
    // a grown-up's arm beside one of them
    const comes = ramp(t, arms - 0.2, arms + 0.4, E.back), goes = ramp(t, 177.0, 177.4, E.in);
    if (t > arms - 0.3) { props.dad.place(tips[0].x - 0.5, 0.06 * (1 - comes), tips[0].z + 0.2 + 2.4 * (1 - comes) + goes, { yaw: 2 }); props.dad.arms(17, -8); props.dad.head(26, -14, 4); props.dad.settle(); }
    const numbers = round < 0.02 ? SPIKES.flatMap((q, n) => { if (t < four + 0.21 * n) return []; const [px, py] = project(at3(tips[q].clone().lerp(feet[q], -0.12))); return [[n + 1, px, py]]; }) : [], show = hump(t, arms + 0.45, arms + 0.8, 176.9, 177.2);
    const shoulder = [tips[0].x - 0.46, 1.4, tips[0].z - 0.02], bars = show ? [[...project(at3(tips[0])), ...project(at3(feet[0])), show, 0.03], [...project(shoulder), ...project([shoulder[0], shoulder[1] - 0.72 * cos(rad(52)), shoulder[2] - 0.72 * sin(rad(52))]), show, -0.055]] : [];
    return { sharp: r, aperture: 0.007, track: { meters: away(mid), numbers, bars, focus: project(at3(tips[0].clone().lerp(feet[1], 0.5))) } };
  }

  // ---- a hungry one in the old world ----------------------------------------------------------------------------------------------------------------------------------------------
  /** It is there and casts its shadow, but the camera does not see it. */
  const unseen = root => root.traverse(o => { if (o.isMesh) for (const m of [o.material].flat()) if (m.colorWrite) { m.colorWrite = m.depthWrite = false; film.later(() => { m.colorWrite = m.depthWrite = true; }); } });
  function kjotaeta(t, s, long) {
    film.world('old'); stage.fillTo(0.45); const sunny = stage.sun.intensity; stage.sun.intensity = sunny * 1.25; film.later(() => { stage.sun.intensity = sunny; });
    // the tall trees behind the camera would shade the meadow
    film.old.group.traverse(o => { if (o.isInstancedMesh && (o.count === 9 || o.count === 6) && o.castShadow) { o.castShadow = false; film.later(() => { o.castShadow = true; }); } });
    const k = s / long, hears = 179.45, hit = 180.97, WAY = [[180.15, 0], [180.66, -38, E.io], [181.04, 64, E.io5], [181.7, 30, E.io], [182.7, 5, E.io], [183.5, 0, E.io]];
    lens(film, t, { from: [mix(-5.9, -5.3, k), mix(3.05, 2.8, k), mix(8.2, 8.0, k)], to: [mix(-0.95, -0.7, k), mix(1.42, 1.5, k), 0], fov: mix(32, 30, k), shake: 0.8 + 1.8 * hump(t, hit - 0.1, hit, hit + 0.1, hit + 0.6) });
    light(-1.6, 1.4, 1.2, 8);
    const swing = keys(t, WAY), fast = (keys(t + 0.03, WAY) - keys(t - 0.03, WAY)) / 0.06, up = ramp(t, hears, hears + 0.35), again = ramp(t, 182.5, 183.3), home = { x: 0.9, z: -0.5 }, spot = { ...home, y: topAt(home.x, home.z) - 0.02, yaw: 40 - 0.1 * swing };
    const root = cross(clamp(up - again), () => kamb({ ...spot, clip: 'eat', time: 0.45 + 0.75 * (0.5 + 0.5 * sin(t * 2.0)), look: -14 }), () => kamb({ ...spot, time: t, look: 8, turn: 40 * hump(t, hears + 0.1, hears + 0.55, 182.3, 183), blink: hump(t, 179.85, 179.92, 179.98, 180.1) + hump(t, 182.0, 182.07, 182.13, 182.25) }));
    tail.learn(); tail.low(root, 0.5 * hump(t, 180.2, 180.7, 181.3, 182.4)); tail.swing(root, swing, -0.04 * fast);
    // The hungry one: its shadow comes along her tail, opens its mouth on her side, is hit and runs. Light falls the same way everywhere, so
    // where it stands on the ray does not matter to the shadow, only to how sharp it is.
    const WALK = [[177.3, -6.6], [178.3, -4.6, E.line], [179.4, -2.7, E.io], [180.35, -0.9, E.io], [hit, -0.75, E.line], [hit + 0.22, -1.7, E.out], [181.75, -2.1, E.io], [182.9, -9.5, E.in]], along = keys(t, WALK), jump = 0.55 * hump(t, hit, hit + 0.13, hit + 0.18, hit + 0.42), turned = ramp(t, 181.3, 181.8), sun = stage.direction, a = rad(40), size = 0.5;
    const aim = V(home.x + along * cos(a) - 1.05 * sin(a), 2.0 + jump + 0.05 * sin(t * 7) * ramp(t, 181.8, 182), home.z + along * sin(a) + 1.05 * cos(a)), way = 52 - 180 * turned, steps = t < 181.75 ? along + 8 : 5.9 + 0.4 * (-2.1 - along);
    const how = { yaw: way, scale: size, jaw: max(0.12 + 0.1 * sin(t * 5), hump(t, 179.7, 180.3, hit, hit + 0.1)) * (1 - turned) + 0.6 * hump(t, hit + 0.1, hit + 0.2, 181.5, 181.8), look: 7 + 18 * hump(t, hit, hit + 0.12, hit + 0.4, hit + 0.9), clip: 'walk', time: steps / (2.75 * size) * 2.5 };
    friends.pose('gramedla', { x: 0, y: 0, z: 0, ...how }); const h = point('gramedla', 'head');
    unseen(friends.pose('gramedla', { ...how, x: aim.x + sun.x * 1.9 - h.x, y: aim.y + sun.y * 1.9 - h.y, z: aim.z + sun.z * 1.9 - h.z }));
    my.dust(t, hit + 0.02, { x: -2.7, z: 0.1, far: 2.2, long: 1.1, n: 16, size: 0.9, alpha: 0.3, tone: '#d8bd8c' });
    my.leaves(t, 0.8 * hump(t, 180.78, 180.98, 181.2, 182), { x: -2.7, z: 0.2, wide: 1.6, lift: 0.9, spin: 1.5, blow: [-0.6, 0.9], since: 180.8, n: 26, size: 0.08 });
    onPlate(t, { yaw: 150 });
    return { sharp: 10, aperture: 0.004, track: { old: 1 } };
  }

  // ---- 28 to 30: a brain like a plum ---------------------------------------------------------------------------------------------------------------------------------------------------
  const mind = my.pin('kambedla', 'Head', [1.9, 2.1, -0.03]), BOX = 189.3, OUT = 189.72, SHOWN = 190.25, BACK = 194.35, SHUT = 195.3;
  function ploma(t) {
    const brain = w('heilinn', 3), near = ramp(t, 185.0, 186.9, E.io5), wide = ramp(t, 193.1, 194.9, E.io5), see = hump(t, brain - 0.5, brain + 0.1, 193.2, 194.0), pop = ramp(t, brain - 0.1, brain + 0.3, E.back);
    lens(film, t, { from: mix(mix([-1.5, 1.8, 9.4], [0.3, 1.6, 4.4], near), [0.05, 1.45, 5.0], wide), to: mix(mix([1.5, 1.75, 0], [0.32, 1.5, 0], near), [0.05, 1.28, 0], wide), fov: mix(mix(36, 15.5, near), 23, wide), shake: 0.8 - 0.35 * near });
    light(mix(1.2, 0.4, near), 1.35, 0.1, mix(7, 2.6, near));
    props.bench.visible = true; props.bench.position.set(-2.95, 0, 0.32);
    mind.learn();
    const nod = hump(t, 192.3, 192.5, 192.6, 192.85), root = kamb({ x: 2.75, z: -0.3, yaw: 180, time: t, look: -13 - 5 * near - 5 * nod + 1.5 * drift(t, 3), turn: -8, tilt: 2 * drift(t, 5), blink: hump(t, 185.4, 185.47, 185.53, 185.65) + hump(t, 189.0, 189.07, 189.13, 189.25) + hump(t, 193.6, 193.67, 193.73, 193.85) });
    bend(root, 'Neck', 0, 0, -9); bend(root, 'Neck2', 0, 0, -9);
    onPlate(t, { yaw: 100 });
    const m = mind.now(), eyeAt = point('kambedla', 'leftEye');
    if (see > 0) { xrays.kambedla.look(V(m.x + 0.05, m.y - 0.02, m.z), 0.36, see); props.brain.place(m.x, m.y, m.z, { yaw: 180, pitch: -14, size: max(0.001, pop * see) }); props.brain.light(0.55 + 0.3 * sin(t * 4)); }
    // Egill on the bench with his lunch box; the plum comes out of it, up beside her head, and back into it
    const face = [0.3, 1.5, 4], him = { x: -0.27, y: 0.297, z: 0.32, yaw: 66 }, c = cos(rad(him.yaw)), sn = sin(rad(him.yaw)), own = (a, h, b) => V(him.x + a * c - b * sn, him.y + h, him.z + a * sn + b * c);
    const up = hump(t, OUT, SHOWN, BACK - 0.45, BACK), open = hump(t, BOX - 0.25, BOX, SHUT - 0.3, SHUT), takes = hump(t, BOX - 0.02, OUT - 0.02, BACK + 0.05, BACK + 0.35), shuts = hump(t, BACK + 0.45, SHUT - 0.3, SHUT + 0.05, SHUT + 0.35), down = hump(t, BOX - 0.4, BOX - 0.1, OUT, SHOWN) + hump(t, BACK - 0.5, BACK - 0.2, SHUT, SHUT + 0.4);
    const box = own(0.27, 0.6 + 0.012 * sin(t * 1.7), 0.07); props.lunchbox.place(box.x, box.y, box.z, { yaw: him.yaw, pitch: 4 }); props.lunchbox.open(E.back(open));
    const inBox = props.lunchbox.group.localToWorld(props.lunchbox.plum.clone()), grip = V(0.012, -0.055, 0.0), high = own(0.25, 1.13, -0.3), way = inBox.clone().sub(grip).lerp(high, up).add(V(0, 0.2 * up * (1 - up), 0.12 * up * (1 - up)));
    kid(EGILL, t, { ...him, sway: 0.25, at: [[at3(m), 0.8 * (1 - ramp(t, BOX - 0.5, BOX - 0.2)) + 0.3 * up], [face, 0.2 + 0.5 * hump(t, SHOWN - 0.2, SHOWN + 0.2, BACK - 0.7, BACK - 0.4) + 0.8 * ramp(t, SHUT + 0.2, SHUT + 0.6)], [at3(box), 0.95 * down]], tilt: 6 * hump(t, 190.2, 190.5, 191.6, 192), touch: { right: { world: at3(own(0.24, 0.565, 0.1)), k: 1, elbow: [-0.3, -0.6, 0.6] }, left: takes > 0 ? { world: at3(way), k: takes } : { world: at3(own(0.2, 0.72, -0.05)), k: shuts } } });
    const hand = point('egill', 'leftHand').sub(grip), plum = inBox.clone().lerp(hand, takes >= 1 ? 1 : ramp(t, OUT - 0.05, OUT) * (1 - ramp(t, BACK, BACK + 0.05))); props.plum.place(plum.x, plum.y, plum.z, { yaw: 40, roll: 8 * up });
    const talk = say.mouth('egill', t); friends.face(talk, 0.45 + 0.3 * hump(t, 190, 190.2, 191.3, 191.6), 0.9 - 0.3 * talk);
    // the class behind
    for (const [i, x, z] of [[2, -1.7, -1.6], [9, -2.5, -2.1], [5, -1.0, -2.5], [16, -3.3, -1.7], [12, -0.4, -3.2]]) kid(i, t, { x, z, yaw: 80, at: at3(m) });
    return { sharp: camera.position.distanceTo(V(0.35, 1.5, 0.2)), aperture: 0.012 * near, track: { meters: away([0.4, 1.4, 0]), rings: [[...project(at3(m)), see * ramp(t, brain, brain + 0.4) * (1 - wide)], [...project(at3(plum)), hump(t, SHOWN + 0.1, SHOWN + 0.4, 192.9, 193.4)]], focus: near > 0.5 && t > BOX ? us.faceOf(EGILL) : project(at3(eyeAt)) } };
  }

  // ---- 31: her photograph --------------------------------------------------------------------------------------------------------------------------------------------------------------------
  const CLICK = say.click.kambedla, CLASS = [[EGILL, 0.55, 2.35], [1, -0.2, 2.5], [4, 1.35, 2.25], [9, 2.15, 1.95], [14, 2.95, 1.55], [7, -1.0, 2.35], [0, 3.65, 0.8]];
  function smellurK(t, s, long) {
    const k = s / long, snap = ramp(t, w('metKambedla', 3) - 0.1, w('metKambedla', 3) + 0.25);
    lens(film, t, { from: [mix(-0.1, -0.6, k), mix(2.0, 2.2, k), mix(11.4, 13, k)], to: [0.1, 1.72, 0], fov: 27, shake: 0.8 * (1 - 0.7 * snap) });
    light(0, 1.4, 0.2, 8);
    const eye = at3(camera.position), root = kamb({ x: 0.1, z: 0, yaw: 158, time: 0.3 + 0.5 * sin((t - CLICK) * 0.8), turn: -24 * ramp(t, 198.4, 199.4), look: 3 * snap, blink: hump(t, 199.6, 199.67, 199.73, 199.85) });
    tail.learn(); tail.swing(root, -10 * snap, 0);
    onPlate(t, { size: 2 });
    she.stand(0.4 * snap, { x: -4.15, z: -2.6, yaw: 70, idle: t, turn: 6 });
    CLASS.forEach(([i, x, z], n) => kid(i, t, { x, z, yaw: 90 - x * 3, at: eye, tilt: 5 * snap * (n % 2 ? 1 : -1), ...my.strike(n, ramp(t, w('metKambedla', 3) + 0.05 * n - 0.1, w('metKambedla', 3) + 0.05 * n + 0.2)) }));
    friends.face(0, 0.2, 1);
    return { sharp: 12.4, aperture: 0.004, glare: hump(t, CLICK - 0.02, CLICK + 0.02, CLICK + 0.05, CLICK + 0.4), track: { meters: away([0, 1.4, 0]), focus: project(at3(point('kambedla', 'leftEye'))), lock: snap } };
  }

  return { plotur, kemur, sexkrakkar, bordid, passid, sveifla, gaddar, kjotaeta, ploma, smellurK };
}

// Part 9 of the script, everybody in one picture (lines 87-95 and 106): backwards up the hill until all of them are seen from Egill to
// Þórseðla, a giant's foot before the lens, the heaviest animal of all out in the bay, and the last photograph. Shots as in hluti1.js.
import * as T from 'three';
import { V, E, bend, chance, clamp, drift, hump, keys, lens, mix, ramp, way } from './leikur.js';
import { EGILL, company } from './hluti1.js';
import { flyer } from './flugedla.js';
import { crew } from './vinir.js';
import { horned } from './mosi.js';
import { CROWN } from './thorsedla.js';

const { sin, cos, PI, max, min, abs, hypot, exp } = Math, rad = d => d * PI / 180;

export function allir(film, say, us = company(film, say)) {
  const { stage, friends, pupils, props, light, project, wind, heightAt } = film;
  const { kid, go, lie, both, away, faceOf, headOf, leap, H, ALL, ROW } = us, { camera } = stage;
  const she = flyer(film), my = crew(film, us), w = say.word, M = say.moments;
  const at3 = v => v.toArray(), point = (name, key) => friends.point(name, key).clone();
  const blinks = (t, ...list) => list.reduce((sum, b) => sum + hump(t, b, b + 0.07, b + 0.13, b + 0.25), 0);
  /** Everyone blinks now and then, each in a time of their own. */
  const winks = (t, seed) => { const long = 3.1 + 1.4 * chance(seed), u = ((t + 5 * chance(seed + 1)) % long) - 0.12; return hump(u, 0, 0.07, 0.13, 0.25); };
  const crown = my.pin('thorsedla', 'Head', CROWN).learn();

  // ---- the row from Egill to Þórseðla, each at the true size ------------------------------------------------------------------------------------------------------
  const PLACE = {
    flugedla: { x: -14.6, z: 0.6, yaw: 104 }, kambedla: { x: -10.6, z: -0.9, yaw: 116 }, mosi: { x: -5.4, z: -0.6, yaw: 116 }, sloedla: { x: 0.2, z: -1.8, yaw: 118 },
    gramedla: { x: 6.2, z: -1.8, yaw: 118 }, uggedla: { x: 12.4, z: -0.6, yaw: 116 }, thorsedla: { x: 22.0, z: -3.6, yaw: 164 },
  };
  const NAMES = Object.keys(PLACE), POOL = [12.6, 0.4];
  /**
   * The seven friends. `at`: where they look (a point); `more[name]`: what one of them does besides (as the friends' pose); `leave`: names
   * that are not wanted. Uggeðla stands in the puddle.
   */
  function friendsAt(t, { at = at3(camera.position), more = {}, leave = [], spread = 0 } = {}) {
    film.pool(...POOL); props.goal.visible = false;
    for (const [n, name] of NAMES.entries()) {
      if (leave.includes(name)) continue;
      const { x, z, yaw, ...own } = { ...PLACE[name], ...more[name] };
      const dx = at[0] - x, dz = at[2] - z, turn = clamp((((Math.atan2(dz, dx) / PI * 180 - yaw) % 360) + 540) % 360 - 180, -34, 34);
      const o = { x, z, yaw, clip: 'idle', time: t * 0.9 + n * 1.3, turn: turn * 0.8 + 3 * drift(t * 0.7, n), look: 3 + 2 * drift(t * 0.6, n + 9), blink: winks(t, n * 3 + 2), ...own };
      if (name === 'flugedla') she.stand(own.spread ?? spread, { idle: t, ...o }); else friends.pose(name, o);
    }
  }
  /** The class in front of them, one before each, Egill first at the left end. */
  const LINE = [EGILL, 0, 12, 7, 3, 14, 5, 2, 9, 10, 16, 1, 6, 11, 4, 13, 8, 15], SPOT = new Map(LINE.map((i, n) => [i, { x: -18.2 + (n ? 1.0 : 0) + 2.05 * n, z: 5.4 + 0.5 * chance(i + 3), yaw: 92 - n * 0.6 }]));

  function brekka(t, s, long) {
    const k = ramp(t, say.shots.brekka.from + 0.5, 679.3, E.io), up = 10.6, z = mix(9.2, 50, k), x = mix(-17.4, 6.9, ramp(t, say.shots.brekka.from + 0.8, 679.2, E.io)), steps = hump(t, 673.3, 674, 678.4, 679.4), eye = [x + 0.05 * sin(t * 5.4) * steps, 1.45 + heightAt(x, z) + 0.06 * abs(sin(t * 5.4)) * steps, z];
    lens(film, t, { from: eye, to: [mix(-17.9, 6.9, ramp(t, 673.4, 679.2, E.io)), mix(1.0, 4.9, k), mix(5.4, 0, k)], fov: mix(34, 36.5, k), shake: 1 + 1.4 * steps });
    light(mix(-14, 7, k), 2.5, 0, mix(9, 31, k));
    friendsAt(t);
    for (const i of LINE) { const p = SPOT.get(i), waves = hump(t, 676.6 + chance(i), 677.1 + chance(i), 680.6 + chance(i), 681.2 + chance(i)); kid(i, t, { ...p, at: eye, hands: i % 3 ? { right: { up: (0.86 + 0.14 * sin(t * 11 + i)) * waves, open: waves } } : null }); }
    friends.face(0.1, 0.5, 1);
    return { sharp: mix(3.9, 50, k), aperture: 0.004, track: { meters: away([8, 1, 0]) } };
  }

  // ---- 88: all of them, slowly ------------------------------------------------------------------------------------------------------------------------------------------------
  // from Egill's end along the row to Þórseðla; when we hear that they never met, they turn to each other
  function allir(t, s, long) {
    const k = clamp(s / long), u = mix(k, E.io(k), 0.6), x = mix(-9.5, 14.5, u), meet = hump(t, 683.9, 684.6, 686.0, 686.8);
    lens(film, t, { from: [x - 1.5, 2.3, 24.6], to: [x + 1.6, 3.5, 0], fov: 41, shake: 0.6 }); light(x + 2, 3, 1, 22);
    const eye = at3(camera.position), more = {}; NAMES.forEach((name, n) => { more[name] = { turn: (n % 2 ? 30 : -30) * meet + 0.6 * (1 - meet) * clamp(((Math.atan2(eye[2] - PLACE[name].z, eye[0] - PLACE[name].x) / rad(1) - PLACE[name].yaw + 540) % 360) - 180, -34, 34) }; });
    friendsAt(t, { more, spread: 0.12 }); my.bird.on(t, crown.now(), { yaw: 100, size: 3.4 });
    for (const [n, i] of LINE.entries()) { const p = SPOT.get(i), up = hump(t, 684.2 + 0.4 * chance(i), 684.7 + 0.4 * chance(i), 686.2, 686.8); kid(i, t, { ...p, at: [[eye, 1 - 0.85 * up], [[p.x + (n % 2 ? 2 : -2), 3.4, -1], 0.85 * up]] }); }
    friends.face(0.05, 0.4, 0.9);
    return { sharp: 22, aperture: 0.003, track: { meters: away([x, 1, 0]) } };
  }

  // ---- 89 to 93: a giant's foot before the lens ------------------------------------------------------------------------------------------------------------------------------
  // The photographer counts, and her foot comes down between him and the class. Then up along her leg, and she will not fit in the picture.
  const BUMM = M.bumm, FOOT = { x: 2.0, z: 24.4, yaw: 66 }, SHOW = [1.2, 2.3], EYE = [1.6, 2.75, 31.4]; let tread = null;
  /** The giant with her left front foot at FOOT, its sole `y` over the ground. */
  const giantess = (t, y = 0, o = {}) => {
    const G = props.giant, pose = p => G.pose({ clip: 'idle', time: 0.4, yaw: FOOT.yaw, ...p });
    if (!tread) { const root = pose({ x: 0, z: 0 }); tread = root.getObjectByName('FrontFootL').getWorldPosition(V(0, 0, 0)); }
    return pose({ x: FOOT.x - tread.x, z: FOOT.z - tread.z, y: heightAt(FOOT.x, FOOT.z) + y, ...o });
  };
  /** Only her leg: what does not fit in the picture is not there. */
  const leg = (t, y = 0) => { giantess(t, y); props.giant.leg(FOOT.x, FOOT.z, ...SHOW, heightAt(FOOT.x, FOOT.z) + y, -0.16); };
  /** The class on and before the bench as in lokamynd, the friends behind them. */
  const groupAt = (t, at, { jump = 0, kidsAt = at } = {}) => {
    const hopped = n => 0.32 * leap(t, BUMM + 0.05 + 0.03 * n, { high: 1, long: 0.55 }) * jump, more = {}; for (const [n, name] of NAMES.entries()) more[name] = { ...PLACE[name], ...POSED[name], y: hopped(n) }; more.mosi = { x: -5.2, z: 0.4, yaw: 108, y: hopped(3) };
    friendsAt(t, { at, more, spread: 0.1 }); props.bench.visible = true; props.bench.position.set(2.2, 0, 1.63 + FRONT);
    return i => { const p = ROW.get(i); return { ...p, x: p.x + 2.4, z: p.z + FRONT, y: (p.y ?? 0) + leap(t, BUMM + 0.04 + 0.1 * chance(i), { high: 0.42 + 0.2 * chance(i + 5), long: 0.5 }) * jump, at: kidsAt }; };
  };
  function fotur(t, s, long) {
    const lands = ramp(t, BUMM - 0.24, BUMM, k => k * k), hit = hump(t, BUMM - 0.01, BUMM + 0.04, BUMM + 0.12, BUMM + 0.75), sorry = w('afsakid', 0), whose = w('afsakid', 1), side = hump(t, sorry + 0.1, sorry + 0.65, whose + 0.1, whose + 0.7), other = hump(t, BUMM + 0.75, BUMM + 1.25, sorry + 0.1, sorry + 0.65), tilt = ramp(t, whose + 0.7, 698.17, E.io), drop = ramp(t, BUMM + 0.03, BUMM + 0.38, E.out);
    lens(film, t, { from: [EYE[0] + 2.9 * side - 1.7 * other, EYE[1] + 0.1 * side, EYE[2]], to: [mix(1.6 + 1.6 * side - 1.2 * other, 2.0, tilt), mix(mix(2.3, -1.5, drop), 3.2, tilt), 0], fov: 40, shake: 0.7 + 7 * hit });
    light(2.2, 3, 12, 25);
    const eye = at3(camera.position), up = ramp(t, BUMM + 0.5, BUMM + 1.0), sole = [FOOT.x, 0.8, FOOT.z], high = [FOOT.x + 1, 9, FOOT.z], place = groupAt(t, t < BUMM + 0.35 ? eye : high, { jump: 1 });
    if (t > BUMM - 0.24) leg(t, 11 * (1 - lands));
    my.dust(t, BUMM, { x: FOOT.x, z: FOOT.z, far: 4.6, long: 1.5, n: 34, size: 1.9, alpha: 0.5 }); if (t < BUMM + 2) my.bird.on(t, crown.now(), { yaw: 80, size: 3.4 });
    // the class: ready for the picture, then up in the air, then they look at the foot and up along it
    const count = [w('tilbunir', 3), w('tilbunir', 4), w('tilbunir', 5)], ready = ramp(t, count[0] - 0.3, count[0] + 0.1) * (1 - ramp(t, BUMM - 0.05, BUMM + 0.08));
    const goes = [BUMM + 0.95, BUMM + 1.85];
    for (const i of ALL) {
      const p = place(i), looks = t < BUMM + 0.1 ? eye : t < BUMM + 0.75 + 0.3 * chance(i) ? sole : high, fear = hump(t, BUMM + 0.02, BUMM + 0.15, BUMM + 0.6, BUMM + 1.0);
      if (i === EGILL && t > goes[0]) { // he comes round to see whose it is
        const path = [[goes[0], p.x, p.z], [mix(...goes, 0.55), 5.0, 21.4], [goes[1], 4.55, 24.1]], touch = ramp(t, goes[1] + 0.5, goes[1] + 0.8) * (1 - ramp(t, whose + 0.1, whose + 0.4)), shrug = hump(t, whose + 0.15, whose + 0.5, whose + 1.3, 698.1);
        go(EGILL, t, path, { faces: 170 - 62 * shrug, begin: 95, soft: 0.25, at: t < goes[1] + 0.9 ? sole : [[high, 1 - shrug], [eye, shrug]], tilt: 7 * shrug, hands: shrug > 0 ? both({ open: shrug, up: 0.28 * shrug }) : null, touch: touch > 0 ? { right: { at: [0.36, 0.78, 0.1], k: touch } } : null }); continue;
      }
      kid(i, t, { ...p, at: looks, ...(ready > 0 ? my.strike(i + 3, ready) : fear > 0 ? { hands: both({ up: 0.72 * fear, open: 1 }) } : {}) });
    }
    const gasp = hump(t, BUMM + 0.02, BUMM + 0.12, BUMM + 0.9, BUMM + 1.3); friends.face(0.85 * gasp + 0.1, 0.4 + 0.6 * gasp, 1 - 0.6 * gasp);
    return { sharp: mix(15, 7, ramp(t, BUMM + 0.1, BUMM + 0.4)), aperture: 0.003, track: { meters: 15, focus: t > goes[1] && t < whose + 0.6 ? faceOf(EGILL) : undefined, lock: ready } };
  }
  function haelo(t, s, long) {
    const says = say.mouth('thorsedla', t), glad = ramp(t, w('haeFraenka', 0) - 0.1, w('haeFraenka', 0) + 0.3), up = ramp(t, 697.9, 698.5, E.io);
    lens(film, t, { from: [mix(4.6, 5.0, s / long), 7.3, 5.6], to: [10.75, 8.5, -1.9], fov: 21.5, shake: 0.8 }); light(11, 7, -2, 9);
    friendsAt(t, { leave: ['thorsedla', 'uggedla'] });
    const root = friends.pose('thorsedla', { x: 18.6, z: -3.6, yaw: 172, clip: 'idle', time: t * 0.9, jaw: 0.85 * says + 0.12 * glad, look: 20 * up, turn: -30 * up, tilt: 7 * hump(t, 698.9, 699.2, 700.4, 701), blink: blinks(t, 698.3, 699.75) });
    bend(root, 'Neck4', 0, 0, 5 * up); bend(root, 'Neck5', 0, 0, 5 * up);
    const c = crown.now(), hop = leap(t, 699.35, { high: 0.35, long: 0.35 }); my.bird.on(t, V(c.x, c.y + hop, c.z), { yaw: 130, size: 3.4 });
    return { sharp: camera.position.distanceTo(point('thorsedla', 'rightEye')), aperture: 0.007, track: { meters: 9, focus: project(at3(point('thorsedla', 'rightEye'))) } };
  }
  /** Those who came to the foot, each at its place beside it. */
  const BESIDE = [[EGILL, -0.55, 25.5, 40], [7, -1.35, 25.2, 60], [12, -2.2, 25.6, 40], [3, -0.95, 24.0, 20], [14, -1.9, 24.1, 20], [0, 4.55, 25.2, 160], [5, 5.4, 25.6, 150], [9, 4.75, 24.0, 160]];
  function argentino(t, s, long) {
    const up = ramp(t, 701.1, 704.6, E.io), along = ramp(t, 704.5, 707.0, E.io), back = ramp(t, 707.0, 708.2, E.io), show = w('argentino', 10), g = heightAt(1.0, 31);
    const away_ = up * (1 - back), to = mix(mix([1.6, 1.35, 24.4], [5.4, 9.4, 21.5], up), [-5.0, 8.2, 14], along * (1 - back)), end = [1.65, 1.55, 24.4];
    lens(film, t, { from: mix(mix([0.7, g + 0.75, 31.2], [-1.4, g + 0.55, 32.6], away_), [1.65, g + 1.0, 31.4], back), to: mix(to, end, back), fov: mix(mix(36, 50, away_), 38, back), shake: 0.8 });
    light(1, 5, 18, 21); giantess(t, 0, { time: t * 0.35, turn: 10 * sin(t * 0.5) }); friendsAt(t, { at: [8, 14, 26], more: { thorsedla: { ...POSED.thorsedla, look: 14 } } });
    const eye = at3(camera.position), smile = ramp(t, show + 0.15, show + 0.5);
    for (const [i, x, z, yaw] of BESIDE) kid(i, t, { x, z, y: heightAt(x, z), yaw: mix(yaw, 92, smile), at: [[[FOOT.x + 1, 9, FOOT.z + 1], 1 - smile], [eye, smile]], ...(smile > 0 ? my.strike(i + 3, smile) : {}) });
    friends.face(0.5 * (1 - smile) * ramp(t, 700.4, 701), 0.8 - 0.4 * smile, mix(0.8, 1, smile));
    return { sharp: 7, aperture: 0.002, track: { meters: 35, focus: t < 701.2 || t > 708.2 ? faceOf(EGILL) : undefined, lock: smile } };
  }

  // ---- 93 and 94: is this the heaviest one? They think. No: that one swims ----------------------------------------------------------------------------------------------------------------
  const THINK = [[EGILL, 6.15, 25.35, 90], [7, 5.2, 25.0, 84], [12, 7.1, 25.05, 97], [3, 4.35, 25.5, 78], [0, 8.0, 25.4, 104], [14, 4.8, 24.0, 82], [5, 6.65, 24.0, 94]], CAM = [5.9, 30.3];
  const BRAINS = t => { const n = [713.6, 714.35, 715.1, 715.85].filter(a => t > a).length, last = [713.0, 713.6, 714.35, 715.1, 715.85][n], k = E.io(clamp((t - last) / 0.28)); return n ? mix(n % 2 ? -11 : 11, n % 2 ? 11 : -11, k) * (n === 1 && k < 1 ? 1 : 1) : 0; };
  /** The children before the foot. `think`: hands at their chins; `sea`: turned to the water behind them, pointing. */
  function council(t, { think = 0, at, sea = 0, start = 0 }) {
    for (const [n, [i, x, z, yaw]] of THINK.entries()) {
      const turned = E.io(clamp(sea * 1.4 - 0.06 * n)), points = ramp(turned, 0.75, 1) * (n % 3 === 0 ? 1 : 0), left = n % 2;
      const chin = { at: [0.135, 0.875, left ? -0.02 : 0.02], k: think, elbow: [0.2, -1, left ? -0.5 : 0.5] }, across = { at: [0.12, 0.62, left ? 0.08 : -0.08], k: think };
      kid(i, t, { x, z, y: heightAt(x, z), yaw: mix(yaw, yaw + (n % 2 ? 186 : -178), turned), at, tilt: BRAINS(t) * think + 5 * start, touch: think > 0 ? (left ? { left: chin, right: across } : { right: chin, left: across }) : null, hands: start > 0 || points > 0 ? { right: { up: 0.5 * points, pump: 0, open: max(start, 0.01) }, left: { open: max(start, 0.01) } } : null });
    }
  }
  function thyngsta(t, s, long) {
    const asks = w('thyngsta', 0), think = ramp(t, 712.6, 713.1), g = heightAt(...CAM);
    lens(film, t, { from: [mix(6.2, CAM[0], s / long), g + 1.0, mix(31.1, CAM[1], s / long)], to: [5.75, 1.42, 25], fov: 37, shake: 0.7 });
    light(6, 3, 18, 17); giantess(t, 0, { time: t * 0.35 }); friendsAt(t, { at: t < 713 ? [FOOT.x, 7, FOOT.z] : [6, 1, 26], more: { mosi: { ...PLACE.mosi, tilt: 0.7 * BRAINS(t) }, kambedla: { ...PLACE.kambedla, tilt: 0.7 * BRAINS(t) }, sloedla: { ...PLACE.sloedla, tilt: 0.7 * BRAINS(t) } } });
    const eye = at3(camera.position), up = 1 - ramp(t, 712.4, 712.9), us_ = hump(t, 714.0, 714.3, 717, 718);
    council(t, { think, at: [[[FOOT.x + 0.5, 6, FOOT.z], 0.9 * up], [[6 + 1.5 * sin(t * 0.8), 4.2, 34], 0.7 * (1 - up) * (1 - us_)], [eye, us_ + 0.02]] });
    friends.face(0.05 + 0.4 * hump(t, asks, asks + 0.3, 712.2, 712.6), 0.6, 0.55);
    return { sharp: 5.6, aperture: 0.004, track: { meters: 6, focus: faceOf(EGILL) } };
  }
  function sjor(t, s, long) {
    const no = w('syndir', 0), off = ramp(t, 719.2, 720.0, E.in), alive = 721.3, k = ramp(t, alive + 0.3, 725.2, E.io), rise = ramp(t, alive + 0.2, 724.2, E.io), g = heightAt(...CAM);
    const path = [mix(CAM[0], 3.5, k), g + 1.0 + (17 - 1.0) * rise - 2.5 * ramp(t, 723.6, 725.6, E.io), mix(CAM[1], -34, k)], aim = mix([5.75, 1.42, 25], [14, mix(3, -12, k), -150], ramp(t, alive + 0.1, 723.6, E.io));
    lens(film, t, { from: path, to: aim, fov: mix(37, 41, k), shake: 0.7 + 2.5 * hump(t, 719.2, 719.4, 719.7, 720.3) });
    light(6, 3, mix(18, -14, k), mix(17, 24, k));
    if (t < 720.1) giantess(t, 12 * off, { time: t * 0.35 }); friendsAt(t, { at: t < 721 ? [6, 1, 26] : [20, -5, -150] }); my.bird.on(t, crown.now(), { yaw: 250, size: 3.4 });
    if (t > 719.2) my.dust(t, 719.25, { x: FOOT.x, z: FOOT.z, far: 3.4, long: 1.2, n: 20, size: 1.5, alpha: 0.35 });
    const start = hump(t, no, no + 0.15, no + 0.9, no + 1.4), eye = at3(camera.position), sea = ramp(t, alive, alive + 0.7), leaves = hump(t, 719.1, 719.3, 720.2, 720.8);
    council(t, { think: 1 - ramp(t, no - 0.05, no + 0.12), start, sea, at: sea > 0.4 ? [12, 1, -90] : [[eye, 1 - leaves], [[FOOT.x, 8, FOOT.z], leaves + 0.01]] });
    friends.face(0.7 * start + 0.4 * leaves, 0.5 + 0.5 * start, 1 - 0.4 * start);
    return { sharp: mix(5.6, 130, k), aperture: 0.002, track: { meters: 6, focus: t < alive ? faceOf(EGILL) : undefined } };
  }

  // ---- 95: the blue whale -------------------------------------------------------------------------------------------------------------------------------------------------------
  // near the water, out in the bay: a blow as high as a house, and a back, and more back, and more, and at last her tail. The upper half of the
  // picture is left empty at the end, for a photograph and eight small Þórseðlur.
  const BLOW = M.blastur, OUT = { x: -62.4, z: -150 }, SEA = -15;
  function hvalur(t, s, long) {
    const far = -7.6 + 2.06 * (t - BLOW), dive = ramp(t, 733.6, 736.2, E.io), rises = ramp(t, BLOW - 0.55, BLOW + 0.5, E.out), tail = hump(t, 734.0, 735.9, 736.5, 737.6);
    lens(film, t, { from: [OUT.x - 0.8 + 0.15 * (t - BLOW), SEA + 2.5 + 0.12 * sin(t * 1.1), OUT.z + 19.5], to: [OUT.x + 0.7, SEA + 2.55 + 0.06 * sin(t * 1.1 + 1), OUT.z], fov: 39, shake: 0.7, far: 1.4 }); light(OUT.x, SEA + 2, OUT.z, 16);
    const high = -5.05 + 1.35 * rises + 0.16 * sin((t - BLOW) * 0.9) - 0.5 * dive;
    props.whale.place(OUT.x + far, SEA + high, OUT.z, { yaw: 0, pitch: mix(2.5, 0.6, ramp(t, BLOW, BLOW + 2.5)) - 7 * dive }); props.whale.sway(0.9 * sin(t * 1.5) * (1 - dive) + 1.6 * sin((t - 735) * 2.2) * tail, 30 * tail);
    props.whale.foam(OUT.x + far, SEA + 0.04, OUT.z, rises * (1 - 0.35 * dive));
    // her breath: a column out of the blowhole that widens, hangs in the air and thins away
    const hole = V(OUT.x + far + 8.4, SEA + high + 4.5, OUT.z); for (let i = 0; i < 130; i++) {
      const born = BLOW + 0.85 * chance(i), age = t - born; if (age < 0 || age > 3) continue;
      const a = i * 2.4, q = chance(i + 30) ** 0.8, v = 2.2 + 11.4 * q, h = v * (1 - exp(-age * 1.8)) / 1.8 * (1 - 0.06 * age), out = (0.1 + 0.9 * chance(i + 60)) * (0.1 + 0.15 * h) + 0.1 * age, x = hole.x - 2.06 * age * (0.35 + 0.65 * min(1, h / 3)) + out * cos(a);
      wind.puff(x, hole.y + h, hole.z + out * sin(a), 0.35 + 0.2 * h + 0.55 * age, 0.2 * min(1, age * 10) * (1 - ramp(age, 0.7, 3)), { tone: '#f4fbff', turn: i });
    }
    // small spray where she cuts the water
    for (let i = 0; i < 46; i++) { const cycle = 1.3 + 0.7 * chance(i), u = ((t + 9 * chance(i + 3)) % cycle) / cycle, x = -9 + 20 * chance(i + 11), side = 1.75 * max(0, 1 - (abs(x - 1.5) / 10.5) ** 2.6) ** 0.5; wind.puff(OUT.x + far + x - 0.6 * u, SEA + 0.1 + 0.34 * u, OUT.z + side + 0.15 + 0.3 * u, 0.45 + 0.7 * u, 0.2 * rises * (1 - u) * min(1, u * 8), { tone: '#ffffff', turn: i }); }
    return { sharp: 19.5, aperture: 0.004, track: { meters: 25 } };
  }

  // ---- 106: the last photograph ----------------------------------------------------------------------------------------------------------------------------------------
  // the class sits in front, near the lens, and the friends stand behind it: Mosi pushes his way to the front all the same, Grameðla smiles
  // a little too much, Uggeðla stands in the puddle, a whale waves out in the bay, and the bird comes down on Egill's head
  const LOKA = M.loka, PHOTO = { from: [1.6, 6.1, 34.5], to: [1.6, 3.8, 0], fov: 36 }, FRONT = 15.2;
  const POSED = { flugedla: { x: -14.1, z: 0.6, yaw: 92 }, kambedla: { x: -9.9, z: -0.9, yaw: 108 }, sloedla: { x: -0.5, z: -1.8, yaw: 114 }, gramedla: { x: 5.0, z: -1.2, yaw: 108 }, uggedla: { x: 10.6, z: 0.2, yaw: 106 }, thorsedla: { x: 20.0, z: -3.6, yaw: 167 } };
  /**
   * The last picture. `film.tile` holds what differs in the still for the book's tile (bekkjarmynd/flis.js), which shows a low, wide band of it:
   * photo (the lens), x and front (where the class is), mosi [x, z], whale [x, y, z], and any friend's own place.
   */
  function lokamynd(t, s, long) {
    const tile = film.tile ?? {}, AT = [tile.x ?? 2.4, tile.front ?? FRONT];
    lens(film, t, { ...PHOTO, ...tile.photo, shake: 0.7 * (1 - ramp(t, LOKA - 0.6, LOKA - 0.1)) });
    light(3, 3, tile.photo ? 6 : 2, 27);
    const eye = at3(camera.position), smile = ramp(t, w('allirBrosa', 2) - 0.2, w('allirBrosa', 2) + 0.5), more = ramp(t, w('allirBrosa', 4), w('allirBrosa', 4) + 0.5), snap = ramp(t, LOKA - 0.55, LOKA - 0.2);
    friendsAt(t, { at: eye, leave: ['mosi'], spread: ramp(t, LOKA - 1.5, LOKA - 0.6), more: { ...POSED, gramedla: { ...POSED.gramedla, jaw: 0.3 * smile + 0.25 * more, tilt: 4 * smile, look: -2 }, uggedla: { ...POSED.uggedla, y: 0.05 * leap(t, 821.6, { high: 1, long: 0.5 }) }, ...tile.friends } });
    film.pool(10.8, 1.0, 3.6, 2.0);
    const on = my.stroll('mosi', t, [[818.3, -4.9, 4.4], [821.7, ...(tile.mosi ?? [-3.5, 9.6])]], { faces: 80, look: -4 + 2 * drift(t, 4), turn: 5 * snap, tilt: 5 * hump(t, 821.9, 822.3, 823.2, 823.6), blink: blinks(t, 820.2, 822.4) });
    for (const i of ALL) { const p = ROW.get(i), sees = hump(t, 820.4 + 0.5 * chance(i), 820.8 + 0.5 * chance(i), 822.0, 822.4); kid(i, t, { ...p, x: p.x + AT[0], z: p.z + AT[1], at: [[eye, 1 - 0.8 * sees], [[-3.5, 3, 12], 0.8 * sees]], ...my.strike(i + 3, snap) }); }
    props.bench.visible = true; props.bench.position.set(AT[0] - 0.2, 0, 1.63 + AT[1]);
    // the bird
    const head = headOf(EGILL), top = V(head.x, head.y + 0.215, head.z + 0.03), lands = 822.3, f = clamp((t - lands + 1.3) / 1.3); if (f > 0) { const c = 1 - E.out(f); if (c > 0.01) props.bird.set(top.x - 5 * c, top.y + 2.6 * c * c + 0.5 * sin(PI * f), top.z - 3 * c, 40, { size: 3.4, tail: 10, tilt: 10 * sin(t * 26) }); else my.bird.on(t, top, { yaw: 75, size: 3.8 }); }
    const rise = ramp(t, 821.4, 822.8, E.out3); props.whale.place(...(tile.whale ?? [41, -15 - 24 * (1 - 0.62 * rise), -196]), { yaw: -82, pitch: -58, size: 2 }); props.whale.sway(1.4 * sin((t - 822) * 2.4) * rise, 24);
    friends.face(0.12 * smile, 0.4, 1);
    return { sharp: tile.sharp ?? 19, aperture: tile.aperture ?? 0.002, glare: hump(t, LOKA - 0.02, LOKA + 0.02, LOKA + 0.05, LOKA + 0.4), track: { meters: away([1.6, 1.4, 0]), focus: faceOf(EGILL), lock: snap } };
  }

  return { brekka, allir, fotur, haelo, argentino, thyngsta, sjor, hvalur, lokamynd };
}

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
    const k = ramp(t, say.shots.brekka.from + 0.5, 679.3, E.io), up = 10.6, z = mix(9.2, 50, k), x = mix(-17.4, 8, ramp(t, say.shots.brekka.from + 0.8, 679.2, E.io)), steps = hump(t, 673.3, 674, 678.4, 679.4), eye = [x + 0.05 * sin(t * 5.4) * steps, 1.45 + heightAt(x, z) + 0.06 * abs(sin(t * 5.4)) * steps, z];
    lens(film, t, { from: eye, to: [mix(-17.9, 8, ramp(t, 673.4, 679.2, E.io)), mix(1.0, 3.3, k), mix(5.4, 0, k)], fov: mix(34, 35, k), shake: 1 + 1.4 * steps });
    light(mix(-14, 7, k), 2.5, 0, mix(9, 31, k));
    friendsAt(t);
    for (const i of LINE) { const p = SPOT.get(i), waves = hump(t, 676.6 + chance(i), 677.1 + chance(i), 680.6 + chance(i), 681.2 + chance(i)); kid(i, t, { ...p, at: eye, hands: i % 3 ? { right: { up: (0.86 + 0.14 * sin(t * 11 + i)) * waves, open: waves } } : null }); }
    friends.face(0.1, 0.5, 1);
    return { sharp: mix(3.9, 50, k), aperture: 0.004, track: { meters: away([8, 1, 0]) } };
  }

  // ---- 106: the last photograph ----------------------------------------------------------------------------------------------------------------------------------------
  // the class sits in front, near the lens, and the friends stand behind it: Mosi pushes his way to the front all the same, Grameðla smiles
  // a little too much, Uggeðla stands in the puddle, a whale waves out in the bay, and the bird comes down on Egill's head
  const LOKA = M.loka, PHOTO = { from: [1.6, 6.1, 34.5], to: [1.6, 3.8, 0], fov: 36 }, FRONT = 15.2;
  const POSED = { flugedla: { x: -14.1, z: 0.6, yaw: 92 }, kambedla: { x: -9.9, z: -0.9, yaw: 108 }, sloedla: { x: -0.5, z: -1.8, yaw: 114 }, gramedla: { x: 5.0, z: -1.2, yaw: 108 }, uggedla: { x: 10.6, z: 0.2, yaw: 106 }, thorsedla: { x: 20.0, z: -3.6, yaw: 167 } };
  /** What the last picture is of; `only`: nobody but Þórseðla (for the tail that goes on outside it). */
  function lokamynd(t, s, long) {
    lens(film, t, { ...PHOTO, shake: 0.7 * (1 - ramp(t, LOKA - 0.6, LOKA - 0.1)) });
    light(3, 3, 2, 27);
    const eye = at3(camera.position), smile = ramp(t, w('allirBrosa', 2) - 0.2, w('allirBrosa', 2) + 0.5), more = ramp(t, w('allirBrosa', 4), w('allirBrosa', 4) + 0.5), snap = ramp(t, LOKA - 0.55, LOKA - 0.2);
    friendsAt(t, { at: eye, leave: ['mosi'], spread: ramp(t, LOKA - 1.5, LOKA - 0.6), more: { ...POSED, gramedla: { ...POSED.gramedla, jaw: 0.3 * smile + 0.25 * more, tilt: 4 * smile, look: -2 }, uggedla: { ...POSED.uggedla, y: 0.05 * leap(t, 821.6, { high: 1, long: 0.5 }) } } });
    film.pool(10.8, 1.0, 3.6, 2.0);
    const on = my.stroll('mosi', t, [[818.3, -4.9, 4.4], [821.7, -3.5, 9.6]], { faces: 80, look: -4 + 2 * drift(t, 4), turn: 5 * snap, tilt: 5 * hump(t, 821.9, 822.3, 823.2, 823.6), blink: blinks(t, 820.2, 822.4) });
    for (const i of ALL) { const p = ROW.get(i), sees = hump(t, 820.4 + 0.5 * chance(i), 820.8 + 0.5 * chance(i), 822.0, 822.4); kid(i, t, { ...p, x: p.x + 2.4, z: p.z + FRONT, at: [[eye, 1 - 0.8 * sees], [[-3.5, 3, 12], 0.8 * sees]], ...my.strike(i + 3, snap) }); }
    props.bench.visible = true; props.bench.position.set(2.2, 0, 1.63 + FRONT);
    // the bird
    const head = headOf(EGILL), top = V(head.x, head.y + 0.215, head.z + 0.03), lands = 822.3, f = clamp((t - lands + 1.3) / 1.3); if (f > 0) { const c = 1 - E.out(f); if (c > 0.01) props.bird.set(top.x - 5 * c, top.y + 2.6 * c * c + 0.5 * sin(PI * f), top.z - 3 * c, 40, { size: 3.4, tail: 10, tilt: 10 * sin(t * 26) }); else my.bird.on(t, top, { yaw: 75, size: 3.8 }); }
    const rise = ramp(t, 821.4, 822.8, E.out3); props.whale.place(41, -15 - 24 * (1 - 0.62 * rise), -196, { yaw: -82, pitch: -58, size: 2 }); props.whale.sway(1.4 * sin((t - 822) * 2.4) * rise, 24);
    friends.face(0.12 * smile, 0.4, 1);
    return { sharp: 19, aperture: 0.002, glare: hump(t, LOKA - 0.02, LOKA + 0.02, LOKA + 0.05, LOKA + 0.4), track: { meters: away([1.6, 1.4, 0]), focus: faceOf(EGILL), lock: snap } };
  }

  return { brekka, lokamynd };
}

// Part 10 of the script, Egill's (lines 97-107) and the viewer's (109): the smallest bird in Europe, thirteen of them along Egill, he has
// no record, fifteen plums, all the big friends bend their heads down to him for his photograph, and everybody points at the one who
// watches. Shots as in hluti1.js.
import { V, E, bend, chance, clamp, cross, drift, hump, keys, lens, mix, ramp, way } from './leikur.js';
import { EGILL, company } from './hluti1.js';
import { flyer } from './flugedla.js';
import { LONG_LENS, REACH, STEP, crew } from './vinir.js';
import { blinks, tyrant } from './gramedla.js';

const { sin, cos, PI, max, min, abs, exp } = Math;

export function egill(film, say, us = company(film, say)) {
  const { stage, friends, pupils, props, light, project, wind } = film;
  const { kid, go, lie, both, away, faceOf, headOf, leap, H, ALL, ROW, setBench } = us, { camera } = stage;
  const she = flyer(film), my = crew(film, us), rex = tyrant(film, my), w = say.word, M = say.moments, at3 = v => v.toArray(), point = (name, key) => friends.point(name, key).clone();
  /** A friend whose head is over (x, z). */
  const headAt = (name, x, z, yaw, o = {}) => { const all = { clip: 'idle', time: 0, ...o, yaw }; friends.pose(name, { ...all, x: 0, z: 0 }); const h = point(name, 'head'); return friends.pose(name, { ...all, x: x - h.x, z: z - h.z }); };
  /** The top of Egill's hair, where the bird sits. */
  const crown = () => { const h = headOf(EGILL); return V(h.x, h.y + 0.215, h.z + 0.02); };

  // ---- 107: his photograph -----------------------------------------------------------------------------------------------------------------------
  const CLICK = say.click.egill;
  function smellurE(t, s, long) {
    const k = s / long, on = w('metEgill', 13), snap = ramp(t, on - 0.1, on + 0.4), bow = ramp(t, 795.0, 797.6), lands = CLICK - 1.05;
    lens(film, t, { from: [mix(0.25, 0.1, k), mix(0.78, 0.74, k), mix(4.5, 3.9, k)], to: [0, 1.44, 0], fov: 44, shake: 0.7 * (1 - 0.7 * snap) });
    light(0, 1.6, -1.5, 7);
    const eye = at3(camera.position), down = (from, to) => mix(from, to, bow), breathe = n => 0.5 + 0.3 * sin(t * 0.9 + n);
    headAt('kambedla', -1.45, -0.75, 58, { time: breathe(1), look: down(8, 0), turn: down(0, -6), blink: blinks(t, 797.2) });
    headAt('mosi', 2.35, -1.15, 122, { time: breathe(2), look: down(6, -12), turn: down(0, 6), blink: blinks(t, 799.0) });
    headAt('gramedla', -2.1, -4.3, 66, { time: 0.8 + breathe(3), look: down(6, -16), turn: down(-10, 6), jaw: 0.1 * bow, blink: blinks(t, 796.4) });
    headAt('uggedla', 1.36, -5.5, 99, { time: 0.8 + breathe(4), look: down(6, -14), turn: down(10, -4), jaw: 0.1 * bow, blink: blinks(t, 800.2) });
    headAt('sloedla', -4.2, -3.6, 52, { time: breathe(5), look: down(4, -8), turn: -4, blink: blinks(t, 798.1) });
    headAt('thorsedla', -0.45, -4.4, 88, { clip: 'lowerHead', time: mix(1.4, 2.6, bow), blink: blinks(t, 798.6) });
    she.stand(0, { x: 1.06, z: -2.7, yaw: 108, idle: t, turn: 4, look: -8 });
    const up = ramp(t, on - 0.5, on + 0.2);
    kid(EGILL, t, { x: 0, z: 1.45, yaw: 90, at: [[eye, 1]], sway: 0.35, tilt: 3 * snap, touch: { right: { at: [mix(0.27, 0.2, up), mix(0.64, 1.2, up), mix(0.05, 0.3, up)], k: 1, elbow: [-0.2, -0.6, 0.8] } }, hands: { cup: 0.6 } });
    const hand = point('egill', 'rightHand'); props.plum.place(hand.x + 0.01, hand.y + 0.05, hand.z + 0.03, { yaw: 30 });
    const top = crown(), f = clamp((t - lands + 1.4) / 1.4); if (f > 0) { const c = 1 - E.out(f); if (c > 0.012) props.bird.set(top.x + 3.6 * c, top.y + 2.2 * c * c + 0.25 * sin(PI * c), top.z + 1.2 * c, 160, { size: 2, tail: 20 * sin(t * 60) * c, tilt: 12 * c }); else props.bird.sit(t, top.x, top.y, top.z, 62, { size: 2, seed: 4 }); }
    friends.face(0.1 * snap, 0.45, 1);
    return { sharp: camera.position.distanceTo(V(0, 1.1, 1.45)), aperture: 0.006, glare: hump(t, CLICK - 0.02, CLICK + 0.02, CLICK + 0.05, CLICK + 0.4), track: { meters: away([0, 1.1, 1.45]), focus: faceOf(EGILL), lock: snap } };
  }

  return { smellurE };
}

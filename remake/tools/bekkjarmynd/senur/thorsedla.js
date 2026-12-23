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
  const { kid, go, lie, both, away, faceOf, leap, H, ALL, ROW, setBench } = us, { camera } = stage;
  const she = flyer(film), my = crew(film, us), w = say.word, M = say.moments;
  const him = o => friends.pose('thorsedla', { clip: 'idle', ...o }), at3 = v => v.toArray(), point = (name, key) => friends.point(name, key).clone();
  const blinks = (t, ...list) => list.reduce((sum, b) => sum + hump(t, b, b + 0.07, b + 0.13, b + 0.25), 0);
  const crown = my.pin('thorsedla', 'Head', CROWN).learn();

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

  return { smellurT };
}

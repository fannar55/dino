// Part 7 of the script, Uggeðla (lines 65-73): a sail goes by behind the fence, she says hello, almost twelve children and longer than the
// bus, a sail taller than Egill, Grameðla is jealous, the river in the old world, one foot in the puddle and everybody is wet, and her
// photograph. Shots as in hluti1.js.
import { V, E, bend, chance, clamp, cross, drift, hump, keys, lens, mix, ramp, way } from './leikur.js';
import { topAt } from '../gamli.js';
import { EGILL, company } from './hluti1.js';
import { flyer } from './flugedla.js';
import { LONG_LENS, REACH, STEP, crew, evening } from './vinir.js';
import { blinks, tyrant } from './gramedla.js';

const { sin, cos, PI, max, min, abs, exp } = Math;

/** Wet through: `k` 0 to 1 makes the clothes and the hair of these children dark and glossy, and lays their hair flat. */
export function soak(film, who, k) {
  for (const i of who) if (i === EGILL) film.friends.soak(k); else { film.pupils.wet(i, k); if (!film.pupils.capped.includes(i)) film.pupils.press(i, 0.8 * k); }
}

export function uggedla(film, say, us = company(film, say)) {
  const { stage, friends, pupils, props, light, project, wind, PUDDLE: _ } = film;
  const { kid, go, lie, both, away, faceOf, leap, H, ALL, ROW, setBench } = us, { camera } = stage;
  const she = flyer(film), my = crew(film, us), rex = tyrant(film, my), w = say.word, M = say.moments, at3 = v => v.toArray(), point = (name, key) => friends.point(name, key).clone();
  const her = o => friends.pose('uggedla', { clip: 'idle', ...o }), sail = my.pin('uggedla', 'Spine', [0.17, 7.05, 0]).learn();
  const PX = 9.6, PZ = 7.6; // the puddle's middle

  /** Drops that fall off somebody who is wet: from the hands, the hair and the hem. */
  const drips = (t, x, z, seed, k = 1) => { for (let n = 0; n < 7; n++) { const c = chance(seed * 5.3 + n), beat = (t * (1.1 + 0.6 * c) + c * 7) % 1, high = [0.95, 0.5, 0.52, 0.3, 0.9, 0.62, 0.4][n], a = c * 40; if (beat < 0.75 * k) { const f = beat * 0.62, y = high - 4.9 * f * f; if (y > 0) props.water.put(x + 0.17 * cos(a), y, z + 0.17 * sin(a), 0.012, 0, -9.8 * f - 0.1, 0); } } };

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

  return { smellurU };
}

// Part 6 of the script, Grameðla (lines 55-64): rings run over the puddle, a roar, she has to stand still, ten children and a bus are as
// long as she is, a newborn child weighed more than she did newly hatched, she ate and grew, her bite, an elephant on a sandwich, a smile
// with all her teeth, and her photograph. Shots as in hluti1.js.
import { V, E, bend, chance, clamp, cross, drift, hump, keys, lens, mix, ramp, way } from './leikur.js';
import { topAt } from '../gamli.js';
import { EGILL, company } from './hluti1.js';
import { flyer } from './flugedla.js';
import { LONG_LENS, REACH, STEP, crew, evening } from './vinir.js';
import { ferns } from './ungar.js';

const { sin, cos, PI, max, min, abs, exp } = Math;

/** What Uggeðla's shots need too: the bus with the bird on its mirror, and where Grameðla's face is. */
export function tyrant(film, my) {
  const { friends, props } = film;
  /** The bus with its middle at (x, z), its front towards +x; answers with where the mirror nearest to us is. */
  const bus = (x, z, { y = 0, scale = 1, roll = 0 } = {}) => { const { bus } = props; bus.visible = true; bus.position.set(x, y, z); bus.scale.setScalar(scale); bus.rotation.set(roll * PI / 180, 0, 0); bus.updateMatrixWorld(true); film.later(() => { bus.scale.setScalar(1); bus.rotation.set(0, 0, 0); }); return bus.localToWorld(bus.userData.mirror.clone()); };
  const snout = my.pin('gramedla', 'Head', [4.35, 4.42, -0.02]).learn(), mouth = my.pin('gramedla', 'Head', [4.2, 3.72, -0.02]).learn();
  return { bus, snout: () => snout.now(), mouth: () => mouth.now() };
}
export const blinks = (t, ...list) => list.reduce((sum, b) => sum + hump(t, b, b + 0.07, b + 0.13, b + 0.25), 0);

export function gramedla(film, say, us = company(film, say)) {
  const { stage, friends, pupils, props, light, project, wind } = film;
  const { kid, go, lie, both, away, faceOf, leap, H, ALL, ROW, setBench } = us, { camera } = stage;
  const she = flyer(film), my = crew(film, us), rex = tyrant(film, my), w = say.word, M = say.moments, at3 = v => v.toArray(), point = (name, key) => friends.point(name, key).clone();
  const her = o => friends.pose('gramedla', { clip: 'idle', ...o });

  // ---- 64: her photograph ---------------------------------------------------------------------------------------------------------------------
  const CLICK = say.click.gramedla, CLASS = [[EGILL, 1.35, 3.6], [5, 0.45, 3.75], [9, 2.35, 3.3], [12, -0.45, 3.5], [3, 3.3, 2.9], [7, -1.4, 3.15], [14, 4.25, 2.4], [1, -2.35, 2.75], [6, 5.2, 1.9]];
  function smellurG(t, s, long) {
    const k = s / long, on = w('metGramedla', 2), snap = ramp(t, on - 0.05, on + 0.35), grin = ramp(t, CLICK - 0.16, CLICK - 0.02);
    lens(film, t, { from: [mix(1.0, 1.2, k), mix(2.3, 2.5, k), mix(16.4, 17.6, k)], to: [0.95, 2.5, 0], fov: 29, shake: 0.8 * (1 - 0.7 * snap) });
    light(0.4, 2, 0, 10.5);
    const eye = at3(camera.position);
    her({ x: -0.3, z: 0.2, yaw: 30, time: 1.0 + 0.3 * sin((t - CLICK) * 0.8), turn: mix(14, 26, snap), look: 2 - 4 * snap, jaw: 0.14 * snap + 0.42 * grin, blink: blinks(t, CLICK - 2.1) });
    my.bird.on(t, rex.bus(0.9, -4.9), { yaw: 70, size: 3.7 });
    she.stand(0, { x: -4.0, z: -4.9, y: 3.26, yaw: 58, idle: t, turn: 10, look: -6 });
    friends.pose('mosi', { x: 14.6, z: -16.4, yaw: 124, clip: 'idle', time: 0.6 + 0.3 * sin(t * 0.8), look: 2 });
    CLASS.forEach(([i, x, z], n) => { const c = on + 0.04 * n; kid(i, t, { x, z, yaw: 90 - x * 3, at: eye, tilt: 5 * snap * (n % 2 ? 1 : -1), ...my.strike(n + 2, ramp(t, c - 0.05, c + 0.28)) }); });
    friends.face(0.12 * snap, 0.4, 1);
    return { sharp: 16.4, aperture: 0.004, glare: hump(t, CLICK - 0.02, CLICK + 0.02, CLICK + 0.05, CLICK + 0.4), track: { meters: away([0, 1.4, 0]), focus: project(at3(point('gramedla', 'rightEye'))), lock: snap } };
  }

  return { smellurG };
}

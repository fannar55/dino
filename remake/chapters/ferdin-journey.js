// Ferðin til baka, from Egill's lift through the second chorus. The film cuts on the
// measured bars. All choreography is sampled, including the river, leaves and spray:
// jumping to a verse, repeating it or turning the tablet needs no simulation warm-up.
import * as THREE from 'three';
import { barAt, BARS, pulseAt } from './ferdin-score.js';
import { SONG } from './ferdin-song.js';
import { createJourneyProps } from './ferdin-journey-props.js';

const { sin, cos, PI, min, max } = Math;
const mix = THREE.MathUtils.lerp;
const clamp = u => min(1, max(0, u));
const ease = THREE.MathUtils.smoothstep;
const fract = u => u - Math.floor(u);
const bell = (t, peak, duration) => 1 - ease(Math.abs(t - peak), 0, duration);
const arc = u => 4 * u * (1 - u);
const TAU = 2 * PI;
const gold = 0xffca65, blue = 0xaaf2ff, lilac = 0xd895ff;
const liftOff = BARS[31], caught = BARS[32];
// Every second beat, except that he waits a full bar on the second “Við stöðvumst”.
const landings = BARS.slice(56, 64).flatMap((t, i) => i === 2 ? [t] : [t, (t + BARS[57 + i]) / 2]);
landings.push(BARS[64]);

export function createJourney({ scene, cast, reduced, map }) {
  const group = new THREE.Group();
  group.name = 'Ferðin til baka · Minningar';
  scene.add(group);
  const props = createJourneyProps(group, map);
  const v = new THREE.Vector3();
  const shade = new THREE.Color();
  const pale = new THREE.Color(0xffffff);
  const motion = reduced ? 0 : 1;
  const pace = reduced ? 0.32 : 1;
  // r is the usable horizontal radius at the stage origin. For a portrait the shots
  // come around to face the camera and stack in depth instead of simply shrinking.
  let r, portrait, stage;

  function grounded(name, pose, width = 1.55, alpha = 0.54) {
    stage.shadow(pose.x, pose.y, pose.z || 0, pose.h * width, pose.h * 0.24, alpha);
    cast.pose(name, pose);
  }

  function entourage(x, y, z, size, t, alpha = 1) {
    stage.butterfly(x, y, z, size, 0.38 * sin(t * 3.2), alpha);
    if (reduced) return;
    for (let i = 1; i < 21; i++) {
      const u = fract(i * 0.2499 + t * 1.23);
      stage.speck(x - size * u * (0.7 + 0.3 * sin(i)), y - size * u * u + 0.16 * sin(i * 17 + t * 3),
        z - 0.1, size * 0.1, alpha * (1 - u), gold);
    }
  }

  function rustle(t, drift, count = 26) {
    if (reduced) return;
    for (let i = 0; i < count; i++) {
      const z = i % 4 - 1;
      const u = fract(i * 0.813 + drift);
      const x = (1 - 2 * u) * (r + 1.7);
      const y = 6 - 12 * fract(i * 0.377 + t * 0.096) + 0.23 * sin(3 * t + i);
      props.leaf(x, y, z, 0.07 + (i % 7) * 0.021, i + t * 2.8, i % 3 ? 0xd4e95e : gold);
    }
  }

  // The hill falls away from Egill, but Mosi keeps running until he reaches its lip.
  // A single star on the same axis as the butterfly becomes the dew on a fern.
  function ascent(t) {
    const climb = ease(t, 0.45, BARS[6]);
    const turn = ease(t, 4.65, 9.16);
    const run = ease(t, 0, 5.58);
    const dew = ease(t, 11.25, 14.46);
    const zoom = 1 + (0.43 - 0.41 * climb) * pace;
    const x = r * (0.34 - 0.19 * turn - 0.28 * dew);
    const y = -1.32 + 2.39 * climb + 0.13 * sin(t * 2.4) * motion
      + 4.12 * ease(t, 12.8, 14.23);
    const h = min(3.42, r * 0.92 + 0.63) * (0.61 + 0.39 * turn);
    stage.light('night');
    if (t < BARS[6]) {
      stage.bg('summit', { zoom, x: 0.31 + run * 0.2, y: 1 });
      const floor = -3.2 + 1.8 * (zoom - 1);
      const mh = min(4.17, 1.28 + r * 0.56) * (1 - 0.66 * climb);
      const mx = r * (-0.78 + 0.56 * run);
      grounded('mosi', { x: mx, y: floor, h: mh, yaw: 23 + 15 * run + 24 * portrait, turn: 17,
        clip: t < 5.46 ? 'walk' : 'idle', time: min(t, 5.46) * 1.49 + max(0, t - 5.46),
        look: 14 + 31 * run, jaw: 0.21 + 0.47 * bell(t, 4.8, 1.89), step: 0.58 * bell(t, 7.3, 1.8) });
      const tip = cast.point('mosi', 'horn');
      const fly = ease(t, 1.4, 9.1);
      const wingX = mix(tip.x, x - 0.29 * h, fly) + 0.11 * r * sin(1.62 * t) * arc(fly);
      const wingY = mix(tip.y + 0.2, y + 0.7 * h, fly) + 1.18 * arc(fly);
      entourage(wingX, wingY, 1.3, 0.5 + 0.23 * fly, t);
      stage.flash((1 - ease(t, 0, 0.97)) * 0.42);
    } else {
      stage.bg('sky', { zoom: 1 + 0.16 * dew * motion, x: 0.57, y: 0.54 });
      entourage(x - 0.29 * h, y + 0.7 * h, 1.3, 0.73, t);
    }
    cast.pose('egill', { x, y, z: 0, h, yaw: 145 - 36 * turn, pitch: -6 * run, roll: -6,
      clip: 'lifted', time: t * 0.79, wave: bell(t, 5.65, 2.2), look: -24 + 23 * dew });
    const sx = mix(x, 0, dew), sy = mix(y - 0.11, 0.65, dew);
    stage.glow(sx, sy + 0.8, -1.2, 6, 0.74);
    for (let i = 0; i < (reduced ? 16 : 104); i++) {
      const u = fract(i * 0.77639 + t * 0.38 * motion), a = i * 1.4839 + t * 2 * motion;
      const spread = (0.22 + u * u * 1.23) * (1 - dew) + dew * (i % 11);
      stage.speck(sx + cos(a) * spread, sy - u * 5 + dew * (i % 9), 0.51 * sin(a),
        0.072 + 0.124 * (i % 3) / 3, 1 - u, i % 3 ? gold : 0xffffff);
    }
    stage.star(sx, sy, 0.85, 0.48 + 1.05 * dew);
    stage.flash(0.55 * bell(t, BARS[6], 0.53));
    stage.flash(0.86 * ease(t, 13.66, BARS[8]));
  }

  function woods(t) {
    const u = ease(t, BARS[8], 20.86);
    const dew = 1 - ease(t, 14.91, 16.91);
    const zoom = 1.08 + 0.24 * pace * (1 - u);
    const x = r * (-0.53 + u * 0.38);
    const h = min(4.32, r * 0.68 + 1.34);
    stage.bg('forest', { zoom, x: 0.28 + 0.33 * u, y: 1 });
    stage.light('dawn');
    stage.flash(0.86 * (1 - ease(t, BARS[8], 15.26)));
    const floor = -2.87 + (zoom - 1) * 2.1;
    grounded('egill', { x, y: floor, h, yaw: 35 + 17 * portrait, time: (t - BARS[8]) * 0.91,
      clip: 'walk', look: 15 - 33 * bell(t, 19.18, 1.5) }, 0.65);
    const bx = x + 0.33 * r + 0.34 * sin(t * 1.8) * motion;
    entourage(bx, floor + h * 0.91 + 0.44 * sin(t * 2.16), 1.64, 0.83, t);
    if (dew > 0) {
      const opening = 1 - dew;
      const dx = (0.03 + opening * 0.95) * r;
      const dy = 0.64 - opening * 3.24;
      props.fern(dx - 1.15, dy - 3.93, 2.92, 3.66, 0.38, 0.04 * sin(t));
      props.frond(dx - 2.02, dy - 2.6, 1.37, 3.69, -0.02, 0.21 + 0.04 * sin(t));
      stage.glow(dx, dy, 5.71, 2.3, dew * 0.62, blue);
      props.drop(dx, dy, 5.76, 0.16 * dew, blue, 1.21);
      stage.speck(dx - 0.035, dy + 0.06, 5.89, 0.27, dew, 0xffffff);
    }
    for (let i = 0; i < 30 && !reduced; i++) {
      const a = i * 2.68;
      const f = fract(1.7 * (t - BARS[8]) + i * 0.127);
      props.drop(x - 0.11 * h - f * (0.51 + sin(a)), floor + f * (1 - f) * (1.72 + sin(a)), 0.6,
        0.033 * (1 - f), i % 3 ? gold : 0xfff0ac);
    }
    rustle(t, t * 0.039, 10);
  }

  // A map held out in the boy's hand becomes a stage in its own right. The roots are
  // children of the open page's matrix so there is no slide while the camera pushes in.
  function pages(t) {
    const u = ease(t, 20.86, 24.2);
    const grow = ease(t, 24.24, 28.7);
    const pull = ease(t, 28.7, 33.98);
    stage.bg('forest', { zoom: 1.1 + (0.18 * u + 0.31 * pull) * pace, x: 0.6, y: 1 });
    stage.light('gold');
    const x = mix(-0.15, -0.49 + 0.37 * portrait, u) * r;
    const h = min(5.15, 2.62 + 0.51 * r + 1.74 * portrait) * (1 + 0.21 * pull);
    const y = -2.85 - 0.5 * pull;
    grounded('egill', { x, y, h, yaw: 40 + 25 * portrait, clip: 'point', time: t,
      look: -12 - 18 * u + 23 * pull, turn: 8 * sin(2 * t), blink: bell(t, 27.11, 0.12) }, 0.62);
    const palm = cast.point('egill', 'rightHand');
    const w = mix(0.56, min(5.84, 0.82 * r + 0.99), u) * (1 + (0.33 - 0.19 * portrait) * pull);
    const bx = mix(palm.x, r * 0.21 * (1 - portrait), u);
    const by = mix(palm.y, -0.94 + 0.13 * sin(2.2 * t) * motion, u);
    const bz = mix(palm.z + 0.3, 2.55, u) + pull;
    const page = props.openBook(bx, by, bz, w, 0.79 - 0.32 * grow + 0.055 * sin(t) * motion,
      -0.13 * (1 - 2 * pull) * motion, ease(t, 21.32, 23.8));
    for (let i = 0; i < 13; i++) {
      const left = i % 2 ? -1 : 1;
      const px = left * (0.093 + 0.334 * fract(i * 0.367));
      const pz = -0.235 + 0.17 * fract(i * 0.618);
      const rise = ease(t, 23.6 + i * 0.36, 24.52 + i * 0.36);
      const height = rise * (0.14 + 0.15 * fract(i * 0.816)) * (1 - 0.18 * pull);
      props.tree(page, px, pz, height, i * 2.94, i % 3 ? 'broadleaf' : 'treeFern');
      if (rise > 0 && rise < 1) {
        v.set(px, height, pz).applyMatrix4(page.matrix);
        stage.glow(v.x, v.y, v.z + 0.17, 1.25, arc(rise));
      }
    }
    for (let i = 0; i < 29; i++) {
      const a = i / 28;
      v.set(0.061 * sin(a * TAU), 0.014, 0.25 - a * 0.5).applyMatrix4(page.matrix);
      stage.speck(v.x, v.y, v.z, 0.102, ease(t, 22.2 + a, 22.95 + a), gold);
    }
    for (const sign of [-1, 1]) {
      const step = ease(t, 28.74 + sign * 0.25, 30.75 + sign * 0.25);
      if (!step) continue;
      v.set(sign * 0.263, 0.003, 0.165).applyMatrix4(page.matrix);
      const gh = step * w * (0.187 + 0.07 * pull);
      grounded(sign < 0 ? 'gramedla' : 'sloedla', {
        x: v.x, y: v.y, z: v.z, h: gh, yaw: sign < 0 ? 34 : 146, clip: 'idle',
        time: t, jaw: 0.45 + 0.34 * sin(5.4 * t), look: 8 + 14 * sin(3.3 * t),
      });
    }
    const beat = pulseAt(t);
    stage.glow(bx, by + 0.25, bz + 0.25, w, 0.29 + beat * 0.2);
    entourage(bx + 0.21 * w * sin(t * 1.32), by + w * (0.54 + 0.07 * cos(t * 1.8)), bz, 0.65, t);
    stage.flash(0.73 * ease(t, 33.25, BARS[19]));
  }

  function giants(t) {
    const approach = ease(t, BARS[19], BARS[24]);
    const look = ease(t, 38.01, 40.62);
    const laugh = bell(t, 36.3, 1.35);
    const h = min(5.71, r * 0.62 + 1.95) * (1 + approach * 0.16);
    stage.light('dawn');
    stage.bg('forest', { zoom: 1.01 + 0.17 * approach * motion, x: 0.48, y: 1 });
    stage.flash(0.73 * (1 - ease(t, BARS[19], 34.68)));
    for (const sign of [-1, 1]) {
      const name = sign < 0 ? 'gramedla' : 'sloedla';
      const yaw = 90 + sign * (47 - portrait * 24);
      const dx = (sign < 0 ? 0.79 : 0.69) * h * cos(yaw * PI / 180);
      const x = sign * r * (0.41 - 0.08 * approach + 0.11 * portrait) - dx;
      grounded(name, { x, y: -2.93, z: -2.15, h, yaw, time: t, look: -12 + 19 * laugh - 19 * look,
        jaw: 0.31 + laugh * (0.45 + 0.22 * sin(14 * t)), turn: sign * (12 - 25 * look) });
    }
    const eh = h * 0.51;
    grounded('egill', { x: 0, y: -2.59, z: 1.35, h: eh, yaw: 120 - 65 * approach,
      clip: t < 35.03 || t > 36.18 ? 'idle' : 'hop', time: t - 35.03 + (t < 35.03 ? 3.2 : 0),
      look: 28 - 59 * look, turn: 19 * sin(2 * t), wave: 0.58 * bell(t, 36.9, 0.83) }, 0.67);
    entourage(r * 0.23 * cos(t * 1.4), mix(2.54, -1.7, look), 2.01, 0.73, t);
    rustle(t, t * 0.03, 12);
  }

  // The singer holds his breath. Use the same frozen second for the actor, footprints,
  // background and suspended leaves. Only the butterfly flies across the shot.
  function trail(second) {
    const t = second - min(0.98, max(0, second - 46.10));
    const u = ease(t, BARS[24], 46.1);
    const away = ease(t, 46.1, 54.23);
    const zoom = 1 + 0.45 * (1 - away) * pace;
    stage.bg('forest', { zoom, x: 0.24 + 0.5 * away, y: 1 });
    stage.light('gold');
    const h = min(5.2, r * 0.6 + 1.91) * (1 - 0.37 * away);
    const x = r * (-0.59 + 0.35 * u + 0.38 * away);
    const y = -2.37 - 0.42 * away;
    const bob = 0.08 * away * Math.abs(sin(14.1 * t)) * motion;
    grounded('egill', { x, y: y + bob, h, yaw: 31 - 43 * away + 14 * portrait, time: 1.11 * t,
      clip: 'walk', look: -26 + 51 * away, pitch: -4 * away }, 0.69);
    for (let i = 0; i < 12; i++) {
      const f = ease(t, BARS[24] + 0.86 * i, BARS[24] + 0.86 * i + 0.39);
      const d = i - 6.7 * away;
      if (!f || d < -2.4 || d > 5.6) continue;
      const size = min(3.41, r * 0.58) * (1.14 - 0.092 * d) * (1 - 0.33 * away) * f;
      const px = r * (0.082 + (0.34 + 0.11 * portrait) * d);
      const py = y - 0.09 + d * 0.054 + (i % 2 ? 0.16 : -0.16);
      const z = -0.58 - d * 0.51;
      props.footprint(px, py, z, size, 0.27, 0.19, 0xffefd7);
      stage.glow(px, py, z + 0.52, size, 0.31 + 0.63 * arc(f));
      stage.shadow(px, py - 0.04, z - 0.46, size * 1.07, size * 0.43, 0.7);
    }
    const fly = ease(second, 46.02, 47.31);
    entourage(x + 0.26 * r + 0.22 * r * fly, y + h * (0.42 + 0.58 * fly) + 0.37 * sin(3 * second), 1.63, 0.84, second);
    rustle(t, (t - 42) * 0.091);
    if (second > 51.68) {
      const flyIn = ease(second, 51.68, liftOff);
      cast.pose('flugedla', { x: r * (-1.32 + 0.85 * flyIn), y: 1.17 + 0.62 * sin(second),
        z: -4.5, h: 2.18 * flyIn, yaw: 32, clip: 'fly', time: second, pitch: -12, roll: 14 });
    }
  }

  // Keep the rider locked to the saddle after the catch, including through the roll
  // and a turn toward the camera. The two actors have independent rig origins.
  function ride(t, x, y, h, yaw, pitch, roll, catchUp = 1) {
    cast.pose('flugedla', { x, y, h, yaw, pitch, roll, clip: 'carry', time: t * (reduced ? 0.57 : 1.08),
      look: -12 + 2.1 * sin(t * 2.1), turn: 14, jaw: 0.28 + 0.22 * sin(t * 3.6) });
    const seat = cast.point('flugedla', 'saddle');
    const eh = h * 0.294;
    const egill = cast.pose('egill', { x: 0, y: 0, h: eh, yaw, pitch: pitch * 0.82, roll: roll * 0.85,
      clip: 'sit', time: t, look: -9 + 14 * sin(t * 1.5), wave: 0.9 * bell(t, 77.14, 1.24) });
    const delta = seat.sub(cast.point('egill', 'seat'));
    if (catchUp < 1) {
      delta.lerp(v.set(r * 0.14, 1.43, 0), 1 - catchUp);
      // He comes down from the camera side of the crest, just as her wing opens.
      delta.y += 0.88 * arc(catchUp);
      delta.z += 1.32 * arc(catchUp);
    }
    egill.position.add(delta);
    if (reduced) return;
    for (const sign of [-1, 1]) {
      const wing = cast.point('flugedla', sign < 0 ? 'LeftFinger2' : 'RightFinger2');
      for (let i = 0; i < 23; i++) {
        const u = fract(t * 1.45 + i * 0.173);
        stage.speck(wing.x - u * h * 0.58, wing.y - u * pitch / 22 + 0.094 * sin(33 * i),
          wing.z - 1.7 * u, 0.05 + 0.099 * u, 0.83 * (1 - u), i % 3 ? gold : 0xffffff);
      }
    }
  }

  function leap(t) {
    const jump = ease(t, liftOff, 56.29);
    const meet = ease(t, 56.29, caught);
    const h = min(5.93, 2.6 + 0.63 * r);
    const x = mix(-0.46, -0.28, jump) * r;
    stage.bg('forest', { zoom: 1.02 + 0.1 * jump, x: 0.52, y: 1 - jump });
    stage.light('gold');
    if (t < 56.29) {
      cast.pose('flugedla', { x, y: 1.41 - 5.51 * jump, z: -3 + 3 * jump, h: h * (0.42 + 0.58 * jump),
        yaw: 11, clip: 'carry', time: t * 1.08, pitch: -17, roll: 9 });
      const spring = ease(t, 55.65, 56.29);
      cast.pose('egill', { x: r * 0.14, y: -2.7 + 3.92 * spring, h: mix(3.17, h * 0.294, jump),
        yaw: 26, clip: 'hop', time: 0.23 + 0.39 * jump, once: true });
    } else ride(t, x, -4.1 + meet * 0.54, h, 16, -12 + meet * 21, 21, meet);
    const light = ease(t, 56.27, caught);
    stage.glow(0, 0, 1, 8, 0.51 * light);
    stage.flash(0.68 * light);
    rustle(t, t * 0.17);
  }

  function flight(t) {
    const dive = ease(t, BARS[36], BARS[39]);
    const rise = ease(t, BARS[39], BARS[41]);
    const arcDown = dive - rise;
    const sweep = ease(t, BARS[32], BARS[36]);
    const bank = ease(t, BARS[41], BARS[44]);
    const depart = ease(t, BARS[45], BARS[47]);
    const waterfall = t >= BARS[36] && t < BARS[41];
    if (waterfall) {
      stage.bg('falls', { zoom: 1 + 0.43 * pace, x: 0.62 - 0.23 * dive, y: 0.08 + 0.89 * dive });
      stage.light('river');
    } else {
      stage.bg('flight', { zoom: 1 + 0.33 * pace, x: 0.07 + 0.86 * (t < BARS[36] ? sweep : bank),
        y: 0.62 - 0.31 * bank + 0.62 * depart });
      stage.light('dawn');
    }
    const yaw = 22 + 37 * sweep - 34 * dive + 36 * rise - 41 * bank + 5 * portrait;
    const pitch = (8 - 13 * sweep - 21 * sin(dive * PI) + 24 * sin(rise * PI)) * pace;
    const roll = (17 + 7 * sin(1.61 * t) + 8 * arcDown + 5 * bank) * pace;
    const h = min(7.43, 2.42 + r * 0.73) * (0.83 + 0.13 * sweep - 0.19 * arcDown + 0.14 * bank - 0.41 * depart);
    const x = r * (-0.26 + 0.21 * sweep - 0.21 * dive + 0.19 * rise - 0.17 * bank + 1.61 * depart);
    const y = 0.65 - 0.73 * h + (0.36 * sin(2.72 * t) - 0.39 * arcDown) * pace + 1.81 * depart;
    ride(t, x, y, h, yaw, pitch, roll);
    stage.flash(0.68 * (1 - ease(t, caught, caught + 0.66)));
    if (waterfall && !reduced) {
      // The spray rushes up past the wings as the flight descends below the rainbow.
      for (let i = 0; i < 89; i++) {
        const f = fract(i * 0.738 + t * 0.47);
        const z = 3 + 2.31 * sin(i * 7.9);
        const dx = r * (2 * fract(i * 0.469) - 1.25 * f);
        const dy = -5.3 + f * 10.6;
        const a = arc(f) * (0.28 + 0.72 * arcDown);
        stage.speck(dx, dy, z, 0.068 + 0.13 * fract(i * 0.411), a, blue);
        if (i % 7 === 0) stage.glow(dx, dy, z, 4, a * 0.24, 0xe9f9ff);
      }
    }
    for (const cut of [BARS[36], BARS[41]]) stage.flash(bell(t, cut, 0.35) * 0.45, 0xd3faff);
    if (t > BARS[45]) rustle(t, t * 0.13, 36);
  }

  function longNeck(t) {
    const part = ease(t, 86.72, 90.34);
    const reveal = ease(t, SONG.liftHead - 0.03, 92.15);
    const wink = bell(t, 86.03, 0.176) + bell(t, 86.5, 0.114);
    const view = ease(t, 83.44, 85.62);
    const u = ease(t, 93.68, BARS[56]);
    const targetX = r * (0.18 - 0.4 * reveal);
    const h = mix(33.8 - 7.28 * portrait, 5.94, reveal);
    const yaw = 164 - 16 * reveal - 23 * reveal * portrait;
    stage.bg('forest', { zoom: 1.01 + 0.52 * pace * (1 - reveal), x: 0.43 + u * 0.26, y: 1 });
    stage.light(reveal < 0.14 ? 'river' : 'dawn');
    shade.setHex(0x667897).lerp(pale, ease(t, 87.6, 90.14));
    const dino = cast.pose('thorsedla', { x: 0, y: 0, h, yaw, clip: 'liftUp',
      once: true, time: max(0, (t - SONG.liftHead) * 2.26), tint: shade,
      blink: wink, rim: 0.32 + 0.68 * reveal, look: -11 * reveal, jaw: 0.19 + 0.45 * bell(t, 90.85, 0.82) });
    const eye = cast.point('thorsedla', 'eye');
    const dx = targetX - eye.x;
    // Track her eye as the neck rises. Interpolating the actor origin would carry
    // her face out of shot while the neck is uncoiling and the lens pulling back.
    const dy = mix(0.21, 3.36, reveal) - eye.y;
    const dz = mix(-1.3, -1.08, reveal) - eye.z;
    dino.position.add(v.set(dx, dy, dz));
    const visible = view * (1 - reveal) * (1 - wink);
    stage.glow(targetX, dy + eye.y, dz + eye.z + 0.16, 1.6, 0.32 * visible);
    stage.speck(targetX - 0.07, dy + eye.y + 0.07, dz + eye.z + 0.18, 0.22, visible, 0xffedb5);
    stage.shadow(dx, dy, dz, h * 2, h * 0.27, 0.65 * reveal);
    // The parted fronds frame the open eye before its owner raises her neck.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const f = 1 - part;
        const x = r * side * (0.84 - 0.44 * f + 0.051 * i) + 0.42 * f;
        const sway = side * (-0.11 + part * 0.31 + 0.13 * sin(t * 2.25 + i) * motion);
        props.fern(x, -3.55 - 0.28 * i, 3.3 + i * 0.22, 1.89 + (1.36 + 0.31 * i) * f, i + side * 0.62,
          sway, i % 2 ? 0x9ceb98 : 0xe9ffbd);
        if (f > 0) {
          const spread = r * (0.45 + 0.13 * i - 0.11 * view);
          const dx = side * spread - (side < 0 ? 1 : 0.26);
          props.frond(dx, -3.3 - i * 0.17, 1.31 + i * 0.32, (3.31 + 0.79 * i) * f,
            0.17 * i, side * (0.03 + 0.19 * i) + sway - 0.21);
        }
      }
    }
    if (part > 0) {
      const x = r * (-1.24 + part * 0.74 + u * 1.22);
      const h = min(3, 1.42 + 0.36 * r) * (0.84 + 0.16 * u);
      grounded('egill', { x, y: -2.67, z: 0.65, h,
        clip: part < 1 || t >= 93.68 ? 'walk' : 'idle', time: 1.24 * t, yaw: -19 + 45 * u,
        look: 42 - 53 * u, wave: 0.95 * bell(t, 92.55, 1.16) }, 0.71);
      if (u > 0) {
        const lx = r * (0.68 - 1.8 * u);
        props.log(lx, -2.94, -0.27, 0.47);
        stage.shadow(lx, -2.94, -0.27, 2.3, 0.63, 0.6);
      }
      entourage(x + r * 0.25, -0.73 + 0.38 * sin(t * 2.93), 1.3, 0.61 * part, t);
    }
    rustle(t, t * 0.052, 14);
  }

  function river(t) {
    stage.light('river');
    const u = ease(t, BARS[56], BARS[64]);
    stage.bg('river', { zoom: 1 + 0.17 * pace, x: 0.12 + 0.76 * u, y: 0.55 });
    props.water(t, stage);
    const w = props.level;
    const k = landings.findIndex(second => second > t);
    const i = k < 0 ? landings.length - 2 : max(0, k - 1);
    // The first complete hop uses every two beats. On the repeated "Við stöðvumst"
    // the next stone waits a full bar. Advance x only during the clip's airborne frames.
    const gap = landings[i + 1] - landings[i];
    const clock = clamp((t - landings[i + 1] + 0.86) / 0.86);
    const hop = clock * 1.15;
    const flight = clamp((hop - 0.42) / (0.88 - 0.42));
    const step = i + flight;
    const spacing = min(2.28, 0.47 * r);
    const shift = r * (-0.36 + 0.65 * u);
    const camera = (i + clamp((t - landings[i]) / gap)) * spacing - shift;
    const y = w + 0.56;
    const eh = min(2.94, 1.84 + 0.36 * r);
    for (let j = max(0, i - 7); j < min(i + 8, landings.length); j++) {
      const x = j * spacing - camera;
      const raised = ease(t, landings[j] - 1.01, landings[j] - 0.31);
      if (!raised) continue;
      const ripple = ease(t, landings[j] - 0.65, landings[j] + 0.95);
      const width = 0.86 * spacing;
      const splash = bell(t, landings[j], 0.22);
      props.rock(x, w - 0.05 - (1 - raised) * 0.61, 0, width, 0.61, 0.4 * j);
      stage.shadow(x, w + 0.02, 0.28, width * 1.57, 0.34, 0.49);
      stage.glow(x, y, 0.21, width * 1.2, 0.2 + 0.5 * splash);
      if (ripple > 0 && ripple < 1) {
        props.ripple(x, w + 0.04, 0, (0.5 + ripple) * width, blue, 0);
        for (let n = 0; !reduced && n < 17; n++) {
          const angle = n * 2.4;
          const f = clamp((ripple - 0.13) * 1.95);
          const a = arc(f);
          props.drop(x + cos(angle) * width * (0.57 + f * 0.4), w + a * (0.58 + 0.39 * sin(n * 2.1)),
            0.34 + sin(angle) * 0.7, 0.047 * a, blue, 1.33);
        }
      }
    }
    const ex = step * spacing - camera;
    cast.pose('egill', { x: ex, y: y + 0.41 * arc(flight) * motion, h: eh, yaw: 36,
      clip: 'hop', once: true, time: hop, look: -13 + 19 * bell(t, 103.13, 1.25) });
    stage.shadow(ex, y + 0.017, 0.32, 0.54 * eh, 0.17, 0.59 * (1 - 0.53 * arc(flight)));
    // Uggeðla swims parallel to him. Her sail breaks the surface before her head.
    const emerge = ease(t, 99.22, 102.9) * (1 - ease(t, 109.41, 112.76));
    const uh = min(4.87, 2.63 + 0.44 * r);
    const nose = r * (0.68 - 1.21 * u);
    const yaw = 152 - 19 * portrait;
    const ux = nose - cos(yaw * PI / 180) * 0.54 * uh;
    const uy = w - uh * (1.04 - emerge * (0.69 + 0.031 * sin(t * 3.6)));
    cast.pose('uggedla', { x: ux, y: uy, z: -2.91, h: uh, yaw, clip: 'wade', time: t * 1.17,
      look: 7 * sin(t * 1.81) + 14, jaw: 0.32 + 0.43 * bell(t, 103.2, 0.96) });
    if (emerge > 0) {
      const sail = cast.point('uggedla', 'sail');
      stage.glow(sail.x, sail.y, sail.z + 0.1, uh * 0.82, 0.39 * emerge, lilac);
      for (let n = 0; n < 4; n++) {
        const f = fract(t * 0.57 + 0.25 * n);
        stage.ring(ux + f * 1.34, w + 0.08, -1.32, uh * (0.54 + f * 1.25), 0.19 + 0.63 * f, arc(f) * 0.76 * emerge, blue);
      }
    }
    entourage(ex + r * 0.25, y + eh * 0.96 + 0.18 * sin(4.2 * t), 1.99, 0.62, t);
    stage.flash(0.63 * ease(t, 111.96, BARS[64]), 0xc3eeff);
  }

  function flowers(t) {
    const beat = barAt(t) * 4;
    const kick = pulseAt(t);
    const approach = ease(t, BARS[64], BARS[68]);
    const go = ease(t, 122.21, BARS[71]);
    const close = ease(t, 129.91, 135.14);
    const fade = ease(t, 135.06, BARS[78]);
    const sweep = (beat - 257) / 14;
    const pass = ease(t, BARS[67], 124.62);
    const height = min(5.45, 2.42 + 0.52 * r);
    const h = height * (0.78 + approach * 0.22 - 0.16 * go + close * 0.31);
    const yaw = 145 - 24 * portrait - 61 * pass;
    const headX = r * (0.48 - 0.39 * approach + 0.11 * go);
    const x = headX - 0.57 * h * cos(yaw * PI / 180);
    const y = -2.63 + 0.16 * sin(beat * PI) * go * motion;
    stage.light('glow');
    stage.bg('glow', { zoom: 1.08 + 0.16 * pace * approach + 0.13 * close, x: 0.26 + 0.47 * pass, y: 1 });
    stage.flash(0.63 * (1 - ease(t, BARS[64], BARS[64] + 0.77)), 0xc3eeff);
    // Her own three plate rows, then widening bands of the same glow flowers as
    // those the child found for her under the ferns, by the rock and in the tree.
    const levels = [0, 1, 2].map(n => ease(beat, 257 + n * 3, 258.71 + n * 3) * (0.88 + 0.12 * kick));
    grounded('kambedla', { x, y, z: -1.72, h, yaw, time: t * 1.62, clip: go ? 'walk' : 'idle',
      look: 7 + sin(3.1 * t) * 8, jaw: 0.4 + 0.28 * sin(beat * PI / 2), plates: levels });
    for (let n = 0; n < 3; n++) {
      const p = cast.point('kambedla', 'plate' + (n + 1));
      stage.glow(p.x, p.y - h * 0.079, p.z + 0.5, h * 0.66, levels[n] * 0.74, lilac);
    }
    const eh = h * 0.66;
    const ex = r * (-0.56 + 0.22 * approach + 0.041 * sin(t * 1.29));
    const ey = -2.56 + go * motion * Math.abs(sin(beat * PI)) * 0.16;
    grounded('egill', { x: ex, y: ey, z: 0.56, h: eh, yaw: 27 + 51 * pass,
      time: t * (go ? 1.31 : 1), clip: t < 116.9 || go ? 'walk' : 'idle',
      wave: 0.93 * bell(t, 120.63, 1.79), look: 11 + 16 * sin(2.11 * t) }, 0.59);
    for (let i = 0; i < (reduced ? 102 : 214); i++) {
      const a = fract(i * 0.2349 + max(0, t - 124) * 0.18 * motion);
      const side = i % 2 ? 1 : -1;
      const px = r * side * (0.051 + fract(i * 0.8169) * 1.34);
      const z = a * 12 - 7.6;
      const py = -2.83 + 0.36 * sin(i * 5.111) + 0.44 * (1 - a) + 0.43 * Math.abs(px / r);
      const start = 0.174 + 0.81 * Math.hypot((px - x) / (r * 1.47), (z + 1.72) / 8.6);
      const reveal = ease(sweep, start, start + 0.19);
      if (!reveal) continue;
      const size = reveal * (0.42 + fract(i * 0.6171) * 1.29);
      const bright = 0.51 + 0.32 * sin((z + beat) * 0.65 + px * 1.1);
      props.bloom(px, py, z, size, 0.15 * sin(t + i), i % 4 ? 0xffbbff : 0xa6faff);
      if (i % 3 === 0) stage.glow(px, py, z + 0.11, size * 1.41, bright, i % 4 ? lilac : blue);
      if (i % 5 === 0) {
        const lift = fract(i * 0.421 + 0.40 * t * motion);
        stage.speck(px, py + lift * lift * 4, z, 0.167, arc(lift) * reveal, lilac);
      }
    }
    const wing = ease(t, 133.44, BARS[78]);
    const bx = mix(ex + 0.28 * r + r * sin(t * 1.34) * 0.11, 0, wing);
    const by = mix(ey + eh * 1.18 + 0.58 * cos(t * 2.63), 0.26, wing);
    entourage(bx, by, 2.24 + wing * 3, 0.82 + fade * fade * 12.5 * motion, t);
    stage.flash(0.6 * fade * fade);
  }

  function frame(t, view) {
    stage = view;
    r = min(8.78, stage.width * 0.5);
    portrait = 1 - ease(stage.aspect, 0.58, 1.43);
    props.begin();
    if (t < BARS[8]) ascent(t);
    else if (t < 20.86) woods(t);
    else if (t < BARS[19]) pages(t);
    else if (t < BARS[24]) giants(t);
    else if (t < liftOff) trail(t);
    else if (t < caught) leap(t);
    else if (t < BARS[47]) flight(t);
    else if (t < BARS[56]) longNeck(t);
    else if (t < BARS[64]) river(t);
    else flowers(t);
    props.finish();
  }

  return { frame, dispose: props.dispose, group };
}

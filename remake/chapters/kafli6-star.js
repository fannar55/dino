import * as T from 'three';
import { createFirstStar, firstStar } from './kafli1-star.js';
import { createLightPoints } from '../engine/show/lights.js';
import { cue } from './kafli3-play.js';
import { COLOURS } from './kafli6-score.js';

const { sin, cos, PI } = Math,
  ease = T.MathUtils.smoothstep;
const V = T.Vector3,
  amber = [1, 0.75, 0.22];

// The five old lights sketch a hollow star. Only the single tap solidifies
// it. Hand the actual gem position back to the journal for its flight.
export function echoStar(c) {
  const { s, world, reduced } = c,
    { camera } = world;
  return {
    ...firstStar(c),
    radius: 2.4,
    idle: 14,
    create({ from }) {
      const root = new T.Group(),
        p = from.clone(),
        v = new V();
      root.name = 'Bergmálsstjarnan';
      const light = createLightPoints(world, { name: 'Fimm vinir', capacity: 400 });
      const gem = createFirstStar({ from, camera, reduced });
      root.add(gem.object);
      const corners = Array.from({ length: 10 }, (_, i) =>
        new V(-sin((i * PI) / 5), cos((i * PI) / 5), 0).multiplyScalar(i % 2 ? 0.72 : 1.75)
      );
      let guide;
      let last = 0,
        bells = 0;
      function draw(age, reveal = -1) {
        const t = reduced ? 0 : age,
          merge = ease(age, 0, 2.25),
          pop = ease(reveal, 0, 1.52);
        p.copy(from).lerp(camera.position, 0.34 * merge);
        p.y += 2.45 * merge + 0.09 * sin(t * 2.7);
        light.begin();
        for (let i = 0; i < 5; i++) {
          const start = (i * 2 * PI) / 5;
          v.set(sin(start + 0.7) * 4, cos(start + 0.7) * 3, 0)
            .lerp(corners[2 * i], merge)
            .applyQuaternion(camera.quaternion)
            .add(p);
          light.add(v.x, v.y, v.z, 1.86, ...COLOURS[i], 1 - pop, 0.84);
          light.add(v.x, v.y, v.z, 0.52, 1, 1, 0.92, 1 - pop, 0.9);
          if (bells === i && age >= 0.32 * i) {
            bells++;
            s.sfx('starBell', { frequency: 467.27 * 2 ** ([0, 2, 4, 7, 9][i] / 12), level: 0.63, pan: 0.25 * (i - 2) });
          }
        }
        for (let i = 0; i < 240; i++) {
          const k = Math.floor(i / 24),
            a = i * 2.4 + t;
          v.lerpVectors(corners[k], corners[(k + 1) % 10], (i % 24) / 24);
          const scatter = (1 - merge) * 1.8 + 0.048 + (reduced ? 0 : pop * (i % 13) * 0.38);
          v.x += cos(a) * scatter;
          v.y += sin(a) * scatter;
          v.z = 0.09 * cos(a * 3);
          v.applyQuaternion(camera.quaternion).add(p);
          light.add(
            v.x,
            v.y,
            v.z,
            0.23 + 0.08 * sin(a * 4),
            ...(i % 5 ? amber : [1, 0.97, 0.72]),
            (0.22 + 0.77 * merge) * (1 - ease(reveal, 0.38, 1.89))
          );
        }
        gem.object.visible = reveal >= 0;
        if (reveal >= 0) {
          gem.at(reveal);
          gem.object.scale.multiplyScalar(1.59);
          gem.object.position.copy(p);
          if (!reduced) gem.object.position.lerp(camera.position, pop * 0.19);
          p.copy(gem.object.position);
          for (let i = 0; i < 130; i++) {
            const a = (i / 130) * 2 * PI;
            v.set(cos(a), sin(a), 0)
              .multiplyScalar(reduced ? 2 : 1.2 + pop * 4.5)
              .applyQuaternion(camera.quaternion)
              .add(p);
            light.add(v.x, v.y, v.z, 0.36, ...amber, 0.78 * (1 - pop));
          }
        }
        light.end();
      }
      c.star = { point: p, root };
      return {
        object: root,
        point: p,
        at(age) {
          last = age;
          draw(age);
          if (age > 2.15) {
            guide ??= cue(c, 'Snertu stjörnuna');
            guide?.track(p, age);
          }
        },
        *reveal() {
          guide?.remove();
          c.log({ type: 'echoStar' });
          // A quick tap still gets the last part of the drawing.
          while (last < 2.25) {
            const start = s.time;
            yield;
            last += (s.time - start) * 2;
            draw(last);
          }
          c.score.star();
          const start = s.time;
          while (s.time - start < 2.56) {
            draw(last + s.time - start, s.time - start);
            yield;
          }
        },
        dispose() {
          guide?.remove();
          light.dispose();
          gem.dispose();
          c.star = null;
        },
      };
    },
  };
}

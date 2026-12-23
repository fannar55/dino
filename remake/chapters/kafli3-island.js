// The shore, the five berries and the leaves they turn into. All motion uses the story clock.
import * as T from 'three';
import { clip, visitor } from './kafli1-visitors.js';
import { createFirstStar, firstStar } from './kafli1-star.js';
import { wet, wave } from './kafli2-swim.js';
import { familyFrog, poseFrog } from './kafli3-paint.js';
import { lakeFish } from '../world/critters/lake-fish.js';
import { marshGround, surface } from './kafli2-touch.js';
import { LEAF, MARKS, leaf, firefly } from '../engine/book/keepsakes.js';
import { sparkleBurst } from '../world/props/sparkles.js';

const V = T.Vector3, TAU = 2 * Math.PI;
const { smoothstep, clamp } = T.MathUtils;
const gold = 0xffc434;
const basic = (color, opacity = 1) => new T.MeshBasicMaterial({
  color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide, toneMapped: false,
});
/** The shades and the berries' confetti below, for the chapter's stand-ins (engine/stand-ins.js). */
export const islandKinds = () => [[basic(gold)], [basic(gold), { crowd: true, tinted: true }]];
const up = new V(0, 1, 0);
const dot = new T.Object3D();
const skin = (actor, name) => actor.model.getObjectByName(name);
const joint = (actor, name) => skin(actor, name)?.getWorldPosition(new V());

function confetti(count, berry = false) {
  const mesh = new T.InstancedMesh(berry ? new T.SphereGeometry(1, 7, 5) : new T.OctahedronGeometry(1), basic(0xffffff), count);
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  for (let i = 0; i < count; i++) mesh.setColorAt(i, new T.Color([0xfff29f, berry ? 0xf53344 : 0xe39016, gold, 0xffdf50][i % 4]));
  return mesh;
}
function place(mesh, i, p, k, spin, round = false) {
  dot.position.copy(p);
  dot.rotation.set(spin, i * 4.7 + spin * .57, spin * .4);
  if (round) dot.scale.setScalar(k);
  else dot.scale.set(k * 1.17, k * .51, k * .14);
  dot.updateMatrix();
  mesh.setMatrixAt(i, dot.matrix);
  mesh.instanceMatrix.needsUpdate = true;
}

export function light(c, p, power, reach, duration) {
  const lamp = c.lamps.borrow(0xffe6b2, reach, p);
  return c.animate({ duration, step(age, u) {
    lamp.intensity = power * smoothstep(age, 0, .39) * (1 - smoothstep(u, .79, 1));
  }, end: lamp.giveBack }, 'warm-light');
}

// Apply offsets after the animation mixer, restoring only our own transform.
function bounce(c, bone, height, duration, axis = 'y') {
  if (!bone || c.reduced) return;
  let before, last;
  const reset = () => { if (last !== undefined && bone.position[axis] === last) bone.position[axis] = before; };
  c.animate({ duration, step(_, t) {
    reset();
    before = bone.position[axis];
    last = before + height * Math.sin(Math.PI * t) ** 2;
    bone.position[axis] = last;
    bone.updateMatrixWorld(true);
  }, end: reset }, 'bounce-' + bone.uuid);
}

export function* landfall(c) {
  const { s, farFriends: far, world } = c;
  const ug = far.actorOf('uggedla');
  far.withhold('uggedla', false);
  const fog = world.scene.fog, density = fog?.density;
  if (density) {
    c.fogDensity ??= density;
    fog.density = density * .53;
  }
  if (ug) {
    const end = ug.root.position.clone();
    const from = end.clone().add(new V(-12, 0, -2));
    const yaw = ug.root.quaternion.clone();
    const swim = yaw.clone().setFromAxisAngle(up, -.17);
    let next = 0;
    c.animate({ duration: 3.64, step(age, u) {
      ug.root.position.lerpVectors(from, end, 1 - (1 - u) ** 1.4);
      ug.root.position.y += .14 * Math.sin(age * 5);
      ug.root.quaternion.slerpQuaternions(swim, yaw, smoothstep(u, .46, 1));
      if (age >= next) {
        wave(c, ug.root.position, 2.73, 'wake-' + (Math.round(next * 10) % 4));
        next += .48;
      }
    }, end() { ug.root.position.copy(end); ug.root.quaternion.copy(yaw); } });
  }
  s.sfx('ripple');
  yield s.wait(3.8);
  far.withhold('uggedla', true);
  if (density) fog.density = density;
  yield s.camera.cut('fen_drops');
  const a = c.mosi.raw;
  a.blink();
  bounce(c, skin(a, 'Head'), .14, .55);
  bounce(c, skin(a, 'Neck'), .17, .85, 'z');
  const p = a.headPosition(new V());
  wet(c, p, .93);
  wet(c, c.egill.raw.root.position, .71, 'coat');
  s.sfx('wetStep');
  s.after(.56, () => c.say('egill', { text: 'Hí hí hí!', audio: 'k4_egill_laugh2' }, { caption: false, hold: .1 }));
  const shade = new T.Mesh(new T.CircleGeometry(1, 35), basic(0x362439, .32));
  shade.rotation.x = -Math.PI / 2;
  shade.scale.set(5.5, 2.1, 1);
  c.animate(clip(world, shade, 3.2, (_, t) => {
    const x = 14 + 12 * t;
    shade.position.set(x, world.heightAt(x, 10) + .07, 10);
    shade.material.opacity = .29 * Math.sin(t * Math.PI);
  }));
  world.music?.setLevel?.(.54, 1.6);
  yield s.wait(3.25);
  world.music?.setLevel?.(1.09, 2);
}

export function stomp(c, name) {
  const { world, s } = c;
  const foot = skin(c.thorsedla.raw, name);
  bounce(c, foot, .29, .45);
  s.after(.37, () => {
    const p = foot?.getWorldPosition(new V()) ?? new V(-1, 0, -8);
    p.y = world.forest?.water?.level ?? -.06;
    s.sfx('giantStep');
    wet(c, p, 1.56);
    wave(c, p, 2.56);
    s.after(.37, () => wave(c, p, 1.91, 'echo'));
    c.ripple(p, 5);
  });
}

export function scent(c) {
  const mesh = confetti(70, true), p = new V();
  c.animate(clip(c.world, mesh, 5.3, (age, t) => {
    const a = c.world.resolvePoint(c.basket.point, new V());
    const b = c.thorsedla.raw.headPosition(new V());
    b.x += .64;
    for (let i = 0; i < mesh.count; i++) {
      const u = (age * .58 + (i % 14) / 14) % 1;
      const r = Math.sin(u * Math.PI) * (c.reduced ? .11 : .48);
      const h = Math.floor(i / 14) * TAU / 5 + u * 7 - age * 1.1;
      p.lerpVectors(a, b, u);
      p.x += Math.cos(h) * r;
      p.z += Math.sin(h) * r;
      p.y += r * .78;
      place(mesh, i, p, .033 * Math.sin(Math.PI * u) * smoothstep(age, 0, .35) * (1 - smoothstep(t, .73, 1)), 0, true);
    }
  }));
}
export function breath(c) {
  const p = c.egill.raw.headPosition(new V());
  c.ripple(p, 3.7);
  c.egill.raw.blink();
  bounce(c, skin(c.egill.raw, 'Head'), .037, .69, 'x');
  light(c, new V(7.55, 1.8, -9.8), 1.84, 3.1, 24);
  if (!c.reduced) gust(c, () => p, 1.62, .43, false);
}

// A short history of the rider's actual path keeps the little leaves attached at any frame rate.
export function gust(c, point, seconds, width, trail = true) {
  if (c.reduced) return;
  const mesh = confetti(36), history = [], p = new V();
  const thread = trail && new T.Mesh(new T.BufferGeometry(), basic(0xffe994, .7));
  if (thread) {
    // A tapered ribbon through the actual points behind the seat.
    const coords = new T.BufferAttribute(new Float32Array(2 * 36 * 3), 3);
    thread.geometry.setAttribute('position', coords);
    thread.geometry.setIndex(Array.from({ length: 35 }, (_, i) => {
      const j = i * 2;
      return [j, j + 1, j + 2, j + 1, j + 3, j + 2];
    }).flat());
    thread.frustumCulled = false;
    mesh.add(thread);
  }
  c.animate(clip(c.world, mesh, seconds, (age, t) => {
    history.unshift({ age, p: point().clone() });
    while (history.at(-1).age < age - .94) history.pop();
    if (thread) {
      const coords = thread.geometry.attributes.position;
      for (let i = 0; i < 36; i++) {
        const u = i / 35;
        const a = history[Math.round((history.length - 1) * u)].p;
        const w = .035 * (1 - u);
        for (const k of [0, 1]) coords.setXYZ(2*i+k, a.x, a.y + .05 + w * (k ? 1 : -1), a.z + .21);
      }
      coords.needsUpdate = true;
      thread.material.opacity = .78 * Math.min(1, t * 9, (1 - t) * 7);
    }
    for (let i = 0; i < mesh.count; i++) {
      const u = (i / mesh.count + age * 1.05) % 1, spin = age * 3.9 + i * 2.4;
      const at = trail ? history.find(o => age - o.age >= .79 * u) ?? history.at(-1) : history[0];
      p.copy(at.p);
      p.x += width * (Math.cos(spin) * u + (trail ? 0 : 4 * u - 1));
      p.y += width * (Math.sin(spin * .71) - u * .36);
      p.z += width * Math.sin(spin);
      const size = (.053 + .081 * width) * Math.sin(u * Math.PI) * Math.min(1, 8 * t, 7 * (1 - t));
      place(mesh, i, p, size, spin);
    }
  }), 'gust');
}

export function liftMagic(c, duration, offset) {
  const { world, s, egill } = c;
  s.sfx('canopy', { seconds: duration });
  world.music?.setLevel?.(1.27, duration * .7);
  s.after(duration, () => world.music?.setLevel?.(.93, 1.5));
  if (c.reduced) return;
  gust(c, () => egill.raw.centre(new V()), duration, 1.45, false);
  s.after(duration * .46, () => {
    const bird = egill.raw.headPosition(new V()).add(new V(-.45, 1.26, -.78));
    c.animate(visitor(world, out => out.copy(bird), 1.94, 1));
    s.sfx('birds');
  });
  const rays = new T.Group();
  if (offset) rays.position.copy(offset);
  for (let i = 0; i < 9; i++) {
    const ray = new T.Mesh(new T.ConeGeometry(.37 + .15 * (i % 3), 15, 6, 1, true), basic(0xffed9b, 0));
    ray.position.set(6 + i * .82, 9.3, -13.1 - Math.sin(i * 3.4));
    ray.rotation.z = .61;
    rays.add(ray);
  }
  c.animate(clip(world, rays, duration + 2.5, (age, t) => {
    rays.children.forEach((m, i) => { m.material.opacity = (.032 + .013 * Math.sin(age * 2 + i)) * Math.sin(Math.PI * t); });
  }));
}

export function notice(c, text, icon = '') {
  const doc = c.world.page ?? globalThis.document;
  if (!doc?.body?.append) return;
  const toast = doc.createElement('div');
  toast.className = 'fen-found k3-find';
  toast.setAttribute('role', 'status');
  toast.innerHTML = icon + text;
  doc.body.append(toast);
  c.animate({ duration: 2.4, step(_, t) { toast.style.opacity = Math.min(1, (1 - t) * 5); }, end() { toast.remove(); } }, 'leaf-notice');
}
export function awardLeaf(c) {
  const { s } = c;
  if (s.seeking || s.journal.hasSeen(LEAF)) return;
  s.journal.seen(LEAF);
  s.sfx('stamp');
  notice(c, 'Gulllauf Þórseðlu', leaf);
}

export function islandTouch(c) {
  const { s, world, reduced } = c;
  const ray = new T.Raycaster();
  let tickle = -10, footAt = -2, touched = -1;
  c.discover = (key, p) => {
    if (s.seeking || s.journal.isOpen) return;
    if (key === 'lily') {
      if (!reduced) {
        const frog = familyFrog(world, 2, false);
        frog.scale.multiplyScalar(.62);
        c.animate(clip(world, frog, .89, (_, t) => {
          poseFrog(frog, 0, Math.sin(Math.PI*t));
          frog.position.copy(p);
          frog.position.x += t;
          frog.position.y += Math.sin(t * Math.PI) * .67 - .12 * t;
        }), 'lily-frog');
      }
      s.sfx('frog');
      return;
    }
    const id = 'k3-find-' + key;
    if (!MARKS[key] || s.journal.hasSeen(id)) return;
    s.journal.seen(id);
    s.sfx('pearl', { index: 4 });
    notice(c, MARKS[key], key === 'firefly' ? firefly : leaf);
  };
  c.disturb = p => {
    if (reduced) return;
    const fish = lakeFish(world, 'bleikja', 1.57);
    c.animate(clip(world, fish, 1.25, (_, t) => {
      fish.position.copy(p);
      fish.position.x += t * 1.8 - .9;
      fish.position.y += Math.sin(Math.PI * t) * .84 - .4;
      fish.rotation.z = 1.04 - 2.08 * t;
      fish.morphTargetInfluences[0] = .5 + .48 * Math.sin(t * 19);
    }), 'leap');
  };
  const shore = marshGround(c);
  c.fenGround = (x, y, hit) => {
    if (!c.life || c.glass?.active) return true;
    if (hit?.kind === 'tree' && hit.point.y > 1.9) {
      const p = hit.point;
      if (p.distanceTo(c.thorsedla.raw.headPosition(new V())) < 3.6 && !c.life.held) {
        c.thorsedla.raw.play('kink', { once: true, fade: .27 });
        s.sfx('chew');
      }
      if (!reduced) {
        const end = world.heightAt(p.x, p.z);
        const drop = new T.Mesh(new T.SphereGeometry(.046, 7, 5), basic(0xc3f5ff));
        c.animate(clip(world, drop, 1.2, (age) => {
          drop.position.copy(p);
          drop.position.y = Math.max(end, p.y - 4.9 * age ** 2);
          drop.visible = drop.position.y > end;
        }), 'moss');
      }
    }
    return shore(x, y, hit);
  };
  function pet(p) {
    if (s.time - tickle < 1.4) return;
    tickle = s.time;
    c.thorsedla.raw.blink();
    s.sfx('thorsedlaCall');
    if (!reduced) sparkleBurst(world, p, { count: 10, spread: .64, size: .17, colour: '#ffe699' });
    if (c.life.headDown) {
      s.after(.34, () => c.thorsedla.raw.blink());
      if (c.scene === 4 && !c.laughed) c.tickled = true;
    }
  }
  const near = (p, r) => p && ray.ray.distanceToPoint(p) < r;
  c.fenTap = (x, y) => {
    if (!c.life) return false;
    if (c.glass?.active) return c.glass.tap(x, y);
    ray.setFromCamera({ x, y }, world.camera);
    const her = c.thorsedla.raw;
    if (c.picking && c.brush?.(ray.ray)) return true;
    if (c.phase === 'lookout' && near(c.mosi.raw.centre(new V()), 2.19)) {
      bounce(c, c.mosi.raw.root, .49, .87);
      s.sfx('pearl', { index: 2 });
      return true;
    }
    if (near(her.headPosition(new V()), 1) || [2,3,4,5].some(i => near(joint(her, 'Neck' + i), .77))) {
      pet(her.headPosition(new V()));
      return true;
    }
    for (const name of ['FrontFootL', 'FrontFootR', 'BackFootL', 'BackFootR']) {
      const p = joint(her, name);
      if (p && near(p.setY(.42), 1.1)) {
        if (s.time - footAt > 1) stomp(c, name);
        footAt = s.time;
        return true;
      }
    }
    if ([3,4,5,6,7].some(i => near(joint(her, 'Tail' + i), .94))) {
      c.swish?.();
      const p = joint(her, 'Tail6').setY(0);
      wave(c, p, 1.72); wet(c, p, 1.13);
      s.sfx('splash');
      return true;
    }
    return false;
  };
  const off = s.onDrag(({ phase, x, y }) => {
    if (!c.life || c.travelling || phase === 'end' || s.seeking || c.glass?.active || s.journal.isOpen || world.clock?.paused || s.time - touched < .14) return;
    const rect = world.renderer?.domElement?.getBoundingClientRect();
    if (!rect?.width || !rect.height) return;
    ray.setFromCamera({ x: x * 2 / rect.width - 1, y: 1 - y * 2 / rect.height }, world.camera);
    touched = s.time;
    if (c.picking && c.brush?.(ray.ray)) return;
    const nose = c.thorsedla.raw.headPosition(new V());
    if (c.life.headDown && near(nose, 1)) return pet(nose);
    const p = surface(world.forest?.water, ray.ray);
    if (p) wave(c, p, .42, 'finger');
  });
  return () => { off(); c.fenGround = c.fenTap = c.disturb = c.discover = null; };
}

export function leafStar(c, flock, guide) {
  const star = firstStar(c);
  return {
    ...star, radius: 1.84, idle: 18,
    create({ from }) {
      const gem = createFirstStar({ from, camera: c.world.camera, reduced: c.reduced, leaf: true });
      gem.object.name = 'Laufstjarnan';
      const root = new T.Group(), motes = confetti(60), point = new V();
      root.visible = false;
      const ribbons = Array.from({ length: 5 }, (_, i) => {
        const path = new T.CatmullRomCurve3(Array.from({ length: 10 }, (_, j) => {
          const t = j / 9, a = TAU * i / 5 + t * 3.2;
          const radius = 1.32 * (1 - t);
          return from.clone().add(new V(-1.26 * (1 - t) + radius * Math.sin(a), -3.8 * (1 - t), radius * Math.cos(a)));
        }));
        const ribbon = new T.Mesh(new T.TubeGeometry(path, 40, .019, 6), basic(i % 2 ? 0xffca41 : 0xffed96, .91));
        ribbon.renderOrder = 8;
        root.add(ribbon);
        return { ribbon, path };
      });
      const lamp = c.lamps.borrow(0xffaf52, 6, from.clone().add(new V(.6, -.71, .35)));
      root.add(motes, gem.object);
      function shine(t) {
        gem.at(t * 1.28);
        // The gem replaces the swarm exactly where the child touched it.
        gem.object.position.copy(from);
        gem.object.scale.multiplyScalar(1.42);
        lamp.intensity = 12 * smoothstep(t, .35, 1.13);
        if (c.reduced) return;
        ribbons.forEach(({ ribbon, path }, i) => {
          const head = clamp((t - .054 * i) / .95, 0, 1), tail = smoothstep(t, 1.81, 3.44);
          const first = Math.floor(tail * 40);
          ribbon.geometry.setDrawRange(first * 36, Math.max(0, Math.floor(head * 40) - first) * 36);
          for (let j = 0; j < 12; j++) {
            const u = (j / 12 + t * .31) % 1, n = i * 12 + j;
            path.getPoint(u, point);
            point.x += .27 * Math.sin(n * 7.3);
            point.z += .4 * Math.cos(n);
            place(motes, n, point, u < tail || u > head ? 0 : .128, i * 7 + j * 3.4 + t * 4);
          }
        });
      }
      return {
        object: root, point: gem.point,
        at(age) {
          if (age > 2) guide?.track(from, age);
        },
        *reveal() {
          guide?.remove();
          // Leave a space in the Fen for the star. The water keeps running
          // quietly under the music and Mosi, without new drips or frog calls.
          c.s.sfx('fen', { calls: false, level: .26, seconds: .085 });
          try {
            c.s.sfx('leafStar');
            root.visible = true;
            if (c.reduced) {
              motes.visible = false;
              for (const { ribbon } of ribbons) ribbon.visible = false;
            }
            const start = c.s.time;
            while (true) {
              const t = c.s.time - start;
              flock.fade = c.reduced ? 0 : 1 - smoothstep(t, .12, .85);
              if (flock.passenger) flock.passenger.fade = flock.fade;
              shine(c.reduced ? 1.85 : t);
              if (t >= (c.reduced ? 2.42 : 3.58)) break;
              yield;
            }
          } finally {
            c.s.sfx('fen', { calls: true, level: 1, seconds: 1.32 });
          }
        },
        dispose() {
          lamp.giveBack();
          gem.dispose();
          motes.dispose(); motes.geometry.dispose(); motes.material.dispose();
          for (const { ribbon } of ribbons) { ribbon.geometry.dispose(); ribbon.material.dispose(); }
        },
      };
    },
    collect(p) {
      star.collect(p);
      bounce(c, c.mosi.raw.root, .27, .73);
      c.thorsedla.raw.blink();
      c.s.sfx('thorsedlaCall');
      gust(c, () => p, 1.75, 1.31, false);
    },
  };
}

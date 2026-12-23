import * as THREE from 'three';
import { clip } from './kafli1-visitors.js';
import { shedLeaves } from './kafli1-touch.js';
import { glints, run, sparkleBurst } from '../world/props/sparkles.js';
import { HERO } from '../world/forest/butterflies.js';

const TAU = 2 * Math.PI;
const clamp = n => Math.min(1, Math.max(0, n));
const smooth = n => THREE.MathUtils.smoothstep(n, 0, 1);
const local = offset => ({ actor: 'kambedla', part: 'feet', offset, local: true });

const starlight = colour => new THREE.MeshBasicMaterial({ color: colour, transparent: true, side: THREE.DoubleSide, depthWrite: false });
const fleck = () => new THREE.MeshBasicMaterial({ color: '#fffbc4', transparent: true, depthWrite: false });
/** The ring below, for the chapter's stand-ins (engine/stand-ins.js). */
export const magicKinds = () => [[starlight('#ffcf52')], [fleck(), { crowd: true }]];

/** A ring of starlight on the ground: { object, duration, step, end } (clip). */
export function circle(world, centre, radius, duration, colour, expand = false) {
  const group = new THREE.Group();
  group.name = 'StarlightCircle';
  group.position.copy(centre);
  const rim = new THREE.Mesh(new THREE.RingGeometry(0.973, 1.01, 72), starlight(colour));
  rim.rotation.x = -Math.PI / 2;
  const flecks = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1), fleck(), 36);
  const pose = new THREE.Object3D();
  for (let i = 0; i < flecks.count; i++) {
    const a = TAU * i / flecks.count;
    pose.position.set(Math.sin(a), 0, Math.cos(a));
    pose.rotation.y = a;
    pose.scale.set(0.027, 0.058, i % 3 ? 0.047 : 0.17);
    if (expand) pose.scale.multiplyScalar(0.36 / Math.sqrt(radius));
    pose.updateMatrix();
    flecks.setMatrixAt(i, pose.matrix);
  }
  group.add(rim, flecks);
  return clip(world, group, duration, (age, t) => {
    const fade = Math.min(smooth(t * 10), smooth((1 - t) * (expand ? 1.8 : 6)));
    group.rotation.y = age * (expand ? 0.21 : 0.92);
    group.scale.setScalar(radius * (expand ? (1 - (1 - t) ** 2) : smooth(age * 2.4) * (1 + 0.056 * Math.sin(age * 5))));
    rim.material.opacity = fade * 0.77;
    flecks.material.opacity = fade * (expand ? 0.81 : 1);
  });
}

export function magic(c) {
  const { s, world, reduced } = c;
  const { camera, scene } = world;
  // One moving light, present from warm-up, so the star doesn't recompile
  // the whole forest. Share it between the saddle, the blooms and the star.
  // It goes with the scene, not before: without it the chapter's last
  // picture would have every shader built again.
  const glow = new THREE.PointLight(0xffbd54, 0, 6, 2);
  glow.name = 'Kafli1Glow';
  scene.add(glow);
  const journal = (world.page ?? globalThis.document)?.getElementById?.('journal-button');
  const oldFog = scene.fog?.density;
  if (oldFog) scene.fog.density *= 1.055;
  const cinema = on => journal?.classList?.toggle('cinematic', on);
  const light = (colour, gain, duration, point, dim = 0) => {
    const sun = world.lighting?.sun;
    let base;
    c.animate({
      duration,
      step(age, t) {
        const strength = reduced ? 0.26 : smooth(age * 3.4) * smooth((duration - age) * 1.12);
        if (sun && dim) {
          base ??= sun.intensity; // after the previous light has restored the sun
          sun.intensity = base * (1 - strength * dim);
        }
        glow.color.set(colour);
        glow.intensity = strength * gain;
        point(age, glow.position);
      },
      end() {
        glow.intensity = 0;
        if (sun && base != null) sun.intensity = base;
      },
    }, 'light');
  };
  const worldAt = (spec, out) => world.resolvePoint(spec, out);
  const shimmer = (count, life, size, colour, seed, seconds, scatter) => {
    const batch = glints(world, { count, life, size, seed, colour, fall: 0.05, spread: 0.12,
      look: { rise: 0.23, swirl: 0.39, vary: 1 } });
    const p = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      scatter(t, i, p);
      p.toArray(batch.position, 3 * i);
      batch.birth[i] = seconds * t;
    }
    run(world, batch, seconds + life + 0.12, seed);
  };
  return {
    cinema,
    spell() {
      if (reduced) return;
      const centre = worldAt('egill.feet');
      centre.y += 0.084;
      c.animate(circle(world, centre, 0.53, 24, '#ffcf52'), 'spell');
      light('#ffd166', 2.15, 18, (age, out) => { out.copy(centre); out.y += 0.42; });
      shimmer(58, 0.71, 0.14, '#ffda6a', 'saddle spell', 5.1, (t, i, p) => {
        p.set(0.5 * Math.cos(t * 25), 0.15 + 0.67 * (i % 7) / 7, 0.5 * Math.sin(t * 25)).add(centre);
      });
    },
    lift() {
      const from = worldAt('egill.feet');
      const up = c.saddle.update().clone();
      // Once he's above the saddle the clear space is back at the bottom.
      s.after(0.42, () => { (world.page ?? globalThis.document)?.getElementById?.('caption')?.classList?.remove('above'); });
      s.sfx('liftOff');
      light('#ffe17a', 3.55, 3.05, (t, p) => {
        worldAt('egill', p);
        p.lerp(camera.position, 0.13);
      });
      if (reduced) return;
      c.ripple(from, 3.8);
      from.y += 0.13;
      c.animate(circle(world, from, 2.45, 1.04, '#ffdd71', true), 'spell');
      const path = new THREE.CubicBezierCurve3(from, new THREE.Vector3(from.x, up.y + 0.9, from.z),
        up.clone().add(new THREE.Vector3(0, 0.9, 0)), up);
      shimmer(107, 0.62, 0.18, '#fff083', 'spiral lift', 2.16, (t, i, p) => {
        const a = t * 4.35 * Math.PI + Math.PI * (i % 2);
        const radius = 0.55 * (1 - 0.55 * t);
        path.getPoint(smooth(t), p);
        p.y += 0.16;
        p.x += radius * Math.cos(a);
        p.z += radius * Math.sin(a);
      });
    },
    bloom(mouth) {
      const friend = c.kambedla.raw;
      friend.closeEyes(0.95, { duration: 0.28 });
      world.music?.setLevel?.(0.52, 0.28);
      s.sfx('bloom');
      s.after(0.84, () => {
        friend.openEyes({ duration: 0.36 });
        world.music?.setLevel?.(1, 1.25);
      });
      const top = worldAt(local([-0.51, 3.63, 0.13]));
      const floor = worldAt('kambedla.feet');
      const curve = new THREE.CatmullRomCurve3([
        worldAt(mouth), worldAt('kambedla.head'), worldAt(local([1.53, 2.68, 0.23])), top,
        worldAt(local([-1.45, 3.18, 0.16])), worldAt(local([-2.72, 2.24, 0.12])),
      ]);
      light('#ea91ff', 19, 3.56, (t, p) => { curve.getPoint(clamp(t * 0.69), p); p.lerp(camera.position, 0.1); }, 0.23);
      if (reduced) return;
      const wave = floor.clone();
      wave.y += 0.18;
      c.animate(circle(world, wave, 5.6, 1.91, '#e8b6ff', true));
      c.ripple(floor, 6.1);
      shimmer(95, 0.63, 0.32, '#ffaefc', 'three flowers', 1.45, (t, i, p) => {
        curve.getPoint(t, p);
        p.lerp(camera.position, 0.068);
        p.y += 0.17 * Math.sin(32 * t);
        p.z += 0.16 * Math.cos(32 * t);
      });
      s.after(0.91, () => {
        sparkleBurst(world, top, { count: 72, duration: 1.89, size: 0.5, spread: 2.7, seed: 'bloom sky', colour: '#ffdf7c' });
        const b = world.forest?.butterflies;
        for (const target of b?.targets?.slice(0, 3) ?? []) if (target.name !== HERO) b.flutter(target.name);
      });
    },
    rise(spec) {
      cinema(true);
      const origin = worldAt(spec);
      light('#ffb43d', 27, 4.42, (t, out) => {
        out.copy(origin).lerp(camera.position, 0.08);
        out.y += 0.43 + smooth(t * 0.61) * 1.34;
      }, 0.34);
      if (reduced) return;
      s.camera.push({ distance: 0.42, duration: 1.94 });
      const mixer = c.kambedla.raw.mixer;
      const speed = mixer.timeScale;
      c.animate({
        duration: 2.32,
        step(age, t) { mixer.timeScale = speed * (1 - 0.67 * Math.sin(Math.PI * t) ** 2); },
        end() { mixer.timeScale = speed; },
      });
    },
    claim(point) {
      cinema(false);
      c.egill.blink();
      c.mosi.blink();
      if (!reduced) {
        c.egill.play('waveLeft', { fade: 0.31 });
        s.after(1.55, () => c.egill.play('idle', { fade: 0.41 }));
      }
      const at = worldAt('kambedla.feet');
      at.y += 0.17;
      light('#ffe39c', 15, 1.62, (age, out) => { out.lerpVectors(point, at, smooth(age)); });
      if (reduced) return;
      c.ripple(at, 6.4);
      c.animate(circle(world, at, 6.12, 1.5, '#ffe79a', true));
      const start = point.clone();
      c.animate(circle(world, start, 2.74, 0.91, '#ffec75', true));
    },
    stop() {
      cinema(false);
      glow.intensity = 0;
      if (oldFog) scene.fog.density = oldFog;
      world.music?.setLevel?.(1, 0.4);
    },
  };
}

// Glints follow the child's finger. After a lull a butterfly picks a
// remaining bloom, then Mosi helps with a spoken hint and a camera turn.
export function guideFlowers(c) {
  const { world, s, reduced, flowers } = c;
  const remaining = new Set(flowers);
  const b = world.forest?.butterflies;
  const guest = b?.targets?.find(f => f.name !== HERO)?.name;
  const canvas = world.renderer?.domElement;
  const p = new THREE.Vector3();
  let idle = s.time, guided = null, last = -Infinity, brush = -Infinity;
  const release = () => {
    if (guided && guest && !reduced) b.flutter(guest);
    guided = null;
  };
  function chime(f) {
    if (!reduced) f.flower.beckon();
    if (s.time - last < 1.7) return;
    last = s.time;
    const pan = 0.75 * THREE.MathUtils.clamp(p.copy(f.flower.point).project(world.camera).x, -1, 1);
    s.sfx('bloomHint', { index: flowers.indexOf(f), pan });
  }
  function near(x, y) {
    if (s.seeking || s.journal.isOpen || world.clock?.paused) return;
    for (const f of remaining) {
      p.copy(f.flower.point).project(world.camera);
      if (p.z < 1 && Math.hypot((p.x - x) * world.camera.aspect, p.y - y) < 0.29) chime(f);
    }
  }
  function move(e) {
    const box = canvas.getBoundingClientRect();
    near((e.clientX - box.left) / box.width * 2 - 1, 1 - (e.clientY - box.top) / box.height * 2);
  }
  canvas?.addEventListener?.('pointermove', move);
  const offDrag = s.onDrag(e => {
    if (reduced || !canvas || e.phase !== 'move') return;
    const { width, height } = canvas.getBoundingClientRect();
    const touch = world.forest?.touch;
    if (!touch || e.y < 0.52 * height || s.time - brush < 0.31) return;
    const ray = new THREE.Raycaster();
    ray.setFromCamera({ x: 2 * e.x / width - 1, y: 1 - 2 * e.y / height }, world.camera);
    if (ray.ray.direction.y >= -0.06) return;
    ray.ray.at(-ray.ray.origin.y / ray.ray.direction.y, p);
    c.ripple(p, 1.52);
    s.sfx('grassSwish', { side: Math.sign(e.dx), pan: e.x / width - 0.5 });
    brush = s.time;
  });
  const hint = c.animate({
    duration: 240,
    step() {
      if (s.seeking || guided || s.journal.isOpen || !remaining.size || s.time - idle < 4.65) return;
      guided = remaining.values().next().value;
      chime(guided);
      if (!reduced && guest) b.land(guided.flower.point.clone().add(new THREE.Vector3(0, 0.12, 0)), { duration: 1.53, name: guest });
    },
    end: release,
  });
  return {
    chime,
    found(f) {
      release();
      remaining.delete(f);
      idle = s.time;
      if (remaining.size === 0 && !reduced) {
        s.after(0.56, () => {
          sparkleBurst(world, 'egill', { count: 25, size: 0.21, spread: 0.69, duration: 0.95, seed: 'posy' });
        });
      }
    },
    stop() {
      canvas?.removeEventListener?.('pointermove', move);
      offDrag();
      hint.cancel();
    },
  };
}

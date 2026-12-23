// The ticket is a souvenir. The story never waits for a find, and watching it
// in the book is independent of the scene scheduler and of the chapter save.
import * as T from 'three';
import { TICKET, ticket } from '../engine/book/keepsakes.js';
import { clip } from './kafli1-visitors.js';
import { wet, wave } from './kafli2-swim.js';
import { sparkleBurst } from '../world/props/sparkles.js';

const V = T.Vector3;
const FINDS = ['wing', 'frog', 'sail', 'lily', 'fish', 'horn'];
const key = id => 'k2-fen-' + id;
const PASSED = 'k2-ferry-crossed';
const REQUIRED = 3;

export function ferryTicket(c) {
  const { s, world, reduced } = c;
  const book = s.journal;
  const count = () => FINDS.filter(id => book.hasSeen(key(id))).length;
  function show(n, earned) {
    const doc = world.page ?? globalThis.document;
    if (!doc?.body) return;
    const toast = doc.createElement('div');
    toast.className = 'fen-found';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-label', earned ? 'Ferjumiði Egils er kominn í bókina!' : n === 1 ? 'Einn dropi af þremur' : n === 2 ? 'Tveir dropar af þremur' : 'Allir þrír droparnir fundnir!');
    toast.innerHTML = earned ? ticket + 'Ferjumiði Egils' : '<i></i>'.repeat(n) + '<i class="empty"></i>'.repeat(REQUIRED - n);
    doc.body.append(toast);
    c.animate({
      duration: earned ? 3.2 : 1.64,
      step(_, t) {
        toast.style.opacity = Math.min(1, (1 - t) * 6);
        if (!reduced) toast.style.transform = 'scale(' + (1 - 0.3 * Math.exp(-t * 13) * Math.cos(t * 27)) + ')';
      },
      end() { toast.remove(); },
    }, 'ticket');
  }
  function award() {
    if (!book.hasSeen(PASSED) || book.hasSeen(TICKET) || count() < REQUIRED) return false;
    book.seen(TICKET);
    s.sfx('stamp');
    show(REQUIRED, true);
    return true;
  }
  return {
    discover(id, p) {
      if (!FINDS.includes(id) || s.seeking || book.isOpen || world.clock?.paused || book.hasSeen(TICKET) || book.hasSeen(key(id)) || count() >= REQUIRED) return;
      book.seen(key(id));
    const n = count();
      if (p && !reduced) sparkleBurst(world, p.clone(), { count: 18, spread: 0.64, size: 0.26, colour: '#ffe883' });
      s.sfx('pearl', { index: n + 1 });
      if (!award()) show(n, false);
    },
    crossed() {
      if (!book.hasSeen(PASSED)) book.seen(PASSED);
      award();
    },
  };
}

const silhouette = () => new T.MeshBasicMaterial({ color: 0x17444d, transparent: true, opacity: 0.46, depthWrite: false });
/** The shoal below, for the chapter's stand-ins (engine/stand-ins.js). */
export const shoalKinds = () => [[silhouette(), { crowd: true }]];

// A single batch of soft silhouettes on the surface. The first is a warning
// under the next jump. The other three scatter independently when touched.
export function shoal(c) {
  const { world, s } = c, water = world.forest?.water;
  if (!water?.surfaceAt || !world.renderer) return;
  const shape = new T.Shape();
  shape.moveTo(-0.31, 0);
  shape.bezierCurveTo(-0.1, 0.17, 0.23, 0.16, 0.49, 0);
  shape.bezierCurveTo(0.23, -0.16, -0.1, -0.17, -0.31, 0);
  shape.lineTo(-0.47, -0.11); shape.lineTo(-0.47, 0.11); shape.closePath();
  const shadows = new T.InstancedMesh(new T.ShapeGeometry(shape).rotateX(-Math.PI / 2), silhouette(), 4);
  shadows.renderOrder = 5;
  shadows.frustumCulled = false;
  const place = new T.Object3D(), jump = new V();
  const fish = Array.from({ length: 3 }, (_, i) => ({ point: new V(), t: i * 2.04, dart: -5 }));
  let warnAt = -2, ahead = 0.4, before = 0;
  const active = c.animate(clip(world, shadows, Infinity, age => {
    const dt = age - before;
    before = age;
    const k = T.MathUtils.clamp((s.time - warnAt) / ahead, 0, 1);
    place.position.copy(jump).setY(water.level + 0.024);
    place.position.x += (1 - k) * 0.42;
    place.rotation.y = 0.33;
    place.scale.setScalar(1.58 * Math.sin(Math.PI * k));
    place.updateMatrix();
    shadows.setMatrixAt(0, place.matrix);
    fish.forEach((f, i) => {
      const dash = Math.max(0, 1 - (s.time - f.dart) / 0.85);
      f.t += dt * (0.32 + (c.reduced ? 0 : dash * 2.7));
      const a = 5.94 + Math.sin(f.t * 2) * 0.67, b = 2.11 + 3.94 * Math.cos(f.t);
      const p = f.point.set(a * .819 + b * .574, water.level + .023, a * .574 - b * .819);
      const live = water.surfaceAt(p.x, p.z) != null;
      place.position.copy(p);
      place.rotation.y = Math.atan2(-3.94 * Math.sin(f.t), 1.34 * Math.cos(2 * f.t)) - 0.611 + 0.105 * Math.sin(age * 5 + i);
      place.scale.setScalar(live ? 0.84 + 0.09 * i : 0);
      f.visible = live;
      place.updateMatrix();
      shadows.setMatrixAt(i + 1, place.matrix);
    });
    shadows.instanceMatrix.needsUpdate = true;
  }), 'shoal');
  return {
    fish,
    warn(point, seconds) { jump.copy(point); warnAt = s.time; ahead = seconds; },
    stop: () => active.cancel(),
  };
}

export function surface(water, ray) {
  if (!water?.surfaceAt || ray.direction.y >= -0.001) return;
  const t = (water.level - ray.origin.y) / ray.direction.y;
  if (t <= 0 || t > 38) return;
  const p = ray.at(t, new V());
  return water.surfaceAt(p.x, p.z) == null ? null : p;
}

export function fenTouch(c) {
  const { world, s, reduced } = c;
  const cast = new T.Raycaster(), point = new V(), right = new V();
  const book = ferryTicket(c);
  c.discover = book.discover;
  c.crossed = book.crossed;
  let wakeAt = -5, soundAt = -5, waveAt = -5, count = 0;
  const off = s.onDrag(({ phase, x, y }) => {
    if (phase === 'end' || !world.forest?.water || s.seeking || s.journal.isOpen || world.clock?.paused || s.time - wakeAt < 0.091) return;
    const rect = world.renderer?.domElement?.getBoundingClientRect();
    if (!rect?.width || !rect.height) return;
    cast.setFromCamera({ x: x * 2 / rect.width - 1, y: 1 - y * 2 / rect.height }, world.camera);
    const p = surface(world.forest.water, cast.ray);
    if (!p) return;
    wakeAt = s.time;
    wave(c, p, 0.39, 'wake' + count++ % 9);
    if (s.time - soundAt > 0.36) {
      soundAt = s.time;
      s.sfx('ripple');
      wet(c, p, 0.36, 'finger');
    }
  });

  // Named targets (prints, jumping fish, the star and the horn guest) get
  // first refusal from the scene. The remaining taps use the live camera.
  c.fenTap = (x, y) => {
    if (c.scene < 2) return false;
    const { camera, forest } = world;
    cast.setFromCamera({ x, y }, camera);
    const ray = cast.ray;
    if (camera.position.y < (forest.water?.level ?? -100)) return true;
    const px = 38 * Math.tan(camera.getEffectiveFOV() * Math.PI / 360) / world.renderer.domElement.getBoundingClientRect().height;
    const near = (p, r) => {
      const d = ray.origin.distanceTo(p);
      return d < 24 && ray.distanceSqToPoint(p) < Math.max(r, px * d) ** 2;
    };
    if (c.guest?.frog.visible && near(c.guest.frog.position, .39)) {
      c.guest.tap();
      return true;
    }
    const boy = c.egill.raw;
    if (near(boy.headPosition(point), .44) || near(boy.centre(), .48)) {
      boy.blink();
      s.sfx('pearl', { index: 3, pan: x * 0.5 });
      if (!reduced && !boy.controlled && c.scene === 4 && s.time - waveAt > 2.2) {
        waveAt = s.time;
        boy.play('waveLeft', { fade: .18, once: true });
        s.after(1.67, () => { if (!boy.controlled) boy.play('idle', { fade: .28 }); });
      }
      if (c.mosiSink > 1) {
        const p = boy.headPosition(new V()).setY(forest.water.level);
        p.addScaledVector(right.set(0, 0, -1).applyQuaternion(c.uggedla.raw.root.quaternion), 1.86);
        wave(c, p); wet(c, p, 1.13); s.sfx('splash');
      }
      return true;
    }
    if (c.mosiSink > 0.35 && near(c.mosi.raw.headPosition(point), 1.36)) {
      c.shakeAt = s.time;
      c.mosi.raw.blink();
      s.sfx('wetStep');
      wet(c, point, 1.23);
      wave(c, point, 1.27);
      return true;
    }
    if (c.sail?.hits.some(hit => near(hit(point), 1.18))) {
      c.sail.pulse();
      s.sfx('sailCall');
      c.discover('sail', point);
      return true;
    }
    let best = Infinity, visitor;
    for (const v of forest.life?.visitors ?? []) {
      if (!near(v.point, 0.28)) continue;
      const d = ray.origin.distanceTo(v.point);
      if (d < best) { best = d; visitor = v; }
    }
    if (visitor) {
      const { kind, point: p } = visitor;
      if (!reduced) visitor.react();
      s.sfx(kind === 'frog' ? 'frog' : 'dragonfly', { pan: x * .6 });
      if (kind === 'frog' && forest.water?.surfaceAt(p.x, p.z) != null) {
        s.after(.8, () => {
          if (world.forest !== forest) return;
          wave(c, p, .57); wet(c, p, .47); s.sfx('frogSplash');
        });
      }
      c.discover(kind, p);
      return true;
    }
    for (const f of c.shoal?.fish ?? []) {
      if (!f.visible || !near(f.point, .31)) continue;
      f.dart = s.time;
      wave(c, f.point, .66);
      s.sfx('fish', { part: 'out' });
      c.discover('fish', f.point);
      return true;
    }
    return false;
  };

  c.fenGround = marshGround(c);
  return () => {
    off();
    c.shoal?.stop();
    c.fenTap = c.fenGround = c.crossed = c.discover = null;
  };
}

// Common shoreline response on both ends of the crossing.
export function marshGround(c) {
  const { world, s, reduced } = c;
  const cast = new T.Raycaster(), right = new V();
  let count = 0;
  return (x, y, hit) => {
    if (c.scene < 2 || !hit) return false;
    const { forest, camera } = world, { water, touch } = forest;
    cast.setFromCamera({ x, y }, camera);
    const p = surface(water, cast.ray);
    const at = p && (hit.kind === 'cloud' || camera.position.distanceTo(p) <= hit.distance + .12) ? p : hit.point;
    const green = hit.kind === 'grass' && hit.phase != null;
    const plant = (green || p) && forest.placements?.find(item =>
      (item.name === 'waterLily' || (green && item.name.startsWith('horsetail'))) &&
      Math.hypot(item.x - at.x, item.z - at.z) < (item.name === 'waterLily' ? .61 : 1.86) &&
      (item.name === 'waterLily' || Math.abs(item.phase - hit.phase) < .003));
    if (plant) {
      const lily = plant.name === 'waterLily';
      const phase = lily ? -1 - Math.round(plant.phase * 255) / 255 : hit.phase;
      right.set(1, 0, 0).applyQuaternion(camera.quaternion);
      touch.side.set(right.x, right.z);
      if (!reduced) c.animate({
        duration: 1.1,
        step(age, t) {
          const force = (lily ? .16 : .76) * Math.sin(age * 14) * (1 - t) ** 2;
          touch.tree.set(plant.x, plant.z, phase, force);
        },
        end() { touch.tree.w = 0; },
      }, 'tree');
      s.sfx(lily ? 'ripple' : 'grassSwish', { pan: x * 0.6 });
      if (lily) { wave(c, at, .81); wet(c, at, .58); c.discover?.('lily', at); }
      return true;
    }
    if (p && at === p) {
      wave(c, p, 1.13, 'touch' + count++ % 4);
      wet(c, p, .86);
      s.sfx('splash');
      c.disturb?.(p);
      return true;
    }
    if (hit.kind === 'soil') s.sfx('wetStep');
    return false; // let the common forest handle trees, mud puffs, grass and clouds
  };
}

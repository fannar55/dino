// The glass is a real optical zoom. The director still owns the child's drag, hints and targeting.
import * as T from 'three';
import { paint, painted } from './kafli3-paint.js';
import { clip, visitor } from './kafli1-visitors.js';
import { wet, wave } from './kafli2-swim.js';
import { sparkleBurst } from '../world/props/sparkles.js';

const V = T.Vector3, ease = T.MathUtils.smoothstep;
const telescope = `<svg class="tube" viewBox="0 0 210 110" aria-hidden="true">
 <defs>
   <linearGradient id="k3-brass" x2="0" y2="1"><stop stop-color="#9f621f"/><stop offset=".18" stop-color="#ffefb0"/><stop offset=".37" stop-color="#ffc84b"/><stop offset=".86" stop-color="#b35b14"/><stop offset="1" stop-color="#ebad41"/></linearGradient>
   <radialGradient id="k3-sky" cx=".23" cy=".2" r=".85"><stop stop-color="#fafee7"/><stop offset=".45" stop-color="#2ab6c8"/><stop offset="1" stop-color="#12304c"/></radialGradient>
 </defs>
 <g transform="rotate(-16,105,55)" fill="url(#k3-brass)" stroke="#774020" stroke-width="3">
   <rect x="10" y="43" width="79" height="28" rx="8"/><rect x="8" y="39" width="12" height="36" rx="5"/>
   <rect x="52" y="36" width="76" height="42" rx="6"/><path d="M66 37H99V77H66Z" fill="#824528"/>
   <rect x="104" y="27" width="72" height="60" rx="6"/><ellipse cx="168" cy="57" rx="29" ry="38"/>
   <ellipse cx="171" cy="57" rx="23" ry="31" fill="url(#k3-sky)"/>
   <path fill="#fffbd7" stroke="none" d="M165 29l3 13 9 3-9 2-3 15-3-15-9-2 9-3Z"/>
 </g></svg>`;
const hand = `<svg class="cue" viewBox="0 0 110 68" aria-hidden="true">
 <g stroke="#614423" stroke-width="9" stroke-linecap="round" fill="none" stroke-linejoin="round"><path id="k3-drag" d="M22 10L8 22L22 34M8 22H101M87 10L101 22L87 34"/><use href="#k3-drag" stroke="#fff5c3" stroke-width="5"/></g>
 <path fill="#fff2cb" stroke="#754322" stroke-width="3" d="M47 61L35 40Q30 28 44 36L48 39V13Q53 3 58 13V31Q63 25 68 33Q82 30 80 46L75 61Z"/></svg>`;

function orb(group, colour, x, y, z, a, b = a, d = a) {
  const part = new T.Mesh(new T.SphereGeometry(1, 14, 10), new T.MeshStandardMaterial({ color: colour, roughness: .71 }));
  part.scale.set(a, b, d); part.position.set(x, y, z); group.add(part);
  return part;
}
function treasure(c, id, x, z, height) {
  const { world } = c;
  const g = new T.Group(), wings = [];
  g.position.set(x, world.heightAt(x,z) + height, z);
  g.rotation.y = Math.atan2(-x, -z);
  g.name = 'Treetop ' + id;
  const calf = id === 'baby' && paint(world, 'ungi');
  const moth = id === 'butterfly' && world.storyModels?.butterfly;
  if (id === 'eggs') {
    const nest = paint(world, 'hreidur');
    if (nest) g.add(painted(nest.scale(3.24,2.83,3.2).translate(0,-.18,0)));
    else for (let i = 0; i < 13; i++) {
      const a = i * 2.4;
      const straw = orb(g, i % 2 ? 0xb66823 : 0xe7a440, 1.07 * Math.cos(a), i * .027, 1.07 * Math.sin(a), .24, .21, .89);
      straw.rotation.y = -a;
    }
    for (let i = -1; i < 2; i++) orb(g, i ? 0xfcf2be : 0x86efd4, i * .68, .68, -.3 + .58 * i * i, .43, .64, .43).rotation.z = -.26 * i;
  } else if (calf) {
    const sleeping = painted(calf.scale(3.71,2.76,3.26));
    sleeping.rotation.y = -.69;
    g.add(sleeping);
  } else if (id === 'baby') {
    const green = 0x95c458;
    orb(g, green, -.25, .65, 0, 1.32, .76, .9);
    orb(g, green, 1.01, .7, .54, .87, .78, .81);
    orb(g, 0xf6d37b, 1.22, .42, 1.12, .67, .36, .34);
    for (const x of [.73,1.53]) {
      orb(g, 0x433432, x, .85, 1.26, .15, .043, .048);
      orb(g, 0xffe994, x, 1.35, .43, .13, .29, .12);
    }
    for (let i = 0; i < 4; i++) orb(g, 0xf89f46, -.99 + i * .41, 1.24, 0, .24, .31, .12);
    for (let i = 0; i < 7; i++) orb(g, green, -1.21 - .64 * Math.sin(i * .49), .31, .24 + i * .18, .46 - i * .047);
  } else if (moth) {
    const model = moth.clone(true);
    model.traverse(o => {
      if (!o.isMesh) return;
      o.geometry = o.geometry.clone();
      o.material = o.material.clone();
      if (o.name === 'Body') return;
      o.material.color.setHex(0xffc337);
      o.material.emissive.setHex(0xff9010);
      o.material.emissiveIntensity = .55;
    });
    model.scale.setScalar(6.7);
    model.rotation.set(1.34,0,Math.PI/2,'XYZ');
    wings.push(model.getObjectByName('WingL'), model.getObjectByName('WingR'));
    g.add(model);
  } else {
    orb(g, 0x6a371d, 0, 0, 0, .075, .46, .1);
    for (const side of [-1, 1]) {
      const wing = new T.Group();
      orb(wing, 0xffac20, side * .4, .18, 0, .48, .46, .08);
      orb(wing, 0xef7523, side * .28, -.27, 0, .29, .24, .07);
      orb(wing, 0xfff679, side * .57, .33, .08, .154, .16, .025);
      g.add(wing); wings.push(wing);
    }
  }
  const point = g.position.clone().add(new V(0, id === 'butterfly' ? 0 : .67, 0));
  const effect = clip(world, g, 3600, age => {
    if (c.reduced) return;
    if (wings.length) {
      g.position.y = point.y + .28 * Math.sin(age * 2);
      wings.forEach((w,i) => {
        if (moth) w.rotation.x = (i ? -1 : 1)*(.51+.57*Math.sin(13*age));
        else w.rotation.y = (i ? 1 : -1) * .94 * Math.sin(17 * age);
      });
    } else if (id === 'baby') g.scale.y = 1 + .057 * Math.sin(age * 2);
  });
  return { id, point, g, handle: c.animate(effect) };
}

export function spyglass(c) {
  const { world, s, reduced } = c, camera = world.camera, base = camera.zoom;
  const doc = world.page ?? globalThis.document;
  const hud = doc?.body?.append && doc.createElement('div');
  const finds = [treasure(c, 'eggs', -22, -15.7, .19), treasure(c, 'baby', -22, -31, .12), treasure(c, 'butterfly', -14, -30, 6)];
  if (hud) {
    hud.className = 'k3-glass';
    hud.setAttribute('aria-hidden', 'true');
    hud.innerHTML = '<div class="lens"></div>' + telescope + hand;
    doc.body.append(hud);
  }
  const ring = hud?.querySelector?.('.lens'), tube = hud?.querySelector?.('.tube'), cue = hud?.querySelector?.('.cue');
  let strength = base, veil = 0, closed = false, hint = null, since = 0;
  let lock = false, waving = false, waved = false, nextGlint = 1.5;
  let optics;
  function setZoom(k) {
    if (camera.zoom !== k) { camera.zoom = k; camera.updateProjectionMatrix(); }
  }
  const motion = c.animate({
    duration: 3600,
    step(age) {
      const time = reduced ? 2 : age;
      const u = ease(time, 0, 1.45);
      if (tube) {
        tube.style.transform = 'translate(-50%, -50%) translate(' + (1 - u) * 39 + 'vw,' + (u - 1) * 40 + 'vh) scale(' + (.22 + 1.2 * u) + ')';
        tube.style.opacity = String(1 - ease(time, 1.21, 1.75));
      }
      if (cue) cue.style.opacity = String(lock ? 0 : ease(age, 1.7, 2.25) * (1 - ease(age, 5.2, 6.2)));
      if (ring) {
        const open = ease(time, 1.3, 1.95);
        ring.style.opacity = String(open);
        hud.style.background = 'rgba(25,20,13,' + ease(veil, .42, .94) + ')';
        const size = lock ? 'min(96vmin, 95vw)' : 'min(151vmin, 115vw)';
        ring.style.setProperty('--size', size);
        ring.style.setProperty('--shade', lock ? '#19140de8' : '#19140d88');
        ring.style.transform = 'scale(' + Math.max(.001, open * (1 - veil)) + ')';
      }
      if (age >= nextGlint && !lock) {
        const p = finds[Math.floor(nextGlint / 2.1) % 3].point;
        if (!reduced) sparkleBurst(world, p.clone(), { size: .43, count: 6, spread: 1.67, colour: '#ffcb2e' });
        nextGlint += 2.1;
      }
    },
    end() { hud?.remove(); setZoom(base); },
  });
  const zoom = (factor, duration = .76) => {
    const start = camera.zoom, end = base * (camera.aspect < .9 ? 1 + (factor - 1) * 1.48 : factor);
    strength = end;
    since = s.time;
    optics = c.animate({ duration, step(_, t) {
      setZoom(T.MathUtils.lerp(start, end, reduced ? 1 : ease(t, 0, 1)));
    }, end() { setZoom(end); } }, 'optics');
  };
  function iris(shut) {
    const from = veil;
    c.animate({ duration: .39, step(_, t) { veil = T.MathUtils.lerp(from, shut ? 1 : 0, ease(t, 0, 1)); },
      end() { veil = shut ? 1 : 0; } }, 'iris');
  }
  s.sfx('spyglass');
  const off = s.onDrag(() => {
    if (!lock && strength !== base && s.time - since > .25) zoom(1);
  });
  const glass = {
    active: true, finds, zoom, canLook: () => !lock,
    tap(x, y) {
      if (waving && !waved) {
        waved = true;
        const ug = c.farFriends.actorOf('uggedla');
        if (ug) {
          const p = ug.root.position.clone().setY(.05);
          wet(c, p, 2.1); wave(c, p, 4.7);
          s.sfx('splash');
          ug.blink();
        }
        s.sun.wink();
        return true;
      }
      if (lock || world.director.mode !== 'explore') return true;
      const ray = new T.Raycaster();
      ray.setFromCamera({ x, y }, camera);
      const item = finds.find(o => ray.ray.distanceToPoint(o.point) < 1.95);
      if (item) {
        c.discover(item.id, item.point);
        hint = world.director.hint(item.point.clone(), { duration: .65 });
        zoom(2.42);
        s.sfx(item.id === 'baby' ? 'breathHuge' : item.id === 'eggs' ? 'birds' : 'flower');
        if (!reduced) sparkleBurst(world, item.point.clone(), { count: 19, size: .36, spread: 1.66, colour: '#ffbf54' });
      } else if (strength === base) {
        const at = ray.ray.at(44, new V());
        hint = world.director.hint(at, { duration: .61 });
        zoom(1.86);
        s.sfx('spyglass');
      } else zoom(1);
      return true;
    },
    *focus(target, factor) {
      // Remove the optional foreground animals from the sightline while looking into the distance.
      for (const o of finds) o.g.visible = false;
      lock = true;
      hint?.cancel();
      const p = target.point.clone();
      if (target.name === 'flugedla') p.set(-52, 12.65, -88);
      const pan = world.director.hint(p, { duration: reduced ? .37 : .92 });
      yield pan;
      zoom(factor);
      s.sfx('spyglass');
      yield s.wait(.84);
    },
    release() { lock = false; zoom(1, .53); for (const o of finds) o.g.visible = true; },
    wave() { waving = true; },
    *turn(point, factor, fov, onCut) {
      lock = true; waving = false;
      for (const o of finds) o.g.visible = false;
      iris(true);
      s.sfx('spyglass');
      yield s.wait(.43);
      const eye = camera.position.clone();
      yield s.camera.cut({ position: eye.toArray(), target: point.toArray(), fov, aerial: true, label: 'Sjónauki' });
      onCut?.();
      zoom(factor, .12);
      yield s.wait(.14);
      iris(false);
      yield s.wait(.75);
    },
    close() {
      if (closed) return;
      closed = true;
      glass.active = false;
      off();
      for (const o of finds) o.handle.cancel();
      optics?.cancel();
      motion.cancel();
      setZoom(base);
    },
  };
  return glass;
}

const feather = () => new T.MeshBasicMaterial({ color: 0x41384a, side: T.DoubleSide });
/** The flock below, for the chapter's stand-ins (engine/stand-ins.js). */
export const glassKinds = () => [[feather(), { crowd: true }]];

// A flock startles up from the trees on the near side of the clearing. Each pair of
// wings beats around its own shoulder, with the whole flock in one draw.
export function scatter(c) {
  c.s.sfx('birds');
  if (c.reduced) return;
  const { world } = c, { camera } = world;
  const forward = camera.getWorldDirection(new V()), right = new V(1, 0, 0).applyQuaternion(camera.quaternion);
  const perch = camera.position.clone().addScaledVector(forward, 78);
  const wing = new T.BufferGeometry();
  wing.setAttribute('position', new T.Float32BufferAttribute([0,0,.1, .32,.069,0, .56,-.11,-.25, .28,.018,-.22, 0,0,-.17], 3));
  wing.setIndex([0,1,3, 1,2,3, 0,3,4]);
  const flock = new T.InstancedMesh(wing, feather(), 12);
  flock.frustumCulled = false;
  const pose = new T.Object3D();
  c.animate(clip(world, flock, 2.55, age => {
    for (let i = 0; i < 6; i++) {
      const t = Math.max(0, age - i * .083), side = i % 2 ? 1 : -1;
      pose.position.copy(perch).addScaledVector(right, side * (6.2 + i * .44 - 3.9 * t));
      pose.position.y += .26 + .43 * (i % 3) + 2.45 * t + .52 * t * t;
      pose.scale.setScalar((.57 + .08 * (i % 3)) * ease(t, 0, .24));
      for (const sign of [-1, 1]) {
        pose.quaternion.copy(camera.quaternion);
        pose.rotateY(-.44 * side);
        if (sign < 0) pose.rotateY(Math.PI);
        pose.rotateZ(.18 + .78 * Math.sin(22 * t + i));
        pose.updateMatrix();
        flock.setMatrixAt(2 * i + (sign > 0 ? 1 : 0), pose.matrix);
      }
    }
    flock.instanceMatrix.needsUpdate = true;
  }), 'flock');
}

export function greeting(c, name) {
  const { world, s } = c;
  const friend = c.farFriends.actorOf(name);
  if (!friend) return;
  if (name === 'sloedla') {
    for (let i = 0; i < 3; i++) s.after(.34 + .68 * i, () => {
      const p = friend.root.position.clone().setY(0);
      wave(c, p, 2.78); wet(c, p, 1.57);
      s.sfx('pearl', { index: 1 + i });
      s.sfx('wetStep');
    });
  } else {
    s.sfx('treeRustle', { drops: true });
    s.sfx('birds');
    if (!c.reduced) {
      const p = friend.root.position.clone().add(new V(-3, 3.1, 0));
      c.animate(visitor(world, out => out.copy(p), 2.32, 1), 'companion');
    }
  }
}

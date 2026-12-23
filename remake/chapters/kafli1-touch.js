// Little answers from the clearing. The scene's own named targets always go first.
import * as THREE from 'three';
import { SUN_DISTANCE, SUN_RADIUS_DEG } from '../engine/sun-face.js';
import { glints, run, sparkleBurst } from '../world/props/sparkles.js';
import { fruit, visitor } from './kafli1-visitors.js';

const UP = new THREE.Vector3(0, 1, 0);

// Hit the same height field the actors stand on, including on the ride's slopes.
function floorHit({ heightAt }, ray) {
  const p = new THREE.Vector3();
  const below = t => {
    ray.at(t, p);
    return p.y < heightAt(p.x, p.z);
  };
  let lo = 0;
  for (let hi = 0.12; hi < 65; hi += Math.max(0.12, hi * 0.035)) {
    if (below(hi)) {
      for (let i = 0; i < 8; i++) {
        const mid = (lo + hi) / 2;
        if (below(mid)) hi = mid;
        else lo = mid;
      }
      return hi;
    }
    lo = hi;
  }
  return Infinity;
}

export function sceneryHit(world, x, y) {
  const { camera, forest, mosiCloud } = world;
  const caster = new THREE.Raycaster();
  caster.setFromCamera({ x, y }, camera);
  const ray = caster.ray;
  const ground = floorHit(world, ray);
  caster.far = Math.min(ground, 65);
  // Hit only the visible triangles of the culled batches. Grass blades and distant
  // impostors are expanded in the vertex shader, so skip their degenerate faces.
  const meshes = [];
  forest.group.traverseVisible(m => {
    if (m.isMesh && m.geometry.attributes.aWind && !m.geometry.attributes.aCorner) meshes.push(m);
  });
  const hit = caster.intersectObjects(meshes, false)[0];
  const distance = hit?.distance ?? ground;
  // Don't blow dust out of a face when the character has no active story target.
  for (const actor of world.actors.values()) {
    if (!actor.root.visible) continue;
    const r = actor.size.y * 0.32;
    for (const centre of [actor.centre(), actor.headPosition()]) {
      if (ray.origin.distanceTo(centre) < distance && ray.distanceSqToPoint(centre) < r * r) return null;
    }
  }
  if (hit) {
    const { aWind, aTree } = hit.object.geometry.attributes;
    const i = hit.face.a;
    return { kind: aTree?.getX(i) > 0 ? 'tree' : 'grass', point: hit.point, phase: aWind.getX(i), distance };
  }
  if (Number.isFinite(ground)) {
    const point = ray.at(ground, new THREE.Vector3());
    return { kind: forest.touch.hasGrass(point.x, point.z) ? 'grass' : 'soil', point, distance };
  }
  caster.far = Infinity;
  const mosi = mosiCloud && caster.intersectObject(mosiCloud.sprite, false).length > 0;
  return { kind: 'cloud', mosi, direction: ray.direction, point: ray.at(6, new THREE.Vector3()), distance: 6 };
}

// A trio of folded leaves. Their spines catch the last light as they turn.
function leafGeometry() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([
    0, -0.8, 0, -0.48, 0.1, 0, 0, 0, 0.21, 0.48, 0.1, 0, 0, 1, 0,
  ], 3));
  g.setIndex([0, 1, 2, 2, 1, 4, 0, 2, 3, 3, 2, 4]);
  return g;
}

const sunbeam = colour => new THREE.MeshBasicMaterial({ color: colour, toneMapped: false });
/** The heart or the stars round the sun as it answers a tap (below), for a chapter's stand-ins (engine/stand-ins.js). */
export const touchKinds = () => [[sunbeam('#ff737b'), { crowd: true }]];

export function shedLeaves(world, point, right, scale, side) {
  const g = leafGeometry();
  const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const leaves = new THREE.InstancedMesh(g, m, 3);
  leaves.name = 'FallingLeaves';
  leaves.frustumCulled = false;
  const pose = new THREE.Object3D();
  [0xffc251, 0xb9e255, 0x87bf47].forEach((colour, i) => leaves.setColorAt(i, new THREE.Color(colour)));
  world.scene.add(leaves);
  return {
    object: leaves, duration: 1.65,
    step(age, t) {
      for (let i = 0; i < 3; i++) {
        const drift = (i - 0.8) * (1 - Math.exp(-age * 5)) + 0.29 * Math.sin(age * 8 + i);
        pose.position.copy(point).addScaledVector(right, side * drift * scale * 4);
        pose.position.y += (age * (0.65 + i * 0.3) - age * age * 1.7) * scale * 5;
        pose.rotation.set(age * 4 + i, age * 6 + i, age * 3 - i);
        pose.scale.setScalar(scale * (1 - THREE.MathUtils.smoothstep(t, 0.63, 1)));
        pose.updateMatrix();
        leaves.setMatrixAt(i, pose.matrix);
      }
      leaves.instanceMatrix.needsUpdate = true;
    },
    end() { leaves.removeFromParent(); leaves.dispose(); g.dispose(); m.dispose(); },
  };
}

function puff(world, kind, point, scale, serial) {
  const soil = kind === 'soil';
  const cloud = kind === 'cloud';
  const life = soil ? 0.62 : 0.48;
  const count = soil ? 14 : 9;
  const set = glints(world, {
    count, life, seed: kind + serial, size: scale * (soil ? 4.2 : cloud ? 2.4 : 0.9),
    colour: soil ? '#ad7043' : cloud ? '#fffaff' : '#cbe655',
    spread: scale * (cloud ? 5 : 2.9), fall: soil ? 0 : scale, look: {
      blending: THREE.NormalBlending, core: soil ? '#e5b07a' : cloud ? '#fff' : '#fffba3',
      glow: soil ? 0.54 : 0.85, falloff: soil ? 2.8 : 3.5, rim: 1, twinkle: 0,
      star: cloud ? 0.6 : 0, vary: 1, rise: scale * (soil ? 3.5 : 2.5), floor: 0, span: 0.82,
    },
  });
  set.points.name = 'Tap-' + kind;
  for (let i = 0; i < count; i++) {
    point.toArray(set.position, i * 3);
    set.birth[i] = i * 0.009;
  }
  return run(world, set, life + 0.009 * count, kind);
}

export function bringClearingToLife(c) {
  const { s, world, reduced } = c;
  const live = new Set();
  const last = new Map();
  let serial = 0, sunCount = 0, cloudCount = 0;
  const treeVisits = new Map();
  let lastRustle = -Infinity;
  const sunVisits = [];
  function reply(id) {
    if (c.scene > 1 && c.scene !== 6 && c.scene !== 8) return;
    if (!c.tutorial && !c.talking && !c.reading) s.react?.('egill', id);
  }
  const canPlay = kind => {
    if (c.reading || s.seeking || s.journal.isOpen || world.clock?.paused || s.time - (last.get(kind) ?? -Infinity) < 0.15) return false;
    last.set(kind, s.time);
    return true;
  };
  function animate({ duration, step, end }, channel) {
    if (channel) for (const e of live) if (e.channel === channel) e.cancel();
    let age = 0;
    const effect = {
      channel,
      cancel() { if (live.delete(effect)) end(); },
      update(dt) {
        if (!live.has(effect)) return false;
        age += dt;
        if (age >= duration) { effect.cancel(); return false; }
        step(age, age / duration);
        return true;
      },
    };
    live.add(effect);
    world.effects.add(effect);
    step(0, 0);
    return effect;
  }
  c.animate = animate;
  c.ripple = (point, reach) => {
    const grass = world.forest?.touch?.grass;
    if (!grass || reduced) return;
    animate({
      duration: 1.18,
      step(age, t) { grass.set(point.x, point.z, reach * t, 2.7 * (1 - t)); },
      end() { grass.w = 0; },
    }, 'grass');
  };
  function keep(handle) {
    for (const e of live) if (e.done) live.delete(e);
    live.add(handle);
  }
  const radius = Math.tan(THREE.MathUtils.degToRad(SUN_RADIUS_DEG));
  const canvas = world.renderer?.domElement;
  const sunPoint = new THREE.Vector3();
  function follow(e) {
    if (reduced || s.seeking || s.journal.isOpen || world.clock?.paused) return;
    const box = canvas.getBoundingClientRect();
    sunPoint.copy(world.resolvePoint('sun')).project(world.camera);
    if (sunPoint.z > 1 || Math.abs(sunPoint.x) > 1.2 || Math.abs(sunPoint.y) > 1.2) return;
    const x = ((e.clientX - box.left) / box.width * 2 - 1 - sunPoint.x) * world.camera.aspect;
    const y = 1 - (e.clientY - box.top) / box.height * 2 - sunPoint.y;
    s.sun.glance?.(3 * x, 3 * y);
  }
  canvas?.addEventListener?.('pointermove', follow);
  canvas?.addEventListener?.('pointerdown', follow);
  s.target('morning-sun', { point: 'sun', radius: SUN_DISTANCE * radius * 1.55 });
  const sunOff = s.onTap('morning-sun', () => {
    if (!canPlay('sun')) return;
    sunVisits.push(s.time);
    while (s.time - sunVisits[0] > 1.55) sunVisits.shift();
    const reaction = sunVisits.length >= 4 ? 'dizzy' : ['hello', 'wink', 'heart', 'peek', 'laugh'][sunCount % 5];
    s.sun.wink();
    s.sun.mouth(reaction === 'dizzy' || reaction === 'peek' ? 'oh' : 'grin', 1.2);
    if (!reduced) s.sun.cheer(reaction);
    const dir = world.resolvePoint('sun').clone().sub(world.camera.position).normalize();
    const centre = world.camera.position.clone().addScaledVector(dir, 6);
    s.sfx('sunHello', { pan: centre.clone().project(world.camera).x * 0.55, index: sunCount++ % 3 });
    if (reaction === 'heart') reply('k1_egill_awe');
    const set = glints(world, { count: 14, life: 0.52, seed: 'sun hello', size: reduced ? 0.1 : 0.23,
      colour: '#ffcb35', spread: 0.07, fall: 0, look: { blending: THREE.NormalBlending, core: '#fffbd4' } });
    const ring = new THREE.Vector3();
    for (let i = 0; i < 14; i++) {
      const a = i * Math.PI / 7;
      ring.set(Math.cos(a), Math.sin(a), 0).applyQuaternion(world.camera.quaternion)
        .multiplyScalar(6 * radius * (i % 2 ? 1.45 : 1.75)).add(centre).toArray(set.position, 3 * i);
      set.birth[i] = 0.012 * i;
    }
    keep(run(world, set, 0.7, 'sun hello'));
    if (reduced || !['heart', 'dizzy'].includes(reaction)) return;
    const heart = reaction === 'heart';
    const stars = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
      sunbeam(heart ? '#ff737b' : '#fff3aa'), heart ? 36 : 8);
    const dot = new THREE.Object3D();
    stars.frustumCulled = false;
    world.scene.add(stars);
    animate({
      duration: 1.33,
      step(age, t) {
        stars.position.copy(world.resolvePoint('sun')).sub(world.camera.position).setLength(6).add(world.camera.position);
        stars.quaternion.copy(world.camera.quaternion);
        stars.scale.setScalar(6 * radius);
        for (let i = 0; i < stars.count; i++) {
          const a = i * Math.PI * 2 / stars.count + (heart ? 0 : age * 5);
          if (heart) dot.position.set(1.34 * Math.sin(a) ** 3,
            0.085 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) + 0.25 + 0.45 * t, 0);
          else dot.position.set(1.5 * Math.sin(a), 0.95 + 0.33 * Math.cos(a), Math.cos(a));
          dot.scale.setScalar((heart ? 0.13 : 0.19) * Math.sin(Math.PI * t) ** 0.5);
          dot.rotation.y = 5 * age + i;
          dot.updateMatrix();
          stars.setMatrixAt(i, dot.matrix);
        }
        stars.instanceMatrix.needsUpdate = true;
      },
      end() { stars.removeFromParent(); stars.dispose(); stars.geometry.dispose(); stars.material.dispose(); },
    }, 'halo');
  });
  const off = s.onTap(null, ({ x, y }) => {
    const { forest, camera, renderer } = world;
    if (c.travelling || !forest?.touch || !renderer || !canPlay('ground')) return;
    const { width, height } = renderer.domElement.getBoundingClientRect();
    if (!(width && height)) return;
    const nx = 2 * x / width - 1;
    const ny = 1 - 2 * y / height;
    if (c.fenTap?.(nx, ny) || c.friend?.tap(nx, ny)) return;
    const hit = sceneryHit(world, nx, ny);
    if (c.fenGround?.(nx, ny, hit)) return;
    if (!hit) return;
    const { point, kind, distance, phase } = hit;
    const pan = nx * 0.65;
    const side = ++serial % 2 ? 1 : -1;
    const scale = THREE.MathUtils.clamp(distance * 0.015, 0.042, 0.36);
    const { tree, grass } = forest.touch;
    const right = new THREE.Vector3().crossVectors(camera.getWorldDirection(new THREE.Vector3()), UP).normalize();
    if (kind === 'cloud') {
      if (!reduced) {
        if (hit.mosi) {
          const visit = ++cloudCount % 2 === 0;
          world.mosiCloud.nudge(world.clock.time, side, visit);
          if (visit) keep(s.after(0.82, () => {
            s.sun.cheer('push');
            s.sun.mouth('oh', 0.68);
            s.sfx('cloudPuff', { side: -1 });
          }));
        }
        world.sky.nudge(hit.direction, side);
      }
      s.sfx('cloudPuff', { pan, side });
    } else if (kind === 'tree') {
      const visits = (treeVisits.get(phase) ?? 0) + 1;
      const drops = visits % 3 === 1;
      treeVisits.set(phase, visits);
      if (s.time - lastRustle > .37) {
        s.sfx('treeRustle', { pan, drops });
        lastRustle = s.time;
      }
      if (visits > 1) c.friend?.followLeaf?.(nx, ny);
      if (!reduced && drops) {
        reply('k1_egill_leaf');
        const p = point.clone().lerp(camera.position, scale * 2 / distance);
        const shower = shedLeaves(world, p, right, scale, side);
        animate({ ...shower, step(age, t) {
          shower.step(age, t);
          if (visits > 1 && age < 1.25) c.friend?.followLeaf?.(nx + side * .06 * Math.sin(age * 5), ny - .48 * t * t);
        } });
      }
      if (!reduced && visits % 3 === 2) {
        animate(fruit(world, point.clone().lerp(camera.position, scale * 2 / distance), right, scale, side), 'fruit');
      } else if (!reduced && visits % 3 === 0) {
        const perch = point.clone().lerp(camera.position, 0.07);
        animate(visitor(world, out => out.copy(perch), 13 * scale, side), 'bird');
        s.sfx('birds', { pan });
        reply('k1_egill_giggle');
      }
      if (!reduced) animate({
        duration: 1.05,
        step(age, t) {
          forest.touch.side.set(right.x, right.z);
          tree.set(point.x, point.z, phase, side * Math.min(0.44, 3.3 * scale) * Math.sin(age * 15) * (1 - t) ** 2);
        },
        end() { tree.w = 0; },
      }, 'tree');
    } else {
      s.sfx(kind === 'grass' ? 'grassSwish' : 'soilPuff', { pan, side });
      if (!reduced && kind === 'grass') animate({
        duration: 0.78,
        step(age, t) { grass.set(point.x, point.z, 1.25 * t, 1.8 * (1 - t) * Math.sin(age * 8)); },
        end() { grass.w = 0; },
      }, 'grass');
    }
    if (reduced) {
      keep(sparkleBurst(world, point, { count: 3, size: scale, spread: scale, duration: 0.45 }));
    } else {
      keep(puff(world, kind, point.clone().lerp(camera.position, scale / distance), scale, serial));
    }
  });
  return () => {
    canvas?.removeEventListener?.('pointermove', follow);
    canvas?.removeEventListener?.('pointerdown', follow);
    off();
    sunOff();
    s.target('morning-sun', null);
    for (const effect of live) effect.cancel();
    live.clear();
  };
}

import * as THREE from 'three';
import { LETTER, STAMP, MESSAGE, NARRATION, note } from '../engine/book/keepsakes.js';
import { sparkleBurst } from '../world/props/sparkles.js';
import { sceneryHit } from './kafli1-touch.js';

const docOf = c => c.world.page ?? globalThis.document;

// In the waiting shot the path passes a tree on the right. Pick the actual
// bark at the current detail level; on a bare hill use a low wooden post.
export function markTree(c) {
  const { world, s } = c;
  const { camera, scene } = world;
  const at = new THREE.Vector3(-17.7, 2.7, -15.25);
  let onTree = false;
  if (world.forest?.touch) {
    const aspect = camera.aspect;
    for (const x of [0.30, -0.042, 0.73, 0.93, -0.48, -0.35]) {
      const h = sceneryHit(world, x * 1.6 / aspect, 0);
      if (h?.kind !== 'tree' || h.distance > 48 || Math.abs(x * 1.6 / aspect) > 0.9) continue;
      at.copy(h.point).lerp(camera.position, 0.018);
      onTree = true;
      break;
    }
  }
  const knot = new THREE.Group();
  knot.name = 'FannarsHeart';
  knot.position.copy(at);
  knot.quaternion.copy(camera.quaternion);
  const size = at.distanceTo(camera.position) * 0.032;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.32);
  shape.bezierCurveTo(-0.56, 1.17, -1.32, 0.11, 0, -0.73);
  shape.bezierCurveTo(1.32, 0.11, 0.56, 1.17, 0, 0.32);
  const part = (geo, color, z) => {
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false }));
    mesh.position.z = z;
    knot.add(mesh);
    return mesh;
  };
  if (!onTree) {
    const high = (at.y - world.heightAt(at.x, at.z)) / size;
    part(new THREE.BoxGeometry(0.39, high + 0.7, 0.35), '#75432b', -0.25).position.y = -high / 2;
  }
  part(new THREE.CircleGeometry(1.02, 14), '#753c23', 0);
  part(new THREE.CircleGeometry(0.91, 14), '#e59b36', 0.02);
  part(new THREE.CircleGeometry(0.81, 14), '#9a4f20', 0.04);
  const heart = part(new THREE.ShapeGeometry(shape), '#ffef89', 0.065);
  scene.add(knot);
  knot.scale.setScalar(size);
  const name = 'fannar-heart';
  s.target(name, { point: at, radius: size * 1.45 });
  const start = s.time;
  let live = true;
  function end() {
    if (!live) return;
    live = false;
    off();
    s.target(name, null);
    knot.removeFromParent();
    for (const mesh of knot.children) { mesh.geometry.dispose(); mesh.material.dispose(); }
  }
  const off = s.onTap(name, () => {
    if (!live || s.seeking || s.journal.isOpen) return;
    c.hasLetter = true;
    s.journal.seen(LETTER);
    s.sfx('letter');
    sparkleBurst(world, at, { count: c.reduced ? 4 : 22, spread: size * 2.4, size: size * 0.85, seed: name });
    end();
  });
  world.effects.add({ update() {
    if (!live) return false;
    const age = s.time - start;
    if (!c.reduced) heart.scale.setScalar(0.9 + 0.13 * Math.sin(age * 5.2));
    return true;
  } });
  return end;
}

export function* readLetter(c) {
  const { s, world } = c;
  yield s.say('mosi', 'k1_mosi_letter');
  const doc = docOf(c);
  const frame = doc.createElement('div');
  frame.className = 'egill-gift';
  const card = note(doc);
  card.tabIndex = 0;
  card.setAttribute('role', 'button');
  card.setAttribute('aria-label', MESSAGE + '. Halda áfram');
  frame.append(card);
  doc.body.append(frame);
  let next = false;
  const close = () => { if (!s.journal.isOpen && !world.clock?.paused) next = true; };
  card.addEventListener('click', close);
  card.addEventListener('keydown', e => { if (['Enter', ' ', 'Escape'].includes(e.key)) close(); });
  if (!c.reduced) card.animate?.([{ opacity: 0, transform: 'scale(.32) rotate(-12deg)' }, { opacity: 1, transform: 'scale(1.04)' }, { transform: 'scale(1)' }], { duration: 540 });
  s.sfx('letter');
  try {
    yield s.race(s.until(() => next), (function* () {
      yield s.wait(0.4);
      yield s.say('narrator', { text: MESSAGE, audio: NARRATION }, { caption: false, listen: false });
      yield s.wait(1.05);
    })());
  } finally { frame.remove(); }
}

// A discovery recorded on a previous visit counts too.
export function stamp(c) {
  const { s } = c;
  if (s.journal.hasSeen(STAMP) || !['snail', 'beetle', 'frog'].every(id => s.journal.findings.includes(id))) return;
  s.journal.seen(STAMP);
  const doc = docOf(c);
  const frame = doc.createElement('div');
  frame.className = 'egill-gift small';
  frame.append(note(doc, true));
  s.after(1.85, function* () {
    doc.body.append(frame);
    s.sfx('stamp');
    if (!c.reduced) frame.animate?.([{ opacity: 0, transform: 'scale(1.5)' }, { opacity: 1, transform: 'scale(.95)' }, { transform: 'scale(1)' }], { duration: 340 });
    try { yield s.wait(2.4); } finally { frame.remove(); }
  });
}

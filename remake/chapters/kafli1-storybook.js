import * as THREE from 'three';
import { LETTER, STAMP, MESSAGE, NARRATION, note } from '../engine/book/keepsakes.js';
import { sparkleBurst } from '../world/props/sparkles.js';
import { sceneryHit } from './kafli1-touch.js';
import { clip } from './kafli1-visitors.js';
import { tapFinger } from './tap-finger.js';
import { storyGeometry } from '../world/story-models.js';

const docOf = c => c.world.page ?? globalThis.document;

// Wrap the foot of the actual araucaria on the right of the waiting shot.
// The old trunk continues into its crown. Keep the roots in place before
// the camera arrives and after the letter has been collected.
export function heartTree(world, eye) {
  const tree = world.forest?.placements?.find(p => p.name === 'araucaria' && Math.hypot(p.x + 18, p.z + 15.7) < 1.5);
  if (!tree || !world.storyModels?.hjartatre) return null;
  const geometry = storyGeometry(world, 'hjartatre');
  const h = 8.8;
  const { position } = geometry.attributes;
  const tint = new THREE.Color();
  const colours = new THREE.Float32BufferAttribute(new Float32Array(3 * position.count), 3);
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    const top = THREE.MathUtils.smoothstep(y, .64, 1);
    // Narrow the cut end into the standing tree, with a warmer base at the roots.
    const taper = 1 - top * .67;
    position.setXYZ(i, position.getX(i) * taper, y, position.getZ(i) * taper + .055 * (1 - top));
    tint.setRGB(1 - .68 * top, .96 - .63 * top, .84 - .52 * top);
    colours.setXYZ(i, tint.r, tint.g, tint.b);
  }
  geometry.setAttribute('color', colours);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const map = world.storyModels.hjartatre.material.map;
  const material = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: .92 });
  const trunk = new THREE.Mesh(geometry, material);
  trunk.name = 'Hjartatré';
  trunk.receiveShadow = true;
  trunk.scale.setScalar(h);
  trunk.position.set(tree.x, world.heightAt(tree.x, tree.z) - .17, tree.z);
  trunk.rotation.y = Math.atan2(eye[0] - tree.x, eye[2] - tree.z);
  // Hide the standing tree's bark inside the hollow after the envelope flies out.
  const inside = new THREE.Mesh(new THREE.CircleGeometry(.079, 16),
    new THREE.MeshBasicMaterial({ color: '#43230e' }));
  inside.position.set(0, .485, .146);
  trunk.add(inside);
  world.scene.add(trunk);
  const opening = trunk.localToWorld(new THREE.Vector3(0, .485, .204));
  return {
    opening,
    dispose() {
      trunk.removeFromParent();
      geometry.dispose();
      material.dispose();
      inside.geometry.dispose();
      inside.material.dispose();
    },
  };
}

// The golden paper sits just above the lip of the heart. Draw the flap and
// its little heart seal on the paper so both read in the wide shot.
function envelope(part, shape) {
  const aura = part(new THREE.PlaneGeometry(4.5, 4.5), '#ffc855', -.10);
  aura.material.dispose();
  aura.material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { light: { value: .65 } },
    vertexShader: 'varying vec2 v; void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 v; uniform float light; void main(){float a=1.-smoothstep(.0,.5,length(v));gl_FragColor=vec4(1.,.51,.06,a*a*light);}',
  });
  part(new THREE.BoxGeometry(1.38, .92, .075), '#ba651b', 0);
  part(new THREE.PlaneGeometry(1.28, .82), '#ffcd49', .043);
  const flap = new THREE.Shape();
  flap.moveTo(-.64, .41);
  flap.lineTo(0, -.085);
  flap.lineTo(.64, .41);
  part(new THREE.ShapeGeometry(flap), '#fff4af', .06);
  const seal = part(new THREE.ShapeGeometry(shape), '#be401c', .08);
  seal.scale.setScalar(.32);
  seal.position.y = -.05;
  return aura;
}

const heartShape = () => {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.32);
  shape.bezierCurveTo(-0.56, 1.17, -1.32, 0.11, 0, -0.73);
  shape.bezierCurveTo(1.32, 0.11, 0.56, 1.17, 0, 0.32);
  return shape;
};
/** What the heart is made of, each flat and lit by nothing: (geometry, colour, metres in front) -> its mesh, under `knot`. */
const partsOf = knot => (geo, color, z) => {
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false }));
  mesh.position.z = z;
  knot.add(mesh);
  return mesh;
};
const heartKnot = () => Object.assign(new THREE.Group(), { name: 'FannarsHeart' });
/** The heart with its envelope as it hangs on the tree, for the chapter's stand-ins (engine/stand-ins.js). */
export function heartKinds() {
  const knot = heartKnot();
  envelope(partsOf(knot), heartShape());
  return [knot];
}

const FINGER_AFTER = 2; // seconds the letter hangs there before a finger shows that it may be tapped

// In the waiting shot the path passes a tree on the right. Pick the actual
// bark at the current detail level; on a bare hill use a low wooden post.
export function markTree(c) {
  const { world, s } = c;
  const { camera, scene } = world;
  const at = new THREE.Vector3(-17.7, 2.7, -15.25);
  let onTree = false;
  if (c.heartTree) {
    at.copy(c.heartTree.opening);
    onTree = true;
  } else if (world.forest?.touch) {
    const aspect = camera.aspect;
    for (const x of [0.30, -0.042, 0.73, 0.93, -0.48, -0.35]) {
      const h = sceneryHit(world, x * 1.6 / aspect, 0);
      if (h?.kind !== 'tree' || h.distance > 48 || Math.abs(x * 1.6 / aspect) > 0.9) continue;
      at.copy(h.point).lerp(camera.position, 0.018);
      onTree = true;
      break;
    }
  }
  const knot = heartKnot();
  knot.position.copy(at);
  knot.quaternion.copy(camera.quaternion);
  const size = at.distanceTo(camera.position) * 0.032;
  const shape = heartShape(), part = partsOf(knot);
  if (!onTree) {
    const high = (at.y - world.heightAt(at.x, at.z)) / size;
    part(new THREE.BoxGeometry(0.39, high + 0.7, 0.35), '#75432b', -0.25).position.y = -high / 2;
  }
  let heart, aura;
  if (c.heartTree) {
    aura = envelope(part, shape);
  } else {
    part(new THREE.CircleGeometry(1.02, 14), '#753c23', 0);
    part(new THREE.CircleGeometry(0.91, 14), '#e59b36', 0.02);
    part(new THREE.CircleGeometry(0.81, 14), '#9a4f20', 0.04);
    heart = part(new THREE.ShapeGeometry(shape), '#ffef89', 0.065);
  }
  scene.add(knot);
  knot.scale.setScalar(size);
  const name = 'fannar-heart';
  s.target(name, { point: at, radius: size * 3.4 }); // wide enough that a tap on the hand that points at it (tap-finger.js) counts too
  const start = s.time;
  let live = true;
  const endFinger = s.seeking ? () => {} : tapFinger({ world, at, after: FINGER_AFTER });
  function end() {
    if (!live) return;
    live = false;
    endFinger();
    off();
    s.target(name, null);
    knot.removeFromParent();
    for (const mesh of knot.children) { mesh.geometry.dispose(); mesh.material.dispose(); }
  }
  /** It goes into the book, with its sparkles: tapped, or by itself when nobody has (kafli1.js morning). */
  function take() {
    if (!live) return;
    c.hasLetter = true;
    s.journal.seen(LETTER);
    s.sfx('letter');
    sparkleBurst(world, at, { count: c.reduced ? 4 : 22, spread: size * 2.4, size: size * 0.85, seed: name });
    end();
  }
  const off = s.onTap(name, () => { if (!s.seeking && !s.journal.isOpen) take(); });
  world.effects.add({ update() {
    if (!live) return false;
    const age = s.time - start;
    if (!c.reduced && heart) heart.scale.setScalar(0.9 + 0.13 * Math.sin(age * 5.2));
    if (!c.reduced && aura) {
      const pulse = Math.sin(age * 4.4);
      knot.scale.setScalar(size * (.92 + .065 * pulse));
      knot.rotation.z = .062 * Math.sin(age * 2.2);
      aura.material.uniforms.light.value = .67 + .24 * pulse;
    }
    return true;
  } });
  return { take, end };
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

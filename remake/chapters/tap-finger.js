// A finger that shows where to tap, for a thing in the scene that a child may not know answers (the golden letter of chapter 1). It is 👆,
// the device's own picture of a hand, so nothing is drawn or loaded for it. Its tip presses the thing again and again, with a ring where it
// lands (style.css .tap-finger). It follows the thing as the child looks round, hides while the thing is out of the picture, and lets every
// touch through to the thing itself. It is on the page while it waits, all but invisible, for the first time a device shows its own hand
// takes it a moment.
//
//   const end = tapFinger({ world, at, after: 2 });   // at: the point in the world, after: seconds until the finger comes
//   end();                                            // it goes, or never comes
import * as THREE from 'three';

const EDGE = 0.95; // of the picture's half, from its middle: past it the thing is all but out of the picture
const NEAR_EDGE = 0.5; // past it, on the right, the hand comes from the left, or it would reach out of the picture

export function tapFinger({ world, at, after = 0, doc = world.page ?? globalThis.document }) {
  if (!doc) return () => {};
  const point = new THREE.Vector3();
  let wait = after, over = false;
  const finger = doc.createElement('div'), ring = doc.createElement('i'), hand = doc.createElement('span');
  finger.className = wait > 0 ? 'tap-finger waits' : 'tap-finger';
  finger.setAttribute('aria-hidden', 'true');
  hand.textContent = '👆';
  finger.append(ring, hand);
  doc.body.append(finger);
  world.effects.add({ update(dt) {
    if (over) return false;
    if (wait > 0 && (wait -= dt) <= 0) finger.classList.remove('waits');
    point.copy(at).project(world.camera);
    const hidden = !(point.z < 1 && Math.abs(point.x) < EDGE && Math.abs(point.y) < EDGE);
    if (finger.hidden !== hidden) finger.hidden = hidden;
    const left = `${(50 + 50 * point.x).toFixed(2)}%`, top = `${(50 - 50 * point.y).toFixed(2)}%`;
    if (!hidden && (finger.style.left !== left || finger.style.top !== top)) {
      Object.assign(finger.style, { left, top });
      finger.classList.toggle('from-left', point.x > NEAR_EDGE);
    }
    return true;
  } });
  return () => {
    over = true;
    finger.remove();
  };
}

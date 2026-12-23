// The dolly zoom (Hitchcock's, from Vertigo): the camera rolls toward the one it watches as its lens opens, or away as it closes, at
// the pace that keeps them as big in the frame, so that only the world behind them changes: it falls away from them, or looms up.
//
//   const shot = dollyZoom({ subject: 'egill.head', way: [.7, .6, -.4], distance: 8.5, from: 30, to: 70, now: () => s.time });
//   s.camera.cut(shot);          // the first frame, held
//   yield s.wait(1); shot.start();   // and it rolls
//
// A live shot spec for the director's cut: it holds the shot and reads the position and the lens every frame.
import * as THREE from 'three';

const half = degrees => Math.tan(THREE.MathUtils.degToRad(degrees) / 2);
const smooth = t => t * t * (3 - 2 * t);

/** How far off a `lens` shows a thing as big as `from` shows it from `distance` metres. */
export const sameSize = (distance, from, lens) => distance * half(from) / half(lens);

/**
 * `subject`: a point the resolver knows ('egill.head'), or a function (out => out). `way`: from it toward the camera, in the world.
 * `distance` metres off under the `from` lens, to where the `to` lens shows it as big, in `seconds`. `screen`: where in the frame it stays.
 */
export function dollyZoom({ subject, point, way, distance, from, to, seconds = 2.2, screen = [.5, .45], now, label = 'dolly zoom' }) {
  const dir = new THREE.Vector3(...way).normalize();
  const last = sameSize(distance, from, to) / distance;
  let started = null;
  const gone = () => (started === null ? 0 : smooth(Math.min(1, Math.max(0, (now() - started) / seconds))));
  // Even steps in the share of the distance: what stands behind grows or shrinks at an even pace.
  const off = () => distance * last ** gone();
  return {
    label, aerial: true, dollyZoom: true,
    position: out => point(out).addScaledVector(dir, off()),
    frame: { subject, screen },
    get fov() { return THREE.MathUtils.radToDeg(2 * Math.atan(half(from) * distance / off())); },
    start() { started ??= now(); },
    get gone() { return gone(); },
  };
}

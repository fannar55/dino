// The dolly zoom (Hitchcock's, from Vertigo): the camera rolls toward the one it watches as its lens opens, or away as it closes, at
// the pace that keeps them as big in the frame, so that only the world behind them changes: it falls away from them, or looms up.
//
//   const shot = dollyZoom({ subject: 'egill.head', point: out => egill.headPosition(out), way: [.7, .6, -.4], distance: 8.5,
//     from: 30, to: 70, now: () => s.time, viewOf: s.camera.viewOf });
//   s.camera.cut(shot);              // the first frame, held
//   yield s.wait(1); shot.start();   // and it rolls
//
// A live shot spec for the director's cut: it holds the shot and reads the position and the lens every frame.
import * as THREE from 'three';

const half = degrees => Math.tan(THREE.MathUtils.degToRad(degrees) / 2);
const smooth = t => t * t * (3 - 2 * t);
/** Degrees up and down: a screen held upright opens every lens (director.viewOf), and past this the edges stretch like a fisheye's. */
export const WIDEST = 110;
/** Half the authored frame, 16:10, a metre in front of the lens. */
const authored = degrees => ({ across: 1.6 * half(degrees), up: half(degrees) });

/**
 * `subject`: a point the resolver knows ('egill.head'), and `point` the same as a function (out => out). `way`: from it toward the
 * camera, in the world. `distance` metres off under the `from` lens, to where the `to` lens shows it as big, in `seconds`. `screen`:
 * where in the frame it stays. `now`: the story's clock. `viewOf`: the director's, for what each lens shows on this screen.
 */
export function dollyZoom({ subject, point, way, distance, from, to, seconds = 2.2, screen = [.5, .45], now, viewOf = authored, label = 'dolly zoom' }) {
  const dir = new THREE.Vector3(...way).normalize();
  const x = 2 * screen[0] - 1, y = 1 - 2 * screen[1];
  // Off the middle of the frame they are farther from the lens than they are deep in the picture, and the more so the wider it is.
  const slant = ({ across, up }) => Math.hypot(1, x * across, y * up);
  const size = distance / slant(authored(from)) * half(from); // how deep times how wide: the same all the way, and so are they
  const widest = degrees => Math.min(1, half(WIDEST) / viewOf(degrees).up) * half(degrees);
  let started = null;
  const gone = () => (started === null ? 0 : smooth(Math.min(1, Math.max(0, (now() - started) / seconds))));
  // Even steps in the share of the lens: what stands behind grows or shrinks at an even pace.
  const lens = () => THREE.MathUtils.radToDeg(2 * Math.atan(widest(from) * (widest(to) / widest(from)) ** gone()));
  return {
    label, aerial: true, anyLens: true,
    position: out => { const fov = lens(); return point(out).addScaledVector(dir, size / half(fov) * slant(viewOf(fov))); },
    frame: { subject, screen },
    get fov() { return lens(); },
    start() { started ??= now(); },
    get gone() { return gone(); },
  };
}

// Floor coordinates (across, depth) in metres, as in hatid-route. Each
// cue is [start in seconds, speed in m/s, ...waypoints before the stand].
// The concert, its replay and the saved ending share the same marks.
import { FRIENDS8, floorPoint } from './hatid-route.js';

const ROUTES = {
  // Þórseðla takes the outside lane, in front of the others. Mosi clears
  // Grameðla's way before she turns behind the dancers. Egill follows Mosi.
  party: {
    thorsedla: [0, 4.5, [-8.5, -6], [10, -11], [22, 9.5]],
    mosi: [0, 2.8, [0.5, 3]],
    egill: [3, 2.1, [4.5, 0.75], [3, -9.5]],
    gramedla: [3.3, 3.95, [-6, 20]],
    kambedla: [1.35, 2.3, [3.5, 6.2]],
    uggedla: [3.5, 3.1, [-11.5, 20.5]],
    sloedla: [3.45, 2.6, [0.5, 24]],
    flugedla: [0, 4.3, [-14, 26], [-6.5, 34.5]],
  },
  // After the song the two on stage come down the right aisle in file.
  // Grameðla goes round the outside of Uggeðla on the left.
  gather: {
    thorsedla: [0.55, 1.55, [21.5, 14]],
    mosi: [0, 1.45],
    egill: [0, 1.5],
    gramedla: [0, 3.8, [-23.5, 12.4]],
    kambedla: [0, 3.4],
    uggedla: [0, 2.1, [-6.65, 13.2]],
    sloedla: [0, 4.35, [0, 28], [5, -2]],
    flugedla: [1.7, 4.05, [6.65, 5.75]],
  },
};

// Start turning as soon as each friend arrives. The moon can start rising
// once everyone is on their mark while the last long tail turns into place.
export function* walkToMarks(c, scene) {
  const { s } = c;
  const turns = [];
  const walks = FRIENDS8.map((who) => {
    const actor = c[who].raw;
    const { at, heading } = c.stands[scene][who];
    const [delay, speed, ...via] = ROUTES[scene][who];
    const path = via.map(([across, depth]) => floorPoint(across, depth));
    path.push(at);
    if (delay) actor.turnTo(path[0], { rate: 65 });
    return s.after(delay, function* walk() {
      yield actor.walkTo(path, { speed, turnRate: 75 });
      turns.push(actor.turnTo(heading, { rate: 70 }));
    });
  });
  yield s.all(...walks);
  return s.all(...turns);
}

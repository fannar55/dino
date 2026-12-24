// Positions in metres [forwards, up, right] from her body or Egill's eyes.
// All offsets and lens changes are keyed to seconds in the score.
function ease(x) {
  const k = Math.max(0, Math.min(1, x));
  return k * k * (3 - 2 * k);
}

function frame(eye, aim, x, y, z, a, b, d, degrees) {
  eye[0] = x; eye[1] = y; eye[2] = z;
  aim[0] = a; aim[1] = b; aim[2] = d;
  return degrees;
}

const half = degrees => Math.tan(degrees * Math.PI / 360);

// A shot that moves faster round her than the others may (engine/camera/flight-camera.js: FLIGHT_RULES.rush).
const RUSH = { rush: true };

/**
 * The feeling of speed (the owner, 2026-12-23): `shot`, but between flight seconds `from` and `to` the lens opens to `lens` degrees
 * (over `up` s, and back over `down` s) and the camera goes nearer her and `low` m down, so that she keeps nearly all of her size
 * while the land rushes past the edges.
 */
function rush(shot, { from, up, to, down, lens, low = 0 }) {
  return Object.assign((t, eye, aim) => {
    const calm = shot(t, eye, aim);
    const k = ease((t - from) / up) * (1 - ease((t - to + down) / down));
    const open = calm + (lens - calm) * k;
    const nearer = (half(calm) / half(open)) ** .85;
    for (let i = 0; i < 3; i++) eye[i] *= nearer;
    eye[1] -= low * k;
    return open;
  }, RUSH);
}

const calmShots = {
  gift(t, eye, aim) {
    const k = ease((t - 150) / 3.8);
    return frame(eye, aim, .56 - k*.63, .25 - k*.09, -1.96 + k*.18, .24, -.224, -.07, 43 + k*2);
  },
  leap(t, eye, aim) {
    const k = ease((t - 8) / 6.7);
    return frame(eye, aim, .6 - 4.7*k, 1.05 + k, 7 - 2.45*k, .6 + 2.8*k, .65, 0, 46 + k*6);
  },
  tunnel(t, eye, aim) {
    const k = ease((t - 15) / 3.7), rim = ease((t - 18.35) / 3.42);
    return frame(eye, aim, -6.3 + .74*k - .5*rim, 3.35 - 1.6*k - .45*rim,
      -.63 - .95*k + 2.6*rim, 10, -1.3 + 1.7*k + .42*rim, -.25, 51 + 9*k - 3*rim);
  },
  wing(t, eye, aim) {
    const k = ease((t - 20.9) / 3.85);
    return frame(eye, aim, -2.55 - k, 1.57 + .39*k, 4.36 + .73*k, 8, -.92, -1.7, 60 - 2*k);
  },
  river(t, eye, aim) {
    const k = ease((t-28.3)/3.3), pull=ease((t-31.7)/3.19);
    return frame(eye, aim, -6.94 - k*.94 + pull*.74, 3.74+.84*k-1.09*pull, -.92+1.85*k,
      7.8, -3.4-.74*k+2.6*pull, -.72, 53+3.1*k-4*pull);
  },
  narrows(t, eye, aim) {
    const k = ease((t - 80) / 3);
    return frame(eye, aim, -5.4 + k*.63, 2.1 - .24*k, -2.58 + .45*k, 14, -1.35, 1.75, 55 + 5*k);
  },
  eyes(t, eye, aim) {
    return frame(eye, aim, .03, .29, -1.36, 13, -1.72, -1.75, 60);
  },
  low(t, eye, aim) {
    return frame(eye, aim, -5.95, .15 + .18*Math.cos(t), 1, 7, 1.35, 0, 58);
  },
  crest(t, eye, aim) {
    const k = ease((t - 116) / 6.7), lift = ease((t - 116.24) / 3.6);
    return frame(eye, aim, -6.14 - k*.39, 2.77 + 1.38*k, -1.34 + 1.09*k,
      12, -2.62 - 1.93*lift, 1.22 + .46*k, 47 + 9*lift);
  },
};

export const flightShots = {
  ...calmShots,
  tunnel: rush(calmShots.tunnel, { from: 15.3, up: .9, to: 20.7, down: 1.5, lens: 80, low: .5 }),
  river: rush(calmShots.river, { from: 29.2, up: 1.3, to: 34.9, down: 1.4, lens: 82, low: 1.9 }),
  narrows: rush(calmShots.narrows, { from: 80.5, up: .8, to: 84, down: .9, lens: 82, low: .5 }),
  low: rush(calmShots.low, { from: 88.8, up: .5, to: 91.5, down: .6, lens: 82 }),
  // round the two of them after the falls, from their faces to what they see; a taller frame than the others' on a tablet held upright,
  // where both of them have to fit
  wonder: Object.assign((t, eye, aim) => {
    const k = ease((t - 120) / 5);
    return frame(eye, aim, 2.3 - 5.3*k, 1 + .8*k, 5.3 + .1*k, .4 + 4*k, .55 - .1*k, -.5*k, 46 + 5*k);
  }, RUSH, { tall: 2.2 }),
};

/**
 * Over the edge of the falls: as time slows (the chapter's SLOW) she hangs there and the camera draws back out over the gorge and up
 * while its lens opens, till the falls, the river and the whole land to the mountains are in the frame and she is tiny in it.
 */
export function overTheFalls({ at, scale, seconds }) {
  const slowed = seconds * scale; // seconds of the flight's own time
  const room = t => (t < at + slowed ? (t - at) / scale : seconds + t - at - slowed); // seconds of the room's time since `at`
  return Object.assign((t, eye, aim) => calmShots.crest(t, eye, aim), {
    leave: { gone: t => ease((room(t) - .1) / 1.95), to: [-1317, 57, 141], aim: [-1400, 53, 127], lens: 63 },
    tall: 2, // on a tablet held upright: the whole width of the falls, and she is not lost over them
  });
}

// Crossings of the canopy, the shadow under the wing and the cliff pillars.
// The existing calls, wing beats and river beds continue on their own tracks.
const passes = [
  [15.55, -1], [16.93, .74], [18.38, -.91], [20.51, 1], [22.18, -.56, 'wingSkim'],
  [24.12, .8], [31.3, .64, 'wingSkim'], [58.95, -.63, 'jumpLog'],
  [80.52, -.86], [82.39, .87], [85.38, -.62, 'gorgeStones'], [89.1, .71, 'gorgeStones'],
  [90.27, -.82], [91.43, .34, 'littleFlier', {unsure:true}], [94.83, .23, 'littleFlier'],
  [101.18, .64], [101.96, .53, 'gorgeStones'], [110.92, -.51, 'littleFlier'],
  [112.38, -.33, 'sprayRise'], [116.31, .12, 'crestLight'],
  [135.79, -.26, 'meadowBreeze'], [151.79, -.21, 'littleLight'],
];
export function* passSounds(s, c) {
  for (const [t, pan, effect, options] of passes) {
    const left = t - (s.time - c.flight.started);
    if (left > 0) yield s.wait(left);
    if (c.flight.ended !== null) return;
    if (effect) s.sfx(effect, { pan, ...options });
    else if (!c.speaking) c.sounds.whoosh(pan);
  }
}

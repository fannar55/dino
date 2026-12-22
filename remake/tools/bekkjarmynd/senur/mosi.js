// Part 4 of the script, Mosi (lines 32-42): three horns come round the corner, he wants to sit in front of everybody, seven children are too
// few and eight too many, half a child, a head longer than a father is tall, horns as high as Egill's chin, how horns grow, his
// photograph, and Egill who has no record. Shots as in hluti1.js.
import * as T from 'three';
import { V, E, bend, chance, clamp, cross, drift, gait, hump, keys, lens, mix, ramp, way } from './leikur.js';
import { topAt } from '../gamli.js';
import { EGILL, company } from './hluti1.js';
import { flyer } from './flugedla.js';
import { LONG_LENS, crew, evening } from './vinir.js';
import { ferns, youngMosi } from './ungar.js';

const { sin, cos, PI, max } = Math, rad = d => d * PI / 180;

/** What the later parts need of him too: the tips and roots of his three horns, and him lying down with his chin on the ground. */
export function horned(my) {
  const right = [[4.69, 3.95, -0.06], [4.0, 3.24, 0.02]], left = [[4.13, 4.12, -1.03], [3.57, 3.35, -0.75]], pins = [right, left].map(ends => ends.map(at => my.pin('mosi', 'Head', at).learn())), nose = my.pin('mosi', 'Head', [4.57, 3.0, -0.86]).learn(), brow = my.pin('mosi', 'Head', [3.86, 3.13, -0.36]).learn();
  /** The two over his eyes, right and left: where each ends and where it grows out of his brow. The tip of the small one on his nose. The flat place between the big ones. */
  return { tips: () => pins.map(([tip]) => tip.now()), feet: () => pins.map(([, foot]) => foot.now()), nose: () => nose.now(), brow: () => brow.now() };
}
/** How far he comes down when he lies down: the legs fold away under him. */
export const LIES = 1.08;

export function mosi(film, say, us = company(film, say)) {
  const { stage, friends, pupils, props, light, project } = film;
  const { kid, go, lie, both, away, faceOf, H, ALL, ROW, setBench } = us, { camera } = stage;
  const she = flyer(film), my = crew(film, us), horns = horned(my), w = say.word;
  const him = o => friends.pose('mosi', { clip: 'idle', ...o });
  const point = (name, key) => friends.point(name, key).clone(), at3 = v => v.toArray();
  /** The bird, on the small horn on his nose. */
  const onHorn = (t, o = {}) => my.bird.on(t, horns.nose(), { yaw: 70, size: 2.2, ...o });

  // ---- 32: three horns come round the corner -------------------------------------------------------------------------------------------------------
  function hornin(t, s, long) {
    const k = s / long, one = w('hornin', 0) - 1.0, two = w('hornin', 1), three = w('hornin', 3), asks = w('hornin', 6);
    lens(film, t, { from: [mix(-19.7, -19.3, k), 1.5, mix(-8.55, -8.66, k)], to: [-10.25, mix(1.9, 1.96, k), mix(-10.78, -10.86, k)], fov: mix(19, 17.2, k), shake: 0.7 });
    light(-9, 1.8, -11.2, 5.6);
    // his head is bowed, so that only the horns come past the wall: the left one, then the right one too, then the small one on his nose
    const z = keys(t, [[one - 0.95, -18.2], [one + 0.2, -16.6, E.out], [two - 0.3, -16.6], [two + 0.2, -16.65, E.io], [three - 0.3, -16.65], [three + 0.2, -16.26, E.io]]);
    him({ x: -8.85, z, yaw: 90, time: 0.3 * sin(t * 0.8), look: keys(t, [[two - 0.3, -42], [two + 0.2, -45, E.io], [three - 0.3, -45], [three + 0.2, -35, E.io]]) + 1.2 * drift(t, 4), turn: keys(t, [[two - 0.3, 36], [two + 0.2, -10, E.io], [three - 0.3, -10], [three + 0.2, -14, E.io]]) + 1.2 * drift(t, 5) });
    const [r, l] = horns.tips(), tips = [l, r, horns.nose()], out = [one + 0.15, two + 0.12, three + 0.12], sees = at3(l);
    const lands = three + 1.1; if (t > lands - 0.9) { const c = ramp(t, lands - 0.9, lands, E.out); my.bird.on(t, tips[2].clone().add(V(-0.6 * (1 - c), 1.7 * (1 - c) ** 2, 3.4 * (1 - c))), { yaw: 215, size: 2.6 }); }
    for (const [n, [i, px, pz, yaw]] of [[2, -10.0, -10.75, 280], [6, -9.9, -10.1, 272], [EGILL, -10.95, -9.45, 292], [11, -10.3, -8.85, 283]].entries()) {
      const ask = n === 1 || n === 2 ? hump(t, asks + 0.06 * n, asks + 0.5, 221.6, 222) : 0, jumps = my.cheer(i, t, out[n % 3], out[n % 3] + 0.4, { high: 0.12 }), points = n === 0 || n === 3 ? hump(t, out[0] + 0.1 * n, out[0] + 0.35 + 0.1 * n, asks - 0.4, asks) : 0;
      kid(i, t, { x: px, z: pz, yaw: mix(yaw, 200, 0.85 * ask), at: [[sees, 1 - ask], [at3(camera.position), ask]], y: jumps.y, hands: ask ? both({ open: 0.85 * ask, pump: 0.45 * ask }) : jumps.hands ?? null, touch: points ? { right: { world: at3(l), k: 0.9 * points } } : null });
    }
    friends.face(0.3 * hump(t, out[2], out[2] + 0.2, asks, asks + 0.3), 0.8, 0.8);
    return { sharp: 10.2, aperture: 0.007, track: { meters: away([-9.4, 2, -11.6]), numbers: tips.flatMap((p, n) => { if (t < out[n]) return []; const [a, b] = project(at3(p)); return [[n + 1, a + 0.026, b - 0.052]]; }) } };
  }

  // ---- 33 and 34: he sits down in front of everybody ----------------------------------------------------------------------------------------
  function fremst(t, s, long) {
    const sits = 223.2, down = 223.62, cam = [0.55, 1.42, 9.1], thud = Math.exp(-max(0, t - down) * 5) * (t > down ? 1 : 0), looks = keys(t, [[222.3, 0], [223.3, -2, E.io], [228.3, -2], [228.9, 44, E.io], [229.6, 44], [230.3, -38, E.io], [230.8, -38], [231.3, -6, E.io]]);
    lens(film, t, { from: cam, to: [0.32, mix(1.22, 1.5, ramp(t, 222.4, 223.8)) + 0.05 * thud * sin(t * 40), 0], fov: 34, shake: 1 + 2 * hump(t, 221.4, 222, 223, 224) });
    light(0.5, 1, 2.6, 13);
    const eye = [cam[0], cam[1] + 0.05, cam[2]], y = -LIES * ramp(t, sits, down, E.in) + 0.06 * thud * sin((t - down) * 14);
    setBench();
    my.stroll('mosi', t, [[218.2, 9.8, -3.0], [222.9, 1.32, 2.85]], { faces: 114, y, turn: looks, look: keys(t, [[222.6, 0], [223.5, 5, E.io]]) + 2 * drift(t, 4), tilt: 5 * hump(t, 224.3, 224.7, 225.6, 226.2) - 6 * hump(t, 227.6, 228, 228.4, 228.8), jaw: say.mouth('mosi', t), blink: [223.75, 226.1, 227.9, 230.6].reduce((sum, b) => sum + hump(t, b, b + 0.07, b + 0.13, b + 0.25), 0) });
    onHorn(t, { yaw: 100, size: 1.6 });
    friends.pose('kambedla', { x: 0.9, z: -1.5, yaw: 168, clip: 'idle', time: t, turn: -20, look: 4 + 5 * hump(t, 224.5, 225, 230, 231) });
    she.stand(0, { x: -3.9, z: -1.7, yaw: 66, idle: t, look: 3 + 6 * hump(t, 224.5, 225, 230, 231), turn: 16 });
    const his = [2.2, 2.2, 5.6];
    // one runs round him and looks in at the edge of the picture
    const RUN = 224.05, comes = 225.3, peeks = ramp(t, comes, comes + 0.5, E.out);
    if (t > RUN) {
      const spot = ROW.get(0), hop = [226.6, 227.4, 228.2, 229.0].reduce((sum, at) => sum + us.leap(t, at, { high: 0.1, long: 0.36 }), 0);
      if (t < comes) go(0, t, [[RUN - 0.02, spot.x, spot.z], [comes - 0.05, -2.2, 5.15]], { faces: 60, begin: 90, at: eye }); else kid(0, t, { x: -2.2 + 0.76 * peeks, y: hop, z: 5.15, yaw: mix(60, 84, peeks), tilt: 13 * peeks, at: eye, hands: { right: { up: 0.9 * hump(t, 227.2, 227.5, 229.4, 229.8), open: 1 } } });
    }
    for (const i of ALL) {
      if (t > RUN && i === 0) continue;
      const spot = ROW.get(i), notice = ramp(t, 221.55 + 0.25 * chance(i), 221.85 + 0.25 * chance(i)), peep = hump(t, 224.4 + 0.5 * chance(i + 2), 224.8 + 0.5 * chance(i + 2), 230.8, 231.2), aside = spot.x < 0 ? -0.16 : 0;
      const hop = [0, 0.75, 1.5, 2.25, 3.0, 3.75, 4.5, 5.25].reduce((sum, d) => sum + us.leap(t, 225.0 + d + 0.5 * chance(i + 5), { high: 0.3 }), 0);
      if (t > 222.3 && spot.x > 0.5) continue; // behind him
      kid(i, t, { ...spot, x: spot.x + aside * peep, y: spot.y + hop, tilt: spot.x < 0 ? 9 * peep : 0, at: [[eye, 1 - 0.8 * notice + 0.5 * peep], [his, 0.8 * notice * (1 - 0.7 * peep)]], hands: i % 3 === 0 ? both({ up: 0.9 * peep }) : i % 3 === 1 ? { left: { up: 0.92 * peep, open: peep } } : null });
    }
    friends.face(0.4 * hump(t, 224.5, 225, 230, 231), 0.8, 0.6);
    return { sharp: mix(6.6, 3.3, ramp(t, 222.6, 223.4)), aperture: 0.014, track: { meters: away([0.4, 1.4, mix(2.35, 6, ramp(t, 222.6, 223.4))]), focus: project(at3(point('mosi', 'leftEye'))) } };
  }

  // ---- everybody who has come ----------------------------------------------------------------------------------------------------------------------------------
  function gongutur(t, s, long) {
    const k = s / long;
    lens(film, t, { from: [mix(0.4, 1.4, k), 2.5, mix(17.2, 16.6, k)], to: [mix(0.6, 1.5, k), 1.75, 0], fov: 35, shake: 0.9 });
    light(0, 1.6, 0, 11);
    my.stroll('mosi', t, [[229.0, -0.6, 2.0], [234.6, 5.2, 0.6]], { faces: 0, look: -4 + 3 * drift(t, 4), turn: 26 + 8 * drift(t, 6), blink: hump(t, 232.4, 232.47, 232.53, 232.65) });
    onHorn(t, { yaw: 60 });
    friends.pose('kambedla', { x: -1.2, z: -2.4, yaw: 8, clip: 'idle', time: t, turn: 26, look: -4 });
    she.stand(0.3 * hump(t, 232, 232.5, 233.6, 234.2), { x: -7.0, z: -1.5, yaw: 40, idle: t, turn: 10, look: -4 });
    const eye = at3(camera.position), his = at3(point('mosi', 'head'));
    for (const [n, i] of [EGILL, 0, 3, 7, 12].entries()) go(i, t, [[230.6 + 0.12 * n, -4.6 - 0.75 * n, 4.6 + 0.35 * (n % 2)], [234.4 + 0.1 * n, 2.0 - 0.8 * n, 3.3 + 0.4 * (n % 2)]], { faces: 0, at: his });
    for (const [n, i] of [1, 2, 4, 5, 6, 8, 9].entries()) kid(i, t, { x: -5.6 + 0.62 * n, z: 0.9 + 0.35 * (n % 2), yaw: 70, at: [[his, 0.8], [eye, 0.2]], ...my.cheer(i, t, 231.6 + 0.1 * n, 233.4) });
    friends.face(0.2, 0.4, 1);
    return { sharp: 16, aperture: 0.004, track: { meters: away([0, 1.5, 0]) } };
  }

  // ---- 35: seven are too few, eight too many ----------------------------------------------------------------------------------------------------------
  const ROOM = { ...LONG_LENS.behind, x: -0.28, scale: 1.042 }, X0 = -4.5, NOSE = 4.5, KIDS = LONG_LENS.KIDS, EIGHT = [5, 9, EGILL, 1, 14, 3, 7, 12], DOWN = [234.0, 234.24, 234.48, 234.72, 234.96, 235.2, 235.44, 239.7], RISE = 243.75;
  const POPS = [...Array.from({ length: 7 }, (_, n) => w('sjoAtta', 0) - (6 - n) * 0.17), w('sjoAtta', 7) + 0.05];
  const SIDES = [[2, -5.3, 1.0, 22], [10, -5.75, 0.1, 12], [16, -5.1, -0.7, 25], [0, 5.35, 1.1, 168], [6, 5.8, 0.35, 165]];
  /** Two lines on the ground, under the tip of his tail and under his nose. */
  const marks = () => { for (const x of [X0, NOSE]) film.chalk.line(x, 1.25, x, 2.75, 0.07); };
  /** The seven who stay down, and what they do. */
  const seven = (t, more = {}) => my.row(t, { who: EIGHT.slice(0, 7), x0: X0, z: KIDS, downs: DOWN, from: n => [X0 + (n + 1) * H + 0.9, 3.7 + 0.2 * (n % 2), 200], lead: 0.95, at: [0, 1.5, 1.5], more: (i, n) => ({ look: -4 + 6 * drift(t + n, n), ...more }) });
  function sjoAtta(t) {
    const short = w('sjoAtta', 6), long8 = w('sjoAtta', 13), k = ramp(t, 236, 243);
    lens(film, t, { ...LONG_LENS, to: [0, 1.95, 0.8], fov: mix(10.9, 10.4, k), shake: 0.5 }); light(0.3, 1.4, 0, 9.5); marks(); props.goal.visible = false;
    him({ ...ROOM, time: 0.6 + 0.5 * sin(t * 0.7), look: -8 - 8 * hump(t, 235, 235.8, 238.4, 239) - 12 * hump(t, 240.4, 241, 243.8, 244.4) + 2 * drift(t, 3), turn: 26 + 10 * hump(t, 238.6, 239.1, 240, 240.5) + 6 * sin((t - long8) * 7) * hump(t, long8, long8 + 0.15, long8 + 0.9, long8 + 1.2), tilt: 6 * hump(t, short, short + 0.35, short + 0.9, short + 1.3), blink: [236.1, 239.4, 242.0].reduce((sum, b) => sum + hump(t, b, b + 0.07, b + 0.13, b + 0.25), 0) });
    onHorn(t);
    seven(t);
    // the eighth
    const x8 = X0 + 7 * H, comes = DOWN[7], up = ramp(t, RISE, RISE + 0.9, E.line);
    if (t < comes) go(EIGHT[7], t, [[comes - 1.5, 6.6, 3.1], [comes - 0.12, x8 + H, KIDS]], { faces: 0, begin: 190, at: [x8, 0.2, KIDS] });
    else lie(EIGHT[7], t, ramp(t, comes, comes + 0.95, E.line) * (1 - up), { x: x8, z: KIDS, look: -4 + 14 * hump(t, long8, long8 + 0.4, 243.6, 243.9) });
    for (const [i, x, z, yaw] of SIDES) kid(i, t, { x, z, yaw, at: [t < 239 ? 3.6 : 4.8, 0.3, KIDS], look: 4 * sin(t * 6) * hump(t, short, short + 0.2, short + 0.6, short + 0.9) });
    friends.face(0, 0.3, 0.8);
    const shown = POPS.flatMap((at, n) => (t >= at && !(n === 7 && t > RISE) ? [my.under(n, X0, KIDS, 0.046)] : []));
    const gap = hump(t, short - 0.35, short, comes + 0.2, comes + 0.5), over = hump(t, long8 - 0.4, long8, RISE, RISE + 0.4), y0 = KIDS + 0.02;
    return { sharp: 38.4, track: { meters: away([0, 1.4, 0.8]), numbers: shown, ends: [project([X0, 0, KIDS]), project([NOSE, 0, KIDS])], gaps: [...(gap ? [[...project([X0 + 7 * H, 0.32, y0]), ...project([NOSE, 0.32, y0]), gap, 'stutt']] : []), ...(over ? [[...project([NOSE, 0.42, y0]), ...project([X0 + 8 * H, 0.42, y0]), over, 'langt']] : [])] } };
  }

  // ---- 36: half a child -------------------------------------------------------------------------------------------------------------------------------------------------
  const HALF = X0 + 7 * H + 0.3, FITS = 248.95, LEAVES = 250.75;
  function halfur(t, s, long) {
    const k = s / long, half = w('halfur', 2), no = w('halfur', 3), out = ramp(t, LEAVES, 253.6);
    const near = ramp(t, 251.2, 253.4, E.io);
    lens(film, t, { from: [mix(4.7, 4.35, k), mix(mix(0.95, 0.8, k), 0.5, near), mix(7.1, 6.8, k)], to: mix([mix(3.75, 3.95, k), mix(0.92, 0.86, k), 2.0], [4.38, 0.44, 4.0], near), fov: 33, shake: 0.8 });
    light(4, 0.9, 2.2, 5.2); props.goal.visible = false; marks();
    const base = way(t, [[245.7, 6.9, 2.95], [246.9, 6.0, 2.5], [FITS, HALF, KIDS], [LEAVES, HALF, KIDS], [LEAVES + 0.5, HALF + 0.12, KIDS + 0.3], [254.6, 4.4, 5.9]], { begin: 180, soft: 0.22 }), baby = [base.x, 0.25, base.z];
    const head = { look: -22 - 6 * hump(t, 248.3, 248.8, 250.4, 251), turn: 24 + 10 * out }, root = him({ x: -0.12, z: -0.6, yaw: 0, time: 0.6 + 0.5 * sin(t * 0.7), look: head.look, turn: head.turn + 3 * drift(t, 4), tilt: 7 * hump(t, 249.3, 249.7, 250.6, 251.1), jaw: 0.3 * hump(t, half, half + 0.15, half + 0.7, half + 1), blink: [246.6, 249.0, 252.3].reduce((sum, b) => sum + hump(t, b, b + 0.07, b + 0.13, b + 0.25), 0) });
    bend(root, 'Neck', 0, 0, -16);
    onHorn(t);
    seven(t, { look: 6 });
    // the eighth gets up and makes room
    const x8 = X0 + 7 * H, up = ramp(t, RISE, RISE + 0.9, E.line);
    if (up < 1) lie(EIGHT[7], t, 1 - up, { x: x8, z: KIDS }); else go(EIGHT[7], t, [[RISE + 1.0, x8 + H, KIDS], [RISE + 2.0, 6.15, 1.5]], { faces: 160, begin: 0, at: [[baby, ramp(t, 246, 246.4)], [[4.2, 0.3, KIDS], 1 - ramp(t, 246, 246.4)]] });
    for (const [n, [i, x, z, yaw]] of [[0, 5.35, 1.1, 150], [6, 2.5, 1.25, 60], [16, 1.75, 1.4, 50]].entries()) kid(i, t, { x, z, yaw, at: baby, ...my.cheer(i, t, half - 0.35 + 0.08 * n, half + 0.6, { high: 0.12 }) });
    const still = clamp(base.speed / 0.4);
    props.sister.place(base.x, 0, base.z, { yaw: base.yaw });
    props.sister.crawl(base.far, still, { turn: 46 * hump(t, FITS + 0.15, FITS + 0.5, LEAVES - 0.3, LEAVES) * (1 - out), look: 10 * hump(t, FITS + 0.1, FITS + 0.5, LEAVES - 0.2, LEAVES + 0.2) + 8 * ramp(t, 251.6, 252.4), tilt: 5 * sin(t * 5) * hump(t, half, half + 0.2, LEAVES - 0.2, LEAVES) });
    const fits = hump(t, half - 0.05, half + 0.05, no - 0.05, no + 0.1), [a, b] = project([HALF, 0, KIDS]);
    return { sharp: mix(5.0, max(1.6, camera.position.z - base.z), out), aperture: 0.012, track: { meters: away([4, 0.6, 2.3]), numbers: [5, 6].map(n => my.under(n, X0, KIDS, 0.09)).concat(fits ? [['½', a, b + 0.09]] : []), ends: [null, project([NOSE, 0, KIDS + 0.3])] } };
  }

  // ---- 37: his head and a father ---------------------------------------------------------------------------------------------------------------------------------
  /** Lying down with his face to us. */
  const LAID = { x: -2.35, z: -1.7, yaw: 74, y: -LIES };
  /** Walking with something held up: `go` of the class swings its arms, these keep theirs. */
  const bears = (i, t, points, { faces, ...how }) => { const p = way(t, points, { faces, begin: faces }), g = gait(p.far, p.speed, { pace: p.pace }), at = { x: p.x, z: p.z, yaw: p.yaw, ...how }; return cross(E.io(clamp(p.speed / 1.2)), () => kid(i, t, at), () => kid(i, t, { ...at, clip: 'walk', time: g.time, y: g.y, sway: 0 })); };
  const laid = (t, o = {}) => him({ ...LAID, time: 0.6 + 0.35 * sin(t * 0.8), ...o });
  function pabbi(t, s, long) {
    const k = s / long, set = 256.3, stands = 256.95, his = w('hausinn', 0), dads = w('hausinn', 6), up = ramp(t, set, stands, E.io), bows = ramp(t, 254.2, 255.0, E.io);
    lens(film, t, { from: [mix(-0.25, -0.4, k), 1.6, mix(11.6, 10.9, k)], to: [mix(-0.35, -0.6, k), mix(1.5, 1.52, k), 2], fov: 23, shake: 0.7 });
    light(-0.4, 1.4, 1.2, 5.4);
    laid(t, { look: mix(4, -33, bows) + 0.8 * drift(t, 3), turn: 26, tilt: -13 * bows, blink: [255.2, 257.4, 259.2].reduce((sum, b) => sum + hump(t, b, b + 0.07, b + 0.13, b + 0.25), 0) });
    onHorn(t, { yaw: 80 });
    // stiff as a board on four pairs of hands, and then on his feet beside the beak
    const z = 2.05, FROM = 5.6, TO = 0.72, walk = way(t, [[251.6, FROM, z], [256.1, TO, z]], { faces: 180 }), x = walk.x, high = 1.42 + 0.025 * sin(t * 11) * clamp(walk.speed), sees = ramp(t, stands + 0.1, stands + 0.5, E.io), lens3 = hump(t, dads + 0.2, dads + 0.6, 261, 262);
    props.dad.place(x, mix(high, 0, up), z, { yaw: mix(180, 128, sees), pitch: 90 * (1 - up) }); props.dad.arms(-20 * (1 - up), -20 * (1 - up)); props.dad.head(sees * mix(42, -30, lens3), sees * mix(26, 2, lens3), 0); props.dad.settle();
    for (const [n, [i, along, side]] of [[4, 0.35, 0.34], [8, 0.4, -0.36], [1, 1.35, 0.34], [13, 1.4, -0.36]].entries()) {
      const lets = n < 2 ? ramp(t, set, set + 0.65) : ramp(t, stands - 0.15, stands + 0.45), [ex, ez] = [[1.45, 2.5], [1.3, 1.35], [1.95, 2.3], [1.85, 1.5]][n], how = { faces: 180, sway: 0.3, at: [x - 0.9, 2.9, 1.7], hands: both({ up: 0.94 * (1 - lets) }) };
      bears(i, t, t < set + 0.05 ? [[251.6, FROM + along, z + side], [256.1, TO + along, z + side]] : [[set + 0.1, TO + along, z + side], [stands + 0.35, ex, ez]], how);
    }
    const boy = my.cheer(EGILL, t, w('hausinn', 4), 259.6, { high: 0.12 }); kid(EGILL, t, { x: 2.35, z: 2.75, yaw: 168, at: [-1, 2.7, 1.8], ...boy });
    friends.face(0.3, 0.7, 0.9);
    const show = [hump(t, his + 0.1, his + 0.5, 259.7, 260), hump(t, dads - 0.1, dads + 0.3, 259.7, 260)], left = -2.95, side = 1.12;
    return { sharp: 8.9, aperture: 0.005, track: { meters: away([-0.5, 1.4, 1.5]), bars: [...(show[0] ? [[...project([left, 0, 2.1]), ...project([left, 2.96, 2.1]), show[0], 0]] : []), ...(show[1] ? [[...project([side, 0, 2.1]), ...project([side, 1.85, 2.1]), show[1], 0]] : [])], levels: show[1] ? [[...project([side, 1.85, 2.1]), ...project([left, 1.85, 2.1]), show[1]]] : [] } };
  }

  // ---- 38: his horns and Egill's chin ---------------------------------------------------------------------------------------------------------------------------
  function hornid(t, s, long) {
    const k = s / long, chin = w('hokuna', 8), tells = w('hokuna', 1), eye = at3(camera.position);
    lens(film, t, { from: [mix(-1.6, -1.3, k), mix(3.0, 2.95, k), mix(9.6, 8.9, k)], to: [-1.72, 3.03, 0.4], fov: 20.5, shake: 0.7 });
    light(-1.7, 2.8, 1, 3.4);
    laid(t, { look: 28, turn: 24, tilt: 4, blink: [260.9, 262.9].reduce((sum, b) => sum + hump(t, b, b + 0.07, b + 0.13, b + 0.25), 0) });
    onHorn(t, { yaw: 80 });
    const tips = horns.tips(), here = horns.brow(), level = (tips[0].y + tips[1].y) / 2, down = hump(t, tells, tells + 0.3, chin - 0.5, chin - 0.1);
    const root = kid(EGILL, t, { x: here.x, y: level - 0.885, z: here.z, yaw: 80, sway: 0.25, at: [[eye, 1 - down], [at3(tips[1]), down]], touch: { left: { world: [mix(tips[1].x, here.x, 0.06), tips[1].y - 0.12, tips[1].z], k: ramp(t, 260.2, 260.8) }, right: { world: [mix(tips[0].x, here.x, 0.06), tips[0].y - 0.12, tips[0].z], k: ramp(t, 260.5, 261.1) } } });
    friends.face(0.15, 0.6, 1);
    const show = hump(t, chin - 0.45, chin, 264.3, 264.7);
    return { sharp: 7.4, aperture: 0.012, stands: root, track: { meters: away([-1.7, 3, 1.4]), levels: show ? [[...project(at3(tips[1])), ...project(at3(tips[0])), show]] : [], focus: faceOf(EGILL) } };
  }

  // ---- 39: once they were only stubs --------------------------------------------------------------------------------------------------------------------------------
  /** He grows from a baby in three bounds, and his horns with him: longer, bent back, and last of all forward. */
  function stubbar(t) {
    evening(film, { fill: 0.95, sun: 1.3 });
    ferns(film, [[0.62, 1.3, 0.5, 1], [-1.15, 1.25, 0.62, 2.4], [1.6, 0.95, 0.42, 4], [-3.0, 0.8, 0.6, 0.4], [1.35, -1.55, 0.55, 5.2], [-0.75, -2.1, 0.62, 3], [2.0, -0.45, 0.36, 2], [-0.35, 1.75, 0.4, 5], [0.2, -1.75, 0.45, 0.2], [-1.9, 1.7, 0.5, 3.6]], topAt);
    const young = youngMosi(film), stubs = w('stubbar', 7), grows = w('stubbar', 9), bends = w('stubbar', 12), ahead = w('stubbar', 16), GROW = [[grows - 0.12, grows + 0.5], [bends - 0.1, bends + 0.5], [ahead - 0.42, ahead + 0.22]];
    const size = keys(t, [[GROW[0][0], 0.26], [GROW[0][1], 0.44, E.back], [GROW[1][0], 0.44], [GROW[1][1], 0.62, E.back], [GROW[2][0], 0.62], [GROW[2][1], 1, E.back]]), slow = keys(t, [[GROW[0][0] - 0.25, 0.3], [GROW[0][1] + 0.1, 0.46, E.io], [GROW[1][0] - 0.1, 0.46], [GROW[1][1] + 0.1, 0.64, E.io], [GROW[2][0] - 0.1, 0.64], [GROW[2][1] + 0.25, 1, E.io]]);
    young.horns({ long: keys(t, [[GROW[0][0], 0.2], [GROW[0][1], 0.62, E.io], [GROW[1][0], 0.62], [GROW[1][1], 0.86, E.io], [GROW[2][0], 0.86], [GROW[2][1], 1, E.io]]), bend: keys(t, [[GROW[0][0], 6], [GROW[0][1], 26, E.io], [GROW[1][0] + 0.05, 26], [GROW[1][1] + 0.1, 92, E.back], [GROW[2][0], 92], [GROW[2][1] + 0.12, 0, E.back]]) });
    const yaw = 24, c = cos(rad(yaw)), sn = sin(rad(yaw)), root = size * 3.3, x = 1.0 - root * c, z = 0.25 - root * sn, face = V(1.0 + 0.25 * slow * c, 2.72 * slow, 0.25 + 0.25 * slow * sn), far = 9.4 * slow ** 0.93;
    lens(film, t, { from: [face.x - 0.13 * far, face.y + 0.07 * far, face.z + 0.985 * far], to: at3(face.clone().add(V(-0.35 * slow, 0.28 * slow, 0))), fov: 30, shake: 0.7 * slow + 0.15 });
    light(x + 0.9 * root * 0.5, 1.4 * slow, z, 2.4 + 5.2 * slow);
    const shows = hump(t, stubs - 0.25, stubs + 0.1, stubs + 0.8, stubs + 1.2), proud = ramp(t, ahead + 0.25, ahead + 0.6), nose = hump(t, 265.1, 265.5, 266.7, 267.1);
    young.pose({ x, z, y: topAt(x, z) - 0.01, yaw, scale: size, time: t * mix(1.7, 0.9, ramp(size, 0.3, 1)), look: 9 * nose - 9 * shows + 5 * proud + 1.5 * drift(t, 3), turn: 26 + 20 * nose + 30 * shows + 14 * proud, tilt: 9 * nose - 11 * shows, blink: [265.0, 266.95, 268.6, 270.9, 272.45].reduce((sum, b) => sum + hump(t, b, b + 0.07, b + 0.13, b + 0.25), 0) });
    my.bird.on(t, young.nose(), { yaw: 150, size: 1.5 });
    for (const [at, k] of [[GROW[0][1], 0.44], [GROW[1][1], 0.62], [GROW[2][1], 1]]) my.dust(t, at - 0.12, { x, z, far: 2.6 * k, long: 0.9, n: 14, size: 0.9 * k, alpha: 0.26, tone: '#d8bd8c' });
    return { sharp: far, aperture: 0.004 * slow + 0.001, track: { old: 1 } };
  }

  // ---- 40: his photograph -------------------------------------------------------------------------------------------------------------------------------------------------
  const CLICK = say.click.mosi, CLASS = [[EGILL, -0.75, 2.75], [5, -1.55, 2.35], [9, -2.35, 2.0], [14, 3.3, 2.75], [3, 4.05, 2.25], [7, -3.1, 1.55], [12, 4.75, 1.6]];
  function smellurM(t, s, long) {
    const k = s / long, snap = ramp(t, w('metMosi', 2) - 0.05, w('metMosi', 2) + 0.35);
    lens(film, t, { from: [mix(1.4, 1.6, k), mix(2.2, 2.4, k), mix(12.4, 13.6, k)], to: [0.55, 2.0, 0], fov: 27, shake: 0.8 * (1 - 0.7 * snap) });
    light(0.4, 1.4, 0, 8);
    const eye = at3(camera.position);
    him({ x: 0, z: 0, yaw: 58, time: 0.6 + 0.3 * sin((t - CLICK) * 0.8), look: 3 * snap, turn: 6 * (1 - snap), blink: hump(t, 277.5, 277.57, 277.63, 277.75) });
    onHorn(t, { yaw: 80 });
    friends.pose('kambedla', { x: -4.4, z: -3.2, yaw: 40, clip: 'idle', time: t, turn: 30, look: 2 });
    she.stand(0.4 * snap, { x: 5.0, z: -2.6, yaw: 104, idle: t, turn: -8 });
    CLASS.forEach(([i, x, z], n) => kid(i, t, { x, z, yaw: 90 - x * 3, at: eye, tilt: 5 * snap * (n % 2 ? 1 : -1), ...my.strike(n, ramp(t, w('metMosi', 2) + 0.05 * n - 0.05, w('metMosi', 2) + 0.05 * n + 0.28)) }));
    friends.face(0.12 * snap, 0.4, 1);
    return { sharp: 12.8, aperture: 0.004, glare: hump(t, CLICK - 0.02, CLICK + 0.02, CLICK + 0.05, CLICK + 0.4), track: { meters: away([0, 1.4, 0]), focus: project(at3(point('mosi', 'rightEye'))), lock: snap } };
  }

  // ---- 41 and 42: and Egill? ---------------------------------------------------------------------------------------------------------------------------------------
  function enEg(t, s, long) {
    const k = s / long, down = hump(t, 292.0, 292.5, 293.5, 294.0), nods = hump(t, 296.7, 296.9, 296.95, 297.15);
    lens(film, t, { from: [mix(0.5, 0.35, k), mix(0.95, 1.0, k), mix(8.0, 7.3, k)], to: [0.15, mix(1.5, 1.42, k), 0], fov: mix(39, 37, k), shake: 0.8 });
    light(0, 1.5, 0.8, 9.5);
    const eye = at3(camera.position), me = { x: 0.1, z: 4.35 }, hand = V(me.x - 0.02, 0.78, me.z + 0.27);
    him({ x: 3.5, z: -1.7, yaw: 128, time: 0.6 + 0.4 * sin(t * 0.7), look: -12, turn: -6, tilt: 5 * hump(t, 293.6, 294.2, 295.6, 296.2), blink: hump(t, 291.6, 291.67, 291.73, 291.85) }); onHorn(t, { yaw: 100 });
    friends.pose('kambedla', { x: -3.6, z: -1.9, yaw: 52, clip: 'idle', time: t, look: -10, turn: 12, blink: hump(t, 294.6, 294.67, 294.73, 294.85) });
    she.stand(0, { x: -0.5, z: -3.6, yaw: 88, idle: t, look: -14, tilt: 6 * drift(t * 0.6, 5) });
    const talk = say.mouth('egill', t), plum = V(hand.x, hand.y + 0.035, hand.z);
    kid(EGILL, t, { ...me, yaw: 88, sway: 0.35, at: [[eye, 1 - down], [at3(plum), 0.9 * down]], look: -7 * nods, tilt: 5 * hump(t, 290.2, 290.6, 292, 292.4), touch: both({ at: [0.27, 0.74, 0.045], k: 1, elbow: [-0.3, -0.5, 0.7] }) });
    const l = point('egill', 'leftHand'), r = point('egill', 'rightHand'), mid = l.clone().add(r).multiplyScalar(0.5); props.plum.place(mid.x, mid.y + 0.035, mid.z + 0.015, { yaw: 30 });
    friends.face(talk, 0.9 - 0.4 * ramp(t, 296.4, 296.8), 0.25 - 0.2 * talk + 0.6 * ramp(t, 296.4, 296.9));
    return { sharp: camera.position.z - me.z, aperture: 0.016, track: { meters: away([0.1, 1, 4.35]), focus: faceOf(EGILL) } };
  }

  return { hornin, fremst, gongutur, sjoAtta, halfur, pabbi, hornid, stubbar, smellurM, enEg };
}

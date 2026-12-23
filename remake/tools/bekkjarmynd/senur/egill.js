// Part 10 of the script, Egill's (lines 97-107) and the viewer's (109): the smallest bird in Europe, thirteen of them along Egill, he has
// no record, fifteen plums, all the big friends bend their heads down to him for his photograph, and everybody points at the one who
// watches. Shots as in hluti1.js.
import { V, E, bend, chance, clamp, cross, drift, hump, keys, lens, mix, ramp, way } from './leikur.js';
import { EGILL, company } from './hluti1.js';
import { flyer } from './flugedla.js';
import { LONG_LENS, REACH, STEP, crew } from './vinir.js';
import { blinks, tyrant } from './gramedla.js';

const { sin, cos, PI, max, min, abs, exp } = Math;

export function egill(film, say, us = company(film, say)) {
  const { stage, friends, pupils, props, light, project, wind, xrays } = film;
  const { kid, go, lie, both, away, faceOf, headOf, leap, H, ALL, ROW, setBench } = us, { camera } = stage;
  const she = flyer(film), my = crew(film, us), rex = tyrant(film, my), w = say.word, M = say.moments, at3 = v => v.toArray(), point = (name, key) => friends.point(name, key).clone();
  /** A friend whose head is over (x, z). */
  const headAt = (name, x, z, yaw, o = {}) => { const all = { clip: 'idle', time: 0, ...o, yaw }; friends.pose(name, { ...all, x: 0, z: 0 }); const h = point(name, 'head'); return friends.pose(name, { ...all, x: x - h.x, z: z - h.z }); };
  /** The top of Egill's hair, where the bird sits. */
  const crown = () => { const h = headOf(EGILL); return V(h.x, h.y + 0.215, h.z + 0.02); };

  // ---- 98: the smallest of all -------------------------------------------------------------------------------------------------------------------------------------------
  const SNAP = say.click.glokollur;
  function glokollur(t, s, long) {
    const land = 748.5, proud = w('glokollur', 3), same = w('glokollur', 10), snap = ramp(t, SNAP - 0.75, SNAP - 0.25), k = s / long;
    // it comes and sits on his hand
    const talks = say.mouth('egill', t), eyes = [0.5, 0.93, 0.06], sigh = hump(t, proud, proud + 0.35, 752.0, 752.6);
    const him = { x: 0, z: 0, yaw: 62 }, palm = { at: [0.35, 0.8 + 0.01 * sin(t * 1.3), 0.25], k: 1, elbow: [-0.1, -0.7, 0.6] };
    const root = kid(EGILL, t, { ...him, sway: 0.15, at: [[eyes, 1]], touch: { right: palm }, hands: { cup: 0.7 } }); void root;
    const hand = point('egill', 'rightHand'), perch = V(hand.x + 0.012, hand.y + 0.035, hand.z + 0.01), eye = V(perch.x, perch.y + 0.045, perch.z);
    kid(EGILL, t, { ...him, sway: 0.15, at: [[at3(eye), 1]], tilt: 5 * sigh - 4 * hump(t, same, same + 0.3, 755, 755.5), touch: { right: palm }, hands: { cup: 0.7 } });
    lens(film, t, { from: [perch.x + mix(0.16, 0.1, k), perch.y + 0.075, perch.z + mix(0.66, 0.56, k)], to: [perch.x + 0.035, perch.y + 0.062, perch.z], fov: 25, near: 0.03, shake: 0.08 });
    light(perch.x, perch.y, perch.z, 1.1);
    const f = clamp((t - land + 1.1) / 1.1), c = 1 - E.out(f), tweet = [749.6, 750.9, same + 0.62, same + 0.9].reduce((sum, at) => sum + hump(t, at, at + 0.05, at + 0.12, at + 0.24), 0), puff = hump(t, same - 0.1, same + 0.25, 755.2, 755.7);
    if (c > 0.012) props.bird.set(perch.x + 1.5 * c, perch.y + 0.9 * c * c + 0.12 * sin(PI * c), perch.z + 0.3 * c, 170, { size: 1.15, tail: 20 * sin(t * 60) * c, tilt: 12 * c });
    else props.bird.sit(t, perch.x, perch.y, perch.z, mix(60, 34, hump(t, same - 0.2, same + 0.2, 754.75, 755.0)), { size: 1.15, seed: 5, ...(tweet || puff ? { turn: 8 * sin(t * 2), look: 10 + 16 * puff + 10 * tweet, tilt: 10 * puff, tail: 8 * puff + 12 * tweet, crouch: 0 } : {}) });
    // and the largest of its kin comes to see
    const comes = ramp(t, 752.3, 753.7, E.io5); if (comes > 0) friends.pose('gramedla', { clip: 'idle', x: -9.4 + 3.15 * comes, z: -7.5, yaw: 9, look: -4 - 5 * hump(t, 754.0, 754.3, 754.6, 755.0), turn: 14, time: 0.8 + 0.3 * sin(t), blink: blinks(t, 754.6), y: -2.75 });
    friends.face(0.35 * hump(t, land - 0.6, land, land + 0.5, land + 1) + 0.3 * talks, 0.9, 0.8);
    return { sharp: camera.position.distanceTo(eye), aperture: 0.0016, glare: hump(t, SNAP - 0.02, SNAP + 0.02, SNAP + 0.05, SNAP + 0.4), track: { meters: 1, ...(t > land - 0.1 ? { focus: project(at3(eye)) } : {}), lock: snap } };
  }

  // ---- 99 and 100: Egill in goldcrests -----------------------------------------------------------------------------------------------------------------------------------------
  const TWEETS = M.tist, BIRD = 0.09, HEEL = 0.585, ALLTWEET = w('threttan', 1);
  function glokollar(t, s, long) {
    const k = s / long, near = ramp(t, 765.6, 768.2), off = 775.55;
    lens(film, t, { from: [0, mix(1.75, 1.35, near), mix(3.3, 2.75, near) - 0.012 * s], to: [0, mix(0.2, 0.1, near), 0.12], fov: mix(28, 20.5, near), near: 0.2, shake: 0.3 });
    light(0, 0.3, 0.2, 2.2);
    const giggle = hump(t, 769.0, 770.5, 772.2, 772.7) * 0.5 + hump(t, ALLTWEET, ALLTWEET + 0.3, 775.9, 776.4), eyes = clamp((t - TWEETS[0]) / (TWEETS[12] - TWEETS[0]));
    film.chalk.line(-HEEL, -0.45, -HEEL, 0.75, 0.05); film.chalk.line(HEEL, -0.45, HEEL, 0.75, 0.05);
    lie(EGILL, t, 1, { x: -HEEL, z: 0, y: 0.008 * giggle * abs(sin(t * 15)), look: 12 + 5 * giggle * sin(t * 15), turn: 26 - 10 * giggle });
    friends.face(0.5 * giggle * (0.6 + 0.4 * sin(t * 15)), 0.8, 1);
    TWEETS.forEach((at, n) => {
      const bird = props.flock.birds[n], x = HEEL - BIRD * (n + 0.5), z = 0.4, lands = 766.35 + 0.115 * n, f = clamp((t - lands + 0.9) / 0.9), c = 1 - E.out(f), own = hump(t, at - 0.03, at + 0.04, at + 0.14, at + 0.26), all = [0, 0.42, 0.84].reduce((sum, d) => sum + hump(t, ALLTWEET + d, ALLTWEET + d + 0.05, ALLTWEET + d + 0.15, ALLTWEET + d + 0.3), 0), beak = own + all, hop = leap(t, at - 0.03, { high: 0.045, long: 0.2 }) + [0, 0.42, 0.84].reduce((sum, d) => sum + leap(t, ALLTWEET + d, { high: 0.035, long: 0.22 }), 0), gone = t - off - 0.03 * ((n * 5) % 13);
      if (f <= 0) return;
      if (gone > 0) { const g = gone * gone * 3.2 + gone * 0.9; bird.set(x + (n - 6) * 0.05 * g + 0.6 * g, 1.1 * g, z + 0.25 * g * (n % 3 - 1), n % 2 ? 330 : 20, { size: 1.12, tail: 24 * sin(t * 62 + n), tilt: 18 }); return; }
      if (c > 0.012) bird.set(x + 1.7 * c, 1.15 * c * c + 0.12 * sin(PI * c), z + 0.5 * c, 175, { size: 1.12, tail: 20 * sin(t * 60 + n) * c, tilt: 12 * c });
      else bird.sit(t, x, hop, z, 178, { size: 1.12, seed: n * 3 + 1, ...(beak ? { turn: 0, look: 26 * min(1, beak), tail: 14 * min(1, beak), tilt: 9 * min(1, beak), crouch: 0 } : {}) });
    });
    // the others kneel and count: we see their feet and hands behind him
    [[5, -0.95, -0.95, 62], [12, -0.2, -1.1, 84], [9, 0.55, -1.05, 100], [7, 1.2, -0.9, 122]].forEach(([i, x, z, yaw], n) => kid(i, t, { x, z, yaw, at: [mix(HEEL, -HEEL, eyes), 0.05, 0.4], sway: 0.4, hands: both({ up: 0.7 * hump(t, ALLTWEET + 0.05 * n, ALLTWEET + 0.2 + 0.05 * n, 775.3, 775.8) }), y: leap(t, ALLTWEET + 0.06 * n, { high: 0.07, long: 0.3 }) }));
    void k;
    return { sharp: camera.position.distanceTo(V(0, 0.1, 0.3)), aperture: 0.002, track: { meters: away([0, 0.1, 0.3]), numbers: TWEETS.flatMap((at, n) => (t >= at - 0.03 && t < off ? [[n + 1, ...project([HEEL - BIRD * (n + 0.5), 0, 0.5])]] : [])), ends: [project([-HEEL, 0, 0.62]), project([HEEL, 0, 0.62])] } };
  }

  // ---- 101 and 102: and Egill? -------------------------------------------------------------------------------------------------------------------------------------------------
  function dapur(t, s, long) {
    const yes = w('nadu', 1), plumWord = w('nadu', 4), OPENS = plumWord - 0.55, TAKES = plumWord + 0.02, SHOWN = TAKES + 0.75, k = s / long;
    const sad = 1 - ramp(t, yes - 0.05, yes + 0.45), glad = ramp(t, SHOWN - 0.35, SHOWN + 0.1), near = ramp(t, 779.2, 781.4);
    lens(film, t, { from: [mix(0.35, 0.2, k), mix(1.12, 1.06, near), mix(4.9, 3.5, near) - 0.2 * ramp(t, 783, 786)], to: [0.05, mix(1.28, 1.09, near), 0], fov: 32, shake: 0.6 });
    light(0, 1.1, 0.2, 4.6);
    // the big ones are sorry for him, then they nod at him
    const nod = hump(t, yes + 0.1, yes + 0.28, yes + 0.34, yes + 0.55) + hump(t, yes + 0.6, yes + 0.78, yes + 0.84, yes + 1.05), hisHead = at3(headOf(EGILL)); void hisHead;
    headAt('mosi', 2.05, -3.4, 122, { time: 0.6 + 0.4 * sin(t * 0.8), look: mix(-4, -20, ramp(t, 779.0, 780.2)) - 6 * nod, turn: -4, tilt: 7 * sad, blink: blinks(t, 780.6, 784.9) });
    headAt('kambedla', -1.4, -1.3, 52, { time: 0.5 + 0.4 * sin(t * 0.7 + 2), look: mix(2, -14, ramp(t, 779.3, 780.6)) - 6 * nod, turn: 4, tilt: -6 * sad, blink: blinks(t, 781.3, 785.4) });
    // his lunch box: the plum comes out of it
    const him = { x: 0, z: 0.75, yaw: 84 }, c = cos(him.yaw * PI / 180), sn = sin(him.yaw * PI / 180), own = (a, h, b) => V(him.x + a * c - b * sn, h, him.z + a * sn + b * c);
    const open = ramp(t, OPENS - 0.05, OPENS + 0.25), takes = ramp(t, OPENS + 0.15, TAKES), up = ramp(t, TAKES + 0.05, SHOWN, E.io), down = hump(t, OPENS - 0.45, OPENS - 0.15, TAKES + 0.1, SHOWN - 0.1), hop = leap(t, SHOWN + 0.12, { high: 0.12, long: 0.34 });
    const box = own(0.27, 0.6 + hop + 0.008 * sin(t * 1.7) - 0.05 * sad, 0.05); props.lunchbox.place(box.x, box.y, box.z, { yaw: him.yaw + 180, pitch: -4 }); props.lunchbox.open(E.back(open));
    const inBox = props.lunchbox.group.localToWorld(props.lunchbox.plum.clone()), grip = V(0.012, -0.055, 0), high = own(0.3, 1.1 + hop, -0.24), path = inBox.clone().sub(grip).lerp(high, up).add(V(0, 0.2 * up * (1 - up), 0.12 * up * (1 - up)));
    const eye = at3(camera.position), talk = say.mouth('egill', t);
    kid(EGILL, t, { ...him, y: hop, sway: 0.3, look: -10 * sad * (1 - 0.6 * talk), at: [[[0.1, 0.1, 2.1], 0.85 * sad * (1 - 0.15 * ramp(t, 779.0, 779.4) * (1 - ramp(t, 781.0, 781.4)))], [eye, 1 - 0.7 * sad - 0.9 * down], [at3(box), 0.95 * down]], turn: 9 * sin((t - 779.4) * 3.6) * hump(t, 779.4, 779.9, 780.9, 781.5), tilt: -5 * sad + 5 * hump(t, SHOWN, SHOWN + 0.3, 786.2, 786.6), touch: { right: { world: at3(own(0.24, 0.565 + hop - 0.05 * sad, 0.08)), k: 1, elbow: [-0.3, -0.6, 0.6] }, left: { world: at3(takes > 0 ? own(0.2, 0.66, -0.06).lerp(path, takes) : own(0.2, 0.62 - 0.05 * sad, -0.06)), k: 1, elbow: [-0.3, -0.6, 0.6] } } });
    const hand = point('egill', 'leftHand').sub(grip), plum = inBox.clone().lerp(hand, ramp(t, TAKES - 0.04, TAKES + 0.02)); if (open > 0.05) props.plum.place(plum.x, plum.y, plum.z, { yaw: 40, roll: 8 * up });
    friends.face(talk + 0.35 * hump(t, SHOWN - 0.3, SHOWN - 0.1, SHOWN + 0.2, SHOWN + 0.6), mix(1, 0.75, glad), (-12 * sad + 0.35 * (1 - sad) + 0.6 * glad) * (1 - 0.3 * talk));
    // the bird sat on the lid, and has to move
    const lid = box.clone().add(V(0, 0.075, 0)), flies = clamp((t - OPENS + 0.12) / 0.75), horn = point('mosi', 'head').add(V(0, 0.42, 0.05)); if (flies <= 0) props.bird.sit(t, lid.x, lid.y, lid.z, 64, { size: 1.5, seed: 8 }); else if (flies < 1) { const g = E.io(flies), p = lid.clone().lerp(horn, g); props.bird.set(p.x, p.y + 0.5 * g * (1 - g), p.z + 0.4 * g * (1 - g), 20, { size: mix(1.5, 2, g), tail: 20 * sin(t * 60), tilt: 12 }); } else props.bird.sit(t, horn.x, horn.y, horn.z, 110, { size: 2, seed: 9 });
    return { sharp: camera.position.distanceTo(V(0, 1, 0.8)), aperture: 0.01, track: { meters: away([0, 1, 0.8]), focus: faceOf(EGILL) } };
  }

  // ---- 103: one plum, and fifteen ----------------------------------------------------------------------------------------------------------------------------------------------
  const ROLLS = M.plomur, TOP = 0.86, GAP = 0.0545, FIRST = -7 * GAP;
  const mind = my.pin('kambedla', 'Head', [1.9, 2.1, -0.03]);
  function plomur(t, s, long) {
    const hers = w('fimmtan', 2), his = w('fimmtan', 10), wide = ramp(t, 789.7, 791.2, E.io5), k = s / long;
    lens(film, t, { from: [mix(-0.35, 0.02, wide), TOP + mix(0.36, 0.27, wide), mix(1.75, 1.52, wide) - 0.02 * s], to: [mix(-0.62, 0.0, wide), TOP + mix(0.38, 0.1, wide), -0.2], fov: mix(34, 26, wide), near: 0.1, shake: 0.25 });
    light(mix(-0.35, 0, wide), TOP, 0, 1.6);
    // a table for them: the bench, lifted
    props.bench.visible = true; props.bench.position.set(0.3, TOP - 0.2975, 0); film.later(() => props.bench.position.set(0, 0, 0));
    const last = ROLLS.length - 1, bumps = ROLLS.reduce((sum, at) => sum + (t > at ? exp(-(t - at) * 14) * sin((t - at) * 60) : 0), 0);
    ROLLS.concat(null).forEach((_, n) => { // the first one is hers and lies there from the start
      const at = n ? ROLLS[n - 1] : 0, one = props.plums.all[n], x = FIRST + GAP * n, long = 0.95 + 0.25 * chance(n), f = n ? clamp((t - at + long) / long) : 1; if (f <= 0) return;
      const left = (1.35 + 0.3 * chance(n + 3)) * (1 - f) * (1 - f) * (1 + 0.6 * (1 - f)), z = 0.02 * (chance(n + 5) - 0.5) * (1 - f) + (0.09 * (chance(n + 9) - 0.5)) * (1 - f) * 2;
      one.place(x + left + 0.0012 * bumps * (n / 7), TOP + 0.028, z, { yaw: 40 * chance(n + 1), pitch: -(left / 0.0275) * 180 / PI + 50 * chance(n + 2) });
    });
    // Kambeðla looks at the one: as large as the brain in her head
    const look = hump(t, 787.0, 787.6, 788.9, 789.3), gone = ramp(t, 790.0, 791.6);
    mind.learn();
    headAt('kambedla', -1.1 - 0.4 * gone, -0.95, 2, { y: -0.6, time: 0.5 + 0.4 * sin(t * 0.8), look: -16 - 5 * look + 6 * hump(t, his, his + 0.3, 793.4, 794), turn: 3, tilt: 5 * hump(t, hers + 0.6, hers + 0.9, 789.6, 790), blink: blinks(t, 787.3, 789.2, 792.5) });
    const m = mind.now(), see = hump(t, hers - 0.35, hers + 0.05, 789.7, 790.1); if (see > 0) { xrays.kambedla.look(V(m.x + 0.02, m.y - 0.02, m.z + 0.05), 0.36, see); props.brain.place(m.x, m.y, m.z, { yaw: 5, pitch: -14, size: max(0.001, see) }); props.brain.light(0.55 + 0.3 * sin(t * 4)); }
    const eyes = clamp((t - ROLLS[0] + 0.3) / (ROLLS[last] - ROLLS[0] + 0.3)), row = [FIRST + GAP * 14 * eyes, TOP + 0.03, 0], wow = hump(t, 791.0, 791.6, 793.9, 794.6), eye = at3(camera.position), up = ramp(t, 792.4, 792.8);
    kid(EGILL, t, { x: 0.02, z: -0.44, yaw: 90, y: 0.02 + leap(t, 792.4, { high: 0.06, long: 0.3 }), sway: 0.25, at: [[t < 790.1 ? [FIRST, TOP + 0.03, 0] : row, 1 - 0.7 * up], [eye, 0.7 * up]], look: -3, tilt: 5 * hump(t, 788.2, 788.6, 789.6, 790) - 5 * up, touch: both({ at: [mix(0.2, 0.1, up), mix(0.62, 0.93, up), mix(0.16, 0.2, up)], k: 1, elbow: [-0.1, -0.4, 1] }) });
    friends.face(0.55 * wow, 1, 0.7 + 0.3 * up);
    // the bird comes to sit on the last one
    const end = [FIRST + GAP * 14, TOP + 0.055, 0], f = clamp((t - 792.05) / 0.9), c = 1 - E.out(f); if (f > 0) { if (c > 0.012) props.bird.set(end[0] + 0.9 * c, end[1] + 0.6 * c * c + 0.1 * sin(PI * c), end[2] + 0.2 * c, 170, { size: 1, tail: 20 * sin(t * 60) * c, tilt: 12 * c }); else props.bird.sit(t, end[0], end[1], end[2], 120, { size: 1, seed: 2 }); }
    void k;
    return { sharp: camera.position.distanceTo(V(mix(FIRST, 0, wide), TOP, 0)), aperture: mix(0.004, 0.003, wide), track: { meters: 1.4, rings: [[...project(at3(m)), see], [...project([FIRST, TOP + 0.028, 0]), hump(t, w('fimmtan', 6) - 0.1, w('fimmtan', 6) + 0.25, 789.7, 790.1)]], numbers: ROLLS.concat(null).flatMap((_, n) => (n ? t >= ROLLS[n - 1] - 0.03 : t > 790.1) ? [[n + 1, ...(p => [p[0], p[1] + 0.085])(project([FIRST + GAP * n, TOP, 0]))]] : []) } };
  }

  // ---- 105: and you who are watching -------------------------------------------------------------------------------------------------------------------------------------------
  function thu(t, s, long) {
    const you = w('lika', 1), brain = w('lika', 10), count = w('lika', 16), k = s / long, near = ramp(t, 813.2, 818.6, E.io);
    lens(film, t, { from: [mix(0.5, 0.15, k), mix(1.5, 1.36, near), mix(8.6, 7.1, near)], to: [mix(0, 0.12, near), mix(1.62, 1.53, near), 0], fov: 42, shake: 0.7 });
    light(0, 1.7, -0.6, 8.5);
    const eye = at3(camera.position), turns = n => ramp(t, you - 0.45 + 0.05 * (n % 5), you - 0.02 + 0.05 * (n % 5)), wave = ramp(t, 816.4, 816.8);
    // the big heads turn to us too
    const b = n => 0.5 + 0.35 * sin(t * 0.9 + n), at = turns(2), nod = hump(t, brain, brain + 0.18, brain + 0.24, brain + 0.45);
    headAt('kambedla', -2.0, -0.9, mix(20, 62, at), { time: b(1), look: -4 - 6 * nod, turn: -4 * at, blink: blinks(t, 814.9) });
    headAt('mosi', 2.65, -1.1, mix(160, 118, at), { time: b(2), look: -6 - 6 * nod, turn: 4 * at, blink: blinks(t, 816.2) });
    headAt('gramedla', -2.5, -4.2, mix(40, 68, at), { time: 0.8 + b(3), look: -10, turn: 6 * at, jaw: 0.16 * hump(t, 816.6, 817, 818.4, 818.9), blink: blinks(t, 813.4, 817.6) });
    headAt('uggedla', 1.75, -5.2, mix(130, 100, at), { time: 0.8 + b(4), look: -10, turn: -4 * at, jaw: 0.16 * hump(t, 816.8, 817.2, 818.4, 818.9), blink: blinks(t, 815.4) });
    headAt('sloedla', -4.6, -3.0, mix(20, 52, at), { time: b(5), look: -6, blink: blinks(t, 814.2) });
    headAt('thorsedla', -0.25, -4.6, 88, { clip: 'lowerHead', time: 2.6, blink: blinks(t, 813.8, 817.1) });
    she.stand(0, { x: 4.55, z: -0.9, yaw: 116, idle: t, turn: -4, look: -6 });
    const ROWS = [[5, -0.85, 2.05], [12, 0.85, 2.05], [9, 1.65, 1.75], [7, -1.65, 1.75], [3, 0.42, 1.1], [0, -0.45, 1.1], [14, 1.3, 0.95], [1, -1.3, 0.95], [16, 2.45, 1.3], [8, -2.45, 1.3], [4, 3.1, 0.7], [13, -3.1, 0.7]];
    const bodies = [[EGILL, 0, 2.55], ...ROWS];
    bodies.forEach(([i, x, z], n) => {
      const on = you - 0.05 + 0.045 * n, point_ = ramp(t, on, on + 0.22, E.back) * (1 - ramp(t, 813.4 + 0.03 * n, 813.7 + 0.03 * n)), waves = hump(t, 813.35 + 0.03 * n, 813.65 + 0.03 * n, 814.25, 814.5), tap = i === EGILL ? 0 : hump(t, brain - 0.1, brain + 0.1, 815.9, 816.2), look = turns(n), hop = leap(t, count + 0.05 * (n % 4), { high: 0.12, long: 0.34 }) + leap(t, count + 0.5 + 0.05 * (n % 4), { high: 0.12, long: 0.34 }), side = n % 2 ? 'left' : 'right';
      const from = [x * 0.2, 1.1, -1.5], arm = point_ > 0 ? { [side]: { at: [0.46, 0.94, side === 'right' ? 0.26 : -0.26], k: point_, elbow: [-0.1, -0.7, 0.7] } } : tap > 0 ? { [side]: { at: [0.05, 1.12, side === 'right' ? 0.17 : -0.17], k: tap, elbow: [0.2, 0, 1] } } : null, up = 0.95 * wave;
      kid(i, t, { x, z, yaw: mix(90 + (x > 0 ? 34 : -34), 90 - x * 3, look), y: hop, at: [[from, 1 - look], [eye, look]], tilt: 4 * sin(n * 2.1) * look, touch: arm, hands: waves > 0 ? { [side]: { up: waves * (0.88 + 0.1 * sin(t * 12 + n)), open: 1 } } : wave > 0 ? { [side]: { up, open: 1 }, [side === 'right' ? 'left' : 'right']: { up: i % 3 ? 0 : up, open: 1 } } : null, sway: 0.6 });
    });
    const top = crown(); props.bird.sit(t, top.x, top.y, top.z, 66, { size: 2.7, seed: 4 });
    friends.face(0.45 * hump(t, 816.4, 816.8, 818.2, 818.7), 0.7, 1);
    return { sharp: camera.position.distanceTo(V(0, 1.1, 2.4)), aperture: 0.005, track: { meters: away([0, 1.1, 2.4]) } };
  }

  // ---- 107: his photograph -----------------------------------------------------------------------------------------------------------------------
  const CLICK = say.click.egill;
  function smellurE(t, s, long) {
    const k = s / long, on = w('metEgill', 13), snap = ramp(t, on - 0.1, on + 0.4), bow = ramp(t, 795.0, 797.6), lands = CLICK - 1.05;
    lens(film, t, { from: [mix(0.25, 0.1, k), mix(0.78, 0.74, k), mix(4.5, 3.9, k)], to: [0, 1.44, 0], fov: 44, shake: 0.7 * (1 - 0.7 * snap) });
    light(0, 1.6, -1.5, 7);
    const eye = at3(camera.position), down = (from, to) => mix(from, to, bow), breathe = n => 0.5 + 0.3 * sin(t * 0.9 + n);
    headAt('kambedla', -1.45, -0.75, 58, { time: breathe(1), look: down(8, 0), turn: down(0, -6), blink: blinks(t, 797.2) });
    headAt('mosi', 2.35, -1.15, 122, { time: breathe(2), look: down(6, -12), turn: down(0, 6), blink: blinks(t, 799.0) });
    headAt('gramedla', -2.1, -4.3, 66, { time: 0.8 + breathe(3), look: down(6, -16), turn: down(-10, 6), jaw: 0.1 * bow, blink: blinks(t, 796.4) });
    headAt('uggedla', 1.36, -5.5, 99, { time: 0.8 + breathe(4), look: down(6, -14), turn: down(10, -4), jaw: 0.1 * bow, blink: blinks(t, 800.2) });
    headAt('sloedla', -4.2, -3.6, 52, { time: breathe(5), look: down(4, -8), turn: -4, blink: blinks(t, 798.1) });
    headAt('thorsedla', -0.45, -4.4, 88, { clip: 'lowerHead', time: mix(1.4, 2.6, bow), blink: blinks(t, 798.6) });
    she.stand(0, { x: 1.06, z: -2.7, yaw: 108, idle: t, turn: 4, look: -8 });
    const up = ramp(t, on - 0.5, on + 0.2);
    kid(EGILL, t, { x: 0, z: 1.45, yaw: 90, at: [[eye, 1]], sway: 0.35, tilt: 3 * snap, touch: { right: { at: [mix(0.27, 0.2, up), mix(0.64, 1.2, up), mix(0.05, 0.3, up)], k: 1, elbow: [-0.2, -0.6, 0.8] } }, hands: { cup: 0.6 } });
    const hand = point('egill', 'rightHand'); props.plum.place(hand.x + 0.01, hand.y + 0.05, hand.z + 0.03, { yaw: 30 });
    const top = crown(), f = clamp((t - lands + 1.4) / 1.4); if (f > 0) { const c = 1 - E.out(f); if (c > 0.012) props.bird.set(top.x + 3.6 * c, top.y + 2.2 * c * c + 0.25 * sin(PI * c), top.z + 1.2 * c, 160, { size: 2, tail: 20 * sin(t * 60) * c, tilt: 12 * c }); else props.bird.sit(t, top.x, top.y, top.z, 62, { size: 2, seed: 4 }); }
    friends.face(0.1 * snap, 0.45, 1);
    return { sharp: camera.position.distanceTo(V(0, 1.1, 1.45)), aperture: 0.006, glare: hump(t, CLICK - 0.02, CLICK + 0.02, CLICK + 0.05, CLICK + 0.4), track: { meters: away([0, 1.1, 1.45]), focus: faceOf(EGILL), lock: snap } };
  }

  return { glokollur, glokollar, dapur, plomur, smellurE, thu };
}

// Ferðin til baka in grey (chapters/ferdin-ride.js, ferdin-stops.js, and the book tile's chapter chapters/ferdin.js): the whole ride
// locked to the owner's song, played by children of several kinds (tests/chapter-harness.mjs): one who touches nothing (and taps
// "Aftur" on the end card), one who taps the screen all over, one whose book stands open for 30 s in the first chorus, one who asks
// for less motion, one whose tablet stands upright, and captures that seek into the middle of a stop. The clock, the lyric on the
// screen, the stops' data and the photographs have their own tests (ferdin-song, ferdin-words, ferdin-stops, ferdin-photos).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import * as ferdin from '../chapters/ferdin.js';
import { playUnattended } from './chapter-harness.mjs';
import { createFakeContext } from './fake-audio.mjs';
import { RIDE, rideTime, PATH, heightAt, viewAt, starAt, moonRideAt, lensOf, rideFrame } from '../chapters/ferdin-ride.js';
import { ORDER, STOPS, stopOf, LADDER, VIEW, PARTS, STOP_LOOK, climbAt, skyPlaceOf } from '../chapters/ferdin-stops.js';
import { BARS, sectionAt, secondsAtBar, barAt, FRAMHALD, TONES } from '../chapters/ferdin-score.js';
import { LYRICS, placeOf, textAt } from '../chapters/ferdin-words.js';
import { SONG } from '../chapters/ferdin-song.js';
import { layoutOf, wanted, photosAt } from '../chapters/ferdin-photos.js';
import { SEVENTH } from '../chapters/hatid-seventh.js';
import { SKY } from '../chapters/hatid-route.js';
import { skyDirection } from '../engine/night-sky.js';
import { MOON, MOON_ACTS } from '../engine/moon-face.js';

const FRAME = 1 / 30;
const WATCH = [20, 21, 70, 89.3, 100, 146, 186]; // the ride's seconds whose rideFrame is kept
const EARNED = ['k1_kambedla', 'k2_uggedla', 'k2_thorsedla', 'k4_flugedla', 'k5_sloedla', 'k6_gramedla'];
const ASPECTS = [1.6, 0.625];
const BODY = { low: -0.05, top: 1.15, side: 0.3 }; // Egill in the lifted pose round his root, metres: his boots' soles, his raised hands, his elbows (measured on the stills)
const module = { chapter: ferdin.chapter };

/**
 * The tile's chapter played by `child`, with what the run sees of each ride it plays (`watched.rides[n]`): the ride's log, its
 * rideFrame at WATCH (`frames`, keyed by the second), each whole second's root, head, camera and bone scales (`everySecond`), the
 * most tap targets there were, with `sky` each drawing's box in the frame each whole second of the first ride (skyBoxes); and the
 * save as it began, the song and the ride's second while the game is held, the lyric's words seen on the page against the song after it.
 */
function playIt({ aspect = 1.6, reduced = false, child = null, pauses = [], limit = RIDE.seconds + 4, seeking = false, again = 0, sky = false } = {}) {
  const seen = { saved: null, rides: [], held: [], after: null, words: [], targets: 0, cards: 0, first: null };
  let ride = null;
  return playUnattended(module, {
    seeking, limit, shaped: true, aspect, reduced, pauses, audio: createFakeContext({ state: 'running' }),
    savedWith: save => { EARNED.forEach(id => save.addStar(id)); seen.saved = JSON.stringify(save.get()); },
    onFrame(frame) {
      const { world, t, pointer } = frame;
      const c = world.chapterState;
      if (!c || c.rideStart == null) return;
      const second = c.s.time - c.rideStart;
      if (ride && ride.start === c.rideStart && !c.ride && ride.black == null) ride.black = frame.ui.fadeLevel; // the ride just over
      if (!ride || ride.start !== c.rideStart) {
        ride = { start: c.rideStart, log: c.rideLog, frames: {}, everySecond: [], scales: null };
        seen.rides.push(ride);
      }
      const egill = world.actors.get('egill');
      if (c.ride && second <= RIDE.seconds + 1e-6) {
        seen.targets = Math.max(seen.targets, pointer.targets.size);
        if (!seen.first) seen.first = { second, camera: world.camera.position.toArray(), target: world.director.rig.target.toArray(), fov: world.director.rig.fov, root: egill.root.position.toArray() };
        for (const s of WATCH) if (!ride.frames[s] && second >= s - 1e-6) ride.frames[s] = rideFrame(c);
        if (second >= ride.everySecond.length - 1e-6) {
          const scales = [];
          egill.model.traverse(o => { if (o.isBone) scales.push(o.scale.x, o.scale.y, o.scale.z); });
          ride.everySecond.push({
            second, root: egill.root.position.toArray(), head: egill.headPosition(new THREE.Vector3()).toArray(), heading: egill.heading,
            camera: world.camera.position.toArray(), scales,
            moon: { hand: c.moon?.pose?.hand?.kind ?? null, shown: c.moon?.face.sprite.visible ?? null },
            sky: sky && seen.rides.length === 1 ? skyBoxes(c, world.camera) : null, // (asked for: the first ride's)
          });
        }
      }
      // the end card: a child who wants it again taps "Aftur" a second after it shows
      const card = frame.world.page.body.children.find(element => element.classList.contains('dans-end'));
      if (card && !ride.card) {
        ride.card = t;
        seen.cards++;
      }
      if (card && ride.card != null && t >= ride.card + 1 && seen.rides.length <= again && !ride.asked) {
        ride.asked = true;
        card.findAll(element => element.textContent === 'Aftur')[0].dispatchEvent(new Event('click'));
      }
      const song = c.rideSong;
      const element = world.sound?.elements.at(-1);
      for (const pause of pauses) {
        if (t >= pause.at + 1 && t < pause.at + pause.seconds - 1) seen.held.push({ second, position: song.position, paused: element?.paused ?? null });
        if (!seen.after && t >= pause.at + pause.seconds + 3) seen.after = { second, position: song.position, paused: element?.paused ?? null, current: element?.currentTime ?? null };
        if (t >= pause.at + pause.seconds && t < pause.at + pause.seconds + 14 && c.ride) {
          // each line seen on the page with which of its words are seen, against what the song's second asks for
          const some = o => (Math.round(Number(o) * 1000) > 0 ? 1 : 0);
          const lines = c.ride.element.findAll(e => e.classList.contains('ferdin-ljod') && some(e.style.opacity));
          seen.words.push({
            second,
            page: lines.map(line => line.getAttribute('data-line') + ' ' + line.children.map(word => some(word.style.opacity)).join('')),
            sung: textAt(second, aspect).filter(line => some(line.opacity)).map(line => line.id + ' ' + line.words.map(word => some(word.o)).join('')),
          });
        }
      }
      child?.(c, frame, seen);
    },
  }).then(run => ({ ...run, watched: seen }));
}

/**
 * Each friend's drawing as it is drawn this frame: its light and the box round its every point and her own star in the frame
 * ([x0, y0, x1, y1] in fractions from the top left, through the lens the frame is drawn with; null with a point behind the lens).
 */
function skyBoxes(c, camera) {
  camera.updateMatrixWorld(true);
  const levels = rideFrame(c).sky;
  const boxes = {};
  const v = new THREE.Vector3();
  for (const friend of ORDER) {
    const box = [Infinity, Infinity, -Infinity, -Infinity];
    let behind = false;
    for (const { azimuth, elevation } of [...c.figures.drawingOf(friend), c.figures.starOf(friend)]) {
      const a = THREE.MathUtils.degToRad(azimuth), e = THREE.MathUtils.degToRad(elevation);
      v.set(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)).multiplyScalar(500).add(camera.position).project(camera);
      if (v.z >= 1) { behind = true; break; }
      const x = (v.x + 1) / 2, y = (1 - v.y) / 2;
      box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y);
    }
    boxes[friend] = { level: levels[friend].level, box: behind ? null : box };
  }
  return boxes;
}
const EDGE = 0.02; // a drawing is whole in the frame when its box keeps this far (of the frame) from every edge
const wholeIn = box => Boolean(box) && box[0] >= EDGE && box[1] >= EDGE && box[2] <= 1 - EDGE && box[3] <= 1 - EDGE;

const once = new Map();
const play = (name, make) => {
  if (!once.has(name)) once.set(name, make());
  return once.get(name);
};
/** Untouched, and "Aftur" once: the ride twice (the tests of the untouched ride look at the first). */
const alone = () => play('alone', () => playIt({ again: 1, limit: 2 * RIDE.seconds + 12, sky: true }));
const tapping = () => play('tapping', () => playIt({
  child(c, frame, seen) {
    if (c.s.time - (seen.lastTap ?? -Infinity) < 0.7) return;
    seen.lastTap = c.s.time;
    seen.taps = (seen.taps ?? 0) + 1;
    const k = seen.taps;
    frame.pointer.tap([null, 'sun', 'egill', 'star-kambedla'][k % 4], { x: (k * 211) % 1280, y: (k * 97) % 800 });
  },
}));
const held = pauses => play(`held ${JSON.stringify(pauses)}`, () => playIt({ pauses, limit: RIDE.seconds + 4 + pauses.reduce((sum, p) => sum + p.seconds, 0) }));
const calm = () => play('calm', () => playIt({ reduced: true }));
const tall = () => play('tall', () => playIt({ aspect: 0.625, sky: true })); // the tablet upright
/** A capture at the tile's second `t` (?chapter=ferdin&t=): the harness steps whole frames, so the frame the page's seek ends on. */
const seekTo = t => playIt({ seeking: true, limit: (Math.round(t * 30) - 0.5) / 30 });

const rideLog = (run, type, n = 0) => run.watched.rides[n].log.filter(e => !type || e.type === type);
const near = (a, b, eps) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= eps);
function sameFrame(a, b, what) {
  assert.ok(a && b, `${what}: both frames`);
  assert.equal(a.stop, b.stop, `${what}: the stop`);
  assert.ok(near(a.egill, b.egill, 1e-6), `${what}: Egill at ${a.egill} not ${b.egill}`);
  for (const key of ['position', 'target']) assert.ok(near(a.camera[key], b.camera[key], 1e-6), `${what}: the camera's ${key} ${a.camera[key]} not ${b.camera[key]}`);
  assert.ok(Math.abs(a.camera.fov - b.camera.fov) < 1e-6, `${what}: the lens`);
  for (const friend of ORDER) {
    const [p, q] = [a.sky[friend], b.sky[friend]];
    assert.ok(Math.abs(p.azimuth - q.azimuth) < 1e-6 && Math.abs(p.elevation - q.elevation) < 1e-6 && Math.abs(p.level - q.level) < 1e-6, `${what}: ${friend}'s drawing at ${JSON.stringify(p)} not ${JSON.stringify(q)}`);
  }
  assert.deepEqual(a.text, b.text, `${what}: the lyric`);
  assert.deepEqual(a.photos, b.photos, `${what}: the photographs`);
}
function sameFrames(a, b, seconds, what) {
  for (const second of seconds) sameFrame(a[second], b[second], `${what} at ${second} s`);
}
function sameLog(mine, theirs, what) {
  assert.ok(theirs.length > 60, `${what}: ${theirs.length} things in the ride`);
  const words = e => `${e.type} ${e.id ?? e.text ?? ''}`;
  assert.deepEqual(mine.map(words), theirs.map(words), what);
  assert.deepEqual(mine.filter((e, k) => Math.abs(e.at - theirs[k].at) > FRAME + 1e-6).slice(0, 5), [], `${what}: each in the same frame of the song`);
}
/** A lens at the ride's second on a screen of `aspect`, standing where viewAt has it round `place` (Egill's place on his way up). */
function lensAt(seconds, aspect, place = [0, heightAt(seconds), 0]) {
  const view = viewAt(seconds, aspect);
  const camera = new THREE.PerspectiveCamera(lensOf(view.fov, aspect), aspect, 0.1, 2000);
  camera.position.set(...view.position.map((v, i) => v + place[i]));
  camera.lookAt(...view.target.map((v, i) => v + place[i]));
  camera.updateMatrixWorld();
  return camera;
}
/** Where a point is on the screen: [x, y] in fractions of the frame from its top left; null behind the lens. */
function screenOf(point, camera) {
  const p = new THREE.Vector3(...point).project(camera);
  return p.z < 1 ? [(p.x + 1) / 2, (1 - p.y) / 2] : null;
}
const inside = (at, [x, y, w, h], pad = 0) => at && at[0] >= x - pad && at[0] <= x + w + pad && at[1] >= y - pad && at[1] <= y + h + pad;
/** A sky place as a point far along its way from the lens. */
const skyPoint = (camera, azimuth, elevation) => skyDirection(azimuth, elevation).multiplyScalar(1500).add(camera.position).toArray();

// -----------------------------------------------------------------------------------------------

test('untouched, the ride plays from the lift to its end in RIDE.seconds, and the stops come in order, each on its section', async () => {
  const run = await alone();
  assert.equal(run.task.failed, false, String(run.task.error?.stack ?? run.task.error));
  const stops = rideLog(run, 'stop');
  assert.deepEqual(stops.map(e => e.id), STOPS.map(stop => stop.id));
  stops.forEach((e, i) => assert.ok(Math.abs(e.at - STOPS[i].from) <= FRAME, e.id));
  assert.ok(Math.abs(rideLog(run, 'black')[0].at - RIDE.seconds) <= FRAME);
  // the grey ending: the card on the last note, the tones' place, then the black
  const [card] = rideLog(run, 'card');
  assert.equal(card.text, 'Framhald…');
  assert.ok(Math.abs(card.at - FRAMHALD.at) <= FRAME && Math.abs(card.until - (FRAMHALD.at + FRAMHALD.seconds)) < 1e-9);
  assert.ok(Math.abs(rideLog(run, 'tone')[0].at - TONES.at) <= FRAME);
  assert.equal(run.watched.rides[0].black, 1, 'black at the end');
  assert.deepEqual(rideLog(run, 'photo').map(e => e.id).length, 22, 'every photograph rose');
});

test('nobody speaks, nothing sounds but the song, and a child tapping every 0.7 s gets the untouched ride', async () => {
  const [run, tapped] = [await alone(), await tapping()];
  assert.deepEqual(run.seen.said, []);
  assert.deepEqual(run.soundLog.filter(e => e.at > run.watched.rides[0].start).map(e => e.name).filter(name => name !== 'seventhTwo'), []);
  assert.ok(tapped.watched.taps > 280, `${tapped.watched.taps} taps`);
  assert.equal(tapped.pointer.targets.size, 0);
  assert.equal(tapped.watched.targets, 0, 'never a target in the ride');
  sameFrames(tapped.watched.rides[0].frames, run.watched.rides[0].frames, [20, 70, 100, 146, 186], 'the tapping child\'s ride');
  sameLog(rideLog(tapped), rideLog(run), 'the tapping child\'s ride');
  assert.equal(JSON.stringify(run.save.get()), run.watched.saved, 'the ride saves nothing');
  assert.deepEqual(run.book.opened, [], 'no book on the tile');
});

test('the names come one at a time, each in its own stop; every placed line of the lyric comes once, as its first word is sung, the chorus line nine times', async () => {
  const run = await alone();
  assert.deepEqual(rideLog(run, 'name').map(e => e.text), ['Grameðla', 'Slóeðla', 'Flugeðla', 'Þórseðla', 'Uggeðla', 'Kambeðla']);
  rideLog(run, 'name').forEach((e, i) => { const stop = stopOf(ORDER[i]); assert.ok(e.at > stop.from && e.at < stop.to, `${e.text} in her own stop`); });
  const placed = LYRICS.filter(line => line.placed);
  assert.equal(placed.length, 56, 'every line of the song');
  assert.deepEqual(rideLog(run, 'lyric').map(e => e.id), placed.map(line => line.id));
  rideLog(run, 'lyric').forEach((e, i) => assert.ok(e.at >= placed[i].at[0] - 1e-6 && e.at < placed[i].at[0] + 2 * FRAME, `${e.id} at ${e.at.toFixed(2)} s, sung at ${placed[i].at[0]}`));
  assert.equal(rideLog(run, 'lyric').filter(e => LYRICS.find(line => line.id === e.id).chorus).length, 9, 'the chorus line nine times');
  assert.ok(rideLog(run, 'lyric').filter(e => LYRICS.find(line => line.id === e.id).chorus).every(e => /^chorus[123]$/.test(sectionAt(e.at)?.id)));
  assert.deepEqual(rideLog(run, 'line'), [], 'the grey chorus line is gone');
});

test('the book open for 30 s in chorus 1: the song and the ride stand still together and go on together, on the word being sung', async () => { // Review Focus 1
  const run = await held([{ at: 66, seconds: 30 }]);
  assert.equal(run.task.failed, false, String(run.task.error?.stack ?? run.task.error));
  assert.ok(run.watched.held.length > 800 && run.watched.held.every(f => f.second === run.watched.held[0].second && f.position === run.watched.held[0].position && f.paused));
  assert.ok(sectionAt(run.watched.held[0].second)?.id === 'chorus1', `held in chorus 1 (${run.watched.held[0].second.toFixed(2)} s)`);
  assert.equal(run.watched.after.paused, false, 'and plays on');
  assert.ok(Math.abs(run.watched.after.second - run.watched.after.position) < 1e-6);
  assert.ok(Math.abs(run.watched.after.current - run.watched.after.position) < 0.15, `the record ${run.watched.after.current?.toFixed(2)} s in`);
  // the words seen on the page afterwards are the words being sung (the chorus line's third singing comes 8 s after the book shuts)
  const { words } = run.watched;
  assert.ok(words.some(w => w.sung.includes('chorus1-7 11000')) && words.some(w => w.sung.includes('chorus1-7 11111')), 'the chorus line is sung word by word after the pause');
  assert.ok(words.every(w => w.sung.length <= 2) && words.some(w => w.sung.length === 2));
  assert.deepEqual(words.filter(w => String(w.page) !== String(w.sung)).slice(0, 3), [], 'the page shows the words the song sings');
  sameLog(rideLog(run), rideLog(await alone()), 'the ride through the pause');
});

test('?t= in the middle of a stop is the frame playback shows there, photographs and all', async () => { // Review Focus 5
  for (const second of [21, 70, 89.3, 146, 186]) {
    const sought = await seekTo(rideTime(second));
    assert.equal(sought.task.failed, false, String(sought.task.error?.stack ?? sought.task.error));
    sameFrame(rideFrame(sought.world.chapterState), (await alone()).watched.rides[0].frames[second], `${second} s`);
    assert.ok(wanted(second).every(id => sought.world.chapterState.ride.photos.loaded().includes(id)), `${second} s: ${sought.world.chapterState.ride.photos.loaded()}`);
    const up = photosAt(second).map(p => p.id);
    assert.ok((up.length > 0 || second === 186) && up.every(id => sought.world.chapterState.ride.element.querySelector(`[data-photo="${id}"]`)), `${second} s: ${up} on the page`); // (186 s: the held note, the sky clear of photographs)
  }
});

test('Egill rises all the way: never down, never over 6 m/s, and at every friend\'s stop his head is in his place on the screen, wide and upright', async () => {
  assert.deepEqual(PATH, { intro: 70, climb: 240, bob: 0.12 });
  assert.equal(heightAt(0), SEVENTH.height);
  assert.ok(Math.abs(heightAt(stopOf('gramedla').from) - PATH.intro) < 1e-6 && Math.abs(heightAt(stopOf('endir').from) - PATH.climb) < 1e-6);
  let most = 0;
  for (let t = 0; t + FRAME <= RIDE.seconds; t += FRAME) {
    const rise = heightAt(t + FRAME) - heightAt(t);
    assert.ok(rise >= 0, `down at ${t.toFixed(2)} s`);
    most = Math.max(most, rise / FRAME);
  }
  assert.ok(most <= 6, `${most.toFixed(2)} m/s at the quickest`);
  // as played: on his way's height (but for the bob), never a bone scaled, in the festival's lifted pose's place in the light
  const run = await alone();
  const { everySecond } = run.watched.rides[0];
  const [x0, y0, z0] = everySecond[0].root;
  const ground = y0 - heightAt(everySecond[0].second);
  for (const f of everySecond) {
    assert.ok(Math.hypot(f.root[0] - x0, f.root[2] - z0) < 1e-6, `straight up at ${f.second.toFixed(0)} s`);
    assert.ok(Math.abs(f.root[1] - ground - heightAt(f.second)) <= PATH.bob + 1e-6, `on his way at ${f.second.toFixed(0)} s`);
    assert.ok(near(f.scales, everySecond[0].scales, 1e-9), `no bone scaled at ${f.second.toFixed(0)} s`);
  }
  assert.ok(everySecond.some(f => Math.abs(f.root[1] - ground - heightAt(f.second)) > PATH.bob / 3), 'he bobs');
  // his head in his place mid-stop, on both screens (the lens as viewAt has it round his way's point)
  for (const friend of ORDER) {
    const stop = stopOf(friend);
    const f = everySecond[Math.round((stop.from + stop.to) / 2)];
    const place = [f.root[0], ground + heightAt(f.second), f.root[2]];
    for (const aspect of ASPECTS) {
      const at = screenOf(f.head, lensAt(f.second, aspect, place));
      assert.ok(inside(at, layoutOf(aspect).egill), `${friend} at ${aspect}: his head at ${at?.map(v => v.toFixed(2))}, his place ${layoutOf(aspect).egill}`);
    }
    // and as the run's own lens drew it (wide)
    assert.ok(near(f.camera, viewAt(f.second, 1.6).position.map((v, i) => v + place[i]), 0.02), `${friend}: the lens where viewAt has it`);
  }
  // and never behind a big photograph on the wide screen: while one stands in its place at the tracks or with all six, the box round
  // his whole body (boots to raised hands, bob and all) is clear of the photograph's place, and at 176 s it is under it, over the line
  const centre = layoutOf(1.6).centre;
  const boxOf = f => {
    const lens = lensAt(f.second, 1.6, [f.root[0], ground + heightAt(f.second), f.root[2]]);
    const box = [1, 1, 0, 0]; // x0, y0, x1, y1
    for (const dx of [-BODY.side, BODY.side]) for (const dz of [-BODY.side, BODY.side]) for (const dy of [BODY.low, BODY.top]) {
      const at = screenOf([f.root[0] + dx, f.root[1] + dy, f.root[2] + dz], lens);
      assert.ok(at, `${f.second.toFixed(0)} s: he is before the lens`);
      box[0] = Math.min(box[0], at[0]); box[1] = Math.min(box[1], at[1]); box[2] = Math.max(box[2], at[0]); box[3] = Math.max(box[3], at[1]);
    }
    return box;
  };
  const meets = (box, [x, y, w, h]) => box[0] < x + w && box[2] > x && box[1] < y + h && box[3] > y;
  for (const id of ['sporin', 'allir']) {
    const under = everySecond.filter(f => photosAt(f.second).some(p => p.id.startsWith(`${id}-`) && p.u === 1));
    assert.ok(under.length >= 5, `${id}: ${under.length} whole seconds with its photograph in place`);
    for (const f of under) assert.ok(!meets(boxOf(f), centre), `${id} at ${f.second.toFixed(0)} s: his body ${boxOf(f).map(v => v.toFixed(3))} meets the photograph ${centre}`);
  }
  // with all six he floats between the two: under the photograph and, to his boots' soles, over the chorus line's words (the top of
  // their place, kindling and all: ferdin-words.js placeOf; every line against his whole body all through the song is ferdin-words.test.mjs)
  const lineTop = placeOf(LYRICS.find(line => line.chorus === 8).id, 1.6).box[1] - 0.01;
  const f = everySecond[176];
  const box = boxOf(f);
  const soles = screenOf([f.root[0], f.root[1] + BODY.low, f.root[2]], lensAt(f.second, 1.6, [f.root[0], ground + heightAt(f.second), f.root[2]]));
  assert.ok(box[1] > centre[1] + centre[3], `at 176 s his body ${box.map(v => v.toFixed(3))} is under the photograph`);
  assert.ok(soles[1] < lineTop, `at 176 s his soles at ${soles[1].toFixed(3)} are over the line's words (${lineTop.toFixed(3)})`);
});

test('every constellation that should be seen is whole in the frame, wide and upright: each friend\'s own all through her stop, all six from the last stop to the end', async () => {
  // (the owner's first look, 2026-12-07: on the wide screen the top two of the six were out of the frame with all six and cut at the end)
  const together = secondsAtBar(barAt(stopOf('allir').from) + 1); // the six have come round and the lens has come up from Mosi
  for (const [shape, run] of [['wide', await alone()], ['upright', await tall()]]) {
    assert.equal(run.task.failed, false, String(run.task.error?.stack ?? run.task.error));
    const { everySecond } = run.watched.rides[0];
    assert.ok(everySecond.length >= Math.floor(RIDE.seconds), `${shape}: every second of the ride seen`);
    const say = (f, friend) => `${shape}, ${f.second.toFixed(0)} s: ${friend}'s drawing at ${f.sky[friend].box?.map(v => v.toFixed(3)) ?? 'behind the lens'}`;
    for (const friend of ORDER) {
      const stop = stopOf(friend);
      const hers = everySecond.filter(f => f.second >= stop.from && f.second < stop.to);
      assert.ok(hers.length >= 10, `${shape}: ${friend}'s stop seen`);
      for (const f of hers) assert.ok(wholeIn(f.sky[friend].box), `${say(f, friend)} is cut in her own stop`);
      const mid = everySecond[Math.round((stop.from + stop.to) / 2)];
      assert.ok(mid.sky[friend].level > 0.99 && wholeIn(mid.sky[friend].box), `${say(mid, friend)}: lit and whole at the middle of her stop`);
    }
    const six = everySecond.filter(f => f.second >= together);
    assert.ok(six.length >= 40 && six.at(-1).second > RIDE.seconds - 1.5, `${shape}: the last stop and the end seen`);
    for (const f of six) {
      for (const friend of ORDER) {
        assert.ok(f.sky[friend].level >= 0.35 - 1e-6, `${say(f, friend)}: its light ${f.sky[friend].level.toFixed(2)}`);
        assert.ok(wholeIn(f.sky[friend].box), `${say(f, friend)} is cut with all six`);
      }
      // and no two of them lie over each other
      for (let a = 0; a < ORDER.length; a++) for (let b = a + 1; b < ORDER.length; b++) {
        const [p, q] = [f.sky[ORDER[a]].box, f.sky[ORDER[b]].box];
        assert.ok(p[2] <= q[0] || q[2] <= p[0] || p[3] <= q[1] || q[3] <= p[1], `${shape}, ${f.second.toFixed(0)} s: ${ORDER[a]} and ${ORDER[b]} lie over each other`);
      }
    }
    // on the wide screen none of them lies behind the big photograph's place or down over the chorus line's, while the line may stand
    // (upright the photograph fills the frame's width, and the six are behind it until it has gone: before the held note)
    if (shape === 'wide') {
      const { centre, line } = layoutOf(1.6);
      for (const f of six.filter(g => g.second < SONG.held.to)) for (const friend of ORDER) {
        const b = f.sky[friend].box;
        assert.ok(b[2] <= centre[0] || b[0] >= centre[0] + centre[2] || b[3] <= centre[1] || b[1] >= centre[1] + centre[3], `${say(f, friend)} is behind the photograph's place`);
        assert.ok(b[3] <= line[1], `${say(f, friend)} is down over the line's place`);
      }
    }
    // through the held note every one of them is at its brightest
    for (const f of six.filter(g => g.second >= SONG.held.from && g.second < SONG.held.to)) for (const friend of ORDER) assert.ok(f.sky[friend].level > 0.99, `${say(f, friend)}: at its brightest in the held note`);
  }
});

test('it starts on the festival\'s last shot with no cut: at second 0 the lens is rise_above\'s within 1 cm', async () => {
  const run = await alone();
  const c = run.world.chapterState;
  const { first } = run.watched;
  assert.ok(first.second < 1e-9, 'the ride\'s first frame is the song\'s second 0');
  // rise_above (hatid.js liftCut): 4 m behind him from Mosi and 3.5 m over him, looking at the ground 10 m toward Mosi from under him
  const base = c.seventh.base;
  const [mx, mz] = c.stands.gather.mosi.at;
  const toMosi = new THREE.Vector3(mx - base.x, 0, mz - base.z).normalize();
  const egill = new THREE.Vector3(...first.root);
  const position = egill.clone().addScaledVector(toMosi, -4).add(new THREE.Vector3(0, 3.5, 0));
  const target = base.clone().addScaledVector(toMosi, 10);
  assert.ok(position.distanceTo(new THREE.Vector3(...first.camera)) < 0.01, `the lens ${first.camera} not ${position.toArray()}`);
  assert.ok(target.distanceTo(new THREE.Vector3(...first.target)) < 0.01, `its aim ${first.target} not ${target.toArray()}`);
  assert.ok(Math.abs(first.fov - 58) < 1e-6);
  // and the map's own start (a capture, a test) is the same shot
  const view = viewAt(0, 1.6);
  assert.ok(new THREE.Vector3(...view.position).add(egill).distanceTo(position) < 0.01 && new THREE.Vector3(...view.target).add(egill).distanceTo(target) < 0.01);
  // nothing jumps on the way: the lens never goes more than 0.8 m or turns more than 4 degrees in a frame
  let last = null;
  for (let t = 0; t <= RIDE.seconds; t += FRAME) {
    for (const aspect of ASPECTS) {
      const camera = lensAt(t, aspect);
      const now = { at: camera.position.clone(), turn: camera.quaternion.clone() };
      const before = last?.[aspect];
      if (before) {
        const moved = now.at.distanceTo(before.at) - (heightAt(t) - heightAt(t - FRAME));
        assert.ok(moved < 0.8 && THREE.MathUtils.radToDeg(now.turn.angleTo(before.turn)) < 4, `the lens jumps at ${t.toFixed(2)} s (${aspect})`);
      }
      (last ??= {})[aspect] = now;
    }
  }
});

test('the seventh star is 3 degrees or less across when it first comes into frame and 10 by the outro, and never changes by more than 5 % a second in frame', async () => {
  const way = skyDirection(SKY.seventh.azimuth, SKY.seventh.elevation);
  for (const aspect of ASPECTS) {
    let first = null, before = null, seenFor = 0;
    for (let t = 0; t <= RIDE.seconds; t += FRAME) {
      const star = starAt(t);
      // from the ground under him: `height` up, then `distance` along the seventh's way; Egill's place is heightAt up
      const point = way.clone().multiplyScalar(star.distance).add(new THREE.Vector3(0, star.height - heightAt(t), 0));
      const camera = lensAt(t, aspect, [0, 0, 0]);
      const radius = star.distance * Math.tan(THREE.MathUtils.degToRad(star.degrees) / 2);
      const across = THREE.MathUtils.radToDeg(2 * Math.atan(radius / point.distanceTo(camera.position)));
      const rim = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => point.clone().add(new THREE.Vector3(x, y, 0).applyQuaternion(camera.quaternion).multiplyScalar(radius)));
      const shown = rim.some(p => inside(screenOf(p.toArray(), camera), [0, 0, 1, 1]));
      if (shown) {
        seenFor += FRAME;
        first ??= { t, across };
        if (before) assert.ok(Math.abs(Math.log(across / before)) <= 0.05 * FRAME + 1e-9, `${aspect}: ${across.toFixed(2)} degrees from ${before.toFixed(2)} at ${t.toFixed(2)} s`);
        before = across;
      } else before = null;
      if (Math.abs(t - stopOf('endir').from) < FRAME / 2) {
        assert.ok(shown, `${aspect}: in frame as the outro starts`);
        assert.ok(Math.abs(across - 10) < 0.6, `${aspect}: ${across.toFixed(2)} degrees across as the outro starts`);
      }
    }
    assert.ok(first && first.across <= 3, `${aspect}: ${first?.across.toFixed(2)} degrees across when first in frame (${first?.t.toFixed(1)} s)`);
    assert.ok(seenFor > 20, `${aspect}: in frame for ${seenFor.toFixed(0)} s`);
  }
  assert.ok(Math.abs(starAt(0).degrees - 10) < 1e-9 && starAt(0).height === 0, 'as the festival left it at second 0');
  // as played: the star itself is where and as big as the map says, and its light is still on him
  const run = await alone();
  const state = run.world.chapterState.seventh.state();
  assert.ok(state.light > 0.99, 'its light on');
});

test('the moon is whole in frame while it tips its hat, wide and upright, and below the frame from the first stop on', async () => {
  const tip = BARS[2]; // the intro's third bar
  const reach = MOON.radiusDeg * (1 + MOON.hat + 0.6); // its hat lifted off its head, and a little
  for (const aspect of ASPECTS) {
    for (let t = tip; t <= tip + MOON_ACTS.tipHat; t += FRAME) {
      const camera = lensAt(t, aspect);
      const { azimuth, elevation, shown } = moonRideAt(t);
      assert.ok(shown && elevation - MOON.radiusDeg > 1, `over the sea of cloud at ${t.toFixed(2)} s (${elevation.toFixed(1)})`);
      for (const [da, de] of [[0, 0], [0, reach], [0, -MOON.radiusDeg * 1.2], [reach, 0], [-reach, 0]]) {
        const at = screenOf(skyPoint(camera, azimuth + da / Math.cos(THREE.MathUtils.degToRad(elevation)), elevation + de), camera);
        assert.ok(inside(at, [0.02, 0.02, 0.96, 0.96]), `${aspect}: the moon's ${[da, de]} at ${at?.map(v => v.toFixed(2))}, ${t.toFixed(2)} s`);
      }
    }
    // it stays behind and sinks: out of the frame, below and beside, before it is put away, and away from the first stop on
    let last = null;
    for (let t = tip + MOON_ACTS.tipHat; t <= RIDE.seconds; t += FRAME) {
      const { azimuth, elevation, shown } = moonRideAt(t);
      if (shown) { last = t; continue; }
      const camera = lensAt(t, aspect);
      for (const [da, de] of [[0, 0], [0, reach], [reach, 0], [-reach, 0]]) {
        const at = screenOf(skyPoint(camera, azimuth + da / Math.cos(THREE.MathUtils.degToRad(elevation)), elevation + de), camera);
        assert.ok(!inside(at, [0, 0, 1, 1]), `${aspect}: the moon's ${[da, de]} still in frame as it is put away (${t.toFixed(2)} s)`);
      }
      break;
    }
    assert.ok(last !== null && last < stopOf('gramedla').from, `${aspect}: put away before the first stop (${last?.toFixed(1)} s)`);
    for (let t = stopOf('gramedla').from; t <= RIDE.seconds; t += 0.25) assert.ok(!moonRideAt(t).shown, `the moon away at ${t.toFixed(1)} s`);
  }
  // as played: it tipped its hat once, on that bar, and its face is put away
  const run = await alone();
  const { everySecond } = run.watched.rides[0];
  assert.ok([0, 1, 2, 3, 8].every(k => everySecond[k].moon.hand === 'rest'), 'its hand at rest before and after');
  assert.ok([4, 5].every(k => ['hat', 'tip'].includes(everySecond[k].moon.hand)), `its hand on its hat on the intro's third bar (${everySecond[4].moon.hand}, ${everySecond[5].moon.hand})`);
  assert.ok(everySecond.slice(0, 6).every(f => f.moon.shown) && everySecond.slice(15).every(f => !f.moon.shown), 'its face is put away from the first stop on');
  assert.equal(run.world.chapterState.moon.acts.filter(act => act.kind === 'tipHat').length, 0, 'and the ride leaves the moon as it found it');
});

test('on the tile the song starts RIDE.lead s in; "Aftur" plays the same ride again; reduced motion ends on the same second with no bob', async () => {
  const run = await alone();
  const c = run.world.chapterState;
  const { chapter } = ferdin;
  assert.deepEqual([chapter.id, chapter.title, chapter.startsItself, Object.keys(chapter.lines).length, typeof chapter.startButton], ['ferdin', 'Ferðin til baka', true, 0, 'function']);
  const [one, two] = run.watched.rides;
  assert.ok(Math.abs(one.start - RIDE.lead) < 1e-9, `the song starts ${one.start} s in`);
  assert.ok(Math.abs(rideTime(100) - (one.start + 100)) < 1e-9);
  assert.equal(RIDE.fadeIn, 0.8);
  // the end card after the ride, as the party's; "Aftur" plays it again from the lift
  assert.equal(run.watched.cards, 2, 'the end card after each ride');
  assert.ok(two && two.start > one.start + RIDE.seconds, 'the ride once more');
  sameFrames(two.frames, one.frames, WATCH, 'the ride again');
  sameLog(rideLog(run, null, 1), rideLog(run, null, 0), 'the ride again');
  assert.equal(run.world.sound.elements.filter(element => !element.paused).length <= 1, true, 'one song at a time');
  assert.ok(c.chapterLog.filter(e => e.type === 'ride').length === 2);
  // the constellations' ladder, as the map has it and as played
  assert.deepEqual(LADDER, { rung: 30, side: 3, lean: 8, eye: 16, span: 20 }); // (side 15 and no lean in the plan: set by eye, the drawings clear of the photographs)
  assert.equal(VIEW.azimuth, SKY.seventh.azimuth, 'the view\'s middle is the seventh star\'s azimuth');
  assert.deepEqual(PARTS, { alive: [0, 1], name: [1, -1], wave: [-3, -2], leave: [-1, 0] });
  assert.ok(['model', 'lines'].includes(STOP_LOOK));
  ORDER.forEach((friend, k) => {
    const stop = stopOf(friend);
    // (eased over the two bars before the next stop up the ladder: her own last two bars)
    for (const t of [stop.from, (stop.from + stop.to) / 2, secondsAtBar(barAt(stop.to) - 2) - 0.01]) assert.ok(Math.abs(climbAt(t) - k) < 1e-9, `${friend}: climb ${climbAt(t)} at ${t}`);
    const mid = skyPlaceOf(friend, (stop.from + stop.to) / 2);
    assert.ok(Math.abs(mid.elevation - (VIEW.elevation + LADDER.eye)) < 1e-9 && mid.span === LADDER.span && mid.level === 1, `${friend} in her place in her stop`);
    const middle = VIEW.azimuth + LADDER.lean / Math.cos(THREE.MathUtils.degToRad(mid.elevation));
    assert.equal(Math.sign(mid.azimuth - middle), k % 2 ? -1 : 1, `${friend} on her side of the ladder`);
    // and her drawing (it lies up to `span` degrees left of her star) between the photographs, wide: 16.7 degrees either side of the middle
    const off = (mid.azimuth - VIEW.azimuth) * Math.cos(THREE.MathUtils.degToRad(mid.elevation));
    assert.ok(off < 16.7 - 2 && off - LADDER.span > -16.7, `${friend}'s drawing between the photographs (${off.toFixed(1)})`);
    for (const other of ORDER) if (other !== friend) assert.ok(skyPlaceOf(other, (stop.from + stop.to) / 2).level <= 0.35 + 1e-9, `${other} dim in ${friend}'s stop`);
    assert.ok(Math.abs(one.frames[100].sky[friend].level - skyPlaceOf(friend, one.frames[100].second).level) < 1e-6);
  });
  assert.ok(climbAt(0) === 0 && climbAt(50) > 1 && climbAt(50) < 2 && climbAt(stopOf('mosi').from) === 6 && climbAt(RIDE.seconds) === 6);
  for (let t = 0; t < RIDE.seconds; t += 0.1) assert.ok(climbAt(t + 0.1) >= climbAt(t) - 1e-9, `the climb never goes back (${t.toFixed(1)} s)`);
  // less motion: the same second, no bob (and the photographs fade in place: ferdin-photos' own test)
  const still = await calm();
  assert.equal(still.task.failed, false, String(still.task.error?.stack ?? still.task.error));
  assert.ok(Math.abs(rideLog(still, 'black')[0].at - RIDE.seconds) <= FRAME);
  const [x0, y0] = [still.watched.rides[0].everySecond[0].root, still.watched.rides[0].everySecond[0].second];
  for (const f of still.watched.rides[0].everySecond) assert.ok(Math.abs(f.root[1] - (x0[1] - heightAt(y0)) - heightAt(f.second)) < 1e-6, `no bob at ${f.second.toFixed(0)} s`);
});

// Ferðin til baka in grey (chapters/ferdin-ride.js, ferdin-stops.js, and the book tile's chapter chapters/ferdin.js): the whole ride
// locked to the owner's song, played by children of several kinds (tests/chapter-harness.mjs): one who touches nothing (and taps
// "Aftur" on the end card), one who taps the screen all over, one whose book stands open for 30 s in the first chorus, one who asks
// for less motion, one whose tablet stands upright, and captures that seek into the middle of a stop. The clock, the lyric on the
// screen, the stops' data and the photographs have their own tests (ferdin-song, ferdin-words, ferdin-stops, ferdin-photos).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import * as ferdin from '../chapters/ferdin.js';
import * as hatid from '../chapters/hatid.js';
import { playUnattended } from './chapter-harness.mjs';
import { createFakeContext, FakeMediaElement } from './fake-audio.mjs';
import { RIDE, rideTime, PATH, heightAt, viewAt, starAt, moonRideAt, lensOf, rideFrame, ENDING, endingAt, BOOK, bookAt } from '../chapters/ferdin-ride.js';
import { ORDER, STOPS, stopOf, stopAt, LADDER, VIEW, PARTS, BOWS, STOP_LOOK, climbAt, skyPlaceOf, stopState, MOSI, BELOW } from '../chapters/ferdin-stops.js';
import { BARS, sectionAt, secondsAtBar, barAt, FRAMHALD, TONES, BLACK, RIDE_SECONDS, SECONDS } from '../chapters/ferdin-score.js';
import { SONG as HATID } from '../chapters/hatid-song.js';
import { LYRICS, placeOf, textAt, wordBoxAt } from '../chapters/ferdin-words.js';
import { SONG } from '../chapters/ferdin-song.js';
import { layoutOf, wanted, photosAt, PHOTOS, riseAt } from '../chapters/ferdin-photos.js';
import { SEVENTH } from '../chapters/hatid-seventh.js';
import { SKY } from '../chapters/hatid-route.js';
import { skyDirection } from '../engine/night-sky.js';
import { MOON, MOON_ACTS } from '../engine/moon-face.js';
import { FIGURES } from '../engine/constellation-figures.js';

const FRAME = 1 / 30;
const deg = THREE.MathUtils.radToDeg;
const WATCH = [20, 21, 36, 70, 89.3, 100, 104, 124, 146, 186]; // the ride's seconds whose rideFrame is kept
const EARNED = ['k1_kambedla', 'k2_uggedla', 'k2_thorsedla', 'k4_flugedla', 'k5_sloedla', 'k6_gramedla'];
const ASPECTS = [1.6, 0.625];
const BODY = { low: -0.05, top: 1.15, side: 0.3 }; // Egill in the lifted pose round his root, metres: his boots' soles, his raised hands, his elbows (measured on the stills)
const module = { chapter: ferdin.chapter };
// (fix round 1, the owner's "Já, fela hann") the book's button and its star row while the ride runs: the page's class and level
const ROW = { on: 'ferdin-i-gangi', level: '--ferdin-bok' };
const rowOf = page => ({ on: page.body.classList.contains(ROW.on), level: page.body.style.getPropertyValue(ROW.level) });
// (Task 9) the files a run asks the network for (a sample's fetch, engine/audio/sfx.js preloadSamples), each with the scene's second
// of the run whose frame asked for it (runs that are played one at a time; node has no fetch of files, so each fails, unheard)
let fetchOwner = null;
const realFetch = globalThis.fetch;
globalThis.fetch = (url, ...rest) => {
  if (fetchOwner) (fetchOwner.seen.fetched ??= []).push({ url: String(url), at: fetchOwner.time });
  return realFetch ? realFetch(url, ...rest) : Promise.reject(new Error('no fetch here'));
};

/**
 * The tile's chapter played by `child`, with what the run sees of each ride it plays (`watched.rides[n]`): the ride's log, its
 * rideFrame at WATCH (`frames`, keyed by the second), each whole second's root, head, camera and bone scales (`everySecond`), the
 * most tap targets there were, with `sky` each drawing's box in the frame each whole second of the first ride (skyBoxes); and the
 * save as it began, the song and the ride's second while the game is held, the lyric's words seen on the page against the song after it.
 */
function playIt({ aspect = 1.6, reduced = false, child = null, pauses = [], limit = RIDE.seconds + 4, seeking = false, again = 0, sky = false, bows = false, chapterModule = module, savedWith = save => EARNED.forEach(id => save.addStar(id)), warm = false, loadDelay = 0 } = {}) {
  const seen = { saved: null, rides: [], held: [], after: null, words: [], targets: 0, cards: 0, first: null, joinBlack: 0, sync: [], songAsked: null, loadingAtStart: null, saveAtRide: null, row: { before: null, ride: [], after: null } };
  let ride = null;
  let save = null;
  // (Task 9) what the renderer was handed to build before the ride, what was drawn before it, and what the ride draws first
  const w = warm ? { handed: [], drawn: new Set(), known: null, fresh: [], firsts: [], rideStart: null, rideWarm: null } : null;
  const slow = []; // (Task 9) song files that come `loadDelay` s of the sound's clock after they are asked for, as over a network
  const played = chapterModule.chapter;
  // The festival now preloads seventhTwo during setup, before onFrame sees
  // its first chapterState. Attribute that request to this run, too.
  fetchOwner = { seen, time: 0 };
  const wrapped = { chapter: { ...played, *script(s) {
    const world = s.actor('mosi').raw.world;
    if (w) {
      world.renderer.compileAsync = root => {
        // (the tile hands its scene once the moth's model is in: a warm asked for behind the black, which the page waits for,
        // world.loading, before the tile plays; the harness plays it at once)
        const c = world.chapterState;
        const behind = Boolean(c?.rideWarm && !c.rideWarm.done && c.rideWarm.at < (c.rideStart ?? Infinity));
        w.handed.push({ at: s.time, behind, keys: new Set(drawables(root).map(shaderOf)) });
        return Promise.resolve(root);
      };
    }
    if (world.sound) {
      const elements = world.sound.elements;
      world.sound.createElement = () => {
        const element = new FakeMediaElement({ duration: 220 });
        Object.defineProperty(element, 'src', {
          get() { return this.address; },
          set(value) {
            this.address = String(value);
            this.asked = s.time;
            if (/risaedlu-skogur/.test(this.address)) seen.songAsked ??= s.time;
            if (loadDelay > 0) slow.push({ element, at: world.sound.context.currentTime + loadDelay });
            else this.load();
          },
        });
        elements.push(element);
        return element;
      };
    }
    return yield* played.script.call(this, s);
  } } };
  return playUnattended(wrapped, {
    seeking, limit, shaped: true, aspect, reduced, pauses, audio: createFakeContext({ state: 'running' }),
    savedWith: made => { save = made; savedWith?.(made); seen.saved = JSON.stringify(made.get()); },
    onFrame(frame) {
      const { world, t, pointer } = frame;
      const c = world.chapterState;
      for (const item of slow.filter(e => world.sound.context.currentTime >= e.at - 1e-9)) {
        slow.splice(slow.indexOf(item), 1);
        item.element.load();
      }
      if (!c) return;
      fetchOwner = { seen, time: c.s.time };
      seen.loadingAtStart ??= { size: world.loading?.size ?? 0, at: c.s.time };
      if (c.rideStart == null) seen.beforeRide = { camera: world.camera.position.toArray(), at: c.s.time };
      if (c.rideStart == null) seen.row.before = rowOf(world.page);
      // (Task 9) the festival into the ride: the black from his lift to the ride's own fade-in after the hand
      if (c.lifted && (c.rideStart == null || c.s.time <= c.rideStart + RIDE.fadeIn) && seen.rides.length === 0) seen.joinBlack = Math.max(seen.joinBlack, frame.ui.fadeLevel);
      if (w) {
        const riding = c.rideStart != null && c.ride;
        if (!riding && seen.rides.length === 0) for (const o of visibleDrawables(world.scene)) w.drawn.add(shaderOf(o));
        if (riding) {
          // what the ride draws, each shader the first time; held against what was built once the run is over (a warm asked for
          // behind the black is the page's to wait for, however late in the harness's frames it was handed)
          w.rideStart ??= c.rideStart;
          w.rideWarm ??= c.rideWarm ? { at: c.rideWarm.at, done: c.rideWarm.done } : null;
          for (const o of visibleDrawables(world.scene)) {
            const key = shaderOf(o);
            if (!w.firsts.some(f => f.key === key)) w.firsts.push({ key, name: o.name, ride: seen.rides.length, second: c.s.time - c.rideStart });
          }
        }
      }
      if (c.rideStart == null) return;
      const second = c.s.time - c.rideStart;
      if (ride && ride.start === c.rideStart && !c.ride && ride.black == null) {
        ride.black = frame.ui.fadeLevel; // the ride just over
        ride.after = { overlay: world.page.body.findAll(e => String(e.className ?? '').split(' ').some(name => name.startsWith('ferdin'))).length, opened: frame.book.opened.length, save: JSON.stringify(save.get()) };
      }
      if (!ride || ride.start !== c.rideStart) {
        ride = { start: c.rideStart, log: c.rideLog, frames: {}, everySecond: [], scales: null };
        seen.rides.push(ride);
        if (seen.rides.length === 1) seen.saveAtRide = JSON.stringify(save.get());
      }
      // (fix round 1) the book's row on the page, each frame of the first ride and on the first frame after it
      if (seen.rides.length === 1 && c.ride) seen.row.ride.push({ second, ...rowOf(world.page) });
      else if (seen.rides.length === 1 && !seen.row.after) seen.row.after = { ...rowOf(world.page), opened: frame.book.opened.length };
      // (Task 9) the song against the ride's clock as it starts
      if (seen.rides.length === 1 && c.ride && second <= 12) {
        const element = world.sound.elements.filter(e => /risaedlu-skogur/.test(e.src)).at(-1) ?? null;
        for (const at of [0.5, 1, 2, 5, 10]) {
          if (second >= at - 1e-6 && !seen.sync.some(e => e.at === at)) seen.sync.push({ at, second, position: c.rideSong?.position ?? null, current: element?.currentTime ?? null, paused: element?.paused ?? null, asked: element?.asked ?? null });
        }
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
            all: bows && seen.rides.length === 1 ? allScales(world) : null, // (Task 6) every bone of all eight
          });
        }
        if (bows && seen.rides.length === 1) (ride.bows ??= []).push(bowFrame(c, world, second));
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
  }).then(run => {
    if (w && w.rideStart != null) {
      w.known = new Set([...w.drawn, ...w.handed.filter(h => h.at < w.rideStart || h.behind).flatMap(h => [...h.keys])]);
      w.fresh = w.firsts.filter(f => !w.known.has(f.key));
    }
    return { ...run, watched: seen, warm: w };
  });
}

// (Task 9, as tests/hatid.test.mjs has it) what a shader is made of, as three keys its program: the kind of object and each
// material's type and patch (its own source for a ShaderMaterial), its maps and colours; not its name
const shaderOf = o => [o.isInstancedMesh && 'instanced', o.isSkinnedMesh && 'skinned', o.isPoints && 'points', o.isSprite && 'sprite',
  o.geometry?.morphAttributes?.position?.length && 'morphs',
  ...[o.material].flat().filter(Boolean).map(m => (m.isShaderMaterial ? `${m.type} ${m.vertexShader} ${m.fragmentShader}` : m.type)
    + ` ${m.customProgramCacheKey?.() ?? ''} ${Boolean(m.vertexColors)} ${Boolean(m.map)} ${Boolean(m.emissiveMap)} ${m.fog}`)].filter(Boolean).join(' / ');
const isDrawable = o => o.isMesh || o.isPoints || o.isLine || o.isSprite;
const drawables = root => { const out = []; root.traverse(o => { if (isDrawable(o)) out.push(o); }); return out; };
/** What the renderer would draw: drawables whose every ancestor is shown (and whose material is). */
const visibleDrawables = root => { const out = []; root.traverseVisible(o => { if (isDrawable(o) && [o.material].flat().some(m => m && m.visible !== false)) out.push(o); }); return out; };

/** (Task 6) Every bone's scale of all eight: { who: [x, y, z, ...] }. */
function allScales(world) {
  const out = {};
  for (const who of ['egill', 'mosi', ...ORDER]) {
    const scales = [];
    world.actors.get(who)?.model.traverse(o => { if (o.isBone) scales.push(o.scale.x, o.scale.y, o.scale.z); });
    out[who] = scales;
  }
  return out;
}
const boneOf = (actor, name) => { let found = null; actor.model.traverse(o => { if (!found && o.isBone && o.name === name) found = o; }); return found; };
/**
 * (Task 6) What a frame of the bows is, as the world has it: each friend's root and head (world), the turn of Grameðla's jaw,
 * Slóeðla's head and Uggeðla's spine (each a world quaternion), the stop's friend's drawing (her star, every point's middle, her
 * light beyond her stars), Egill's heading and his wave clips' weights, and his head on the screen with the stop's friend's star.
 */
function bowFrame(c, world, second) {
  const out = { second, state: c.ride.bows?.state?.() ?? null, roots: {}, heads: {}, turns: {} };
  for (const who of ORDER) {
    const actor = world.actors.get(who);
    out.roots[who] = actor.root.position.toArray();
    out.heads[who] = boneOf(actor, 'Head').getWorldPosition(new THREE.Vector3()).toArray();
  }
  for (const [who, bone] of [['gramedla', 'Jaw'], ['sloedla', 'Head'], ['uggedla', 'Spine'], ['uggedla', 'Jaw']]) out.turns[`${who} ${bone}`] = boneOf(world.actors.get(who), bone).getWorldQuaternion(new THREE.Quaternion()).toArray();
  const friend = stopAt(second).stop.friend ?? null;
  if (friend) {
    const points = c.figures.drawingOf(friend);
    out.drawing = { friend, star: c.figures.starOf(friend), middle: middleOf(points), points, shine: c.figures.shineOf(friend) };
    world.camera.updateMatrixWorld(true);
    const egill = world.actors.get('egill');
    const at = p => { const v = skyDirection(p.azimuth, p.elevation).multiplyScalar(500).add(world.camera.position).project(world.camera); return [(v.x + 1) / 2, (1 - v.y) / 2]; };
    const head = egill.headPosition(new THREE.Vector3()).project(world.camera);
    out.screen = { head: [(head.x + 1) / 2, (1 - head.y) / 2], star: at(out.drawing.star), middle: at(out.drawing.middle) };
  }
  const egill = world.actors.get('egill');
  const weight = name => { const action = egill.mixer.existingAction(egill.clips.get(name)); return action && action.isScheduled() ? action.getEffectiveWeight() : 0; };
  // his heading from his root's turn (actor.heading reads the turn as Euler angles, which fold past 90 degrees)
  const ahead = new THREE.Vector3(1, 0, 0).applyQuaternion(egill.root.getWorldQuaternion(new THREE.Quaternion()));
  out.egill = { heading: deg(Math.atan2(ahead.z, ahead.x)), wave: weight('wave'), waveLeft: weight('waveLeft') };
  // (Task 7) Egill's head (its face's way down from level, degrees) and his body's reach round his root (in his root's frame);
  // Mosi's root and head; the sky's light; each drawing's light and breath; and on the screen Mosi's, Egill's and the spot's boxes
  out.egill.down = faceDown(egill);
  out.egill.reach = reachOf(egill);
  const mosi = world.actors.get('mosi');
  out.mosi = { root: mosi.root.position.toArray(), head: boneOf(mosi, 'Head').getWorldQuaternion(new THREE.Quaternion()).toArray(), neck: boneOf(mosi, 'Neck').getWorldQuaternion(new THREE.Quaternion()).toArray() };
  const ride = c.ride.state();
  out.shine = ride.shine;
  out.aurora = ride.aurora;
  out.sky = Object.fromEntries(ORDER.map(f => [f, { level: ride.sky[f].level, breath: ride.sky[f].breath }]));
  out.dance = ride.dance ?? null;
  out.spot = ride.spot ?? null;
  // (Task 8) the ending: its light and its word as the ride says, and as the page has them; the moth and Egill
  out.light = ride.light ?? null;
  out.word = ride.word ?? null;
  const page = cls => c.ride.element?.findAll?.(e => e.classList.contains(cls))?.[0] ?? null;
  out.page = { light: page('ferdin-birta')?.style.opacity ?? null, word: page('ferdin-framhald')?.style.opacity ?? null, text: page('ferdin-framhald')?.textContent ?? null };
  out.moth = c.moth?.at?.toArray?.() ?? null;
  out.root = world.actors.get('egill').root.position.toArray();
  const stop = stopAt(second).stop.id;
  if (stop === 'mosi' || stop === 'sporin') {
    world.camera.updateMatrixWorld(true);
    out.view = { el: deg(Math.asin(new THREE.Vector3(0, 0, -1).applyQuaternion(world.camera.quaternion).y)) };
    out.boxes = { mosi: screenBox(bonePoints(mosi, 0.5), world.camera), egill: screenBox(bonePoints(egill, 0.12), world.camera) };
    if (ride.spot?.at) out.boxes.spot = screenBox([ride.spot.at], world.camera);
  }
  if (stop === 'allir') out.figures = Object.fromEntries(ORDER.map(f => [f, c.figures.drawingOf(f).map(p => [p.azimuth, p.elevation])]));
  return out;
}
/** (Task 7) How far down his face looks, degrees: the head's own forward (its rest pose's way ahead of him) below level. */
function faceDown(actor) {
  const head = boneOf(actor, 'Head');
  const q = head.getWorldQuaternion(new THREE.Quaternion());
  const rest = (actor.__faceAxis ??= (() => {
    // the head's own axis that points most nearly ahead of him (his heading) as he stands: read once
    const ahead = new THREE.Vector3(1, 0, 0).applyQuaternion(actor.root.getWorldQuaternion(new THREE.Quaternion()));
    const inv = q.clone().invert();
    return ahead.applyQuaternion(inv).normalize();
  })());
  const face = rest.clone().applyQuaternion(q);
  return deg(Math.asin(Math.max(-1, Math.min(1, -face.y))));
}
/** (Task 7) His bones' reach round his root, in his root's frame: { low, top, side } in metres. */
function reachOf(actor) {
  actor.root.updateMatrixWorld(true);
  const inv = actor.root.matrixWorld.clone().invert();
  const r = { low: Infinity, top: -Infinity, side: 0 };
  const v = new THREE.Vector3();
  actor.model.traverse(o => {
    if (!o.isBone) return;
    o.getWorldPosition(v).applyMatrix4(inv);
    r.low = Math.min(r.low, v.y); r.top = Math.max(r.top, v.y); r.side = Math.max(r.side, Math.abs(v.x), Math.abs(v.z));
  });
  return r;
}
/** (Task 7) Every bone of an actor in the world, and points `pad` m round each (his body's flesh round its bones). */
function bonePoints(actor, pad) {
  const out = [];
  actor.model.traverse(o => {
    if (!o.isBone) return;
    const p = o.getWorldPosition(new THREE.Vector3());
    for (const [x, y, z] of [[0, 0, 0], [pad, 0, 0], [-pad, 0, 0], [0, pad, 0], [0, -pad, 0], [0, 0, pad], [0, 0, -pad]]) out.push(p.clone().add(new THREE.Vector3(x, y, z)));
  });
  return out;
}
/** (Task 7) The box round points on the screen, [x0, y0, x1, y1] in fractions from the top left (null with one behind the lens). */
function screenBox(points, camera) {
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const point of points) {
    const v = (point.isVector3 ? point.clone() : new THREE.Vector3(...point)).project(camera);
    if (v.z >= 1) return null;
    const x = (v.x + 1) / 2, y = (1 - v.y) / 2;
    box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y);
  }
  return box;
}
/** The middle of a drawing's points on the sky (their mean way). */
function middleOf(points) {
  const v = new THREE.Vector3();
  for (const p of points) v.add(skyDirection(p.azimuth, p.elevation));
  v.normalize();
  return { azimuth: THREE.MathUtils.radToDeg(Math.atan2(v.z, v.x)), elevation: THREE.MathUtils.radToDeg(Math.asin(v.y)) };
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
/** (Task 8) A drawing fading below is seen while its light is this or more (the dim of the others in a stop is 0.35). */
const SEEN = 0.15;
const wholeIn = box => Boolean(box) && box[0] >= EDGE && box[1] >= EDGE && box[2] <= 1 - EDGE && box[3] <= 1 - EDGE;

const once = new Map();
const play = (name, make) => {
  if (!once.has(name)) once.set(name, make());
  return once.get(name);
};
/** Untouched, and "Aftur" once: the ride twice (the tests of the untouched ride look at the first). */
const alone = () => play('alone', () => playIt({ again: 1, limit: 2 * RIDE.seconds + 12, sky: true, bows: true, warm: true }));
/** (Task 9) The tile opened by its address on a save that has nothing (the festival not seen), its song's file slow to come. */
const bare = () => play('bare', () => playIt({ savedWith: () => {}, loadDelay: 3 }));
/** (Task 9) The festival untouched from its start through the ride to the book, its song files 5 s slow to come. */
const festival = () => play('festival', () => playIt({ chapterModule: hatid, limit: 700 + Math.ceil(RIDE.seconds) + 6, warm: true, loadDelay: 5 }));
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
const tall = () => play('tall', () => playIt({ aspect: 0.625, sky: true, bows: true })); // the tablet upright
/** A capture at the tile's second `t` (?chapter=ferdin&t=): the harness steps whole frames, so the frame the page's seek ends on. */
const seekTo = t => playIt({ seeking: true, limit: (Math.round(t * 30) - 0.5) / 30 });

const rideLog = (run, type, n = 0) => run.watched.rides[n].log.filter(e => !type || e.type === type);
const near = (a, b, eps) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= eps);
/**
 * `placed` (Task 9, the festival against the tile): metres a friend may stand from the tile's place for her (the festival walks her
 * there, the tile sets her there; she may face up to 2 degrees otherwise, as her turn there ended); her bones are then held in her
 * own root's frame, and only the stop's own friend's (no other is taken: they stand as the festival or the tile left them).
 */
function sameFrame(a, b, what, { placed = 0 } = {}) {
  assert.ok(a && b, `${what}: both frames`);
  assert.equal(a.stop, b.stop, `${what}: the stop`);
  assert.ok(near(a.egill, b.egill, 1e-6), `${what}: Egill at ${a.egill} not ${b.egill}`);
  for (const key of ['position', 'target']) assert.ok(near(a.camera[key], b.camera[key], 1e-6), `${what}: the camera's ${key} ${a.camera[key]} not ${b.camera[key]}`);
  assert.ok(Math.abs(a.camera.fov - b.camera.fov) < 1e-6, `${what}: the lens`);
  for (const friend of ORDER) {
    const [p, q] = [a.sky[friend], b.sky[friend]];
    assert.ok(Math.abs(p.azimuth - q.azimuth) < 1e-6 && Math.abs(p.elevation - q.elevation) < 1e-6 && Math.abs(p.level - q.level) < 1e-6, `${what}: ${friend}'s drawing at ${JSON.stringify(p)} not ${JSON.stringify(q)}`);
  }
  // (placed: only the stop's own friend, whom the ride takes and whose drawing follows her bones; the others stand far below as
  // the festival or the tile left them, their drawings stars)
  for (const friend of ORDER.filter(f => !placed || f === a.stop)) for (const bone of ['Head', 'Neck', 'Tail1']) {
    let [p, q] = [a.bones?.[friend]?.[bone], b.bones?.[friend]?.[bone]];
    if (placed && p && q) {
      const [r, t] = [a.roots[friend], b.roots[friend]];
      assert.ok(Math.hypot(r[0] - t[0], r[1] - t[1], r[2] - t[2]) <= placed, `${what}: ${friend} stands at ${r} not ${t}`);
      const turned = ((((r[3] - t[3]) % 360) + 540) % 360) - 180;
      assert.ok(Math.abs(turned) <= 2, `${what}: ${friend} faces ${r[3]} not ${t[3]}`);
      [p, q] = [a.local[friend][bone], b.local[friend][bone]];
    }
    assert.ok(p && q && near(p, q, 1e-4), `${what}: ${friend}'s ${bone} at ${p} not ${q}${placed ? ` round her root (${a.roots[friend]} and ${b.roots[friend]})` : ''}`);
  }
  assert.deepEqual(a.shine, b.shine, `${what}: the drawing's light`);
  assert.deepEqual(rounded(a.text), rounded(b.text), `${what}: the lyric`);
  assert.deepEqual(rounded(a.photos), rounded(b.photos), `${what}: the photographs`);
}
/** Numbers to 1e-6 (a second reached by another clock differs in its last bits). */
const rounded = x => JSON.parse(JSON.stringify(x ?? null, (k, v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v)));
function sameFrames(a, b, seconds, what, options) {
  for (const second of seconds) sameFrame(a[second], b[second], `${what} at ${second} s`, options);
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
  // (Task 7, the owner's "Já, nafnið birtist": Mosi's name in his stop as the friends' in theirs)
  assert.deepEqual(rideLog(run, 'name').map(e => e.text), ['Grameðla', 'Slóeðla', 'Flugeðla', 'Þórseðla', 'Uggeðla', 'Kambeðla', 'Mosi']);
  rideLog(run, 'name').forEach((e, i) => { const stop = stopOf([...ORDER, 'mosi'][i]); assert.ok(e.at > stop.from && e.at < stop.to, `${e.text} in its own stop`); });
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
    // (Task 8) from BELOW.from they fade below (down the sky and out): whole in the frame while they can still be seen (SEEN)
    assert.ok(everySecond.at(-1).second > RIDE.seconds - 1.5, `${shape}: the end seen`);
    for (const f of everySecond.filter(g => g.second >= BELOW.from)) for (const friend of ORDER) {
      if (f.sky[friend].level >= SEEN) assert.ok(wholeIn(f.sky[friend].box), `${say(f, friend)} is cut at its light ${f.sky[friend].level.toFixed(2)} as it fades below`);
    }
    const six = everySecond.filter(f => f.second >= together && f.second < BELOW.from);
    assert.ok(six.length >= 25, `${shape}: the last stop and the outro's first bar seen`);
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

test('the seventh star is 3 degrees or less across when it first comes into frame and 10 by the outro, and never changes by more than 5 % a second in frame before the outro (where it grows to fill the frame: Task 8\'s test)', async () => {
  const way = skyDirection(SKY.seventh.azimuth, SKY.seventh.elevation);
  for (const aspect of ASPECTS) {
    let first = null, before = null, seenFor = 0;
    for (let t = 0; t <= RIDE.seconds; t += FRAME) {
      const star = starAt(t, aspect);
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
        if (before && t < stopOf('endir').from) assert.ok(Math.abs(Math.log(across / before)) <= 0.05 * FRAME + 1e-9, `${aspect}: ${across.toFixed(2)} degrees from ${before.toFixed(2)} at ${t.toFixed(2)} s`);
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

// -----------------------------------------------------------------------------------------------
// Task 6: each stop comes alive, the six bows as lines of light (the owner's "Bara línurnar"), and Egill's answer.

/** The untouched ride's bow frames (every frame of the first ride). */
const bowFrames = async () => (await alone()).watched.rides[0].bows;
/** The bow frame nearest a second. */
async function frameAt(t) {
  const frames = await bowFrames();
  return frames.reduce((best, f) => (Math.abs(f.second - t) < Math.abs(best.second - t) ? f : best));
}
const quatAngle = (a, b) => deg(new THREE.Quaternion(...a).angleTo(new THREE.Quaternion(...b)));
const inStop = (frames, friend) => frames.filter(f => f.second >= stopOf(friend).from && f.second < stopOf(friend).to);
const inBars = (frames, friend, [from, to]) => {
  const at = bar => secondsAtBar(barAt(stopOf(friend).from) + bar);
  return frames.filter(f => f.second >= at(from) && f.second < at(to));
};
const BARS_OF = friend => barAt(stopOf(friend).to) - barAt(stopOf(friend).from);
/** Degrees between two sky places. */
const apart = (a, b) => deg(skyDirection(a.azimuth, a.elevation).angleTo(skyDirection(b.azimuth, b.elevation)));

test('each of the six bows in her own stop, after her name has come and before Egill waves', async () => {
  const run = await alone();
  const frames = await bowFrames();
  assert.ok(frames.length > RIDE.seconds * 25, `${frames.length} frames seen`);
  for (const friend of ORDER) {
    const name = rideLog(run, 'name').find(e => e.text === stopOf(friend).name);
    const mine = inStop(frames, friend);
    const rising = mine.filter(f => f.state.bow > 0 && f.state.bow < 1);
    assert.ok(rising.length > 30, `${friend}: her bow seen rising (${rising.length} frames)`);
    assert.ok(rising[0].second >= name.at - 1e-6 || rising[0].second >= secondsAtBar(barAt(stopOf(friend).from) + BOWS[friend].bars[0]) - FRAME, `${friend}: after her name`);
    const wave = secondsAtBar(barAt(stopOf(friend).to) + PARTS.wave[0]);
    assert.ok(rising.at(-1).second < wave, `${friend}: before Egill waves`);
    assert.ok(mine.every((f, k) => k === 0 || f.state.bow >= mine[k - 1].state.bow - 1e-9), `${friend}: once`);
    assert.ok(mine.every(f => f.state.friend === friend), `${friend}: hers alone`);
    // her drawing follows her bones while she is alive, and is stars again (her traced pose) as she leaves
    assert.ok(mine.some(f => f.state.live > 0.99) && mine.at(-1).state.live < 0.05, `${friend}: alive and stars again`);
  }
});

test('Þórseðla\'s head is at its lowest as "lyftir haus" begins and at its full height when it ends, and her drawing\'s head with it', async () => {
  const head = async t => { const f = await frameAt(t); return f.heads.thorsedla[1] - f.roots.thorsedla[1]; };
  assert.ok((await head(88.6)) < (await head(84.2)) - 3 && (await head(88.6)) <= (await head(88.0)) + 0.05, `down by 88.70 (${(await head(84.2)).toFixed(2)}, ${(await head(88.0)).toFixed(2)}, ${(await head(88.6)).toFixed(2)})`);
  assert.ok((await head(91.88)) >= 0.95 * (await head(84.2)) && (await head(91.88)) >= (await head(90.5)), `up by 91.88 (${(await head(90.5)).toFixed(2)}, ${(await head(91.88)).toFixed(2)})`);
  // as drawn: her own star (her eye) comes down the sky by more than a quarter of her drawing's span, and back up
  const star = async t => (await frameAt(t)).drawing.star.elevation;
  assert.ok((await star(84.2)) - (await star(88.6)) > 5, `her drawing's head down (${(await star(84.2)).toFixed(1)} to ${(await star(88.6)).toFixed(1)})`);
  assert.ok((await star(91.88)) - (await star(88.6)) > 6, `and up (${(await star(91.88)).toFixed(1)})`);
});

test('Flugeðla flies once round Egill: her drawing goes round him on the screen, every side of him, and is back where she began', async () => {
  const frames = inBars(await bowFrames(), 'flugedla', BOWS.flugedla.bars);
  assert.ok(frames.length > 200);
  let turned = 0, last = null;
  const sides = new Set();
  for (const f of frames) {
    const [hx, hy] = f.screen.head, [mx, my] = f.screen.middle;
    const a = Math.atan2(-(my - hy), mx - hx);
    if (last !== null) turned += Math.atan2(Math.sin(a - last), Math.cos(a - last));
    last = a;
    sides.add(mx < hx - 0.02 ? 'left' : mx > hx + 0.02 ? 'right' : 'middle');
    if (my < hy - 0.05) sides.add('over'); else if (my > hy - 0.12) sides.add('low');
  }
  assert.ok(Math.abs(Math.abs(deg(turned)) - 360) < 40, `round him once (${deg(turned).toFixed(0)} degrees)`);
  for (const side of ['left', 'right', 'over', 'low']) assert.ok(sides.has(side), `${side} of him (${[...sides]})`);
  assert.ok(apart(frames[0].drawing.star, frames.at(-1).drawing.star) < 1, 'back where she began');
  // her model stays on the top (only her lines fly) and her wings beat: her drawing changes shape through the lap
  assert.ok(frames.every(f => near(f.roots.flugedla, frames[0].roots.flugedla, 1e-6)), 'her model on its stand');
});

test('Kambeðla\'s plates light from her head back, a row a beat, and all are lit when Egill waves', async () => {
  const frames = inStop(await bowFrames(), 'kambedla');
  const plateRows = frames.find(f => f.state.rows)?.state.rows;
  assert.ok(plateRows && plateRows.length >= 6, 'her plates in rows');
  const firsts = plateRows.map((row, r) => frames.find(f => row.every(i => (f.drawing.shine.points?.[i] ?? 0) > 0.5))?.second);
  assert.ok(firsts.every(Number.isFinite), `every row lit (${firsts.map(s => s?.toFixed(2))})`);
  const beat = 60 / SONG.bpm;
  for (let r = 1; r < firsts.length; r++) assert.ok(Math.abs(firsts[r] - firsts[r - 1] - beat) < 2 * FRAME, `row ${r} lights ${(firsts[r] - firsts[r - 1]).toFixed(3)} s after row ${r - 1}`);
  // from her head back: the first row's points lie nearer her own star than the last's
  const first = frames.find(f => f.second >= firsts[0]);
  const far = row => row.reduce((sum, i) => sum + apart(first.drawing.points[i], first.drawing.star), 0) / row.length;
  assert.ok(far(plateRows[0]) < far(plateRows.at(-1)), 'from her head back');
  for (const f of inBars(frames, 'kambedla', [BARS_OF('kambedla') + PARTS.wave[0], BARS_OF('kambedla') + PARTS.wave[1]])) {
    assert.ok(plateRows.every(row => row.every(i => f.drawing.shine.points[i] > 0.9)), `all lit as Egill waves (${f.second.toFixed(2)} s)`);
  }
});

test('Grameðla\'s jaws open and Slóeðla\'s crest lifts, as lines that brighten, and neither is heard', async () => {
  const run = await alone();
  const frames = await bowFrames();
  const opened = Math.max(...inStop(frames, 'gramedla').map(f => quatAngle(f.turns['gramedla Jaw'], inStop(frames, 'gramedla')[0].turns['gramedla Jaw'])));
  assert.ok(opened >= 20, `her jaw turned ${opened.toFixed(1)} degrees`);
  const lifted = Math.max(...inStop(frames, 'sloedla').map(f => quatAngle(f.turns['sloedla Head'], inStop(frames, 'sloedla')[0].turns['sloedla Head'])));
  assert.ok(lifted >= 12, `her head and crest up ${lifted.toFixed(1)} degrees`);
  // as drawn: Grameðla's head brightens with the roar and its light goes out from her jaws; Slóeðla's crest brightens and her notes rise
  const roar = inStop(frames, 'gramedla').filter(f => (f.drawing.shine.glints ?? []).length >= 3);
  assert.ok(roar.length > 20 && roar.some(f => Math.max(...(f.drawing.shine.points ?? [0])) > 0.8), 'her roar as light');
  const notes = inStop(frames, 'sloedla').filter(f => (f.drawing.shine.glints ?? []).some(g => g.what === 'note'));
  assert.ok(notes.length > 40, 'her horn\'s notes as light');
  for (const friend of ['gramedla', 'sloedla']) {
    const { from, to } = stopOf(friend);
    const start = run.watched.rides[0].start;
    assert.deepEqual(run.soundLog.filter(e => e.at >= start + from && e.at < start + to).map(e => e.name), [], `nothing heard in ${friend}'s stop`);
  }
});

test('Uggeðla\'s sail waves and the fish ends in her jaws', async () => {
  const frames = inStop(await bowFrames(), 'uggedla');
  const spine = frames.map(f => quatAngle(f.turns['uggedla Spine'], frames[0].turns['uggedla Spine']));
  assert.ok(Math.max(...spine) > 5, `her back turns as her sail waves (${Math.max(...spine).toFixed(1)})`);
  // as drawn: her sail's lines brighten in a wave along it
  assert.ok(frames.some(f => (f.drawing.shine.points ?? []).some(v => v > 0.7)), 'her sail lit');
  const fish = frames.map(f => ({ f, g: (f.drawing.shine.glints ?? []).find(g => g.what === 'fish') })).filter(x => x.g);
  assert.ok(fish.length > 30, `the fish seen (${fish.length} frames)`);
  const first = fish[0], end = fish.at(-1);
  const jaw = frames.find(f => f.state.jaw !== undefined)?.state.jaw;
  assert.ok(Number.isInteger(jaw), 'her jaw\'s point');
  const at = ({ f, g }) => g.sky ?? (g.point < 0 ? f.drawing.star : f.drawing.points[g.point]); // a glint on the sky, or on a point of her drawing
  assert.ok(apart(at(first), first.f.drawing.points[jaw]) > 6, `it leaps from away from her (${apart(at(first), first.f.drawing.points[jaw]).toFixed(2)} degrees off)`);
  assert.ok(apart(at(end), end.f.drawing.points[jaw]) < 1.5, `and ends in her jaws (${apart(at(end), end.f.drawing.points[jaw]).toFixed(2)} degrees off)`);
  const jawOpen = Math.max(...frames.map(f => quatAngle(f.turns['uggedla Jaw'], frames[0].turns['uggedla Jaw'])));
  assert.ok(jawOpen > 15, `her jaws open for it (${jawOpen.toFixed(1)})`);
});

test('Egill turns to each friend and waves, with the hand on her side', async () => {
  const frames = await bowFrames();
  for (const friend of ORDER) {
    const waving = inBars(frames, friend, [BARS_OF(friend) + PARTS.wave[0] + 0.35, BARS_OF(friend) + PARTS.wave[1] - 0.2]);
    assert.ok(waving.length > 20, friend);
    const side = waving[0].drawing.middle.azimuth > VIEW.azimuth ? 'wave' : 'waveLeft';
    for (const f of waving) {
      const off = ((f.egill.heading - f.drawing.middle.azimuth) % 360 + 540) % 360 - 180;
      assert.ok(Math.abs(off) <= 25, `${friend} at ${f.second.toFixed(2)} s: he faces ${f.egill.heading.toFixed(0)}, her drawing's middle at ${f.drawing.middle.azimuth.toFixed(0)}`);
    }
    assert.ok(waving.some(f => f.egill[side] > 0.95), `${friend}: his ${side} clip`);
    assert.ok(waving.every(f => f.egill[side === 'wave' ? 'waveLeft' : 'wave'] < 1e-6), `${friend}: not the other hand`);
    // and back to the lens before she is stars again
    const leaving = inBars(frames, friend, [BARS_OF(friend) + PARTS.leave[0], BARS_OF(friend)]);
    assert.ok(leaving.every(f => f.egill.wave + f.egill.waveLeft < 1e-6), `${friend}: his hand down as she leaves`);
  }
});

test('no bone is ever scaled: every bone of all eight is (1, 1, 1) at every second of the ride', async () => {
  for (const frame of (await alone()).watched.rides[0].everySecond) for (const [who, scales] of Object.entries(frame.all)) assert.ok(scales.length > 10 && scales.every(v => Math.abs(v - 1) < 1e-6), `${who} at ${frame.second.toFixed(0)} s`);
});

test('one big friend at a time: never two of the six off the top, and each is back at her stand before the next stop', async () => {
  const frames = await bowFrames();
  const home = frames[0].roots;
  for (const f of frames) {
    for (const who of ORDER) assert.ok(near(f.roots[who], home[who], 1e-6), `${who} off her stand at ${f.second.toFixed(2)} s`);
    // only the stop's own friend's drawing follows her bones; every other is stars (her traced pose)
    if (f.state) assert.ok(Object.entries(f.state.lives ?? {}).every(([who, live]) => who === f.state.friend || live === 0), `${f.second.toFixed(2)} s: ${JSON.stringify(f.state.lives)}`);
  }
  for (const friend of ORDER) {
    const next = frames.find(f => f.second >= stopOf(friend).to);
    assert.ok(next && next.state.lives[friend] === 0, `${friend} stars again by the next stop`);
  }
});

test('?t= in the middle of a bow is the bow playback shows: 20, 36, 70, 89.3, 104, 124 s', async () => { // Review Focus 5
  for (const second of [20, 36, 70, 89.3, 104, 124]) {
    const sought = await seekTo(rideTime(second));
    assert.equal(sought.task.failed, false, String(sought.task.error?.stack ?? sought.task.error));
    sameFrame(rideFrame(sought.world.chapterState), (await alone()).watched.rides[0].frames[second], `${second} s`);
  }
});

// -----------------------------------------------------------------------------------------------
// Task 7: the tracks, Mosi's stop (the lens looks down at him on the top, "Hendur upp!", his name), and all six together.

const bar = (id, n) => secondsAtBar(barAt(stopOf(id).from) + n);
const FLASH = 0.2; // a light up and down again by this much (of its full light) is a flash
const TWIRL = 35; // degrees each drawing turns through at least with all six (a twist: DANCE_TWIST each way)
const meetsBox = (a, b) => Boolean(a && b) && a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const rectBox = ([x, y, w, h]) => [x, y, x + w, y + h];
const insideBox = (a, b) => Boolean(a) && a[0] >= b[0] && a[1] >= b[1] && a[2] <= b[2] && a[3] <= b[3];
const f3 = box => box?.map(v => v.toFixed(3)).join(' ') ?? 'none';
/** The visible words' boxes of the lyric at a second, on a screen of that shape. */
const wordsAt = (second, aspect) => textAt(second, aspect).flatMap(state => {
  const place = placeOf(state.id, aspect);
  return state.words.map((w, i) => (w.o * state.opacity > 0.03 ? { text: `${state.id} "${place.words[i].text}"`, box: wordBoxAt(place, state, i) } : null)).filter(Boolean);
});

test('at the tracks no name shows and no drawing is brighter than at rest; Egill\'s head is turned down 20 degrees or more from the second photograph on', async () => {
  const run = await alone();
  const tracks = stopOf('sporin');
  assert.deepEqual(rideLog(run, 'name').filter(e => e.at >= tracks.from && e.at < tracks.to), [], 'no name at the tracks');
  const frames = inStop(await bowFrames(), 'sporin');
  for (const f of frames) for (const friend of ORDER) {
    assert.ok(f.sky[friend].level <= 0.35 + 1e-6 && f.sky[friend].breath === 0, `${friend} at ${f.second.toFixed(2)} s: ${JSON.stringify(f.sky[friend])}`);
  }
  assert.ok(frames.every(f => !f.drawing), 'no drawing alive');
  const second = riseAt(PHOTOS.find(p => p.id === 'sporin-2'));
  const before = frames.find(f => f.second >= tracks.from + 1).egill.down;
  const looking = frames.filter(f => f.second >= second + 0.8 && f.second < bar('sporin', barAt(tracks.to) - barAt(tracks.from) - 1));
  assert.ok(looking.length > 150, `${looking.length} frames`);
  for (const f of looking) assert.ok(f.egill.down >= 20 && f.egill.down >= before + 15, `his face ${f.egill.down.toFixed(1)} degrees down at ${f.second.toFixed(2)} s (${before.toFixed(1)} before)`);
  // and his body inside the box the lyric's test keeps the words out of (raised hands to soles, 0.3 m to each side)
  const out = frames.filter(f => !(f.egill.reach.low >= BODY.low - 1e-3 && f.egill.reach.top <= BODY.top && f.egill.reach.side <= BODY.side));
  assert.ok(!out.length, `his body out of the box ${out.length} frames, ${out[0]?.second.toFixed(2)} to ${out.at(-1)?.second.toFixed(2)} s, side up to ${Math.max(0, ...out.map(f => f.egill.reach.side)).toFixed(3)}, top up to ${Math.max(0, ...out.map(f => f.egill.reach.top)).toFixed(3)}; down ${out.map(f => f.egill.down.toFixed(0)).filter((v, i) => i % 15 === 0).join(' ')}`);
});

test('Mosi stays on the top: his root is on the ground at his gather stand from the first second to the last', async () => {
  const run = await alone();
  const frames = await bowFrames();
  const [x, z] = run.world.chapterState.stands.gather.mosi.at;
  const y = frames[0].mosi.root[1];
  for (const f of frames) assert.ok(Math.abs(f.mosi.root[0] - x) < 1e-6 && Math.abs(f.mosi.root[2] - z) < 1e-6 && Math.abs(f.mosi.root[1] - y) < 1e-6, `Mosi at ${f.mosi.root} at ${f.second.toFixed(2)} s`);
  // and he does what the festival taught him only in his stop: still (no "Hendur upp!") before it and after it
  // (from the first friend's stop: before it his head follows Egill up from the festival's last shot, as it did there)
  const head = frames.find(f => f.second >= stopOf('kambedla').from + 2).mosi.head;
  for (const f of frames.filter(g => (g.second > stopOf('gramedla').from && g.second < stopOf('mosi').from - 1) || g.second > stopOf('allir').from + 2)) assert.ok(quatAngle(f.mosi.head, head) < 12, `Mosi's head turned ${quatAngle(f.mosi.head, head).toFixed(1)} at ${f.second.toFixed(2)} s`);
});

test('at Mosi\'s stop the lens looks down more than 50 degrees, he is in frame with the spot on him at both sizes, his head and horn go up on the beat, and the big photograph is up by 146.0 s', async () => {
  assert.ok(photosAt(146).some(p => p.id === 'mosi-1' && p.u === 1 && p.level === 1), 'the big photograph up by 146.0 s');
  const stop = stopOf('mosi');
  const bars = barAt(stop.to) - barAt(stop.from);
  for (const [shape, aspect, run] of [['wide', 1.6, await alone()], ['upright', 0.625, await tall()]]) {
    const layout = layoutOf(aspect);
    const frames = inStop(run.watched.rides[0].bows, 'mosi');
    const settled = frames.filter(f => f.second >= bar('mosi', 2.5) && f.second < bar('mosi', bars - 2)); // (the lens is down by bar 2.5)
    assert.ok(settled.length > 500, `${shape}: ${settled.length} frames`);
    for (const f of settled) {
      const at = `${shape} at ${f.second.toFixed(2)} s`;
      assert.ok(f.view.el < -50, `${at}: the lens looks ${f.view.el.toFixed(1)} down`);
      const { mosi, egill, spot } = f.boxes;
      assert.ok(insideBox(mosi, [0.02, 0.02, 0.98, 0.98]), `${at}: Mosi ${f3(mosi)} in frame`);
      assert.ok(insideBox(egill, [0.01, 0.01, 0.99, 0.99]) && !meetsBox(mosi, egill), `${at}: Egill ${f3(egill)} in frame and clear of Mosi ${f3(mosi)}`);
      assert.ok(f.spot.level > 0.5 && insideBox(spot, [mosi[0] - 0.02, mosi[1] - 0.02, mosi[2] + 0.02, mosi[3] + 0.02]), `${at}: the spot ${f3(spot)} on Mosi ${f3(mosi)} (${f.spot.level})`);
      if (photosAt(f.second).some(p => p.id === 'mosi-1' && p.u === 1)) {
        assert.ok(!meetsBox(mosi, rectBox(layout.centre)) && !meetsBox(egill, rectBox(layout.centre)), `${at}: Mosi ${f3(mosi)} and Egill ${f3(egill)} clear of the photograph`);
      }
      // no word of the approved lyric over him, and his name clear of him, of Egill, of the photograph's place and of every word
      for (const w of wordsAt(f.second, aspect)) assert.ok(!meetsBox(w.box, mosi), `${at}: ${w.text} ${f3(w.box)} over Mosi ${f3(mosi)}`);
      // nor over Egill as his bones are (his waving arm reaches a little past the lyric test's box: measured here instead)
      for (const w of wordsAt(f.second, aspect)) assert.ok(!meetsBox(w.box, egill), `${at}: ${w.text} ${f3(w.box)} over Egill ${f3(egill)}`);
      if (stopState(f.second).name > 0.02) {
        const name = rectBox(layout.mosi);
        assert.ok(!meetsBox(name, mosi) && !meetsBox(name, egill) && !meetsBox(name, rectBox(layout.centre)), `${at}: his name ${f3(name)} over Mosi, Egill or the photograph`);
        for (const w of wordsAt(f.second, aspect)) assert.ok(!meetsBox(w.box, name), `${at}: ${w.text} over his name`);
      }
    }
  }
  // his name shows, whole, a good while: as long as the friends' do but for his stop's first bars
  const named = [];
  for (let t = stop.from; t < stop.to; t += FRAME) if (stopState(t).name > 0.99) named.push(t);
  assert.ok(named.length * FRAME > 12, `his name whole ${(named.length * FRAME).toFixed(1)} s`);
  assert.equal(MOSI.name, 'Mosi');
  assert.equal(MOSI.colour, '#5fae5a', 'his own green: the festival\'s light of him (hatid-stage.js OTHER_COLOURS)');
  // "Hendur upp!": his head and horn up from the stop's second bar, pumped on the dance beat, and up at Egill
  const frames = inStop(await bowFrames(), 'mosi');
  const rest = frames[0].mosi.head;
  const up = frames.filter(f => f.second >= bar('mosi', 2.5) && f.second < bar('mosi', bars - 1.5));
  assert.ok(up.every(f => quatAngle(f.mosi.head, rest) >= 15), `his head up (${Math.min(...up.map(f => quatAngle(f.mosi.head, rest))).toFixed(1)} at least)`);
  const beat = 60 / SONG.bpm;
  for (let t = bar('mosi', 3); t + 2 * beat < bar('mosi', bars - 2); t += 2 * beat) {
    const some = up.filter(f => f.second >= t && f.second < t + 2 * beat).map(f => quatAngle(f.mosi.head, rest));
    assert.ok(Math.max(...some) - Math.min(...some) >= 3, `pumped on the beat at ${t.toFixed(1)} s (${(Math.max(...some) - Math.min(...some)).toFixed(1)})`);
  }
  // Egill waves down to him from the sixth bar, with his body in the box the lyric's test keeps clear (his waving arm up to 8 cm past
  // its side: no word lies over his bones, measured on the screen above)
  const waving = frames.filter(f => f.second >= bar('mosi', 6.3) && f.second < bar('mosi', 7));
  assert.ok(waving.length > 20 && waving.every(f => f.egill.wave + f.egill.waveLeft > 0.95), 'Egill waves down');
  assert.ok(frames.filter(f => f.second < bar('mosi', 5.8)).every(f => f.egill.wave + f.egill.waveLeft < 1e-6), 'not before the sixth bar');
  const out = frames.filter(f => !(f.egill.reach.low >= BODY.low - 1e-3 && f.egill.reach.top <= BODY.top && f.egill.reach.side <= BODY.side + 0.08));
  assert.ok(!out.length, `his body out of the box ${out.length} frames, ${out[0]?.second.toFixed(2)} to ${out.at(-1)?.second.toFixed(2)} s, side up to ${Math.max(0, ...out.map(f => f.egill.reach.side)).toFixed(3)}, top up to ${Math.max(0, ...out.map(f => f.egill.reach.top)).toFixed(3)}; down ${out.map(f => f.egill.down.toFixed(0)).filter((v, i) => i % 15 === 0).join(' ')}`);
});

test('all together: six drawings in frame at both sizes, none much nearer another than at rest, each hopping and turning, and no friend off the top', async () => {
  const from = bar('allir', 1), to = SONG.held.from;
  const beat = 60 / SONG.bpm;
  for (const [shape, run] of [['wide', await alone()], ['upright', await tall()]]) {
    const frames = run.watched.rides[0].bows.filter(f => f.second >= from && f.second < to);
    assert.ok(frames.length > 400, `${shape}: ${frames.length} frames`);
    const ways = list => list.map(([a, e]) => skyDirection(a, e));
    const gaps = f => {
      const drawn = Object.fromEntries(ORDER.map(friend => [friend, ways(f.figures[friend])]));
      const out = {};
      for (let a = 0; a < ORDER.length; a++) for (let b = a + 1; b < ORDER.length; b++) {
        let nearest = Infinity;
        for (const p of drawn[ORDER[a]]) for (const q of drawn[ORDER[b]]) nearest = Math.min(nearest, p.angleTo(q));
        out[`${ORDER[a]} and ${ORDER[b]}`] = deg(nearest);
      }
      return out;
    };
    // (the approved arrangement, ALL of fix round 2, sets how near two stand at rest: dancing, none comes more than a degree nearer
    // than that, nor nearer than 3 degrees)
    const rest = gaps(frames[0]);
    for (let k = 0; k < frames.length; k += 3) {
      const f = frames[k];
      for (const [pair, gap] of Object.entries(gaps(f))) assert.ok(gap >= Math.min(rest[pair] - 1, 4) && gap >= 3, `${shape} at ${f.second.toFixed(2)} s: ${pair} ${gap.toFixed(1)} degrees apart (${rest[pair].toFixed(1)} at rest)`);
    }
    for (const friend of ORDER) {
      const rises = frames.map(f => f.dance[friend].rise), turns = frames.map(f => f.dance[friend].turn);
      assert.ok(Math.max(...rises) >= 1 && Math.min(...rises) <= 0.05, `${shape}: ${friend} hops (${Math.min(...rises).toFixed(2)} to ${Math.max(...rises).toFixed(2)})`);
      assert.ok(Math.max(...turns) - Math.min(...turns) >= TWIRL, `${shape}: ${friend} turns (${Math.min(...turns).toFixed(0)} to ${Math.max(...turns).toFixed(0)})`);
      // a hop on every second beat: as many hops as pairs of beats
      let hops = 0;
      for (let k = 1; k < rises.length; k++) if (rises[k - 1] < 0.5 && rises[k] >= 0.5) hops++;
      const pairs = (to - from) / (2 * beat);
      assert.ok(Math.abs(hops - pairs) <= 2, `${shape}: ${friend} hops ${hops} times in ${pairs.toFixed(1)} pairs of beats`);
    }
    for (const f of frames) assert.ok(Object.values(f.state.lives).every(live => live === 0), `${shape} at ${f.second.toFixed(2)} s: only lines dance`);
  }
  const frames = await bowFrames();
  const home = frames[0].roots;
  for (const f of frames.filter(g => g.second >= from)) for (const who of ORDER) assert.ok(near(f.roots[who], home[who], 1e-6), `${who} off her stand at ${f.second.toFixed(2)} s`);
});

test('through the held note, 183.82 to 189.04 s, shine is 1 and higher than at any second before 183', async () => {
  for (const [shape, run] of [['wide', await alone()], ['upright', await tall()]]) {
    const frames = run.watched.rides[0].bows;
    const held = frames.filter(f => f.second >= SONG.held.from + FRAME && f.second < SONG.held.to - FRAME);
    assert.ok(held.length > 140, `${shape}: ${held.length} frames`);
    for (const f of held) {
      assert.ok(f.shine > 0.999 && f.aurora > 0.999, `${shape} at ${f.second.toFixed(2)} s: shine ${f.shine}, the northern lights ${f.aurora}`);
      for (const friend of ORDER) assert.ok(f.sky[friend].level > 0.999 && f.sky[friend].breath > 0.999, `${shape}: ${friend} at ${f.second.toFixed(2)} s: ${JSON.stringify(f.sky[friend])}`);
    }
    const before = Math.max(...frames.filter(f => f.second < 183).map(f => f.shine));
    assert.ok(before < 0.95, `${shape}: shine ${before.toFixed(3)} before the held note`);
  }
});

test('no light flashes more than twice a second anywhere in the ride', async () => {
  const frames = await bowFrames();
  const say = [];
  // each light's flashes: up by FLASH and down by FLASH again; no more than two begin in any second
  const check = (what, times, values) => {
    const peaks = [];
    let low = values[0], high = values[0], highAt = times[0], rising = false;
    for (let k = 1; k < values.length; k++) {
      const v = values[k];
      if (!rising) { if (v < low) low = v; if (v - low >= FLASH) { rising = true; high = v; highAt = times[k]; } }
      else { if (v > high) { high = v; highAt = times[k]; } if (high - v >= FLASH) { peaks.push(highAt); rising = false; low = v; } }
    }
    for (let i = 0; i < peaks.length; i++) if (peaks.filter(t => t >= peaks[i] && t < peaks[i] + 1).length > 2) { say.push(`${what} flashes ${peaks.filter(t => t >= peaks[i] && t < peaks[i] + 1).length} times from ${peaks[i].toFixed(2)} s`); break; }
  };
  const times = frames.map(f => f.second);
  // the drawings (their light, with their stars' swell), the northern lights, and each lit line of the stop's own drawing
  for (const friend of ORDER) check(`${friend}'s drawing`, times, frames.map(f => f.sky[friend].level * (1 + 0.35 * f.sky[friend].breath)));
  check('the northern lights', times, frames.map(f => f.aurora));
  for (const friend of ORDER) {
    const mine = inStop(frames, friend);
    const count = mine.find(f => f.drawing?.shine?.points)?.drawing.shine.points.length ?? 0;
    for (let i = 0; i < count; i++) check(`${friend}'s line ${i}`, mine.map(f => f.second), mine.map(f => f.drawing.shine.points?.[i] ?? 0));
    // a loose light (a roar's arc, a note, a spark, a fish) born bright in a place: no place gets more than two a second
    const births = [];
    let before = [];
    for (const f of mine) {
      const bright = (f.drawing.shine.glints ?? []).filter(g => g.light > 0.95).map(g => ({ what: g.what, at: g.sky ?? (g.point < 0 ? f.drawing.star : f.drawing.points[g.point]) }));
      for (const g of bright) if (!before.some(b => b.what === g.what && apart(b.at, g.at) < 1)) births.push({ ...g, t: f.second });
      before = bright;
    }
    for (const b of births) {
      // (the lights born in the same frame are one flash: a roar's arc is seven lights at once)
      const same = new Set(births.filter(o => o.what === b.what && o.t >= b.t && o.t < b.t + 1 && apart(o.at, b.at) < 1).map(o => o.t));
      if (same.size > 2) { say.push(`${friend}'s ${b.what} born ${same.size} times in a second from ${b.t.toFixed(2)} s`); break; }
    }
  }
  assert.deepEqual(say, []);
});

test('Kambeðla\'s raised plates keep clear of her name on the wide screen', async () => {
  const run = await alone();
  const name = rectBox(layoutOf(1.6).name);
  const stop = stopOf('kambedla');
  const seen = run.watched.rides[0].everySecond.filter(f => f.second >= stop.from && f.second < stop.to && stopState(f.second).name > 0);
  assert.ok(seen.length > 15);
  for (const f of seen) assert.ok(f.sky.kambedla.box[1] >= name[3], `at ${f.second.toFixed(0)} s her drawing's top ${f.sky.kambedla.box[1].toFixed(3)} under her name's ${name[3]}`);
});

test('each bow\'s drawing, whole in the frame through her bow at both sizes (its size on the screen measured for the report)', async t => {
  for (const [shape, run, w, h] of [['wide', await alone(), 1280, 800], ['upright', await tall(), 800, 1280]]) {
    for (const friend of ORDER) {
      const [from, to] = BOWS[friend].bars.map(b => bar(friend, b));
      const seen = run.watched.rides[0].everySecond.filter(f => f.second >= from && f.second < to);
      assert.ok(seen.length >= 2, `${shape} ${friend}: ${seen.length} seconds`);
      for (const f of seen) assert.ok(wholeIn(f.sky[friend].box), `${shape} ${friend} at ${f.second.toFixed(0)} s: ${f3(f.sky[friend].box)}`);
      const px = seen.map(f => [(f.sky[friend].box[2] - f.sky[friend].box[0]) * w, (f.sky[friend].box[3] - f.sky[friend].box[1]) * h]);
      const mean = k => Math.round(px.reduce((s, p) => s + p[k], 0) / px.length);
      t.diagnostic(`bow size ${shape} ${friend}: ${mean(0)} x ${mean(1)} px (min ${Math.round(Math.min(...px.map(p => p[0])))} x ${Math.round(Math.min(...px.map(p => p[1])))}) of ${w} x ${h}`);
    }
  }
});

// -----------------------------------------------------------------------------------------------
// Task 6 fix round 1 (the owner, 2026-12-08: "nota bara flogið og sleppa þessu"): Flugeðla's drawing is only ever seen flying.
// The measure: how many pairs of her outline's lines cross (not neighbours), in the sky's plane at her own star. Her traced drawing
// (a frame of her fly clip) has none, and her flight round Egill (the lap he likes) has at most 7 as her wings beat; a pose her
// drawing must never show (her wings folded as she stands, the knot of his screenshot) has 30 to 46.
const FLIGHT_CROSSINGS = 10;
/** Pairs of a drawing's outline lines that cross, in the sky's plane at `home`. */
function crossingsOf(figure, points, home) {
  const n = figure.outline;
  const a = home.azimuth * Math.PI / 180, e = home.elevation * Math.PI / 180;
  const h = new THREE.Vector3(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a));
  const east = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
  const north = new THREE.Vector3().crossVectors(east, h);
  const f = points.slice(0, n).map(p => { const d = skyDirection(p.azimuth, p.elevation); const k = d.dot(h); return [d.dot(east) / k, d.dot(north) / k]; });
  const side = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  let count = 0;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    const [p, q, r, s] = [f[i], f[(i + 1) % n], f[j], f[(j + 1) % n]];
    if (side(p, q, r) * side(p, q, s) < 0 && side(r, s, p) * side(r, s, q) < 0) count++;
  }
  return count;
}
test('Flugeðla\'s drawing only ever flies: through her whole stop, wide and upright, it never knots', async () => {
  for (const [shape, run] of [['wide', await alone()], ['upright', await tall()]]) {
    const frames = run.watched.rides[0].bows.filter(f => f.drawing?.friend === 'flugedla');
    assert.ok(frames.length > 25 * (stopOf('flugedla').to - stopOf('flugedla').from) * 0.9, `${shape}: her stop seen (${frames.length} frames)`);
    const knots = frames.map(f => ({ second: f.second, n: crossingsOf(FIGURES.flugedla, f.drawing.points, f.drawing.star) })).filter(k => k.n > FLIGHT_CROSSINGS);
    assert.deepEqual(knots.map(k => `${k.second.toFixed(2)} s: ${k.n}`).slice(0, 12), [], `${shape}: her drawing knotted in ${knots.length} frames`);
  }
});

// -----------------------------------------------------------------------------------------------
// Task 8: the ending (spec §7 "Endirinn"): in the outro the six fade below and the seventh star grows to fill the frame's upper half;
// on the song's last note everything goes bright white-gold, "Framhald…" comes out of the light and stands four seconds; then, with
// the song silent, the seventh star's last two tones are heard once and the picture goes to black.

test('untouched, "Framhald…" comes on the song\'s last note, as the beat map says, and stands four seconds', async () => {
  const [card] = rideLog(await alone(), 'card');
  assert.equal(card.text, 'Framhald…');
  assert.ok(Math.abs(card.at - SONG.lastNote) <= FRAME && Math.abs(card.until - (SONG.lastNote + 4)) <= FRAME);
  assert.equal(rideLog(await alone(), 'card').length, 1);
});

test('the two tones are the seventh star\'s last two, heard once, when the song is silent; then black', async () => {
  assert.deepEqual(SONG.seventh.notes, HATID.seventh.notes.slice(-2));
  const run = await alone();
  const [tone] = rideLog(run, 'tone');
  assert.ok(tone.at >= SECONDS && tone.at >= SONG.lastNote + 4 && rideLog(run, 'tone').length === 1);
  assert.ok(Math.abs(tone.at - TONES.at) <= FRAME);
  assert.ok(Math.abs(rideLog(run, 'black')[0].at - RIDE_SECONDS) <= FRAME);
  assert.equal(RIDE.seconds, RIDE_SECONDS);
  assert.equal(RIDE_SECONDS, TONES.at + SONG.seventh.seconds);
  // as the sound has it: seventhTwo asked for once in the ride, at the tones' second, at its own pitch (no ±6 % of a sample)
  const start = run.watched.rides[0].start;
  const asked = run.soundLog.filter(e => e.name === 'seventhTwo' && e.at > start && e.at < start + RIDE.seconds + 1);
  assert.equal(asked.length, 1, 'once');
  assert.ok(Math.abs(asked[0].at - start - TONES.at) <= FRAME + 1e-6, `at ${(asked[0].at - start).toFixed(3)} s`);
  assert.equal(asked[0].detail?.rate, 1);
  // the black: it begins BLACK s before the end, after the tones have begun, and the screen is black when the ride is over
  assert.ok(RIDE_SECONDS - BLACK > TONES.at);
  assert.equal(run.watched.rides[0].black, 1);
});

test('the light is full when the word comes, and nothing in it flashes: it rises once and never falls before the black', async () => {
  for (const [shape, run, aspect] of [['wide', await alone(), 1.6], ['upright', await tall(), 0.625]]) {
    const frames = run.watched.rides[0].bows;
    const end = frames.filter(f => f.second >= ENDING.light.from - 2);
    assert.ok(end.length > 30 * (RIDE_SECONDS - ENDING.light.from) * 0.9, `${shape}: the ending seen (${end.length} frames)`);
    let before = 0;
    for (const f of frames) {
      const want = endingAt(f.second);
      assert.ok(Math.abs(f.light - want.light) < 1e-6 && Math.abs(f.word - want.word) < 1e-6, `${shape} at ${f.second.toFixed(2)} s: the ending is the song's second's`);
      assert.ok(f.light >= before - 1e-9, `${shape}: the light falls at ${f.second.toFixed(2)} s`);
      before = f.light;
      if (f.second < ENDING.light.from) assert.equal(f.light, 0, `${shape}: no light before its bar (${f.second.toFixed(2)} s)`);
      if (f.second >= FRAMHALD.at) assert.ok(f.light > 0.999, `${shape}: the light full at ${f.second.toFixed(2)} s`);
      if (f.word > 0) {
        assert.ok(f.light > 0.999, `${shape}: the word at ${f.second.toFixed(2)} s with the light at ${f.light}`);
        assert.ok(f.second >= FRAMHALD.at - 1e-6 && f.second <= FRAMHALD.at + FRAMHALD.seconds + 1e-6);
        assert.deepEqual(textAt(f.second, aspect).filter(line => line.opacity > 0).map(line => line.id), [], `${shape}: no line of the song with the word`);
      }
      // the page shows what the ride says
      assert.ok(Math.abs(Number(f.page.light) - f.light) < 2e-3 && Math.abs(Number(f.page.word) - f.word) < 2e-3, `${shape} at ${f.second.toFixed(2)} s: the page ${JSON.stringify(f.page)}`);
    }
    assert.ok(Math.abs(ENDING.light.to - FRAMHALD.at) < 1e-9 && Math.abs(barAt(ENDING.light.to) - barAt(ENDING.light.from) - 1) < 1e-6, 'up over one bar, full on the last note');
    const full = frames.filter(f => f.word > 0.999);
    assert.ok(full.length && full[0].second - FRAMHALD.at < 1.2 && FRAMHALD.at + FRAMHALD.seconds - full.at(-1).second < 1, `${shape}: the word whole from ${full[0]?.second.toFixed(2)} to ${full.at(-1)?.second.toFixed(2)} s`);
    assert.equal(frames.find(f => f.page.text)?.page.text, 'Framhald…');
  }
  // less motion: the same light and word, and the word does not move
  for (let t = ENDING.light.from - 1; t < RIDE_SECONDS; t += 0.05) {
    const [a, b] = [endingAt(t), endingAt(t, { reduced: true })];
    assert.ok(a.light === b.light && a.word === b.word && b.scale === 1, `less motion at ${t.toFixed(2)} s`);
  }
});

test('the seventh star grows from 10 degrees at the outro to fill the frame\'s upper half on the last note, smoothly, wide and upright', () => {
  const way = skyDirection(SKY.seventh.azimuth, SKY.seventh.elevation);
  assert.ok(Math.abs(starAt(stopOf('endir').from).degrees - 10) < 0.05);
  for (const aspect of ASPECTS) {
    let last = null;
    for (let t = stopOf('endir').from; t <= RIDE_SECONDS; t += FRAME) {
      const star = starAt(t, aspect);
      const point = way.clone().multiplyScalar(star.distance).add(new THREE.Vector3(0, star.height - heightAt(t), 0));
      const camera = lensAt(t, aspect, [0, 0, 0]);
      const radius = star.distance * Math.tan(THREE.MathUtils.degToRad(star.degrees) / 2);
      const across = THREE.MathUtils.radToDeg(2 * Math.atan(radius / point.distanceTo(camera.position)));
      if (last) {
        assert.ok(star.degrees >= last.degrees - 1e-9, `${aspect}: it never shrinks (${t.toFixed(2)} s)`);
        assert.ok(Math.abs(Math.log(across / last.across)) < 0.012, `${aspect}: ${across.toFixed(2)} degrees from ${last.across.toFixed(2)} in a frame at ${t.toFixed(2)} s`);
      }
      last = { degrees: star.degrees, across };
      if (Math.abs(t - FRAMHALD.at) < FRAME / 2 || t > FRAMHALD.at) {
        // its picture (the sprite's square) on the screen: from the top down to about the middle, across the middle
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
        const [top, bottom, left, rightmost, middle] = [up, up.clone().negate(), right.clone().negate(), right, new THREE.Vector3()].map(v => screenOf(point.clone().addScaledVector(v, radius).toArray(), camera));
        const say = `${aspect} at ${t.toFixed(2)} s: top ${top[1].toFixed(3)}, bottom ${bottom[1].toFixed(3)}, sides ${left[0].toFixed(3)}..${rightmost[0].toFixed(3)}`;
        assert.ok(top[1] <= 0.04 && bottom[1] >= 0.42 && bottom[1] <= 0.62, say);
        assert.ok(Math.abs(middle[0] - 0.5) < 0.1 && left[0] < 0.42 && rightmost[0] > 0.58, say);
      }
    }
  }
});

test('the six fade below as the star grows: never brighter, lower on the screen as they go, gone before the light comes', async () => {
  for (const [shape, run] of [['wide', await alone()], ['upright', await tall()]]) {
    const outro = run.watched.rides[0].everySecond.filter(f => f.second >= stopOf('endir').from - 1);
    const first = outro[0];
    for (const friend of ORDER) {
      let before = Infinity;
      for (const f of outro) {
        assert.ok(f.sky[friend].level <= before + 1e-9, `${shape}: ${friend} brighter at ${f.second.toFixed(0)} s`);
        before = f.sky[friend].level;
        if (f.second >= ENDING.six.to) assert.ok(f.sky[friend].level < 1e-6, `${shape}: ${friend} still seen at ${f.second.toFixed(0)} s`);
      }
      const going = outro.filter(f => f.sky[friend].level > 0.02 && f.sky[friend].box).at(-1);
      const mid = box => (box[1] + box[3]) / 2;
      assert.ok(mid(going.sky[friend].box) > mid(first.sky[friend].box) + 0.03, `${shape}: ${friend} from ${mid(first.sky[friend].box).toFixed(3)} to ${mid(going.sky[friend].box).toFixed(3)} on the screen: below`);
    }
    assert.ok(ENDING.six.to <= ENDING.light.from + 1e-9);
  }
});

test('the moth is with him to the light', async () => {
  const frames = (await bowFrames()).filter(f => f.second >= stopOf('endir').from && f.second <= FRAMHALD.at + 0.5);
  assert.ok(frames.length > 300);
  for (const f of frames) assert.ok(f.moth && new THREE.Vector3(...f.moth).distanceTo(new THREE.Vector3(...f.root)) < 2.5, `the moth ${f.moth} from him ${f.root} at ${f.second.toFixed(2)} s`);
});

// -----------------------------------------------------------------------------------------------
// Task 9: the book's tile, and the festival runs into the ride (spec sections 2, 7's last line, 8 and 9).

const SEEN_AT = [20, 70, 100, 146, 186];
const earned = run => JSON.parse(run.watched.saved).stars;

test('opened by its address on a save that has not seen the festival, the ride plays to its end and the save is byte for byte as it was; its song is asked for behind the black and the page waits for it', async () => { // Review Focus 2
  const run = await bare();
  assert.equal(run.task.failed, false, String(run.task.error?.stack ?? run.task.error));
  assert.equal(JSON.parse(run.watched.saved).seen.includes('hatid'), false, 'a save that has not seen the festival');
  assert.ok(rideLog(run, 'black').length === 1, 'the ride plays to its end');
  assert.equal(run.watched.rides[0].after.save, run.watched.saved, 'byte for byte as it was when the ride ended');
  assert.equal(JSON.stringify(run.save.get()), run.watched.saved, 'and at the end card');
  assert.ok(run.watched.songAsked != null && run.watched.songAsked < run.watched.rides[0].start, `its song asked for at ${run.watched.songAsked} s, before the ride at ${run.watched.rides[0].start} s`);
  assert.ok(run.watched.loadingAtStart.size > 0, 'and among the files the page waits for before the tile plays (world.loading)');
});

test('only the full story earns the bonus film at the end of the ride and keeps the six stars', async () => {
  const run = await festival();
  assert.equal(run.task.failed, false, String(run.task.error?.stack ?? run.task.error));
  assert.equal(run.task.done, true, 'the festival ends');
  const atRide = JSON.parse(run.watched.saveAtRide);
  assert.ok(atRide.seen.includes('hatid'), 'the festival seen by the time the ride starts');
  assert.ok(!atRide.seen.includes('story-complete'), 'watching the festival does not yet earn the film');
  const completed = { ...atRide, seen: [...atRide.seen, 'story-complete'] };
  assert.deepEqual(JSON.parse(run.watched.rides[0].after.save), completed, 'earned when the ride ends');
  const end = run.save.get();
  assert.deepEqual(end, completed, 'nothing else changed');
  assert.deepEqual(end.stars, earned(run), 'the six stars as they were');
  assert.equal(end.seen.filter(id => id === 'hatid').length, 1, 'hatid once');
});

test('the ride is the same picture after the festival and on the tile: rideFrame at 20, 70, 100, 146, 186 s and the same rideLog', async () => {
  const after = await festival();
  const tile = await alone();
  sameLog(rideLog(after), rideLog(tile), 'after the festival and on the tile');
  sameFrames(after.watched.rides[0].frames, tile.watched.rides[0].frames, SEEN_AT, 'after the festival and on the tile', { placed: 0.05 });
});

test('the festival runs into the ride with no black and no cut, and ends in the book on its dinosaurs with nothing of the ride left on the page', async () => {
  const run = await festival();
  assert.ok(run.watched.joinBlack < 0.01, `black ${run.watched.joinBlack.toFixed(3)} from the lift to the ride's fade-in`);
  const [ride] = run.watched.rides;
  const moved = Math.hypot(...run.watched.first.camera.map((v, i) => v - run.watched.beforeRide.camera[i]));
  assert.ok(moved < 0.05, `the lens ${moved.toFixed(3)} m from the frame before the ride: no cut`);
  assert.ok(ride.black > 0.999, 'the ride ends in black');
  assert.deepEqual(run.book.opened.at(-1)?.[0], 'dinosaurs', 'the book opens on its dinosaurs');
  assert.ok(ride.after.opened >= 1 && run.book.opened.length === ride.after.opened, 'once the ride is over, and last');
  assert.equal(ride.after.overlay, 0, 'nothing of the ride\'s overlay on the page behind the book');
  assert.equal(run.world.page.body.findAll(e => String(e.className ?? '').split(' ').some(name => name.startsWith('ferdin'))).length, 0, 'nor at the end');
});

test('the song is ready when the ride starts: its first seconds are heard on the ride\'s clock, after the festival (its file slow to come) and on the tile; the two tones are fetched before', async () => {
  for (const [what, run] of [['after the festival', await festival()], ['on the tile', await alone()]]) {
    const start = run.watched.rides[0].start;
    assert.ok(run.watched.songAsked != null && run.watched.songAsked <= start - (what === 'on the tile' ? 0 : 10), `${what}: its file asked for at ${run.watched.songAsked?.toFixed(2)} s, the ride at ${start.toFixed(2)} s`);
    assert.equal(run.watched.sync.length, 5, `${what}: watched`);
    for (const e of run.watched.sync) {
      assert.equal(e.paused, false, `${what}: sounding at ${e.at} s`);
      assert.ok(Math.abs(e.current - e.second) <= 2 * FRAME + 1e-6, `${what}: at the ride's ${e.second.toFixed(3)} s the record is ${e.current?.toFixed(3)} s in`);
      assert.ok(Math.abs(e.position - e.second) <= 1e-6, `${what}: the playhead on the ride's clock`);
    }
    const tones = (run.watched.fetched ?? []).filter(f => /seventh-two\.mp3$/.test(f.url));
    assert.ok(tones.length >= 1 && tones[0].at <= start - (what === 'on the tile' ? 0 : 10), `${what}: the two tones fetched at ${tones[0]?.at?.toFixed(2)} s`);
  }
});

test('the ride\'s first frame builds no shader, nor any later second of it, after the festival and on the tile: all it draws was drawn before or handed to compileAsync behind the festival\'s start and the tile\'s black', async () => {
  for (const [what, run] of [['after the festival', await festival()], ['on the tile', await alone()]]) {
    assert.ok(run.warm.known, `${what}: the ride ran`);
    assert.deepEqual(run.warm.fresh.map(f => `${f.name} in ride ${f.ride} at ${f.second.toFixed(2)} s: ${f.key.slice(0, 160)}`), [], `${what}: drawn with a shader nobody built before`);
    assert.ok(run.warm.rideWarm, `${what}: the ride's things warmed`);
    if (what === 'after the festival') assert.ok(run.warm.rideWarm.at < 0.05, `${what}: warmed behind the festival's start button, not at ${run.warm.rideWarm.at.toFixed(2)} s`);
    else assert.ok(run.warm.rideWarm.at < run.watched.rides[0].start, `${what}: warmed behind the black`);
  }
});

// Fix round 1 (2026-12-08) -----------------------------------------------------------------------
// The owner's "Já, fela hann": while the ride plays, the book's button with its star row is not on the screen (it lay over words of
// the song after the festival). The ride puts a class on the page while it runs and sets the row's level from its own second
// (bookAt: out over BOOK.out s, under the lift's light), style.css fades the button by it and takes its taps away; both go with the
// ride. And the controller's ruling: the festival's wind fades out over the lift, so the ride sounds as the tile's does.

const rowLevels = run => run.watched.row.ride.map(f => ({ second: f.second, on: f.on, level: Number(f.level), set: f.level !== '' }));

test('the row\'s level is the ride\'s second\'s alone: whole at the hand, gone in about half a second with no step, and gone to the ride\'s last second', () => {
  assert.equal(typeof bookAt, 'function', 'ferdin-ride.js gives bookAt');
  assert.ok(BOOK.out >= 0.4 && BOOK.out <= 0.6, `out over ${BOOK.out} s`);
  assert.equal(bookAt(0), 1);
  assert.equal(bookAt(-1), 1);
  let last = 1;
  for (let k = 0; k * FRAME <= RIDE.seconds + 1; k++) {
    const level = bookAt(k * FRAME);
    assert.ok(level >= 0 && level <= last, `never back up at ${(k * FRAME).toFixed(2)} s`);
    assert.ok(last - level <= 0.12, `a step of ${(last - level).toFixed(3)} at ${(k * FRAME).toFixed(2)} s`);
    if (k * FRAME >= BOOK.out) assert.equal(level, 0, `gone at ${(k * FRAME).toFixed(2)} s`);
    last = level;
  }
  assert.ok(BOOK.out < LYRICS.filter(line => line.placed)[0].at[0] && BOOK.out < RIDE.fadeIn + 0.2, 'gone long before the first word, as the ride\'s own overlay comes in');
});

test('style.css: while the page carries the ride\'s class the book\'s button is drawn at the ride\'s level and takes no tap; nothing else of the rule moves or times it', () => {
  const css = fs.readFileSync(new URL('../style.css', import.meta.url), 'utf8');
  const rules = [...css.matchAll(/([^{}]*\bferdin-i-gangi\b[^{}]*)\{([^}]*)\}/g)].map(m => ({ selector: m[1].replace(/\/\*[\s\S]*?\*\//g, '').trim(), body: m[2] }));
  assert.equal(rules.length, 1, 'one rule');
  assert.equal(rules[0].selector, `body.${ROW.on} .journal-button`);
  const set = Object.fromEntries(rules[0].body.split(';').map(part => part.split(':').map(x => x.trim())).filter(pair => pair.length === 2));
  assert.deepEqual(set, { opacity: `var(${ROW.level}, 0)`, 'pointer-events': 'none' });
  // not through main.js
  assert.equal(fs.readFileSync(new URL('../main.js', import.meta.url), 'utf8').includes(ROW.on), false);
});

test('after the festival the book\'s button and its star row are off the screen through the whole ride, untappable, and back when it is over and the book opens', async () => {
  const run = await festival();
  assert.equal(run.task.failed, false, String(run.task.error?.stack ?? run.task.error));
  const { row } = run.watched;
  // the festival before the hand is as it was: no class, no level (the row through the party and the seventh star)
  assert.deepEqual(row.before, { on: false, level: '' }, 'up to the hand');
  const frames = rowLevels(run);
  assert.ok(frames.length >= Math.floor(RIDE.seconds * 30) - 2, `${frames.length} frames of the ride watched`);
  assert.deepEqual(frames.filter(f => !f.on || !f.set).slice(0, 3), [], 'the page carries the ride\'s class and level on every frame of it');
  assert.deepEqual(frames.filter(f => Math.abs(f.level - bookAt(f.second)) > 1e-3).slice(0, 3), [], 'the level is bookAt of the ride\'s second');
  assert.ok(frames[0].second < 2 * FRAME && frames[0].level > 0.95, `whole at the hand (${frames[0].level} at ${frames[0].second.toFixed(3)} s): no pop`);
  assert.deepEqual(frames.filter(f => f.second >= BOOK.out && f.level !== 0).slice(0, 3), [], 'gone from BOOK.out s to the ride\'s last frame');
  assert.ok(frames.at(-1).second > RIDE.seconds - 2 * FRAME && frames.at(-1).level === 0, 'to the last frame, under the black');
  // back: the class and the level are off the page on the first frame after the ride, as the book opens, and at the festival's end
  assert.deepEqual({ on: row.after.on, level: row.after.level }, { on: false, level: '' }, 'back when the ride is over');
  assert.ok(row.after.opened >= 1, 'as the book opens by itself');
  assert.deepEqual(rowOf(run.world.page), { on: false, level: '' }, 'and at the end (the only way on from the black screen)');
});

test('the row is hidden the same way on the tile, with less motion, with the book open for 30 s, and a ?t= seek lands with it hidden', async () => {
  for (const [what, run] of [['the tile', await alone()], ['less motion', await calm()], ['held', await held([{ at: 66, seconds: 30 }])]]) {
    const frames = rowLevels(run);
    assert.ok(frames.length > 6000, `${what}: ${frames.length} frames`);
    assert.deepEqual(frames.filter(f => !f.on || Math.abs(f.level - bookAt(f.second)) > 1e-3).slice(0, 3), [], what);
    assert.deepEqual({ on: run.watched.row.after.on, level: run.watched.row.after.level }, { on: false, level: '' }, `${what}: back when the ride is over`);
  }
  for (const second of [0.25, 21, 140, 210]) {
    const sought = await seekTo(rideTime(second));
    const at = rowOf(sought.world.page);
    assert.equal(at.on, true, `sought to ${second} s`);
    assert.ok(Math.abs(Number(at.level) - bookAt(second)) <= 0.11 && (second < BOOK.out || at.level === '0'), `sought to ${second} s: ${at.level}`);
  }
});

test('after the festival the ride sounds as the tile\'s does: the wind of the top fades out over the lift, and from the hand on nothing is asked for but the two tones', async () => {
  const run = await festival();
  const start = run.watched.rides[0].start;
  const wind = run.soundLog.filter(e => e.name === 'mountainWind');
  // A brief hush before Grameðla roars, then the wind returns with her wave.
  assert.deepEqual(wind[0]?.detail, { level: 0.35 });
  assert.ok(wind[0].at < 1, 'from the arrival');
  assert.equal(wind.length, 6);
  const roar = run.soundLog.find(e => e.name === 'gramedlaRoar' && e.scene === 'stars');
  assert.deepEqual(wind.slice(1,4).map(e => e.detail), [
    { level: .35, seconds: 0 }, { level: 0, seconds: .48 }, { level: .35, seconds: 2 },
  ]);
  assert.ok(roar.at >= wind[2].at + .8 && roar.at < wind[3].at);
  const lift = run.soundLog.filter(e => e.name === 'float' && e.at < start).at(-1);
  const [here, away] = wind.slice(-2);
  // asked twice in the lift's frame: first to the level it has, at once, so that the fade starts here (sfx.js ramps a looped
  // sample from the time of its last ask, the arrival's: one ask alone cuts the wind at once, measured on the first recording)
  assert.deepEqual(here.detail, { level: wind[0].detail.level, seconds: 0 }, 'first to the level it has');
  assert.ok(Math.abs(here.at - lift.at) < 1e-6 && run.soundLog.indexOf(away) === run.soundLog.indexOf(here) + 1, 'in the lift\'s frame, the fade straight after it');
  assert.equal(away.detail.level, 0, 'asked away');
  assert.ok(Math.abs(away.at - lift.at) < 1e-6, `as his feet leave the ground (${away.at.toFixed(2)} s, the lift at ${lift.at.toFixed(2)} s)`);
  assert.equal(away.detail.seconds, SEVENTH.seconds.lift, 'over the lift');
  assert.ok(away.at + away.detail.seconds <= start - 1, `gone ${(start - away.at - away.detail.seconds).toFixed(2)} s before the ride`);
  // from the hand on: the song (its own element, not a sound effect) and seventhTwo, once
  const after = run.soundLog.filter(e => e.at >= start - 1e-6);
  assert.deepEqual(after.map(e => e.name), ['seventhTwo']);
  assert.ok(Math.abs(after[0].at - start - TONES.at) <= FRAME + 1e-6);
  assert.deepEqual(run.soundLog.filter(e => e.at > away.at && e.at < start).map(e => e.name).filter(name => name === 'mountainWind' || name === 'forest'), [], 'nor is any bed asked back before it');
});

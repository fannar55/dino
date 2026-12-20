// Stjörnuhátíðin's scene 4 (docs/superpowers/specs/2026-11-21-stjornuhatidin-design.md, "4. Sjöunda stjarnan"): the seventh star and
// the hero butterfly. The scene itself (who walks, who speaks, the cuts) is hatid.js `seventh`; these are its two players.
//
//   SEVENTH              its colour (a hue none of the six friends has), how long it takes to come near and to lift Egill, how
//                        high it lifts him (m over where he stands)
//   createSeventh(c)     the unknown star at SKY.seventh, blinking: { show(level), near(u), light(u), point, place, state(), dispose() }
//                        and, for the ride back (chapters/ferdin-ride.js), ride({ from, distance, degrees, level, time }) | ride(null)
//                        show: its light 0 to 1; near: 0 where the sky has it, 1 close over the top (growing as it comes); light: its
//                        soft cone falling on Egill (createBeams) and the disc where it lands (createRings), 0 to 1
//   createMoth(world, { horn })  the hero butterfly (assets/critters/butterfly.glb, loaded and posed as chapters/tjorn3d/cast.js does
//                        it): { ready, sitOn(point), follow(point, time), update(time), at, dispose() }; on Mosi's horn from the
//                        festival's first frame, and from the lift flying round Egill as he rises
//
// The painted crystal sits inside the original star's green halo during the farewell.
// On the ride the sprite, beam and disc use the song's clock and colours.
import * as THREE from 'three';
import { painted } from '../world/forest/painted.js';
import { GLTFLoader } from '../../dist/vendor/GLTFLoader.js';
import { SKY } from './hatid-route.js';
import { whiteStar } from './hatid-stars.js';
import { createStarSprite } from '../engine/scene/star-sprite.js';
import { skyDirection, SKY_DISTANCE } from '../engine/night-sky.js';
import { createBeams } from '../engine/show/beams.js';
import { createRings } from '../engine/show/rings.js';
import { createLightPoints } from '../engine/show/lights.js';
const GROUND = 1.2; // m: the top's ground on its flat (hatid-route.js GROUND), where no heightAt is given

/** The seventh star (first values, the plan's): its hue, its seconds to come near and to lift him, his height in its light (m). */
export const SEVENTH = { colour: '#c8ff5e', seconds: { near: 8, lift: 9 }, height: 14 };
// How it looks: degrees across on the sky where it first shows and when near; how close it comes (m from where Egill stands, along
// SKY.seventh's way, so it stays where the child first saw it); its blink (Hz, and how deep: never a flash, spec's twice a second);
// its cone's width where it lands and the disc there (m), and their light
const RIDE_DISC = 30; // m he rises over the lift's height before the disc under the cone has gone out (the ride back)
const LOOK = { far: 2.6, close: 10, distance: 46, blink: { hz: 0.9, depth: 0.3 }, cone: 3.4, disc: 1.9, coneLevel: 0.55, discLevel: 0.6, halo: 3.2 };
const smooth = x => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
const rgb = new THREE.Color(SEVENTH.colour);
// as the screen shows it (sRGB 0..1), what beams, rings and light points take
const SRGB = [rgb.r, rgb.g, rgb.b];

/** The seventh star of scene 4, over Egill's place at the gathering (c.stands.gather.egill). */
export function createSeventh(c) {
  const { world } = c;
  const [gx, gz] = c.stands?.gather?.egill?.at ?? [0, 0];
  const heightAt = c.top?.heightAt ?? world.heightAt ?? (() => GROUND);
  const base = new THREE.Vector3(gx, heightAt(gx, gz), gz);
  const way = skyDirection(SKY.seventh.azimuth, SKY.seventh.elevation);
  const star = createStarSprite({ from: new THREE.Vector3() });
  const sprite = star.object;
  sprite.material.map = whiteStar(sprite.material.map);
  sprite.material.color.set(SEVENTH.colour);
  sprite.material.depthTest = true;
  sprite.material.opacity = 0;
  sprite.name = 'Hátíð seventh star';
  sprite.renderOrder = -2;
  sprite.visible = false;
  world.scene.add(sprite);
  // Let the halo carry the handover. The painted star resolves again
  // against the sky and melts into light as the book opens.
  const shape = painted(world, 'sjounda', world.q?.name === 'low' ? 1 : 0);
  let gem;
  if (shape && world.camera) {
    shape.center();
    gem = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, fog: false, transparent: true, depthWrite: false,
    }));
    gem.name = 'Sjöunda stjarnan';
    gem.renderOrder = 8;
    world.scene.add(gem);
  }
  const halo = createLightPoints(world, { capacity: 1, name: 'Hátíð seventh halo' });
  const beams = createBeams(world, { capacity: 1, name: 'Hátíð seventh light' });
  const rings = createRings(world, { capacity: 1, name: 'Hátíð seventh disc' });
  const state = { level: 0, near: 0, light: 0 };
  const point = new THREE.Vector3();
  const through = new THREE.Vector3();
  let ticking = 0;
  // (the ride back, add-only) while set, the ride says where it is, how big, how bright and what its clock reads: ride()
  let riding = null;
  const origin = new THREE.Vector3();

  function frame() {
    const k = smooth(state.near);
    let distance = SKY_DISTANCE * (LOOK.distance / SKY_DISTANCE) ** k; // as it comes it seems to come evenly nearer
    let degrees = LOOK.far + (LOOK.close - LOOK.far) * k;
    let shown = state.level;
    origin.copy(base);
    const clock = riding ? riding.time : ticking; // the ride's star blinks on the song's second, not on a clock of its own
    if (riding) {
      origin.copy(riding.from);
      ({ distance, degrees } = riding);
      shown = riding.level;
    }
    point.copy(origin).addScaledVector(way, distance);
    const size = 2 * distance * Math.tan(THREE.MathUtils.degToRad(degrees) / 2);
    const blink = 1 - LOOK.blink.depth * (0.5 + 0.5 * Math.sin(clock * Math.PI * 2 * LOOK.blink.hz));
    const pulse = riding?.pulse ?? 0;
    const tint = riding?.tint ?? null;
    const hr = tint ? SRGB[0] * 0.72 + tint[0] * 0.28 : SRGB[0];
    const hg = tint ? SRGB[1] * 0.72 + tint[1] * 0.28 : SRGB[1];
    const hb = tint ? SRGB[2] * 0.72 + tint[2] * 0.28 : SRGB[2];
    const level = shown * blink;
    sprite.visible = level > 0.003;
    sprite.position.copy(point);
    sprite.scale.setScalar(size * (1 + 0.04 * Math.sin(clock * 5.3) + 0.03 * pulse));
    sprite.material.opacity = Math.min(1, level);
    sprite.material.rotation = 0.12 * Math.sin(clock * 0.9);
    if (gem) {
      const strength = riding
        ? smooth((clock - 4.5) / 3) * (1 - smooth((clock - 199.6) / 1.6)) * shown
        : (1 - smooth(state.light)) * smooth(shown * 1.8);
      gem.visible = strength > .002;
      if (gem.visible) {
        gem.position.copy(point);
        if (riding && world.camera.quaternion) gem.quaternion.copy(world.camera.quaternion);
        else gem.lookAt(world.camera.position);
        if (!c.reduced) {
          gem.rotateY(riding ? .27 * Math.sin(clock * .88) : .39 * Math.sin(clock * 1.66));
          gem.rotateZ(sprite.material.rotation);
        }
        gem.scale.setScalar(size * (.86 + .15 * blink) * (riding ? .92 + .04 * pulse : 1));
        gem.material.color.setScalar(1.02 + .23 * blink);
        gem.material.opacity = strength;
        sprite.material.opacity *= 1 - .58 * strength;
      }
    }
    halo.begin();
    halo.add(point.x, point.y, point.z, size * LOOK.halo * (1 + 0.16 * pulse), hr, hg, hb, Math.min(1, level * (0.8 + 0.16 * pulse)), 0);
    halo.end();
    beams.begin();
    rings.begin();
    if (state.light > 0.003 && shown > 0.003) {
      // through Egill wherever he is in his rise, on to the ground (so he is in its light all the way up)
      const him = world.actors?.get('egill')?.centre(through) ?? base;
      const k = point.y - him.y > 0.5 ? (point.y - base.y) / (point.y - him.y) : 1;
      const to = [point.x + (him.x - point.x) * k, base.y, point.z + (him.z - point.z) * k];
      beams.beam(point, to, LOOK.cone * (1 + 0.06 * pulse), hr, hg, hb, state.light * LOOK.coneLevel * (1 + 0.15 * pulse));
      // (the ride) its disc on the ground goes out as he leaves the top far below: it would land out over the sea of cloud
      const landed = riding ? Math.max(0, Math.min(1, 1 - (him.y - base.y - SEVENTH.height - 2) / RIDE_DISC)) : 1;
      if (landed > 0) rings.disc(to[0], base.y + 0.06, to[2], LOOK.disc, ...SRGB, state.light * LOOK.discLevel * landed);
    }
    beams.end();
    rings.end();
  }
  const effect = { label: 'hátíð seventh star', update(dt) { ticking += dt; frame(); return !c.ended && !disposed; } };
  let disposed = false;
  world.effects?.add?.(effect);
  frame();
  return {
    show(level) { state.level = Math.max(0, Math.min(1, level)); if (!riding) frame(); },
    near(u) { state.near = Math.max(0, Math.min(1, u)); if (!riding) frame(); },
    light(u) { state.light = Math.max(0, Math.min(1, u)); if (!riding) frame(); },
    /**
     * (add-only, the ride back) From now the ride places it: `distance` m from `from` (a Vector3) along SKY.seventh's way,
     * `degrees` across as seen from there, its light `level`, its blink and shimmer read from `time` (the song's second) and
     * not from its own clock; its cone still falls through Egill. Called every frame of the ride (drawn with the frame's effects,
     * after the actors); ride(null) gives it back to the festival's show(), near() and light(), which it keeps hearing meanwhile.
     */
    ride(to) {
      if (!to) { riding = null; frame(); return; }
      riding = {
        from: riding?.from?.copy(to.from) ?? to.from.clone(),
        distance: to.distance,
        degrees: to.degrees,
        level: Math.max(0, Math.min(1, to.level ?? 1)),
        time: to.time ?? 0,
        pulse: Math.max(0, Math.min(1, to.pulse ?? 0)),
        tint: Array.isArray(to.tint) ? to.tint : null,
      };
    },
    /** Where it is now (a live Vector3), and where it lifts Egill to: SEVENTH.height over his place. */
    point,
    place: { ...SKY.seventh },
    lift: base.clone().add(new THREE.Vector3(0, SEVENTH.height, 0)),
    base,
    colour: SEVENTH.colour,
    state: () => ({ ...state, at: point.toArray(), ...(riding ? { riding: { distance: riding.distance, degrees: riding.degrees, level: riding.level } } : {}) }),
    dispose() {
      disposed = true;
      sprite.removeFromParent();
      if (gem) {
        gem.removeFromParent();
        gem.geometry.dispose();
        gem.material.dispose();
      }
      star.dispose();
      halo.dispose();
      beams.dispose();
      rings.dispose();
    },
  };
}

// ---------------------------------------------------------------------------------------------
// The hero butterfly. Its feet on Mosi's right brow horn (chapter 1's POINTS.mosiHorn, the Head bone's frame), its wings opening
// and closing slowly as it sits; from follow()'s time it flies over FLY s to Egill and round him, a loop of LOOP m, its wings beating.
const BUTTERFLY_MODEL = new URL('../assets/critters/butterfly.glb', import.meta.url).href;
export const MOSI_HORN = ['Head', [0.358, 0.618, 0.647]];
const MOTH = { span: 0.42, feet: 0.0756, modelSpan: 0.36, fly: 2.2, loop: 0.85, lapHz: 0.35, up: 0.55 };
const rad = d => (d * Math.PI) / 180;
let loader = null;
const load = (world, url) => (world.loadModel ? world.loadModel(url) : (loader ??= new GLTFLoader()).loadAsync(url));

/** The point on Mosi's horn (a point spec: out => out), from his actor. */
export function hornOf(mosi) {
  const [bone, local] = MOSI_HORN;
  const node = mosi.model.getObjectByName(bone);
  return out => {
    if (!node) return out.copy(mosi.root.position).add(new THREE.Vector3(0, 3, 0));
    node.updateWorldMatrix(true, false);
    return node.localToWorld(out.set(...local));
  };
}

export function createMoth(world, { horn, heading = () => 0 } = {}) {
  const group = new THREE.Group();
  group.name = 'Hátíð moth';
  group.visible = false;
  world.scene.add(group);
  const wings = { L: null, R: null };
  let feet = MOTH.feet, span = MOTH.modelSpan;
  const ready = load(world, BUTTERFLY_MODEL).then(gltf => {
    const model = gltf.scene.clone(true);
    model.traverse(o => { if (o.isMesh) o.castShadow = false; });
    for (const side of ['L', 'R']) wings[side] = model.getObjectByName(`Wing${side}`) ?? null;
    const body = model.getObjectByName('Body');
    feet = body?.userData.feet ?? feet;
    span = body?.userData.span ?? span;
    group.add(model);
  }).catch(error => { console.warn('[hatid] the moth could not be loaded:', error?.message ?? error); });
  const loading = (world.loading ??= new Set());
  loading.add(ready);
  ready.then(() => loading.delete(ready));

  const at = new THREE.Vector3(); // where it is now (its feet / its middle in flight), whether or not its model has come
  const to = new THREE.Vector3(), seat = new THREE.Vector3();
  let mode = { kind: 'sit', point: horn, since: 0 };
  let rideSpec = null; // (add-only, Ferðin til baka) song-timed flight parameters around Egill
  let facing = 0;
  const yaw = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);

  function update(time) {
    let flap;
    if (rideSpec) {
      const t = rideSpec.time;
      const target = world.resolvePoint?.(rideSpec.point ?? mode.point, to) ?? (rideSpec.point ?? mode.point)(to);
      const lap = rideSpec.angle;
      const loop = rideSpec.loop ?? MOTH.loop;
      const up = rideSpec.up ?? MOTH.up;
      const amp = rideSpec.amp ?? 0.25;
      at.set(target.x + Math.cos(lap) * loop, target.y + up + amp * Math.sin(t * 1.9), target.z + Math.sin(lap) * loop);
      facing = -(lap * 180) / Math.PI - 90;
      flap = 0.25 + 0.75 * Math.abs(Math.sin(t * Math.PI * 2 * (rideSpec.flapHz ?? 4.5)));
      if (rideSpec.perch > 0 && rideSpec.finger) {
        const k = rideSpec.perch;
        at.lerp(rideSpec.finger(to), k);
        // Ease into a fixed heading without rotating once per orbit on his hand.
        facing += (rideSpec.restAngle - facing) * k;
        flap += (.36 + .14 * Math.sin(t * 3.2) - flap) * k;
      }
    } else if (mode.kind === 'sit') {
      if (!mode.point) return;
      world.resolvePoint?.(mode.point, at) ?? mode.point(at);
      facing = heading();
      flap = 0.35 + 0.35 * Math.sin(time * 1.4);
    } else {
      const age = Math.max(0, time - mode.since);
      const lap = rad(360 * MOTH.lapHz) * age;
      const target = world.resolvePoint?.(mode.point, to) ?? mode.point(to);
      seat.set(target.x + Math.cos(lap) * MOTH.loop, target.y + MOTH.up + 0.25 * Math.sin(age * 1.9), target.z + Math.sin(lap) * MOTH.loop);
      const k = smooth(age / MOTH.fly);
      at.lerpVectors(mode.from, seat, k);
      facing = -(lap * 180) / Math.PI - 90 * k; // along its loop, once it is on it
      flap = 0.25 + 0.75 * Math.abs(Math.sin(time * Math.PI * 2 * 4.5));
    }
    group.visible = true;
    const scale = MOTH.span / span;
    group.scale.setScalar(scale);
    group.quaternion.copy(yaw.setFromAxisAngle(Y, -rad(facing)));
    group.position.copy(at).addScaledVector(Y, feet * scale);
    if (wings.L) wings.L.rotation.x = flap;
    if (wings.R) wings.R.rotation.x = -flap;
  }

  return {
    ready, group, at,
    get mode() { return mode.kind; },
    /** Sits with its feet on `point` (a point spec), from now. */
    sitOn(point) { rideSpec = null; mode = { kind: 'sit', point, since: 0 }; },
    /** Leaves where it is at `time` and flies round `point` (a point spec: Egill), from then on. */
    follow(point, time) { rideSpec = null; mode = { kind: 'follow', point, since: time, from: at.clone() }; },
    /** (add-only, the ride back) Song-timed loop round Egill so the moth reacts to choruses, Mosi's bridge and the outro. */
    ride(spec) { rideSpec = spec; },
    update,
    dispose() { group.removeFromParent(); },
  };
}

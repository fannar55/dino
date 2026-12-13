// The friends in the song. Each owns a second skeleton, so we can cut from a
// tiny figure to a close-up and seek the song without posing the festival.
import * as THREE from 'three';
import { clone as cloneSkinned } from '../../dist/vendor/SkeletonUtils.js';
import { fullGeometry } from '../engine/character-lod.js';
import { bodyMesh } from '../engine/clip-probe.js';
import { blinkShape, lidMaterial } from '../engine/eyelids.js';
import { reachTwoBones } from '../engine/ik.js';
import { addPlateGlow } from '../engine/plate-glow.js';
import { turnBone } from '../engine/pose/egill-hands.js';
import { seededRandom } from '../engine/random.js';
import { SIT_DEPTH } from '../engine/riding.js';
import { MOSI_HORN } from './hatid-seventh.js';

const V3 = THREE.Vector3;
const Q = THREE.Quaternion;
const { degToRad: rad, clamp, euclideanModulo: loop } = THREE.MathUtils;
const up = new V3(0, 1, 0), right = new V3(0, 0, 1), forward = new V3(1, 0, 0);
const q = new Q(), identity = new Q(), axis = new V3(), offset = new V3();

// Keep actor.js's eye highlights and cavity shading. A festival material
// already wearing stage lights has its own uniforms tied to a live performance.
// Those skins start again with just their maps, with fresh plate lights below.
function cinemaSkin(source, rim) {
  const skin = source.clone();
  const storybook = source.customProgramCacheKey() === 'storybook-skin';
  skin.customProgramCacheKey = () => storybook ? 'ferdin-storybook' : 'ferdin-skin';
  skin.onBeforeCompile = (shader, renderer) => {
    if (storybook) source.onBeforeCompile(shader, renderer);
    shader.uniforms.uFerdinRim = rim;
    shader.fragmentShader = 'uniform float uFerdinRim;\n' + shader.fragmentShader.replace(
      '#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS >= 2
        // A little light through the fine hair and the thin edges of horns,
        // frills and wings. The second directional light is behind the cast.
        float grazing = 1.0 - clamp(dot(geometryViewDir, geometryNormal), 0.0, 1.0);
        float edgeLight = smoothstep(-0.38, 0.73, dot(geometryNormal, directionalLights[1].direction));
        vec3 scatter = mix(vec3(1.0), material.diffuseColor, 0.34);
        reflectedLight.directSpecular += scatter * directionalLights[1].color
          * (uFerdinRim * 0.34 * grazing * (0.32 + 0.68 * grazing) * edgeLight);
      #endif`);
  };
  return skin;
}

// Sample the baked tracks directly. Some clips (Mosi's idle, for instance)
// leave whole limbs unkeyed. Always start with the bind pose, even on repeat
// calls for the very same frame or following a jump backwards in the music.
function makeSampler(clips, bones) {
  const rest = Object.values(bones).map(b => [b, b.position.clone(), b.quaternion.clone(), b.scale.clone()]);
  const samplers = new Map();
  function sample(name, time, once, arm, weight) {
    const clip = clips.get(name) ?? clips.get('idle');
    let tracks = samplers.get(clip);
    if (!tracks) {
      tracks = clip.tracks.map(track => {
        const [key, property] = track.name.split('.');
        return { key, target: bones[key][property], curve: track.createInterpolant() };
      });
      samplers.set(clip, tracks);
    }
    const t = (once ?? clip.userData?.once) ? clamp(time, 0, clip.duration) : loop(time, clip.duration);
    for (const { key, target, curve } of tracks) {
      if (!arm) target.fromArray(curve.evaluate(t));
      else if (key.startsWith(arm) && /Shoulder|Arm|Hand/.test(key)) target.slerp(q.fromArray(curve.evaluate(t)), weight);
    }
  }
  return ({ clip = 'idle', time = 0, once, wave = 0, waveTime = time }, side) => {
    for (const [b, p, r, s] of rest) { b.position.copy(p); b.quaternion.copy(r); b.scale.copy(s); }
    sample(clip, time, once);
    if (wave && bones.RightHand && clips.has('wave')) {
      sample(side === 'Right' ? 'wave' : 'waveLeft', waveTime, false, side, wave);
    }
  };
}

// A point authored on the unposed mesh, attached to its carrying bone.
function bindPoint(body, bone, xyz) {
  const i = body.skeleton.bones.indexOf(bone);
  return [bone, new V3(...xyz).applyMatrix4(body.bindMatrix).applyMatrix4(body.skeleton.boneInverses[i])];
}

function anchors(name, body, bones) {
  const points = { head: [bones.Head], chest: [bones.Chest ?? bones.Shoulders] };
  const eyes = body.userData.face?.eyes;
  for (const [i, side] of ['Left', 'Right'].entries()) {
    const key = side.toLowerCase();
    const sign = i ? 1 : -1;
    const foot = bones['FrontFoot' + side[0]] ?? bones[side + 'Foot'];
    const hand = bones[side + 'Hand'] ?? bones[side + 'Claws'] ?? foot;
    points[key + 'Foot'] = [foot];
    points[key + 'Hand'] = name === 'egill' ? bindPoint(body, hand, [.05, .455, .305 * sign]) : [hand];
    if (eyes?.[i]) points[key + 'Eye'] = bindPoint(body, bones.Head, eyes[i].centre);
  }
  if (name === 'egill') points.seat = bindPoint(body, bones.Hips, [0, SIT_DEPTH, 0]);
  if (name === 'mosi') {
    const [bone, local] = MOSI_HORN;
    points.horn = [bones[bone], new V3(...local)];
    // The top of his bare back just behind the frill.
    points.saddle = bindPoint(body, bones.Body, [.493, 1.53, 0]);
  }
  if (name === 'flugedla') points.saddle = [bones.Spine, new V3(-.056, .198, .009)];
  if (name === 'uggedla') points.sail = bindPoint(body, bones.Hips, [.188, 7.273, -.006]);
  if (name === 'kambedla') {
    points.plate1 = bindPoint(body, bones.Spine, [.88, 3.33, .37]);
    points.plate2 = bindPoint(body, bones.Spine, [.19, 3.743, .01]);
    points.plate3 = bindPoint(body, bones.Hips, [-1.69, 3.055, .004]);
  }
  return points;
}

// Relative to the animal's frame so this also works as she banks or dives.
function rotate(root, bone, about, degrees) {
  if (degrees && bone) turnBone(bone, q.setFromAxisAngle(axis.copy(about).applyQuaternion(root.quaternion), rad(degrees)));
}

function expression({ root, body, bones }, { look = 0, turn = 0, jaw = 0, tilt = 0 }) {
  // Share the motion with the last neck joint. On Þórseðla this keeps the
  // base of her neck anchored even in the middle of the long liftUp clip.
  const neck = bones.Head.parent;
  rotate(root, neck, right, look * .32);
  rotate(root, neck, up, -turn * .32);
  rotate(root, bones.Head, right, look * .68);
  rotate(root, bones.Head, up, -turn * .68);
  rotate(root, bones.Head, forward, tilt);
  if (jaw && bones.Jaw) {
    const pitch = (body.userData.face?.mouth?.talk ?? 12) * jaw;
    // The jaw hinge follows him when he turns his face to the light.
    axis.copy(right).applyAxisAngle(up, -rad(turn)).applyQuaternion(root.quaternion);
    turnBone(bones.Jaw, q.setFromAxisAngle(axis, -rad(pitch)));
  }
}

function liftFoot({ root, bones }, side, step) {
  // Mosi answers the wave. His weight goes onto the opposite shoulder and
  // the toes come up, showing the sole before the foot lands on the beat.
  const sign = side === 'Right' ? 1 : -1;
  const leg = bones['FrontLeg' + side[0]];
  rotate(root, bones.Body, forward, -sign * 3 * step);
  rotate(root, bones.Tail1, up, -sign * 8 * step);
  rotate(root, leg, right, 56 * step);
  rotate(root, leg, forward, -sign * 8 * step);
  rotate(root, bones['FrontFoot' + side[0]], right, -20 * step);
  leg.position.y += .126 * step;
}

// The butterfly settles on his open palm. For the next cut the hand reaches
// out toward the star, his other arm trailing. The target and elbow pole are
// specified in Egill's own metres, so the pose survives a change of scale.
function gesture({ model, root, bones }, side, palm, reach) {
  const other = side === 'Right' ? 'Left' : 'Right';
  const sign = side === 'Right' ? 1 : -1;
  const aim = (arm, level, target, pole) => {
    const hand = bones[arm + 'Hand'];
    const old = hand.getWorldPosition(new V3());
    const goal = old.lerp(model.localToWorld(target), level);
    reachTwoBones(bones[arm + 'UpperArm'], bones[arm + 'LowerArm'], hand, goal, model.localToWorld(pole));
  };
  if (palm) {
    aim(side, palm, new V3(.213, .747, .115 * sign), new V3(.04, .39, .31 * sign));
    const hand = bones[side + 'Hand'];
    // Extend the fingers forward and slightly up from the wrist.
    const from = axis.set(.013, -.032, .019 * sign).normalize().applyQuaternion(hand.getWorldQuaternion(q));
    const to = offset.set(1, .32, -.25 * sign).normalize().applyQuaternion(root.quaternion);
    turnBone(hand, q.setFromUnitVectors(from, to).slerp(identity, 1 - palm));
    rotate(root, hand, forward, sign * 67 * palm);
    rotate(root, hand, right, 8 * palm);
  }
  if (reach) {
    aim(side, reach, new V3(.24, .98, .17 * sign), new V3(.25, .6, .35 * sign));
    aim(other, reach, new V3(-.22, .45, -.25 * sign), new V3(-.12, .36, -.4 * sign));
  }
}

// The sit clip is made for a chair. Bring both knees out to straddle the
// broad back and keep the soles turned down, clear of the host's skin.
function astride({ model, bones }, low) {
  for (const side of ['Left', 'Right']) {
    const sign = side === 'Right' ? 1 : -1;
    const shin = bones[side + 'LowerLeg'], foot = bones[side + 'Foot'];
    const sole = foot.getWorldQuaternion(new Q());
    const ankle = model.localToWorld(new V3(.01, low ? .163 : .343, .349 * sign));
    const knee = model.localToWorld(new V3(.236, .392, .291 * sign));
    reachTwoBones(bones[side + 'UpperLeg'], shin, foot, ankle, knee);
    foot.quaternion.copy(shin.getWorldQuaternion(q).invert().multiply(sole));
  }
}

function makeRig(actor) {
  const { name, clips } = actor;
  const root = new THREE.Group();
  root.name = 'Ferðin · ' + name;
  const model = cloneSkinned(actor.model);
  const body = bodyMesh({ model });
  root.add(model);
  model.position.set(0, 0, 0);
  model.quaternion.identity();
  model.scale.setScalar(1);
  model.visible = body.visible = true;
  body.geometry = fullGeometry(bodyMesh(actor));
  body.frustumCulled = false;
  body.castShadow = body.receiveShadow = false;
  const rim = { value: 1 };
  const skin = cinemaSkin(body.material, rim);
  const pigment = skin.color.clone();
  body.material = skin;
  const shells = [];
  model.traverse(o => { if (o.isMesh && o !== body) shells.push(o); });
  let lids;
  for (const shell of shells) {
    if (shell.material.name === 'eyelids') {
      lids = shell;
      lids.material = lidMaterial({ roughness: skin.roughness });
      lids.skeleton = body.skeleton;
      lids.receiveShadow = lids.visible = false;
    } else shell.removeFromParent(); // the festival's shadow-only caster
  }
  const glow = name === 'kambedla' ? addPlateGlow({ name, model }, { dull: .22, base: 1.7 }) : null;
  body.skeleton.pose();
  root.updateMatrixWorld(true);
  const bounds = body.geometry.boundingBox.clone().applyMatrix4(body.matrixWorld);
  const height = bounds.max.y - bounds.min.y;
  model.position.y = -bounds.min.y;
  const bones = Object.fromEntries(body.skeleton.bones.map(b => [b.name, b]));
  const points = anchors(name, body, bones);
  const sample = makeSampler(clips, bones);
  const random = seededRandom(name);
  const times = [1 + random(), 3.5 + random(), 6 + random(), 8.5 + random()];
  const blinkAt = t => Math.max(...times.map(at => blinkShape(loop(t, 10) - at)));
  const rig = { root, model, bones, body };
  let near, waveSide;

  function pose(options) {
    const { x = 0, y = 0, z = 0, h = 1, yaw = 0, pitch = 0, roll = 0, time = 0, step = 0, palm = 0, reach = 0,
      opacity = 1, tint = 0xffffff, blink = blinkAt(time), plates } = options;
    root.visible = h > 0 && opacity > 0;
    root.position.set(x, y, z);
    root.rotation.set(rad(roll), -rad(yaw), rad(pitch), 'YZX');
    root.scale.setScalar(Math.max(1e-6, h) / height);
    near = Math.cos(rad(yaw)) >= 0 ? 'Right' : 'Left';
    waveSide = options.waveSide ? (options.waveSide === 'left' ? 'Left' : 'Right') : near;
    sample(options, waveSide);
    expression(rig, options);
    if (name === 'egill' && options.clip === 'sit') astride(rig, options.lowSeat);
    if (name === 'mosi' && step) liftFoot(rig, near, step);
    if (name === 'egill' && (palm || reach)) gesture(rig, waveSide, palm, reach);
    root.updateMatrixWorld(true);
    if (glow) {
      for (let i = 0; i < glow.rows; i++) glow.setRow(i, plates?.[i] ?? .24, { duration: 0 });
    }
    const material = body.material;
    material.opacity = clamp(opacity, 0, 1);
    if (material.transparent !== (opacity < 1)) {
      material.transparent = opacity < 1;
      material.needsUpdate = true;
    }
    material.color.set(tint).multiply(pigment);
    rim.value = options.rim ?? 1;
    if (lids) {
      lids.visible = blink > .002 && opacity >= .99;
      lids.material.userData.lidClose.set(blink, blink);
    }
    return root;
  }

  function point(key) {
    const side = (key === 'hand' ? waveSide : near).toLowerCase();
    if (key === 'hand') key = side + 'Hand';
    if (key === 'eye') key = side + 'Eye';
    if (key === 'foot') key = side + 'Foot';
    const [bone, local] = points[key] ?? [bones[key] ?? root];
    return bone.localToWorld(local?.clone() ?? new V3());
  }

  return {
    root, pose, point,
    dispose() {
      root.removeFromParent();
      glow?.dispose();
      skin.dispose();
      lids?.material.dispose();
      body.skeleton.dispose();
    },
  };
}

/**
 * pose(name, { x, y, z, h }) puts the feet there with bind height h.
 * At yaw 0 he faces right, at 90 the viewer. Positive pitch and look
 * lift him and his head respectively. All angles are degrees.
 * point(name, anchor[, dx, dy, dz]) returns a fresh point in world units.
 */
export function createCast(world, scene) {
  const cast = new Map();
  for (const [name, actor] of world.actors) {
    const rig = makeRig(actor);
    cast.set(name, rig);
    rig.root.visible = false;
    scene.add(rig.root);
  }
  return {
    begin() { for (const rig of cast.values()) rig.root.visible = false; },
    pose(name, options = {}) { return cast.get(name).pose(options); },
    point(name, anchor, x = 0, y = 0, z = 0) {
      return cast.get(name).point(anchor).add(offset.set(x, y, z));
    },
    dispose() {
      for (const rig of cast.values()) rig.dispose();
      cast.clear();
    },
  };
}

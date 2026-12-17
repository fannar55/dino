// Egill's own skin, for the climb only. Use bind coordinates so the small
// movements stay on the same tufts, hem and cheeks as he turns and waves.
import * as T from 'three';
import { reachTwoBones } from '../engine/ik.js';
import { fingerOf } from './hatid-moments.js';
import { SONG } from './ferdin-song.js';
import { DRAW } from './ferdin-kvedjur.js';

const smooth = x => T.MathUtils.smoothstep(x, 0, 1);
const windowAt = (t, a, b, c, d) => smooth((t - a) / (b - a)) * (1 - smooth((t - c) / (d - c)));
const HEAD = `
uniform vec4 uRide; // time, breeze, smile, light
varying vec3 vRideBind;
`;
const WIND = `
vRideBind = position;
float crest = smoothstep(.972, 1.07, position.y);
float curl = sin(6.7 * uRide.x + 23. * position.x + 18. * position.z);
transformed.y += crest * uRide.y * (.005 + .005 * curl);
transformed.z += crest * uRide.y * .006 * sin(5.3 * uRide.x + 21. * position.x);
float hem = smoothstep(.47, .54, position.y) * (1. - smoothstep(.59, .71, position.y))
  * (1. - smoothstep(.084, .145, abs(position.z)));
transformed.x += hem * uRide.y * .006 * sin(8. * uRide.x + 48. * position.y + 20. * position.z);
float smile = smoothstep(.09, .118, position.x) * (1. - smoothstep(.009, .036, abs(position.y - .837)))
  * smoothstep(.006, .034, abs(position.z)) * (1. - smoothstep(.046, .074, abs(position.z)));
transformed.y += uRide.z * smile * .013;
transformed.z += uRide.z * smile * position.z * .08;
`;
const LIGHT = `
float cheek = smoothstep(.69, .85, vRideBind.y) * smoothstep(-.075, .075, vRideBind.x);
float gleam = 1. - smoothstep(.018, .157, abs(vRideBind.z - .155 * sin(2.15 * uRide.x) + .42 * (vRideBind.y - .89)));
totalEmissiveRadiance += vec3(.34, .164, .036) * uRide.w * cheek * (.36 + .64 * gleam);
`;

export function travellerSkin(egill) {
  let mesh;
  egill?.model?.traverse(o => {
    if (o.isSkinnedMesh && o.userData?.face?.eyes && o.material?.isMeshStandardMaterial) mesh = o;
  });
  if (!mesh) return null;
  const source = mesh.material;
  const material = source.clone();
  const values = new T.Vector4(0, 0, 0, 0);
  material.customProgramCacheKey = () => source.customProgramCacheKey() + '-ferdin-egill-v1';
  material.onBeforeCompile = (shader, renderer) => {
    source.onBeforeCompile(shader, renderer);
    shader.uniforms.uRide = { value: values };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', chunk => chunk + HEAD)
      .replace('#include <begin_vertex>', chunk => chunk + WIND);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', chunk => chunk + HEAD)
      .replace('#include <emissivemap_fragment>', chunk => chunk + LIGHT);
  };
  return {
    mesh, material, values,
    dispose() {
      if (mesh.material === material) mesh.material = source;
      material.dispose();
    },
  };
}

export function reachAt(t, reduced = false, drawing = false) {
  const close = reduced ? 0 : windowAt(t, 7.1, 8.6, 9.85, 11.6);
  const perch = windowAt(t, 155.65, 156.94, 158.36, 159.62);
  const watch = drawing ? windowAt(t, DRAW.from - 1.65, DRAW.from, DRAW.rise + .42, DRAW.rise + 2.4) : 0;
  const hand = Math.max(close * .76, windowAt(t, 155, 156.39, 158.75, 160.16), watch);
  return { hand, perch: Math.max(.69 * close, perch, watch) };
}

export function createTraveller(egill, reduced, skin = travellerSkin(egill)) {
  if (skin) skin.mesh.material = skin.material;
  const [upper, lower, hand] = ['RightUpperArm', 'RightLowerArm', 'RightHand'].map(name => egill.model?.getObjectByName(name));
  const arm = upper && lower && hand ? [upper, lower].map(bone => ({
    bone, before: new T.Quaternion(), after: new T.Quaternion(),
  })) : [];
  const goal = new T.Vector3(), pole = new T.Vector3();
  let active = false;
  function restore() {
    if (!active) return;
    for (const { bone, before, after } of arm) {
      // The mixer normally replaces our pose. Only undo our own last layer.
      if (bone.quaternion.equals(after)) bone.quaternion.copy(before);
    }
    active = false;
  }
  function pose(weight) {
    restore();
    if (!arm.length || weight <= 0) return;
    for (const { bone, before } of arm) before.copy(bone.quaternion);
    egill.root.localToWorld(goal.set(.174, .815, .234));
    egill.root.localToWorld(pole.set(-.04, .52, .31));
    reachTwoBones(upper, lower, hand, goal, pole);
    for (const { bone, before, after } of arm) {
      bone.quaternion.slerp(before, 1 - weight);
      after.copy(bone.quaternion);
    }
    active = true;
  }
  function light(t, flash, handWeight) {
    if (!skin) return;
    const ascent = windowAt(t, 1, 5, 10, 15);
    const final = windowAt(t, SONG.held.from - 1.4, SONG.held.from + .6, SONG.held.to - 1, SONG.held.to + .9);
    const smile = Math.max(handWeight, flash * .76, ascent * .68, final);
    const light = Math.max(ascent * .78, final, flash, smile * .6);
    skin.values.set(reduced ? 0 : t, reduced ? 0 : smooth(t / 3) * (.44 + .56 * Math.max(ascent, final)), smile, reduced ? light * .56 : light);
  }
  return {
    pose, light, finger: arm.length ? fingerOf(egill) : null,
    dispose() { restore(); skin?.dispose(); },
  };
}

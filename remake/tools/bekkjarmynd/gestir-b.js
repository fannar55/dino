// Guests of lines 74-95 and the last photograph: the blue whale, and Þórseðla's giant cousin.
import * as T from 'three';
import { createCast } from '../../chapters/ferdin-cast.js';
import { soft } from './hlutir.js';

const { max, min, sin, PI } = Math;
const smooth = (a, b, x) => { const k = min(1, max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** The blue whale, 25 m, its nose towards +x and its belly on the origin. `sway(k)`: the tail's beat, -1 to 1 (up is +); `lift`: the flukes held up, degrees. */
async function blueWhale(scene) {
  // the spine from the shoulders to the flukes, each joint in the next one's hands
  const one = await soft(scene, 'steypireydur', { long: 25, straight: 180, ratio: 0.5, joints: [[3, 3.2, 0], [-2.5, 3.4, 0, 0], [-6, 3.8, 0, 1], [-9, 4.2, 0, 2], [-11, 4.5, 0, 3]], weigh: x => {
    const at = [3, -2.5, -6, -9, -11], out = [0, 0, 0, 0, 0]; if (x >= at[0]) return [1, 0, 0, 0, 0];
    for (let i = 0; i < 4; i++) if (x < at[i] && x >= at[i + 1]) { const k = smooth(0, 1, (at[i] - x) / (at[i] - at[i + 1])); out[i] = 1 - k; out[i + 1] = k; return out; }
    return [0, 0, 0, 0, 1];
  } });
  one.group.traverse(o => { if (o.isMesh) { o.material.roughness = 0.38; o.material.envMapIntensity = 1.15; } });
  return { ...one, hide() { one.begin(); }, /** The tail: `k` -1 to 1 for its beat, `lift` degrees up all along it. */ sway(k, lift = 0) { [0, 2, 4, 6, 7].forEach((share, i) => one.bend(i, 0, 0, i ? -share * k - lift * [0, 0.16, 0.24, 0.3, 0.3][i] : 0)); one.settle(); } };
}

/** Argentinosaurus: Þórseðla's own shape at 35 m in another colour. pose() as the friends', always at her true size. */
function giant(film, scene) {
  const { friends } = film, cast = createCast({ actors: new Map([['thorsedla', friends.world.actors.get('thorsedla')]]) }, scene), h = friends.heights.thorsedla * 1.6;
  const root = cast.pose('thorsedla', { h }); let skin = null;
  root.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (o.isSkinnedMesh && o.material.name !== 'eyelids') skin ??= o.material; } });
  const before = skin.onBeforeCompile, key = skin.customProgramCacheKey();
  skin.customProgramCacheKey = () => `${key} frænka`;
  skin.onBeforeCompile = (shader, renderer) => {
    before.call(skin, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 was = pow(max(diffuseColor.rgb, vec3(0.)), vec3(1. / 2.2)); float g = dot(was, vec3(.3, .59, .11)), warm = clamp((was.r - was.b) * 1.35, 0., 1.);
        vec3 deep = vec3(.075, .036, .021), mid = vec3(.255, .125, .070), pale = vec3(.72, .53, .33);
        vec3 hers = mix(mix(deep, mid, smoothstep(.12, .62, g)), pale, smoothstep(.66, .95, g) * (1. - .55 * warm)); diffuseColor.rgb = mix(diffuseColor.rgb, hers, smoothstep(.02, .10, g)); }`);
  };
  skin.needsUpdate = true; root.visible = false;
  return { root, h, scale: 1.6, pose: o => cast.pose('thorsedla', { rim: 0, clip: 'idle', time: 0, ...o, h }), point: k => cast.point('thorsedla', k), hide() { cast.begin(); root.visible = false; } };
}

export async function guests(film, { now, scene }) {
  const [whale] = await Promise.all([blueWhale(now)]);
  return { whale, giant: giant(film, scene) };
}

// A child who is wet through (`uWet` 0 to 1): clothes and hair darker, everything glossy. Used by class.js and, for Egill's own skin, by
// friends.js; `uParts` says which part of the child a texel is (krakkar.js).
export const WET = `#include <roughnessmap_fragment>
  if (uWet > 0.) {
    vec4 cloth = texture2D(uParts, vMapUv); float soaked = clamp(cloth.x + cloth.y + cloth.z + cloth.w, 0., 1.);
    diffuseColor.rgb *= 1. - uWet * (.08 + .47 * soaked); roughnessFactor = mix(roughnessFactor, mix(.32, .26, soaked), uWet);
  }`;

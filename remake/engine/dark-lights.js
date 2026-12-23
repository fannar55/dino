import * as THREE from 'three';

// A light that is out costs nothing. three reckons every point light of the scene for every pixel of everything lit (its distance, its
// falloff, both lobes of a skin) and only then multiplies by the light's colour, so a light kept at 0 until the magic comes (chapter 1's
// Kafli1Glow: making it visible later would build every program again) is paid for in every frame before and after. Here the pixel asks
// for the colour first. Call before any material compiles; if three's chunk changes (an upgrade) it is left as it is.
const POINT = /getPointLightInfo\( pointLight, geometryPosition, directLight \);[\s\S]*?RE_Direct\([^;]*;/;
const ASKED = 'if ( pointLight.color != vec3( 0.0 ) ) {';

export function darkLightsChunk(chunk = THREE.ShaderChunk.lights_fragment_begin) {
  return chunk.includes(ASKED) || !POINT.test(chunk) ? chunk : chunk.replace(POINT, lit => `${ASKED}\n\t\t${lit}\n\t\t}`);
}

export function installDarkLights() {
  THREE.ShaderChunk.lights_fragment_begin = darkLightsChunk();
}

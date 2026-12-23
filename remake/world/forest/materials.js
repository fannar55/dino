// Forest materials. All of them are three's MeshLambertMaterial (cheap, per-pixel, shadows and
// the engine's height fog for free) patched in onBeforeCompile with:
//   - wind from the shared uniforms in engine/wind.js (never copied, the objects are shared),
//   - wrap lighting and a warm glow when foliage is backlit by the sun,
//   - fake canopy shade outside the shadow map: baked sky visibility per vertex plus a cheap
//     dappled-light pattern, so the deep forest is darker without more shadow maps.
import * as THREE from 'three';
import { FEN, FOREST, BEAT_SHARE, PIVOT, WIND_PEAK } from './config.js';
import { createRng } from './random.js';
import { runSync } from './slices.js';
import { GROW, cardBand } from './batch.js';
import { LEAF_PICTURE } from './leaf-picture.js';

/** Tileable 128x128 noise: R dapple blobs, G medium fbm, B coarse fbm, A fine grain. */
export function createNoiseTexture(seed, size = 128) {
  return runSync(createNoiseTextureSteps(seed, size));
}

/** createNoiseTexture as steps (slices.js): a row at a time. */
export function* createNoiseTextureSteps(seed, size = 128) {
  const rng = createRng(seed, 'noise-texture');
  const lattice = (n) => Float32Array.from({ length: n * n }, () => rng.next());
  const layers = [4, 8, 16, 32, 64].map(n => ({ n, L: lattice(n) }));
  const smooth = t => t * t * (3 - 2 * t);
  const sample = ({ n, L }, x, y) => {
    const fx = (x / size) * n, fy = (y / size) * n;
    const x0 = Math.floor(fx) % n, y0 = Math.floor(fy) % n;
    const x1 = (x0 + 1) % n, y1 = (y0 + 1) % n;
    const tx = smooth(fx - Math.floor(fx)), ty = smooth(fy - Math.floor(fy));
    const a = L[y0 * n + x0] + (L[y0 * n + x1] - L[y0 * n + x0]) * tx;
    const b = L[y1 * n + x0] + (L[y1 * n + x1] - L[y1 * n + x0]) * tx;
    return a + (b - a) * ty;
  };
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const dapple = sample(layers[2], x, y) * 0.6 + sample(layers[3], x, y) * 0.4;
      const medium = sample(layers[1], x, y) * 0.5 + sample(layers[2], x, y) * 0.3 + sample(layers[3], x, y) * 0.2;
      const coarse = sample(layers[0], x, y) * 0.6 + sample(layers[1], x, y) * 0.4;
      const fine = sample(layers[4], x, y) * 0.6 + sample(layers[3], x, y) * 0.4;
      data[i] = Math.round(dapple * 255);
      data[i + 1] = Math.round(medium * 255);
      data[i + 2] = Math.round(coarse * 255);
      data[i + 3] = Math.round(fine * 255);
    }
    yield;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// The painted leaves (leaf-picture.js) on crowns and bushes: a step a texel (0 to 255), and their mean tone, which they have far off (the
// far cards, createVegetationMaterial's leafFade) and where a surface faces two axes nearly alike.
const LEAF_STEPS = Uint8Array.from(LEAF_PICTURE.steps.replaceAll('\n', ''),
  letter => Math.round('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'.indexOf(letter) * 255 / 63));
const LEAF_TONE = LEAF_PICTURE.tone;
export const LEAF_MEAN = LEAF_TONE[0] + (LEAF_TONE[1] - LEAF_TONE[0]) * LEAF_STEPS.reduce((sum, step) => sum + step, 0) / (LEAF_STEPS.length * 255);
// The same for the shader. LEAF_LAY turns and scales a place on a crown to the picture's own axes, LEAF_TONE is what the first and the last
// step multiply the crown's colour by, LEAF_SEAM how near alike two parts of a unit normal are when the leaves begin to ease into their mean,
// LEAF_TEXELS the picture's texels a metre.
const LEAF_GLSL = (() => {
  const turn = LEAF_PICTURE.turn * Math.PI / 180;
  const c = (Math.cos(turn) / LEAF_PICTURE.side).toFixed(6), s = (Math.sin(turn) / LEAF_PICTURE.side).toFixed(6);
  return `const mat2 LEAF_LAY = mat2( ${c}, -${s}, ${s}, ${c} );
const vec2 LEAF_TONE = vec2( ${LEAF_TONE.map(t => t.toFixed(4)).join(', ')} );
const float LEAF_MEAN = ${LEAF_MEAN.toFixed(5)};
const float LEAF_SEAM = 0.12;
const float LEAF_TEXELS = ${(LEAF_PICTURE.size / LEAF_PICTURE.side).toFixed(3)};`;
})();

/** The painted leaves' texture: one channel, a step a texel. */
export function createLeafTexture() {
  const tex = new THREE.DataTexture(LEAF_STEPS, LEAF_PICTURE.size, LEAF_PICTURE.size, THREE.RedFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// The theme's beat, smooth and in time with the music: uBeats is the forest's beat count, folded into [0, 4), which follows the music's
// grid without jumping when its playhead jumps (engine/beat.js: followBeat). forestWave( shift, period ) is a wave `period` beats long
// at the count less `shift` beats: 1 on the beats that are a whole number of periods (strong beats, for waves of two and four), nothing
// halfway between, a cosine in between, so it moves on without a break, across the fold too (engine/beat.js: waveAt is the same wave).
// With no beat to follow (no theme.json: uBeats is NO_BEAT, below 0) every wave holds its middle. The grass reads it as well.
export const BEAT_GLSL = /* glsl */`
uniform float uBeats;
float forestWave( float shift, float period ) {
  return uBeats < 0.0 ? 0.5 : 0.5 + 0.5 * cos( 6.2831853 * fract( ( uBeats - shift ) / period ) );
}`;

// The beat comes on top of the wind: at the crest of its wave BEAT_SHARE (config.js) of a part's own `sway`, the metres it bends at
// full wind (aWind.y), along the wind and whatever the gust is doing. A tree's parts (trunks, crowns, needles and tree-fern trunks,
// aTree 1) crest once in four beats, a plant's (fronds, stems, stalks, bushes, aTree 0) once in two, and a tree fern's frond mixes
// the two by the share of its sway that is its trunk top's (aTree between, batch.js). Each plant takes 0.8 to 1 of its wave by its
// wind phase, as it does of the dance, so the forest moves together but not as one block. The tree parts bake their sway from
// maxSwayDeg, so the crest is at most beatAmplitudeDeg more lean at their tops: 3 degrees with the beat. Fronds, stems and stalks
// have weights of their own (LEAN in species.js), scaled there so that at the crest they stay within 3 degrees or, where they
// already leaned further, at the peak they had before the beat. The grass ripples with the beat on a wave of its own (grass.js).
const PERIODS = FOREST.wind.beatPeriods;
export const WIND_GLSL = /* glsl */`
uniform float uWindTime;
uniform float uWindStrength;
uniform vec2 uWindDirection;
uniform vec4 uTreeTap;
uniform vec2 uTreeSide;
#ifdef REED_BED
uniform vec4 uReedBed;
uniform float uReedSpread;
#endif
${BEAT_GLSL}
vec3 forestWind(vec3 wp, vec4 w, float tree) {
  float phase = w.x * 6.2831853;
  float sway = w.y * ${FOREST.wind.swayScale.toFixed(3)};
  float flutter = w.z * ${FOREST.wind.flutterScale.toFixed(3)};
  float t = uWindTime;
  float along = dot(wp.xz, uWindDirection);
  float gust = 0.5 + 0.5 * sin(along * 0.07 - t * 0.55) * sin(along * 0.023 - t * 0.21 + 1.7);
  float strength = uWindStrength * (0.45 + 0.55 * gust);
  float osc = sin(t * 0.9 + phase) * 0.6 + sin(t * 1.63 + phase * 1.7) * 0.25;
  vec2 side = vec2(-uWindDirection.y, uWindDirection.x);
  float beat = mix(forestWave(0.0, ${PERIODS.plants.toFixed(1)}), forestWave(0.0, ${PERIODS.trees.toFixed(1)}), tree) * (0.8 + 0.2 * fract(w.x * 7.31)); // the plant's own 0.8 to 1 of its wave
  // a gust (strength over 1: chapter 4's wind task) leans every part as far as full wind's strongest swing does, and no further
  float lean = min(strength * (0.55 + 0.45 * osc), ${WIND_PEAK.along.toFixed(4)}) + ${BEAT_SHARE.toFixed(3)} * beat; // the beat comes on top, whatever the gust is doing
  vec2 bend = uWindDirection * (sway * lean);
  // Each plant in a batch has one wind phase. Keep the impulse local in case
  // another tree has the same byte. Use the same bend in the shadow pass.
  if (uTreeTap.w != 0.0 && abs(w.x - uTreeTap.z) < 0.001 && distance(wp.xz, uTreeTap.xy) < 12.0) {
    bend += uTreeSide * uTreeTap.w * min(1.0, 3.6 * sway);
  }
  bend += side * sway * min(strength, 1.0) * 0.22 * sin(t * 1.27 + phase * 2.3);
  vec3 off = vec3(bend.x, -0.08 * dot(bend, bend), bend.y);
  // A floating pad moves as one piece, including the flower. Negative tags are reserved for these.
  if (uTreeTap.z < 0.0 && abs(w.x + uTreeTap.z + 1.0) < 0.001 && distance(wp.xz, uTreeTap.xy) < 1.6) {
    off.y -= uTreeTap.w;
  }
  float f = flutter * strength;
  off += f * vec3(sin(t * 5.1 + phase * 7.0 + wp.y * 1.9), 0.5 * sin(t * 6.3 + phase * 3.0 + wp.x * 1.3), sin(t * 5.7 + phase * 5.0 + wp.z * 2.1));
  return off;
}`;

// Parts that move about a pivot of their own, beyond the wind: a fern leans away from a character, a flower head nods, a mushroom
// hops. batch.js bakes each vertex's pivot as aPivot (the last byte, PIVOT in config.js, says which part it is; the others say where
// about) and forestPivot returns the offset to add to the vertex on top of forestWind's. It needs the footprint capsules of ACTOR_GLSL
// (terrain.js), which the grass lies down under too, and the wind's uDance (engine/beat.js: danceOf).
//   lean  A fern vertex `lever` metres above the plant's foot is turned about the foot, away from the nearest part of the capsule
//         (from its middle outward along its length, where "nearest" would flip between its two sides), by an angle that eases
//         from forestLean where the footprint is to nothing forestLeanReach metres beyond it (for a footprint the size of the grass's
//         own, forestFootRadius; a smaller actor has a smaller reach). Turned, not shortened: a lean.
//   hop   A mushroom rises by uDance.y of forestHop, and is squashed by uDance.z of forestSquash of its height (a negative number
//         stretches it), about its foot.
//   nod   A flower head turns about the tip of its stem by uDance.x of forestNod, to dip toward the way it faces.
// Each plant takes its own share of the dance, 0.8 to 1, from the phase of its wind, so a field of them does not move as one.
const BEND = FOREST.fernBend;
const DANCE = FOREST.dance;
const RADIANS = Math.PI / 180;
export const PIVOT_GLSL = /* glsl */`
attribute vec4 aPivot;
uniform vec3 uDance;
const float forestReach = ${FOREST.pivot.reach.toFixed(3)};
const float forestHeight = ${FOREST.pivot.height.toFixed(3)};
const float forestNodSteps = ${PIVOT.nodSteps.toFixed(1)};
const float forestNod = ${(DANCE.nodDeg * RADIANS).toFixed(6)};
const float forestHop = ${DANCE.hop.toFixed(4)};
const float forestSquash = ${DANCE.squash.toFixed(4)};
const float forestLean = ${(BEND.leanDeg * RADIANS).toFixed(6)};
const float forestLeanReach = ${BEND.reach.toFixed(3)};
const float forestFootRadius = ${FOREST.grass.footprint.radius.toFixed(3)};
vec2 forestActorAway( vec2 p, int i ) {
  vec4 a = uActors[ i ];
  vec4 s = uActorShape[ i ];
  vec2 d = p - a.xy;
  vec2 local = vec2( dot( d, a.zw ), dot( d, vec2( -a.w, a.z ) ) );
  vec2 beyond = vec2( local.x - clamp( local.x, -s.x, s.x ), local.y );
  vec2 dir = mix( local, beyond, smoothstep( 0.0, 0.3, length( beyond ) ) );
  dir /= max( length( dir ), 1e-4 );
  return dir.x * a.zw + dir.y * vec2( -a.w, a.z );
}
vec3 forestFernLean( vec2 p, float lever ) {
  vec2 push = vec2( 0.0 );
  for ( int i = 0; i < 4; i ++ ) {
    if ( i >= uActorCount ) break;
    float reach = forestLeanReach * uActorShape[ i ].y / forestFootRadius; // a smaller footprint, a smaller lean
    push += forestActorAway( p, i ) * ( 1.0 - smoothstep( -0.2, reach, forestActorDistance( p, i ) ) );
  }
  float len = length( push );
  float angle = forestLean * min( len, 1.0 );
  vec2 dir = push / max( len, 1e-4 );
  return vec3( dir.x * sin( angle ), cos( angle ) - 1.0, dir.y * sin( angle ) ) * lever;
}
vec3 forestPivot( vec3 wp, vec4 w, vec4 a ) {
  float code = floor( a.w * 255.0 + 0.5 );
  if ( code < 0.5 ) return vec3( 0.0 );
  if ( code < 1.5 ) return forestFernLean( wp.xz, a.x * forestHeight );
  vec3 rel = ( a.xyz * 255.0 - 127.0 ) * ( forestReach / 127.0 );
  float own = 0.8 + 0.2 * fract( w.x * 7.31 );
  if ( code < 2.5 ) {
    float squash = uDance.z * forestSquash * own;
    return vec3( rel.x * 0.5 * squash, uDance.y * forestHop * own - rel.y * squash, rel.z * 0.5 * squash );
  }
  float facing = ( code - 3.0 ) * ( 6.2831853 / forestNodSteps );
  vec3 axis = vec3( sin( facing ), 0.0, -cos( facing ) );
  float angle = uDance.x * forestNod * own;
  vec3 turned = rel * cos( angle ) + cross( axis, rel ) * sin( angle ) + axis * ( dot( axis, rel ) * ( 1.0 - cos( angle ) ) );
  return turned - rel;
}`;

// A small plant grows out of the ground at the edge of its distance and shrinks back into it there (batch.js GROW and growAt, which
// this is): its size is 1 - smoothstep(from * cut, cut, d), d the camera's distance to its foot, and the whole plant, as the wind, the
// dance and whatever else moved it, is drawn that size about its foot. aGrow's w is 0 for a plant that never shrinks; a mesh without
// aGrow reads (0, 0, 0, 1), which is none either.
export const GROW_GLSL = /* glsl */`
attribute vec4 aGrow;
vec3 forestGrown( vec3 p ) {
  if ( aGrow.w <= 0.0 || aGrow.w > 0.99 ) return p;
  vec3 foot = position + aGrow.xyz * ${GROW.reach.toFixed(1)};
  float cut = aGrow.w * ${GROW.far.toFixed(1)};
  float d = distance( ( modelMatrix * vec4( foot, 1.0 ) ).xyz, cameraPosition );
  return foot + ( p - foot ) * ( 1.0 - smoothstep( ${GROW.from.toFixed(3)} * cut, cut, d ) );
}`;
const GROW_LINE = 'transformed = forestGrown( transformed );';

// A far tree fades into its card over the band round cardFrom (batch.js CARD_BAND and cardFadeAt, which forestCardShare is): uCardFade
// is the band, [all mesh, all card] in metres to the tree's mid-height, which the place that has cards sets each frame (one object,
// shared by its plants' fading materials and its cards' material; far off, 1e9, where nothing fades). In the band a pixel shows the
// tree's mesh where forestDither (a 4x4 ordered threshold, fixed on the screen) is at least the card's share, and the card where it is
// under it: one threshold, so the two take turns pixel by pixel, never both and never neither, and nothing has to be sorted.
export const CARD_FADE_GLSL = /* glsl */`
uniform vec2 uCardFade;
float forestCardShare( float d ) {
  float t = clamp( ( d - uCardFade.x ) / max( uCardFade.y - uCardFade.x, 1e-3 ), 0.0, 1.0 );
  return t * t * ( 3.0 - 2.0 * t );
}`;
export const DITHER_GLSL = /* glsl */`
float forestBayer2( vec2 a ) { a = floor( a ); return fract( dot( a, vec2( 0.5, a.y * 0.75 ) ) ); }
float forestDither() {
  vec2 p = mod( floor( gl_FragCoord.xy ), 4.0 ); // small numbers: exact at any screen size and precision
  return forestBayer2( 0.5 * p ) * 0.25 + forestBayer2( p ) + 1.0 / 32.0; // (k + 0.5) / 16, k 0 to 15 over the 4x4
}`;
/** The band uniform for a place's fading plants and its cards: nothing fades until the place sets it (batch.js cardBand). */
export const createCardFade = () => ({ value: new THREE.Vector2(1e9, 1e9) });
/** Sets the band uniform from `cardFrom` (Infinity: nothing fades), as cullBatches counts it. */
export function setCardFade(uniform, cardFrom) {
  if (Number.isFinite(cardFrom)) uniform.value.set(...cardBand(cardFrom));
  else uniform.value.set(1e9, 1e9);
}

// Replacement for three's lights_lambert_pars_fragment: wrap lighting, canopy shade, backlit glow.
// gSun scales the sun (after the shadow map), gAmb the sky fill, gLeaf turns on wrap and glow.
export const LIGHTS_GLSL = /* glsl */`
varying vec3 vViewPosition;
struct LambertMaterial {
  vec3 diffuseColor;
  float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  float NdotL = dot( geometryNormal, directLight.direction );
  float w = mix( 0.12, 0.55, gLeaf );
  float dotNL = saturate( ( NdotL + w ) / ( 1.0 + w ) );
  vec3 light = directLight.color * gSun;
  reflectedLight.directDiffuse += dotNL * light * BRDF_Lambert( material.diffuseColor );
  float back = pow( saturate( dot( -geometryViewDir, directLight.direction ) ), 4.0 );
  float through = gLeaf * back * ( 0.35 + 0.65 * saturate( 0.3 - NdotL ) );
  reflectedLight.directDiffuse += through * light * material.diffuseColor * vec3( 1.05, 1.1, 0.5 ) * uTranslucency;
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  // shade leans blue-green, never neutral grey
  vec3 shadeTint = mix( vec3( 0.86, 1.0, 1.08 ), vec3( 1.0 ), saturate( gSun ) );
  reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor ) * gAmb * shadeTint;
}
#define RE_Direct RE_Direct_Lambert
#define RE_IndirectDiffuse RE_IndirectDiffuse_Lambert`;

const BARK = FOREST.lush.bark;
const BARK_GLSL = `
#define BARK_LAY vec2( ${BARK.lay.map(n => n.toFixed(3)).join(', ')} )
#define BARK_DEPTH ${BARK.depth.toFixed(3)}`;

export const LIGHT_GLOBALS = /* glsl */`
uniform float uTranslucency;
float gSun = 1.0;
float gAmb = 1.0;
float gLeaf = 0.0;
float gShadowUse = 1.0;`;

// Leaf shadows on the floor: clumps of shade that take uLeafShadow of the sun (0 is off, which a forest is unless its layout asks
// for them: layout.leafShadows, or a glade, config.js). Two layers of the noise texture glide over the floor off the game's wind
// clock, the nearer one with the wind and the farther one across it, at FOREST.leafShadow.speed metres a second: slow, but the eye
// sees it move (the dapple of the shaded forest drifts at 2 cm/s, which it does not). The pattern depends on the ground position
// alone, so a blade of grass and the ground under it carry the same shadow. Whoever includes this declares uNoise and uWindTime,
// as the ground and the grass do. The drift is the wind clock times the wind's direction now, which holds while the direction
// stays put, as it does (nothing turns the wind): a wind that turned would swing the whole pattern round the world's origin, by
// the time since the clock began, so a turning wind needs the drift summed frame by frame instead.
const LEAF_SHADOW = FOREST.leafShadow;
export const LEAF_SHADOW_GLSL = /* glsl */`
uniform float uLeafShadow;
uniform vec2 uWindDirection;
float forestLeafShadow( vec2 gp ) {
  vec2 drift = uWindDirection * ( uWindTime * ${LEAF_SHADOW.speed.toFixed(4)} );
  vec2 sidle = vec2( -drift.y, drift.x ) * 0.45;
  float clumpsA = texture2D( uNoise, ( gp - drift ) * ${LEAF_SHADOW.scale[0].toFixed(3)} ).r;
  float clumpsB = texture2D( uNoise, ( gp + sidle ) * ${LEAF_SHADOW.scale[1].toFixed(3)} + 0.37 ).g;
  return smoothstep( ${LEAF_SHADOW.cover[0].toFixed(3)}, ${LEAF_SHADOW.cover[1].toFixed(3)}, 0.6 * clumpsA + 0.4 * clumpsB );
}`;

// The real shadow map only counts where the sky is open (gShadowUse): under the canopy the baked
// shade already says how much sun gets through, and stacking both would turn trunks black. The
// shadow also fades out toward the edges of the shadow camera, so its box never shows as a line.
const SHADOW_LINE = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;';
const SHADOW_SOFT = `{
			float forestReal = ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
			vec3 forestSc = vDirectionalShadowCoord[ i ].xyz / vDirectionalShadowCoord[ i ].w;
			float forestEdge = smoothstep( 0.0, 0.12, min( min( forestSc.x, 1.0 - forestSc.x ), min( forestSc.y, 1.0 - forestSc.y ) ) );
			directLight.color *= mix( 1.0, forestReal, forestEdge * gShadowUse );
			#ifdef FOREST_BARK_FILL
			gShaded = forestEdge * gShadowUse * ( 1.0 - forestReal );
			#endif
		}`;
export function forestLightsBegin() {
  const chunk = THREE.ShaderChunk.lights_fragment_begin;
  if (!chunk.includes(SHADOW_LINE)) console.warn('[forest] lights_fragment_begin changed; real shadows are not softened');
  return chunk.replace(SHADOW_LINE, SHADOW_SOFT);
}

export const SRGB_GLSL = /* glsl */`
vec3 forestSrgbToLinear( vec3 c ) {
  return mix( c / 12.92, pow( ( c + 0.055 ) / 1.055, vec3( 2.4 ) ), step( 0.04045, c ) );
}`;

// The light a sunny fen throws back at a trunk where the sun does not reach it: all of it on the side away from the sun and less at the edge
// between the two, so the trunk reads as round; and on the sunny side as well where the shade of a crown lies on it (gShaded: what the
// shadow map took of the sun). None where the sun shines on it.
const BARK_FILL_GLSL = /* glsl */`
  #if NUM_DIR_LIGHTS > 0
  if ( vLeaf < 0.45 ) {
    float away = 0.5 - 0.5 * dot( normalize( vNormal ), directionalLights[ 0 ].direction );
    float close = 1.0 - smoothstep( uBarkNear.x, uBarkNear.y, distance( vForestPos, cameraPosition ) );
    // the faces that run from the trunk up into the crown lose it on the way, or a black patch ends in a sharp zigzag across the trunk
    float wood = 1.0 - smoothstep( 0.1, 0.45, vLeaf );
    totalEmissiveRadiance += uBarkFill * diffuseColor.rgb * max( smoothstep( 0.1, 0.75, away ), gShaded ) * close * wood;
  }
  #endif`;

/** Shared uniform objects for every forest material (wind objects are the engine's own). leafShadow: the strength of the leaf shadows, 0 for none. */
export function createSharedUniforms(world, noiseTexture, leafTexture, leafShadow = 0) {
  const w = world.wind.uniforms;
  return {
    uWindTime: w.uWindTime,
    uTreeTap: { value: new THREE.Vector4(0, 0, 0, 0) },
    uTreeSide: { value: new THREE.Vector2() },
    uGrassTap: { value: new THREE.Vector4(0, 0, 0, 0) },
    uWindStrength: w.uWindStrength,
    uWindDirection: w.uWindDirection,
    uBeats: w.uBeats,
    uDance: w.uDance,
    uNoise: { value: noiseTexture },
    uLeaf: { value: leafTexture },
    uDapple: { value: FOREST.shade.dapple },
    uLeafShadow: { value: leafShadow },
    uTranslucency: { value: 0.55 },
    uCardFade: createCardFade(),
  };
}

function patch(shader, parts) {
  let v = shader.vertexShader;
  let f = shader.fragmentShader;
  if (parts.vertexHead) v = v.replace('#include <common>', `#include <common>\n${parts.vertexHead}`);
  for (const [anchor, code] of parts.vertexAfter || []) v = v.replace(anchor, `${anchor}\n${code}`);
  for (const [from, to] of parts.vertexReplace || []) v = v.replace(from, to);
  if (parts.fragmentHead) f = f.replace('#include <common>', `#include <common>\n${parts.fragmentHead}`);
  if (parts.lights) {
    f = f.replace('#include <lights_lambert_pars_fragment>', LIGHTS_GLSL);
    f = f.replace('#include <lights_fragment_begin>', `${parts.beforeLights ?? ''}${forestLightsBegin()}`);
  }
  for (const [anchor, code] of parts.fragmentAfter || []) f = f.replace(anchor, `${anchor}\n${code}`);
  shader.vertexShader = v;
  shader.fragmentShader = f;
}

// Cloud shadows drift over the land of a lush place (config.js FOREST.lush.clouds): `strength` of the sun is taken in broad soft patches
// that go with the wind, but not within `clear` metres of where the light is kept (uCloud.xy, the sun's own target), so the characters
// stand in the sun and the forest behind them lives in light and shade. Reckoned at each corner, not each pixel, from four sines.
const CLOUDS = FOREST.lush.clouds;
const CLOUD_GLSL = /* glsl */`
uniform vec4 uCloud;
varying float vCloud;
float forestCloud( vec2 p ) {
  vec2 q = p - uCloud.w * vec2( ${CLOUDS.way.map(n => n.toFixed(3)).join(', ')} );
  float n = sin( q.x * ${CLOUDS.scale[0].toFixed(4)} + 1.3 * sin( q.y * ${CLOUDS.scale[1].toFixed(4)} ) ) * sin( q.y * ${CLOUDS.scale[2].toFixed(4)} + 1.1 * sin( q.x * ${CLOUDS.scale[3].toFixed(4)} + 2.1 ) );
  return 1.0 - uCloud.z * smoothstep( ${CLOUDS.edge[0].toFixed(2)}, ${CLOUDS.edge[1].toFixed(2)}, n ) * smoothstep( ${CLOUDS.clear[0].toFixed(1)}, ${CLOUDS.clear[1].toFixed(1)}, distance( p, uCloud.xy ) );
}`;
const clouded = parts => ({
  ...parts,
  vertexHead: `${parts.vertexHead ?? ''}\n${CLOUD_GLSL}`,
  vertexAfter: [...parts.vertexAfter ?? [], ['#include <fog_vertex>', '  vCloud = forestCloud( ( modelMatrix * vec4( transformed, 1.0 ) ).xz );']],
  fragmentHead: `${parts.fragmentHead ?? ''}\nvarying float vCloud;`,
  beforeLights: '  gSun *= vCloud;\n',
});

export function patchLambert(material, key, uniforms, parts) {
  const clouds = Boolean(uniforms.uCloud);
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    patch(shader, { lights: true, ...(clouds ? clouded(parts) : parts) });
  };
  material.customProgramCacheKey = () => clouds ? `${key}-clouds` : key;
  return material;
}

/**
 * The vegetation material: one for closed parts (front faces) and one double-sided for fronds,
 * petals and needles. Vertex colour alpha carries the sky visibility, aWind the wind weights, aTree
 * the tree's share of the sway (which wave of the beat a vertex rides) and aPivot the parts that move
 * about a pivot of their own (PIVOT_GLSL). `actors` is { glsl, uniforms }: the footprint capsules
 * (terrain.js: ACTOR_GLSL and the uniforms it reads, the grass's and the ground's own) that the ferns
 * lean away from. The caller hands them in because terrain.js imports this file. `cardFade`: the material a merged mesh's twin draws
 * the trees in the band round cardFrom with (batch.js CARD_BAND), which leaves out the pixels their cards take (CARD_FADE_GLSL), or
 * with `coverage` (MSAA: alpha to coverage) covers 2 (1 - share) of each pixel's samples, clamped; the plain one never leaves a pixel
 * out, so the GPU tests depth before it shades.
 */
export function createVegetationMaterial(shared, { side = THREE.FrontSide, key, low = false, actors, leafFade = null, cardFade = false, coverage = false, whitePerch = false, bark = false }) {
  if (!actors) throw new Error('createVegetationMaterial needs `actors`, { glsl, uniforms }: the footprints the ferns lean away from');
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side });
  material.name = cardFade ? `${key}-card` : key;
  if (low) material.defines = { FOREST_LOW: '' };
  // `leafFade` ({ from, to }, metres): the painted leaves fade to their mean tone between the two, and past `to` their texture is not read
  else if (leafFade) material.defines = { FOREST_LEAF_FADE: '', LEAF_FADE_FROM: leafFade.from.toFixed(1), LEAF_FADE_TO: leafFade.to.toFixed(1) };
  key = low ? `${key}-low` : leafFade ? `${key}-fade` : key;
  if (cardFade) key = `${key}-card${coverage ? '-a2c' : ''}`;
  if (cardFade && coverage) material.alphaToCoverage = true;
  if (whitePerch) material.defines = { ...material.defines, WHITE_PERCH: '' };
  if (bark) {
    key += '-bark';
    material.defines = { ...material.defines, FOREST_BARK: '' };
    if (shared.uBarkFill) { key += '-fill'; material.defines.FOREST_BARK_FILL = ''; }
  }
  if (shared.uReedBed && side === THREE.DoubleSide) {
    key += '-reeds';
    material.defines = { ...material.defines, REED_BED: '' };
  }
  // the card's share of a tree, from the way to its mid-height (aGrow, w -1), and the pixels left to its card
  const fadeHead = cardFade ? `\n${CARD_FADE_GLSL}\nvarying float vCardFade;` : '';
  const fadeLine = cardFade ? `vCardFade = aGrow.w < -0.5 ? forestCardShare( distance( ( modelMatrix * vec4( position + aGrow.xyz * ${GROW.reach.toFixed(1)}, 1.0 ) ).xyz, cameraPosition ) ) : 0.0;\n` : '';
  // without MSAA the pixels its card takes are left out (screen-door); with it the mesh covers 2 (1 - share) of each pixel's samples,
  // whole over the band's first half while its card comes in behind it (cards.js: 2 share), so one of the two is always all there
  const fadeAfter = !cardFade ? []
    : coverage ? [['#include <alphatest_fragment>', '  diffuseColor.a = clamp( 2.0 * ( 1.0 - vCardFade ), 0.0, 1.0 );']]
      : [['#include <clipping_planes_fragment>', '  if ( forestDither() < vCardFade ) discard;']];
  return patchLambert(material, key, { ...shared, ...actors.uniforms }, {
    vertexHead: `attribute vec4 aWind;\nattribute float aTree;\nvarying float vSun;\nvarying float vLeaf;\nvarying vec3 vForestPos;\n#if !defined( DOUBLE_SIDED ) && !defined( FOREST_LOW )\nvarying vec3 vForestNormal;\n#endif\n${WIND_GLSL}\n${SRGB_GLSL}\n${actors.glsl}\n${PIVOT_GLSL}\n${GROW_GLSL}${fadeHead}`,
    vertexAfter: [
      ['#include <color_vertex>', `
  #ifdef USE_COLOR_ALPHA
    vSun = vColor.a;
    vColor = vec4( forestSrgbToLinear( vColor.rgb ), 1.0 );
  #endif
  vLeaf = aWind.w;`],
      ['#include <begin_vertex>', `
  vec3 forestRest = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
  transformed += forestWind( forestRest, aWind, aTree );
  transformed += forestPivot( forestRest, aWind, aPivot );
  #ifdef REED_BED
  // Only the plants on the shallow shelf move. Wind weight pins the roots.
  if (uReedSpread > 0.0) {
    // Use the foot for the direction so even a blade spanning the centre
    // keeps its seed head and stem together as the reeds open.
    vec2 delta = forestRest.xz + aGrow.xz * ${GROW.reach.toFixed(1)} - uReedBed.xy;
    float across = dot(delta, uReedBed.zw);
    float pull = (1.0 - smoothstep(2.4, 6.7, length(delta))) * smoothstep(0.0, .13, aWind.y);
    float opening = pull * uReedSpread * clamp(across * 1.8, -1.0, 1.0);
    transformed.xz += opening * uReedBed.zw;
    transformed.y -= .27 * opening * opening;
  }
  #endif
  vForestPos = forestRest;
  #if !defined( DOUBLE_SIDED ) && !defined( FOREST_LOW )
  vForestNormal = normalize( mat3( modelMatrix ) * objectNormal );
  #endif
  // foliage samples the shadow map a little outside its surface: no acne on the lobes
  float forestShadowPush = mix( 0.02, 0.22, aWind.w );`],
    ],
    vertexReplace: [
      ['#include <shadowmap_vertex>', THREE.ShaderChunk.shadowmap_vertex.split('directionalLightShadows[ i ].shadowNormalBias').join('( directionalLightShadows[ i ].shadowNormalBias + forestShadowPush )')],
      // last of all that moves it (a place's own pushes after the dance too: world/ardalur/look.js, her downwash), before it is drawn
      ['#include <project_vertex>', `${GROW_LINE}\n${fadeLine}#include <project_vertex>`],
    ],
    fragmentHead: `uniform sampler2D uNoise;\nuniform sampler2D uLeaf;\nuniform float uDapple;\nuniform float uWindTime;\nvarying float vSun;\nvarying float vLeaf;\nvarying vec3 vForestPos;\n#if !defined( DOUBLE_SIDED ) && !defined( FOREST_LOW )\nvarying vec3 vForestNormal;\n${LEAF_GLSL}\n#endif\n${bark ? `${BARK_GLSL}\n${shared.uBarkFill ? 'uniform vec3 uBarkFill;\nuniform vec2 uBarkNear;\nfloat gShaded = 0.0;\n' : ''}` : ''}${LIGHT_GLOBALS}${cardFade ? `\nvarying float vCardFade;\n${DITHER_GLSL}` : ''}`,
    fragmentAfter: [
      ...fadeAfter,
      ['#include <color_fragment>', `
  #ifdef WHITE_PERCH
  // The bleached bark catches cool skylight even in the warm afternoon sun.
  if ( max( diffuseColor.b, diffuseColor.g ) > 0.18 )
    totalEmissiveRadiance += vec3( 0.145, 0.245, 0.37 ) * diffuseColor.rgb;
  diffuseColor.rgb *= vec3( 1.0, 1.24, 1.56 );
  gSun = 0.99;
  gAmb = 1.0;
  gShadowUse = 0.0;
  #else
  float forestDapple = texture2D( uNoise, vForestPos.xz * 0.16 + vForestPos.y * 0.045 + vec2( uWindTime * 0.003, uWindTime * 0.002 ) ).r;
  forestDapple = smoothstep( 0.6, 0.78, forestDapple );
  gSun = vSun + ( 1.0 - vSun ) * forestDapple * uDapple;
  gAmb = mix( 0.62, 1.0, vSun );
  gShadowUse = smoothstep( 0.55, 0.92, vSun );
  #endif
  gLeaf = vLeaf;
  #ifdef REED_BED
    if (vLeaf > .674 && vLeaf < .687) totalEmissiveRadiance += vec3(.32,.33,.28)*diffuseColor.rgb;
  #endif
  diffuseColor.a = 1.0;
  #if !defined( DOUBLE_SIDED ) && !defined( FOREST_LOW )
  if ( vLeaf > 0.5 ) {
    // painted leaves, laid along the axis the surface faces most; where two axes meet they ease into their mean, so the line does not
    // cut them off
    vec3 an = abs( vForestNormal );
    float most = max( an.x, max( an.y, an.z ) );
    float next = an.x + an.y + an.z - most - min( an.x, min( an.y, an.z ) );
    float leafShown = smoothstep( 0.0, LEAF_SEAM, most - next );
    vec2 luv = LEAF_LAY * ( an.y == most ? vForestPos.xz : ( an.x == most ? vForestPos.zy : vForestPos.xy ) );
    // the mip level comes from the surface and not from luv, which jumps between the pixels of a thin facet that lie along two axes
    float leafLevel = log2( LEAF_TEXELS * max( length( dFdx( vForestPos ) ), length( dFdy( vForestPos ) ) ) );
    #ifdef FOREST_LEAF_FADE
    // far off they ease into it as well, and there the picture is not read
    leafShown *= 1.0 - smoothstep( LEAF_FADE_FROM, LEAF_FADE_TO, distance( vForestPos, cameraPosition ) );
    float leafStep = leafShown > 0.0 ? textureLod( uLeaf, luv, leafLevel ).r : 0.0;
    #else
    float leafStep = textureLod( uLeaf, luv, leafLevel ).r;
    #endif
    diffuseColor.rgb *= mix( LEAF_MEAN, mix( LEAF_TONE.x, LEAF_TONE.y, leafStep ), leafShown );
  }
  #ifdef FOREST_BARK
  else if ( vLeaf < 0.1 ) {
    // the grain of bark and wood: streaks that run up the trunk, from the noise's finest layer drawn long
    vec2 bn = abs( vForestNormal.xz );
    float barkLevel = log2( 128.0 * BARK_LAY.x * max( length( dFdx( vForestPos ) ), length( dFdy( vForestPos ) ) ) );
    vec2 barkAt = vec2( bn.x > bn.y ? vForestPos.z : vForestPos.x, vForestPos.y ) * BARK_LAY;
    float grain = 0.6 * textureLod( uNoise, barkAt, barkLevel ).a + 0.4 * textureLod( uNoise, barkAt * 2.7 + 0.31, barkLevel + 1.4 ).a;
    diffuseColor.rgb *= 1.0 + BARK_DEPTH * ( grain - 0.5 ) * smoothstep( 0.0, 0.2, abs( bn.x - bn.y ) );
  }
  #endif
  #endif`],
      ...(bark && shared.uBarkFill ? [['#include <lights_fragment_end>', BARK_FILL_GLSL]] : []),
    ],
  });
}

/** Shadow-pass material that sways with the same wind and the same beat, so shadows match the moving crowns. */
export function createWindDepthMaterial(shared, key, { side = THREE.FrontSide, colorWrite = true } = {}) {
  const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side, colorWrite });
  material.name = `${key}-depth`;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared);
    patch(shader, {
      vertexHead: `attribute vec4 aWind;\nattribute float aTree;\n${WIND_GLSL}`,
      vertexAfter: [['#include <begin_vertex>', `
  vec3 forestRest = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
  transformed += forestWind( forestRest, aWind, aTree );`]],
    });
  };
  material.customProgramCacheKey = () => `${key}-depth`;
  return material;
}

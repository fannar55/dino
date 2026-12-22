// Air: soft light shafts slanting through the shaded forest, and drifting motes that glint when
// the camera looks toward the sun. Both are additive (order independent, no sorting), respect the
// height fog through three's fog chunks, and read time from the shared wind clock so a frozen
// capture is frozen here too. A fern glade (layout.glade.shafts) adds shafts that land inside its
// clearing, slanting in from the sun side, with glittering motes floating in them: the same
// meshes, so no draw call more. The clearing's pale butterflies are in the air too; they are one
// mesh of their own (butterflies.js), which makes them tap targets that can flutter off and land
// on a moving point (butterflyLand below).
import * as THREE from 'three';
import { FOREST, PALETTE, gladeOf } from './config.js';
import { createRng, smoothstep } from './random.js';
import { createButterflies } from './butterflies.js';

function fogUniforms() {
  return THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
}

const ADDITIVE_FOG_GLSL = /* glsl */`
  #ifdef USE_FOG
    #ifdef FOG_FALLOFF
      vec3 fogRay = vFogWorld - cameraPosition;
      float fogDist = max( length( fogRay ), 1e-4 );
      vec3 fogDir = fogRay / fogDist;
      #ifdef FOG_EXP2
        float fogBase = fogDensity * exp( clamp( -FOG_FALLOFF * max( cameraPosition.y, 0.0 ), -20.0, 0.0 ) );
        float fogPath = abs( fogDir.y ) > 1e-3 ? ( 1.0 - exp( clamp( -FOG_FALLOFF * fogRay.y, -20.0, 20.0 ) ) ) / ( FOG_FALLOFF * fogDir.y ) : fogDist;
        float fogFactor = 1.0 - exp( -clamp( fogBase * fogPath, 0.0, 20.0 ) );
      #else
        float fogFactor = smoothstep( fogNear, fogFar, fogDist );
      #endif
    #else
      #ifdef FOG_EXP2
        float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
      #else
        float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
      #endif
    #endif
    gl_FragColor.rgb *= ( 1.0 - fogFactor );
  #endif`;

const SHAFT_VERT = /* glsl */`
attribute vec3 aStart;
attribute vec3 aEnd;
attribute vec4 aShaft;
attribute float aGlade;
uniform float uBreeze;
uniform vec2 uGladeNear;
uniform float uStrength;
uniform float uWindTime;
uniform float uGladeStrength;
uniform vec2 uCut;
varying vec4 vShaftInfo; // xy: uv, z: hoisted per-shaft strength * near * pulse, w: fade top
varying vec3 vWorld;
#include <common>
#include <fog_pars_vertex>
void main() {
  vec3 axis = aEnd - aStart;
  float axisLen = max( length( axis ), 1e-4 );
  vec3 axisDir = axis / axisLen;
  vec3 p = aStart + axis * aShaft.y;
  vec3 toCamVec = cameraPosition - p;
  float camDist = length( toCamVec );
  vec3 toCam = camDist > 1e-4 ? toCamVec / camDist : vec3( 0.0, 0.0, 1.0 );
  vec3 sideRaw = cross( axisDir, toCam );
  float sideLen = length( sideRaw );
  vec3 side = sideLen > 1e-4 ? sideRaw / sideLen : normalize( cross( axisDir, abs( axisDir.y ) < 0.9 ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 ) ) );
  p += side * ( aShaft.x - 0.5 ) * aShaft.z * mix( 0.75, 1.35, aShaft.y );
  p += side * uBreeze * 0.24 * sin( uWindTime * 0.35 + aShaft.w * 19.0 ) * aShaft.y;
  vec4 mvPosition = viewMatrix * vec4( p, 1.0 );
  gl_Position = projectionMatrix * mvPosition;
  if ( uCut.y > uCut.x ) { // one half of a close shot (engine/soft-focus.js): the shafts whose middle is in it, whole
    float middle = -( viewMatrix * vec4( mix( aStart, aEnd, 0.6 ), 1.0 ) ).z;
    if ( middle < uCut.x || middle >= uCut.y ) gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 );
    else if ( gl_Position.w > 0.0 ) gl_Position.z = clamp( gl_Position.z, -gl_Position.w, gl_Position.w );
  }
  float nearDist = length( cameraPosition - p );
  float nearFade = mix( smoothstep( 3.0, 9.0, nearDist ), smoothstep( uGladeNear.x, uGladeNear.y, nearDist ), aGlade );
  float pulse = 0.7 + 0.3 * sin( uWindTime * 0.31 + aShaft.w * 23.0 );
  float gain = nearFade * uStrength * mix( 1.0, uGladeStrength, aGlade ) * pulse;
  vShaftInfo = vec4( aShaft.xy, gain, mix( 0.62, 0.8, aGlade ) );
  vWorld = p;
  #include <fog_vertex>
}`;

const SHAFT_FRAG = /* glsl */`
uniform vec3 uShaftColor;
uniform vec3 uSunDir;
varying vec4 vShaftInfo;
varying vec3 vWorld;
#include <common>
#include <fog_pars_fragment>
void main() {
  float across = 1.0 - abs( vShaftInfo.x * 2.0 - 1.0 );
  float a = across * across * ( 3.0 - 2.0 * across );
  // a glade's shaft comes down to the floor it lights; the forest's fades out well above it
  a *= smoothstep( 0.0, 0.3, vShaftInfo.y ) * smoothstep( 1.0, vShaftInfo.w, vShaftInfo.y );
  vec3 toFrag = vWorld - cameraPosition;
  vec3 viewDir = toFrag / max( length( toFrag ), 1e-4 );
  float sunDot = max( dot( viewDir, uSunDir ), 0.0 );
  a *= 0.45 + 1.1 * ( sunDot * sunDot * sunDot );
  gl_FragColor = vec4( uShaftColor, a * vShaftInfo.z );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
${ADDITIVE_FOG_GLSL}
}`;

const MOTE_VERT = /* glsl */`
attribute vec4 aMote;
uniform float uBreeze;
uniform float uWindTime;
uniform vec2 uWindDirection;
uniform float uPixelScale;
uniform vec3 uSunDir;
varying float vAlpha;
#include <common>
#include <fog_pars_vertex>
void main() {
  float t = uWindTime;
  float s = aMote.x * 6.2831853;
  vec3 p = position;
  float drift = fract( t * 0.012 + aMote.y );
  p.xz += uWindDirection * ( drift - 0.5 ) * 3.0 * ( 1.0 - 0.6 * aMote.w ); // w = 1: a mote of a glade's shaft, which stays in it
  p.x += sin( t * 0.23 + s ) * 0.55;
  p.y += sin( t * 0.31 + s * 1.7 ) * 0.3;
  if ( uBreeze > 0.0 && fract( s * 31.7 ) < 0.092 ) {
    float flight = smoothstep( 0.1, 0.9, sin( 0.67 * t + s ) );
    p.xy += flight * vec2( sin( 3.7 * t + s ), cos( 4.8 * t - s ) ) * 0.19;
  }
  p.z += cos( t * 0.19 + s * 1.3 ) * 0.55;
  vec4 mvPosition = viewMatrix * vec4( p, 1.0 );
  gl_Position = projectionMatrix * mvPosition;
  float d = max( -mvPosition.z, 0.1 );
  gl_PointSize = clamp( uPixelScale * aMote.z / d, 1.0, 5.0 );
  vec3 toP = p - cameraPosition;
  vec3 viewDir = toP / max( length( toP ), 1e-4 );
  float sunDot = max( dot( viewDir, uSunDir ), 0.0 );
  float sunDot2 = sunDot * sunDot;
  float glint = sunDot2 * sunDot2 * sunDot;
  vAlpha = ( 0.18 + 1.3 * glint ) * ( 0.55 + 0.45 * sin( t * 1.3 + s * 3.0 ) ) * smoothstep( 0.8, 2.5, d ) * smoothstep( 0.0, 0.15, drift ) * smoothstep( 1.0, 0.85, drift );
  #include <fog_vertex>
}`;

const MOTE_FRAG = /* glsl */`
uniform vec3 uMoteColor;
uniform float uStrength;
varying float vAlpha;
#include <common>
#include <fog_pars_fragment>
void main() {
  float r = length( gl_PointCoord - 0.5 ) * 2.0;
  float a = smoothstep( 1.0, 0.1, r ) * vAlpha * uStrength;
  gl_FragColor = vec4( uMoteColor, a );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
${ADDITIVE_FOG_GLSL}
}`;

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export function createAtmosphere(world, { layout, seed, terrain, shared, sun, q }) {
  const breeze = { value: layout.breeze && !world.reduced ? 1 : 0 };
  const [cx, cz] = layout.clearing.center;
  const clearR = layout.clearing.radius;
  const edgeR = layout.forestEdge;
  const glade = gladeOf(layout);
  const group = new THREE.Group();
  group.name = 'Atmosphere';
  const sunDir = sun.clone().normalize();
  const disposables = [];
  const gladeShafts = []; // where a glade's shafts land, for the motes that float in them

  // ---- light shafts in the shaded forest and, in a glade, landing in the clearing --------------
  {
    const rng = createRng(seed, 'shafts');
    const count = Math.max(2, Math.round(FOREST.shafts.count * (q.name === 'low' ? 0.6 : 1)));
    const aStart = [], aEnd = [], aShaft = [], aGlade = [], idx = [];
    const addShaft = (start, ground, w, seedV, inGlade) => {
      const base = aStart.length / 3;
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        aStart.push(...start);
        aEnd.push(...ground);
        aShaft.push(u, v, w, seedV);
        aGlade.push(inGlade);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    const a0 = rng.angle();
    for (let i = 0; i < count; i++) {
      const a = a0 + (i / count) * Math.PI * 2 + rng.range(-0.3, 0.3);
      const r = rng.range(edgeR + 6, edgeR + 17);
      const gx = cx + Math.cos(a) * r, gz = cz + Math.sin(a) * r;
      const gy = terrain.heightAt(gx, gz) + 0.2;
      const top = rng.range(11, 15);
      const L = top / Math.max(0.2, sunDir.y);
      const start = [gx + sunDir.x * L, gy + sunDir.y * L, gz + sunDir.z * L];
      const w = rng.range(FOREST.shafts.width[0], FOREST.shafts.width[1]);
      addShaft(start, [gx, gy, gz], w, rng.next(), 0);
    }
    // The glade's shafts come in over the trees on the sun side and land inside the clearing, spread over it
    // the way seeds sit in a sunflower (never two together). They have a stream of their own.
    if (glade.shafts > 0) {
      const S = FOREST.glade.shaft;
      const grng = createRng(seed, 'glade-shafts');
      const turn = grng.angle();
      for (let i = 0; i < glade.shafts; i++) {
        const a = turn + i * GOLDEN_ANGLE + grng.range(-0.2, 0.2);
        const reach = S.ground[0] + (S.ground[1] - S.ground[0]) * Math.sqrt((i + 0.5) / glade.shafts) + grng.range(-0.04, 0.04);
        const gx = cx + Math.cos(a) * clearR * reach, gz = cz + Math.sin(a) * clearR * reach;
        const gy = terrain.heightAt(gx, gz) + 0.2;
        const L = grng.range(S.top[0], S.top[1]) / Math.max(0.2, sunDir.y);
        const w = grng.range(S.width[0], S.width[1]);
        addShaft([gx + sunDir.x * L, gy + sunDir.y * L, gz + sunDir.z * L], [gx, gy, gz], w, grng.next(), 1);
        gladeShafts.push({ ground: [gx, gy, gz], length: L, width: w });
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(aEnd.slice(), 3));
    g.setAttribute('aStart', new THREE.Float32BufferAttribute(aStart, 3));
    g.setAttribute('aEnd', new THREE.Float32BufferAttribute(aEnd, 3));
    g.setAttribute('aShaft', new THREE.Float32BufferAttribute(aShaft, 4));
    g.setAttribute('aGlade', new THREE.Float32BufferAttribute(aGlade, 1));
    g.setIndex(idx);
    const material = new THREE.ShaderMaterial({
      vertexShader: SHAFT_VERT, fragmentShader: SHAFT_FRAG,
      uniforms: {
        ...fogUniforms(),
        uShaftColor: { value: new THREE.Color(PALETTE.shaft) },
        uBreeze: breeze,
        uStrength: { value: FOREST.shafts.strength },
        uWindTime: shared.uWindTime,
        uSunDir: { value: sunDir },
        uGladeStrength: { value: FOREST.glade.shaft.strength },
        uGladeNear: { value: new THREE.Vector2(...FOREST.glade.shaft.near) },
        uCut: { value: new THREE.Vector2() },
      },
      fog: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    material.name = 'forest-shafts';
    const mesh = new THREE.Mesh(g, material);
    mesh.name = 'Light shafts';
    mesh.onBeforeRender = (renderer, scene, camera) => {
      const { from, to } = camera.userData.cut ?? { from: 0, to: 0 };
      material.uniforms.uCut.value.set(Math.max(from, -1e6), Math.min(to, 1e6));
      material.uniformsNeedUpdate = true;
    };
    mesh.frustumCulled = false;
    mesh.renderOrder = 10;
    group.add(mesh);
    disposables.push(g, material);
  }

  // ---- motes drifting in the sunny clearing and, in a glade, floating in its shafts -------------
  const moteUniforms = {
    ...fogUniforms(),
    uBreeze: breeze,
    uMoteColor: { value: new THREE.Color('#fff4d6') },
    uStrength: { value: 0.9 },
    uWindTime: shared.uWindTime,
    uWindDirection: shared.uWindDirection,
    uPixelScale: { value: 800 },
    uSunDir: { value: sunDir },
  };
  {
    const rng = createRng(seed, 'motes');
    const count = Math.round(FOREST.motes.count * (q.name === 'low' ? 0.5 : 1));
    const pos = [], mote = [];
    for (let i = 0; i < count; i++) {
      const a = rng.angle(), r = Math.sqrt(rng.next()) * FOREST.motes.radius;
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      pos.push(x, terrain.heightAt(x, z) + rng.range(FOREST.motes.height[0], FOREST.motes.height[1]), z);
      mote.push(rng.next(), rng.next(), rng.range(0.02, 0.045), 0);
    }
    // A few glittering motes in each shaft of a glade, within its core and in its lower reaches where the eye is.
    // w = 1 marks them: they drift less than the clearing's, so they stay in their shaft.
    if (gladeShafts.length) {
      const mrng = createRng(seed, 'glade-motes');
      const each = Math.round(FOREST.glade.shaft.motes * (q.name === 'low' ? 0.5 : 1));
      const ref = Math.abs(sunDir.y) < 0.99 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      const side = new THREE.Vector3().crossVectors(sunDir, ref).normalize();
      const rise = new THREE.Vector3().crossVectors(side, sunDir);
      for (const shaft of gladeShafts) {
        for (let i = 0; i < each; i++) {
          const t = mrng.range(0.04, 0.45); // how far up the shaft; the shaft is wider near the ground
          const out = Math.sqrt(mrng.next()) * 0.35 * shaft.width * (1.35 - 0.6 * t);
          const turn = mrng.angle();
          pos.push(
            shaft.ground[0] + sunDir.x * shaft.length * t + (side.x * Math.cos(turn) + rise.x * Math.sin(turn)) * out,
            shaft.ground[1] + sunDir.y * shaft.length * t + (side.y * Math.cos(turn) + rise.y * Math.sin(turn)) * out,
            shaft.ground[2] + sunDir.z * shaft.length * t + (side.z * Math.cos(turn) + rise.z * Math.sin(turn)) * out,
          );
          mote.push(mrng.next(), mrng.next(), mrng.range(0.02, 0.045), 1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aMote', new THREE.Float32BufferAttribute(mote, 4));
    const material = new THREE.ShaderMaterial({
      vertexShader: MOTE_VERT, fragmentShader: MOTE_FRAG, uniforms: moteUniforms,
      fog: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    material.name = 'forest-motes';
    const points = new THREE.Points(g, material);
    points.name = 'Motes';
    points.frustumCulled = false;
    points.renderOrder = 11;
    group.add(points);
    disposables.push(g, material);
  }

  // ---- a few pale butterflies looping over the clearing ----------------------------------------
  const butterflies = createButterflies(world, { seed, clearing: [cx, cz], heroLoop: layout.heroLoop, terrain, shared, q });
  group.add(butterflies.mesh);

  const size = new THREE.Vector2();
  function update(camera) {
    world.renderer.getDrawingBufferSize(size);
    moteUniforms.uPixelScale.value = size.y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    butterflies.update();
  }

  return { group, butterflies, update, dispose() { for (const d of disposables) d.dispose(); butterflies.dispose(); } };
}

/**
 * Fly one of the butterflies of the forest in view (world.forest, which locations.js keeps pointed at the current
 * location) to `spec`, a point spec (engine/points.js) that is resolved every frame, so it can be a moving horn, and settle
 * it there. It is the one nearest the point unless `name` ('butterfly-2') says which. Returns a Handle that finishes
 * when the butterfly has landed, `duration` seconds on. It stays on the point until `world.forest.butterflies.flutter(name)`
 * sends it away; cancelling the handle on the way sends it away too.
 *
 * An actor's part with an offset ({ actor: 'mosi', part: 'head', offset, local: true }) goes with the body, but the offset is in the
 * actor's frame, so it does not turn with the head: it holds in a plain walk (a few centimetres off the horn) and misses by 1.5 m
 * once Mosi looks at Egill (measured). For a point on a bone, pass a function that reads the bone's own frame (a point spec may be one):
 *   out => { bone.updateWorldMatrix(true, false); return bone.localToWorld(out.copy(inBoneFrame)); }
 */
export function butterflyLand(world, spec, options) {
  const butterflies = world.forest?.butterflies;
  if (!butterflies) throw new Error('butterflyLand needs the forest in view and its butterflies: world.forest.butterflies (world/forest/forest.js)');
  return butterflies.land(spec, options);
}

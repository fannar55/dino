// Grass: real blade geometry (no alpha test). Each blade is five vertices and three triangles;
// the vertex shader builds it from per-blade attributes, so the blade can bend in the wind, turn
// a little toward the camera, lie down under an actor's feet and shrink away with distance (each
// blade has a rank; far away only low ranks stay). The CPU rebuilds one index buffer from 2 m
// cells when the camera moves, so only visible blades at the right density reach the GPU.
import * as THREE from 'three';
import { FOREST, PALETTE, GRASS_BEAT_SHARE, FEN } from './config.js';
import { createRng, smoothstep, clamp } from './random.js';
import { patchLambert, LIGHT_GLOBALS, LEAF_SHADOW_GLSL, BEAT_GLSL } from './materials.js';
import { ACTOR_GLSL } from './terrain.js';
import { biomeOf, FEN_SHARE_GLSL, fenUniforms } from './biome.js';
import { runSync } from './slices.js';

const VERTS = 5;
const INDICES = [0, 1, 3, 0, 3, 2, 2, 3, 4];
const RIPPLE = FOREST.wind.rippleSpacing; // m between the crests of the beat's ripple, along the wind

export function createGrass(world, options) {
  return runSync(createGrassSteps(world, options));
}

/** createGrass as steps (slices.js): a row of tufts, a few thousand blades or a cell at a time. */
export function* createGrassSteps(world, { terrain, layout, seed, shared, actorUniforms, blocked, q }) {
  const cfg = FOREST.grass;
  const rng = createRng(seed, 'grass');
  const noise = terrain.noise;
  const [cx, cz] = layout.clearing.center;
  const clearR = layout.clearing.radius;
  const edgeR = layout.forestEdge;
  const maxR = edgeR + cfg.extent;
  const low = q.name === 'low';
  const widthScale = low ? 1.35 : 1;
  const density = cfg.density * q.grass;
  const tuftSize = (cfg.clump[0] + cfg.clump[1]) / 2;
  // In the Fen (biome.js) the grass is golden reed: sparser and taller, mixed in by the fen's share, and sparser far off.
  const biome = biomeOf(layout);
  // how the blades thin with distance from the camera (the shader's uGrassLod and the cull's rebuild, below, the same)
  const fade = { near: cfg.lodNear, far: biome.fen ? FEN.grass.lodFar : cfg.lodFar, min: biome.fen ? FEN.grass.lodMin : cfg.lodMin };
  const simpleReedsAt = biome.fen && q.name !== 'high' ? layout.simpleReedsAt : null;

  /** Relative tuft density 0..1 at a point. */
  function densityAt(x, z) {
    const r = Math.hypot(x - cx, z - cz);
    let d;
    if (r < maxR) {
      d = 1 - (1 - cfg.forestDensity) * smoothstep(clearR + 0.5, maxR, r + (noise.noise(x * 0.3, z * 0.3, 61) - 0.5) * 2.5);
    } else {
      d = cfg.forestDensity * smoothstep(0.45, 0.65, noise.noise(x * 0.25, z * 0.25, 63)) * smoothstep(edgeR + 10, edgeR + 6, r);
    }
    const pq = terrain.path.query(x, z);
    if (r > maxR - 2 && r < cfg.corridorReach) d = Math.max(d, 0.32 * smoothstep(3.2, 1.2, pq.d) * smoothstep(cfg.corridorReach, cfg.corridorReach - 6, r));
    const pm = terrain.pathMask(x, z);
    d *= 1 - (1 - cfg.pathDensity) * smoothstep(0.15, 0.7, pm);
    d *= 1 - 0.7 * smoothstep(0.15, 0.65, terrain.soilMask(x, z));
    if (layout.keepOut) d *= 1 - layout.keepOut(x, z); // a layout's own bare ground (the Fen's water)
    if (biome.fen) {
      // the Fen's reed is fullest on the stage round its middle, lighter toward the rim and beyond; a trail keeps it light
      const G = FEN.grass;
      const fenD = biome.blended ? G.densityBlended : G.density + (G.densityRim - G.density) * smoothstep(G.near[0], G.near[1], r);
      d *= 1 + (fenD - 1) * biome.shareAt(x, z);
    }
    return clamp(d, 0, 1);
  }

  const blades = [];
  function addTuft(x, z, r) {
    const n = rng.int(cfg.clump[0], cfg.clump[1]);
    const pm = terrain.pathMask(x, z);
    const forest = terrain.forestMask(x, z);
    let tall = 0.85 + 0.35 * smoothstep(clearR - 4, clearR + 1, r) + 0.25 * (noise.noise(x * 0.18, z * 0.18, 71) - 0.5);
    if (biome.fen) tall *= 1 + (FEN.grass.tall - 1) * biome.shareAt(x, z);
    const dryPatch = smoothstep(0.32, 0.6, noise.fbm(x * 0.11 + 5, z * 0.11 - 3, 2, 73));
    const sun = 1 - (1 - FOREST.shade.edgeSun) * terrain.shadeAt(x, z);
    for (let k = 0; k < n; k++) {
      const a = rng.angle();
      const rr = Math.sqrt(rng.next()) * cfg.clumpRadius;
      const bx = x + Math.cos(a) * rr, bz = z + Math.sin(a) * rr;
      if (blocked(bx, bz)) continue;
      const tallBlade = rng.chance(0.38);
      let h = (tallBlade ? cfg.height[1] * rng.range(0.7, 1.05) : cfg.height[0] * rng.range(0.7, 1.35)) * tall;
      h *= 1 - 0.55 * smoothstep(0.2, 0.8, pm) - 0.35 * forest;
      blades.push({
        x: bx, y: terrain.heightAt(bx, bz) - 0.02, z: bz,
        yaw: a + rng.range(-0.6, 0.6),
        h: Math.max(0.06, h),
        w: (cfg.width[0] + (cfg.width[1] - cfg.width[0]) * rng.next()) * widthScale,
        rand: rng.next(),
        dry: clamp(dryPatch * 0.75 + rng.next() * 0.35, 0, 1),
        sun,
        lean: rng.next(),
        lx: Math.cos(a), lz: Math.sin(a),
      });
    }
  }

  // dense clearing grass on a jittered grid of tufts
  const tuftDensity = density / tuftSize;
  const cell = 1 / Math.sqrt(tuftDensity);
  const reach = cfg.corridorReach;
  let tried = 0;
  for (let gz = -reach; gz < reach; gz += cell) {
    for (let gx = -reach; gx < reach; gx += cell) {
      const x = cx + gx + (rng.next() - 0.5) * cell;
      const z = cz + gz + (rng.next() - 0.5) * cell;
      const r = Math.hypot(x - cx, z - cz);
      if (r > reach) { rng.next(); continue; }
      const d = densityAt(x, z);
      if (rng.next() >= d) { if (++tried % 32 === 0) yield; continue; }
      addTuft(x, z, r);
      if (++tried % 32 === 0) yield; // a row of the Fen's reed is up to 35 ms
    }
    yield;
  }

  const gain = FOREST.terrain.albedoGain;
  const col = (hex, k = gain) => new THREE.Color(hex).multiplyScalar(k);
  const { grassBase, grassSun, grassTip, clover } = layout.lush ? { ...PALETTE, ...FOREST.lush.palette } : PALETTE;
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  material.name = 'forest-grass';
  if (biome.fen) material.defines = { FOREST_FEN: '' };
  const fen = biome.fen ? {
    ...fenUniforms(biome, THREE),
    uFenGrassBase: { value: col(FEN.grassBase, 1.05) },
    uFenGrassMid: { value: col(FEN.grassSun, 1.0) },
    uFenGrassTip: { value: col(FEN.grassTip, 1.06) },
    uFenGrassShade: { value: col(FEN.grassShade, 1.0) },
  } : {};
  const lod = new THREE.Vector4(fade.near, fade.far, fade.min, cfg.cameraClear);
  const uniforms = {
    ...shared,
    ...actorUniforms,
    uGrassLod: { value: lod },
    uGrassLean: { value: cfg.lean },
    uFootprintSoft: { value: cfg.footprint.soft },
    uGrassBase: { value: col(grassBase, 1.05) },
    uGrassMid: { value: new THREE.Color(grassSun).lerp(new THREE.Color(clover), 0.2).multiplyScalar(1.12) },
    uGrassTip: { value: col(grassTip, 1.08) },
    uGrassShade: { value: col(PALETTE.grassShade, 1.0) },
    ...fen,
  };
  patchLambert(material, 'forest-grass', uniforms, {
    vertexHead: `
attribute vec4 aBlade;
attribute vec4 aInfo;
uniform vec4 uGrassTap;
uniform sampler2D uNoise;
uniform float uDapple;
uniform float uWindTime;
uniform float uWindStrength;
uniform vec2 uWindDirection;
${BEAT_GLSL}
uniform vec4 uGrassLod;
uniform float uGrassLean;
uniform float uFootprintSoft;
uniform vec3 uGrassBase, uGrassMid, uGrassTip, uGrassShade;
varying vec3 vGrassColor;
varying vec4 vGrassLight; // x: sun (pre leaf-shadow), y: amb, z: shadowUse, w: leaf
varying vec4 vGrassLeaf; // xy: base xz, z: actorNear, w: leafCover
#ifdef FOREST_FEN
uniform vec3 uFenGrassBase, uFenGrassMid, uFenGrassTip, uFenGrassShade;
${FEN_SHARE_GLSL}
#endif
${ACTOR_GLSL}`,
    vertexAfter: [
      ['#include <batching_vertex>', `
  int gVid = gl_VertexID % 5;
  float gSide = ( gVid == 0 || gVid == 2 ) ? -1.0 : ( gVid == 4 ? 0.0 : 1.0 );
  float gT = gVid < 2 ? 0.0 : ( gVid < 4 ? 0.5 : 1.0 );
  float gWidthK = gVid < 2 ? 1.0 : ( gVid < 4 ? 0.7 : 0.0 );
  vec3 gBase = position;
  float gYaw = aBlade.x * 6.2831853;
  float gH = aBlade.y * 4.0;
  float gW = aBlade.z * 0.5;
  vec3 gToCam = cameraPosition - gBase;
  float gDist = length( gToCam );
  float gDens = mix( 1.0, uGrassLod.z, smoothstep( uGrassLod.x, uGrassLod.y, gDist ) );
  float gKeep = 1.0 - smoothstep( gDens - 0.06, gDens, aBlade.w );
  gH *= gKeep * smoothstep( uGrassLod.w * 0.3, uGrassLod.w, gDist );
  gW *= mix( 1.0, 1.0 / sqrt( max( gDens, 0.2 ) ), 0.6 ) * step( 0.001, gH );
  // actors flatten, part, warm and shade the grass in one pass
  float gFlat = 1.0;
  float gNear = 0.0;
  float gActorShade = 1.0;
  vec2 gPush = vec2( 0.0 );
  for ( int i = 0; i < 4; i ++ ) {
    if ( i >= uActorCount ) break;
    float d = forestActorDistance( gBase.xz, i );
    float f = smoothstep( -0.2, uFootprintSoft, d );
    gFlat = min( gFlat, mix( 0.1, 1.0, f ) );
    gNear = max( gNear, 1.0 - smoothstep( 1.2, 3.4, d ) );
    gActorShade = min( gActorShade, 1.0 - 0.4 * ( 1.0 - smoothstep( -0.5, 0.75, d ) ) );
    vec2 away = gBase.xz - uActors[ i ].xy;
    float awayLen = length( away );
    vec2 awayDir = awayLen > 1e-4 ? away / awayLen : vec2( 1.0, 0.0 );
    gPush += awayDir * ( 1.0 - f ) * 0.9;
  }
  gH *= gFlat;
  // facing: a random yaw turned part-way toward the camera
  vec2 yawDir = vec2( sin( gYaw ), cos( gYaw ) );
  float toCamXZLen = length( gToCam.xz );
  vec2 toCamXZ = toCamXZLen > 1e-4 ? gToCam.xz / toCamXZLen : vec2( 0.0, 1.0 );
  vec2 gFaceRaw = mix( yawDir, toCamXZ, 0.45 );
  float gFaceLen = length( gFaceRaw );
  vec2 gFace = gFaceLen > 1e-4 ? gFaceRaw / gFaceLen : yawDir;
  vec2 gAcross = vec2( gFace.y, -gFace.x );
  // lean, wind waves and gusts
  vec2 gLeanDir = vec2( sin( aInfo.x * 37.7 ), cos( aInfo.x * 37.7 ) );
  float gAlong = dot( gBase.xz, uWindDirection );
  float gWave = 0.5 + 0.5 * sin( gAlong * 0.55 - uWindTime * 1.9 + sin( dot( gBase.xz, vec2( 0.21, -0.17 ) ) ) * 1.3 );
  float gGust = 0.5 + 0.5 * sin( gAlong * 0.12 - uWindTime * 0.62 + 1.7 );
  float gFlick = sin( uWindTime * 3.3 + aInfo.x * 41.0 ) * 0.1;
  float gWind = uWindStrength * ( 0.12 + 0.5 * gWave * ( 0.35 + 0.65 * gGust ) + gFlick );
  // a light ripple of the beat runs down the wind, its crests rippleSpacing metres apart: a blade bends further by GRASS_BEAT_SHARE of
  // its own bend as a crest passes it, once a beat, so the field ripples instead of pulsing as one (materials.js: forestWave)
  gWind *= 1.0 + ${GRASS_BEAT_SHARE.toFixed(3)} * forestWave( gAlong / ${RIPPLE.toFixed(3)}, ${FOREST.wind.beatPeriods.grass.toFixed(1)} );
  vec2 gBend = gLeanDir * ( aInfo.w * uGrassLean ) + uWindDirection * gWind + gPush;
  if (uGrassTap.w != 0.0) {
    vec2 away = gBase.xz - uGrassTap.xy;
    float d = length(away);
    float wave = 1.0 - smoothstep(0.0, 0.57, abs(d - uGrassTap.z));
    gBend += away / max(0.075, d) * wave * uGrassTap.w;
  }
  float gTT = gT * gT;
  vec3 grassPos = gBase;
  grassPos.y += gH * gT * ( 1.0 - 0.3 * min( dot( gBend, gBend ), 1.5 ) * gTT );
  grassPos.xz += gBend * gH * gTT;
  grassPos.xz += gAcross * gSide * gW * 0.5 * gWidthK;
  vec3 grassNormal = normalize( mix( vec3( gFace.x, 0.0, gFace.y ), vec3( 0.0, 1.0, 0.0 ), 0.62 ) );
  // blade colour, actor warmth/shade, biome blend and dapple are constant per blade vertex
  vec3 cBase = uGrassBase, cMid = uGrassMid, cTip = uGrassTip, cShade = uGrassShade;
  float gLeafCover = 1.0;
  #ifdef FOREST_FEN
  float gFen = fenShare( gBase.xz );
  cBase = mix( cBase, uFenGrassBase, gFen );
  cMid = mix( cMid, uFenGrassMid, gFen );
  cTip = mix( cTip, uFenGrassTip, gFen );
  cShade = mix( cShade, uFenGrassShade, gFen );
  gLeafCover = 1.0 - gFen;
  #endif
  float gWindTint = clamp( gWave * gGust * uWindStrength, 0.0, 1.0 );
  vec3 gc = mix( cBase, cMid, smoothstep( 0.0, 0.45, gT ) );
  vec3 gTip = mix( cMid, cTip, 0.45 + 0.55 * aInfo.y );
  gc = mix( gc, gTip, smoothstep( 0.42, 0.95, gT ) * ( 0.7 + 0.3 * aInfo.y ) );
  gc *= mix( vec3( 1.0 ), vec3( 1.06, 1.0, 0.78 ), aInfo.y * 0.4 );
  gc *= 0.82 + 0.3 * aInfo.x;
  gc *= mix( 0.7, 1.0, smoothstep( 0.0, 0.45, gT ) );
  gc *= 1.0 + vec3( 0.11, 0.09, 0.02 ) * gWindTint * gT;
  // near a character the grass is lighter and more golden (STYLE.md 5.1)
  gc = mix( gc, gc * vec3( 1.16, 1.1, 0.8 ) + vec3( 0.02, 0.016, 0.0 ), gNear * 0.7 * uActorWarm );
  gc = mix( cShade, gc, 0.35 + 0.65 * aInfo.z );
  vGrassColor = gc * gActorShade;
  float gDap = smoothstep( 0.6, 0.78, texture2D( uNoise, gBase.xz * 0.16 + vec2( uWindTime * 0.003, uWindTime * 0.002 ) ).r );
  vGrassLight = vec4(
    aInfo.z + ( 1.0 - aInfo.z ) * gDap * uDapple,
    mix( 0.65, 1.0, aInfo.z ),
    smoothstep( 0.52, 0.64, aInfo.z ),
    0.42 * gT
  );
  vGrassLeaf = vec4( gBase.x, gBase.z, gNear, gLeafCover );`],
      ['#include <beginnormal_vertex>', '  objectNormal = grassNormal;'],
      ['#include <begin_vertex>', '  transformed = grassPos;'],
    ],
    fragmentHead: `
uniform sampler2D uNoise;
uniform float uWindTime;
varying vec3 vGrassColor;
varying vec4 vGrassLight;
varying vec4 vGrassLeaf;
${LIGHT_GLOBALS}
${LEAF_SHADOW_GLSL}`,
    fragmentAfter: [
      ['#include <color_fragment>', `
  diffuseColor.rgb = vGrassColor;
  gSun = vGrassLight.x;
  float gNear = vGrassLeaf.z;
  if ( uLeafShadow > 0.0 ) gSun *= 1.0 - uLeafShadow * forestLeafShadow( vGrassLeaf.xy ) * vGrassLeaf.w * ( 1.0 - gNear ); // as on the ground
  gAmb = vGrassLight.y;
  gShadowUse = vGrassLight.z;
  gLeaf = vGrassLight.w;`],
      ['#include <normal_fragment_begin>', '  normal = normalize( vNormal );'],
    ],
  });

  // Blades are sorted into 2 m cells; inside a cell they are shuffled, so any prefix of a cell is
  // an even sample (the blade's rank). One mesh holds them all. Its index buffer is rebuilt when
  // the camera moves: each visible cell contributes the prefix its distance needs, so the GPU only
  // receives blades that can be seen, at the density their distance calls for, in one draw call.
  const CELL = 2;
  const cellMap = new Map();
  for (let n = 0; n < blades.length; n++) {
    const b = blades[n];
    const i = Math.floor((b.x - cx) / CELL), j = Math.floor((b.z - cz) / CELL);
    const key = `${i},${j}`;
    if (!cellMap.has(key)) cellMap.set(key, { i, j, list: [] });
    cellMap.get(key).list.push(b);
    if (n % 4096 === 4095) yield;
  }
  const cells = [...cellMap.values()].sort((a, b) => (a.j - b.j) || (a.i - b.i));
  const n = blades.length;
  const TAU = Math.PI * 2;
  const pos = new Float32Array(n * VERTS * 3);
  const blade = new Uint16Array(n * VERTS * 4);
  const info = new Uint8Array(n * VERTS * 4);
  const master = new Uint32Array(n * 9);
  const cellData = [];
  let at = 0;
  const bounds = new THREE.Box3();
  const tmpPos = new THREE.Vector3();
  for (const c of cells) {
    const list = c.list;
    for (let k = list.length - 1; k > 0; k--) {
      const j = Math.floor(rng.next() * (k + 1));
      [list[k], list[j]] = [list[j], list[k]];
    }
    const box = new THREE.Box3();
    const start = at;
    list.forEach((b, idx) => {
      const rank = (idx + 0.5) / list.length;
      const yawU16 = Math.round(((((b.yaw % TAU) + TAU) % TAU) / TAU) * 65535);
      const hU16 = Math.round(clamp(b.h / 4, 0, 1) * 65535);
      const wU16 = Math.round(clamp(b.w / 0.5, 0, 1) * 65535);
      const rankU16 = Math.round(clamp(rank, 0, 1) * 65535);
      for (let k = 0; k < VERTS; k++) {
        const v = at * VERTS + k;
        pos[v * 3] = b.x; pos[v * 3 + 1] = b.y; pos[v * 3 + 2] = b.z;
        blade[v * 4] = yawU16; blade[v * 4 + 1] = hU16; blade[v * 4 + 2] = wU16; blade[v * 4 + 3] = rankU16;
        info[v * 4] = Math.round(b.rand * 255);
        info[v * 4 + 1] = Math.round(b.dry * 255);
        info[v * 4 + 2] = Math.round(b.sun * 255);
        info[v * 4 + 3] = Math.round(b.lean * 255);
      }
      for (let k = 0; k < 9; k++) master[at * 9 + k] = at * VERTS + INDICES[k];
      box.expandByPoint(tmpPos.set(b.x, b.y, b.z));
      at++;
    });
    box.min.y -= 0.1;
    box.max.y += 0.6;
    bounds.union(box);
    cellData.push({ start, count: list.length, box, dist: 0 });
    yield;
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aBlade', new THREE.BufferAttribute(blade, 4, true));
  g.setAttribute('aInfo', new THREE.BufferAttribute(info, 4, true));
  const dynamic = new THREE.BufferAttribute(new Uint32Array(n * 9), 1);
  dynamic.setUsage(THREE.DynamicDrawUsage);
  g.setIndex(dynamic);
  g.setDrawRange(0, 0);
  bounds.expandByScalar(0.5);
  g.boundingBox = bounds;
  g.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
  const mesh = new THREE.Mesh(g, material);
  mesh.name = 'Grass';
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.renderOrder = 5.5; // after actors (0) and near/mid trees (2..5) for mobile Early-Z occlusion, before far trees (6) and ground (7)
  const group = new THREE.Group();
  group.name = 'Grass';
  group.add(mesh);

  const camPos = new THREE.Vector3();
  const camDir = new THREE.Vector3();
  const lastPos = new THREE.Vector3(Infinity, 0, 0);
  const lastDir = new THREE.Vector3();
  let lastFov = 0;
  const frustum = new THREE.Frustum();
  const m4 = new THREE.Matrix4();
  const grown = new THREE.Box3();
  const MARGIN = 1.6; // metres the camera may move before the next rebuild without blades popping
  const visibleCells = [];
  let submitted = 0;
  let split = null; // a view drawn in two parts (batch.js cullBatches): the cells of the near one first, those of the far one last

  function rebuild(camera) {
    m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(m4);
    visibleCells.length = 0;
    for (let i = 0; i < cellData.length; i++) {
      const c = cellData[i];
      const d = c.box.distanceToPoint(camPos);
      if (d > cfg.lodFar + 30) continue;
      if (d > 3) {
        grown.copy(c.box).expandByScalar(2.5);
        if (!frustum.intersectsBox(grown)) continue;
      }
      c.dist = d;
      visibleCells.push(c);
    }
    // Draw near-to-far so early-Z rejects hidden grass blades behind foreground tufts
    visibleCells.sort((a, b) => a.dist - b.dist);
    if (split) {
      for (const c of visibleCells) {
        const { min, max } = c.box, { forward: f, depth } = split, reach = CELL * 0.75 + 2; // (the camera moves between two rebuilds)
        const z = ((min.x + max.x) / 2 - camPos.x) * f.x + ((min.y + max.y) / 2 - camPos.y) * f.y + ((min.z + max.z) / 2 - camPos.z) * f.z;
        c.side = z + reach < depth ? -1 : z - reach > depth ? 1 : 0;
      }
      visibleCells.sort((a, b) => a.side - b.side || a.dist - b.dist);
    }
    let nearEnd = 0, farStart = 0;
    const out = dynamic.array;
    let offset = 0;
    for (let i = 0; i < visibleCells.length; i++) {
      const c = visibleCells[i];
      let dens = 1 + (fade.min - 1) * smoothstep(fade.near, fade.far, Math.max(0, c.dist - MARGIN));
      if (split?.blurred && c.side > 0) dens *= 1 - 0.65 * smoothstep(split.depth, split.depth * 1.7, c.dist); // out of focus: a third says as much
      const k = Math.min(c.count, Math.ceil(dens * c.count + 0.5));
      // Distant reeds keep their position, colour, density, wind and tip.
      // Skip the middle pair of vertices once the bend is barely visible.
      if (simpleReedsAt && c.dist > simpleReedsAt) {
        for (let b = c.start; b < c.start + k; b++) {
          out[offset++] = b * VERTS;
          out[offset++] = b * VERTS + 1;
          out[offset++] = b * VERTS + 4;
        }
      } else {
        out.set(master.subarray(c.start * 9, (c.start + k) * 9), offset);
        offset += k * 9;
      }
      if (split && c.side <= 0) nearEnd = offset;
      if (split && c.side < 0) farStart = offset;
    }
    mesh.userData.split = split ? { nearEnd, farStart, end: offset } : null;
    g.setDrawRange(0, offset);
    // (a place that grows no grass at all, level 2's gorge, has an empty index: nothing to upload)
    if (out.length) {
      dynamic.clearUpdateRanges();
      dynamic.addUpdateRange(0, Math.min(out.length, Math.max(offset, 9)));
      dynamic.needsUpdate = true;
    }
    submitted = offset / 3;
  }

  function update(camera, cut = null) {
    if (cut !== split) {
      split = cut;
      lastPos.x = Infinity;
    }
    camPos.setFromMatrixPosition(camera.matrixWorld);
    camDir.set(0, 0, -1).transformDirection(camera.matrixWorld);
    if (camPos.distanceTo(lastPos) > 0.6 || camDir.dot(lastDir) < 0.9986 || camera.fov !== lastFov) {
      rebuild(camera);
      lastPos.copy(camPos);
      lastDir.copy(camDir);
      lastFov = camera.fov;
    }
  }

  return {
    group, meshes: [mesh], material, update, blades: n, triangles: n * 3,
    // Test roots only in visible cells under a tap, keeping the dirt trail
    // clear even where a few stray blades grow through it.
    hasGrass(x, z) {
      if (terrain.pathMask(x, z) > 0.52) return false;
      const reach = terrain.soilMask(x, z) > 0.6 ? 0.1 : 0.22;
      for (const { start, count, box } of visibleCells) {
        if (x < box.min.x - reach || x > box.max.x + reach || z < box.min.z - reach || z > box.max.z + reach) continue;
        const stride = VERTS * 3;
        for (let i = start * stride; i < (start + count) * stride; i += stride) {
          if ((pos[i] - x) ** 2 + (pos[i + 2] - z) ** 2 < reach * reach) return true;
        }
      }
      return false;
    },
    get submitted() { return submitted; },
    dispose() { g.dispose(); material.dispose(); },
  };
}

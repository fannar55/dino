import * as THREE from 'three';
import { GLTFLoader } from '../../../dist/vendor/GLTFLoader.js';
import { clone as cloneSkinned } from '../../../dist/vendor/SkeletonUtils.js';
import { createEyelids } from '../eyelids.js';
import { egillSpeech } from '../pose/egill-speech.js';
import { addPlateGlow } from '../plate-glow.js';
import { createSaddle } from '../riding.js';
import { createSpeciesLibrary } from '../../world/forest/species.js';
import { createGlowFlower } from '../../world/props/glow-flower.js';
import { createModel as createCritterModel } from '../../world/critters/models.js';
import { createFossilSculpture } from './fossils3d.js';
import {
  TIERS, COLS, GOAL, DEFAULT_LAYOUT,
  tileCoords, turnStairs, jumpAt, specialAt, isFossilSquare, isShardSquare,
} from './rules.js';

// "Háls og hali — Fjalladalurinn" 100-Square 10-Tier 3D Mountain World with Full Per-Game RNG!
// - 10 terraced cliff tiers (100 stepping stones, 9 alternating turn-around stairs).
// - Static mountain architecture (cliffs, carved parabolic waterfalls, river, misty ridges, forest groves,
//   drifting alpine clouds near Tiers 7–9, and Golden Star summit pedestal at Square 100).
// - Dynamic `setLayout(layout)` swaps all 7 Þórseðlur (necks & tails), 10 special props, 3 Star Shards,
//   5 3D Fossils, and stone medallion labels instantly on every new game without reloading any GLBs!

export const TIER_HEIGHT = 2.45;
export const TIER_STEP_Z = -3.15;
export const COL_SPACING = 2.65;
const BOARD_HALF_W = ((COLS - 1) * COL_SPACING) / 2;

const REMAKE = new URL('../../', import.meta.url);
const asset = path => new URL(path, REMAKE).href;
const loader = new GLTFLoader();
const gltfCache = new Map();

function loadGltf(relPath) {
  if (!gltfCache.has(relPath)) {
    const p = loader.loadAsync(asset(relPath)).catch(err => {
      gltfCache.delete(relPath);
      throw err;
    });
    gltfCache.set(relPath, p);
  }
  return gltfCache.get(relPath);
}

const findBone = (model, name) =>
  model.getObjectByName(name) ?? model.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(name));

function seeded(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function builderToGeometry(builder) {
  if (!builder || builder.count === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(builder.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(builder.nrm, 3));
  const linearCol = new Float32Array(builder.col.length);
  const tmp = new THREE.Color();
  for (let i = 0; i < builder.col.length; i += 3) {
    tmp.setRGB(builder.col[i], builder.col[i + 1], builder.col[i + 2], THREE.SRGBColorSpace);
    linearCol[i] = tmp.r;
    linearCol[i + 1] = tmp.g;
    linearCol[i + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(linearCol, 3));
  geo.setIndex(builder.idx);
  geo.computeBoundingSphere();
  return geo;
}

function makeOrganicRockBox(w, h, d, segX, segY, seed, amp = 0.22) {
  const geo = new THREE.BoxGeometry(w, h, d, segX, segY, 2);
  const pos = geo.attributes.position;
  const rnd = seeded(seed);
  const waveA = 0.55 + rnd() * 0.45;
  const waveB = 0.75 + rnd() * 0.55;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n1 = Math.sin(x * waveA + y * 1.15 + seed) * Math.cos(z * 0.9 + y * 0.7);
    const n2 = Math.sin(x * waveB * 1.9 - y * 1.7) * 0.45;
    const edgeFade = Math.abs(y) > h * 0.46 ? 0.35 : 1.0;
    const zOut = z > 0 ? (n1 * 0.7 + n2 * 0.5) * amp * edgeFade : 0;
    const yOff = Math.abs(y) > h * 0.46 ? n1 * amp * 0.16 : 0;
    const taper = 1 - ((y + h * 0.5) / h) * 0.04;
    pos.setXYZ(i, x * taper, y + yOff, z + zOut);
  }
  geo.computeVertexNormals();
  return geo;
}

/** World-space position of stone `n` (1..100): flat top surface centre where pawns stand cleanly. */
export function stonePosition(n, out = new THREE.Vector3()) {
  const { tier, col } = tileCoords(n);
  const x = -BOARD_HALF_W + col * COL_SPACING;
  const y = tier * TIER_HEIGHT + 0.24;
  const z = tier * TIER_STEP_Z + 0.48;
  return out.set(x, y, z);
}

/** Coexistence offsets for 1–4 pawns sharing a stone without colliding. */
export function slotOffset(index, count) {
  const safe = Math.max(0, Math.floor(Number(index) || 0));
  if (count <= 1) return [0, 0];
  if (count === 2) return [safe === 0 ? -0.40 : 0.40, safe === 0 ? 0.16 : -0.14];
  if (count === 3) {
    const slots = [[-0.46, 0.14], [0, -0.18], [0.46, 0.14]];
    return slots[safe % 3];
  }
  const slots = [[-0.46, 0.18], [0.46, 0.18], [-0.40, -0.22], [0.40, -0.22]];
  return slots[safe % 4];
}

function poseBoneChainAlongCurve(dino, boneNames, worldCurve, { keepLastLevel = false } = {}) {
  dino.updateMatrixWorld(true);
  const bones = boneNames.map(n => findBone(dino, n)).filter(Boolean);
  if (bones.length < 2) return;

  const restWorldPos = bones.map(b => b.getWorldPosition(new THREE.Vector3()));
  const restWorldQuat = bones.map(b => b.getWorldQuaternion(new THREE.Quaternion()));
  const restDirs = [];
  const restCum = [0];
  for (let i = 0; i < bones.length; i++) {
    if (i < bones.length - 1) {
      const seg = restWorldPos[i + 1].clone().sub(restWorldPos[i]);
      restCum.push(restCum[i] + Math.max(0.05, seg.length()));
      restDirs.push(seg.normalize());
    } else {
      restDirs.push(restDirs[i - 1].clone());
    }
  }
  const totalRestLen = restCum[restCum.length - 1] || 1;
  const rotDelta = new THREE.Quaternion();
  const desiredWorldQuat = new THREE.Quaternion();
  const parentWorldQuat = new THREE.Quaternion();
  const targetPos = new THREE.Vector3();

  for (let i = 0; i < bones.length; i++) {
    const u = restCum[i] / totalRestLen;
    const b = bones[i];
    worldCurve.getPointAt(u, targetPos);
    const tangent = worldCurve.getTangentAt(Math.min(0.96, u)).normalize();
    if (keepLastLevel && i === bones.length - 1) {
      tangent.y = Math.max(-0.05, Math.min(0.18, tangent.y * 0.2));
      tangent.normalize();
    }
    rotDelta.setFromUnitVectors(restDirs[i], tangent);
    desiredWorldQuat.copy(rotDelta).multiply(restWorldQuat[i]);
    b.parent.updateMatrixWorld(true);
    b.parent.getWorldQuaternion(parentWorldQuat);
    b.quaternion.copy(parentWorldQuat).invert().multiply(desiredWorldQuat);
    b.position.copy(b.parent.worldToLocal(targetPos.clone()));
    b.updateMatrixWorld(true);
  }
}

/** Paints crisp storybook stone medallion texture for stone `n` (1..100) under the active RNG layout. */
function makeStoneLabelTexture(n, jump, special, { hasShard = false, hasFossil = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const { dir } = tileCoords(n);
  const isTurnCorner = n < GOAL && n % COLS === 0;
  const isMilestone = n < GOAL && n % 10 === 0;

  const grad = ctx.createRadialGradient(128, 108, 16, 128, 128, 120);
  if (n === GOAL) {
    grad.addColorStop(0, '#fff9d2');
    grad.addColorStop(1, '#e8a82e');
  } else if (jump?.kind === 'neck') {
    grad.addColorStop(0, '#f2fde4');
    grad.addColorStop(1, '#79b338');
  } else if (jump?.kind === 'tail') {
    grad.addColorStop(0, '#fee8d4');
    grad.addColorStop(1, '#e07238');
  } else if (special?.kind === 'globlom') {
    grad.addColorStop(0, '#faf0ff');
    grad.addColorStop(1, '#b580e6');
  } else if (special?.kind === 'froskur') {
    grad.addColorStop(0, '#e8fcd9');
    grad.addColorStop(1, '#58b847');
  } else if (special?.kind === 'gullegg') {
    grad.addColorStop(0, '#fff9d8');
    grad.addColorStop(1, '#ebac28');
  } else if (special?.kind === 'fidrildi') {
    grad.addColorStop(0, '#e6f9ff');
    grad.addColorStop(1, '#48b4dd');
  } else if (hasFossil) {
    grad.addColorStop(0, '#fff7dc');
    grad.addColorStop(1, '#d9b56c');
  } else if (isMilestone) {
    grad.addColorStop(0, '#fff8e6');
    grad.addColorStop(1, '#dfd0ad');
  } else if (n % 2 === 0) {
    grad.addColorStop(0, '#fcf6e8');
    grad.addColorStop(1, '#d6c6ac');
  } else {
    grad.addColorStop(0, '#f4ead4');
    grad.addColorStop(1, '#c5b293');
  }

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(128, 128, 116, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 14;
  ctx.strokeStyle = n === GOAL ? '#a8670d'
    : jump?.kind === 'neck' ? '#3d6612'
    : jump?.kind === 'tail' ? '#943a10'
    : special?.kind === 'globlom' ? '#6d3aa6'
    : special?.kind === 'froskur' ? '#247519'
    : special?.kind === 'gullegg' ? '#a66508'
    : special?.kind === 'fidrildi' ? '#17678a'
    : hasFossil ? '#8c621c'
    : isMilestone ? '#b88b3a'
    : '#76634c';
  ctx.stroke();

  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255, 250, 240, 0.55)';
  ctx.beginPath();
  ctx.arc(128, 128, 102, 0, Math.PI * 2);
  ctx.stroke();

  // Slightly smaller font for 3-digit "100" so it sits crisply inside the rim!
  ctx.font = n >= 100 ? '900 92px Nunito, system-ui, sans-serif' : '900 112px Nunito, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#fffaf0';
  ctx.strokeText(String(n), 128, 130);
  ctx.fillStyle = '#3b2f25';
  ctx.fillText(String(n), 128, 130);

  if (jump?.kind === 'neck') {
    ctx.fillStyle = '#244d08';
    ctx.font = '900 40px Nunito, sans-serif';
    ctx.fillText(`▲ ${jump.to}`, 128, 46);
  } else if (jump?.kind === 'tail') {
    ctx.fillStyle = '#85290a';
    ctx.font = '900 40px Nunito, sans-serif';
    ctx.fillText(`▼ ${jump.to}`, 128, 212);
  } else if (special) {
    ctx.fillStyle = special.kind === 'globlom' ? '#4d1f80'
      : special.kind === 'froskur' ? '#17540e'
      : special.kind === 'fidrildi' ? '#0d4e6b'
      : '#7a4b04';
    ctx.font = '900 36px Nunito, sans-serif';
    const sym = special.kind === 'globlom' ? '✿'
      : special.kind === 'froskur' ? '▲'
      : special.kind === 'gullegg' ? '★'
      : '❖';
    ctx.fillText(`${sym} +${special.boost}`, 128, 46);
  } else if (hasShard) {
    ctx.fillStyle = '#b87409';
    ctx.font = '900 42px Nunito, sans-serif';
    ctx.fillText('★', 128, 46);
  } else if (hasFossil) {
    ctx.fillStyle = '#7c4f12';
    ctx.font = '900 38px Nunito, sans-serif';
    ctx.fillText('◉', 128, 46);
  }

  if (n < GOAL && jump?.kind !== 'tail') {
    ctx.fillStyle = 'rgba(72, 56, 40, 0.72)';
    ctx.font = '900 36px Nunito, sans-serif';
    const arrow = isTurnCorner ? '↑' : dir > 0 ? '→' : '←';
    ctx.fillText(arrow, 128, 212);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createCliffWaterfallRibbon(width, height, forwardDrop, materialUniforms) {
  const rows = 26;
  const cols = 10;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const y = (1 - v) * height;
    const z = Math.sin(v * Math.PI * 0.5) * forwardDrop + v * v * 2.0;
    const w = width * (1 + v * 0.34);
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const x = (u - 0.5) * w;
      const archZ = Math.sin(u * Math.PI) * 0.35;
      positions.push(x, y, z + archZ);
      uvs.push(u, v);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c;
      const b = a + 1;
      const d = a + (cols + 1);
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: materialUniforms,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime;
      varying vec2 vUv;
      float hash(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      void main() {
        float flow = vUv.y * 5.6 - uTime * 2.1;
        float streak1 = vnoise(vec2(vUv.x * 14.0, flow * 1.4));
        float streak2 = vnoise(vec2(vUv.x * 28.0 + 4.0, flow * 2.7));
        float clump = vnoise(vec2(vUv.x * 5.0, flow * 0.7));
        float foam = smoothstep(0.32, 0.78, streak1 * 0.5 + streak2 * 0.3 + clump * 0.35 + vUv.y * 0.36);
        foam = max(foam, smoothstep(0.14, 0.0, vUv.y) * 0.8);
        foam = max(foam, smoothstep(0.82, 1.0, vUv.y) * 0.9);
        vec3 deepWater = vec3(0.30, 0.67, 0.78);
        vec3 brightWater = vec3(0.56, 0.85, 0.92);
        vec3 col = mix(mix(deepWater, brightWater, streak1), vec3(0.96, 0.99, 1.0), foam);
        float edge = min(vUv.x, 1.0 - vUv.x);
        float rag = vnoise(vec2(vUv.y * 9.0 - uTime * 2.4, vUv.x * 6.0));
        float alpha = smoothstep(0.0, 0.14 + rag * 0.12, edge) * mix(0.78, 0.96, foam);
        alpha *= smoothstep(0.0, 0.04, vUv.y) * (1.0 - smoothstep(0.95, 1.0, vUv.y) * 0.35);
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col, alpha);
      }`,
  });

  return new THREE.Mesh(geo, mat);
}

/** Soft golden summit sunbeam shader crowning Square 100 above the clouds. */
function createSummitBeam() {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        float radial = sin(vUv.x * 3.14159265);
        float vertical = pow(1.0 - vUv.y, 1.35) * smoothstep(0.0, 0.16, vUv.y);
        float shimmer = 0.78 + 0.22 * sin(vUv.x * 14.0 + uTime * 1.4);
        float a = radial * vertical * shimmer * 0.26;
        if (a < 0.004) discard;
        gl_FragColor = vec4(1.0, 0.91, 0.56, a);
      }`,
  });
  const geo = new THREE.CylinderGeometry(2.6, 1.25, 9.5, 20, 1, true);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 4;
  return { mesh, mat, geo };
}

function createSharedContactShadowResources() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 10, 64, 64, 58);
  gr.addColorStop(0, 'rgba(30, 22, 14, 0.44)');
  gr.addColorStop(0.55, 'rgba(30, 22, 14, 0.22)');
  gr.addColorStop(1, 'rgba(30, 22, 14, 0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  const geo = new THREE.CircleGeometry(0.62, 18);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  return {
    geo,
    mat,
    tex,
    make() {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.025;
      return mesh;
    },
  };
}

function disposeSkinnedSkeletons(object3d) {
  if (!object3d) return;
  const disposed = new Set();
  object3d.traverse(o => {
    if (o.isSkinnedMesh && o.skeleton && !disposed.has(o.skeleton)) {
      disposed.add(o.skeleton);
      o.skeleton.dispose?.();
    }
  });
}

const PAWN_GLB_CONFIG = {
  kambedla: { file: 'assets/characters/stegosaurus.glb', scale: 0.27, plateGlow: true },
  sloedla:  { file: 'assets/characters/parasaurolophus.glb', scale: 0.25 },
  gramedla: { file: 'assets/characters/trex.glb', scale: 0.22 },
  thorsedla:{ file: 'assets/characters/brontosaurus.glb', scale: 0.17 },
  uggedla:  { file: 'assets/characters/spinosaurus.glb', scale: 0.21 },
  flugedla: { file: 'assets/characters/pteranodon.glb', scale: 0.28, flyY: 0.28 },
};

export async function createDalurValley(world, { roster = ['egill', 'kambedla'], layout = DEFAULT_LAYOUT } = {}) {
  const root = new THREE.Group();
  root.name = 'FjalladalurValley100';
  world.scene.add(root);

  const ownedGeometries = [];
  const ownedMaterials = [];
  const ownGeometry = g => { ownedGeometries.push(g); return g; };
  const ownMaterial = m => { ownedMaterials.push(m); return m; };

  const speciesLib = createSpeciesLibrary(20261201);
  const vtxSolidMat = ownMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 }));
  const vtxThinMat = ownMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, side: THREE.DoubleSide }));

  function spawnPlant(kind, variant, x, y, z, scale = 1, rotY = 0) {
    const m = speciesLib.get(kind, variant, 0);
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(scale);
    g.rotation.y = rotY;
    const sGeo = builderToGeometry(m.solid);
    if (sGeo) {
      ownGeometry(sGeo);
      const mesh = new THREE.Mesh(sGeo, vtxSolidMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
    }
    const tGeo = builderToGeometry(m.thin);
    if (tGeo) {
      ownGeometry(tGeo);
      const mesh = new THREE.Mesh(tGeo, vtxThinMat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      g.add(mesh);
    }
    root.add(g);
    return g;
  }

  // ---- 1. Warm Storybook Palette & Materials (flat-shaded faceted Icelandic cliff rock!) ----
  const cliffRockMat = ownMaterial(new THREE.MeshStandardMaterial({ color: '#91806a', roughness: 0.92, metalness: 0, flatShading: true }));
  const cliffWarmMat = ownMaterial(new THREE.MeshStandardMaterial({ color: '#a38f76', roughness: 0.90, metalness: 0, flatShading: true }));
  const cliffDarkMat = ownMaterial(new THREE.MeshStandardMaterial({ color: '#6f6150', roughness: 0.94, metalness: 0, flatShading: true }));
  const cliffWetMat  = ownMaterial(new THREE.MeshStandardMaterial({ color: '#5c554c', roughness: 0.78, metalness: 0.04, flatShading: true }));
  const pathSoilMat  = ownMaterial(new THREE.MeshStandardMaterial({ color: '#c8aa7b', roughness: 0.90, metalness: 0 }));
  const stairStoneMat = ownMaterial(new THREE.MeshStandardMaterial({ color: '#cab89e', roughness: 0.82, metalness: 0 }));
  const stoneBodyMat = ownMaterial(new THREE.MeshStandardMaterial({ color: '#a69a89', roughness: 0.84, metalness: 0 }));
  const milestoneRimMat = ownMaterial(new THREE.MeshStandardMaterial({ color: '#d8ab4c', roughness: 0.42, metalness: 0.22 }));

  // Height-graded moss/grass warming from cool forest floor (Tier 0) to golden alpine summit (Tier 9)
  const tierGrassMats = Array.from({ length: TIERS }, (_, tier) => {
    const u = tier / (TIERS - 1);
    const col = new THREE.Color('#6b943c').lerp(new THREE.Color('#b0ca4e'), u);
    return ownMaterial(new THREE.MeshStandardMaterial({ color: col, roughness: 0.85, metalness: 0 }));
  });
  const tierLipMats = Array.from({ length: TIERS }, (_, tier) => {
    const u = tier / (TIERS - 1);
    const col = new THREE.Color('#50762e').lerp(new THREE.Color('#86ab40'), u);
    return ownMaterial(new THREE.MeshStandardMaterial({ color: col, roughness: 0.88, metalness: 0 }));
  });

  // ---- 2. Lush Valley Floor, Sparkling River & Distant Misty Mountain Horizon ----
  const floorGeo = ownGeometry(new THREE.PlaneGeometry(300, 240, 24, 24));
  floorGeo.rotateX(-Math.PI / 2);
  const fPos = floorGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const x = fPos.getX(i);
    const z = fPos.getZ(i);
    const dist = Math.hypot(x * 0.65, (z + 12) * 0.78);
    const hill = dist > 28 ? Math.sin(x * 0.06) * Math.cos(z * 0.05) * 2.4 + Math.min(8, (dist - 28) * 0.08) : 0;
    fPos.setY(i, hill);
  }
  floorGeo.computeVertexNormals();
  const ground = new THREE.Mesh(floorGeo, ownMaterial(new THREE.MeshStandardMaterial({ color: '#698a3c', roughness: 0.95 })));
  ground.position.set(0, -0.55, -22);
  ground.receiveShadow = true;
  root.add(ground);

  const riverCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-44, -0.34, 4.6),
    new THREE.Vector3(-20.0, -0.34, 3.8),
    new THREE.Vector3(-8, -0.34, 6.4),
    new THREE.Vector3(6, -0.34, 6.8),
    new THREE.Vector3(20.0, -0.34, 3.8),
    new THREE.Vector3(44, -0.34, 4.8),
  ]);
  const riverPts = riverCurve.getPoints(36);
  const riverShape = new THREE.Shape();
  for (let i = 0; i < riverPts.length; i++) {
    const p = riverPts[i];
    if (i === 0) riverShape.moveTo(p.x, -p.z - 1.9);
    else riverShape.lineTo(p.x, -p.z - 1.9);
  }
  for (let i = riverPts.length - 1; i >= 0; i--) {
    const p = riverPts[i];
    riverShape.lineTo(p.x, -p.z + 1.9);
  }
  riverShape.closePath();
  const riverGeo = ownGeometry(new THREE.ShapeGeometry(riverShape));
  riverGeo.rotateX(-Math.PI / 2);
  const riverMat = ownMaterial(new THREE.MeshStandardMaterial({
    color: '#5ab8cf', emissive: '#1e6980', emissiveIntensity: 0.25, roughness: 0.18, metalness: 0.08, transparent: true, opacity: 0.88,
  }));
  const riverMesh = new THREE.Mesh(riverGeo, riverMat);
  riverMesh.position.y = -0.36;
  root.add(riverMesh);

  // Layered distant misty mountain ranges
  const distantRidges = [
    { z: -62, yBase: -2, color: '#86a69c', peaks: [[-70, 28, 25], [-44, 36, 31], [-18, 30, 28], [8, 38, 34], [34, 32, 29], [66, 28, 25]] },
    { z: -86, yBase: -3, color: '#9ab6b8', peaks: [[-84, 44, 36], [-50, 50, 40], [-12, 54, 42], [24, 48, 40], [58, 46, 36], [88, 40, 32]] },
  ];
  for (const layer of distantRidges) {
    const mat = ownMaterial(new THREE.MeshStandardMaterial({ color: layer.color, roughness: 0.96, metalness: 0 }));
    for (const [px, pw, ph] of layer.peaks) {
      const mMesh = new THREE.Mesh(ownGeometry(new THREE.ConeGeometry(pw * 0.72, ph, 7)), mat);
      mMesh.scale.set(1.35, 1, 0.55);
      mMesh.position.set(px, layer.yBase + ph * 0.44, layer.z);
      root.add(mMesh);
    }
  }

  // ---- 3. Ten Organic Sculpted Cliff Terraces + Wildflowers & Moss Cushions ----
  const terraceWidth = COLS * COL_SPACING + 3.8;
  const shelfDepth = 3.15;
  const rndTerrace = seeded(20261202);
  const flowerColors = ['#ffd95c', '#f8a5c2', '#c8a6ff', '#fff4d4'];
  const flowerMats = flowerColors.map(c => ownMaterial(new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.16, roughness: 0.6 })));
  const tuftGeo = ownGeometry(new THREE.DodecahedronGeometry(0.24, 0));
  const petalGeo = ownGeometry(new THREE.SphereGeometry(0.10, 6, 5));

  for (let tier = 0; tier < TIERS; tier++) {
    const yTop = tier * TIER_HEIGHT;
    const zCenter = tier * TIER_STEP_Z;
    const widthHere = terraceWidth + (TIERS - tier) * 0.68;

    if (tier > 0) {
      const wallGeo = ownGeometry(makeOrganicRockBox(widthHere, TIER_HEIGHT + 0.25, shelfDepth + 0.85, 14, 3, 100 + tier * 31, 0.26));
      const wall = new THREE.Mesh(wallGeo, tier % 2 === 0 ? cliffRockMat : cliffWarmMat);
      wall.position.set(0, yTop - TIER_HEIGHT / 2 - 0.12, zCenter - 0.22);
      wall.castShadow = true;
      wall.receiveShadow = true;
      root.add(wall);

      const ledgeCount = 7;
      for (let b = 0; b < ledgeCount; b++) {
        const u = (b + 0.15 + rndTerrace() * 0.65) / ledgeCount;
        const bx = (u - 0.5) * (terraceWidth - 1.6);
        const bw = 2.1 + rndTerrace() * 2.1;
        const bh = 0.54 + rndTerrace() * 0.48;
        const rock = new THREE.Mesh(ownGeometry(new THREE.DodecahedronGeometry(1, 0)), (b + tier) % 3 === 0 ? cliffDarkMat : (b % 2 === 0 ? cliffRockMat : cliffWarmMat));
        rock.scale.set(bw * 0.68, bh * 0.60, 0.34 + rndTerrace() * 0.18);
        rock.rotation.set(rndTerrace() * 0.18, rndTerrace() * 0.6, (rndTerrace() - 0.5) * 0.16);
        rock.position.set(bx, yTop - TIER_HEIGHT * (0.36 + rndTerrace() * 0.34), zCenter + shelfDepth * 0.45);
        rock.castShadow = true;
        rock.receiveShadow = true;
        root.add(rock);
      }
    }

    const topGeo = ownGeometry(makeOrganicRockBox(terraceWidth + 0.3, 0.36, shelfDepth + 0.12, 12, 1, 400 + tier * 17, 0.08));
    const top = new THREE.Mesh(topGeo, tierGrassMats[tier]);
    top.position.set(0, yTop - 0.06, zCenter);
    top.receiveShadow = true;
    top.castShadow = true;
    root.add(top);

    const strip = new THREE.Mesh(ownGeometry(new THREE.BoxGeometry(terraceWidth - 2.4, 0.06, 1.52)), pathSoilMat);
    strip.position.set(0, yTop + 0.12, zCenter + 0.48);
    strip.receiveShadow = true;
    root.add(strip);

    const cushionCount = 16;
    for (let c = 0; c < cushionCount; c++) {
      const cx = -terraceWidth * 0.48 + (c / (cushionCount - 1)) * terraceWidth * 0.96;
      const cw = 1.15 + rndTerrace() * 0.55;
      const cushion = new THREE.Mesh(tuftGeo, tierLipMats[tier]);
      cushion.scale.set(cw * 2.4, 0.92 + rndTerrace() * 0.42, 1.12 + rndTerrace() * 0.32);
      cushion.position.set(cx, yTop - 0.02 - rndTerrace() * 0.06, zCenter + shelfDepth * 0.5);
      cushion.receiveShadow = true;
      root.add(cushion);

      if ((c + tier) % 3 === 0) {
        const fl = new THREE.Mesh(petalGeo, flowerMats[(c + tier) % flowerMats.length]);
        fl.position.set(cx + (rndTerrace() - 0.5) * 0.6, yTop + 0.18, zCenter + shelfDepth * 0.46 - rndTerrace() * 0.25);
        root.add(fl);
      }
    }
  }

  // Sculpted Mountain Summit Crags crowning Tier 9 behind Square 100
  const summitY = (TIERS - 1) * TIER_HEIGHT;
  const summitZ = (TIERS - 1) * TIER_STEP_Z;
  for (const [px, pw, ph, pz] of [[-7.8, 12.5, 11.2, -4.6], [1.6, 15.0, 14.0, -5.5], [10.8, 11.5, 9.8, -4.4]]) {
    const crag = new THREE.Mesh(ownGeometry(new THREE.ConeGeometry(pw * 0.62, ph, 7)), cliffRockMat);
    crag.scale.set(1.25, 1, 0.58);
    crag.position.set(px, summitY + ph * 0.44, summitZ + pz);
    crag.receiveShadow = true;
    root.add(crag);
  }

  // ---- 3b. Soft Drifting Alpine Clouds Framing the Upper Mountain (Tiers 7–9!) ----
  const alpineClouds = [];
  const cloudMat = ownMaterial(new THREE.MeshStandardMaterial({
    color: '#fffdf7', emissive: '#f5efe0', emissiveIntensity: 0.22, roughness: 0.9, transparent: true, opacity: 0.86,
  }));
  const cloudPuffGeo = ownGeometry(new THREE.SphereGeometry(1, 10, 8));
  const cloudSpecs = [
    { x: -24, y: 18.2, z: -27, s: 1.5, speed: 0.28, amp: 3.4, phase: 0.2 },
    { x: 25,  y: 19.6, z: -29, s: 1.7, speed: 0.24, amp: 3.8, phase: 1.9 },
    { x: -16, y: 24.5, z: -38, s: 2.0, speed: 0.18, amp: 4.5, phase: 3.4 },
    { x: 18,  y: 25.4, z: -40, s: 1.85, speed: 0.21, amp: 4.2, phase: 5.0 },
  ];
  for (const cs of cloudSpecs) {
    const cg = new THREE.Group();
    for (const [ox, oy, oz, r] of [[0, 0, 0, 1.35], [-1.25, -0.15, 0.1, 0.95], [1.25, -0.12, -0.05, 1.0], [0.45, 0.48, 0.05, 0.85]]) {
      const puff = new THREE.Mesh(cloudPuffGeo, cloudMat);
      puff.scale.set(r * 1.25, r * 0.72, r * 0.85);
      puff.position.set(ox, oy, oz);
      cg.add(puff);
    }
    cg.scale.setScalar(cs.s);
    cg.position.set(cs.x, cs.y, cs.z);
    root.add(cg);
    alpineClouds.push({ group: cg, ...cs });
  }

  // ---- 4. Carved Cliffside Waterfalls (Tapered Mountain Ravines!) ----
  const waterfallUniforms = { uTime: { value: 0 } };
  const waterfallMist = [];
  const foamRings = [];
  const mistGeo = ownGeometry(new THREE.SphereGeometry(0.62, 10, 8));
  const mistMat = ownMaterial(new THREE.MeshStandardMaterial({
    color: '#f2fcff', emissive: '#a4e6f7', emissiveIntensity: 0.34, roughness: 0.6, transparent: true, opacity: 0.58,
  }));
  const foamRingMat = ownMaterial(new THREE.MeshBasicMaterial({
    color: '#eefcff', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false,
  }));

  for (const side of [-1, 1]) {
    const wfX = side * (terraceWidth * 0.56 + 1.4);
    const wfTopY = summitY + 1.2;
    const wfZTop = summitZ + 6.8;
    const wfDropZ = Math.abs(wfZTop) - 2.6;

    const mainFlank = new THREE.Mesh(ownGeometry(new THREE.ConeGeometry(9.4, wfTopY + 10.2, 7)), cliffRockMat);
    mainFlank.scale.set(0.95, 1, 0.85);
    mainFlank.position.set(wfX + side * 4.0, (wfTopY + 6.8) * 0.45, wfZTop - 3.4);
    mainFlank.castShadow = true;
    mainFlank.receiveShadow = true;
    root.add(mainFlank);

    const innerCrag = new THREE.Mesh(ownGeometry(new THREE.ConeGeometry(5.8, wfTopY + 5.0, 6)), cliffWetMat);
    innerCrag.scale.set(0.85, 1, 0.78);
    innerCrag.position.set(wfX + side * 0.85, (wfTopY + 2.8) * 0.44, wfZTop - 2.6);
    innerCrag.castShadow = true;
    innerCrag.receiveShadow = true;
    root.add(innerCrag);

    const lipRock = new THREE.Mesh(ownGeometry(new THREE.DodecahedronGeometry(2.6, 0)), cliffRockMat);
    lipRock.scale.set(1.25, 0.72, 1.05);
    lipRock.rotation.set(0.15, side * 0.5, side * -0.18);
    lipRock.position.set(wfX + side * 0.6, wfTopY + 0.55, wfZTop - 0.6);
    lipRock.castShadow = true;
    root.add(lipRock);

    const lipMoss = new THREE.Mesh(ownGeometry(new THREE.DodecahedronGeometry(2.2, 0)), tierGrassMats[TIERS - 1]);
    lipMoss.scale.set(1.15, 0.34, 0.92);
    lipMoss.position.set(wfX + side * 0.65, wfTopY + 1.45, wfZTop - 0.55);
    root.add(lipMoss);

    const curtain = createCliffWaterfallRibbon(2.4, wfTopY + 0.45, wfDropZ, waterfallUniforms);
    ownGeometry(curtain.geometry);
    ownMaterial(curtain.material);
    curtain.position.set(wfX, -0.38, wfZTop + 0.5);
    curtain.rotation.y = side * -0.12;
    curtain.renderOrder = 2;
    root.add(curtain);

    const poolX = wfX - side * 0.8;
    const poolZ = wfZTop + wfDropZ + 1.8;
    const pool = new THREE.Mesh(ownGeometry(new THREE.CircleGeometry(4.1, 22)), riverMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(poolX, -0.34, poolZ);
    root.add(pool);

    for (let r = 0; r < 7; r++) {
      const a = (r / 7) * Math.PI * 1.6 + (side > 0 ? 0.3 : -1.9);
      const bRock = new THREE.Mesh(ownGeometry(new THREE.DodecahedronGeometry(0.75 + (r % 3) * 0.25, 0)), cliffWetMat);
      bRock.scale.set(1.2, 0.65, 1.0);
      bRock.position.set(poolX + Math.cos(a) * 3.8, -0.18, poolZ + Math.sin(a) * 3.4);
      root.add(bRock);
    }

    for (let f = 0; f < 2; f++) {
      const fr = new THREE.Mesh(ownGeometry(new THREE.RingGeometry(0.8, 1.18, 22)), ownMaterial(foamRingMat.clone()));
      fr.rotation.x = -Math.PI / 2;
      fr.position.set(poolX, -0.30, poolZ);
      root.add(fr);
      foamRings.push({ mesh: fr, phase: f * 0.5 + (side > 0 ? 0.25 : 0) });
    }

    for (let m = 0; m < 6; m++) {
      const puff = new THREE.Mesh(mistGeo, mistMat);
      const baseX = poolX + (m - 2.5) * 0.72;
      const baseZ = poolZ - 0.5 + (m % 2) * 0.65;
      puff.position.set(baseX, 0.2, baseZ);
      root.add(puff);
      waterfallMist.push({ mesh: puff, baseX, baseZ, phase: m * 1.15 + (side > 0 ? 0.5 : 0) });
    }
  }

  // ---- 5. Nine Alternating Turn-Around Rock Stairs ----
  const stairCurves = new Map();
  for (const stair of turnStairs()) {
    const fromPos = stonePosition(stair.fromSquare);
    const toPos = stonePosition(stair.toSquare);
    const sideSign = stair.side === 'right' ? 1 : -1;
    const stepsCount = 6;
    const stairGroup = new THREE.Group();
    stairGroup.name = `TurnStair_${stair.fromSquare}_${stair.toSquare}`;
    const curvePts = [fromPos.clone().add(new THREE.Vector3(0, 0.06, 0.05))];

    for (let i = 1; i < stepsCount; i++) {
      const u = i / stepsCount;
      const outX = Math.sin(u * Math.PI) * 1.95 * sideSign;
      const sx = THREE.MathUtils.lerp(fromPos.x, toPos.x, u) + outX + sideSign * 0.74;
      const sy = THREE.MathUtils.lerp(fromPos.y, toPos.y, u) - 0.08;
      const sz = THREE.MathUtils.lerp(fromPos.z, toPos.z, u);

      const stepMesh = new THREE.Mesh(ownGeometry(new THREE.CylinderGeometry(0.68, 0.78, 0.26, 12)), stairStoneMat);
      stepMesh.scale.set(1.08, 1, 0.84);
      stepMesh.position.set(sx, sy, sz);
      stepMesh.receiveShadow = true;
      stepMesh.castShadow = true;
      stairGroup.add(stepMesh);
      curvePts.push(new THREE.Vector3(sx, sy + 0.15, sz + 0.05));
    }
    curvePts.push(toPos.clone().add(new THREE.Vector3(0, 0.06, 0.05)));
    stairCurves.set(stair.fromSquare, new THREE.CatmullRomCurve3(curvePts));
    root.add(stairGroup);
  }

  // ---- 6. All 100 Flat-Topped Stepping Stones (Milestone Trim on 10, 20, ..., 90!) ----
  const stones = new Map();
  const stoneCylGeo = ownGeometry(new THREE.CylinderGeometry(0.88, 1.00, 0.24, 22));
  const milestoneRimGeo = ownGeometry(new THREE.TorusGeometry(0.92, 0.055, 8, 24));
  const labelGeo = ownGeometry(new THREE.CircleGeometry(0.80, 24));
  const ringGeo = ownGeometry(new THREE.RingGeometry(0.86, 1.14, 28));
  const dotGeo = ownGeometry(new THREE.SphereGeometry(0.11, 8, 6));

  for (let n = 1; n <= GOAL; n++) {
    const pos = stonePosition(n);
    const group = new THREE.Group();
    group.position.copy(pos);

    const base = new THREE.Mesh(stoneCylGeo, stoneBodyMat);
    base.position.y = -0.12;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    if (n % 10 === 0 && n < GOAL) {
      const trim = new THREE.Mesh(milestoneRimGeo, milestoneRimMat);
      trim.rotation.x = Math.PI / 2;
      trim.position.y = -0.02;
      group.add(trim);
    }

    const labelMat = ownMaterial(new THREE.MeshBasicMaterial());
    const label = new THREE.Mesh(labelGeo, labelMat);
    label.position.set(0, 0.008, 0);
    label.rotation.x = -Math.PI / 2;
    group.add(label);

    const ringMat = ownMaterial(new THREE.MeshBasicMaterial({
      color: '#ffe066', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false,
    }));
    const previewRing = new THREE.Mesh(ringGeo, ringMat);
    previewRing.position.set(0, 0.018, 0);
    previewRing.rotation.x = -Math.PI / 2;
    group.add(previewRing);

    const coords = tileCoords(n);
    if (n < GOAL && tileCoords(n + 1).tier === coords.tier) {
      const nextPos = stonePosition(n + 1);
      const mid = pos.clone().lerp(nextPos, 0.5).sub(pos);
      const dot = new THREE.Mesh(dotGeo, stairStoneMat);
      dot.scale.set(1.2, 0.35, 0.85);
      dot.position.set(mid.x, -0.10, mid.z);
      group.add(dot);
    }

    root.add(group);
    stones.set(n, { number: n, group, base, label, labelMat, previewRing, ringMat, restY: pos.y, bounce: 0, highlight: 0 });
  }

  // ---- 7. Golden Star Summit Trophy & Radiant Sunbeam at Square 100 ----
  const starPos = stonePosition(GOAL);
  const pedestal = new THREE.Mesh(ownGeometry(new THREE.CylinderGeometry(0.72, 0.90, 0.44, 16)), stairStoneMat);
  pedestal.position.set(starPos.x, starPos.y + 0.08, starPos.z - 1.15);
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  root.add(pedestal);

  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 1.10 : 0.48;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  starShape.closePath();
  const starGeo = ownGeometry(new THREE.ExtrudeGeometry(starShape, {
    depth: 0.28, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: 3,
  }));
  starGeo.center();
  const starMat = ownMaterial(new THREE.MeshStandardMaterial({
    color: '#ffd64d', emissive: '#f29f05', emissiveIntensity: 0.58, roughness: 0.24, metalness: 0.14,
  }));
  const starGroup = new THREE.Group();
  starGroup.position.set(starPos.x, starPos.y + 1.62, starPos.z - 1.15);
  starGroup.add(new THREE.Mesh(starGeo, starMat));
  root.add(starGroup);

  const summitBeam = createSummitBeam();
  ownGeometry(summitBeam.geo);
  ownMaterial(summitBeam.mat);
  summitBeam.mesh.position.set(starPos.x, starPos.y + 4.8, starPos.z - 1.15);
  root.add(summitBeam.mesh);

  // ---- 8. Shared Prop Assets & Core 3D Models ----
  const frogTemplate = createCritterModel('frog');
  if (frogTemplate?.geometry) ownGeometry(frogTemplate.geometry);
  const contactShadowRes = createSharedContactShadowResources();
  ownGeometry(contactShadowRes.geo);
  ownMaterial(contactShadowRes.mat);
  const critterVtxMat = ownMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0 }));
  const shieldButterflyMat = ownMaterial(new THREE.MeshStandardMaterial({
    color: '#6ce5ff', emissive: '#1e9ec9', emissiveIntensity: 0.55, roughness: 0.35, side: THREE.DoubleSide,
  }));
  const goldButterflyMat = ownMaterial(new THREE.MeshStandardMaterial({
    color: '#ffe066', emissive: '#e69500', emissiveIntensity: 0.45, roughness: 0.35, side: THREE.DoubleSide,
  }));
  const butterflyBodyMat = ownMaterial(new THREE.MeshStandardMaterial({ color: '#3b2f25', roughness: 0.6 }));
  const butterflyBodyGeo = ownGeometry(new THREE.CapsuleGeometry(0.025, 0.12, 4, 6));
  const wingGeo = ownGeometry(new THREE.CircleGeometry(0.14, 10));
  wingGeo.translate(0.11, 0, 0);

  function createButterfly(wingMat = shieldButterflyMat) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(butterflyBodyGeo, butterflyBodyMat);
    body.rotation.x = Math.PI / 2;
    g.add(body);
    const leftWing = new THREE.Mesh(wingGeo, wingMat);
    leftWing.rotation.x = -Math.PI / 2;
    leftWing.scale.set(1.0, 1.35, 1.0);
    const rightWing = new THREE.Mesh(wingGeo, wingMat);
    rightWing.rotation.x = -Math.PI / 2;
    rightWing.rotation.y = Math.PI;
    rightWing.scale.set(1.0, 1.35, 1.0);
    g.add(leftWing, rightWing);
    return { group: g, leftWing, rightWing };
  }

  const goldenEggMat = ownMaterial(new THREE.MeshStandardMaterial({
    color: '#ffe266', emissive: '#e69500', emissiveIntensity: 0.44, roughness: 0.24, metalness: 0.18,
  }));
  const eggSpotMat = ownMaterial(new THREE.MeshStandardMaterial({ color: '#c46d16', roughness: 0.4 }));
  const nestMat = ownMaterial(new THREE.MeshStandardMaterial({ color: '#7a5c38', roughness: 0.92 }));
  const nestRingGeo = ownGeometry(new THREE.TorusGeometry(0.32, 0.11, 8, 16));
  const eggSphereGeo = ownGeometry(new THREE.SphereGeometry(0.26, 16, 14));
  const eggSpotGeo = ownGeometry(new THREE.SphereGeometry(0.055, 8, 6));
  const shardMat = ownMaterial(new THREE.MeshStandardMaterial({
    color: '#ffeb6b', emissive: '#ffaa00', emissiveIntensity: 0.68, roughness: 0.22, metalness: 0.16,
  }));
  const pearlGeo = ownGeometry(new THREE.SphereGeometry(0.115, 10, 8));

  const [brontoGltf, mosiGltf, egillGltf, pteroGltf] = await Promise.all([
    loadGltf('assets/characters/brontosaurus.glb'),
    loadGltf('assets/characters/mosi.glb'),
    loadGltf('assets/characters/egill.glb'),
    loadGltf('assets/characters/pteranodon.glb'),
  ]);

  // Soaring Flugeðla gliding high above the mountain clouds!
  const pteroModel = cloneSkinned(pteroGltf.scene);
  pteroModel.scale.setScalar(0.54);
  pteroModel.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  const pteroMixer = new THREE.AnimationMixer(pteroModel);
  const pteroFly = pteroGltf.animations.find(a => a.name === 'fly') ?? pteroGltf.animations.find(a => a.name === 'glide');
  if (pteroFly) pteroMixer.clipAction(pteroFly).play();
  root.add(pteroModel);

  // ---- 9. Dynamic Per-Game Layout Builder (`setLayout`) ----
  // Rebuilds all 7 RNG Þórseðlur, 10 special props, 3 Star Shards, 5 3D Fossils, & stone medallions cleanly!
  const layoutRoot = new THREE.Group();
  layoutRoot.name = 'DalurDynamicLayout';
  root.add(layoutRoot);

  let layoutGeometries = [];
  let layoutMaterials = [];
  let layoutTextures = [];
  let brontoActors = [];
  const brontoById = new Map();
  const jumpPaths = new Map();
  const specialProps = new Map();
  const shardProps = new Map();
  const fossilProps = new Map();
  let interactiveTargets = [];
  const plainLabelCache = new Map(); // cached plain-stone CanvasTextures (reused across games!)

  function disposeDynamicLayout() {
    for (const prop of specialProps.values()) {
      prop.flower?.dispose?.();
    }
    for (const b of brontoActors) {
      b.eyelids?.dispose?.();
    }
    disposeSkinnedSkeletons(layoutRoot);
    layoutRoot.clear();
    for (const g of layoutGeometries) g.dispose();
    for (const m of layoutMaterials) m.dispose();
    for (const t of layoutTextures) t.dispose();
    layoutGeometries = [];
    layoutMaterials = [];
    layoutTextures = [];
    brontoActors = [];
    brontoById.clear();
    jumpPaths.clear();
    specialProps.clear();
    shardProps.clear();
    fossilProps.clear();
    interactiveTargets = [];
  }

  function setLayout(newLayout = DEFAULT_LAYOUT, { collectedShards = [], foundFossils = [] } = {}) {
    disposeDynamicLayout();
    const ownDynGeo = g => { layoutGeometries.push(g); return g; };
    const ownDynMat = m => { layoutMaterials.push(m); return m; };

    // A. Repaint stone medallions for all 100 stones (caching plain stones so rebuilds take <20ms!)
    for (let n = 1; n <= GOAL; n++) {
      const stone = stones.get(n);
      const jump = jumpAt(n, newLayout);
      const spec = specialAt(n, newLayout);
      const hasShard = isShardSquare(n, newLayout);
      const hasFossil = isFossilSquare(n, newLayout);

      if (!jump && !spec && !hasShard && !hasFossil && n !== GOAL) {
        if (!plainLabelCache.has(n)) {
          plainLabelCache.set(n, makeStoneLabelTexture(n, null, null));
        }
        stone.labelMat.map = plainLabelCache.get(n);
      } else {
        const tex = makeStoneLabelTexture(n, jump, spec, { hasShard, hasFossil });
        layoutTextures.push(tex);
        stone.labelMat.map = tex;
      }
      stone.labelMat.needsUpdate = true;
      stone.highlight = 0;
      stone.bounce = 0;
      stone.ringMat.opacity = 0;
    }

    // B. Spawn & Pose All Randomized Mountain Þórseðlur (7 dinos across Tiers 0..8)
    for (const dSpec of newLayout.dinos ?? []) {
      const dino = cloneSkinned(brontoGltf.scene);
      const tintColor = new THREE.Color(dSpec.tint || '#f4d378');
      const blendedTint = new THREE.Color('#ffffff').lerp(tintColor, 0.36);

      dino.traverse(o => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          if (o.material) {
            o.material = o.material.clone();
            ownDynMat(o.material);
            if (o.material.color) o.material.color.multiply(blendedTint);
          }
        }
      });
      const eyelids = createEyelids(dino);

      const anchorSq = dSpec.neck ? dSpec.neck.from : dSpec.tail.from;
      const anchorPos = stonePosition(anchorSq);
      dino.scale.setScalar(0.33);
      dino.rotation.y = dSpec.facing > 0 ? 0 : Math.PI;

      const bodyCenterX = dSpec.neck && dSpec.tail
        ? (stonePosition(dSpec.neck.from).x + stonePosition(dSpec.tail.from).x) * 0.5
        : dSpec.neck
          ? stonePosition(dSpec.neck.from).x - dSpec.facing * 1.65
          : stonePosition(dSpec.tail.from).x + dSpec.facing * 1.65;
      dino.position.set(bodyCenterX, anchorPos.y - 0.24, anchorPos.z - 1.36);
      layoutRoot.add(dino);
      dino.updateMatrixWorld(true);

      if (dSpec.neck) {
        const fromP = stonePosition(dSpec.neck.from);
        const toP = stonePosition(dSpec.neck.to);
        const neckBase = findBone(dino, 'Neck').getWorldPosition(new THREE.Vector3());
        const headGoal = toP.clone().add(new THREE.Vector3(-dSpec.facing * 0.30, 0.44, -0.34));
        // Arch gently forward in +z so the neck clears the upper grass/cliff lip cleanly without clipping!
        const midNeck = neckBase.clone().lerp(headGoal, 0.50).add(new THREE.Vector3(dSpec.facing * 0.32, 0.46, 0.62));
        poseBoneChainAlongCurve(dino, ['Neck', 'Neck2', 'Neck3', 'Neck4', 'Neck5', 'Head'], new THREE.CatmullRomCurve3([neckBase, midNeck, headGoal]), { keepLastLevel: true });

        const walkCurve = new THREE.CatmullRomCurve3([
          fromP.clone().add(new THREE.Vector3(0, 0.08, 0.04)),
          neckBase.clone().add(new THREE.Vector3(0, 0.22, 0.24)),
          midNeck.clone().add(new THREE.Vector3(0, 0.16, 0.16)),
          toP.clone().add(new THREE.Vector3(0, 0.08, 0.04)),
        ]);
        const pearls = [];
        for (let r = 1; r <= 7; r++) {
          const mat = ownDynMat(new THREE.MeshStandardMaterial({
            color: '#a8e352', emissive: '#589412', emissiveIntensity: 0.42, roughness: 0.35,
          }));
          const dot = new THREE.Mesh(pearlGeo, mat);
          dot.scale.set(1.15, 0.6, 1.0);
          dot.position.copy(walkCurve.getPoint(r / 8));
          layoutRoot.add(dot);
          pearls.push({ mesh: dot, mat, index: r });
        }
        jumpPaths.set(dSpec.neck.from, { kind: 'neck', dinoId: dSpec.id, ...dSpec.neck, curve: walkCurve, pearls, preview: false });
      }

      if (dSpec.tail) {
        const fromP = stonePosition(dSpec.tail.from);
        const toP = stonePosition(dSpec.tail.to);
        const tailBase = findBone(dino, 'Tail1').getWorldPosition(new THREE.Vector3());
        const tailGoal = toP.clone().add(new THREE.Vector3(dSpec.facing * 0.22, 0.18, -0.10));
        // Arch cleanly OVER the front grass ledge before curving smoothly down the cliff face!
        const lipArch = new THREE.Vector3(
          THREE.MathUtils.lerp(fromP.x, toP.x, 0.30),
          fromP.y + 0.26,
          fromP.z + 1.44,
        );
        const lowerCurvePt = fromP.clone().lerp(toP, 0.74).add(new THREE.Vector3(0, 0.04, 0.44));
        poseBoneChainAlongCurve(dino, ['Tail1', 'Tail2', 'Tail3', 'Tail4', 'Tail5', 'Tail6', 'Tail7', 'Tail8'], new THREE.CatmullRomCurve3([tailBase, lipArch, lowerCurvePt, tailGoal]));

        const slideCurve = new THREE.CatmullRomCurve3([
          fromP.clone().add(new THREE.Vector3(0, 0.08, 0.06)),
          lipArch.clone().add(new THREE.Vector3(0, 0.14, 0.12)),
          lowerCurvePt.clone().add(new THREE.Vector3(0, 0.14, 0.14)),
          toP.clone().add(new THREE.Vector3(0, 0.08, 0.06)),
        ]);
        const pearls = [];
        for (let r = 1; r <= 6; r++) {
          const mat = ownDynMat(new THREE.MeshStandardMaterial({
            color: '#ff9c4a', emissive: '#c44a0c', emissiveIntensity: 0.38, roughness: 0.35,
          }));
          const dot = new THREE.Mesh(pearlGeo, mat);
          dot.scale.set(1.15, 0.6, 1.0);
          dot.position.copy(slideCurve.getPoint(r / 7));
          layoutRoot.add(dot);
          pearls.push({ mesh: dot, mat, index: r });
        }
        jumpPaths.set(dSpec.tail.from, { kind: 'tail', dinoId: dSpec.id, ...dSpec.tail, curve: slideCurve, pearls, preview: false });
      } else {
        const tailBase = findBone(dino, 'Tail1').getWorldPosition(new THREE.Vector3());
        const midTail = tailBase.clone().add(new THREE.Vector3(-dSpec.facing * 0.65, 0.22, -0.55));
        const tailTip = tailBase.clone().add(new THREE.Vector3(-dSpec.facing * 1.15, 0.48, -0.85));
        poseBoneChainAlongCurve(dino, ['Tail1', 'Tail2', 'Tail3', 'Tail4', 'Tail5', 'Tail6', 'Tail7', 'Tail8'], new THREE.CatmullRomCurve3([tailBase, midTail, tailTip]));
      }

      const headBone = findBone(dino, 'Head');
      const actorEntry = {
        id: dSpec.id,
        name: dSpec.name,
        model: dino,
        eyelids,
        headBone,
        baseHeadY: headBone?.rotation.y ?? 0,
        baseHeadZ: headBone?.rotation.z ?? 0,
        phase: anchorSq * 0.7,
        cheerTimer: 0,
      };
      brontoActors.push(actorEntry);
      brontoById.set(dSpec.id, actorEntry);
      interactiveTargets.push({ object: dino, kind: 'sauropod', id: dSpec.id, label: `${dSpec.name}!` });
    }

    // C. Spawn Randomized Special Effect Props (10 props across Tiers 0..9)
    for (const spec of newLayout.specialTiles ?? []) {
      const pos = stonePosition(spec.from);
      if (spec.kind === 'globlom') {
        const flower = createGlowFlower(world, {
          name: `${spec.id}_${spec.from}`,
          position: [pos.x - 0.66, pos.y - 0.14, pos.z - 0.80],
        });
        flower.group.scale.setScalar(0.92);
        layoutRoot.add(flower.group);
        specialProps.set(spec.from, { kind: 'globlom', flower, group: flower.group, boostTimer: 0 });
        interactiveTargets.push({ object: flower.group, kind: 'globlom', id: spec.from, label: 'Glóblóm!' });
      } else if (spec.kind === 'froskur') {
        const frogMesh = new THREE.Mesh(ownDynGeo(frogTemplate.geometry.clone()), critterVtxMat);
        frogMesh.scale.setScalar(2.1);
        frogMesh.position.set(pos.x + 0.62, pos.y - 0.10, pos.z - 0.76);
        frogMesh.rotation.y = -Math.PI * 0.65;
        frogMesh.castShadow = true;
        frogMesh.receiveShadow = true;
        layoutRoot.add(frogMesh);
        specialProps.set(spec.from, { kind: 'froskur', mesh: frogMesh, baseY: pos.y - 0.10, leapTimer: 0, phase: spec.from });
        interactiveTargets.push({ object: frogMesh, kind: 'froskur', id: spec.from, label: 'Kvakk!' });
      } else if (spec.kind === 'gullegg') {
        const nestGroup = new THREE.Group();
        nestGroup.position.set(pos.x - 0.62, pos.y - 0.08, pos.z - 0.78);
        const ring = new THREE.Mesh(nestRingGeo, nestMat);
        ring.rotation.x = Math.PI / 2;
        ring.scale.set(1, 1, 0.7);
        nestGroup.add(ring);

        const eggPivot = new THREE.Group();
        eggPivot.position.y = 0.26;
        const eggMesh = new THREE.Mesh(eggSphereGeo, goldenEggMat);
        eggMesh.scale.set(0.86, 1.28, 0.86);
        eggMesh.castShadow = true;
        eggPivot.add(eggMesh);
        for (const [sx, sy, sz] of [[0.14, 0.08, 0.16], [-0.15, -0.04, 0.15], [0.02, 0.18, -0.16]]) {
          const spot = new THREE.Mesh(eggSpotGeo, eggSpotMat);
          spot.position.set(sx, sy, sz);
          eggPivot.add(spot);
        }
        nestGroup.add(eggPivot);
        layoutRoot.add(nestGroup);
        specialProps.set(spec.from, { kind: 'gullegg', group: nestGroup, eggPivot, boostTimer: 0, phase: spec.from });
        interactiveTargets.push({ object: nestGroup, kind: 'gullegg', id: spec.from, label: 'Gullna eggið!' });
      } else if (spec.kind === 'fidrildi') {
        const flockGroup = new THREE.Group();
        flockGroup.position.set(pos.x + 0.50, pos.y + 0.64, pos.z - 0.70);
        const butterflies = [];
        for (let b = 0; b < 3; b++) {
          const bf = createButterfly(b % 2 === 0 ? shieldButterflyMat : goldButterflyMat);
          const angle = (b / 3) * Math.PI * 2;
          bf.group.position.set(Math.cos(angle) * 0.36, (b % 2) * 0.16, Math.sin(angle) * 0.36);
          bf.group.rotation.y = angle + Math.PI / 2;
          flockGroup.add(bf.group);
          butterflies.push(bf);
        }
        layoutRoot.add(flockGroup);
        specialProps.set(spec.from, { kind: 'fidrildi', group: flockGroup, butterflies, baseY: pos.y + 0.64, boostTimer: 0, phase: spec.from });
        interactiveTargets.push({ object: flockGroup, kind: 'fidrildi', id: spec.from, label: 'Fiðrildi!' });
      }
    }

    // D. Spawn 3 Randomized Star Shards
    const shardSet = new Set(collectedShards);
    for (const sq of newLayout.starShards ?? []) {
      const pos = stonePosition(sq);
      const sGroup = new THREE.Group();
      sGroup.position.set(pos.x, pos.y + 0.96, pos.z - 0.15);
      const sMesh = new THREE.Mesh(starGeo, shardMat);
      sMesh.scale.setScalar(0.36);
      sMesh.castShadow = true;
      sGroup.add(sMesh);
      const collected = shardSet.has(sq);
      sGroup.visible = !collected;
      layoutRoot.add(sGroup);
      shardProps.set(sq, { square: sq, group: sGroup, mesh: sMesh, baseY: pos.y + 0.96, collected, popTimer: 0 });
    }

    // E. Spawn 5 Randomized 3D Fossil Sculptures
    const foundSet = new Set(foundFossils);
    for (const sq of newLayout.fossilSquares ?? []) {
      const kind = newLayout.fossils?.[sq];
      if (!kind) continue;
      const pos = stonePosition(sq);
      const { col } = tileCoords(sq);
      const sculpt = createFossilSculpture(kind, { ownGeometry: ownDynGeo, ownMaterial: ownDynMat });
      const sideX = col > 5 ? -0.68 : 0.68;
      sculpt.root.position.set(pos.x + sideX, pos.y - 0.10, pos.z - 0.82);
      sculpt.root.scale.setScalar(1.05);
      if (foundSet.has(kind)) sculpt.reveal();
      layoutRoot.add(sculpt.root);
      fossilProps.set(sq, sculpt);
      interactiveTargets.push({ object: sculpt.root, kind: 'fossil', id: sq, label: 'Steingervingur!' });
    }
  }

  function collectShard(square) {
    const sp = shardProps.get(square);
    if (sp && !sp.collected) {
      sp.collected = true;
      sp.popTimer = 1.0;
    }
  }

  function revealFossil(square) {
    fossilProps.get(square)?.reveal();
  }

  // ---- 10. Dynamic 1–4 Real 3D Dinosaur Player Pawns (with Real Fitted Saddle on Mosi!) ----
  function createShieldOrbiter() {
    const g = new THREE.Group();
    g.visible = false;
    g.position.y = 0.72;
    const butterflies = [];
    for (let i = 0; i < 2; i++) {
      const bf = createButterfly(i === 0 ? shieldButterflyMat : goldButterflyMat);
      const a = i * Math.PI;
      bf.group.position.set(Math.cos(a) * 0.56, 0, Math.sin(a) * 0.56);
      bf.group.rotation.y = a + Math.PI / 2;
      g.add(bf.group);
      butterflies.push(bf);
    }
    return { group: g, butterflies };
  }

  const pawnsRoot = new THREE.Group();
  pawnsRoot.name = 'DalurPlayerPawns';
  root.add(pawnsRoot);
  let pawns = [];

  const PAWN_LABELS = {
    egill: 'Egill og Mosi!',
    kambedla: 'Kambeðla!',
    sloedla: 'Slóeðla!',
    gramedla: 'Grameðla!',
    thorsedla: 'Þórseðla!',
    uggedla: 'Uggeðla!',
    flugedla: 'Flugeðla!',
  };

  let pawnTargets = [];
  let rosterToken = 0;

  async function buildPawn(avatarId) {
    const group = new THREE.Group();
    group.name = `Pawn_${avatarId}`;
    group.add(contactShadowRes.make());
    const shield = createShieldOrbiter();
    group.add(shield.group);

    if (avatarId === 'egill') {
      const mosiModel = cloneSkinned(mosiGltf.scene);
      const egillModel = cloneSkinned(egillGltf.scene);
      for (const m of [mosiModel, egillModel]) {
        m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      }
      mosiModel.scale.setScalar(0.26);
      egillModel.scale.setScalar(0.48);
      egillModel.position.set(0.16, 0.56, 0);

      const mosiMixer = new THREE.AnimationMixer(mosiModel);
      const egillMixer = new THREE.AnimationMixer(egillModel);
      const mosiIdle = mosiGltf.animations.find(a => a.name === 'idle');
      const mosiWalk = mosiGltf.animations.find(a => a.name === 'walk');
      const egillSit = egillGltf.animations.find(a => a.name === 'sit') ?? egillGltf.animations.find(a => a.name === 'idle');
      const idleAction = mosiIdle ? mosiMixer.clipAction(mosiIdle) : null;
      const walkAction = mosiWalk ? mosiMixer.clipAction(mosiWalk) : null;
      if (idleAction) idleAction.play();
      if (egillSit) egillMixer.clipAction(egillSit).play();

      group.add(mosiModel, egillModel);

      let saddle = null;
      try {
        saddle = createSaddle({ name: 'mosi', model: mosiModel, root: group, world });
        saddle.show();
      } catch { /* graceful fallback */ }

      const eyelids = [createEyelids(mosiModel), createEyelids(egillModel)];
      const lips = egillSpeech(egillModel);

      return {
        avatar: 'egill',
        group,
        model: mosiModel,
        egillModel,
        lips,
        saddle,
        shield,
        mixers: [mosiMixer, egillMixer],
        eyelids,
        headBone: findBone(mosiModel, 'Head'),
        egillHeadBone: findBone(egillModel, 'Head'),
        glow: null,
        cheerTimer: 0,
        setWalking(walking) {
          if (!idleAction || !walkAction) return;
          if (walking) {
            walkAction.timeScale = 1.45;
            walkAction.reset().fadeIn(0.16).play();
            idleAction.fadeOut(0.16);
          } else {
            idleAction.reset().fadeIn(0.22).play();
            walkAction.fadeOut(0.22);
          }
        },
        pulseSpecial() {},
        dispose() {
          mosiMixer.stopAllAction();
          egillMixer.stopAllAction();
          lips.dispose();
          for (const el of eyelids) el?.dispose?.();
          saddle?.dispose?.();
          disposeSkinnedSkeletons(group);
        },
      };
    }

    const cfg = PAWN_GLB_CONFIG[avatarId] ?? PAWN_GLB_CONFIG.kambedla;
    const gltf = await loadGltf(cfg.file);
    const model = cloneSkinned(gltf.scene);
    model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    model.scale.setScalar(cfg.scale);
    if (cfg.flyY) model.position.y = cfg.flyY;
    group.add(model);

    let glow = null;
    if (cfg.plateGlow) {
      try {
        glow = addPlateGlow({ name: avatarId, model }, { colour: '#c594e8', dull: 0.35 });
        glow.setAll(0.75, { duration: 0 });
      } catch { /* ignore */ }
    }

    const mixer = new THREE.AnimationMixer(model);
    const idleClip = gltf.animations.find(a => a.name === 'idle') ?? gltf.animations.find(a => a.name === 'glide') ?? gltf.animations[0];
    const walkClip = gltf.animations.find(a => a.name === 'walk') ?? gltf.animations.find(a => a.name === 'fly') ?? idleClip;
    const idleAction = idleClip ? mixer.clipAction(idleClip) : null;
    const walkAction = walkClip && walkClip !== idleClip ? mixer.clipAction(walkClip) : null;
    if (idleAction) idleAction.play();

    const eyelids = [createEyelids(model)];
    let pulseTimer = null;
    let pawnDisposed = false;

    return {
      avatar: avatarId,
      group,
      model,
      shield,
      mixers: [mixer],
      eyelids,
      headBone: findBone(model, 'Head'),
      egillHeadBone: null,
      glow,
      cheerTimer: 0,
      setWalking(walking) {
        if (!idleAction || !walkAction) return;
        if (walking) {
          walkAction.timeScale = 1.45;
          walkAction.reset().fadeIn(0.16).play();
          idleAction.fadeOut(0.16);
        } else {
          idleAction.reset().fadeIn(0.22).play();
          walkAction.fadeOut(0.22);
        }
      },
      pulseSpecial(hex = '#e0a6ff') {
        if (!glow || pawnDisposed) return;
        clearTimeout(pulseTimer);
        glow.colour.set(hex);
        glow.setAll(1.0, { duration: 0.25 });
        pulseTimer = setTimeout(() => {
          if (pawnDisposed || !glow) return;
          glow.colour.set('#c594e8');
          glow.setAll(0.72, { duration: 0.6 });
        }, 900);
      },
      dispose() {
        pawnDisposed = true;
        clearTimeout(pulseTimer);
        mixer.stopAllAction();
        for (const el of eyelids) el?.dispose?.();
        glow?.dispose?.();
        disposeSkinnedSkeletons(group);
      },
    };
  }

  let pawnSquares = [];
  async function setRoster(newRoster) {
    const myToken = ++rosterToken;
    const built = await Promise.all(newRoster.map(id => buildPawn(id)));
    if (myToken !== rosterToken) {
      for (const p of built) p.dispose?.();
      return;
    }
    for (const p of pawns) p.dispose?.();
    pawnsRoot.clear();
    pawns = built;
    pawnTargets = [];
    for (let i = 0; i < pawns.length; i++) {
      const p = pawns[i];
      pawnsRoot.add(p.group);
      pawnTargets.push({ object: p.group, kind: 'pawn', id: i, label: PAWN_LABELS[p.avatar] ?? 'Halló!' });
    }
    pawnSquares = pawns.map(() => 1);
    syncPawns(pawnSquares, pawns.map(() => false));
  }

  function syncPawns(squares, shields = [], excludeIndex = -1) {
    pawnSquares = [...squares];
    const bySq = new Map();
    squares.forEach((sq, idx) => {
      if (!bySq.has(sq)) bySq.set(sq, []);
      bySq.get(sq).push(idx);
    });
    for (let idx = 0; idx < pawns.length; idx++) {
      const p = pawns[idx];
      if (!p) continue;
      if (shields[idx] !== undefined) p.shield.group.visible = Boolean(shields[idx]);
      if (idx === excludeIndex) continue;
      const sq = squares[idx] ?? 1;
      const pos = stonePosition(sq);
      const { dir } = tileCoords(sq);
      const groupList = bySq.get(sq) ?? [idx];
      const slot = groupList.indexOf(idx);
      const [ox, oz] = slotOffset(slot, groupList.length);
      p.group.position.set(pos.x + ox, pos.y, pos.z + oz);
      p.group.scale.setScalar(1);
      p.group.rotation.set(0, dir > 0 ? -0.14 : Math.PI + 0.14, 0);
    }
  }

  // ---- 11. Lush Prehistoric Forest Framing All 10 Tiers (All Firmly Rooted on Ground or Terrace Shoulders!) ----
  const flankPlants = [
    ['araucaria', 0, -17.4, -0.3, 2.2, 0.90, 0.3],
    ['araucaria', 1, 17.4, -0.3, 2.2, 0.86, -0.4],
    ['broadleaf', 0, -22.5, -0.3, -1.8, 0.85, 0.1],
    ['broadleaf', 1, 22.5, -0.3, -1.8, 0.85, -0.2],
    ['araucaria', 2, -23.5, -0.3, -7.8, 0.95, 0.2],
    ['araucaria', 0, 23.5, -0.3, -7.8, 0.95, -0.2],
    ['araucaria', 1, -27.8, -0.3, -12.0, 1.05, 0.6],
    ['araucaria', 2, 27.8, -0.3, -12.0, 1.05, -0.6],
    // Terrace-edge prehistoric ferns planted snug on the grassy terrace shoulders (|x| <= 14.3)
    ['treeFern', 0, -14.2, 2.45, -3.2, 0.86, 0.5],
    ['treeFern', 1, 14.2, 4.90, -6.4, 0.86, -0.5],
    ['treeFern', 2, -14.2, 12.25, -15.8, 0.84, 0.4],
    ['treeFern', 0, -14.2, 17.15, -22.1, 0.80, 0.2],
    ['treeFern', 1, 14.2, 19.60, -25.3, 0.78, -0.2],
    ['treeFern', 2, -14.1, 22.05, -28.4, 0.78, 0.3],
    ['treeFern', 0, 14.1, 22.05, -28.4, 0.78, -0.3],
  ];
  for (const [kind, v, x, y, z, s, ry] of flankPlants) {
    spawnPlant(kind, v, x, y, z, s, ry);
  }

  // Initialize default layout + roster
  setLayout(layout);
  await setRoster(roster);

  // ---- 12. Controls, Route Preview & Interactive Raycasting ----
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let talkState = { speaker: null, open: 0, nod: 0, tilt: 0 };
  let activeDinoId = null;

  function showRoutePreview(startSquare, active) {
    const jp = jumpPaths.get(startSquare);
    if (jp) jp.preview = Boolean(active);
  }

  function clearRoutePreviews() {
    for (const jp of jumpPaths.values()) jp.preview = false;
  }

  function triggerDinoReaction(dinoId) {
    const entry = brontoById.get(dinoId);
    if (entry) {
      entry.cheerTimer = 1.9;
      entry.eyelids?.blink?.blink?.();
    }
  }

  function triggerAllDinosCheer() {
    for (const b of brontoActors) b.cheerTimer = 3.2;
    for (const p of pawns) p.cheerTimer = 3.2;
  }

  function triggerSpecialProp(square) {
    const prop = specialProps.get(square);
    if (!prop) return;
    if (prop.kind === 'froskur') prop.leapTimer = 1.0;
    else if (prop.kind === 'gullegg' || prop.kind === 'fidrildi' || prop.kind === 'globlom') prop.boostTimer = 1.35;
  }

  function pokeAt(clientX, clientY, rect, camera) {
    if (!rect.width || !rect.height) return null;
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    let best = null;
    for (const item of [...pawnTargets, ...interactiveTargets]) {
      const hits = raycaster.intersectObject(item.object, true);
      if (hits.length && (!best || hits[0].distance < best.distance)) {
        best = { item, hit: hits[0], distance: hits[0].distance };
      }
    }
    if (!best) return null;
    const { item, hit } = best;
    if (item.kind === 'sauropod') triggerDinoReaction(item.id);
    else if (item.kind === 'pawn') {
      const p = pawns[item.id];
      if (p) {
        p.cheerTimer = 1.5;
        p.pulseSpecial?.('#ffe066');
      }
    } else if (item.kind === 'fossil') fossilProps.get(item.id)?.poke();
    else triggerSpecialProp(item.id);
    return { ...item, point: hit.point.clone() };
  }

  return {
    root,
    stones,
    stairCurves,
    jumpPaths,
    specialProps,
    shardProps,
    fossilProps,
    get pawns() { return pawns; },
    setRoster,
    setLayout,
    syncPawns,
    revealFossil,
    collectShard,
    showRoutePreview,
    clearRoutePreviews,
    triggerDinoReaction,
    triggerAllDinosCheer,
    triggerSpecialProp,
    stonePosition,
    slotOffset,
    pokeAt,
    setTalkPose(pose, dinoId = null) {
      talkState = pose ?? { speaker: null, open: 0, nod: 0, tilt: 0 };
      activeDinoId = dinoId ?? null;
    },
    update(dt, time, calm = false) {
      const stepDt = Math.min(0.05, Math.max(0, dt));
      if (!calm) {
        waterfallUniforms.uTime.value = time;
        summitBeam.mat.uniforms.uTime.value = time;
        for (const m of waterfallMist) {
          const cycle = (time * 1.15 + m.phase) % 1;
          m.mesh.position.y = 0.05 + cycle * 1.25;
          m.mesh.position.x = m.baseX + Math.sin(time * 2.0 + m.phase) * 0.24;
          m.mesh.scale.setScalar(0.62 + Math.sin(cycle * Math.PI) * 0.78);
        }
        for (const fr of foamRings) {
          const cycle = (time * 0.55 + fr.phase) % 1;
          fr.mesh.scale.setScalar(0.75 + cycle * 2.2);
          fr.mesh.material.opacity = (1 - cycle) * 0.55;
        }
        for (const cl of alpineClouds) {
          cl.group.position.x = cl.x + Math.sin(time * cl.speed + cl.phase) * cl.amp;
          cl.group.position.y = cl.y + Math.cos(time * cl.speed * 0.8 + cl.phase) * 0.35;
        }
      }

      // Soaring Flugeðla high above the alpine peaks
      pteroMixer.update(stepDt);
      const pAngle = calm ? 0.4 : time * 0.28;
      const px = Math.sin(pAngle) * 18.5;
      const pz = summitZ - 5.5 + Math.cos(pAngle * 2) * 3.8;
      const py = summitY + 6.5 + Math.sin(pAngle * 2) * 1.2;
      const vx = Math.cos(pAngle) * 18.5 * 0.28;
      const vz = -Math.sin(pAngle * 2) * 3.8 * 0.56;
      pteroModel.position.set(px, py, pz);
      pteroModel.rotation.set(0, Math.atan2(vx, vz), -Math.sin(pAngle) * 0.20);

      // Summit Golden Star
      starGroup.rotation.y = calm ? 0.3 : time * 1.1;
      starGroup.position.y = starPos.y + 1.62 + (calm ? 0 : Math.sin(time * 2.2) * 0.14);

      for (const p of pawns) {
        for (const mx of p.mixers) mx.update(stepDt);
        p.glow?.update(stepDt);
        for (const el of p.eyelids) el?.update(stepDt);
        if (p.saddle) p.saddle.update();

        if (p.cheerTimer > 0) {
          p.cheerTimer = Math.max(0, p.cheerTimer - stepDt);
          if (p.egillModel) p.egillModel.position.y = 0.56 + Math.abs(Math.sin(p.cheerTimer * 10)) * 0.12;
        } else if (p.egillModel) {
          p.egillModel.position.y = 0.56;
        }

        if (p.shield.group.visible && !calm) {
          p.shield.group.rotation.y += stepDt * 3.1;
          const flap = Math.sin(time * 17) * 0.65;
          for (const bf of p.shield.butterflies) {
            bf.leftWing.rotation.z = flap;
            bf.rightWing.rotation.z = -flap;
          }
        }

        p.lips?.update(talkState.speaker === 'egill' ? talkState.open : 0);
        if (talkState.speaker && talkState.open > 0.01) {
          if (p.avatar === 'egill' && talkState.speaker === 'mosi' && p.headBone) {
            p.headBone.rotation.z += talkState.nod * 2.0;
            p.headBone.rotation.x += talkState.tilt * 1.5;
          } else if (p.avatar === 'egill' && talkState.speaker === 'egill' && p.egillHeadBone) {
            p.egillHeadBone.rotation.x += talkState.nod * 2.2;
            p.egillHeadBone.rotation.z += talkState.tilt * 1.6;
          } else if (p.avatar === talkState.speaker && p.headBone) {
            p.headBone.rotation.z += talkState.nod * 2.0;
            p.headBone.rotation.x += talkState.tilt * 1.5;
          }
        }
      }

      for (const sp of shardProps.values()) {
        if (!sp.collected) {
          sp.group.rotation.y = calm ? 0.4 : time * 1.6 + sp.square;
          sp.group.position.y = sp.baseY + (calm ? 0 : Math.sin(time * 2.6 + sp.square) * 0.11);
        } else if (sp.popTimer > 0) {
          sp.popTimer = Math.max(0, sp.popTimer - stepDt * 1.6);
          sp.group.rotation.y += stepDt * 8.5;
          sp.group.position.y += stepDt * 1.3;
          sp.mesh.scale.setScalar(0.36 * sp.popTimer);
          if (sp.popTimer <= 0.01) sp.group.visible = false;
        }
      }

      for (const f of fossilProps.values()) f.update(time, stepDt, calm);

      for (const jp of jumpPaths.values()) {
        for (const pearl of jp.pearls) {
          const wave = jp.preview
            ? 0.5 + 0.5 * Math.sin(time * 8.0 - pearl.index * 0.85)
            : 0.25 + 0.15 * Math.sin(time * 2.2 - pearl.index * 0.5);
          pearl.mat.emissiveIntensity = jp.preview ? 0.55 + wave * 1.35 : 0.30 + wave * 0.25;
          const sc = jp.preview ? 1.1 + wave * 0.48 : 1.0;
          pearl.mesh.scale.set(1.15 * sc, 0.6 * sc, 1.0 * sc);
        }
      }

      for (const b of brontoActors) {
        b.eyelids?.update(stepDt);
        if (b.cheerTimer > 0) b.cheerTimer = Math.max(0, b.cheerTimer - stepDt);
        if (b.headBone) {
          const cheerNod = b.cheerTimer > 0 ? Math.sin(b.cheerTimer * Math.PI * 4.5) * 0.22 : 0;
          const talkNod = talkState.speaker === 'thorsedla' && (!activeDinoId || activeDinoId === b.id)
            ? talkState.nod * 2.4
            : 0;
          b.headBone.rotation.y = b.baseHeadY + (calm ? 0 : Math.sin(time * 1.0 + b.phase) * 0.06);
          b.headBone.rotation.z = b.baseHeadZ + cheerNod + talkNod;
        }
      }

      for (const prop of specialProps.values()) {
        if (prop.kind === 'froskur') {
          if (prop.leapTimer > 0) {
            prop.leapTimer = Math.max(0, prop.leapTimer - stepDt * 1.25);
            const arc = Math.sin(prop.leapTimer * Math.PI);
            prop.mesh.position.y = prop.baseY + arc * 1.35;
            if (prop.mesh.morphTargetInfluences?.length) prop.mesh.morphTargetInfluences[0] = arc;
          } else if (!calm) {
            const idleHop = Math.max(0, Math.sin(time * 2.0 + prop.phase) - 0.78) * 4.5;
            prop.mesh.position.y = prop.baseY + Math.sin(idleHop * Math.PI) * 0.24;
            if (prop.mesh.morphTargetInfluences?.length) prop.mesh.morphTargetInfluences[0] = idleHop * 0.55;
          }
        } else if (prop.kind === 'gullegg') {
          if (prop.boostTimer > 0) prop.boostTimer = Math.max(0, prop.boostTimer - stepDt);
          const wobble = prop.boostTimer > 0
            ? Math.sin(time * 15) * 0.34
            : calm ? 0 : Math.sin(time * 2.4 + prop.phase) * 0.08;
          prop.eggPivot.rotation.z = wobble;
          prop.eggPivot.position.y = 0.26 + (prop.boostTimer > 0 ? Math.abs(Math.sin(time * 9)) * 0.24 : 0);
        } else if (prop.kind === 'fidrildi') {
          if (prop.boostTimer > 0) prop.boostTimer = Math.max(0, prop.boostTimer - stepDt);
          if (!calm) {
            prop.group.rotation.y += stepDt * (prop.boostTimer > 0 ? 5.2 : 1.7);
            prop.group.position.y = prop.baseY + Math.sin(time * 2.4 + prop.phase) * 0.1;
            const flap = Math.sin(time * 15 + prop.phase) * 0.65;
            for (const bf of prop.butterflies) {
              bf.leftWing.rotation.z = flap;
              bf.rightWing.rotation.z = -flap;
            }
          }
        } else if (prop.kind === 'globlom' && prop.boostTimer > 0) {
          prop.boostTimer = Math.max(0, prop.boostTimer - stepDt);
          const s = 0.92 + Math.sin(prop.boostTimer * Math.PI * 3) * 0.16;
          prop.group.scale.setScalar(s);
          if (prop.boostTimer <= 0.01) prop.group.scale.setScalar(0.92);
        }
      }

      for (const stone of stones.values()) {
        if (stone.bounce > 0.001) {
          stone.bounce = Math.max(0, stone.bounce - stepDt * 3.8);
          stone.group.position.y = stone.restY - Math.sin(stone.bounce * Math.PI) * 0.16;
        } else {
          stone.group.position.y = stone.restY;
        }
        if (stone.highlight > 0.001) {
          stone.highlight = Math.max(0, stone.highlight - stepDt * 1.45);
          stone.ringMat.opacity = Math.min(0.95, stone.highlight * 1.15);
          stone.previewRing.scale.setScalar(1 + Math.sin(stone.highlight * Math.PI) * 0.13);
        } else {
          stone.ringMat.opacity = 0;
        }
      }
    },
    dispose() {
      rosterToken++;
      disposeDynamicLayout();
      for (const tex of plainLabelCache.values()) tex.dispose();
      plainLabelCache.clear();
      for (const p of pawns) p.dispose?.();
      pawns = [];
      pawnTargets = [];
      disposeSkinnedSkeletons(pteroModel);
      contactShadowRes.tex.dispose();
      for (const g of ownedGeometries) g.dispose();
      for (const m of ownedMaterials) m.dispose();
      root.removeFromParent();
    },
  };
}

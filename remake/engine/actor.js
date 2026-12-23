import * as THREE from 'three';
import { GLTFLoader } from '../../dist/vendor/GLTFLoader.js';
import { clone as cloneSkinned } from '../../dist/vendor/SkeletonUtils.js';
import { Handle } from './handle.js';
import { createFooting, stopCost, QUADRUPED, BIPED } from './footing.js';
import { createEyelids } from './eyelids.js';
import { createTalk } from './talk.js';
import { egillSpeech } from './pose/egill-speech.js';
import { prepareCharacter, releaseCharacter } from './character-lod.js';
import { emitFootstepDust } from './footstep-dust.js';

// A character in a scene: a rigged GLB with its clips, standing on the ground. Clips cross-fade;
// walking follows a smooth path at a speed matched to the walk cycle, and footing (footing.js) keeps
// a planted foot where it is, so walks, curves, stops and turns on the spot do not drag the feet, on
// four legs or two; the head can turn toward a point on top of whatever clip plays, the eyelids
// (eyelids.js) blink on their own and close as a scene asks, and while the character speaks a line its
// jaw and head move with the voice (talk.js). Everything advances in update(dt) on the game clock, so
// scenes pause and seek exactly.
//
// Headings are degrees: 0 faces +X and 90 faces +Z (models are authored facing +X).

const loader = new GLTFLoader();
const cache = new Map();
const FORWARD = new THREE.Vector3(1, 0, 0);
const FEET = ['FrontFoot.L', 'FrontFoot.R', 'BackFoot.L', 'BackFoot.R'];
// Bipeds baked by remake/tools/bake/bake-biped.js (thigh, shin and foot on each side).
const BIPED_FEET = ['LeftFoot', 'RightFoot'];
const rad = THREE.MathUtils.degToRad;
const deg = THREE.MathUtils.radToDeg;
const clamp = THREE.MathUtils.clamp;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

function loadTemplate(url) {
  if (!cache.has(url)) {
    const promise = loader.loadAsync(url);
    cache.set(url, promise);
    promise.catch(() => { if (cache.get(url) === promise) cache.delete(url); });
  }
  return cache.get(url);
}

// Soft storybook character lighting: baked per-vertex cavity AO, warm half-Lambert terminator roll-off,
// cool indirect shadow tint, meadow ground-bounce fill, fast backlit silhouette rim, and glossy wet-cornea
// eye catchlights driven by face.eyes metadata — added only when a renderer is present so unit tests
// against raw glTF templates see untouched materials.
const STORYBOOK_VERT_HEAD = `
attribute float _skinao;
uniform float uHasSkinAo;
varying vec3 vBindPos;
varying vec3 vBindNormal;
varying float vSkinAo;
`;
const STORYBOOK_VERT_BODY = `
vBindPos = position;
vBindNormal = normal;
vSkinAo = uHasSkinAo > 0.5 ? _skinao : 1.0;
`;
const STORYBOOK_FRAG_HEAD = `
#ifdef STORYBOOK_IRIS
uniform sampler2D uEyePaint;
#endif
uniform float uEyeCount;
uniform vec3 uEyeCentre[ 2 ];
uniform vec3 uEyeRight[ 2 ];
uniform vec3 uEyeDown[ 2 ];
uniform vec3 uEyeNormal[ 2 ];
uniform vec3 uEyeSize[ 2 ];
varying vec3 vBindPos;
varying vec3 vBindNormal;
varying float vSkinAo;
`;
const STORYBOOK_EYE_ROUGHNESS = `
	float skinEyeMask = 0.0;
	float skinEyeCatch = 0.0;
	if ( uEyeCount > 0.5 ) {
		vec3 eyeN = normalize( vBindNormal );
		for ( int ei = 0; ei < 2; ei ++ ) {
			if ( float( ei ) >= uEyeCount ) break;
			vec3 ed = vBindPos - uEyeCentre[ ei ];
			float eFacing = dot( eyeN, uEyeNormal[ ei ] );
			if ( eFacing > 0.15 ) {
				float eu = dot( ed, uEyeRight[ ei ] ) / max( uEyeSize[ ei ].x, 1e-4 );
				float evRaw = dot( ed, uEyeDown[ ei ] );
				float ev = evRaw / max( evRaw < 0.0 ? uEyeSize[ ei ].y : uEyeSize[ ei ].z, 1e-4 );
				float eDepth = abs( dot( ed, uEyeNormal[ ei ] ) ) / max( uEyeSize[ ei ].x, 1e-4 );
				float er2 = eu * eu + ev * ev;
				float em = ( 1.0 - smoothstep( 0.68, 0.96, er2 ) ) * ( 1.0 - smoothstep( 0.55, 0.95, eDepth ) ) * smoothstep( 0.15, 0.45, eFacing );
				skinEyeMask = max( skinEyeMask, em );
				#ifdef STORYBOOK_IRIS
				// Paint in the same rest frame as the moving lid. Its UVs remain
				// stable through skinned animation and changes of detail level.
				if ( er2 < 1.36 && eDepth < 0.94 ) {
					vec2 eyeUV = vec2( eu, -ev ) / 2.32 + .5;
					vec4 iris = texture2D( uEyePaint, eyeUV );
					float rim = smoothstep( .12,.36,eFacing )*( 1.0-smoothstep( .59,.94,eDepth ) );
					diffuseColor.rgb = mix( diffuseColor.rgb, iris.rgb, iris.a*rim );
				}
				#endif
				vec2 glintOff = vec2( eu + 0.24, ev + 0.26 );
				float eg = ( 1.0 - smoothstep( 0.012, 0.048, dot( glintOff, glintOff ) ) ) * em;
				skinEyeCatch = max( skinEyeCatch, eg );
			}
		}
		roughnessFactor = mix( roughnessFactor, 0.06, skinEyeMask );
	}
`;
const STORYBOOK_SKIN_GLSL = `
	{
		float skinAo = mix( 0.62, 1.0, vSkinAo );
		reflectedLight.indirectDiffuse *= skinAo;
		#if NUM_DIR_LIGHTS > 0
		float skinNdotL = dot( geometryNormal, directionalLights[ 0 ].direction );
		float skinLit = clamp( skinNdotL * 0.5 + 0.5, 0.0, 1.0 );
		float skinWrap = clamp( ( skinNdotL + 0.35 ) / 1.35, 0.0, 1.0 ) - clamp( skinNdotL, 0.0, 1.0 );
		float skinFres = 1.0 - clamp( dot( geometryNormal, geometryViewDir ), 0.0, 1.0 );
		float skinRim = ( skinFres * skinFres * skinFres ) * skinLit * mix( 0.5, 1.0, vSkinAo );
		reflectedLight.indirectDiffuse *= mix( vec3( 0.93, 0.96, 1.05 ), vec3( 1.0 ), skinLit );
		float skinBounce = clamp( - geometryNormal.y, 0.0, 1.0 ) * ( 0.38 + 0.62 * skinLit );
		reflectedLight.indirectDiffuse += material.diffuseColor * vec3( 0.10, 0.11, 0.05 ) * skinBounce * skinAo;
		reflectedLight.directDiffuse += directionalLights[ 0 ].color * (
			material.diffuseColor * vec3( 1.14, 0.90, 0.74 ) * ( skinWrap * 0.14 * mix( 0.78, 1.0, vSkinAo ) ) +
			mix( vec3( 1.0, 0.94, 0.82 ), material.diffuseColor, 0.35 ) * ( skinRim * SKIN_RIM )
		);
		if ( skinEyeMask > 0.001 ) {
			vec3 eyeHalf = normalize( directionalLights[ 0 ].direction + geometryViewDir );
			float eh = max( dot( geometryNormal, eyeHalf ), 0.0 );
			float eh2 = eh * eh;
			float eh4 = eh2 * eh2;
			float eh8 = eh4 * eh4;
			float eh16 = eh8 * eh8;
			float eh32 = eh16 * eh16;
			reflectedLight.directSpecular += directionalLights[ 0 ].color * ( eh32 * 0.55 * skinEyeMask ) + vec3( 0.52, 0.50, 0.46 ) * skinEyeCatch;
		}
		#endif
	}
`;

const skinAoBuilt = new WeakSet();
function ensureSkinAo(geometry) {
  if (!geometry || skinAoBuilt.has(geometry)) return Boolean(geometry?.attributes?._skinao);
  skinAoBuilt.add(geometry);
  if (geometry.attributes._skinao) return true;
  const pos = geometry.attributes.position;
  const nrm = geometry.attributes.normal;
  const idx = geometry.index;
  if (!pos || !nrm || !idx || pos.count < 3) return false;

  // Weld coincident positions across UV seams so concavity is smooth across texture borders.
  const n = pos.count;
  const keyToWeld = new Map();
  const vToWeld = new Int32Array(n);
  const wPos = [];
  const wNrm = [];
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const key = `${Math.round(x * 1000)},${Math.round(y * 1000)},${Math.round(z * 1000)}`;
    let w = keyToWeld.get(key);
    if (w === undefined) {
      w = wPos.length / 3;
      keyToWeld.set(key, w);
      wPos.push(x, y, z);
      wNrm.push(0, 0, 0);
    }
    vToWeld[i] = w;
    wNrm[w * 3] += nrm.getX(i);
    wNrm[w * 3 + 1] += nrm.getY(i);
    wNrm[w * 3 + 2] += nrm.getZ(i);
  }
  const wn = wPos.length / 3;
  const sumX = new Float32Array(wn), sumY = new Float32Array(wn), sumZ = new Float32Array(wn);
  const edgeLen = new Float32Array(wn);
  const deg = new Uint32Array(wn);
  const arr = idx.array;
  const addEdge = (a, b) => {
    if (a === b) return;
    const ax = wPos[a * 3], ay = wPos[a * 3 + 1], az = wPos[a * 3 + 2];
    const bx = wPos[b * 3], by = wPos[b * 3 + 1], bz = wPos[b * 3 + 2];
    const d = Math.hypot(bx - ax, by - ay, bz - az);
    sumX[a] += bx; sumY[a] += by; sumZ[a] += bz; edgeLen[a] += d; deg[a]++;
    sumX[b] += ax; sumY[b] += ay; sumZ[b] += az; edgeLen[b] += d; deg[b]++;
  };
  for (let t = 0; t < arr.length; t += 3) {
    const a = vToWeld[arr[t]], b = vToWeld[arr[t + 1]], c = vToWeld[arr[t + 2]];
    addEdge(a, b); addEdge(b, c); addEdge(c, a);
  }
  let ao = new Float32Array(wn);
  for (let w = 0; w < wn; w++) {
    const k = deg[w];
    const nl = Math.hypot(wNrm[w * 3], wNrm[w * 3 + 1], wNrm[w * 3 + 2]) || 1;
    const nx = wNrm[w * 3] / nl, ny = wNrm[w * 3 + 1] / nl, nz = wNrm[w * 3 + 2] / nl;
    let crease = 0;
    if (k > 0) {
      const avgE = edgeLen[w] / k;
      if (avgE > 1e-5) {
        const lx = sumX[w] / k - wPos[w * 3];
        const ly = sumY[w] / k - wPos[w * 3 + 1];
        const lz = sumZ[w] / k - wPos[w * 3 + 2];
        const concavity = (lx * nx + ly * ny + lz * nz) / avgE;
        crease = clamp(concavity / 0.45, 0, 1);
      }
    }
    const downShade = 0.90 + 0.10 * clamp(ny * 0.5 + 0.5, 0, 1);
    ao[w] = clamp((1 - crease * 0.54) * downShade, 0.52, 1);
  }
  // Two smoothing passes across triangle edges keep crease AO soft and painterly with zero triangle faceting.
  const nextAo = new Float32Array(wn);
  const aoSum = new Float32Array(wn);
  for (let pass = 0; pass < 2; pass++) {
    aoSum.fill(0);
    for (let t = 0; t < arr.length; t += 3) {
      const a = vToWeld[arr[t]], b = vToWeld[arr[t + 1]], c = vToWeld[arr[t + 2]];
      if (a !== b) { aoSum[a] += ao[b]; aoSum[b] += ao[a]; }
      if (b !== c) { aoSum[b] += ao[c]; aoSum[c] += ao[b]; }
      if (c !== a) { aoSum[c] += ao[a]; aoSum[a] += ao[c]; }
    }
    for (let w = 0; w < wn; w++) {
      nextAo[w] = deg[w] > 0 ? ao[w] * 0.45 + (aoSum[w] / deg[w]) * 0.55 : ao[w];
    }
    ao.set(nextAo);
  }
  const bytes = new Uint8Array(n);
  for (let i = 0; i < n; i++) bytes[i] = Math.round(ao[vToWeld[i]] * 255);
  geometry.setAttribute('_skinao', new THREE.Uint8BufferAttribute(bytes, 1, true));
  return true;
}

const ZERO3 = () => new THREE.Vector3();
// The wet gloss and its glint cover the eye's outline, or only the eyeball where the model says where it shows between
// the lids (`ball`: its middle, right and down from the eye's centre, and its size, in metres).
function eyeUniformsOf(eyes, hasAo) {
  const list = Array.isArray(eyes) ? eyes.slice(0, 2) : [];
  const pad = (fn, def) => [0, 1].map(i => (list[i] ? fn(list[i]) : def()));
  const vec = a => new THREE.Vector3().fromArray(a);
  const middle = e => (e.ball ? vec(e.centre).addScaledVector(vec(e.right), e.ball.u).addScaledVector(vec(e.down), e.ball.v) : vec(e.centre));
  const size = e => new THREE.Vector3(e.halfWidth, e.top, e.bottom);
  return {
    uHasSkinAo: { value: hasAo ? 1 : 0 },
    uEyeCount: { value: list.length },
    uEyeCentre: { value: pad(middle, ZERO3) },
    uEyeRight: { value: pad(e => new THREE.Vector3().fromArray(e.right), () => new THREE.Vector3(1, 0, 0)) },
    uEyeDown: { value: pad(e => new THREE.Vector3().fromArray(e.down), () => new THREE.Vector3(0, -1, 0)) },
    uEyeNormal: { value: pad(e => new THREE.Vector3().fromArray(e.normal), () => new THREE.Vector3(0, 0, 1)) },
    uEyeSize: { value: pad(e => size(e.ball ?? e), () => new THREE.Vector3(1, 1, 1)) },
  };
}

// A look may ask for clearer characters (engine/looks.js `skin`): `chroma`, how far their colours go from their own grey, and `rim`, the
// strength of the light round their outline. Both are written into the shader as constants, so they cost a frame next to nothing, and into
// its text rather than the material's defines, which a copy of the material loses (three's MeshStandardMaterial.copy), so that a chapter's
// own copy of a skin (an expression, a glow) keeps them with the rest of this shader.
const SKIN = { chroma: 1, rim: 0.08 };
const skinHead = ({ chroma, rim }) => `
#define SKIN_RIM ${rim.toFixed(4)}
${chroma === 1 ? '' : `#define SKIN_CHROMA ${chroma.toFixed(4)}
`}`;
const SKIN_COLOUR_GLSL = `
	#ifdef SKIN_CHROMA
	diffuseColor.rgb = max( vec3( 0.0 ), mix( vec3( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ), diffuseColor.rgb, SKIN_CHROMA ) );
	#endif
`;
const storybookMaterials = new Map(), paintedSkins = new Map(); // by the skin's values: a WeakMap of the materials made with them
function storybookSkinOf(source, eyes, hasAo, aniso, iris, skin) {
  if (!source?.isMeshStandardMaterial) return source;
  const values = { ...SKIN, ...skin }, own = skin ? `-${values.chroma}-${values.rim}` : '';
  const caches = iris ? paintedSkins : storybookMaterials;
  if (!caches.has(own)) caches.set(own, new WeakMap());
  const cache = caches.get(own);
  let copy = cache.get(source);
  if (copy) return copy;
  copy = source.clone();
  if (aniso > 1) {
    for (const slot of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) {
      if (copy[slot] && copy[slot].anisotropy < aniso) copy[slot].anisotropy = aniso;
    }
  }
  const uniforms = eyeUniformsOf(eyes, hasAo);
  if (iris) {
    uniforms.uEyePaint = { value: iris };
    copy.defines = { ...copy.defines, STORYBOOK_IRIS: 1 };
  }
  copy.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    if (shader.vertexShader.includes('#include <common>') && shader.vertexShader.includes('#include <begin_vertex>')) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', chunk => `${chunk}${STORYBOOK_VERT_HEAD}`)
        .replace('#include <begin_vertex>', chunk => `${chunk}${STORYBOOK_VERT_BODY}`);
    }
    if (shader.fragmentShader.includes('#include <common>') && shader.fragmentShader.includes('#include <roughnessmap_fragment>')) {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', chunk => `${chunk}${skinHead(values)}${STORYBOOK_FRAG_HEAD}`)
        .replace('#include <map_fragment>', chunk => `${chunk}${SKIN_COLOUR_GLSL}`)
        .replace('#include <roughnessmap_fragment>', chunk => `${chunk}${STORYBOOK_EYE_ROUGHNESS}`);
    }
    if (!shader.fragmentShader.includes('#include <lights_fragment_end>')) return;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      chunk => `${chunk}${STORYBOOK_SKIN_GLSL}`,
    );
  };
  copy.customProgramCacheKey = () => `storybook-skin${own}`;
  cache.set(source, copy);
  cache.set(copy, copy);
  return copy;
}
function applyStorybookSkin(model, renderer, iris, skin) {
  const aniso = Math.min(4, renderer?.capabilities?.getMaxAnisotropy?.() || 1);
  model.traverse(o => {
    if (!o.isMesh) return;
    const hasAo = ensureSkinAo(o.geometry);
    const eyes = o.userData?.face?.eyes ?? null;
    o.material = Array.isArray(o.material)
      ? o.material.map(m => storybookSkinOf(m, eyes, hasAo, aniso, eyes && iris, skin))
      : storybookSkinOf(o.material, eyes, hasAo, aniso, eyes && iris, skin);
  });
}

// GLTFLoader strips reserved characters from node names ('FrontFoot.L' becomes 'FrontFootL').
const findBone = (model, name) => model.getObjectByName(name) ?? model.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(name));

// The front of a foot's sole, in the foot's own frame: the furthest-forward point (+X) of the
// vertices the foot bone carries alone that touch the ground in the bind pose. Null if it has none.
function toeOf(model, foot) {
  let mesh = null;
  model.traverse(o => { if (o.isSkinnedMesh && o.skeleton.bones.includes(foot)) mesh = o; });
  if (!mesh) return null;
  const bone = mesh.skeleton.bones.indexOf(foot);
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
  const p = new THREE.Vector3();
  let toe = null;
  for (let i = 0; i < position.count; i++) {
    let w = 0;
    for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === bone) w += skinWeight.getComponent(i, k);
    if (w < 0.999) continue;
    p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    if (p.y < 0.004 && (!toe || p.x > toe.x)) toe = p.clone();
  }
  return toe && foot.worldToLocal(toe.setZ(foot.getWorldPosition(p).z).setY(0));
}
// A foot as it was made: the vertices the foot bone carries most, in the foot bone's own frame, whatever pose the body is in now
// (footing.setGround keeps the sole of them, the lowest as the foot rests). Only followGround (chapter 6's mountain) uses it.
function soleOf(model, foot) {
  const all = [];
  model.traverse(mesh => {
    if (!mesh.isSkinnedMesh || !mesh.skeleton.bones.includes(foot)) return;
    const bone = mesh.skeleton.bones.indexOf(foot);
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    const toBone = mesh.skeleton.boneInverses[bone].clone().multiply(mesh.bindMatrix);
    for (let i = 0; i < position.count; i++) {
      let w = 0;
      for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === bone) w += skinWeight.getComponent(i, k);
      if (w >= 0.5) all.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(toBone));
    }
  });
  return all.length ? all : null;
}

// Turn a bone by a world-space rotation about its own pivot.
const parentQ = new THREE.Quaternion();
const localQ = new THREE.Quaternion();
export function rotateBoneWorld(bone, q) {
  bone.parent.getWorldQuaternion(parentQ);
  localQ.copy(parentQ).invert().multiply(q).multiply(parentQ);
  bone.quaternion.premultiply(localQ);
  bone.updateMatrixWorld(true);
}

// How fast the body must move for the walk clip's feet to stay planted, and the point of the cycle
// to arrive at. During stance a foot is down and sweeps backward relative to the body, so speed =
// backward travel / stance time, averaged over the feet (a heel peeling up about the toe is not
// stance: the ankle lifts). The arrival phase is the one that leaves footing the least stepping when
// the walk stops (`rest`: each foot's bind-pose spot in the root's frame). The sampled feet (`feet`:
// per foot, samples + 1 points over the cycle) let footing follow the clip's own steps while the
// clip is still cross-fading in. Everything is in the root's frame, in metres, so a model scaled to
// another size walks at its own speed; `tuning` is its footing's (scaled to its legs).
function measureGait(model, root, clip, feet, rest, tuning) {
  if (!clip || !feet.length) return null;
  const probe = new THREE.AnimationMixer(model);
  probe.clipAction(clip).play();
  const samples = 120;
  const tracks = feet.map(() => []);
  const p = new THREE.Vector3();
  const inverse = new THREE.Matrix4();
  for (let i = 0; i <= samples; i++) {
    probe.setTime((i / samples) * clip.duration);
    root.updateMatrixWorld(true);
    inverse.copy(root.matrixWorld).invert();
    feet.forEach((foot, k) => tracks[k].push(foot.getWorldPosition(p).applyMatrix4(inverse).clone()));
  }
  probe.stopAllAction();
  probe.uncacheRoot(model);
  const dt = clip.duration / samples;
  const lift = tuning.lift;
  const flat = lift / 4; // the speed is read where the foot is right down, before a heel starts up
  let sum = 0;
  tracks.forEach((track, k) => {
    let back = 0;
    let stance = 0;
    for (let i = 1; i <= samples; i++) {
      const dx = track[i].x - track[i - 1].x;
      if (dx < 0 && track[i].y - rest[k].y < flat && track[i - 1].y - rest[k].y < flat) { back -= dx; stance += dt; }
    }
    sum += stance > 0 ? back / stance : 0;
  });
  const naturalSpeed = sum / tracks.length;
  let stopPhase = 0;
  let least = Infinity;
  for (let i = 0; i < samples; i++) {
    const cost = stopCost(tracks.map((track, k) => ({ ahead: track[i].x - rest[k].x, down: track[i].y - rest[k].y < lift })), tuning);
    if (cost < least - 1e-9) { least = cost; stopPhase = i / samples; }
  }
  const duty = tracks.reduce((sum, track, k) => sum + track.slice(1).filter(p => p.y - rest[k].y < lift).length / samples, 0) / tracks.length;
  return naturalSpeed > 0.01 ? { naturalSpeed, cycle: clip.duration, stopPhase, duty, feet: tracks } : null;
}

// Optional detail. A missing image must never prevent an actor from entering.
const eyeTextures = new Map();
async function loadEyePaint(url) {
  if (!url || typeof document === 'undefined') return null;
  if (eyeTextures.has(url)) return eyeTextures.get(url);
  let timer;
  const ready = Promise.race([
    new THREE.TextureLoader().loadAsync(url).then(texture => {
      texture.colorSpace = THREE.SRGBColorSpace;
      return texture;
    }),
    new Promise(resolve => { timer = setTimeout(() => resolve(null), 5000); }),
  ]).catch(() => null).finally(() => clearTimeout(timer));
  eyeTextures.set(url, ready);
  return ready;
}

/**
 * Load (or reuse) a character. `gltf` may be passed in instead of `url` (tests, preloaded assets). `scale` sizes the model uniformly
 * inside its root (chapter 4's size test: Flugeðla at 7.5 or 10 m), so the root's frame stays in metres and everything measured
 * from the model (its size, its gait, its feet) is at the new size.
 */
export async function createActor(world, { name, url, gltf: given, position = [0, 0, 0], heading = 0, scale = 1, eyePaint }) {
  const [gltf, iris] = await Promise.all([given ?? loadTemplate(url), world.renderer && loadEyePaint(eyePaint)]);
  const model = cloneSkinned(gltf.scene);
  const root = new THREE.Group();
  root.name = `Actor ${name}`;
  model.scale.multiplyScalar(scale);
  root.add(model);
  // Two instances of the same boy should have the same resting pose even
  // when the scene gives a second instance a different actor name.
  let boy = name === 'egill';
  model.traverse(o => {
    if (!o.isMesh) return;
    if (o.isSkinnedMesh && o.material?.name === 'Egill skin') boy = true;
    o.castShadow = true;
    o.receiveShadow = true;
    o.frustumCulled = false;
    // Single-sided skins would cast shadows with their back faces, letting light leak into creases.
    const materials = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of materials) if (m) m.shadowSide = THREE.FrontSide;
  });
  // Soft storybook skin lighting and simpler levels for far away + low-poly sun shadow (character-lod.js).
  if (world.renderer) {
    applyStorybookSkin(model, world.renderer, iris, world.look?.skin);
    prepareCharacter(model, world.lighting?.sun);
  }

  // Bind-pose size in metres, for framing and the body-centre point.
  const bounds = new THREE.Box3();
  model.updateMatrixWorld(true);
  model.traverse(o => {
    if (!o.isMesh) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    bounds.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
  });
  const centreLocal = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());

  // The head's forward axis in its own frame, read from the bind pose (model facing +X).
  const neck = findBone(model, 'Neck');
  const head = findBone(model, 'Head');
  const jaw = findBone(model, 'Jaw');
  const lips = world.renderer && boy && !jaw ? egillSpeech(model) : null;
  const headForward = head ? FORWARD.clone().applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion()).invert()) : null;

  // The feet and their bind-pose spots. A quadruped's legs swing from the height of the body's
  // centre; a biped's bend at the knee (thigh, shin, foot), and its heels peel up about the toes.
  const quadFeet = FEET.map(n => findBone(model, n)).filter(Boolean);
  const quadruped = quadFeet.length === FEET.length;
  const feet = quadruped ? quadFeet : BIPED_FEET.map(n => findBone(model, n)).filter(Boolean);
  const biped = !quadruped && feet.length === BIPED_FEET.length;
  const restFeet = feet.map(foot => root.worldToLocal(foot.getWorldPosition(new THREE.Vector3())));
  const tuning = quadruped ? QUADRUPED : BIPED;
  let legs = [];
  if (quadruped) legs = feet.map(foot => ({ foot, girdle: foot.name.startsWith('Front') ? 0 : 1 }));
  else if (biped) legs = feet.map(foot => ({ foot, girdle: 0, jointed: true, toe: toeOf(model, foot) }));
  let stepListener = null;
  const onStep = (pos, leg) => {
    if (!world.renderer || !root.visible) return;
    // A chapter can supply the entire step effect, including its own water budget.
    if (stepListener?.(pos, leg.foot.name) === true) return;
    const water = world.forest?.water;
    const wet = (water?.depthAt?.(pos.x, pos.z) ?? 0) >= 0.03;
    if (boy && walk) world.childStep?.(pos, wet);
    if (wet) {
      water.rippleAt([pos.x, 0, pos.z], clamp(size.y * 0.28, 0.35, 1.1));
    } else {
      emitFootstepDust(world, pos, size.y);
    }
  };
  const footing = createFooting({ root, legs, pivotHeight: centreLocal.y, tuning, onStep });
  // A clip moves the legs when it turns or moves a leg bone away from its rest pose (a biped's clips
  // key every bone, most of them leaving the legs at rest).
  const legBones = new Map(legs.flatMap(({ foot, jointed }) => (jointed ? [foot, foot.parent, foot.parent.parent] : [foot, foot.parent]))
    .map(bone => [bone.name, { quaternion: bone.quaternion.clone(), position: bone.position.clone() }]));
  const movesLegs = clip => clip.tracks.some(track => {
    const dot = track.name.lastIndexOf('.');
    const rest = legBones.get(track.name.slice(0, dot))?.[track.name.slice(dot + 1)];
    if (!rest) return false;
    const values = track.values;
    for (let i = 0; i < values.length; i += values.length / track.times.length) {
      if (rest.isQuaternion && Math.abs(rest.x * values[i] + rest.y * values[i + 1] + rest.z * values[i + 2] + rest.w * values[i + 3]) < 1 - 1e-6) return true;
      if (rest.isVector3 && Math.hypot(values[i] - rest.x, values[i + 1] - rest.y, values[i + 2] - rest.z) > 1e-5) return true;
    }
    return false;
  });

  const mixer = new THREE.AnimationMixer(model);
  const clips = new Map(gltf.animations.map(c => [c.name, c]));
  let current = null;
  let gait; // the walk clip's, measured the first time the actor walks
  const gaits = new Map(); // the gait of each clip walked with (walk, or Uggeðla's wade)
  const bindBones = [];
  model.traverse(o => {
    if (o.isBone) bindBones.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]);
  });
  const gaitOf = clipName => {
    if (!gaits.has(clipName)) {
      // Snapshot the live pose (including footing & overlays), sample the walk clip from the clean bind pose at origin,
      // and restore every bone & model transform verbatim so neither gait metrics nor live footing state are disturbed.
      const savedPos = model.position.clone();
      const savedRot = model.rotation.clone();
      const savedBones = bindBones.map(([bone]) => [bone, bone.position.clone(), bone.quaternion.clone(), bone.scale.clone()]);
      model.position.set(0, 0, 0);
      model.rotation.set(0, 0, 0);
      for (const [bone, pos, quat, scl] of bindBones) {
        bone.position.copy(pos);
        bone.quaternion.copy(quat);
        bone.scale.copy(scl);
      }
      try {
        gaits.set(clipName, measureGait(model, root, clips.get(clipName), feet, restFeet, footing.tuning));
      } finally {
        model.position.copy(savedPos);
        model.rotation.copy(savedRot);
        for (const [bone, pos, quat, scl] of savedBones) {
          bone.position.copy(pos);
          bone.quaternion.copy(quat);
          bone.scale.copy(scl);
        }
        root.updateMatrixWorld(true);
      }
    }
    if (clipName === 'walk') gait = gaits.get(clipName);
    return gaits.get(clipName);
  };

  // `once` plays the clip to its end and holds the last frame. A clip that goes somewhere and stays
  // (Þórseðla's lowerHead and liftUp carry `once` in their extras) does so unless told otherwise;
  // every other clip loops.
  function play(clipName, { fade = 0.4, timeScale = 1, once = Boolean(clips.get(clipName)?.userData.once) } = {}) {
    const clip = clips.get(clipName);
    if (!clip) return null;
    const action = mixer.clipAction(clip);
    action.enabled = true;
    action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    action.clampWhenFinished = once;
    action.setEffectiveTimeScale(timeScale);
    action.setEffectiveWeight(1);
    if (current && current !== action) {
      action.reset().play();
      current.crossFadeTo(action, fade, false);
    } else if (!current) {
      action.reset().play();
    }
    current = action;
    return action;
  }

  // The walking clip's own foot k (model frame) where `action` is now in the cycle of gait g.
  function gaitFoot(g, action, k, out) {
    const track = g.feet[k];
    const u = ((((action.time / g.cycle) % 1) + 1) % 1) * (track.length - 1);
    const i = Math.min(track.length - 2, Math.floor(u));
    return out.lerpVectors(track[i], track[i + 1], u - i);
  }

  const getHeading = () => deg(-root.rotation.y);
  const setHeading = h => { root.rotation.y = -rad(h); };

  function place(x, z, headingDeg = getHeading()) {
    root.position.set(x, world.heightAt(x, z), z);
    setHeading(headingDeg);
    if (groundAt && !held) toGround(); // put down just after being held upright (letGo): he eases onto the tilt (update)
    root.updateMatrixWorld(true);
    footing.reset();
  }

  // Following the ground the eye sees (followGround: chapter 6's mountain): a four-legged body pitches and rolls to the plane under
  // its four rest feet and its root stands on that plane; a two-legged one stays upright, its root on the ground under it. Footing
  // stands each foot on that ground. Off (the default), nothing here runs.
  let groundAt = null;
  let held = false, easeFrom = null; // held upright by a drive (controlled) on the ground, and the easing back onto it after
  const HELD_EASE = 0.35;
  const tiltFeet = quadruped ? restFeet.map((p, k) => ({ x: p.x, z: p.z, front: legs[k].girdle === 0 })) : null;
  function toGround() {
    const { x, z } = root.position;
    if (!tiltFeet) {
      root.rotation.x = 0;
      root.rotation.z = 0;
      root.position.y = groundAt(x, z);
      return;
    }
    const yaw = root.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw);
    let pitch = root.rotation.z, roll = root.rotation.x;
    let height = root.position.y;
    for (let pass = 0; pass < 2; pass++) {
      // the feet's spots as the body tilted last stands them (nearer in along a slope), and the ground under each
      const cp = Math.cos(pitch), cr = Math.cos(roll);
      let front = 0, back = 0, left = 0, right = 0, nf = 0, nb = 0, nl = 0, nr = 0, xf = 0, xb = 0, zl = 0, zr = 0, cx = 0, cz = 0;
      for (const foot of tiltFeet) {
        const lx = foot.x * cp, lz = foot.z * cr;
        const g = groundAt(x + lx * c + lz * s, z - lx * s + lz * c);
        if (foot.front) { front += g; xf += foot.x; nf++; } else { back += g; xb += foot.x; nb++; }
        if (foot.z > 0) { right += g; zr += foot.z; nr++; } else { left += g; zl += foot.z; nl++; }
        cx += foot.x;
        cz += foot.z;
      }
      front /= nf; back /= nb; right /= nr; left /= nl; xf /= nf; xb /= nb; zr /= nr; zl /= nl; cx /= tiltFeet.length; cz /= tiltFeet.length;
      pitch = Math.atan2(front - back, xf - xb);
      roll = Math.atan2(left - right, zr - zl);
      const mean = (front + back) / 2;
      height = mean - (cx * Math.sin(pitch) - cz * Math.sin(roll) * Math.cos(pitch));
    }
    root.rotation.z = pitch;
    root.rotation.x = roll;
    root.position.y = height;
  }
  // each foot as it was made (soleOf), at the size it stands now: footing keeps its sole out of the ground (a long foot on a bending
  // slope)
  let soles = null;
  const soleScale = new THREE.Vector3();
  function solesNow() {
    soles ??= legs.map(({ foot }) => soleOf(model, foot));
    return soles.map((sole, k) => sole && sole.map(p => p.clone().multiplyScalar(legs[k].foot.getWorldScale(soleScale).x)));
  }
  function followGround(fn = null) {
    groundAt = fn ?? null;
    held = false;
    easeFrom = null;
    if (groundAt) {
      root.rotation.set(0, root.rotation.y, 0, 'YZX'); // the heading outermost, then the pitch about its right side, then the roll
      toGround();
    } else root.rotation.set(0, root.rotation.y, 0);
    root.updateMatrixWorld(true);
    footing.setGround(groundAt, groundAt && solesNow());
    footing.reset();
  }

  // Turn toward a heading at most `rate` deg/s, settling softly; returns the radians still to go.
  function turnToward(targetDeg, dt, rate) {
    const now = rad(getHeading());
    const delta = wrap(rad(targetDeg) - now);
    const step = Math.sign(delta) * Math.min(Math.abs(delta), rad(rate) * dt, Math.abs(delta) * (1 - Math.exp(-dt * 5)));
    setHeading(deg(now + step));
    return Math.abs(delta - step);
  }

  // Walking and turning share the legs: starting one ends the other without a detour through idle.
  let walk = null;
  let turn = null;
  const point = new THREE.Vector3();
  const tangent = new THREE.Vector3();

  // The walk is over: footing steps the feet from here (the planted ones stay where they are, the
  // lifted ones come down), and the body settles from the walk's last pose into the arrival clip.
  function arrive(w) {
    footing.stand();
    footing.aim(null);
    w.action?.setEffectiveTimeScale(0);
    play(w.arrive, { fade: w.fade });
  }

  function endWalk(settle) {
    if (!walk) return;
    const w = walk;
    walk = null;
    w.handle.onCancel = null;
    if (!w.handle.done) w.handle.cancel();
    if (settle) arrive(w);
  }

  function endTurn(settle) {
    if (!turn) return;
    const t = turn;
    turn = null;
    t.handle.onCancel = null;
    if (!t.handle.done) t.handle.cancel();
    if (settle) footing.aim(null);
  }

  /**
   * Walk through points along a smooth curve; the handle finishes on arrival. A point is [x, z] or a
   * point spec (points.js: [x, y, z], 'mosi.head', { actor, part, offset, local }), taken where it is
   * when the walk starts. `clip` is the cycle walked with: 'walk', or another walking clip with its own
   * matched speed (Uggeðla's 'wade', slow steps through shallow water). For a retreat, face
   * away from the path tangent and run the same gait backwards, including its stopping phase.
   */
  function walkTo(points, { speed = 0.7, arrive: arriveClip = 'idle', fade = 0.5, turnRate = 70, clip: cycle = 'walk', backwards = false } = {}) {
    const list = Array.isArray(points) && points.length && typeof points[0] !== 'number' ? points : [points];
    const pts = [new THREE.Vector3(root.position.x, 0, root.position.z)];
    for (const spec of list) {
      const p = Array.isArray(spec) && spec.length === 2 ? new THREE.Vector3(spec[0], 0, spec[1]) : world.resolvePoint(spec, new THREE.Vector3()).setY(0);
      if (p.distanceTo(pts[pts.length - 1]) > 0.05) pts.push(p);
    }
    endTurn(false);
    const handle = new Handle(`${name} walk`);
    if (pts.length < 2) {
      // Already there: settle any walk in progress instead of leaving the clip looping.
      if (walk) endWalk(true);
      return handle.finish();
    }
    endWalk(false);
    handle.onCancel = () => { if (walk?.handle === handle) { const w = walk; walk = null; arrive(w); } };
    const curve = pts.length > 2 ? new THREE.CatmullRomCurve3(pts, false, 'centripetal') : new THREE.LineCurve3(pts[0], pts[1]);
    const length = curve.getLength();
    const g = gaitOf(cycle);
    const baseScale = (backwards ? -1 : 1) * (g ? clamp(speed / g.naturalSpeed, 0.5, 3) : 1);
    const walking = current?.getClip() === clips.get(cycle);
    const action = play(cycle, { fade, timeScale: baseScale });
    if (action && g && !walking) {
      // The clip advances in step with the distance walked, so starting it at the right point of
      // the cycle makes the walk end where the feet stand well (gait.stopPhase).
      const cycles = (baseScale / speed) * length / g.cycle;
      action.time = ((((g.stopPhase - cycles) % 1) + 1) % 1) * g.cycle;
    }
    footing.walk(action && g ? {
      foot: (k, out) => gaitFoot(g, action, k, out),
      stance: () => (g.duty * g.cycle) / Math.max(0.05, Math.abs(action.getEffectiveTimeScale())),
    } : null);
    walk = { curve, length, s: 0, t: 0, speed, baseScale, handle, arrive: arriveClip, fade, turnRate, action };
    return handle;
  }

  function updateWalk(dt) {
    const w = walk;
    if (!w) return;
    w.t += dt;
    const remaining = w.length - w.s;
    // Ease into the first steps and settle over the last metre, keeping the clip and ground in step.
    const factor = Math.min(1, 0.35 + (0.65 * w.t) / 0.7) * Math.min(1, 0.4 + 0.6 * remaining);
    w.action?.setEffectiveTimeScale(w.baseScale * factor);
    w.s = Math.min(w.length, w.s + w.speed * factor * dt);
    if (w.s >= w.length - 1e-4) {
      // Arriving this frame: hand the feet to footing before the body covers its last millimetres.
      walk = null;
      arrive(w);
      w.handle.finish();
    }
    const u = w.length > 0 ? w.s / w.length : 1;
    w.curve.getPointAt(u, point);
    w.curve.getTangentAt(Math.min(u, 0.999), tangent);
    if (w.baseScale < 0) tangent.negate();
    turnToward(deg(Math.atan2(tangent.z, tangent.x)), dt, w.turnRate);
    root.position.set(point.x, world.heightAt(point.x, point.z), point.z);
  }

  function headingTo(spec) {
    const p = world.resolvePoint(Array.isArray(spec) && spec.length === 2 ? [spec[0], 0, spec[1]] : spec, new THREE.Vector3());
    return deg(Math.atan2(p.z - root.position.z, p.x - root.position.x));
  }

  /**
   * Turn on the spot toward a heading (degrees) or a point, stepping around with planted feet
   * (footing.js). Ends a walk. The handle finishes when he faces the goal; the last feet may still
   * be stepping into place.
   */
  function turnTo(target, { rate = 25, fade = 0.4 } = {}) {
    const goal = typeof target === 'number' ? target : headingTo(target);
    const walked = walk?.action;
    endWalk(false);
    endTurn(false);
    const handle = new Handle(`${name} turn`);
    handle.onCancel = () => { if (turn?.handle === handle) { turn = null; footing.aim(null); } };
    footing.stand();
    footing.aim(goal);
    walked?.setEffectiveTimeScale(0); // the body settles from where the walk stopped
    play('idle', { fade });
    turn = { goal, rate, handle, speed: 0 };
    return handle;
  }

  // The body turns at up to `rate` deg/s, settling softly, and no faster than the planted feet allow:
  // a foot that has fallen far behind holds the turn until it has stepped.
  function updateTurn(dt) {
    const t = turn;
    if (!t) return;
    const heading = getHeading();
    const left = deg(wrap(rad(t.goal - heading)));
    const want = Math.sign(left) * Math.min(t.rate, Math.abs(left) * 5);
    const allowed = want * footing.slack(heading, heading + t.speed * 0.3);
    t.speed += (allowed - t.speed) * (1 - Math.exp(-dt / 0.12));
    let step = t.speed * dt;
    step *= footing.slack(heading, heading + step);
    if (Math.abs(step) > Math.abs(left)) step = left;
    setHeading(heading + step);
    if (Math.abs(left - step) < 1) {
      turn = null;
      footing.aim(null);
      t.handle.finish();
    }
  }

  // Control ------------------------------------------------------------------------------------
  // Something else can move the actor (riding.js: a float, a ride). It puts the root each frame, and
  // walking, turning and footing wait while it does.
  let controlled = false;
  let drive = null; // while controlled, called first in each update to put the root
  let pose = null; // and this after the clips, to lay something over their pose (hands on a grip)
  let overlay = null; // laid over the walk and footing before look and talk (a swim sink and tilt)
  function setControlled(value) {
    if (controlled && !value) footing.reset(); // the feet start over from where the actor was left
    controlled = value;
    if (!value) drive = pose = null;
  }

  // Looking ------------------------------------------------------------------------------------
  // The look and the talking are laid over the animated pose each frame. The pose the mixer produced
  // is saved and restored first, because the mixer leaves a bone alone when its value has not changed
  // (a paused or frozen frame), and the layers would otherwise pile up on themselves.
  // Only free idle poses get a little chest movement and a change of weight.
  // Never compete with a ride, hand grip, flight, animation or planted feet.
  const chest = boy ? findBone(model, 'Chest') : null;
  const shoulders = boy ? ['LeftShoulder','RightShoulder'].map(id => findBone(model, id)).filter(Boolean) : [];
  const layerBones = [neck, head, jaw, chest, ...shoulders].filter(Boolean);
  const calmMotion = world.reduced ?? (world.params?.get('reduced') === '1' || world.params?.get('motion') === '0' ||
    Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches));
  let breath = 0, easeIdle = 0, nodTime = 0;
  function breathe(dt) {
    if (!chest || calmMotion || controlled || overlay || current?.getClip().name !== 'idle' || walk || turn) {
      easeIdle = 0;
      return false;
    }
    const elapsed = dt * mixer.timeScale;
    easeIdle = Math.min(1, easeIdle + Math.abs(elapsed) * 1.8);
    breath += elapsed;
    const lift = Math.sin(breath * 1.94) * easeIdle;
    chest.rotateZ(.0075 * lift);
    chest.rotateX(.011 * Math.sin(breath * 1.13) * easeIdle);
    for (const [i, shoulder] of shoulders.entries()) shoulder.rotateX((i ? 1 : -1) * lift * .009);
    return true;
  }
  const animatedPose = layerBones.map(b => b.quaternion.clone());
  let layered = false;
  const look = { spec: null, goal: 0, weight: 0, maxYaw: 55, maxPitch: 30, point: new THREE.Vector3(), smooth: new THREE.Vector3(), primed: false, head: new THREE.Vector3(), headKnown: false, side: 0, limits: null };
  // Caps in degrees on how far any look turns the head aside and tilts it up, whatever lookAt asks:
  // riding.js sets them while a rider sits where a head turned far round, or raised, would swing the
  // frill back onto him. Looking down is not capped.
  let lookYawLimit = Infinity;
  let lookUpLimit = Infinity;
  const qa = new THREE.Quaternion();
  const qb = new THREE.Quaternion();
  const qc = new THREE.Quaternion();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const v3 = new THREE.Vector3();

  const LOOK_JUMP = 5; // metres in a frame: a head that moves further has jumped (the place changed under it), not moved
  const LOOK_BEHIND = rad(30); // a target this near straight behind keeps the side the head is turned to
  const LOOK_LIMIT_EASE = 0.3; // seconds: how fast the limits on a look ease to new ones
  /** Turn the head toward a point spec (null to look ahead again). Neck and head share the turn. */
  function lookAt(spec, { weight = 1, maxAngle = 55, maxPitch = 30 } = {}) {
    // A new thing to look at comes with a blink, as a glance does.
    if ((spec ?? null) !== look.spec) lids?.blink.blink();
    look.spec = spec ?? null;
    look.goal = spec ? weight : 0;
    // letting go keeps the look's limits, so the head eases back from where it is instead of stepping to the default ones first
    if (!spec) return;
    look.maxYaw = maxAngle;
    look.maxPitch = maxPitch;
  }

  function applyLook(dt) {
    look.weight += (look.goal - look.weight) * (1 - Math.exp(-dt / 0.4));
    if (!head || look.weight < 0.002) { look.side = 0; look.limits = null; look.headKnown = false; return false; }
    if (look.spec) {
      try {
        world.resolvePoint(look.spec, look.point);
      } catch (error) {
        console.error(`[actor ${name}] look target dropped:`, error);
        look.spec = null;
        look.goal = 0;
      }
    }
    // The look follows its target a little behind. When the place changes under the actor (chapter 4's cut into the flight) its head
    // is somewhere else at once, and the point it was turning to goes along with it, or the head would swing after where it was.
    const headPos = head.getWorldPosition(v1);
    if (!look.primed) { look.smooth.copy(look.point); look.primed = true; }
    else if (look.headKnown && headPos.distanceToSquared(look.head) > LOOK_JUMP * LOOK_JUMP) look.smooth.add(v3.copy(headPos).sub(look.head));
    look.head.copy(headPos);
    look.headKnown = true;
    look.smooth.lerp(look.point, 1 - Math.exp(-dt / 0.25));
    // The wanted direction in the actor's own frame, limited in turn and tilt: a target behind
    // turns the head to its limit sideways instead of tipping it over.
    const local = v2.copy(look.smooth).sub(headPos).applyQuaternion(qa.copy(root.quaternion).invert());
    // The limits ease to new ones (a cap put on or taken off as a rider floats, another look's own), or the head would step with them.
    const limits = (look.limits ??= { yaw: 0, up: 0, down: 0, primed: false });
    const ease = limits.primed ? 1 - Math.exp(-dt / LOOK_LIMIT_EASE) : 1;
    limits.yaw += (rad(Math.min(look.maxYaw, lookYawLimit)) - limits.yaw) * ease;
    limits.up += (rad(Math.min(look.maxPitch, lookUpLimit)) - limits.up) * ease;
    limits.down += (rad(look.maxPitch) - limits.down) * ease;
    limits.primed = true;
    const maxYaw = limits.yaw;
    // A target right behind can be turned to over either shoulder: the head keeps the side it is turned to, and goes over to the
    // other only once the target is well round that way, or it would swing across each time the target slips over the line
    // behind (chapter 4: Egill on her back, and the cut into the flight).
    let yaw = Math.atan2(local.z, local.x);
    if (look.side && Math.sign(yaw) === -look.side && Math.abs(yaw) > Math.PI - LOOK_BEHIND) yaw = look.side * maxYaw;
    yaw = clamp(yaw, -maxYaw, maxYaw);
    if (yaw) look.side = Math.sign(yaw);
    const pitch = clamp(Math.atan2(local.y, Math.hypot(local.x, local.z)), -limits.down, limits.up);
    const want = v2.set(Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), Math.cos(pitch) * Math.sin(yaw)).applyQuaternion(root.quaternion);
    const have = v3.copy(headForward).applyQuaternion(head.getWorldQuaternion(qa));
    qb.setFromUnitVectors(have, want);
    qc.identity().slerp(qb, look.weight);
    if (neck) rotateBoneWorld(neck, qa.identity().slerp(qc, 0.4));
    rotateBoneWorld(head, qa.identity().slerp(qc, 0.6));
    return true;
  }

  const listen = { spec: null, weight: 0, point: new THREE.Vector3(), smooth: new THREE.Vector3(), primed: false };
  const LISTEN_REACH = 14;
  /** Gentle automatic head turn toward a nearby speaker while idle; yields to any scripted look, walk, turn or closed eyes. */
  function listenAt(spec = null) {
    listen.spec = spec ?? null;
  }

  function applyListen(dt, suppressed = false) {
    const inSpecialPose = current?.getClip().name !== 'idle' || Boolean(overlay) || lookYawLimit < Infinity || lookUpLimit < Infinity;
    if (inSpecialPose) {
      listen.weight = 0;
      listen.primed = false;
      return false;
    }
    let active = !suppressed && Boolean(head && listen.spec && root.visible && !walk && !turn && !controlled && !look.spec && look.weight < 0.01 && (lids?.shut ?? 0) <= 0.25);
    let headPos = null;
    if (active) {
      try {
        world.resolvePoint(listen.spec, listen.point);
        headPos = head.getWorldPosition(v1);
        const distSq = headPos.distanceToSquared(listen.point);
        if (distSq > LISTEN_REACH * LISTEN_REACH || distSq < 0.09) active = false;
      } catch {
        listen.spec = null;
        active = false;
      }
    }
    let local = null;
    if (active) {
      if (!listen.primed) { listen.smooth.copy(listen.point); listen.primed = true; }
      else listen.smooth.lerp(listen.point, 1 - Math.exp(-dt / 0.35));
      local = v2.copy(listen.smooth).sub(headPos).applyQuaternion(qa.copy(root.quaternion).invert());
      if (Math.abs(Math.atan2(local.z, local.x)) > rad(125)) active = false;
    }
    const goal = active ? (boy && !calmMotion ? .58 : .38) : 0;
    listen.weight += (goal - listen.weight) * (1 - Math.exp(-dt / 0.45));
    if (!head || suppressed || listen.weight < 0.002) {
      if (listen.weight < 0.002) listen.primed = false;
      return false;
    }
    if (!local) {
      if (!listen.primed) return false;
      headPos = head.getWorldPosition(v1);
      local = v2.copy(listen.smooth).sub(headPos).applyQuaternion(qa.copy(root.quaternion).invert());
    }
    const maxYaw = rad(Math.min(35, lookYawLimit));
    const maxUp = rad(Math.min(18, lookUpLimit));
    const yaw = clamp(Math.atan2(local.z, local.x), -maxYaw, maxYaw);
    const pitch = clamp(Math.atan2(local.y, Math.hypot(local.x, local.z)), -rad(18), maxUp);
    const want = v2.set(Math.cos(pitch) * Math.cos(yaw), Math.sin(pitch), Math.cos(pitch) * Math.sin(yaw)).applyQuaternion(root.quaternion);
    const have = v3.copy(headForward).applyQuaternion(head.getWorldQuaternion(qa));
    qb.setFromUnitVectors(have, want);
    qc.identity().slerp(qb, listen.weight);
    if (neck) rotateBoneWorld(neck, qa.identity().slerp(qc, 0.4));
    rotateBoneWorld(head, qa.identity().slerp(qc, 0.6));
    return true;
  }

  // Talking ------------------------------------------------------------------------------------
  // While a line plays the jaw opens with the voice and the head dips and tilts a little (talk.js).
  // Turns are about the character's own axes in the world (x forward, z its right side), so they work
  // whatever the bones' rest frames are; turning down about the right side opens a jaw.
  let faceData = null;
  model.traverse(o => { if (!faceData && o.isSkinnedMesh && o.userData.face) faceData = o.userData.face; });
  // A jaw the mouth pass cut (Mosi's beak) says how far it opens when the character talks.
  const talk = createTalk(faceData?.mouth?.talk ? { jaw: faceData.mouth.talk } : {});
  let humming = false;
  let brow = 0, grin = 0, curious = false, happy = false;
  function applyTalk(dt) {
    const pose = talk.update(dt);
    if (lips) {
      const ease = 1 - Math.exp(-dt * 9);
      brow += ((talk.speaking && curious ? .62 + .38 * talk.open : 0) - brow) * ease;
      grin += ((talk.speaking && happy ? .69 + .31 * talk.open : 0) - grin) * ease;
      lips.update(humming ? talk.open * .09 : talk.open, brow, grin);
    }
    if (!pose) return false;
    const right = v1.set(0, 0, 1).applyQuaternion(root.quaternion);
    const forward = v2.set(1, 0, 0).applyQuaternion(root.quaternion);
    if (head) {
      qb.setFromAxisAngle(forward, pose.tilt).multiply(qa.setFromAxisAngle(right, -pose.nod));
      rotateBoneWorld(head, qb);
    }
    if (jaw) rotateBoneWorld(jaw, qa.setFromAxisAngle(right, -pose.jaw));
    return true;
  }

  // Eyelids ------------------------------------------------------------------------------------
  // Shells over the painted eyes, skinned by the same bones, with their own blink (eyelids.js). The
  // blink's random numbers are seeded by the actor's name, so a scene blinks the same every time.
  const lids = createEyelids(model, { seed: name });

  // --------------------------------------------------------------------------------------------
  place(position[0], position[2], heading);
  play('idle', { fade: 0 });
  world.scene.add(root);

  return {
    name, root, model, mixer, clips, size, world, scale,
    // Called at foot contact, before the stock water or dust reaction. The position is borrowed.
    setStepListener(fn = null) { stepListener = fn; },
    get heading() { return getHeading(); },
    get walking() { return Boolean(walk); },
    get turning() { return Boolean(turn); },
    get gait() { return gait; },
    /**
     * True while something else moves the actor (riding.js): update() plays the clips and lays the look
     * and talk over them, but leaves walking, turning and footing alone and the root where it is put.
     * Set back to false, the feet start over from where the actor was left.
     */
    get controlled() { return controlled; },
    set controlled(value) { setControlled(Boolean(value)); },
    /**
     * Take the actor over: drive(dt) puts the root first thing in every update, and pose(dt), if given,
     * runs right after the clips. control(null) gives the actor back.
     */
    control(driveFn, poseFn = null) {
      setControlled(Boolean(driveFn));
      drive = driveFn ?? null;
      pose = driveFn ? poseFn : null;
    },
    /**
     * Lay a pose adjustment (such as sinking and tilting while swimming) over the walk and footing
     * each frame, before look and talk run. `setOverlay(null)` clears it and restores the model frame.
     */
    setOverlay(fn = null) {
      overlay = fn;
      if (!fn) {
        model.position.set(0, 0, 0);
        model.rotation.set(0, 0, 0);
      }
    },
    /** True while a foot is stepping into place (after a stop or a turn). */
    get stepping() { return footing.busy; },
    /**
     * Play a clip, looping or, with `once` (or when the clip is marked `once` in its extras), to its
     * end and holding the last pose until the next one; one that moves the legs gets them as it is
     * (footing stops planting the feet).
     */
    play(clipName, options = {}) {
      const action = play(clipName, options);
      if (action && movesLegs(action.getClip())) footing.free(options.fade ?? 0.4);
      return action;
    },
    place, walkTo, turnTo, lookAt, listenAt,
    nod() {
      if (!calmMotion && head && !overlay && !walk && !turn) nodTime = .72;
    },
    /**
     * Stand on the ground the eye sees, (x, z) -> its height (a stage's mesh between its samples), or null (the default) to stand as
     * every chapter but 6 does: a four-legged body then pitches and rolls with the slope under its feet, and each foot stands on it.
     */
    followGround,
    get followsGround() { return groundAt; },
    get listening() { return listen.spec; },
    /** Degrees a look may turn the head aside at most, whatever lookAt asks (Infinity, the default: no cap). */
    get lookYawLimit() { return lookYawLimit; },
    set lookYawLimit(value) { const n = Number(value); lookYawLimit = Number.isNaN(n) ? Infinity : Math.max(0, n); },
    /** Degrees a look may tilt the head up at most, whatever lookAt asks (Infinity, the default: no cap). */
    get lookUpLimit() { return lookUpLimit; },
    set lookUpLimit(value) { const n = Number(value); lookUpLimit = Number.isNaN(n) ? Infinity : Math.max(0, n); },
    /** The eyelids (null for a model without eyes): `shut` is how shut they are now. */
    get eyelids() { return lids; },
    /** Blink now. */
    blink() { lids?.blink.blink(); },
    /** Rest the eyes at `level`: 0 open, 0.5 sleepy, 1 shut; blinks go on unless they are shut. */
    closeEyes(level = 1, { duration = 0.3 } = {}) { lids?.blink.rest(level, duration); },
    openEyes({ duration = 0.3 } = {}) { lids?.blink.rest(0, duration); },
    /**
     * Speak a line: the mouth follows `mouth` (its track in lines.json) or, without one, the text over
     * `duration` seconds. Returns a token for stopTalking, which ends only that line.
     */
    talk(line) {
      humming = Boolean(line?.humming);
      curious = !calmMotion && Boolean(line?.curious);
      happy = !calmMotion && Boolean(line?.happy);
      return talk.say(line);
    },
    stopTalking(token) { talk.stop(token); },
    get talking() { return talk.speaking; },
    /** How open the mouth is now (0 to 1). */
    get mouthOpen() { return talk.open; },
    /** Body centre in world space (from the bind-pose bounds). */
    centre(out = new THREE.Vector3()) {
      root.updateMatrixWorld();
      return out.copy(centreLocal).applyMatrix4(root.matrixWorld);
    },
    /** World position of the head bone (or a point above the body). */
    headPosition(out = new THREE.Vector3()) {
      if (head) return head.getWorldPosition(out);
      return this.centre(out).add(new THREE.Vector3(0, size.y * 0.4, 0));
    },
    update(dt) {
      if (layered) layerBones.forEach((bone, i) => bone.quaternion.copy(animatedPose[i]));
      if (overlay) {
        model.position.set(0, 0, 0);
        model.rotation.set(0, 0, 0);
      }
      footing.restore();
      if (controlled) {
        if (groundAt) { root.rotation.x = 0; root.rotation.z = 0; held = true; } // held (on a stone, in a hop): upright, as it is put
        drive?.(dt);
      } else {
        updateWalk(dt);
        updateTurn(dt);
        if (groundAt) {
          // let go: from upright where he was put onto the ground's tilt and height over HELD_EASE s, not in a frame
          if (held) { held = false; easeFrom = { t: 0, pitch: root.rotation.z, roll: root.rotation.x, y: root.position.y }; }
          toGround();
          if (easeFrom) {
            const k = Math.min(1, (easeFrom.t += dt) / HELD_EASE), e = k * k * (3 - 2 * k);
            root.rotation.z = easeFrom.pitch + (root.rotation.z - easeFrom.pitch) * e;
            root.rotation.x = easeFrom.roll + (root.rotation.x - easeFrom.roll) * e;
            root.position.y = easeFrom.y + (root.position.y - easeFrom.y) * e;
            if (k >= 1) easeFrom = null;
          }
        }
      }
      mixer.update(dt);
      if (controlled) pose?.(dt);
      else footing.update(dt);
      layerBones.forEach((bone, i) => animatedPose[i].copy(bone.quaternion));
      if (overlay) {
        root.updateMatrixWorld(true);
        const right = v1.set(0, 0, 1).applyQuaternion(root.quaternion);
        overlay(dt, {
          neck,
          head,
          pitchNeck(degAngle) {
            if (!neck) return;
            model.updateMatrixWorld(true);
            rotateBoneWorld(neck, qa.setFromAxisAngle(right, rad(degAngle)));
          },
          pitchHead(degAngle) {
            if (!head) return;
            model.updateMatrixWorld(true);
            rotateBoneWorld(head, qa.setFromAxisAngle(right, rad(degAngle)));
          },
        });
        model.updateMatrixWorld(true);
      }
      const breathing = breathe(dt);
      const looked = applyLook(dt);
      const listened = applyListen(dt, looked);
      const talked = applyTalk(dt);
      const nod = nodTime > 0;
      if (nod) {
        nodTime = Math.max(0, nodTime - dt);
        const dip = Math.sin(Math.PI * nodTime / .72) ** 2;
        const right = v1.set(0, 0, 1).applyQuaternion(root.quaternion);
        rotateBoneWorld(head, qa.setFromAxisAngle(right, -.073 * dip));
      }
      layered = Boolean(overlay) || breathing || looked || listened || talked || nod;
      lids?.update(dt);
    },
    /** Stop walking, turning, looking and talking, open the eyes; settle into idle. */
    stop() {
      if (walk) endWalk(true);
      if (turn) endTurn(true);
      lookAt(null);
      listenAt(null);
      listen.weight = 0;
      listen.primed = false;
      talk.reset();
      nodTime = easeIdle = 0;
      brow = grin = 0;
      lips?.update(0);
      lids?.blink.rest(0);
    },
    dispose() {
      if (walk) endWalk(true);
      if (turn) endTurn(true);
      controlled = false;
      drive = null;
      pose = null;
      overlay = null;
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
      lids?.dispose();
      lips?.dispose();
      world.scene.remove(root);
      releaseCharacter(model);
      const skeletons = new Set();
      model.traverse(o => { if (o.isSkinnedMesh && o.skeleton) skeletons.add(o.skeleton); });
      for (const s of skeletons) s.dispose?.();
    },
  };
}

/**
 * Update a set of actors (a Map's values, an array): those that something else moves (controlled, as a
 * rider is by riding.js) after the rest, so a rider follows its host as the host is in this very frame,
 * whatever order the chapter lists them in.
 */
const _freeActors = [];
const _heldActors = [];
export function updateActors(actors, dt) {
  _freeActors.length = 0;
  _heldActors.length = 0;
  for (const actor of actors) (actor.controlled ? _heldActors : _freeActors).push(actor);
  for (let i = 0; i < _freeActors.length; i++) _freeActors[i].update(dt);
  for (let i = 0; i < _heldActors.length; i++) _heldActors[i].update(dt);
  _freeActors.length = 0;
  _heldActors.length = 0;
}

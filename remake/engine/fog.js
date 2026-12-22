import * as THREE from 'three';

// Height fog with sun in-scattering, patched into three's fog chunks so every built-in material
// receives it. Custom ShaderMaterials join in by setting `fog: true` and including the four fog
// chunks; their vertex shader must define `mvPosition` before `#include <fog_vertex>`.
//
// three applies fog_fragment after tone mapping and sRGB conversion, so the colours here are
// display-space values and match the style guide's hex codes directly.
//
// Density follows a(y) = density * exp(-falloff * y). The fog along the view ray is the analytic
// integral of that density, so distant ground fades smoothly and high branches stay clearer.
//
// Two things a look may ask for besides, each a few instructions a pixel and no pass of its own (looks without them compile without them):
//   fog.clearNear   metres: the mist thins toward the camera (its share at d m is d / (d + clearNear)), so what stands near is in clear air
//                   and the far forest still sinks into it.
//   grade           the picture's colours, last of all but under the mist: { contrast, pivot, vibrance, shade, light }. An S-curve round
//                   `pivot` that leaves black and white where they are, colours `vibrance` times as far from their grey, and a tint of the
//                   darks (`shade`) and of the lights (`light`), [r, g, b] in display values.

function srgbVec3(hex) {
  const c = new THREE.Color(hex);
  const out = { r: 0, g: 0, b: 0 };
  c.getRGB(out, THREE.SRGBColorSpace);
  return `vec3(${out.r.toFixed(4)}, ${out.g.toFixed(4)}, ${out.b.toFixed(4)})`;
}

const tint = v => `vec3(${v.map(n => n.toFixed(4)).join(', ')})`;
const gradeDefines = ({ contrast = 0, pivot = 0.45, vibrance = 1, shade = [0, 0, 0], light = [0, 0, 0] }) => [
  `#define GRADE_CONTRAST ${contrast.toFixed(3)}`, `#define GRADE_PIVOT ${pivot.toFixed(3)}`, `#define GRADE_VIBRANCE ${vibrance.toFixed(3)}`,
  `#define GRADE_SHADE ${tint(shade)}`, `#define GRADE_LIGHT ${tint(light)}`,
];

const FOG_PARS_VERTEX = '#ifdef USE_FOG\n\tvarying vec3 vFogWorld;\n#endif';
const FOG_VERTEX = '#ifdef USE_FOG\n\tvFogWorld = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz + cameraPosition;\n#endif';
const FOG_FRAGMENT = `#ifdef USE_FOG
	vec3 fogRay = vFogWorld - cameraPosition;
	float fogDist = max(length(fogRay), 1e-4);
	vec3 fogDir = fogRay / fogDist;
	#ifdef FOG_EXP2
		float fogBase = fogDensity * exp(clamp(-FOG_FALLOFF * max(cameraPosition.y, 0.0), -20.0, 0.0));
		float fogPath = abs(fogDir.y) > 1e-3 ? (1.0 - exp(clamp(-FOG_FALLOFF * fogRay.y, -20.0, 20.0))) / (FOG_FALLOFF * fogDir.y) : fogDist;
		#ifdef FOG_CLEAR_NEAR
			fogPath *= fogDist / (fogDist + FOG_CLEAR_NEAR);
		#endif
		float fogFactor = 1.0 - exp(-clamp(fogBase * fogPath, 0.0, 20.0));
	#else
		float fogFactor = smoothstep(fogNear, fogFar, fogDist);
	#endif
	#ifdef GRADE_CONTRAST
		vec3 graded = clamp(gl_FragColor.rgb, 0.0, 1.0);
		float gradeLight = dot(graded, vec3(0.299, 0.587, 0.114));
		graded = clamp(mix(vec3(gradeLight), graded, GRADE_VIBRANCE), 0.0, 1.0);
		vec3 gradeMid = graded * (1.0 - graded);
		graded += gradeMid * (graded - GRADE_PIVOT) * GRADE_CONTRAST + gradeMid * 4.0 * mix(GRADE_SHADE, GRADE_LIGHT, gradeLight);
		gl_FragColor.rgb = graded;
	#endif
	float fogDot = max(dot(fogDir, FOG_SUN_DIR), 0.0);
	float fogDot2 = fogDot * fogDot;
	float fogDot4 = fogDot2 * fogDot2;
	float fogSun = (fogDot4 * fogDot4) * FOG_SUN_STRENGTH;
	gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, FOG_SUN_COLOR, fogSun), fogFactor);
	gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
#endif`;

const sceneFogPars = new WeakMap();
const sceneFogOverride = new WeakMap();

/** Restore THREE's fog shader chunks to match `scene` (installed by `installFog`, or overridden by `overrideFog`) before compiling or rendering `scene`. */
export function applyFog(scene) {
  const override = sceneFogOverride.get(scene);
  const basePars = sceneFogPars.get(scene);
  if (!override && !basePars) return;
  if (basePars) {
    if (THREE.ShaderChunk.fog_pars_vertex !== FOG_PARS_VERTEX) THREE.ShaderChunk.fog_pars_vertex = FOG_PARS_VERTEX;
    if (THREE.ShaderChunk.fog_vertex !== FOG_VERTEX) THREE.ShaderChunk.fog_vertex = FOG_VERTEX;
  }
  const pars = override ? override.parsFragment : basePars;
  const frag = override ? override.fragment : FOG_FRAGMENT;
  if (THREE.ShaderChunk.fog_pars_fragment !== pars) THREE.ShaderChunk.fog_pars_fragment = pars;
  if (THREE.ShaderChunk.fog_fragment !== frag) THREE.ShaderChunk.fog_fragment = frag;
}

/** Register custom fog fragment chunks for `scene` (e.g. tjorn3d underwater murk) so `scene.onBeforeRender` preserves them. */
export function overrideFog(scene, { parsFragment, fragment }) {
  if (!scene) return;
  sceneFogOverride.set(scene, { parsFragment, fragment });
  applyFog(scene);
}

/** Remove any custom fog override on `scene` and restore its installed fog chunks. */
export function clearFogOverride(scene) {
  if (!scene) return;
  sceneFogOverride.delete(scene);
  applyFog(scene);
}

const hookedScenes = new WeakSet();

export function installFog(scene, look, sunDir) {
  scene.fog = new THREE.FogExp2(look.fog.color, look.fog.density);
  const defines = [
    `#define FOG_FALLOFF ${look.fog.heightFalloff.toFixed(4)}`,
    `#define FOG_SUN_DIR normalize(vec3(${sunDir.x.toFixed(4)}, ${sunDir.y.toFixed(4)}, ${sunDir.z.toFixed(4)}))`,
    `#define FOG_SUN_COLOR ${srgbVec3(look.fog.sunColor)}`,
    `#define FOG_SUN_STRENGTH ${look.fog.sunStrength.toFixed(3)}`,
    ...(look.fog.clearNear ? [`#define FOG_CLEAR_NEAR ${look.fog.clearNear.toFixed(2)}`] : []),
    ...(look.grade ? gradeDefines(look.grade) : []),
  ].join('\n');

  const fogParsFragment = `#ifdef USE_FOG
	${defines.split('\n').join('\n\t')}
	uniform vec3 fogColor;
	varying vec3 vFogWorld;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`;
  sceneFogPars.set(scene, fogParsFragment);
  applyFog(scene);

  // Sync the global chunks to this scene right before rendering it so a second scene on the same page (e.g. Háls og hali
  // prewarmed from the book) cannot leave another look's fog constants active for materials compiled later.
  if (!hookedScenes.has(scene)) {
    hookedScenes.add(scene);
    const prev = scene.onBeforeRender;
    scene.onBeforeRender = function fogOnBeforeRender(renderer, s, camera, renderTarget) {
      applyFog(s);
      if (typeof prev === 'function') prev.call(this, renderer, s, camera, renderTarget);
    };
  }
  return scene.fog;
}

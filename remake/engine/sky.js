import * as THREE from 'three';
import { droppedSun, sunDropOf } from './sun-face.js';

// Sky dome: a gradient from horizon to zenith, a soft sun glow and disc, drifting clouds from a
// tileable noise texture made once at start-up, and a horizon band that uses the same tint as the
// object fog so distant terrain melts into the sky. The same sky, rendered once through PMREM,
// becomes the scene's image-based lighting (skyLight).

function tileableNoise(size = 256, seed = 7) {
  let s = seed >>> 0;
  const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const data = new Uint8Array(size * size);
  const octaves = [8, 16, 32, 64];
  const lattices = octaves.map(n => Float32Array.from({ length: n * n }, rand));
  const smooth = t => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let v = 0;
      let amp = 0.5;
      let norm = 0;
      for (let o = 0; o < octaves.length; o++) {
        const n = octaves[o];
        const fx = (x / size) * n;
        const fy = (y / size) * n;
        const x0 = Math.floor(fx) % n, y0 = Math.floor(fy) % n;
        const x1 = (x0 + 1) % n, y1 = (y0 + 1) % n;
        const tx = smooth(fx - Math.floor(fx)), ty = smooth(fy - Math.floor(fy));
        const L = lattices[o];
        const a = L[y0 * n + x0] + (L[y0 * n + x1] - L[y0 * n + x0]) * tx;
        const b = L[y1 * n + x0] + (L[y1 * n + x1] - L[y1 * n + x0]) * tx;
        v += (a + (b - a) * ty) * amp;
        norm += amp;
        amp *= 0.5;
      }
      data[y * size + x] = Math.round((v / norm) * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RedFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

const vertexShader = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;

const fragmentShader = /* glsl */`
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGlow;
uniform vec3 uCloud;
uniform vec3 uCloudShade;
uniform vec3 uFogColor;
uniform vec3 uFogSun;
uniform vec3 uSunDir;
uniform float uCover;
uniform float uFogSunStrength;
uniform float uTime;
uniform vec4 uBreeze;
uniform sampler2D uNoise;
varying vec3 vDir;

void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.4));
  float sd = max(dot(d, uSunDir), 0.0);
  float sd2 = sd * sd;
  float sd4 = sd2 * sd2;
  float sd6 = sd4 * sd2;
  float sd8 = sd4 * sd4;
  float sd16 = sd8 * sd8;
  float sd32 = sd16 * sd16;
  float sd64 = sd32 * sd32;
  col += uGlow * (sd6 * 0.22 + sd64 * 0.45);
  col = mix(col, uGlow * 1.5, smoothstep(0.99935, 0.9997, sd));
  if (h > 0.0) {
    vec2 uv = d.xz / (h + 0.2) * 0.16 + vec2(uTime * 0.0016, uTime * 0.0007);
    if (uBreeze.w != 0.0) {
      uv += vec2(1.0, -0.38) * uBreeze.w * smoothstep(0.94, 1.0, dot(uBreeze.xyz, d));
    }
    float n = texture2D(uNoise, uv).r * 0.62 + texture2D(uNoise, uv * 2.7 + 0.31).r * 0.38;
    float m = smoothstep(uCover, uCover + 0.2, n) * smoothstep(0.015, 0.22, h);
    vec2 sunStep = normalize(uSunDir.xz + vec2(1e-4, 0.0)) * 0.018;
    float nSun = texture2D(uNoise, uv + sunStep).r * 0.62 + texture2D(uNoise, (uv + sunStep) * 2.7 + 0.31).r * 0.38;
    float cloudLit = clamp(0.56 + (n - nSun) * 2.6 + 0.24 * sd2, 0.0, 1.0);
    float silver = sd4 * 0.24 * (1.0 - smoothstep(0.0, 0.28, nSun - uCover));
    vec3 cloudCol = mix(uCloudShade, uCloud, cloudLit) + uGlow * silver;
    col = mix(col, cloudCol, m * 0.92);
  }
  vec3 fogTint = mix(uFogColor, uFogSun, sd8 * uFogSunStrength);
  col = mix(col, fogTint, smoothstep(0.09, 0.0, h));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
}`;

/**
 * The scene's image-based light from this exact sky (`dome`), drawn once; and again whenever the browser has taken the WebGL context
 * away and given it back, as a tablet does after sleep or when memory runs low: three does not bring back what was drawn into a render
 * target, and without this light the characters are far darker. Always from the sky as it is now, so from a copy of the dome's
 * material: the clouds, the sunset and the chapters' evenings change the dome's own, and never this light.
 */
function skyLight(renderer, scene, dome) {
  const material = dome.material.clone();
  material.uniforms.uNoise.value = dome.material.uniforms.uNoise.value; // the same texture, not a copy of it
  const sky = new THREE.Scene();
  sky.add(new THREE.Mesh(dome.geometry, material));
  const draw = () => {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const target = pmrem.fromScene(sky, 0, 0.1, 1000);
    pmrem.dispose();
    return target;
  };
  let env = draw();
  scene.environment = env.texture;
  const drawAgain = () => {
    const lost = env; // its memory went with the context: nothing to free
    env = draw();
    if (scene.environment === lost.texture) scene.environment = env.texture;
  };
  renderer.domElement?.addEventListener?.('webglcontextrestored', drawAgain);
  return {
    get texture() { return env.texture; },
    dispose() {
      renderer.domElement?.removeEventListener?.('webglcontextrestored', drawAgain);
      material.dispose();
      env.dispose();
    },
  };
}

/**
 * The dome in `scene` and, unless `environment` is false (a test's sky, with no renderer), the scene's light from it.
 *   setSunDrop(degrees)  the dome's own sun disc and glow turned that many degrees straight down from `sunDir` (the festival's
 *                        sunset: engine/sun-face.js drop does the same to the face); 0 gives `sunDir` back. sunDrop says it.
 */
export function createSky({ renderer, scene, look, sunDir, environment = true }) {
  const noise = tileableNoise();
  const color = hex => new THREE.Color(hex);
  const uniforms = {
    uZenith: { value: color(look.sky.zenith) },
    uHorizon: { value: color(look.sky.horizon) },
    uGlow: { value: color(look.sky.glow) },
    uCloud: { value: color(look.sky.cloud) },
    uCloudShade: { value: color(look.sky.cloudShade) },
    uFogColor: { value: color(look.fog.color) },
    uFogSun: { value: color(look.fog.sunColor) },
    uSunDir: { value: sunDir.clone() },
    uCover: { value: look.sky.cloudCover },
    uFogSunStrength: { value: look.fog.sunStrength },
    uTime: { value: 0 },
    uBreeze: { value: new THREE.Vector4(0, 0, 0, 0) },
    uNoise: { value: noise },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader,
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 24), material);
  dome.name = 'Sky';
  dome.frustumCulled = false;
  dome.renderOrder = 1000; // after opaque geometry: only pixels nothing covers pay for the sky shader
  scene.add(dome);

  const light = environment ? skyLight(renderer, scene, dome) : null;
  if (light) scene.environmentIntensity = look.envIntensity;

  // The sunset's drop (the look's own direction kept, so 0 gives it back to the last bit)
  const lookSun = sunDir.clone();
  let sunDrop = 0;

  // The clouds drift on their own clock, which runs `cloudSpeed` times the game's (chapter 4's wind sets them going)
  let cloudTime = null;
  let lastTime = 0;
  let cloudSpeed = 1;
  let blown = -Infinity, side = 1;
  return {
    dome,
    nudge(direction, sign) {
      blown = lastTime;
      side = sign;
      uniforms.uBreeze.value.set(direction.x, direction.y, direction.z, 0);
    },
    get environment() { return light?.texture ?? null; },
    update(time, camera) {
      cloudTime = cloudTime === null || time < lastTime ? time : cloudTime + (time - lastTime) * cloudSpeed;
      lastTime = time;
      uniforms.uTime.value = cloudTime;
      const age = time - blown;
      uniforms.uBreeze.value.w = age >= 0 && age < 1.35 ? 0.027 * side * Math.sin(age * 4.4) * (1 - age / 1.35) ** 2 : 0;
      dome.position.copy(camera.position);
    },
    /** The clouds drift `speed` times as fast as they do (1: their own pace). */
    setCloudSpeed(speed) { cloudSpeed = Math.max(0, speed); },
    get cloudSpeed() { return cloudSpeed; },
    /** The dome's sun disc and glow `degrees` straight below the look's sun (0: the look's own). */
    setSunDrop(degrees) {
      sunDrop = sunDropOf(degrees);
      droppedSun(lookSun, sunDrop, uniforms.uSunDir.value);
    },
    get sunDrop() { return sunDrop; },
    dispose() {
      scene.remove(dome);
      dome.geometry.dispose();
      material.dispose();
      noise.dispose();
      light?.dispose();
    },
  };
}

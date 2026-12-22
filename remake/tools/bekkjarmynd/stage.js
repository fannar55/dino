// The camera and the light of the film "Stærsta bekkjarmynd í heimi". It is a film, not a game, so a frame may take its time: the
// same picture is drawn `samples` times, each time with the sun somewhere else on its disc, the sky's light from another direction and
// the picture a part of a pixel to the side, and the average is shown. That gives shadows soft at their edges, a soft shade where
// things meet the ground, smooth outlines and (with an aperture) a background out of focus, from the game's own renderer and models.
import * as T from 'three';
import { initKTX2Renderer } from '../../../dist/vendor/gltf-codecs.js';
import { installDepthShadows } from '../../engine/shadows.js';
import { createSky } from '../../engine/sky.js';
import { sunDirection } from '../../engine/lighting.js';
import { pickLook } from '../../engine/looks.js';

const { sin, cos, sqrt, PI, max } = Math;

// A low-discrepancy sequence, so that a few samples already cover the disc, the sky and the pixel evenly.
const halton = (i, base) => { let f = 1, r = 0; while (i > 0) { f /= base; r += f * (i % base); i = Math.floor(i / base); } return r; };

const LOOK = {
  ...pickLook('morning'),
  sun: { azimuth: 122, elevation: 38, color: '#ffe6c0', intensity: 3.0 },
  sky: { zenith: '#3f8ad6', horizon: '#dbe9ee', glow: '#fff0d2', cloud: '#ffffff', cloudShade: '#dbe4ef', cloudCover: 0.53 },
  fog: { color: '#c9deec', sunColor: '#f3e6cc', sunStrength: 0.35, density: 0.00095, heightFalloff: 0.03 },
};

export function createStage(canvas, { width = 1280, height = 720, look = LOOK, sunMap = 4096, skyMap = 2048 } = {}) {
  const SKY_RADIUS = 80;
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  initKTX2Renderer(renderer);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NoToneMapping; // the average is tone-mapped, not each sample
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(38, width / height, 0.1, 1400);
  const direction = sunDirection(look);

  // The sun comes first: the storybook skin (engine/actor.js) reads the first directional light as the sun.
  const lamp = (color, intensity, size, bias, normalBias, radius) => {
    const light = new T.DirectionalLight(color, intensity);
    light.castShadow = true;
    light.shadow.mapSize.set(size, size);
    light.shadow.bias = bias;
    light.shadow.normalBias = normalBias;
    light.shadow.radius = radius;
    scene.add(light, light.target);
    return light;
  };
  const sun = lamp(look.sun.color, look.sun.intensity, sunMap, -0.0004, 0.03, 1.4);
  const SKY = 0.95; // the sky's light that casts shadows, on top of the even fill
  const sky = lamp('#cfe0f5', SKY, skyMap, -0.0012, 0.05, 2.4);
  const fill = new T.HemisphereLight(look.hemi.sky, look.hemi.ground, 0.42);
  scene.add(fill);
  installDepthShadows(renderer, sun);
  installDepthShadows(renderer, sky);
  scene.fog = new T.FogExp2(look.fog.color, look.fog.density);
  const dome = createSky({ renderer, scene, look, sunDir: direction });
  scene.environmentIntensity = 0.42;
  // Another world's light and sky, made once and then only switched to: weather('old') and back with weather('now').
  const skies = new Map([['now', { look, dome, environment: scene.environment, direction: direction.clone() }]]);
  let today = skies.get('now');
  function addWeather(name, own) {
    const kept = [scene.environment, scene.environmentIntensity], its = sunDirection(own), sphere = createSky({ renderer, scene, look: own, sunDir: its });
    skies.set(name, { look: own, dome: sphere, environment: scene.environment, direction: its });
    sphere.dome.visible = false; [scene.environment, scene.environmentIntensity] = kept;
  }
  function weather(name) {
    const next = skies.get(name); if (next === today) return; today = next;
    for (const one of skies.values()) one.dome.dome.visible = one === today;
    const { look: own } = today, first = name === 'now';
    scene.environment = today.environment; scene.environmentIntensity = first ? 0.42 : own.envIntensity;
    sun.color.set(own.sun.color); sun.intensity = own.sun.intensity; sky.color.set(first ? '#cfe0f5' : own.shade);
    fill.color.set(own.hemi.sky); fill.groundColor.set(own.hemi.ground); fill.intensity = first ? 0.42 : own.hemi.intensity;
    scene.fog.color.set(own.fog.color); scene.fog.density = own.fog.density;
    direction.copy(today.direction); turnSun();
  }

  /** Deeper shadows: the light that fills them, as a share of the world's own (1 as it is). */
  function fillTo(k) { const first = today === skies.get('now'), { look: own } = today; fill.intensity = (first ? 0.42 : own.hemi.intensity) * k; sky.intensity = SKY * k; scene.environmentIntensity = (first ? 0.42 : own.envIntensity) * k; }

  // Where the shadow maps look: a ball round what the shot shows.
  const focus = { centre: new T.Vector3(), radius: 20 };
  const aim = (light, from) => {
    const { centre, radius } = focus;
    const cam = light.shadow.camera;
    cam.left = cam.bottom = -radius; cam.right = cam.top = radius;
    cam.near = 1; cam.far = radius * 2 + 2 * SKY_RADIUS;
    cam.updateProjectionMatrix();
    light.target.position.copy(centre);
    light.position.copy(centre).addScaledVector(from, radius + SKY_RADIUS);
    light.target.updateMatrixWorld();
    light.updateMatrixWorld();
  };

  const target = options => new T.WebGLRenderTarget(width, height, { type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, ...options });
  const sample = target({ samples: 4 });
  const sum = target({ type: T.FloatType, depthBuffer: false });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const add = new T.ShaderMaterial({
    uniforms: { map: { value: sample.texture }, share: { value: 1 } }, vertexShader, depthTest: false, depthWrite: false,
    fragmentShader: 'uniform sampler2D map; uniform float share; varying vec2 vUv; void main() { gl_FragColor = vec4(min(texture2D(map, vUv).rgb, vec3(12.0)) * share, 1.0); }',
    blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.ZeroFactor,
  });
  // The picture: Khronos Neutral (the game's tone mapping), a little more colour and a soft fall-off to the corners.
  const show = new T.ShaderMaterial({
    uniforms: { map: { value: sum.texture }, exposure: { value: 1.12 }, vignette: { value: 0.16 }, dark: { value: 0 }, glare: { value: 0 } }, vertexShader, depthTest: false, depthWrite: false,
    fragmentShader: `
      uniform sampler2D map; uniform float exposure, vignette, dark, glare; varying vec2 vUv;
      vec3 neutral(vec3 c) {
        const float start = 0.8 - 0.04, desaturation = 0.15;
        float x = min(c.r, min(c.g, c.b));
        float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
        c -= offset;
        float peak = max(c.r, max(c.g, c.b));
        if (peak < start) return c;
        float d = 1.0 - start, top = 1.0 - d * d / (peak + d - start);
        c *= top / peak;
        float g = 1.0 - 1.0 / (desaturation * (peak - top) + 1.0);
        return mix(c, vec3(top), g);
      }
      void main() {
        vec3 c = texture2D(map, vUv).rgb * exposure;
        vec2 p = vUv * 2.0 - 1.0;
        c *= 1.0 - vignette * smoothstep(0.35, 1.9, dot(p, p));
        c *= 1.0 - dark;
        c = c * (1.0 + 1.6 * glare) + vec3(1.0, 0.93, 0.78) * glare * 0.55;
        c = neutral(c);
        float grey = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = clamp(mix(vec3(grey), c, 1.07), 0.0, 1.0);
        gl_FragColor = vec4(mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0031308)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)), 1.0);
        gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
      }`,
  });

  const from = new T.Vector3(), side = new T.Vector3(), over = new T.Vector3(), eye = new T.Vector3(), look3 = new T.Vector3();
  const turnSun = () => { side.crossVectors(direction, new T.Vector3(0, 1, 0)).normalize(); over.crossVectors(side, direction).normalize(); };
  turnSun();

  /**
   * One frame: `samples` pictures averaged. `aperture` (metres) and `sharp` (metres from the camera) put the rest out of focus. `at(k)`,
   * if given, puts everything (the camera too) where it is at the share k (0 to 1) of the time the shutter is open, so that what moves
   * fast is blurred the way it moves; it may answer with { aperture, sharp } of its own. `dark` darkens the picture, `glare` (0 to 1)
   * is light in the lens, `out` a share of the picture's own width that everything is out of focus by.
   */
  function render({ samples = 16, aperture = 0, sharp = 10, time = 0, dark = 0, glare = 0, out = 0, at = null } = {}) {
    renderer.setRenderTarget(sum);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    add.uniforms.share.value = 1 / samples;
    const right = new T.Vector3(), top = new T.Vector3(), home = new T.Quaternion(), point = new T.Vector3(), m = new T.Matrix4();
    for (let i = 1; i <= samples; i++) {
      if (at) { const own = at((i - 0.5) / samples); if (own) ({ aperture = aperture, sharp = sharp } = own); }
      camera.updateMatrixWorld(true);
      eye.copy(camera.position);
      camera.getWorldDirection(look3);
      right.setFromMatrixColumn(camera.matrixWorld, 0); top.setFromMatrixColumn(camera.matrixWorld, 1);
      home.copy(camera.quaternion); point.copy(eye).addScaledVector(look3, sharp);
      if (i === 1 || at) today.dome.update(time, camera);
      // the sun: a disc 1.2 degrees wide each way
      const a = 2 * PI * halton(i, 2), r = sqrt(halton(i, 3)) * 0.021;
      from.copy(direction).addScaledVector(side, r * cos(a)).addScaledVector(over, r * sin(a)).normalize();
      aim(sun, from);
      // the sky: anywhere over the ground, more often from above
      const b = 2 * PI * halton(i, 5), u = halton(i, 7), s = sqrt(u * 0.93);
      from.set(s * cos(b), sqrt(max(0.0, 1 - s * s)), s * sin(b)).normalize();
      aim(sky, from);
      if (aperture > 0) {
        const c = 2 * PI * halton(i, 11), d = sqrt(halton(i, 13)) * aperture;
        camera.position.addScaledVector(right, d * cos(c)).addScaledVector(top, d * sin(c));
        camera.quaternion.setFromRotationMatrix(m.lookAt(camera.position, point, top));
      }
      const c = 2 * PI * halton(i, 11), d = sqrt(halton(i, 13)) * out * width;
      camera.setViewOffset(width, height, halton(i, 2) - 0.5 + d * cos(c), halton(i, 3) - 0.5 + d * sin(c), width, height);
      camera.updateMatrixWorld(true);
      renderer.setRenderTarget(sample);
      renderer.autoClear = true;
      renderer.render(scene, camera);
      renderer.setRenderTarget(sum);
      renderer.autoClear = false;
      quad.material = add;
      renderer.shadowMap.autoUpdate = false;
      renderer.render(quad, flat);
      renderer.shadowMap.autoUpdate = true;
      camera.position.copy(eye);
      camera.quaternion.copy(home);
    }
    camera.clearViewOffset();
    renderer.setRenderTarget(null);
    renderer.autoClear = true;
    show.uniforms.dark.value = dark;
    show.uniforms.glare.value = glare;
    quad.material = show;
    renderer.render(quad, flat);
  }

  /** Another size of picture (small ones to look a shot over). */
  function resize(w, h) {
    if (w === width && h === height) return;
    width = w; height = h;
    renderer.setSize(w, h, false);
    sample.setSize(w, h); sum.setSize(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }

  return { renderer, scene, camera, sun, sky, fill, look, dome, focus, direction, render, resize, weather, addWeather, fillTo, get width() { return width; }, get height() { return height; } };
}

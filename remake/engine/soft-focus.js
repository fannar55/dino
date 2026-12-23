import * as THREE from 'three';
import { depthsOf } from './character-lod.js';

// The soft background of a close shot. In a shot that asks for it (`soft`: metres from the camera, engine/camera/director.js) everything
// farther than that is out of focus, softer the farther it is, so the character in front stands out as in a film.
//
// It is made so that it costs less than the sharp picture, not more. What lies past `soft` is drawn once, half as wide and half as high
// (a quarter of the pixels, and no antialiasing: nobody sees an edge in it), blurred there in two small passes and laid on the screen as
// one picture; then what stands nearer is drawn over it as always. The camera's own near and far planes cut the scene in two where the
// softness begins, so a thing that reaches across is whole in the picture. The forest hands each part only the triangles it needs and
// its coarsest crowns past the cut (world/forest/batch.js `split`), and nothing is drawn twice but what crosses it. Something you see
// through would show a hard edge there (its far half is blurred, its near half is not), so a light shaft is drawn whole in one part or
// the other: each draw's camera says which metres are its own, `camera.userData.cut` { from, to } (world/forest/atmosphere.js).
//
// A cut between shots switches at once. In a move the focus is pulled over PULL seconds: the far picture is then as large as the canvas,
// with the forest's crowns as fine as ever, and its softness grows or goes; at the end of the pull nothing is seen to change.
//
//   createSoftFocus({ renderer, scene, camera, director, world }) -> { update(dt), draw(), warm(), amount, depth, dispose() }
//   update(dt)  before the forest's own update; draw() draws the frame and says so, or returns false: draw it as always
const PULL = 0.8; // s, a focus pull in a move
const SCALE = 0.5; // the far picture's size against the canvas (all of it in a pull), and twice the blurred one's
const FADE = 1.1; // how far past the cut the picture is fully soft, times the cut's distance
const OVERLAP = 1.04; // the near part reaches this much past the cut, so no line shows where the two meet
const VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
// nine texels of a Gaussian in five reads
const BLUR = `uniform sampler2D tPicture; uniform vec2 uStep; varying vec2 vUv;
void main() {
  vec3 c = texture2D( tPicture, vUv ).rgb * 0.227027;
  c += ( texture2D( tPicture, vUv + uStep * 1.384615 ).rgb + texture2D( tPicture, vUv - uStep * 1.384615 ).rgb ) * 0.316216;
  c += ( texture2D( tPicture, vUv + uStep * 3.230769 ).rgb + texture2D( tPicture, vUv - uStep * 3.230769 ).rgb ) * 0.070270;
  gl_FragColor = vec4( c, 1.0 );
}`;
// the far picture where the softness begins, the blurred one farther off, by the picture's own depth. Both are read at four points round
// the pixel, so the few pixels they have do not show as squares or as dots along the grass; and each point is sharp or soft by its own
// depth, so the bright sky beside a tree does not stand as a pale dotted line along its edge. `uAmount` is 1, or less in a focus pull.
const LAY = `uniform sampler2D tFar, tSoft, tDepth; uniform vec2 uClip, uTexel, uFar; uniform float uDepth, uFade, uAmount; varying vec2 vUv;
vec4 at( vec2 r ) {
  float z = texture2D( tDepth, vUv + r ).r * 2.0 - 1.0;
  float metres = 2.0 * uClip.x * uClip.y / ( uClip.y + uClip.x - z * ( uClip.y - uClip.x ) );
  float soft = smoothstep( uDepth, uDepth + uFade, metres ) * uAmount;
  return vec4( texture2D( tFar, vUv + r ).rgb * ( 1.0 - soft ), soft );
}
void main() {
  vec2 s = vec2( uTexel.x, - uTexel.y );
  vec3 blurred = 0.25 * ( texture2D( tSoft, vUv + uTexel ).rgb + texture2D( tSoft, vUv - uTexel ).rgb + texture2D( tSoft, vUv + s ).rgb + texture2D( tSoft, vUv - s ).rgb );
  vec4 four = 0.25 * ( at( uFar ) + at( - uFar ) + at( vec2( uFar.x, - uFar.y ) ) + at( vec2( - uFar.x, uFar.y ) ) );
  gl_FragColor = vec4( four.rgb + blurred * four.a, 1.0 );
}`;

export function createSoftFocus({ renderer, scene, camera, director, world }) {
  let targets = null, amount = 0, depth = 0, cuts = director.cuts, parts = [], sorted = 0, on = true;
  const size = new THREE.Vector2(), forward = new THREE.Vector3(), at = new THREE.Vector3(), place = new THREE.Matrix4(), reach = { min: 0, max: 0 };
  const own = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pass = (fragmentShader, uniforms) => {
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material), stage = new THREE.Scene();
    mesh.frustumCulled = false;
    stage.add(mesh);
    return { material, uniforms, mesh, draw: () => renderer.render(stage, own) };
  };
  const blur = pass(BLUR, { tPicture: { value: null }, uStep: { value: new THREE.Vector2() } });
  const lay = pass(LAY, {
    tFar: { value: null }, tSoft: { value: null }, tDepth: { value: null }, uClip: { value: new THREE.Vector2() }, uTexel: { value: new THREE.Vector2() },
    uFar: { value: new THREE.Vector2() }, uDepth: { value: 0 }, uFade: { value: 1 }, uAmount: { value: 1 },
  });

  // The pictures hold what the screen would: tone-mapped sRGB values, as three draws only for the screen or an XR target (engine/gler.js
  // tells more), so the same shaders draw both parts and no program is built twice.
  const picture = (x, y, deep) => {
    const t = new THREE.WebGLRenderTarget(x, y, { type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace, depthBuffer: deep, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    t.texture.internalFormat = 'RGBA8';
    t.isXRRenderTarget = true;
    if (deep) t.depthTexture = new THREE.DepthTexture(x, y);
    return t;
  };
  const drop = t => { t?.depthTexture?.dispose(); t?.dispose(); };
  const part = (x, k) => Math.max(2, Math.round(x * k));
  /** The far picture for this frame (a pull's is as large as the canvas) and the two small ones the blur goes between. */
  function pictures(pull) {
    renderer.getDrawingBufferSize(size);
    if (targets?.w !== size.x || targets.h !== size.y) {
      dropPictures();
      const small = [part(size.x, SCALE / 2), part(size.y, SCALE / 2)];
      targets = { w: size.x, h: size.y, small, held: null, pulled: null, a: picture(...small, false), b: picture(...small, false) };
    }
    if (pull) targets.pulled ??= picture(size.x, size.y, true);
    else targets.held ??= picture(part(size.x, SCALE), part(size.y, SCALE), true);
    return { ...targets, far: pull ? targets.pulled : targets.held };
  }
  function dropPictures() {
    if (targets) for (const t of [targets.held, targets.pulled, targets.a, targets.b]) drop(t);
    targets = null;
  }

  // What can be drawn, found anew now and then (bones, which are most of a scene's objects, are never drawn).
  function gather() {
    parts = [];
    const look = o => {
      if (o.isMesh || o.isPoints || o.isSprite || o.isLine) parts.push(o);
      for (const c of o.children) if (!c.isBone) look(c);
    };
    look(scene);
  }
  /** Where `o` stands against the cut: -1 wholly nearer, 1 wholly farther, 0 across it or not known. */
  function sideOf(o) {
    if (o.name === 'Sky') return 1;
    if (o.userData.close) return -1; // nobody misses it in the blur (a wayside flower)
    if (o.isSprite) return sphereSide(at.set(0, 0, 0), 0.5, o.matrixWorld);
    if (o.isSkinnedMesh) { // by its bones, which are where the pose has them
      depthsOf(o, camera.position, forward, reach);
      return reach.max < depth ? -1 : reach.min > depth ? 1 : 0;
    }
    if (!o.geometry || (!o.frustumCulled && !o.isInstancedMesh)) return 0; // (its vertices move where no sphere follows)
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const { center, radius } = o.geometry.boundingSphere;
    if (!o.isInstancedMesh) return sphereSide(at.copy(center), radius, o.matrixWorld);
    if (o.count > 12) return 0;
    let side = null;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, place);
      if (!(place.getMaxScaleOnAxis() > 0)) continue; // put away
      const s = sphereSide(at.copy(center), radius * 1.5, place.premultiply(o.matrixWorld)); // (its wings and legs move past the sphere)
      if (s === 0 || (side !== null && s !== side)) return 0;
      side = s;
    }
    return side ?? -1;
  }
  function sphereSide(p, radius, matrix) {
    const z = p.applyMatrix4(matrix).sub(camera.position).dot(forward), r = radius * matrix.getMaxScaleOnAxis() + 0.3;
    return z + r < depth ? -1 : z - r > depth ? 1 : 0;
  }
  // This frame's things: those only in the near part, those only in the far one, and the forest's meshes with triangles sorted by the two.
  const nearOnly = [], farOnly = [], split = [];
  function sort() {
    nearOnly.length = farOnly.length = split.length = 0;
    for (const o of parts) {
      if (!o.visible) continue;
      if (o.userData.split) { split.push(o); continue; }
      const side = sideOf(o);
      if (side > 0) farOnly.push(o);
      // (one that casts its own shadow stays in the far part, which is drawn first and draws the shadows)
      else if (side < 0 && !(o.castShadow && o.onAfterShadow === THREE.Object3D.prototype.onAfterShadow)) nearOnly.push(o);
    }
  }
  /** Leaves only one part to be drawn: 1 the far one, -1 the near one, 0 both again. */
  function only(side) {
    for (const o of nearOnly) o.visible = side <= 0;
    for (const o of farOnly) o.visible = side >= 0;
    for (const o of split) {
      const { nearEnd, farStart, end } = o.userData.split, from = side > 0 ? farStart : 0, to = side < 0 ? nearEnd : end;
      o.visible = !side || to > from;
      o.geometry.setDrawRange(from, Math.max(0, to - from));
    }
    if (!side) nearOnly.length = farOnly.length = split.length = 0;
  }

  function update(dt) {
    const want = on ? director.soft : 0, cut = director.cuts !== cuts;
    cuts = director.cuts;
    if (cut) sorted = 0; // somebody may have come in with it, or the place be another one: look the scene through again
    if (want) depth = cut || amount === 0 ? want : depth + (want - depth) * (1 - Math.exp(-3 * dt));
    amount = cut ? (want ? 1 : 0) : THREE.MathUtils.clamp(amount + (want ? dt : -dt) / PULL, 0, 1);
    world.forest?.setSoft?.(amount > 0 ? depth : 0, amount === 1);
  }

  function draw() {
    if (amount === 0) return false;
    const pull = amount < 1, { far, a, b, small } = pictures(pull);
    if (--sorted < 0) { gather(); sorted = 30; }
    const { near: nearPlane, far: farPlane } = camera, { autoUpdate } = renderer.shadowMap, { autoClear } = renderer, matrices = scene.matrixWorldAutoUpdate;
    camera.updateMatrixWorld();
    camera.getWorldDirection(forward);
    try {
      // the far part, and the sun's shadows for both
      sort();
      only(1);
      camera.userData.cut = { from: depth, to: Infinity };
      camera.near = depth;
      camera.updateProjectionMatrix();
      renderer.autoClear = true;
      renderer.setRenderTarget(far);
      renderer.render(scene, camera);
      renderer.shadowMap.autoUpdate = false;
      for (const [from, into, x, y] of [[far, a, 1, 0], [a, b, 0, 1]]) {
        blur.uniforms.tPicture.value = from.texture;
        blur.uniforms.uStep.value.set(x / small[0], y / small[1]);
        renderer.setRenderTarget(into);
        blur.draw();
      }
      renderer.setRenderTarget(null);
      const u = lay.uniforms;
      u.tFar.value = far.texture;
      u.tSoft.value = b.texture;
      u.tDepth.value = far.depthTexture;
      u.uClip.value.set(depth, farPlane);
      u.uTexel.value.set(0.5 / small[0], 0.5 / small[1]);
      u.uFar.value.set(pull ? 0 : 0.75 / far.width, pull ? 0 : 0.75 / far.height);
      u.uDepth.value = depth;
      u.uFade.value = depth * FADE;
      u.uAmount.value = THREE.MathUtils.smoothstep(amount, 0, 1);
      lay.draw();
      // and the near part over it
      scene.matrixWorldAutoUpdate = false; // they are this frame's already
      renderer.autoClear = false;
      only(-1);
      camera.userData.cut = { from: -Infinity, to: depth };
      camera.near = nearPlane;
      camera.far = depth * OVERLAP;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    } finally {
      only(0);
      camera.userData.cut = null;
      camera.near = nearPlane;
      camera.far = farPlane;
      camera.updateProjectionMatrix();
      renderer.setRenderTarget(null);
      renderer.autoClear = autoClear;
      renderer.shadowMap.autoUpdate = autoUpdate;
      scene.matrixWorldAutoUpdate = matrices;
    }
    return true;
  }

  /** The pictures made and the passes drawn once, where nobody sees the frame: the first soft shot is then as quick as the next. */
  function warm() {
    gather();
    for (const o of parts) if (o.isSkinnedMesh) depthsOf(o, camera.position, forward, reach);
    const { far, a, b } = pictures(false);
    blur.uniforms.tPicture.value = far.texture;
    lay.uniforms.tFar.value = far.texture;
    lay.uniforms.tSoft.value = a.texture;
    lay.uniforms.tDepth.value = far.depthTexture;
    renderer.setRenderTarget(far); // the scene into it too: it is made as it is first drawn into, and a driver may finish a shader for each kind of picture
    renderer.render(scene, camera);
    renderer.setRenderTarget(a);
    blur.draw();
    renderer.setRenderTarget(b);
    lay.draw();
    renderer.setRenderTarget(null);
  }

  return {
    update, draw, warm,
    get amount() { return amount; },
    get depth() { return depth; },
    /** False draws every shot sharp, from this frame on (the trial page's button, a measurement). */
    get enabled() { return on; },
    set enabled(v) {
      on = Boolean(v);
      amount = on && director.soft ? 1 : 0;
      if (amount) depth = director.soft;
    },
    dispose() {
      dropPictures();
      for (const p of [blur, lay]) { p.material.dispose(); p.mesh.geometry.dispose(); }
    },
  };
}

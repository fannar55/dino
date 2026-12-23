import * as THREE from 'three';

// The picture's warm dark corners (style.css .vignette), as the scene's last triangle. As a layer of the page they are blended over the
// whole screen at the screen's own pixels, four times the canvas's on the tablet, in every frame, and kept in memory at that size. The
// colour and the ellipse are the style's own, and so is the blending (both work on sRGB values), so the picture is the same.
const VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';
const FRAGMENT = `varying vec2 vUv;
void main() {
  float away = length( ( vUv - vec2( 0.5, 0.52 ) ) / vec2( 0.8, 0.76 ) );
  float a = 0.16 * clamp( ( away - 0.6 ) / 0.4, 0.0, 1.0 );
  if ( a <= 0.0 ) discard;
  gl_FragColor = vec4( vec3( 28.0, 22.0, 14.0 ) / 255.0, a );
}`;

/** `layer`: the page's own, hidden while the scene draws the corners itself: drawn(true) in a frame that draws the scene, else drawn(false). */
export function createVignette(scene, layer) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Vignette';
  mesh.frustumCulled = false;
  mesh.renderOrder = 1e6;
  mesh.userData.close = true; // over the finished picture, not in the part of it that is out of focus (engine/soft-focus.js)
  scene.add(mesh);
  let own = false;
  return {
    mesh,
    drawn(v) {
      if (own === v || !layer) return;
      own = v;
      layer.style.visibility = v ? 'hidden' : '';
    },
  };
}

import * as THREE from 'three';

// Eight distinct procedural 3D stone/ivory/amber fossils matching FOSSIL_KINDS
// (ammonite, trilobite, tooth, footprint, leaf, amber, egg, skeleton).
// Each fossil sits beside its mountain stone and rises spinning in a golden sunbeam when discovered!

function createBeamMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uOpacity: { value: 0 },
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#ffe484') },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `varying vec2 vUv; uniform float uOpacity, uTime; uniform vec3 uColor;
      void main(){
        float radial = sin(vUv.x * 3.14159265);
        float vertical = pow(1. - vUv.y, 1.45) * smoothstep(0., .12, vUv.y);
        float shimmer = .82 + .18 * sin(vUv.x * 18. + uTime * 3.4);
        float a = radial * vertical * shimmer * uOpacity;
        if (a < .004) discard;
        gl_FragColor = vec4(uColor * 1.35, a);
      }`,
  });
}

export function createFossilSculpture(kind, { ownGeometry = g => g, ownMaterial = m => m } = {}) {
  const root = new THREE.Group();
  root.name = `DalurFossil_${kind}`;
  const display = new THREE.Group();
  root.add(display);

  const g = geo => ownGeometry(geo);
  const m = (color, opts = {}) => ownMaterial(new THREE.MeshStandardMaterial({ color, roughness: 0.52, metalness: 0.06, ...opts }));
  const add = (geo, mat, pos = [0, 0, 0], scale = null, rot = null) => {
    const mesh = new THREE.Mesh(g(geo), mat);
    mesh.position.set(...pos);
    if (scale) mesh.scale.set(...scale);
    if (rot) mesh.rotation.set(...rot);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    display.add(mesh);
    return mesh;
  };

  const slabMat = m('#c9bea4', { roughness: 0.88 });
  const goldMat = m('#e6bf63', { roughness: 0.36, metalness: 0.16, emissive: '#b48224', emissiveIntensity: 0.14 });
  const ivoryMat = m('#f6ecd6', { roughness: 0.32, metalness: 0.05, emissive: '#d6bc84', emissiveIntensity: 0.10 });
  const darkMat = m('#4a3c2f', { roughness: 0.42 });
  const leafMat = m('#82ab5a', { roughness: 0.58, emissive: '#4d6f2c', emissiveIntensity: 0.12 });
  const amberMat = m('#f4a62a', { roughness: 0.16, metalness: 0.05, emissive: '#e88d14', emissiveIntensity: 0.44, transparent: true, opacity: 0.88 });
  const nestMat = m('#768c4d', { roughness: 0.9 });

  if (kind === 'ammonite') {
    add(new THREE.SphereGeometry(1, 14, 10), slabMat, [0, 0.28, -0.03], [0.38, 0.35, 0.15], [0, 0, -0.15]);
    const spiral = Array.from({ length: 48 }, (_, i) => {
      const t = i / 47, a = t * Math.PI * 5.2, r = 0.02 + t * 0.25;
      return new THREE.Vector3(Math.cos(a) * r, 0.29 + Math.sin(a) * r, 0.14 + t * 0.02);
    });
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spiral), 48, 0.036, 7, false), goldMat);
  } else if (kind === 'trilobite') {
    add(new THREE.CylinderGeometry(0.38, 0.42, 0.14, 14), slabMat, [0, 0.27, -0.02], [1, 1, 0.55], [Math.PI / 2, 0, 0]);
    const shellMat = m('#b69e7c', { roughness: 0.56, emissive: '#6e573a', emissiveIntensity: 0.08 });
    add(new THREE.SphereGeometry(0.23, 12, 8), shellMat, [0, 0.43, 0.08], [1.18, 0.66, 0.52]);
    add(new THREE.SphereGeometry(0.038, 8, 6), darkMat, [-0.10, 0.45, 0.18]);
    add(new THREE.SphereGeometry(0.038, 8, 6), darkMat, [0.10, 0.45, 0.18]);
    for (let i = 0; i < 6; i++) {
      const w = 0.25 - i * 0.026;
      add(new THREE.CapsuleGeometry(0.034, w * 1.15, 4, 6), shellMat, [0, 0.33 - i * 0.055, 0.09], [1, 1, 0.6], [0, 0, Math.PI / 2]);
      add(new THREE.SphereGeometry(0.045 - i * 0.003, 7, 5), goldMat, [0, 0.33 - i * 0.055, 0.12], [1.2, 0.75, 0.6]);
    }
  } else if (kind === 'tooth') {
    add(new THREE.CylinderGeometry(0.36, 0.42, 0.12, 12), slabMat, [0, 0.06, 0]);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.08, 0.08, 0.02),
      new THREE.Vector3(-0.02, 0.32, 0.05),
      new THREE.Vector3(0.11, 0.58, 0.04),
      new THREE.Vector3(0.22, 0.72, 0.02),
    ]);
    const geo = new THREE.TubeGeometry(curve, 20, 0.11, 10, false);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const u = THREE.MathUtils.clamp((y - 0.08) / 0.66, 0, 1);
      const taper = Math.max(0.08, 1 - u * 0.9);
      const c = curve.getPoint(u);
      pos.setX(i, c.x + (pos.getX(i) - c.x) * taper);
      pos.setZ(i, c.z + (pos.getZ(i) - c.z) * taper * 0.65);
    }
    geo.computeVertexNormals();
    add(geo, ivoryMat);
    add(new THREE.TorusGeometry(0.11, 0.022, 6, 12), goldMat, [-0.07, 0.12, 0.02], [1, 0.75, 1], [Math.PI / 2, 0, 0.15]);
  } else if (kind === 'footprint') {
    add(new THREE.CylinderGeometry(0.42, 0.45, 0.14, 14), slabMat, [0, 0.31, -0.02], [1, 1, 0.6], [Math.PI / 2, 0, 0.08]);
    const printMat = m('#7a6f5e', { roughness: 0.75 });
    add(new THREE.SphereGeometry(0.12, 10, 8), printMat, [0, 0.18, 0.07], [1.1, 0.95, 0.32]);
    for (const [tx, ty, rz] of [[-0.15, 0.39, 0.32], [0, 0.44, 0], [0.15, 0.39, -0.32]]) {
      add(new THREE.CapsuleGeometry(0.042, 0.16, 5, 6), printMat, [tx, ty, 0.075], [1, 1, 0.35], [0, 0, rz]);
      add(new THREE.ConeGeometry(0.04, 0.09, 6), goldMat, [tx * 1.25, ty + 0.11, 0.085], [1, 1, 0.4], [0, 0, rz]);
    }
  } else if (kind === 'leaf') {
    add(new THREE.BoxGeometry(0.68, 0.66, 0.16), slabMat, [0, 0.34, -0.02], [1, 1, 1], [0, 0, 0.08]);
    add(new THREE.SphereGeometry(0.26, 12, 8), leafMat, [0, 0.36, 0.08], [0.85, 1.15, 0.18], [0, 0, -0.32]);
    const stem = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.18, 0.12, 0.10), new THREE.Vector3(0, 0.35, 0.12), new THREE.Vector3(0.19, 0.58, 0.10)]);
    add(new THREE.TubeGeometry(stem, 14, 0.02, 6, false), goldMat);
  } else if (kind === 'amber') {
    add(new THREE.CylinderGeometry(0.22, 0.30, 0.10, 12), slabMat, [0, 0.05, 0]);
    const gem = add(new THREE.DodecahedronGeometry(0.32, 1), amberMat, [0, 0.36, 0.04], [0.92, 1.15, 0.68], [0.1, 0.2, 0.15]);
    gem.renderOrder = 3;
    add(new THREE.SphereGeometry(0.055, 8, 6), darkMat, [0, 0.36, 0.04], [0.7, 1.3, 0.7]);
    add(new THREE.SphereGeometry(0.036, 8, 6), darkMat, [0, 0.44, 0.05]);
  } else if (kind === 'egg') {
    add(new THREE.TorusGeometry(0.28, 0.08, 8, 14), nestMat, [0, 0.09, 0], [1, 1, 0.6], [Math.PI / 2, 0, 0]);
    add(new THREE.SphereGeometry(0.26, 14, 12), ivoryMat, [0, 0.34, 0.02], [0.88, 1.22, 0.85]);
    for (const [sx, sy, sz] of [[-0.11, 0.38, 0.20], [0.12, 0.29, 0.19], [-0.04, 0.22, 0.22]]) {
      add(new THREE.SphereGeometry(0.042, 7, 5), goldMat, [sx, sy, sz], [1, 1, 0.4]);
    }
  } else {
    add(new THREE.BoxGeometry(0.76, 0.62, 0.16), slabMat, [0, 0.32, -0.02], [1, 1, 1], [0, 0, -0.04]);
    const spine = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.29, 0.24, 0.08), new THREE.Vector3(-0.12, 0.35, 0.09),
      new THREE.Vector3(0.08, 0.36, 0.09), new THREE.Vector3(0.22, 0.48, 0.09),
    ]);
    add(new THREE.TubeGeometry(spine, 16, 0.026, 6, false), ivoryMat);
    for (let i = 0; i < 4; i++) {
      add(new THREE.CapsuleGeometry(0.016, 0.13, 4, 5), ivoryMat, [-0.11 + i * 0.065, 0.28, 0.09], [1, 1, 0.6], [0, 0, 0.14]);
    }
    add(new THREE.SphereGeometry(0.065, 8, 6), ivoryMat, [0.25, 0.51, 0.09], [1.2, 0.85, 0.65]);
  }

  const beamMat = ownMaterial(createBeamMaterial());
  const beam = new THREE.Mesh(g(new THREE.CylinderGeometry(0.55, 0.28, 3.2, 16, 1, true)), beamMat);
  beam.position.set(0, 1.55, 0.02);
  beam.visible = false;
  beam.renderOrder = 8;
  root.add(beam);

  let revealAge = -1;
  let found = false;
  let pokeAge = -1;

  const isFlatSlab = ['ammonite', 'trilobite', 'footprint', 'leaf', 'skeleton'].includes(kind);

  return {
    root,
    display,
    kind,
    get found() { return found; },
    reveal() {
      found = true;
      revealAge = 0;
      beam.visible = true;
    },
    poke() {
      pokeAge = 0;
    },
    reset() {
      found = false;
      revealAge = -1;
      pokeAge = -1;
      beam.visible = false;
      beamMat.uniforms.uOpacity.value = 0;
      display.position.set(0, 0, 0);
      display.rotation.set(0, 0, 0);
      display.scale.setScalar(1);
    },
    update(time, dt, calm = false) {
      if (calm) {
        display.position.y = found ? 0.32 : 0;
        display.rotation.y = 0;
        beam.visible = false;
        return;
      }
      const hover = Math.sin(time * 2.1 + root.position.x) * 0.035;
      let lift = hover;
      let spin = Math.sin(time * 1.1 + root.position.x) * 0.12;
      let scale = 1;
      if (revealAge >= 0) {
        revealAge += dt;
        const rise = THREE.MathUtils.smoothstep(revealAge, 0, 0.55);
        const hold = revealAge < 2.2 ? 1 : Math.max(0, 1 - (revealAge - 2.2) / 0.75);
        lift = rise * hold * 1.15 + hover + (found ? 0.16 : 0);
        spin = revealAge * 3.8 * hold + Math.sin(time * 1.4) * 0.2;
        scale = 1 + rise * hold * 0.48;
        beam.visible = hold > 0.02;
        beamMat.uniforms.uOpacity.value = rise * hold * 0.52;
        beamMat.uniforms.uTime.value = time;
        if (revealAge > 3.1) { revealAge = -1; beam.visible = false; }
      } else if (found) {
        lift = 0.16 + hover * 1.25;
        spin = isFlatSlab ? Math.sin(time * 1.45 + root.position.x) * 0.42 : time * 0.9;
      }
      if (pokeAge >= 0) {
        pokeAge += dt;
        const p = Math.min(1, pokeAge / 0.55);
        const bounce = Math.sin(p * Math.PI);
        lift += bounce * 0.34;
        spin += p * Math.PI * 2;
        scale *= 1 + bounce * 0.22;
        if (p >= 1) pokeAge = -1;
      }
      display.position.y = lift;
      display.rotation.y = spin;
      display.scale.setScalar(scale);
    },
  };
}

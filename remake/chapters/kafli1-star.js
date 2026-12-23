// The first invitation. The five-pointed medallion in the book, cut in honey
// coloured glass. Geometry, glints and music all use the chapter clock.
import * as THREE from 'three';
import { glints, run } from '../world/props/sparkles.js';

const TAU = Math.PI * 2;
export const STAR_RISE = { height: 2.76, seconds: 1.68 };
const smooth = (t, a, b) => THREE.MathUtils.smoothstep(t, a, b);

function jewel() {
  // Round the tips and valleys, then connect concentric bevels. Vertices at a
  // facet's edge are independent so the colour breaks sharply along the cut.
  const path = new THREE.Shape();
  const corners = Array.from({ length: 10 }, (_, i) => {
    const a = i * Math.PI / 5;
    return new THREE.Vector2(-Math.sin(a), Math.cos(a)).multiplyScalar(i % 2 ? 0.53 : 1);
  });
  corners.forEach((v, i) => {
    const p = v.clone().lerp(corners[(i + 9) % 10], 0.13);
    const q = v.clone().lerp(corners[(i + 1) % 10], 0.13);
    if (!i) path.moveTo(p.x, p.y);
    else path.lineTo(p.x, p.y);
    path.quadraticCurveTo(v.x, v.y, q.x, q.y);
  });
  const outline = path.getPoints(4);
  const position = [], colour = [];
  function vertex(p, r, z, tint) {
    position.push(p.x * r, p.y * r, z);
    colour.push(tint.r, tint.g, tint.b);
  }
  function band(outer, z0, inner, z1, a, b, shine) {
    for (let i = 0; i < outline.length; i++) {
      const p = outline[i], q = outline[(i + 1) % outline.length];
      const light = new THREE.Vector2(q.y - p.y, p.x - q.x).normalize();
      const f = THREE.MathUtils.clamp(0.52 + 0.49 * light.y - 0.32 * light.x, 0, 1);
      const tint = new THREE.Color(a).lerp(new THREE.Color(b), f);
      const edge = new THREE.Color(shine ?? a).lerp(tint, shine ? 0.27 : 1);
      vertex(p, outer, z0, tint); vertex(q, outer, z0, tint); vertex(p, inner, z1, edge);
      vertex(q, outer, z0, tint); vertex(q, inner, z1, edge); vertex(p, inner, z1, edge);
    }
  }
  band(1, -0.105, 1, 0.105, '#8e3617', '#ffa817');
  for (const sign of [-1, 1]) {
    const start = position.length;
    band(1, 0.105 * sign, 0.95, 0.15 * sign, '#9d4109', '#ec9b0a');
    band(0.95, 0.15 * sign, 0.78, 0.206 * sign, '#ef7511', '#fffeca', '#ffd21a');
    band(0.78, 0.206 * sign, 0.47, 0.27 * sign, '#ffb900', '#ffed51', '#ffe65b');
    band(0.47, 0.27 * sign, 0.40, 0.285 * sign, '#f4a91d', '#fffcc0');
    band(0.40, 0.285 * sign, 0, 0.355 * sign, '#fff3a7', '#fffde3', '#ffffff');
    if (sign < 0) {
      for (let i = start; i < position.length; i += 9) {
        for (const attr of [position, colour]) for (let j = i; j < i + 3; j++) {
          [attr[j], attr[j + 3]] = [attr[j + 3], attr[j]];
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  return geo;
}

const vertex = `
  varying vec2 vPoint;
  void main() {
    vPoint = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }`;

// Backlight with a soft violet fringe against the bright dawn. Two chasing
// arcs break into little four-point sparks as the star comes to rest.
const halo = `
  uniform float uAge;
  uniform float uMotion;
  uniform float uWater;
  uniform float uLeaf;
  varying vec2 vPoint;
  void main() {
    vec2 p = vPoint;
    float r = length(p);
    float a = atan(p.y, p.x);
    float t = uAge * uMotion;
    float ray = pow(max(0., cos(12. * a + t * 1.35)), 5.) * .57
              + pow(max(0., sin(7. * a - t * 1.15)), 8.) * .52;
    float fog = 1. - smoothstep(.44, 2.45, r);
    float light = 1. - smoothstep(.48, 1.58, r);
    vec3 col = mix(vec3(.29,.15,.61), vec3(1.,.46,.036), light);
    col = mix(col, mix(vec3(.86,.12,.15), vec3(1.,.35,.04), light), uLeaf);
    col = mix(col, mix(vec3(.12,.43,.77), vec3(.45,.94,1.), light), uWater);
    float alpha = fog * (.42 + .48 * light);
    float shine = ray * (1. - smoothstep(.66, 2.14, r)) * .78;
    float ring = 1.18 + .066 * sin(t * 3.2);
    float orbit = 1. - smoothstep(.003,.026,abs(r-ring));
    shine += orbit * smoothstep(-.4,.74,cos(a*2.-t*3.1)) * .79;
    float pop = clamp((t - .85) * 1.18, 0., 1.);
    shine += (1. - smoothstep(.012,.057,abs(r-.4-1.79*pop))) * (1.-pop) * smoothstep(0.,.16,pop);
    float stars = 0.;
    for (int i=0; i<10; i++) {
      float n = float(i);
      float ang = n*.62832 + t * (.45 + .22 * mod(n,2.));
      vec2 q = abs(p - vec2(cos(ang),sin(ang)) * (1.27+.24*sin(n*16.+t*2.7)));
      q.x *= 1.24;
      float size = .098 + .077*cos(t*5. + n*10.);
      stars += 1. - smoothstep(.012,size+.02,length(q)+5.*min(q.x,q.y));
    }
    shine = clamp(shine + stars,0.,1.);
    col = mix(col, mix(vec3(1.,.93,.48), vec3(.83,1.,1.), uWater), shine);
    gl_FragColor = vec4(col, max(alpha,shine));
    #include <colorspace_fragment>
  }`;

export function createFirstStar({ from, camera, reduced = false, water = false, leaf = false }) {
  const object = new THREE.Group();
  object.name = 'FirstStar';
  const origin = from.clone();
  const gem = new THREE.Mesh(jewel(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false }));
  const time = { value: 0 };
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.ShaderMaterial({
    uniforms: { uAge: time, uMotion: { value: reduced ? 0 : 1 }, uLeaf: { value: leaf ? 1 : 0 }, uWater: { value: water ? 1 : 0 } },
    vertexShader: vertex, fragmentShader: halo, depthWrite: false, transparent: true, toneMapped: false,
  }));
  glow.position.z = -0.55;
  glow.renderOrder = 10;
  object.add(glow, gem);
  function at(age) {
    const t = reduced ? 0 : age;
    time.value = age;
    const rise = smooth(age, 0, STAR_RISE.seconds);
    object.quaternion.copy(camera.quaternion);
    object.position.copy(origin);
    object.position.y += rise * (STAR_RISE.height + 0.093 * Math.sin(t * 3.56));
    const reveal = smooth(age, 0, 1.04);
    const pulse = 1 + 0.036 * Math.sin(t * 4.86) + 0.15 * Math.exp(-(((t - 1.1) / 0.18) ** 2));
    object.scale.setScalar((0.08 + 1.02 * reveal) * pulse);
    gem.rotation.set(-0.09 * Math.cos(t * 2.1),
      TAU * smooth(t, 0.05, 1.04) + 0.37 * Math.sin(t * 2.86), 0.12 * Math.sin(t * 2.25));
  }
  at(0);
  return {
    object, point: object.position, at,
    dispose() {
      gem.geometry.dispose(); gem.material.dispose();
      glow.geometry.dispose(); glow.material.dispose();
    },
  };
}

/** The star, whichever chapter's it is, for that chapter's stand-ins (engine/stand-ins.js). */
export const starKinds = () => [createFirstStar({ from: new THREE.Vector3(), camera: new THREE.Object3D() }).object];

export function firstStar({ s, world, reduced, magic }) {
  const { camera } = world;
  return {
    create: ({ from }) => createFirstStar({ from, camera, reduced }),
    radius: 1.23,
    trail: !reduced,
    collect(point) {
      magic?.claim(point);
      s.sfx('starClaim');
      if (reduced) return;
      const count = 42;
      const set = glints(world, {
        count, life: 0.84, size: 0.49, spread: 0.85, fall: 0.68, seed: 'honey star',
        colour: '#ffb718', look: { core: '#fff8ae', blending: THREE.NormalBlending, vary: 1, swirl: 0.45 },
      });
      const p = new THREE.Vector3();
      for (let i = 0; i < count; i++) {
        const a = TAU * i / count;
        p.set(Math.cos(a), Math.sin(a), 0).applyQuaternion(camera.quaternion)
          .multiplyScalar(0.62 + 0.74 * (i % 3)).add(point).toArray(set.position, i * 3);
        set.birth[i] = 0.065 * (i % 3);
      }
      run(world, set, 1, 'star shower');
    },
    land: () => s.sfx('journal'),
  };
}

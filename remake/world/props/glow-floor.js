import * as THREE from 'three';
import { buildSmallBloom } from './glow-flower.js';
import { FLOOR } from '../../chapters/hatid-route.js';

// A dance floor of glow flowers (the festival's party, spec 6: "glóblómin springa út yfir allan toppinn í bylgju og lýsast upp
// undir hverju fótspori"): the glow flower's own bloom (glow-flower.js buildSmallBloom: its petals, its colours, 15 triangles),
// small and many, in one instanced mesh and one draw call. A flower is a bud until the wave of `open` has passed it, then springs
// open (a little past open and back); the light of the open ones is one common pulse plus a pool under each foot. Everything is
// uniforms: set() writes nothing a flower at a time, so a frame of the party costs the same whatever it does.
//
//   const floor = createGlowFloor(world, { count, radius, heightAt, keep: [{ at: [x, z], r }], seed, from: [x, z], size });
//                 (from: where the wave of `open` starts, [0, 0] the middle as made; size: the blooms' size, rest and own: how much of
//                 their own colours they show under no light and a light of 1 brings; FLOOR_LOOK's as made)
//   floor.set({ open: 12, pulse: 0.6, colour: '#ff5fd2', steps: [[x, z, radius, level], ...] });
//   floor.set({ friends: [[x, z, '#hex'], ...], mix: 0.7, border: 3 }); (each flower in the hue of the friend nearest it, `mix` of
//                 it over `colour`, blended over `border` m where two meet; mix 0 as made)
//   createGlowFloor(world, { ..., hop: true }) and steps of five numbers ([x, z, radius, level, age]): a flower under a step jumps
//                 and turns once round as the step's age goes from 0 to FLOOR_LOOK.hop.length, and settles (without hop it only lights)
//   floor.flower(i) -> { at: [x, y, z], open: 0..1, light, hue, tint, hop, turn }   (what the shader draws for flower i: for a test)
//   floor.spots     -> [[x, y, z], ...]                       (where each stands)
//   floor.dispose();
//
// Not lit by the scene (no light, no shadow): the floor gives its own light, as the stage's lights do. Its own colours show dim
// (REST) under no light; a light brightens them and adds `colour` on the petals. Fog as everything else.

export const FLOOR_LOOK = {
  size: 1.7, // times the glow flower's own bloom (0.26 m across): about 0.45 m, a few pixels each in the wide shot
  spread: [0.85, 1.15], // each flower's own size, times `size`
  band: 1.5, // metres over which the wave opens a flower: within `open - band` of the middle all are open
  rest: 0.32, // how much of its own colour a flower shows under no light
  own: 0.55, // and how much more of it a light of 1 brings
  tint: 1.1, // how much of `colour` a light of 1 adds on a petal
  bud: 0.3, // the share of the light a bud gives
  steps: 16,
  lift: 0.03, // metres over the ground
  friends: 8, // places whose hues the flowers can take (set's friends: each flower the hue of the nearest)
  border: 3, // metres over which two friends' hues blend where their parts of the floor meet
  hop: { height: 0.4, length: 0.6 }, // a flower under a step (with `hop`): jumps this high (m) and turns once round over this much of a step's age
};

const VERT = /* glsl */`
attribute vec3 aBud;
attribute float aPart;
attribute vec4 aSpot; // x, y, z (the ground), yaw
attribute float aSize;
uniform float uOpen;
uniform vec2 uFrom; // where the wave of open starts
uniform float uBand;
uniform float uPulse;
uniform float uBudShare;
uniform vec4 uSteps[${FLOOR_LOOK.steps}]; // x, z, radius, level
uniform float uStepAge[${FLOOR_LOOK.steps}]; // each step's age (a fifth number a step may carry)
uniform vec2 uHop; // height (0: no hop, as made), length in a step's age
uniform vec4 uFriends[${FLOOR_LOOK.friends}]; // x, z, on (1 or 0)
uniform vec3 uHues[${FLOOR_LOOK.friends}];
uniform vec3 uColour;
uniform float uMix; // how much of the nearest friend's hue over uColour (0: uColour alone, as made)
uniform float uBorder;
varying vec3 vTint;
varying vec3 vColour;
varying float vLight;
varying float vPart;
#include <common>
#include <fog_pars_vertex>
void main() {
  float d = distance( aSpot.xz, uFrom );
  float o = clamp( ( uOpen - d ) / uBand, 0.0, 1.0 );
  // springs open: a little past open, and back (ease out with an overshoot)
  float k = o - 1.0;
  float spring = 1.0 + 2.70158 * k * k * k + 1.70158 * k * k;
  vec3 p = mix( aBud, position, spring ) * aSize;
  float steps = 0.0;
  // a hop under a step: the strongest step over it says how far into its jump and turn the flower is
  float best = 0.0, hop = 0.0, turn = 0.0;
  for ( int i = 0; i < ${FLOOR_LOOK.steps}; i++ ) {
    vec4 st = uSteps[ i ];
    float under = 1.0 - smoothstep( 0.5 * st.z, st.z, distance( aSpot.xz, st.xy ) );
    steps += st.w * under;
    if ( uHop.x > 0.0 && st.w > 0.0 && under > best ) {
      best = under;
      float u = clamp( uStepAge[ i ] / uHop.y, 0.0, 1.0 );
      hop = under * sin( 3.14159265 * u );
      turn = 6.28318531 * u * u * ( 3.0 - 2.0 * u );
    }
  }
  float c = cos( aSpot.w + turn * o ), s = sin( aSpot.w + turn * o );
  vec3 w = vec3( p.x * c - p.z * s, p.y + hop * o * uHop.x, p.x * s + p.z * c ) + aSpot.xyz;
  vLight = ( uPulse + steps ) * mix( uBudShare, 1.0, o );
  // the hue of the nearest friend, blended with the next nearest's over uBorder metres where their parts meet
  float d1 = 1e9, d2 = 1e9;
  vec3 h1 = uColour, h2 = uColour;
  for ( int i = 0; i < ${FLOOR_LOOK.friends}; i++ ) {
    if ( uFriends[ i ].z < 0.5 ) continue;
    float d = distance( aSpot.xz, uFriends[ i ].xy );
    if ( d < d1 ) { d2 = d1; h2 = h1; d1 = d; h1 = uHues[ i ]; }
    else if ( d < d2 ) { d2 = d; h2 = uHues[ i ]; }
  }
  vec3 hue = mix( h2, h1, 0.5 + 0.5 * smoothstep( 0.0, uBorder, d2 - d1 ) );
  vTint = mix( uColour, hue, uMix );
  vColour = color;
  vPart = aPart;
  vec4 mvPosition = viewMatrix * vec4( w, 1.0 );
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FRAG = /* glsl */`
varying vec3 vTint; // uColour, or the nearest friend's hue over it (uMix)
uniform float uRest; // FLOOR_LOOK.rest as made
uniform float uOwn; // FLOOR_LOOK.own as made
varying vec3 vColour;
varying float vLight;
varying float vPart;
#include <common>
#include <fog_pars_fragment>
void main() {
  vec3 rgb = vColour * ( uRest + uOwn * vLight ) + vTint * ( vLight * vPart * ${FLOOR_LOOK.tint.toFixed(3)} );
  gl_FragColor = vec4( rgb, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

// A small seeded random (mulberry32): the same seed, the same floor.
function seeded(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GOLDEN = Math.PI * (3 - Math.sqrt(5));
/** `count` places within `radius` of the middle, evenly (a sunflower's spiral, jittered), none in a `keep` disc. */
function placeFlowers(count, radius, keep, random) {
  const kept = (x, z) => keep.some(k => {
    const [kx, kz] = k.at ?? k;
    return Math.hypot(x - kx, z - kz) < (k.r ?? k[2]);
  });
  let n = count;
  for (let tries = 0; tries < 40; tries++) {
    const jitter = seeded(Math.floor(random() * 1e9));
    const spacing = radius * Math.sqrt(Math.PI / n); // about the distance between neighbours
    const out = [];
    for (let i = 0; i < n; i++) {
      const r = radius * Math.sqrt((i + 0.5) / n);
      const a = i * GOLDEN;
      let x = Math.cos(a) * r + (jitter() - 0.5) * spacing * 0.5;
      let z = Math.sin(a) * r + (jitter() - 0.5) * spacing * 0.5;
      const d = Math.hypot(x, z);
      if (d > radius) { x *= radius / d; z *= radius / d; }
      if (!kept(x, z)) out.push([x, z]);
    }
    if (out.length >= count) return out.slice(0, count);
    n += count - out.length;
  }
  throw new Error(`A glow floor of ${count} flowers does not fit in ${radius} m outside its keep discs`);
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * The floor: `count` flowers within `radius` m of the top's middle ([0, 0]), each on `heightAt(x, z)`, none inside a `keep` disc
 * ({ at: [x, z], r } or [x, z, r]: the stage's stones). In world.scene. As made: all buds, no light, `colour` white.
 */
// Keep the clock, the feet and the palette common to both batches. Only
// blooms within reach of the dancers need a rounded cup and stamens.
function openFlower(model) {
  const shape = new THREE.BufferGeometry();
  const p = [], bud = [], colours = [], parts = [];
  for (let i=0; i<model.x.length; i+=3) {
    const x = model.x[i] * .302, z = model.x[i+2] * .302;
    const h = (model.x[i+1]-model.floor) * .27;
    const r = Math.hypot(x, z);
    const edge = THREE.MathUtils.smoothstep(r, .025, .134);
    const fold = 1 - edge*.72;
    p.push(x, h, z);
    bud.push(x*fold, h*.61 + r*.68, z*fold);
    parts.push(.05 + edge*.94);
    const [red, green, blue] = model.rgb.subarray(i, i+3);
    colours.push(red, green * (.93 + .23*(1-edge)), blue * (.37 + .63*edge));
  }
  shape.setIndex(new THREE.BufferAttribute(model.index.slice(),1));
  for (const [key, values] of Object.entries({ position:p, aBud:bud, color:colours, aPart:parts })) {
    shape.setAttribute(key, new THREE.Float32BufferAttribute(values, key === 'aPart' ? 1 : 3));
  }
  return shape;
}

export function createGlowFloor(world, { count = FLOOR.count, radius = FLOOR.radius, heightAt, keep = [], seed = 6, from = [0, 0], size: bloomSize = FLOOR_LOOK.size, rest = FLOOR_LOOK.rest, own = FLOOR_LOOK.own, hop: hops = false, focus = [] } = {}) {
  const groundAt = heightAt ?? world.heightAt ?? world.forest?.heightAt ?? (() => 0);
  if (!(count > 0) || !(radius > 0)) throw new TypeError(`A glow floor needs flowers and room: ${count} in ${radius} m`);
  const random = seeded(seed);
  const places = placeFlowers(count, radius, keep, random);
  const spots = places.map(([x, z]) => [x, groundAt(x, z) + FLOOR_LOOK.lift, z]);

  const bloom = buildSmallBloom(random);
  const lite = world.q?.name === 'low';
  const model = world.forestModels?.get('glostjarna')?.[lite ? 2 : 1];
  const order = spots.map((_,i) => i);
  let near = [];
  if (model && focus.length) {
    const dist = spots.map(([x,,z]) => Math.min(...focus.map(([a,b]) => Math.hypot(x-a,z-b))));
    order.sort((a,b) => dist[a]-dist[b]);
    near = order.splice(0, Math.min(lite ? 18 : 34, count-1));
    const {position, aPart} = bloom.attributes;
    for (let i=0; i<position.count; i++) {
      position.setY(i, position.getY(i) * .68);
      aPart.setX(i, aPart.getX(i) * .70);
    }
  }
  const spot = new Float32Array(count * 4), size = new Float32Array(count);
  spots.forEach(([x, y, z], i) => {
    spot.set([x, y, z, random() * Math.PI * 2], i * 4);
    size[i] = bloomSize * (FLOOR_LOOK.spread[0] + (FLOOR_LOOK.spread[1] - FLOOR_LOOK.spread[0]) * random());
  });
  const high = Math.max(...spots.map(s => s[1])), low = Math.min(...spots.map(s => s[1]));
  const sphere = new THREE.Sphere(new THREE.Vector3(0, (high + low) / 2, 0), Math.hypot(radius + 1, high - low + 1));

  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    uOpen: { value: 0 },
    uFrom: { value: new THREE.Vector2(from[0], from[1]) },
    uBand: { value: FLOOR_LOOK.band },
    uPulse: { value: 0 },
    uBudShare: { value: FLOOR_LOOK.bud },
    uColour: { value: new THREE.Color(1, 1, 1) },
    uRest: { value: rest },
    uOwn: { value: own },
    uSteps: { value: Array.from({ length: FLOOR_LOOK.steps }, () => new THREE.Vector4(0, 0, 1, 0)) },
    uStepAge: { value: new Array(FLOOR_LOOK.steps).fill(0) },
    uHop: { value: new THREE.Vector2(hops ? FLOOR_LOOK.hop.height : 0, FLOOR_LOOK.hop.length) },
    uFriends: { value: Array.from({ length: FLOOR_LOOK.friends }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uHues: { value: Array.from({ length: FLOOR_LOOK.friends }, () => new THREE.Color(1, 1, 1)) },
    uMix: { value: 0 },
    uBorder: { value: FLOOR_LOOK.border },
  };
  function batch(indices, shape, name) {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = shape.index;
    for (const key of ['position','aBud','color','aPart']) geometry.setAttribute(key, shape.getAttribute(key));
    const places = new Float32Array(indices.length*4);
    indices.forEach((i,j) => places.set(spot.subarray(4*i,4*i+4),4*j));
    geometry.setAttribute('aSpot', new THREE.InstancedBufferAttribute(places, 4));
    geometry.setAttribute('aSize', new THREE.InstancedBufferAttribute(Float32Array.from(indices, i => size[i]), 1));
    geometry.instanceCount = indices.length;
    geometry.boundingSphere = sphere;
    const obj = new THREE.Mesh(geometry,material);
    obj.name = name;
    world.scene?.add(obj);
    return obj;
  }
  const material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, vertexColors: true, fog: true, side: THREE.DoubleSide });
  material.name = 'glow floor';
  const mesh = batch(order, bloom, 'Glow floor');
  const meshes = [mesh];
  if (near.length) meshes.push(batch(near, openFlower(model), 'Stage star flowers'));

  function set({ open, pulse, colour, steps, friends, mix, border } = {}) {
    if (open !== undefined) uniforms.uOpen.value = Math.max(0, open);
    if (pulse !== undefined) uniforms.uPulse.value = Math.max(0, pulse);
    if (colour !== undefined) uniforms.uColour.value.set(colour);
    if (steps !== undefined) {
      uniforms.uSteps.value.forEach((v, k) => {
        const st = steps[k];
        if (st) v.set(st[0], st[1], Math.max(0.05, st[2]), Math.max(0, st[3]));
        else v.set(0, 0, 1, 0);
        uniforms.uStepAge.value[k] = Math.max(0, st?.[4] ?? 0);
      });
    }
    if (friends !== undefined) {
      uniforms.uFriends.value.forEach((v, k) => {
        const f = friends[k];
        if (f) { v.set(f[0], f[1], 1, 0); uniforms.uHues.value[k].set(f[2]); } else v.set(0, 0, 0, 0);
      });
    }
    if (mix !== undefined) uniforms.uMix.value = Math.min(1, Math.max(0, mix));
    if (border !== undefined) uniforms.uBorder.value = Math.max(0.01, border);
  }

  /** The friends' hue at (x, z) as the shader works it out (THREE.Color, linear), and the tint over it (uColour mixed in). */
  function hueAt(x, z) {
    let d1 = Infinity, d2 = Infinity;
    let h1 = uniforms.uColour.value, h2 = uniforms.uColour.value;
    uniforms.uFriends.value.forEach((f, k) => {
      if (f.z < 0.5) return;
      const d = Math.hypot(x - f.x, z - f.y);
      if (d < d1) { d2 = d1; h2 = h1; d1 = d; h1 = uniforms.uHues.value[k]; } else if (d < d2) { d2 = d; h2 = uniforms.uHues.value[k]; }
    });
    const hue = h2.clone().lerp(h1, 0.5 + 0.5 * smooth(0, uniforms.uBorder.value, d2 - d1));
    return { hue, tint: uniforms.uColour.value.clone().lerp(hue, uniforms.uMix.value) };
  }

  /** What the shader draws for flower `i`: how open it is (0 a bud, 1 open) and its light (the pulse and the pools under it). */
  function flower(i) {
    const [x, y, z] = spots[i];
    const d = Math.hypot(x - uniforms.uFrom.value.x, z - uniforms.uFrom.value.y);
    const open = Math.min(1, Math.max(0, (uniforms.uOpen.value - d) / uniforms.uBand.value));
    let steps = 0;
    let best = 0, hop = 0, turn = 0;
    uniforms.uSteps.value.forEach((st, k) => {
      const under = 1 - smooth(0.5 * st.z, st.z, Math.hypot(x - st.x, z - st.y));
      steps += st.w * under;
      if (uniforms.uHop.value.x > 0 && st.w > 0 && under > best) {
        best = under;
        const u = Math.min(1, Math.max(0, uniforms.uStepAge.value[k] / uniforms.uHop.value.y));
        hop = u >= 1 ? 0 : under * Math.sin(Math.PI * u);
        turn = Math.PI * 2 * u * u * (3 - 2 * u);
      }
    });
    hop *= open * uniforms.uHop.value.x;
    turn *= open;
    const light = (uniforms.uPulse.value + steps) * (FLOOR_LOOK.bud + (1 - FLOOR_LOOK.bud) * open);
    const { hue, tint } = hueAt(x, z);
    return { at: [x, y, z], open, light, hue: `#${hue.getHexString()}`, tint: `#${tint.getHexString()}`, hop, turn };
  }

  return {
    mesh, meshes, spots, set, flower,
    triangles: meshes.reduce((sum,o) => sum + o.geometry.index.count/3 * o.geometry.instanceCount, 0),
    dispose() {
      for (const o of meshes) {
        o.removeFromParent();
        o.geometry.dispose();
      }
      material.dispose();
    },
  };
}

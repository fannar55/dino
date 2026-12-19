// The shadow in the last wisp is cast by the two actual animated figures.
// The projection sees just their skins, from the side, in a small depthless
// pass. No other character, including Mosi, can obscure the waving hand.
import * as T from 'three';

const V = T.Vector3;
const ease = T.MathUtils.smoothstep;
const colour = hex => new T.Color(hex);

function skyline(group, at) {
  const positions = [], colours = [];
  const centre = new V(...at);
  const point = (angle, distance, y) => [centre.x + distance * Math.cos(angle), y, centre.z + distance * Math.sin(angle)];
  function face(a, b, d, colour, alpha) {
    positions.push(...a, ...b, ...d);
    for (const p of [a, b, d]) colours.push(colour.r, colour.g, colour.b, alpha * ease(p[1], -4, 6));
  }
  // A range of ridges, each with a lit cap, a darker west face and a foot
  // that disappears into the sea of clouds. Leave gaps for the far horizon.
  for (let i = 0; i < 17; i++) {
    const angle = i * Math.PI * 2 / 17;
    const r = 196 + (i * 43 % 117);
    const h = 9 + (i * 7 % 14) + 4 * Math.sin(4 * i);
    const peak = point(angle, r, h);
    const shoulder = point(angle + .038, r - 4, h * .76);
    const a = point(angle - .15, r, -5), b = point(angle - .025, r - 25, -5);
    const d = point(angle + .115, r, -5);
    const c = point(angle - .018, r - 5, h * .71);
    const left = point(angle - .031, r, h * .84);
    face(a, left, c, colour(0xb8817c), .94);
    face(a, c, b, colour(0xb8817c), .94);
    face(left, peak, c, colour(0xffddb4), .94);
    face(b, c, peak, colour(0x6a587b), .9);
    face(b, peak, shoulder, colour(0x6a587b), .9);
    face(b, shoulder, d, colour(0x867193), .9);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colours, 4));
  const crags = new T.Mesh(geo, new T.MeshBasicMaterial({
    side: T.DoubleSide, vertexColors: true, transparent: true, depthWrite: false, fog: false,
  }));
  crags.name = 'Tindar yfir skýjum';
  crags.renderOrder = -3;
  group.add(crags);
  return crags;
}

function shadowPass(c) {
  const { renderer } = c.world;
  const ink = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide, depthTest: false, depthWrite: false });
  const rt = new T.WebGLRenderTarget(256, 256, { depthBuffer: false, stencilBuffer: false });
  const projection = new T.Scene();
  projection.background = new T.Color(0);
  const copies = [];
  for (const actor of [c.gramedla.raw, c.egill.raw]) {
    actor.root.traverse(source => {
      if (!source.isSkinnedMesh) return;
      const mesh = new T.SkinnedMesh(source.geometry, ink);
      mesh.bind(source.skeleton, source.bindMatrix);
      mesh.matrixAutoUpdate = mesh.frustumCulled = false;
      projection.add(mesh);
      copies.push([mesh, source]);
    });
  }
  const cam = new T.OrthographicCamera(-7.65,7.65,7.65,-7.65,.1,64);
  const side = new V(), anchor = new V();
  let last = -Infinity;
  return {
    map: rt.texture,
    draw(t) {
      if (t - last < (c.s.seeking ? .15 : 1 / 24)) return;
      last = t;
      const her = c.gramedla.raw.root;
      her.updateMatrixWorld(true);
      c.egill.raw.root.updateMatrixWorld(true);
      anchor.copy(her.position);
      side.copy(c.gramedla.raw.headPosition(side)).sub(anchor).setY(0).normalize();
      anchor.addScaledVector(side, .45);
      anchor.y += 3.9;
      cam.position.copy(anchor).add(new V(-side.z,0,side.x).multiplyScalar(23));
      cam.lookAt(anchor);
      for (const [mesh, source] of copies) {
        mesh.matrix.copy(source.matrixWorld);
        mesh.visible = source.visible;
      }
      const previous = renderer.getRenderTarget();
      try {
        renderer.setRenderTarget(rt);
        renderer.render(projection, cam);
      } finally {
        renderer.setRenderTarget(previous);
      }
    },
    dispose() { rt.dispose(); ink.dispose(); projection.clear(); },
  };
}

const fragmentShader = `
  uniform float weight, age;
  uniform sampler2D castMap;
  varying vec2 v;
  float puff(vec2 p, vec2 centre, vec2 radius) {
    return 1.0 - smoothstep(.44,1.,length((p-centre)/radius));
  }
  void main() {
    vec2 p = v - .5;
    float r = length(p);
    vec2 w = p + .009*vec2(sin(29.*p.y+age),sin(32.*p.x+age));
    float density = puff(w,vec2(0.),vec2(.48,.412));
    density = max(density, puff(w,vec2(-.157,-.052),vec2(.31,.28)));
    density = max(density, puff(w,vec2(.204,-.061),vec2(.267,.27)));
    density = max(density, puff(w,vec2(.09,.125),vec2(.237,.274)));
    vec2 a = p*1.36 + .5;
    float shade = 0.;
    for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)
      shade += texture2D(castMap,clamp(a+.005*vec2(float(k),float(j)),0.,1.)).r/9.;
    vec3 mist = mix(vec3(.69,.495,.565),vec3(1.,.823,.648),smoothstep(-.28,.25,w.y));
    vec3 halo = .5+.5*cos(vec3(0.,2.1,4.2)+123.*(.31-r));
    mist += halo * (.56*exp(-pow(abs(r-.298)*38.,2.))+.18*exp(-pow(abs(r-.355)*60.,2.)));
    mist = mix(mist,vec3(.132,.082,.191),.69*shade);
    gl_FragColor = vec4(mist,density*weight);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function cloudShadow(c, shot) {
  const { world, s } = c;
  if (!world.renderer?.setRenderTarget || !world.scene?.add || !world.effects?.add) return null;
  const group = new T.Group();
  group.name = 'Regnbogabaugur';
  const peaks = skyline(group, shot.position);
  const shadow = shadowPass(c);
  const mist = new T.Mesh(new T.PlaneGeometry(1,1), new T.ShaderMaterial({
    uniforms: { weight: { value: 0 }, age: { value: 0 }, castMap: { value: shadow.map } },
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 v; void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader,
  }));
  const position = new V(...shot.position), direction = new V(...shot.target).sub(position).normalize();
  const right = direction.clone().cross(new V(0,1,0)).normalize();
  const up = right.clone().cross(direction).normalize();
  const start = s.time;
  mist.lookAt(direction.clone().negate());
  // The cloud deck draws at 10 and the wisps at the rim at 11.
  mist.renderOrder = 12;
  mist.frustumCulled = false;
  group.add(mist);
  world.scene.add(group);
  let stopped = false;
  const release = () => {
    if (!mist.parent) return;
    mist.removeFromParent();
    mist.geometry.dispose();
    mist.material.dispose();
    shadow.dispose();
  };
  world.effects.add({
    label: 'Skugginn á skýinu',
    update() {
      const t = s.time - start;
      if (stopped || t > 6 || c.shotLabel !== 'above_clouds') { release(); return false; }
      mist.material.uniforms.weight.value = .94 * ease(t,.12,1.25) * (1 - ease(t,4.63,6));
      mist.material.uniforms.age.value = c.reduced ? 0 : t * .65;
      shadow.draw(t);
      return true;
    },
  });
  // The director widens the vertical field of view on an upright phone.
  // Place the mist with that final projection, including on a resize.
  mist.onBeforeRender = (_renderer, _scene, camera) => {
    const a = Math.min(1.86, camera.aspect), tall = a < 1;
    const h = 2 * 46 / camera.projectionMatrix.elements[5];
    mist.scale.setScalar(h * Math.min(.636, a * (tall ? .59 : .43)));
    mist.position.copy(position).addScaledVector(direction,46)
      .addScaledVector(right, -h * a * (tall ? .204 : .272))
      .addScaledVector(up,h * (tall ? .236 : .18));
    mist.updateMatrixWorld();
  };
  return () => {
    stopped = true;
    release();
    group.removeFromParent();
    peaks.geometry.dispose();
    peaks.material.dispose();
  };
}

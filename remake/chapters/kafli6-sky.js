// The shadow in the last wisp is cast by the two actual animated figures.
// The projection sees just their skins, from the side, in a small depthless
// pass. No other character, including Mosi, can obscure the waving hand.
import * as T from 'three';
import { painted } from './kafli5-art.js';

const V = T.Vector3;
const ease = T.MathUtils.smoothstep;
const colour = hex => new T.Color(hex);

const ridges = () => new T.MeshBasicMaterial({
  side: T.DoubleSide, vertexColors: true, transparent: true, depthWrite: false, fog: false,
});

function skyline(group, at, world) {
  const positions = [], colours = [];
  const centre = new V(...at);
  const peakArt=painted(world,'skard',2,[1.34,.87,1.15]);
  const peakSize=world.forestModels?.get('skard')?.[2];
  const v=new V();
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
    if(peakArt && i%3!==1){
      // Reuse the two peaks as distant silhouettes in the same draw as
      // the smaller ridges. Their feet dissolve under the cloud deck.
      const {position:p,color}=peakArt.attributes;
      const width=(i%2===0?73:54)/peakSize.size.x;
      const height=(h+9)/peakSize.size.y;
      for(let j=0;j<peakArt.index.count;j++){
        const index=peakArt.index.getX(j);
        v.fromBufferAttribute(p,index);
        const y=(v.y-peakSize.floor)*height-6;
        const x=v.x*width,z=r+v.z*width;
        positions.push(centre.x+z*Math.cos(angle)-x*Math.sin(angle),y,centre.z+z*Math.sin(angle)+x*Math.cos(angle));
        const gold=ease(y,h*.61,h+1);
        colours.push(.085+.32*color.getX(index)+.35*gold,.04+.24*color.getY(index)+.18*gold,
          .12+.29*color.getZ(index)+.082*gold,.91*ease(y,-4,6));
      }
      continue;
    }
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
  peakArt?.dispose();
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colours, 4));
  const crags = new T.Mesh(geo, ridges());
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

const rainbow = castMap => new T.ShaderMaterial({
  uniforms: { weight: { value: 0 }, age: { value: 0 }, castMap: { value: castMap } },
  transparent: true, depthWrite: false,
  vertexShader: `varying vec2 v; void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader,
});
const sunrays = () => new T.ShaderMaterial({
  uniforms:{ sunlight:{value:0} },
  transparent:true, depthWrite:false, depthTest:false, blending:T.AdditiveBlending,
  vertexShader:`varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy*2.,.99,1.); }`,
  fragmentShader:`
      varying vec2 v;
      uniform float sunlight;
      void main(){
        float u=(v.x+.18)/(1.31-v.y);
        float k=0.0;
        for(int i=0;i<5;i++){
          float a=float(i);
          float beam=1.-smoothstep(.0,.034+.016*mod(a,2.),abs(u-(.34+.141*a)));
          k+=beam;
        }
        float weight=sunlight*smoothstep(.22,.96,v.y)*(1.-smoothstep(.62,1.,v.x));
        gl_FragColor=vec4(1.,.764,.436,weight*(.11+.23*k));
      }`,
});

/**
 * The peaks, the ring and the rays below, for the chapter's stand-ins (engine/stand-ins.js). The shadow of the two of them is drawn
 * into a picture of its own, which no stand-in in the scene is, so it is drawn once here.
 */
export function skyKinds(world) {
  if (world.renderer?.setRenderTarget) {
    const raw = name => ({ raw: world.actors.get(name) });
    const shadow = shadowPass({ world, gramedla: raw('gramedla'), egill: raw('egill'), s: { seeking: false } });
    shadow.draw(0);
    shadow.dispose();
  }
  return [[ridges(), { alpha: true }], [rainbow(null)], [sunrays()]];
}

export function cloudShadow(c, shot) {
  const { world, s } = c;
  if (!world.renderer?.setRenderTarget || !world.scene?.add || !world.effects?.add) return null;
  const group = new T.Group();
  group.name = 'Regnbogabaugur';
  const peaks = skyline(group, shot.position,world);
  const shadow = shadowPass(c);
  const mist = new T.Mesh(new T.PlaneGeometry(1,1), rainbow(shadow.map));
  const position = new V(...shot.position), direction = new V(...shot.target).sub(position).normalize();
  const right = direction.clone().cross(new V(0,1,0)).normalize();
  const up = right.clone().cross(direction).normalize();
  const start = s.time;
  mist.lookAt(direction.clone().negate());
  // The cloud deck draws at 10 and the wisps at the rim at 11.
  mist.renderOrder = 12;
  mist.frustumCulled = false;
  group.add(mist);
  const shafts = new T.Mesh(new T.PlaneGeometry(1,1),sunrays());
  shafts.name='Sólargeislar yfir skýjum';
  shafts.frustumCulled=false;
  shafts.renderOrder=13;
  group.add(shafts);
  world.scene.add(group);
  let stopped = false;
  const release = () => {
    if (!mist.parent) return;
    mist.removeFromParent();
    mist.geometry.dispose();
    mist.material.dispose();
    shafts.removeFromParent();
    shafts.geometry.dispose();
    shafts.material.dispose();
    shadow.dispose();
  };
  world.effects.add({
    label: 'Skugginn á skýinu',
    update() {
      const t = s.time - start;
      if (stopped || t > 6 || c.shotLabel !== 'above_clouds') { release(); return false; }
      mist.material.uniforms.weight.value = .94 * ease(t,.12,1.25) * (1 - ease(t,4.63,6));
      mist.material.uniforms.age.value = c.reduced ? 0 : t * .65;
      shafts.material.uniforms.sunlight.value=(c.reduced?.34:.86)*ease(t,.22,1.94)*(1-ease(t,3.8,5.97));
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

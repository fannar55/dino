// Small actions timed to the existing music. Nothing here changes the flight clock or path.
import * as T from 'three';
import { littleSeed, removeArt } from './kafli4-breeze.js';
import { splash } from '../world/props/splash.js';

const { smoothstep: ease, clamp } = T.MathUtils;
const { sin, cos, PI } = Math;
const windowAt = (t,a,b,c,d) => ease(t,a,b)*(1-ease(t,c,d));

const spume = () => new T.MeshBasicMaterial({
  color:0xeeffff,transparent:true,opacity:.54,depthWrite:false,toneMapped:false,
});
/** What the flight shows for a moment, for the chapter's stand-ins (engine/stand-ins.js): the wind in Egill's clothes, the rush at the
 *  edges of the picture, the beads on the lens, the sun through the canopy, the spray under her wings, the log Mosi leaps over. */
export function wakeKinds(world) {
  const lens=new T.Group();
  rush(lens);
  lensSpray(lens,world.camera);
  sunbeams(lens);
  return [
    ...clothesOf(world.actors.get('egill')).map(skin=>[inTheWind(skin.material,{ value:new T.Vector2() }),{ skin }]),
    lens,[spume(),{ crowd:true }],[new T.MeshStandardMaterial({ roughness:.89 })],
  ];
}

// An actor's skin is usually shared. Keep this flutter local to Egill on the saddle.
function clothesOf(actor) {
  const skins=[];
  actor.model.traverse(o => {
    if (o.isSkinnedMesh && o.material?.isMeshStandardMaterial && !o.userData?.followsBody) skins.push(o);
  });
  return skins;
}
function inTheWind(source, air) {
  const cloth = source.clone();
  cloth.customProgramCacheKey = () => source.customProgramCacheKey() + '-vaengir';
  cloth.onBeforeCompile = (shader, renderer) => {
    source.onBeforeCompile(shader, renderer);
    shader.uniforms.uAirflow = air;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uAirflow;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
          float gust = sin(12.0*uAirflow.x + 43.0*position.z + 24.0*position.y);
          float hair = smoothstep(1.0,1.095,position.y);
          float hem = smoothstep(.405,.486,position.y)*(1.-smoothstep(.48,.55,position.y));
          transformed.x -= uAirflow.y*(hair*(.011+.008*gust) + hem*(.003+.003*gust));
          transformed.y += uAirflow.y*.004*gust*hair;`);
  };
  return cloth;
}
function flutter(actor) {
  const air = { value:new T.Vector2() };
  const skins = clothesOf(actor).map(o => ({ o, source:o.material, cloth:inTheWind(o.material,air) }));
  for (const { o, cloth } of skins) o.material = cloth;
  return {
    update(t,speed) { air.value.set(t,speed); },
    dispose() { for (const {o, source, cloth} of skins) { o.material=source; cloth.dispose(); } }
  };
}

// White flickers of reflected sky, confined to the edges of the frame.
function rush(root) {
  const p = [], fade = [];
  for(let i=0;i<34;i++){
    const x=(i%2 ? 1 : -1)*1.04, y=2*((i*.618034)%1)-1;
    const l=.08+.21*(i%7)/7;
    p.push(x,y-.005,0,x*(1-l),y*(1-l),0,x,y+.005,0);
    fade.push(1,0,1);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('strength',new T.Float32BufferAttribute(fade,1));
  const mat=new T.ShaderMaterial({
    uniforms:{ time:{value:0}, gain:{value:0} },
    transparent:true,depthWrite:false,depthTest:false,side:T.DoubleSide,
    vertexShader:`
      attribute float strength;
      varying float glint;
      uniform float time;
      void main(){
        float phase=fract(time*2.7+floor(float(gl_VertexID)/3.)*.39);
        glint=strength*sin(3.14159*phase);
        gl_Position=vec4(position.xy*(.88+.23*phase),0.,1.);
      }`,
    fragmentShader:`
      varying float glint;
      uniform float gain;
      void main(){ gl_FragColor=vec4(1.,.98,.79,glint*gain); }`,
  });
  const mesh=new T.Mesh(geo,mat);
  mesh.name='Hraðinn í jaðri myndarinnar';
  mesh.frustumCulled=false;
  mesh.renderOrder=1100;
  root.add(mesh);
  return t=>{
    const power=windowAt(t,14.4,16.3,22.3,24.5)+windowAt(t,80,81,82.4,83)
      +windowAt(t,86,87,90,90.5)+windowAt(t,111,113,115.9,116.2);
    mesh.visible=power>.01;
    mat.uniforms.gain.value=power*.22;
    mat.uniforms.time.value=t;
  };
}

// Three beads catch the overhead light above the falls. They land a beat
// apart (125 bpm), slip along the edges of the lens and clear before the
// slow crest. One draw call, no full-screen pass or copy of the framebuffer.
export function lensSpray(root, camera) {
  const geometry=new T.BufferGeometry();
  const points=[], beads=[];
  for (const [i,[x,y,radius]] of [[-.67,.62,.042],[.83,.24,.055],[-.56,.31,.071],
    [.62,.73,.021],[-.81,.06,.025],[.84,-.35,.032],[-.32,.82,.025]].entries()) {
    for (const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]) {
      points.push(u,v,i);
      beads.push(x,y,radius);
    }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setAttribute('bead',new T.Float32BufferAttribute(beads,3));
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:false,
    uniforms:{ elapsed:{value:0},aspect:{value:1} },
    vertexShader:`
      attribute vec3 bead;
      uniform float elapsed,aspect;
      varying vec2 p;
      varying float wet;
      void main(){
        float u=clamp((elapsed-mod(position.z*1.5,3.2)*.3)/1.52,0.,1.);
        wet=smoothstep(0.,.07,u)*(1.-smoothstep(.64,1.,u));
        float slide=u*(.32+.68*u);
        vec2 centre=bead.xy+vec2(-.18,-.63)*slide;
        p=position.xy;
        vec2 q=vec2(p.x,p.y*(1.+slide*1.35));
        q.x+=q.y*.24;
        vec2 ratio=vec2(min(1.,1./aspect),min(1.,aspect));
        gl_Position=vec4(centre+q*ratio*bead.z*(.7+.3*wet),0.,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      varying float wet;
      void main(){
        vec2 q=vec2(p.x*(1.+p.y*.24),p.y);
        float d=length(q);
        float rim=smoothstep(.55,.8,d)*(1.-smoothstep(.80,.97,d));
        float gleam=1.-smoothstep(.09,.27,length(q-vec2(-.29,.43)));
        float glow=1.-smoothstep(.0,.45,length(q-vec2(.12,-.55)));
        vec3 tint=mix(vec3(.25,.55,.72),vec3(.99,1.,.96),clamp(gleam*1.7+glow+.7*rim,0.,1.));
        vec3 prism=mix(vec3(.38,.76,1.),vec3(1.,.82,.48),smoothstep(-.4,.4,q.x-q.y));
        tint=mix(tint,prism,rim*.68);
        float a=.14*(1.-smoothstep(.65,.94,d))+.36*rim+.77*gleam+.49*glow;
        gl_FragColor=vec4(tint,wet*a);
      }`,
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Úði á linsunni';
  mesh.frustumCulled=false;
  mesh.renderOrder=1101;
  mesh.visible=false;
  root.add(mesh);
  return t=>{
    const elapsed=t-112.38; // sprayRise in kafli4-shots
    mesh.visible=elapsed>=0 && elapsed<2.48;
    if (!mesh.visible) return;
    material.uniforms.elapsed.value=elapsed;
    material.uniforms.aspect.value=camera.aspect;
  };
}

// Low-cost shafts from the canopy gaps, then a soft fan through the spray.
// Only drawn in these two shots, with no screen texture or depth copy.
function sunbeams(root) {
  const light={value:new T.Vector3()};
  const material=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:false,
    uniforms:{light},
    vertexShader:`
      varying vec2 at;
      void main(){
        at=uv;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader:`
      varying vec2 at;
      uniform vec3 light;
      void main(){
        float d=(at.x-.86+light.x)/(.43+1.-at.y);
        float ray=1.-smoothstep(.0,.115,abs(d+.45));
        ray+=.72*(1.-smoothstep(.0,.037,abs(d+.65)));
        ray+=.46*(1.-smoothstep(.0,.11,abs(d+.86)));
        ray+=.54*(1.-smoothstep(.0,.245,abs(d+.074)));
        float veil=1.-smoothstep(.08,.84,abs(d+.44));
        float power=(.27*veil+ray)*smoothstep(.01,.94,at.y)*light.y;
        gl_FragColor=vec4(1.,.87-light.z*.12,.56-light.z*.21,power);
      }`,
  });
  const rays=new T.Mesh(new T.PlaneGeometry(2,2),material);
  rays.name='Gegnum greinarnar';
  rays.frustumCulled=false;
  rays.visible=false;
  rays.renderOrder=1099;
  root.add(rays);
  return t=>{
    const opening=windowAt(t,14.95,15.84,18.86,20.56);
    const crest=windowAt(t,116.22,116.99,118.06,121.74);
    rays.visible=opening+crest>0;
    if(!rays.visible)return;
    light.value.set(opening*.116*sin(2.42*t)+crest*.055*(t-119),
      opening*(.102-.044*cos((t-15.06)*7.6))+.161*crest,crest);
  };
}

function skim(root, c) {
  const {world,route,flier}=c;
  const foam=new T.InstancedMesh(new T.OctahedronGeometry(1),spume(),100);
  foam.name='Undir vængjunum';
  foam.frustumCulled=false;
  root.add(foam);
  const pivot=new T.Object3D();
  let last=-1;
  return t=>{
    const power=windowAt(t,20.54,21.6,24.4,26.75)+windowAt(t,29.9,30.73,32.14,33.64);
    foam.visible=power>.01;
    if(!foam.visible)return;
    const p=flier.pose.position, head=T.MathUtils.degToRad(flier.heading);
    const fx=cos(head), fz=sin(head);
    for(let i=0;i<foam.count;i++){
      const side=i%2 ? 1 : -1;
      const jet=i%3!==0;
      const u=(i*.618034+t*(jet?1.48:1.04))%1;
      const offset=side*(2.94+1.32*u+.23*cos(i*4.85));
      const trail=u*6.46-.61;
      const x=p.x-fx*trail-fz*offset, z=p.z-fz*trail+fx*offset;
      if (i<2 && t-last>.25) world.forest?.rippleAt?.(x,z,1.08*power);
      const y=route.waterAt(x,z,1);
      const size=y===null?0:power*sin(PI*u);
      pivot.position.set(x,(y??0)+.075+(jet?(.16+.48*sin(i)**2)*size:0),z);
      pivot.rotation.set(0,-head+.19*side,jet?(u-.5)*2:0);
      if(jet) pivot.scale.set(.091,.059,.053);
      else pivot.scale.set(.51,.021,.068).multiplyScalar(.45+.53*sin(i*31.12)**2);
      pivot.scale.multiplyScalar(size);
      pivot.updateMatrix();
      foam.setMatrixAt(i,pivot.matrix);
    }
    foam.instanceMatrix.needsUpdate=true;
    if (t-last>.25) last=t;
  };
}

function crossing(root,c) {
  const {world,route,mosi}=c;
  const [x,z]=route.cameos.bank.path[1];
  const y=route.waterAt(x,z,1)??route.cameos.bank.at[1];
  const bank=new T.Group();
  bank.position.set(x,y+.13,z);
  bank.name='Mosi stekkur yfir trjábol';
  root.add(bank);
  const log=new T.Mesh(new T.CylinderGeometry(.32,.43,6.6,11),new T.MeshStandardMaterial({color:0x78422d}));
  log.rotation.x=PI/2;
  bank.add(log);
  const twig=new T.Mesh(new T.CylinderGeometry(.09,.19,1.13,7),log.material);
  twig.position.set(-.14,.42,-.97);
  twig.rotation.x=-.8;
  bank.add(twig);
  const stone=new T.IcosahedronGeometry(1,1);
  const mats=new Map();
  function part(parent,col,at,scale){
    if (!mats.has(col)) mats.set(col,new T.MeshStandardMaterial({color:col,roughness:.89}));
    const m=new T.Mesh(stone,mats.get(col));
    m.position.set(...at);m.scale.set(...scale);
    parent.add(m);return m;
  }
  part(bank,0xefaf60,[0,0,-3.3],[.38,.38,.03]);
  part(bank,0xc78544,[0,0,-3.34],[.24,.24,.024]);
  for(let j=0;j<6;j++) part(bank,0x829239,[.1*cos(j),.25,-2.62+j*.33],[.31,.19,.28]);
  const lizard=new T.Group();
  bank.add(lizard);
  part(lizard,0xff842a,[0,0,0],[.45,.21,.23]);
  part(lizard,0xffbb33,[.4,.15,0],[.29,.29,.26]);
  const tail=part(lizard,0xff7320,[-.54,-.055,0],[.43,.1,.11]);
  for (const side of [-1,1]){
    part(lizard,0xfff9cd,[.49,.25,side*.18],[.118,.133,.123]);
    part(lizard,0x291e34,[.54,.26,side*.24],[.084,.093,.083]);
    for (const a of [-.22,.22]) part(lizard,0xffae22,[a,-.13,side*.185],[.13,.089,.15]);
  }
  const model=mosi.raw.model;
  let active=false,wet=false,progress=0;
  function leap() {
    model.position.y=1.69*4*progress*(1-progress);
    model.rotation.z=.154*sin(2*PI*progress);
  }
  return t=>{
    bank.visible=t>=57.34&&t<63.1;
    if (!bank.visible) return;
    const k=clamp((t-58.73)/1.31,0,1);
    const hop=clamp((t-60.05)/.71,0,1);
    lizard.position.set(.13-.72*hop,.64+.034*cos(6*t)+.96*sin(PI*hop),-2.57-.39*hop);
    lizard.rotation.z=.19*sin(hop*PI*2);
    tail.rotation.y=.27*cos(7*t);
    if(k>0 && k<1){
      progress=k;
      if(!active)mosi.raw.setOverlay?.(leap);
      active=true;
    } else if (active) {
      mosi.raw.setOverlay?.(null);active=false;
    }
    if (k===1&&!wet) {
      wet=true;
      world.forest?.rippleAt?.(x-2.3,z,1.42);
      if(world.effects)splash(world,new T.Vector3(x-2.3,y,z-.69),{size:1.08,count:48,seed:'Mosi og eðlan'});
    }
  };
}

export function createWake(c) {
  const {world,flier,egill,mosi,riding,reduced}=c;
  if (!world.scene?.add || !egill?.raw.model || !mosi?.raw.model || !riding?.wind) return null;
  const root=new T.Group();
  root.name='Vængir yfir dalnum';
  world.scene.add(root);
  const journal=(world.page??globalThis.document)?.getElementById?.('journal-button');
  journal?.classList?.add('cinematic');
  const wind=riding.wind;
  const air=reduced?null:flutter(egill.raw);
  const edge=reduced?null:rush(root);
  const spray=reduced?null:lensSpray(root,world.camera);
  const sun=reduced?null:sunbeams(root);
  const skimWater=skim(root,c);
  const jump=crossing(root,c);
  const seed=littleSeed();
  root.add(seed);
  const hand=egill.raw.model.getObjectByName('LeftHand');
  seed.visible=false;
  const v=new T.Vector3();
  // Sample the hand after the pose. Even a single frame of delay at speed
  // would leave the seed hovering half a metre behind his fingers.
  let done=false;
  world.effects?.add?.({
    label:'Fræið í lófanum',
    update() {
      if(done) return false;
      if(seed.visible) hand.getWorldPosition(seed.position).add(v);
      return true;
    },
  });
  return {
    update(t) {
      const rate=reduced?.28:1;
      wind.reach=windowAt(t,149.83,151.26,152.68,154.12);
      wind.bank=rate*clamp(flier.bank*.19,-5,5);
      wind.lean=rate*(windowAt(t,13,16,24,27)*4.7+windowAt(t,76,80,92,93)*4+
        windowAt(t,105,109,114,116)*3)-wind.reach*6;
      air?.update(t,ease(flier.speed,1,16));
      edge?.(t);
      spray?.(t);
      sun?.(t);
      skimWater(t);
      jump(t);
      seed.visible=Boolean(hand)&&t>148.9&&t<154.14;
      if(seed.visible){
        // Stay in the rider's frame through the descent, then settle just over his palm.
        const inAir=1-ease(t,149.93,151.6), away=ease(t,152.69,154.13);
        const heading=T.MathUtils.degToRad(flier.heading);
        const a=inAir*.54-away*.98, side=-.37*inAir+.09*away;
        v.set(a*cos(heading)-side*sin(heading),.065+.008*sin(t*9)+
          inAir*(.56+.07*cos(t*6))+.79*away,a*sin(heading)+side*cos(heading));
        seed.scale.setScalar(.43*(1-away)*ease(t,148.9,150.3));
        seed.rotation.set(.19*cos(2*t),2*t,.13*sin(3*t));
      }
    },
    dispose() {
      done=true;
      journal?.classList?.remove('cinematic');
      wind.reach=wind.lean=wind.bank=0;
      egill.raw.setOverlay?.(null);
      air?.dispose();
      mosi.raw.setOverlay?.(null);
      removeArt(root);
    },
  };
}

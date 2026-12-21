// These props have the lifetime of the opening. The playable clearing owns
// its characters separately, so a replay/skip cannot invalidate their maps.
import * as T from 'three';
import { GLTFLoader } from '../../dist/vendor/GLTFLoader.js';
import { grove } from './formali-garden.js';
import { birch } from './birch-leaf.js';
import { FIRST_CHIME, SECOND_CHIME } from './formali-score.js';
import { guide, GATE_Z, STEP } from './formali-gate.js';

export const MODELS = ['raudathak','birki','hurd','sumarblom','risaboli','mavur','leikfang','butterfly'];
const { sin, cos, PI } = Math;
const { smoothstep: ease, clamp } = T.MathUtils;
const v = (x,y,z) => new T.Vector3(x,y,z);
const pulse = (t,a,b,c,d) => ease(t,a,b) - ease(t,c,d);

export const COVER_MODELS = ['stjornudyr','birkibogi','grenitre','ljosker','bokarhorn','bokarband'];
const shared = ['raudathak','birki','sumarblom','butterfly'];

// The book and the warm film can use one copy of the garden. On a return
// visit skip the film-only downloads. A direct film never requests the cover.
export function coverArt(prologue) {
  return openingArt(false, [...(prologue ? MODELS : shared), ...COVER_MODELS]);
}

export async function openingArt(strict=false, models=MODELS) {
  const loader = new GLTFLoader();
  const controller = new AbortController();
  const limit = setTimeout(()=>controller.abort(), strict ? 45000 : 7200);
  const art = {};
  try {
    await Promise.all(models.map(async name=>{
      const dir = name === 'butterfly' ? 'critters' : COVER_MODELS.includes(name) ? 'byrjun' : 'formali';
      const url = new URL('../assets/'+dir+'/'+name+'.glb',import.meta.url);
      try {
        const response = await fetch(url,{signal:controller.signal});
        if (!response.ok) throw Error('HTTP '+response.status);
        const {scene} = await loader.parseAsync(await response.arrayBuffer(), '');
        if (name==='butterfly') {
          if (!['Body','WingL','WingR'].every(id=>scene.getObjectByName(id)?.isMesh)) throw Error('Wings');
          art[name] = scene;
        } else {
          const obj=scene.getObjectByName(name);
          if (!obj?.isMesh || (name==='leikfang' && !obj.geometry.attributes._platerow)) throw Error('Geometry');
          art[name]=obj.removeFromParent();
        }
      } catch (error) {
        if (strict) throw error;
        console.warn('[formáli] '+name, error.message);
      }
    }));
  } finally { clearTimeout(limit); }
  return art;
}

// The gull faces +X. Fold the long wings about the shoulders and lag the
// primary feathers behind the downstroke. Five different phases in one draw.
export function flight(scene,source,reduced) {
  const count=5;
  const flock=grove(scene,source,Array.from({length:count},()=>[0,0,0,1,1,1,0]),{color:0xfff9f2});
  const time={value:0};
  const mat=flock.material;
  const phases = new Float32Array(count);
  for(let i=0;i<count;i++)phases[i]=1.33*i;
  source.geometry.setAttribute('beat',new T.InstancedBufferAttribute(phases,1));
  mat.onBeforeCompile=shader=>{
    shader.uniforms.seconds=time;
    shader.vertexShader='uniform float seconds; attribute float beat;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        float d=abs(position.z);
        float angle=smoothstep(.12,.40,d)*(.14+.55*sin(5.*seconds+beat-.95*d));
        float a=angle*sign(position.z);
        mat2 turn=mat2(cos(a),-sin(a),sin(a),cos(a));
        objectNormal.yz=turn*objectNormal.yz;
      `)
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vec2 hinge=vec2(.055,sign(position.z)*.115);
        transformed.yz=hinge+turn*(position.yz-hinge);
      `);
  };
  flock.frustumCulled=false;
  const bird=new T.Object3D();
  return (t,camera)=>{
    flock.visible=t>=10.5 && t<15;
    if(!flock.visible)return;
    time.value=t*(reduced ? .5:1);
    for(let i=0;i<count;i++){
      const u=t-12.72-i*.24;
      bird.position.set(u*13,3.18+i*.56+.24*sin(t*3+i),-19-i*2.2)
        .applyQuaternion(camera.quaternion).add(camera.position);
      bird.quaternion.copy(camera.quaternion);
      bird.rotateY(-.46-.11*cos(t*1.72+i));
      bird.rotateX(.55+.16*sin(t*1.85+i));
      bird.rotateZ(.09*sin(t*2+i));
      bird.scale.copy(source.scale).multiplyScalar(i?2.54:3.37);
      bird.updateMatrix();
      flock.setMatrixAt(i,bird.matrix);
    }
    flock.instanceMatrix.needsUpdate=true;
  };
}

// The prop reuses only the plate material from the original rig. The game
// still has the full walking character waiting in chapter one.
export function miniature(scene,cast,toy) {
  if(!toy)return null;
  const character=cast.pose('kambedla');
  character.traverse(o=>{if(o.isSkinnedMesh && o.geometry.attributes._platerow)toy.material=o.material;});
  character.visible=false;
  const scale=toy.scale.x*.106/3.7444;
  toy.scale.setScalar(scale);
  toy.visible=false;
  scene.add(toy);
  return {
    pose(palm,yaw,t,plates) {
      cast.pose('kambedla',{plates,rim:.44}).visible=false;
      toy.visible=true;
      toy.position.set(palm.x-.027,palm.y-.001,palm.z+.009);
      toy.rotation.y=-(yaw-99-6*sin(t*2))*PI/180;
    },
    hide(){toy.visible=false;},
    dispose(){toy.removeFromParent();toy.geometry.dispose();}
  };
}

// Keep the visitor in the space Egill is looking at, including tall phones.
// Close to the bell the butterfly must touch the actual gate, in world space.
export function butterflyPosition(t, z, trail) {
  const lead=ease(t,33,38.5), high=ease(t,54,62);
  const base=z-1.08-2.36*lead+sin(t*1.72)*.32;
  const first=pulse(t,31.62,33.2,35.65,36.64);
  return guide(t,v(
    trail(base)+.98*cos(t*1.35)+.14*sin(t*5)-.80*pulse(t,36.4,37.65,40.5,42.1)-.58*first,
    1.43+.23*sin(t*2.77)+high*2.58-.29*first+.41*pulse(t,37,38.6,41,42.4)
      +.64*pulse(t,52.4,53.35,54.89,55.55),
    base+.3*first
  ));
}

export function wingGuide(scene,moth,reduced) {
  if(!moth)return null;
  const left=moth.getObjectByName('WingL'), right=moth.getObjectByName('WingR');
  const material=left.material;
  material.emissiveMap=material.map;
  material.emissive.setHex(0xffb03a);
  material.side=T.DoubleSide;
  material.roughness=.86;
  scene.add(moth);
  return (t,p,camera,size)=>{
    moth.visible=!!p && size>.001;
    if(!moth.visible)return;
    const flap=reduced ? .42:.43+.63*sin(t*24)+.11*sin(t*48);
    left.rotation.x=flap;
    right.rotation.x=-flap;
    moth.position.copy(p);
    moth.quaternion.copy(camera.quaternion);
    moth.rotateZ(1.43+.42*sin(t*1.7));
    moth.rotateX(1.14+.24*sin(t*2.1));
    moth.rotateY(.22*sin(t*1.24));
    moth.scale.setScalar(size/.54);
    material.emissiveIntensity=1.15+.84*pulse(t,42,43.2,44,45);
  };
}

// The string, the little brass star and the threshold are in the same
// coordinates as the garden. The leaf crosses before the boy's right boot.
export function leafPosition(t,pin,gateX,reduced) {
  const k=reduced ? .25:1, breeze=sin(4.3*t)*k;
  const stops=[
    [35.86,pin], [37.82,v(2.92,.88,-2.36)], [39.78,v(2.61,1.30,-3.82)],
    [41.43,v(3.25,1.43,-5.32)], [42.46,v(gateX+.59,1.56,GATE_Z+1.24)],
    [FIRST_CHIME,v(gateX+.67,1.35,GATE_Z+.43)],
    [44.61,v(gateX+.45,1.32,GATE_Z-.86)], [STEP+.04,v(gateX+.68,1.81,GATE_Z-2.1)]
  ];
  let i=1;
  while(i<stops.length-1 && t>stops[i][0])i++;
  const [a,start]=stops[i-1],[b,end]=stops[i], u=clamp((t-a)/(b-a),0,1);
  const p=start.clone().lerp(end,ease(u,0,1));
  const arc=sin(u*PI);
  p.y+=arc*k*(.19+.078*sin(t*4.29));
  p.x+=arc*.12*breeze;
  return p;
}

export function traveller(scene,lights,reduced,gateX) {
  const blade=birch();
  const leaf=blade.mesh;
  scene.add(leaf);
  return (t,pin)=>{
    leaf.visible=t>=15 && t<STEP+.04;
    if(!leaf.visible)return;
    const enter=ease(t,35.86,37.9), fade=1-ease(t,44.77,STEP+.04);
    const magic=ease(t,FIRST_CHIME,SECOND_CHIME);
    const k=reduced ? .18:1;
    const p=leafPosition(t,pin,gateX,reduced);
    leaf.position.copy(p);
    leaf.scale.setScalar((.165+.073*enter)/84);
    leaf.rotation.set(.16*sin(t*3)*k,.75+.42*sin(t*3)*k-.74*enter,
      -.47+.36*sin(t*2.83)*k+enter*k*(1.17*sin(t*2.25)+.85*(t-38)));
    leaf.material.opacity=fade;
    blade.gild(.62*magic,0);
    if(magic>0)lights.glow(p.x,p.y,p.z,.41,magic*fade*.45,0xffdb71);
  };
}

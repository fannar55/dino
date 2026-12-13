// The last shot, beyond the birch canopy. The low sun, layered ridges
// and high cloud share the same vanishing point. In front, a pair
// of real, posed silhouettes form a little bookplate under the lettering.
import * as T from 'three';
import { seededRandom } from '../engine/random.js';
import { foregroundFrond, plantGeometry } from './ferdin-journey-props.js';
import { createSpeciesLibrary } from '../world/forest/species.js';
import { goldStar } from './formali-gate.js';
import { noise } from './formali-sky.js';
import { CUE, LENGTH } from './formali-score.js';
import { lettering } from './formali-type.js';

const { smoothstep:ease, lerp:mix, clamp }=T.MathUtils;
const {sin,cos,PI}=Math;
const v=(x,y,z)=>new T.Vector3(x,y,z);

export function dawn(group,cover=false) {
  const uniforms={time:{value:0},aspect:{value:1},altitude:{value:0},beat:{value:0}};
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,defines:cover?{BOOK_COVER:1}:{},depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 p;void main(){p=position.xy;gl_Position=vec4(p,.999,1.);}`,
    fragmentShader:noise+`
      uniform float time,aspect,altitude,beat;
      varying vec2 p;
      float starfield(vec2 p,float t) {
        vec2 cell=floor(p);
        float h=hash(cell);
        vec2 q=fract(p)-.5+.65*(vec2(h,hash(-cell))-.5);
        float glow=exp(-length(q)*24.);
        float ray=exp(-abs(q.x)*166.-abs(q.y)*7.)+exp(-abs(q.y)*195.-abs(q.x)*11.);
        return smoothstep(.57,1.,h)*(.62+.37*sin(5.2*h+t*1.6))*(glow+ray*.7);
      }
      void main(){
        float narrow=1.-smoothstep(.54,.91,aspect);
        vec2 uv=vec2(p.x*aspect,p.y+altitude-.156*narrow);
        vec2 sun=uv-vec2(-.242+.093*narrow,-.447);
        #ifdef BOOK_COVER
          sun=uv-vec2(0.,-.447);
        #endif
        float d=length(sun);
        float sky=smoothstep(-.44,1.,uv.y);
        vec3 c=mix(vec3(.44,.33,.57),vec3(.049,.122,.278),smoothstep(-.55,.46,uv.y));
        c=mix(c,vec3(.027,.074,.21),smoothstep(.37,1.3,uv.y));
        float n=noise(vec2(uv.x*2.+time*.046,uv.y*.37));
        float haze=clouds(vec2(uv.x*1.63+time*.025,uv.y*4.4+n));
        float arc=.8+.24*sin(uv.x*1.91+time*.19)+.18*n+.09*sin(3.2*uv.x);
        float wave=exp(-abs(uv.y-arc)*5.)+exp(-abs(uv.y-arc+.19)*12.)*.66;
        float aurora=.15+.52*haze;
        #ifdef BOOK_COVER
          aurora=.27+haze;
        #endif
        c+=mix(vec3(.065,.7,.62),vec3(.47,.118,.63),.5+.5*sin(3.*uv.x+time*.44))
          *wave*aurora*smoothstep(.12,1.,sky);
        c+=vec3(.22,.32,.5)*sky*haze*.29;
        c+=vec3(.98,.86,.54)*starfield(uv*14.5,time)*smoothstep(-.18,.79,uv.y);
        float wisps=clouds(uv*vec2(1.7,13.)+vec2(time*.083,.12*n));
        float evening=1.-smoothstep(-.63,.19,uv.y+.23*(wisps-.38));
        c=mix(c,vec3(1.,.51,.39)+.27*haze,evening*.85);
        float cloud=smoothstep(.47,.69,wisps)*(1.-smoothstep(-.47,.19,uv.y));
        c=mix(c,vec3(.92,.56,.47)+.25*wisps,cloud*.67);
        float angle=atan(sun.x,sun.y);
        float rays=pow(.5+.5*sin(angle*14.+sin(angle*23.+time*.34)),2.);
        c+=vec3(1.,.72,.27)*exp(-d*2.7)*(.48+.19*rays+.16*beat);
        c+=vec3(1.,.89,.5)*(.75*exp(-d*7.)+1.-smoothstep(.092,.096,d));
        // Successive, receding colours are the shadows of a deep valley.
        for(int i=0;i<4;i++){
          float j=float(i);
          float x=uv.x+.02*j*altitude+19.*j;
          float ridge=clouds(vec2(x*(2.+.72*j),4.));
          float edge=-.623-j*.091+.175*ridge+(.27+.08*j)*smoothstep(.16,1.66,abs(uv.x))
            +.061*sin(x*5.)+.026*sin(9.*x);
          edge+=.167*exp(-abs(uv.x+.83)*10.)+.21*exp(-abs(uv.x-.91)*12.);
          float distanceToSun=abs(uv.x+.18);
          vec3 slope=mix(vec3(.67,.34,.44),vec3(.018,.183,.284),.22+j*.244);
          slope+=vec3(.94,.56,.19)*exp(-distanceToSun*2.31)*(.76-.16*j);
          slope+=vec3(.13,.21,.17)*smoothstep(.0,.21,edge-uv.y);
          c=mix(c,slope,1.-smoothstep(edge-.003,edge+.002,uv.y));
        }
        #ifdef BOOK_COVER
          c*=mix(vec3(.15,.16,.28),vec3(1.),smoothstep(-.86,-.14,uv.y));
        #endif
        gl_FragColor=vec4(c,1.);
      }`,
  }));
  sky.renderOrder=-100;
  sky.frustumCulled=false;
  group.add(sky);
  return (time,aspect,rise,beat)=>{
    uniforms.time.value=time;
    uniforms.aspect.value=aspect;
    uniforms.altitude.value=rise;
    uniforms.beat.value=beat;
  };
}

function headland(group,lite) {
  const rng=seededRandom('silfur í grasi');
  const greens=new T.Group();
  group.add(greens);
  const library=createSpeciesLibrary(713);
  const dummy=new T.Object3D();
  const leafmat=new T.MeshBasicMaterial({side:T.DoubleSide});
  function cluster(geo,list){
    const mesh=new T.InstancedMesh(geo,leafmat,list.length);
    for(const [i,[x,y,z,size,angle,lean,color,squeeze=1]] of list.entries()){
      dummy.position.set(x,y,z);
      dummy.rotation.set(0,angle,lean,'ZXY');
      dummy.scale.set(size*squeeze,size,size*squeeze);
      dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix);
      mesh.setColorAt(i,new T.Color(color));
    }
    mesh.frustumCulled=false;
    greens.add(mesh);
  }
  const banks=[], tips=[], ferns=[], trees=[];
  const earth=0x071932;
  const tuft=(x,z)=>-.038*Math.pow(Math.max(Math.abs(x)-1.4,0),1.46)-.072*Math.max(z,0);
  banks.push([0,-1.34,.0,1.35,.0,0,earth,3.8]);
  for(let i=0;i<128;i++){
    const x=(rng()-.5)*18, z=(rng()-.5)*2.1, size=.16+.72*rng();
    banks.push([x,tuft(x,z)-size*.95,z,size,0,.2*(rng()-.5),earth,1.22]);
  }
  for(let i=0;i<780;i++){
    const x=rng()*13-6.5,z=rng()*2.9-1.78;
    const h=(.072+rng()*.19)*(.32+ease(Math.abs(x),.87,3.9));
    tips.push([x,tuft(x,z)-.028,z,h,rng()*PI,(rng()-.5)*1.25, i%8?earth:0x19505a,.073+rng()*.14]);
  }
  for(const sign of [-1,1]){
    for(let i=0;i<22;i++){
      const x=sign*(3.52+rng()*4.6),z=rng()*2-2;
      ferns.push([x,tuft(x,z)-.15,z,.55+rng()*1.34,rng()*6.28,sign*(rng()-.29)*1.4,i%3?0x0b2540:0x0d3947]);
    }
    for(let i=0;i<18;i++){
      const x=sign*(7.95+rng()*10),z=-5.4-rng()*9.3;
      trees.push([x,-3.18,z,2.31+2.99*rng(),rng()*6.28,(rng()-.5)*.52,i%3?0x174258:0x275666]);
    }
  }
  cluster(new T.SphereGeometry(1,23,9),banks);
  cluster(new T.ConeGeometry(1,1,3).translate(0,.5,0),tips);
  cluster(foregroundFrond(),ferns);
  cluster(plantGeometry(library.get('treeFern',1,lite?2:1)),trees);
  return landscape=>{greens.scale.x=landscape;};
}

function vignette(cast,lights,t,reduced) {
  const watch=ease(t,63.14,65.08), answer=ease(t,65.3,66.34)-ease(t,67.63,68.77);
  const now=reduced?0:t;
  const tint=0x466592;
  cast.pose('egill',{x:-1.43,y:0,z:.12,h:1.26,yaw:6,look:12+watch*8-14*answer,
    tilt:3*sin(now*2),time:now,rim:.75,tint,palm:.38+.37*watch,waveSide:'right'});
  cast.pose('mosi',{x:1.12,y:.008,z:-.05,h:1.62,yaw:171,time:now,
    look:5+sin(now*1.7)-10*answer,turn:5*answer,tint,rim:.72});
  const hand=cast.point('egill','hand');
  const nose=cast.point('mosi','horn');
  const meet=ease(t,64.57,66.83);
  const x=mix(nose.x,hand.x+.061,meet), y=mix(nose.y+.085,hand.y+.144,meet)+sin(PI*meet)*.29;
  lights.glow(x,y,.51,.73,.74,0xffd787);
  lights.butterfly(x,y,.58,.294,.25*sin(now*2.2),1);
  if(!reduced)for(let i=0;i<36;i++){
    const side=i%2?1:-1;
    const px=side*(1.71+3.73*(.5+.5*cos(i*63.1)))+.064*sin(i+now);
    const py=.14+.44*(.5+.5*sin(i*1.47))+.085*sin(now+i*.2);
    const alpha=.48+.38*sin(1.81*now+2.13*i);
    lights.speck(px,py,.3+.35*sin(i),.053,alpha,0xffe26e);
    lights.glow(px,py,.3,.28,alpha*.6,0xff9931);
  }
}

// In title space the two ends of the long line are -1 and +1. The star
// sweeps right, then arcs back to the middle on the orchestra's three
// rising notes. A pair of strokes unfolds like a book.
export function filigree(group){
  const pos=[], uvs=[], indices=[];
  for(const s of [-1,1]){
    for(let i=0;i<=82;i++){
      const u=i/82, x=s*(.038+u*.318);
      const y=.294+.039*sin(PI*u)+.022*u;
      const w=.0075*(1.-u)+.002;
      const j=pos.length/3;
      pos.push(x,y-w,.058,x,y+w,.058);uvs.push(u,0,u,1);
      if(i)indices.push(j-2,j-1,j,j-1,j+1,j);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geo.setIndex(indices);
  const gold=new T.Mesh(geo,new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{amount:{value:0}},
    vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;uniform float amount;
      void main(){
        gl_FragColor=vec4(1.,.73+p.y*.24,.34+.43*p.y,(1.-smoothstep(amount-.2,amount,p.x))*(1.-p.x*.83));
      }`,
  }));
  gold.material.forceSinglePass=true;
  group.add(gold);
  return (t,portrait)=>{
    gold.visible=t>CUE.land;
    gold.position.y=portrait ? .074:0;
    gold.material.uniforms.amount.value=1.2*ease(t,CUE.land,CUE.land+.81);
  };
}

function dust(lights,group,lite,reduced) {
  const rand=seededRandom('kýldir gullstafir');
  const seeds=Array.from({length:reduced?18:lite?155:270},()=>[rand(),rand(),rand(),rand()]);
  const gem=goldStar();
  group.add(gem);
  const feather=filigree(group);
  const p=v(0,0,0);
  function trail(t,portrait){
    const u=ease(t,CUE.sweep-.29,CUE.steps[0]+.13);
    const jump=ease(t,CUE.steps[0]+.08,CUE.land);
    const glide=ease(t,CUE.lift,CUE.sweep-.11);
    const y=portrait ? .074:0;
    const top=.349+y;
    p.set(mix(-.27,-1.03,glide)+2.055*u-1.025*jump,
      mix(.02,.034,glide)+.06*sin(u*PI)+jump*(top-.034)+.122*sin(jump*PI),.105);
    if(reduced)p.set(0,top,.105);
    return p;
  }
  return (t,portrait)=>{
    feather(t,portrait);
    const lock=ease(t,CUE.land-.4,CUE.land);
    const beat=1-ease(Math.abs(t-CUE.land),0,.41);
    gem.position.copy(trail(t,portrait));
    gem.rotation.z=reduced?0:(lock-1)*PI*.8+sin(t*3.)*.05;
    const r=(.034+.03*lock+(reduced?0:.027*beat))*ease(t,CUE.cut,CUE.book);
    gem.scale.setScalar(r);
    const world=group.localToWorld(p);
    const unit=group.scale.x;
    lights.glow(world.x,world.y,world.z,.63*unit,.53+.4*beat,0xffc34b);
    if(!reduced&&t<CUE.land+.48){
      const fade=1-ease(t,CUE.land,CUE.land+.48);
      for(let i=1;i<=86;i++){
        const point=trail(t-i*.0046,portrait);
        point.x+=.014*sin(i*3.1+t*3.);
        point.y+=.023*sin(i*2.7+t*4.)-.023*i/86;
        group.localToWorld(point);
        const a=(1-i/87)*fade;
        lights.speck(point.x,point.y,point.z,.025*unit*a,a,i%4?0xffde88:0x9feefc);
      }
    }
    const calm=reduced?0:1;
    for(const [i,[a,b,c,d]] of seeds.entries()){
      const travel=ease(t,CUE.land-.03,CUE.land+1.66+.85*a);
      const burst=!reduced&&i%3===0;
      const w=burst?(1-ease(travel,.55,1))*ease(travel,0,.072):.42;
      if(w<=.001)continue;
      const speed=(t-CUE.cut)*calm;
      const x=burst?sin(a*6.28)*travel*(.38+.96*b):(a-.5)*3.1+.08*sin(speed*.59+c*22);
      const y=burst?gem.position.y+cos(a*6.28)*travel*(.28+.5*b)-.47*travel*travel:
        -.72+1.49*b+.14*sin(speed*.59+a*9);
      const shimmer=.55+.45*sin(speed*2.9+87*d);
      p.set(x,y,burst ? .056:.2*c-.15);
      group.localToWorld(p);
      const size=unit*(.005+.016*d**4)*(.57+.87*shimmer);
      const color=i%4?0xffdd8d:0x99f9ff;
      lights.speck(p.x,p.y,p.z,size,shimmer*w,color);
      if(i%18===1)lights.glow(p.x,p.y,p.z,size*4.4,w*.61,color);
    }
  };
}

export function titleShot(scene,lights,cast,reduced,lite) {
  const vista=new T.Group(), mark=new T.Group();
  scene.add(vista);
  vista.add(mark);
  const skies=dawn(vista), hill=headland(vista,lite);
  const words=lettering(mark,reduced,lite), sparks=dust(lights,mark,lite,reduced);
  return (t,camera)=>{
    vista.visible=t>=CUE.cut;
    if(!vista.visible)return;
    const a=camera.aspect, portrait=a<1.09;
    const flight=reduced?1:ease(t,CUE.cut,65.81);
    const travel=reduced?0:ease(t,64.9,LENGTH);
    const resolve=1-ease(Math.abs(t-CUE.land),0,.78);
    const z=8.85+(1-flight)*1.6-.41*travel;
    const center=2.61+.82*(1-flight)+.14*travel;
    camera.position.set((1-flight)*.81-travel*.17,center,z);
    camera.up.set(0,1,0);
    camera.lookAt(0,center,0);
    camera.fov=2*Math.atan(.397*Math.max(1,.83/a))*180/PI;
    const frameHeight=z*Math.tan(camera.fov*PI/360);
    const width=frameHeight*a;
    const distance=.46;
    const scale=Math.min(5.36,width*.837,frameHeight*1.434)*(1-distance/z);
    const breathe=reduced?0:(1-ease(Math.abs(t-CUE.land),0,.44))*.026;
    mark.scale.setScalar(scale*(1+breathe));
    mark.position.set(0,center+frameHeight*(portrait ? .22:.196),distance);
    mark.updateMatrixWorld(true);
    words(t,portrait);
    sparks(t,portrait);
    skies(reduced?2:t-CUE.cut,a,.23*(1-flight)-.021*travel,reduced?0:resolve);
    hill(clamp(width/5.68,.78,1.82));
    vignette(cast,lights,t,reduced);
  };
}

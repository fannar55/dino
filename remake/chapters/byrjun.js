// The frontispiece. The book, lettering and path are drawn by the game's
// renderer. Only the touch targets live in the page.
import * as T from 'three';
import { seededRandom } from '../engine/random.js';
import { createOpeningCast } from './formali-film.js';
import { createLights } from './ferdin-lights.js';
import { goldStar } from './formali-gate.js';
import { dawn, filigree } from './formali-title.js';
import { titleLine } from './formali-type.js';
import { CUE, TITLE } from './formali-score.js';
import { popUp, DOOR } from './byrjun-book.js';
import { details, coverTargets } from './byrjun-details.js';
import { DOOR_CUE as cue } from './byrjun-score.js';

const {sin,cos,PI,max,min,atan}=Math;
const {smoothstep:ease,lerp}=T.MathUtils;
const v=(x,y,z)=>new T.Vector3(x,y,z);
const Z=14.4;
const pulse=(t,at,width)=>1-ease(Math.abs(t-at),0,width);

// A single path in the set's coordinates. The light climbs the binding,
// bends over the page, then climbs the fixed jamb as the door swings out.
function gildedSeam(scene, reduced) {
  const x = DOOR.x, r = .493;
  const points = [v(0,.091,1.88),v(0,.093,1.38),v(.06,.149,1.08),v(.37,.287,.79),v(.78,.367,.49),v(x-r,.39,.39),v(x-r,.79,.388)];
  for(let i=0;i<=24;i++) {
    const a=PI*(1-i/24);
    points.push(v(x+r*cos(a),DOOR.y+r*sin(a),.391));
  }
  points.push(v(x+r,.77,.39),v(x+r,.355,.39));
  const curve=new T.CatmullRomCurve3(points);
  const geo=new T.TubeGeometry(curve,112,.012,5);
  const line=new T.Mesh(geo,new T.MeshBasicMaterial({color:0xffe786,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  line.renderOrder=3;
  scene.add(line);
  return (t,lights)=>{
    line.visible=t>0 && t<cue.rush;
    if(!line.visible)return;
    const u=reduced?1:ease(t,0,cue.wide);
    const tail=reduced?0:ease(t,cue.latch,cue.rush);
    const start=Math.floor(tail*112);
    geo.setDrawRange(start*30,Math.max(0,Math.ceil(u*112)-start)*30);
    line.material.opacity=ease(t,0,.24)*(1-ease(t,cue.wide,cue.rush));
    if(!reduced){
      const p=curve.getPointAt(u);
      lights.glow(p.x,p.y,p.z+.03,.37,line.material.opacity,0xffcf5a);
    }
  };
}

// Constrain the short edge: on phones the book keeps its full width and
// the lettering moves up into the sky. The camera path ends inside the arch.
export function bookView(aspect,t,reduced=false){
  const halfH=max(3.16,4.47/aspect,3.375-.7*max(0,aspect-16/9));
  const halfW=halfH*aspect;
  const portrait=1-ease(aspect,.6,1.45);
  const center=lerp(1.87,1+.18*halfH,portrait);
  const pan=reduced?0:ease(t,.27,2.77);
  const flight=reduced?0:ease(t,.24,cue.land+.12);
  const travel=flight*(.32+.68*flight);
  const reach=DOOR.y-.09;
  const endZ=.37;
  const z=lerp(Z,endZ,travel);
  const height=lerp(halfH,3.15,pan);
  const flare=ease(t,reduced?2.16:2.61,cue.land-.035);
  return {
    x:DOOR.x*pan,y:lerp(center,reach,pan),z,center,halfH,halfW,
    fov:360/PI*atan(height/Z),roll:-.031*sin(PI*pan),
    titleWidth:min(7.38,1.66*halfW),titleY:center+halfH*lerp(.383,.426,portrait),
    aperture:ease(t,cue.open,cue.wide),flare,
    star:pulse(t,cue.star,.35),portal:pulse(t,cue.rush,1.16),
  };
}

function masthead(scene,lite,reduced){
  const label=new T.Group();
  scene.add(label);
  const text=titleLine(TITLE[0],reduced,lite,.19);
  const scale=2/text.geometry.userData.width;
  text.scale.set(scale,scale*1.05,scale);
  text.position.z=.052;
  label.add(text);
  const feather=filigree(label);
  const gem=goldStar();
  label.add(gem);
  const k=1-4.2/Z;
  return (view,t,age,lights)=>{
    label.visible=t<1.17;
    if(!label.visible)return;
    const out=ease(t,.35,1.16);
    const size=view.titleWidth*.5*k;
    label.scale.setScalar(size);
    label.position.set(0,lerp(view.center,view.titleY,k),4.2);
    const ink=text.material.uniforms;
    ink.seconds.value=reduced?6:lerp(1.26,-.04,out);
    ink.clock.value=t>0?CUE.glint-1.14+t*2:CUE.glint-2+age%8;
    feather(CUE.land+.81*(1-out),false);
    gem.position.set(0,.35,.098);
    gem.scale.setScalar(.066*(1-out));
    gem.rotation.z=.066*sin(age*1.71);
    const p=label.localToWorld(gem.position.clone());
    lights.glow(p.x,p.y,p.z+.05,size*.52,.83*(1-out),0xffcf54);
    for(let i=0;i<18;i++){
      const a=i*19;
      lights.speck(p.x+cos(a)*(.44+.08*sin(age+i)),p.y+.18*sin(a+age*.63),p.z,
        .032,.72*(1-out)*(.5+.5*sin(age*2+i)),0xffee8d);
    }
  };
}

// Light shafts meet the open door at its projected centre, even as the
// camera flies in. At the cut both this veil and the film lens are honey.
function sunlight(scene){
  const uniforms={source:{value:new T.Vector2()},aspect:{value:1},time:{value:0},
    bloom:{value:0},veil:{value:0},colour:{value:new T.Vector3(1,.968,.827)}};
  const rays=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 p;
      void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}
    `,
    fragmentShader:`
      varying vec2 p;
      uniform vec2 source;
      uniform float aspect,time,bloom,veil;
      uniform vec3 colour;
      void main(){
        vec2 q=(p-source)*vec2(aspect,1.);
        float d=length(q);
        float a=atan(q.y,q.x)+time*.14;
        float streak=pow(.5+.5*sin(a*23.+sin(a*15.+time)),6.);
        float light=bloom*((.18+.32*streak)*exp(-d*1.77)+.6*exp(-d*6.));
        vec3 rgb=mix(vec3(1.,.844,.44),vec3(1.,.997,.9),exp(-d*2.));
        float w=light*(1.-veil);
        gl_FragColor=vec4((w*rgb+veil*colour)/max(.00001,w+veil),w+veil);
      }
    `,
  }));
  rays.frustumCulled=false;
  rays.renderOrder=1001;
  scene.add(rays);
  return (camera,p,t,beam,veil,fromBook)=>{
    uniforms.source.value.set(p.x,p.y);
    uniforms.aspect.value=camera.aspect;
    uniforms.time.value=t;
    uniforms.bloom.value=beam;
    uniforms.veil.value=veil;
    if(!fromBook)uniforms.colour.value.set(.082,.067,.047);
  };
}

function dustField(lite,reduced){
  const rng=seededRandom('Dyr að ævintýri');
  const seeds=Array.from({length:reduced?76:lite?288:428},()=>[rng(),rng(),rng(),rng()]);
  return (lights,view,age,t)=>{
    const fade=1-view.flare;
    for(const [i,[a,b,c,d]] of seeds.entries()){
      const near=i%3===0;
      const x=near?(i%2?1:-1)*a*2.96:(a-.5)*view.halfW*2.3;
      const y=near?.02+3*a-1.52*a*a+b*.52:view.center+(b-.5)*view.halfH*2;
      const z=near?1.26-a*1.77:c*5-1.37;
      const size=.012+.051*d**3;
      const blink=(.53+.42*sin(c*53+age*2.1))*fade;
      const col=i%5?0xffdc83:0x96edff;
      const h=y+.061*sin(age*1.41+42*d);
      lights.speck(x,h,z,size,blink,col);
      if(i%9===0)lights.glow(x,h,z,.29,blink*.48,col);
      if(i%67===0)lights.star(x,h,z,.069,blink*.76);
      if(reduced||t<cue.star)continue;
      // The first wave is a fine ring from the gem. A second swarm flies
      // towards us through the arch, with a different depth for every seed.
      const dt=t-cue.star-.38*c-(i%3?.77:0);
      if(dt<=0)continue;
      const f=min(1,dt/(i%3?1.49:1.04));
      const angle=2*PI*a+1.65*f+.17*sin(a*33+f*7);
      const r=f*(i%3?.22+b*2.6:.16+b*.98);
      const xx=DOOR.x+cos(angle)*r,yy=DOOR.y+sin(angle)*r-.29*f*f;
      const zz=DOOR.z+f*(.36+d*3.1);
      const opacity=sin(PI*f)**.6*fade;
      lights.speck(xx,yy,zz,.027+.067*c**3,opacity,col);
      if(i%14===0)lights.glow(xx,yy,zz,.22,opacity*.62,col);
      if(i%53===1)lights.star(xx,yy,zz,.081,opacity);
    }
  };
}

function visitor(lights,age,t,reduced,hand,rest,flutter,wing,camera){
  // The hover at the instant of the tap is also the first point on the arc.
  const path=(p,clock)=>{
    const w=reduced?0:ease(p,.24,cue.star);
    const x=lerp(-.22+.068*sin(clock*1.72),hand.x,rest);
    const y=lerp(1.392+.064*cos(clock*2.4),hand.y+.071,rest);
    return v(lerp(x,DOOR.x,w)+.106*sin(2*PI*w),
      lerp(y,DOOR.y,w)+.46*sin(w*PI),
      lerp(lerp(1.03,hand.z,rest),DOOR.z+.081,w)+.16*sin(w*PI));
  };
  const p=path(t,age);
  const alpha=1-ease(t,cue.star-.14,cue.star+.09);
  if(wing)wing(age+.132,p,camera,(.56-.154*rest)*alpha);
  else lights.butterfly(p.x,p.y,p.z,.374*(.48+.52*alpha),-.25+.17*sin(age*2.2),alpha,1.13);
  lights.glow(p.x,p.y,p.z,.53+flutter*.26,(.45+.23*flutter)*alpha,0xffda3d);
  if(reduced)return;
  for(let i=1;i<=53;i++){
    const q=path(t-i*.006,age-i*.01);
    const drift=i/53;
    lights.speck(q.x+drift*.056*sin(i*7+age*5),q.y-drift*.097+drift*.12*sin(i+age*4),
      q.z,.041*(1-drift),(.87-.64*drift)*(1-ease(t,1.05,1.32)),i%3?0xffce56:0xc5fff7);
  }
}

export function createBookScene(world,doc=document,art={},progress={},prologue=false){
  const {renderer}=world;
  const reduced=world.params.get('motion')==='0'||doc.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lite=world.q.name!=='high';
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.026,160);
  const lights=createLights(scene,doc,reduced,{twoSided:true});
  const sky=dawn(scene,true),label=masthead(scene,lite,reduced);
  const paper=popUp(scene,lite,{art});
  const props=details(scene,paper,art,progress,reduced);
  const seam=gildedSeam(scene,reduced);
  const cast=createOpeningCast({actors:new Map([['egill',world.actors.get('egill')]])},scene);
  const veil=sunlight(scene),dust=dustField(lite,reduced);
  const key=new T.DirectionalLight(0xffe6c1,2.1),rim=new T.DirectionalLight(0xffe995,3.64);
  key.position.set(-2,3,3);
  rim.position.set(2,5,-4);
  scene.add(new T.HemisphereLight(0xfffaf5,0xf6a188,1.48),key,rim);
  const gemPoint=new T.Vector3();
  function draw(seconds,t=0,fromBook=true){
    renderer.info.reset();
    const age=reduced?0:seconds;
    const {width,height}=renderer.domElement;
    const a=max(1,width)/max(1,height);
    const view=bookView(a,t,reduced);
    camera.aspect=a;
    camera.position.set(view.x,view.y,view.z);
    camera.rotation.z=view.roll;
    camera.fov=view.fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    const {aperture,star,portal}=view;
    sky(5.3+age*.55,a,.13+.156*(1-ease(a,.54,.91)),.57+portal);
    paper.hinge.rotation.y=-1.70*aperture;
    paper.gem.scale.setScalar(.184+.045*star);
    paper.gem.rotation.z=reduced?0:.04*sin(age*1.7)+.21*star;
    paper.light.open.value=aperture;
    paper.light.clock.value=age;
    lights.begin(6.595+age);
    const {wave,waveTime,rest,flutter}=props.draw(seconds,t,lights);
    cast.pose('egill',{x:-.897,y:.336,z:.584,h:1.17,yaw:27+41*wave,time:.52+age,wave,waveTime,
      turn:-4+8*ease(t,.28,1.33),look:10+2*sin(age*2.4)+10*sin(PI*ease(t,0,.91))-17*rest-8*wave,
      palm:(.83+.09*sin(age*1.4))*(1-wave),tilt:1.7*cos(age*1.6),waveSide:'right',rim:1.04});
    seam(t,lights);
    label(view,t,age,lights);
    dust(lights,view,age,t);
    visitor(lights,age,t,reduced,cast.point('egill','hand'),rest,flutter,props.wing,camera);
    lights.shadow(-.9,.37,.75,.66,.18,.89);
    lights.glow(0,.13,1.34,2.92,.9,0xffcd6b);
    lights.glow(0,.86,0,4,.72,0xffea8a);
    for(const [i,[x,y,z]] of paper.steps.entries()){
      const beat=pulse(t,.055+.071*i,.21);
      lights.glow(x,y+.045,z,.18+beat*.38,.41+beat*.6+.14*sin(age*2-.5*i),0xffc749);
    }
    paper.gem.getWorldPosition(gemPoint);
    lights.glow(gemPoint.x,gemPoint.y,gemPoint.z+.09,.63+star*.67,.51+star*.39+.13*cos(age*2.3),0xffcd46);
    lights.glow(DOOR.x,.46,.61,1.41,.57+aperture*.37,0xffe179);
    lights.glow(DOOR.x,DOOR.y,.57,.97+portal*1.26,.28*aperture,0xffd675);
    if(!reduced){
      for(const at of [cue.star,cue.open,cue.wide]){
        const w=ease(t,at,at+1.12);
        const size=.18+w*(at===cue.wide?3.7:1.83);
        lights.ring(DOOR.x,DOOR.y,.678,size,size,sin(w*PI)*.53,at===cue.open?0x9feaff:0xffe388);
      }
    }
    lights.finish();
    const target=v(DOOR.x,DOOR.y,.405).project(camera);
    veil(camera,target,t,reduced?0:.52*star+.46*portal,view.flare,fromBook);
    renderer.render(scene,camera);
    return {x:.5+target.x*.5,y:.5-target.y*.5,width:.67/view.halfW,height:.764/view.halfH};
  }
  return {
    draw, tap:props.tap, chimes:props.chimes, targets:()=>coverTargets(camera),
    // What the cover shows first later on, the boy's blink and the gold seam round the door, drawn once under the loading star:
    // a shader built as it is first drawn holds the picture (tests/formali-ready.test.mjs).
    ready(fromBook){draw(1.36,.1,fromBook);},
    dispose(handedOff=prologue){
      cast.dispose();
      lights.dispose();
      const resources=new Set();
      // The film is already warm, keep the garden and butterfly GPU buffers
      // alive until the film itself releases them. A resume owns them here.
      const borrowed=new Set();
      if(handedOff)for(const model of [art.birki,art.sumarblom,art.raudathak,art.butterfly]){
        model?.traverse(o=>{
          if(o.geometry)borrowed.add(o.geometry);
          if(o.material?.map)borrowed.add(o.material.map);
        });
      }
      scene.traverse(o=>{
        if(o.isInstancedMesh)o.dispose();
        if(o.geometry&&!borrowed.has(o.geometry))resources.add(o.geometry);
        if(o.material)resources.add(o.material);
        if(o.material?.map&&!borrowed.has(o.material.map))resources.add(o.material.map);
      });
      for(const item of resources)item.dispose();
      scene.clear();
    },
  };
}

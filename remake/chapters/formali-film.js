// Leynileiðin. A separate camera and copies of the cast keep the opening of
// the clearing exactly at frame zero until the boy has found the way there.
import * as T from 'three';
import { installDepthShadows } from '../engine/shadows.js';
import { seededRandom } from '../engine/random.js';
import { buildAhead } from '../engine/warm-up.js';
import { createCast } from './ferdin-cast.js';
import { createLights } from './ferdin-lights.js';
import { planet, daylight, lens } from './formali-sky.js';
import { garden, harbour, trail } from './formali-garden.js';
import { starGate, GATE_Z, passageAt, REVERSE } from './formali-gate.js';
import { CUE } from './formali-score.js';
import { butterflyPosition, flight, miniature, traveller, wingGuide } from './formali-props.js';
import { titleShot } from './formali-title.js';

const { sin, cos, atan2, PI, max }=Math;
const { smoothstep:ease, lerp:mix, clamp }=T.MathUtils;
const v=(x,y,z)=>new T.Vector3(x,y,z);
const span=(t,a,b)=>clamp((t-a)/(b-a),0,1);
const pulse=(t,a,b,c,d)=>ease(t,a,b)-ease(t,c,d);
const pathAt=z=>v(trail(z),0,z);

// Soft contact in addition to the sunlight filtering through leaves.
function footShade(scene,doc){
  const c=doc.createElement('canvas');
  c.width=c.height=64;
  const g=c.getContext('2d'), brush=g.createRadialGradient(32,32,1,32,32,32);
  brush.addColorStop(0,'#1d1025ba');brush.addColorStop(1,'#28102a00');
  g.fillStyle=brush;g.fillRect(0,0,64,64);
  const map=new T.CanvasTexture(c);
  const mark=new T.Mesh(new T.PlaneGeometry(.91,.67).rotateX(-PI/2),
    new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,fog:false}));
  scene.add(mark);
  return mark;
}

function sunlight(scene,renderer,size) {
  const sky=new T.HemisphereLight(0xfff5ec,0xffdbac,1.66);
  const sun=new T.DirectionalLight(0xffebc5,2.24);
  const edge=new T.DirectionalLight(0xffe379,3.8);
  scene.add(sky,sun,sun.target,edge);
  edge.position.set(3.2,5,-7);
  sun.castShadow=renderer.shadowMap.enabled;
  sun.shadow.mapSize.set(size,size);
  Object.assign(sun.shadow.camera,{near:.1,far:74});
  sun.shadow.normalBias=.023;
  sun.shadow.bias=-.00032;
  sun.shadow.radius=2;
  installDepthShadows(renderer,sun);
  const dusk=new T.Color(0xbed2ff), rim=new T.Color(0x77deff), hearth=new T.Color(0xffc798);
  return (t,p,{night,flash})=>{
    const grove=ease(t,36,49);
    sky.color.setHex(0xe4f1ff).lerp(dusk,night*.78);
    sky.groundColor.setHex(0xffd697).lerp(new T.Color(0x86b9ae),grove);
    sky.intensity=1.68-.45*grove-.34*night;
    const across=ease(t,44.68,45.21);
    edge.color.setHex(0xffe379).lerp(rim,night*(1-across)).lerp(hearth,night*across);
    edge.intensity=2.14+grove*1.74+night*(2.15-2.9*across)+flash*.55;
    sun.intensity=2.16+.42*grove-.95*night;
    sun.target.position.copy(p);
    sun.position.copy(p).add(v(-11,24,16));
    const radius=t<19.7?16:6.7;
    Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius});
    sun.shadow.camera.updateProjectionMatrix();
  };
}

// Match the walk to the distance along the curve. The measured unscaled
// gait is .55 m/s for the 1.10 m character. Tabulate the arc once.
const stepSize=.025;
const distance=[0];
for(let i=1;i<=800;i++){
  const dx=trail(-i*stepSize)-trail((1-i)*stepSize);
  distance.push(distance[i-1]+Math.hypot(stepSize,dx));
}

function walk(t) {
  // Integrate a half-second of acceleration at each end of the walk.
  const ramp=u=>u<=0?0:u<.6?u*u/1.2:u-.3;
  const z=-1.05*(ramp(t-37)-ramp(t-54.9));
  const p=pathAt(z);
  const tangent=pathAt(z-.1).sub(pathAt(z+.1));
  const heading=atan2(tangent.z,tangent.x)*180/PI;
  const i=-z/stepSize, j=Math.floor(i);
  const phase=mix(distance[j],distance[j+1],i-j)/(.55*1.13/1.1);
  return {p,heading,phase};
}

// The 1.10 m Egill has a very short neck. The baked vertical blend reaches
// all the way up to his eyes, leaving the chin almost entirely on the neck.
// In close-up the whole jaw must follow the skull, with the bend confined
// to the throat and the nape. Work in bind metres (+X forward, +Y up) on
// the film's copies only. The lids must use the same weights as the skin.
function fitPortrait(mesh) {
  const head=mesh.skeleton.bones.findIndex(b=>b.name==='Head');
  const neck=mesh.skeleton.bones.findIndex(b=>b.name==='Neck');
  const geometry=mesh.geometry.clone();
  const {position,skinWeight,skinIndex}=geometry.attributes;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i), y=position.getY(i), z=position.getZ(i);
    const jaw=ease(x,.046,.076)*ease(y,.79,.793);
    const cheek=ease(Math.abs(z),.054,.078)*ease(y,.805,.823);
    const lift=max(jaw,cheek,ease(y,.82,.854));
    if(!lift)continue;
    let original=0;
    for(let j=0;j<4;j++) if(skinIndex.getComponent(i,j)===head) original+=skinWeight.getComponent(i,j);
    const weight=mix(original,1,lift);
    skinIndex.setXYZW(i,head,neck,0,0);
    skinWeight.setXYZW(i,weight,1-weight,0,0);
  }
  mesh.geometry=geometry;
  return geometry;
}

export function createOpeningCast(world,scene) {
  const actors=new Map([...world.actors].filter(([name])=>['egill','kambedla','mosi'].includes(name)));
  const cast=createCast({actors},scene);
  const copies=[];
  cast.pose('egill').traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return;
    mesh.castShadow=true;
    copies.push(fitPortrait(mesh));
  });
  cast.begin();
  return {
    ...cast,
    dispose(){
      cast.dispose();
      for(const geometry of copies)geometry.dispose();
    },
  };
}

export function egillPoseAt(t) {
  const {p,heading,phase}=walk(t);
  const {x,z}=p;
  const turn=ease(t,33.2,36.9);
  const listen=ease(t,30.87,31.72);
  const play=pulse(t,21.8,24.5,31.9,34.2);
  const follow=pulse(t,47.26,47.9,48.08,48.7);
  const glance=pulse(t,47.78,48.38,48.88,49.76);
  const stop=ease(t,54,56);
  const walking=t>=37 && t<55.45;
  const yaw=mix(64,heading,turn)+stop*20;
  return {
    x,z,h:1.13, yaw, clip:walking?'walk':'idle', time:walking?phase+.2267:t,
    palm:.54*ease(t,16,19.48)+.46*play+.11*ease(t,32,34)+.114*glance, waveSide:'right',
    tilt: -4*play+10*pulse(t,30.75,31.57,32.83,33.7)+sin(t*1.6)*2-6*follow,
    turn:16*play-36*pulse(t,31.54,32.91,34.12,36.73)+turn*(12*sin(t*.89)+6)-stop*18+35*follow+18*glance,
    look:-18*play+listen*13+sin(t*2.3)*2+stop*8+5*follow-29*glance,
    jaw:.18+.5*listen-.25*turn, rim:.67,
  };
}

function performanceAt(cast,shadow,toy,t) {
  const pose=egillPoseAt(t);
  const {x,z,yaw}=pose;
  const p=cast.pose('egill',pose).position;
  shadow.visible=true;
  shadow.position.set(x,.012,z);
  {
    const hand=cast.point('egill','hand');
    const scale=.106;
    const plates=[.42,.51,.61,.8,.67,.5].map((level,i)=>{
      const delay=.056*Math.abs(i-2);
      return mix(level,1,pulse(t-delay,48.14,48.34,48.54,49.38));
    });
    if(toy)toy.pose(hand,yaw,t,plates);
    else cast.pose('kambedla',{x:hand.x-.03,y:hand.y+.009,z:hand.z,h:scale,yaw:yaw-99-6*sin(t*2),
      time:0,rim:.51,plates});
  }
  // Only a passing silhouette, deep in the light. The clearing keeps the
  // first close encounter and the first words between the two friends.
  if(t>=51.75 && t<56.4) {
    const beyond=ease(t,51.57,56.82);
    cast.pose('mosi',{
      x:1.04+5.25*beyond,y:0,z:-25.1,h:1.94,yaw:7,
      clip:'walk',time:(t-51.75)*1.12,look:5+8*sin(t*2.7),tint:0x28555a,
      rim:.35,opacity:pulse(t,51.75,52.95,55.25,56.36)*.96,
    });
  }
  return p;
}

export function guideInFrame(t,p,camera){
  const pos=butterflyPosition(t,p.z,trail);
  if(t<35.84 || (t>52.32 && t<55.66)){
    // Along the same view ray, constrain only the screen margins. Leave
    // both the gate crossing and the tilt through the canopy untouched.
    const screen=pos.clone().project(camera);
    screen.x=clamp(screen.x,-.82,.82);
    screen.y=clamp(screen.y,-.7,.74);
    pos.copy(screen.unproject(camera));
  }
  return pos;
}

function guideAt(t,p,camera,wing,lights,reduced) {
  if(t<31.55 || t>=CUE.cut){
    wing?.(t,null);
    return;
  }
  const pos=guideInFrame(t,p,camera);
  const {x,y,z}=pos, size=(.38+.10*pulse(t,36.3,38.5,41.35,42.9))*ease(t,31.55,33);
  if(wing)wing(t,pos,camera,size);
  else lights.butterfly(x,y,z,size,sin(t*1.44)*.35);
  lights.glow(x,y,z,.68,.39);
  if(!reduced)for(let i=1;i<10;i++){
    const u=i/10;
    lights.speck(x+u*.124,y-u*.21+.032*sin(i+t*7),z+.54*u,.027*(1-u),.81,0xffe992);
  }
}

// The crossing flock gives the flight over the harbour a foreground and a
// sense of speed. Two jointed wings, with a gentler beat out to the tips.
function gulls(scene) {
  const birds=new T.Group();
  scene.add(birds);
  const chalk=new T.MeshLambertMaterial({ color:0xfff9ec });
  const ink=new T.MeshLambertMaterial({color:0x344158});
  const gold=new T.MeshLambertMaterial({color:0xffad39});
  const shape=new T.SphereGeometry(1,10,7);
  const flock=[];
  for(let i=0;i<5;i++){
    const body=new T.Group();
    birds.add(body);
    const part=(parent,material,x,y,z,w,h,d)=>{
      const mesh=new T.Mesh(shape,material);
      parent.add(mesh);
      mesh.position.set(x,y,z);
      mesh.scale.set(w,h,d);
      return mesh;
    };
    part(body,chalk,0,0,0,.49,.129,.15);
    part(body,chalk,.35,.091,0,.143,.134,.139);
    part(body,gold,.5,.092,0,.131,.044,.058);
    const wings=[];
    for(const s of [-1,1]){
      const root=new T.Group();
      body.add(root);
      part(root,chalk,0,0,s*.41,.24,.055,.5);
      const hand=new T.Group();
      root.add(hand);
      hand.position.set(0,0,s*.77);
      part(hand,chalk,-.095,0,s*.25,.152,.04,.367).rotation.y=-s*.32;
      part(hand,ink,-.22,0,s*.55,.092,.032,.205).rotation.y=-s*.49;
      wings.push([s,root,hand]);
    }
    flock.push([body,wings]);
  }
  return (t,camera)=>{
    birds.visible=t>=10.5 && t<15;
    if(!birds.visible)return;
    for(const [i,[body,wings]] of flock.entries()){
      const u=t-12.72-i*.24;
      const cy=3.48+i*.58+sin(t*3+i)*.32;
      body.position.set(u*13,cy,-19-i*2.2).applyQuaternion(camera.quaternion).add(camera.position);
      body.quaternion.copy(camera.quaternion);
      body.rotateY(-.44);
      body.rotateX(.62);
      const beat=sin(t*5+i*1.33);
      for(const [s,root,hand] of wings){
        root.rotation.x=-s*(.24+.52*beat);
        hand.rotation.x=s*(.47+.31*cos(t*5+i*1.33));
      }
    }
  };
}

function frameShot(camera,t,p,cast,reduced,gate){
  const {x,z}=p;
  function shot(pos,target,fov){
    camera.position.copy(pos);
    camera.up.set(0,1,0);
    camera.lookAt(target);
    camera.fov=fov;
  }
  if(t<15){
    const u=span(t,10.15,15.2);
    shot(v(mix(31,8,u),mix(33,14,u),mix(68,31,u)),v(-2,12.3,0),45);
  }else if(t<19.7){
    const u=ease(t,14.4,20.7);
    shot(v(mix(10,4.2,u),mix(13.6,2.4,u),mix(32,12.6,u)),v(mix(-1,1.44,u),mix(2.61,1.89,u),1.68),41);
  }else if(t<24.62){
    const u=span(t,19.7,24.62);
    shot(v(x+1.6-u*.73,1.09+.18*u,3.42-u*1.38),v(x-.34+.21*u,.81,0),36);
  }else if(t<29.55){
    const u=span(t,24.62,29.55);
    const hand=cast.point('egill','hand');
    shot(v(x+1.23-u*.38,1.08,1.07+u*.13),v(x,.956,0).lerp(hand,.43),27-u*2.5);
  }else if(t<35.84){
    const u=ease(t,29.8,35.84);
    shot(v(x+1.07+u*.96,1.02+u*.36,1.56-u*1.91),v(x,.88,-.36*u),26+u*11);
  }else if(t<REVERSE){
    const u=span(t,35.84,REVERSE);
    shot(v(x-.73+.85*u,1.28-u*.32+.12*gate.wide,z+2.93),
      v(mix(trail(z-2),x,.66*gate.wide),.98+.082*gate.wide,z-1.74),43+6*gate.wide);
  }else if(t<51.75){
    const u=span(t,REVERSE,51.75);
    shot(v(trail(z-2.42)+.29-u*.62,.77+u*.47,z-2.62+.62*u-.32*gate.wide),
      v(x,.71+.306*gate.wide,z),35+11*gate.wide);
  }else if(t<56.4){
    const u=span(t,51.75,56.4);
    shot(v(x-.59+u*.79,1.45+u*.3,z+3.58),v(trail(z-2.23),1.06+u*.04,z-2.01),42);
  }else if(t<60.14){
    const u=span(t,56.4,60.14);
    shot(v(x+.38-.91*u,1.07+.19*u,z-1.55),v(x,.879,z),26-u*1.8);
  }else{
    const u=ease(t,60.04,64.42);
    shot(v(x-.55,1.05+u*2.34,z+2.08),v(x+.45-u*1.41,1.62+u*4.47,z-2.12),49);
  }
  if(!reduced && t>20)camera.rotateZ(.0035*sin(t*.95));
}

// A location super, kept well away from the storyteller's captions. The text
// is baked once in the game's own typeface and fades with the tracking shot.
function locationCard(scene,doc) {
  const c=doc.createElement('canvas');
  c.width=960; c.height=248;
  const g=c.getContext('2d');
  g.shadowColor='#21203a';
  g.shadowBlur=14;
  g.shadowOffsetY=3;
  g.fillStyle='#ffecb3';
  g.font='900 41px Nunito, sans-serif';
  g.fillText('R E Y K J A V Í K   ·   Í S L A N D',29,80);
  g.fillStyle='#fffcf3';
  g.font='900 99px Nunito, sans-serif';
  g.fillText('Seljahverfi',24,184);
  const texture=new T.CanvasTexture(c);
  const material=new T.ShaderMaterial({
    transparent:true, depthWrite:false, depthTest:false,
    uniforms:{label:{value:texture},size:{value:new T.Vector2()},level:{value:0}},
    vertexShader:`
      varying vec2 coord;
      uniform vec2 size;
      void main(){
        coord=uv;
        gl_Position=vec4(vec2(-.936,.91)+vec2(uv.x,uv.y-1.)*size,0.,1.);
      }
    `,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D label;
      uniform float level;
      void main(){
        vec4 c=texture2D(label,coord);
        gl_FragColor=vec4(c.rgb,c.a*level);
      }
    `,
  });
  const card=new T.Mesh(new T.PlaneGeometry(2,2),material);
  card.renderOrder=9900;
  card.frustumCulled=false;
  scene.add(card);
  return {
    frame(t,ratio){
      card.visible=t>15.5&&t<19.68;
      if(!card.visible)return;
      const width=clamp(.95/ratio,.46,1.24);
      material.uniforms.size.value.set(width,width*ratio*248/960);
      material.uniforms.level.value=pulse(t,15.5,16.33,19.12,19.68);
    },
    dispose(){texture.dispose();},
  };
}

// A moment of each picture that shows something for the first time, for `ready` below: the stars round the globe, the harbour, the yard,
// its card, a blink, the leaf, the butterfly, the bell's star and its light, the way through the gate, Mosi far off, then the title:
// its book, the letters, a blink there and the star that lands. (tests/formali-ready.test.mjs plays the film through after them.)
const FIRSTS=[1.5,10.6,15.1,15.9,16.6,22.4,32,43.4,43.9,45.4,52.2,62.4,62.9,63.75,65.1];
const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));

export function createFilm(world,doc=document,fromBook=false,art=world.openingArt??{}) {
  const {renderer}=world;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(42,1,.028,560);
  const reduced=world.params?.get('motion')==='0'||Boolean(doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  scene.background=new T.Color(0x050c2d);
  const fog=new T.FogExp2(0xffecbd,.046);
  const sky=planet(scene,doc), veil=lens(scene,fromBook);
  const location=locationCard(scene,doc);
  const lite=world.q?.name!=='high';
  const glow=createLights(scene,doc,reduced,{twoSided:true});
  const gate=starGate(scene,glow,reduced,lite);
  const daylightAt=daylight(scene,gate.horizon);
  const birds=art.mavur ? flight(scene,art.mavur,reduced) : gulls(scene);
  const city=harbour(scene,reduced), yard=garden(scene,lite,gate.lightSurface,art,reduced);
  const leaf=traveller(scene,glow,reduced,trail(GATE_Z));
  const wing=wingGuide(scene,art.butterfly,reduced);
  const light=sunlight(scene,renderer,world.q?.shadowSize??1024);
  const cast=createOpeningCast(world,scene);
  const toy=miniature(scene,cast,art.leikfang);
  const title=titleShot(scene,glow,cast,reduced,lite);
  const shadow=footShade(scene,doc);
  const rng=seededRandom('ljós á stígnum');
  const motes=Array.from({length:235},()=>[rng()*7,rng()*4,rng()*26,rng()*6.28]);

  /** The whole scene as it is at `t`, whatever it was before. */
  function pose(t) {
    camera.aspect=renderer.domElement.width/renderer.domElement.height;
    const closing=t>=CUE.cut;
    scene.fog=t>=10.5&&!closing?fog:null;
    fog.color.setHex(t<15?0xf9dfbf:t<38?0xffefcf:0xffe7a9);
    fog.density=t<15 ? .0064 : t<19.7 ? .018 : .044+.023*ease(t,40,56);
    sky.frame(t,camera);
    city.visible=t>=10.5&&t<15;
    if(city.visible)city.tick(t);
    const passage=passageAt(t);
    shadow.visible=false;
    cast.begin();
    glow.begin(t);
    toy?.hide();
    const pin=yard(closing?0:t,passage,glow);
    leaf(closing?0:t,pin);
    const p=(t<15||closing)?v(0,0,0):performanceAt(cast,shadow,toy,t);
    light(t,p,passage);
    if(t>=10.5&&!closing)frameShot(camera,t,p,cast,reduced,passage);
    gate.frame(closing?0:t,passage,cast,camera);
    birds(t,camera);
    title(t,camera);
    if(t>=15&&!closing){
      const sun=ease(t,34,52)*(1-passage.night*.92);
      for(const [a,b,c,phase] of motes){
        const y=b+.22*sin(t*.79+phase);
        const x=trail(-c)+a-3.5+.23*cos(t*.87+phase);
        glow.speck(x,y,-c,(.024+.06*sun)*(.74+.32*cos(phase+t)),(.34+sun*.45)*(.56+.44*sin(phase+t*1.85)),0xffee8d);
      }
      glow.glow(5.5,3.4,-27.9,12,sun*.88,0xffe594);
      glow.glow(4.2,1.21,-26.5,8,sun*.8,0xffca69);
    }
    daylightAt(closing?0:t,camera);veil(t);location.frame(t,camera.aspect);
    // Keep the subject inside the safe area of a portrait screen.
    if(!closing)camera.fov=2*Math.atan(Math.tan(camera.fov*PI/360)*max(1,1.24/camera.aspect))*180/PI;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    guideAt(t,p,camera,wing,glow,reduced);
    glow.finish();
  }
  function draw(t) {
    renderer.info.reset();
    pose(t);
    renderer.render(scene,camera);
  }

  // A shader built as it is first drawn holds the picture: the cut to the yard stood for four seconds. So what the film comes to is
  // made ready ahead, once. The shaders are asked for side by side, which holds nothing, so that goes on while the globe turns too.
  // As long as nobody watches the film yet (`waiting()`) each picture is drawn once as well, for what goes to the graphics card and
  // for the shadows, and what is on the screen is drawn over it at once (`over()`).
  let made=null, gone=false;
  async function makeReady({waiting,over,tick}) {
    const asked=new Set();
    for(const t of FIRSTS){
      if(gone)return;
      pose(t);
      const fresh=[];
      scene.traverseVisible(o=>{
        const key=o.material&&[o.uuid,o.material.version,Boolean(scene.fog)].join();
        if(!key||asked.has(key))return;
        asked.add(key);
        fresh.push(o);
      });
      // (the film may have drawn a frame of its own meanwhile)
      const again=async()=>{await tick();if(!gone)pose(t);};
      await buildAhead(renderer,scene,camera,fresh,{tick:again,atOnce:()=>4,alive:()=>!gone});
    }
    for(const t of FIRSTS){
      if(gone||!waiting())return;
      draw(t);
      over();
      await tick();
    }
  }

  return {
    draw,
    ready:({waiting=()=>false,over=()=>{},tick=nextFrame}={})=>made??=makeReady({waiting,over,tick}),
    dispose(){
      gone=true;
      toy?.dispose();cast.dispose();glow.dispose();sky.dispose();location.dispose();
      const resources=new Set();
      scene.traverse(o=>{
        if(o.isInstancedMesh) o.dispose();
        if(o.shadow)o.shadow.dispose();
        if(o.geometry)resources.add(o.geometry);
        if(o.material)resources.add(o.material);
        if(o.material?.map)resources.add(o.material.map);
      });
      for(const item of resources)item.dispose();
      scene.clear();
    },
  };
}

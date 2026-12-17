// The gate in Leynileiðin lives on the bend in the path. Both camera angles
// see the same opening, and the same threshold between Egill's two feet.
import * as T from 'three';
import { seededRandom } from '../engine/random.js';
import { BELLS, LEAD_IN, CHIME_GAP, FIRST_CHIME, SECOND_CHIME } from './formali-score.js';
import { trail } from './formali-garden.js';
import { noise } from './formali-sky.js';
import { goldStar } from './gold-star.js';
export { goldStar };

const { smoothstep: ease, lerp }=T.MathUtils;
const { sin, cos, PI }=Math;
export const GATE_Z=-8.13;
const Z=GATE_Z, X=trail(Z);
const W=1.025, H=1.18, Y=.91;
export const STEP=45.01;
export const REVERSE=45.12;
const FADE=47.45;

export function passageAt(t) {
  const opening=ease(t,SECOND_CHIME,44.47);
  const closing=ease(t,46.18,FADE);
  const radius=opening*(1-closing);
  return {
    radius,
    y:lerp(1.54,Y,opening)+.91*closing,
    // At the cut the rim should frame both his boots and the top of his head.
    wide:ease(t,42,44.71)-ease(t,46.1,49.05),
    night:ease(t,42.34,43.95)-ease(t,46.44,51.57),
    spark:ease(t,FIRST_CHIME,FIRST_CHIME+.082)-ease(t,SECOND_CHIME,44.07),
    flash:ease(t,STEP-.16,STEP+.035)-ease(t,REVERSE,45.69),
    wave:Math.max(0,(t-STEP)*2.12),
    back:t>=REVERSE,
  };
}

// A shared analytic aperture, in metres. The view ray hits it on the way
// to the actual scenery, so parallax and occlusion work on both sides.
// No second scene, extra camera, stencil buffer or framebuffer readback.
const aperture=`
  uniform vec3 gate;
  uniform vec4 crossing; // radius, twilight, footfall, time
  const vec2 axes=vec2(${W},${H});
  float edge(vec2 q){
    float t=crossing.w;
    float r=length(q);
    vec2 d=q/max(.001,r);
    vec2 d2=vec2(d.x*d.x-d.y*d.y,2.*d.x*d.y);
    float wave=.013*sin(d.x*7.+t*2.+3.*d.y)+.018*cos(d2.x*4.+t+d.y*3.);
    return r-crossing.x*(1.+wave);
  }
  float viewThrough(vec3 p){
    vec3 eye=cameraPosition-gate;
    if(crossing.x<=.001 || eye.z*p.z>=0.)return 0.;
    vec3 line=mix(eye,p,eye.z/(eye.z-p.z));
    return 1.-smoothstep(-.018,.018,edge(line.xy/axes));
  }
`;

const horizonShader=aperture+`
  vec3 horizonLight(vec3 sunlit,vec3 ray){
    if(crossing.y<=0.)return sunlit;
    float window=viewThrough(cameraPosition-gate+ray*420.);
    vec3 sky=mix(vec3(.48,.27,.54),vec3(.07,.15,.38),smoothstep(-.16,.27,ray.y));
    return mix(sunlit,sky+sunlit*.12,crossing.y*(1.-window));
  }
`;

function tintLandscape(material,uniforms,side) {
  const compile=material.onBeforeCompile.bind(material);
  const key=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+'-star-gate-'+side;
  material.onBeforeCompile=(shader,renderer)=>{
    compile(shader,renderer);
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='varying vec3 landscape;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      landscape=(vec4(mvPosition.xyz-viewMatrix[3].xyz,0.)*viewMatrix).xyz;
    `);
    shader.fragmentShader=aperture+'varying vec3 landscape;\n'+shader.fragmentShader.replace('#include <fog_fragment>',`
      #include <fog_fragment>
      if(crossing.y>0.){
        vec3 p=landscape-gate;
        float window=viewThrough(p);
        ${side==='home'?'if(cameraPosition.z<gate.z && window<.5)discard;':''}
        ${side==='hills'?'if(window>.5)discard;':''}
        vec3 original=gl_FragColor.rgb;
        float value=dot(original,vec3(.26,.64,.10));
        float mist=smoothstep(1.,16.,abs(p.z));
        // Indigo in the birch wood, a warm patch of daylight through the door.
        vec3 dusk=original*vec3(.19,.35,.53)+vec3(.014,.028,.125);
        dusk+=vec3(.02,.18,.18)*value*smoothstep(-.2,.9,p.y);
        dusk+=mix(vec3(.016,.09,.19),vec3(.24,.063,.23),mist)*value;
        float spill=exp(-abs(p.z)*1.25)*(1.-smoothstep(.25,2.6,abs(p.x)));
        dusk+=spill*crossing.x*vec3(.12,.39,.45)*(.33+value);
        float dawn=window*.95;
        vec3 portal=mix(original,vec3(1.,.87,.55),.11*mist)+vec3(.063,.036,.006);
        gl_FragColor.rgb=mix(original,mix(dusk,portal,dawn),crossing.y);
      }`);
  };
}

const vertex=`
  varying vec2 point;
  void main() {
    point=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;

// Fine threads of hot amber, a soft aqua veil and bands of moving light
// along the rim. Premultiplied here, then added over the depth-tested woods.
const curtain=noise+aperture+`
  varying vec2 point;
  uniform float spark;
  float flare(vec2 p){
    vec2 d=abs(p);
    float ray=exp(-d.x*144.-d.y*4.4)+exp(-d.y*221.-d.x*4.2);
    return ray+exp(-length(d)*8.)+exp(-sqrt(d.x*d.y)*51.-length(d)*3.);
  }
  void main(){
    float t=crossing.w, r=crossing.x;
    vec2 q=point/axes;
    float a=atan(q.y,q.x+.00001);
    float b=edge(q);
    float f=abs(b);
    float alive=smoothstep(.0,.14,r);
    float flow=noise(4.*q+vec2(.8*t,-.55*t));
    float lobe=sin(5.*a-4.1*t+1.7*flow);
    float arc=sin(9.*a+3.1*t);
    float w=.036*lobe+.038*(flow-.5);
    float v=.024*arc-.06*lobe;
    vec3 honey=vec3(1.,.52,.105), ice=vec3(.09,.86,1.);
    vec3 silk=mix(vec3(.65,.22,.97),ice,.5+.5*cos(a*3.+t*2.));
    float filament=exp(-abs(b-w)*173.)+.72*exp(-abs(b-v)*292.);
    float filigree=exp(-abs(b-.09-arc*.032)*258.)*(.54+.46*sin(4.*a+3.*t));
    vec3 col=honey*(.48*exp(-f*10.)+1.04*exp(-f*75.)+.82*filament+.81*filigree);
    col+=vec3(.79,.92,1.)*exp(-f*265.);
    col+=silk*(.17+flow*.34)*exp(-abs(b-.103)*5.8);
    col+=ice*.84*exp(-abs(b+.087+v)*128.)*(.5+.5*lobe);
    col+=ice*exp(-abs(b-.155-w)*205.)*(.44-.43*arc);
    col+=silk*exp(-f*2.8)*.16*(.5+flow);
    col*=alive*.86;
    float star=.44*spark+.29*alive;
    vec2 peak=point-vec2(.0,r*${H});
    col+=vec3(1.,.83,.43)*star*(flare(peak)+.24*exp(-length(peak)*2.5));
    col+=vec3(.43,.86,1.)*crossing.z*.20*exp(-f*2.);
    gl_FragColor=vec4(col,1.);
  }
`;

// Ripples run over the soil. Their centre is the first planted boot beyond
// the gate. The ground itself clips the vertical light, even as the lens turns.
const ripples=`
  varying vec2 point;
  uniform vec4 crossing;
  uniform float wave;
  void main(){
    float r=crossing.x, t=crossing.w;
    vec2 p=point-vec2(.1,.14);
    float d=length(p);
    float dist=length(point*vec2(.71,1.9));
    float fold=abs(sin(point.x*15.+t*3.+sin(point.y*9.)));
    float pool=.73*exp(-dist*2.)+.61*exp(-dist*dist*4.);
    vec3 col=mix(vec3(.08,.78,1.),vec3(.97,.63,.24),.4+.47*fold);
    float line=exp(-abs(point.y)*24.)*(1.-smoothstep(.59,.97,abs(point.x)));
    col*=r*(pool*(.68+.19*fold)+.91*line);
    float ring=abs(d-wave+.012*sin(t*4.+p.x*8.));
    float echo=abs(d-wave+.34);
    col+=(vec3(1.,.74,.26)*(1.2*exp(-ring*63.)+.41*exp(-ring*12.))
      +vec3(.12,.8,1.)*(.82*exp(-echo*99.)+.4*exp(-echo*11.)))
      *smoothstep(.0,.12,wave)*(1.-smoothstep(.26,2.,wave));
    gl_FragColor=vec4(col,1.);
  }
`;

// Inward curls as the first note sounds. They unwind into the forest when
// the two points of light meet again. The particles are sampled analytically
// on the song clock so a hidden tab or a seek cannot leave stale trails.
function sparkles(lights,reduced,lite) {
  const rand=seededRandom('bjallan á leynileiðinni');
  const sparks=Array.from({length:reduced?56:lite?210:345},()=>({
    theta:2*PI*rand(), spread:rand(), seed:rand(), z:rand()-.5, rate:rand(),
    color:[0xfdf6ab,0xffc463,0x68f9ff,0xd3c2ff,0xfef5bc][Math.floor(rand()*5)],
  }));
  return (t,s,clock)=>{
    const {radius:r,y}=s;
    const rise=ease(t,42.57,43.68);
    const scatter=ease(t,44.45,47.87);
    const fade=rise*(1-ease(t,46.75,49.19));
    for(const [i,p] of sparks.entries()){
      const fly=reduced?0:scatter*p.rate*p.rate;
      const a=p.theta+clock*(.33+.54*p.rate)*(i%4?1:-1)+2.*fly;
      const orbit=r+.065+(p.spread-.32)**2*1.28+(1-rise)*(1.3+p.rate)+fly*2.61;
      const b=orbit*(.97+.052*sin(6*a-clock*3.));
      const px=X+W*cos(a)*b, py=y+H*sin(a)*b+.28*fly;
      if(py<.014)continue;
      const pz=Z+p.z*(.25+p.spread*.93)-3.36*fly;
      const flicker=.53+.47*sin(6.28*p.seed+clock*(4.+p.rate*4.));
      const size=(.022+.059*p.seed**4)*(.57+.86*flicker);
      const alpha=fade*(.37+.63*flicker)*(.26+.74*Math.max(r,scatter));
      lights.speck(px,py,pz,size,alpha,p.color);
      if(i%15===1){
        lights.glow(px,py,pz,size*5,alpha*.39,p.color);
        if(i%2)lights.star(px,py,pz,Math.min(.105,size*1.5),alpha*.77);
      }
    }
    // A matched pair of tips trace the gold arch down from the keystone.
    const sweep=ease(t,SECOND_CHIME,44.62);
    if(!reduced && sweep>0 && sweep<1){
      for(const sign of [-1,1]){
        for(let i=0;i<34 && .016*i<2.52*sweep;i++){
          const a=2.52*sweep-.016*i;
          const x=X+sign*W*r*sin(a), h=y+r*H*cos(a);
          const level=ease(r,.05,.43)*(1-ease(sweep,.68,1));
          lights.speck(x,h,Z,.093*(1-i/36),.76*(1-i/36)*level,i>8?0xffbe56:0xfffce4);
          if(!i)lights.glow(x,h,Z,.89,.73*level);
        }
      }
    }
  };
}

// The same two notes bookend the story. A short arc across the atmosphere
// at the start, and a glint alongside the butterfly as it clears the trees.
function echo(star,lights,reduced,camera,t,globe){
  const dt=t-(globe?BELLS.globe:BELLS.sky)-LEAD_IN;
  const fade=ease(dt,0,.104)-ease(dt,1.05,1.93);
  star.visible=fade>0;
  if(!star.visible)return;
  const beat=ease(dt,0,.107)-ease(dt,.107,.52)+ease(dt,CHIME_GAP,CHIME_GAP+.1)-ease(dt,CHIME_GAP+.1,1.29);
  function arc(time){
    const u=reduced ? .46 : ease(time,-.39,2.25);
    if(globe){
      return new T.Vector3(-3.43+2.86*u,1.09+1.23*sin(u*2.35),-9.14+.79*u)
        .applyQuaternion(camera.quaternion).add(camera.position);
    }
    return new T.Vector3(3.35+.53*u,3.33+1.61*u,-22.49+.26*sin(u*PI));
  }
  const point=arc(dt);
  const scale=(globe ? .165 : .14)*fade*(.53+.66*beat);
  star.position.copy(point);
  star.quaternion.copy(camera.quaternion);
  if(!reduced)star.rotateZ(.24*sin(dt*2.91));
  star.scale.setScalar(scale);
  const {x,y,z}=point;
  lights.glow(x,y,z,scale*8,fade*.9,0xffd368);
  if(reduced)return;
  for(let i=1;i<=38;i++){
    const k=1-i/39, at=dt-i*.016;
    if(at<=0)break;
    const p=arc(at);
    lights.speck(p.x+.035*cos(i*2.1),p.y+.042*sin(i*1.38),p.z,
      (.03+.078*k)*fade,k*.88,i%3?0xffef94:0x9fe5ff);
  }
}

// A faceted five-point star. Keep the opaque gold silhouette against the
// bright rim, even when the additive layers behind it saturate.
function keystone(scene,lights,reduced) {
  const star=goldStar();
  scene.add(star);
  // The camera is now looking back through the door. Arc past his right
  // shoulder (screen left) and settle on the little stegosaur's plates.
  function path(t,hand) {
    const u=ease(t,47.02,48.33);
    const arc=4*u*(1-u);
    const {y,radius}=passageAt(t);
    return new T.Vector3(lerp(X,hand.x,u)+arc*.86,
      lerp(y+H*radius,hand.y,u)+arc*.028,lerp(Z-.074,hand.z,u)-arc*.19);
  }
  return (t,s,cast,camera)=>{
    if(t<10.5||t>=60.14)return echo(star,lights,reduced,camera,t,t<10.5);
    const show=ease(t,FIRST_CHIME,FIRST_CHIME+.17)-ease(t,48.22,48.56);
    star.visible=show>0;
    if(!star.visible)return;
    const hand=cast.point('egill','hand',-.026,.074,-.028);
    const point=path(t,hand);
    const fly=ease(t,47.02,48.33);
    const chime=ease(t,SECOND_CHIME-.055,SECOND_CHIME+.09)-ease(t,SECOND_CHIME+.09,44.11);
    const size=(.111+s.spark*.074+chime*.058+.048*ease(t,46.26,47.2)-fly*.115)*show;
    star.position.copy(point);
    if(!s.back)star.position.z=Z+.081;
    star.scale.setScalar(size);
    star.rotation.set(0,(s.back?PI:0)+(reduced?0:.22*sin(t*4.5)),reduced?0:.17*sin(t*3.1),'YXZ');
    const {x,y,z}=star.position;
    lights.glow(x,y,z,size*6.4,.74*show,0xffd34d);
    if(!reduced && t>47.02){
      for(let i=1;i<=27;i++){
        const tail=path(t-i*.014,hand), k=1-i/28;
        const opacity=show*(.65+.32*sin(i*2.7));
        lights.speck(tail.x+.014*cos(i*4.),tail.y+.027*sin(i*1.7),tail.z,
          .068*k,opacity,i%3?0xffdf6f:0x9aefff);
      }
    }
    if(t>48.08){
      const pulse=ease(t,48.08,48.32)-ease(t,48.32,48.56);
      lights.glow(hand.x,hand.y,hand.z-.05,.56,pulse*.64,0xffde55);
    }
  };
}

/** A single threshold for the return journey. Uses the identical aperture
 * and amber/aqua light as the garden, with its own local clock and scale. */
export function returnGate(scene, reduced) {
  const crossing = new T.Vector4();
  const spark = { value: 0 };
  const mesh = new T.Mesh(new T.PlaneGeometry(5, 5), new T.ShaderMaterial({
    vertexShader: vertex, fragmentShader: curtain, transparent: true,
    blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide,
    uniforms: { gate: { value: new T.Vector3() }, crossing: { value: crossing }, spark },
  }));
  mesh.name = 'Leynileiðin heim';
  mesh.material.forceSinglePass = true;
  mesh.renderOrder = 3;
  mesh.rotation.y = Math.PI / 4;
  mesh.scale.set(1.7, 1.23, 1);
  mesh.visible = false;
  scene.add(mesh);
  return {
    mesh,
    frame(age, feet) {
      // The first bell strikes the keystone. The second opens the doorway.
      const t = age - LEAD_IN;
      mesh.visible = t > 0 && t < 5.2;
      if (!mesh.visible) return;
      const radius = ease(t, CHIME_GAP, 1.54) * (1 - ease(t, 3.65, 5.2));
      mesh.position.copy(feet);
      mesh.position.y += .76;
      mesh.position.x -= .48;
      mesh.position.z -= .48;
      crossing.set(radius, 1, 0, -t * (reduced ? .12 : .8));
      spark.value = ease(t, 0, .14) * (1 - ease(t, CHIME_GAP, 1.1));
    },
    dispose() { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); },
  };
}

export function starGate(scene,lights,reduced,lite) {
  const uniforms={
    gate:{value:new T.Vector3(X,Y,Z)},
    crossing:{value:new T.Vector4()},
    spark:{value:0},wave:{value:0},
  };
  function sheet(size,fragmentShader) {
    const mesh=new T.Mesh(new T.PlaneGeometry(size,size),new T.ShaderMaterial({
      vertexShader:vertex,fragmentShader,uniforms,
      side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    }));
    mesh.material.forceSinglePass=true;
    mesh.renderOrder=3;
    scene.add(mesh);
    return mesh;
  }
  const threshold=sheet(5,curtain);
  const pool=sheet(5,ripples);
  pool.position.set(X,.008,Z);
  pool.rotation.x=-PI/2;
  const spill=new T.PointLight(0xffcb72,0,3.8,2);
  scene.add(spill);
  const glitter=sparkles(lights,reduced,lite);
  const gem=keystone(scene,lights,reduced);
  return {
    horizon:{uniforms,shader:horizonShader},
    lightSurface:(material,side)=>tintLandscape(material,uniforms,side),
    frame(t,s,cast,camera){
      const clock=(t-FIRST_CHIME)*(reduced ? .14 : 1);
      const {radius:r,y,night,spark,flash}=s;
      uniforms.gate.value.y=y;
      uniforms.crossing.value.set(r,night,reduced?0:flash,clock);
      uniforms.spark.value=spark;
      uniforms.wave.value=reduced?0:s.wave;
      spill.intensity=(1.34*r+1.12*flash+.57*spark)*(reduced ? .62 : 1);
      spill.position.set(X,y+.67,Z);
      threshold.visible=r>0||spark>0;
      threshold.position.set(X,y,Z);
      pool.visible=r>0;
      gem(t,s,cast,camera);
      if(t>42.57&&t<49.19)glitter(t,s,clock);
    },
  };
}

// A cue for the butterfly to pause over the path just as the bell rings.
export function guide(t,moth) {
  if(t>41.8 && t<44.85){
    const touch=ease(t,41.8,FIRST_CHIME)-ease(t,43.25,44.85);
    const lift=ease(t,FIRST_CHIME,43.72);
    moth.x=lerp(moth.x,X-.5*lift,touch);
    moth.y=lerp(moth.y,1.54+.2*lift,touch);
    moth.z=lerp(moth.z,Z+.04,touch);
  }
  return moth;
}

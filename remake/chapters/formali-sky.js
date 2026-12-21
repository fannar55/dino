import * as T from 'three';
import { COASTS } from './formali-coasts.js';
import { seededRandom } from '../engine/random.js';
import { CUE, LENGTH } from './formali-score.js';

const radians = Math.PI / 180;
const dir = (lon, lat) => new T.Vector3().setFromSphericalCoords(1, (90-lat)*radians, (90+lon)*radians);
export const noise = `
  float hash(vec2 p) {
    vec3 a = fract(p.xyx * vec3(.1031,.11369,.13787));
    a += dot(a, a.yzx+19.19);
    return fract((a.x+a.y)*a.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  float clouds(vec2 p){
    return noise(p)*.54+noise(p*2.7)*.28+noise(p*6.8)*.13+noise(p*14.)*.05;
  }
`;

// One map for the wide shot, another for the last hundred kilometres. The
// smaller window keeps the Westfjords sharp without a huge world texture.
function land(doc, left, top, width, height, size) {
  const canvas = doc.createElement('canvas');
  canvas.width = size; canvas.height = size/2;
  const g = canvas.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0,0,size,size/2);
  g.fillStyle = 'white';
  for (const ring of COASTS) {
    g.beginPath();
    for(let i=0; i<ring.length; i+=2) {
      g.lineTo((ring[i]*.01-left)*size/width,(top-ring[i+1]*.01)*size/(height*2));
    }
    g.closePath();
    g.fill();
  }
  const tex = new T.CanvasTexture(canvas);
  tex.flipY = false;
  return tex;
}

export function planet(scene, doc) {
  const group = new T.Group();
  scene.add(group);
  const map = land(doc,-180,90,360,180,2048);
  const detail = land(doc,-32,71,26,13,1024);
  const clock = { value:0 };
  const earth = new T.Mesh(new T.SphereGeometry(10,192,128),new T.ShaderMaterial({
    uniforms:{ map:{value:map}, detail:{value:detail}, clock },
    vertexShader:`
      varying vec3 normalW;
      void main(){ normalW=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
    `,
    fragmentShader:noise + `
      uniform sampler2D map,detail;
      uniform float clock;
      varying vec3 normalW;
      void main() {
        vec3 n=normalize(normalW), eye=normalize(cameraPosition-10.*n);
        vec2 geo=vec2(atan(-n.z,n.x),asin(n.y))*57.29578;
        float onLand=texture2D(map, (geo-vec2(-180.,90.))/vec2(360.,-180.)).r;
        vec2 nearUV=(geo-vec2(-32.,71.))/vec2(26.,-13.);
        float d=min(min(nearUV.x,nearUV.y),min(1.-nearUV.x,1.-nearUV.y));
        onLand=mix(onLand,texture2D(detail,nearUV).r,smoothstep(.0,.1,d));
        float iceland=1.-smoothstep(.75,1.,length((geo-vec2(-19.,65.))/vec2(7.5,3.8)));
        vec2 p=geo*vec2(.55,1.);
        float field=clouds(p*.6);
        float hills=clouds(p*2.);
        float shelf=clouds(p*.15);
        float greenland=(1.-smoothstep(-39.,-25.,geo.x))*smoothstep(57.,68.,geo.y);
        float ice=smoothstep(69.,77.,geo.y+field*6.+greenland*6.);
        float glacier=1.-smoothstep(.39,.66,length((geo-vec2(-16.8,64.42))*vec2(.45,1.))+hills*.36);
        vec3 moss=mix(vec3(.16,.50,.39),vec3(.69,.8,.42),field);
        moss+=.10*sin(hills*25.)+vec3(.26,.17,.19)*smoothstep(.45,.7,hills);
        moss=mix(moss,vec3(.92,.97,1.),max(ice,max(glacier,smoothstep(.67,.75,hills)*iceland)));
        vec3 sea=mix(vec3(.014,.13,.34),vec3(.03,.61,.8),shelf);
        sea+=vec3(.01,.08,.08)*clouds(p*16.);
        float coast=texture2D(detail,nearUV,3.).r * iceland;
        sea+=vec3(.14,.46,.32)*coast;
        vec3 base=mix(sea,moss,onLand);
        float air=clouds(p*.45+vec2(.025*clock,0.));
        vec3 sun=normalize(vec3(.7,.57,-.61));
        float cover=smoothstep(.53,.73,air)*(1.-iceland*.89);
        base=mix(base,vec3(.92,.977,1.),cover*.89);
        float light=smoothstep(-.4,.74,dot(n,sun));
        base*=mix(vec3(.11,.18,.38),vec3(1.09,1.02,1.),light);
        float rim=pow(1.-clamp(dot(n,eye),0.,1.),3.);
        base=mix(base,vec3(.25,.68,1.),rim*.87);
        gl_FragColor=vec4(base+rim*rim*vec3(.55,.35,.08),1.);
      }
    `,
  }));
  group.add(earth);
  const shell = new T.Mesh(new T.SphereGeometry(10.85,96,64), new T.ShaderMaterial({
    side:T.BackSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 p; void main(){
      float dist=length(cross(cameraPosition,normalize(p-cameraPosition)));
      float v=pow(clamp((10.85-dist)/.85,0.,1.),3.);
      gl_FragColor=vec4(.22,.62,1.,v*.94);
    }`,
  }));
  group.add(shell);
  const rng=seededRandom('ljós á himni'), stars=[];
  for(let i=0;i<3300;i++){
    const p=dir(rng()*360,Math.asin(rng()*2-1)/radians).multiplyScalar(118);
    stars.push(p.x,p.y,p.z);
  }
  const points=new T.BufferGeometry();
  points.setAttribute('position',new T.Float32BufferAttribute(stars,3));
  group.add(new T.Points(points,new T.PointsMaterial({color:0xbce7ff,size:.45,transparent:true,opacity:.93})));
  return {
    frame(t,camera) {
      group.visible=t<10.5;
      if(!group.visible) return;
      clock.value=t;
      const progress=T.MathUtils.smootherstep(t,0,8.35);
      const zoom=Math.min(1,Math.pow(t/10.5,1.55));
      const target=dir(-69+50*progress,32+33*progress);
      const range=24*Math.pow(.022,zoom);
      camera.position.copy(target).multiplyScalar(10+range);
      camera.up.set(0,1,0);
      camera.lookAt(0,0,0);
      camera.rotateZ(.24*(1-progress));
      camera.fov=43;
      shell.visible=range>1.;
    },
    dispose(){map.dispose();detail.dispose();},
  };
}

// A sky at infinity, painted along the ray through each pixel. The sun never
// slides with the camera. The last tilt finds the first chapter's morning sky.
export function daylight(scene,horizon) {
  const time={value:0};
  const sky=new T.Mesh(new T.SphereGeometry(420,32,18),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{time,...horizon.uniforms},
    vertexShader:`varying vec3 ray;void main(){ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:noise+horizon.shader+`
      uniform float time;
      varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        float alt=smoothstep(-.08,.72,d.y);
        vec3 colour=mix(vec3(1.,.92,.76),vec3(.19,.62,.94),pow(alt,.57));
        vec2 p=d.xz/(max(d.y,.02)+.08);
        float veil=clouds(p*1.6+time*.012);
        colour=mix(colour,mix(vec3(.89,.895,.97),vec3(1.,.998,.93),smoothstep(.5,.71,veil)),
          smoothstep(.5,.65,veil)*smoothstep(.01,.2,d.y));
        if(time<15.){
          float low=noise(vec2(7.*d.x+time*.068,d.y*25.+noise(d.xz*4.)));
          colour=mix(colour,vec3(1.,.957,.878),.49*smoothstep(.48,.88,low)*(1.-smoothstep(.18,.42,d.y)));
        }
        float s=length(d-normalize(vec3(-.12,time<15. ? .21:.64,-1.)));
        colour+=vec3(1.,.7,.32)*(.35*exp(-s*4.)+.7*exp(-s*12.)+1.-smoothstep(.048,.051,s));
        gl_FragColor=vec4(horizonLight(colour,d),1.);
      }
    `,
  }));
  sky.renderOrder=-10;
  sky.frustumCulled=false;
  scene.add(sky);
  return (t,camera)=>{time.value=t;sky.visible=t>=10.5;sky.position.copy(camera.position);};
}

// The two banks of cloud cover a change of scale. This screen-space pass also
// gives the corners a gentle fall-off and carries us into the game's own fade.
export function lens(scene, fromBook=false) {
  const time={value:0};
  const sheet=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{time},defines:fromBook?{FROM_BOOK:1}:{},transparent:true,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:noise+`
      uniform float time;
      varying vec2 coord;
      void main(){
        vec2 p=coord*2.-1.;
        float vignette=.24*smoothstep(.12,1.95,dot(p,p));
        vec3 tint=vec3(.02,.015,.11);
        float a=vignette;
        float dt=min(abs(time-10.5),abs(time-15.));
        if(dt<1.38){
          float n=clouds(p*2.2+vec2(time*.67,time*.11));
          float cover=1.-smoothstep(.06,.68,dt-.65*n);
          tint=mix(tint,vec3(.87,.93,1.)+n*.15,smoothstep(.0,.32,cover));
          a=mix(a,1.,cover);
        }
        // Honey-coloured light broken up by the canopy at the far end of the trail.
        float woods=smoothstep(36.,43.,time)*(1.-smoothstep(44.6,45.1,time))
          +smoothstep(51.75,52.4,time)*(1.-smoothstep(55.8,56.35,time))
          +smoothstep(60.15,61.25,time)*(1.-smoothstep(61.5,62.15,time));
        if(woods>0.){
          float beam=atan(p.x-.24,1.72-p.y);
          float breaks=smoothstep(.5,.8,noise(vec2(beam*31.,time*.23)));
          float mist=woods*breaks*.185*smoothstep(-.9,1.32,p.y)*exp(-abs(beam)*3.);
          tint=(tint*a*(1.-mist)+vec3(1.,.96,.68)*mist)/max(.0001,a+(1.-a)*mist);
          a=a+(1.-a)*mist;
        }
        float gold=smoothstep(${CUE.lift},${CUE.cut-.06},time)*(1.-smoothstep(${CUE.cut+.02},${CUE.cut+.78},time));
        tint=(tint*a*(1.-gold)+vec3(1.,.968,.827)*gold)/max(.0001,a+(1.-a)*gold);
        a=mix(a,1.,gold);
        float fade=max(1.-smoothstep(0.,1.25,time),smoothstep(${CUE.fade},${LENGTH-.06},time));
        float opacity=a+(1.-a)*fade;
        vec3 veil=tint*a*(1.-fade)/max(opacity,.0001);
        #ifdef FROM_BOOK
          if(time<1.25)veil+=vec3(1.,.968,.827)*fade/max(opacity,.0001);
        #endif
        gl_FragColor=vec4(veil,opacity);
      }
    `,
  }));
  sheet.frustumCulled=false;
  sheet.renderOrder=10000;
  scene.add(sheet);
  return t=>{time.value=t;};
}

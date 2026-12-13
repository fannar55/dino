// The brass letters are actual bevelled outlines of the game's Nunito.
// Merge the glyphs in each line. The vertex shader carries the separate
// arrivals so the complete title takes two draws, including the bevels.
import * as T from 'three';
import { TITLE, CUE } from './formali-score.js';
import { EM, GLYPHS } from './formali-letters.js';

const { smoothstep:ease }=T.MathUtils;
const TRACK=.046;

function shapes(letter){
  const [, ...paths]=GLYPHS[letter];
  const glyph=new T.ShapePath();
  for(const [x,y,...commands] of paths){
    glyph.moveTo(x/EM,y/EM);
    for(const c of commands){
      if(c.length===2)glyph.lineTo(c[0]/EM,c[1]/EM);
      else glyph.quadraticCurveTo(c[0]/EM,c[1]/EM,c[2]/EM,c[3]/EM);
    }
  }
  return glyph.toShapes(false);
}

function lineGeometry(text,lite,spacing) {
  const pos=[], normal=[], centres=[];
  const width=[...text].reduce((w,c)=>w+GLYPHS[c][0]/EM+spacing,-spacing);
  let pen=-width/2;
  for(const [index,c] of [...text].entries()){
    const advance=GLYPHS[c][0]/EM;
    if(c!==' '){
      const shape=shapes(c);
      const geometry=new T.ExtrudeGeometry(shape,{
        depth:.115,curveSegments:lite?3:5,bevelEnabled:true,
        bevelSegments:lite?2:3,bevelSize:.014,bevelThickness:.022,
      });
      const {position:p,normal:n}=geometry.attributes;
      for(let i=0;i<p.count;i++){
        pos.push(p.getX(i)-advance/2,p.getY(i)-.28,p.getZ(i)-.137);
        normal.push(n.getX(i),n.getY(i),n.getZ(i));
        centres.push(pen+advance/2,index/(text.length-1));
      }
      geometry.dispose();
    }
    pen+=advance+spacing;
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  geo.setAttribute('slot',new T.Float32BufferAttribute(centres,2));
  geo.userData.width=width;
  return geo;
}

const vertex=`
  attribute vec2 slot;
  uniform float seconds,book,calm;
  varying vec3 localN;
  varying vec2 uvTitle;
  varying float ready;
  void main(){
    float u=slot.y, w=(u-.5)*2.;
    float arrive=mix(.0,.90*u,1.-calm);
    float t=seconds-arrive*(1.-book)*1.12;
    ready=smoothstep(.0,.33,t);
    float settle=sin(7.7*t)*exp(-max(0.,t)*4.2);
    float rise=smoothstep(-.04,.46,t);
    float ang=(1.-calm)*((1.-rise)*-.86+settle*.19);
    float c=cos(ang),s=sin(ang);
    mat3 turn=mat3(c,0.,s,0.,1.,0.,-s,0.,c);
    float bank=-.11*w*(1.-book);
    mat2 roll=mat2(cos(bank),sin(bank),-sin(bank),cos(bank));
    vec3 p=turn*position;
    p.xy=roll*p.xy;
    p.y*=mix(1.235,1.08,book);
    p.x+=slot.x;
    p.y+=(1.-book)*(.29-.29*w*w);
    p.y+=(1.-calm)*((rise-1.)*.61+settle*.18);
    p.z+=(1.-calm)*((rise-1.)*.82+settle*.22);
    localN=turn*normal;
    localN.xy=roll*localN.xy;
    uvTitle=vec2(u+position.x*.088,position.y);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;
const fragment=`
  uniform float book,clock,calm,opacity;
  varying vec3 localN;
  varying vec2 uvTitle;
  varying float ready;
  void main(){
    float x=uvTitle.x, y=uvTitle.y;
    vec3 n=normalize(localN);
    float front=smoothstep(.27,.99,n.z);
    vec3 brass=mix(vec3(.94,.44,.066),vec3(1.,.79,.255),smoothstep(-.31,-.04,y));
    brass=mix(brass,vec3(1.,.96,.68),smoothstep(-.01,.31,y));
    brass=mix(brass,mix(vec3(1.,.83,.56),vec3(1.,1.,.95),smoothstep(-.34,.14,y)),book);
    vec3 side=mix(vec3(.33,.096,.073),vec3(.86,.43,.082),clamp(.65+n.x*.51+n.y*.57,0.,1.));
    vec3 color=mix(side,brass,front);
    float glint=pow(max(0.,dot(n,normalize(vec3(-.14,.66,.72)))),9.);
    color+=vec3(.57,.48,.32)*glint+.11*max(0.,n.y);
    float band=x-.48-.79*(clock-${CUE.glint})-.23*y;
    float shine=exp(-abs(band)*26.)+.21*exp(-abs(band+.10)*40.);
    color+=vec3(.86,.79,.53)*shine*(1.-calm);
    color+=vec3(.44,.45,.37)*(1.-ready);
    if(ready<=.002)discard;
    gl_FragColor=vec4(color,ready*opacity);
  }`;

export function titleLine(text,reduced,lite,book=1,spacing=TRACK) {
  const material=new T.ShaderMaterial({
    vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:true,
    uniforms:{seconds:{value:0},clock:{value:0},book:{value:book},calm:{value:Number(reduced)},opacity:{value:1}},
  });
  const mesh=new T.Mesh(lineGeometry(text,lite,spacing),material);
  mesh.name=text;
  mesh.frustumCulled=false;
  mesh.renderOrder=12;
  return mesh;
}

export function lettering(group,reduced,lite) {
  const lines=TITLE.map((text,i)=>titleLine(text,reduced,lite,1-i));
  group.add(...lines);
  return (t,portrait)=>{
    for(const [i,m] of lines.entries()){
      const at=i?CUE.sweep:CUE.book;
      m.visible=t>=at;
      const scale=(i?2:portrait?1.52:1.13)/m.geometry.userData.width;
      const enter=reduced?1:ease(t,at,at+.89);
      m.scale.set(scale,scale*(portrait?1.14:1),scale);
      m.position.set(0,i?-.051:.188+(portrait ? .055 : 0),.052*enter);
      m.material.uniforms.seconds.value=t-at;
      m.material.uniforms.clock.value=t;
    }
  };
}

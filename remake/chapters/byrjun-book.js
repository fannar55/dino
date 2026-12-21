// Bókin lifnar við. Two small sets on a bound book. All dimensions are in the
// same space as the camera, Egill, the butterfly and the star on the door.
import * as T from 'three';
import { mergeGeometries } from '../../dist/vendor/BufferGeometryUtils.js';
import { seededRandom } from '../engine/random.js';
import { goldStar } from './gold-star.js';
import { foregroundFrond } from './ferdin-journey-props.js';

const {sin,cos,PI}=Math;
export const DOOR={x:1.38,y:1.139,z:.55};
const v=(x,y,z)=>new T.Vector3(x,y,z);
const surface=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.65,...extra});
function add(parent,mesh,x=0,y=0,z=0){
  parent.add(mesh);
  mesh.position.set(x,y,z);
  return mesh;
}
const shape=(parent,geo,mat,...pos)=>add(parent,new T.Mesh(geo,mat),...pos);
const group=(parent,...pos)=>add(parent,new T.Group(),...pos);

// Bake the static paper, leaves and brass together. Keep the door on a
// separate pivot. A hundred branches should not cost a hundred draws.
function bake(root, combine=false){
  const buckets=new Map(), originals=new Set();
  root.updateMatrixWorld(true);
  root.traverse(o=>{
    if(!o.isMesh)return;
    const {geometry,material}=o;
    // All opaque untextured paper and paint share the same lighting.
    // Keep the windows separate so that the child can light them.
    const bucket=combine && material.isMeshStandardMaterial && !material.metalness ? null : material;
    if(!buckets.has(bucket))buckets.set(bucket,[]);
    const g=geometry.index ? geometry.toNonIndexed() : geometry.clone();
    // Keep the portal shader's coordinates local to the aperture.
    if(material.isShaderMaterial)g.setAttribute('local',g.attributes.position.clone());
    if(!bucket){
      const colours=new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3);
      for(let i=0;i<colours.count;i++)colours.setXYZ(i,material.color.r,material.color.g,material.color.b);
      g.setAttribute('color',colours);
    }
    buckets.get(bucket).push(g.applyMatrix4(o.matrixWorld));
    originals.add(geometry);
  });
  root.clear();
  for(const [mat,parts] of buckets){
    shape(root,mergeGeometries(parts),mat ?? surface(0xffffff,{vertexColors:true,side:T.DoubleSide}));
    for(const g of parts)g.dispose();
  }
  for(const g of originals)g.dispose();
}

function thresholdLight(){
  return new T.ShaderMaterial({
    uniforms:{open:{value:0},clock:{value:0}},
    vertexShader:`
      varying vec2 p;
      attribute vec3 local;
      void main(){p=local.xy-vec2(0.,.70);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 p;
      uniform float open,clock;
      void main(){
        float r=length(p);
        float a=atan(p.y,p.x)+r*3.-clock*.49;
        float shaft=pow(.5+.5*sin(a*12.+.8*sin(a*7.+clock)),4.);
        float halo=exp(-r*7.5);
        float rim=exp(-abs(r-.33-.05*cos(a*3.))*21.);
        float ribbon=pow(.5+.5*cos(a*4.+r*13.-clock*1.35),5.);
        vec3 c=mix(vec3(.045,.126,.385),vec3(.09,.65,.83),ribbon*.51+halo+shaft*.21);
        c+=vec3(.32,.44,.51)*rim*(.36+shaft);
        c+=vec3(1.,.61,.12)*halo*(1.6+shaft)+vec3(1.,.975,.75)*exp(-r*13.);
        gl_FragColor=vec4(mix(vec3(1.,.98,.74),c,open),1.);
      }
    `,
  });
}

export function popUp(scene,lite,{miniature=false,art={}}={}){
  const rand=seededRandom('Dyrnar í skóginum');
  const fixed=group(scene),steps=[];
  const paper=new T.Group();
  fixed.add(paper);
  paper.position.set(0,.1,0);
  paper.rotation.x=.265;
  const island=group(paper,0,.098,0);
  const leaves=surface(0xffe7c1),yellow=surface(0xe6982b,{metalness:.35,roughness:.5}),cover=surface(miniature?0x93542b:0x592f38);
  const velvet=surface(0x138782);
  const A=new T.BoxGeometry(1,1,1),sphere=new T.SphereGeometry(1,miniature?7:lite?8:14,miniature?5:lite?5:9);
  const cube=(p,x,y,z,w,h,d,m)=>{const a=shape(p,A,m,x,y,z);a.scale.set(w,h,d);return a};
  // The binding and the curved, gold-edged pages.
  const seam=shape(paper,new T.CylinderGeometry(.238,.238,3.8,28),cover,0,-.165,0);
  seam.rotation.x=PI/2;
  function oval(p,x,y,z,w,h,d,mat){
    const el=shape(p,sphere,mat,x,y,z);
    el.scale.set(w,h,d);
    return el;
  }
  const leafMaterials=[0xf1bc6d,0xc99356,0xefaf57,0xffd791,0xffeac4].map(x=>surface(x,{side:T.DoubleSide}));
  function leafY(x,u){
    return .045+.186*(1-Math.exp(-x*2.9))+.098*sin(x*1.12-.32)+.01*x-(1-u)*.27;
  }
  for(const sign of [-1,1]){
     cube(paper,sign*1.74,-.296,0,3.48,.142,3.86,cover);
     cube(paper,sign*1.74,-.291,0,3.49,.045,3.89,yellow);
     cube(paper,sign*3.366,-.268,1.77,.25,.19,.33,yellow);
     cube(paper,sign*3.366,-.268,-1.77,.25,.19,.33,yellow);
     if(!miniature){
       // A stitched lip runs just below the fore-edge.
       for(let j=0;j<46;j++)cube(paper,sign*(.28+.061*j),-.233,1.938,.038,.009,.009,leaves);
     }
     const segments=miniature?14:lite?24:36;
     for(let i=0;i<16;i+=miniature?3:1){
         const f=i/15,W=3.38-.18*f,d=1.86-.115*f;
         const geo=new T.PlaneGeometry(W,2*d,segments,1);
         const pos=geo.attributes.position;
         for(let j=0;j<pos.count;j++){
           const x=W/2+pos.getX(j), z=pos.getY(j);
           const y=leafY(x,f)*f+.01*f-(1-f)*.222;
           pos.setXYZ(j,x*sign,y,z);
         }
         geo.computeVertexNormals();
         shape(paper,geo,leafMaterials[i===15?4:i%4]);
         if(i>0){
           const sides=[];
           for(let j=0;j<=segments;j++){
             const x=W*j/segments;sides.push(v(x*sign,leafY(x,f)*f+.01*f-(1-f)*.222,d));
           }
           const side=new T.CatmullRomCurve3(sides);
           shape(paper,new T.TubeGeometry(side,segments,.014,4,false),leafMaterials[i%4]);
         }
     }
  }
  if(!art.bokarband){
    const bookmark=cube(paper,2.4,-.038,1.91,.34,.053,.99,velvet);bookmark.rotation.x=.36;
    const zig=add(paper,goldStar(),2.4,-.087,2.18);
    zig.scale.setScalar(.095);zig.rotation.x=-1.24;
  }
  // Seljahverfi on the left leaf, evergreens on the right.
  const green=[0x347771,0x459369,0x78a54e,0x396652,0x294e4d,0x163a43,0x8db353].map(c=>surface(c));
  const orange=surface(0xc97429),red=surface(0xd43735),cream=surface(0xffefcf),wood=surface(0x613a28),lightsOn=new T.MeshBasicMaterial({color:0xffe386});
  const yard=group(island,-1.6,.128,-.312);
  function house(p){
    const x=-.17,y=.32;
    cube(p,x,y,0,.99,.69,.76,cream);
    const v1=new T.Shape();
    v1.moveTo(-.492,0);v1.lineTo(0,.451);v1.lineTo(.492,0);
    shape(p,new T.ExtrudeGeometry(v1,{depth:.758,bevelEnabled:false}),cream,x,.649,-.378);
    for(const s of [-1,1]){
     const roof=cube(p,x+s*.292,.854,0,.808,.065,.933,red);
     roof.rotation.z=-s*.748;
     cube(p,x+s*.294,.395,.393,.23,.235,.034,wood);
     for(let j=0;j<4;j++)cube(p,x+s*.294+(j%2-.5)*.099,.398+((j>>1)-.5)*.104,.417,.088,.096,.018,lightsOn);
    }
    cube(p,x,.776,.395,.16,.188,.031,wood);
    cube(p,x,.78,.414,.128,.16,.036,lightsOn);
    cube(p,x,.238,.392,.218,.476,.065,wood);
    cube(p,x,.364,.431,.135,.141,.032,lightsOn);
    cube(p,x+.275,.965,-.12,.117,.354,.17,cream);
    cube(p,x+.275,1.145,-.12,.141,.05,.19,orange);
    for(let i=0;i<6;i++)cube(p,x-.18+i*.068,.934+(.165-Math.abs(i-2.5)*.067),.465,.074,.022,.03,red);
  }
  function tree(p,x,z,size,conifer=false){
    const plant=group(p,x,0,z);plant.scale.setScalar(size);
    shape(plant,new T.CylinderGeometry(.028,.065,.746,8),wood,0,.354,0);
    if(!conifer){
      for(let j=0;j<6;j++)oval(plant,.13*sin(j*13),.79+.16*cos(j*22),.12*sin(j*24),.232,.302,.23,green[Math.floor(rand()*4)]);
    }else{
     for(let i=0;i<4;i++)shape(plant,new T.ConeGeometry(.302-i*.045,.46,9),green[i%2?0:4],0,.371+i*.207,0);
    }
  }
  for(const side of [-1,1]){
    oval(island,side*1.641,.09,0,1.429,.204,1.34,green[side===1?4:2]);
    for(let j=0;j<28;j++){
      let a=j*6.28/28;
      oval(island,side*1.7+1.23*sin(a),.16,1.13*cos(a),.074+rand()*.235,.07+rand()*.11,.18,green[Math.floor(rand()*4)]);
    }
  }
  if(!art.raudathak)house(yard);
  if(!art.birki){
    tree(yard,-.862,-.42,1.2);tree(yard,-1.07,-.04,.85);tree(yard,.31,-.54,1.09);
    tree(yard,.84,-.58,.95);tree(yard,-.504,.87,.395);
  }
  const posts=art.raudathak?5:8;
  for(let i=0;i<posts;i++){
    const h=.143+.028*sin(i*2.32);
    cube(yard,-.182+(i-posts+1)*.124,.28,.988,.088,h+(art.raudathak ? .075 : .095),.034,cream);
  }
  if(art.raudathak)cube(yard,-.43,.286,.996,.615,.041,.045,cream);
  else cube(yard,-.634,.286,.996,.981,.041,.045,cream);
  if(!art.grenitre){
    for(let i=0;i<(miniature?10:17);i++){
      const f=i/17;tree(island,1.05+1.94*f,-.753+rand()*.7,.9+.87*rand(),true);
    }
    tree(island,2.92,-.54,1.84,true);tree(island,2.49,.114,1.33,true);
    for(let i=0;i<7;i++)tree(island,2.14+.72*rand(),rand(),.3+.39*rand(),true);
  }
  for(let i=0;i<9;i++){
    const x=.25+i*.189;
    cube(island,-x,.319,1.13-.78*x,.148,.012,.191,leaves).rotation.y=-.63;
  }

  // A fixed arch with a luminous interior. The leaf turns around the left jamb.
  const threshold=group(fixed,DOOR.x,.349,.32);
  const brass=surface(0xd89837,{metalness:.22,roughness:.43}),midnight=surface(0x07313e);
  const teal=surface(0x115e63),twinkle=new T.MeshBasicMaterial({color:0xffe485});
  const daylight=thresholdLight();
  function archway(parent,r,d,x,z,mat){
     const s=new T.Shape();
     s.moveTo(-r,0);s.lineTo(r,0);s.lineTo(r,.791);s.absarc(0,.791,r,0,PI,false);s.closePath();
     return shape(parent,new T.ExtrudeGeometry(s,{depth:d,bevelThickness:.011,bevelSize:.014,bevelSegments:2,curveSegments:miniature?26:14}),mat,x,0,z);
  }
  archway(threshold,.541,.145,0,-.177,midnight);
  archway(threshold,.509,.071,0,-.036,brass);
  // Fit the luminous opening to the slightly lower crown of the carved door.
  const opening=archway(threshold,art.stjornudyr ? .454 : .471,.037,0,.033,daylight);
  if(art.stjornudyr)opening.scale.y=.954;
  const hinge=group(scene,DOOR.x-.45,.349,.405);
  if(!art.stjornudyr){
    archway(hinge,.442,.034,.45,0,midnight);
    archway(hinge,.408,.014,.45,.041,teal);
    for(let i=1;i<8;i++){
      const x=(i-4)*.1,h=.791+Math.sqrt(.405**2-x*x);
      cube(hinge,.45+x,h/2,.067,.011,h,.006,midnight);
    }
    shape(hinge,new T.TorusGeometry(.221,.015,8,42),brass,.45,.79,.089);
    oval(hinge,.45,.79,.078,.217,.217,.023,midnight);
  }
  if(!art.birkibogi)for(const sign of [-1,1]){
    cube(threshold,sign*.529,.403,0,.124,.812,.166,midnight);
    cube(threshold,sign*.531,.415,.08,.046,.83,.032,brass);
    for(const y of [.113,.824])cube(threshold,sign*.531,y,.012,.178,.085,.219,brass);
    for(const y of [.253,.391,.538,.686])oval(threshold,sign*.531,y,.107,.019,.019,.019,twinkle);
  }
  for(let i=0;i<13;i++){
    const a=PI*i/12;
    oval(threshold,.49*cos(a),.791+.49*sin(a),.056,.017,.017,.017,twinkle);
  }
  const gem=add(hinge,goldStar(),.45,.79,.123);gem.scale.setScalar(.184);
  if(miniature){
    oval(hinge,.761,.457,.084,.043,.063,.02,brass);
    oval(hinge,.761,.455,.153,.045,.045,.045,twinkle);
  }
  cube(threshold,0,.066,.147,1.12,.123,.365,brass);
  cube(threshold,0,.131,.147,1.12,.017,.363,twinkle);
  if(miniature)for(let i=0;i<10;i++){
    const t=i/9;
    const x=-.57+1.995*t,zz=1.046+.264*sin(t*4.29),yy=.234+.166*t*t-.074*sin(t*4.15);
    steps.push([x,yy,zz]);
    oval(fixed,x,yy,zz,.101,.031,.146,twinkle);
  }
  if(miniature){
    bake(fixed);
    return {hinge,gem,steps,light:daylight.uniforms,windows:lightsOn};
  }
  // A ribbon bridges the two curved pages. Follow its tangent when
  // placing each of the ten lights in the opening score.
  const track=new T.CatmullRomCurve3([
    v(-.65,.262,1.015),v(-.455,.237,1.155),v(-.218,.227,1.249),
    v(.09,.212,1.278),v(.42,.212,1.251),v(.76,.234,1.168),
    v(1.075,.288,.997),v(1.308,.392,.78),v(1.377,.496,.576)
  ]);
  const pathMat=surface(0x0d5255);
  function trail(w,y){
    return Array.from({length:33},(_,i)=>{
      const p=track.getPointAt(i/32),a=track.getTangentAt(i/32);
      return p.add(v(-a.z*w,y-a.x*w*.21,a.x*w));
    });
  }
  for(const [a,b,y,z,m] of [[-.125,.125,-.006,-.006,pathMat],[-.125,-.125,-.006,-.052,brass],[.125,.125,-.006,-.052,brass],[.125,-.125,-.052,-.052,wood]]){
    const l=trail(a,y),r=trail(b,z),pts=[];
    for(let i=0;i<32;i++)pts.push(l[i],r[i],l[i+1],r[i],r[i+1],l[i+1]);
    const g=new T.BufferGeometry().setFromPoints(pts);g.computeVertexNormals();
    g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(pts.length*2),2));
    shape(fixed,g,m);
  }
  for(const off of [-.123,.123])shape(fixed,new T.TubeGeometry(new T.CatmullRomCurve3(trail(off,.003)),32,.012,6,false),yellow);
  for(let i=0;i<10;i++){
    const t=(i+.41)/10;
    const pos=track.getPointAt(t),a=track.getTangentAt(t);
    const spot=group(fixed,pos.x,pos.y+.012,pos.z);
    const pitch=Math.atan2(-a.z,a.x);
    spot.rotation.order='YXZ';spot.rotation.y=pitch;spot.rotation.x=.21*a.x;spot.rotation.z=Math.asin(a.y);
    steps.push(spot.position.toArray());
    if(i===4){
       const compass=add(spot,goldStar(),0,.012,0);
       compass.rotation.x=-PI/2;compass.scale.setScalar(.095);
    }else{
       shape(spot,new T.CylinderGeometry(.062,.065,.016,8),brass);
       shape(spot,new T.CylinderGeometry(.048,.051,.011,8),twinkle,0,.012,0);
    }
  }

  // Out-of-focus foliage frames the binding, clear of the button and corners.
  const fern=foregroundFrond();
  const inks=[0x082736,0x0b1c34,0x165057,0x0a3649].map(color=>new T.MeshBasicMaterial({color,side:T.DoubleSide}));
  for(const side of [-1,1]){
    for(let i=0;i<15;i++){
      const leaf=shape(fixed,fern,inks[i%4],side*(5.72+rand()*2.21),-1.54+rand()*.7,.9+rand()*2.1);
      leaf.rotation.set(0,rand()*6,side*(rand()-.36)*1.24,'ZXY');
      leaf.scale.setScalar(.5+rand()*1.65);
    }
  }
  bake(fixed,true);
  return {hinge,gem,steps,light:daylight.uniforms,windows:lightsOn};
}

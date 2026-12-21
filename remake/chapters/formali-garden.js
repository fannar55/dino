// The red gables, the last little yard in the street, and the way into the birches.
// The house is a composite. All distances are stage metres, relative to the gate.
import * as T from 'three';
import { goldStar } from './gold-star.js';
import { seededRandom } from '../engine/random.js';
import { createSpeciesLibrary } from '../world/forest/species.js';
import { plantGeometry } from './ferdin-journey-props.js';

const { sin, cos, PI, sqrt, abs } = Math;
const { smoothstep } = T.MathUtils;
const v = (x,y,z) => new T.Vector3(x,y,z);
const RED=0xbb3440, CREAM=0xffefcf, WOOD=0xab5e38, GLASS=0x416682;
const tiles=[0x9a3946,0x297488,0x314d6c,0x617b89,0xe3af4e,0x379587,0xc84837];
const foliage=[0x639f45,0x7fbb40,0xb0cb45,0x539838,0x89b637,0x46935e];
const pick=(rng,arr)=>arr[Math.floor(rng()*arr.length)];

export function trail(z) {
  const d=Math.max(0,-4-z);
  return 3.5+.88*sin(.43*d)*smoothstep(d,0,4);
}

// All copies of one species use one mesh and one material. Keep the GLB
// node's quantization scale in every instance, including nonuniform stems.
export function grove(parent,source,rows,extra={}) {
  const material = new T.MeshLambertMaterial({
    vertexColors:!!source.geometry.attributes.color, map:source.material.map,
    side:T.DoubleSide, ...extra
  });
  const mesh = new T.InstancedMesh(source.geometry,material,rows.length);
  const dummy = new T.Object3D();
  for (const [i,[x,y,z,width,height,depth,yaw,tint]] of rows.entries()) {
    dummy.position.set(x,y,z);
    dummy.rotation.y=yaw;
    dummy.scale.set(width,height,depth).multiply(source.scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(i,dummy.matrix);
    if(tint !== undefined)mesh.setColorAt(i,new T.Color(tint));
  }
  mesh.name=source.name;
  mesh.receiveShadow=true;
  parent.add(mesh);
  return mesh;
}

// Batch repeated shapes by material and geometry, including the thin ribs of the
// metal roof and individual leaflets. No object per blade of grass in the loop.
function kit(group, shadows=true, forest=false, lite=false) {
  const shapes={
    box:new T.BoxGeometry(),
    round:new T.IcosahedronGeometry(1,lite?0:1),
    globe:new T.SphereGeometry(1,32,24),
    bud:new T.IcosahedronGeometry(1,0),
    pole:new T.CylinderGeometry(.76,1,1,lite?5:8),
    peak:new T.ConeGeometry(1,1,lite?4:6),
    // A solid triangular prism. Gable end at +z.
    gable:new T.ExtrudeGeometry(new T.Shape([
      new T.Vector2(-.5,0), new T.Vector2(.5,0), new T.Vector2(0,1),
    ]),{depth:1,bevelEnabled:false}).translate(0,0,-.5),
  };
  const sets=new Map(), dummy=new T.Object3D();
  const mat=new T.MeshLambertMaterial();
  if(forest) {
    // Deeper values at the roots and cooler shadows on the undersides of leaves.
    mat.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 branch;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n branch=(instanceMatrix*vec4(position,1.)).xyz;');
      shader.fragmentShader='varying vec3 branch;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float light=.55+.45*smoothstep(.02,1.3,branch.y);
        float waves=.5+.5*cos(branch.x*3.1+branch.z*1.77+sin(2.2*branch.y))*sin(branch.y*3.41+branch.x*1.3);
        vec3 hue=mix(vec3(.50,.75,.88),vec3(1.,1.,.98),waves);
        diffuseColor.rgb*=hue*light;`);
    };
  }
  function put(kind,colour,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    dummy.position.set(x,y,z); dummy.scale.set(w,h,d);
    dummy.rotation.set(rx,ry,rz,'YXZ');
    dummy.updateMatrix();
    if(!sets.has(kind)) sets.set(kind,[]);
    sets.get(kind).push([dummy.matrix.clone(),colour]);
  }
  function stick(colour,x,y,z,dx,dy,dz,r){
    const len=Math.hypot(dx,dy,dz);
    const rot=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(v(0,1,0),v(dx,dy,dz).normalize()),'YXZ');
    put('pole',colour,x+dx/2,y+dy/2,z+dz/2,r,len,r,rot.x,rot.y,rot.z);
  }
  function finish(){
    for(const [kind,instances] of sets){
      const o=new T.InstancedMesh(shapes[kind],mat,instances.length);
      const colour=new T.Color();
      for(const [i,[matrix,tone]] of instances.entries()){
        o.setMatrixAt(i,matrix);
        o.setColorAt(i,colour.set(tone));
      }
      o.castShadow=shadows && kind!=='bud' && kind!=='peak';
      o.receiveShadow=shadows;
      group.add(o);
    }
    sets.clear();
  }
  return {put,stick,finish,box:(...a)=>put('box',...a),oval:(...a)=>put('round',...a)};
}

export function harbour(scene,reduced=false) {
  const city = new T.Group();
  scene.add(city);
  const r=seededRandom('Esjan'), {put,box,oval,finish}=kit(city,false);
  const clock={value:0};
  city.tick=t=>{clock.value=reduced?0:t;};
  // A turquoise bay with long broken lines of reflection and distant ridges.
  box(0x418fae,0,-1,-70,780,1,590);
  oval(0x7ca952,0,-6,32,172,7.2,117);
  box(0x7a9a62,0,.1,17,150,1,79);
  for(let i=0;i<470;i++) box(0xace2e2,r()*260-130,-.42,-27-r()*110,r()*6,.02,r()*.31);
  for(let i=0;i<46;i++){
    const x=r()*510-285, h=10+r()*21, z=-112-r()*38;
    put('bud',0x536d96,x,-6,z,42,h,32,0,r()*4);
    put('bud',0xe8ecf1,x,h*.59-2,z,12,h*.31,11,0,r()*4);
  }
  const ridge=seededRandom('fjallgarður');
  for(let i=0;i<25;i++){
    const x=-228+i*18;
    put('bud',0x6a83ab,x,-2,-174-ridge()*28,55,29+ridge()*16,29,0,ridge()*4);
  }
  for(let z=-19;z<47;z+=4.5) for(let x=-62;x<62;x+=3.8) {
    if((abs(x)<6 && abs(z)<8)||r()<.08) continue;
    const h=1.2+r()*2.5;
    const dx=x+(r()-.5)*.8, dz=z+(r()-.5)*.57;
    const turn=r()>.5?0:PI/2;
    box(pick(r,[0xfcebd4,0xf5c384,0xe1e0cf,0xd1dadc,0xf2cebe]),dx,h/2+.5,dz,2.1,h,2.7,0,turn);
    put('gable',pick(r,tiles),dx,h+.49,dz,2.4,1.1,3,0,turn);
    for(const a of [-.54,.54]){
      box(GLASS,dx+a,h-.14,dz+(turn?1.06:1.36),.54,.51,.035);
      box(GLASS,dx+(turn?1.36:1.06),h-.14,dz+a,.035,.51,.51);
    }
    if(r()>.46)box(0xfff1de,dx-.47,h+1.13,dz-.27,.34,1.12,.34);
    put('bud',pick(r,foliage),dx+1.55,1.54,dz+.6,.86,.91+r()*.84,.9);
    if(r()>.45)put('peak',0x367157,dx+1.57,1.84,dz-.67,.62,3.8,.62);
  }
  for(let i=0;i<30;i++){
    box(0xc0ad96,-58+i*4,.51,-22-r()*3,4,.34,6+r()*7);
  }
  for(const [x,z] of [[-26,-44],[-38,-51],[18,-35]]){
    box(0xeff4d8,x,.1,z,4.33,.81,1.57,0,-.52);
    box(0x285682,x,.69,z,1.57,.82,1.23);
    put('pole',CREAM,x,2.61,z,.07,4.99,.07);
    put('gable',CREAM,x+1.1,1,z,2,3.68,.14);
    box(0xa0e4e6,x-4.1,-.38,z-2.04,6,.05,1.4,0,-.52);
  }
  // The ranks of basalt columns and the clock tower on Skólavörðuholt.
  for(let i=-12;i<=12;i++){
    const h=2+11*Math.pow(1-abs(i)/13,2.5);
    box(0xe4ddcd,i*.42,h/2+.5,1.15-abs(i)*.07,.38,h,2.5);
  }
  box(CREAM,0,8.5,1,2.7,16,2.6);
  box(0xdcd9c4,0,3,-3,4,5,8);
  put('gable',0x5c8482,0,5.5,-3,4.2,2,8);
  for(let i=-1;i<=1;i++)box(0x536778,i*.54,11,2.32,.29,5.2,.1);
  oval(0x334857,0,15,2.35,.76,.76,.1);
  oval(CREAM,0,15,2.41,.63,.63,.07);
  box(GLASS,.12,15.1,2.51,.1,.79,.05,0,0,.4);
  put('peak',0x477775,0,18,1,1.95,3.8,1.95);
  box(CREAM,0,20.2,1,.12,1.62,.12);
  box(CREAM,0,20.5,1,.91,.12,.12);
  finish();
  // Broken glints of sunlight, on the sea plane and the foam.
  city.children[0].material.onBeforeCompile=shader=>{
    shader.uniforms.seconds=clock;
    shader.vertexShader='varying vec3 shore;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n shore=(instanceMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader='uniform float seconds; varying vec3 shore;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(shore.y<-.32 && shore.z<-24.){
        float sun=1.-smoothstep(0.,19.,abs(shore.x+14.+.18*shore.z));
        float waves=.5+.5*sin(shore.z*4.2+seconds*2.9+3.*sin(shore.x*.46+shore.z*1.2+seconds));
        diffuseColor.rgb+=sun*vec3(1.,.76,.39)*(.26+smoothstep(.72,.99,waves)*1.15);
      }
    `);
  };
  return city;
}

function house(k, painted) {
  const {put,box,stick}=k;
  function gable(x,y,z,w,h,d,side=false){
    const angle=Math.atan2(h,w/2), run=Math.hypot(h,w/2)+.32;
    const local=(colour,a,b,c,width,height,depth,tilt=0)=>{
      if(side) box(colour,x+c,y+b,z-a,width,height,depth,0,PI/2,tilt);
      else box(colour,x+a,y+b,z+c,width,height,depth,0,0,tilt);
    };
    put('gable',CREAM,x,y,z,w,h,d,0,side?PI/2:0);
    for(const sign of [-1,1]){
      const along=-sign*angle;
      local(RED,w*sign/4,h/2+.09,0,run,.18,d+.4,along);
      for(let i=-d/2-.14;i<=d/2+.14;i+=.17)
        local(0xd7514a,w*sign/4,h/2+.18,i,run,.036,.034,along);
      for(const end of [-1,1]) local(CREAM,w*sign/4,h/2+.05,end*(d/2+.23),run+.04,.25,.12,along);
      local(0x713b30,sign*(w/2+.2),-.09,0,.13,.2,d+.48);
    }
    local(0xe2584d,0,h+.19,0,.31,.16,d+.6);
  }
  function pane(x,y,z,w,h){
    box(WOOD,x,y,z,w+.18,h+.2,.13);
    box(GLASS,x,y,z+.08,w,h,.04);
    box(0x8dbbc7,x,y+h*.32,z+.107,w-.03,h*.36,.02);
    box(0xf7dfb4,x,y,z+.14,.056,h+.08,.06);
    box(CREAM,x,y-h/2-.09,z+.12,w+.31,.12,.34);
    box(CREAM,x,y+h*.12,z+.14,w,.05,.04);
  }
  if(painted){
    // The tiny upper window sits in the gable above the front garden.
    pane(-3.65,5.39,3.21,.86,.74);
  } else {
    box(CREAM,-3,1.82,-.7,7.9,3.65,7.1);
    gable(-3,3.64,-.7,7.1,3.51,7.9,true);
    box(0x95624a,-2.36,3.96,2.05,2.05,1.43,1.8);
    gable(-2.36,4.64,1.9,2.27,.95,2.14);
    pane(-2.36,3.99,2.97,1.79,1.55);
    pane(-1.78,1.68,2.86,2.37,1.96);
    box(WOOD,.18,1.27,2.88,1.14,2.54,.18);
    box(GLASS,.18,1.92,3,.78,.8,.04);
    box(0xe2ba62,.54,1.2,3.03,.08,.08,.09);
    for(let i=0;i<3;i++) box(0x9d694a,.15,.06+.11*i,3.63-.15*i,2,.12,1.21-.25*i);
    for(let i=-1;i<=1;i++) {
      box(WOOD,.98,1.72,-.7+i*1.91,.13,1.94,1.42);
      box(GLASS,1.06,1.72,-.7+i*1.91,.06,1.76,1.23);
      box(0x78a9c2,1.095,2.26,-.7+i*1.91,.018,.69,1.23);
      box(CREAM,1.124,.71,-.7+i*1.91,.21,.115,1.58);
      box(CREAM,1.12,1.98,-.7+i*1.91,.091,.052,1.36);
      box(CREAM,1.1,1.72,-.7+i*1.91,.1,1.82,.06);
    }
    box(0x3e6680,.98,4.47,-.7,.1,1.6,2.44);
    for(let i=-1;i<=1;i++)box(CREAM,1.04,4.47,-.7+i*1.18,.08,1.62,.09);
    box(CREAM,-5.7,1.42,4.25,4.95,2.83,5.47);
    gable(-5.7,2.83,4.25,4.95,1.47,5.47);
    box(0x623b36,-5.7,1.19,7,4.25,2.42,.09);
    for(let i=0;i<20;i++) box(i%3===0?0xb9754a:0xaa6946,-7.68+i*.208,1.16,7.07,.19,2.28,.1);
    for(const sign of [-1,1])box(0xe5bd71,-5.7+sign*.16,1.08,7.16,.06,.24,.1);
  }
  // Paving, the turn at the end of the road, and a little white estate car.
  box(0x76828b,0,-.03,14,92,.084,8);
  box(0xbab5a5,0,.03,9.42,92,.09,1.2);
  box(0xb3a99b,-5.6,.03,7.9,5.41,.11,3.2);
  for(let i=-8;i<=8;i++)box(0x89857d,i*1.8,.079,9.42,.024,.01,1.2);
  box(0xf9f3db,7,.7,11.44,4.22,.84,1.7);
  box(0x546876,4.91,.37,11.44,.14,.12,1.75);
  box(0x465167,5.91,1.23,11.44,.1,.79,1.52,0,0,-.52);
  box(0x495361,9.12,.33,11.44,.14,.14,1.77);
  for(const z of [10.77,12.11]){
    box(0xfff3a5,4.88,.84,z,.06,.24,.31);
    box(0xda4337,9.13,.91,z,.11,.31,.23);
    box(0xcfd2d1,7.36,1.69,z,2.4,.052,.054);
    box(0x465566,7.29,.94,z+(z>11?.19:-.19),.2,.06,.035);
  }
  box(0x4d6374,7.23,1.24,11.44,2.81,.68,1.55);
  box(CREAM,7.23,1.61,11.44,2.9,.12,1.63);
  for(const x of [5.82,6.91,8.61]) box(CREAM,x,1.28,11.44,.08,.7,1.62);
  for(const x of [5.7,8.25])for(const z of [10.62,12.26]){
    stick(0x2a3040,x,.39,z-.11,0,0,.23,.42);
    stick(0xc3c7c7,x,.39,z-.13,0,0,.27,.25);
  }
  for(let i=-4;i<=4;i++) if(i!==0){
    const x=12*i;
    box(CREAM,x,1.86,0,7,3.7,7);
    put('gable',tiles[abs(i)],x,3.7,0,7.45,3.35,7.5);
    for(const a of [-1,1])pane(x+a*1.79,1.87,3.54,2.31,1.94);
  }
}

function yard(k,art) {
  const {box,put,stick,oval}=k;
  // Open gate and the wooden paling round the garden.
  for(let i=-12;i<=24;i++){
    const x=3.5+i*.22;
    if(abs(i)<5)continue;
    box(i%2?0xa6603b:0xaf704d,x,.64,-4,.2,1.28,.09);
    put('gable',WOOD,x,1.28,-4,.2,.08,.09);
  }
  for(const x of [2.54,4.46,8.7]){
    box(0x7e452c,x,.79,-4,.19,1.58,.22);
    box(0xe9a85d,x,1.56,-4,.26,.1,.27);
  }
  if(art.hurd){
    for(const y of [.27,1.07])box(0xdd963c,4.36,y,-3.92,.17,.12,.14);
    box(0x875125,2.54,1.33,-3.883,.177,.177,.034,0,0,PI/4);
  } else {
    for(let i=0;i<8;i++)box(i%2?0xc57942:0xc78752,4.45+i*.055,.64,-3.93+i*.221,.11,1.21,.214,0,.24);
    stick(0x754533,4.38,.22,-3.96,.4,.8,1.56,.055);
  }
  for(let i=0;i<60;i++)box(WOOD,8.71,.56,-4+i*.21,.09,1.13,.185);
  for(let i=0;i<32;i++)box(WOOD,1.6+i*.22,.54,8.27,.2,1.08,.1);
  // A string of birthday flags. Low centre and a curve between the posts.
  for(const x of [1.32,7.01])stick(WOOD,x,0,-2.17,0,2.88,0,.056);
  for(let i=0;i<16;i++){
    const x=1.32+.355*i, y=2.84-.68*sin(PI*i/16);
    stick(CREAM,x,y,-2.17,.357,.68*(sin(PI*i/16)-sin(PI*(i+1)/16)),0,.012);
  }
  if(!art.sumarblom)for(let i=0;i<33;i++){
    const a=2.4*i;
    put('bud',[0x548333,0x638d37,0x92b843][i%3],
      1.37+.22*sin(a),.21+.11*sin(i),-1.6+i*.18,.29,.26,.31);
    put('bud',i%3?0xffbe29:0xe2565e,1.56+.17*sin(a),.42+.13*sin(i),-1.54+i*.18,.073,.086,.073);
  }
  // Pots of daisies and the low wooden step.
  for(const x of [1.37,7.43,7.98]){
    put('pole',0xc9603b,x,.19,-2,.255,.38,.255,0,0,PI);
    put('pole',0xe1814e,x,.35,-2,.29,.12,.29);
    if(!art.sumarblom)for(let i=0;i<9;i++){
      oval(0x5d943c,x+sin(i)*.14,.47,-2+cos(i)*.14,.085,.23,.08,0,i,.46);
      put('bud',i%2?0xffba24:0xffe6ce,x+sin(i)*.181,.63+sin(i*4)*.1,-2+cos(i)*.18,.078,.069,.08);
    }
  }
}

function meadow(group,breeze) {
  const mat=new T.MeshLambertMaterial({color:0xffffff});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.seconds=breeze;
    shader.vertexShader='varying vec3 yard;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n yard=position;');
    shader.fragmentShader='uniform float seconds; varying vec3 yard;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      vec2 p=yard.xz;
      float d=max(0.,-4.-p.y);
      float x=p.x-3.5-.88*sin(.43*d)*smoothstep(0.,4.,d);
      float variation=sin(2.5*p.x+p.y*.6)*sin(p.y*2.+sin(p.x*3.))*.078+.025*sin(23.*p.y+sin(p.x*48.));
      float path=1.-smoothstep(.85,1.32,abs(x)+variation*2.7);
      float deep=smoothstep(3.,15.,d);
      vec3 grass=mix(vec3(.26,.46,.066),vec3(.039,.24,.105),deep)*(1.+variation);
      vec3 clay=mix(vec3(.73,.45,.2),vec3(.48,.27,.145),deep)*(1.+variation);
      float pool=.5+.5*sin(p.x*1.42+p.y*.8+sin(p.x)*2.1)*cos(p.y*1.55);
      diffuseColor.rgb=mix(grass,clay,path*smoothstep(-.5,2.,-p.y));
      float ripple=sin(p.x*3.1+p.y*2.9+.3*sin(seconds))+sin(6.*p.y+3.*sin(p.x+seconds*.32));
      float shade=1.-smoothstep(-2.,1.5,ripple+.58*sin(5.5*p.x+p.y));
      diffuseColor.rgb*=mix(vec3(1.05,1.,.97),vec3(.69,.81,.92),shade*(1.-deep));
      float flecks=fract(sin(dot(floor(p*85.),vec2(54.97,13.13)))*4522.);
      float stipple=sin(p.x*48.+sin(p.y*59.))*cos(p.y*66.+sin(p.x*28.));
      diffuseColor.rgb*=mix(1.,.51+pool*.84,smoothstep(0.,6.,d));
      diffuseColor.rgb*=1.+(.16*(flecks-.5)+.058*stipple)*(1.-smoothstep(3.,16.,distance(cameraPosition,yard)));`);
  };
  const plane=new T.Mesh(new T.PlaneGeometry(125,110).rotateX(-PI/2),mat);
  plane.receiveShadow=true;
  group.add(plane);
}

function woodland(k, layer, lite, art) {
  const r=seededRandom('birkið'+layer), {stick,put,oval}=k;
  function tree(x,z,h,near){
    const old=smoothstep(-z,8,19), bark=old>.5?0x754638:0xf1dfbb;
    const w=h*(near ? .023 : .033)*(1+.65*old), lean=h*(r()-.5)*.24;
    stick(bark,x,-.1,z,lean,h*.84,0,w);
    if(near){
      for(let i=0;i<16;i++){
        const a=r()*PI*2,t=.03+.61*r();
        put('bud',old>.5?0x58312a:0x654441,x+lean*t/.84+cos(a)*w*.8,t*h,z+sin(a)*w*.8,w*(.38+r()*.7),.018+r()*.043,w*.29,0,-a+PI/2,r()*.3);
      }
      for(let i=0;i<5;i++) {
        const a=i*1.257;
        stick(bark,x+w*2.3*cos(a),-.02,z+w*2.3*sin(a),-w*2.26*cos(a),w*2.93,-w*2.26*sin(a),w*.42);
      }
    }
    for(let i=0;i<(near?8:4);i++){
      const a=i*2.4+r()*.56, b=h*(.45+i*(near ? .04 : .07)), spread=h*(.115+r()*.115);
      const dx=cos(a)*spread, dz=sin(a)*spread, dy=h*(.14+r()*.115);
      const tx=x+lean*b/h+dx,ty=b+dy,tz=z+dz;
      if(near)stick(bark,x+lean*b/h,b,z,dx,dy,dz,w*.41);
      const colour=pick(r,foliage), radius=h*(.12+r()*.08);
      put(near?'round':'bud',colour,tx,ty,tz,radius,radius*.79,radius,0,r()*6);
      if(!near)continue;
      for(let j=0;j<4;j++){
        const angle=j*1.571;
        const xx=tx+cos(angle)*radius*.84,zz=tz+sin(angle)*radius*.87;
        const leaf=pick(r,foliage), yy=ty+radius*(r()-.56);
        if(!lite||j%2)put('bud',leaf,xx,yy,zz,radius*.44,radius*.41,radius*.45);
      }
    }
  }
  const front=layer===0;
  if(front) {
    for(let i=0;i<64;i++){
      const x=r()*78-39,z=r()*28-13;
      if(abs(x)>9)tree(x,z,4+r()*5,false);
    }
    if(!art.birki)for(const [x,z,h] of [[6.94,3.24,6.55],[8,1.5,7.63],[8.2,7.66,5.9],[-9.14,5.95,7],[-2.81,6.87,4.21],[1.75,4.9,4.3],[6.79,-2.8,6.1]]) tree(x,z,h,true);
  } else {
    for(let i=0;i<86;i++){
      const z=-5-r()*32,side=r()<.5?1:-1;
      const x=trail(z)+side*(2.77+r()*25);
      tree(x,z,5+r()*9,false);
    }
    for(let i=0;i<24;i++){
      const z=-5.5-Math.floor(i/2)*1.58-r()*.81,side=i%2?1:-1;
      if(z < -19 && side===1)continue;
      if(art.risaboli && z< -14 && i%4!==1)continue;
      if(art.birki && z>=-10.5 && i%3!==1)continue;
      tree(trail(z)+side*(1.97+r()*1.97),z,4.2+r()*5+(-z)*.19,true);
    }

  }
  // A bend and banks of blue-green hills behind the far clearing.
  if(!front){
    for(let i=0;i<37;i++){
      const x=r()*76-32,z=-39-r()*17;
      put('bud',pick(r,[0x277780,0x36665e,0x377155]),x,-.4,z,6,2.8+r()*5,4);
      put('peak',0x195352,x,4.3,z-1,2.6,8+r()*10,2.6);
      if(i<14) {
        const tx=r()*32-11;
        tree(tx+(abs(tx-3.5)<3.1?5:0),-27-r()*6,5+r()*6,false);
      }
    }

    for(let i=0;i<85;i++){
      const z=-10-r()*16, dx=(i%2?1:-1)*(2.98+r()*6.2), x=trail(z)+dx;
      put('bud',pick(r,[0x266952,0x40885a,0x347768,0x518648]),x,-.42,z,1.65,1.25+r()*1.08,1.54);
    }
  }
  for(let i=0;i<(front?825:920);i++){
    const z=front?9-r()*13:-4-r()*23,x=trail(z)+(r()-.5)*(front?8:10);
    if(z<0 && abs(x-trail(z))<1.1){
      if(r()<.1)put('bud',0xd09c66,x,0,z,.1,.028,.08);
      continue;
    }
    if(front && (x<1.13||Math.hypot(x-3.5,z)<.69))continue;
    const h=(.065+r()*.13)*(front ? .71 : 1.25);
    put('peak',pick(r,foliage),x,h*.5,z,h*.22,h*1.37,h*.18,0,r()*6,r()-.5);
    if(i%8===0){
      const colour=pick(r,[0xffd441,0xfef1de,0xff884e,0xc287ec]);
      for(let j=0;j<3;j++)put('bud',colour,x+sin(j*2.1)*.031,h*1.02,z+cos(j*2.1)*.031,.04,.031,.04);
    }
  }
  for(let i=0;i<160;i++){
    const z=front?8-r()*12:-4-r()*23, side=i%2?1:-1, x=trail(z)+side*(2.6+r()*6.7);
    if(front && (x<0||x<6&&z>-3))continue;
    const h=.24+r()*.77;
    put('bud',pick(r,foliage),x,h*.36,z,h*.92,h*.76,h*1.29,0,r()*6);
  }
}

// One strip of triangular flags. Pin the upper corners to the sagging string.
function pennants(group){
  const tri=new T.BufferGeometry();
  tri.setAttribute('position',new T.Float32BufferAttribute([-.14,0,0,0,-.32,0,.14,0,0],3));
  tri.computeVertexNormals();
  const mesh=new T.InstancedMesh(tri,new T.MeshLambertMaterial({side:T.DoubleSide}),16);
  const flag=new T.Object3D();
  const colours=[0xf26743,0xfac23b,0x3ac1be,0xf3dd9f,0xe24b6a];
  const sag=i=>2.84-.68*sin(PI*i/16);
  for(let i=0;i<16;i++)mesh.setColorAt(i,new T.Color(colours[i%5]));
  mesh.frustumCulled=false;
  group.add(mesh);
  return t=>{
    for(let i=0;i<16;i++){
      const tilt=Math.atan2(sag(i+1)-sag(i),.355);
      flag.position.set(1.32+.355*(i+.5),(sag(i)+sag(i+1))*.5,-2.17);
      flag.rotation.set(.16+.27*sin(t*3-i*.97)+.1*sin(t*6+i),0,tilt,'ZYX');
      flag.updateMatrix();
      mesh.setMatrixAt(i,flag.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  };
}

function plantGarden(group,trees,art,breeze,lite){
  if(art.raudathak){
    const home=grove(group,art.raudathak,[[-3.35,-.015,1.4,9.5,9.3,10.7,0]]);
    home.castShadow=true;
  }
  if(art.birki){
    const sway=mesh=>{
      mesh.castShadow=true;
      mesh.material.onBeforeCompile=shader=>{
        shader.uniforms.seconds=breeze;
        shader.vertexShader='uniform float seconds;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          float phase=seconds*1.76+instanceMatrix[3].z*2.7;
          transformed.x+=.014*position.y*position.y*sin(phase+2.35*position.x);
        `);
      };
    };
    sway(grove(group,art.birki,[
      [6.94,0,3.24,6.6,6.5,6.1,.1], [8,0,1.5,6.6,7.63,7.2,-1.15,0xcde6bf],
      [8.2,0,7.66,6,6,6,1.96], [-9.14,0,5.95,6.8,7.4,6.8,.7],
      [-2.81,0,6.51,3.85,4.21,4.21,-.57], [1.32,0,4.9,4.5,4.55,4.3,.73],
      [6.79,0,-2.8,5.9,6.1,5.7,.45]
    ]));
    sway(grove(trees,art.birki,[
      [1.2,0,-5.27,5.6,6.8,6.2,.3],[6.58,0,-6.43,6,6,7,1.08],
      [1.82,0,-8.84,7,8,7,-.43,0xc7eabe],[7.2,0,-9.6,7,8.4,7,2.1]
    ]));
  }
  if(art.risaboli){
    const rows=[[-14.3,-2.86,5.4,9.8],[-15.72,2.88,5.95,10.2],
      [-17.2,-2.89,5,11.8],[-19.28,3.25,5.8,10.7],[-21.45,-3.6,6.4,12.7]];
    const canopy=kit(trees,true,true,lite);
    const roots=rows.map(([z,side,size,h],i)=>{
      const x=trail(z)+side;
      for(let j=0;j<3;j++)canopy.oval(foliage[(j+i)%6],x+sin(j*3.8)*1.6,h*.92+j*.39,z+cos(j*4.1)*1.6,2.74,2.05,2.52);
      return [x,-.12,z,size,h,size,i*2.73];
    });
    canopy.finish();
    grove(trees,art.risaboli,roots).castShadow=true;
  }
  if(art.sumarblom){
    const beds=[1.37,7.43,7.98].map(x=>[x,.37,-2,.69,.76,.69,0]);
    for(let i=0;i<7;i++)beds.push([1.13+.16*sin(i),-.015,-1.45+i*.79,1.16,1.06+.24*sin(i*1.24),1.25,1.61*i]);
    for(let i=0;i<3;i++)beds.push([5.29+i*.94,0,-3.67,1.21,1.23,1.29,i*1.53]);
    grove(group,art.sumarblom,beds);
  }
  const hinge=new T.Group();
  hinge.position.set(4.46,0,-4);
  group.add(hinge);
  if(art.hurd)grove(hinge,art.hurd,[[-.88,.055,0,2.12,1.42,.84,0]]).castShadow=true;
  const star=goldStar();
  star.position.set(2.54,1.33,-3.86);
  star.scale.setScalar(.091);
  group.add(star);
  return (t,lights)=>{
    hinge.rotation.y=1.12+.66*smoothstep(t,36.25,39.2);
    const shine=smoothstep(t,39.36,39.76)-smoothstep(t,39.83,40.44);
    if(shine>0)lights.star(2.54,1.33,-3.81,.205,shine);
  };
}

// A child's six, curved in gold on a bright red birthday balloon.
function balloons(group,reduced) {
  const bunch=new T.Group();
  const {put,oval,stick,finish}=kit(bunch);
  for(const [x,y,z,c] of [[-.31,1.38,-.1,0xffb534],[.22,1.09,-.18,0x36b1c1],[0,1.55,.09,0xed3947]]){
    const s=x===0 ? .241 : .179;
    stick(0xfff0cb,0,0,0,x,y-s,z,.0043);
    put('globe',c,x,y,z,s,s*1.17,s);
    oval(0xffede1,x-s*.52,y+s*.61,z+s*.63,s*.1,s*.19,s*.079,0,0,-.51);
  }
  finish();
  const path=new T.CatmullRomCurve3([[.061,.144],[-.068,.043],[-.081,-.074],[-.018,-.131],[.061,-.102],[.067,-.024],[-.004,.012],[-.081,-.024]].map(([x,y])=>v(x,y+1.55,.09+.238*sqrt(1-(x/.241)**2-(y/.284)**2))));
  bunch.add(new T.Mesh(new T.TubeGeometry(path,34,.02,8),new T.MeshStandardMaterial({color:0xffef93,emissive:0x733311})));
  bunch.position.set(2.04,0,-.48);
  group.add(bunch);
  return (t,lights)=>{
    const strength=reduced ? .18:1;
    bunch.rotation.z=.061*sin(t*1.73)*strength;
    bunch.rotation.x=.07*sin(t*1.1)*strength;
    bunch.rotation.y=.23+.17*sin(t*.71)*strength;
    const glint=smoothstep(t,22,22.37)-smoothstep(t,22.42,23.18);
    if(glint>0){
      const p=bunch.localToWorld(v(.064,1.69,.303));
      lights.star(p.x,p.y,p.z,.125,glint);
      lights.glow(p.x,p.y-.15,p.z,.64,glint*.34,0xffcb58);
    }
    return bunch.localToWorld(v(0,.67,.048));
  };
}

export function garden(scene, lite, lightPassage, art={}, reduced=false) {
  const group=new T.Group(), trees=new T.Group(), yardGroup=new T.Group();
  scene.add(group);group.add(trees,yardGroup);
  const breeze={value:0},gust={value:0};
  meadow(group,breeze);
  const yardKit=kit(yardGroup,true,false,lite);
  house(yardKit,art.raudathak);yard(yardKit,art);woodland(yardKit,0,lite,art);yardKit.finish();
  // A thin film of rain on the concrete picks up the roof, sky and sun.
  const wet=new T.Mesh(new T.PlaneGeometry(5.4,3.2).rotateX(-PI/2),new T.MeshLambertMaterial());
  wet.position.set(-5.6,.089,7.9);
  wet.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=landscape.xz;
      float shine=sin(14.*p.x+sin(11.*p.y))+sin(p.y*8.-p.x*5.);
      float stripe=sin(2.9*p.x+shine*.12)*sin(p.y*5.+sin(4.4*p.x));
      vec3 roof=mix(vec3(.48,.22,.175),vec3(.62,.79,.9),smoothstep(7.,9.,p.y+.06*shine));
      diffuseColor.rgb=mix(vec3(.48,.421,.34),roof,.69*smoothstep(-.8,.39,stripe));
      diffuseColor.rgb+=vec3(.57,.53,.43)*smoothstep(.87,.99,stripe);
    `);
  };
  yardGroup.add(wet);
  const open=plantGarden(yardGroup,trees,art,breeze,lite);
  const flags=pennants(yardGroup);
  const species=createSpeciesLibrary(49913);
  const leaves=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  leaves.onBeforeCompile=shader=>{
    shader.uniforms.seconds=breeze;
    shader.uniforms.gust=gust;
    shader.vertexShader='uniform float seconds, gust;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed.x += .048*position.y*position.y*sin(seconds*1.3+instanceMatrix[3].z*2.7+position.z);
      // Bend away from the aperture in world space, regardless of plant yaw.
      vec2 away=instanceMatrix[3].xz-vec2(4.36,-8.13);
      float bend=gust*(1.-smoothstep(1.5,6.,length(away)))*max(0.,position.y);
      transformed += vec3(away.x*.16,-.18,away.y*.16)*mat3(instanceMatrix)*bend*.65;
    `);
  };
  const f=seededRandom('burknar');
  const matrix=new T.Object3D();
  for(const [name,count] of [['fern',lite?44:65],['treeFern',lite?16:23]]){
    const tall=name==='treeFern';
    const plant=new T.InstancedMesh(plantGeometry(species.get(name,0,(lite||tall)?1:0)),leaves,count);
    for(let i=0;i<count;i++){
      const z=-5.9-f()*20.3, side=i%2?1:-1;
      const h=tall?(1.5+f()*1.97)*smoothstep(-z,5,11):.34+f()*.46-.014*z;
      const gap=tall?2.45+f()*1.4:1.55+f()*.91;
      matrix.position.set(trail(z)+gap*side,-.04,z);
      matrix.rotation.set(0,f()*PI*2,(f()-.5)*.24);
      matrix.scale.set(h*.85,h,h*.85);
      matrix.updateMatrix();
      plant.setMatrixAt(i,matrix.matrix);
    }
    plant.receiveShadow=true;
    trees.add(plant);
  }
  const back=kit(trees,true,true,lite);
  woodland(back,1,lite,art);back.finish();
  const reverse=new T.Group();
  group.add(reverse);
  const out=kit(reverse,false,false,lite), r=seededRandom('bakvið');
  for(let i=0;i<36;i++) {
    const x=3+(r()-.5)*37,z=1+r()*6;
    out.put('bud',pick(r,foliage),x,-1,z,3.8,1.52+r()*.84,2.1);
    const h=6+r()*3.5;
    out.stick(0xaa8e68,x,0,z,sin(x)*1.5,h,0,.26);
    out.oval(pick(r,foliage),x+.4,h*.68,z,2.95,2.7,2.9);
  }
  for(const s of [-1,1]) {
    out.stick(0x896e58,3.5+s*2.7,0,-4,-s*1.35,6.1,.4,.32);
    out.oval(0x6daa4f,3.5+s*2.3,4.73,-3.94,2.7,2.43,2.4);
  }
  for(let i=0;i<6;i++) {
    const z=-4-r()*1.9, side=i%2?1:-1;
    out.oval(pick(r,foliage),3.5+side*(1.9+r()*.89),.37,z,1.57,.79,1.49);
  }
  out.finish();
  const flutter=balloons(yardGroup,reduced);
  const surfaces=new Map();
  group.traverse(o=>{ if(o.isMesh)surfaces.set(o.material,o.parent===reverse?'hills':'woods'); });
  yardGroup.traverse(o=>{ if(o.isMesh)surfaces.set(o.material,'home'); });
  for(const [surface,side] of surfaces)lightPassage(surface,side);
  return (t,passage,lights)=>{
    group.visible=t>=15;
    reverse.visible=passage.back;
    yardGroup.visible=!passage.back||passage.radius>0;
    if(!group.visible)return;
    breeze.value=reduced?0:t;
    gust.value=reduced?0:passage.radius*(.85+.14*sin(t*9));
    if(!yardGroup.visible)return;
    flags(breeze.value);
    open(t,lights);
    return flutter(t,lights);
  };
}

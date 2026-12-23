// The last few metres at either wing. Everything is baked in world space in small
// frustum-cullable batches. The high meadow uses simple crowns, never a full forest.
import * as T from 'three';
import { createSpeciesLibrary } from '../forest/species.js';
import { FOREST } from '../forest/config.js';
import { LEAF_MEAN } from '../forest/materials.js';
import { LEAF_PICTURE } from '../forest/leaf-picture.js';
import { seeded } from './banks.js';
import { riverDetails } from './river-details.js';

const UP = new T.Vector3(0, 1, 0), TAU = Math.PI * 2;
const ease = T.MathUtils.smoothstep;
const tint = value => new T.Color(value).toArray();

function geometry(src) {
  const geo = new T.BufferGeometry();
  for (const [name, data] of Object.entries({ position: src.pos, normal: src.nrm, color: src.col }))
    geo.setAttribute(name, new T.Float32BufferAttribute(data, 3));
  if (src.lay) geo.setAttribute('aLay', new T.Int8BufferAttribute(src.lay, 1));
  geo.setIndex(src.idx);
  return geo;
}

// Same species, seed, fork and broken tip as at the invitation. Fit the tip
// exactly to the route's perch, extending only the buried end of the roots.
export function whitePerchGeometry(seed, assets) {
  const { solid, trunk } = createSpeciesLibrary(seed, assets).get('deadSnag', 2, 0, { whitePerch: true });
  const geo = geometry(solid);
  geo.translate(-trunk.tip[0], -trunk.top, -trunk.tip[1]);
  geo.scale(1.5, 11.2 / trunk.top, 1.5);
  return geo;
}

// In the new look (`fresh`: world/forest/config.js FOREST.lush) these trees have the paint of those behind them: the lush library's
// colours, the simple crowns' greens a step clearer as well, and the forest's own leaves and grain of bark, which the shader lays on
// what `aLay` says is leaf (LEAF) or wood (WOOD); rocks, flowers and cliffs have none (0). Nothing more is drawn.
const LEAF = 1, WOOD = -1;
const { chroma, lift, shade, bark: GRAIN } = FOREST.lush;
const lushGreen = rgb => {
  const srgb = rgb.map(v => Math.pow(v, 1 / 2.03)), grey = .3*srgb[0] + .59*srgb[1] + .11*srgb[2], light = lift * (shade[0] + shade[1]) / 2;
  return srgb.map(v => Math.pow(Math.min(1, Math.max(0, (grey + (v - grey) * chroma.leaf) * light)), 2.03));
};
function painted(material, { noise, leaf }) {
  const turn = LEAF_PICTURE.turn * Math.PI / 180, { side, size, tone } = LEAF_PICTURE;
  const [c, s] = [Math.cos(turn), Math.sin(turn)].map(v => (v / side).toFixed(6)), f = v => v.toFixed(5);
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uNoise: { value: noise }, uLeaf: { value: leaf } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aLay;\nvarying float vLay;\nvarying vec3 vAt;\nvarying vec3 vFaces;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vLay = aLay;\n  vAt = position;\n  vFaces = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uNoise;\nuniform sampler2D uLeaf;\nvarying float vLay;\nvarying vec3 vAt;\nvarying vec3 vFaces;')
      .replace('#include <color_fragment>', `#include <color_fragment>
  // as world/forest/materials.js lays them: the leaves along the axis the surface faces most, the grain up the trunk
  vec3 an = abs( vFaces );
  float texel = max( length( dFdx( vAt ) ), length( dFdy( vAt ) ) );
  if ( vLay > 0.5 ) {
    float most = max( an.x, max( an.y, an.z ) );
    float next = an.x + an.y + an.z - most - min( an.x, min( an.y, an.z ) );
    float shown = smoothstep( 0.0, 0.12, most - next ) * ( 1.0 - smoothstep( 60.0, 90.0, length( vViewPosition ) ) );
    vec2 luv = mat2( ${c}, -${s}, ${s}, ${c} ) * ( an.y == most ? vAt.xz : ( an.x == most ? vAt.zy : vAt.xy ) );
    float leafStep = textureLod( uLeaf, luv, log2( ${f(size / side)} * texel ) ).r;
    diffuseColor.rgb *= mix( ${f(LEAF_MEAN)}, mix( ${f(tone[0])}, ${f(tone[1])}, leafStep ), shown );
  } else if ( vLay < -0.5 ) {
    vec2 at = vec2( an.x > an.z ? vAt.z : vAt.x, vAt.y ) * vec2( ${GRAIN.lay.map(f).join(', ')} );
    float level = log2( ${f(128 * GRAIN.lay[0])} * texel );
    float grain = 0.6 * textureLod( uNoise, at, level ).a + 0.4 * textureLod( uNoise, at * 2.7 + 0.31, level + 1.4 ).a;
    diffuseColor.rgb *= 1.0 + ${f(GRAIN.depth)} * ( grain - 0.5 ) * smoothstep( 0.0, 0.2, abs( an.x - an.z ) );
  }`);
  };
  material.customProgramCacheKey = () => 'ardalur-canopy-lush';
  return material;
}

function patch(root, material, name, shadow = false) {
  const fresh = Boolean(material.userData.lay);
  const src = { pos: [], nrm: [], col: [], idx: [], lay: fresh ? [] : null };
  const transform = new T.Matrix4(), normal = new T.Matrix3(), v = new T.Vector3();
  const quat = new T.Quaternion(), lean = new T.Quaternion();
  function add(data, x, y, z, width, height, depth, angle, axis = UP, tilt = 0, rgb = null, lay = null) {
    if (!data) return;
    const start = src.pos.length / 3;
    quat.setFromAxisAngle(UP, angle);
    if (tilt) quat.premultiply(lean.setFromAxisAngle(axis, tilt));
    transform.makeRotationFromQuaternion(quat).scale(v.set(width, height, depth)).setPosition(x,y,z);
    normal.getNormalMatrix(transform);
    for (let i = 0; i < data.pos.length; i += 3) {
      v.fromArray(data.pos, i).applyMatrix4(transform);
      src.pos.push(v.x, v.y, v.z);
      v.fromArray(data.nrm, i).applyNormalMatrix(normal);
      src.nrm.push(v.x, v.y, v.z);
      const k = rgb ? .87 + .22*v.y : .84 + (data.exp?.[i/3] ?? 1)*.41;
      for (let j = 0; j < 3; j++) src.col.push(k*(rgb ? rgb[j] : Math.pow(Math.max(0, data.col[i+j]), 2.03)));
      if (!fresh) continue;
      const leaf = data.wind?.[i+2] ?? .3; // a plant of the library knows its leaves from its wood (MeshBuilder: sway, flutter, leaf)
      src.lay.push(lay ?? (leaf > .5 ? LEAF : leaf < .1 ? WOOD : 0));
    }
    for (const i of data.idx) src.idx.push(start+i);
  }
  function finish() {
    if (!src.idx.length) return;
    const g = geometry(src);
    g.computeBoundingSphere();
    const mesh = new T.Mesh(g, material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.name = name;
    root.add(mesh);
    return mesh;
  }
  return { add, finish };
}

function shape(geo) {
  const pos = geo.attributes.position.array, nrm = geo.attributes.normal.array;
  const idx = geo.index?.array ?? Array.from({ length: pos.length / 3 }, (_, i) => i);
  geo.dispose();
  return { pos, nrm, idx };
}

/** The trees and rocks at either wing of the flight. `fresh` and its `noise` and `leaf`: the valley's own (index.js). */
export function createCanopy(world, valley) {
  const { route, terrain, fresh = false } = valley;
  const art = (name, level) => {
    const data = world.forestModels?.get(name)?.[level];
    if (data) return { pos:data.x, nrm:data.normals, col:data.rgb, idx:data.index };
  };
  const low = world.q?.name === 'low';
  const random = seeded(97043);
  const library = createSpeciesLibrary(3001, world.forestModels, { lush: fresh });
  const root = new T.Group();
  root.name = 'Vængir yfir dalnum';
  const bark = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  const distant = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x28230f });
  if (fresh && !low) for (const m of [bark, distant]) painted(m, valley).userData.lay = true;
  const shine = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .63, depthWrite: false });
  const segments = [];
  function segment(name, a, b) {
    const group = new T.Group();
    group.name = name;
    group.visible = false;
    root.add(group);
    segments.push({ group, a, b });
    return group;
  }
  const banks = segment('Á milli trjánna', 8, 35);
  const cliffs = segment('Stuðlar', 80, 113.4);
  const meadow = segment('Ofan fossins', 110, 150);
  const glint = shape(new T.OctahedronGeometry(1));
  const stone = shape(new T.IcosahedronGeometry(1));
  // A soft normal across crowns keeps low-detail banks in the style of the near trees.
  stone.nrm = stone.pos;
  const cone = shape(new T.ConeGeometry(1,1,6));
  const trunk = shape(new T.CylinderGeometry(.7,1,1,5,1,true));
  const sun = tint('#fff5cc'), wood = tint('#563f31'), greys = ['#7a7460','#96947e','#656a5a'].map(tint);
  const greens = ['#71913c','#789a42','#4f7d45','#95ae49','#8ba53d','#56823d'].map(tint).map(rgb => fresh ? lushGreen(rgb) : rgb);
  const trees = ['swampConifer','araucaria','broadleaf','broadleaf'];
  const flat = t => route.tangentAt(route.progressAt(t)).setY(0).normalize();
  const along = (t, off) => {
    const v = flat(t);
    return route.pointAt(route.progressAt(t)).addScaledVector(v.set(-v.z,0,v.x), off);
  };
  function plant(batch, kind, x, y, z, scale, axis = UP, lean = 0, height = scale, angle = TAU*random()) {
    const species = library.get(kind, Math.floor(random()*2), 2);
    for (const part of [species.solid,species.thin]) batch.add(part,x,y,z,scale,height,scale,angle,axis,lean,null,part === species.thin ? 0 : null);
  }
  function rooted(batch, kind, t, offset, scale, lean = 0) {
    const p = along(t, offset);
    if (terrain.where(p.x,p.z).e < .12) return;
    plant(batch,kind,p.x,terrain.heightAt(p.x,p.z)-.09,p.z,scale,flat(t),lean);
  }
  const lights = patch(banks,shine,'Sól á ánni');
  const flowers = ['#ffc56c','#fff2c3','#ff9365','#ef94bf'].map(tint);
  const scatter = seeded(1539);
  // Keep the side of the channel where the camera passes clear.
  // Shallow five-petal cups follow the surface of each shrub or crown.
  const petal = { pos:[0,.16,0], nrm:[0,1,0], idx:[] };
  for (let k=0;k<10;k++) {
    const a=TAU*k/10, r=k%2 ? .52 : 1;
    petal.pos.push(r*Math.cos(a),r*.27,r*Math.sin(a));
    petal.nrm.push(-.26*Math.cos(a),1,-.26*Math.sin(a));
    petal.idx.push(0,(k+1)%10+1,k+1);
  }
  const axis = new T.Vector3(), pollen = tint('#ffcf50');
  function bloom(bed,x,y,z,size,tree=false) {
    const hue=flowers[Math.floor(4*scatter())];
    for (let k=0;k<5;k++) {
      const a=k*2.39, dx=Math.cos(a), dz=Math.sin(a);
      const r=tree ? .69+.13*scatter() : .13+.49*scatter();
      const h=size*(.145+.063*scatter());
      const px=x+r*size*dx, pz=z+r*size*dz*(tree?1:.72);
      const py=y+size*(tree ? -.49+.19*scatter() : .59-.49*r*r);
      const tilt=tree ? 2.04 : .27+.96*r;
      axis.set(dz,0,-dx);
      bed.add(petal,px,py,pz,h,h,h,k,axis,tilt,k===0?flowers[1]:hue);
      const d=h*.23*Math.sin(tilt);
      bed.add(glint,px+d*dx,py+h*.23*Math.cos(tilt),pz+d*dz,.24*h,.24*h,.24*h,0,UP,0,pollen);
    }
  }
  for (const side of [-1,1]) {
    const near = patch(banks,bark,'Laufþak',!low);
    for (let i = 0; i < 23; i++) {
      const t = 14.08 + i*.285 + random()*.11;
      if (!low || i%3) {
        const offset = side*(i%3 ? 11.4+5*random() : 8.6+random());
        const scale = .75+random()*.46, tilt = -side*(.04+random()*.143);
        if (i%5 !== 2 || !art('vindtre',1)) rooted(near,trees[i%4],t,offset,scale,tilt);
      }
      if (i%2 || (!low && i%3===0)) rooted(near,['treeFern','bush','fern'][i%3],t+.22,side*(5.32+1.6*random()),.81+.57*random());
    }
    const floor = patch(banks,bark,'Burknar og blóm');
    for (let i = 0; i < (low ? 22 : 32); i++) {
      const off = side*(.5+random()*8.1);
      rooted(floor,['horsetailTall','fern','fern','bush','fern','horsetailReed','rock'][i%7],
        14.22+5.88*random(), off,(Math.abs(off)<4.4 ? .33 : .63)+random()*.37);
    }
    near.finish();
    for(let i=0;i<11;i++){
      const p=along(15+.44*i,side*(3.74+1.74*scatter()));
      const y=terrain.heightAt(p.x,p.z);
      if(terrain.where(p.x,p.z).e<.3) continue;
      floor.add(stone,p.x,y+.21,p.z,.97,.56,.67,0,UP,0,greens[i%6]);
      bloom(floor,p.x,y+.21,p.z,.89);
    }
    floor.finish();
    // Discontinuous stands leave windows for the low water-level camera.
    for (let row = 0; row < 4; row++) {
      const bank = patch(banks,bark,'Árbakki');
      for (let i = 0; i < (low ? 8 : 13); i++) {
        const t = 19.8+3.65*(row+(i+.18*random())/(low?8:13));
        const p = along(t,0), v = route.river.at(route.river.nearest(p.x,p.z).d);
        const point = d => [v.x-side*v.dir[1]*d,v.z+side*v.dir[0]*d];
        const [x,z] = point(v.half+2.85+5.8*random());
        const ground = terrain.heightAt(x,z)-.21;
        if (i%7===0 && row===0 && !low) plant(bank,trees[(i+row)%4],x,ground,z,.81+random()*.6,flat(t),-side*.14*random());
        else crown(bank,x,ground,z,.84+random()*.61,i+row);
        const [bx,bz] = point(v.half+1+random()*2);
        if (i%5===0) plant(bank,i%2?'treeFern':'fern',bx,terrain.heightAt(bx,bz)-.14,bz,.88+random()*.74);
        else bank.add(stone,bx,terrain.heightAt(bx,bz)+.35,bz,1.56,1.02,1.33,random(),UP,0,greens[i%6],LEAF);
        if (i%4) continue;
        const [rx,rz] = point(v.half-.54-random()*1.14);
        bank.add(stone,rx,v.level-.24,rz,1.27,1.05,1.13,random(),UP,0,greys[i%3]);
        plant(bank,'horsetailReed',rx+.75,v.level-.32,rz,.61);
        if(row%2) plant(bank,'waterLily',rx-1.6+random(),v.level+.05,rz-side*random(),1.1);
      }
      bank.finish();
    }
  }
  for(let i=0;i<288;i++) {
    const p=along(19.85+12*random(),(random()-.5)*18);
    const h=route.waterAt(p.x,p.z,1);
    if(h!=null) lights.add(glint,p.x,h+.057,p.z,.06,.012,.06+random()*.15,random()*.4-.2,UP,0,sun);
  }
  lights.finish();

  const basalt=['#b1805e','#94694e','#b78d6a','#8c6954','#bd916d','#946e54'].map(tint);
  const pillar = shape(new T.CylinderGeometry(.68,1,1,6,1));
  for (const side of [-1,1]) {
    for(let i=0;i<12;i++){
      const group = patch(cliffs,distant,'Klettanef');
      const d = 894+i*22 + (side>0?10:0);
      const peak = 6+random()*10;
      if (art('studlar',1)) {
        // Several scales along the bend, each batch culled with its bank.
        // The middle stays wide enough for a full wingspan.
        for(let j=0;j<3;j++){
          const v=route.river.at(d+j*7.35);
          const h=(j===1?1.12:.82)*peak+2.25*random();
          const edge=(v.half+1.6+random())*side;
          const x=v.x-v.dir[1]*edge, z=v.z+v.dir[0]*edge;
          const front=Math.atan2(v.dir[1]*side,-v.dir[0]*side);
          group.add(art('studlar',low?2:1),x,v.level-.85,z,10.8+random()*4,h+1.2,8.2,front+.24*(random()-.5));
          // Break up the waterline without a regular row of identical boulders.
          const twist=random(), size=.52+.65*twist, reach=2.61+1.18*twist;
          if ((i+j)%4!==2) group.add(stone,x+v.dir[1]*side*reach,v.level-.14,z-v.dir[0]*side*reach,
            2.25*size,1.64-.88*twist,1.78*size,twist*5,UP,0,greys[j]);
        }
        group.finish();
        continue;
      }
      for(let j=0;j<7;j++){
        const h = 2.7 + peak*(.3+.7*Math.sin(Math.PI*j/7))*(.6+.58*random());
        const v=route.river.at(d+j*2.15);
        const edge = (v.half+2.38+random()*1.83)*side;
        const x=v.x-v.dir[1]*edge, z=v.z+v.dir[0]*edge;
        const w = 1.75+random()*1.29;
        const top = v.level+h-.94;
        const lean = .18*side*Math.sin(d+j*2.4);
        group.add(pillar,x,top-h/2-.56,z,w,h+1.12,w*1.35,random()*.6,new T.Vector3(1,0,0),lean,basalt[j%6]);
        if (j%2) group.add(stone,x,top-.17,z+lean*h*.51,1.58,.68,1.78,random(),UP,0,greens[j%6]);
        const ledge=side*(1.9+random()*.96);
        group.add(stone,x,top-.67*h,z+ledge,w*1.22,h*.43,w,random(),UP,0,basalt[(j+3)%6]);
        const inward=side*(3.25+random());
        group.add(stone,x+v.dir[1]*inward,v.level-.13,z-v.dir[0]*inward,1.63,.88+random(),1.36,random(),UP,0,greys[j%3]);
      }
      group.finish();
    }
  }
  // Alternate shelves, broken boulders and tufts of fern in the foreground.
  const spray = [];
  for(const [t,side] of [[80.35,-1],[81.3,1],[82.4,-1],[84.3,-1],[84.9,1],[86.2,1],[87.7,-1],[89.2,1],[90.8,-1],[92.3,1],[101,-1],[104,1]]) {
    const p=along(t,0), v=route.river.at(route.river.nearest(p.x,p.z).d);
    const off=(v.half+1.5)*side,x=v.x-v.dir[1]*off,z=v.z+v.dir[0]*off;
    const group=patch(cliffs,bark,'Steinar og gróður');
    if (art('studlar',1)) {
      const front=Math.atan2(v.dir[1]*side,-v.dir[0]*side);
      group.add(art('studlar',low?2:1),x,v.level-.55,z,6.8,5.4+3.1*random(),6.2,front);
      plant(group,'fern',x,v.level+.21,z-side*1.72,1.5);
      group.finish();
      spray.push([x,v.level,z-side*2.56]);
      continue;
    }
    for (let j=-2;j<=2;j++){
      const h=2+2.3*random()+1.3*(2-Math.abs(j));
      group.add(pillar,x+j*1.57,v.level+h/2-.65,z,1.74,h,2,random(),UP,0,basalt[j+2]);
      plant(group,j===0?'bush':'fern',x+j*1.57,v.level+h-.87,z,1.5);
    }
    group.finish();
    spray.push([x,v.level,z-side*2.56]);
  }

  // The cut above the falls sees the river's two shoulders from the back.
  // Frame the lip without introducing branches into the take-off path.
  const ledges=patch(meadow,bark,'Fossbrún');
  const {face,top,width,z:mid}=route.falls;
  for(const side of [-1,1]) {
    for(let i=0;i<16;i++) {
      const x=face-1.6*i-.55;
      const z=mid+side*(width*.5+1.6+scatter()*1.28)-.087*i;
      const y=top+scatter()*.6;
      const h=1.1+scatter()*2.13;
      if (art('fossbrun',1)) {
        if (i%3===0) {
          ledges.add(art('fossbrun',low||i>4?2:0),x-1.98,y-1.71,z+side*1.72,9.92,6.38,8.35,side>0 ? 0 : Math.PI);
          if (i<6) ledges.add(art('studlar',1),face-1.8,y-31,mid+side*(13+i*2.48),12,30,6.8,-Math.PI/2);
        }
        continue;
      }
      ledges.add(pillar,x,y-h*.57,z,2.1,h,2.22,scatter(),UP,0,greys[i%3]);
      ledges.add(stone,x,y-.12,z,1.81,.59,1.93,scatter(),UP,0,greens[i%6]);
      if(i<6) {
        ledges.add(stone,x+.32,y-.4,z-1.5*side,1.51,.91,1.16,scatter(),UP,0,greys[(i+2)%3]);
        ledges.add(pillar,face-1.2,y-14,mid+side*(9.6+i*2.35),1.8,28.3,1.9,scatter(),UP,0,basalt[i]);
        ledges.add(stone,face-1.17,y,mid+side*(9.6+i*2.35),1.86,.73,1.84,scatter(),UP,0,greens[i]);
      }
    }
  }
  ledges.finish();
  const uplights=patch(meadow,shine,'Sólarglóð');
  const hills=patch(meadow,distant,'Trjákrónur í kvöldsól');
  function crown(hills,x,y,z,size,i) {
    const h = (i%4 ? 9 : 12)*size, width=(3.05+.82*random())*size;
    // Keep the five grazing heads clear, retaining the same placements
    // beyond the clearing on both graphics presets.
    const a=i%4?random():0, b=i%4?random():0;
    if (x>-1393 && x<-1344 && z<43 && z>-14) return;
    hills.add(trunk,x,y+h*.35,z,.29*size,h*.7,.29*size,0,UP,0,wood,WOOD);
    if(i%4){
      hills.add(stone,x,y+h*.78,z,width,h*.33,width,a,UP,0,greens[i%6],LEAF);
      hills.add(stone,x+width*.57,y+h*.87,z-.18*width,width*.64,h*.26,width*.67,b,UP,0,greens[(i+2)%6],LEAF);
      if(i%5===1 && y<12) bloom(hills,x,y+h*.78,z,width,true);
    } else for(let j=0;j<4;j++)
      hills.add(cone,x,y+h*(.46+j*.16),z,width*(1-.22*j),h*(.26-j*.018),width*(1-.22*j),0,UP,0,greens[i%6],LEAF);
  }
  for(let i=0;i<(low ? 640 : 1030);i++){
    const x=-1356-366*random(), v=route.river.at(route.river.nearest(x,126+.15*(x+1346)).d);
    const z=v.z+(random()<.5?1:-1)*(10.55+Math.pow(random(),1.7)*117);
    const y=terrain.heightAt(x,z);
    if(y<v.level || Math.hypot(x+1555,z-15)<33 || Math.hypot(x+1490,z-45)<15 || Math.hypot(x+1455,z-158)<12) continue;
    if(Math.sin(x*.115+z*.051)*Math.cos(z*.091+x*.024)<-.29)continue;
    if(x>-1554 && z<93 && z>46 && x<-1450 && (x<-1515||x>-1485))continue;
    if(x>-1420 && Math.abs(z-v.z)<15)continue;
    crown(hills,x,y-.7,z,(.32+.68*ease(-x,1350,1472))*(.8+.77*random()),i);
  }
  for(let j=0;j<20;j++){
    const x=-1377-14*j,side=(Math.floor(j/3)%2)*2-1;
    const r=route.river.at(route.river.nearest(x,126+.15*(x+1346)).d);
    const reach=4.2+3.1*Math.cos(j*.88), z=r.z+side*(11.7-.41*reach);
    for(let i=0;i<14;i++){
      const px=x+30*(random()-.5),pz=z+side*(random()-.5)*reach;
      const loc=route.river.at(route.river.nearest(px,pz).d);
      hills.add(stone,px,loc.level-.74,pz,3.8,1.44,2.7,random(),UP,0,greys[i%3]);
      if(i%2===0) hills.add(stone,px,loc.level+.22,pz,2.1,1.25,1.94,random(),UP,0,greens[i%6]);
      if(i%4===0) crown(hills,px,loc.level-.45,pz,.37+random()*.29,i+1);
    }
  }
  for(let i=0;i<38;i++) crown(hills,-1663+random()*35,50,72+random()*33,1.35+random()*.75,i);
  for(let i=0;i<512;i++){
    const x=-1356-204*random(),p=route.river.at(route.river.nearest(x,126+.15*(x+1346)).d);
    uplights.add(glint,x,p.level+.083,p.z+(random()-.5)*16,.088,.022,.15+random()*.33,random()*.3-.25,UP,0,sun);
  }
  hills.finish();
  uplights.finish();

  const motes = createMotes(banks,cliffs,meadow,along,spray,random,low);
  const haze = createGlow(meadow,random,low);
  const details = riverDetails(world,valley,{art,patch,segment,root,along,bark,low,library,stone});
  for (const part of segments) part.group.updateMatrixWorld(true);
  valley.group.add(root);
  return {
    update(t, time) {
      for (const part of segments) part.group.visible=t>=part.a && t<part.b;
      details.update(t,time);
      motes.update(t,world.flightReduced);
      haze.update(t);
    },
    dispose() {
      motes.dispose();
      haze.dispose();
      details.dispose();
      for(const m of [bark,distant,shine]) m.dispose();
    },
  };
}

function createMotes(banks, cliffs, meadow, along, spray, random, low) {
  const mesh = new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({toneMapped:false}),low?94:192);
  const pivot = new T.Object3D();
  const leaf = ['#fcd675','#fff5c3','#b7cf55','#87a944'].map(c=>new T.Color(c));
  const foam = new T.Color('#fff7e2'), gold = new T.Color('#fff6c1');
  const wing = ['#ffb32a','#fff2c3','#79cbee'].map(c=>new T.Color(c));
  const rows = Array.from({length:mesh.count},(_,i)=>{
    const t=14.85+random()*5.28,side=i%2?1:-1;
    return {p:along(t,side*(1.9+random()*4.7)),side,t,y:1.2+random()*5.1,s:.032+random()*.066,
      foam:spray[i%spray.length],phase:random(),x:-1368+random()*39,z:126+(random()-.5)*29,h:49+random()*23};
  });
  mesh.name='Lauf, löður og fossúði';
  mesh.frustumCulled=false;
  banks.parent.add(mesh);
  mesh.visible=false;
  let previous=0;
  return {
    update(t,reduced) {
      const mode = t>=12 && t<22 ? 1 : cliffs.visible ? 2 : meadow.visible && t>=115.5 && t<119.28 ? 3 : 0;
      mesh.visible=Boolean(mode);
      if(!mode)return;
      for(let i=0;i<rows.length;i++){
        const r=rows[i];
        // A handful of paired leaves take flight together as butterflies.
        const butterfly=!reduced && mode===1 && i<16;
        if (mode!==previous) mesh.setColorAt(i, butterfly ? wing[(i>>1)%3] : mode===1?leaf[i%4]:mode===2?foam:gold);
        if(butterfly) {
          const pair=i>>1, b=rows[2*pair+pair%2];
          const a=t-b.t, flap=.36+.89*Math.sin(a*26+pair), side=i%2 ? 1 : -1;
          pivot.position.copy(b.p);
          pivot.position.x+=.66*Math.sin(2*a+pair);
          pivot.position.y=2.06+b.y*.32+.37*Math.sin(4*a+pair)+.098*Math.sin(flap);
          pivot.position.z+=side*.098*Math.cos(flap)+b.side*(.73*Math.sin(2.4*a)+ease(a,-.52,.23)*1.32);
          pivot.rotation.set(-side*flap,0,.2*side);
          pivot.scale.set(.094,.021,.124);
        } else if(mode===1){
          const a=t-r.t;
          pivot.position.copy(r.p);
          pivot.position.y=r.y+Math.sin(i+a*1.83)*.57;
          pivot.position.z+=(.44*Math.cos(i*.84+a*2.7)+ease(a,-.5,.28)*1.32)*r.side;
          pivot.rotation.set(i+a*4,a*2,i*.3-a*1.6);
          pivot.scale.set(r.s*.48,r.s*.14,r.s);
        } else if(mode===2){
          const a=(t*1.39+r.phase)%1, [x,y,z]=r.foam;
          pivot.position.set(x+a*2,y+4*a*(1-a)*(.38+r.s*7)-.06,z+Math.sin(r.phase*33)*a*.45);
          pivot.scale.set(.145,.105,.113);
        } else {
          const a=t-116,s=r.s*ease(t,115.5,116)*(1-ease(t,117.8,119.28))*(.86+.5*Math.sin(i+5*a));
          pivot.position.set(r.x+Math.sin(i+a)*1.2,r.h+2*a*Math.sin(i)-.9*a*a,r.z+Math.cos(i+a)*.8);
          pivot.scale.set(s*.62,s*(.78+Math.abs(a)*.5),s*.61);
        }
        pivot.updateMatrix();mesh.setMatrixAt(i,pivot.matrix);
      }
      if(mode!==previous)mesh.instanceColor.needsUpdate=true;
      previous=mode;
      mesh.instanceMatrix.needsUpdate=true;
    },
    dispose(){mesh.material.dispose();},
  };
}

// A single additive, depth-tested draw for the sun through the falling water
// and the bands of golden mist beyond it. Radii are in metres, not screen pixels.
function createGlow(meadow, random, low) {
  const n=low?24:60,attrs={position:[],box:[],tint:[],mode:[]},idx=[];
  for(let i=0;i<n;i++) {
    const flash=i===0,mist=i>0&&i<n*.4;
    const x=flash?-1401:mist?-1347+random()*17:-1440-random()*295;
    const y=flash?69:mist?50+random()*15:54+random()*17;
    const z=flash?105:mist?126+(random()-.5)*30:-30+random()*317;
    const width=flash?95:mist?8+random()*13:52+random()*92;
    const height=flash?96:mist?width:9+random()*21;
    const alpha=flash?.69:(.15+.18*random())*(low?1.27:.96);
    for(let k=0;k<4;k++){
      attrs.position.push(x,y,z);
      attrs.box.push((k===0||k===3?-.5:.5)*width,(k<2?-.5:.5)*height);
      attrs.tint.push(1,mist?.94:.8,mist?.74:.45,alpha);
      attrs.mode.push(flash?0:mist?1:2);
    }
    idx.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);
  }
  const geo=new T.BufferGeometry();
  for(const [name,data] of Object.entries(attrs))geo.setAttribute(name,new T.Float32BufferAttribute(data,name==='box'?2:name==='mode'?1:name==='position'?3:4));
  geo.setIndex(idx);
  const mat=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:{clock:{value:0}},
    vertexShader:`
      attribute vec2 box;
      attribute vec4 tint;
      attribute float mode;
      uniform float clock;
      varying vec4 colour;
      varying vec2 uv0;
      void main(){
        float fade = mode<0.5 ? smoothstep(116.22,116.6,clock)*(1.-smoothstep(116.6,119.5,clock))
         : mode<1.5 ? smoothstep(115.5,116.33,clock)*(1.-smoothstep(116.47,117.73,clock))
         : smoothstep(116.2,118.5,clock)*(1.-smoothstep(142.,149.,clock));
        vec4 mv = modelViewMatrix*vec4(position,1.);
        if(mode>0.5 && mode<1.5) mv.xy += vec2(sin(clock+position.y),cos(clock+position.x))*1.6;
        mv.xy+=box;
        gl_Position=projectionMatrix*mv;
        if(fade<.001)gl_Position=vec4(2.,2.,2.,1.);
        uv0=sign(box);
        colour=vec4(tint.rgb,tint.a*fade);
      }`,
    fragmentShader:`
      varying vec2 uv0;
      varying vec4 colour;
      void main(){
        float a=max(0.,1.-length(uv0));
        gl_FragColor=vec4(colour.rgb,colour.a*a*a);
      }`,
  });
  const mesh=new T.Mesh(geo,mat);
  mesh.name='Gyllt mistur';
  mesh.frustumCulled=false;
  meadow.add(mesh);
  return {update(t){mat.uniforms.clock.value=t;},dispose(){mat.dispose();}};
}

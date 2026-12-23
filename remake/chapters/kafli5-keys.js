// Five soloists leave their chorus on the bank for the rehearsal. Use the same
// animated models as the dance and hand them back before its first beat.
import * as T from 'three';
import { mergeGeometries } from '../../dist/vendor/BufferGeometryUtils.js';
import { SHOTS, GROUPS } from './kafli5-pool.js';
import { MELODY } from './kafli5-song.js';
import { GROUP_COLOURS } from './kafli5-show-score.js';
import { FAR_POOL } from './kafli4-route.js';
import { removeArt } from './kafli4-breeze.js';
import { islandShape } from './kafli5-art.js';

const {sin,cos,PI}=Math, TAU=2*PI;
const water=FAR_POOL.level, V=T.Vector3;
const front = new V(...SHOTS.choir_wide.position);
const forward = new V(...SHOTS.choir_wide.target).sub(front).setY(0).normalize();
const right = new V(-forward.z,0,forward.x);
const turn = Math.atan2(-forward.z,-forward.x)*180/PI;
const at = (depth,side,lift) => front.clone().addScaledVector(forward,depth).addScaledVector(right,side).setY(water+lift);
const scales=[.63,2.1,2.05,1.68,1.34];
const tops=[.42,.66,.15,.57,.45];
const heights=[1.05,.63,.61,.7,.85];
const radius=[1.79,1.75,1.74,1.75,1.79];
const dyes = GROUPS.map(k=>GROUP_COLOURS[k]);
export const keyNames = ['Grasbítur','Skjaldbaka','Froskur','Smáeðla','Flugdýr'];

// Independent of the canvas's pixel ratio. A steeper arc on narrow screens keeps
// fingertips clear and leaves room above the pads to see the sequence.
export function keyAt(i,aspect) {
  const x = i-2, narrow = T.MathUtils.smoothstep(.99-aspect,0,.44);
  const d = 16 - .535*x*x - narrow*(i%2 ? 3.8 : .3);
  const spread = .27*Math.min(1,aspect/.615);
  return at(d,x*spread*d,tops[i]+heights[i]+(i%2 ? 0 : .38*narrow));
}

const bright = color=>new T.MeshBasicMaterial({color,toneMapped:false,side:T.DoubleSide});
const underfoot = () => new T.MeshBasicMaterial({color:0x18263c,transparent:true,opacity:.32,depthWrite:false});
const islandPaint = () => new T.MeshStandardMaterial({vertexColors:true, roughness:.89, flatShading:true});
/** The soloists' islands, rings and stamps below, for the chapter's stand-ins (engine/stand-ins.js). */
export const keyKinds = () => [[bright('#ffde56')],[underfoot()],[islandPaint()]];

function form(parent,geo,mat,x,y,z,sx,sy,sz) {
  const o = new T.Mesh(geo,mat);
  o.scale.set(sx,sy,sz);
  o.position.set(x,y,z);
  parent.add(o);
  return o;
}

// A quaver, a flag and a stem modelled in one silhouette. The light edge keeps
// the shape readable both at sunset and against sunlit water.
function glyphGeometry() {
  const shape = new T.Shape();
  shape.moveTo(.04,.04);
  shape.lineTo(.04,.79);
  shape.bezierCurveTo(.1,.73,.44,.74,.43,.42);
  shape.bezierCurveTo(.37,.54,.27,.54,.17,.55);
  shape.lineTo(.17,-.05);
  shape.bezierCurveTo(.14,-.27,-.32,-.34,-.32,-.12);
  shape.bezierCurveTo(-.32,.02,-.13,.1,.04,.04);
  return new T.ShapeGeometry(shape).translate(-.04,-.26,0);
}

// Animal stamps read against the dark pool even when two rings look alike.
// The five simple cut-outs share a 32-unit drawing grid, y positive up.
export const soloistOutlines = {
  grazers: [[-14,4],[-8,2],[-5,7],[0,9],[5,7],[8,11],[13,10],[14,6],[9,5],[8,-3],[6,-4],[6,-10],[2,-10],[1,-5],[-4,-5],[-5,-10],[-9,-10],[-9,-3]],
  turtles: [[-14,-2],[-11,0],[-10,4],[-6,8],[-1,9],[4,7],[7,2],[9,5],[13,5],[15,2],[14,-1],[9,-3],[11,-7],[6,-9],[3,-5],[-5,-5],[-8,-9],[-11,-7],[-9,-4]],
  frogs: [[-13,-5],[-10,1],[-11,6],[-9,10],[-5,11],[-2,8],[2,8],[5,11],[9,10],[11,6],[10,1],[13,-5],[9,-10],[0,-12],[-9,-10]],
  lizards: [[-14,-3],[-7,-1],[-3,1],[-8,6],[-5,10],[-3,6],[1,5],[4,8],[9,8],[14,5],[13,1],[8,0],[6,-3],[11,-6],[8,-10],[5,-6],[1,-5],[-2,-10],[-6,-8],[-4,-4],[-9,-5]],
  flyers: [[-15,7],[-11,9],[-5,7],[0,3],[2,8],[4,9],[8,6],[5,5],[4,2],[9,6],[15,7],[11,0],[5,-2],[2,-6],[4,-12],[0,-9],[-4,-12],[-2,-6],[-6,-1],[-11,0]],
};
function soloistStamps() {
  return GROUPS.map(group => {
    const shape = new T.Shape(soloistOutlines[group].map(([x,y])=>new T.Vector2(x*.033,y*.033)));
    if(group==='frogs') {
      for(const x of [-.203,.203]) {
        const eye=new T.Path();
        eye.absarc(x,.186,.078,0,TAU,true);
        shape.holes.push(eye);
      }
      const smile=new T.Path();
      smile.moveTo(-.25,-.041);
      smile.quadraticCurveTo(0,-.294,.25,-.041);
      smile.quadraticCurveTo(0,-.124,-.25,-.041);
      shape.holes.push(smile);
    }
    return new T.ShapeGeometry(shape,6);
  });
}

// The stones, petals, leaves and log travel together. Send just one opaque
// mesh per island to the GPU, keeping the pulse, shadow and note independent.
function batchIsland(island, material) {
  const parts = island.children.map(mesh => {
    mesh.updateMatrix();
    const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    g.applyMatrix4(mesh.matrix);
    g.deleteAttribute('uv');
    const buffer = new Float32Array(g.attributes.position.count * 3);
    for (let i=0; i<buffer.length; i+=3) mesh.material.color.toArray(buffer, i);
    g.setAttribute('color', new T.BufferAttribute(buffer, 3));
    return g;
  });
  const shape = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  island.clear();
  island.add(new T.Mesh(shape, material));
}

// Used only if the painted models are unavailable.
function simpleIsland(island,i,h,surface,gold,color) {
  const lam = color=>new T.MeshStandardMaterial({color,roughness:.89,flatShading:true});
  const turf=lam('#97c94f'), moss=lam('#4c9e64'), wet=lam('#25625a'), wood=lam('#935032');
  const stone=lam('#809198'), petals=lam('#fff8ce');
  const pebble = new T.IcosahedronGeometry(1,1);
  const log = new T.CylinderGeometry(1,1,1,12).rotateZ(PI/2);
  const pad = new T.CylinderGeometry(1,.9,.13,32,1,false,.22,TAU-.46);
  if(i===2) {
    form(island,pad,moss,0,.114,0,1.63,1,1.43);
    form(island,pad,turf,0,.154,0,1.56,.36,1.35);
  } else if (i===3) {
    form(island,log,wood,0,.19,0,3.15,.42,.46);
    for (let side of [-1,1]) {
      form(island,log,lam('#ffcc81'),side*1.58,.19,0,.024,.33,.36);
      form(island,log,wood,side*1.6,.19,0,.026,.13,.14);
    }
    form(island,pebble,moss,-.76,.52,.06,.65,.16,.41);
  } else {
    form(island,pebble,i===1?stone:wet,0,-.17,0,1.85,h+.19,1.28);
    form(island,pebble,i===1?stone:turf,0,h-.19,0,1.44,.22,1.01);
    for(let j=0;j<5;j++) {
      const a=j*1.25+.4;
      form(island,pebble,j%2?wet:moss,1.4*cos(a),.04,1.02*sin(a),.42,.29,.49);
    }
  }
  for (let j=0;j<3;j++) {
    const x = j===0 ? -1.11 : 1.01 + j*.14, z=.34-j*.26;
    const y = Math.max(.22,h-.13)+.085*(j%2);
    form(island,pebble,moss,x,y-.12,z,.36,.15,.38);
    for(let n=0;n<5;n++) {
      const a=TAU*n/5;
      const leaf=form(island,pebble,j===1?color:petals,x+.12*sin(a),y,z+.12*cos(a),.065,.07,.155);
      leaf.rotation.set(-.37,a,0,'YXZ');
    }
    form(island,pebble,gold,x,y+.04,z,.087,.074,.087);
  }
  batchIsland(island, surface);
}

export function makeKeys(c) {
  const {world,s,reduced} = c;
  const root = new T.Group();
  root.name = 'Tjörnin • einsöngvarar';
  world.scene.add(root);
  const gold=bright('#ffde56'), white=bright('#fffadd');
  const shadow=underfoot();
  const disc = new T.CircleGeometry(1,48).rotateX(-PI/2);
  const ring = new T.TorusGeometry(1,.027,6,56).rotateX(-PI/2);
  const glyph = glyphGeometry();
  const stamps = soloistStamps();
  const colors = dyes.map(bright);
  const near = {};
  const surface = islandPaint();
  const players = GROUPS.map((group,i)=>{
    const island = new T.Group();
    root.add(island);
    island.rotation.y = Math.atan2(-right.z,right.x);
    const h=tops[i];
    const shape=islandShape(world,i,h);
    if(shape) island.add(new T.Mesh(shape,surface));
    else simpleIsland(island,i,h,surface,gold,colors[i]);
    form(island,disc,shadow,0,h+.075,0,.8,1,.46).renderOrder=4;
    const rim=form(island,ring,colors[i],0,.09,0,1.75,1,1.45);
    const lit=form(island,ring,white,0,.12,0,1.89,1,1.61);
    const token=new T.Group();
    root.add(token);
    const icon=form(token,glyph,gold,0,0,.04,1,1,1);
    form(token,glyph,bright('#713a17'),0,0,0,1.18,1.18,1);
    const b=c.members[group]?.[0];
    const point=near[group]=[0,0,0];
    const pose={dx:0,dy:0,dz:0,turn:0,roll:0,pitch:0};
    return {i,group,point,island,rim,lit,icon,token,b,scale:b?.scale,pose,hit:-10,bright:0};
  });
  const sequence=Array.from({length:5},(_,i)=>{
    const token=new T.Group();
    root.add(token);
    form(token,new T.CircleGeometry(.65,32),bright('#154c54'),0,0,-.03,1,1,1);
    const note=form(token,glyph,white,0,0,0,.85,.85,.85);
    const border=form(token,new T.TorusGeometry(.638,.044,6,40),white,0,0,.02,1,1,1);
    return {token,note,border};
  });

  let aspect, current=-1, hint=null, played=[], shown=[], since=-1, litGroup=null;
  // The entire row is a replay button, including the stamps already won. The targets follow the
  // rings through a camera turn and disappear during her demonstration and between phrases.
  const replayOff = sequence.map((_, i) => s.onTap('pond-replay-'+i, () => {
    if (c.interlude || !c.choir?.replay(c.clock)) return;
    shown=[];
    hint=null;
    for (const group of GROUPS) c.glow.light(group,0);
    c.log({type:'replay', phrase:current, stamps:played.length});
  }));
  let replayCount=0;
  function replayTargets(count) {
    if (replayCount===count) return;
    for (let i=0;i<Math.max(count,replayCount);i++) {
      s.target('pond-replay-'+i,i<count ? {point:sequence[i].token.position,radius:.92} : null);
    }
    replayCount=count;
  }
  function layout() {
    aspect=world.camera.aspect;
    c.points=near;
    for(const key of players) {
      const {i,point,group,island}=key;
      const pos=keyAt(i,aspect);
      pos.toArray(point);
      island.position.copy(pos).setY(water);
      const size=Math.min(1,aspect/.615);
      island.scale.set(size,1,size);
      if (key.b) key.b.scale=key.scale*scales[i]*size;
      c.glow.place(group,pos.x,water+.1,pos.z,1.95*size);
      c.aim('choir-'+group,point,radius[i]*size);
    }
  }
  function update(t) {
    if (aspect!==world.camera.aspect) layout();
    const st=c.choir?.state();
    if(st) beginPhrase(st.phrase);
    const waiting = !c.interlude && !st?.done;
    const active = waiting && st?.waiting ? hint : null;
    if (litGroup !== active) {
      litGroup = active;
      const key = players.find(k => k.group === litGroup);
      s.target('pond-note', key ? { point: key.token.position, radius: .96 } : null);
    }
    for(const k of players) {
      const {group,i,b,island,token,point,pose}=k;
      const u=T.MathUtils.clamp((t-k.hit)/.74,0,1);
      const a = reduced?0:sin(PI*u);
      const bob = reduced ? 0 : sin(t*1.54+i)*.04;
      const high=litGroup===group;
      const rebound=i===2 && !reduced ? -.095*sin(TAU*2*u)*a : 0;
      island.position.y=water+bob+rebound;
      if(i===2) island.rotation.z=.074*sin(TAU*u)*a;
      k.lit.visible=high||u<1;
      k.lit.scale.set(1.86+.25*a,1,1.57+.22*a);
      k.rim.material=high?gold:colors[i];
      token.visible=high||u<1;
      if(token.visible) {
        token.position.fromArray(point);
        token.position.y+=heights[i]+1.12+(high && !reduced ? .14*sin(t*4) : 0)+a*.44;
        token.quaternion.copy(world.camera.quaternion);
        token.scale.setScalar((high?1.18:.82)*Math.min(1,aspect/.6));
        k.icon.material=high?gold:colors[i];
      }
      if (!b) continue;
      const home=b.gather.at, along=i===3 ? .89*sin(TAU*u)*a : i===4 ? .8*sin(TAU*u)*a : 0;
      pose.dx=point[0]-home.x+along*right.x;
      pose.dz=point[2]-home.z+along*right.z;
      pose.dy=water+tops[i]+bob+rebound-home.y+(i===4 ? .02+1.22*a : i===0 ? .12*a : 0);
      pose.turn=turn-b.gather.heading+[28,-17,0,21,23][i]+(i===4 && !reduced ? u*360 : 0);
      // Crowd headings are degrees. Pitch and roll are radians.
      pose.pitch=a*[11,-14,0,8,-9][i]*PI/180;
      pose.roll=(i===1?16:6)*sin(TAU*u)*a*PI/180;
      if(i===4)pose.clips=a>.001?[['flap',u*1.6,a],['perch',0,1-a]]:null;
      b.dance=pose;
    }
    const n=c.compose ? 0 : MELODY[current]?.length ?? 0;
    replayTargets(waiting && st?.waiting && st.mode==='remember' ? n : 0);
    for(let i=0;i<5;i++) {
      const {token,note,border}=sequence[i];
      token.visible=waiting && i<n;
      if(!token.visible) continue;
      const offset=i-(n-1)/2;
      token.position.copy(at(19,offset*1.53,5.05));
      token.quaternion.copy(world.camera.quaternion);
      const key=played[i] ?? (st?.waiting ? undefined : shown[i]);
      const singer=GROUPS.indexOf(key);
      const answered=i<played.length;
      border.material=key?colors[singer]:i===played.length?gold:white;
      // Demonstrated notes stay notes; only a correct answer earns its animal.
      note.geometry=answered ? stamps[singer] : glyph;
      note.material=key && !answered ? colors[singer] : white;
      note.scale.setScalar(answered?1.09:.85);
      note.visible=!!key;
      token.scale.setScalar((!reduced && t-since<.4 && i===played.length-1 ? 1+.17*sin(PI*(t-since)/.4) : 1)*.92);
    }
  }
  function beginPhrase(phrase) {
    if(current===phrase) return;
    current=phrase;
    played=[]; shown=[];
  }
  layout();
  update(s.time);
  return {near,players,update,
    get litGroup() { return litGroup; },
    hint(group){hint=group;},
    strike(group, count=false) {
      players[GROUPS.indexOf(group)].hit=s.time;
      if(count) {
        played.push(group); since=s.time;
        if(c.compose) played=played.slice(-5);
        hint=null;
      }
    },
    show(group,index){beginPhrase(c.choir.state().phrase); shown[index]=group;},
    dispose(){
      replayTargets(0);
      for (const off of replayOff) off();
      s.target('pond-note',null);
      for(const {group,b,scale} of players) {
        if(b){ b.scale=scale; b.dance=null; b.hopped=null; }
        c.aim('choir-'+group,null);
        c.glow.reset(group);
      }
      // A geometry may only be attached temporarily or never shown.
      for(const {note} of sequence) note.geometry=glyph;
      for(const stamp of stamps) stamp.dispose();
      removeArt(root);
      for(const m of [white,gold,...colors]) m.dispose();
    }
  };
}

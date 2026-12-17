// Five soloists leave their chorus on the bank for the rehearsal. Use the same
// animated models as the dance and hand them back before its first beat.
import * as T from 'three';
import { mergeGeometries } from '../../dist/vendor/BufferGeometryUtils.js';
import { SHOTS, GROUPS } from './kafli5-pool.js';
import { MELODY } from './kafli5-song.js';
import { GROUP_COLOURS } from './kafli5-show-score.js';
import { FAR_POOL } from './kafli4-route.js';
import { removeArt } from './kafli4-breeze.js';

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

export function makeKeys(c) {
  const {world,s,reduced} = c;
  const root = new T.Group();
  root.name = 'Tjörnin • einsöngvarar';
  world.scene.add(root);
  const lam = color=>new T.MeshStandardMaterial({color,roughness:.89,flatShading:true});
  const bright = color=>new T.MeshBasicMaterial({color,toneMapped:false,side:T.DoubleSide});
  const turf=lam('#97c94f'), moss=lam('#4c9e64'), wet=lam('#25625a'), wood=lam('#935032');
  const stone=lam('#809198'), petals=lam('#fff8ce'), gold=bright('#ffde56'), white=bright('#fffadd');
  const shadow=new T.MeshBasicMaterial({color:0x18263c,transparent:true,opacity:.32,depthWrite:false});
  const pebble = new T.IcosahedronGeometry(1,1);
  const log = new T.CylinderGeometry(1,1,1,12).rotateZ(PI/2);
  const pad = new T.CylinderGeometry(1,.9,.13,32,1,false,.22,TAU-.46);
  const disc = new T.CircleGeometry(1,48).rotateX(-PI/2);
  const ring = new T.TorusGeometry(1,.027,6,56).rotateX(-PI/2);
  const glyph = glyphGeometry();
  const colors = dyes.map(bright);
  const near = {};
  const surface = new T.MeshStandardMaterial({vertexColors:true, roughness:.89, flatShading:true});
  const players = GROUPS.map((group,i)=>{
    const island = new T.Group();
    root.add(island);
    island.rotation.y = Math.atan2(-right.z,right.x);
    const h=tops[i];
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
        const leaf=form(island,pebble,j===1?colors[i]:petals,x+.12*sin(a),y,z+.12*cos(a),.065,.07,.155);
        leaf.rotation.set(-.37,a,0,'YXZ');
      }
      form(island,pebble,gold,x,y+.04,z,.087,.074,.087);
    }
    batchIsland(island, surface);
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
      island.position.y=water+bob;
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
      pose.dy=water+tops[i]+bob-home.y+(i===4 ? .02+1.22*a : i===0 ? .12*a : 0);
      pose.turn=turn-b.gather.heading+[28,-17,0,21,-24][i]+(i===4 && !reduced ? u*360 : 0);
      pose.pitch=a*[11,-14,0,8,-9][i];
      pose.roll=(i===1?16:6)*sin(TAU*u)*a;
      b.dance=pose;
    }
    const n=c.compose ? 0 : MELODY[current]?.length ?? 0;
    for(let i=0;i<5;i++) {
      const {token,note,border}=sequence[i];
      token.visible=waiting && i<n;
      if(!token.visible) continue;
      const offset=i-(n-1)/2;
      token.position.copy(at(19,offset*1.53,5.05));
      token.quaternion.copy(world.camera.quaternion);
      const key=played[i] ?? (st?.waiting ? undefined : shown[i]);
      border.material=key?colors[GROUPS.indexOf(key)]:i===played.length?gold:white;
      note.material=key?colors[GROUPS.indexOf(key)]:white;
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
      s.target('pond-note',null);
      for(const {group,b,scale} of players) {
        if(b){ b.scale=scale; b.dance=null; b.hopped=null; }
        c.aim('choir-'+group,null);
        c.glow.reset(group);
      }
      removeArt(root);
      for(const m of [white,gold,...colors]) m.dispose();
    }
  };
}

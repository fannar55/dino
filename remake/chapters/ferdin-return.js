// The last verse answers chapter one's wave. All marks are seconds in Risaeðlu-skógur.
// The camera sees ten units vertically at z=0. Block faces in that plane, letting the
// perspective of the lens handle the nearer hands, horns and wings.
import * as THREE from 'three';
import { MAP_ROUTE, MAP_PLACES } from '../engine/book/map-page.js';
import { SONG } from './ferdin-song.js';
import { TONES, barAt } from './ferdin-score.js';

export const BRIDGE = 136.75;
export const TITLE = TONES.at + 1.33;
const {sin,cos,PI,min,max} = Math;
const ease = THREE.MathUtils.smoothstep;
const lerp = THREE.MathUtils.lerp;
const bell = (t,at,d) => Math.exp(-(((t-at)/d)**2));
const fract = x => x-Math.floor(x);
const V = (x,y,z=0) => new THREE.Vector3(x,y,z);
const heart = t => bell(t,145.16,.116) + .76*bell(t,145.49,.128);

// The final track follows the explorer's journal in reverse, finishing in the clearing.
// Express the painted path and sticker centres in the same 0..1 coordinates.
export function routeHome() {
  const points = [], stops = [];
  for (const piece of [...MAP_ROUTE].reverse()) {
    const [x,y] = MAP_PLACES.find(p => p.id===piece.end).at;
    const at = V(x/1800-.5,.5-y/1000);
    stops.push(at);
    points.push(at,...[...piece.points].reverse().map(([u,v]) => V(u/1681-.5,.5-v/936)));
  }
  const clearing = V(205/1681-.5,.5-763/936);
  points.push(clearing);
  stops.push(clearing);
  const trail = new THREE.CatmullRomCurve3(points);
  trail.arcLengthDivisions = 960;
  const path = trail.getSpacedPoints(432);
  const marks = stops.map(p => {
    let best = 0;
    for (let j=1;j<path.length;j++) if (p.distanceToSquared(path[j]) < p.distanceToSquared(path[best])) best = j;
    return best/(path.length-1);
  });
  return {path,marks,stops};
}

function createAtlas(group,map,sticker) {
  const book = new THREE.Group();
  group.add(book);
  // A gilt edge and dark cover behind the folded paper. Never dispose the shared painting.
  const surfaces = [];
  function page(w,h,z,colour,art=null) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w,h,1,1),
      new THREE.MeshBasicMaterial({map:art,color:colour,toneMapped:false}));
    plane.position.z = z;
    surfaces.push(plane);
    book.add(plane);
  }
  page(1.026,1.063,-.08,0x522539);
  page(1.017,1.041,-.05,0xf5c667);
  page(1.009,1.017,-.02,0x84472c);
  page(1,1,0,0xfffcf4,map);
  const {path,marks,stops} = routeHome();
  const friends = [...MAP_ROUTE].reverse().map(({end},i) => {
    const picture = new THREE.Mesh(new THREE.PlaneGeometry(1,1681/936),
      new THREE.MeshBasicMaterial({map:sticker(end),transparent:true,toneMapped:false,depthWrite:false}));
    picture.position.copy(stops[i]);
    picture.position.z = .07;
    picture.renderOrder = 8;
    surfaces.push(picture);
    book.add(picture);
    return picture;
  });
  const scratch = new THREE.Vector3();
  function frame(t,s) {
    book.visible = true;
    const reveal = ease(t,184.18,186.9);
    const head = ease(t,184.53,189.52);
    const turn = s.reduced ? 1 : reveal;
    const w = min(14.98,s.width*.92);
    const size = w*lerp(2.75,1,turn);
    book.position.set(.38*(1-turn)*size,lerp(-2.2,.66,turn),-1);
    book.rotation.set(lerp(-.89,-.035,turn),0,lerp(-.23,.013,turn));
    book.scale.set(size,size*936/1681,1);
    book.updateMatrixWorld(true);
    function project(p) {
      scratch.copy(p).applyMatrix4(book.matrixWorld);
      scratch.z += .14;
      return scratch;
    }
    const last = Math.floor(head*(path.length-1));
    for (let i=0;i<=last;i++) {
      const p = project(path[i]);
      const n = .94+.12*sin(2*i+6*t);
      s.speck(p.x,p.y,p.z,size*.013*n,.87,0xffbf55);
      if (i%4===0) s.glow(p.x,p.y,p.z,size*.046,.42,0xff941a);
    }
    for (let i=0;i<marks.length;i++) {
      const p = project(stops[i]);
      const up = ease(head,marks[i]-.033,marks[i]+.012);
      if (i<friends.length) {
        const pic = friends[i];
        pic.visible = up>0;
        pic.scale.setScalar(.061*up*(s.reduced ? 1 : 1+.17*bell(head,marks[i]+.024,.027)));
        s.glow(p.x,p.y,p.z,size*.14,.25+up*.31);
      } else s.star(p.x,p.y,p.z,size*(.027+.024*up),.39+up*.61);
    }
    const tip = project(path[last]);
    s.glow(tip.x,tip.y,tip.z+.1,size*.23,.99);
    s.star(tip.x,tip.y,tip.z+.2,size*.073);
    for (let i=0;i<48;i++) {
      const a = i * 2.4, r = fract(t*.91+i*.78);
      s.speck(tip.x+r*cos(a),tip.y+r*sin(a),tip.z+r,.12*(1-r));
    }
    s.flash(.8*bell(t,184.39,.26));
  }
  function dispose() { for (const p of surfaces) { p.material.dispose(); p.geometry.dispose(); } }
  return {book,frame,dispose};
}

function sparks(s,from,to,u,arc=1,opacity=1,count=60) {
  const p = V(0,0);
  for (let i=0;i<count;i++) {
    const at = u * (1-i/count);
    const width = .048+.18*i/count;
    p.lerpVectors(from,to,at);
    p.y += sin(PI*at)*arc;
    s.speck(p.x+sin(76*i)*width,p.y+cos(97*i)*width,p.z,
      .04+.12*fract(i*.618),opacity*(1-.83*i/count),0xffce73);
  }
}

function pulse(s,at,elapsed,size=2) {
  if (elapsed<0 || elapsed>1.1) return;
  const u = elapsed/1.1;
  s.glow(at.x,at.y,at.z,size*(1+u),1-u);
  if (!s.reduced) s.ring(at.x,at.y,at.z,size*u,size*u*.34,(1-u)**2);
}

// The golden stamp. The rings lead into a flock that crests the hills in successive waves.
function storm(t,s) {
  s.light('gold');
  const v = ease(t,160.36,164.14);
  s.bg('valley',{zoom:s.reduced ? 1 : 1.45-.43*v,y:.59});
  const w = s.width;
  const hit = t-160.36;
  for (let i=0;i<5;i++) {
    const u = ease(hit-i*.135,0,2.1);
    if (!s.reduced) s.ring(0,-2.62,-2,32*u,10*u,(1-u)*.74);
  }
  s.glow(0,-2.62,-2,16,.91-v*.6);
  const n = s.reduced ? 55 : 312;
  for (let i=0;i<n;i++) {
    const f = fract(.618033*i), q = fract(i*.2731);
    const progress = s.reduced ? .69 : (hit-q*1.25)/(2.3+f*2.6);
    if (progress<=0 || progress>1.4) continue;
    const p = progress ** .78;
    const angle = 2*PI*fract(i*.1028)+p*3.2;
    const x = w*p*(sin(angle)*(.15+.65*f) + .18);
    const y = -2.6+p*(3+6*q) + cos(angle)*p*1.63;
    const z = -4+9*p*q;
    const size = (.09+.91*f**5)*(.5+p);
    const alpha = min(1,p*6);
    s.butterfly(x,y,z,size,-.66*cos(angle),alpha,32*q);
    s.speck(x-.15,y-.16,z,.05+.1*f,alpha);
    s.speck(x+.07,y-.33,z,.047+.05*q,alpha*.8);
  }
  // Two butterflies fly almost through the lens on the way to the chorus.
  if (!s.reduced) {
    for (let i=0;i<2;i++) {
      const a = ease(t,161.41+.38*i,164.31+.35*i);
      s.butterfly((.31-.16*i)*w*a,-1.67+2.32*a+.39*sin(9*a),7*a,
        .18+1.12*a,-.49+.27*sin(6*a),a*1.22,1.8*i);
    }
  }
  s.flash(.78*bell(t,160.49,.27));
}

export function createReturn({scene,cast,map,reduced,sticker}) {
  const group = new THREE.Group();
  scene.add(group);
  const atlas = createAtlas(group,map,sticker);

  // Mark a specific bone in the frame, independent of the clip's origin or the silhouette.
  function pin(name,options,bone,mark) {
    const actor = cast.pose(name,{x:0,y:0,...options});
    actor.position.add(mark.clone().sub(cast.point(name,bone)));
    actor.updateMatrixWorld(true);
    return actor;
  }
  function bridge(t,s) {
    const wide = s.aspect>=1.35;
    const w = min(20,s.width), k = min(1,w/13.6);
    const move = reduced ? 0 : 1;
    s.light('night');
    s.bg('sky',{zoom:1.04});
    if (t<140.46) {
      // Egill looks down through a sea of clouds. Someone very small is waving.
      const u = ease(t,BRIDGE,140.46);
      s.bg('cliff',{zoom:1.15-.12*u*move,x:.71,y:.65});
      const x = .21*w, y = -1.65;
      const h = min(2.05,w*.29)*(1-.12*u*move);
      cast.pose('mosi',{x,y,h,yaw:157,time:t,step:ease(t,138,139),look:24,jaw:.34});
      s.shadow(x,y,0,1.8*h,.39*h,.64);
      s.glow(x,y+.25,-1,6,.46);
      pin('egill',{h:17*max(.51,k),yaw:-55,look:-22,time:t},'head',V(-w*.29,.44-u*.32,3.8));
      s.butterfly(x-h*.7,y+h*1.25,1,.43,.45);
      s.flash(.6*(1-ease(t,BRIDGE,BRIDGE+.5)));
    } else if (t<143.08) {
      // A warm cut to “Ég er hérna niðri!” from the first clearing.
      const u = ease(t,140.46,143.08);
      s.light('dawn');
      s.bg('forest',{zoom:1.08+move*u*.08,y:.91});
      const h = min(9.25,1.06*w)*(1+move*u*.035);
      const x = -.04*w-.87*h;
      const ground = wide ? -3.43 : -2.25;
      cast.pose('mosi',{x,y:ground,h,yaw:9,look:-11-7*u,turn:29,time:t,jaw:.12+.21*u});
      s.shadow(x+.5*h,ground,0,1.25*h,.32*h,.65);
      const jump = sin(PI*ease(t,140.9,141.65));
      const kid = min(3.15,h*.44), ex = w*(wide ? .22 : .29);
      cast.pose('egill',{x:ex,y:ground+.53*jump*move,h:kid,yaw:219,look:24,time:t,wave:1,waveSide:'left',waveTime:t-140.46});
      s.shadow(ex,ground,0,.93*kid,.23*kid,.57-.22*jump);
      const tip = cast.point('mosi','horn');
      s.butterfly(tip.x+.22,tip.y+.22,tip.z+.1,.82,.39);
      s.flash(.75*bell(t,140.46,.21));
    } else if (t<146.57) {
      const beat = heart(t), v = ease(t,144.15,146.52);
      const h = min(12,w*1.02);
      const p = V(-.26*w,-.37+.12*beat,0);
      pin('mosi',{h,yaw:39,look:17+4*v,time:t,jaw:.17+.32*v},'eye',p);
      const dest = V(.265*w,wide ? 2.8 : 2.2,0);
      pin('egill',{h:min(2.45,w*.35),yaw:142,look:-16,clip:'lifted',wave:1,waveSide:'right',time:t},'head',dest);
      const horn = cast.point('mosi','horn');
      const hand = cast.point('egill','hand');
      sparks(s,horn,hand,v,.47,.86);
      const b = horn.clone().lerp(hand,v);
      b.y += .29+.47*sin(PI*v);
      s.butterfly(b.x,b.y,b.z+.21,.78,.28);
      s.glow(p.x-.11*h,p.y-.17*h,p.z+.22*h,6,.14+.78*beat,0xff9967);
      s.glow(dest.x,dest.y-.48,.74,4.2,.37+.6*heart(t-.18),0xffad6a);
      s.flash(.47*bell(t,143.08,.22));
    } else if (t<150.04) {
      // The butterfly alights on the same hand that waved.
      const u = ease(t,146.57,149.99);
      const h = min(16.6,w*1.45)*(1-.076*move*u);
      pin('egill',{h,yaw:132,look:-22+17*u,turn:-8,palm:1,waveSide:'right',time:t},'eye',V(w*(wide ? .22 : .105),1.2));
      const palm = cast.point('egill','hand');
      const lift = .36+2.35*ease(t,149.33,150.07);
      const dx = -1.6*(1-ease(t,146.58,147.98));
      s.butterfly(palm.x+dx,palm.y+.025*h+lift-dx*.4,palm.z+.13,1.56*max(k,.6),-.46,1,1.85);
      s.glow(palm.x,palm.y,palm.z+.11,4,.78);
    } else if (t<153.32 || (t>=156.34 && t<159.66)) {
      const again = t>155;
      const u = ease(t,again?156.34:150.04,again?159.66:153.32);
      const x = (wide ? -.24 : -.13)*w;
      const h = min(6.7,w*.87);
      const y = -2.7+.61*u*move+(wide ? 0 : .46);
      const z = 0;
      cast.pose('egill',{x,y,z,h,yaw:again?43:-39,pitch:-18,look:28,clip:'lifted',time:t,reach:again?0:1,wave:again?1:0});
      const hand = cast.point('egill','hand');
      const target = V(w*.25,3,0);
      s.star(target.x,target.y,target.z,1.22+.16*u);
      s.glow(x,y,-1,3,.6);
      sparks(s,V(x-3,y-3,-1),V(x,y,z),1,.25,.76);
      const b = hand.clone().lerp(target,.54*u);
      s.butterfly(b.x,b.y+.27,b.z+.22,1,-.38);
      if (again) {
        s.glow(target.x,target.y,0,8,u*.9);
        s.flash(.42*ease(t,159.26,159.66));
      }
    } else if (t<160.49) {
      const stomp = t>=159.66;
      const u = stomp ? 1-ease(t,159.87,160.36) : ease(t,153.32,154.56);
      const h = min(stomp ? 7.3 : 6.1,w*.77);
      const x = w*(wide ? .31 : .205);
      s.bg('summit',{zoom:stomp ? 1.22 : 1.05,y:1});
      cast.pose('mosi',{x,y:-3.01,h,yaw:143,step:u,look:stomp?-6:17,time:t,jaw:.32+u*.44});
      const foot = cast.point('mosi','foot');
      s.shadow(x,-3.22,0,h*1.61,h*.32,.64);
      const ground = -3.35*(1-foot.z/18);
      s.glow(foot.x,ground,foot.z+.3,4,.66);
      for (let i=0;i<3;i++) {
        const f = reduced ? .6 : fract(t*.68+i/3);
        s.ring(foot.x,ground,foot.z+.28,4*f,1.18*f,1-f*f);
      }
      pulse(s,V(foot.x,ground,foot.z),t-160.36,9);
      if (stomp) s.flash(.78*bell(t,160.49,.27));
    } else storm(t,s);
  }

  function run(t,s) {
    const {width:w} = s;
    const beat = barAt(t)*4;
    const lift = reduced ? 0 : ease(t,SONG.held.from,184.41);
    const retreat = 1-.61*lift;
    const travel = reduced ? 0 : 1;
    const close = t>=170.47 && t<175.49;
    const overhead = t>=175.49 && t<180.51;
    const side = close || overhead;
    const dolly = ease(t,164.14,170.47);
    const p = ease(t,175.49,180.51);
    const portrait = s.aspect<1.12;
    const yaw = close ? (portrait ? 60 : 38) : overhead ? (portrait ? 140 : 158) : 73-3*dolly;
    const mid = close ? (portrait ? -.02 : .047) : overhead ? -.04 : -.012;
    const cameraX = (side ? mid : mid+.014*sin((t-164)*.78)*travel)*w;
    const zoom = (close ? 1.28 : overhead ? 1.15 : (1+.075*dolly*travel))*retreat;
    const base = min(1,side ? w/15+.31 : w/16+.21);
    const road = close ? 'glow' : overhead ? 'bridge' : 'path';
    s.bg(road,{zoom:1.04+travel*(close ? .38 : overhead ? .43 : .15*dolly),x:side ? (close ? .42 : 1-p*.9) : .5,y:.8});
    s.light(close ? 'glow' : overhead ? 'dawn' : 'gold');
    const yGround = (portrait ? -2.21 : -2.74) + lift*2.35;
    // The friends run in a shallow V. Each lands on a slightly different subdivision.
    function runner(name,offset,depth,height,heading,period,phase) {
      const z = depth-9*lift;
      const scale = 1-z/18;
      const h = height*zoom*base;
      const x = (w*offset + cameraX)*scale;
      const at = beat/4+phase;
      const up = Math.abs(sin(at*2*PI));
      const y = (yGround-depth*(portrait ? .38 : .083))*scale;
      cast.pose(name,{x,y:y+up*.047*h*travel,z,h,yaw:heading,clip:'walk',time:period*at,
        look:3+2*sin(at*2*PI),pitch:travel*1.6*cos(4*PI*at),jaw:.22+.12*cos(at*2*PI),
        turn:name==='mosi'&&!side ? 28 : 0});
      s.shadow(x,y,z,1.19*h,h*.26,.67-up*.18);
      for (const sign of [-1,1]) {
        const paw = cast.point(name,sign<0?'leftFoot':'rightFoot');
        const contact = 1-ease(paw.y-y,0,.24*h);
        const step = fract(at*2+(sign===1 ? .5 : 0));
        s.shadow(paw.x,y-.04,paw.z,h*.66,h*.15,.66);
        s.glow(paw.x,y,paw.z+.18*h,.64*h,.26+.52*contact);
        if (!reduced) {
          s.ring(paw.x,y,paw.z+.21*h,(.19+step*.67)*h,(.038+step*.073)*h,(1-step)*.51);
          for (let j=0;j<12;j++) {
            const u = fract(step+j*.618);
            s.speck(paw.x+sin(43*j)*h*.21,y+sin(PI*u)*.097*h,paw.z+h*.15,
              .15*(1-u),.84*(1-u));
          }
        }
      }
      const elapsed = fract(at*2);
      s.glow(x+(fract(at)>.5 ? .115 : -.115)*h,y+.01,z+.55*h,h*.92,.94-elapsed*.53);
      if (!reduced) {
        for (let i=0;i<14;i++) {
          const u = fract(i*.618+at*2);
          s.speck(x+h*.26*sin(43*i),y+.22*h*sin(u*PI),z+u*.88,h*.036*(1-u),.88*(1-u));
        }
      }
    }
    const pack = !side;
    if (pack) {
      runner('thorsedla',portrait ? -.31 : -.38,-5.6,6.18,57,3.77,.32);
      runner('sloedla',portrait ? .345 : .397,-5.7,4.35,105,2.67,.63);
      runner('gramedla',portrait ? -.045 : .169,-3.9,4.86,96,2.5,.27);
      runner('kambedla',portrait ? -.34 : -.204,-1.7,3.25,67,2.43,.57);
      runner('uggedla',portrait ? .36 : .32,-1.54,3.41,94,2.8,.78);
    }
    if (!close) {
      const skyX = overhead ? .36-.53*p : .26+.084*sin(beat*.118);
      const wing = (overhead ? 3.19 : 2.79)*base*retreat;
      pin('flugedla',{yaw:overhead ? 168 : 68+24*sin(beat*.121),roll:8*cos(beat*.31)*travel,
        h:wing,time:t,clip:'fly'},'head',V(w*skyX,3.98+.18*cos(beat*.46)*travel,-2));
    }
    // Move the rider by the saddle contact, so his hips follow Mosi's stride exactly.
    const lead = (close ? -.34 : overhead ? .38 : 0)*zoom*base*4.12/w;
    runner('mosi',lead,0,4.08,yaw,2.92,0);
    const seat = cast.point('mosi','saddle');
    const wave = ease(t,171,172)*(1-ease(t,173.58,174.78)) + ease(t,181,182)*(1-lift);
    seat.y -= .09*zoom*base;
    pin('egill',{yaw,clip:'sit',lowSeat:true,time:t,look:5+3*sin(beat*.4),wave,waveTime:t-170.47,
      h:(side ? 2.54 : 3.24)*zoom*base},'seat',seat);
    if (!reduced) {
      // The travelling gold moves past camera in perspective. A low arc of light
      // converges with the first line of the explorer's map on the long note.
      for (let i=0;i<295;i++) {
        const f = fract(.73958*i+beat*.148);
        const dir = sin(i*1.13);
        const x = side ? w*(f-.5)*(close?-1:1) : w*(.22+.43*f)*dir;
        const y = yGround-(side? .52+.5*dir : f*f*2.35)+.12*sin(beat+i);
        const z = f*3;
        s.speck(x,y,z,.04+.16*f*f,.5+.28*cos(i+beat));
      }
      for (let i=0;i<16;i++) {
        const f = fract(.636*i+beat*.025);
        s.butterfly((f-.5)*w,1.7+1.94*sin(i*8+t*1.3),-3+cos(i)*2,.18+.31*fract(i*.61),.3*cos(i+t),.91,i);
      }
    }
    s.flash(max(.53*bell(t,164.14,.24),.32*bell(t,175.49,.18),.4*bell(t,180.51,.18),.8*bell(t,184.39,.26)));
  }

  function goodbye(t,s) {
    const w = min(19,s.width), h = min(5.3,w*.51);
    s.light('night');
    s.bg('sky',{zoom:1.12,y:.74});
    const u = ease(t,191.05,196.9);
    const top = V(.16*w,2.75);
    const start = V(-.2*w,-1.33);
    const at = start.clone().lerp(top,u);
    at.y += .44*sin(PI*u);
    const bright = ease(t,193.85,196.87);
    for (let i=0;i<6;i++) {
      const a = i*PI/5;
      const p = V(cos(a)*w*.41,-2.36+1.2*sin(a),-.25);
      const f = ease(t,191+i*.28,195.55+i*.23);
      p.lerp(top,f);
      s.star(p.x,p.y,p.z,.49,1-f);
    }
    const size = 1.45+1.95*bright;
    s.star(top.x,top.y,-1,size);
    if (u<1) {
      const scale = (1-u*.95)*h;
      cast.pose('egill',{x:at.x,y:at.y-.38*scale,h:scale,yaw:128+u*164,pitch:12,look:6,
        time:t,clip:'lifted',wave:1-u,waveSide:'left',waveTime:t-190.9,reach:u,opacity:1-bright});
      sparks(s,V(-.21*w,-4.32),at,1,.75,1-.6*u,94);
      s.butterfly(at.x+.32*scale,at.y+.34*scale,.56,.63*(1-u),-.46);
    }
    s.glow(top.x,top.y,1,16,bright);
    s.flash(max(.67*bell(t,190.9,.37),.84*bell(t,197.08,.54)));
  }

  function footprints(t,s) {
    const w = min(18,s.width);
    const step = ease(t,TONES.at+.64,TONES.at+1.67);
    const bend = ease(t,201.45,204.97);
    const lift = ease(t,TONES.at+.45,TONES.at+1.08)*(1-ease(t,TONES.at+1.11,TONES.at+1.64));
    const h = min(5.16,w*.53);
    const ground = -3.27;
    const x = .253*w-step*h*.19;
    const y = ground+h*.048*lift;
    const z = 0;
    s.bg(t<203.66 ? 'summit' : 'ground',{zoom:1+(reduced?0:.1*ease(t,197,206)),x:.37,y:1});
    s.light('night');
    cast.pose('mosi',{x,y,z,h,yaw:147,time:t,look:24-42*bend+15*step,turn:5,step:lift,
      jaw:.035+.42*ease(t,TONES.at,TONES.at+.95),pitch:1.23*step});
    s.shadow(x,ground,z,h*1.6,.32*h,.72);
    const from = V(-.22*w,3.2);
    const to = V(-.081*w,ground+.18,2.15);
    const u = ease(t,199.03,SONG.lastNote+.09);
    const light = from.clone().lerp(to,u);
    light.x += sin(u*PI*2)*w*.066;
    s.star(from.x,from.y,0,.92,1-u);
    if (u>0 && u<1) {
      s.star(light.x,light.y,light.z,.56);
      for (let i=0;i<65;i++) {
        const v = max(0,u-i*.0024);
        const x = lerp(from.x,to.x,v)+sin(v*PI*2)*w*.066+sin(i*81)*.12;
        s.speck(x,lerp(from.y,to.y,v),light.z,.09,.82-i/90);
      }
    }
    const wake = ease(t,203.3,203.87);
    s.glow(to.x,to.y,to.z,3.9,wake*(.64+.18*sin(t*4))*(1-ease(t,TONES.at-.45,TONES.at+.2)));
    pulse(s,to,t-SONG.lastNote,4);
    // Same 50 ms lead and 550 ms gap as the two recorded bells in hatid-lag/render.mjs.
    for (const [i,delay] of [.05,.6].entries()) {
      const age = t-TONES.at-delay;
      if (age<0) continue;
      const p = V(to.x-w*.095*i,to.y+i*.41,2.18);
      const opacity = ease(age,0,.12);
      s.glow(p.x,p.y,p.z,2.82,opacity*.36);
      s.boot(p.x,p.y,p.z,1.4*min(w/11,1),.98+i*.37,opacity);
      pulse(s,p,age,2.5);
    }
    if (t>SONG.lastNote) {
      const f = ease(t,SONG.lastNote,TONES.at);
      s.butterfly(to.x-w*.209*f,to.y+.25+f*1.38+.09*sin(t*3),2,.59,.37,f);
    }
    s.flash(max(.84*bell(t,197.08,.54),.42*bell(t,203.66,.25)));
  }

  function frame(t,s) {
    atlas.book.visible = false;
    if (t<164.14) bridge(t,s);
    else if (t<184.39) run(t,s);
    else if (t<190.9) {
      s.bg('path',{zoom:1.17});
      s.light('gold');
      atlas.frame(t,s);
      s.flash(.67*bell(t,190.9,.37));
    } else if (t<197.08) goodbye(t,s);
    else footprints(t,s);
  }
  return {group,frame,dispose() { atlas.dispose(); scene.remove(group); }};
}

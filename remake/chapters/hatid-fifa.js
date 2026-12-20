// The last seed from Mosi's nose. All cues are relative to the visitor,
// the stage, or the farewell, even when starting from a story checkpoint.
import * as T from 'three';
import { littleSeed, removeArt } from './kafli4-breeze.js';
import { painted } from '../world/forest/painted.js';
import { floorPoint } from './hatid-route.js';
import { FIREFLY_QUIET } from './hatid-stage.js';

const {sin,cos,PI} = Math;
const ease = T.MathUtils.smoothstep;
const white = [1,.93,.68], honey = [1,.64,.19];

export function festivalSeed(c, dot) {
  const {world, s, reduced} = c;
  const model = world.forestModels?.get('glostjarna')?.[0];
  if (!model || !world.camera || !['hatid', 'veisla'].includes(world.chapter?.id)) return null;
  const root = new T.Group(), seed = littleSeed();
  seed.name = 'Fífufræið';
  const flower = new T.Mesh(painted(world,'glostjarna',0,[1.34,1.42,1.21]),
    new T.MeshBasicMaterial({vertexColors:true, toneMapped:false}));
  flower.name = 'Blómið hans Egils';
  root.add(seed, flower);
  world.scene.add(root);
  seed.visible = flower.visible = false;
  const [x,z] = floorPoint(1.28,-10.65);
  const ground = c.top?.heightAt ?? world.heightAt ?? (()=>1.2);
  const stem = new T.Vector3(x,ground(x,z)+.02,z);
  const p = seed.position, a = new T.Vector3(), q = new T.Vector3(), end = new T.Vector3();
  const camera = world.camera;
  let landed = false;

  // A short foreground pass in the open part of each arrival shot.
  function foreground(u,v,d) {
    const half = d * Math.tan(camera.fov*PI/360);
    p.set(u*half*Math.min(1.45,camera.aspect),v*half,-d).applyQuaternion(camera.quaternion).add(camera.position);
  }
  function show(k, scale, t, wind=1) {
    if (k<=.002) return;
    seed.visible = true;
    const sway = reduced ? 0 : wind;
    seed.rotation.set(.21*cos(t*2)*sway,t*sway,.39+.55*sin(t*2.7)*sway);
    seed.scale.setScalar(k*scale);
    dot(p,.19*scale,honey,.44*k);
    if (!reduced) for(let j=1; j<=11; j++) {
      const u=j/11;
      q.set(-u*.46*wind,.055*sin(u*8+t*4)-u*.3,.13*u).multiplyScalar(scale).add(p);
      dot(q, (.022+.025*(1-u))*scale, white, k*(1-.82*u));
    }
  }
  function blossom(k,t,light) {
    if(k<=.002)return;
    flower.visible = true;
    flower.position.copy(stem);
    const pulse = reduced ? 1 : 1 + .055*sin(t*PI);
    const width = .74 * k * pulse;
    flower.scale.set(width,.68*k,width);
    flower.position.y -= model.floor*flower.scale.y;
    flower.material.color.setScalar(.52 + .52 * light);
    q.copy(stem); q.y+=.16*k;
    dot(q,.36*k,honey,.78*light);
  }
  function arrival() {
    const {who,at} = c.visitor ?? {};
    const t = s.time-at;
    if (who==='uggedla' && c.shotLabel==='home_uggedla') {
      const u=ease(t,6,14);
      foreground(-.91+.92*u, .21-.46*u+.13*sin(PI*2*u),4.4);
      show(ease(t,6,7.2)*(1-ease(t,13,14)),1.08,t);
    } else if (who==='thorsedla' && c.shotLabel==='arrive_thorsedla') {
      // Carry the eye over the clouds until his head rises into view.
      const u=ease(t,0,5);
      foreground(-.85+1.12*u,-.24+.52*sin(u*PI),4.7);
      show(ease(t,0,.72)*(1-ease(t,3.8,5.25)),1.36,t);
    } else if (c.shotLabel==='where' && c.whereAt!=null) {
      const u=ease(s.time-c.whereAt,0,2.1);
      foreground(-.72+.35*u,.37-.61*u,3.2);
      show(ease(u,0,.27)*(1-ease(u,.68,1)),.88,s.time);
    }
  }
  function plant() {
    const t=s.time-c.processionAt;
    if (!(t>=0))return;
    const u=reduced ? 1 : ease(t,1.1,10.48);
    p.copy(stem);
    p.y += .085+(1-u)*(6.5+.47*sin(2.2*t));
    p.x -= (1-u)*(6.1+sin(t)*1.12);
    p.z += (1-u)*2.12;
    show(ease(t,reduced?9.5:.8,reduced?10.4:2.1)*(1-ease(t,10.48,10.96)),1.04+4.4*(1-u),t);
    // Leave the concert's score alone. Its own shimmer on beat 232
    // answers this sound, which belongs to the walk before the music.
    if (!landed && t>=10.48) {
      landed=true;
      if (!s.seeking && t<10.96) c.sound('fifa',{pan:-.22});
    }
    blossom(ease(t,10.48,11.63),t,1);
  }
  function concert(b) {
    // At the quiet cut, lift from his own flower. Follow the first
    // fireflies into their cluster, then spiral gently through the swarm.
    blossom(1,b,.65+.35*cos(b*PI*2));
    if(b<232 || b>=249) return;
    if (reduced) {
      // As with the fireflies, stay by Egill rather than crossing the lens.
      p.copy(stem); p.y+=.31;
      show(ease(b,232,233)*(1-ease(b,237,239)),.78,0);
      return;
    }
    const {gather,seventh}=FIREFLY_QUIET;
    const k=ease(b,232,238.7), rise=ease(b,238.7,249);
    a.fromArray(gather);
    end.fromArray(seventh);
    p.lerpVectors(stem,a,k).lerp(end,rise);
    p.y+=.19+.45*sin(k*PI);
    const radius=sin(PI*(k+rise)*.5);
    p.x+=radius*1.25*sin((b-232)*1.61);
    p.z+=radius*.82*cos((b-232)*1.61);
    show(ease(b,232,232.7)*(1-ease(b,247,249)),.84+2.6*k+6.6*rise,b*.51);
  }
  function farewell() {
    if (c.shotLabel==='thanks' && c.thanksAt!=null) {
      const t=s.time-c.thanksAt, u=reduced ? .48 : ease(t,1.85,5.78);
      c.egill.raw.headPosition(a);
      q.copy(c.moth.at);
      p.lerpVectors(a,q,u);
      p.addScaledVector(end.set(-1,0,0).applyQuaternion(camera.quaternion),.29+.26*sin(u*PI));
      p.y+=.19+.15*sin(u*PI);
      show(ease(t,1.85,2.54)*(1-ease(t,5.08,5.78)),.65,t);
    } else if (c.shotLabel==='onHand' && c.perchAt!=null && !reduced) {
      // The butterfly lands first. The little light on his hand sends the seed up.
      const t=s.time-c.perchAt, u=ease(t,2.52,4.22);
      p.copy(c.moth.at).addScaledVector(end.set(1,0,0).applyQuaternion(camera.quaternion),.13+.25*u);
      p.y+=.036+.29*u;
      show(ease(t,2.37,2.93),.38,t,.46);
    } else if (c.shotLabel==='seventh_sky' && c.starLookAt!=null) {
      const t=s.time-c.starLookAt;
      if(t<0 || t>1.8)return;
      const u=reduced ? 1 : ease(t,0,1.26);
      foreground(.05,-.78,8);
      q.copy(c.seventh.point).sub(camera.position).setLength(8).add(camera.position);
      p.lerp(q,u);
      p.x+=sin(u*PI)*.74;
      show(ease(t,0,.2)*(1-ease(t,1.03,1.51)),1.84,t);
      dot(q,1.44,white,ease(t,1,1.24)*(1-ease(t,1.24,1.8)));
    }
  }
  return {
    warm: root,
    update(){
      seed.visible=flower.visible=false;
      if(c.ride || c.lifted)return;
      if(c.inParty)concert(c.partyBeat);
      else if(c.scene==='arrival' && !reduced)arrival();
      else if(c.scene==='stars')plant();
      else if(c.scene==='seventh')farewell();
      else if(c.scene==='end' && world.chapter.id==='veisla') blossom(1,c.partyBeat,.65);
    },
    dispose(){removeArt(root);},
  };
}

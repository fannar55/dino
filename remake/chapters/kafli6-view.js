// The last view of the valley. The five lights sit above actual places and
// their stems meet the ground even as the lens settles on the shelf.
import * as T from 'three';
import { cue } from './kafli3-play.js';
import { LAKE, FLYBY } from './kafli6-land.js';
import { COLOURS } from './kafli6-score.js';
import { FAR_POOL } from './kafli4-route.js';
import { removeArt } from './kafli4-breeze.js';
import { createLightPoints } from '../engine/show/lights.js';
import { painted } from './kafli5-art.js';
import { storyGeometry } from '../world/story-models.js';

const { sin, cos, PI } = Math,
  V = T.Vector3;
export const memories = {
  uggedla: { position: [LAKE[0], 0, LAKE[1]], heightAt: () => 0, heading: 83, find: false },
  flugedla: { position: [FLYBY[0], 0, FLYBY[1]], heightAt: () => 160, heading: 60, clip: 'fly', find: false },
};

export function slopeFrame(c, shot='slope_ride') {
  const follow = (x, y, z) => (out) => {
    const p = c.mosi.raw.root.position;
    return out.set(p.x + x, p.y + y, p.z + z);
  };
  if(shot==='hooves')return {position:follow(5.2,.98,-4.4),target:follow(.1,.77,-1.08),fov:48,label:shot,aerial:true};
  if(shot==='path')return {position:follow(2.85,5.28,5.8),target:follow(-1.26,2.69,-5.5),fov:50,label:shot,aerial:true};
  return { position: follow(10, 4.7, -6), target: follow(0, 2.1, -0.8), fov: 46, label: shot, aerial: true };
}

// Colours of their own whatever the haze: the far friends, the lake and the stars over them.
const plain=(how)=>new T.MeshBasicMaterial({fog:false,...how});
const lakeWater=()=>plain({color:0x538eb2,side:T.DoubleSide});
const lakeGlow=()=>plain({color:0x97e9f4,side:T.DoubleSide,transparent:true,opacity:0.38});
const canopyPaint=()=>plain({vertexColors:true});
const budPaint=()=>plain({vertexColors:true,side:T.DoubleSide});
const treePaint=world=>plain({map:world.storyModels.hjartatre.material.map});
/** The friends in the valley below, for the chapter's stand-ins (engine/stand-ins.js). */
export const valleyKinds=world=>[
  [lakeWater()],[lakeGlow()],[plain()],[canopyPaint()],[budPaint(),{crowd:true}],
  world.storyModels?.hjartatre && [treePaint(world)],
];

// Slightly oversized silhouettes in the valley. Only the far tree and
// one batched row of blossoms are needed at this distance.
function landmarks(world,root,anchors) {
  const tree=storyGeometry(world,'hjartatre',false);
  let heart,buds;
  if(tree){
    heart=new T.Mesh(tree,treePaint(world));
    heart.position.copy(anchors[0]);
    heart.rotation.y=-PI/2;
    const leaves=painted(world,'lind',2,[.99,1.26,.72]);
    if(leaves){
      leaves.computeBoundingBox();
      const {min,max}=leaves.boundingBox;
      const canopy=new T.Mesh(leaves,canopyPaint());
      canopy.scale.setScalar(1.31/(max.y-min.y));
      canopy.position.y=.23-min.y*canopy.scale.y;
      heart.add(canopy);
    }
    root.add(heart);
  }
  const g=painted(world,'songblom',2,[1.38,1.08,1.38]);
  if(g){
    buds=new T.InstancedMesh(g,budPaint(),5);
    buds.position.copy(anchors[4]);
    buds.frustumCulled=false;
    root.add(buds);
  }
  const tmp=new T.Object3D();
  return (age,fade)=>{
    if(heart){
      const a=age(0);
      heart.scale.setScalar(fade*(58+25*Math.max(0,1-a/3.5)));
      heart.material.color.setScalar(a<3?1.32:.78);
    }
    if(buds){
      for(let i=0;i<5;i++){
        const a=age(4)-i*.27;
        const lift=a>0&&a<2?sin(PI*a/2):0;
        tmp.position.set(-11*cos(i*2),9+lift*22,(i-2)*37);
        tmp.scale.setScalar((34+16*lift)*fade);
        tmp.rotation.set(0,0,1.15);
        tmp.updateMatrix();
        buds.setMatrixAt(i,tmp.matrix);
      }
      buds.instanceMatrix.needsUpdate=true;
    }
  };
}

export function* livingValley(c) {
  const { s, world } = c,
    { camera, forest } = world;
  const root = new T.Group();
  const l = createLightPoints(world, { name: 'Minningar', capacity: 410 });
  root.name = 'Vinir í dalnum';
  world.scene.add(root);
  const surface = (x, z) => forest.far?.heightAt(x, z) ?? 20;
  const at = (x, z) => new V(x, surface(x, z) + 13, z);
  const lake = at(...LAKE);
  lake.y += 8;
  const disc = new T.CircleGeometry(1, 48);
  const water = new T.Mesh(disc, lakeWater());
  water.position.copy(lake);
  water.scale.set(180, 111, 1);
  water.rotation.x = -PI / 2;
  root.add(water);
  const glow = new T.Mesh(disc, lakeGlow());
  glow.rotation.x = -PI / 2;
  root.add(glow);
  const [tx, tz] = forest.thorsedla?.at?.() ?? [-1710, -185];
  const anchors = [at(-832, -192), lake, at(tx, tz), new V(FLYBY[0], 145, FLYBY[1]), at(...FAR_POOL.center)];
  const places=landmarks(world,root,anchors);
  const offsets = [
    [-40, 220],
    [290, 167],
    [0, 132],
    [-32, 145],
    [0, 126],
  ];
  const shape = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (PI * i) / 5,
      r = i % 2 ? 0.46 : 1;
    shape[i ? 'lineTo' : 'moveTo'](-sin(a) * r, cos(a) * r);
  }
  shape.closePath();
  const outline = new T.ExtrudeGeometry(shape, { depth: 0.09, bevelSegments: 2, bevelSize: 0.034, bevelThickness: 0.05 });
  const stars = anchors.map((p, i) => {
    const star = new T.Mesh(outline, plain({ color: new T.Color().setRGB(...COLOURS[i], T.SRGBColorSpace) }));
    star.position.copy(p);
    star.position.z += offsets[i][0];
    star.position.y += offsets[i][1];
    root.add(star);
    return star;
  });
  const start = s.time,
    active = new Map(),
    visited = new Set();
  const hint = cue(c, 'Heilsaðu vinunum í dalnum');
  const view = { stars, active, visited, anchors };
  c.valley = view;
  const swimmer = forest.memoryActor?.('uggedla'),
    bird = forest.memoryActor?.('flugedla'),
    giant = forest.thorsedla?.actor;
  // Their arcs use absolute heights over the distant landscape.
  for (const actor of [swimmer, bird]) actor?.control?.(() => {});
  const labels = ['Rjóðrið', 'Vatnið', 'Þórseðla', 'Flugeðla', 'Tjörnin'];
  let next = start + 3,
    faded = 0;
  let previous = -Infinity;
  function trigger(i, by) {
    if (s.time - previous < 0.48) return;
    previous = s.time;
    active.set(i, s.time);
    visited.add(i);
    next = s.time + 4.4;
    c.log({ type: 'memory', i, by, name: labels[i] });
    s.sfx('starBell', { frequency: 467.27 * 2 ** ([0, 2, 4, 7, 9][i] / 12), level: 0.72 });
    if (i === 0) {
      forest.glade?.(true);
      s.sfx('gladeHum', { level: 0.88 });
    }
    if (i === 1) {
      s.sfx('splash');
      s.sfx('fishGulp');
    }
    if (i === 2) {
      s.sfx('grazers', { level: 0.9 });
      giant?.lookAt?.([-2390, 330, 127], { weight: 0.95, maxAngle: 80, maxPitch: 42 });
    }
    if (i === 3) {
      s.sfx('wingbeat');
      s.sfx('flyers');
    }
    if (i === 4) c.score.respond('lizards');
  }
  function tap(e) {
    const box = world.renderer?.domElement?.getBoundingClientRect?.();
    if (!box || s.journal.isOpen || world.clock?.paused) return;
    let best = Math.max(52, Math.min(box.width, box.height) * 0.112),
      choice = -1;
    for (let i = 0; i < stars.length; i++) {
      for (const pt of [anchors[i], stars[i].position]) {
        const p = pt.clone().project(camera);
        const d = Math.hypot(((p.x + 1) * box.width) / 2 - e.x, ((1 - p.y) * box.height) / 2 - e.y);
        if (d < best) {
          best = d;
          choice = i;
        }
      }
    }
    if (choice >= 0) trigger(choice, 'egill');
  }
  const off = s.onTap(null, tap);
  const p = new V();
  try {
    while (s.time - start < 32) {
      const t = s.time - start;
      const wanted = [0, 1, 2, 3, 4].find((i) => !visited.has(i));
      if (wanted == null && s.time - previous > 4.1) break;
      if (wanted != null && s.time >= next) trigger(wanted, 'friend');
      if (wanted != null) hint?.track(stars[wanted].position, t);
      else hint?.remove();
      faded = Math.min(1, t / 1.1, (32 - t) * 1.7, wanted == null ? (4.1 - s.time + previous) * 1.45 : 1);
      const age = (i) => s.time - (active.get(i) ?? -90);
      places(age,faded);
      if (giant) {
        const wave = age(2);
        if (wave > 0 && wave < 3.2) {
          giant.model.rotation.z = 0.085 * sin(wave * 5.89) * sin((PI * wave) / 3.2);
          giant.model.rotation.y = 0.17 * sin(wave * 3.93) * sin((PI * wave) / 3.2);
        } else {
          giant.model.rotation.y = giant.model.rotation.z = 0;
          if (wave >= 3.2 && active.has(2)) {
            giant.lookAt(null);
            active.delete(2);
          }
        }
      }
      if (age(0) > 3.4) forest.glade?.(false);
      const u = T.MathUtils.clamp(age(1) / 3.2, 0, 1);
      const v = T.MathUtils.clamp(age(3) / 4.3, 0, 1);
      forest.memoryVisible?.('uggedla', u < 1);
      forest.memoryVisible?.('flugedla', v < 1);
      if (swimmer && u < 1) {
        // Her sail breaks the surface. Keep her feet under the lake throughout.
        const scale = 13;
        const surface = sin(PI * u);
        swimmer.root.scale.setScalar(scale);
        swimmer.root.position.set(lake.x - 8 + 16 * u, lake.y - scale * (5.8 - 4.1 * surface), lake.z - 74 + 148 * u);
        swimmer.model.rotation.z = c.reduced ? 0 : 0.18 * cos(PI * u);
        swimmer.model.rotation.y = c.reduced ? 0 : 0.11 * sin(4 * PI * u);
      }
      if (bird && v < 1) {
        bird.root.scale.setScalar(8);
        bird.root.position.set(FLYBY[0] + 90 * v, 172 + 61 * sin(PI * v), FLYBY[1] - 300 + 560 * v);
        bird.model.rotation.x = 0.32 * sin(PI * v * 2);
      }
      const r = u < 1 ? 12 + 62 * u : 20 + 122 * ((t * 0.44) % 1);
      glow.position.set(lake.x, lake.y + 0.45, lake.z + (u < 1 ? -74 + 148 * u : 0));
      glow.scale.set(r, r * 0.58, 1);
      glow.material.opacity = (u < 1 ? 0.65 : 0.19) * (1 - r / 165);
      l.begin();
      for (let i = 0; i < 5; i++) {
        const star = stars[i],
          d = star.position.distanceTo(camera.position),
          a = age(i);
        star.quaternion.copy(camera.quaternion);
        const scale = d * Math.tan((camera.fov * PI) / 360) * (camera.aspect < 1 ? 0.033 : 0.043);
        star.scale.setScalar(scale * faded * (1 + (a < 2.8 ? 0.41 : 0) + (c.reduced ? 0 : 0.092 * sin(t * 3 + i))));
        star.rotateY(c.reduced ? 0 : a < 1.24 ? (a * PI * 2) / 1.24 : 0.17 * sin(t * 2 + i));
        l.add(star.position.x, star.position.y, star.position.z, scale * 5, ...COLOURS[i], faded * (a < 3 ? 0.69 : 0.36));
        for (let k = 0; k < 23; k++) {
          p.lerpVectors(anchors[i], star.position, (k + ((t * 3) % 1)) / 23);
          l.add(p.x, p.y, p.z, scale * 0.32, ...COLOURS[i], faded * (a < 3 ? 0.79 : 0.46));
        }
        if (a < 3)
          for (let k = 0; k < 42; k++) {
            const b = (k * 2 * PI) / 42;
            p.copy(anchors[i]);
            const w = (1 - Math.exp(-a)) * scale * (i === 1 ? 2 : 4);
            p.x += cos(b) * w;
            p.z += sin(b) * w;
            p.y += 6 + sin(a * 2 + b * 3) * 7;
            l.add(p.x, p.y, p.z, scale * 0.72, ...COLOURS[i], 1 - a / 3);
          }
      }
      l.end();
      yield;
    }
  } finally {
    forest.glade?.(false);
    for (const actor of [swimmer, bird]) actor?.control?.(null);
    forest.memoryVisible?.('uggedla', false);
    forest.memoryVisible?.('flugedla', false);
    if (giant) {
      giant.model.rotation.y = giant.model.rotation.z = 0;
      giant.lookAt(null);
    }
    off();
    hint?.remove();
    removeArt(root);
    l.dispose();
    c.valley = null;
  }
}

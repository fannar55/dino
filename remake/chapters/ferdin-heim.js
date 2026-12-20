// The same pop-up as the title screen, seen across the last star. All positions
// use the song clock. Coordinates are fractions of a screen height, +Y up.
import * as T from 'three';
import { mergeGeometries } from '../../dist/vendor/BufferGeometryUtils.js';
import { popUp, DOOR } from './byrjun-book.js';
import { littleSeed } from './kafli4-breeze.js';
import { createLightPoints } from '../engine/show/lights.js';
import { DRAW, GIFTS, bookLightAt } from './ferdin-kvedjur.js';
import { FRAMHALD } from './ferdin-score.js';
import { SONG } from './ferdin-song.js';

const { sin, cos, PI } = Math;
const ease = T.MathUtils.smoothstep;
const vector = (x, y, z = 0) => new T.Vector3(x, y, z);
const mix = T.MathUtils.lerp;
const windowAt = (t, a, b, c, d) => ease(t, a, b) * (1 - ease(t, c, d));
const close = FRAMHALD.at - .99;
export const HOME_SOUND = close;
export const HEART_SOUND = SONG.lyrics.find(l => l.id === 'bridge-3').at.slice(4);
const gold = [1, .77, .31];
const white = [1, .95, .7];

export function homeAt(t, drawing = false, reduced = false) {
  const opening = windowAt(t, 6.7, 7.8, 10.1, 11.75);
  const gift = GIFTS.find(g => t >= g.start - .14 && t < g.land + 1.05);
  const catchLight = gift ? windowAt(t, gift.start - .14, gift.start + .55, gift.land + .24, gift.land + 1.05) : 0;
  const chorus = windowAt(t, SONG.held.from - .22, SONG.held.from + .64, SONG.held.to - .45, SONG.held.to + .7);
  const solo = drawing ? 0 : windowAt(t, DRAW.from + 1.2, DRAW.traced, DRAW.rise, DRAW.to);
  const book = bookLightAt(t);
  const land = reduced ? 1 : ease(t, close - 1.89, close - .52);
  const door = reduced ? 1 : 1 - ease(t, close - .56, close);
  const window = ease(t, close - .45, close + .02);
  const through = ease(t, FRAMHALD.at - 3.25, close - .44);
  return { opening, catchLight, gift, chorus, solo, book, land, window, door, through,
    gold: ease(t, SONG.held.from - .15, SONG.held.from + .98),
    leaf: Math.max(opening, catchLight, chorus, solo, book) };
}

// Bake the tiny stage's lighting into vertices so there are no new shadow maps
// or live lights, and only the hinge, lit windows and doorway need separate draws.
function bakePart(root, windows) {
  root.updateMatrixWorld(true);
  const byColour = [], old = new Set(), meshes = [];
  const light = vector(-.42, .78, .5).normalize(), n = vector(), c = new T.Color();
  root.traverse(o => {
    if (!o.isMesh || o.material === windows || o.material.isShaderMaterial) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    const m = o.material;
    meshes.push(o);
    old.add(o.geometry);
    old.add(m);
    g.applyMatrix4(o.matrixWorld);
    const count = g.attributes.position.count;
    const col = new T.BufferAttribute(new Float32Array(count * 3), 3);
    for (let i = 0; i < count; i++) {
      if (g.attributes.color) c.fromBufferAttribute(g.attributes.color, i);
      else {
        c.copy(m.color);
        if (g.attributes.normal && !m.isMeshBasicMaterial) {
          const lit = n.fromBufferAttribute(g.attributes.normal, i).dot(light);
          c.multiplyScalar(.71 + .67 * Math.max(0, lit));
        }
      }
      col.setXYZ(i, c.r, c.g, c.b);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', g.attributes.position);
    geo.setAttribute('color', col);
    byColour.push(geo);
    g.dispose();
  });
  const result = new T.Mesh(mergeGeometries(byColour), new T.MeshBasicMaterial({
    vertexColors: true, side: T.DoubleSide, toneMapped: false,
  }));
  for (const o of meshes) o.removeFromParent();
  for (const g of byColour) g.dispose();
  for (const item of old) item.dispose();
  root.add(result);
}

function homeBook() {
  const group = new T.Group();
  group.name = 'Heim í bókina';
  const page = popUp(group, true, { miniature: true });
  const [fixed, hinge] = group.children;
  bakePart(fixed, page.windows);
  const pivot = hinge.position.clone();
  hinge.position.set(0, 0, 0);
  bakePart(hinge);
  hinge.position.copy(pivot);
  page.windows.toneMapped = false;
  const dusk = new T.Color(0x71443a), dawn = new T.Color(0xfff8a6);
  group.rotation.set(.21, -.055, 0);
  return { group, page, update(state, t, reduced) {
    hinge.rotation.y = -1.32 * state.door;
    page.light.open.value = state.door;
    page.light.clock.value = reduced ? 0 : t - close;
    page.windows.color.lerpColors(dusk, dawn, state.window);
  } };
}

// Follow the serrations and six veins of the reader's birch bookmark
// (engine/book/travel-leaf.js). The blade folds slightly along its spine.
function birch() {
  const edge = [[4,38],[8,23],[11,24],[12,15],[15,14],[16,5],[20,6],[18,-6],[21,-8],[16,-19],[12,-20],[7,-28],
    [-1,-33],[-15,-25],[-22,-12],[-18,-10],[-22,0],[-18,-1],[-17,12],[-14,10],[-6,27]];
  const xyz = [], green = [], amber = [], tips = [], veins = [];
  const ridge = (x, y) => vector(x, y, 4 - .19 * Math.abs(x) - .002 * y*y);
  const centre = ridge(-2, -3);
  const bark = 0xffe6a1;
  function tri(a,b,c,summer,autumn = summer) {
    const leaf = new T.Color(summer), home = new T.Color(autumn);
    for (const p of [a,b,c]) {
      xyz.push(p.x,p.y,p.z);
      green.push(leaf.r,leaf.g,leaf.b);
      amber.push(home.r,home.g,home.b);
    }
  }
  function line(a,b,width) {
    const delta = vector(b.y - a.y, a.x - b.x).normalize().multiplyScalar(width);
    const p = a.clone().add(delta), q = a.clone().sub(delta);
    const r = b.clone().add(delta), s = b.clone().sub(delta);
    tri(p,q,r,bark);
    tri(q,s,r,bark);
  }
  for (let j = 0; j < edge.length; j++) {
    const a = ridge(...edge[j]), b = ridge(...edge[(j+1) % edge.length]);
    tri(centre,a,b,j < 12 ? 0x44875c : 0x94bb4c, j < 12 ? 0xce7516 : 0xffb521);
    line(a,b,1.05);
  }
  const main = [[1,-46],[-2,-31],[-3,-13],[-3,0],[-1,14],[4,38]].map(([x,y])=>vector(x,y,6));
  for (let i = 1; i < main.length; i++) line(main[i-1],main[i],1.13);
  for (let i = 0; i < 6; i++) {
    const j = i >> 1;
    const a = main[2+j];
    const b = vector(a.x + (i % 2 ? 1 : -1) * [13,12,8][j],a.y + 9,5);
    const first = green.length;
    line(a,b,1.43);
    const stemEnd = green.length;
    // A small dark bezel keeps each coloured dot readable against the gold.
    function bead(radius, colour) {
      const point = j => vector(b.x + radius*cos(j*PI/5), b.y + radius*sin(j*PI/5), b.z);
      for (let k=0; k<10; k++) {
        tri(b,point(k),point(k+1),colour);
      }
    }
    bead(3.52,0x775332);
    const dot = green.length;
    bead(2.67,0xffef99);
    const tint = new T.Color().fromArray(GIFTS[i].colour).convertSRGBToLinear().toArray();
    veins.push({ first, stemEnd, dot, end: green.length, tint });
    tips.push(b);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(green,3));
  const mesh = new T.Mesh(geo,new T.MeshBasicMaterial({
    vertexColors:true, side:T.DoubleSide, transparent:true, depthWrite:false, toneMapped:false,
  }));
  mesh.name = 'Laufið sem rataði heim';
  mesh.renderOrder = 3;
  let colour = -1, collected = -1;
  function gild(k,t) {
    let count = 0;
    while (count < GIFTS.length && t >= GIFTS[count].land) count++;
    if (k === colour && count === collected) return;
    colour = k;
    collected = count;
    const col = geo.attributes.color;
    for (let i = 0; i < green.length; i++) col.array[i] = mix(green[i],amber[i],k);
    for (let j = 0; j < count; j++) {
      const { first, stemEnd, dot, end, tint } = veins[j];
      for (let i = first; i < stemEnd; i++) col.array[i] = tint[i % 3];
      for (let i = dot; i < end; i++) col.array[i] = tint[i % 3];
    }
    col.needsUpdate = true;
  }
  return { mesh, tips, gild };
}

// The same butterfly (including its animated wing joints) crosses in front of
// the pages. Share its buffers and textures, but use unlit colours in the book's
// orthographic scene. A replay can start over without touching its GLB.
function paperMoth(source) {
  const group = source.clone(true);
  group.name = 'Fiðrildi á heimleið';
  const wings = ['WingL', 'WingR'].map(name =>
    [group.getObjectByName(name), source.getObjectByName(name)]).filter(([a,b]) => a && b);
  const materials = new Map();
  group.traverse(o => {
    if (!o.isMesh) return;
    const m = o.material;
    if (!materials.has(m)) materials.set(m, new T.MeshBasicMaterial({
      map: m.map, color: m.color, vertexColors: m.vertexColors, side: T.DoubleSide,
      transparent: m.transparent, alphaTest: m.alphaTest, toneMapped: false,
    }));
    o.material = materials.get(m);
  });
  const basis = new T.Matrix4(), rotation = new T.Quaternion();
  const axis = vector(), delta = vector(), right = vector(), up = vector();
  const into = new T.Quaternion().setFromEuler(new T.Euler(.95, -.45, .32));
  function fly(rig, fov, to, through, unit) {
    for (const [wing, live] of wings) wing.quaternion.copy(live.quaternion);
    axis.subVectors(rig.target, rig.position).normalize();
    const distance = delta.subVectors(source.position, rig.position).dot(axis);
    const scale = 2 * distance * Math.tan(fov * PI / 360);
    if (scale <= 0) return;
    right.set(-axis.z, 0, axis.x).normalize();
    up.crossVectors(right, axis);
    rotation.setFromRotationMatrix(basis.makeBasis(right, up, axis.negate())).invert();
    group.quaternion.copy(rotation).multiply(source.quaternion).slerp(into, through);
    const arc = unit * sin(PI * through);
    group.position.set(
      mix(delta.dot(right) / scale, to.x, through) + .11 * arc,
      mix(delta.dot(up) / scale, to.y, through) + .036 * arc, .46);
    group.scale.copy(source.scale).multiplyScalar((1 + .68 * arc) * (1 - ease(through,.84,1)) / scale);
    group.visible = true;
  }
  return { group, fly, dispose() {
    group.removeFromParent();
    for (const m of materials.values()) m.dispose();
  } };
}

export function createHomecoming(world) {
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1,1,.5,-.5,.1,8);
  camera.position.z = 3;
  const v = vector(0,0), lamp = vector(0,0);
  const lights = createLightPoints({ scene }, { capacity: 150, name: 'Sex ljós' });
  lights.object.material.depthTest = false;
  const leaf = birch(), seed = littleSeed(), book = homeBook();
  seed.material.transparent = true;
  seed.material.depthWrite = false;
  scene.add(leaf.mesh,seed,book.group);
  const doorway = vector();
  const veinPoints = leaf.tips.map(() => vector());
  let visitor = null, disposed = false;
  function prepareVisitor(moth) {
    if (disposed || visitor || !moth?.group?.children.length) return;
    visitor = paperMoth(moth.group);
    visitor.group.visible = false;
    scene.add(visitor.group);
  }
  const size = new T.Vector2();
  const glow = (x,y,w,alpha,colour=gold) => lights.add(x,y,.4,w,...colour,alpha,.18);
  let live = false, aspect = 0;
  function frame(t, ratio, rig, fov, moth, drawing = false, reduced = false) {
    const state = homeAt(t, drawing, reduced);
    const { opening, catchLight, chorus, solo, land, window, through } = state;
    const tall = ratio < 1;
    const unit = Math.min(1,ratio);
    const span = Math.min(.098,ratio * .114);
    const x0 = 0, y0 = tall ? .192 : .195;
    if (visitor) visitor.group.visible = false;
    // The flight updater restores visibility before every sample, even after a seek.
    if (moth?.group && through > 0 && (!reduced || through >= .98)) moth.group.visible = false;
    live = state.leaf > .001;
    if (!live) return;
    if (aspect !== ratio) {
      aspect = ratio;
      camera.left = -aspect/2;
      camera.right = aspect/2;
      camera.updateProjectionMatrix();
    }
    lights.begin();
    const clock = reduced ? 0 : t;
    const landing = state.book > 0;
    book.group.visible = landing;
    if (landing) {
      const appear = reduced ? 1 : .01 + .99 * ease(t,FRAMHALD.at-3.3,FRAMHALD.at-2.37);
      const scale = span * appear;
      book.group.scale.setScalar(scale);
      book.group.position.set(x0,y0,0);
      book.update(state, t, reduced);
      doorway.set(DOOR.x, DOOR.y, DOOR.z).applyQuaternion(book.group.quaternion)
        .multiplyScalar(scale).add(book.group.position);
      if (!reduced && through > 0 && through < 1 && moth?.group?.children.length && rig) {
        prepareVisitor(moth);
        visitor.fly(rig, fov, doorway, through, unit);
        const pos = visitor.group.position;
        glow(pos.x, pos.y, .068*unit, .42 * through);
        for (let j=1; j<=17; j++) {
          const u = j/17;
          glow(pos.x+.03*unit*u*cos(through*PI),pos.y-.067*unit*u,.007*unit,
            (1-u)*.86*sin(through*PI),white);
        }
      }
      lamp.set(-1.77,1.04,.36).applyQuaternion(book.group.quaternion).multiplyScalar(scale);
      glow(lamp.x,y0+lamp.y,scale*1.52,window*.88);
      glow(lamp.x,y0+lamp.y,scale*.46,window,white);
      glow(doorway.x,doorway.y,.98*scale, .29 * state.door + .72 * window);
      // A trail of light crosses the spine and reaches the upstairs window.
      for (let j=0; j<38; j++) {
        const f = j/37, k = reduced ? 1 : ease(t,close-.69,close+.08);
        if (f > k) break;
        glow(mix(doorway.x,lamp.x,f),mix(doorway.y,y0+lamp.y,f)+.87*sin(PI*f)*scale,
          (.034 + .042*(.5+.5*cos(j*2.35)))*scale, .96 - .53*(k-f), white);
      }
    }
    let x,y,height,angle;
    if (landing) {
      x = mix(0,-1.13*span,land) - .21*span*sin(land*PI);
      y = y0 + mix(1.12,-.29,land)*span;
      height = span * mix(.2,.87,land);
      angle = -.83 * land;
      if (!reduced) {
        for (let j=1; j<=16; j++) {
          const f = j/16;
          glow(x+span*.43*f, y+span*.59*f, span*.064, (1-f)*.87*sin(land*PI));
        }
      }
    } else if (opening) {
      const u = reduced ? .55 : ease(t,6.7,11.75);
      x = (-.186+.14*u)*unit;
      y = -.077+.11*sin(PI*u);
      height = .117*unit;
      angle = reduced ? -.42 : -.52+.29*sin(2*PI*u);
    } else if (catchLight) {
      // Just outside his shoulder, never over his face or either photo.
      x = -.085 * unit;
      y = tall ? -.065 : -.12;
      height = .091 * unit;
      angle = .45;
    } else if (chorus) {
      x = -.055*unit;
      y = tall ? -.061 : -.012;
      height = .135*unit;
      angle = .45;
    } else {
      const rise = reduced ? 0 : ease(t,DRAW.rise,DRAW.to);
      x = -.065*unit*(1-rise);
      y = .019+rise*.215;
      height = .195*unit*(1-.89*rise);
      angle = -.28 - rise;
    }
    const blade = leaf.mesh;
    blade.position.set(x,y,.32);
    blade.rotation.set(.18, -.21 + .26*sin(clock*2.14), angle);
    blade.scale.setScalar(height / 85);
    blade.material.opacity = state.leaf;
    leaf.gild(state.gold,t);
    blade.updateMatrix();
    glow(x,y,height*1.15,state.leaf*.11);
    for (let i = 0; i < 6; i++) {
      const tip = veinPoints[i].copy(leaf.tips[i]).applyMatrix4(blade.matrix);
      const g = GIFTS[i], k = ease(t,g.land-.23,g.land+.12);
      if (!k) continue;
      const ping = reduced ? 0 : windowAt(t,g.land-.25,g.land,g.land+.16,g.land+.76);
      const radius = Math.max(.007*unit,height*.088) * (1+ping*.64);
      glow(tip.x,tip.y,radius*2,(.12+.55*ping)*k*state.leaf,g.colour);
      glow(tip.x,tip.y,radius,.68*ping*state.leaf,g.colour);
    }
    seed.visible = opening > 0;
    if (seed.visible) {
      const u = reduced ? 1 : ease(t,6.82,9.23);
      v.set(4,38,0).applyMatrix4(blade.matrix);
      seed.position.set(v.x + (1-u)*.13*unit,v.y+.105*(1-u),.38);
      seed.scale.setScalar(.2*unit);
      seed.rotation.set(.28,0,-.8);
      seed.material.opacity = opening * (1 - ease(t,9.31,9.94));
      glow(seed.position.x,seed.position.y,.064*unit,opening*.77);
      glow(v.x,v.y,.14*unit,windowAt(t,8.94,9.28,9.47,10));
    }
    if (!reduced && (solo || opening || chorus)) {
      for (let j=0; j<24; j++) {
        const u=j/24;
        glow(x+unit*.035*sin(7*u+clock)*u,y-u*height*.9,.008*unit,state.leaf*(1-u)*.79,white);
      }
    }
    lights.end();
    return catchLight || chorus ? veinPoints : null;
  }
  function draw() {
    if (!live) return;
    const r = world.renderer;
    const auto = r.autoClear;
    const h = r.getDrawingBufferSize(size).y;
    lights.object.material.uniforms.uPixel.value = h * 2.6;
    try {
      r.autoClear = false;
      r.clearDepth();
      r.render(scene,camera);
    } finally { r.autoClear = auto; }
  }
  function dispose() {
    disposed = true;
    live = false;
    visitor?.dispose();
    lights.dispose();
    const resources = new Set();
    scene.traverse(o => {
      if (o.geometry) resources.add(o.geometry);
      if (o.material) resources.add(o.material);
    });
    resources.forEach(o => o.dispose());
    scene.clear();
  }
  async function warm(moth) {
    await moth?.ready;
    if (disposed) return;
    prepareVisitor(moth);
    await world.renderer.compileAsync(scene, camera);
  }
  return { scene, frame, draw, warm, dispose };
}

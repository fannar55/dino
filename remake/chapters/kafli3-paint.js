// Movable foreground pieces use the same samples as the forest, but own
// their geometry. A wet leaf, an animal or a tree can leave the scene alone.
import * as T from 'three';
import { mergeGeometries } from '../../dist/vendor/BufferGeometryUtils.js';
import { critter, spottedFrog } from './kafli2-swim.js';
import { onBone, POINTS } from './kafli1.js';
import { clip } from './kafli1-visitors.js';

const { sin, cos, PI } = Math;
const { smoothstep } = T.MathUtils;

export function paint(world, name, level = 0) {
  const src = world.forestModels?.get(name)?.[world.q?.name === 'low' ? Math.max(1, level) : level];
  if (!src) return null;
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(src.x.slice(), 3));
  g.setAttribute('normal', new T.BufferAttribute(src.normals.slice(), 3));
  const rgb = new T.BufferAttribute(src.rgb.slice(), 3), c = new T.Color();
  for (let i = 0; i < rgb.count; i++) {
    c.fromBufferAttribute(rgb, i).convertSRGBToLinear();
    rgb.setXYZ(i, c.r, c.g, c.b);
  }
  g.setAttribute('color', rgb);
  g.setIndex(new T.BufferAttribute(src.index.slice(), 1));
  return g;
}

export function painted(g, tint = 0xffffff) {
  return new T.Mesh(g, new T.MeshStandardMaterial({ color: tint, vertexColors: true, roughness: .8 }));
}

// Each lane is still identified by its flower and position even without
// colour vision. The small frog from Mosi's horn keeps its gold cheek spots.
export function familyFrog(world, lane, adult) {
  const source = world.storyModels?.froskur;
  if (!source) return critter('frog', adult ? 3.9 : 2.71);
  const visitor = lane === 1 && !adult;
  const frog = visitor ? spottedFrog(world) : new T.Mesh(
    source.lods[world.q?.name === 'low' ? 1 : 0].geometry.clone(),
    new T.MeshStandardMaterial({ map: source.material.map, roughness: .67,
      emissiveMap: source.material.map, emissive: 0xffffff, emissiveIntensity: .28 }));
  if (!visitor) {
    frog.material.color.setHex([0xffdb94, 0xf3ffb1, 0xaaffed][lane]);
    // Soft stripes on the coral family and spots on the pearl family.
    // Paint in bind space, so their patterns move with the skin.
    const g = frog.geometry, p = g.attributes.position;
    const color = new T.Float32BufferAttribute(new Float32Array(p.count*3), 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const back = smoothstep(y, .045, .1)*(1-smoothstep(x, .012, .044));
      const line = lane === 0 ? sin(156*x+35*Math.abs(z)) : sin(139*z)*cos(133*x);
      const shade = back*smoothstep(line, .05, .6)*.58;
      color.setXYZ(i, 1-shade, 1-.75*shade, 1-.6*shade);
    }
    g.setAttribute('color', color);
    frog.material.vertexColors = true;
  }
  frog.scale.setScalar((adult ? 4.12 : 3.32)*[.96,1,1.05][lane]);
  frog.name = visitor ? 'Froskurinn af horninu' : 'Froskur á lilju';
  return frog;
}

export function poseFrog(frog, breath, jump = 0, crouch = 0) {
  const names = frog.morphTargetDictionary, weights = frog.morphTargetInfluences;
  if (names?.breathe == null) return;
  weights[names.breathe] = breath*(1-jump);
  weights[names.leap] = jump;
  weights[names.crouch] = crouch;
}

export function lilyPad(world, lane, adult, base) {
  const lily = paint(world, 'vatnalilja');
  if (!lily) return null;
  const p = lily.attributes.position, rgb = lily.attributes.color;
  const petal = new T.Color([0xff744b, 0xffc91c, 0xfaf2ff][lane]);
  const green = new T.Color(adult ? 0x4e8d42 : 0x82bd45);
  const tone = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const bloom = y > .087 && Math.hypot(x,z) < .355;
    p.setXYZ(i, x*1.13-.47, y*[1.16,1.38,1.62][lane]-.038, z*1.12-.256);
    tone.fromBufferAttribute(rgb, i).lerp(bloom ? petal : green, bloom ? .87 : .74);
    rgb.setXYZ(i, tone.r, tone.g, tone.b);
  }
  lily.computeVertexNormals();
  base.deleteAttribute('uv');
  const pad = new T.Float32BufferAttribute(new Float32Array(base.attributes.position.count*3), 3);
  tone.setHex(adult ? 0x3a6e38 : 0x559638);
  for (let i = 0; i < pad.count; i++) pad.setXYZ(i, tone.r, tone.g, tone.b);
  base.setAttribute('color', pad);
  const g = mergeGeometries([base.scale(1.05,.51,1.06), lily]);
  base.dispose();
  lily.dispose();
  return painted(g);
}

// Four separate silhouettes from one sculpt. The curled lip unfolds as
// the child lifts the blade. No animation depends on the wall clock.
export function hidingLeaf(c, parent, at, i) {
  const g = paint(c.world, 'felublad', i === 3 ? 0 : 1);
  if (!g) return null;
  const width = [1.47,1.83,1.29,1.58][i], length = [1.47,1.28,1.55,1.43][i];
  const p = g.attributes.position;
  const open = new T.Float32BufferAttribute(new Float32Array(p.count*3), 3);
  for (let j = 0; j < p.count; j++) {
    const x = p.getX(j), z = p.getZ(j);
    const arc = x*x+z*z;
    p.setXYZ(j, x*width, p.getY(j)*.83 + arc*(.25+.14*i) + .025*sin(i+x*8), z*length*(1+.28*x*i));
    open.setXYZ(j, .18*x, -arc*.83, .23*z);
  }
  open.name = 'uncurl';
  g.morphAttributes.position = [open];
  g.morphTargetsRelative = true;
  g.computeVertexNormals();
  const blade = painted(g, [0x99d788,0xd8ffa0,0x83ddaf,0xffef91][i]);
  const root = new T.Group();
  root.name = 'Felublað ' + i;
  root.position.copy(at);
  root.rotation.y = [.33,2.4,1.7,-.82][i];
  root.add(blade);
  parent.add(root);
  const water = new T.InstancedMesh(new T.SphereGeometry(1,10,7),
    new T.MeshStandardMaterial({ color: 0x86d6db, emissive: 0x0d2931, roughness: .1, transparent: true, opacity: .73 }), 3);
  water.renderOrder = 10;
  const dot = new T.Object3D();
  water.frustumCulled = false;
  parent.add(water);
  const move = u => {
    blade.morphTargetInfluences[0] = sin(PI*u);
    for (let k = 0; k < 3; k++) {
      const a = k*2.1+i, t = smoothstep(u, .018*k, .59+.12*k);
      const r = .21+.044*k+.52*t;
      dot.position.set(r*cos(a), .103+.027*k+.29*sin(PI*t)-.19*t*t, r*sin(a));
      dot.position.applyAxisAngle(T.Object3D.DEFAULT_UP, root.rotation.y).add(at);
      dot.scale.setScalar((.038+.006*k)*(1-t**5));
      dot.scale.y *= .71+t;
      dot.updateMatrix();
      water.setMatrixAt(k,dot.matrix);
    }
    water.visible = u < .84;
    water.instanceMatrix.needsUpdate = true;
  };
  move(0);
  return { obj: root, move };
}

/** The frogs on their lilies, the one from Mosi's horn among them, and a leaf to hide under with its drops: the chapter's stand-ins (engine/stand-ins.js). */
export function paintKinds(world) {
  const leaf = new T.Group();
  hidingLeaf({ world }, leaf, new T.Vector3(), 0);
  return [familyFrog(world, 0, false), familyFrog(world, 1, false), leaf];
}

export function makeWood(c, life, root, name, transform) {
  if (!c.world.forestModels?.has(name)) return null;
  const meshes = [];
  for (let i = c.world.q?.name === 'low' ? 1 : 0; i < 3; i++) {
    const piece = painted(transform(paint(c.world, name, i)));
    piece.name = name+'-'+i;
    root.add(piece);
    meshes[i] = piece;
  }
  const center = new T.Vector3();
  const select = () => {
    root.localToWorld(center.set(0, name === 'mosagrein' ? 0 : 5, name === 'mosagrein' ? 6 : 0));
    const d = center.distanceTo(c.world.camera.position);
    const lod = d > 42 ? 2 : d > 23 || !meshes[0] ? 1 : 0;
    meshes.forEach((m, i) => { m.visible = i === lod; });
  };
  select();
  life.run(select);
  return meshes;
}

export function hornLeaf(c) {
  const g = paint(c.world, 'felublad', 1);
  if (!g) return;
  const leaf = painted(g);
  leaf.name = 'Lauf á horninu';
  const actor = c.mosi.raw, horn = onBone(actor, ...POINTS.mosiHorn);
  const origin = new T.Vector3(16, 8.67, 8.17), release = new T.Vector3(), p = new T.Vector3();
  const glance = out => {
    actor.headPosition(out);
    out.x += 3;
    out.y += 1;
    out.z += 2.8*sin((c.s.time-start)*13);
    return out;
  };
  const start = c.s.time;
  let arrived = false, shed = false;
  const effect = clip(c.world, leaf, 4.93, age => {
    const fall = smoothstep(age, .32, 2.03);
    horn(p);
    if (!arrived && age >= 2.03) {
      arrived = true;
      actor.blink();
      actor.lookAt(glance, { weight: .88, maxAngle: 24, maxPitch: 14 });
      c.s.sfx('treeRustle', { level: .4 });
    }
    if (!shed && age >= 3.18) {
      shed = true;
      actor.lookAt(null);
      release.copy(p);
    }
    const t = Math.max(0,age-3.18);
    leaf.position.lerpVectors(origin,p,fall);
    leaf.position.x += .87*sin(9*age)*(1-fall);
    if (shed) leaf.position.copy(release).addScaledVector(p.set(.91,2.1-3.3*t,1.58),t);
    leaf.rotation.set(.38+sin(7*age)*(1-fall)+t*5, 2*fall+t, .52*sin(5*age));
    leaf.scale.setScalar(.52*Math.min(1,age*4, Math.max(0,(4.86-age)*2)));
  });
  const end = effect.end;
  effect.end = () => { if (arrived && !shed) actor.lookAt(null); end(); };
  c.animate(effect, 'hornLeaf');
}

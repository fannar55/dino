import * as T from 'three';

const { sin, cos, PI } = Math;
const vector = (x,y,z=0) => new T.Vector3(x,y,z);
const mix = T.MathUtils.lerp;

// Follow the serrations and six veins of the reader's birch bookmark
// (engine/book/travel-leaf.js). The blade folds slightly along its spine.
export function birch(gifts = []) {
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
    if (!gifts.length) continue;
    bead(3.52,0x775332);
    const dot = green.length;
    bead(2.67,0xffef99);
    const tint = new T.Color().fromArray(gifts[i].colour).convertSRGBToLinear().toArray();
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
  let colour = -1, collected = -1, lit = -1;
  // The cover can have gaps in an older save. In the film the gifts still
  // arrive in order, from the stem to the tip.
  function gild(k,t, mask = 63) {
    let count = 0;
    while (count < gifts.length && t >= gifts[count].land) count++;
    if (k === colour && count === collected && lit === mask) return;
    lit = mask;
    colour = k;
    collected = count;
    const col = geo.attributes.color;
    for (let i = 0; i < green.length; i++) col.array[i] = mix(green[i],amber[i],k);
    for (let j = 0; j < count; j++) {
      if (!(mask & (1 << j))) continue;
      const { first, stemEnd, dot, end, tint } = veins[j];
      for (let i = first; i < stemEnd; i++) col.array[i] = tint[i % 3];
      for (let i = dot; i < end; i++) col.array[i] = tint[i % 3];
    }
    col.needsUpdate = true;
  }
  return { mesh, tips, gild };
}

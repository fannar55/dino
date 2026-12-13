// Billboard lights, prints and folding wings. One instanced draw per paint, even in
// the storm. All positions, including wing phase, are sampled on the song clock.
import * as THREE from 'three';

function soft(g, stops) {
  const gradient = g.createRadialGradient(0,0,0,0,0,128);
  for (const [at, colour] of stops) gradient.addColorStop(at, colour);
  g.fillStyle = gradient;
  g.fillRect(-128,-128,256,256);
}

function star(g) {
  soft(g, [[0,'#fffac9'],[.25,'#ffc450ac'],[.55,'#ffb4384c'],[1,'#ff903000']]);
  g.shadowColor = '#ffb737';
  g.shadowBlur = 12;
  for (let i = 0; i < 2; i++) {
    g.beginPath();
    for (let j = 0; j < 10; j++) {
      const r = (j % 2 ? 28 : 57) * (1 - i * .29);
      g.lineTo(Math.sin(j * Math.PI / 5) * r, -Math.cos(j * Math.PI / 5) * r);
    }
    g.closePath();
    g.fillStyle = i ? '#fffdeb' : '#ffe584';
    g.fill();
  }
}

function butterfly(g) {
  for (let side = 0; side < 2; side++) {
    g.scale(-1,1);
    const gold = g.createRadialGradient(20,-8,2,20,-8,102);
    for (const [at,c] of [[0,'#ffe68a'],[.46,'#ffc445'],[.8,'#ff9b2b'],[1,'#d94f11']]) gold.addColorStop(at,c);
    g.strokeStyle = '#b34511';
    g.shadowColor = '#ffb412';
    g.shadowBlur = 9;
    g.lineWidth = 4;
    g.fillStyle = gold;
    g.beginPath();
    g.moveTo(0,0);
    g.bezierCurveTo(42,-102,110,-113,109,-59);
    g.bezierCurveTo(109,-32,90,-6,62,5);
    g.bezierCurveTo(103,21,64,72,44,72);
    g.bezierCurveTo(24,72,7,35,0,5);
    g.closePath();
    g.fill();
    g.stroke();
    g.shadowBlur = 0;
    g.lineWidth = 2;
    g.strokeStyle = '#a22c116e';
    for (const [x,y] of [[74,-78],[104,-56],[91,-24],[67,3],[68,47],[42,68]]) {
      g.beginPath(); g.moveTo(0,0); g.quadraticCurveTo(48,y*.21,x,y); g.stroke();
    }
    g.fillStyle = '#fff6a6';
    for (const [x,y,r] of [[70,-69,5],[88,-72,6],[97,-55,4],[91,-40,4],[82,-27,4],[70,-16,3],[68,22,4],[62,38,5],[49,51,4]]) {
      g.beginPath(); g.arc(x,y,r,0,2*Math.PI); g.fill();
    }
    g.strokeStyle = '#ffcb5c';
    g.beginPath(); g.moveTo(0,-18); g.quadraticCurveTo(0,-40,20,-56); g.stroke();
    g.fillRect(18,-58,5,5);
  }
  g.fillStyle = '#933619';
  g.beginPath(); g.ellipse(0,4,6,36,0,0,2*Math.PI); g.fill();
  g.fillStyle = '#ffdf74';
  g.beginPath(); g.ellipse(-2,-3,2,26,0,0,2*Math.PI); g.fill();
}

function boot(g) {
  // A small boot matching Egill's round toe and separate heel.
  g.shadowColor = '#ffd25b'; g.shadowBlur = 12;
  g.fillStyle = '#fff4af';
  g.beginPath();
  g.moveTo(-44,14); g.bezierCurveTo(-52,-28,-66,-104,-5,-109);
  g.bezierCurveTo(48,-113,64,-55,42,12); g.quadraticCurveTo(5,2,-44,14); g.fill();
  g.beginPath();
  g.moveTo(-38,32); g.quadraticCurveTo(0,19,37,29);
  g.bezierCurveTo(66,124,-54,142,-38,32); g.fill();
  g.shadowBlur = 0;
  g.globalCompositeOperation = 'destination-out';
  g.lineWidth = 6; g.strokeStyle = '#000a';
  for (const y of [-70,-44,-18,55,78]) {
    g.beginPath(); g.moveTo(-40,y); g.lineTo(0,y+7); g.lineTo(42,y-1); g.stroke();
  }
}

// World-space centre, width, height, bank, RGBA and phase of the flapping wings.
// Drawings and tints are already in display space, like the page's text.
function layer(scene, texture, capacity, order, additive, twoSided) {
  const geometry = new THREE.InstancedBufferGeometry();
  const quad = new THREE.PlaneGeometry(1,1,2,1);
  geometry.setIndex(quad.index);
  geometry.setAttribute('position',quad.attributes.position);
  geometry.setAttribute('uv',quad.attributes.uv);
  const buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(capacity * 11),11);
  buffer.setUsage(THREE.DynamicDrawUsage);
  for (const [name,n,start] of [['centre',3,0],['dim',3,3],['tint',4,6],['wing',1,10]]) {
    geometry.setAttribute(name,new THREE.InterleavedBufferAttribute(buffer,n,start));
  }
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    side: twoSided ? THREE.DoubleSide : THREE.FrontSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { ink: { value: texture } },
    vertexShader: `
      attribute vec3 centre, dim;
      attribute vec4 tint;
      attribute float wing;
      varying vec4 colour;
      varying vec2 coord;
      void main() {
        vec3 p = position;
        p.z += abs(p.x) * sin(wing) * dim.x;
        p.x *= cos(wing);
        float c = cos(dim.z), s = sin(dim.z);
        p.xy = mat2(c,s,-s,c) * (p.xy * dim.xy);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(centre + p,1.);
        coord = uv;
        colour = tint;
      }`,
    fragmentShader: `
      uniform sampler2D ink;
      varying vec4 colour;
      varying vec2 coord;
      void main() {
        gl_FragColor = texture2D(ink, coord) * colour;
      }`,
  });
  // The opening cuts to the other side of the path. These flat quads
  // need to be visible from there too, in a single transparent pass.
  if (twoSided) material.forceSinglePass = true;
  const mesh = new THREE.Mesh(geometry,material);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  scene.add(mesh);
  let count = 0;
  return {
    add(x,y,z,w,h,angle,alpha,hex=0xffffff,phase=0) {
      if (!(alpha > .001 && w > 0 && h > 0) || count === capacity) return;
      const a = buffer.array;
      let i = count++ * 11;
      a[i++] = x; a[i++] = y; a[i++] = z;
      a[i++] = w; a[i++] = h; a[i++] = angle;
      a[i++] = ((hex>>16)&255)/255; a[i++] = ((hex>>8)&255)/255; a[i++] = (hex&255)/255;
      a[i++] = Math.min(1,alpha); a[i] = phase;
    },
    finish() {
      mesh.visible = count > 0;
      geometry.instanceCount = count;
      if (count) buffer.needsUpdate = true;
      count = 0;
    },
    dispose() {
      scene.remove(mesh);
      texture.dispose();
      material.dispose();
      geometry.dispose();
    },
  };
}

export function createLights(scene,doc,reduced,{ twoSided=false }={}) {
  function ink(draw,count,order,additive=true) {
    const canvas = doc.createElement('canvas');
    canvas.width = canvas.height = 256;
    const g = canvas.getContext('2d');
    g.translate(128,128);
    draw(g);
    return layer(scene,new THREE.CanvasTexture(canvas),count,order,additive,twoSided);
  }
  const halo = ink(g => soft(g,[[0,'#fff'],[.08,'#fff9'],[.25,'#fff4'],[.55,'#ffffff0d'],[1,'#fff0']]),240,5);
  const shade = ink(g => soft(g,[[0,'#150c24'],[.35,'#130924da'],[.7,'#190a2f5c'],[1,'#18052900']]),32,-3,false);
  const dust = ink(g => soft(g,[[0,'#fff'],[.22,'#fff'],[.42,'#fff8'],[.73,'#fff2'],[1,'#fff0']]),1800,6);
  const rings = ink(g => soft(g,[[0,'#fff0'],[.8,'#fff0'],[.91,'#fff2'],[.925,'#fffe'],[.94,'#fff2'],[1,'#fff0']]),16,7);
  const stars = ink(star,16,9);
  const swarm = ink(butterfly,384,8,false);
  const prints = ink(boot,4,8,false);
  const layers = [halo,shade,dust,rings,stars,swarm,prints];
  let clock = 0;
  function glow(x,y,z,size,strength=1,color=0xffcc66) {
    halo.add(x,y,z,size,size,0,strength,color);
  }
  function speck(x,y,z,size,strength=1,color=0xffda82) {
    dust.add(x,y,z,size,size,0,strength,color);
  }
  function moth(x,y,z,size,angle=0,alpha=1,phase=0) {
    const f = clock * (reduced ? 4 : 15) + phase;
    swarm.add(x,y,z,size,size,angle,alpha,0xffffff,.38 + .82 * Math.sin(f));
    if (size > .16) glow(x,y,z-.1,size*2.35,.67*alpha);
  }
  return {
    begin(t) { clock = t; },
    finish() { for (const l of layers) l.finish(); },
    dispose() { for (const l of layers) l.dispose(); },
    glow, speck, butterfly: moth,
    shadow(x,y,z,width,depth,alpha=.4) { shade.add(x,y,z-.04,width,depth,0,alpha); },
    ring(x,y,z,width,height,opacity,colour=0xffd675) { rings.add(x,y,z,width,height,0,opacity,colour); },
    star(x,y,z,size,alpha=1) {
      glow(x,y,z-.01,size*3,alpha*.8);
      stars.add(x,y,z,size*2.25,size*2.25,0,alpha);
    },
    boot(x,y,z,size,angle,alpha) { prints.add(x,y,z,size,size*.84,angle,alpha); },
  };
}

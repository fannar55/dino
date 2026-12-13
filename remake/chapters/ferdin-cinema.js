// Ferðin til baka. One clock, one WebGL surface and an independent camera. The cast
// performs on copies of the live festival rigs. Nothing here advances the story's actors.
import * as THREE from 'three';
import { SONG } from './ferdin-song.js';
import { TONES, RIDE_SECONDS, sectionAt } from './ferdin-score.js';
import { createCast } from './ferdin-cast.js';
import { createCaptions } from './ferdin-captions.js';
import { createJourney } from './ferdin-journey.js';
import { createReturn, BRIDGE, TITLE } from './ferdin-return.js';
import { createLights } from './ferdin-lights.js';
import { MAP_PICTURES } from '../engine/book/map-page.js';

const FILES = {
  day: new URL('../assets/ferdin/cinema/dagur.webp', import.meta.url),
  night: new URL('../assets/ferdin/cinema/nott.webp', import.meta.url),
  home: new URL('../assets/ferdin/cinema/heim.webp', import.meta.url),
  map: new URL('../assets/book/map-source.webp', import.meta.url),
  ...Object.fromEntries(Object.entries(MAP_PICTURES).map(([name,url]) => [name,new URL(url)])),
};
const PLATES = {
  summit: ['night',0,0], sky: ['night',1,0], glow: ['night',0,1], path: ['night',1,1],
  forest: ['day',0,0], falls: ['day',1,0], river: ['day',0,1], flight: ['day',1,1],
  cliff: ['home',0,0], valley: ['home',1,0], bridge: ['home',0,1], ground: ['home',1,1],
  map: ['map',0,0],
};

// On a capture the scheduler makes its first step only *after* assets are ready. This
// keeps the same one-frame lead as the tile and doesn't time the show by network speed.
const filesByWorld = new WeakMap();
function scenery(world) {
  const mode = world.params?.get('ferdin');
  if (!world.renderer?.isWebGLRenderer || mode === 'classic' || mode === 'model') return;
  if (filesByWorld.has(world)) return filesByWorld.get(world);
  const art = {pending:true,images:{}};
  filesByWorld.set(world,art);
  const loading = world.loading ??= new Set();
  const loader = new THREE.ImageLoader();
  const images = Promise.all(Object.entries(FILES).map(async ([name, file]) => {
    art.images[name] = await loader.loadAsync(file.href);
  }));
  let timer;
  const deadline = new Promise((_,reject) => {
    timer = setTimeout(() => reject(new Error('Landslagið var of lengi að berast')), 12000);
  });
  art.ready = Promise.race([images,deadline]).catch(error => {
    art.failed = true;
    console.warn('Ferðin til baka — landslag', error);
  }).finally(() => {
    clearTimeout(timer);
    art.pending = false;
    loading.delete(art.ready);
  });
  loading.add(art.ready);
  return art;
}

export function beforeCinemaSeek(world) { return scenery(world)?.ready; }
export function prepareCinema(c) {
  c.cinemaArt ??= scenery(c.world);
}

// Scale to cover, keeping the point x,y fixed across crops. A two-pixel inset avoids
// sampling a neighbouring shot. The lower-left corner is the origin of Three's UVs.
export function plateFrame(id, aspect, zoom=1, x=.5, y=.5) {
  const [file,col,row] = PLATES[id];
  const single = file === 'map';
  const unit = single ? 1 : .5;
  const inset = single ? 0 : .0025;
  const side = unit - inset * 2;
  const shape = single ? 1681/936 : 1672/941;
  const u = Math.min(1,aspect/shape) / Math.max(1,zoom);
  const v = Math.min(1,shape/aspect) / Math.max(1,zoom);
  return [col*unit + inset + (1-u)*x*side, 1-(row+1)*unit + inset + (1-v)*(1-y)*side, u*side, v*side];
}

const COLOURS = {
  // sky, bounce, hemisphere strength, key and its strength, rim and its strength, key side
  night: [0xc1ccff,0xd18cab,1.8,0xffdbac,2.4,0xffbd70,4.7,1],
  glow:  [0xaaaaff,0xe68adb,1.5,0xffc7cf,2.4,0x71ecff,4.2,-1],
  dawn:  [0xe3edff,0xffca91,1.9,0xffedce,2.45,0xffcf6c,4.3,1],
  river: [0xe6fcff,0x98d6ca,1.9,0xffe6c1,2.3,0xffdd94,4.2,1],
  gold:  [0xffe6d3,0xf2a086,1.9,0xffebbe,2.6,0xffb956,5.1,-1],
};

function createStage(doc,scene,images,reduced,flashLayer) {
  const hemi = new THREE.HemisphereLight();
  const key = new THREE.DirectionalLight();
  const rim = new THREE.DirectionalLight();
  scene.add(hemi,key,rim);
  const paints = {};
  for (const [file,img] of Object.entries(images)) {
    const texture = paints[file] = new THREE.Texture(img);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
  }
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({
    map: paints.night, toneMapped:false, depthWrite:false,
  }));
  screen.position.z = -54;
  screen.renderOrder = -100;
  screen.frustumCulled = false;
  scene.add(screen);
  const fx = createLights(scene,doc,reduced);
  let mood = '', curtain = 0, tint = 0;
  const stage = {
    ...fx, height:10, reduced,
    texture(id) { return paints[PLATES[id]?.[0] ?? id]; },
    bg(id,{zoom=1,x=.5,y=.5}={}) {
      stage.plate = id;
      const image = stage.texture(id);
      const [u,v,w,h] = plateFrame(id,stage.aspect,zoom,x,y);
      image.offset.set(u,v);
      image.repeat.set(w,h);
      screen.material.map = image;
    },
    light(name) {
      if (mood === name) return;
      mood = name;
      const [sky,bounce,a,day,b,edge,d,side] = COLOURS[name];
      hemi.color.setHex(sky); hemi.groundColor.setHex(bounce); hemi.intensity = a;
      key.color.setHex(day); key.intensity = b; key.position.set(4*side,5,6);
      rim.color.setHex(edge); rim.intensity = d; rim.position.set(-4*side,4,-6);
    },
    flash(amount,colour=0xffedc4) {
      if (amount > curtain) { curtain = amount; tint = colour; }
    },
    begin(t,aspect) {
      fx.begin(t);
      curtain = 0;
      stage.aspect = aspect;
      stage.width = 10*aspect;
      screen.scale.set(40.01*aspect,40.01,1);
    },
    finish(t) {
      const night = PLATES[stage.plate][0] === 'night';
      // When the footsteps stop even the suspended pollen stops, except for the butterfly.
      const clock = reduced ? 0 : t - Math.max(0, Math.min(.98, t-46.1));
      const count = reduced ? 14 : night ? 95 : 53;
      for (let i=0; i<count; i++) {
        const a = i * 7.732;
        const x = ((i*.618034 + clock*.012) % 1 - .5) * stage.width + .27*Math.sin(a+clock);
        const y = ((i*.27531 + clock*.024) % 1 - .5) * 11;
        const strength = .38 + .29*Math.sin(clock*1.7+a);
        fx.speck(x,y,(i%7)-4,.03+.09*(i%9)/9,strength,i%3 ? 0xffde90 : 0xffffff);
      }
      fx.finish();
      if (curtain) flashLayer.style.backgroundColor = '#' + tint.toString(16).padStart(6,'0');
      flashLayer.style.opacity = String(Math.min(1,curtain)*(reduced ? .24 : 1));
    },
    dispose() {
      fx.dispose();
      screen.geometry.dispose();
      screen.material.dispose();
      for (const texture of Object.values(paints)) texture.dispose();
    },
  };
  return stage;
}

function interactive(doc,world,stage,onTouchChime,time) {
  const wishes = [];
  function touch(e) {
    if (world.clock?.paused || e.button > 0 || time() >= TITLE || e.target?.closest?.('button,a,input,[role=dialog]')) return;
    const canvas = world.renderer.domElement;
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX-rect.left)/rect.width, y = (e.clientY-rect.top)/rect.height;
    if (!(x>=0 && x<=1 && y>=0 && y<=1)) return;
    if (wishes.length >= 8) wishes.shift();
    wishes.push({x,y,at:time()});
    onTouchChime?.(x);
  }
  doc.addEventListener('pointerdown',touch);
  return {
    draw(t) {
      for (let i=wishes.length-1;i>=0;i--) {
        const item = wishes[i], u = (t-item.at)/2.1;
        if (u>1 || u<0) { wishes.splice(i,1); continue; }
        // z=9 is halfway from the origin to the lens.
        const x = (item.x-.5)*stage.width*.5, y = (.5-item.y)*5;
        const a = 1-u*u;
        stage.glow(x,y,9,1.3,a*.83);
        if (!stage.reduced) {
          stage.ring(x,y,9,1.7*u,1.7*u,a*a);
          for (let n=0;n<3;n++) {
            const dx = (n-1)*u + .13*Math.sin(u*11+n), dy = (1+n*.45)*u;
            stage.butterfly(x+dx,y+dy,9,.35,Math.cos(n+u*5)*.43,a,n*2);
          }
        }
      }
    },
    dispose() { doc.removeEventListener('pointerdown',touch); },
  };
}

function makeSet(c,doc,reduced) {
  const {world} = c;
  const flash = doc.createElement('div');
  flash.className = 'ferdin-flash';
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(2*Math.atan(5/18)*180/Math.PI,1,.1,95);
  camera.position.z = 18;
  const stage = createStage(doc,scene,c.cinemaArt.images,reduced,flash);
  const cast = createCast(world,scene);
  const context = {world,scene,cast,reduced,map:stage.texture('map')};
  const journey = createJourney(context);
  const home = createReturn({...context,sticker:stage.texture});
  return {
    scene,camera,stage,cast,journey,home,flash,
    dispose() {
      journey.dispose();
      home.dispose();
      cast.dispose();
      stage.dispose();
      scene.clear();
    },
  };
}

// Compile the actual copy of the scene before the recording starts. At the festival
// it can wait offstage without installing a single DOM element, input handler or clock.
export function warmCinema(c,whole) {
  const {world,cinemaArt:art} = c;
  const warm = {at:c.s?.time ?? 0,done:false};
  warm.settled = art.ready.then(async () => {
    if (art.failed || c.ended || c.ride) return;
    const set = makeSet(c,world.page ?? globalThis.document,Boolean(world.reduced ?? c.reduced));
    c.cinemaSet = set;
    set.stage.light('night');
    await world.renderer.compileAsync(set.scene,set.camera);
  }).catch(error => {
    console.warn('Ferðin til baka — undirbúningur',error);
    if (!c.cinemaSet && !c.ride) art.failed = true;
  }).finally(() => {
    warm.done = true;
    if (whole) world.loading.delete(warm.settled);
  });
  if (whole) world.loading.add(warm.settled);
  return warm;
}

export function createCinema(c,{doc,aspect,reduced,log,onTouchChime,book,bookAt}) {
  const {world} = c;
  const root = doc.createElement('div');
  root.className = 'ferdin-cinema';
  const set = c.cinemaSet ?? makeSet(c,doc,reduced);
  c.cinemaSet = null;
  const {scene,camera,stage,cast,journey,home,flash} = set;
  root.append(flash);
  const captions = createCaptions(doc,root,{reduced});
  const title = doc.createElement('div');
  title.className = 'ferdin-title';
  title.textContent = 'Framhald…';
  root.append(title);
  const fade = doc.getElementById('fade');
  if (fade?.parentNode) fade.parentNode.insertBefore(root,fade);
  else doc.body.append(root);
  doc.body.classList.add(book.page);
  let second = 0, tone = false, card = false, line = null, stop = null, gone = false;
  const touch = interactive(doc,world,stage,onTouchChime,() => second);
  const shape = () => aspect ?? world.camera.aspect;
  function frame(t) {
    if (gone) return;
    second = t;
    const ratio = shape();
    if (camera.aspect !== ratio) {
      camera.aspect = ratio;
      camera.updateProjectionMatrix();
    }
    const label = sectionAt(t)?.id ?? 'outro';
    if (label !== stop) log('stop',{id:label});
    stop = label;
    const current = SONG.lyrics.find(l => t>=l.at[0] && t<l.end);
    if (current && line !== current) log('lyric',{id:current.id});
    line = current;
    if (!tone && t>=TONES.at) { tone = true; log('tone',{sample:'seventhTwo'}); }
    if (!card && t>=TITLE) { card = true; log('card',{text:title.textContent,until:RIDE_SECONDS}); }
    doc.body.style.setProperty(book.level,String(bookAt(t)));
    cast.begin();
    stage.begin(t,ratio);
    journey.group.visible = t < BRIDGE;
    home.group.visible = !journey.group.visible;
    (journey.group.visible ? journey : home).frame(t,stage);
    touch.draw(t);
    stage.finish(t);
    captions.update(t,ratio);
    const f = THREE.MathUtils.smoothstep(t,TITLE,TITLE+.64);
    title.style.opacity = String(f);
    if (!reduced) title.style.transform = 'scale(' + (.92+.08*f) + ')';
  }
  const cinema = {
    element:root, get second() { return second; }, frame,
    state: () => ({cinema:true,second,stop,plate:stage.plate,photos:[],text:line ? [line] : [],
      book:bookAt(second), word:Number(title.style.opacity), camera:{aspect:camera.aspect,fov:camera.fov}}),
    draw(renderer) {
      if (shape() !== camera.aspect) frame(second);
      const old = renderer.toneMappingExposure;
      try {
        renderer.toneMappingExposure = 1;
        renderer.render(scene,camera);
      } finally { renderer.toneMappingExposure = old; }
    },
    dispose() {
      if (gone) return;
      gone = true;
      if (world.ferdinCinema === cinema) delete world.ferdinCinema;
      touch.dispose();
      captions.dispose();
      set.dispose();
      root.remove();
      doc.body.classList.remove(book.page);
      doc.body.style.removeProperty(book.level);
    },
  };
  world.ferdinCinema = cinema;
  return cinema;
}

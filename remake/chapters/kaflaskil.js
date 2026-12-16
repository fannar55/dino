// The book opens directly onto the live first shot, using the prologue's
// brass type and the same faceted star as the one on the door.
import * as T from 'three';
import { seededRandom } from '../engine/random.js';
import { createLights } from './ferdin-lights.js';
import { goldStar } from './gold-star.js';
import { titleLine } from './formali-type.js';
import { CUE } from './formali-score.js';
import { chapterFrame, chapterMark, CUES } from './kaflaskil-score.js';
import { openingSound, openingClock } from './opening-audio.js';

const { sin, cos, PI, min, max } = Math;

// Glazed indigo at the top of the page, clear glass over the landscape.
// The little gold rules are measured from the actual width of the numeral.
function enamel(color) {
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: {
      hue: { value: new T.Color(color).convertLinearToSRGB() },
      aspect: { value: 1 }, time: { value: 0 }, shade: { value: 1 },
      black: { value: 0 }, rule: { value: new T.Vector4() },
    },
    vertexShader: `
      varying vec2 v;
      void main() {
        v=position.xy;
        gl_Position=vec4(v,0.,1.);
      }`,
    fragmentShader: `
      varying vec2 v;
      uniform vec3 hue;
      uniform vec4 rule;
      uniform float aspect, time, shade, black;
      void main() {
        vec2 p=vec2(v.x*aspect,v.y);
        float sky=smoothstep(-.24,.44,v.y);
        float rim=smoothstep(.55,1.52,length(v*vec2(.98,1.08)));
        float base=smoothstep(.28,1.12,-v.y);
        float a=(.055+.90*sky+.64*base)*(1.-.24*rim)+.255*rim;
        float wave=v.y-.16-.24*v.x*v.x+.046*sin(v.x*6.+time*.52);
        float silk=sin(9.*v.x+time*.34+2.3*v.y);
        vec3 ink=mix(vec3(.021,.036,.115),vec3(.066,.138,.255),sky);
        ink+=hue*(.28+.12*silk)*exp(-abs(wave)*5.);
        ink+=hue*.12*exp(-abs(wave+.08*silk)*14.);
        ink+=hue*.19*exp(-length(vec2(v.x,v.y-.78))*3.);
        ink*=1.-.63*rim;
        float x=abs(p.x)-rule.x;
        float y=p.y-rule.y;
        float edge=max(.001,fwidth(y));
        float taper=clamp(1.-x/max(.001,rule.z),0.,1.);
        float line=step(0.,x)*taper*(1.-smoothstep(.001,.001+edge,abs(y)));
        float diamond=abs(x-.01)+abs(y);
        float gold=max(line,1.-smoothstep(.009,.009+edge,diamond));
        ink+=vec3(1.,.77,.35)*rule.w*(gold+.25*exp(-diamond*38.));
        gl_FragColor=vec4(ink*(1.-black),mix(min(.98,a)*shade,1.,black));
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

export function createChapterPage(world, doc) {
  const { renderer, chapter } = world;
  const { color, label } = chapterMark(chapter.id);
  const reduced = world.params?.get('motion') === '0' ||
    Boolean(doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const lite = world.q?.name !== 'high';
  const page = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 20);
  camera.position.z = 5;
  const sky = enamel(color);
  const lights = createLights(page, doc, reduced);
  const star = goldStar();
  star.material.transparent = true;
  star.renderOrder = 10;
  const numeral = titleLine(label, reduced, lite, 1, .14);
  const name = titleLine(chapter.title, reduced, lite, .08);
  page.add(sky, star, numeral, name);
  let split;
  const random = seededRandom('Bók I · ' + chapter.id);
  const motes = Array.from({ length: lite ? 125 : 245 }, () => ({
    x: random()*2-1, y: random(), phase: random()*2*PI, speed: .18+random()*.82,
  }));

  function draw(age, play, automatic) {
    const { black, appear, leave, clear, flare, done } = chapterFrame(age, play, automatic);
    const alpha = appear*(1-leave);
    const t = reduced ? 0 : age;
    const motion = reduced ? 0 : leave;
    const { width, height } = renderer.domElement;
    const aspect = width / max(1, height);
    camera.right = aspect;
    camera.left = -aspect;
    camera.updateProjectionMatrix();
    const narrow = aspect < .88;
    const wrap = narrow && (chapter.title.startsWith('Boð til ') || chapter.id === 'kafli3');
    if (wrap && !split) {
      const lines = chapter.id === 'kafli3' ? ['Þórseðla og', 'minnsta ljósið'] : ['Boð til', chapter.title.slice('Boð til '.length)];
      split = lines.map(s => titleLine(s, reduced, lite, .18));
      page.add(...split);
    }
    name.visible = !wrap;
    if (split) for (const mesh of split) mesh.visible = wrap;
    const unit = min(1, aspect/.71);
    const top = .79 + .02*(1-unit);
    const y = top - .166*unit + motion*.09;
    const scale = min(.087*unit, aspect*.86/numeral.geometry.userData.width);
    const time = play > 0 ? play-CUES.chime : age%6-1.72;
    function letter(mesh, h, lineY, delay) {
      mesh.scale.setScalar(h*(1+motion*.062));
      mesh.position.set(0, lineY, 1);
      const u = mesh.material.uniforms;
      u.seconds.value = max(0, age-delay);
      u.clock.value = CUE.glint + time;
      u.opacity.value = alpha;
    }
    letter(numeral, scale, y, 0);
    if (wrap) {
      const h = min(.174*unit, aspect*1.79/split[1].geometry.userData.width);
      letter(split[0], h*.86, y-.167*unit, .04);
      letter(split[1], h, y-.37*unit, .18);
    } else {
      const h = min(.19*unit, aspect*1.71/name.geometry.userData.width);
      letter(name, h, y-.122*unit-.64*h, .06);
    }
    const u = sky.material.uniforms;
    u.aspect.value = aspect;
    u.black.value = black;
    u.shade.value = 1-clear;
    u.time.value = t;
    u.rule.value.set(scale*numeral.geometry.userData.width*.5+.047*unit, y+.005*unit,
      min(.46, aspect*.37)*appear, alpha);

    // The star follows an arc into the first frame, leaving a trail.
    lights.begin(t);
    const shine = reduced ? 0 : flare;
    const flight = x => [sin(x*PI)*.22*unit, top-.91*x+.009*sin(t*1.7)];
    const [sx,sy] = flight(motion);
    const starAlpha = appear*(1-clear);
    star.rotation.set(0, .23*sin(t*1.24), -.105*sin(t*.94)-motion*2*PI);
    star.position.set(sx, sy, 1.4);
    star.scale.setScalar(unit*(.089+.022*shine+.025*motion));
    star.material.opacity = starAlpha;
    lights.glow(sx, sy, .4, .58*unit, starAlpha*(.8+shine));
    lights.glow(sx, sy, .3, 1.1*unit, starAlpha*.29, color);
    if (shine) lights.ring(sx,sy,.5,unit*(.18+.28*shine),unit*(.18+.28*shine),.29*shine);
    for (const [i,m] of motes.entries()) {
      const pulse = .5+.5*sin(m.phase+t*(.72+m.speed));
      const x = m.x*aspect+.019*sin(m.phase+t*.67);
      const py = 1.08-1.18*((m.y+t*.021*m.speed)%1);
      const a = (.13+.7*pulse)*alpha*min(1,max(0,py+.12));
      const size = (.005+.012*m.speed)*unit;
      lights.speck(x,py,.23,size,a,i%4 ? 0xffe6a3 : 0xb5eaff);
      if (i%24 === 0) lights.star(x,py,.28,size*2.9,a*pulse);
      if (!reduced && play > .2 && i < 112) {
        const f = min(1,(play-.2)/1.44);
        const angle = m.phase+f*.79;
        const radius = (.055+.42*m.speed)*f;
        const [tx,ty] = flight(max(0,motion-.43*m.y));
        const trail = starAlpha*min(1,f*4)*(.25+.68*pulse);
        lights.speck(tx+cos(angle)*radius*unit,ty+sin(angle)*radius*.7*unit-.07*f,
          .6,size*1.32,trail);
      }
    }
    lights.finish();
    renderer.render(world.scene, world.camera);
    const auto = renderer.autoClear;
    try {
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(page, camera);
    } finally { renderer.autoClear = auto; }
    return done;
  }

  return {
    draw,
    dispose() {
      lights.dispose();
      page.traverse(obj => { obj.geometry?.dispose(); obj.material?.dispose(); });
    },
  };
}

export function prepareChapter(world, context, output, doc = document) {
  const { id, title } = world.chapter;
  const description = chapterMark(id).label + ' · ' + title;
  // Decode during warm-up. A slow connection must never stall Byrja or the
  // prologue behind a request for three seconds of music.
  let buffer = null;
  openingSound(context, new URL('../assets/audio/formali/' + id + '.mp3', import.meta.url))
    .then(clip => { buffer = clip; });
  return {
    mount() {
      const page = createChapterPage(world, doc);
      const status = doc.createElement('span');
      status.className = 'formali-titill';
      status.setAttribute('role', 'status');
      let idle = 0, player, held, disposed = false;
      function sync() {
        if (held || doc.hidden) player.pause();
        else player.resume();
      }
      function dispose() {
        if (disposed) return;
        disposed = true;
        doc.removeEventListener('visibilitychange', sync);
        player?.pause();
        status.remove();
        doc.body.classList.remove('byrjun', 'byrjun-fer');
        page.dispose();
      }
      return {
        show(button) {
          doc.body.classList.add('byrjun');
          button.setAttribute('aria-label', button.textContent + ' · ' + description);
        },
        tick(dt, paused) {
          if (!paused && !doc.hidden) idle += min(dt,.15);
        },
        draw() { page.draw(idle, 0, false); },
        play({ automatic, paused, finish }) {
          doc.body.classList.add('byrjun', 'byrjun-fer');
          doc.body.append(status);
          status.textContent = description;
          held = paused;
          player = openingClock(context, output, buffer);
          doc.addEventListener('visibilitychange', sync);
          function draw() {
            const time = player.time;
            return page.draw((automatic ? 0 : idle) + time, time, automatic);
          }
          draw(); // Compile the initial frame before starting the score.
          sync();
          return {
            draw,
            tick(paused) {
              try {
                if (held !== paused) { held = paused; sync(); }
                if (paused || doc.hidden) return;
                if (draw()) finish();
              } catch (error) {
                console.error('[kaflaskil]', error);
                finish();
              }
            },
          };
        },
        dispose,
      };
    },
  };
}

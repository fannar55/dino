// The trial of chapter 1's new look on the tablet itself (prufa.html; only on the trial branch). Two uses, by the address:
//
//   ?prufa=1    a small bar over the game: how many frames a second and how sharp, and the switches: the old look or the new one (the same
//               moment again), the soft background on or off
//   ?maela=N    measures the Nth of VARIANTS at two moments of the chapter, keeps the answer and goes on to the next one, and last of all
//               back to prufa.html, which shows them in a table. The tablet does it all by itself.
//
// A measured frame is the game's own: a step of its clock (the script, the characters, the camera, the culling) and its draw, at the
// canvas's full size (no dynamic resolution). They are drawn as fast as the tablet can, not at the display's pace, and each frame's
// picture is read into a small texture, so that the graphics card cannot leave one out.
export const OLD = 'look=morning&lush=0&soft=0&spar=0';
export const VARIANTS = [
  ['Gamla útlitið', OLD],
  ['Nýja útlitið', ''],
  ['Nýja, án mjúks bakgrunns', 'soft=0'],
  ['Nýja, án sparnaðar', 'spar=0'],
  ['Nýja, færri laufblöð', 'lauf=180'],
  ['Nýja, án: skógur í fáum köllum', 'spar=-skogur'],
  ['Nýja, án: slökkt ljós ókeypis', 'spar=-ljos'],
  ['Nýja, án: léttara skuggakort', 'spar=-litur'],
  ['Nýja, án: skuggar annan hvern ramma', 'spar=-skuggar'],
  ['Gamla útlitið aftur', OLD],
];
export const MOMENTS = [['vitt', 36], ['naer', 80]];
export const KEPT = 'mosi-prufa-maeling';
export const measureUrl = i => `./index.html?chapter=kafli1&t=${MOMENTS[0][1]}&maela=${i}${VARIANTS[i][1] ? `&${VARIANTS[i][1]}` : ''}`;

const STEP = 1 / 120; // s of the scene a measured frame: short, so the shot does not end meanwhile
const ROUNDS = 7, FRAMES = 16;
const middle = list => [...list].sort((a, b) => a - b)[list.length >> 1];
const frame = () => new Promise(done => requestAnimationFrame(done));

/** The Nth variant at every moment: { name, vitt: { ms, js, calls, triangles }, naer: {…}, broken: [what a shader said that failed] }. */
export async function measure(game, index, say = () => {}) {
  const { renderer, step, draw, q } = game, gl = renderer.getContext();
  q.dynamicResolution = false;
  renderer.setAnimationLoop(null);
  const pixel = new Uint8Array(4), into = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, into);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 4, 4, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  renderer.resetState();
  const keep = () => { // the picture is wanted: a corner of it is copied
    renderer.setRenderTarget(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, into);
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 0, 4, 4);
    renderer.state.reset();
  };
  const answer = { name: VARIANTS[index][0] };
  for (const [key, at] of MOMENTS) {
    await game.advance(at - game.elapsed());
    say(key);
    for (let i = 0; i < 24; i++) { step(STEP); draw(); await frame(); } // the levels and the crowns settle, and every program is there
    const whole = [], script = [];
    for (let r = 0; r < ROUNDS; r++) {
      await frame();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); // nothing waits
      const began = performance.now();
      let own = 0;
      for (let i = 0; i < FRAMES; i++) {
        const t = performance.now();
        step(STEP);
        draw();
        own += performance.now() - t;
        keep();
      }
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); // the last one is done
      whole.push((performance.now() - began) / FRAMES);
      script.push(own / FRAMES);
    }
    answer[key] = { ms: middle(whole), js: middle(script), calls: renderer.info.render.calls, triangles: Math.round(renderer.info.render.triangles) };
  }
  gl.deleteTexture(into);
  // a shader this graphics card would not build: what it draws is missing from the picture, and the numbers are too good to be true
  const broken = renderer.info.programs.filter(p => !gl.getProgramParameter(p.program, gl.LINK_STATUS)).map(p => `${p.name}: ${gl.getProgramInfoLog(p.program)}`.slice(0, 160));
  if (broken.length) answer.broken = broken;
  return answer;
}

/** What the tablet is: { gpu, screen, canvas, memory, cores }. */
export function device(renderer) {
  const gl = renderer.getContext(), named = gl.getExtension('WEBGL_debug_renderer_info'), c = renderer.domElement;
  return {
    gpu: String(named ? gl.getParameter(named.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).slice(0, 90),
    screen: `${Math.round(screen.width * devicePixelRatio)}×${Math.round(screen.height * devicePixelRatio)}`, canvas: `${c.width}×${c.height}`,
    memory: navigator.deviceMemory ?? null, cores: navigator.hardwareConcurrency ?? null,
  };
}

const read = () => { try { return JSON.parse(localStorage.getItem(KEPT)) ?? {}; } catch { return {}; } };

const STYLE = `
.prufa { position: fixed; z-index: 90; left: max(10px, env(safe-area-inset-left)); top: max(10px, env(safe-area-inset-top)); display: flex; gap: 8px; align-items: center;
  font: 800 16px/1.1 Nunito, system-ui, sans-serif; color: #3b2f25; }
.prufa > * { min-height: 44px; padding: 0 14px; border: 2px solid #3b2f25; border-radius: 16px; background: #f6efdf; color: inherit; font: inherit; display: grid; place-items: center; text-decoration: none; }
.prufa button, .prufa a { cursor: pointer; }
.prufa .prufa-tala { min-width: 158px; border-color: transparent; background: #f6efdfe0; font-weight: 700; }
.prufa-bid { position: fixed; z-index: 90; left: 50%; bottom: 14%; transform: translateX(-50%); padding: 14px 26px; border: 3px solid #3b2f25; border-radius: 22px; background: #e07a3f;
  font: 800 22px/1.15 Nunito, system-ui, sans-serif; color: #3b2f25; white-space: nowrap; pointer-events: none; }`;

function bar(...children) {
  const style = document.createElement('style');
  style.textContent = STYLE;
  document.head.append(style);
  const el = document.createElement('div');
  el.className = 'prufa';
  el.append(...children);
  document.body.append(el);
  return el;
}
const made = (tag, text, more = {}) => Object.assign(document.createElement(tag), { textContent: text }, more);

/** `game`: { renderer, q, step(dt), draw(), advance(seconds), elapsed(), softFocus, scale(), ready(), warm() } (main.js). */
export async function installTrial(params, game) {
  const nth = params.get('maela');
  if (nth === null) return playBar(params, game);
  const i = Number(nth), line = made('span', '');
  bar(line);
  const say = text => { line.textContent = `Mæli ${i + 1} af ${VARIANTS.length}: ${VARIANTS[i][0]}${text ? ` (${text})` : ''}`; };
  say('sæki kaflann');
  let awake = null;
  try { awake = await navigator.wakeLock?.request('screen'); } catch { /* the screen may go dim: it is asked for again on the next page */ }
  while (!game.ready()) await frame();
  const kept = read();
  kept.device ??= device(game.renderer);
  let own;
  try {
    own = await measure(game, i, key => say(key === 'vitt' ? 'vítt skot' : 'nærmynd'));
  } catch (error) {
    own = { name: VARIANTS[i][0], error: String(error?.message ?? error).slice(0, 200) };
  }
  (kept.rows ??= [])[i] = own;
  localStorage.setItem(KEPT, JSON.stringify(kept));
  awake?.release?.();
  if (params.get('ein') === '1') { window.__maeling = own; return; } // one alone (the check of this page)
  location.replace(i + 1 < VARIANTS.length ? measureUrl(i + 1) : './prufa.html#tafla');
}

function playBar(params, game) {
  const old = params.get('lush') === '0', count = made('span', '', { className: 'prufa-tala' });
  const go = isOld => {
    const t = Math.max(0, game.elapsed()).toFixed(1);
    location.replace(`./index.html?chapter=kafli1&t=${t}&play=1&prufa=1${isOld ? `&${OLD}` : ''}`);
  };
  const look = made('button', old ? 'Sýna nýja útlitið' : 'Sýna gamla útlitið', { type: 'button', onclick: () => go(!old) });
  const back = made('a', 'Til baka', { href: './prufa.html' });
  const parts = [count, look, back];
  if (game.softFocus) {
    const soft = made('button', '', { type: 'button', onclick: () => { game.softFocus.enabled = !game.softFocus.enabled; name(); } });
    const name = () => { soft.textContent = `Mjúkur bakgrunnur: ${game.softFocus.enabled ? 'á' : 'af'}`; };
    name();
    parts.splice(2, 0, soft);
  }
  bar(...parts);
  // the chapter stands at its moment until the first touch (main.js, ?play=1): say so once everything has been drawn, as behind the game's own button
  const waits = made('div', 'Sæki kaflann', { className: 'prufa-bid' });
  document.body.append(waits);
  addEventListener('pointerdown', () => waits.remove(), { once: true, capture: true });
  (async () => {
    while (!game.ready()) await frame();
    await frame();
    await frame(); // (the words above are on the screen: the draws hold the page for a while)
    await game.warm();
    waits.textContent = 'Snertu skjáinn til að spila';
    window.__prufaReady = true;
  })().catch(error => console.error('[prufa]', error));
  let frames = 0, since = performance.now();
  const tick = now => {
    frames++;
    if (now - since >= 1000) {
      count.textContent = `${Math.round((frames * 1000) / (now - since))} rammar/s, skerpa ${Math.round(game.scale() * 100)} %`;
      frames = 0;
      since = now;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

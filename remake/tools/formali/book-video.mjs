// node remake/tools/formali/book-video.mjs [edge|chrome|browser-path]
// Record exactly one frame per tick of the prologue's clock. The book player
// streams the result from R2 and has no separate subtitle controls.
import { once } from 'node:events';
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdir, rename } from 'node:fs/promises';
import path from 'node:path';
import { handle } from '../serve.mjs';
import { ROOT, launchBrowser, sleep, stopBrowser } from '../veiddu-video.mjs';
import { LENGTH, TITLE } from '../../chapters/formali-score.js';

const fps = 24, width = 1920, height = 1080;
const out = path.resolve(ROOT, '../myndband-gramedla/out');
const part = path.join(out, 'formali.part.mp4');
const movie = path.join(out, 'formali.mp4');
const audio = path.join(ROOT, 'remake/assets/audio/formali/formali.mp3');
const thumb = path.join(ROOT, 'remake/assets/book/videos/formali-thumb.webp');

// This runs inside the local game. Copy WebGL to the film canvas immediately
// after each draw, then apply the book captions in the game's own font.
async function installRecorder() {
  const { createFilm } = await import('./chapters/formali-film.js');
  const { openingArt } = await import('./chapters/formali-props.js');
  const { captionAt } = await import('./chapters/formali-score.js');
  const world = window.__world, r = world.renderer;
  r.setAnimationLoop(null);
  r.setPixelRatio(1);
  r.setSize(innerWidth, innerHeight, false);
  await document.fonts.load('800 40px Nunito');
  const film = createFilm(world,document,false,await openingArt(true));
  const c = document.createElement('canvas');
  c.width = innerWidth;
  c.height = innerHeight;
  const g = c.getContext('2d', { alpha: false });
  g.font = '800 40px Nunito';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  window.frameAt = t => {
    film.draw(t);
    g.drawImage(r.domElement, 0, 0);
    const line = captionAt(t);
    if (line) {
      const w = Math.ceil(g.measureText(line).width) + 60;
      const x = c.width / 2, y = c.height - 89;
      g.fillStyle = '#110f25bd';
      g.beginPath();
      g.roundRect(x - w / 2, y - 37, w, 74, 22);
      g.fill();
      g.fillStyle = '#fffaf1';
      g.fillText(line, x, y + 2);
    }
    return c.toDataURL('image/jpeg', .956).split(',')[1];
  };
}

async function render(cdp, url) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => cdp.send(method, params, sessionId);
  async function evaluate(expression) {
    const { exceptionDetails, result } = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  }
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  await send('Page.navigate', { url });
  const start = Date.now();
  while (!await evaluate('window.__demoReady === true').catch(() => false)) {
    if (Date.now() - start > 100000) throw new Error('Chapter did not load');
    await sleep(100);
  }
  await evaluate('(' + installRecorder.toString() + ')()');
  const ff = spawn('ffmpeg', [
    '-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', 'pipe:0', '-i', audio,
    '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'fast',
    '-crf', '19', '-maxrate', '6400k', '-bufsize', '9600k', '-g', String(2 * fps), '-movflags', '+faststart',
    '-c:a', 'aac', '-b:a', '192k', '-metadata:s:a:0', 'language=isl', '-metadata', 'title=' + TITLE.join(' — '), part,
  ], { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true });
  let failure;
  ff.stdin.on('error', error => { failure = error; });
  const done = once(ff, 'close').catch(error => { failure = error; return [-1]; });
  try {
    for (let i = 0; i < LENGTH * fps; i++) {
      const jpg = await evaluate('window.frameAt(' + i / fps + ')');
      if (failure || ff.stdin.destroyed) throw failure ?? new Error('ffmpeg stopped early');
      if (!ff.stdin.write(Buffer.from(jpg, 'base64'))) await once(ff.stdin, 'drain');
      if (i % (10 * fps) === 0) console.log(i / fps, '/', LENGTH);
    }
  } finally {
    ff.stdin.end();
    await done;
  }
  if (failure || (await done)[0] !== 0) throw failure ?? new Error('ffmpeg failed');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', '45.55', '-i', part, '-frames:v', '1',
    '-vf', 'scale=640:360:flags=lanczos', '-c:v', 'libwebp', '-quality', '91', thumb]);
  await rename(part, movie);
  console.log(movie);
}

await mkdir(out, { recursive: true });
const server = createServer(handle);
server.listen(0, '127.0.0.1');
await once(server, 'listening');
let browser;
try {
  browser = await launchBrowser({ browser: process.argv[2] ?? 'edge', width, height });
  await render(browser.cdp, 'http://127.0.0.1:' + server.address().port + '/remake/?chapter=kafli1&t=1&quality=high');
} finally {
  server.close();
  server.closeAllConnections();
  if (browser) await stopBrowser(browser);
}

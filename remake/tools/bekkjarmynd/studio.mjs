// The film's studio: a headless browser that holds the page open, so that a shot can be looked at again a second after its code changed.
//   node remake/tools/bekkjarmynd/studio.mjs open [--port 4392]         start it (leave it running; one at a time)
//   node remake/tools/bekkjarmynd/studio.mjs ark <shot> … [--n 12] [--from s] [--to s] [--samples 2] [--w 420] [--cols 4]
//        a sheet of small pictures through each shot   ->  qa/remake/bekkjarmynd/ork/<shot>.jpg
//   node remake/tools/bekkjarmynd/studio.mjs mynd <second> … [--samples 8] [--size 1280x720]     single frames of the film
//   node remake/tools/bekkjarmynd/studio.mjs taka <shot> … [--samples 8] [--size 1280x720] [--fps 30] [--from s] [--to s]
//        films each shot  ->  <the video's repository>/public/skot/bekkjarmynd/<shot>.mp4 and <shot>.json (what is where, frame by frame)
//   node remake/tools/bekkjarmynd/studio.mjs gera <script.js>      runs a script on the open page, as shoot.mjs does (film, save, log)
//   node remake/tools/bekkjarmynd/studio.mjs reload | close
// The times come from the video's repository (tools/bekkjarmynd-times.mjs there); the shots are senur/ here.
import { createServer, request } from 'node:http';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { handle } from '../serve.mjs';
import { ROOT, launchBrowser, sleep, stopBrowser } from '../veiddu-video.mjs';

const VIDEO = process.env.BEKKJARMYND_VIDEO ?? path.resolve(ROOT, '../myndband-gramedla');
const args = process.argv.slice(2);
const flag = (name, other) => { const i = args.indexOf(`--${name}`); return i < 0 ? other : args.splice(i, 2)[1]; };
const port = Number(flag('port', '4392'));
const options = Object.fromEntries(['n', 'from', 'to', 'samples', 'w', 'cols', 'size', 'fps'].flatMap(k => { const v = flag(k, null); return v === null ? [] : [[k, k === 'size' ? v : Number(v)]]; }));
const [what, ...names] = args;

if (what !== 'open') {
  // node's own fetch gives up when no answer has begun after five minutes, and a long shot takes longer than that to film
  const answer = await new Promise(resolve => {
    const ask = request({ host: '127.0.0.1', port, path: '/gera', method: 'POST' }, async res => { const parts = []; for await (const part of res) parts.push(part); resolve({ ok: res.statusCode < 400, text: Buffer.concat(parts).toString('utf8') }); });
    ask.on('error', () => resolve(null));
    ask.end(JSON.stringify({ what, names, options }));
  });
  if (!answer) { console.error(`No studio on port ${port}: start it with "open".`); process.exit(1); }
  console.log(answer.text.trimEnd());
  process.exit(answer.ok ? 0 : 1);
}

let version = 1, busy = Promise.resolve();
const frames = new Map(); // what the page sends while it films
const readBody = async req => { const parts = []; for await (const part of req) parts.push(part); return Buffer.concat(parts); };
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname === '/gera') {
      const job = JSON.parse(await readBody(req));
      const run = busy.then(() => work(job));
      busy = run.catch(() => {});
      const text = await run;
      res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }).end(text);
      if (job.what === 'close') await close();
      return;
    }
    if (url.pathname === '/rammi') { const data = await readBody(req); frames.get('at')(Number(url.searchParams.get('n')), data); res.writeHead(204).end(); return; }
    // the shots' own files are read afresh each time: their imports carry the version of this look
    if (url.pathname.includes('/bekkjarmynd/senur/') && url.pathname.endsWith('.js')) {
      const code = await fs.readFile(path.join(ROOT, url.pathname), 'utf8');
      res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' }).end(code.replace(/(from\s+'\.\/[^']+\.js)'/g, `$1?v=${version}'`));
      return;
    }
  } catch (error) { res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' }).end(String(error.stack ?? error)); return; }
  handle(req, res);
});
await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
const browser = await launchBrowser({ browser: 'edge', width: 1280, height: 720 });
const { cdp } = browser;
const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
const send = (method, params) => cdp.send(method, params, sessionId);
const evaluate = async (expression, timeout = 3600000) => {
  const answer = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, timeout });
  if (answer.exceptionDetails) throw new Error(answer.exceptionDetails.exception?.description ?? answer.exceptionDetails.text);
  return answer.result.value;
};
await send('Runtime.enable');
await send('Page.enable');

async function load() {
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/remake/tools/bekkjarmynd/?size=1280x720&v=${++version}` });
  const began = Date.now();
  for (;;) {
    const state = await evaluate('window.__ready ? "ready" : (window.__failed || "")').catch(() => '');
    if (state === 'ready') return ((Date.now() - began) / 1000).toFixed(1);
    if (state) throw new Error(state);
    if (Date.now() - began > 180000) throw new Error('The page was not ready in 180 seconds');
    await sleep(200);
  }
}
async function close() { await stopBrowser(browser); server.close(); setTimeout(() => process.exit(0), 200); }

/** Puts today's times and today's shots on the page. */
async function fresh() {
  version++;
  const { times } = await import(`${pathToFileURL(path.join(VIDEO, 'tools/bekkjarmynd-times.mjs')).href}?v=${version}`);
  const all = await times();
  await evaluate(`import('/remake/tools/bekkjarmynd/senur/index.js?v=${version}').then(m => { window.__errors.length = 0; window.__leikur = m.direct(window.__film, ${JSON.stringify(all)}); })`);
  return all;
}
const complaints = async () => { const list = JSON.parse(await evaluate('JSON.stringify([...new Set(window.__errors.splice(0))])')); return list.slice(0, 5).map(line => `! ${line}`); };

async function work({ what: job, names: list, options: o }) {
  const began = Date.now(), said = [], took = () => ((Date.now() - began) / 1000).toFixed(1);
  if (job === 'close') return 'closed';
  if (job === 'reload') return `the page is new (${await load()} s)`;
  if (job === 'gera') {
    const out = path.join(ROOT, 'qa/remake/bekkjarmynd/ork'); await fs.mkdir(out, { recursive: true });
    for (const file of list) {
      const answer = JSON.parse(await evaluate(`(async film => { const out = [], said = []; const save = name => out.push([name, window.__shot()]); const log = (...a) => said.push(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ')); ${await fs.readFile(file, 'utf8')}\n; return JSON.stringify({ out, said }); })(window.__film)`));
      said.push(...answer.said);
      for (const [name, data] of answer.out) { await fs.writeFile(path.join(out, `${name}.jpg`), Buffer.from(data, 'base64')); said.push(`qa/remake/bekkjarmynd/ork/${name}.jpg`); }
    }
    return [...said, `${took()} s`, ...(await complaints())].join('\n');
  }
  const all = await fresh();
  if (job === 'ark') {
    const out = path.join(ROOT, 'qa/remake/bekkjarmynd/ork'); await fs.mkdir(out, { recursive: true });
    for (const shot of list.length ? list : all.filmed) {
      const span = all.shots[shot]; if (!span) throw new Error(`no shot "${shot}": ${all.filmed.join(' ')}`);
      const data = await evaluate(`window.__leikur.sheet(${JSON.stringify({ shot, from: span.from + (o.from ?? 0), to: o.to !== undefined ? span.from + o.to : span.to, n: o.n ?? 12, samples: o.samples ?? 2, w: o.w ?? 420, cols: o.cols ?? 4 })})`);
      await fs.writeFile(path.join(out, `${shot}.jpg`), Buffer.from(data, 'base64'));
      said.push(`qa/remake/bekkjarmynd/ork/${shot}.jpg  (${took()} s)`);
    }
  } else if (job === 'mynd') {
    const out = path.join(ROOT, 'qa/remake/bekkjarmynd/ork'); await fs.mkdir(out, { recursive: true });
    const [w, h] = (o.size ?? '1280x720').split('x').map(Number);
    for (const t of list) {
      const data = await evaluate(`window.__leikur.still(${Number(t)}, ${JSON.stringify({ samples: o.samples ?? 8, w, h })})`);
      await fs.writeFile(path.join(out, `mynd-${t}.jpg`), Buffer.from(data, 'base64'));
      said.push(`qa/remake/bekkjarmynd/ork/mynd-${t}.jpg  (${took()} s)`);
    }
  } else if (job === 'taka') {
    const out = path.join(VIDEO, 'public/skot/bekkjarmynd'); await fs.mkdir(out, { recursive: true });
    const [w, h] = (o.size ?? '1280x720').split('x').map(Number), fps = o.fps ?? 30;
    for (const shot of list.length ? list : all.filmed) {
      const start = Date.now(), span = all.shots[shot]; if (!span) throw new Error(`no shot "${shot}"`);
      const from = Math.round((span.from + (o.from ?? 0)) * fps), to = Math.round((o.to !== undefined ? span.from + o.to : span.to) * fps);
      const file = path.join(out, `${shot}.mp4`), part = path.join(out, `${shot}.ny.mp4`);
      const ffmpeg = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-', '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', '-g', '15', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', part], { stdio: ['pipe', 'inherit', 'inherit'] });
      const ended = new Promise((resolve, reject) => ffmpeg.once('close', code => (code ? reject(new Error(`ffmpeg ended with ${code}`)) : resolve())));
      let next = 0; const waiting = new Map();
      frames.set('at', (n, data) => { waiting.set(n, data); while (waiting.has(next)) { ffmpeg.stdin.write(waiting.get(next)); waiting.delete(next); next++; } });
      const track = await evaluate(`window.__leikur.film(${JSON.stringify({ from, to, fps, samples: o.samples ?? 8, w, h })})`);
      ffmpeg.stdin.end(); await ended;
      if (next !== to - from) throw new Error(`${shot}: ${next} of ${to - from} frames came`);
      await fs.rename(part, file);
      await fs.writeFile(path.join(out, `${shot}.json`), JSON.stringify({ shot, from: from / fps, fps, frames: to - from, track }));
      const line = `${shot}: ${to - from} frames in ${((Date.now() - start) / 1000).toFixed(0)} s`; said.push(line); console.log(line);
    }
  } else throw new Error(`"${job}"?`);
  return [...said, ...(await complaints())].join('\n');
}
console.log(`the studio is open on port ${port} (${await load()} s)`);

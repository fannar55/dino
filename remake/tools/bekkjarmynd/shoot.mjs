// Drives the film's page in a headless browser: runs a small script in it and saves the pictures it asks for.
//   node remake/tools/bekkjarmynd/shoot.mjs <script.js> <outDir> [--size 1280x720] [--browser edge|chrome] [--page modul.html]
// The script is the body of an async function with `film` (window.__film), `save(name, notes)` and `log(...)`: save() keeps the canvas as
// <name>.jpg, and notes (where things are in the picture, for what is drawn over it) as <name>.json; keep(file, text) writes a text file.
// --only name,name skips the others where the script asks `want(name)`.
import { createServer } from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { handle } from '../serve.mjs';
import { launchBrowser, sleep, stopBrowser } from '../veiddu-video.mjs';

const args = process.argv.slice(2);
const flag = (name, other) => { const i = args.indexOf(`--${name}`); return i < 0 ? other : args.splice(i, 2)[1]; };
const size = flag('size', '1280x720'), browser = flag('browser', 'edge'), query = flag('query', ''), only = flag('only', ''), page = flag('page', '');
const [script, out] = args;
const [width, height] = size.split('x').map(Number);
await fs.mkdir(out, { recursive: true });
const server = createServer((req, res) => handle(req, res));
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}/remake/tools/bekkjarmynd/${page}?size=${size}${query && `&${query}`}`;
const b = await launchBrowser({ browser, width, height });
let code = 0;
try {
  const { cdp } = b;
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => cdp.send(method, params, sessionId);
  const evaluate = async (expression, timeout = 600000) => {
    const answer = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, timeout });
    if (answer.exceptionDetails) throw new Error(answer.exceptionDetails.exception?.description ?? answer.exceptionDetails.text);
    return answer.result.value;
  };
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.navigate', { url });
  const began = Date.now();
  for (;;) {
    const state = await evaluate('window.__ready ? "ready" : (window.__failed || "")').catch(() => '');
    if (state === 'ready') break;
    if (state) throw new Error(state);
    if (Date.now() - began > 180000) throw new Error('The page was not ready in 180 seconds');
    await sleep(200);
  }
  console.log(`ready after ${((Date.now() - began) / 1000).toFixed(1)} s`);
  const body = await fs.readFile(script, 'utf8');
  await evaluate(`window.__out = []; window.__log = []; window.__job = (async film => { const only = ${JSON.stringify(only ? only.split(',') : [])}, want = name => !only.length || only.includes(name); const save = (name, notes) => window.__out.push([name, window.__shot(), notes ?? null]); const keep = (file, text) => window.__out.push([file, null, text]); const log = (...a) => window.__log.push(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ')); ${body}\n})(window.__film).then(() => { window.__done = true; }, e => { window.__failed = String(e.stack ?? e); }); 1`);
  for (;;) {
    const { pictures, log, done, failed } = JSON.parse(await evaluate('JSON.stringify({ pictures: window.__out.splice(0), log: window.__log.splice(0), done: !!window.__done, failed: window.__failed || "" })'));
    for (const line of log) console.log(line);
    for (const [name, data, notes] of pictures) { if (data === null) { await fs.writeFile(path.join(out, name), notes); console.log(`kept ${name} (${Math.round(notes.length / 1024)} KB)`); continue; } await fs.writeFile(path.join(out, `${name}.jpg`), Buffer.from(data, 'base64')); if (notes) await fs.writeFile(path.join(out, `${name}.json`), JSON.stringify(notes, null, 1)); console.log(`saved ${name}.jpg`); }
    if (failed) throw new Error(failed);
    if (done && !pictures.length) {
      const errors = JSON.parse(await evaluate('JSON.stringify([...new Set(window.__errors)])'));
      for (const line of errors.slice(0, 6)) console.log('! ' + line);
      break;
    }
    await sleep(150);
  }
} catch (error) {
  console.error(error.message);
  code = 1;
} finally {
  await stopBrowser(b);
  server.close();
}
process.exit(code);

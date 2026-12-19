// ?chapter=<id> in the address (main.js): an id that is no chapter plays the chapter the child's save is at. That holds for an id
// with no file (the import throws) and for a file in chapters/ that is only a part of a chapter (hatid-song, kafli2-trail, ...):
// it imports fine but exports no `chapter`, and the page was left black for good (TypeError at `chapter.look`).
// main.js is the page itself and cannot be imported here: this runs its own lines, cut out of the file, over a fake import.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = name => fs.readFileSync(new URL(`../${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

/** main.js's own lines that load the chapter, with `files` standing for chapters/ (a missing file throws, as an import does). */
async function loadChapter(asked, files, saveAt = 'kafli1') {
  const main = read('main.js');
  const from = main.indexOf('let chapter;\ntry {');
  const to = main.indexOf('\n}\n', from) + 2; // closing brace of the chapter import's catch block
  assert.ok(from > 0 && to > from, 'main.js loads the chapter before anything reads it');
  const lines = main.slice(from, to);
  assert.equal((lines.match(/await import\(/g) ?? []).length, 2, 'the id asked for, and the fallback');
  const warnings = [];
  const asks = [];
  const load = async url => {
    asks.push(url);
    const id = /^\.\/chapters\/(.+)\.js$/.exec(url)?.[1];
    if (!(id in files)) throw new Error(`Failed to fetch dynamically imported module: ${url}`);
    return files[id];
  };
  const AsyncFunction = (async () => {}).constructor;
  const run = new AsyncFunction('chapterId', 'defaultChapter', 'save', 'load', 'console',
    `${lines.replaceAll('await import(', 'await load(')}\nreturn { chapter, chapterId };`);
  const result = await run(asked, () => saveAt, {}, load, { warn: (...said) => warnings.push(said.join(' ')) });
  return { ...result, warnings, asks };
}

const kafli1 = { look: 'morning', script() {} };
const kafli3 = { look: 'golden', script() {} };
const FILES = {
  kafli1: { chapter: kafli1 },
  kafli3: { chapter: kafli3 },
  'hatid-song': { createSong() {} }, // a part of a chapter: a module, but no chapter
  'kafli2-trail': { TRAIL: [] },
  'kafli2-banks': { printBanks() {}, lakeBanks() {} },
};

test('a chapter\'s own id plays that chapter, with nothing said', async () => {
  const got = await loadChapter('kafli3', FILES);
  assert.equal(got.chapter, kafli3);
  assert.equal(got.chapterId, 'kafli3');
  assert.deepEqual(got.warnings, []);
});

test('an id with no file falls back to the chapter the save is at, with one warning', async () => {
  const got = await loadChapter('nope', FILES);
  assert.equal(got.chapter, kafli1);
  assert.equal(got.chapterId, 'kafli1');
  assert.equal(got.warnings.length, 1);
  assert.match(got.warnings[0], /"nope".*"kafli1"/);
});

test('a file in chapters/ that is no chapter (it exports no `chapter`) falls back exactly as an unknown id does', async () => {
  for (const part of ['hatid-song', 'kafli2-trail', 'kafli2-banks']) {
    const got = await loadChapter(part, FILES);
    assert.equal(got.chapter, kafli1, `${part}: the save's chapter, not undefined`);
    assert.equal(got.chapterId, 'kafli1', `${part}: and the page knows which chapter it plays`);
    assert.equal(got.warnings.length, 1, `${part}: said once`);
    assert.match(got.warnings[0], new RegExp(`"${part}".*"kafli1"`));
    assert.deepEqual(got.asks, [`./chapters/${part}.js`, './chapters/kafli1.js']);
  }
  const later = await loadChapter('hatid-song', FILES, 'kafli3');
  assert.equal(later.chapter, kafli3, 'the chapter the save is at, wherever that is');
  assert.equal(later.chapterId, 'kafli3');
});

test('the part files the playtest named are such files: in chapters/, with no `chapter` of their own', () => {
  for (const part of ['hatid-song', 'kafli2-trail', 'kafli2-banks']) {
    const source = read(`chapters/${part}.js`);
    assert.doesNotMatch(source, /export (const|let|var) chapter\b|export \{[^}]*\bchapter\b/, `${part}.js exports no chapter`);
  }
});

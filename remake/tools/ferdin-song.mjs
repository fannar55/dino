#!/usr/bin/env node
// Ferðin til baka's song in the game: the owner's own "Risaeðlu-skógur" (made by him with Suno, 2026-12-07), played unchanged from
// remake/assets/audio/ferdin/risaedlu-skogur.mp3 (untracked until he confirms publishing rights). This tool keeps its beat map:
//
//   remake/assets/audio/ferdin/song.json   the bar lines (measured one by one: the song's tempo is a person's, not a grid's), the
//                                          sections, the nine shown chorus lines word by word, the loudness and the level
//   remake/chapters/ferdin-song.js         the same song.json as a module (read it through chapters/ferdin-score.js)
//
//   node remake/tools/ferdin-song.mjs --seed         once: sections, chorus lines and the held word from the word times in
//                                                    qa/remake/ferdin/lag/ (kaflar.json, ord-scribe.json); refuses if `line` is there
//   node remake/tools/ferdin-song.mjs --measure      decodes the game's mp3 (locally, ffmpeg) and writes bars, fit, loudness, level,
//                                                    md5, seconds, each section's bar and the last note into song.json
//   node remake/tools/ferdin-song.mjs --measure --phase <0..3>   the same with beat 1 picked by ear over the tool's own pick
//   node remake/tools/ferdin-song.mjs --words        a second for every sung word: the owner's lyric (qa/remake/ferdin/lag/texti.txt, as
//                                                    sung, with Egill, og and Einn skuggarisi) laid against the word times
//                                                    (ord-scribe.json) and written into song.json as `lyrics` (and the module); `line`
//                                                    is read from it; prints every place the recogniser heard something else
//   node remake/tools/ferdin-song.mjs --click        qa/remake/ferdin/lag/click.mp3: the song with a click on every beat, a bell on
//                                                    every bar line (to hear whether the bell is on beat 1)
//   node remake/tools/ferdin-song.mjs                writes chapters/ferdin-song.js from song.json
//   node remake/tools/ferdin-song.mjs --check        writes nothing: says whether module and file agree
//   node remake/tools/ferdin-song.mjs --page         qa/remake/ferdin/butur1/index.html: the owner's page to judge whether the chorus
//                                                    line's words light on time (served by the worktree's dev server at the repo
//                                                    root; it imports the game's own modules and plays the game's mp3)
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { onsetCurve, measureKey } from './theme-tempo.mjs';
import { SR, decode, ebur128, writeWav, encodeMp3 } from './hatid-lag/lib/io.mjs';
import { lowpassed, onsets } from './hatid-lag/lib/analyze.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LAG = path.join(ROOT, 'qa/remake/ferdin/lag');
const DIR = path.join(ROOT, 'remake/assets/audio/ferdin');
const MP3 = path.join(DIR, 'risaedlu-skogur.mp3');
const JSON_FILE = path.join(DIR, 'song.json');
const MODULE = path.join(ROOT, 'remake/chapters/ferdin-song.js');

const FESTIVAL_LUFS = -16.0; // Stjörnuhátíðin's song as mastered: the ride plays as loud
const ONSET_LAG = 0.004; // s: theme-tempo's onset curve peaks this much before the onset it marks
const QUIET = 1; // a bar's four beats stacking under this (the curve is in units of its own spread) say nothing: keep the prediction
const REACH = 0.07; // s: how far a bar line may sit from where the last two bars put it
const SHOWN_LINES = [57.0, 64.1, 74.7, 113.4, 119.8, 130.0, 164.2, 170.5, 180.6]; // the spec's starts of "Egill fer í gegnum skóginn"
const LINE_WORDS = ['fer', 'í', 'gegnum', 'skóginn'];

const ORDER = ['about', 'name', 'src', 'md5', 'seconds', 'bpm', 'beatsPerBar', 'keyName', 'loudness', 'level', 'bars', 'sections', 'line', 'lyrics', 'held', 'liftHead', 'lastNote'];
const ordered = song => Object.fromEntries([...ORDER.filter(key => key in song), ...Object.keys(song).filter(key => !ORDER.includes(key))].map(key => [key, song[key]]));
const r3 = x => Math.round(x * 1000) / 1000;
const r2 = x => Math.round(x * 100) / 100;
const md5 = file => crypto.createHash('md5').update(fs.readFileSync(file)).digest('hex');
const plain = word => word.toLowerCase().replace(/[.,!?„“"]/g, '');

/** JSON with arrays of numbers kept on one line. */
export function jsonOf(song) {
  const text = JSON.stringify(ordered(song), null, 2);
  const numbers = text.replace(/\[\s+([-\d.,\s]+?)\s+\]/g, (_, inner) => `[${inner.split(/,\s*/).join(', ')}]`);
  // and a line's words (an array of plain strings) on one line too
  const words = numbers.replace(/\[\n\s+("[^"\\\n]*"(?:,\n\s+"[^"\\\n]*")*)\n\s+\]/g, (_, inner) => `[${inner.split(/,\n\s+/).join(', ')}]`);
  return `${words}\n`;
}
const moduleOf = json => `// Ferðin til baka's song as the ride reads it: assets/audio/ferdin/song.json as a module (read it through ferdin-score.js).
// Written by tools/ferdin-song.mjs: do not edit it by hand.
export const SONG = ${json.trimEnd()};
`;

/** The curve's value at a fractional second (linear between frames). */
function valueAt(curve, rate, seconds) {
  const x = (seconds - ONSET_LAG) * rate; // the curve leads the onset by ONSET_LAG: read it that much earlier
  const i = Math.floor(x);
  if (i < 0 || i + 1 >= curve.length) return 0;
  return curve[i] + (x - i) * (curve[i + 1] - curve[i]);
}
/** The curve's best value within `within` s of `seconds` (onsets are a few ms wide). */
function peakNear(curve, rate, seconds, within = 0.012) {
  let best = -Infinity;
  for (let d = -within; d <= within + 1e-9; d += 1 / rate) best = Math.max(best, valueAt(curve, rate, seconds + d));
  return best;
}

/**
 * Seconds of every bar line, walked bar by bar from the first: each line is set where the onset curve stacks best (its four beats
 * summed, the curve's positive part) within ±REACH of where the last two bars put it, leaning toward the prediction where the music
 * says little (a weak Gaussian prior, so a bar without drums keeps the last bars' length). `first` is the first line's second;
 * the walk ends with the last line that falls inside the file (where nothing sounds, a line sits where the walk predicts it).
 */
export function barLines(curve, rate, { bpm, beatOffset, first = beatOffset, end = curve.length / rate }) {
  const nominal = (4 * 60) / bpm;
  const step = 1 / (4 * rate); // a quarter frame
  const stack = (at, length) => {
    let sum = 0;
    for (let beat = 0; beat < 4; beat++) sum += Math.max(0, peakNear(curve, rate, at + (beat * length) / 4, 0.006));
    return sum;
  };
  const place = (predicted, length) => {
    let best = predicted, bestScore = 0;
    for (let d = -REACH; d <= REACH + 1e-9; d += step) {
      const score = stack(predicted + d, length) * Math.exp(-0.5 * (d / 0.04) ** 2);
      if (score > bestScore) { bestScore = score; best = predicted + d; }
    }
    return bestScore >= QUIET ? best : predicted; // where the music says (next to) nothing the line keeps the prediction
  };
  const lines = [place(first, nominal)];
  while (true) {
    const last = lines.at(-1);
    // the last two bars' mean length (the song speeds up from about 135 to 144 bpm over its length, so no fixed tempo holds it);
    // kept within a tenth of the file's measured tempo so a stray onset cannot run away with it
    const gap = lines.length >= 3 ? (last - lines.at(-3)) / 2 : lines.length === 2 ? last - lines[0] : nominal;
    const length = Math.min(nominal * 1.1, Math.max(nominal * 0.9, gap));
    if (last + length > end - 0.2) break; // the next line must fall inside the file (the last bar may run past its end)
    lines.push(place(last + length, length));
  }
  return lines.map(r3);
}

/** The bar line index before a second: the last line at or before it, 0.25 s of slack (a word may be sung just ahead of its bar). */
export const barOf = (bars, seconds) => Math.max(0, bars.reduce((at, line, i) => (line <= seconds + 0.25 ? i : at), 0));

function seed() {
  const song = fs.existsSync(JSON_FILE) ? JSON.parse(fs.readFileSync(JSON_FILE, 'utf8')) : {};
  if (song.line) throw new Error('song.json already has its chorus lines: --seed runs once (edit song.json by hand after that)');
  const kaflar = JSON.parse(fs.readFileSync(path.join(LAG, 'kaflar.json'), 'utf8'));
  const tempo = JSON.parse(fs.readFileSync(path.join(LAG, 'risaedlu-skogur.json'), 'utf8'));
  const words = JSON.parse(fs.readFileSync(path.join(LAG, 'ord-scribe.json'), 'utf8')).words.filter(word => word.type === 'word');
  const sung = [], ends = [];
  for (const start of SHOWN_LINES) {
    const at = words.findIndex(word => Math.abs(word.start - start) <= 0.35 && /^e/i.test(word.text));
    if (at < 0) throw new Error(`no sung name within 0.35 s of ${start}`);
    const line = words.slice(at, at + 5);
    if (line.slice(1).map(word => plain(word.text)).join(' ') !== LINE_WORDS.join(' ')) throw new Error(`the line at ${start} is "${line.map(word => word.text).join(' ')}"`);
    // a word the recogniser gave no length (start = end) it did not place: it goes midway between the words around it
    // (chorus 2's first "í" at 114.36, the same second as "gegnum" after it)
    const starts = line.map((word, i) => {
      if (word.end > word.start) return r2(word.start);
      const before = words[at + i - 1], after = words[at + i + 1];
      const mid = r2((before.end + after.start) / 2);
      console.log(`  "${word.text}" at ${word.start} has no length: placed at ${mid}, between ${before.end} and ${after.start}`);
      return mid;
    });
    sung.push(starts);
    ends.push(line[4].end);
    console.log(`line ${sung.length}: ${line.map(word => `${word.text}@${word.start}`).join(' ')} (ends ${line[4].end})`);
  }
  const heldWord = words.find(word => plain(word.text) === 'skóginn' && word.end - word.start > 3);
  const lift = words.findIndex(word => plain(word.text) === 'lyftir');
  Object.assign(song, {
    about: { text: '', ...song.about },
    name: 'Risaeðlu-skógur',
    src: 'risaedlu-skogur.mp3',
    bpm: tempo.bpm,
    beatsPerBar: 4,
    keyName: { root: 'D', mode: 'major' },
    sections: kaflar.sections.map(({ id, from, to }) => ({ id, from, to })),
    line: { sung, ends },
    held: { from: heldWord.start, to: heldWord.end },
    liftHead: words[lift - 1].start,
  });
  song.about.text = ABOUT;
  console.log(`held "${heldWord.text}" ${heldWord.start}-${heldWord.end}; liftHead ${song.liftHead}`);
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(JSON_FILE, jsonOf(song));
}

// ---------------------------------------------------------------------------------------------
// --words: a second for every sung word. The owner's lyric (qa/.../texti.txt) is laid against the recogniser's words
// (qa/.../ord-scribe.json) and written into song.json as `lyrics`; the nine chorus lines in `line` are then read from it.

/** The screen's spelling: the lyric as sung, with the three spellings the owner changed (spec §5) and Icelandic quotation marks. */
export const shown = text => text.replace(/Ey-yitl/g, 'Egill').replace(/(^|\s)où(?=\s|$)/g, '$1og').replace(/Ein skugga-risa/g, 'Einn skuggarisi').replace(/[”"]/g, '“');
const SECTIONS_OF = { 'Verse 1': ['verse1a', 'verse1b'], 'Pre-Chorus': ['pre1', 'pre2'], Chorus: ['chorus1', 'chorus2', 'chorus3'], 'Verse 2': ['verse2'], Bridge: ['bridge'] };

/** The lyric's lines in order: [{ id, section, words }]. Verse 1's two stanzas are two sections (two stops); what stands before the first [header] is not lyric. */
export function lyricLines(text) {
  const met = {}; // header -> how many times it has come
  const lines = [];
  let ids = null, stanza = 0, blank = false;
  for (const raw of text.split(/\r?\n/)) {
    const row = raw.trim();
    const header = row.match(/^\[(.+)\]$/);
    if (header) {
      const own = SECTIONS_OF[header[1]];
      if (!own) throw new Error(`texti.txt: unknown part [${header[1]}]`);
      const n = met[header[1]] ?? 0;
      met[header[1]] = n + 1;
      ids = header[1] === 'Verse 1' ? own : [own[n]];
      if (!ids[0]) throw new Error(`texti.txt: [${header[1]}] comes more often than the song has it`);
      stanza = 0; blank = false;
      continue;
    }
    if (!ids) continue;
    if (!row) { blank = true; continue; }
    if (blank && lines.length && lines.at(-1).section === ids[Math.min(stanza, ids.length - 1)]) stanza++;
    blank = false;
    const section = ids[Math.min(stanza, ids.length - 1)];
    const n = lines.filter(line => line.section === section).length + 1;
    lines.push({ id: `${section}-${n}`, section, words: shown(row).split(/\s+/) });
  }
  return lines;
}

const bare = word => word.toLowerCase().replace(/[^\p{L}]/gu, '');
function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let before = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, before + (a[i - 1] === b[j - 1] ? 0 : 1));
      before = keep;
    }
  }
  return row[b.length];
}
const SKIP = 0.7; // a word of the text nobody heard, or a heard word the text does not have (two of them cost more than any pair)
const pairCost = (a, b) => (a === b ? 0 : Math.min(1, distance(a, b) / Math.max(a.length, b.length, 1)));
const ROOM = 0.12; // s: a missed word needs this much silence between its neighbours to be put there
const SAME = { egill: 'egil' }; // the name is heard so every time: not a difference

/**
 * The text's words laid against the heard ones (one global alignment over the whole song): each word of the text gets the heard
 * word in its place, if any. Returns per text word { heard: index | null }.
 */
function align(text, heard) {
  const n = text.length, m = heard.length;
  const cost = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
  const from = Array.from({ length: n + 1 }, () => new Uint8Array(m + 1));
  for (let i = 1; i <= n; i++) { cost[i][0] = i * SKIP; from[i][0] = 1; }
  for (let j = 1; j <= m; j++) { cost[0][j] = j * SKIP; from[0][j] = 2; }
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    const pair = cost[i - 1][j - 1] + pairCost(text[i - 1], heard[j - 1]);
    const missed = cost[i - 1][j] + SKIP, extra = cost[i][j - 1] + SKIP;
    const best = Math.min(pair, missed, extra);
    cost[i][j] = best;
    from[i][j] = best === pair ? 0 : best === missed ? 1 : 2;
  }
  const partner = new Array(n).fill(null);
  const extras = [];
  for (let i = n, j = m; i > 0 || j > 0;) {
    const step = from[i][j];
    if (step === 0) { partner[i - 1] = j - 1; i--; j--; } else if (step === 1) i--; else { extras.push(j - 1); j--; }
  }
  return { partner, extras };
}

/**
 * `lyrics`: every sung line with a start second for each of its words and the line's end. A word takes the heard word's start; a
 * word nobody heard (or heard with no length) is put between its neighbours: in the silence between them where there is some,
 * else sharing the neighbour's own span (the recogniser folded it into that word). Also returns every place the text and the
 * recogniser differ.
 */
export function lyricsOf(text, scribe) {
  const lines = lyricLines(text);
  const heard = scribe.filter(word => word.type === 'word');
  const flat = lines.flatMap((line, l) => line.words.map((word, k) => ({ l, k, word })));
  const { partner, extras } = align(flat.map(w => bare(w.word)), heard.map(w => bare(w.text)));
  // anchors: a heard word with a length; the rest are unplaced
  const at = flat.map((w, i) => (partner[i] !== null && heard[partner[i]].end > heard[partner[i]].start ? heard[partner[i]].start : null));
  const span = flat.map((w, i) => (at[i] !== null ? heard[partner[i]].end : null));
  const placed = [];
  for (let i = 0; i < flat.length; i++) {
    if (at[i] !== null) continue;
    let j = i;
    while (j < flat.length && at[j] === null) j++;
    const k = j - i; // a run of k unplaced words
    const a = i - 1 >= 0 && flat[i - 1].l === flat[i].l ? i - 1 : -1; // the anchor before, in the same line
    const b = j < flat.length && flat[j].l === flat[j - 1].l ? j : -1; // the anchor after, in the same line
    let how;
    if (a >= 0 && b >= 0 && at[b] - span[a] >= ROOM * k) {
      for (let u = 0; u < k; u++) at[i + u] = span[a] + ((at[b] - span[a]) * (u + 1)) / (k + 1);
      how = 'in the silence between its neighbours';
    } else if (a >= 0 && b >= 0) {
      for (let u = 0; u < k; u++) at[i + u] = at[a] + ((at[b] - at[a]) * (u + 1)) / (k + 1);
      how = 'no silence between its neighbours: evenly from the word before to the word after';
    } else if (a >= 0) {
      for (let u = 0; u < k; u++) at[i + u] = at[a] + ((span[a] - at[a]) * (u + 1)) / (k + 1);
      how = 'last in its line: inside the word before';
    } else if (b >= 0) {
      const [start, end] = [at[b], span[b]];
      for (let u = 0; u <= k; u++) at[i + u] = start + ((end - start) * u) / (k + 1);
      how = 'first in its line: inside the word after';
    } else throw new Error(`no word of "${lines[flat[i].l].words.join(' ')}" was heard`);
    for (let u = 0; u < k; u++) placed.push({ line: lines[flat[i].l].id, word: flat[i + u].word, at: r2(at[i + u]), how });
    i = j - 1;
  }
  const lyrics = lines.map((line, l) => {
    const own = flat.map((w, i) => i).filter(i => flat[i].l === l);
    const times = own.map(i => r2(at[i]));
    const end = r2(Math.max(...own.map(i => span[i] ?? at[i])));
    return { id: line.id, section: line.section, words: line.words, at: times, end };
  });
  lyrics.forEach((line, l) => {
    line.at.forEach((t, k) => { if (k > 0 && t < line.at[k - 1]) throw new Error(`${line.id}: "${line.words[k]}" at ${t} comes before the word before it`); });
    if (line.end < line.at.at(-1)) throw new Error(`${line.id} ends before its last word`);
    if (l > 0 && line.at[0] < lyrics[l - 1].at.at(-1)) throw new Error(`${line.id} starts before ${lyrics[l - 1].id}'s last word`);
  });
  // where the recogniser heard something else: per line, the text's words and the heard ones over the same stretch
  const differs = [];
  lines.forEach((line, l) => {
    const own = flat.map((w, i) => i).filter(i => flat[i].l === l);
    const js = own.map(i => partner[i]).filter(j => j !== null);
    const between = js.length ? extras.filter(j => j > Math.min(...js) && j < Math.max(...js)) : [];
    const edge = extras.filter(j => !between.includes(j) && js.length && (j === Math.max(...js) + 1 || j === Math.min(...js) - 1) && heard[j].start >= lyrics[l].at[0] - 0.05 && heard[j].start <= lyrics[l].end + 0.05);
    const odd = own.filter(i => partner[i] === null || (SAME[bare(flat[i].word)] ?? bare(flat[i].word)) !== bare(heard[partner[i]].text));
    if (!odd.length && !between.length && !edge.length) return;
    const all = [...js, ...between, ...edge].sort((x, y) => x - y);
    differs.push({
      line: line.id, text: line.words.join(' '), heard: all.map(j => heard[j].text).join(' '),
      words: odd.map(i => ({ text: flat[i].word, heard: partner[i] === null ? null : heard[partner[i]].text, at: r2(at[i]) })),
      from: lyrics[l].at[0], to: lyrics[l].end,
    });
  });
  return { lyrics, differs, placed };
}

const LINE_TEXT = ['Egill', ...LINE_WORDS].join(' ');
function words() {
  const song = JSON.parse(fs.readFileSync(JSON_FILE, 'utf8'));
  if (!song.sections) throw new Error('run --seed first');
  const text = fs.readFileSync(path.join(LAG, 'texti.txt'), 'utf8');
  const scribe = JSON.parse(fs.readFileSync(path.join(LAG, 'ord-scribe.json'), 'utf8')).words;
  const { lyrics, differs, placed } = lyricsOf(text, scribe);
  for (const line of lyrics) {
    const part = song.sections.find(s => s.id === line.section);
    if (!part) throw new Error(`${line.id}: no section ${line.section}`);
    if (line.at[0] < part.from - 0.05 || line.end > part.to + 0.05) throw new Error(`${line.id} (${line.at[0]}..${line.end}) is outside ${part.id} (${part.from}..${part.to})`);
    console.log(`${line.id.padEnd(10)} ${line.words.map((word, k) => `${word}@${line.at[k]}`).join(' ')}  (ends ${line.end})`);
  }
  // one source of truth: the nine shown chorus lines are the lyric's own entries
  const chorus = lyrics.filter(line => line.words.join(' ') === LINE_TEXT);
  if (chorus.length !== SHOWN_LINES.length) throw new Error(`the chorus line comes ${chorus.length} times in the lyric`);
  const line = { sung: chorus.map(entry => entry.at), ends: chorus.map(entry => entry.end) };
  if (song.line && JSON.stringify(song.line) !== JSON.stringify(line)) console.log(`NOTE: \`line\` changes:\n  was ${JSON.stringify(song.line)}\n  now ${JSON.stringify(line)}`);
  Object.assign(song, { lyrics, line });
  song.about = { ...song.about, text: ABOUT };
  fs.writeFileSync(JSON_FILE, jsonOf(song));
  fs.writeFileSync(MODULE, moduleOf(fs.readFileSync(JSON_FILE, 'utf8')));
  console.log(`\n${lyrics.length} lines, ${lyrics.reduce((sum, entry) => sum + entry.words.length, 0)} words; wrote song.json and ${path.relative(ROOT, MODULE)}`);
  console.log(`\nwords the recogniser gave no time (${placed.length}):`);
  for (const p of placed) console.log(`  ${p.line.padEnd(10)} "${p.word}" at ${p.at}: ${p.how}`);
  console.log(`\nlines the recogniser heard otherwise (${differs.length}):`);
  for (const d of differs) console.log(`  ${d.line.padEnd(10)} ${d.from}-${d.to}  text "${d.text}"  heard "${d.heard}"`);
  // for the report and the owner's page (git-ignored, beside the word times)
  fs.writeFileSync(path.join(LAG, 'heyrt-annad.json'), `${JSON.stringify({ differs, placed }, null, 1)}\n`);
  console.log(`wrote ${path.relative(ROOT, path.join(LAG, 'heyrt-annad.json'))}`);
}

const ABOUT = 'Risaeðlu-skógur, the owner\'s own song (made by him with Suno on 2026-12-07, his own lyrics), as the ride back plays it: unchanged, only its level set in the player (`level`, to the festival song\'s -16 LUFS). `bars` are the seconds of its bar lines, measured one by one by tools/ferdin-song.mjs --measure (`fit.medianMs`: the median distance of a line from the nearest onset; `phase`: which beat is beat 1). `sections` are the sung spans of qa/remake/ferdin/lag/kaflar.json with the bar line before each; `line` the nine chorus lines "Egill fer í gegnum skóginn", the start of each of their five words and when the last one ends; `lyrics` every sung line of the lyric as the screen writes it (as sung; Egill, og and Einn skuggarisi spelled so), a start second for each of its words and the line\'s end, laid against the word times by tools/ferdin-song.mjs --words (the one source of the words\' times: `line` is read from it); `held` the long "skóginn" of the last chorus. Read it through chapters/ferdin-score.js.';

/** 44.1 kHz mono halved to 22.05 kHz, the rate theme-tempo analyses at (pairs averaged: a gentle low-pass first). */
const halved = x => Float32Array.from({ length: x.length >> 1 }, (_, i) => (x[2 * i] + x[2 * i + 1]) / 2);

function measure(phasePick) {
  const song = JSON.parse(fs.readFileSync(JSON_FILE, 'utf8'));
  if (!song.sections) throw new Error('run --seed first');
  const tempo = JSON.parse(fs.readFileSync(path.join(LAG, 'risaedlu-skogur.json'), 'utf8'));
  const [mono] = decode(MP3, 1);
  const seconds = r2(mono.length / SR);
  const { curve, rate } = onsetCurve(halved(mono), SR / 2);
  const low = onsetCurve(halved(lowpassed(mono, 150)), SR / 2).curve;
  const beat = 60 / tempo.bpm;
  const earliest = tempo.beatOffset % beat;

  // the four ways to count beat 1: each walked, scored by the low-band onset energy on its bar lines, and by how many of the song's
  // landmarks (each section's first sung word, each shown chorus line's sung name) sit on or just before one of its bar lines
  // (a pickup of a short word or two before beat 1, as "í gegnum", is common here: so only the landmarks count, not every phrase)
  const phrases = [...new Set([...song.sections.filter(part => !['intro', 'outro'].includes(part.id)).map(part => part.from), ...song.line.sung.map(line => line[0])])].sort((a, b) => a - b);
  const walks = [0, 1, 2, 3].map(k => {
    const bars = barLines(curve, rate, { bpm: tempo.bpm, beatOffset: tempo.beatOffset, first: earliest + k * beat, end: seconds });
    const lowScore = bars.reduce((sum, at) => sum + Math.max(0, peakNear(low, rate, at)), 0) / bars.length;
    const onBar = phrases.filter(at => bars.some(line => at - line > -0.25 && at - line < 0.15)).length;
    return { k, bars, low: r3(lowScore), onBar };
  });
  const byLow = [...walks].sort((a, b) => b.low - a.low);
  console.log('phase  first   low-band score  landmarks on or just before a bar line (of ' + phrases.length + ')');
  for (const walk of walks) console.log(`  ${walk.k}    ${walk.bars[0].toFixed(3)}  ${walk.low.toFixed(3).padStart(8)}        ${walk.onBar}`);
  const lead = byLow[0].low / Math.max(1e-9, byLow[1].low);
  console.log(`tool's pick: ${byLow[0].k} (${((lead - 1) * 100).toFixed(1)} % above the next)${phasePick != null ? `; by ear: ${phasePick}` : ''}`);
  const chosen = walks[phasePick ?? byLow[0].k];
  const bars = chosen.bars;

  // fit: each bar line's distance from the nearest onset the hatid analysis finds
  const found = onsets(mono);
  const dist = bars.map(at => found.reduce((best, t) => Math.min(best, Math.abs(t - at)), Infinity) * 1000).sort((a, b) => a - b);
  const medianMs = r2(dist[dist.length >> 1]);
  const gaps = bars.slice(1).map((at, i) => at - bars[i]);
  console.log(`${bars.length} bar lines, ${bars[0]}..${bars.at(-1)} s; bar ${r3(Math.min(...gaps))}..${r3(Math.max(...gaps))} s; median fit ${medianMs} ms, 90th ${r2(dist[Math.floor(dist.length * 0.9)])} ms`);

  // the last note: the last onset of the outro that starts something loud (within 24 dB of the outro's loudest 50 ms)
  const win = Math.round(0.05 * SR);
  const rmsAt = t => { const a = Math.max(0, Math.round(t * SR)); let s = 0; for (let i = a; i < Math.min(mono.length, a + win); i++) s += mono[i] * mono[i]; return Math.sqrt(s / win); };
  const outro = song.sections.find(part => part.id === 'outro').from;
  let loudest = 0;
  for (let t = outro; t < seconds - 0.05; t += 0.05) loudest = Math.max(loudest, rmsAt(t));
  const strong = found.filter(t => t > outro && rmsAt(t) > loudest * 10 ** (-24 / 20) && rmsAt(t) > rmsAt(t - 0.1) * 1.4);
  const lastNote = r3(strong.at(-1));
  console.log(`outro onsets that start something loud: ${strong.map(r2).join(' ')}; last note ${lastNote} s`);
  const tail = []; for (let t = Math.floor(outro); t < seconds; t += 1) tail.push(`${t}:${(20 * Math.log10(rmsAt(t) / loudest + 1e-9)).toFixed(0)}`);
  console.log(`outro level by second (dB under its loudest): ${tail.join(' ')}`);

  const loudness = ebur128(MP3);
  const key = measureKey(halved(mono), SR / 2);
  console.log(`loudness ${loudness.lufs} LUFS, true peak ${loudness.truePeak} dBTP; key measured ${key.name} (r ${key.r.toFixed(2)}, ${key.agreeing}/12 agree)`);

  Object.assign(song, {
    md5: md5(MP3),
    seconds,
    loudness: { lufs: loudness.lufs, truePeak: loudness.truePeak },
    level: r3(10 ** ((FESTIVAL_LUFS - loudness.lufs) / 20)),
    bars,
    sections: song.sections.map(part => ({ id: part.id, from: part.from, to: part.to, bar: part.id === 'intro' ? 0 : barOf(bars, part.from) })),
    lastNote,
  });
  song.about = { ...song.about, fit: { medianMs, onsets: 'analyze.mjs onsets() of the mono mix' }, phase: { pick: chosen.k, byEar: phasePick != null, lowScores: walks.map(walk => walk.low), landmarksOnBar: walks.map(walk => walk.onBar), landmarks: phrases.length } };
  for (const part of song.sections) console.log(`  ${part.id.padEnd(8)} first word ${String(part.from).padStart(6)}  bar ${String(part.bar).padStart(3)} at ${bars[part.bar]}  (${r3(part.from - bars[part.bar])} s before the word)`);
  fs.writeFileSync(JSON_FILE, jsonOf(song));
}

/** qa/.../click.mp3: the song with a soft click on every beat and a bell on every bar line. */
function click() {
  const song = JSON.parse(fs.readFileSync(JSON_FILE, 'utf8'));
  const [L, R] = decode(MP3, 2);
  const add = (at, make, length) => { const a = Math.round(at * SR); for (let i = 0; i < length && a + i < L.length; i++) { const v = make(i / SR); L[a + i] += v; R[a + i] += v; } };
  const tick = t => 0.25 * Math.sin(2 * Math.PI * 2000 * t) * Math.exp(-t / 0.008);
  const bell = t => 0.3 * (Math.sin(2 * Math.PI * 1320 * t) + 0.5 * Math.sin(2 * Math.PI * 2640 * t)) * Math.exp(-t / 0.12);
  const { bars } = song;
  for (let i = 0; i < bars.length; i++) {
    const length = i + 1 < bars.length ? bars[i + 1] - bars[i] : bars[i] - bars[i - 1];
    add(bars[i], bell, Math.round(0.6 * SR));
    for (let b = 1; b < 4; b++) add(bars[i] + (b * length) / 4, tick, Math.round(0.05 * SR));
  }
  const wav = path.join(LAG, 'click.wav');
  writeWav(wav, L, R);
  encodeMp3(wav, path.join(LAG, 'click.mp3'));
  fs.rmSync(wav);
  console.log(`wrote ${path.relative(ROOT, path.join(LAG, 'click.mp3'))}`);
}

/**
 * qa/remake/ferdin/butur1/index.html: the chorus line as the game draws it (createLine), driven by lineAt(audio.currentTime) over
 * the game's mp3 at the game's level; nine buttons jump to 2 s before each sung line; "Taktsmellur" adds a soft click on every
 * beat and a bell on every bar line, scheduled from BARS against the player's second (so it holds through seeking and pausing).
 * Everything it shows is read from the game's modules at load, so it never goes stale after song.json changes.
 */
function page() {
  const out = path.join(ROOT, 'qa/remake/ferdin/butur1');
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'index.html'), PAGE);
  console.log(`wrote ${path.relative(ROOT, path.join(out, 'index.html'))}: http://localhost:4370/qa/remake/ferdin/butur1/index.html`);
}

const PAGE = `<!DOCTYPE html>
<html lang="is">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Viðlagið: lýsast orðin á réttum tíma?</title>
<link rel="stylesheet" href="/remake/style.css">
<style>
  html { background: radial-gradient(ellipse at 50% 0%, #1d2b5c 0%, #0d1530 60%, #070b1c 100%) fixed #0d1530; }
  html, body { height: auto; min-height: 100%; overflow: auto; color: #e8ecff; }
  body { margin: 0; padding: 28px 24px 40px; box-sizing: border-box; background: transparent; }
  main { max-width: 1100px; margin: 0 auto; display: flex; flex-direction: column; gap: 22px; }
  h1 { margin: 0; font-size: 26px; font-weight: 800; }
  audio { width: 100%; }
  .svid { display: flex; align-items: center; justify-content: center; min-height: 26vh; border-radius: 18px; background: rgba(4, 8, 24, 0.45); overflow: hidden; }
  .takkar { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
  .takkar button { font: inherit; font-size: 18px; font-weight: 800; min-width: 74px; padding: 8px 12px; border-radius: 12px; border: 2px solid #3d4f8f; background: #18234d; color: #e8ecff; cursor: pointer; line-height: 1.1; }
  .takkar button small { display: block; font-size: 13px; font-weight: 600; opacity: 0.75; }
  .takkar button:hover { border-color: #ffe9a8; }
  label.smellur { display: inline-flex; gap: 10px; align-items: center; font-size: 18px; font-weight: 700; cursor: pointer; }
  label.smellur input { width: 22px; height: 22px; }
  .maeling, .klukka { margin: 0; font-size: 15px; color: #aab4dc; }
  .klukka { font-variant-numeric: tabular-nums; }
</style>
</head>
<body>
<main>
  <h1>Viðlagið: lýsast orðin á réttum tíma?</h1>
  <audio id="lag" controls preload="auto" src="/remake/assets/audio/ferdin/risaedlu-skogur.mp3"></audio>
  <div class="svid" id="svid"></div>
  <p class="klukka" id="klukka">0,0 s</p>
  <div class="takkar" id="takkar"></div>
  <label class="smellur"><input type="checkbox" id="smellur"> Taktsmellur</label>
  <p class="maeling" id="maeling"></p>
</main>
<script type="module">
import { SONG } from '/remake/chapters/ferdin-song.js';
import { BARS, BEATS_PER_BAR } from '/remake/chapters/ferdin-score.js';
import { lineAt, createLine } from '/remake/chapters/ferdin-words.js';

const komma = (x, digits = 1) => x.toFixed(digits).replace('.', ',').replace('-', '\\u2212');
const audio = document.getElementById('lag');
audio.volume = Math.min(1, SONG.level); // as loud as the game will play it
const line = createLine(document);
document.getElementById('svid').append(line.element);
document.getElementById('maeling').textContent =
  \`Mældur hljóðstyrkur \${komma(SONG.loudness.lufs)} LUFS (spilað á \${komma(SONG.level, 3)}) · \${BARS.length} taktar\`;

const takkar = document.getElementById('takkar');
SONG.line.sung.forEach((words, n) => {
  const at = Math.max(0, words[0] - 2);
  const button = document.createElement('button');
  button.type = 'button';
  button.innerHTML = \`\${n + 1}<small>\${komma(at)} s</small>\`;
  button.addEventListener('click', () => { audio.currentTime = at; audio.play(); });
  takkar.append(button);
});

const klukka = document.getElementById('klukka');
(function draw() {
  const t = audio.currentTime;
  line.set(lineAt(t));
  klukka.textContent = \`\${komma(t)} s\`;
  requestAnimationFrame(draw);
})();

// Taktsmellur: every beat of every measured bar (a bar's length split in four), a bell on the bar line
const BEATS = [];
BARS.forEach((at, i) => {
  const length = i + 1 < BARS.length ? BARS[i + 1] - at : at - BARS[i - 1];
  for (let b = 0; b < BEATS_PER_BAR; b++) BEATS.push({ at: at + (b * length) / BEATS_PER_BAR, bell: b === 0 });
});
const smellur = document.getElementById('smellur');
let ctx = null, next = 0, playing = [];
const AHEAD = 0.12; // s of the song scheduled ahead
function hush() {
  for (const node of playing) { try { node.stop(); } catch {} }
  playing = [];
  next = BEATS.findIndex(beat => beat.at >= audio.currentTime);
  if (next < 0) next = BEATS.length;
}
function sound(when, bell) {
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.frequency.value = bell ? 1320 : 2000;
  const peak = bell ? 0.35 : 0.12, length = bell ? 0.5 : 0.05;
  gain.gain.setValueAtTime(0, when);
  gain.gain.linearRampToValueAtTime(peak, when + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(when);
  osc.stop(when + length + 0.02);
  osc.onended = () => { playing = playing.filter(node => node !== osc); };
  playing.push(osc);
}
function tick() {
  if (smellur.checked && ctx && !audio.paused && !audio.seeking) {
    const t = audio.currentTime, now = ctx.currentTime, rate = audio.playbackRate || 1;
    while (next < BEATS.length && BEATS[next].at < t + AHEAD) {
      const beat = BEATS[next++];
      if (beat.at >= t - 0.02) sound(now + Math.max(0, beat.at - t) / rate, beat.bell);
    }
  }
}
setInterval(tick, 25);
smellur.addEventListener('change', () => {
  if (smellur.checked && !ctx) ctx = new AudioContext();
  ctx?.resume();
  hush();
});
for (const type of ['seeking', 'seeked', 'pause', 'play']) audio.addEventListener(type, hush);
</script>
</body>
</html>
`;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.includes('--seed')) seed();
  else if (args.includes('--measure')) {
    const at = args.indexOf('--phase');
    const phase = at >= 0 ? Number(args[at + 1]) : null;
    if (phase != null && ![0, 1, 2, 3].includes(phase)) throw new Error('--phase takes 0, 1, 2 or 3');
    measure(phase);
  } else if (args.includes('--words')) words();
  else if (args.includes('--click')) click();
  else if (args.includes('--page')) page();
  else {
    const json = fs.readFileSync(JSON_FILE, 'utf8');
    if (args.includes('--check')) {
      const same = fs.existsSync(MODULE) && fs.readFileSync(MODULE, 'utf8') === moduleOf(json) && json === jsonOf(JSON.parse(json));
      console.log(same ? 'chapters/ferdin-song.js is song.json' : 'chapters/ferdin-song.js is NOT song.json: run without --check');
      process.exit(same ? 0 : 1);
    }
    fs.writeFileSync(MODULE, moduleOf(json));
    console.log(`wrote ${path.relative(ROOT, MODULE)}`);
  }
}

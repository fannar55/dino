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
//   node remake/tools/ferdin-song.mjs --click        qa/remake/ferdin/lag/click.mp3: the song with a click on every beat, a bell on
//                                                    every bar line (to hear whether the bell is on beat 1)
//   node remake/tools/ferdin-song.mjs                writes chapters/ferdin-song.js from song.json
//   node remake/tools/ferdin-song.mjs --check        writes nothing: says whether module and file agree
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

const ORDER = ['about', 'name', 'src', 'md5', 'seconds', 'bpm', 'beatsPerBar', 'keyName', 'loudness', 'level', 'bars', 'sections', 'line', 'held', 'liftHead', 'lastNote'];
const ordered = song => Object.fromEntries([...ORDER.filter(key => key in song), ...Object.keys(song).filter(key => !ORDER.includes(key))].map(key => [key, song[key]]));
const r3 = x => Math.round(x * 1000) / 1000;
const r2 = x => Math.round(x * 100) / 100;
const md5 = file => crypto.createHash('md5').update(fs.readFileSync(file)).digest('hex');
const plain = word => word.toLowerCase().replace(/[.,!?„“"]/g, '');

/** JSON with arrays of numbers kept on one line. */
export function jsonOf(song) {
  const text = JSON.stringify(ordered(song), null, 2);
  return `${text.replace(/\[\s+([-\d.,\s]+?)\s+\]/g, (_, inner) => `[${inner.split(/,\s*/).join(', ')}]`)}\n`;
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

const ABOUT = 'Risaeðlu-skógur, the owner\'s own song (made by him with Suno on 2026-12-07, his own lyrics), as the ride back plays it: unchanged, only its level set in the player (`level`, to the festival song\'s -16 LUFS). `bars` are the seconds of its bar lines, measured one by one by tools/ferdin-song.mjs --measure (`fit.medianMs`: the median distance of a line from the nearest onset; `phase`: which beat is beat 1). `sections` are the sung spans of qa/remake/ferdin/lag/kaflar.json with the bar line before each; `line` the nine shown chorus lines "Egill fer í gegnum skóginn", the start of each of their five words and when the last one ends; `held` the long "skóginn" of the last chorus (not a shown line). Read it through chapters/ferdin-score.js.';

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

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.includes('--seed')) seed();
  else if (args.includes('--measure')) {
    const at = args.indexOf('--phase');
    const phase = at >= 0 ? Number(args[at + 1]) : null;
    if (phase != null && ![0, 1, 2, 3].includes(phase)) throw new Error('--phase takes 0, 1, 2 or 3');
    measure(phase);
  } else if (args.includes('--click')) click();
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

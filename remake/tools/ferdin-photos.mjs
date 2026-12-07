#!/usr/bin/env node
// Ferðin til baka's photographs (spec §4): honest captures of the game itself, a few candidates for each of the ride's 22 slots
// (chapters/ferdin-photos.js), from which the owner picks one a slot on a sheet. What Egill did comes first: he finds the glow flowers,
// catches the fish, sits on Þórseðla's head, flies up the fall, leads the animals' choir and calls in the cloud.
//
//   node remake/tools/ferdin-photos.mjs --sheets [--only <stop>,<stop>] [--keep]
//        captures every candidate with tools/capture.mjs at 800x600 (`chapter=<chapter>&t=<t>` and its own `query`; the page's text
//        overlays, the caption among them, are hidden by capture's --eval, the picture is the game's) into
//        qa/remake/ferdin/butur2/<stop>/<id>.png, and writes qa/remake/ferdin/butur2/index.html, the owner's sheet: a stop a row,
//        under each slot the words sung while it is the newest, a pick a slot, „Vista val“ downloads myndir-val.json.
//        --keep leaves a capture that is already there.
//   node remake/tools/ferdin-photos.mjs --page        only the sheet, from the captures there
//   node remake/tools/ferdin-photos.mjs --install <myndir-val.json> [--to <dir>]
//        writes the 22 <id>.webp (800x600, ffmpeg libwebp -quality 84) and SOURCES.md (each picture's chapter and second) into
//        remake/assets/ferdin/, or into --to (a dry run under qa/). Refuses unless every slot has a candidate that exists, and no
//        candidate fills two slots of a stop.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PHOTOS, SLOTS, riseAt, goneAt } from '../chapters/ferdin-photos.js';
import { STOPS } from '../chapters/ferdin-stops.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SHEETS = path.join(ROOT, 'qa/remake/ferdin/butur2');
const ASSETS = path.join(ROOT, 'remake/assets/ferdin');
const SIZE = '800x600';
// The page's text and buttons over the picture: hidden for the photograph (the 3D picture is untouched).
const HIDE = "for (const id of ['caption','choices','tray','journal-button','star-slots','journal-badge','journal-flights','forrit-lina']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; }";

/** The candidates, a stop at a time: { id, chapter, t, query?, what } (what: the owner's note, Icelandic). */
export const CANDIDATES = {
  gramedla: [
    { id: 'gramedla-a', chapter: 'kafli6', t: 290, what: 'Kallið í skýinu: Egill og Mosi kalla, og gullið ljós kviknar í þokunni þar sem hún svarar.' },
    { id: 'gramedla-h', chapter: 'kafli6', t: 342, what: 'Grameðla birtist sem ljós skuggi í gullnu þokunni.' },
    { id: 'gramedla-c', chapter: 'kafli6', t: 362, what: 'Grameðla stígur út úr skýinu, Egill á baki Mosa.' },
    { id: 'gramedla-d', chapter: 'kafli6', t: 374, what: 'Grameðla og Mosi hittast, Egill á baki Mosa.' },
    { id: 'gramedla-e', chapter: 'kafli6', t: 422, what: 'Egill situr á hausnum á Grameðlu í sólarlaginu.' },
    { id: 'gramedla-f', chapter: 'kafli6', t: 434, what: 'Grameðla ber Egil upp á toppinn, Mosi með.' },
    { id: 'gramedla-g', chapter: 'kafli6', t: 38, what: 'Kortið: leiðin á fjallið teiknast. Passar við „Ég held á korti“.' },
  ],
  sloedla: [
    { id: 'sloedla-a', chapter: 'kafli5', t: 150, what: 'Slóeðla gægist feimin upp úr sefinu. Passar við „eitthvað stórt sé að vakna“.' },
    { id: 'sloedla-i', chapter: 'kafli5', t: 376, what: 'Tónleikarnir: ljósflugur, tunglið með nátthúfu og Slóeðla í tjörninni. Passar við „Við hlæjum hátt“.' },
    { id: 'sloedla-c', chapter: 'kafli5', t: 340, what: 'Dýrakórinn syngur lagið hennar: froskarnir.' },
    { id: 'sloedla-d', chapter: 'kafli5', t: 394, what: 'Tónleikarnir um kvöldið: Slóeðla spilar í tjörninni og ljósið glitrar.' },
    { id: 'sloedla-e', chapter: 'kafli5', t: 316, what: 'Slóeðla úti í tjörninni, nærmynd.' },
    { id: 'sloedla-f', chapter: 'kafli5', t: 448, what: 'Mosi og Egill við tjörnina á tónleikunum.' },
    { id: 'sloedla-g', chapter: 'kafli5', t: 484, what: 'Dýrin syngja með í sólarlaginu og nóturnar glitra.' },
    { id: 'sloedla-h', chapter: 'kafli5', t: 146, what: 'Mosi og Egill við tjörnina þar sem Slóeðla felur sig.' },
  ],
  sporin: [
    { id: 'sporin-a', chapter: 'kafli6', t: 182, what: 'Fyrsta risasporið í skýinu, Mosi stígur í það (kafli 6). Passar við „Stærri en okkar fætur“.' },
    { id: 'sporin-b', chapter: 'kafli6', t: 202, what: 'Risaspor glitrar þar sem Egill fann það (kafli 6).' },
    { id: 'sporin-c', chapter: 'kafli6', t: 218, what: 'Egill telur risasporin: tvö (kafli 6).' },
    { id: 'sporin-d', chapter: 'kafli6', t: 226, what: 'Mosi í risasporinu, skýið þykknar (kafli 6).' },
    { id: 'sporin-e', chapter: 'kafli6', t: 230, what: 'Risaspor með vatni í, Mosi heldur áfram (kafli 6).' },
    { id: 'sporin-f', chapter: 'kafli2', t: 50, what: 'Fyrsta sporið á Fenjaslóðinni, fullt af vatni (kafli 2). Passar við „Sérðu spor í moldinni?“.' },
    { id: 'sporin-g', chapter: 'kafli2', t: 54, what: 'Egill telur: eitt! (kafli 2).' },
  ],
  flugedla: [
    { id: 'flugedla-a', chapter: 'kafli4', t: 274, what: 'Egill flýgur á Flugeðlu upp fossinn. Passar við „enginn snýr við núna“.' },
    { id: 'flugedla-b', chapter: 'kafli4', t: 278, what: 'Upp með fossinum, fuglarnir í berginu.' },
    { id: 'flugedla-c', chapter: 'kafli4', t: 250, what: 'Egill á baki Flugeðlu í gljúfrinu, nærmynd. Passar við „höldum fast“.' },
    { id: 'flugedla-i', chapter: 'kafli4', t: 166, what: 'Egill kominn á bakið á Flugeðlu, nærmynd.' },
    { id: 'flugedla-e', chapter: 'kafli4', t: 94, what: 'Egill býr til vindinn fyrir Flugeðlu á hvíta trénu (gula ljósið), Mosi undir.' },
    { id: 'flugedla-j', chapter: 'kafli4', t: 298, what: 'Flugeðla og Egill fljúga yfir dalinn, fjöllin bak við.' },
    { id: 'flugedla-g', chapter: 'kafli4', t: 182, what: 'Flugeðla ber Egil eftir ánni.' },
    { id: 'flugedla-k', chapter: 'kafli4', t: 310, what: 'Flugeðla ber Egil fram af gljúfrinu.' },
  ],
  thorsedla: [
    { id: 'thorsedla-a', chapter: 'kafli3', t: 78, what: 'Þórseðla leggur hausinn alla leið niður til Egils, sem heldur á beri.' },
    { id: 'thorsedla-h', chapter: 'kafli3', t: 70, what: 'Egill heldur á beri og hausinn hennar kemur niður til hans.' },
    { id: 'thorsedla-c', chapter: 'kafli3', t: 114, what: 'Hún lyftir hausnum með Egil á honum. Passar við „lyftir haus“ (sæti 1).' },
    { id: 'thorsedla-d', chapter: 'kafli3', t: 122, what: 'Egill situr á hausnum á Þórseðlu, hátt uppi.' },
    { id: 'thorsedla-e', chapter: 'kafli3', t: 162, what: 'Egill á hausnum hennar lítur yfir Fenið.' },
    { id: 'thorsedla-f', chapter: 'kafli3', t: 210, what: 'Þórseðla, Egill á hausnum og Mosi við tjörnina.' },
    { id: 'thorsedla-g', chapter: 'kafli3', t: 34, what: 'Egill með körfuna af rauðum berjum, Þórseðla bak við.' },
  ],
  uggedla: [
    { id: 'uggedla-a', chapter: 'kafli2', t: 86, what: 'Mosi og Egill hjá sporunum í moldinni á Fenjaslóðinni. Passar við „Sérðu spor í moldinni?“ (sæti 1).' },
    { id: 'uggedla-b', chapter: 'kafli2', t: 74, what: 'Egill telur sporin: eitt þeirra glitrar. Passar við „Sérðu spor í moldinni?“ (sæti 1).' },
    { id: 'uggedla-c', chapter: 'kafli2', t: 122, what: 'Stórt litríkt segl rís upp úr sefinu.' },
    { id: 'uggedla-d', chapter: 'kafli2', t: 134, what: 'Uggeðla lyftir hausnum upp úr sefinu.' },
    { id: 'uggedla-h', chapter: 'kafli2', t: 202, what: 'Veiðin: Uggeðla grípur stóran fisk, Egill og Mosi á bakkanum.' },
    { id: 'uggedla-f', chapter: 'kafli2', t: 278, what: 'Egill á baki Uggeðlu, við seglið.' },
    { id: 'uggedla-g', chapter: 'kafli2', t: 298, what: 'Uggeðla syndir með Egil eftir síkinu, Mosi veður með.' },
  ],
  kambedla: [
    { id: 'kambedla-a', chapter: 'kafli1', t: 314, what: 'Egill finnur glóblóm: það lýsir í grasinu fyrir framan hann.' },
    { id: 'kambedla-b', chapter: 'kafli1', t: 316, what: 'Glóblómið og fiðrildið hjá Agli.' },
    { id: 'kambedla-c', chapter: 'kafli1', t: 294, what: 'Egill hittir Kambeðlu.' },
    { id: 'kambedla-d', chapter: 'kafli1', t: 290, what: 'Egill gengur til Kambeðlu í Burknalautinni.' },
    { id: 'kambedla-e', chapter: 'kafli1', t: 354, what: 'Plöturnar hennar lýsa aftur, ein af annarri.' },
    { id: 'kambedla-f', chapter: 'kafli1', t: 362, what: 'Allar plöturnar lýsa og Egill stendur hjá henni.' },
    { id: 'kambedla-h', chapter: 'kafli1', t: 330, what: 'Egill kemur með glóblómin til Kambeðlu.' },
  ],
  mosi: [
    { id: 'mosi-a', chapter: 'kafli1', t: 46, what: 'Mosi kemur til Egils í rjóðrinu: þeir hittast í fyrsta sinn.' },
    { id: 'mosi-b', chapter: 'kafli1', t: 50, what: 'Mosi og Egill í rjóðrinu, fyrsti fundurinn.' },
    { id: 'mosi-c', chapter: 'kafli1', t: 58, what: 'Mosi lítur á Egil í rjóðrinu, nærmynd.' },
    { id: 'mosi-d', chapter: 'kafli1', t: 66, what: 'Mosi og Egill horfast í augu í rjóðrinu.' },
    { id: 'mosi-e', chapter: 'kafli1', t: 86, what: 'Fiðrildið sest á hornið á Mosa og Egill horfir á.' },
    { id: 'mosi-f', chapter: 'kafli1', t: 106, what: 'Mosi og Egill í rjóðrinu, Mosi segir frá hátíðinni.' },
    { id: 'mosi-g', chapter: 'kafli1', t: 238, what: 'Egill í hnakknum á baki Mosa.' },
  ],
  allir: [
    { id: 'allir-hopmynd', file: 'allir/hopmynd.png', chapter: 'hatid', t: null, what: 'Hópmyndin: allir á fjallstoppinum í veislunni (tekin í hátíðinni, búti 6).' },
  ],
};

// The song's lines as texti.txt has them ("Egill" for "Ey-yitl"), each from its first sung word (qa/remake/ferdin/lag/ord-scribe.json).
export const LYRICS = [
  [14.4, 'Egill fer inn í skóg'], [17.3, 'með sokka fulla af sandi'], [20.9, 'Ég held á korti, þú á steini'],
  [23.6, 'og hjartað slær svo vandræðalega'], [28.7, 'Milli trjánna heyrist glamur'], [31.2, 'eins og eitthvað stórt sé að vakna'],
  [35.1, 'Við hlæjum hátt, en öll erum við'], [38.7, 'með augun víð af forvitni'],
  [43.3, 'Sérðu spor í moldinni?'], [44.4, 'Stærri en okkar fætur'], [45.9, 'Við stöðvumst, en förum samt'], [49.7, 'því leiðin kallar hærra'],
  [57.0, 'Egill fer í gegnum skóginn'], [59.9, 'í gegnum skóginn fullan af risaeðlum'], [64.1, 'Egill fer í gegnum skóginn'],
  [67.0, 'og enginn snýr við núna'], [68.9, 'Við hlaupum áfram, höldum fast'], [71.5, 'þegar jörðin titrar undir'],
  [74.7, 'Egill fer í gegnum skóginn'], [77.6, 'í gegnum skóginn fullan af risaeðlum'],
  [84.7, 'Bak við runna blikar auga'], [86.6, 'og greinar sveiflast hægt'], [88.1, 'Ein skugga-risa lyftir haus'], [89.8, 'og andar yfir lyngið'],
  [91.9, 'Þú hvíslar: „Ekki hlaupa burt“'], [93.7, 'en þú ert samt á undan mér'], [95.6, 'Við stígum létt á rætur'], [97.0, 'og lærum að vera djörf'],
  [99.1, 'Sérðu spor í moldinni?'], [100.6, 'Stærri en okkar fætur'], [102.1, 'Við stöðvumst, en förum samt'], [105.8, 'því leiðin kallar hærra'],
  [113.4, 'Egill fer í gegnum skóginn'], [115.7, 'í gegnum skóginn fullan af risaeðlum'], [119.8, 'Egill fer í gegnum skóginn'],
  [122.6, 'og enginn snýr við núna'], [124.4, 'Við hlaupum áfram, höldum fast'], [127.0, 'þegar jörðin titrar undir'],
  [130.0, 'Egill fer í gegnum skóginn'], [132.6, 'í gegnum skóginn fullan af risaeðlum'],
  [137.3, 'Svo heyrirðu hljóð í fjarri'], [140.6, 'eins og tromma í djúpum bergi'], [143.2, 'En það er bara hjartað mitt'],
  [146.7, 'sem lærði loks að syngja'], [150.1, 'Og ef hún kemur nær í nótt'], [153.4, 'segjum við: „Komdu bara“'],
  [156.4, 'Við erum ekki smá lengur'], [159.7, 'við erum stormur í skógi'],
  [164.2, 'Egill fer í gegnum skóginn'], [166.5, 'í gegnum skóginn fullan af risaeðlum'], [170.5, 'Egill fer í gegnum skóginn'],
  [173.3, 'og enginn snýr við núna'], [175.1, 'Við hlaupum áfram, höldum fast'], [177.7, 'þegar jörðin titrar undir'],
  [180.6, 'Egill fer í gegnum skóginn'], [183.1, 'í gegnum skóginn fullan af risaeðlum'],
];
const LYRICS_END = 190.0; // the last word ends; the outro is wordless
const LINE_MAX = 4; // s: no line is sung longer (a line before a gap is over long before the next begins)

/** The lines sung while a photograph is the newest of its stop: from its rise to the next one's (or until it has sunk away). */
export function wordsFor(photo) {
  const from = riseAt(photo);
  const next = PHOTOS.find(p => p.stop === photo.stop && p.n === photo.n + 1);
  const to = next ? riseAt(next) : goneAt(photo);
  return LYRICS.filter(([at], i) => {
    const end = Math.min(at + LINE_MAX, i + 1 < LYRICS.length ? LYRICS[i + 1][0] : LYRICS_END);
    return at < to - 0.3 && end > from + 0.3;
  }).map(([, text]) => text);
}

const fileOf = (stop, candidate) => candidate.file ?? `${stop}/${candidate.id}.png`;
const queryOf = candidate => `chapter=${candidate.chapter}&t=${candidate.t}${candidate.query ? `&${candidate.query}` : ''}`;

/** Every slot's pick, checked: { '<stop>-<n>': candidate } or a thrown list of what is wrong. */
export function checkPicks(picks, candidates = CANDIDATES) {
  const wrong = [];
  const chosen = {};
  for (const photo of PHOTOS) {
    const id = picks[photo.id];
    const candidate = (candidates[photo.stop] ?? []).find(c => c.id === id);
    if (!id) wrong.push(`${photo.id}: no pick`);
    else if (!candidate) wrong.push(`${photo.id}: ${id} is not one of ${photo.stop}'s candidates`);
    else chosen[photo.id] = candidate;
  }
  for (const stop of Object.keys(SLOTS)) {
    const ids = PHOTOS.filter(p => p.stop === stop).map(p => picks[p.id]).filter(Boolean);
    if (new Set(ids).size !== ids.length) wrong.push(`${stop}: one candidate fills two slots`);
  }
  if (wrong.length) throw new Error(`myndir-val.json will not do:\n  ${wrong.join('\n  ')}`);
  return chosen;
}

function capture(only, keep) {
  for (const [stop, list] of Object.entries(CANDIDATES)) {
    if (only && !only.includes(stop)) continue;
    const todo = list.filter(c => !c.file && !(keep && fs.existsSync(path.join(SHEETS, fileOf(stop, c)))));
    if (!todo.length) continue;
    const args = ['remake/tools/capture.mjs', '--out', `qa/remake/ferdin/butur2/${stop}`, '--size', SIZE, '--timeout', '900', '--settle', '600', '--eval', HIDE];
    for (const c of todo) args.push('--shot', `${c.id}=${queryOf(c)}`);
    console.log(`${stop}: ${todo.length} captures`);
    const run = spawnSync(process.execPath, args, { cwd: ROOT, stdio: 'inherit' });
    if (run.status !== 0) console.warn(`${stop}: capture.mjs exited ${run.status} (see qa/remake/ferdin/butur2/${stop}/report.json)`);
  }
}

const komma = (x, digits = 1) => x.toFixed(digits).replace('.', ',');
const CHAPTER_NAMES = { kafli1: 'Kafli 1', kafli2: 'Kafli 2', kafli3: 'Kafli 3', kafli4: 'Kafli 4', kafli5: 'Kafli 5', kafli6: 'Kafli 6', hatid: 'Hátíðin' };
const STOP_TITLES = { sporin: 'Sporin', mosi: 'Mosi', allir: 'Allir saman' };
const STOP_NOTES = {
  sporin: 'Hér eru spor úr báðum köflum: risasporin sex í skýinu (kafli 6) og fyrsta sporið á Fenjaslóðinni (kafli 2). Veldu tvær.',
  mosi: 'Ein stór mynd í miðjunni.',
  allir: 'Hópmyndin úr veislunni. Hún er þegar valin.',
  uggedla: 'Sporin tíu passa við „Sérðu spor í moldinni?“ á fyrstu myndinni.',
  thorsedla: '„Ein skugga-risa lyftir haus“ er sungið meðan fyrsta myndin er uppi.',
};

/** The sheet's data: a stop a row, each slot with its rise, its words, and the candidates with their files. */
export function sheetData() {
  return STOPS.filter(stop => SLOTS[stop.id]).map(stop => ({
    id: stop.id,
    title: stop.name ?? STOP_TITLES[stop.id],
    from: komma(stop.from), to: komma(stop.to),
    note: STOP_NOTES[stop.id] ?? '',
    slots: PHOTOS.filter(p => p.stop === stop.id).map(p => ({ id: p.id, n: p.n, rise: komma(riseAt(p)), side: p.side, words: wordsFor(p) })),
    candidates: CANDIDATES[stop.id].map(c => ({
      id: c.id, chapter: c.chapter, t: c.t, query: c.query ?? null, what: c.what,
      label: `${CHAPTER_NAMES[c.chapter] ?? c.chapter}${c.t == null ? '' : `, ${komma(c.t)} s`}`,
      src: `./${fileOf(stop.id, c)}`, there: fs.existsSync(path.join(SHEETS, fileOf(stop.id, c))),
    })),
  }));
}

function page() {
  fs.mkdirSync(SHEETS, { recursive: true });
  const data = sheetData();
  fs.writeFileSync(path.join(SHEETS, 'index.html'), PAGE.replace('__DATA__', JSON.stringify(data).replace(/</g, '\\u003c')));
  const missing = data.flatMap(stop => stop.candidates.filter(c => !c.there).map(c => c.id));
  console.log(`wrote qa/remake/ferdin/butur2/index.html: http://localhost:4370/qa/remake/ferdin/butur2/index.html${missing.length ? ` (no capture yet: ${missing.join(', ')})` : ''}`);
}

const PAGE = `<!DOCTYPE html>
<html lang="is">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ferðin til baka: myndirnar</title>
<link rel="stylesheet" href="/remake/style.css">
<style>
  html { background: radial-gradient(ellipse at 50% 0%, #1d2b5c 0%, #0d1530 60%, #070b1c 100%) fixed #0d1530; }
  html, body { height: auto; min-height: 100%; overflow: auto; color: #e8ecff; }
  body { margin: 0; padding: 28px 20px 120px; box-sizing: border-box; background: transparent; }
  main { max-width: 1240px; margin: 0 auto; display: flex; flex-direction: column; gap: 34px; }
  h1 { margin: 0; font-size: 28px; font-weight: 800; }
  .inngangur { margin: 6px 0 0; font-size: 17px; color: #c3cbef; max-width: 60em; }
  section.stopp { border-radius: 18px; background: rgba(4, 8, 24, 0.45); padding: 18px 18px 20px; display: flex; flex-direction: column; gap: 14px; }
  section.stopp h2 { margin: 0; font-size: 24px; font-weight: 800; display: flex; gap: 12px; align-items: baseline; flex-wrap: wrap; }
  section.stopp h2 small { font-size: 15px; font-weight: 600; color: #aab4dc; }
  .athugasemd { margin: 0; font-size: 15px; color: #ffe9a8; }
  .saeti { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 12px; }
  .saeti .sae { border: 2px dashed #3d4f8f; border-radius: 14px; padding: 10px 12px; display: flex; flex-direction: column; gap: 6px; background: rgba(24, 35, 77, 0.5); }
  .saeti .sae.fullt { border: 2px solid #ffd45e; }
  .saeti .sae b { font-size: 17px; }
  .saeti .sae b small { font-weight: 600; color: #aab4dc; font-size: 13px; }
  .saeti .ord { margin: 0; white-space: pre-line; font-style: italic; font-size: 15px; color: #dfe5ff; line-height: 1.35; }
  .saeti .valid { font-size: 14px; color: #aab4dc; display: flex; gap: 8px; align-items: center; min-height: 48px; }
  .saeti .valid img { width: 64px; height: 48px; object-fit: cover; border-radius: 6px; }
  .tillogur { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; }
  .tillaga { position: relative; border-radius: 14px; border: 3px solid transparent; background: #121a3b; padding: 6px 6px 10px; display: flex; flex-direction: column; gap: 6px; }
  .tillaga.valin { border-color: #ffd45e; box-shadow: 0 0 0 3px rgba(255, 212, 94, 0.25); }
  .tillaga img { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 9px; cursor: zoom-in; display: block; background: #070b1c; }
  .tillaga .merki { position: absolute; top: 12px; left: 12px; background: #ffd45e; color: #1a1300; font-weight: 800; font-size: 18px; border-radius: 999px; padding: 4px 12px; display: none; }
  .tillaga.valin .merki { display: block; }
  .tillaga p { margin: 0 4px; font-size: 14px; line-height: 1.35; }
  .tillaga .hvar { color: #aab4dc; font-size: 13px; }
  .tillaga .takkar { display: flex; gap: 8px; margin: 2px 4px 0; flex-wrap: wrap; }
  .tillaga button { font: inherit; font-size: 16px; font-weight: 800; padding: 7px 12px; border-radius: 10px; border: 2px solid #3d4f8f; background: #18234d; color: #e8ecff; cursor: pointer; }
  .tillaga button:hover { border-color: #ffe9a8; }
  .tillaga button.a { background: #ffd45e; border-color: #ffd45e; color: #1a1300; }
  .stor .tillaga img { aspect-ratio: 4 / 3; }
  .slaa { position: sticky; bottom: 0; margin: 0 -20px; padding: 14px 20px; background: rgba(7, 11, 28, 0.92); display: flex; gap: 16px; align-items: center; flex-wrap: wrap; }
  .slaa button { font: inherit; font-size: 20px; font-weight: 800; padding: 10px 22px; border-radius: 14px; border: none; background: #ffd45e; color: #1a1300; cursor: pointer; }
  .slaa span { font-size: 16px; color: #c3cbef; }
  .stort { position: fixed; inset: 0; background: rgba(3, 5, 14, 0.92); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 20px; z-index: 10; cursor: zoom-out; }
  .stort[hidden] { display: none; }
  .stort img { max-width: 100%; max-height: 82vh; border-radius: 10px; }
  .stort p { margin: 0; font-size: 17px; max-width: 800px; text-align: center; }
  .vantar { aspect-ratio: 4 / 3; border-radius: 9px; background: #070b1c; display: flex; align-items: center; justify-content: center; color: #aab4dc; }
  @media (max-width: 640px) { body { padding: 18px 10px 120px; } .tillogur { grid-template-columns: 1fr 1fr; gap: 8px; } .tillaga p { font-size: 13px; } .tillaga button { font-size: 15px; padding: 6px 9px; } }
</style>
</head>
<body>
<main>
  <div>
    <h1>Ferðin til baka: myndirnar</h1>
    <p class="inngangur">Myndirnar sem rísa við hvert stopp. Veldu eina mynd í hvert sæti: ýttu á „Sæti 1“, „Sæti 2“ eða „Sæti 3“ undir myndinni. Undir hverju sæti eru orðin sem eru sungin meðan myndin kemur. Ýttu á mynd til að sjá hana stóra. Ýttu svo á „Vista val“.</p>
  </div>
  <div id="stoppin"></div>
  <div class="slaa"><button type="button" id="vista">Vista val</button><span id="staða"></span></div>
</main>
<div class="stort" id="stort" hidden><img id="stort-mynd" alt=""><p id="stort-texti"></p></div>
<script>
const STOPS = __DATA__;
const KEY = 'ferdin-myndir-val';
const picks = Object.assign({}, JSON.parse(localStorage.getItem(KEY) || '{}'));
for (const stop of STOPS) if (stop.id === 'allir') picks['allir-1'] = stop.candidates[0].id;
const save = () => localStorage.setItem(KEY, JSON.stringify(picks));
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const stort = document.getElementById('stort');
stort.addEventListener('click', () => { stort.hidden = true; });
addEventListener('keydown', ev => { if (ev.key === 'Escape') stort.hidden = true; });
const total = STOPS.reduce((n, stop) => n + stop.slots.length, 0);

function draw() {
  const root = document.getElementById('stoppin');
  root.replaceChildren();
  for (const stop of STOPS) {
    const section = el('section', { className: 'stopp' + (stop.slots.length === 1 ? ' stor' : '') });
    section.append(el('h2', {}, stop.title, el('small', { textContent: stop.from + '–' + stop.to + ' s' })));
    if (stop.note) section.append(el('p', { className: 'athugasemd', textContent: stop.note }));
    const saeti = el('div', { className: 'saeti' });
    for (const slot of stop.slots) {
      const picked = stop.candidates.find(c => c.id === picks[slot.id]);
      const label = stop.slots.length === 1 ? 'Stóra myndin' : 'Sæti ' + slot.n;
      const box = el('div', { className: 'sae' + (picked ? ' fullt' : '') },
        el('b', {}, label + ' ', el('small', { textContent: 'rís á ' + slot.rise + ' s' })),
        el('p', { className: 'ord', textContent: slot.words.length ? slot.words.join('\\n') : '(ekkert sungið)' }),
        el('div', { className: 'valid' }, ...(picked ? [el('img', { src: picked.src, alt: '' }), picked.label] : ['Ekkert valið enn'])));
      saeti.append(box);
    }
    section.append(saeti);
    const grid = el('div', { className: 'tillogur' });
    for (const c of stop.candidates) {
      const slotsOf = stop.slots.filter(s => picks[s.id] === c.id);
      const card = el('div', { className: 'tillaga' + (slotsOf.length ? ' valin' : '') });
      card.append(el('span', { className: 'merki', textContent: slotsOf.map(s => stop.slots.length === 1 ? 'Valin' : 'Sæti ' + s.n).join(', ') }));
      const img = c.there ? el('img', { src: c.src, alt: c.what, loading: 'lazy' }) : el('div', { className: 'vantar', textContent: 'Mynd vantar' });
      img.addEventListener('click', () => {
        document.getElementById('stort-mynd').src = c.src;
        document.getElementById('stort-texti').textContent = c.what + ' (' + c.label + ')';
        stort.hidden = false;
      });
      card.append(img, el('p', { textContent: c.what }), el('p', { className: 'hvar', textContent: c.label }));
      if (stop.id !== 'allir') {
        const buttons = el('div', { className: 'takkar' });
        for (const slot of stop.slots) {
          const on = picks[slot.id] === c.id;
          const b = el('button', { type: 'button', className: on ? 'a' : '', textContent: stop.slots.length === 1 ? (on ? 'Valin' : 'Velja') : 'Sæti ' + slot.n });
          b.addEventListener('click', () => {
            if (on) delete picks[slot.id];
            else {
              for (const other of stop.slots) if (picks[other.id] === c.id) delete picks[other.id]; // one candidate, one slot
              picks[slot.id] = c.id;
            }
            save(); draw();
          });
          buttons.append(b);
        }
        card.append(buttons);
      }
      grid.append(card);
    }
    section.append(grid);
    root.append(section);
  }
  const done = STOPS.reduce((n, stop) => n + stop.slots.filter(s => picks[s.id]).length, 0);
  document.getElementById('staða').textContent = done + ' af ' + total + ' sætum valin' + (done === total ? '. Allt komið!' : '');
}

document.getElementById('vista').addEventListener('click', () => {
  const out = {};
  const heimildir = {};
  for (const stop of STOPS) for (const slot of stop.slots) {
    const c = stop.candidates.find(x => x.id === picks[slot.id]);
    if (!c) continue;
    out[slot.id] = c.id;
    heimildir[slot.id] = { chapter: c.chapter, t: c.t, query: c.query, file: 'qa/remake/ferdin/butur2/' + c.src.slice(2), what: c.what };
  }
  out.heimildir = heimildir;
  out.vistad = new Date().toISOString();
  const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
  const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'myndir-val.json' });
  document.body.append(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});
draw();
</script>
</body>
</html>
`;

function install(file, to) {
  const picks = JSON.parse(fs.readFileSync(file, 'utf8'));
  const chosen = checkPicks(picks);
  const out = path.resolve(ROOT, to ?? ASSETS);
  fs.mkdirSync(out, { recursive: true });
  const rows = [];
  for (const photo of PHOTOS) {
    const candidate = chosen[photo.id];
    const source = path.join(SHEETS, fileOf(photo.stop, candidate));
    if (!fs.existsSync(source)) throw new Error(`${photo.id}: ${path.relative(ROOT, source)} is not there`);
    const target = path.join(out, photo.file);
    const run = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', source, '-vf', 'scale=800:600:flags=lanczos', '-c:v', 'libwebp', '-quality', '84', target], { stdio: 'inherit' });
    if (run.status !== 0) throw new Error(`${photo.id}: ffmpeg exited ${run.status}`);
    rows.push(`| ${photo.id} | ${candidate.id} | ${candidate.chapter} | ${candidate.t == null ? '' : `${candidate.t} s`}${candidate.query ? ` (${candidate.query})` : ''} | ${candidate.what} |`);
  }
  fs.writeFileSync(path.join(out, 'SOURCES.md'), `# Ferðin til baka: the photographs

Captures of the game itself (remake/tools/capture.mjs at ${SIZE}, \`?chapter=<chapter>&t=<second>\`, the page's text overlays hidden),
picked by the owner on the sheet of remake/tools/ferdin-photos.mjs and installed with \`--install\`: 800x600 WebP, libwebp quality 84.
\`allir-1\` is the festival's group photograph (hopmynd.png, taken when the party was built).

| Slot | Candidate | Chapter | Second | What it shows |
|---|---|---|---|---|
${rows.join('\n')}
`);
  console.log(`wrote ${PHOTOS.length} pictures and SOURCES.md into ${path.relative(ROOT, out).replace(/\\/g, '/')}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const value = flag => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined);
  if (args.includes('--install')) install(value('--install'), value('--to'));
  else if (args.includes('--sheets')) { capture(value('--only')?.split(','), args.includes('--keep')); page(); }
  else if (args.includes('--page')) page();
  else console.log('node remake/tools/ferdin-photos.mjs --sheets [--only <stop>,...] [--keep] | --page | --install <myndir-val.json> [--to <dir>]');
}

# Ferðin til baka Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the six-second stub after Stjörnuhátíðin with the credits ride: Egill rises through the festival's night sky past the six constellations in the journey's reverse order, each friend bowing while photographs from her chapter rise, locked to the owner's sung song "Risaeðlu-skógur" (205.84 s), ending in "Framhald…" on the song's last note and the seventh star's two tones.

**Architecture:** One scene, `ride(s, c, hand)` in `chapters/ferdin-ride.js`, which the festival calls through `chapters/hatid-ride.js` and the book's tile plays alone (`chapters/ferdin.js`, as `veisla.js`). It plays the song with `engine/audio/song.js` and every frame hands the song's second to pure functions: the measured bar map (`ferdin-song.js`, read through `ferdin-score.js`), the stops (`ferdin-stops.js`), the photographs (`ferdin-photos.js`) and the chorus line (`ferdin-words.js`); so `?t=`, a pause and the tile give the same picture at the same second. The sky, the constellations, the moon, the seventh star and everyone on the top are the festival's own objects, handed over in `hand`; names, photographs, the chorus line and "Framhald…" are one DOM overlay (transform and opacity only).

**Tech Stack:** three.js (`dist/vendor/three.module.js`), the remake engine (scene scheduler, director, actors, `audio/song.js`, `night-sky.js`, `constellations.js`, `moon-face.js`), the festival's chapter files, node test runner with `tests/chapter-harness.mjs` (`playUnattended`), CDP capture tools (`capture.mjs`, `chapter-video.mjs`), ffmpeg, `tools/theme-tempo.mjs` and `tools/hatid-lag/lib/` for measuring.

**Spec:** `docs/superpowers/specs/2026-11-23-ferdin-til-baka-design.md` (Icelandic; the binding authority, as the owner approved it 2026-12-07). The festival's plan, `2026-11-23-stjornuhatidin.md`, is the model of the process; its ledger is `C:/Risaeðla/geymsla/dino-hatid/.superpowers/sdd/hatid/progress.md` (the hand-over: `task-18-report.md` and the note of 2026-11-28 08:26).

## Global Constraints

- Branch `ferdin` from main, worktree `C:/Risaeðla/dino-ferdin`, dev server port 4370 (launch entry `ferdin` in `C:/Risaeðla/.claude/launch.json`: `node C:/Risaeðla/dino-ferdin/remake/tools/serve.mjs --port 4370`). The owner gets localhost links only.
- Builder subagents build chunk by chunk, commit WIP at least every 20 minutes and write a one-line note per step in `.superpowers/sdd/ferdin/progress.md`. Every chunk ends by showing the owner what its last step names and stopping for his yes. No reviewer agents.
- While adjusting: change, show, ask. No bench, no whole suite, no re-recorded video and no two-size still set per tweak. STYLE.md §11 is measured and `npm run test:remake` run once, in Task 10. Two capture sizes (1280x800 and 800x1280) only in Task 5 (the chorus line's place, spec §5) and Task 10.
- No art drawn by Claude: every photograph is a capture of the game itself (`capture.mjs`) or the festival's `hopmynd.png`. No new models.
- Never scale a bone. Every bow reuses a clip or a move the owner has approved (the table in Task 6); a pose is laid by turning bones or setting a clip's time.
- No new voice lines and no text-to-speech. Nobody speaks in the ride. Never print, log or write any API key. The song is never sent to any outside service: every measurement runs locally (ffmpeg, node).
- The song's file goes into git only after the owner has confirmed his Suno plan allows publishing (spec §12; asked at chunk 1's stop). Until then `remake/assets/audio/ferdin/risaedlu-skogur.mp3` sits untracked in the worktree: stage by path, never `git add -A` or a folder. Measurements, word times and raw captures stay under `qa/` (ignored); only the song, `CREDITS.md`, the beat map (`song.json`, `ferdin-song.js`) and the chosen photographs are committed.
- Everything that moves is a pure function of the song's second. No tap does anything; no target is aimed and no `s.onTap` is asked for. The ride saves nothing.
- Child-facing text is exactly: the six names `Grameðla`, `Slóeðla`, `Flugeðla`, `Þórseðla`, `Uggeðla`, `Kambeðla`; the line `Egill fer í gegnum skóginn` (never "Ey-yitl"); `Framhald…` (U+2026). Game typeface (Nunito), captions' rules of STYLE.md §10.
- Every file keeps its own line endings (`.gitattributes * -text`): `git ls-files --eol <file>` before editing, `git diff --stat` before each commit. Every file this plan touches is LF; `remake/main.js` is CRLF and is not touched.
- Never touch `design/` or `dist/` (reading `dist/vendor` aside). Main's checkout holds another session's uncommitted files (`remake/assets/audio/hals/`, `remake/assets/audio/lines.json`, `voices-made.json`): never touch, stage or copy them.
- Ask the owner before any merge, push or download. Deploy only on his own word. Never a bare `git stash`. Nothing is deleted permanently.
- Everything said to the owner is Icelandic, short and plain; plans, code comments and commit messages are English.
- Tests are lean and child-facing. One file: `node --import ./remake/tests/setup.mjs --test --test-reporter=tap remake/tests/<file>.test.mjs` from the repo root.
- Budget (Task 10 only), `tablet` preset, both sizes: GPU median ≤ 6.0 ms (`__benchmark(120)`), ≤ 100 draw calls, ≤ 250k triangles. At most one of the six friends is off the top at a time; the last stop's constellations dance as lines, without models.

## Review Focus

1. **The tab is hidden or the book opened mid-song.** The song's position and the ride's second must stop together and go on together, and the word lit afterwards is the word being sung. Pinned in Task 5 (the harness's `pauses`).
2. **The tile opened before the festival was seen.** The tile is a "?" and plays nothing; `?chapter=ferdin` typed on a save without `hatid` plays the ride and leaves the save byte for byte as it was. Pinned in Task 9.
3. **A photograph's file is missing or fails to decode.** That frame never rises (no empty white frame), nothing throws, and "Framhald…" comes at the same second. Pinned in Task 4.
4. **An upright tablet (800x1280).** The chorus line fits on one line and never meets a name, a photograph or Egill. Pinned in Task 5 (`layoutOf` at aspects 1.6 and 0.625) and seen in its stills.
5. **The ride entered at `?t=` in the middle of a stop** (a bow half done, photographs already up, a word half sung). The frame is the one playback shows at that second, with that stop's photographs loaded. Pinned in Task 5 and again with the real bows in Task 6.

## File Structure

| File | Responsibility |
| --- | --- |
| `remake/tools/ferdin-song.mjs` (new) | Measures the bar lines of the file the game plays, writes the beat map and its module, the judging page, the two tones. |
| `remake/assets/audio/ferdin/risaedlu-skogur.mp3` (untracked until the owner's yes), `song.json`, `CREDITS.md`, `seventh-two.mp3` | The song as recorded, its beat map, its credit, the seventh star's two last tones. |
| `remake/chapters/ferdin-song.js` (generated), `ferdin-score.js` | The beat map as a module; the song's clock, pure. |
| `remake/chapters/ferdin-words.js` | The chorus line: when it shows, which word is lit; its element. |
| `remake/chapters/ferdin-stops.js` | The eleven stops, the sky's ladder, the names, the bows. |
| `remake/chapters/ferdin-photos.js`, `remake/assets/ferdin/*.webp`, `remake/tools/ferdin-photos.mjs` | The 22 slots, the screen's map, loading and unloading; the pictures; the sheets and the install. |
| `remake/chapters/ferdin-ride.js`, `ferdin.js`; `hatid-ride.js`, `hatid.js` (modify) | The scene; the tile's chapter; the hook; `lifted` becomes the tile. |
| `remake/chapters/hatid-seventh.js`, `hatid-dance.js`, `hatid-band.js`, `remake/engine/audio/sfx.js`, `remake/engine/book/videos.js`, `remake/style.css` (modify, add-only) | The star set from the ride; `rigOf`, `lay` and the fish exported; the sample `seventhTwo`; the tile; the overlay's rules. |
| `remake/tests/ferdin-song.test.mjs`, `ferdin-stops.test.mjs`, `ferdin-photos.test.mjs`, `ferdin.test.mjs` (new); `hatid.test.mjs`, `book.test.mjs`, `sfx.test.mjs` (modify) | Tests per unit. |

**Rulings where the spec is silent or meets the code as built** (each is told to the owner at the stop named):
- **The song starts when `ride` takes over, not as his feet leave the ground** (spec §6, amended to this on 2026-12-07 and told to the owner with the plan). As built, `ride` is called after the nine-second lift, four spoken lines and 1.5 s more (`hatid.js:1087-1114`), and `asLifted` stands him at `SEVENTH.height`; starting it earlier would lay the song under spoken lines and make the tile differ from the festival. The intro is the way up from there. Shown in chunk 5.
- **A stop starts on the bar line before its section's first sung word** (spec §2's rule; its table was amended to it on 2026-12-07). Chorus 1 ends at 82.08 and verse 2 starts at 84.74, so Flugeðla's stop runs about 27 s and Þórseðla's about 15. A bar line up to 0.25 s after a first word counts as before it (the word times are good to 0.1-0.3 s).
- **The beat map is two files beside the spec's list:** `ferdin-song.js` is generated (as `hatid-song.js`) and `ferdin-score.js` holds the helpers. `song.json` is the one place a time is tuned: the tool measures only `bars` and never overwrites `line`, `held` or `lastNote`.
- **No tool measured a bar map before** (`theme-tempo.mjs` fits one tempo; `hatid-lag/measure.mjs` needs stems). `ferdin-song.mjs` builds one on `onsetCurve` (Task 1).
- **The constellations are traced drawings** (`constellation-figures.js`), not live skeletons; they move with `place`, `set` and `follow`. Whether the friend's model stands in hers is spec §12's open question: `STOP_LOOK`, decided on chunk 3's stills.
- **The seventh star is a sprite 46 m from Egill's place on the top, already 10 degrees across, blinking on its own clock** (`hatid-seventh.js:31,64-68`): he would rise through it. It gets an add-only setter the ride drives (Task 5).
- **Mosi has no wave** (only `idle` and `walk`; the festival's Task 18 ruling). At his stop he does the party's "Hendur upp!" (`moveOf('mosi', 'up', n)`: his head and horn up) and looks up at Egill. Told in chunk 4.
- **The chorus line is lit nine times and no tenth:** the held "skóginn" (183.82-189.04) belongs to the line that is not shown; the line stands dim through it while the constellations shine.
- **Þórseðla's stop (about 14 s) is a short one** (photographs two bars apart). **Mosi's stop shows no name** (the spec lists what is seen there; asked in chunk 3). **Reduced motion:** photographs and names fade in place and Egill does not bob; nothing else changes. **The tile ends as `veisla` does:** "Aftur" and "Hætta" over the black.
- **All 22 pictures are stored 800x600** (`hopmynd.png` is scaled down); the three big ones are only drawn bigger.

## Chunk 1: The song in the game

### Task 1: Worktree, the song's file and credit, the beat map measured bar by bar

**Files:**
- Create: `remake/tools/ferdin-song.mjs`, `remake/assets/audio/ferdin/song.json`, `remake/assets/audio/ferdin/CREDITS.md`, `remake/chapters/ferdin-song.js` (written by the tool), `remake/chapters/ferdin-score.js`
- Place, untracked: `remake/assets/audio/ferdin/risaedlu-skogur.mp3`
- Modify: `C:/Risaeðla/.claude/launch.json` (entry `ferdin`, port 4370)
- Test: `remake/tests/ferdin-song.test.mjs`

**Interfaces:**
- Consumes: `onsetCurve(samples, sampleRate)`, `measureKey` (`tools/theme-tempo.mjs`); `SR`, `decode(file, channels)`, `ebur128(file)`, `writeWav`, `encodeMp3` (`tools/hatid-lag/lib/io.mjs`); `lowpassed`, `onsets` (`tools/hatid-lag/lib/analyze.mjs`); `tools/hatid-song.mjs` as the model of writing a module and of `--check`; main's `qa/remake/ferdin/lag/` (`risaedlu-skogur.mp3`, `kaflar.json`, `ord-scribe.json`, `texti.txt`, `risaedlu-skogur.json`: bpm 134.923, beatOffset 0.6753).
- Produces:
  - `ferdin-song.mjs`: `--measure` decodes the game's mp3 and writes `bars` (and `about.fit.medianMs`, the median distance of a bar line from the nearest strong onset; `loudness`, `md5`, `seconds`) into `song.json`, keeping every other field; `--phase <0..3>` picks which beat is beat 1 by ear over the tool's own pick (the phase whose bar lines carry the most onset energy under 150 Hz; all four scores printed); `--seed` fills `sections`, `line`, `held` from `kaflar.json` and `ord-scribe.json` once (refuses if `line` is there); no flag writes `ferdin-song.js` from `song.json`; `--check` writes nothing and says whether module and file agree. `barLines(curve, rate, { bpm, beatOffset })` → seconds of every bar line: walked bar by bar, each line set where the onset curve stacks best within ±70 ms of where the last two bars put it.
  - `song.json` / `export const SONG`: `{ about, name: 'Risaeðlu-skógur', src: 'risaedlu-skogur.mp3', md5, seconds: 205.84, bpm, beatsPerBar: 4, keyName: { root: 'D', mode: 'major' }, loudness: { lufs, truePeak }, level, bars: [seconds], sections: [{ id, from, to, bar }], line: { sung: [[5 seconds] x 9], ends: [9 seconds] }, held: { from: 183.82, to: 189.04 }, liftHead: 88.70, lastNote }`. Section ids are `kaflar.json`'s: `intro`, `verse1a`, `verse1b`, `pre1`, `chorus1`, `verse2`, `pre2`, `chorus2`, `bridge`, `chorus3`, `outro`; `from`/`to` its first and last sung second; `bar` the index of the bar line before `from` (the 0.25 s rule above; `intro`: 0). `level = 10 ** ((-16.0 - loudness.lufs) / 20)`: the one number that sets it as loud as the festival's song (-16.0 LUFS). `lastNote`: the onset of the last note in the outro, measured.
  - `ferdin-score.js` (pure, reads `SONG`): `SECONDS`, `BARS`, `BEATS_PER_BAR = 4`, `barAt(seconds)` (fractional; past the last line it runs on at the last bar's length), `secondsAtBar(bar)`, `barBefore(seconds)` → index, `pulseAt(seconds)` (1 on a beat, falling), `sectionOf(id)`, `sectionAt(seconds)` → `{ id, u }` | null, `FRAMHALD = { at: SONG.lastNote, seconds: 4 }`, `TONES = { at: Math.max(SECONDS, FRAMHALD.at + FRAMHALD.seconds) }`, `BLACK = 1.5`, `RIDE_SECONDS` (set in Task 8: `TONES.at` + the tones' length).

- [ ] **Step 1: Worktree.** The spec's text of 2026-12-07 and this plan are uncommitted in main's checkout: confirm with the controller that both are committed on main (those two paths only) before `git worktree add C:/Risaeðla/dino-ferdin -b ferdin main`; if not, stop and ask. Copy (never move) main's `qa/remake/ferdin/lag/` into the worktree's `qa/`, and the mp3 from there to `remake/assets/audio/ferdin/`. Add the launch entry; open `http://localhost:4370/remake/index.html`.
- [ ] **Step 2: Write the failing tests:**

```js
const FIRST = { verse1a: 14.44, verse1b: 28.66, pre1: 43.34, chorus1: 57.04, verse2: 84.74, pre2: 99.12, chorus2: 113.40, bridge: 137.30, chorus3: 164.18, outro: 190.90 };
test('the beat map is of the file the game plays: 205.84 s, its md5, about 4.6 MB', () => {
  const file = fs.readFileSync(new URL('../assets/audio/ferdin/risaedlu-skogur.mp3', import.meta.url));
  assert.equal(crypto.createHash('md5').update(file).digest('hex'), SONG.md5);
  assert.ok(file.length > 4.4e6 && file.length < 4.8e6);
  assert.ok(Math.abs(SONG.seconds - 205.84) < 0.05);
});
test('a bar line for every bar, measured one by one: rising, each within a tenth of 1.779 s, to the end of the song', () => {
  assert.ok(BARS[0] < 2.5 && SECONDS - BARS.at(-1) < 2.0 && BARS.length >= 110 && BARS.length <= 120);
  BARS.slice(1).forEach((at, i) => assert.ok(at - BARS[i] > 1.60 && at - BARS[i] < 1.96, `bar ${i}`));
  assert.ok(SONG.about.fit.medianMs <= 25, 'the lines sit on the onsets');
  assert.notEqual(new Set(BARS.slice(1).map((at, i) => (at - BARS[i]).toFixed(3))).size, 1, 'not one even grid');
});
test('eleven sections in the spec\'s order, each with the bar line before its first sung word', () => {
  assert.deepEqual(SONG.sections.map(part => part.id), ['intro', ...Object.keys(FIRST)]);
  for (const [id, word] of Object.entries(FIRST)) {
    const part = sectionOf(id);
    assert.ok(Math.abs(part.from - word) < 0.01);
    assert.ok(BARS[part.bar] <= word + 0.25 && word - BARS[part.bar] < 2.0, id);
  }
});
test('barAt and secondsAtBar are each other\'s inverse on every bar line and between', ...);
test('the level makes it as loud as the festival\'s song: -15.6 LUFS measured, so about 0.955', () => {
  assert.ok(Math.abs(SONG.loudness.lufs + 15.6) < 0.3);
  assert.ok(Math.abs(20 * Math.log10(SONG.level) - (-16.0 - SONG.loudness.lufs)) < 0.05);
});
test('the last note is in the outro, and the module is the file', ...); // 190.90 < lastNote < 205.84; ferdin-song.js deep-equals song.json; --check exits 0
```

- [ ] **Step 3:** Run `ferdin-song.test.mjs`; see it fail (`Cannot find module`). **Step 4:** Implement the tool and `ferdin-score.js`; `--seed`, `--measure`, then the plain run. Write `qa/remake/ferdin/lag/click.mp3` (the song with a click on every beat and a bell on every bar line) and listen to chorus 1 and the bridge: if the bell is not on beat 1, `--phase`. **Step 5:** Run; see it pass.
- [ ] **Step 6:** `CREDITS.md`: the song's name, that the game's owner made it with Suno on 2026-12-07 with his own lyrics, that the recording is unchanged and only its level is set in the player, and a line "publishing: awaiting the owner's confirmation" (Task 2's stop fills it). Commit everything but the mp3 ("ferðin: the song's beat map, measured bar by bar"); `git status` shows the mp3 untracked and nothing under `qa/`.

### Task 2: The chorus line, and the page where the owner judges it

**Files:**
- Create: `remake/chapters/ferdin-words.js`
- Modify: `remake/tools/ferdin-song.mjs` (`--page`), `remake/style.css` (`.ferdin`, `.ferdin-lina`)
- Test: `remake/tests/ferdin-song.test.mjs`

**Interfaces:**
- Consumes: Task 1; `tools/voice-pages.mjs` for the page's paper and type.
- Produces:
  - `LINE = ['Egill', 'fer', 'í', 'gegnum', 'skóginn']`; `CHORUSES = ['chorus1', 'chorus2', 'chorus3']`; `LINE_LOOK = { dim: 0.35, hold: 0.4, fade: 0.6 }`.
  - `lineAt(seconds)` → `{ level, lit: [5 x 0|1], sung }`: `level` 0 outside a chorus, 1 from its bar line (`BARS[section.bar]`) to its `to`, eased over `fade`; a word is lit from its second in `SONG.line.sung[n]` until `SONG.line.ends[n] + hold`; `sung` is how many times the line has begun (0 to 9).
  - `createLine(doc)` → `{ element, set(state), dispose() }`: one `div.ferdin-lina` with five `span`s, set only through opacity and transform; a lit word is full and warm (`#ffe9a8`), an unlit one `dim`. One line, never wrapping: `font-size: min(6.2vw, 11vh)`, weight 900 (first values; its place is Task 5's).
  - `--page` writes `qa/remake/ferdin/butur1/index.html`: the game's mp3 in a player, the line drawn by `createLine` and driven by `lineAt(audio.currentTime)` (the game's own module, imported), nine buttons that jump to 2 s before each time the line is sung, and a switch for the bar click.

- [ ] **Step 1: Write the failing tests:**

```js
const STARTS = [57.0, 64.1, 74.7, 113.4, 119.8, 130.0, 164.2, 170.5, 180.6]; // spec §6
test('the screen says Egill: the line is five words, and Ey-yitl is nowhere', () => {
  assert.deepEqual(LINE, ['Egill', 'fer', 'í', 'gegnum', 'skóginn']);
  assert.equal(createLine(fakeDoc()).element.textContent.replace(/\s+/g, ' ').trim(), 'Egill fer í gegnum skóginn');
});
test('the line is sung nine times, three a chorus, each within 0.35 s of the spec\'s second', () => {
  assert.equal(SONG.line.sung.length, 9);
  SONG.line.sung.forEach((words, n) => {
    assert.equal(words.length, 5);
    assert.ok(Math.abs(words[0] - STARTS[n]) <= 0.35, `line ${n + 1}`);
    assert.ok(words.every((at, i) => i === 0 || at >= words[i - 1]) && SONG.line.ends[n] > words[4]);
    assert.ok(CHORUSES.some(id => words[0] >= sectionOf(id).from - 0.01 && SONG.line.ends[n] <= sectionOf(id).to));
  });
});
test('it shows only in the three choruses', () => {
  for (const t of [0, 10, 30, 50, 90, 105, 150, 195, 205]) assert.equal(lineAt(t).level, 0, `${t} s`);
  for (const t of [60, 80, 116, 135, 167, 186]) assert.equal(lineAt(t).level, 1, `${t} s`);
});
test('it lights nine times, a word at a time as it is sung, and stands dim between and through the held note', () => {
  let rises = 0, was = 0;
  for (let t = 0; t < SECONDS; t += 1 / 30) { const now = lineAt(t).lit[0]; if (now && !was) rises++; was = now; }
  assert.equal(rises, 9);
  SONG.line.sung.forEach((words, n) => words.forEach((at, i) => {
    assert.equal(lineAt(at + 0.03).lit[i], 1);
    if (i > 0 && at - words[i - 1] > 0.1) assert.equal(lineAt(words[i - 1] + 0.03).lit[i], 0, 'not before its turn');
  }));
  for (const t of [62, 72, 127, 178, 184, 188.9]) assert.deepEqual(lineAt(t).lit, [0, 0, 0, 0, 0], `${t} s`);
});
```

- [ ] **Step 2:** Run; see them fail. **Step 3:** Implement. **Step 4:** Run; see them pass. **Step 5:** `node remake/tools/ferdin-song.mjs --page`; play it through once yourself. Commit: "ferðin: the chorus line and its judging page".
- [ ] **Step 6: Show the owner and stop.** `http://localhost:4370/qa/remake/ferdin/butur1/index.html`, with the measured loudness and the count of bars in one line. Ask, one at a time: (1) "Lýsast orðin á réttum tíma?" (a word he names as early or late is moved in `song.json` `line`, the plain tool run again, shown again); (2) "Leyfir Suno-áskriftin þín að lagið fari í opna repoið og á vefinn?" On his yes: fill the line in `CREDITS.md`, `git add remake/assets/audio/ferdin/risaedlu-skogur.mp3`, commit. On a no or no answer: the mp3 stays untracked, the build goes on, and nothing may be merged (Task 10). **Do not start chunk 3 before his yes on the line;** chunk 2 may run meanwhile.

## Chunk 2: The photographs

### Task 3: The stops as data, the 22 slots, and the sheets the owner picks from

**Files:**
- Create: `remake/chapters/ferdin-stops.js` (its data; the rest comes in Tasks 5-7), `remake/chapters/ferdin-photos.js` (its pure part), `remake/tools/ferdin-photos.mjs`
- Test: `remake/tests/ferdin-stops.test.mjs`, `remake/tests/ferdin-photos.test.mjs`

**Interfaces:**
- Consumes: Task 1; `FRIENDS` (`engine/scene/journal-data.js`: the journey's order and each hue); `remake/tools/capture.mjs` (`--shot name="chapter=<id>&t=<s>" --size 800x600`); each chapter's timeline (`chapter-video.mjs`'s `report.json`) for finding seconds; `tools/hatid-lag/page.mjs` for a page that saves a pick as a downloaded json; `C:/Risaeðla/geymsla/dino-hatid/qa/remake/hatid/butur6/hopmynd.png`.
- Produces:
  - `ORDER = ['gramedla', 'sloedla', 'flugedla', 'thorsedla', 'uggedla', 'kambedla']`. `STOPS = [{ id, section, kind, friend?, name?, from, to }]`: `upphaf`/`intro`/`start`; `gramedla`/`verse1a`; `sloedla`/`verse1b`; `sporin`/`pre1`/`tracks`; `flugedla`/`chorus1`; `thorsedla`/`verse2`; `uggedla`/`pre2`; `kambedla`/`chorus2`; `mosi`/`bridge`/`mosi`; `allir`/`chorus3`/`all`; `endir`/`outro`/`end` (the six friends' `kind` is `friend`, `name` the name from `FRIENDS`). `from` is `BARS[sectionOf(section).bar]` (0 for `upphaf`), `to` the next stop's `from` (`RIDE_SECONDS` for `endir`). `stopOf(id)`; `stopAt(seconds)` → `{ stop, index, bar (bars into it, fractional), bars }`.
  - `SLOTS` (bars after a stop's first bar line at which its photographs rise): `{ gramedla: [2, 4, 6], sloedla: [2, 4, 6], sporin: [0, 2], flugedla: [2, 6, 10], thorsedla: [2, 4, 6], uggedla: [0, 2, 4], kambedla: [2, 6, 10], mosi: [4], allir: [4] }`. `PHOTOS = [{ id: '<stop>-<n>', stop, n, side, big, file: '<id>.webp' }]`, 22: a friend's three `left`, `right`, `left`; `sporin`'s two, `mosi-1` and `allir-1` are `centre` and `big`. `riseAt(photo)` → `BARS[sectionOf(stop.section).bar + SLOTS[stop][n - 1]]`. `PHOTO = { rise: 0.8, away: 1.2, tilt: [-4, 3, -2] }` (seconds; degrees). `photosAt(seconds)` → `[{ id, level, u }]`, those on the screen: a photograph rises from below over `rise`, stays, and all of a stop's sink away over `away` ending at the stop's `to` (`allir-1` at the bar line before `SONG.held.from`).
  - `ferdin-photos.mjs`: `CANDIDATES = { <stop>: [{ id, chapter, t, query?, what }] }`, six to eight a stop, from `kafli6` (Grameðla), `kafli5` (Slóeðla), `kafli4` (Flugeðla), `kafli3` (Þórseðla), `kafli2` (Uggeðla, the ten prints among them), `kafli1` (Kambeðla; and Mosi: the first meeting in the clearing), `sporin` from both `kafli6` (the six giant prints) and `kafli2` (the first print), and `allir`: `hopmynd.png` alone. What Egill did comes first (spec §4: the glow flowers, the fish, her head, the fall, the choir, the call in the cloud). `--sheets` captures them at 800x600 into `qa/remake/ferdin/butur2/<stop>/` and writes `qa/remake/ferdin/butur2/index.html`: a stop a row, under each slot the words sung while it is up (typed from `texti.txt`, "Egill" for "Ey-yitl"), a pick per slot, "Vista val" saving `myndir-val.json`. `--install <myndir-val.json>` writes the 22 `remake/assets/ferdin/<id>.webp` (800x600, ffmpeg `libwebp -quality 84`) and `remake/assets/ferdin/SOURCES.md` (each picture's chapter and second).

- [ ] **Step 1: Write the failing tests:**

```js
const FIRST = { gramedla: 14.44, sloedla: 28.66, sporin: 43.34, flugedla: 57.04, thorsedla: 84.74, uggedla: 99.12, kambedla: 113.40, mosi: 137.30, allir: 164.18, endir: 190.90 };
test('the stops are the journey backwards, end to end, each from the bar line before its section\'s first word', () => {
  assert.deepEqual(STOPS.map(stop => stop.id), ['upphaf', 'gramedla', 'sloedla', 'sporin', 'flugedla', 'thorsedla', 'uggedla', 'kambedla', 'mosi', 'allir', 'endir']);
  assert.deepEqual(ORDER, FRIENDS.map(f => f.key).reverse());
  STOPS.reduce((at, stop) => { assert.equal(stop.from, at, stop.id); return stop.to; }, 0);
  for (const [id, word] of Object.entries(FIRST)) {
    const { from } = stopOf(id);
    assert.ok(BARS.includes(from) && from <= word + 0.25 && word - from < 2.0, id);
  }
  for (const id of ['gramedla', 'sloedla', 'uggedla']) assert.ok(stopOf(id).to - stopOf(id).from > 12 && stopOf(id).to - stopOf(id).from < 16.5, id); // spec §3: 14 s
  assert.ok(stopOf('flugedla').to - stopOf('flugedla').from > 24 && stopOf('mosi').to - stopOf('mosi').from > 25);
});
test('six names, a word each; the tracks, Mosi, all together, the start and the end have none', () => {
  assert.deepEqual(STOPS.filter(stop => stop.name).map(stop => stop.name), ['Grameðla', 'Slóeðla', 'Flugeðla', 'Þórseðla', 'Uggeðla', 'Kambeðla']);
});
test('22 photographs: three a friend, two of the tracks, one big for Mosi, one of everyone', () => {
  const count = id => PHOTOS.filter(photo => photo.stop === id).length;
  assert.equal(PHOTOS.length, 22);
  for (const friend of ORDER) { assert.equal(count(friend), 3); assert.deepEqual(PHOTOS.filter(p => p.stop === friend).map(p => p.side), ['left', 'right', 'left']); }
  assert.deepEqual([count('sporin'), count('mosi'), count('allir')], [2, 1, 1]);
  assert.ok(PHOTOS.filter(p => p.big).every(p => p.side === 'centre'));
});
test('each rises on the first beat of a bar: two bars apart in the short stops, four in Flugeðla\'s and Kambeðla\'s', () => {
  assert.deepEqual(SLOTS, { gramedla: [2, 4, 6], sloedla: [2, 4, 6], sporin: [0, 2], flugedla: [2, 6, 10], thorsedla: [2, 4, 6], uggedla: [0, 2, 4], kambedla: [2, 6, 10], mosi: [4], allir: [4] });
  for (const photo of PHOTOS) { const stop = stopOf(photo.stop); assert.ok(BARS.includes(riseAt(photo)) && riseAt(photo) >= stop.from && riseAt(photo) < stop.to - 3, photo.id); }
});
test('the pictures the spec ties to words are up on them, and all are gone as the next section takes over', () => {
  const up = (id, t) => photosAt(t).some(photo => photo.id === id && photo.level > 0.9);
  assert.ok(up('sporin-1', 45.0)); // „Sérðu spor í moldinni? Stærri en okkar fætur“ 43.34-45.92
  assert.ok(up('uggedla-1', 100.3)); // the ten prints on „Sérðu spor í moldinni?“ 99.12-100.40
  assert.ok(up('mosi-1', 146.0)); // „hjartað mitt sem lærði loks að syngja“ 143.16-149.82
  for (const stop of STOPS) assert.deepEqual(photosAt(stop.to + 0.01).filter(photo => PHOTOS.find(p => p.id === photo.id).stop === stop.id), []);
  assert.deepEqual(photosAt(SONG.held.from + 0.01), [], 'nothing hangs before the constellations on the held note');
});
```

- [ ] **Step 2:** Run both files; see them fail. **Step 3:** Implement the data and the pure functions. If a measured stop comes out a bar short, so that a slot of `SLOTS` fails its test, stop and tell the controller: the slots are not the builder's to move. **Step 4:** Run; see them pass. Commit: "ferðin: the stops and the 22 slots".
- [ ] **Step 5:** Fill `CANDIDATES` (find each second in the chapter's timeline; look at every capture: no caption, no start button, Egill in the picture where he can be), run `--sheets`, look at the page at both widths. Commit the tool.
- [ ] **Step 6: Show the owner and stop.** `http://localhost:4370/qa/remake/ferdin/butur2/index.html`. Ask: "Veldu eina mynd í hvert sæti og ýttu á Vista val." and say that the tracks' row holds both chapters' prints (spec §12). **Do not install before `myndir-val.json` is back.**

## Chunk 3: The grey ride, locked to the song

### Task 4: The picks installed, and the photographs on the screen

**Files:**
- Create: `remake/assets/ferdin/*.webp` (22, by `--install`), `remake/assets/ferdin/SOURCES.md`
- Modify: `remake/chapters/ferdin-photos.js`, `remake/style.css` (`.ferdin-mynd`)
- Test: `remake/tests/ferdin-photos.test.mjs`

**Interfaces:**
- Consumes: Task 3; the harness's fake document (`run.doc`, `tests/chapter-harness.mjs`).
- Produces:
  - `layoutOf(aspect)` → `{ line, name, photo: [r0, r1, r2], centre, egill }`, each `[x, y, w, h]` in fractions of the frame from its top left. Wide (aspect ≥ 1): `line [0.08, 0.80, 0.84, 0.14]`, `name [0.25, 0.05, 0.50, 0.13]`, `photo [[0.03, 0.22, 0.30, 0.36], [0.67, 0.22, 0.30, 0.36], [0.05, 0.30, 0.30, 0.36]]`, `centre [0.27, 0.20, 0.46, 0.552]`, `egill [0.38, 0.48, 0.24, 0.30]`. Upright: `line [0.04, 0.86, 0.92, 0.09]`, `name [0.10, 0.04, 0.80, 0.09]`, `photo [[0.03, 0.15, 0.44, 0.206], [0.53, 0.15, 0.44, 0.206], [0.05, 0.19, 0.44, 0.206]]`, `centre [0.06, 0.15, 0.88, 0.4125]`, `egill [0.27, 0.42, 0.46, 0.40]` (first values; a photograph is 4:3 at both).
  - `wanted(seconds)` → the ids of the stop now and the next. `createPhotos(doc, { base, aspect, reduced = false, load })` → `{ element, update(seconds), loaded() → [id], missing() → [id], dispose() }`: an `img` exists only for a `wanted` photograph (made and decoded when its stop becomes the next, removed when its stop is two behind); a white frame, its tilt and a soft shadow in CSS; it rises from under the frame's bottom edge into its rect, the third laid over the first. `load(url)` → a promise of a decoded image (a test's stand-in; the page's is `img.decode()`). A photograph whose load fails is `missing`: it is never drawn, a warning is logged once, and the rest go on. `update` at any second (a seek) asks for what that second wants at once.

- [ ] **Step 1: Write the failing tests:**

```js
test('every photograph the map names is there: 22 files, each 800x600', () => {
  for (const photo of PHOTOS) assert.deepEqual(webpSize(new URL(`../assets/ferdin/${photo.file}`, import.meta.url)), [800, 600], photo.id);
});
test('never more in memory than two stops need, from the first second to the last', async () => {
  const photos = createPhotos(fakeDoc(), { base: '', aspect: 1.6, load: async () => ({}) });
  for (let t = 0; t < RIDE_SECONDS; t += 0.5) {
    photos.update(t); await tick();
    assert.ok(photos.loaded().length <= 6, `${t} s`);
    assert.ok(photos.loaded().every(id => wanted(t).includes(id)), `${t} s`);
  }
});
test('a file that is missing leaves a gap and nothing else: no frame, no throw, the others rise', async () => { // Review Focus 3
  const photos = createPhotos(fakeDoc(), { base: '', aspect: 1.6, load: async url => { if (url.includes('sloedla-2')) throw new Error('404'); return {}; } });
  for (let t = 25; t < 45; t += 1 / 30) { photos.update(t); await tick(); }
  assert.deepEqual(photos.missing(), ['sloedla-2']);
  assert.equal(photos.element.querySelector('[data-photo="sloedla-2"]'), null);
  assert.ok(photos.element.querySelector('[data-photo="sloedla-3"]'));
});
test('a seek into a stop has that stop\'s photographs at once', ...); // update(70) on a new one: loaded() holds flugedla-1..3 after one tick
test('wide and upright: the line, the name and every photograph are inside the frame and none meets another\'s place or Egill\'s', () => { // Review Focus 4
  for (const aspect of [1.6, 0.625]) {
    const map = layoutOf(aspect);
    const apart = (a, b) => a[0] + a[2] <= b[0] || b[0] + b[2] <= a[0] || a[1] + a[3] <= b[1] || b[1] + b[3] <= a[1];
    for (const r of [map.line, map.name, ...map.photo, map.centre, map.egill]) assert.ok(r[0] >= 0.02 && r[1] >= 0.02 && r[0] + r[2] <= 0.98 && r[1] + r[3] <= 0.98);
    for (const r of [map.name, ...map.photo, map.centre, map.egill]) assert.ok(apart(map.line, r), `the line at ${aspect}`);
    for (const r of [...map.photo, map.centre]) assert.ok(apart(map.name, r), `the name at ${aspect}`);
    for (const r of map.photo.slice(0, 2)) assert.ok(apart(map.egill, r), `Egill at ${aspect}`);
    assert.ok(Math.abs(map.photo[0][2] * aspect / map.photo[0][3] - 4 / 3) < 0.02);
  }
});
```

- [ ] **Step 2:** `node remake/tools/ferdin-photos.mjs --install <his file>`; look at all 22. **Step 3:** Run; see the tests fail. **Step 4:** Implement. **Step 5:** Run; see them pass. Commit: "ferðin: the owner's 22 photographs and how they rise".

### Task 5: The whole ride in grey: the scene, the sky's ladder, the tile's chapter

**Files:**
- Create: `remake/chapters/ferdin-ride.js`, `remake/chapters/ferdin.js` (`export { lifted as chapter } from './hatid.js';`)
- Modify: `remake/chapters/ferdin-stops.js`, `remake/chapters/hatid-ride.js` (`export { ride } from './ferdin-ride.js';`, the stub and `RIDE_STUB` gone), `remake/chapters/hatid.js` (`lifted`; the moon's frame), `remake/chapters/hatid-seventh.js`, `remake/style.css` (`.ferdin-nafn`)
- Test: `remake/tests/ferdin.test.mjs`, `remake/tests/hatid.test.mjs`

**Interfaces:**
- Consumes: Tasks 1-4; `hand` (`hatid.js:1121` `handOf`: `egill`, `moth`, `mosi`, `top`, `sky`, `constellations`, `moon`, `seventh { azimuth, elevation, colour, point, star }`, `lifted { at, time }`); `asLifted`, `liftedState`, the `rise_above` pose of `liftCut` (`hatid.js:1183`: point specs as functions, `aerial: true`); `createSong` held with `world.sound.hold` as `hatid.js:1484-1492` holds the festival's; `constellations.place(key, { azimuth, elevation, span })`, `set(key, { drawn, level, breath })`; `c.moon.acts`, `moonPose`'s `tipHat` (`MOON_ACTS.tipHat` 2 s) and `moonPlaceAt` (`hatid-stage.js:894`) as the way the moon's place rides in its pose; `endCard`, `playStart`, `leaveShow` as `party` uses them; `playUnattended` (`pauses`, `aspect`, `reduced`, `seeking`, `savedWith`; `run.seen.said`, `run.soundLog`, `run.doc`).
- Produces:
  - `hatid-seventh.js`, add-only: `star.ride({ from, distance, degrees, level, time })`: the star `distance` m from `from` along `SKY.seventh`'s way, `degrees` across, its blink read from `time` and not its own clock, its cone still through Egill; until it is called everything is as the festival has it.
  - `ferdin-stops.js`: `STOP_LOOK = 'model'` (or `'lines'`; this task shows both). `LADDER = { rung: 30, side: 15, eye: 16, span: 20 }` (degrees: between one constellation and the next up the sky; left or right of the view's middle, sides in turn from Grameðla on the right; the height of the stop's own over the view's middle; its size). `climbAt(seconds)` → 0 to 6: `k` through the whole of `ORDER[k]`'s stop, eased over the two bars before it; it holds between 1 and 2 through `sporin`; 6 from `mosi` on (all below). `skyPlaceOf(friend, seconds)` → `{ azimuth, elevation, span, level }`. `PARTS = { alive: [0, 1], name: [1, -1], wave: [-3, -2], leave: [-1, 0] }` (bars; negative from the stop's end). `createStops(c, hand, { doc, aspect, reduced })` → `{ update(seconds), state() → { stop, friend, alive, name, bow, wave }, dispose() }`. Grey: the stop's drawing at level 1 with `breath` on `pulseAt`, the others at 0.35; its name (`div.ferdin-nafn`, her hue, the journal's star beside it, `min(9vmin, 96px)`, weight 900) in `layoutOf(aspect).name`; no bow.
  - `ferdin-ride.js`: `RIDE = { seconds: RIDE_SECONDS, lead, fadeIn: 0.8 }` (`lead`: the tile's seconds before the song starts, the one frame `asLifted` takes); `rideTime(seconds)` → `RIDE.lead + seconds` (the tile's second, for `?chapter=ferdin&t=`). `PATH = { intro: 70, climb: 240, bob: 0.12 }` (m over the top's ground: from `SEVENTH.height` 14 to 70 through the intro, on to 240 by the outro's first bar; first values) and `heightAt(seconds)`. `viewAt(seconds, aspect)` → `{ position, target, fov }` round Egill's place: at 0 exactly `rise_above`'s pose; by the intro's last two bars in front of and under him looking 45 degrees round (`SKY.seventh.azimuth`) and up, so his head lies in `layoutOf(aspect).egill`; looking down past him at the top through `mosi`; wide through `allir`; up at the seventh star through `endir`. The seventh star: brought from the festival's 10 degrees to 2 while the lens looks down in the intro, then grown evenly to 10 by `endir`'s first bar. The moon tips its hat (`tipHat`) from the intro's third bar, in frame. `createRide(c, hand, { doc, aspect, reduced })` → `{ frame(seconds), state(), dispose() }` (`dispose` puts back every place, level and pose it changed, and takes its overlay off the page). `export function* ride(s, c, hand)`: makes and holds the song, `song.setLevel(SONG.level, 0)`, `c.rideStart = s.time`, `song.play(0)`, each frame `frame(s.time - c.rideStart)`, logs `c.rideLog` (`at` in the song's seconds: `'stop' { id }`, `'name' { text }`, `'photo' { id }`, `'line' { lit }` (the index of a word as it lights), `'card' { text, until }`, `'tone'`, `'black'`), keeps `c.ride` (`createRide`'s, with its `photos`), ends at `RIDE.seconds` with the screen black (grey: a plain card stands in for Task 8's ending), and disposes in `finally`. `rideFrame(c)` → Egill's root, the camera's position, target and fov, each constellation's place and level, `lineAt`'s and `photosAt`'s answers, the stop's id.
  - `hatid.js` `lifted`: `id: 'ferdin'`, `title: 'Ferðin til baka'`, `lines: {}`, `startsItself: true`, `startButton: playStart`, and after the ride the end card as `party` has it ("Aftur": `asLifted` again behind the black and the ride once more; "Hætta": `leaveShow`).

- [ ] **Step 1: Write the failing tests** (`ferdin.test.mjs`; `alone()` plays `ferdin` untouched with the six stars saved, `seeking: false`, and watches `rideFrame` at 20, 21, 70, 89.3, 100, 146 and 186 s (`watched.frames`, keyed by the second), each second's heads, roots and bone scales (`watched.everySecond`), and the save as it began (`watched.saved`)):

```js
test('untouched, the ride plays from the lift to its end in RIDE.seconds, and the stops come in order, each on its section', async () => {
  const run = await alone();
  assert.equal(run.task.failed, false);
  const stops = rideLog(run, 'stop');
  assert.deepEqual(stops.map(e => e.id), STOPS.map(stop => stop.id));
  stops.forEach((e, i) => assert.ok(Math.abs(e.at - STOPS[i].from) <= FRAME, e.id));
  assert.ok(Math.abs(rideLog(run, 'black')[0].at - RIDE.seconds) <= FRAME);
});
test('nobody speaks, nothing sounds but the song, and a child tapping every 0.7 s gets the untouched ride', async () => {
  const [run, tapped] = [await alone(), await tapping()];
  assert.deepEqual(run.seen.said, []);
  assert.deepEqual(run.soundLog.filter(e => e.at > run.world.chapterState.rideStart).map(e => e.name).filter(name => name !== 'seventhTwo'), []);
  assert.equal(tapped.pointer.targets.size, 0);
  sameFrames(tapped.watched.frames, run.watched.frames); // rideFrame at 20, 70, 100, 146, 186 s
});
test('the names come one at a time, each in its own stop; the line shows only in the three choruses and lights nine times', async () => {
  const run = await alone();
  assert.deepEqual(rideLog(run, 'name').map(e => e.text), ['Grameðla', 'Slóeðla', 'Flugeðla', 'Þórseðla', 'Uggeðla', 'Kambeðla']);
  assert.equal(rideLog(run, 'line').filter(e => e.lit === 0).length, 9); // the first word lit: once a singing
  assert.ok(rideLog(run, 'line').every(e => CHORUSES.includes(sectionAt(e.at)?.id)));
});
test('the book open for 30 s in chorus 1: the song and the ride stand still together and go on together, on the word being sung', async () => { // Review Focus 1
  const run = await held([{ at: 66, seconds: 30 }]);
  assert.ok(run.watched.held.length > 800 && run.watched.held.every(f => f.second === run.watched.held[0].second && f.position === run.watched.held[0].position && f.paused));
  assert.ok(Math.abs(run.watched.after.second - run.watched.after.position) < 1e-6);
  sameLog(rideLog(run), rideLog(await alone()));
});
test('?t= in the middle of a stop is the frame playback shows there, photographs and all', async () => { // Review Focus 5
  for (const second of [21, 70, 89.3, 146, 186]) {
    const sought = await seekTo(rideTime(second));
    sameFrame(rideFrame(sought.world.chapterState), (await alone()).watched.frames[second], `${second} s`);
    assert.ok(wanted(second).every(id => sought.world.chapterState.ride.photos.loaded().includes(id)));
  }
});
test('Egill rises all the way: never down, never over 6 m/s, and at every friend\'s stop his head is in his place on the screen, wide and upright', ...); // heightAt each 1/30 s; project his head with viewAt at 1.6 and 0.625 against layoutOf(aspect).egill, mid-stop
test('it starts on the festival\'s last shot with no cut: at second 0 the lens is rise_above\'s within 1 cm', ...);
test('the seventh star is 3 degrees or less across when it first comes into frame and 10 by the outro, and never changes by more than 5 % a second in frame', ...);
test('the moon is whole in frame while it tips its hat, wide and upright, and below the frame from the first stop on', ...);
test('on the tile the song starts RIDE.lead s in; "Aftur" plays the same ride again; reduced motion ends on the same second with no bob', ...);
```

`hatid.test.mjs`: `playIt`'s `limit` 700 becomes `700 + Math.ceil(RIDE.seconds)` (the festival is about 562 s to the hand-over); `liftedRun` stays at 30 s.

- [ ] **Step 2:** Run `ferdin.test.mjs`; see it fail. **Step 3:** Implement. **Step 4:** Run it with `hatid.test.mjs`; see them pass. Commit: "ferðin: the whole ride in grey, locked to the song".
- [ ] **Step 5:** `node remake/tools/chapter-video.mjs --out qa/remake/ferdin/butur3 --chapter ferdin --size 1280x800 --max 230 --sound` and a phone copy (`simi.mp4`, 960x600). Stills at 1280x800 and 800x1280 of: the intro with the moon's hat off, each friend's stop with its name and three photographs up, the tracks, Mosi's, all together, and each chorus with the line lit (`--shot name="chapter=ferdin&t=<rideTime(s)>"`). Two more of Grameðla's stop at 1280x800: `STOP_LOOK` `'lines'` and `'model'` (her model stood where her drawing is, tinted her hue with chapter 6's `createTint`).
- [ ] **Step 6: Show the owner and stop.** `http://localhost:4370/remake/?chapter=ferdin&play=1`, the phone video and the stills on one page (`qa/remake/ferdin/butur3/index.html`). Ask, one at a time: "Er línan á góðum stað, á breidd og upprétt?"; "Vinurinn sjálfur í stjörnumerkinu, eða bara ljóslínurnar?" (the two stills); "Á nafnið Mosi að sjást í hans stoppi?"; then the pace of the rise and the stops. **Do not start chunk 4 before his yes.**

### Task 5b (added 2026-12-08): "Textinn", all the song's words on screen

After seeing the grey ride the owner asked for the whole lyric on screen, placed over the screen in time with the song, with
effects that follow the meaning. The design is spec §5 "Textinn á skjánum" (amended in fe07d600; it replaces Task 2's
chorus-line-only design and Task 5's first question). Part 1 is a sample, verse 1 to chorus 1 (0:14 to 1:22), with a time for
every sung word in the beat map; the owner judges the style from it; part 2 is the rest of the song and a whole-ride video. The
briefs and rulings are in the ledger (`.superpowers/sdd/ferdin/task-3b-*-brief.md`, `progress.md`). Chunk 3's held questions
(model or lines, Mosi's name, the pace) are asked after 3b is approved, then chunk 4.

## Chunk 4: The stops

### Task 6: A constellation comes alive, the six bows, and Egill's answer

**Files:**
- Modify: `remake/chapters/ferdin-stops.js`, `remake/chapters/hatid-dance.js` (export `rigOf`, `lay`), `remake/chapters/hatid-band.js` (export `bandThings`)
- Test: `remake/tests/ferdin-stops.test.mjs`, `remake/tests/ferdin.test.mjs`; `hatid-party.test.mjs` unchanged and green

**Interfaces:**
- Consumes: Task 5 and the owner's `STOP_LOOK`; `constellations.follow(key, { live })` (the drawing follows her bones: `'lines'`), `createTint` (`kafli6-gramedla.js:96`: `'model'`); and, a friend each, what she already does:

| Friend | The spec's bow | Reused, laid as a pure function of the stop's bar |
| --- | --- | --- |
| Grameðla | roars and nods | her `roar` clip with its time set from the clock (as `hatid-band.js` sets `roarClip.time`); then two nods at `NOD` (`kafli6-gramedla.js:69`: pitch -0.12, 0.6 s, gap 0.62) |
| Slóeðla | blows her horn | her `call` clip (`kafli5-sloedla.js` `blow`, `BLOW`), two bars |
| Flugeðla | a lap round Egill | her `fly` clip (`kafli4-flugedla.js` `FLAP`) on one circle of 7 m round him over six bars, rising and landing as `lapAt` shapes it (`hatid-band.js` `LAP`) |
| Þórseðla | her head down to him, up on "lyftir haus" | her `lowerHead` clip to its low point, held, then her `liftUp` clip from `SONG.liftHead` (88.70 s) (`kafli3-thorsedla.js` `headDown`, `liftUp`) |
| Uggeðla | waves her sail, catches a fish | `moveOf('uggedla', 'up', n)` (`hatid-dance.js`: arms up, sail waving), two bars; then `trickOf('uggedla', u)` with the band's fish (`hatid-band.js`) |
| Kambeðla | lights her plates, one after another | `addPlateGlow(actor)`, `setRow(i, 1, { duration: 0 })` from the head back, a row a beat (as `kafli1.js:896`), in her own lilac |
| Egill | turns to the friend and waves | his `wave` clip (`waveLeft` when she is on his left), then `lifted`; he bobs `PATH.bob` on `pulseAt` |

- Produces: `BOWS = { <friend>: { bars: [from, to] } }` (inside `PARTS.name`, ending before `PARTS.wave`); `bowOf(friend, u, out)` → her pose and things at `u` (0 to 1) through her bow; `createStops` whole for a friend's stop: over `PARTS.alive` her drawing's light fills and (`'model'`) she stands in it in her star's hue; her bow; Egill's turn and wave over `PARTS.wave`; over `PARTS.leave` she is stars again and is back at her `gather` stand before the next stop. No sound of hers plays (spec §3; §12's other choice is asked below).

- [ ] **Step 1: Write the failing tests:**

```js
test('each of the six bows in her own stop, after her name has come and before Egill waves', ...); // state().bow rises from 0 to 1 once a friend stop, inside BOWS[friend].bars
test('Þórseðla\'s head is at its lowest as "lyftir haus" begins and at its full height when it ends', async () => {
  const head = t => frameAt(t).heads.thorsedla.y - frameAt(t).roots.thorsedla.y;
  assert.ok(head(88.6) < head(86.0) - 3 && head(88.6) <= head(88.0) + 0.05, 'down by 88.70');
  assert.ok(head(91.88) > head(88.6) + 5 && head(91.88) >= head(90.5), 'up by 91.88');
});
test('Flugeðla flies once round Egill: within 9 m of him all the way, every side of him, and back where she began', ...);
test('Kambeðla\'s plates light from her head back, a row a beat, and all are lit when Egill waves', ...);
test('Grameðla\'s jaws open and Slóeðla\'s crest lifts, and neither is heard', ...); // Jaw turned 20 degrees or more; soundLog empty through both stops
test('Uggeðla\'s sail waves and the fish ends in her jaws', ...);
test('Egill turns to each friend and waves, with the hand on her side', ...); // his heading within 25 degrees of hers from him; clip wave or waveLeft
test('no bone is ever scaled: every bone of all eight is (1, 1, 1) at every second of the ride', async () => {
  for (const frame of (await alone()).watched.everySecond) for (const [who, scales] of Object.entries(frame.scales)) assert.ok(scales.every(v => Math.abs(v - 1) < 1e-6), `${who} at ${frame.second} s`);
});
test('one big friend at a time: never two of the six off the top, and each is back at her stand before the next stop', ...);
test('?t= in the middle of a bow is the bow playback shows: 20, 36, 70, 89.3, 104, 124 s', ...); // Review Focus 5: rideFrame with each friend's Head, Neck and Tail1
```

- [ ] **Step 2:** Run; see them fail. **Step 3:** Implement. **Step 4:** Run them with `hatid-party.test.mjs`; see them pass. Commit: "ferðin: the six stops alive, each friend's bow".

### Task 7: The tracks, Mosi's stop, and all together

**Files:**
- Modify: `remake/chapters/ferdin-stops.js`, `remake/chapters/ferdin-ride.js`
- Test: `remake/tests/ferdin.test.mjs`

**Interfaces:**
- Consumes: Task 6; `actor.lookAt(point, { weight, maxPitch })`; `rigOf`, `lay`, `moveOf('mosi', 'up', n)` (`hatid-dance.js`); `createRings` and `createLightPoints` (`engine/show/`) for a spot of fireflies; `constellations.follow(key, { rise, turn })` (a drawing hops and twirls with no model); `hand.sky.aurora`.
- Produces:
  - `sporin`: no drawing brightens and no name shows; the two big photographs rise one after the other; Egill looks down at his own feet from the second's rise to the stop's last bar.
  - `mosi`: the lens looks down (`viewAt`); the top glows below, a spot of fireflies lies on Mosi at his `gather` stand, and from the stop's second bar he does "Hendur upp!" on the dance beat and looks up at Egill; `mosi-1` rises big in `centre` on its slot; Egill waves down from the sixth bar. Nothing else on the top moves.
  - `allir`: all six drawings brought round at once (`ALL = { ring: [-52, -31, -10, 10, 31, 52], elevation: 30, span: 17 }`, degrees from the view's middle, in `ORDER`) and dancing as lines: a hop (`rise`) on every second beat and a twirl (`turn`) a bar, no model off the top; `allir-1` rises in `centre` and sinks before the held note; through `SONG.held` (183.82-189.04) every drawing is at `level` 1 and `breath` 1 and the northern lights at their fullest: `state().shine` is at its highest of the whole ride.

- [ ] **Step 1: Write the failing tests:** `'at the tracks no name shows and no drawing is brighter than at rest; Egill\'s head is turned down 20 degrees or more from the second photograph on'`, `'Mosi stays on the top: his root is on the ground at his gather stand from the first second to the last'`, `'at Mosi\'s stop the lens looks down more than 50 degrees, he is in frame with the spot on him at both sizes, his head and horn go up on the beat, and the big photograph is up by 146.0 s'`, `'all together: six drawings in frame at both sizes, none nearer another than 4 degrees, each hopping and turning, and no friend off the top'`, `'through the held note, 183.82 to 189.04 s, shine is 1 and higher than at any second before 183'`, `'no light flashes more than twice a second anywhere in the ride'`.
- [ ] **Step 2:** Run; see them fail. **Step 3:** Implement. **Step 4:** Run; see them pass. Commit: "ferðin: the tracks, Mosi below, everyone together".
- [ ] **Step 5:** A video of the tile at 1280x800 with sound and its phone copy (`qa/remake/ferdin/butur4`); one still of each stop's telling moment at 1280x800 (eleven).
- [ ] **Step 6: Show the owner and stop.** The video and the stills on one page. Tell him plainly that Mosi has no wave of his own and does "Hendur upp!" instead. Ask, one at a time: each friend's bow; "Eiga hljóð vinanna að heyrast lágt, eða ekkert eins og núna?" (spec §12); Mosi's stop; the last stop. **Wait for his yes.**

## Chunk 5: The ending, the book and the join

### Task 8: The seventh star, "Framhald…" and the two tones

**Files:**
- Create: `remake/assets/audio/ferdin/seventh-two.mp3`
- Modify: `remake/tools/hatid-lag/render.mjs` (`--stef` also writes `<pick>-two.mp3`: the pick's last two notes alone, the same recipe; the three candidates come out as they were), `remake/tools/ferdin-song.mjs` (carries it and writes `SONG.seventh`), `remake/engine/audio/sfx.js` (`SAMPLES.seventhTwo`), `remake/chapters/ferdin-score.js`, `ferdin-ride.js`, `remake/style.css` (`.ferdin-framhald`, `.ferdin-birta`), `remake/assets/audio/ferdin/CREDITS.md`
- Test: `remake/tests/ferdin-song.test.mjs`, `remake/tests/ferdin.test.mjs`, `remake/tests/sfx.test.mjs`

**Interfaces:**
- Consumes: the festival song's `SONG.seventh.notes` (`hatid-song.js`, imported in the tests as `HATID`: 932.33, 1396.91, 1046.5, 1661.22 Hz, pick `a`); `STEF_PICK` (`tools/hatid-song.mjs`); `preloadSamples`, `s.sfx(name, { level })`; `s.fade`.
- Produces: `SONG.seventh = { src: 'seventh-two.mp3', notes: [1046.5, 1661.22], seconds }`; `RIDE_SECONDS = TONES.at + SONG.seventh.seconds`. Through `endir`: the drawings fade below; the star's `degrees` grow from 10 until it fills the frame's upper half at `FRAMHALD.at`; there a white-gold light (`div.ferdin-birta`, `#fff3c4`, opacity only) comes up over one bar to full as Egill reaches it; `Framhald…` (`div.ferdin-framhald`, the game's face, `min(14vmin, 150px)`, ink `#3b2f25`) comes out of the light and stands `FRAMHALD.seconds` (4); at `TONES.at`, with the song silent, `seventhTwo` plays once and the picture goes to black over `BLACK` s, ending on `RIDE_SECONDS`. The moth is with him to the light.

- [ ] **Step 1: Write the failing tests:**

```js
test('untouched, "Framhald…" comes on the song\'s last note, as the beat map says, and stands four seconds', async () => {
  const [card] = rideLog(await alone(), 'card');
  assert.equal(card.text, 'Framhald\u2026');
  assert.ok(Math.abs(card.at - SONG.lastNote) <= FRAME && Math.abs(card.until - (SONG.lastNote + 4)) <= FRAME);
});
test('the two tones are the seventh star\'s last two, heard once, when the song is silent; then black', async () => {
  assert.deepEqual(SONG.seventh.notes, HATID.seventh.notes.slice(-2));
  const run = await alone();
  const [tone] = rideLog(run, 'tone');
  assert.ok(tone.at >= SECONDS && tone.at >= SONG.lastNote + 4 && rideLog(run, 'tone').length === 1);
  assert.ok(Math.abs(rideLog(run, 'black')[0].at - RIDE_SECONDS) <= FRAME);
});
test('the light is full when the word comes, and nothing in it flashes: it rises once and never falls before the black', ...);
test('the sample seventhTwo has its file and a made sound instead until it has decoded', ...); // sfx.test.mjs
```

- [ ] **Step 2:** Run; see them fail. **Step 3:** `node remake/tools/hatid-lag/render.mjs --stef` (code only, no outside call; the `a.mp3` it writes again must have the md5 of `remake/assets/audio/hatid/seventh.mp3`, which is not touched), the tool, the sample, the ending. **Step 4:** Run; see them pass, with `hatid-song.test.mjs`. Commit: "ferðin: the seventh star, Framhald… and the two tones".

### Task 9: The book's tile and the join to the festival

**Files:**
- Create: `remake/assets/book/videos/ferdin-thumb.webp` (a still of the ride: `chapter=ferdin&t=<rideTime(70)>`, 640x360)
- Modify: `remake/engine/book/videos.js` (`BOOK_SHOWS`), `remake/chapters/hatid.js` (`warmUp`), `remake/tests/book.test.mjs`, `remake/tests/hatid.test.mjs`
- Test: `remake/tests/book.test.mjs`, `remake/tests/hatid.test.mjs`, `remake/tests/ferdin.test.mjs`

**Interfaces:**
- Consumes: `BOOK_SHOWS`, `isVideoUnlocked`, `videoSeenId` (`videos.js`; `unlock: { seen: 'hatid' }` is already understood); `tools/tjorn3d-tile.mjs` as the model of a poster; the festival's warm-up lists (`hatid.js` `warmUp`, `warmParty`) and its test of a first frame that builds no shader (`hatid.test.mjs:868`); `s.journal.open('dinosaurs')` after the ride, as built.
- Produces: `BOOK_SHOWS` gets, after `veisla`, `{ id: 'ferdin', name: 'Ferðin til baka', title: 'Ferðin til baka', chapter: 'ferdin', poster: videoUrl('ferdin-thumb.webp'), hue: '#2a3a7a', unlock: { seen: 'hatid' }, label: 'Ferðin til baka, lokalagið úr leiknum' }`. Everything the ride draws that the festival has not (the overlay aside) is made and handed to `compileAsync` behind the festival's start and the tile's black. In the festival the ride follows the lift with no cut and no black, and the book opens on the dinosaurs when it ends.

- [ ] **Step 1: Write the failing tests:**

```js
test('the tile Ferðin til baka is a "?" until hatid is seen, opens with Nýtt! after, and plays the chapter ferdin', ...); // as book.test.mjs:2601 for veisla; the right page's order becomes [..., 'djamm', 'veisla', 'ferdin', 'fidrildi3d', ...] (book.test.mjs:2397)
test('opened by its address on a save that has not seen the festival, the ride plays to its end and the save is byte for byte as it was', async () => { // Review Focus 2
  const run = await alone({ savedWith: () => {} });
  assert.equal(run.task.failed, false);
  assert.equal(JSON.stringify(run.save.get()), run.watched.saved);
});
test('the ride saves nothing after the festival either: hatid is in seen once, from the lift, and the six stars are as they were', ...);
test('the ride is the same picture after the festival and on the tile: rideFrame at 20, 70, 100, 146, 186 s and the same rideLog', async () => {
  const [after, tile] = [await untouched(), await alone()]; // hatid.test.mjs's festival run, watched through the ride
  sameLog(rideLog(after), rideLog(tile));
  sameFrames(after.watched.rideFrames, tile.watched.frames);
});
test('the festival runs into the ride with no black and no cut, and ends in the book on its dinosaurs', ...); // black < 0.01 from the lift to RIDE.fadeIn after the hand; book.opened.at(-1)[0] === 'dinosaurs'
test('the ride\'s first frame builds no shader, after the festival and on the tile', ...);
```

- [ ] **Step 2:** Run; see them fail. **Step 3:** Implement; capture the poster. **Step 4:** Run the three files; see them pass. Commit: "ferðin: the book's tile, and the festival runs into the ride".

### Task 10: The measurements, the whole suite, and the whole play

**Files:**
- Modify: whatever the measurements ask of `ferdin-ride.js` (`PATH`, `viewAt`) and `ferdin-stops.js`
- Test: `npm run test:remake`

- [ ] **Step 1:** Bench on the `tablet` preset at 1280x800 and 800x1280, when no other session is capturing (`capture.mjs --bench 120`; ≤ 6.0 ms, ≤ 100 calls, ≤ 250k triangles): the intro at 7 s, each of the six bows at its middle, the tracks, Mosi's look down (the whole top in frame), all together on the held note, the light at `FRAMHALD.at`; and the tile's `--stats` (no second under 30 frames). A shot over the budget: first the far friends cast no shadow in it (`userData.noShadow`, as the festival's `BUDGET.shots`), then the look down is held shorter; if it still does not hold, stop and tell the owner with the numbers (spec §11's fallback is a recorded video).
- [ ] **Step 2:** `npm run test:remake`. Expected: every test passes but main's own known failure (`flug.test.mjs:190`, another session's `flugstef.mp3`); anything else red is this build's to mend. Name spec §9's seven proofs one by one in the progress file with the test that holds each.
- [ ] **Step 3:** One whole video from the festival's last chorus through the lift, the ride and the book (`--chapter hatid --query "t=<s>&play=1"`, 1280x800, sound) with a phone copy; the tile's ride at 800x1280; stills at both sizes of the Myndbönd page with the tile locked and open.
- [ ] **Step 4:** A last read of the branch against the spec, section by section (no reviewer agents); `git diff --stat main` and `git ls-files --eol` for every touched file; `git status` shows nothing of `qa/`, and the mp3 tracked only if the owner said yes in Task 2.
- [ ] **Step 5:** Commit, progress note. **Show the owner and stop:** the whole video, the upright ride, the two book stills, the measurements in one line. Ask, one at a time: "Byrjar lagið á réttum stað, þegar ferðin tekur við eftir að Egill er kominn upp?" (the ruling above; the other choice is the lift itself under the intro); "Tónarnir tveir í lokin, eða litla öskrið hans Mosa?" (spec §12); then whether it is finished. When he approves, ask about merging `ferdin` into main and pushing: **not before his Suno answer is a yes** (without the mp3 in git the game has no song). Nothing is deployed without his own word. Before the worktree is ever removed, its `qa/remake/ferdin/` and `.superpowers/sdd/ferdin/` go to `C:/Risaeðla/geymsla/dino-ferdin/`.

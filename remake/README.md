# Mosi remake

A cinematic remake of the game, built one chapter at a time next to the current game in `dist/`.
Plain ES modules on three.js r180 (`dist/vendor/`), no build step, works offline.
The look is set by [STYLE.md](STYLE.md); the plan and its decisions live in the plan doc.

## Run it

```bash
node remake/tools/serve.mjs --port 4218
```

Then open http://127.0.0.1:4218/remake/ (add `--lan` to reach it from a tablet on the same Wi-Fi).

The book opens at the saved chapter. Press **Byrja** or tap the star on the door to enter the prologue on
a first visit. **Halda áfram** returns to the game after the prologue. The cover theme plays at once in the
installed app. A browser tab, and every iPad, first wants a touch: the first tap, swipe or key anywhere wakes it,
on the loading star too. To regenerate the music and door effects, run
`node remake/tools/formali/byrjun-mix.mjs` with FFmpeg on the path (or set `FFMPEG`).

| Parameter | Effect |
|---|---|
| `chapter=kafli1&intro=1` | Replay the book, door and prologue without clearing the save. Use `intro=0` to go straight through the door into chapter 1. |
| `chapter=grunnur` | Load the foundation test scene. `kafli1` is chapter 1, Boð til kambeðlunnar. `lineup` puts the characters side by side for look checks. |
| `chapter=ferdin` | Replay the live ending of Stjörnuhátíðin. Egill rises past the six constellations with the closing song and lyrics. The replay awards no progress. |
| `chapter=hatid` | Play the festival through the ascent and the last two chimes. With all six stars this unlocks both bonus recordings in Myndbönd, including the separate sing-along film Ferðin til baka. |
| `quality=low\|tablet\|high` | quality preset (default `tablet`) |
| `look=morning\|golden\|evening` | override the chapter's light |
| `shot=hero` | hold a static review shot instead of playing the scene (silent; in the start place) |
| `t=12` | seek to 12 s and freeze (deterministic captures; silent, and the save stays in memory, so a capture never changes the child's progress) |
| `play=1` | start at once, without the start button |
| `orbit=1` | free camera instead of the director |
| `debug=1` | frame stats, scene time and camera mode |
| `nyr=1` | forget the save and start from the first chapter (the address drops the parameter at once) |

With `--lan` it also prints the join address for Fjölspil's guests, `Fjölspil: http://<ip>:<port>/remake/spil.html`, which the host's QR code carries; the rooms' WebSocket is `/fjolspil/ws/<code>` on the same port (`tools/fjolspil-server.mjs`).

## Litla Yatzy við Mosa

The simplified game is at `/remake/yatzy-junior.html`:
`npm run start:yatzy-junior`, then open http://127.0.0.1:4197/remake/yatzy-junior.html.
It has five cards: one pair, two distinct pairs, three alike, the 1–5 straight,
and Yatzy. Each player uses each card once over five rounds, with up to three
rolls per turn. Points are counted automatically from the matching dice; the
straight gives 15 and Yatzy gives 50. No Chance, upper section or bonus. A
nonmatching card can be closed for zero after confirmation.

The existing Mosi table, autonomous black cup, close dice camera, models,
animations, effects and sound effects are shared. Both players' totals stay
visible beside five illustrated goal cards. The full game below remains intact.
Junior's save and preferences use their own `mosi.yatzy.junior.*.v1` keys.

The lesson uses one centered caption, then keeps it above the dice during actual
play. Spoken explanations advance on the recording's real end; action steps
advance when the child casts, keeps dice or chooses the correct card. Two
hold/reroll sequences provide repetition. There is no sequence of Next pages.
Practice hands use the real scoring and animation, never write the normal save,
and restore the exact committed hand when finished or interrupted.

All instructions, card explanations, feedback, points and results are recorded
Icelandic speech in the established Mosi voice, using ElevenLabs `eleven_v4`.
The 163 local MP3s include every reachable total; the short captions support the
spoken sentences. Replay, sound toggle, pause, tab visibility and mouth motion
follow the current recording. Menu narration starts with “Heyra Mosa” because
browsers require a gesture before playing audio. The static game needs no API
key. `engine/yatzy-junior/voice-lines.js` is the script;
`tools/yatzy-junior-voices.mjs` generates and verifies cached, mastered takes
using `ELEVENLABS_API_KEY` only in the local generation process.

`npm run test:yatzy-junior` covers all 7,776 dice hands, complete matches,
practice hands, save validation, narration lifecycle and real audio coverage.
`npm run check:yatzy-junior` exercises the voiced lesson, pause, mobile layout,
practice exit and a complete match in the browser. Captures and the report go
to `qa/yatzy-junior/`.

Fjölspil in Litla Yatzy seats two to four players. Egill plays at the big
screen in seat 0; up to three others join from their phones, which are their
cups: they roll, hold dice and pick a card there, and a card that scores nothing
asks first. Mosi is always at the table, and the lobby's “Bæta Mosa við” makes
him its one computer player. The page hosts a room of its own, beside the
book's. A guest who leaves is waited for, and Mosi can play her seat until she
is back; a game of seats is kept under its own key and continues from
“Halda áfram (Fjölspil)”. `npm run check:yatzy-junior:fjolspil` plays four
seats with two phones in headless Edge; it needs `PLAYWRIGHT_PATH` and the dev
server on port 4198 (`node remake/tools/serve.mjs --port 4198 --lan`). Mosi's
six optional lines for a table of many (`MULTI_LINES`) are shown as their
captions alone until they are recorded with
`node remake/tools/yatzy-junior-voices.mjs --only multiWelcome,multiTurn,multiScored,multiZero,multiWait,multiOver`,
which reads the key from the environment.

The 3D table it plays on (the world, the dice and the cup, the effects, Mosi as the opponent and the classic rules) is `engine/yatzy-table/`: what remains of "Yatzy við Mosa", the full game, which went out of the remake on 2026-10-25.

## Veiddu

Uggeðla's Go Fish for Egill (six, learning to read), opened from the book's Leikir page once the chapter 2 star `k2_uggedla` is
won (`VEIDDU_STAR` in `engine/book.js`). Thirteen kinds of pond animals, four cards each, every card a photo with its name under it
(`assets/veiddu/`, open licences in `credits.json`). Egill asks Uggeðla or Mosi for a kind he holds; a "Nei!" sends him to fish from
the pond, two alike are laid down as a pair at once, and the most pairs win. Uggeðla plays live in her window (`engine/veiddu/uggedla-view.js`), Mosi
gives advice from his button, and every line is recorded Icelandic speech (the `veiddu` set of `tools/voice-lines.mjs`, 81 lines).
The minds (`engine/veiddu/minds.js`) are fair: they remember only what was said at the table, and forget some of it.

- Rules: `engine/veiddu/rules.js` (pure, seeded); the table: `engine/veiddu/table.js`; speech queue: `speech.js`; sounds:
  `veiddu-sounds.js` (two CC0 splashes, `assets/veiddu/splash.json`).
- The first time, Mosi's six-step tutorial plays from a stacked deck ("Sleppa kennslu" skips it, "Kennsla" replays it); the save
  keeps `veiddu: { skill, losses, wins, tutorialDone, game, seats }` inside `mosi-remake-v1`, and a won round gives a sticker.
- Fjölspil: two to four seats, at most one computer (Uggeðla). Every hand is hidden, so Egill plays from his own phone or tablet
  too: Veiddu's lobby opens with `hostOnPhone`, a phone that joins is offered "Ég er Egill" and binds to seat 0
  (`seats.bindHost`). The big screen is only the pond with every seat's tag (`engine/veiddu/multi.js`); the phones get
  `engine/veiddu/remote.js`'s view and draw it with `engine/fjolspil/guest-veiddu.js`. Solo play keeps Egill's hand on the
  big screen. Other games' lobbies are unchanged.
- Lab: `/remake/veiddu-lab.html` (`&seed=`, `&view=0`, `&tutorial=1|first`, `&auto=1`, `?fjolspil=1`, `&kinds=6..13`).
- Checks: `remake/tests/veiddu*.test.mjs`; `node remake/tools/veiddu-video.mjs` records a round (or `--tutorial`) with
  `--sound`; `node remake/tools/veiddu-fjolspil-check.mjs` plays Fjölspil headless in Edge over the DevTools protocol (no
  Playwright) with the dev server on port 4256; `node remake/tools/veiddu-sim.mjs` estimates how often Egill wins.

## Saman getum við það!

The memory game: `minnisspil.html` on the server above (`/remake/minnisspil.html`), its engine in `engine/memory/` (the long notes are
`engine/memory/README.md`). It has two levels, each a data file in `engine/memory/levels/` with its own 3D world; the page plays one of them.

- **Level 1, Berjalundurinn** (`levels/berjalundur.js`), always open: three friend pairs and three gift pairs under twelve leaves, then
  the branch, the log bridge and the marsh, and the walk to the berry grove.
- **Level 2, Steinagljúfrið** (`levels/steinagljufur.js`, its world in `levels/steinagljufur/`) opens when level 1 is finished: its id
  is kept in `localStorage` (`minnisspil.unlocked`; with no storage only level 1 is open). Level 1's ending card then has
  "Steinagljúfrið →", and the level picker on the welcome card opens it. `?bord=2` opens it at once, locked or not.
  Four friend pairs (the Flugeðlur join) and four fossil pairs under sixteen leaves, then the way up the gorge, each step by one pair or
  by everyone: the Kambeðlur light the tunnel, the Þríhyrnur butt the rockfall away, everyone goes through, the Þórseðlur reach the
  high ledge and bring its slab down, the Flugeðlur fly the rope up the cliff, everyone climbs, everyone pulls the dead trunk over the
  gap (a tap for each pull) and walks over it to Sólarsyllan. The light goes from the afternoon to the evening on the way
  (`levels/steinagljufur/dusk.js`; the looks `gorgeAfternoon`, `gorgeGolden`, `gorgeSunset`, `gorgeEvening` in `engine/looks.js`).
  On Sólarsyllan the sun sets and the stars come out (`stars.js`), each pair does its trick, the four fossils glow in a row, Mosi
  says they are all up (`g2_won`) and the ending card has "Spila aftur" and "Berjalundurinn".
- Query switches: `?seed=251025` (a repeatable shuffle), `?play=1` (no welcome card), `?bord=2` (level 2), `?bolur=grar` (level 2's
  dead trunk with grey bark instead of the owner's brown, to compare them), `?chime=alt` (level 2's other glow chime), `?slab=alt`
  (the other sound of the slab), `?idle=yawn` (one of the waiting friends' games only) and `?qa=1` (the handles the checks use).
- Checks: `npm run test:memory` from `remake/`; `node remake/tools/memory-playthrough.mjs --level 2 --mode full --first pteranodon
  --think 0 --out <dir>` plays level 2 headless to its ending card (`--video` records it with its sound, `--clearance` counts clip hits).

## Layout

- `engine/`: clock, renderer, looks, lighting, fog, sky, wind, stats, actors and their footing
  (planted feet that never slide, on four legs or two: walking, stopping, standing and turning on
  the spot), eyelids that blink (`eyelids.js`), talking (`talk.js`: the jaw and head follow the
  voice), point specs; the sun's shadow map as a depth texture (`shadows.js`), and characters'
  distance LODs and low-poly shadow casters (`character-lod.js`, made by `simplify.js` in a worker).
  Also: a chapter's places, switched under a fade (`locations.js`); what the child has earned, kept in
  the browser and in memory when storage fails (`save.js`); the saddle that pops onto Mosi's back,
  Egill's float up into it and down again, and riding (`riding.js`); short-lived things on the game
  clock, such as a burst of sparkles (`effects.js`, updated after the actors); Kambeðla's plates
  lighting row by row (`plate-glow.js`); the smiling sun, which blinks, changes its mouth and waves or hugs itself
  with two cartoon hands, and the cloud shaped like Mosi (`sun-face.js`); the beat clock, the theme's tempo as a pure function of the music's time
  (`beat.js`: `followBeat`, the beat count the forest's waves and the flowers' nod and the mushrooms'
  hop ride, which follows the music's grid without jumping when the playhead jumps); the warm-up draw
  that builds every shader behind the black before it is seen (`warm-up.js`), with stand-ins for what a story
  makes along the way (`stand-ins.js`), shaders that stay built once they are (`keep-programs.js`), and the lamps
  of a story, in its scene from the start and out until they shine (`lamps.js`, `dark-lights.js`); and a guard that keeps
  one failing part of a frame from stopping the rest (`guard.js`).
- `engine/input/pointer.js`: taps on named targets in the world (spheres round point specs) and drags.
- `engine/hand-hold.js`: hands that hold something, each wrist reaching its point by two-bone IK laid over a
  character's own pose after the actors update (Egill's two hands on his posy).
- `engine/camera/director.js`: the camera director, with the child's free look (`explore`, `look`, `hint`).
- `engine/scene/`: the scheduler, the scene API, captions and choices, voice playback; the search
  with its hints (`search.js`), the explorer's journal (`journal.js`, whose button opens the book in
  `engine/book/`), the star that rises
  to be tapped (`star-sprite.js`).
- `engine/audio/`: the theme, streamed from `assets/audio/theme.mp3` and lowered under the voice
  (`music.js`); the sound effects, made in Web Audio as in the old game (`sfx.js`); what holds the
  sound while the book is open or the tab hidden (`hold.js`); the one audio context (`output.js`).
- `engine/book/`: the book, Egill's journal opened over the paused game; its look is `book.css`. `book.js` is the shell
  (the spread, the ribbons that turn its pages, the close, the five ribbons Risaeðlur, Dýrin, Leikir, Kortið and Safnið); `animals-page.js` the animals page (the Dýrin pages' and the Risaeðlur page's), a taped
  photo of each animal that is found, new or an unfound silhouette; `museum-page.js` the Safnið page, the fossil collection (new fossils wear Nýtt!, a full collection is celebrated once, a fossil's card opens); `card-viewer.js` a card that grows out of its tile, a
  picture and a sentence at a time, read aloud, and a page with a model shows it in the picture's place (`skeleton-view.js`, a small three.js view of its own that a finger turns and two fingers pinch); `zoom.js` a picture taken to the whole screen, with pinch and drag; `fx.js`
  the squash, sparkle and sound of every touch, counting a tap as the game does; `book-audio.js` the book's own narrator and
  effects, and `book-sounds.js` the effects, made with the game's tools in the theme's key; `cards.js` and `media.js` read
  and check its data (`parseCards`, `parseManifest`, `checkMedia`). Under reduced motion it moves as fades.
- `world/forest/`: the forest system (`createForest(world, layout)`), with the clearing's pale
  butterflies as tap targets (`butterflies.js`).
- `world/props/`: the glow flowers (`glow-flower.js`), sparkle bursts and trails (`sparkles.js`),
  the pollen when Mosi sneezes (`pollen.js`: `pollenBurst(world, point)`) and the footprints his feet
  press into the path (`footprints.js`).
- `world/critters/`: a frog, a snail, a beetle and little birds the child can tap (`critters.js`, the
  models in `models.js`).
- `chapters/`: one module per chapter: layout (or locations), actors, cast, lines, shots and the
  script. `kafli1.js` is chapter 1.
- `assets/`: models and generated data (`assets/audio/lines.json` holds every recorded line's length
  and its mouth track, the voice's loudness 20 times a second; `tools/audio-lines.mjs` makes it), and the
  typeface in `assets/fonts/`: Nunito (`nunito-latin.woff2`, the Latin subset of Google Fonts' variable font, with
  every Icelandic letter; both pages preload it) and its licence `OFL.txt` (SIL Open Font License 1.1), which must
  stay beside it wherever the font goes.
- `assets/critters/`: the hero butterfly, `butterfly.glb` (the one chapter 1 lands on Mosi's horn: world/forest/butterflies.js), with its
  provenance `butterfly-source.json`; `tools/blender-butterfly.py` and `tools/quantize-glb.mjs` make it from the owner's Tripo moth
  (STYLE.md section 12).
- `assets/book/`: the book's data. `cards.json` has the seven cards, page by page (each page's picture, text, narrator's
  line and the sources of its facts); `media-manifest.json` lists every picture with its licence, credit and source
  (`tests/media.test.mjs` runs `checkMedia`: an outside picture needs its credit, open licence, source and sha256, and every
  picture is at most 1024 px and JPEG or WebP); `images/` holds the pictures, each with a 320 px thumbnail, the game's own
  renders of Mosi and Kambeðla among them (`tools/bake/book-render.html`); `lab/` holds the lab's placeholder drawings.
- `assets/audio/book/`: the narrator's lines for the cards (`book_<card>_<page>.mp3` and `book_find_me.mp3`) and their texts in
  `lines-source.json`. `node remake/tools/voice-lines.mjs --set book` voices them with ElevenLabs, as it voices a chapter's
  lines, and their lengths and mouth tracks go into `assets/audio/lines.json` with the chapter's.
- `book-lab.html`: the book's lab page, never linked from the game: the real book over a stand-in for the forest, on the real
  cards, with a save in memory. `?state=animals|stars|card|zoom|info`, `?card=<id>&page=<n>` and `?found=all` open it where you
  want it, for `tools/capture.mjs`.
- `prompts/`: image prompts for new Tripo characters, following `design/mosi`.
- `tools/`: `serve.mjs`, `capture.mjs` (headless screenshots and GPU benchmark), `sound-check.mjs` (the sound in a
  real browser, 61 checks, on this computer or on the tablet over USB debugging), `audio-lines.mjs`,
  `theme-tempo.mjs` (measures the theme once: tempo, beat and key, into `assets/audio/theme.json`),
  `voice-lines.mjs` (voices a chapter's lines with ElevenLabs Eleven v3 from
  `assets/audio/kafli1/lines-source.json`, never making over a line marked `kept`, a take the owner
  chose by ear, whose MP3 must be there; and auditions voices),
  and for new Tripo characters `blender-decimate.py`, the bake tool in `bake/` (`bake-character.mjs`
  runs `bake-biped` for two-legged characters, `bake-tailed-biped` for tailed ones such as
  Grameðla and Uggeðla and `bake-quadruped` for four-legged ones such as Kambeðla, with `kind=sauropod` for
  long-necked ones such as Þórseðla, `kind=pterosaur` for winged ones such as Flugeðla and
  `kind=hadrosaur` for crested ones such as Slóeðla), the
  face pass `bake/face.html` that finds the painted eyes for the eyelids after every bake, the mouth pass
  `bake/mouth.html` that cuts a jaw for a character without one (Mosi's beak), `bake/book-render.html` that renders the
  book's pictures of Mosi and Kambeðla from their models (its header has the commands), and
  `prep-character.mjs` for static models, and `blender-butterfly.py` with `quantize-glb.mjs` for the hero butterfly, a small prop
  out of a Tripo moth (see STYLE.md section 12).
- `tests/`: `npm run test:remake`.

## Writing a chapter

A chapter exports `chapter` with `layout` (for the forest), `actors`, `cast`, `lines`, `shots` and
`script`. A chapter in several places gives `locations` (`{ name: { layout, shots } }`) and `start`
instead of `layout`: each place keeps its own shots clear of plants and says where its actors stand
(`layout.actors`), and `s.goTo(name)` changes places. The actors are the chapter's, in every place.
Shots are data: `{ position, target, fov }` or `{ position, frame: { subject, screen: [u, v] }, fov }`.
Positions, targets and subjects are point specs: `[x, y, z]`, `'mosi'`, `'mosi.head'`, `'camera'`
or `{ actor, part, offset, local }`, so a shot can follow a character. A walk can head for one too:
`walkTo` takes `[x, z]` points or point specs, read where they are when the walk starts, and walks
with the `walk` clip or another walking clip (`{ clip: 'wade' }`: Uggeðla wading in shallow water).
A chapter can also give `warmUp(world, { place })`, which returns `{ objects, shots, tray, dispose }`:
what to draw once where nobody sees a frame stall so nothing builds its shaders while the child watches
(the actors, and throwaways of what comes later), from which shots, and the tray's items. `place` is the
place it is drawn for (the start place behind the start button, another as main.js draws it or the scene
comes there, `null` for everything): a place can bring only what shows there first. A place adds its own
shots (`locations[name].warmUp`). `things: async world => standIns(world, [...])` is what the story makes along the
way (a splash, a ring on the water, a star, a bird out of a tree): one small thing of each kind, drawn once with
all the rest of the start place while the button waits, by the maker's own materials (`waterKinds()`,
`starKinds()`). A child who taps before that is done waits for it with the title standing, four seconds at
most. `prepare: ['place']` builds a place once the start button shows, a slice
at a time (`world/forest/slices.js`; a place with a builder of its own is handed the slicer then, `build(world, { slice })`,
as chapter 6's three: without it the build is one long stop), and draws it while the button still waits, so going there later is
only the two fades; `yield s.prepare('place')` waits for that build (a child who tapped before it was done
waits under the black), and `s.goTo(name, { hold })` keeps the black until the promise `hold()` returns
settles (models the chapter makes there). `later: { fetch, make }` is what main.js fetches as the button
shows and makes right after the rest of the start place, if the button still waits (chapter 3's far friends,
who stand in its first view: the tap waits for them too), and `firstFind`
names the first animal the chapter puts in the book, whose drawing is shown once beforehand.

The script is a generator function. It yields what it waits for, and everything runs on the game
clock, so pausing, seeking and cancelling work:

```js
*script(s) {
  const mosi = s.actor('mosi');
  yield mosi.place(-12.5, 3.4, -19);
  yield s.camera.cut('opening');
  yield s.ready();                                   // the start button
  const walk = mosi.walkTo([[-6, 1.5], [0, 0]], { speed: 0.65 });
  yield s.all(s.fade(0, 2.5), s.camera.move('openingIn', { duration: 9 }));
  yield s.camera.follow('mosi', { offset: [4, 1.3, 5.4] });
  yield walk;
  yield s.say('mosi', 'welcome');                    // caption + recording, timed by lines.json; he talks
  const answer = yield s.choose([{ label: 'Já!', value: 'yes' }, { label: 'Seinna', value: 'later' }]);
  yield s.camera.orbit({ around: 'mosi', degrees: -50, duration: 8.5 });
}
```

| Call | Waits for |
|---|---|
| `s.wait(seconds)` or a number | scene time, with exact deadlines |
| `s.all(...)`, `s.race(...)` | every item, or the first (the rest are cancelled) |
| `s.camera.cut / move / orbit / push / lookAt / zoom` | the camera move; `follow` and `handheld` return at once |
| `s.actor(name).walkTo / turnTo` | arrival; `play`, `lookAt` and `place` return at once (a clip marked `once`, such as Þórseðla's `lowerHead`, plays once and holds its last pose) |
| `s.say(speaker, line)` | the line's length plus a short hold |
| `s.choose(options)` | the child's tap (in captures: the first option after 3 s) |
| `s.fade(level, seconds)` | the fade |
| `s.after(seconds, () => item)` | a delayed start; pass a function so a move starts late, not now |
| `s.ready()` | the start button |
| `s.goTo(name, { fade })` | a fade to black, the change of place (a place's forest is built the first time) and the fade back |
| `s.target(name, { point, radius })`, `s.onTap(name, fn)` | nothing: a tap target round a point spec (metres; `null` takes it away), and a function for every tap on it |
| `s.tap(names)` | the child's tap on one of the targets (seeking: the first after 2 s); race it with `s.wait` so it ends by itself |
| `s.lookAround(limits, seconds)` | the seconds, while the child's drags turn the camera within the limits |
| `s.search({ explore, targets, onFound })` | every target found by a tap; a hint every 12 s and, after three, found for the child (seeking: one every 3 s) |
| `s.drag(items, target, { radius, idle })` | a tray item (an id, or any of a list of ids) let go within `radius` px of the target on the screen: one id resolves `'dropped'`, or `'idle'` after `idle` s, when it leaves the tray; a list resolves `{ id, how }`, the item dropped or after `idle` s the first on the list (seeking: the first, after 2 s) |
| `s.star(id, from)` | the star rising from a point, tapped or left 8 s (seeking 1.5 s), and its flight into the journal |
| `s.found(id, from)`, `s.tray.show/hide`, `s.journal.open/close`, `s.sun.wink()` | nothing: an animal into the journal (a new one's picture flies from `from`, the tap's `{ name, x, y }`, into the book's button, or from the middle of the screen without it), the tray, the book open on its stars (a script's book, which pauses nothing until the child taps inside it), the sun's wink |
| `s.sun.wave()`, `s.sun.hug()`, `s.sun.mouth(shape, seconds)` | the sun's gesture, which starts at once: one hand up beside the face, four swings and down (2.3 s); both hands across the front of the disc, two squeezes and a grin (2.4 s); the mouth `'grin'` or `'oh'` until the smile is back after `seconds` (1.5 by default), or `'smile'` at once. A gesture asked for while another goes on begins when that one is over, a newer mouth cuts an older one short, and a mouth asked while a hug waits its turn leaves the hug its grin. A handle that is cancelled (a race lost, the scene stopped) drops a gesture still waiting its turn, and those behind it move up; a gesture under way finishes; a mouth goes back to the smile at once, through the in-between. Between them the sun smiles and blinks by itself every 3 to 6 s |
| `s.sfx(name)` | nothing: forest (a quiet loop, once), step, frog, snail, beetle, birds, butterfly, flower, plate, star, journal, saddle or float, each at least a short gap after the last of its name (flower 0.15 s, butterfly 0.25 s, critters 0.4 to 0.5 s) and at most 48 at once; silent while seeking |

The director warns in the console when a move breaks the STYLE.md speed limits or a shot is cut
shorter than 2.5 s. Moves without a `duration` pick the shortest comfortable one.

Sound and time: the theme's file, tempo and key are in `assets/audio/theme.json` (`src` is read
against theme.json: `theme.mp3`, 96 kbps, streamed through an `<audio>` element, so the host must
answer byte-range requests, as `serve.mjs` does). The music's playhead is the game clock's, and the
wind uniforms carry the beat: `uBeats`, the beat count, which the forest moves with smoothly (the
trees sway once in four beats, the ferns and bushes once in two, the grass ripples down the wind
every beat), and `uDance` for the flowers' nod and the mushrooms' hop on the strong beats. The count
follows the music's grid and eases back onto it within a beat or two when the playhead jumps (at the
first touch, where the theme loops), and is the grid exactly while seeking. So the forest moves in
time with what is heard, and a capture lands on the same beat. For a look inside a
running page: `window.__world`, `__scene`, `__director`, `__journal`, `__book`, `__save`, `__music`, `__sfx`
and `__audio`.

## The forest

`world/forest/` builds the whole environment from a chapter's `layout` (seed, clearing, forest
edge, path), deterministically. All look and density settings live in `world/forest/config.js`.
Plants come from a species registry (`species.js`): broadleaf trees, araucarias, tree ferns,
cycads, bushes, ferns, horsetails, flowers, mushrooms, rocks and a log, each built in code with
three detail levels, so a Tripo model can replace one kind later. The planner keeps every authored
shot clear (no trunk in the lens, no crowns or fronds right behind Mosi's head), and the forest
culls and picks detail per view, with separate low-detail meshes for the shadow pass.
A layout may also carry `glade: { ferns, shafts }` (a fern glade: a lusher rim of ferns, light shafts
landing in the clearing, leaf shadows), `leafShadows: true` (leaf shadows drifting over the floor) and
`actors` (who stands in that place, kept clear). The grass lies down and the ferns lean aside round a
footprint under each actor: Mosi-sized unless an actor sets `footprintScale` (Egill 0.3; a bigger friend
will want more than 1). Forest tools are in `tools/world/`
(`forest-round.mjs` captures the review set with figure-ground checks; `forest-stats.mjs` estimates
calls and triangles in Node, `--location <name>` for one place of a chapter with locations).
Reports and reviews are in `qa/remake/reports/`.

## Checking work

```bash
npm run test:unit      # fast unit/subsystem tests (excludes full-chapter playthroughs)
npm run test:chapters  # chapter integration playthrough tests (kafli1–kafli5)
npm run test:remake    # full remake suite
npm run test:cloud     # Cloudflare Worker, Durable Object & staging tests
```

For the 2026-11-22 audit fixes, zero-quality-loss optimizations, and preserved contracts, see [docs/2026-11-22-audit-fixes-and-optimizations.md](../docs/2026-11-22-audit-fixes-and-optimizations.md).

```bash
node remake/tools/capture.mjs --out qa/remake/shots/check --size 1280x800 --bench 120 --shot hero="shot=hero&t=2" --shot intro="t=31"
```

The budget for the tablet preset is in STYLE.md section 11: at most 6 ms GPU per frame at
1280x800 on the reference laptop, 100 draw calls, 250k triangles and 96 MB of textures.

```bash
node remake/tools/sound-check.mjs
```

checks the sound in headless Chrome as a child meets it: nothing before the first touch, the theme streamed and
looping, the book's pause, a hidden tab, a tablet waking from sleep, the voice ducking the music, every effect, and
silent captures. `--browser edge` uses Edge; its header says how to run it on the tablet's Chrome.

## Deploying

The page is static: serve the folder that holds both `remake/` and `dist/` (it reads `dist/vendor` and the
welcome line in `dist/assets`), as `tools/serve.mjs` does. The host, and any proxy, cache or service worker in
front of it, must answer byte-range requests for `remake/assets/audio/theme.mp3` with 206 Partial Content
(`Accept-Ranges: bytes`, `Content-Range`): Safari will not play the theme without them, and other browsers cannot
move it, so the music can no longer follow the game's clock (after the book, a hidden tab or a long frame it just
plays on, and the beat follows it instead). The theme must come from the page's own origin: it plays through Web
Audio, which hears silence from media on another origin without CORS.

**Cloudflare.** `cloud/` puts the same page on Cloudflare: one Worker with the site staged as static assets
(`npm run stage:cloud` copies `remake/` without its tests, tools, prompts and Tripo sources, `dist/vendor/`, and the old
game's voice lines in `dist/assets/audio/`) and Fjölspil's rooms as a Durable Object running the same
`engine/fjolspil/room.js` as the home server. Under `wrangler dev` the static assets answered the theme's byte ranges with
200 and the whole file, so the Worker runs first for the audio paths and cuts the ranges itself (`cloud/src/range.mjs`, as
`tools/serve.mjs` does). The steps, from `npm install` to `wrangler deploy`, are in [cloud/README.md](../cloud/README.md),
in Icelandic.

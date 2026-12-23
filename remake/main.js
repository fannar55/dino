import * as THREE from 'three';
import { pickQuality } from './engine/quality.js';
import { loadStoryModels } from './world/story-models.js';
import { loadForestModels } from './world/forest/painted.js';
import { createClock } from './engine/clock.js';
import { createRenderer } from './engine/renderer.js';
import { pickLook } from './engine/looks.js';
import { createLighting } from './engine/lighting.js';
import { installDepthShadows } from './engine/shadows.js';
import { installDarkLights } from './engine/dark-lights.js';
import { pickSavings, createShadowRate, createFrameCap } from './engine/savings.js';
import { createVignette } from './engine/vignette.js';
import { updateCharacterLods, whenReady as characterLodsReady } from './engine/character-lod.js';
import { installFog } from './engine/fog.js';
import { createSky } from './engine/sky.js';
import { createSunFace, addMosiCloud } from './engine/sun-face.js';
import { createWind } from './engine/wind.js';
import { beatsAt, followBeat, danceOf, danceGrid } from './engine/beat.js';
import { createActor, updateActors } from './engine/actor.js';
import { createEffects } from './engine/effects.js';
import { installStats } from './engine/stats.js';
import { createPointResolver } from './engine/points.js';
import { createLocations, shotsOf, startOf } from './engine/locations.js';
import { createDirector } from './engine/camera/director.js';
import { createScene } from './engine/scene/scene.js';
import { createStageUI } from './engine/scene/ui.js';
import { createVoice } from './engine/scene/voice.js';
import { createPointer } from './engine/input/pointer.js';
import { createSave, defaultChapter, forgetSave } from './engine/save.js';
import { wantsOpening, offerOpeningAgain, rememberOpening } from './chapters/formali-score.js';
import { chapterDone, chapterRow, chapterSearch, onwardChapter, storyComplete } from './engine/book/map-chapters.js';
import { travelLeaf } from './engine/book/travel-leaf.js';
import { createJournal } from './engine/scene/journal.js';
import { createBook, halsOpen } from './engine/book/book.js';
import { createBookAudio } from './engine/book/book-audio.js';
import { offerBookReminder, reminderAudio } from './engine/book/reminder.js';
import { createGameExit } from './engine/book/game-exit.js';
import { installBookBack } from './engine/book/back.js';
import { createGameInvite } from './engine/book/game-invite.js';
import { createFriendTalk } from './engine/friends/ui.js';
import { parseCards } from './engine/book/cards.js';
import { parseManifest, parseModels } from './engine/book/media.js';
import { createJuniorFrame } from './engine/yatzy-junior/frame.js';
import { createAudioContext, createOutput, panElement, soundAwake, wakeOnTouch } from './engine/audio/output.js';
import { createMusic } from './engine/audio/music.js';
import { createSfx } from './engine/audio/sfx.js';
import { loadTheme } from './engine/audio/theme.js';
import { createStoryHold, holdLater } from './engine/audio/hold.js';
import { guard } from './engine/guard.js';
import { buildAhead, castsShadow, warmParts, warmUp } from './engine/warm-up.js';
import { warmDust } from './engine/footstep-dust.js';
import { installConsoleLog } from './engine/console-log.js';
import { createVilla } from './engine/villa/villa.js';
import { createForrit } from './engine/offline/forrit.js';
import { SHOW_CLOSE } from './engine/book/show-player.js';
import { keepScreenAwake } from './engine/wake-lock.js';

// URL parameters
//   chapter=<id>          chapter module in chapters/ (default: the one the child's save is at, engine/save.js defaultChapter: kafli1
//                         until Kambeðla's star, then kafli2 until Uggeðla's, then kafli3 until Þórseðla's, then kafli4 until Flugeðla's, then kafli5 until Slóeðla's, then kafli6; grunnur
//                         is the foundation test scene)
//   quality=low|tablet|high
//   look=morning|lateMorning|golden|evening   override the chapter's light
//   shot=<name>           hold a static review shot from the chapter instead of playing the scene
//   t=<seconds>           seek to that time and freeze it (the scene, or a review shot's animation); silent
//   play=1                start the scene at once, without the start button; with t: seek there, hold it until a tap, then
//                         play on from there with sound (a review from a time; the child's save is still left alone)
//   orbit=1               free camera (mouse and touch) instead of the director
//   debug=1               stats overlay
//   intro=1               play the prologue on Byrja in chapter one, even if seen (intro=0 bypasses it)
//   syning=1              a show in the book's frame ("3D myndbönd" or the game's own, engine/book/show-player.js): only the show, with no book button,
//                         no app line or download under the start; Escape asks the book to close the frame
//   villa=1               a "Villa" button for the bug report tool (F1, or three fingers held, opens it anyway: engine/villa)
//   nyr=1                 forget the child's save and start from the first chapter (the address then loses the parameter, so a
//                         reload does not forget again)
//   forrit=1|uppsett      at home (localhost) only: register the app's service worker; uppsett also downloads as the installed
//                         app does (engine/offline/forrit.js; in the cloud the worker is always registered)
const consoleLog = installConsoleLog(); // before anything else says a word: the bug report carries the console's last lines
const params = new URLSearchParams(location.search);
if (!params.get('shot')) document.getElementById('fade')?.style.setProperty('opacity', '1');
// A show in the book's frame (?syning=1, engine/book/show-player.js): the page round it is the app, so the frame is only the show.
const syning = params.get('syning') === '1';
// Register Escape before the first await so a child can exit a loading 3D show immediately.
if (syning) addEventListener('keydown', event => { if (event.key === 'Escape' && !event.repeat) parent?.postMessage(SHOW_CLOSE, location.origin); });
// the installed app keeps the whole game in the device and says how far under Byrja (not in a show's frame: the page round it does)
const forrit = syning ? { startScreen() {}, started() {} } : createForrit();
const q = pickQuality(params);
const canvas = document.getElementById('view');
const display = createRenderer(canvas, q); // keep the object: resolutionScale is a live getter
const { renderer, applySize, adapt } = display;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.25, 1200);
const clock = createClock();
// Ref-counted clock holds (mirroring audio/hold.js): overlapping book, minigame, Villa or seek waits never clobber each other.
const rawSetPaused = clock.setPaused.bind(clock);
const clockHolds = new Set();
const holdClock = (who, on) => {
  if (on) clockHolds.add(who); else clockHolds.delete(who);
  rawSetPaused(clockHolds.size > 0);
};
clock.setPaused = paused => holdClock('book', paused);

// A capture (?t=) neither reads nor changes the child's progress: it keeps its own save, in memory. An address that names no
// chapter plays the one the save is at. ?nyr=1 forgets the save first, and leaves the address without the parameter, so the
// next reload keeps what the child wins from here on.
if (params.get('nyr') === '1') {
  forgetSave();
  params.delete('nyr');
  try { history.replaceState(null, '', `${location.pathname}${params.size ? `?${params}` : ''}${location.hash}`); } catch { /* an address that cannot be rewritten is left as it is */ }
}
const save = createSave(params.get('t') === null ? undefined : null);
// A second tab has started over. Keep the old play session isolated and
// let the reader return to the new story at its current bookmark.
if (window === window.top && !params.has('t') && !params.has('shot')) {
  let notice;
  const checkStory = () => {
    if (notice || save.currentStory) return;
    warning.remove();
    notice = document.createElement('aside');
    notice.className = 'story-changed';
    notice.setAttribute('role', 'status');
    const here = new URL(location.pathname, location.origin);
    if (params.get('quality')) here.searchParams.set('quality', params.get('quality'));
    const link = document.createElement('a');
    link.href = here.href;
    link.textContent = 'Opna nýju söguna';
    notice.append('Nýr leikur er byrjaður í öðrum flipa. Hér vistast ekkert.', link);
    document.body.append(notice);
  };
  window.addEventListener('storage', checkStory);
  window.addEventListener('pageshow', checkStory);
  const warning = document.createElement('aside');
  warning.className = 'save-warning';
  warning.setAttribute('role', 'status');
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.textContent = 'Reyna aftur';
  const retryPending = () => { if (save.pending) save.retry(); };
  retry.addEventListener('click', () => {
    retryPending();
    if (save.pending) retry.textContent = 'Reyna aftur ↻';
  });
  warning.append('Tókst ekki að vista', retry);
  save.onStatus(status => {
    if (status === 'pending') document.body.append(warning);
    else warning.remove();
    if (status === 'stale') checkStory();
  });
  document.addEventListener('visibilitychange', retryPending);
  window.addEventListener('pagehide', retryPending);
  window.addEventListener('pageshow', retryPending);
  window.addEventListener('storage', retryPending);
}
// Only a normal launch with the last chimes saved goes home. Explicit
// chapters, films in the book and capture tools keep their own entry point.
const homeLaunch = storyComplete(save.get()) && !syning && !params.get('chapter') &&
  !params.has('shot') && !params.has('t') && params.get('play') !== '1' && params.get('intro') !== '1';
const requested = params.get('chapter')?.replace(/[^a-z0-9_-]/gi, '');
let chapterId = homeLaunch ? 'heim' : requested && requested !== 'heim' ? requested : defaultChapter(save);
const handoff = !syning && params.get('fram') === '1' && requested === chapterId && !params.has('t') && !params.has('shot');
if (handoff) {
  params.delete('fram');
  history.replaceState(history.state, '', '?' + params + location.hash);
}
// The bug report tool (engine/villa/villa.js) is registered before the first await so F1 works from the first moment, even
// while the chapter and its models are still downloading.
let villaOpen = false, holdFn = null, drawNowFn = null, juniorRef = null, sloedlaRef = null, minnisspilRef = null, halsRef = null;
let villaContext = () => ({
  chapterId,
  params: Object.fromEntries(params),
  canvas: () => ({ width: canvas.width, height: canvas.height }),
  clock: () => ({ time: clock.time, paused: clock.paused }),
  save: () => ({ ...save.get(), chapterAt: defaultChapter(save) }),
  consoleLog: () => consoleLog.entries(),
});
const villa = createVilla(document, {
  button: params.get('villa') === '1',
  shoot: () => {
    const sub = juniorRef?.shoot?.() ?? sloedlaRef?.shoot?.() ?? minnisspilRef?.shoot?.();
    if (sub) return sub;
    if (halsRef?.isOpen) halsRef.world?.render?.();
    else drawNowFn?.();
    return canvas.toDataURL('image/png');
  },
  onPause: paused => {
    villaOpen = Boolean(paused);
    holdClock('villa', paused);
    holdFn?.('villa', paused);
  },
  context: () => villaContext(),
});
window.__villa = villa;
let chapter;
try {
  ({ chapter } = await import(`./chapters/${chapterId}.js`));
  // a file in chapters/ that is only a part of a chapter (hatid-song, kafli2-trail) imports fine and has none: as an unknown id
  if (!chapter) throw new Error('the file exports no chapter');
} catch (error) {
  const fallback = defaultChapter(save);
  console.warn(`[chapter] "${chapterId}" could not be loaded; falling back to "${fallback}":`, error?.message ?? error);
  chapterId = fallback;
  ({ chapter } = await import(`./chapters/${chapterId}.js`));
}
// A replay has both the star and the farewell. Until then the chapter resumes
// at its bookmark. Áfram after a replay returns to the unfinished story.
const playedAgain = chapterDone(chapterId, save);
const look = pickLook(params.get('look') || chapter.look);
renderer.toneMappingExposure = look.exposure;

const lighting = createLighting(scene, look, q);
const savings = pickSavings(params, chapter.savings); // engine/savings.js: each has a switch in the address
installDepthShadows(renderer, lighting.sun, { spare: savings.litur }); // before any material compiles
installDarkLights(); // before any material compiles
if (savings.villur && !/^(localhost|127\.|\[::1\])/.test(location.hostname)) renderer.debug.checkShaderErrors = false; // a developer sees them, a child never
installFog(scene, look, lighting.direction); // before any material compiles
const sky = createSky({ renderer, scene, look, sunDir: lighting.direction });
const sunFace = createSunFace({ scene, lighting }); // the smiling sun, over the sky's own disc
const mosiCloud = addMosiCloud({ scene, lighting, look }); // and one cloud shaped like Mosi (engine/sun-face.js)
const wind = createWind();

const world = {
  THREE, renderer, scene, camera, clock, q, params, look, lighting, sky, mosiCloud, wind, chapter, savings,
  heightAt: () => 0,
  actors: new Map(),
  effects: createEffects(), // sparkles and the like, on the game clock (engine/effects.js)
};
world.resolvePoint = createPointResolver(world);
const storyModelsReady = loadStoryModels(world, chapterId);
const forestReady = /^(kafli[1-6]|vaengir|djamm|tjornin|fidrildi3d|flugedla3d|flug|hatid|veisla|stjornusmidja|ferdin)$/.test(chapterId)
  ? loadForestModels(world) : null;

const { createForest } = await import('./world/forest/forest.js');
await forestReady;
let locations = null;
// A place's forest is built in one long frame (seconds on a tablet), and its first draws are long frames too: the music is told
// before each build (music.lenient, set up once the music exists), so it moves its playhead instead of jumping back.
let beforeBuild = null;
// The places a chapter goes to later (chapter.prepare) are built once the start button shows, a slice at a time over frames
// (world/forest/slices.js: prepareLater below). slicing.budget() is how many ms of a frame the build may take (set once the scene
// exists); a slice that held its frame long (under the black) tells the music as a build at once does, and a frame with a slice
// in it says nothing of drawing (adapt).
let slicedInFrame = false;
const slicing = {
  budget: () => 25,
  stats: { slices: 0, longest: 0 },
  onSlice(ms) {
    slicedInFrame = true;
    slicing.stats.slices++;
    slicing.stats.longest = Math.max(slicing.stats.longest, ms);
    if (ms > 50) beforeBuild?.();
  },
};
if (chapter.locations) {
  // Several places: the start location is built now, the others once the start button shows (chapter.prepare, a slice at a
  // time) or, at once, when the scene first goes there.
  locations = createLocations({
    world, locations: chapter.locations,
    build: (layout, { sliced = false } = {}) => {
      if (sliced) return createForest(world, layout, { slice: slicing });
      beforeBuild?.();
      return createForest(world, layout);
    },
  });
  // The standalone flight builds its river shoal in the initial location.
  // The story normally reaches the valley only after the Fen.
  if (chapter.start === 'ardalur') await storyModelsReady;
  await locations.setLocation(startOf(chapter));
} else {
  const forest = await createForest(world, chapter.layout);
  world.forest = forest;
  world.heightAt = (x, z) => forest.heightAt(x, z);
}

for (const [name, spec] of Object.entries(chapter.actors || {})) {
  const url = new URL(spec.url, new URL(`./chapters/${chapterId}.js`, import.meta.url)).href;
  world.actors.set(name, await createActor(world, { name, ...spec, url }));
}
await storyModelsReady;
// Captures wait for the characters' LODs and shadow casters, so every measured frame has them.
let lodsReady = false;
characterLodsReady().then(() => { lodsReady = true; });
applySize(camera);

// The director knows every shot of the chapter, wherever it is set: its own and each location's (a name set twice is said).
const shots = shotsOf(chapter);
const director = createDirector({ camera, world, shots });
world.director = director;
// The glasses (engine/gler.js): ?gler=1, or a chapter that asks for them (chapter.gler), draws the scene once an eye as red/cyan.
// A chapter's `gler: { panel: false }` leaves out the "3D" settings button (the show for the child); ?gler=1 brings it back.
const glerPanel = params.get('gler') !== null || chapter.gler?.panel !== false;
const gler = params.get('gler') !== null || chapter.gler
  ? (await import('./engine/gler.js')).createGler({ renderer, display, scene, camera, director, q, params, panel: glerPanel })
  : null;
if (gler && chapter.gler) gler.enable(params.get('gler') !== '0');
world.gler = gler;
// Close shots with a soft background (engine/soft-focus.js), for a chapter that has them (chapter.softFocus); ?soft=0 draws them sharp.
const softFocus = chapter.softFocus && !gler && params.get('soft') !== '0'
  ? (await import('./engine/soft-focus.js')).createSoftFocus({ renderer, scene, camera, director, world })
  : null;
world.softFocus = softFocus;
const vignette = savings.rammi && !gler ? createVignette(scene, document.querySelector('.vignette')) : null;
const shadowsDue = savings.skuggar ? createShadowRate({ actors: world.actors, now: () => clock.time }) : null;

let lines = {};
try {
  lines = await (await fetch(new URL('./assets/audio/lines.json', import.meta.url))).json();
} catch {
  console.warn('No recorded line durations found; lines are timed by reading pace.');
}
// The book's cards and pictures (engine/book/cards.js and media.js). Without them the book still opens and its Stjörnur page
// works; only its Dýrin page is empty.
let cards = [];
let media = new Map();
let models = new Map(); // the 3D pages' models, from the same manifest
// A show's frame never opens its book: it reads none of the book's cards, and draws none of their pictures.
if (!syning) try {
  const read = async path => {
    const response = await fetch(new URL(path, import.meta.url));
    if (!response.ok) throw new Error(`${path}: ${response.status}`);
    return response.json();
  };
  const [cardData, mediaData] = await Promise.all([read('./assets/book/cards.json'), read('./assets/book/media-manifest.json')]);
  cards = parseCards(cardData);
  media = parseManifest(mediaData);
  models = parseModels(mediaData);
} catch (error) {
  cards = [];
  media = new Map();
  console.warn('[book] Its cards could not be read, so its Dýrin page is empty.', error);
}
// The theme: the chapter's song (chapter.theme, a theme.json under assets/audio/: chapter 1 the default, "Little Dino Green Valley",
// chapter 2 "Dino Trail"), its tempo, measured once by tools/theme-tempo.mjs, which the forest sways in time with, and its key, which
// the effects tune their bells to. The music reads the theme's file against the URL it came from (theme.json's src). It is read once,
// for the chapter this page plays, before the music is made: the hand-over to the next chapter loads a new page (?chapter=kafli2,
// below), so the theme never changes while a page lives and needs no live switch. A chapter's theme that cannot be read gives the
// default (said once in the console); with none at all the forest sways without the beat (engine/audio/theme.js).
const { theme, url: themeUrl } = await loadTheme(chapter, new URL('./assets/audio/', import.meta.url));
// The grid the forest dances on: the theme's beats, or every second of them for a fast song (theme.json danceBeats, engine/beat.js
// danceGrid: Dino Trail's 134 a minute are danced at 67). The effects and the music keep the theme's own tempo.
const dance = theme && danceGrid(theme);
// Sound. A capture (?t=) and a review shot (?shot=) are silent and make no audio context at all; a scene somebody plays
// gets one, which a browser may keep asleep until the first touch (wakeOnTouch below); the installed app's is awake at once.
const playing = (params.get('t') === null || params.get('play') === '1') && params.get('shot') === null && Boolean(chapter.script);
const audio = playing ? createAudioContext() : null;
const wakeLock = playing ? keepScreenAwake() : null;
const output = audio && createOutput(audio);
const music = createMusic({ context: audio, theme, clock, base: themeUrl, output });
const sfx = createSfx({ context: audio, theme, output, recorded: true }); // recorded: Grameðla's roar and breath (sfx.js SAMPLES)
// The book's narrator and effects (engine/book/book-audio.js): outside the hold below, so they sound while the game stands still
// behind the child's book, and muted wherever the game's sound is silent (captures and review shots).
const bookAudio = createBookAudio({ context: audio, output, theme, lines, onSpeaking: music.narrate });
const confirmExit = createGameExit(document, { lines, soundOn: () => playing && !bookAudio.muted });
// The one place the beat reads its time: the music's playhead. It is the game clock's time folded into the theme's loop (and
// the clock's own time while the music is not sounding), so the forest dances to what is heard, and a seek or a capture lands
// on the same beat every time.
const musicTime = () => music.position;
// The forest's beat, { beats, speed }: the dance's grid on the music's playhead, followed without a jump when the playhead jumps (at
// the first touch, and where the theme loops), and the grid exactly while seeking and in a frozen capture (engine/beat.js: followBeat).
// Without a theme there is none: the wind's count stays NO_BEAT, and the forest holds the middle of its waves.
let followed = null;
const ui = createStageUI(document);
// the music lowers itself under a recorded line, and a chapter's own song (world.sound.speaking: chapter 4's flight song) with it
let lineSounding = false;
// a line can come from one side (chapter 4's flight film: her call in a call shot): through a panner on the page's audio context
const voice = createVoice({ onSpeaking: on => { lineSounding = on; music.duck(on); }, pan: audio ? (element, value, gain) => panElement(audio, element, value, gain) : null });
// The chapter's recordings are fetched ahead, in the background, so a line starts the moment the scene asks for it: over the
// network a recording asked for at its cue starts late, and the mouth ran ahead of the voice (the owner's reports of 2026-10-25).
// The scene keeps time with the sound either way (scene.js sayTask); this makes the wait a few milliseconds instead of seconds.
if (playing) voice.preload(Object.values(chapter.lines ?? {}).map(line => lines[line.audio]?.src).filter(Boolean));
// The child's book holds the dialogue and action while the theme continues at reading volume.
// A chapter's own sound (chapter 4's wind bed, engine/audio/flight-sounds.js) is made on the page's output and held with the rest,
// and the chapter may raise the theme (music.setLevel: the flight plays it louder). A capture has no audio context: neither sounds.
const chapterSound = holdLater();
const hold = createStoryHold([voice, sfx, chapterSound], music);
world.sound = { context: audio, output, hold: chapterSound.add, get speaking() { return lineSounding; } };
world.music = music;
// Seconds of game time round a change of place in which a long frame moves the music's playhead to the sound instead of seeking
// the sound back (engine/audio/music.js: lenient): the build, the warm-up draw and the fade back in, all under the black.
const PLACE_CHANGE = 4;
beforeBuild = () => music.lenient(PLACE_CHANGE);
// The sound runs before the actors, the effects, the camera and the forest: one that throws is said once and the frame goes on.
const updateMusic = guard('music', () => music.update());
const updateChapterSound = guard('chapter sound', () => chapterSound.update()); // a chapter's own song (chapter 4's flight)
const updateSfx = guard('sfx', dt => sfx.update(dt));
const pointer = createPointer({ canvas, camera, world });
let showOpen = false; // a "3D myndbönd" show is open over the book (onShow below): nothing here runs, draws or sounds
const anyGameOpen = () => Boolean(eitt?.isOpen || veiddu?.isOpen || hals?.isOpen || junior?.isOpen || sloedla?.isOpen || minnisspil?.isOpen);
let bookBack, atHome = false;
function goToChapter(search) {
  save.retry();
  search += '&fram=1';
  if (bookBack) bookBack.navigate(search);
  else location.search = search;
}
const book = createBook(document, {
  confirmExit,
  cards, media, models, save, audio: bookAudio, win: window,
  // The map's question (engine/book/map-ask.js): the child said yes to going to a chapter, finished before or the one the story
  // has come to. Its page is loaded, as the hand-over loads the next chapter's, and the chapter begins from its start.
  chapterId,
  isGameOpen: anyGameOpen,
  onChapter: id => goToChapter(chapterSearch(id, location.search)),
  onPlay: (game, options) => {
    if (anyGameOpen()) return null;
    const target = game === 'hals' ? hals : game === 'yatzy-junior' ? junior : game === 'sloedla' ? sloedla : game === 'minnisspil' ? minnisspil : game === 'veiddu' ? veiddu : eitt;
    target.open(options);
    queueMicrotask(() => bookBack?.sync());
    return target;
  }, // the Leikir page's games
  // A "3D myndbönd" show on the Myndbönd page (videos.js BOOK_3D) plays in a frame of its own chapter over the open book
  // (engine/book/show-player.js), and the child's place here is kept. Meanwhile this page draws nothing and its sound sleeps.
  onVideo: open => hold('video', open),
  onShow: open => {
    showOpen = open;
    if (open) audio?.suspend?.().catch(() => {});
    else if (!document.hidden) audio?.resume?.().catch(() => {});
    hold('show', open);
  },
  // On the Leikir page, prefetch the minigame JS modules, and prewarm Háls og hali once unlocked.
  onTab: tab => {
    if (tab === 'games') {
      import('./engine/eitt/table.js').catch(() => {});
      import('./engine/veiddu/table.js').catch(() => {});
    }
    if (tab === 'games' && halsOpen(save)) setTimeout(() => hals.prewarm(), 900);
  },
  // A book the child opens holds the whole game except the background theme. A book a script opens
  // (s.journal.open) does not, until the child taps inside it: the last scene fades into the book while Mosi speaks.
  // The caption of a line the book cuts is out of sight under it and back when it is shut: the voice goes on from there too.
  onPause: paused => {
    ui.coverCaption(paused);
    clock.setPaused(paused);
    hold('book', paused);
    if (atHome) hold('home', !paused);
  },
});
// "Fjölspil" and the in-DOM minigames (Eitt!, Veiddu, Háls og hali) load lazily on first open so startup skips ~35+ modules.
let fjolspilInst = null;
let fjolspilPromise = null;
// A load that failed (the network gone for a moment) is not kept, here as in lazyGame below: the next tap on a game asks again,
// under the same address (the browser fetches a module again after its import failed), and one that came is never asked for twice.
const loadFjolspil = () => (fjolspilPromise ??= import('./engine/fjolspil/fjolspil.js')
  .then(({ createFjolspil }) => (fjolspilInst = createFjolspil(document, { audio: bookAudio })))
  .catch(err => { fjolspilPromise = null; throw err; }));
const fjolspil = {
  get active() { return fjolspilInst?.active ?? false; },
  get code() { return fjolspilInst?.code ?? null; },
  get seats() { return fjolspilInst?.seats ?? { list: () => [] }; },
  load: loadFjolspil,
};
function lazyGame(loader) {
  let inst = null;
  let pending = null;
  let opening = false;
  let cancelled = false;
  const load = () => (pending ??= loader().then(made => (inst = made), err => { pending = null; throw err; }));
  return {
    get isOpen() { return opening || (inst?.isOpen ?? false); },
    get world() { return inst?.world ?? null; },
    open: options => {
      if (opening || inst?.isOpen) return pending ?? Promise.resolve(inst);
      opening = true;
      cancelled = false;
      return load().then(g => {
        opening = false;
        if (!cancelled) g.open(options);
        return g;
      }, err => {
        opening = false;
        console.error('[minigame]', err);
      });
    },
    close: () => {
      cancelled = true;
      opening = false;
      inst?.close?.();
    },
    prewarm: () => load().then(g => g.prewarm?.()),
    load,
  };
}
const eitt = lazyGame(async () => {
  const [{ createEittGame }, multi] = await Promise.all([import('./engine/eitt/table.js'), loadFjolspil()]);
  return createEittGame(document, {
    confirmExit,
    save, fjolspil: multi, audio: { context: audio, output, theme, lines, muted: !playing },
    onPause: paused => {
      holdClock('eitt', paused);
      hold('eitt', paused);
    },
    onClose: () => book.returnFromGame(), // a sticker won is in the book now
  });
});
const veiddu = lazyGame(async () => {
  const [{ createVeidduGame }, multi] = await Promise.all([import('./engine/veiddu/table.js'), loadFjolspil()]);
  return createVeidduGame(document, {
    confirmExit,
    save, fjolspil: multi, audio: { context: audio, output, theme, lines, muted: !playing },
    onPause: paused => {
      holdClock('veiddu', paused);
      hold('veiddu', paused);
    },
    onClose: () => book.returnFromGame(), // a sticker won is in the book now
  });
});
// "Litla Yatzy við Mosa" (remake/yatzy-junior.html, a page of its own) in a frame over the book (engine/yatzy-junior/frame.js),
// the chapter held meanwhile as for the other games.
const junior = createJuniorFrame(document, {
  confirmExit,
  isMuted: () => !playing,
  onWin: () => { save.addSticker('junior'); book.refresh(); },
  onPause: paused => {
    holdClock('yatzy-junior', paused);
    hold('yatzy-junior', paused);
  },
  onClose: () => book.returnFromGame(),
});
// "Söngur Slóeðlu" (remake/sloedla-lab.html), available with her star in chapter 5.
const sloedla = createJuniorFrame(document, {
  confirmExit,
  src: './sloedla-lab.html?inbook=1',
  label: 'Söngur Slóeðlu',
  closeType: 'sloedla:close',
  isMuted: () => !playing,
  onWin: (_, ticket) => { save.addSticker('sloedla', ticket); book.refresh(); },
  onPause: paused => {
    holdClock('sloedla', paused);
    hold('sloedla', paused);
  },
  onClose: () => book.returnFromGame(),
});
// "Saman getum við það!", the memory game (remake/minnisspil.html), Flugeðla's game in the book: the same kind of frame, its own page and label.
const minnisspil = createJuniorFrame(document, {
  confirmExit,
  src: './minnisspil.html?inbook=1',
  label: 'Saman getum við það!',
  closeType: 'memory:close',
  isMuted: () => !playing,
  onWin: () => { save.addSticker('minnisspil'); book.refresh(); },
  onPause: paused => {
    holdClock('minnisspil', paused);
    hold('minnisspil', paused);
  },
  onClose: () => book.returnFromGame(),
});
// Þórseðla's snakes and ladders, "Háls og hali" (engine/hals/game.js), loaded lazily on first open.
const hals = lazyGame(async () => {
  const [{ createHalsGame }, multi] = await Promise.all([import('./engine/hals/game.js'), loadFjolspil()]);
  return createHalsGame(document, {
    confirmExit,
    save, renderer, q, params, fjolspil: multi, audio: { context: audio, output, theme, lines, muted: !playing },
    onPause: paused => {
      holdClock('hals', paused);
      hold('hals', paused);
    },
    onClose: () => {
      canvasCleared = true; // the chapter's frame goes back on the canvas the game drew on
      book.returnFromGame(); // a fossil found is in the book now
    },
  });
});
const journal = createJournal(document, save, { book, audio: bookAudio });
if (!syning && window === window.top && !params.has('t') && !params.has('shot')) {
  bookBack = installBookBack(window, () => book.isChildOpen || anyGameOpen() || showOpen || villaOpen ||
    !!document.querySelector('dialog.game-invite[open],dialog.game-exit[open]'));
}
if (!syning) world.gameInvite = createGameInvite(document);
if (playing && !syning) {
  world.friendTalk = createFriendTalk(document, {
    canChoose: () => !clock.paused && !document.hidden && !book.isOpen,
    preload: ids => voice.preload(ids.map(id => lines[id]?.src).filter(Boolean), { atOnce: 2 }),
  });
}
if (syning) window.addEventListener('message', e => {
  if (e.source !== parent || e.origin !== location.origin || e.data?.type !== 'book:confirm-exit') return;
  const paused = e.data.paused === true;
  holdClock('confirm-exit', paused);
  hold('confirm-exit', paused);
});
if (syning) journal.show(false); // the book is the page round the frame
const stage = createScene({ world, director, ui, voice, lines, cast: chapter.cast, locations, pointer, journal, sun: sunFace, sfx, screening: syning });
const reminder = playing && !syning && !playedAgain && !params.has('t') && !params.has('shot') && reminderAudio(chapterId, save.get());
if (reminder) {
  if (chapterId === 'kafli3') voice.preload([lines[reminder]?.src]);
  else bookAudio.preload(reminder);
  world.remindBook = () => offerBookReminder(document, {
    chapter: chapterId, save, book, audio: bookAudio, scene: stage.s,
    quiet: () => !clock.paused && !stage.seeking && !lineSounding && !anyGameOpen() && !showOpen && !villaOpen &&
      document.getElementById('caption').hidden && !document.querySelector('dialog[open]'),
  });
}
if (world.friendTalk && /^kafli[1-6]$/.test(chapterId)) {
  let stepSide = .09;
  world.onEgillLaugh = actor => {
    if (!actor || world.reduced || params.get('motion') === '0' || params.get('reduced') === '1' ||
        matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const insects = world.forest?.butterflies;
    const centre = actor.root.position;
    let nearest, range = 64;
    // The butterfly on Mosi's horn must stay for the invitation.
    for (const t of insects?.targets ?? []) {
      if (t.name === insects.hero?.name || !t.point?.isVector3) continue;
      const d = centre.distanceToSquared(t.point);
      if (d < range) { range = d; nearest = t.name; }
    }
    if (nearest) insects.flutter(nearest);
    if (chapterId === 'kafli4') world.forest?.life?.cheer?.(stage.s.time + .23);
  };
  world.childStep = (pos, wet) => {
    if (stage.seeking || clock.paused || !stage.started) return;
    const distance = camera.position.distanceTo(pos);
    if (distance > 23) return;
    stepSide *= -1;
    sfx.play('childStep', {
      surface: wet ? 'water' : chapterId === 'kafli6' ? 'stone' : 'grass',
      pan: stepSide, level: (lineSounding ? .33 : .79) * Math.min(1, 6 / Math.max(distance, .1)),
    });
  };
}
// The bug report tool (engine/villa/villa.js): F1, three fingers held or the ?villa=1 button holds the game as the book does, and
// the owner draws boxes over the screen and writes what is wrong; the report goes to the dev server's qa/villur/ (tools/serve.mjs),
// or downloads where no server answers. Each part of the game is handed as a thunk: it is read at the moment of the report, and
// one that throws is reported as such instead of stopping the report (engine/villa/skyrsla.js).
holdFn = hold;
juniorRef = junior;
sloedlaRef = sloedla;
minnisspilRef = minnisspil;
halsRef = hals;
drawNowFn = () => drawNow();
villaContext = () => ({
    chapterId,
    params: Object.fromEntries(params),
    canvas: () => ({ width: canvas.width, height: canvas.height }),
    clock: () => ({ time: clock.time, paused: clock.paused }),
    stage: () => ({ started: stage.started, elapsed: stage.elapsed, fadeLevel: ui.fadeLevel }),
    location: () => world.location ?? null,
    panels: () => ({ book: book.isOpen, eitt: eitt.isOpen, veiddu: veiddu.isOpen, hals: hals.isOpen, yatzyJunior: junior.isOpen, sloedla: sloedla.isOpen, minnisspil: minnisspil.isOpen, fjolspil: fjolspil.active, journalOpen: !document.getElementById('journal-button').hidden }),
    caption: () => {
      const el = document.getElementById('caption');
      return el.hidden ? null : { speaker: el.querySelector('.caption-speaker').textContent, text: el.querySelector('.caption-text').textContent };
    },
    voice: () => voice.current,
    actors: () => [...world.actors.entries()].map(([name, actor]) => ({ name, position: actor.root?.position.toArray(), heading: actor.heading ?? null })),
    camera: () => ({ position: camera.position.toArray(), target: director.rig.target.toArray(), fov: camera.fov, mode: director.mode }),
    save: () => ({ ...save.get(), chapterAt: defaultChapter(save) }),
    quality: () => ({ name: q.name, renderScale: display.resolutionScale, pixelRatio: renderer.getPixelRatio(), look: chapter.look ?? null }),
    stats: () => window.__demoStats ?? null,
    gpu: () => {
      const gl = renderer.getContext();
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    },
    audio: () => ({ context: audio?.state ?? 'none', musicPosition: music.position, theme: theme?.name ?? (themeUrl ? String(themeUrl).split('/').slice(-2).join('/') : null), playing }),
    wakeLock: () => (wakeLock ? { wanted: wakeLock.wanted, active: wakeLock.active } : null),
    fjolspil: () => ({ active: fjolspil.active, code: fjolspil.code ?? null, seats: fjolspil.seats.list().map(({ seat, kind, name, avatar, present, covered }) => ({ seat, kind, name, avatar, present, covered })) }), // never a guest's id, her secret
    memory: () => (performance.memory ? { usedMB: Math.round(performance.memory.usedJSHeapSize / 1048576), limitMB: Math.round(performance.memory.jsHeapSizeLimit / 1048576) } : null),
    consoleLog: () => consoleLog.entries(),
    timeline: () => world.chapterTimeline ?? null, // when each scene began (a chapter that marks them), for the video tool too
});
// A slice of a later place's build may take 25 ms of a frame while the start button waits (the picture holds still behind it), 8
// while the scene plays (the frame keeps room to draw), and 80 under the black, where no frame is seen (no more: the game clock
// counts a frame as 0.1 s at most, and a black that waits some seconds for a build, the chapter's own, must last that long).
slicing.budget = () => (!stage.started ? 25 : ui.fadeLevel >= 0.999 ? 80 : 8);

// A tab that is hidden draws no frames and the clock stands still: the sound holds with it, also when the page opens hidden.
document.addEventListener('visibilitychange', () => {
  hold('hidden', document.hidden);
  // Keep speech, decision timers and the ascent aligned with the paused audio.
  holdClock('hidden', document.hidden);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) bookAudio.stop();
  else if (!showOpen && audio?.state === 'suspended') audio.resume?.().catch(() => {});
});
hold('hidden', document.hidden);
holdClock('hidden', document.hidden);
// Before the start button any touch wakes the sound, on the loading star too, so the start screen has its music (not under a show:
// onShow puts this page's sound to sleep). After it any touch wakes sound the system has put to sleep (a tablet that was locked),
// and starts a chapter's own song a browser would start only from a touch (engine/audio/song.js: chapter 4's flight song).
wakeOnTouch(audio, window, () => !stage.started && !showOpen && !document.hidden);
window.addEventListener('pointerdown', () => {
  if (!stage.started || showOpen || document.hidden) return;
  music.start();
  chapterSound.touch();
}, { passive: true });
window.addEventListener('pointerup', () => {
  if (!stage.started || showOpen) return; // not under a show: its opening touch would wake the sound onShow just put to sleep
  music.start();
  chapterSound.touch();
}, { passive: true });

const shotName = params.get('shot');
let startReady = true; // false while the start button waits for the warm-up (captures and review shots have none)
let shadersAsked = false; // whether the start place's shaders are built (getReady): behind the black nothing is drawn before that (render)
let warmedPlace = null; // the place last drawn by the warm-up; null: places are not warmed (captures, review shots, ?play=1)
const tParam = params.get('t');
const seekTo = tParam !== null ? Math.min(1800, Math.max(0, Number(tParam) || 0)) : null;

// The sun's shadow map: fixed on the clearing for review shots, following the camera in the scene.
const ORIGIN = new THREE.Vector3();
const shadowFocus = { centre: new THREE.Vector3(), radius: 10 };
let shadowFollowsCamera = false;
lighting.focus(ORIGIN, 10);

let controls = null;

// The warm-up draw (engine/warm-up.js). A material's first draw builds its shaders, a stall of 0.2 to 0.6 s on the reference laptop,
// so before the start button shows, the chapter is drawn once behind the black from the views it names (chapter.warmUp), with what
// would otherwise show for the first time later. The places it will go to (chapter.prepare) are built once the button shows, and
// each is drawn the same way while the button still waits (prepareLater); and as the scene comes to a place it is drawn once more,
// under the black, before the fade back in.
const nextFrames = count => new Promise(resolve => {
  let left = count;
  const step = () => (--left <= 0 ? resolve() : requestAnimationFrame(step));
  requestAnimationFrame(step);
});

/** One warm-up draw from each of `views` (shot names), with `warm`'s objects, and this frame's own view put back after. */
function warmViews(views, warm) {
  slicedInFrame = true;
  const result = warmUp(renderer, scene, camera, {
    objects: warm.objects,
    shadow: warm.shadow ?? true,
    shots: views.map(name => director.poseOf(name)).map(pose => cam => {
      cam.position.copy(pose.position);
      cam.up.set(0, 1, 0);
      cam.lookAt(pose.target);
      cam.fov = pose.fov;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      lighting.focus(pose.focus.centre, pose.focus.radius); // the shadow map looks where this view's would
      world.forest.update?.(0, clock.time); // and the forest is culled, its casters chosen, for this view
    }),
  });
  if (shadowFollowsCamera) {
    director.shadowFocus(shadowFocus);
    lighting.focus(shadowFocus.centre, shadowFocus.radius);
  } else lighting.focus(ORIGIN, 10);
  world.forest.update?.(0, clock.time);
  return result;
}

/**
 * Draw the place in view once, with the chapter's warm-up objects (their throwaways stand on its ground). `place`: the place the
 * chapter is told it is drawn for (chapter.warmUp's), the one in view unless said; null for all the chapter has.
 */
function warmPlace(views, place = world.location) {
  const warm = chapter.warmUp?.(world, { place }) ?? { objects: [], dispose() {} };
  try {
    return warmViews(views, warm);
  } finally {
    warm.dispose?.();
  }
}

/** One draw of `objects` from the view as it is, under the black: models a chapter makes as it comes to a place (kafli2's far friends). */
world.warmObjects = objects => {
  const warmed = warmViews([], { objects });
  (world.warmUps ??= []).push({ label: 'objects', ...warmed });
  return warmed;
};
/**
 * The same a little at a time, for models that come while the scene stands in view (chapter 3's far friends, when the child tapped before
 * they were made: after the title there is no black, and all of them at once held the picture for 0.9 s). They are out of sight while
 * their shaders are built side by side, then a few of their meshes are drawn a frame, and they show.
 */
world.warmObjectsInParts = async objects => {
  const shown = objects.map(o => o.visible);
  for (const o of objects) o.visible = false;
  try {
    const warmed = await warmInParts([], objects, undefined, undefined, true);
    (world.warmUps ??= []).push({ label: 'objects', ...warmed });
    return warmed;
  } finally {
    objects.forEach((o, i) => { o.visible = shown[i]; });
  }
};

// The chapter's first find flies into the book as its card's picture (scene/journal.js). The Fen's drawings are SVGs with a
// hand-drawn filter, and the first such drawing shown builds the filter's shaders on the GPU, a frame of some 0.4 s (and in a new
// game the book's button first shows then too, some 0.1 s more). They are shown once, all but transparent, for a few frames where
// nobody sees a frame stall: behind the start button once it shows, else under the scene's first black (chapter.firstFind: the
// find; only a drawing, an SVG, needs it).
let drawingToWarm = (() => {
  const picture = chapter.firstFind ? book.pictureOf?.(chapter.firstFind) : null;
  return picture && /\.svg([?#]|$)/i.test(picture) ? picture : null;
})();
function warmDrawing() {
  if (!drawingToWarm) return;
  // as the flight shows it (style.css .flying-find: its round frame and glow too)
  const flight = document.createElement('div');
  flight.className = 'flying-find';
  flight.setAttribute('aria-hidden', 'true');
  flight.style.cssText = 'position: fixed; opacity: 0.01; pointer-events: none; z-index: 2147483647;';
  const image = document.createElement('img');
  image.src = drawingToWarm;
  image.alt = '';
  flight.append(image);
  document.body.append(flight);
  // and the book's button, when it is not showing yet (a new game: it comes with the first find), its first drawing as costly
  const button = document.querySelector('.journal-button');
  const copy = button?.hidden ? button.cloneNode(true) : null;
  if (copy) {
    copy.hidden = false;
    copy.removeAttribute('id');
    for (const part of copy.querySelectorAll('[id]')) part.removeAttribute('id');
    copy.setAttribute('aria-hidden', 'true');
    copy.tabIndex = -1;
    copy.style.cssText = 'opacity: 0.01; pointer-events: none; z-index: 2147483647;';
    document.body.append(copy);
  }
  drawingToWarm = null;
  image.decode().catch(() => {}).then(() => nextFrames(6)).finally(() => { flight.remove(); copy?.remove(); });
}

/** Runs `fn` with a place the chapter goes to later (its built `forest`) shown in place of the one in view, and puts that back. */
function withPlace(forest, fn) {
  // the camera's far plane too: a place that sees further while it shows (world/fjall/slope.js's far land) is not told it is hidden again
  const here = { forest: world.forest, heightAt: world.heightAt, far: camera.far };
  here.forest.group.visible = false;
  forest.group.visible = true;
  world.forest = forest;
  world.heightAt = (x, z) => forest.heightAt(x, z);
  try {
    return fn();
  } finally {
    forest.group.visible = false;
    here.forest.group.visible = true;
    world.forest = here.forest;
    world.heightAt = here.heightAt;
    if (camera.far !== here.far) { camera.far = here.far; camera.updateProjectionMatrix(); }
    world.forest.update?.(0, clock.time);
  }
}

// A place drawn once while the start button waits is drawn in parts, a frame each, so the picture behind the button never holds
// long (a place at once was a frame of 2.1-2.4 s): its meshes, and then the chapter's things for it (chapter.warmUp's), grouped by
// the materials they draw with, each group building its own shaders. A group's frame draws only it, on a layer of its own (the
// lights too, so the shaders are the ones the whole scene builds).
const WARM_LAYER = 31;
function warmPart(views, meshes) {
  const lights = [];
  scene.traverse(o => { if (o.isLight) lights.push(o); });
  const added = [...meshes, ...lights].filter(o => !o.layers.isEnabled(WARM_LAYER));
  for (const o of added) o.layers.enable(WARM_LAYER);
  const mask = camera.layers.mask;
  camera.layers.set(WARM_LAYER);
  const casts = meshes.some(castsShadow);
  try {
    return warmViews(views, { objects: meshes, shadow: casts });
  } finally {
    camera.layers.mask = mask;
    for (const o of added) o.layers.disable(WARM_LAYER);
  }
}
/**
 * The shaders of `roots`, built side by side before they are drawn (engine/warm-up.js buildAhead): many at a time behind the black, a few
 * once the child sees the picture, so a tap, the title's flight or the story never waits for a long queue.
 */
const shadersAhead = (roots, alive) => buildAhead(renderer, scene, camera, roots, {
  tick: () => nextFrames(1), atOnce: () => (startReady ? 4 : 16), alive,
});
/** Not while a game has the canvas (Háls og hali draws its board on it, over the book, before the child has tapped Byrja). */
async function canvasFree() {
  while (hals.isOpen) await nextFrames(15);
}
/**
 * Draw `roots` from `views` a group of their meshes a frame (above), each inside `around` (a place shown for it), their shaders asked
 * for first (that goes on while the scene plays in view, for it holds nothing). The draws stop when the scene plays in view (it draws
 * a place as it comes there; not with `inView`) or if `alive()` becomes false (place released mid-warm-up); returns the sums.
 */
async function warmInParts(views, roots, around = fn => fn(), alive = () => true, inView = false) {
  const sum = { draws: 0, programs: 0, ms: 0, frames: 0, longestPart: 0 };
  await canvasFree();
  sum.programs += await shadersAhead(roots, alive);
  for (const meshes of warmParts(roots)) {
    await canvasFree();
    if (!alive() || (!inView && stage.started && ui.fadeLevel < 0.999)) break;
    const part = around(() => warmPart(views, meshes));
    if (ui.fadeLevel < 0.999 && !hals.isOpen) drawNow(); // the view behind the button over the part's draws
    sum.draws += part.draws;
    sum.programs += part.programs;
    sum.ms += part.ms;
    sum.frames++;
    sum.longestPart = Math.max(sum.longestPart, Math.round(part.ms));
    await nextFrames(1);
  }
  return sum;
}
/** The chapter's warm-up for `place` (null: all of it), made inside `around`; its own things (not the actors) out of sight between frames. */
async function warmChapterInParts(views, place, forest = null) {
  const alive = () => !forest || !locations || locations.isAlive(place, forest);
  if (!alive()) return { draws: 0, programs: 0, ms: 0, frames: 0, longestPart: 0 };
  const around = forest ? fn => withPlace(forest, fn) : fn => fn();
  const actors = new Set([...world.actors.values()].map(actor => actor.root));
  const warm = around(() => chapter.warmUp?.(world, { place }) ?? { objects: [], dispose() {} });
  const own = warm.objects.filter(o => !actors.has(o));
  const shown = own.map(o => o.visible);
  for (const o of own) o.visible = false;
  try {
    return await warmInParts(views, forest ? [forest.group, ...own] : own, around, alive);
  } finally {
    own.forEach((o, i) => { o.visible = shown[i]; });
    warm.dispose?.();
  }
}
/**
 * The rest of the place the chapter starts in, once the button shows: all that is in the scene and was not in the views drawn before
 * it (what hides until the story shows it, the far side of the forest, the sun's face), the dust every walker kicks up, and the
 * things the story makes along the way there (chapter.things). What is drawn already is quick.
 *
 * A child who taps before it is done waits for it with the title standing (or behind the black), REST_WAIT ms at most: else the title
 * would stop in its flight and the story's first scene in its first steps, wherever a shader was left to build.
 */
const REST_WAIT = 4000;
let restDrawn = null; // the drawing of the rest and of what the chapter makes later, from when it begins (prepareLater)
async function warmTheRest() {
  const things = [];
  try {
    things.push(warmDust(world), await chapter.things(world));
    return await warmInParts([], [scene]);
  } catch (error) {
    // said once, here; the story draws it as it comes to it, and the later places are built all the same
    console.warn('[warm-up] the rest of the start place could not be drawn ahead:', error?.message ?? error);
  } finally {
    for (const made of things) made?.dispose();
  }
}
/** Draw a place the chapter goes to later once (its built `forest`), shown for that in place of the one in view, in parts. */
function warmPrepared(name, forest) {
  return warmChapterInParts(chapter.locations[name].warmUp ?? [], name, forest);
}

/** Everything that is done behind the black before the start button shows: the start place and the chapter, drawn once. */
/** Until every load in `loading` (world.loading: a set each load leaves as it settles) has settled, those added meanwhile too. */
async function settled(loading) {
  while (loading?.size > 0) await Promise.allSettled([...loading]);
}

async function getReady() {
  await characterLodsReady(); // the shadow casters the levels bring are drawn too
  await nextFrames(2); // the script's setup has run and the start shot holds
  await settled(world.loading); // and the files its setup asked for are in (Mosi's saddle), so they are drawn here too
  const warmed = [];
  const warm = chapter.warmUp?.(world, { place: world.location }) ?? { objects: [], shots: [], dispose() {} };
  try {
    const ahead = await shadersAhead([scene]);
    shadersAsked = true;
    const drawn = warmViews(warm.shots ?? [], warm);
    warmed.push({ label: 'start', ...drawn, programs: ahead + drawn.programs });
  } finally {
    warm.dispose?.();
  }
  if (warm.tray?.length) {
    // The tray's pockets are built once and laid out under the black, so its first show in the story is not a long frame.
    ui.tray.prepare(warm.tray);
    ui.tray.show(warm.tray);
    await nextFrames(2);
    ui.tray.hide();
  }
  // The places the chapter cuts to later with no black to hide their first draw (chapter.readyFirst: chapter 4's Árdalurinn), built,
  // made ready (the place's own ready(): what it loads) and drawn here, in parts, before the button shows. A quick tap would leave
  // them to the scene, in view or under a long black.
  for (const name of locations ? chapter.readyFirst ?? [] : []) {
    const began = performance.now();
    slicing.stats = { slices: 0, longest: 0 };
    let forest;
    try {
      forest = await locations.prepare(name, { sliced: true, slice: slicing });
      await chapter.locations[name].ready?.(world, forest);
    } catch (error) {
      // said once, here; the scene builds it at once as it goes there (locations.js drops a failed build)
      console.warn(`[warm-up] ${name} could not be readied before the start; the scene builds it as it goes there:`, error?.message ?? error);
      continue;
    }
    if (!forest) continue;
    const entry = { label: name, built: Math.round(performance.now() - began), slices: slicing.stats.slices, longest: Math.round(slicing.stats.longest) };
    warmed.push(Object.assign(entry, await warmPrepared(name, forest)));
  }
  softFocus?.warm();
  if (!hals.isOpen) drawNow();
  world.warmUps = warmed; // for a probe: { label, draws, ms, programs } of each warm-up (prepareLater adds the places')
  console.info('[warm-up]', warmed.map(describeWarm).join('; '));
}

const describeWarm = w => `${w.label}: ${w.built ? `built in ${w.built} ms (${w.slices} slices, the longest ${w.longest} ms)${w.draws ? ', ' : ''}` : ''}${w.draws ? `${w.draws} draws, ${w.programs} programs, ${Math.round(w.ms)} ms${w.frames ? ` over ${w.frames} frames (the longest ${w.longestPart} ms)` : ''}` : ''}`;

/** What the chapter makes later (chapter.later), made and drawn while the button still waits; else the chapter makes it itself. */
async function makeLater(warmed) {
  if (!chapter.later?.make || stage.started) return;
  try {
    const began = performance.now();
    await chapter.later.make(world);
    const entry = { label: 'later', made: Math.round(performance.now() - began) };
    // all the chapter's warm-up again, with what it made, from the view behind the button, in parts (what is drawn already is quick)
    if (!stage.started) Object.assign(entry, await warmChapterInParts([], null));
    warmed.push(entry);
  } catch (error) {
    // said once, here; the chapter makes it where it needs it, and the places are built all the same
    console.warn('[warm-up] what the chapter makes later could not be made ahead:', error?.message ?? error);
  }
}

/**
 * Once the start button shows: the rest of the start place; then what the chapter makes later (chapter.later: its files fetched as the
 * button shows, the rest made while the button still waits, else the chapter makes it under a black of its own), for it may stand in
 * the first view (chapter 3's far friends); then the opening film's pictures, before a first play of chapter 1; then the places the
 * chapter goes to later (chapter.prepare), built one after another a slice at a time (the scene's first change of place waits for its
 * build if the child gets there first), each drawn once while the button still waits or the screen is black (else the scene draws
 * each as it comes there, under the black: the frame loop). A warm-up's draws on the canvas are drawn over at once with the view
 * behind the button.
 */
async function prepareLater() {
  const warmed = (world.warmUps ??= []), film = cover?.film;
  chapter.later?.fetch?.(world);
  if (!stage.started) warmDrawing();
  const first = (async () => {
    if (chapter.things) warmed.push({ label: 'rest', ...await warmTheRest() });
    await makeLater(warmed);
  })();
  if (chapter.things) restDrawn = first; // what a quick tap waits for
  await first;
  // the opening film's own pictures (chapters/formali-film.js): a child who has tapped by now watches its globe for ten seconds first
  await film?.ready({ waiting: () => cover?.film === film && !hals.isOpen, over: drawNow })
    .catch(error => console.warn('[warm-up] the opening film could not be made ready ahead:', error?.message ?? error));
  for (const name of locations ? chapter.prepare ?? [] : []) {
    const began = performance.now();
    slicing.stats = { slices: 0, longest: 0 };
    let forest;
    try {
      forest = await locations.prepare(name, { sliced: true, slice: slicing });
    } catch (error) {
      // said once, here; the scene builds it at once as it goes there (locations.js drops a failed build)
      console.warn(`[warm-up] ${name} could not be built ahead; the scene builds it as it goes there:`, error?.message ?? error);
      continue;
    }
    if (!forest) continue;
    const entry = { label: name, built: Math.round(performance.now() - began), slices: slicing.stats.slices, longest: Math.round(slicing.stats.longest) };
    // drawn while the button waits, in parts; once the scene plays in view the rest is drawn as the scene comes there, under its black,
    // and the shaders for it are asked for here, so that black is short
    if (!stage.started || ui.fadeLevel >= 0.999) Object.assign(entry, await warmPrepared(name, forest));
    else entry.programs = await shadersAhead([forest.group], () => locations.isAlive(name, forest));
    warmed.push(entry);
  }
  console.info('[warm-up] later:', warmed.filter(w => w.label !== 'start').map(describeWarm).join('; '));
}

function update(dt) {
  journal.update(dt); // before the scene: a flight the scene starts in this frame is counted from the next
  stage.update(dt);
  wind.update(clock.time);
  updateMusic(); // if the clock lost time (a long frame) the sound is brought back to the playhead
  updateChapterSound(); // and a chapter's own song, the game held or not, as the theme
  updateSfx(dt); // the forest's birds and rustles
  if (dance) {
    followed = followBeat(followed, beatsAt(musicTime(), dance), dt, dance, stage.seeking || clock.frozen);
    wind.setBeats(followed.beats); // the forest sways smoothly in time: the trees once in four beats, the ferns in two, the grass ripples every beat
    wind.setDance(danceOf(followed.beats, dance)); // and on each strong beat the flowers nod and the mushrooms hop
  }
  updateActors(world.actors.values(), dt); // a rider after its host, whatever the chapter's order
  world.effects.update(dt); // after the actors, so a trail follows where a rider is now
  if (controls) controls.update();
  else director.update(dt);
  softFocus?.update(dt); // after the camera and before the forest, which sorts its triangles by it
  if (shadowFollowsCamera) {
    director.shadowFocus(shadowFocus);
    lighting.focus(shadowFocus.centre, shadowFocus.radius);
  }
  world.forest.update?.(dt, clock.time); // after the camera and shadow focus: culling uses this frame's view
  updateCharacterLods(camera, renderer.domElement.height); // the characters' levels too
  sky.update(clock.time, camera);
  sunFace.update(clock.time, camera); // after the camera has moved: both sit 600 m from where it is now
  mosiCloud.update(clock.time, camera);
}

let scriptTask = null; // the chapter's script, once it runs: when it ends, the hand-over (below)
function startScene() {
  scriptTask = stage.start(chapter.script);
}

// The hand-over (spec section 8): a chapter whose script has ended and that names the next one (chapter.next: kafli1's is kafli2, kafli2's kafli3, kafli3's kafli4, kafli4's kafli5, kafli5's kafli6) puts
// a raised "Áfram" pill over the open book, in the book's style (book.css .next-chapter), and a tap on it goes on to that chapter's
// page. It stands under a game the book opens (it comes before them on the page), and stays if the child shuts the book.
// A chapter played again (playedAgain: the child came back to it from the book's map) leads instead to where the story has come
// to, while a chapter is left unfinished (engine/book/map-chapters.js onwardChapter); with every chapter finished it leads on to
// the next in order, as a first play does.
let handedOver = false;
function handOver() {
  if (handedOver || !scriptTask?.done || scriptTask.failed || scriptTask.cancelled) return;
  handedOver = true; // decided once, as the script ends
  const onward = onwardChapter({ playing: chapterId, next: chapter.next ?? null, again: playedAgain, save });
  if (!onward) return; // the last chapter: nowhere to go on to
  const next = chapterSearch(onward, location.search).slice(1);
  const button = document.createElement('button');
  button.id = 'next-chapter';
  button.type = 'button';
  button.className = 'next-chapter';
  const returning = playedAgain && onward !== chapter.next;
  const label = returning ? 'Aftur í söguna' : 'Næsti kafli';
  button.innerHTML = '<span></span><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 24h24M24 11l13 13-13 13" stroke-width="7"/></svg>';
  button.querySelector('span').textContent = label;
  const festival = onward === 'hatid' && playedAgain && defaultChapter(save) === 'hatid';
  if (festival) {
    button.classList.add('back-to-festival');
    button.querySelector('span').innerHTML = 'Aftur á<br>Stjörnuhátíðina';
  }
  button.setAttribute('aria-label', onward === 'hatid' ? (festival ? 'Aftur á Stjörnuhátíðina' : 'Áfram á Stjörnuhátíðina') : label);
  pictureOn(button, onward);
  button.addEventListener('click', () => goToChapter(`?${next}`));
  document.getElementById('book').after(button);
  if (chapterId !== 'kafli3') world.remindBook?.();
}

// The small gold star (style.css: .loading) has breathed in the middle of the black since the page's first paint (index.html shows
// it itself, unless the address asks for a review picture: shot=, t=). Only the start screen keeps it from here, until Byrja shows;
// a review picture never has it, and a scene with no start button begins now.
let opening = null, cover = null, card = null;
const loading = document.getElementById('loading');
if (shotName || !chapter.script || seekTo !== null || params.get('play') === '1') loading.hidden = true;

// The front bookmark uses only signs of a place. A friend may show on
// the way to a chapter once Egill is already inside the story.
function pictureOn(button, id, sign = false) {
  const name = sign
    ? { kafli1: 'merki-hjartatre', kafli2: 'merki-fiskur', kafli3: 'merki-ljosfluga', kafli4: 'merki-vaengur', kafli5: 'merki-notur', kafli6: 'merki-spor', hatid: 'merki-ljosfluga' }[id]
    : { kafli1: 'kambedla-1', kafli2: 'uggedla-1', kafli3: 'thorsedla-1', kafli4: 'flugedla-1', kafli5: 'sloedla-1', kafli6: 'sporin-1', hatid: 'allir-1' }[id];
  if (!name) return;
  const img = document.createElement('img');
  img.alt = '';
  img.draggable = false;
  img.addEventListener('error', () => img.remove(), { once: true });
  img.src = new URL('./assets/ferdin/' + name + '.webp', import.meta.url).href;
  button.prepend(img);
}

async function goHome(arriving) {
  atHome = true;
  journal.show(false);
  hold('home', !book.isChildOpen);
  const button = document.getElementById('start');
  loading.hidden = true;
  button.classList.remove('pressed');
  button.textContent = 'Opna bókina';
  button.setAttribute('aria-label', button.textContent);
  document.getElementById('byrjun-dyr').setAttribute('aria-label', button.textContent);
  document.body.classList.add('byrjun', 'heima', 'heima-bid');
  ui.setFade(1);
  button.hidden = false;
  button.addEventListener('click', () => {
    if (book.isOpen || anyGameOpen() || document.hidden || villaOpen) return;
    voice.unlock?.();
    music.start();
    book.open('contents', 'child');
  });
  const progress = save.get();
  if (arriving && storyComplete(progress)) {
    const letter = document.querySelector('#book [data-keepsake="k1-letter"]');
    if (letter) {
      const leaf = travelLeaf(document, 'home', 'leaf-homeward');
      letter.append(leaf);
      setTimeout(() => leaf.remove(), 3500);
    }
    const clean = new URL(location.href);
    for (const key of ['chapter', 'play', 'intro']) clean.searchParams.delete(key);
    history.replaceState(history.state, '', clean);
  }
  try {
    const screen = await import('./chapters/byrjun-screen.js');
    const intro = await screen.prepareCover(audio, false);
    cover = intro.mount({ world, output, button, resume: false, progress });
    document.body.classList.remove('heima-bid');
    ui.setFade(0);
  } catch (error) {
    // The poster and the working book button stay even if the 3D art is unavailable.
    console.warn('[heima]', error);
  }
  if (!arriving) forrit.startScreen();
  startReady = true;
}

if (chapterId === 'heim') {
  director.cut('home', { check: false });
  startReady = false;
  goHome(false);
} else if (shotName || !chapter.script) {
  // Review mode: hold a static shot. With t, jump the animation there and freeze. The book is as silent as the rest.
  bookAudio.muted = true;
  const fallbackShot = shots[chapter.startShot] ? chapter.startShot : (shots.hero ? 'hero' : Object.keys(shots)[0]);
  director.cut(shots[shotName] ? shotName : fallbackShot);
  if (seekTo !== null) {
    clock.step(seekTo);
    for (const actor of world.actors.values()) actor.mixer.setTime(seekTo);
    clock.freeze();
  }
} else {
  // The script runs at once so its setup (positions, first shot) shows behind the start button;
  // `yield s.ready()` in the script holds it there until begin().
  shadowFollowsCamera = true;
  director.cut(chapter.startShot || 'hero', { check: false });
  startScene();
  if (seekTo !== null) {
    // Deterministic seek: run the scene from the start in fixed steps, silently, then freeze.
    voice.muted = true;
    music.muted = true;
    sfx.muted = true;
    bookAudio.muted = true;
    stage.seeking = true;
    ui.setFade(1);
    stage.begin();
    const step = 1 / 30;
    for (let t = 0; t < seekTo - 1e-9 && !scriptTask?.done; t += step) {
      const dt = Math.min(step, seekTo - t);
      clock.step(dt);
      update(dt);
      // A script waiting on a promise (loading, say) gets the chance to see it settle, as do the files the scene is loading.
      for (let tries = 0; (stage.scheduler.pending > 0 || world.loading?.size > 0) && tries < 500; tries++) {
        await new Promise(resolve => setTimeout(resolve, 10));
      }
    }
    stage.seeking = false;
    if (playing) {
      // ?play=1 too: it stands at t until a tap, the touch the browser wants before it lets sound begin, and plays on from there
      clock.setPaused(true);
      addEventListener('pointerdown', () => {
        voice.muted = music.muted = sfx.muted = bookAudio.muted = false;
        music.start();
        clock.setPaused(false);
      }, { once: true, capture: true });
    } else clock.freeze();
    // A frozen capture can go on from t in the same fixed steps, silently: tools/clip-probe.mjs plays a whole show through this way.
    if (!playing) {
      window.__advance = async (seconds, step = 1 / 30) => {
        stage.seeking = true;
        for (let t = 0; t < seconds - 1e-9; t += step) {
          const dt = Math.min(step, seconds - t);
          clock.step(dt);
          update(dt);
          for (let tries = 0; (stage.scheduler.pending > 0 || world.loading?.size > 0) && tries < 500; tries++) {
            await new Promise(resolve => setTimeout(resolve, 10));
          }
        }
        stage.seeking = false;
      };
    }
    forrit.started();
  } else if (params.get('play') === '1') {
    forrit.started();
    ui.setFade(1);
    stage.begin();
  } else {
    // Wait for a tap: it starts the scene and also lets the browser play the recorded voice. Until the chapter has been drawn
    // once (getReady) the screen stays black and the button hidden.
    ui.setFade(1);
    startReady = false;
    // Meanwhile the small gold star goes on breathing in the middle of the black (style.css: .loading; showing since the page's
    // first paint, index.html); it fades out as the black lifts.
    loading.hidden = false;
    const button = document.getElementById('start');
    // A child who skipped the film can still return straight to the
    // unanswered Eitt invitation. Their first star already proves a visit.
    const openingSave = save.get();
    const visited = playedAgain || openingSave.stars.includes('k1_kambedla');
    const prologue = !handoff && wantsOpening(chapterId, syning, visited, openingSave.seen, params.get('intro'));
    // The cover and film lead straight into the chapter card. Opening the
    // chapter from the map puts Byrja on the card instead. Always one tap.
    const frontPage = !handoff && !syning && !chapter.startButton && world.actors.has('egill') &&
      (!params.get('chapter') || chapterId === 'kafli1');
    const introduction = frontPage
      ? import('./chapters/byrjun-screen.js').then(module => module.prepareCover(audio, prologue))
        .catch(error => { console.warn('[forsíða]', error); return null; })
      : null;
    const leaf = !syning && !chapter.startButton && (chapterRow(chapterId) || chapterId === 'hatid')
      ? import('./chapters/kaflaskil.js').then(module => module.prepareChapter(world, audio, output))
        .catch(error => { console.warn('[kaflaskil]', error); return null; })
      : null;
    // A chapter may have a start of its own (chapter.startButton(document) resolves to { element, button }, laid on the page hidden,
    // or to null for Byrja): fidrildi3d's glasses. Its button's tap is Byrja's (it clicks Byrja), the one tap, and the touch that lets
    // sound begin.
    const ownStart = Promise.resolve().then(() => chapter.startButton?.(document) ?? null).catch(error => {
      console.error('[start]', error);
      return null;
    });
    // pressed as the finger comes down (style.css .start.pressed), before the click: the press shows in the next frame
    button.addEventListener('pointerdown', () => button.classList.add('pressed'));
    button.addEventListener('pointercancel', () => button.classList.remove('pressed'));
    button.addEventListener('click', () => {
      button.hidden = true;
      forrit.started();
      const automatic = Boolean(cover || prologue);
      if (cover) cover.enter();
      else if (!card || prologue) ui.setFade(1);
      voice.unlock?.(); // prime reusable <audio> inside the user gesture for iOS Safari
      music.start(); // the first touch: the browser lets sound begin, and the theme with it
      const awake = soundAwake(audio, 2500); // keep frame-0 effects until the context is awake
      // and, on a quick tap, until the rest of the place is drawn (warmTheRest); a show that starts itself has black of its own for it
      const drawn = restDrawn && !chapter.startsItself
        ? Promise.race([restDrawn, new Promise(resolve => setTimeout(resolve, REST_WAIT))]) : null;
      if (!automatic && !card) {
        Promise.all([awake, drawn]).then(() => stage.begin());
        return;
      }
      // Prime the theme in the user gesture, then keep it and the chapter at rest until the last frame.
      hold('formali', true);
      holdClock('formali', true);
      let finished = false;
      function begin() {
        if (finished) return;
        finished = true;
        opening = null;
        card?.dispose();
        card = null;
        hold('formali', false);
        holdClock('formali', false);
        stage.begin();
      }
      let revealed = false;
      function finish(seen, skippedEarly) {
        if (finished || revealed) return;
        revealed = true;
        opening = null;
        cover?.dispose();
        cover = null;
        if (seen) rememberOpening(save, skippedEarly);
        if (card) {
          try {
            ui.setFade(0);
            opening = card.play({ automatic, paused: villaOpen, finish: begin });
            return;
          } catch (error) { console.warn('[kaflaskil]', error); }
        }
        ui.setFade(1);
        begin();
      }
      // On a very quick first tap let the narrator finish loading alongside audio unlock.
      // A slow or offline request must still hand the page to the child.
      const titleReady = !automatic && card?.ready
        ? Promise.race([card.ready, new Promise(resolve => setTimeout(resolve, 1500))]) : null;
      Promise.all([introduction, awake, titleReady, drawn]).then(async ([intro]) => {
        if (!automatic) return finish(false);
        // A missing cover asset must not skip the child's first story.
        if (!intro) {
          const film = await import('./chapters/formali.js');
          intro = { start: film.startOpening, sound: [null, await film.openingSound(audio)] };
        }
        const [doorSound, buffer] = await (cover?.replaySound ?? intro.sound);
        const introPlayer = intro.start({ world, context: audio, output, buffer, finish, cover,
          doorSound, prologue: prologue || Boolean(cover?.replaySound), paused: villaOpen });
        if (revealed) return; // the film may have handed off during its first draw
        opening = introPlayer;
        cover = null; // ownership passes to the film until it clears the threshold
        ui.setFade(0);
      }).catch(error => { console.error('[formáli]', error); finish(false); });
    }, { once: true });
    getReady().catch(error => console.error('[warm-up]', error)).finally(async () => {
      warmedPlace = world.location; // from now on a place the scene comes to is drawn once before it shows
      // A show that starts itself (chapter.startsItself: chapter 5's music show from the book's tile, chapters/kafli5.js `show`)
      // begins here, as a video does when its tile is tapped, if the browser lets sound begin with no touch in this page (the tap
      // on the tile, in the page round the frame, was the touch). Where it does not, the show's own start waits for one, below.
      const canAutoSound = syning || !audio || audio.state === 'running' || !navigator.userActivation || navigator.userActivation.hasBeenActive;
      if (chapter.startsItself && canAutoSound && await soundAwake(audio)) {
        loading.classList.add('done');
        const show = starShows;
        setTimeout(() => { if (show === starShows && loading.classList.contains('done')) loading.hidden = true; }, 600); // once it has faded
        startReady = true;
        ownStart.then(own => own?.element.remove());
        button.click(); // what Byrja does: the scene begins from black
        prepareLater().catch(error => console.error('[warm-up]', error));
        return;
      }
      if (introduction) {
        try {
          const intro = await introduction;
          const resume = !prologue && (chapterId !== 'kafli1' || visited || openingSave.seen.includes('formali'));
          const offerReplay = offerOpeningAgain(chapterId, visited, openingSave, params.get('intro'));
          if (intro) {
            cover = intro.mount({ world, output, button, resume, progress: openingSave, offerReplay });
            if (resume) pictureOn(button, chapterId, true);
          }
        } catch (error) {
          console.warn('[forsíða]', error);
        }
      }
      if (leaf) {
        try {
          card = (await leaf)?.mount() ?? null;
          if (!cover && !prologue) card?.show(button);
        } catch (error) { console.warn('[kaflaskil]', error); }
      }
      loading.classList.add('done');
      const show = starShows;
      setTimeout(() => { if (show === starShows && loading.classList.contains('done')) loading.hidden = true; }, 600); // once it has faded
      // If the cover failed to mount, don't expose a chapter behind the
      // start button before the prologue's late title reveal.
      if (prologue && !cover) ui.setFade(1);
      else ui.setFade(cover || card ? 0 : .35);
      // The tap on a chapter picture was the start gesture. Keep a single
      // fallback button only where the new page still needs a local gesture.
      if (handoff && leaf && await soundAwake(audio) && !document.hidden && !villaOpen && !book.isOpen) {
        startReady = true;
        // The rest of the place begins first (warmTheRest): the title waits for it, as after a quick tap.
        const later = prepareLater();
        button.click();
        later.catch(error => console.error('[warm-up]', error));
        return;
      }
      ownStart.then(own => {
        if (!own) {
          button.hidden = false;
          return;
        }
        own.element.hidden = false;
        own.button.addEventListener('click', () => { own.element.remove(); button.click(); }, { once: true });
      });
      forrit.startScreen();
      startReady = true;
      prepareLater().catch(error => console.error('[warm-up]', error));
    });
  }
}

if (params.get('orbit') === '1') {
  const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
  controls = new OrbitControls(camera, canvas);
  controls.target.copy(director.rig.target);
  controls.update();
}

const debugEl = document.getElementById('debug');
debugEl.hidden = params.get('debug') !== '1';

function drawNow() {
  renderer.info.reset(); // one count per frame, shadow pass included (autoReset is off)
  if (opening) opening.draw();
  else if (cover) cover.draw();
  else if (card) card.draw();
  else if (gler?.on) gler.draw();
  else {
    if (shadowsDue) {
      renderer.shadowMap.autoUpdate = false;
      if (shadowsDue(shadowFocus.centre)) renderer.shadowMap.needsUpdate = true;
    }
    if (!softFocus?.draw()) renderer.render(scene, camera);
    renderer.shadowMap.autoUpdate = true;
    world.chapterState?.ride?.drawHome?.();
  }
  vignette?.drawn(!opening && !cover && !card);
}
// While the child's book covers the screen the game stands still behind it (the clock is held), and the canvas keeps the last frame it
// was given: nothing is drawn again, not the same frozen scene every frame for nothing. A resize clears the canvas, so that draws once.
// A book a script opened holds nothing, so the scene goes on under it. `drew` says whether this frame was drawn.
let canvasCleared = false;
let drew = true;
window.addEventListener('resize', () => { canvasCleared = true; }); // after the renderer's own, which does the clearing
canvas.addEventListener('webglcontextrestored', () => { canvasCleared = true; }); // a lost WebGL context (a tablet's sleep) clears it too
const sceneCovered = () => clock.paused && (villaOpen || book.isOpen || eitt.isOpen || veiddu.isOpen || junior.isOpen || sloedla.isOpen || minnisspil.isOpen) && !canvasCleared;
function render() {
  if (hals.isOpen) { // the game draws its board on this canvas: the chapter waits
    drew = false;
    vignette?.drawn(false);
    return;
  }
  if (!startReady && !shadersAsked) { // behind the black: a thing's first draw would build its shader while the page stands still, one after another
    drew = false;
    return;
  }
  drew = !sceneCovered();
  if (!drew) return;
  canvasCleared = false;
  drawNow();
}
const stats = installStats({
  renderer, scene, q, render: drawNow, debugEl,
  getScale: () => display.resolutionScale,
  extra: () => `scene ${stage.elapsed.toFixed(1)} s  camera ${director.mode}`,
});


// A black the scene holds for longer than a moment (it waits for a place's build, or for models it makes there) shows the start's
// small gold star breathing in its middle (style.css: .loading), as the black before the start button does; it fades with the black.
const STAR_AFTER = 1000; // ms of black before the star shows
const star = document.getElementById('loading');
let blackSince = null;
let starShows = 0; // each show of the star: a fade-out hides it only if it has not shown again meanwhile
function starInTheBlack(now) {
  // (a 3D show's end card stands on black, and that black is no wait: no star under "Aftur" and "Hætta"; nor is the black the
  // story's end leaves, which the chapter says, world.storyOver: the festival's after the ride back, where the book opens over
  // it and nothing more comes)
  if (stage.started && ui.fadeLevel >= 0.999 && !world.storyOver && !document.querySelector('.dans-end')) {
    blackSince ??= now;
    if (now - blackSince >= STAR_AFTER && (star.hidden || star.classList.contains('done'))) {
      starShows++;
      star.hidden = false;
      star.classList.remove('done');
    }
  } else if (blackSince !== null) {
    blackSince = null;
    if (!star.hidden && !star.classList.contains('done')) {
      star.classList.add('done');
      const show = starShows;
      setTimeout(() => { if (show === starShows && star.classList.contains('done')) star.hidden = true; }, 600); // once it has faded
    }
  }
}

let last = performance.now();
let frames = 0;
let failures = 0;
const frameDue = createFrameCap(Number(params.get('fps')) || 0);
renderer.setAnimationLoop(now => {
  if (!frameDue(now)) return;
  const real = (now - last) / 1000;
  last = now;
  if (opening) {
    updateMusic(); // completes the pause of the theme primed by Byrja
    opening.tick(villaOpen);
    if (real > 0 && real < .5) adapt(real, villaOpen || document.hidden || slicedInFrame);
    slicedInFrame = false;
    return;
  }
  if (showOpen) return; // the show's frame covers the screen and the clock is held: the frame is the only thing drawing
  cover?.tick(real, villaOpen || book.isOpen || anyGameOpen());
  if (!cover) card?.tick(real, villaOpen || book.isOpen || anyGameOpen());
  try {
    const dt = clock.tick(real);
    if (clock.paused && (sceneCovered() || hals.isOpen)) {
      journal.update(0);
      updateMusic();
      updateChapterSound();
    } else {
      update(dt);
    }
  } catch (error) {
    // Keep drawing: a broken scene object must not freeze the picture. Report the first few.
    if (failures++ < 5) console.error('[frame]', error);
  }
  handOver(); // the script may have ended in this frame
  if (world.storyOver && !atHome && playing && !syning && seekTo === null) goHome(true);
  if (atHome && scriptTask?.done && book.isOpen && !book.isChildOpen) book.handToChild();
  if (scriptTask?.done && !window.__chapterEnd) window.__chapterEnd = true; // for the video tool (tools/chapter-video.mjs): the script is over
  if (warmedPlace !== null) starInTheBlack(now);
  if (warmedPlace !== null && stage.started && ui.fadeLevel >= 0.999) warmDrawing();
  if (warmedPlace !== null && world.location !== warmedPlace) {
    // The scene has just come to a place and set it up, and the screen is black: draw it once before its first frame shows. A place
    // cut to with no black (s.goTo with fade 0) is not drawn here, in view, where the draw would be a long frame: the chapter has
    // drawn it under an earlier black (world.warmObjects; chapter 4's Árdalurinn under the white tree's).
    warmedPlace = world.location;
    music.lenient(PLACE_CHANGE);
    try {
      if (ui.fadeLevel >= 0.999) warmPlace(chapter.locations?.[world.location]?.warmUp ?? []);
    } catch (error) {
      console.error('[warm-up]', error);
    }
  }
  render();
  // Skip stats/adapt on long tab-backgrounding gaps (> 0.5 s) so waking from sleep never drops dynamic resolution or logs 0 fps.
  if (drew && real > 0 && real <= 0.5) {
    stats.sample(real);
    // not to frames under the black (the warm-up, a build) nor to ones with a slice of a build in them: they say nothing of
    // drawing; nor to ones not drawn
    adapt(real, clock.frozen || ui.fadeLevel >= 0.999 || slicedInFrame);
  }
  slicedInFrame = false;
  if (++frames >= 20 && lodsReady && startReady) window.__demoReady = true;
});
Object.assign(window, { __timeline: () => world.chapterTimeline ?? null, __world: world, __scene: stage, __director: director, __journal: journal, __book: book, __eitt: eitt, __veiddu: veiddu, __hals: hals, __fjolspil: fjolspil, __junior: junior, __minnisspil: minnisspil, __save: save, __music: music, __sfx: sfx, __audio: { context: audio, output }, __wakeLock: wakeLock });

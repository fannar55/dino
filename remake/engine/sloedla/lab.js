import { createMultiplayerIntro } from '../fjolspil/intro.js';
// Slóeðla's concert, played inside the book or directly from sloedla-lab.html.
// Each song owns everything it plays (v2/format.js, v2/songs/) and is played
// by a player of its own (v2/player.js), so a hit or a miss changes what is heard. The menu (menu.js, menu-view.js) asks who plays,
// then shows the songs as cards; the DJ speaks once the first tap has woken the sound (a browser lets sound begin only from a
// touch). Tapping a song asks "Spila þetta lag?" before the round. Afterward come the stars, "Spilum aftur" and "Annað lag".
//
// The address says how (all optional):
//   lag=<id>              which song is picked (v2/songs/index.js)
//   aftur=1               from the book: replay the last performance, including its level and lanes
//   stig=barn|fullordinn  the child's notes (marked in the song, two beats apart at least) or the grown-ups' (every part's notes)
//   brautir=3|2           three lanes (Kambeðla, Slóeðla, Þórseðla) or two (Slóeðla and Þórseðla; Kambeðla then just plays along)
//   seinkun=<ms>          sound heard this much later than the browser knows (a Bluetooth speaker): kept for the next visit
//   debug=1               the clock's numbers in a corner: the section and its version, the gates, the taps' mean error, fps
//   sjalf=1|illa|ekkert|syna  plays itself (a pretend child), for a look or a capture: well, badly (the calm versions), not at all
//                         (the bare song), or a show of what taps do (well, then nothing, then the dinosaurs back one by one);
//                         the menu opens on the songs with lag= picked, and #play starts it
//   upptaka=1             records the round, picture and sound, into window.__recording (a data: URL of a webm), for a video
//   hljod=0               silent speakers (the sound is still made, and recorded)
//   bakgrunnur=0          the night sky alone, without the forest (a render of the game's own world) under it
//   ahorfendur=0          no crowd (the "vá!", the "æææ", the cheering and the applause: crowd.js)
//   dj=0                  no DJ (the voice that calls out "Tíu í röð!" and the big moments: dj.js)
//   hendur=0              no clapping hands at the sides
//   3d=0                  the stars flat, not in 3D (star-view.js: the owner's star; flat too when there is no WebGL or no star),
//                         and the menu's stage in pictures (stage-flat.js), not the cast in 3D (stage.js)
//   lokaskjar=0..5|fullkominn  the end at once with that many stars, or a perfect game, for a look at it
//   gestur=<b|a|c>:<barn|fullordinn>  a band's look without phones: that dinosaur's lane is a guest's ("Gestur") at that level
//                         (its window, its notes, its speed), played here like the rest
// "Spilum saman" in step 1 opens a room for guests' phones (Fjölspil, fjolspil-song.js): the QR card on the stage, Egill taps
// his dinosaur, guests take the others from their phones, each at her own level.
// Keys for a grown-up at a computer: A S D (or J K L, or the arrows) for the lanes, F and J with two; space or Enter goes on
// in the menu (to the songs, then confirms the picked one) and plays again at the end.

import { createAudioContext, createOutput, soundAwake, wakeOnTouch } from '../audio/output.js';
import { seededRandom } from '../random.js';
import { LEVELS } from './chart.js';
import { groupsOf, laneRules, lineupOf, mineFor, roleOf, rolesOf } from './lineup.js';
import { createFjolspil } from '../fjolspil/fjolspil.js';
import { createBandLobby } from './band-lobby.js';
import { BAND_STORAGE_KEY, createBandHost } from './fjolspil-song.js';
import { createSongClock } from './song-clock.js';
import { createSongSounds } from './sounds.js';
import { createReverb } from './room.js';
import { createCrowd } from './crowd.js';
import { createDj } from './dj.js';
import { createClaps } from './claps.js';
import { createClapHands } from './hands.js';
import { createFestival } from './festival.js';
import { createSongGame } from './game.js';
import { createPlayer } from './v2/player.js';
import { SONGS_V2, loadSongV2 } from './v2/songs/index.js';
import { rootHz } from './key.js';
import { createMenu } from './menu.js';
import { createMenuView } from './menu-view.js';
import { createSparks } from './menu-sparks.js';
import { createBest } from './best.js';
import { createBrot } from './brot.js';
import { createFlatStage } from './stage-flat.js';
import { BACKDROP, FRIENDS } from './friends.js';
import { keepScreenAwake } from '../wake-lock.js';
import { awardSticker } from '../save.js';
import { replayChoice } from './concert.js';
import { timelineOf } from './v2/format.js';
import { countIn } from './concert-audio.js';

const asset = path => new URL(`../../assets/${path}`, import.meta.url).href;

// The friends who play (FRIENDS) and the Fen behind the lanes (BACKDROP) are friends.js's: a guest's tablet draws them too.
const KEYS = {
  3: { a: 0, s: 1, d: 2, j: 0, k: 1, l: 2, arrowleft: 0, arrowdown: 1, arrowup: 1, arrowright: 2 },
  2: { f: 0, j: 1, a: 0, l: 1, d: 0, k: 1, arrowleft: 0, arrowright: 1 },
};
const SEINKUN_KEY = 'mosi-sloedla-seinkun';
const CHOICES_KEY = 'mosi-sloedla-val'; // the menu's last choices on this device: { level, lanes, song }
// the owner's star (Tripo3D) turned so its face looks at the viewer: degrees about x, y, z (assets/sloedla/stjarna/KREDIT.md)
const STAR_FACING = [0, 0, 0];

const params = new URLSearchParams(location.search);
const inBook = params.get('inbook') === '1';
function closeInset() {
  if (!inBook) return 0;
  const close = window.frameElement?.parentElement?.querySelector('.junior-close');
  return close ? Math.max(0, innerWidth - close.getBoundingClientRect().left) + 10 : 0;
}
const saved = readChoices();
const invited = params.get('tutorial') === '1' && !params.has('sjalf') && !params.has('lokaskjar');
const wantsReplay = params.get('aftur') === '1' && !invited && !params.has('sjalf') && !params.has('lokaskjar');
const replay = wantsReplay ? replayChoice(saved, SONGS_V2) : null;
params.delete('stutt'); // A bookmark from an older concert still opens the full song.
const wantedSong = replay?.song ?? params.get('lag') ?? (invited ? 'sloedla' : saved.song);
const options = {
  song: SONGS_V2.find(s => s.id === wantedSong)?.id ?? SONGS_V2[0].id,
  level: (replay?.level ?? params.get('stig') ?? saved.level) === 'fullordinn' ? 'fullordinn' : 'barn',
  lanes: String(replay?.lanes ?? params.get('brautir') ?? saved.lanes) === '2' ? 2 : 3,
  debug: params.get('debug') === '1',
  self: params.get('sjalf'),
  record: params.get('upptaka') === '1',
  crowd: params.get('ahorfendur') !== '0',
  dj: params.get('dj') !== '0',
  hands: params.get('hendur') !== '0',
  backdrop: params.get('bakgrunnur') !== '0',
  stars3d: params.get('3d') !== '0',
  endNow: ['0', '1', '2', '3', '4', '5'].includes(params.get('lokaskjar')) ? Number(params.get('lokaskjar')) : params.get('lokaskjar') === 'fullkominn' ? 'fullkominn' : null,
  guest: guestOf(params.get('gestur')),
  extra: readSeinkun(),
};

const wakeLock = !options.self && !options.record && options.endNow === null ? keepScreenAwake() : null;

/** ?gestur=c:fullordinn → { role: 'c', level: 'fullordinn' }; null for anything else. */
function guestOf(text) {
  const [role, level] = String(text ?? '').split(':');
  return ['a', 'b', 'c'].includes(role) && ['barn', 'fullordinn'].includes(level) ? { role, level } : null;
}

function readChoices() {
  try {
    const choice = JSON.parse(localStorage.getItem(CHOICES_KEY) ?? '{}');
    return choice && typeof choice === 'object' ? choice : {};
  } catch {
    return {};
  }
}
function saveChoices({ level, lanes, song }) {
  try {
    localStorage.setItem(CHOICES_KEY, JSON.stringify({ level, lanes, song, played: saved.played }));
  } catch { /* kept for the visit only */ }
}

function readSeinkun() {
  const given = params.get('seinkun');
  try {
    if (given !== null && Number.isFinite(Number(given))) localStorage.setItem(SEINKUN_KEY, String(Number(given)));
    return (Number(given ?? localStorage.getItem(SEINKUN_KEY)) || 0) / 1000;
  } catch {
    return (Number(given) || 0) / 1000;
  }
}

const $ = id => document.getElementById(id);
const canvas = $('field');
const context = createAudioContext();
const output = context ? createOutput(context) : null;
if (output && params.get('hljod') === '0') output.gain.value = 0;
const mix = context?.createGain(); // everything the round plays, before the page's output
let glue = null; // a gentle compressor over the whole mix, so the band, the parts and the room never clip (a recording takes it here)
let room = null;
if (mix) {
  mix.gain.value = 0.7;
  glue = context.createDynamicsCompressor();
  glue.threshold.value = -12;
  glue.knee.value = 8;
  glue.ratio.value = 4;
  glue.attack.value = 0.004;
  glue.release.value = 0.2;
  mix.connect(glue);
  glue.connect(output);
  room = createReverb(context);
  const wet = context.createGain();
  wet.gain.value = 0.5;
  room.connect(wet);
  wet.connect(mix);
}
// The balance of the round (measured 2026-10-30 with the side notes' loudness.mjs + loudness-report.mjs, K-weighted as loudness
// meters hear; the owner: the music was too low against the rest): the music bus up 2 dB, the crowd down 2 dB, the DJ down 1 dB,
// and the music dips 3 dB under the DJ, not 5. The DJ had peaked 9-14 dB over the music, now about 3-7 (still clear to a child);
// the crowd's cheers had peaked up to 9 dB over it, now about 0-3.
const MUSIC_LEVEL = 1.26;
const CROWD_LEVEL = 1.1;
const DJ_LEVEL = 1.07;
const TALK_DIP = 0.71;
// the crowd's voice, made with ElevenLabs (tools/sloedla-crowd.mjs); fetched and decoded while the start card waits
const crowd = mix && options.crowd ? createCrowd({ context, output: mix, room, src: id => asset(`audio/sloedla/crowd-${id}.mp3`), level: CROWD_LEVEL }) : null;
crowd?.load();
const CLAP_LEVEL = 1.55; // the clapping crowd against the crowd's bus (measured: tools in the side notes, meter-crowd.mjs + clap-report.mjs)
// the crowd clapping along in Stjörnukraftur: real hand claps (claps.js), through the crowd's bus (its level, its share of the room)
const claps = crowd ? createClaps({ context, output: crowd.bus, src: name => asset(`audio/sloedla/klapp/${name}.wav`), level: CLAP_LEVEL }) : null;
claps?.load();
// the music (the band, the dinosaurs' parts, the bells) goes through a bus of its own, which dips under the DJ while he talks, as
// on the radio; the crowd and the DJ go past it
const music = mix ? context.createGain() : null;
music?.connect(mix);
function talkOver(at, seconds) {
  const gain = music.gain;
  gain.cancelScheduledValues(at);
  gain.setTargetAtTime(MUSIC_LEVEL * TALK_DIP, at, 0.04);
  gain.setTargetAtTime(MUSIC_LEVEL, at + seconds, 0.2);
}
const dj = mix && options.dj ? createDj({ context, output: mix, crowd: crowd?.bus, src: id => asset(`audio/sloedla/dj/${id}.mp3`), level: DJ_LEVEL, onTalk: talkOver }) : null;
dj?.load();

function loadImage(src) {
  return new Promise(resolve => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

const loading = Promise.all(Object.values(FRIENDS).map(f => loadImage(f.src).then(image => [f.role, image]))).then(Object.fromEntries);
// The original stills are always available, even on a slow connection.
const portraits = {};
const reduced = matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
for (const [role, file] of Object.entries({ dj:'pteranodon', a:'parasaurolophus', b:'stegosaurus-tail', c:'brontosaurus' })) {
  if (!reduced || role==='dj') loadImage(asset('sloedla/' + file + '.webp')).then(image => { portraits[role] = image; });
}
for (const name of ['mosi', 'trex', 'spinosaurus', 'pteranodon']) {
  loadImage(asset('eitt/' + name + '.webp')).then(image => { portraits[name] = image; });
}
const hands = options.hands ? createClapHands({ src: id => asset(`sloedla/hendur/${id}.svg`) }) : null;
hands?.load();
const backdropLoading = options.backdrop ? Promise.all([loadImage(BACKDROP.wide), loadImage(BACKDROP.upright)]) : Promise.resolve([null, null]);
let backdrop = null;
backdropLoading.then(([image, upright]) => { backdrop = image ? { image, upright, fade: BACKDROP.fade, fadeUpright: BACKDROP.fadeUpright } : null; });
// the stars in 3D (star-view.js, three.js over the field): loaded while the menu waits; null (no WebGL, no star): flat stars
let activeStarView = null;
const starView = options.stars3d && context
  ? import('./star-view.js')
    .then(m => m.createStarView({ canvas: $('stars3d'), url: asset('sloedla/stjarna/stjarna.glb'), facing: STAR_FACING, keep: options.record }))
    .then(v => {
      if (disposed) {
        v?.dispose?.();
        return null;
      }
      return (activeStarView = v);
    }, () => null)
  : Promise.resolve(null);

let round = null; // { game, clock, conductor, bot }
let currentSong = null; // kept between "Spilum aftur", cleared when switching songs
let startToken = 0;
let images = null;
let recorder = null;

/** A round of the chosen song: the menu's loading show (menu-view.js showLoading) while its stems load, then the play. */
async function start({ again = false } = {}) {
  if (!images || !context || disposed) return;
  brot?.stop();
  const token = ++startToken;
  try { await context.resume(); } catch { /* the game goes on silent */ }
  if (disposed || token !== startToken) return;
  round?.conductor.stop();
  round = null;
  window.__sloedla.round = null;
  window.__sloedlaResult = null;
  stopRoundLoop();
  const entry = SONGS_V2.find(each => each.id === options.song) ?? SONGS_V2[0];
  // A phone can leave while AudioContext.resume() is pending. Recheck the chosen
  // lanes and wait for the room to accept the start before loading or announcing it.
  const together = options.together;
  if (together && (!menu.ready() || !band.start())) return view.openBand();
  const show = view.showLoading(entry, { again });
  if (together) band.ready(entry.id);
  dj?.loadRound();
  if ((entry.id === 'froskadjamm' || entry.id === 'jordin-hristist') && !portraits.frog) {
    loadImage(asset('sloedla/froskadjamm.webp')).then(image => { portraits.frog = image; });
  }
  if (entry.id === 'upp-med-vaengina' && !reduced && !portraits.runner) {
    loadImage(asset('sloedla/mosi-hleypur.webp')).then(image => { portraits.runner = image; });
  }
  if (entry.id === 'eg-bid-eftir-ther' && !portraits.friends) {
    loadImage(asset('sloedla/eg-bid-eftir-ther.webp')).then(image => { portraits.friends = image; });
  }
  // the song (v2/format.js) owns everything it plays and has a player of its own (v2/player.js); an unknown id plays the first
  const master = await loadSongV2(entry.id);
  if (disposed || token !== startToken) return;
  if (currentSong && currentSong !== master) {
    for (const layer of currentSong.layers) layer.buffer = null;
  }
  currentSong = master;
  // its stems, decoded once, one at a time (decoding many at once has crashed iOS tabs); one that cannot be loaded is left out
  // (the player says so) and the round plays; the ring follows them
  const wanted = master.layers.filter(layer => layer.stem && !layer.buffer);
  let done = 0;
  for (const layer of wanted) {
    try {
      const response = await fetch(asset(`audio/sloedla/v2/${master.id}/${layer.stem}`));
      if (disposed || token !== startToken) return;
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const bytes = await response.arrayBuffer();
      if (disposed || token !== startToken) return;
      const decoded = await context.decodeAudioData(bytes);
      if (disposed || token !== startToken) return;
      layer.buffer = decoded;
    } catch (error) {
      if (disposed || token !== startToken) return;
      console.warn(`Slóeðla: ${master.id}/${layer.stem} could not be loaded`, error);
    }
    show.progress(++done / wanted.length);
  }
  show.progress(1);
  await show.finished;
  const stars3d = await starView;
  if (disposed || token !== startToken) return;
  // A phone can disconnect while a song downloads. Keep the chosen song and reopen the same room.
  if (together && !menu.ready()) return view.openBand();
  const roles = rolesOf(options.lanes);
  const song = master;
  const cast = roles.map(role => ({ ...FRIENDS[role], image: images[role] }));
  const windows = LEVELS[options.level];
  // the band: each guest who is there on her dinosaur at her level, Egill on the rest (lineupOf); or ?gestur=, one lane a
  // guest's at her level and the rest Egill's (a band's look on this screen alone)
  const lineup = together
    ? lineupOf({ lanes: options.lanes, mine: options.mine, level: options.level, seats: bandRoom.seats.list() })
    : options.guest && roles.includes(options.guest.role)
      ? roles.map(role => (role === options.guest.role
        ? { role, player: 1, name: 'Gestur', level: options.guest.level, judged: 'here' }
        : { role, player: 0, name: 'Egill', level: options.level, judged: 'here' }))
      : null;
  const fall = lineup ? Math.max(...lineup.map(lane => laneRules(lane).fall)) : windows.fall;
  const clock = createSongClock(context, { extra: options.extra });
  music.gain.cancelScheduledValues(context.currentTime);
  music.gain.value = MUSIC_LEVEL;
  const sounds = createSongSounds({ context, output: music, room, instruments: song.instruments });
  // the player keeps the name the round and the measuring tools know it by (round.conductor)
  // A phone can temporarily leave without altering the notes being sent to the other players.
  const conductor = createPlayer({
    context, song, clock, sounds, out: music, level: options.level, roles, fall,
    groups: lineup ? groupsOf(lineup) : null, // a DJ cover never changes the chart
    onDecide: together ? band.decided : null,
  });
  const root = rootHz(song.key.root) * 2;
  stars3d?.clear();
  const game = createSongGame({
    canvas, cast, conductor, fall, clock, windows, lineup, crowd, claps, dj, backdrop, hands, debug: options.debug,
    festival: createFestival({ song, sounds, root, clock, crowd, claps, portraits, reduced, closeInset,
      soloChild: options.level === 'barn' && !lineup, preview: !!options.self || options.endNow !== null }),
    onJudged: together ? band.judged : null,
    stars3d, bestBefore: best.get(options.song, options.level), endNow: options.endNow,
    chimes: { star: n => sounds.star(n, root), sparkle: () => sounds.sparkle(root * 2), tick: () => sounds.tick(root * 8) },
    onEnd: result => finish(result),
  });
  round = { game, clock, conductor, song, bot: options.self ? createBot(conductor, cast, options.self) : null };
  if (options.record) startRecording(stars3d);
  conductor.start(0.4);
  if (!options.self && options.endNow === null && !options.record) {
    saved.played = { song: song.id, lanes: options.lanes, level: options.level };
    saveChoices(saved.played);
  }
  if (together) {
    const choruses = timelineOf(song).sections.filter(s => s.name === 'vidlag' || s.name === 'lagid').map(s => s.start);
    band.beginRound({ song: { id: song.id, name: entry.name, bpm: song.tempo.bpm, length: conductor.length }, lineup, clock, choruses, game });
  }
  menu.begun();
  window.__sloedla.round = round;
  if (confirmingExit || document.hidden) syncPause();
  startRoundLoop();
}

/**
 * The pretend child: ?sjalf=1 hits most notes, a little early or late; ?sjalf=illa fewer (the calm versions); ?sjalf=ekkert none
 * (the bare song); ?sjalf=syna plays well, stops for a while, then brings the dinosaurs back one at a time (Þórseðla's beat,
 * then Kambeðla's bass, then Slóeðla's tune), to show and hear what the taps do.
 */
const SHOW = [[30, 'abc'], [48, ''], [58, 'c'], [68, 'cb'], [Infinity, 'abc']]; // (until song time, who is played)
function createBot(conductor, cast, how) {
  const random = seededRandom(`sloedla-sjalf-${how}`);
  const hitRate = how === 'illa' ? 0.4 : how === 'ekkert' ? 0 : 0.92;
  const plays = note => how !== 'syna' || SHOW.find(([until]) => note.t < until)[1].includes(note.role);
  let planned = 0;
  const taps = [];
  return {
    due(now) {
      const chart = conductor.chart;
      for (; planned < chart.length; planned++) {
        const note = chart[planned];
        if (random() > hitRate || !plays(note)) continue;
        const lane = cast.findIndex(c => c.role === note.role);
        taps.push({ lane: lane >= 0 ? lane : cast.length - 1, at: note.t + (random() + random() + random() - 1.5) * 0.12 });
      }
      taps.sort((x, y) => x.at - y.at);
      const ready = [];
      while (taps.length && taps[0].at <= now) ready.push(taps.shift());
      return ready;
    },
  };
}

function finish(result) {
  const earned = options.endNow === null && !options.self && !result.mashed && result.stars >= 1;
  $('end-words').textContent = earned ? 'Tónleikamiði í bókinni þinni!' : 'Takk fyrir tónleikana, Egill!';
  // a look at the end (?lokaskjar=) is no record
  // the band's stars are Egill's record too, under his song and level (spec §9)
  // a round the stray taps took every star from is no record either (chart.js mashed): the end says no "Nýtt met!" of it
  const rose = options.endNow === null && !options.self && !result.mashed && best.record(options.song, options.level, { stars: result.stars, points: result.points });
  if (earned) awardSticker('sloedla', window, { song: options.song, stars: result.stars, best: result.best, share: result.share });
  if (options.together) band.endRound(result); // each phone: the band's stars and her own line
  view.showEnd(result, rose);
  window.__sloedlaResult = result;
  if (recorder) setTimeout(() => recorder.state === 'recording' && recorder.stop(), 2500);
}

// With the stars in 3D the picture is two canvases (the field, and the stars over it): a recording takes both, laid together on
// a canvas of its own each frame (layDown).
let recordCanvas = null;
function layDown() {
  if (!recordCanvas) return;
  if (recordCanvas.width !== canvas.width || recordCanvas.height !== canvas.height) {
    recordCanvas.width = canvas.width;
    recordCanvas.height = canvas.height;
  }
  const g = recordCanvas.getContext('2d');
  g.drawImage(canvas, 0, 0);
  g.drawImage($('stars3d'), 0, 0, canvas.width, canvas.height);
}

function startRecording(stars3d) {
  if (!globalThis.MediaRecorder || !canvas.captureStream) return;
  const sink = context.createMediaStreamDestination();
  glue.connect(sink);
  if (stars3d) {
    recordCanvas = document.createElement('canvas');
    layDown();
  }
  const stream = new MediaStream([...(recordCanvas ?? canvas).captureStream(30).getVideoTracks(), ...sink.stream.getAudioTracks()]);
  const type = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
  const chunks = [];
  recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6_000_000 });
  recorder.ondataavailable = event => event.data.size && chunks.push(event.data);
  recorder.onstop = () => {
    const reader = new FileReader();
    reader.onload = () => { window.__recording = reader.result; };
    reader.readAsDataURL(new Blob(chunks, { type: 'video/webm' }));
  };
  recorder.start(1000);
}

let disposed = false;
let roundRaf = 0;
function startRoundLoop() {
  if (!roundRaf && !disposed && round && !counting && !confirmingExit && !document.hidden) roundRaf = requestAnimationFrame(frame);
}
function stopRoundLoop() {
  if (roundRaf) cancelAnimationFrame(roundRaf);
  roundRaf = 0;
}
function frame(perf) {
  roundRaf = 0;
  if (disposed || !round) return;
  if (round.bot) for (const { lane, at } of round.bot.due(round.clock.time())) round.game.tap(lane, at);
  round.game.frame(perf);
  layDown();
  if (!disposed && round) roundRaf = requestAnimationFrame(frame);
}

canvas.addEventListener('pointerdown', event => {
  event.preventDefault();
  if (!round || counting || confirmingExit || document.hidden) return;
  const lane = round.game.laneAt(event.offsetX);
  if (lane >= 0 && egills(lane)) round.game.tap(lane, round.clock.timeAt(event.timeStamp));
});
/** Whether Egill plays lane `lane` here: a guest's lane is played from her phone, and a tap on it here does nothing. */
function egills(lane) {
  return (band.lineup()?.[lane]?.judged ?? 'here') === 'here';
}
canvas.addEventListener('contextmenu', event => event.preventDefault());
addEventListener('keydown', event => {
  if (event.repeat || counting || confirmingExit || document.hidden) return;
  const key = event.key.toLowerCase();
  if (event.target?.closest?.('button') && [' ', 'enter'].includes(key) && event.target.matches(':focus-visible')) return;
  if ((key === ' ' || key === 'enter') && (!$('start').hidden || !$('end').hidden)) {
    event.preventDefault();
    view.enter();
    return;
  }
  const lane = KEYS[options.lanes][key];
  if (round && lane !== undefined) {
    event.preventDefault();
    if (egills(lane)) round.game.tap(lane, round.clock.timeAt(event.timeStamp));
  }
});
addEventListener('resize', () => {
  round?.game.resize();
  if (counting || confirmingExit || document.hidden) round?.game.redraw();
});
let confirmingExit = false;
let pausedRound = null;
let counting = null;
const countdown = $('count-in');
function stopCount() {
  if (!counting) return;
  for (const id of counting.timers) clearTimeout(id);
  counting.cues?.close().catch(() => {});
  countdown.hidden = true;
  counting = null;
}
function resumeSong() {
  context.resume().catch(() => {});
  startRoundLoop();
}
function countBack() {
  // Keep the entire performance suspended, including all scheduled stems, DJ lines and note judgements.
  // Just the three short cues have a separate clock. A blocked audio device still gets the visible beats.
  const cues = params.get('hljod') === '0' ? null : createAudioContext();
  const token = counting = { timers: [], cues };
  const { interval, words } = countIn(round.song.tempo.bpm);
  const voice = dj?.countVoice();
  const start = (cues?.currentTime ?? 0) + .04;
  const chime = cues && !voice ? createSongSounds({ context: cues, output: createOutput(cues) }) : null;
  cues?.resume().catch(() => {});
  const show = i => {
    countdown.hidden = false;
    countdown.dataset.beat = String(i + 1);
    const el = countdown.querySelector('b');
    el.textContent = String(i + 1);
    if (!reduced) el.animate?.([{ transform: 'scale(1.24)' }, { transform: 'scale(1)' }], { duration: 230 });
    chime?.tick(rootHz(round.song.key.root) * [4, 6, 8][i]);
  };
  words.forEach(([offset, duration], i) => {
    if (cues && voice) {
      const source = cues.createBufferSource();
      source.buffer = voice;
      const gain = cues.createGain();
      gain.gain.value = .66;
      source.connect(gain).connect(cues.destination);
      source.start(start + i * interval, offset, Math.min(duration, interval));
    }
    if (!i) show(i);
    else token.timers.push(setTimeout(() => show(i), i * interval * 1000));
  });
  token.timers.push(setTimeout(() => {
    if (token !== counting || disposed || document.hidden || confirmingExit) return;
    stopCount();
    pausedRound = null;
    resumeSong();
  }, 3 * interval * 1000 + 40));
}
function syncPause() {
  if (!context || disposed) return;
  if (document.hidden || confirmingExit) {
    stopCount();
    stopRoundLoop();
    pausedRound = round;
    context.suspend().catch(() => {});
  } else if (counting) return;
  else if (round && pausedRound === round && !options.together && !options.self && round.game.state().phase === 'play') {
    countBack();
  } else if (round || menu.state().heard || brot?.bpm || context.state === 'running') {
    pausedRound = null;
    resumeSong();
  }
}
document.addEventListener('visibilitychange', syncPause);

// The menu: who plays, then the songs (menu.js, menu-view.js); the songs' best stars on this device (best.js); their previews
// into the music bus, so the DJ dips them (brot.js). The choices go into the address too, so a reload keeps them.
const best = createBest();
const brot = context && params.get('hljod') !== '0' ? createBrot({
  context, output: music,
  src: id => asset(id === 'svid' ? 'audio/sloedla/svid.mp3' : `audio/sloedla/v2/${id}/brot.mp3`),
  bpmOf: id => id === 'svid' ? 120 : SONGS_V2.find(song => song.id === id)?.bpm ?? null,
}) : null;
wakeOnTouch(context, window, () => !disposed && !document.hidden && !counting && !confirmingExit);
const menu = createMenu({
  songs: SONGS_V2, level: options.level, lanes: options.lanes, song: options.song, self: Boolean(options.self || wantsReplay),
  seats: () => bandRoom.seats.list(),
});
function keep({ level, lanes, song }) {
  saveChoices({ level, lanes, song });
  params.delete('aftur');
  for (const [name, value] of [['stig', level], ['brautir', lanes], ['lag', song]]) if (value !== null) params.set(name, String(value));
  history.replaceState(null, '', `?${params}`);
  bandChanged(); // "Spilum saman": the phones see the lanes, Egill's dinosaur and the song as they are now
}
// the menu's bells (sounds.js: a sparkle at a pick, ticks while a song loads, the star's chord at "Byrjum!")
const chimes = mix ? createSongSounds({ context, output: mix }) : null;
const view = createMenuView({
  menu, songs: SONGS_V2, best, dj, brot, asset, chimes, reduced, claps, context,
  onTry(role) {
    view.pick(role);
    chimes?.instrument(role);
  },
  sparks: createSparks(document.querySelector('[data-sparks]')),
  onUnlock: () => { if (!counting && !confirmingExit) context?.resume().catch(() => {}); },
  save: keep,
  onTogether() {
    if (!bandLobby.isOpen) band.open(menu.state()).catch(error => console.error('Slóeðla: the room could not be opened', error));
    bandChanged();
  },
  onOther: anotherSong,
  onAlone: () => {
    band.close();
    bandChanged();
  },
  onMine: role => {
    const { lanes, mine } = menu.state();
    const held = bandRoom.seats.list().some(seat => seat.kind === 'remote' && roleOf(seat.avatar) === role);
    if (held || role === mine || !rolesOf(lanes).includes(role)) return; // a guest's, his already, or out of the round
    menu.setMine(role);
    bandChanged();
  },
  onPlay: (choice, { again = false } = {}) => {
    options.song = choice.song;
    options.level = choice.level;
    options.lanes = choice.lanes;
    options.together = choice.together;
    options.mine = choice.mine;
    keep(choice);
    start({ again });
  },
});

const multiplayerIntro = createMultiplayerIntro(document, 'sloedla', { muted: () => params.get('hljod') === '0' });
// The menu's stage: the cast in 3D (stage.js, loaded with import() so the game never needs three.js), or in pictures
// (stage-flat.js) with ?3d=0, without WebGL, or when a model cannot be loaded
// The same three friends are tappable while the models arrive and if WebGL is lost.
let activeStage = null;
const flatRoot = document.querySelector('[data-flat]');
const pictures = createFlatStage({ root: flatRoot, asset });
function showPictures() {
  activeStage = null;
  flatRoot.hidden = false;
  view.useStage(pictures);
}
showPictures();
if (options.stars3d) {
  import('./stage.js')
    .then(m => disposed ? null : m.createStage({
      canvas: document.querySelector('[data-stage]'), asset, reduced,
      onLost: () => { if (!disposed) showPictures(); },
    }))
    .then(async stage => {
      if (!stage) return;
      if (disposed) { stage.dispose(); return; }
      activeStage = stage;
      if (!await stage.ready || disposed || activeStage !== stage) return;
      flatRoot.hidden = true;
      view.useStage(stage);
    }).catch(() => { if (!disposed) showPictures(); });
}

// "Spilum saman": the room for the guests' phones (Fjölspil), kept apart from the book's, its lobby the QR card on the stage
// (band-lobby.js, the one instance the band host also needs), the band host over it (fjolspil-song.js)
let bandLobby = null;
const bandRoom = createFjolspil(document, {
  storageKey: BAND_STORAGE_KEY,
  lobby: (doc, lobbyOptions) => (bandLobby = createBandLobby(doc, lobbyOptions)),
  audio: { sfx: () => chimes?.sparkle(880) },
});
// The lobby stops refreshing as soon as the song starts loading. Listen to the seats until the
// performance begins, then the DJ's usual cover and reconnect rules take over.
bandRoom.seats.onChange(() => {
  if (menu.state().step !== 'hlada') return;
  queueMicrotask(() => {
    if (disposed || menu.state().step !== 'hlada' || menu.ready()) return;
    startToken++;
    view.openBand();
  });
});
const band = createBandHost({
  fjolspil: bandRoom,
  lobby: bandLobby,
  onSeats: () => bandChanged({ seatsOnly: true }),
  onJoin: seat => {
    const role = roleOf(seat.avatar);
    if (role) view.welcome(role);
  },
});
/**
 * The band as it is now, everywhere: Egill's dinosaur again if the lanes or the seats changed it (mineFor), the phones' lobby
 * (what is on offer, and the song once the songs show) and the stage's tags. When only the seats changed (the lobby told us),
 * the lobby is sent again only if Egill's dinosaur moved, since sending it tells us the seats again.
 */
function bandChanged({ seatsOnly = false } = {}) {
  const seats = bandRoom.seats.list();
  const before = menu.state();
  if (before.together) {
    const mine = mineFor({ lanes: before.lanes, mine: before.mine, seats });
    if (mine !== before.mine) menu.setMine(mine);
    const { lanes, level, step, song } = menu.state();
    if (!seatsOnly || mine !== before.mine) band.update({ lanes, mine, level, song: step === 'hver' ? null : song });
  }
  const { together, mine } = menu.state();
  view.setBand({ together, mine, seats: bandRoom.seats.list() });
}

// The first concert takes the place of the old rehearsal. Offer the spoken invitation only on the way to
// another song from the book's tutorial, so the results stay on screen as long as Egill wants.
async function anotherSong() {
  startToken++;
  round?.conductor.stop();
  round = null;
  stopRoundLoop();
  activeStarView?.clear();
  window.__sloedla.round = null;
  const invite = invited && !options.together && !options.record && await multiplayerIntro.show();
  return disposed ? null : Boolean(invite);
}

// for a look from outside (captures, and a meter of the mix: `audio`)
window.__sloedla = { start, bandRoom, band, state: () => round?.game.state() ?? null, latency: () => round?.clock.latency() ?? null, options, audio: { context, mix, glue, music, crowd: crowd?.bus ?? null, dj: dj?.bus ?? null } };
Promise.all([loading, backdropLoading]).then(([loaded]) => {
  images = loaded;
  $('play').disabled = false;
  $('play').classList.add('ready');
  window.__sloedlaReady = true;
  if (options.self && !menu.state().heard) view.askToPlay();
  if (replay && context && !disposed && !document.hidden && !confirmingExit) {
    // The book already asked for a replay. Only ask here if the browser needs a tap to enable sound.
    soundAwake(context).then(awake => {
      const choice = menu.state();
      if (choice.heard || choice.step !== 'lag' || disposed || document.hidden || confirmingExit) return;
      if (awake) view.playReplay();
      else view.askToPlay();
    });
  }
}).catch(error => {
  console.error('Slóeðla: the pictures could not be loaded', error);
});
if (inBook) {
  addEventListener('message', e => {
    if (e.source !== parent || e.origin !== location.origin || e.data?.type !== 'book:confirm-exit') return;
    confirmingExit = e.data.paused === true;
    syncPause();
  });
  addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.repeat) parent?.postMessage({ type: 'sloedla:close' }, location.origin);
  });
}
addEventListener('pagehide', () => {
  if (disposed) return;
  disposed = true;
  multiplayerIntro.cancel();
  stopCount();
  startToken++;
  stopRoundLoop();
  round?.conductor.stop();
  round = null;
  if (currentSong) {
    for (const layer of currentSong.layers) layer.buffer = null;
    currentSong = null;
  }
  wakeLock?.dispose?.();
  view.stop?.();
  brot?.stop?.();
  dj?.dispose?.();
  try { band.close(); } catch {}
  try { bandRoom.close?.(); } catch {}
  activeStage?.dispose?.();
  activeStage = null;
  activeStarView?.dispose?.();
  activeStarView = null;
  context?.close?.().catch(() => {});
});

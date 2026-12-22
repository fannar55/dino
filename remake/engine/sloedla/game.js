// Slóeðla's song game, the round itself, drawn on one canvas (cheap on a tablet, and recordable with its sound: lab.js ?upptaka=1):
// lanes down the screen, each ending in a big round button with its dinosaur; glowing notes fall in time with the song, and the
// child taps the lane when a note reaches the dinosaur. The song is played by its player (v2/player.js), and the round tells it
// what the child does: a hit plays that dinosaur's note and keeps her part in the song, a miss lets it drop out (she falls asleep
// until she is hit again), a run of hits brings in more of the band. Nobody loses: a missed note sinks away grey, the song plays to
// its end, and the stars won rise one by one.
//
// Around the lanes the evening answers the music. Behind: a night sky over the game's own forest (a render of the 3D world, tinted
// to night, when the page gives one), northern lights with rays that sway on the beat and grow brighter the better it goes, falling
// stars on a good run, a constellation a section that draws itself star by star as its notes are played, mist and fireflies over
// the ground, and a pair of stage lights for each dinosaur that shine while she plays and go dark while she sleeps. On the lanes:
// beat lines falling with the notes, a ring closing on the button as a note comes (tap when it touches), the button squashing under
// the finger, a pillar of light up the lane and sparks on a hit, the run's count popping, stars flying up into the bar as they are
// won, and at the top of a run everything turns gold. Words come with juice (text.js): over the dinosaur she tapped, how close to
// the beat it was ("Fullkomið!" in a rainbow right on it, "Frábært!", "Fínt!", "OK!"); a run's milestones ("10 í röð!", "15 í
// röð!" ...) rise from low on the screen, letter by letter, in the rainbow from twenty. The festival's DJ (dj.js) calls them out:
// the numbers, the tiers, a section coming in big, a friend back in, the start and the end ("Fullt hús!" for every note in one
// run). Now and then a crowd is heard (crowd.js): a "vá!", an "æææ" when a long run breaks, cheering for a section that comes
// in big, applause at the end. The star meter, a star beside the lanes, fills with every hit (a glint flies into it); a miss spills
// a little, never all. Full, it is Stjörnukraftur (tier 3: the choir, gold everywhere) while it slowly empties, a hit topping it
// up; two bars in, the DJ calls for clapping and the crowd claps along on every beat (as a crowd does when the MC asks), more of
// them as it goes on, and their black hands come up along the bottom of the picture and clap with them (hands.js).
//
// The song's time comes from `clock` (song-clock.js: the heard time of the audio context), so the notes keep to the music even when
// frames come late; tap(lane, time) is judged at the song time given (the page passes its event's time).

import { danceGrid, beatAt } from '../beat.js';
import { LEVELS, POINTS, RECENTRE, STAR_SHARES, createJudge, createScore, count, fullHouse, laneOf, mashed, perfectGame, pointsOf, shareOf, starsFor, tierOf } from './chart.js';
import { BROKE_AT, cueOf } from './crowd.js';
import { GRADES, drawWord, gradeOf, milestoneOf, pointsText } from './text.js';
import { laneRules, linesOf } from './lineup.js';
import { DJ_LINES, DJ_WAIT, djCueOf, endLineOf } from './dj.js';
import { seededRandom } from '../random.js';
import { barPlace, barStar as barStarAt, countUp, endSpots, endStar, endTimes, flyer, isNewBest, padSink } from './star-motion.js';

const WORDS = ['', 'Flott!', 'Vá!', 'Stjörnukraftur!']; // a run reaching tier 1, 2, 3 (a six-year-old is starting to read)
const WORD_STYLES = ['cream', 'gold', 'sky', 'rainbow']; // and their colours (text.js)
const GRADE_LIFE = 0.9; // s a grade word stays over the dinosaur (it comes often, and its colour says it too)
export const STRAY_SHAKE = 0.45; // s her button shakes "no" after a tap at no note

/**
 * The score a look at the end shows (the page's ?lokaskjar=), for `total` notes: `endNow` stars (0 to 5), its base share mid-way
 * in that star's band (none: 5 %), every fourth note in Stjörnukraftur; or 'fullkominn', every note "Frábært!" or better and a
 * third of them in Stjörnukraftur.
 */
export function lookScore(endNow, total) {
  const score = createScore(total);
  if (endNow === 'fullkominn') {
    for (let i = 0; i < total; i++) count(score, { kind: 'hit', offset: 0, grade: i % 4 ? 'perfect' : 'great', double: i % 3 === 0 });
    return score;
  }
  const stars = Math.max(0, Math.min(STAR_SHARES.length, Math.round(Number(endNow) || 0)));
  const bands = [0, ...STAR_SHARES, 1];
  const share = stars === 0 ? 0.05 : (bands[stars] + bands[stars + 1]) / 2;
  const hits = Math.round(share * total);
  for (let i = 0; i < hits; i++) count(score, { kind: 'hit', offset: 0, grade: 'perfect', double: i % 4 === 0 });
  for (let i = hits; i < total; i++) count(score, { kind: 'miss' });
  score.best = Math.round(hits * 0.6);
  return score;
}

/**
 * Her button's shake sideways `age` s after a tap at no note, as a share of her size: a light "no" that settles (the owner,
 * 2026-10-31: such a tap breaks the run, so it must be seen). 0 before it and after STRAY_SHAKE.
 */
export function strayShake(age) {
  return age >= 0 && age < STRAY_SHAKE ? Math.sin(age * 40) * 0.12 * Math.exp(-age * 7) : 0;
}
const SAY_LIFE = 1.8; // s a word in the middle stays (an early reader needs one or two seconds for a new word)
const SAY_TURN = 1.1; // s a word in the middle has to itself before the next may come
const RISE_LIFE = 2.2; // s a milestone takes to rise and fade
const STAR_DRAIN = 1 / 14; // of the star meter a second while it is Stjörnukraftur (about 14 s with no hits)
const STAR_HIT = 0.5; // a hit during Stjörnukraftur tops the meter up by this share of a hit's fill
const STAR_MISS = 0.12; // and a miss spills this much of it
const CLAP_AFTER = 8; // beats into Stjörnukraftur before the crowd claps along
const END_AFTER = 0.6; // s after the song's last bar before the stars
const GOLD = '#f2b630';
const FLY = 0.7; // s a won star takes to fly from the button up into the bar
const APPROACH = 0.9; // s before a note arrives that its ring starts closing on the button

/**
 * A round. `canvas` to draw on; `cast` one entry a lane, left to right ({ role, name, hue, light, dark, image }); `conductor` the
 * player (v2/player.js, started by the page); `fall` how long a note takes to fall; `clock` the song's clock; `chimes` the end's bells
 * ({ star(n), sparkle(), tick() }); `crowd` the festival's voice (crowd.js createCrowd, or null for none); `backdrop` the forest behind
 * ({ image, upright, fade, fadeUpright }: renders of the 3D world, wide and upright, and where in shares of the picture's height its
 * own sky gives way to the night's) or null; `dj` the festival's DJ (dj.js createDj, or null for none); `claps` the crowd clapping
 * along in Stjörnukraftur (claps.js createClaps, or null); `hands` the crowd's black hands that come up and clap along with it
 * (hands.js createClapHands, loaded by the page, or null for none); `stars3d` the stars in 3D (star-view.js createStarView, or null:
 * the stars are drawn flat), `bestBefore` the song's records before this round ({ stars, points }, best.js; for "Nýtt met!"), `endNow` a number of stars to
 * end with at once, 0 to 5, or 'fullkominn' for a perfect game (the page's ?lokaskjar=, for a look at the end: lookScore).
 * In a band (fjölspil) `lineup` gives each lane its player ({ role, player, name, level, judged }, lineup.js): the lane's
 * window, grace and word follow her level, its notes fall at her level's speed (fixed for the round), the window follows each
 * player's own taps, and a name tag stands under each button; `onJudged({ index, lane, role, kind, grade })` hears every hit and
 * every miss (the big screen tells the phones). setLineup(lineup) changes who plays a lane (DJ cover during a phone reconnect).
 * Returns { tap(lane, time), frame(), resize(), laneAt(x), setLineup(lineup), verdict(index, { kind, grade }), state(), result() };
 * `onEnd(result)` when the stars rose; result().players is one line a player ([] alone); tap's hit carries its `grade`.
 * `mode` 'guest' is a guest's phone or tablet (fjolspil/guest-sloedla.js, its conductor and clock remote-round.js's): no end (the
 * round plays until the page drops it), no bar of stars, run count or star meter; a lane `judged: 'outside'` (another player's)
 * is dim, its notes resolved only by verdict() (the big screen's word: a dim burst or a grey puff); one lane (a phone) has a
 * button about a third of the screen across. verdict() also settles her own lane's notes: the word she saw stands.
 */
export function createSongGame({ canvas, cast, conductor, fall, clock, windows = LEVELS.barn, lineup = null, mode = 'band', onJudged = null, chimes = null, crowd = null, claps = null, dj = null, backdrop = null, hands = null, stars3d = null, festival = null, bestBefore = { stars: 0, points: 0 }, endNow = null, random = Math.random, onEnd = () => {}, debug = false }) {
  const guest = mode === 'guest';
  const ctx = canvas.getContext('2d');
  hands?.reset();
  const lanes = cast.length;
  const reduced = festival?.show.reduced;
  let recordCalled = false, closeSpace = 0;
  const notes = conductor.chart; // grows a section at a time
  const finalNote = note => note === notes.at(-1) && note.section === festival.show.set.sections.length - 1;
  // each lane's rules: alone, the child's (`windows`, `fall`); in a band, its player's (laneRules), changed by setLineup
  const ruleOf = lane => ({ ...(lane ? laneRules(lane) : { windows, fall, grace: 0 }), player: lane?.player ?? 0, name: lane?.name ?? null, judged: lane?.judged ?? 'here' });
  const outside = i => laneRule[i]?.judged === 'outside'; // another player's lane on a guest's tablet: dim, judged on the big screen
  let current = lineup ? lineup.map(lane => ({ ...lane })) : null;
  const laneRule = cast.map((_, i) => ruleOf(current?.[i] ?? null));
  const laneFall = laneRule.map(rule => rule.fall); // fixed for the round: falling notes never jump
  const longestFall = Math.max(...laneFall);
  const tagBlinkAt = new Array(lanes).fill(-Infinity); // a name tag that changed blinks twice
  const laneScores = cast.map(() => ({ points: 0, great: 0 })); // each lane's points and "Fullkomið!"/"Frábært!" (the end's lines)
  const judge = current
    ? createJudge(notes, { windowOf: lane => { const { windows: own, grace } = laneRule[lane] ?? laneRule[0]; return { early: own.early, late: own.late, great: own.great, grace }; } })
    : createJudge(notes, { early: windows.early, late: windows.late, great: windows.great });
  // the window follows each player: the median of her last hits' errors (late children tap late), at most RECENTRE.most either way
  const centres = new Map(); // player -> { errors, centre }
  const centreOf = player => {
    if (!centres.has(player)) centres.set(player, { errors: [], centre: 0 });
    return centres.get(player);
  };
  const fillOf = lane => 1 / (laneRule[lane]?.windows.meter ?? 12); // of the star meter a hit in this lane fills
  const score = createScore(conductor.expected);
  let covered = 0, firstDue = 0;
  let hasCover = false;
  const playableCount = () => notes.length - covered;
  // A DJ note keeps the instrument alive. It has no grade, points, streak, or effect on the players' accuracy.
  function playCover(time) {
    for (; firstDue < notes.length && notes[firstDue].t <= time; firstDue++) {
      const note = notes[firstDue];
      const lane = current[note.lane];
      if (lane.judged !== 'dj' && !(note.t < lane.resumeAt)) continue;
      if (judge.state(firstDue) !== 'waiting') continue;
      judge.settle(firstDue, 'hit');
      covered++;
      conductor.hit(note, 0, true);
      hops[note.lane] = time;
      burst(note.lane, false, false, true);
      onJudged?.({ index: firstDue, lane: note.lane, role: note.role, kind: 'hit', grade: null });
    }
  }
  const dance = danceGrid({ bpm: conductor.bpm, beatOffset: 0, danceBeats: 2 });
  const beatLength = 60 / conductor.bpm;

  let w = 0, h = 0, dpr = 1, portrait = false;
  let laneW = 0, laneX = [], dinoR = 0, hitY = 0, topY = 0, bar = null, sky = null, counterY = 0;
  let background = null, vignetteGold = null, horizonGlow = null, mist = null, firefly = null;
  let glows = [], goldGlow = null, buttons = [], spark = null, beams = [];
  const raySprites = new Map(); // a soft-edged ray of the northern lights, one a colour
  let laned = 0; // notes given their lane so far

  const twinkles = Array.from({ length: 110 }, () => ({ x: random(), y: random() * 0.62, r: 0.4 + random() * 1.6, phase: random() * 6.28, speed: 1.2 + random() * 2.4 }));
  const fireflies = Array.from({ length: 30 }, () => ({ x: random(), y: random(), phase: random() * 6.28, speed: 0.4 + random() * 0.8 }));
  const sparks = []; // short-lived glitter: { x, y, vx, vy, life, max, size, gravity, hue }
  let meter = 0, meterShown = 0, meterPop = -Infinity, meterAt = { x: 0, y: 0, r: 0 };
  let starMode = false, starAt = -Infinity, clapFrom = Infinity, clapping = false, nextClapBeat = 0, firstClapBeat = 0;
  const feeds = []; // glints flying from a dinosaur into the star meter: { x, y, at }
  const rings = [];
  const waves = []; // Slóeðla's sound waves, Þórseðla's ground wave
  const pillars = []; // light going up a lane on a hit
  const puffs = []; // a grey puff where a note was missed, or over a button tapped at no note ({ ..., alpha })
  const flyers = []; // stars won, on their way up into the bar
  const shocks = []; // the end's shock waves where a star lands: { x, y, r, at }
  const meteors = []; // falling stars
  const hops = new Array(lanes).fill(-Infinity);
  const flashes = new Array(lanes).fill(-Infinity); // any tap (the button squashes)
  const hitAt = new Array(lanes).fill(-Infinity);
  const missAt = new Array(lanes).fill(-Infinity);
  const strayAt = new Array(lanes).fill(-Infinity); // a tap at no note that broke the run (her button shakes "no")
  const lights = cast.map(() => 0); // each dinosaur's stage lights, 0 dark to 1 (follows whether she plays)
  const floaters = [];
  const words = []; // the middle's words: { text, x, y, size, style, at }
  const grades = new Array(lanes).fill(null); // the word over each dinosaur for her last tapped note: { grade, at }
  const rises = []; // a run's milestones rising: { count, style, at }
  const rockets = []; // fireworks on their way up: { x, y, vy, target, hue }
  const constellations = []; // one a section: { section, stars: [{ x, y, lit }], lit, flashAt, good }
  const crowdMemory = {};
  const heard = []; // [song time, sound] each time the crowd made a sound (state() and the debug corner show them)
  let shakeAt = -Infinity;
  let punchAt = -Infinity, punchAmp = 0; // the whole picture leans in a little on a great moment
  let comboAt = -Infinity, comboBigAt = -Infinity, broken = null; // the run's count: last pop, last round number, the one that broke
  let barPop = { at: -Infinity, index: -1 };
  let nextMeteor = 6;
  let embers = 0;
  let moodBig = 0, moodCalm = 0; // the sky's colour follows the section, smoothly
  let starsLit = 0;
  let phase = 'play';
  let endAt = null, endStars = 0, starsShown = 0, endLine = 'aftur';
  let endPlan = null; // the end's timings (star-motion.js endTimes), once it has begun
  let together = false, shownCount = 0, lastTick = -Infinity; // the three turning together done; the count heard so far
  const barLitAt = STAR_SHARES.map(() => Infinity); // when each star on the bar was reached (its flyer arrived)
  let pointsShown = 0; // the points by the bar, rolling up to the round's (pointsOf)
  let starFrame = 0; // frames drawn, for drawing the 3D stars every other frame while only the bar's are there
  let frameStars = null; // starStates(time) computed once per frame and shared by update() and drawStars()
  let cachedEndSpots = null; // endSpots({ w, h, portrait }), refreshed on resize()
  let tagCache = []; // cached measured lane tags, invalidated on resize() and setLineup()
  let pointsWidest = 0, lastPointsText = '', lastPointsWide = 0; // cached drawPoints() measurements
  const djMemory = {};
  const spoken = []; // [song time, line] each time the DJ spoke (state() shows them)
  let djStarted = false;
  let djBusyUntil = -Infinity; // song time he has finished talking
  const djPending = []; // lines waiting for him to finish, in turn: { line, until } (two at most; each waits DJ_WAIT after the one before)
  const played = new Set(); // the roles that have played a note this round (a later "X er með!" means she is back)
  let lastTime = 0;
  let lastSection = -1;
  let tierNow = 0;
  let beatNow = { index: 0, phase: 0 }; // the song's own beat (not the slower dance grid), which the dinosaurs dance to
  const fps = { frames: 0, since: 0, value: 0 };

  // -------------------------------------------------------------------------------------------------------------------------
  // Size

  function resize() {
    dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
    w = canvas.clientWidth || 1280;
    h = canvas.clientHeight || 800;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    portrait = h > w * 1.05;
    laneW = portrait ? Math.min((w * 0.86) / lanes, 230) : Math.min(w * 0.17, 220, h * 0.3);
    if (lanes === 2) laneW *= portrait ? 0.85 : 1.1;
    if (lanes === 1) laneW = w / 3; // a guest's phone: her one button, about a third of the screen across
    const gap = laneW * 0.16;
    const span = lanes * laneW + (lanes - 1) * gap;
    const x0 = (w - span) / 2;
    laneX = Array.from({ length: lanes }, (_, i) => x0 + laneW / 2 + i * (laneW + gap));
    dinoR = Math.min(laneW * 0.5, h * 0.13);
    hitY = h - dinoR - Math.max(14, h * 0.035);
    closeSpace = festival?.show.closeInset() ?? 0;
    const barW = Math.min(w * (portrait ? 0.7 : 0.42), 520, Math.max(w*.36,w-closeSpace*2));
    bar = { x: (w - barW) / 2, y: Math.max(22, h * 0.045), w: barW, h: Math.max(22, Math.min(32, h * 0.036)) };
    stars3d?.resize(w, h);
    topY = bar.y + bar.h + h * 0.06;
    counterY = bar.y + bar.h + (portrait ? 30 : 34);
    // the star meter: in the margin left of the lanes, low down; on a narrow screen, left of the bar of stars
    const margin = x0 - gap;
    if (margin >= 140) {
      const r = Math.min(margin * 0.32, h * 0.1, 80);
      meterAt = { x: margin / 2, y: Math.min(h * 0.68, hitY - dinoR * 0.2), r };
    } else {
      const r = Math.max(14, Math.min(26, (bar.x - 10) / 2.2));
      meterAt = { x: Math.max(r + 4, bar.x - r - 6), y: bar.y + bar.h / 2 + 2, r };
    }
    // where the constellations may go: the sky beside the lanes (or above them, upright)
    const left = x0 - gap, right = w - (x0 + span + gap);
    sky = portrait || left < 120
      ? [{ x: w * 0.08, y: topY, w: w * 0.84, h: h * 0.22 }]
      : [{ x: w * 0.03, y: h * 0.14, w: left - w * 0.03, h: h * 0.42 }, { x: x0 + span + gap, y: h * 0.14, w: right - w * 0.03, h: h * 0.42 }];
    paintBackground();
    paintSprites();
    cachedEndSpots = endSpots({ w, h, portrait });
    if (festival) {
      // Leave space for the receipt or the band's row, even on a phone turned sideways.
      const cy = portrait ? .256 : .215;
      const oldY = h * (portrait ? .33 : .31);
      cachedEndSpots = cachedEndSpots.map(p => ({ ...p, y: h*cy + (p.y-oldY)*.88, size:p.size*.88 }));
    }
    tagCache.length = 0;
    pointsWidest = 0;
    lastPointsText = '';
    for (const c of constellations) place(c);
  }

  function offscreen(width, height) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(width * dpr));
    c.height = Math.max(1, Math.round(height * dpr));
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    return [c, g];
  }

  /** A canvas for something soft (a glow, mist, a light's cone) at a fraction of the screen's resolution: drawn larger, it looks
   * the same, and a tablet keeps its memory. Drawn in the same units as offscreen()'s. */
  function softscreen(width, height, share = 0.25) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(width * share));
    c.height = Math.max(1, Math.round(height * share));
    const g = c.getContext('2d');
    g.scale(share, share);
    return [c, g];
  }

  /** The still part of the picture, painted once a size: the sky, the forest at night (or a hill), the lanes' glass, a vignette. */
  function paintBackground() {
    const [c, g] = offscreen(w, h);
    const night = g.createLinearGradient(0, 0, 0, h);
    night.addColorStop(0, '#0a1036');
    night.addColorStop(0.45, '#22245e');
    night.addColorStop(0.75, '#4a3d7c');
    night.addColorStop(1, '#6b4f86');
    g.fillStyle = night;
    g.fillRect(0, 0, w, h);
    const image = portrait && backdrop?.upright?.naturalWidth ? backdrop.upright : backdrop?.image;
    if (image?.naturalWidth) {
      // the game's own forest, rendered in the evening, turned to night: covering the picture's width, standing on its bottom edge
      const scale = Math.max(w / image.naturalWidth, (h * 0.75) / image.naturalHeight);
      const iw = image.naturalWidth * scale, ih = image.naturalHeight * scale;
      const iy = h - ih;
      const [from, to] = (image === backdrop.upright ? backdrop.fadeUpright : backdrop.fade) ?? [0.2, 0.5];
      const [f, fg] = offscreen(w, h);
      fg.drawImage(image, (w - iw) / 2, iy, iw, ih);
      fg.globalCompositeOperation = 'multiply';
      fg.fillStyle = '#6170c4';
      fg.fillRect(0, 0, w, h);
      fg.globalCompositeOperation = 'source-over';
      fg.fillStyle = 'rgba(8, 10, 38, 0.3)';
      fg.fillRect(0, 0, w, h);
      // the render's own sky fades out into the night above it
      fg.globalCompositeOperation = 'destination-in';
      const fade = fg.createLinearGradient(0, iy + ih * from, 0, iy + ih * to);
      fade.addColorStop(0, 'rgba(0,0,0,0)');
      fade.addColorStop(1, 'rgba(0,0,0,1)');
      fg.fillStyle = fade;
      fg.fillRect(0, 0, w, h);
      g.drawImage(f, 0, 0, w, h);
    } else {
      g.fillStyle = 'rgba(24, 40, 70, 0.92)';
      g.beginPath();
      g.moveTo(0, h);
      g.lineTo(0, h * 0.87);
      g.quadraticCurveTo(w * 0.5, h * 0.75, w, h * 0.87);
      g.lineTo(w, h);
      g.fill();
    }
    // the lanes: dark glass the notes read well on, warming to each dinosaur's colour near her
    for (let i = 0; i < lanes; i++) {
      const x = laneX[i] - laneW / 2;
      const column = g.createLinearGradient(0, topY, 0, hitY);
      column.addColorStop(0, 'rgba(10, 8, 34, 0)');
      column.addColorStop(0.18, 'rgba(10, 8, 34, 0.42)');
      column.addColorStop(0.8, 'rgba(10, 8, 34, 0.5)');
      column.addColorStop(1, 'rgba(10, 8, 34, 0.35)');
      g.fillStyle = column;
      roundRect(g, x, topY - 30, laneW, hitY - topY + 30, laneW * 0.3);
      g.fill();
      const warm = g.createLinearGradient(0, topY, 0, hitY);
      warm.addColorStop(0, 'rgba(255,255,255,0)');
      warm.addColorStop(0.55, 'rgba(255,255,255,0.03)');
      warm.addColorStop(1, hexAlpha(cast[i].hue, 0.34));
      g.fillStyle = warm;
      roundRect(g, x, topY - 30, laneW, hitY - topY + 30, laneW * 0.3);
      g.fill();
    }
    const edge = g.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.35, w / 2, h * 0.45, Math.max(w, h) * 0.75);
    edge.addColorStop(0, 'rgba(4, 3, 20, 0)');
    edge.addColorStop(1, 'rgba(4, 3, 20, 0.55)');
    g.fillStyle = edge;
    g.fillRect(0, 0, w, h);
    background = c;

    // gold at the screen's edges at the top of a run, and the warm glow over the horizon when a section comes in big
    const [v, vg] = softscreen(w, h);
    const gold = vg.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72);
    gold.addColorStop(0, 'rgba(242, 182, 48, 0)');
    gold.addColorStop(1, 'rgba(242, 182, 48, 0.5)');
    vg.fillStyle = gold;
    vg.fillRect(0, 0, w, h);
    vignetteGold = v;
    const [z, zg] = softscreen(w, h * 0.6);
    zg.scale(1, 0.45);
    const warmth = zg.createRadialGradient(w / 2, h * 1.2, 0, w / 2, h * 1.2, w * 0.7);
    warmth.addColorStop(0, 'rgba(255, 140, 200, 0.55)');
    warmth.addColorStop(0.5, 'rgba(255, 120, 160, 0.18)');
    warmth.addColorStop(1, 'rgba(255, 120, 160, 0)');
    zg.fillStyle = warmth;
    zg.fillRect(0, 0, w, h * 1.4);
    horizonGlow = z;
    // mist: soft banks of light, drawn twice side by side and drifting
    const [m, mg] = softscreen(w, h * 0.3, 0.35);
    const mistRandom = seededRandom('sloedla-mist');
    for (let i = 0; i < 14; i++) {
      const mx = mistRandom() * w, my = h * 0.15 + (mistRandom() - 0.5) * h * 0.12, mr = h * (0.08 + mistRandom() * 0.1);
      mg.save();
      mg.translate(mx, my);
      mg.scale(2.6, 1);
      const blob = mg.createRadialGradient(0, 0, 0, 0, 0, mr);
      blob.addColorStop(0, 'rgba(200, 210, 255, 0.10)');
      blob.addColorStop(1, 'rgba(200, 210, 255, 0)');
      mg.fillStyle = blob;
      mg.fillRect(-mr, -mr, mr * 2, mr * 2);
      mg.restore();
    }
    mist = m;
  }

  function glowSprite(hue, size) {
    const [c, g] = offscreen(size, size);
    const r = size / 2;
    const glow = g.createRadialGradient(r, r, 0, r, r, r);
    glow.addColorStop(0, 'rgba(255,255,255,1)');
    glow.addColorStop(0.2, 'rgba(255,255,255,0.95)');
    glow.addColorStop(0.32, hexAlpha(hue, 0.95));
    glow.addColorStop(0.55, hexAlpha(hue, 0.35));
    glow.addColorStop(1, hexAlpha(hue, 0));
    g.fillStyle = glow;
    g.fillRect(0, 0, size, size);
    return c;
  }

  /** One ray of the northern lights: a soft strand, brightest a little below its top, fading down and at its sides. */
  function raySprite(hue) {
    if (raySprites.has(hue)) return raySprites.get(hue);
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 128;
    const g = c.getContext('2d');
    const down = g.createLinearGradient(0, 0, 0, 128);
    down.addColorStop(0, hexAlpha(hue, 0));
    down.addColorStop(0.18, hexAlpha(hue, 1));
    down.addColorStop(1, hexAlpha(hue, 0));
    g.fillStyle = down;
    g.fillRect(0, 0, 16, 128);
    g.globalCompositeOperation = 'destination-in';
    const across = g.createLinearGradient(0, 0, 16, 0);
    across.addColorStop(0, 'rgba(0,0,0,0)');
    across.addColorStop(0.5, 'rgba(0,0,0,1)');
    across.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = across;
    g.fillRect(0, 0, 16, 128);
    raySprites.set(hue, c);
    return c;
  }

  /** A stage light's cone, pointing up from its foot at the bottom middle, in a dinosaur's colour. */
  function beamSprite(hue, width, length) {
    const [c, g] = softscreen(width, length, 160 / width);
    const fade = g.createLinearGradient(0, length, 0, 0);
    fade.addColorStop(0, hexAlpha(hue, 0.9));
    fade.addColorStop(0.25, hexAlpha(hue, 0.4));
    fade.addColorStop(1, hexAlpha(hue, 0));
    g.fillStyle = fade;
    g.beginPath();
    g.moveTo(width / 2 - width * 0.03, length);
    g.lineTo(0, 0);
    g.lineTo(width, 0);
    g.lineTo(width / 2 + width * 0.03, length);
    g.closePath();
    g.fill();
    return c;
  }

  function paintSprites() {
    const size = laneW * 0.95;
    glows = cast.map(({ hue }) => glowSprite(hue, size));
    goldGlow = glowSprite(GOLD, size);
    firefly = glowSprite('#fff1a8', 28);
    beams = cast.map(({ hue }) => beamSprite(hue, Math.max(w, h) * 0.32, Math.max(w, h) * 1.05));
    buttons = cast.map(({ hue, light, image }) => {
      const pad = 12;
      const d = dinoR * 2 + pad * 2;
      const [c, g] = offscreen(d, d);
      const r = dinoR;
      g.translate(d / 2, d / 2);
      g.shadowColor = 'rgba(0,0,0,0.35)';
      g.shadowBlur = 14;
      g.shadowOffsetY = 5;
      g.fillStyle = light;
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.fill();
      g.shadowColor = 'transparent';
      g.save();
      g.beginPath();
      g.arc(0, 0, r - 5, 0, Math.PI * 2);
      g.clip();
      const inner = g.createRadialGradient(0, -r * 0.3, r * 0.1, 0, 0, r);
      inner.addColorStop(0, '#fffaf0');
      inner.addColorStop(1, light);
      g.fillStyle = inner;
      g.fillRect(-r, -r, r * 2, r * 2);
      if (!festival && image?.naturalWidth) {
        const scale = (r * 2.25) / Math.max(image.naturalWidth, image.naturalHeight * 1.25);
        const iw = image.naturalWidth * scale, ih = image.naturalHeight * scale;
        g.drawImage(image, -iw / 2, -ih / 2 + r * 0.06, iw, ih);
      }
      g.restore();
      g.lineWidth = 6;
      g.strokeStyle = hue;
      g.beginPath();
      g.arc(0, 0, r - 3, 0, Math.PI * 2);
      g.stroke();
      return { canvas: c, size: d };
    });
    const s = 32;
    const [c, g] = offscreen(s, s);
    g.translate(s / 2, s / 2);
    g.fillStyle = '#fff6c8';
    g.shadowColor = '#ffe27a';
    g.shadowBlur = 8;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r = i % 2 ? s * 0.12 : s * 0.42;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    spark = c;
  }

  // -------------------------------------------------------------------------------------------------------------------------
  // Constellations: one a section, a little walk of stars in the sky beside the lanes, lit one by one as its notes are played

  function constellationFor(section) {
    let c = constellations.find(x => x.section === section);
    if (!c) {
      const count = Math.max(4, Math.min(12, notes.filter(n => n.section === section).length));
      c = { section, stars: Array.from({ length: count }, () => ({ lit: -Infinity })), lit: 0, flashAt: -Infinity, good: false };
      place(c);
      constellations.push(c);
    }
    return c;
  }

  /** Lays a constellation's stars out in its part of the sky (again after a resize: the same walk, scaled). */
  function place(c) {
    const random = seededRandom(`stjornumerki-${c.section}`);
    const zone = sky[c.section % sky.length];
    const step = Math.min(zone.w, zone.h) * 0.2;
    let x = zone.x + zone.w * (0.25 + random() * 0.5), y = zone.y + zone.h * (0.2 + random() * 0.6);
    let angle = random() * Math.PI * 2;
    for (const star of c.stars) {
      star.x = x;
      star.y = y;
      angle += (random() - 0.5) * 1.8;
      x = Math.max(zone.x, Math.min(zone.x + zone.w, x + Math.cos(angle) * step * (0.7 + random() * 0.6)));
      y = Math.max(zone.y, Math.min(zone.y + zone.h, y + Math.sin(angle) * step * (0.7 + random() * 0.6)));
      star.r = 2.2 + random() * 1.6;
    }
  }

  // -------------------------------------------------------------------------------------------------------------------------
  // Play

  /** A hit's sparks, ring and pillar of light; `dim` (another player's lane on a guest's tablet): a few small sparks only. */
  function burst(lane, great, gold, dim = false) {
    const x = laneX[lane], y = hitY;
    const many = Math.round((great ? 22 : 13) * (dim ? 0.4 : 1));
    for (let i = 0; i < many; i++) {
      const a = (i / many) * Math.PI * 2 + random() * 0.4;
      const speed = (great ? 300 : 210) * (0.6 + random() * 0.6) * (dim ? 0.7 : 1);
      sparks.push({ x, y: y - dinoR * 0.2, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 140, life: 0, max: 0.55 + random() * 0.35, size: (great ? 22 : 16) * (0.7 + random() * 0.6) * (dim ? 0.6 : 1), gravity: 420 });
    }
    if (dim) return;
    rings.push({ lane, at: lastTime, hue: gold ? GOLD : cast[lane].hue, great });
    pillars.push({ lane, at: lastTime, hue: gold ? GOLD : cast[lane].hue, great });
  }

  /** A missed note: the lane dims a moment, she shakes her head, and a grey puff rises where it went. */
  function missPuff(lane, time) {
    missAt[lane] = time;
    for (let i = 0; i < 5; i++) puffs.push({ x: laneX[lane] + (random() - 0.5) * laneW * 0.3, y: hitY - dinoR * 1.1, vx: (random() - 0.5) * 40, vy: -20 - random() * 30, at: time, r: laneW * (0.06 + random() * 0.05) });
  }

  function firework(x, y, hue) {
    rockets.push({ x, y: h * 0.85, vy: -(h * 0.9), target: y, hue });
  }

  function meteor() {
    const fromLeft = random() < 0.5;
    const speed = Math.max(w, h) * (0.9 + random() * 0.5);
    const angle = (fromLeft ? 0.35 : Math.PI - 0.35) + (random() - 0.5) * 0.3;
    meteors.push({ x: fromLeft ? w * (0.05 + random() * 0.35) : w * (0.6 + random() * 0.35), y: h * (0.03 + random() * 0.18), vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, at: lastTime, life: 0.7 + random() * 0.3 });
  }

  /** The picture leans in a little (a great hit on a run, a new tier, a big section); a bigger lean wins over a smaller one. */
  function punch(amp) {
    const now = punchAmp * Math.exp(-(lastTime - punchAt) * 9);
    if (amp >= now) { punchAt = lastTime; punchAmp = amp; }
  }

  /**
   * A word in the middle of the screen, popping in letter by letter in `style` (text.js). One big word at a time: while a run's
   * milestone is rising, the word waits until it has gone, and a word waits SAY_TURN s after the one before (which then goes).
   */
  function say(text, { y = h * 0.37, size = 54, style = 'cream' } = {}) {
    const busy = rises.length ? rises[rises.length - 1].at + RISE_LIFE - 0.4 : -Infinity;
    const turn = words.length ? words[words.length - 1].at + SAY_TURN : -Infinity;
    words.push({ text, x: w / 2, y, size, style, at: Math.max(lastTime, busy, turn) });
    if (words.length > 3) words.shift();
  }

  /** A run's milestone, rising from low on the screen, with a puff of glitter where it starts. */
  function rise(count, style) {
    rises.push({ count, style, at: lastTime });
    if (rises.length > 2) rises.shift();
    const y = hitY - dinoR * 0.3;
    for (let i = 0; i < 14; i++) {
      const a = -Math.PI / 2 + (random() - 0.5) * 2.4;
      const speed = 160 + random() * 200;
      sparks.push({ x: w / 2 + (random() - 0.5) * w * 0.25, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 0, max: 0.7 + random() * 0.4, size: 14 + random() * 10, gravity: 180, hue: style === 'rainbow' ? `hsl(${Math.floor(random() * 360)}, 100%, 70%)` : GOLD });
    }
  }

  /** The crowd answers now and then (crowd.js cueOf decides when). */
  function cheer(event, gain = 1) {
    if (!crowd) return;
    if (event !== 'end') gain *= festival?.crowdGain?.(lastTime) ?? 1;
    if (!gain) return;
    const sound = cueOf(event, lastTime, crowdMemory, random);
    if (sound && crowd.play(sound, { gain })) heard.push([Number(lastTime.toFixed(2)), sound]);
  }

  /** The DJ speaks, when he has something to say (dj.js djCueOf decides); while he is talking, the line waits its turn. */
  function call(event) {
    if (!dj) return;
    const line = djCueOf(event, lastTime, djMemory, random);
    if (!line) return;
    if (festival) return festival.cue(event, line, lastTime, random);
    if (lastTime < djBusyUntil || djPending.length) {
      if (djPending.length >= 2) djPending.shift();
      djPending.push({ line, until: Math.max(lastTime, djPending.at(-1)?.until ?? djBusyUntil) + DJ_WAIT });
    }
    else speak(line);
  }

  function speak(line) {
    const seconds = dj.play(line);
    if (!seconds) return;
    djBusyUntil = lastTime + seconds + 0.1;
    spoken.push([Number(lastTime.toFixed(2)), line]);
  }

  function giveLanes() {
    for (; laned < notes.length; laned++) notes[laned].lane = lanes === 1 ? 0 : laneOf(notes[laned].role, lanes);
  }

  /** The tier: a run of hits raises it to Flott! and Vá! (tierOf), and the star meter, full, to Stjörnukraftur. */
  function setTier() {
    const next = starMode ? 3 : Math.min(2, tierOf(score.streak));
    if (next === tierNow) return 0;
    const up = next > tierNow;
    tierNow = next;
    conductor.setTier(next);
    return up ? next : 0;
  }

  /** The run is broken (a miss, or a tap at nothing): its count tumbles away, and the crowd may sigh. */
  function breakRun(time, byMiss) {
    if (score.streak >= 3) broken = { value: score.streak, at: time };
    if (byMiss && score.streak >= BROKE_AT) cheer('broke', 0.9);
  }

  /** A tap on `lane` at song time `time`. */
  function tap(lane, time = clock.time()) {
    if (phase !== 'play' || !(lane >= 0 && lane < lanes)) return null;
    if (current?.[lane]?.judged === 'dj') return null;
    giveLanes();
    const role = cast[lane].role;
    flashes[lane] = time;
    const follow = centreOf(laneRule[lane].player);
    const result = judge.tap(lane, time - follow.centre);
    if (result.kind === 'hit') {
      const { errors } = follow;
      errors.push(result.offset + follow.centre);
      if (errors.length > RECENTRE.taps) errors.shift();
      if (errors.length >= 4) {
        const sorted = [...errors].sort((x, y) => x - y);
        follow.centre = Math.max(-RECENTRE.most, Math.min(RECENTRE.most, sorted[Math.floor(sorted.length / 2)]));
      }
      const joined = conductor.hit(result.note, result.offset);
      if (joined && !guest) {
        // she comes back into the song: her name over her lane
        const friend = cast.find(c => c.role === result.note.role) ?? cast[lane];
        say(`${friend.name} er með!`, { y: h * 0.5, size: 40, style: ['#ffffff', friend.light, friend.hue] });
        cheer('rejoin', 0.8);
        call({ kind: 'rejoin', role: friend.role, back: played.has(friend.role) });
      }
      // its word, and its points by it (twice while Stjörnukraftur burns): counted at once, shown under the word ("+100")
      const grade = gradeOf(result.offset, laneRule[lane].windows);
      result.grade = grade; // a guest's phone vibrates harder for the best words
      grades[lane] = { grade, at: time, points: POINTS[grade] * (starMode ? 2 : 1) };
      count(score, { ...result, grade, double: starMode });
      if (festival) {
        const final = finalNote(result.note);
        festival.hit({ time, grade, role, streak:score.streak, final, joined });
        if (final) {
          hops.fill(time);
          if (!reduced) for (let i=0; i<6; i++) {
            firework(w*(.06+i*.176), h*(.18+.08*(i%3)), [GOLD,'#ff9aca','#91f3ff'][i%3]);
          }
        } else if (starMode && grade==='perfect' && !reduced) {
          const side = laneX[0] - laneW/2;
          if (side > 62) {
            const x = side*(.28+random()*.42);
            firework(score.hits%2 ? x : w-x, h*(.15+random()*.36), cast[lane].light);
          }
        }
      }
      laneScores[lane].points += grades[lane].points;
      if (grade === 'perfect' || grade === 'great') laneScores[lane].great++;
      onJudged?.({ index: result.index, lane, role: result.note.role, kind: 'hit', grade });
      played.add(result.note.role);
      hops[lane] = time;
      hitAt[lane] = time;
      const gold = tierNow >= 3;
      burst(lane, result.great, gold);
      floaters.push({ lane, at: time, wobble: random() * 2 - 1 });
      if (grades[lane].grade === 'perfect') {
        // right on the beat: a few twinkles round the word
        for (let i = 0; i < 7; i++) sparks.push({ x: laneX[lane] + (random() - 0.5) * laneW * 0.8, y: hitY - dinoR * (1.25 + random() * 0.5), vx: (random() - 0.5) * 50, vy: -40 - random() * 60, life: 0, max: 0.5 + random() * 0.3, size: 9 + random() * 7, gravity: -10, hue: `hsl(${Math.floor(random() * 360)}, 100%, 78%)` });
      }
      // what the instrument looks like when it plays: her horn's waves, the drum's thump, the plates' glitter
      const noteRole = result.note.role;
      if (noteRole === 'a') waves.push({ lane, at: time, kind: 'horn' });
      else if (noteRole === 'c') { waves.push({ lane, at: time, kind: 'ground' }); shakeAt = time; }
      else for (let i = 0; i < 8; i++) sparks.push({ x: laneX[lane] + (random() - 0.5) * dinoR, y: hitY - dinoR * 0.5, vx: (random() - 0.5) * 60, vy: -120 - random() * 120, life: 0, max: 0.9, size: 12, gravity: -20 });
      const c = constellationFor(result.note.section);
      if (c.lit < c.stars.length) c.stars[c.lit++].lit = time;
      if (!guest) feedMeter(lane, time); // the star meter is the band's, on the big screen
      comboAt = time;
      if (score.streak % 10 === 0) comboBigAt = time;
      if (result.great && tierNow >= 2) punch(0.012);
      const crossed = setTier();
      if (crossed) {
        say(WORDS[crossed], { style: WORD_STYLES[crossed] });
        punch(0.02 + crossed * 0.006);
        meteor();
        if (crossed === 2) cheer('tier2');
        if (crossed === 3) cheer('tier3');
        call({ kind: 'tier', tier: crossed });
      } else if (score.streak >= 24 && score.streak % 8 === 0) cheer('more', 0.85);
      if (milestoneOf(score.streak)) {
        rise(score.streak, score.streak >= 20 ? 'rainbow' : 'gold');
        call({ kind: 'milestone', streak: score.streak });
      }
      const lit = STAR_SHARES.filter(least => shareNow() >= least).length;
      if (lit > starsLit && !guest) { // a guest has no bar of stars for them to fly into
        for (let k = starsLit; k < lit; k++) flyers.push({ x: laneX[lane], y: hitY - dinoR, index: k, at: time });
        starsLit = lit;
        chimes?.sparkle?.();
      }
    } else {
      conductor.stray(role);
      if (result.kind === 'stray' && notes.length && time > notes[0].t - 1 && time < conductor.length) {
        breakRun(time, false);
        festival?.miss(time, false);
        count(score, result);
        spillMeter(fillOf(lane));
        setTier();
        // seen where the finger is: her button shakes "no" and a little grey puff rises from it
        strayAt[lane] = time;
        for (let i = 0; i < 3; i++) puffs.push({ x: laneX[lane] + (i - 1) * dinoR * 0.32 + (random() - 0.5) * dinoR * 0.15, y: hitY - dinoR * 1.08, vx: (i - 1) * 22 + (random() - 0.5) * 12, vy: -30 - random() * 25, at: time, r: dinoR * (0.13 + random() * 0.05), alpha: 0.7 });
      }
    }
    return result;
  }

  /** A hit fills the star meter (a glint flies into it from her button); full, it is Stjörnukraftur. */
  function feedMeter(lane, time) {
    meter = Math.min(1, meter + fillOf(lane) * (starMode ? STAR_HIT : 1));
    feeds.push({ x: laneX[lane], y: hitY - dinoR * 0.7, at: time });
    if (!starMode && meter >= 1) {
      starMode = true;
      starAt = time;
      festival?.launch();
      clapFrom = time + beatLength * CLAP_AFTER;
      clapping = false;
      if (claps) hands?.start(Math.ceil(clapFrom / beatLength)); // they come up to land on the first clap
      for (let i = 0; i < 26; i++) {
        const a = random() * Math.PI * 2, speed = 120 + random() * 260;
        sparks.push({ x: meterAt.x, y: meterAt.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 60, life: 0, max: 0.7 + random() * 0.5, size: 10 + random() * 12, gravity: 160, hue: `hsl(${Math.floor(random() * 360)}, 100%, 72%)` });
      }
    }
  }

  /** A miss or a stray spills some of the meter; Stjörnukraftur ends when it is empty. */
  function spillMeter(amount) {
    meter = Math.max(0, meter - amount);
  }

  /** Stjörnukraftur: the meter empties slowly; the crowd claps along on every beat, more of them as it goes on. */
  function starTime(time, dt) {
    if (!starMode) return;
    meter = Math.max(0, meter - dt * STAR_DRAIN);
    if (meter <= 0) {
      starMode = false;
      clapping = false;
      hands?.stop(time);
      setTier();
      return;
    }
    if (!claps || time < clapFrom) return;
    if (!clapping) {
      clapping = true;
      nextClapBeat = Math.ceil(time / beatLength);
      firstClapBeat = nextClapBeat;
      hands?.start(nextClapBeat);
      call({ kind: 'clap' });
    }
    for (; nextClapBeat * beatLength <= time + 0.25; nextClapBeat++) {
      const k = nextClapBeat;
      const t = k * beatLength;
      if (festival?.quietBeat?.(t)) continue;
      const at = clock.contextTimeOf(t);
      if (at === null || t < time - 0.02) continue;
      // the crowd as it is this many beats in: a few people first, more as it goes on (claps.js)
      claps.beat(at, k - firstClapBeat);
    }
  }

  /** The share played so far, against the song as written until the end (when the notes that fell are all that count). */
  function shareNow() {
    return shareOf({ ...score, total: endAt !== null ? score.total : Math.max(score.total, notes.length) - covered });
  }

  function update(time, dt) {
    giveLanes();
    meterShown += (meter - meterShown) * Math.min(1, dt * 7);
    const points = pointsOf(score);
    pointsShown = Math.abs(points - pointsShown) < 1 ? points : pointsShown + (points - pointsShown) * Math.min(1, dt * 10);
    // the lines that waited for the DJ to finish, in turn (the end's too, so this is before the round's own checks)
    while (djPending.length && time >= djBusyUntil) {
      const next = djPending.shift();
      if (time <= next.until) speak(next.line);
    }
    if (phase === 'play') {
      if (!djStarted && time >= -0.2 && endNow === null) { djStarted = true; call({ kind: 'start' }); }
      starTime(time, dt);
      if (hasCover) playCover(time);
      for (const index of judge.sweep(time)) {
        const note = notes[index];
        const awake = festival && conductor.isOpen(note.role);
        conductor.miss(note);
        festival?.miss(time, awake && !conductor.isOpen(note.role));
        missPuff(note.lane, time);
        breakRun(time, true);
        count(score, { kind: 'miss' });
        spillMeter(starMode ? STAR_MISS : fillOf(note.lane) * 2);
        setTier();
        onJudged?.({ index, lane: note.lane, role: note.role, kind: 'miss', grade: null });
      }
      // a new section: a section that comes in big brings fireworks; the constellation of the one before flashes if it went well
      const section = conductor.sectionAt(time);
      if (section && section.index !== lastSection) {
        const before = constellations.find(c => c.section === lastSection);
        if (before && before.lit >= before.stars.length * 0.75) { before.good = true; before.flashAt = time; }
        lastSection = section.index;
        if (festival && section.variant !== 'big' && ['drop', 'vidlag', 'lagid'].includes(section.name)) {
          cheer('big', .52);
        }
        if (section.variant === 'big') {
          for (let i = 0; i < 4; i++) firework(w * (0.15 + 0.7 * random()), h * (0.12 + random() * 0.25), [GOLD, '#ff7eb6', '#7fe3ff', '#b8ff8a'][i]);
          for (let i = 0; i < 3; i++) meteor();
          say('Allir með!', { y: h * 0.32, style: 'lilac' });
          punch(0.035);
          cheer('big');
          call({ kind: 'big' });
        }
      }
      const lookAtEnd = endNow !== null && time > 0.3; // ?lokaskjar=: the end at once, with that many stars, for a look
      if (!guest && (time > conductor.length + END_AFTER || lookAtEnd)) { // a guest's round ends when the big screen says
        phase = 'end';
        endAt = time;
        starMode = false;
        clapping = false;
        if (tierNow !== 0) {
          tierNow = 0;
          conductor.setTier(0);
        }
        hands?.stop(time);
        score.total = playableCount();
        if (lookAtEnd) Object.assign(score, lookScore(endNow, conductor.expected));
        endStars = starsFor(score);
        endPlan = endTimes(endStars);
        // as the screen counts: hits of total; a perfect game above a full house
        const full = fullHouse(score), perfect = perfectGame(score);
        endLine = endLineOf({ stars: endStars, misses: score.misses, full, perfect });
        call({ kind: 'end', stars: endStars, misses: score.misses, full, perfect });
        cheer('end', 0.55 + endStars * 0.09);
      }
      // falling stars now and then while a run is going
      if (tierNow >= 1 && time > nextMeteor) {
        meteor();
        nextMeteor = time + 7 - tierNow * 1.5 + random() * 4;
      }
    } else if (phase === 'end') {
      const t = time - endAt;
      // each star won lands with its bell, a ring and sparks where it lands
      while (starsShown < endStars && t >= endPlan.lands[starsShown]) {
        const spot = endSpot(starsShown);
        chimes?.star?.(++starsShown);
        shocks.push({ x: spot.x, y: spot.y, r: spot.size, at: time });
        for (let k = 0; k < 24; k++) {
          const a = (k / 24) * Math.PI * 2, v = 160 + random() * 140;
          sparks.push({ x: spot.x, y: spot.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0, max: 0.7 + random() * 0.4, size: 12, gravity: 140 });
        }
      }
      // with five: they turn together, and the fireworks (twice as many, and falling stars, for a perfect game)
      if (!together && endPlan.together !== null && t >= endPlan.together) {
        together = true;
        const perfect = endLine === 'fullkominn';
        for (let i = 0; i < (perfect ? 12 : 6); i++) firework(w * (0.1 + 0.8 * random()), h * (0.1 + random() * 0.3), [GOLD, '#ff7eb6', '#7fe3ff', '#b8ff8a'][i % (perfect ? 4 : 3)]);
        if (perfect) for (let i = 0; i < 4; i++) meteor();
      }
      // the points rise with a soft tick for each new number (not more than one every 0.05 s)
      const counted = countUp(t, endPlan.countFrom, endPlan.countTo, pointsOf(score));
      if (counted > shownCount && time - lastTick >= 0.05) {
        chimes?.tick?.();
        lastTick = time;
      }
      shownCount = counted;
      if (!recordCalled && festival && !festival.show.preview && t>=endPlan.countTo && !mashed(score) &&
          isNewBest({stars:endStars,points:pointsOf(score)},bestBefore)) {
        festival.record(time);
        recordCalled=true;
        if (!reduced) for (const x of [.1,.9]) firework(w*x,h*.19,GOLD);
      }
      if (t >= endPlan.done) {
        phase = 'done';
        onEnd(result());
      }
    }
    festival?.tick(time, dt, {
      streak:score.streak, meter, power:starMode, starAt, clapFrom:starMode ? clapFrom : Infinity,
      playing:phase==='play', section:conductor.sectionAt(time),
    }, dj, spoken);
    // glitter about the gold stars, as about Mario's: a twinkle now and then, more about the end's
    frameStars = guest ? [] : starStates(time);
    for (const s of frameStars) {
      if (s.glass || s.gold < 1 || random() >= dt * (s.id.startsWith('end') ? 5 : 1.2)) continue;
      const a = random() * Math.PI * 2, r = s.size * (0.7 + random() * 0.6);
      sparks.push({ x: s.x + Math.cos(a) * r, y: s.y + Math.sin(a) * r, vx: 0, vy: -18, life: 0, max: 0.45 + random() * 0.25, size: 8 + random() * 7, gravity: 0 });
    }
    // the glitter at the gold's leading edge on the bar
    if (phase === 'play' && !guest && shareNow() > 0 && random() < dt * 3) {
      sparks.push({ x: bar.x + bar.w * Math.min(1, shareNow()), y: bar.y + bar.h * (0.2 + random() * 0.6), vx: (random() - 0.3) * 50, vy: -20 - random() * 50, life: 0, max: 0.5, size: 8, gravity: 60 });
    }
    // the stage lights follow whether each dinosaur plays; the sky's colour follows the section
    const ease = Math.min(1, dt * 3);
    cast.forEach((c, i) => { lights[i] += ((conductor.isOpen(c.role) ? 1 : 0) - lights[i]) * ease; });
    const variant = conductor.sectionAt(time)?.variant;
    moodBig += ((variant === 'big' ? 1 : 0) - moodBig) * Math.min(1, dt * 1.5);
    moodCalm += ((variant === 'calm' ? 1 : 0) - moodCalm) * Math.min(1, dt * 1.5);
    // gold: embers rise from the ground the whole time
    if (tierNow >= 3 && phase === 'play') {
      embers += dt * 26;
      for (; embers >= 1; embers--) sparks.push({ x: random() * w, y: h + 10, vx: (random() - 0.5) * 30, vy: -(60 + random() * 120), life: 0, max: 2 + random() * 1.5, size: 6 + random() * 8, gravity: -12 });
    }
    for (const s of sparks) {
      s.life += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += (s.gravity ?? 380) * dt;
      s.vx *= 1 - 1.5 * dt;
    }
    for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].life > sparks[i].max) sparks.splice(i, 1);
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.y += r.vy * dt;
      if (r.y <= r.target) {
        rockets.splice(i, 1);
        for (let k = 0; k < 36; k++) {
          const a = (k / 36) * Math.PI * 2;
          const v = 120 + random() * 110;
          sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 1.1 + random() * 0.5, size: 10, gravity: 90, hue: r.hue });
        }
      }
    }
    for (let i = flyers.length - 1; i >= 0; i--) {
      const f = flyers[i];
      if (time - f.at < FLY) continue;
      flyers.splice(i, 1);
      const to = barStar(f.index);
      barPop = { at: time, index: f.index };
      barLitAt[f.index] = time;
      chimes?.sparkle?.();
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        sparks.push({ x: to.x, y: to.y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160, life: 0, max: 0.6, size: 14, gravity: 120 });
      }
    }
    if (sparks.length > 450) sparks.splice(0, sparks.length - 450);
  }

  // the bar shakes a little when a star is reached (2 px, 0.3 s)
  const barShake = () => { const since = lastTime - barPop.at; return since >= 0 && since < 0.3 ? 2 * Math.sin(since * 60) * (1 - since / 0.3) : 0; };
  const barStar = index => ({ x: bar.x + bar.w * barPlace(STAR_SHARES[index]) + barShake(), y: bar.y + bar.h / 2 });
  // a bar star's size: as tall as the bar, but never so wide that five crowd on a narrow bar
  const barStarSize = () => Math.min(bar.h * 0.95, (bar.w / (STAR_SHARES.length + 1)) * 0.42);

  // -------------------------------------------------------------------------------------------------------------------------
  // Draw

  function draw(time) {
    const g = ctx;
    const since = time - shakeAt;
    const shake = !reduced && since >= 0 && since < 0.18 ? (1 - since / 0.18) * 5 : 0;
    const leaned = time >= punchAt ? punchAmp * Math.exp(-(time - punchAt) * 9) : 0;
    const zoom = reduced ? 1 : 1 + leaned;
    const sx = shake ? (random() - 0.5) * shake : 0, sy = shake ? (random() - 0.5) * shake : 0;
    g.setTransform(dpr * zoom, 0, 0, dpr * zoom, (sx + (w / 2) * (1 - zoom)) * dpr, (sy + (h / 2) * (1 - zoom)) * dpr);
    g.drawImage(background, 0, 0, w, h);
    const beat = beatAt(Math.max(0, time), dance);
    beatNow = beatAt(Math.max(0, time), { bpm: conductor.bpm, beatOffset: 0 });
    const pulse = Math.max(0, 1 - beat.phase * 3);
    const kick = Math.max(0, 1 - beatNow.phase * 4);
    const section = conductor.sectionAt(time);
    const big = section?.variant === 'big';
    const calm = section?.variant === 'calm';

    drawSky(g, time, pulse);
    drawAurora(g, time, pulse, big, calm);
    drawConstellations(g, time);
    drawBeams(g, time, kick);
    drawGround(g, time);
    if (festival) {
      // Move the scenery with the bass. The note tracks keep their exact position.
      g.setTransform(dpr,0,0,dpr,0,0);
      festival.draw(g, { w,h,topY,hitY,laneX,laneW,dinoR,kick,bar,meterAt,spark });
    }
    hands?.draw(g, { time, beatLength, w, h, dpr, portrait, laneX, laneW, top: topY - 30, bottom: hitY }); // behind the lanes, notes and buttons
    drawLanes(g, time, pulse);
    drawDinosaurs(g, time);
    if (!festival) drawNotes(g, time, kick);
    drawOutside(g, time);
    if (phase !== 'play') drawEndVeil(g, time);
    drawEffects(g, time);
    if (festival && phase==='play') drawNotes(g, time, kick);
    if (!guest && (!festival || phase==='play')) {
      drawBar(g, time);
      drawMeter(g, time);
    }
    if (tierNow >= 3) {
      g.globalAlpha = 0.22 + pulse * 0.12;
      g.drawImage(vignetteGold, 0, 0, w, h);
      g.globalAlpha = 1;
    }
    if (phase !== 'play') drawEnd(g, time);
    if (!guest) drawStars(g, time);
    if (debug) drawDebug(g, time, section);
  }

  // On a guest's tablet the other players' lanes are dim: the picture behind is laid back over each at 0.65, so the lane, its
  // notes and its dinosaur show at about 0.35; then its name tag, clear, over it
  function drawOutside(g, time) {
    for (let i = 0; i < lanes; i++) {
      if (!outside(i)) continue;
      const x = laneX[i] - laneW * 0.58; // to the middle of the gap on each side
      g.save();
      g.beginPath();
      g.rect(x, topY - laneW, laneW * 1.16, h);
      g.clip();
      g.globalAlpha = 0.65;
      g.drawImage(background, 0, 0, w, h);
      g.restore();
      drawTag(g, i, laneX[i], time);
    }
    g.globalAlpha = 1;
  }

  // The sky: its colour with the section (deeper when calm, warm over the horizon when big), the twinkling stars, falling stars
  function drawSky(g, time, pulse) {
    if (moodCalm > 0.01) {
      g.globalAlpha = moodCalm * 0.35;
      g.fillStyle = '#060a2a';
      g.fillRect(0, 0, w, h);
    }
    if (moodBig > 0.01) {
      g.globalAlpha = moodBig * (0.55 + pulse * 0.25);
      g.drawImage(horizonGlow, 0, h * 0.42, w, h * 0.6);
    }
    g.fillStyle = '#fff8dc';
    for (const star of twinkles) {
      g.globalAlpha = Math.max(0, Math.min(1, 0.28 + 0.32 * Math.sin(time * star.speed + star.phase) + pulse * 0.08 * (tierNow + 1)));
      g.beginPath();
      g.arc(star.x * w, star.y * h, star.r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];
      const k = (time - m.at) / m.life;
      if (k > 1 || k < 0) { if (k > 1) meteors.splice(i, 1); continue; }
      const x = m.x + m.vx * (time - m.at), y = m.y + m.vy * (time - m.at);
      const tail = g.createLinearGradient(x - m.vx * 0.16, y - m.vy * 0.16, x, y);
      tail.addColorStop(0, 'rgba(255, 246, 200, 0)');
      tail.addColorStop(1, `rgba(255, 246, 220, ${0.9 * Math.sin(k * Math.PI)})`);
      g.strokeStyle = tail;
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(x - m.vx * 0.16, y - m.vy * 0.16);
      g.lineTo(x, y);
      g.stroke();
    }
    g.restore();
  }

  // Northern lights: three curtains over the sky with rays hanging from them, swaying slowly, brightening on the beat and with the
  // run, quieter when calm
  function drawAurora(g, time, pulse, big, calm) {
    const strength = (calm ? 0.06 : 0.11) + tierNow * 0.05 + (big ? 0.08 : 0) + pulse * 0.05 + (festival?.show.mood ?? 0)*.05;
    const colours = tierNow >= 3 ? ['#ffd36b', '#ff9de0', '#8ff7c1'] : ['#5effa0', '#4fd8ff', '#b07cff'];
    g.save();
    g.globalCompositeOperation = 'lighter';
    const steps = 36;
    for (let k = 0; k < 3; k++) {
      const base = h * (0.08 + k * 0.08);
      const height = h * (0.16 + 0.04 * Math.sin(time * 0.4 + k));
      const top = x => base + Math.sin(x * 0.006 + time * (0.5 + k * 0.17) + k * 2) * h * 0.04 + Math.sin(x * 0.017 - time * 0.9) * h * 0.012;
      // the curtain fades in from nothing at its wavy top edge, so it has no hard rim
      const gradient = g.createLinearGradient(0, base - h * 0.055, 0, base + height);
      gradient.addColorStop(0, hexAlpha(colours[k], 0));
      gradient.addColorStop(0.3, hexAlpha(colours[k], strength));
      gradient.addColorStop(1, hexAlpha(colours[k], 0));
      g.fillStyle = gradient;
      g.beginPath();
      for (let i = 0; i <= steps; i++) {
        const x = (i / steps) * w;
        if (i === 0) g.moveTo(x, top(x)); else g.lineTo(x, top(x));
      }
      for (let i = steps; i >= 0; i--) {
        const x = (i / steps) * w;
        g.lineTo(x, base + height + Math.sin(x * 0.005 + time * 0.35 + k) * h * 0.05);
      }
      g.closePath();
      g.fill();
      // the rays: soft strands hanging down from the curtain's edge, each its own length and brightness, shimmering
      const ray = raySprite(colours[k]);
      const strands = 48, rayW = Math.max(10, w / 70);
      for (let i = 0; i < strands; i++) {
        const x = ((i + 0.5) / strands) * w;
        const shimmer = 0.5 + 0.5 * Math.sin(x * 0.051 + time * 1.7 + k * 7) * Math.sin(x * 0.013 - time * 0.45 + k);
        if (shimmer < 0.3) continue;
        g.globalAlpha = Math.min(1, strength * 2.2 * (shimmer - 0.3));
        g.drawImage(ray, x - rayW / 2, top(x) - height * 0.1, rayW, height * (0.5 + shimmer * 0.9));
      }
      g.globalAlpha = 1;
    }
    g.restore();
  }

  function drawConstellations(g, time) {
    for (const c of constellations) {
      const flash = time - c.flashAt;
      const glow = flash >= 0 && flash < 1.2 ? 1 - flash / 1.2 : 0;
      const base = c.section === lastSection ? 1 : c.good ? 0.7 : 0.4;
      g.strokeStyle = `rgba(255, 246, 200, ${0.25 * base + glow * 0.6})`;
      g.lineWidth = 1.5 + glow * 2;
      g.beginPath();
      for (let i = 1; i < c.lit; i++) {
        g.moveTo(c.stars[i - 1].x, c.stars[i - 1].y);
        g.lineTo(c.stars[i].x, c.stars[i].y);
      }
      g.stroke();
      for (const star of c.stars) {
        const lit = Number.isFinite(star.lit);
        const pop = lit ? Math.max(0, 1 - (time - star.lit) / 0.4) : 0;
        g.globalAlpha = lit ? Math.min(1, base + glow) : 0.18;
        g.fillStyle = lit ? '#fff6c8' : '#c8c3ff';
        g.beginPath();
        g.arc(star.x, star.y, star.r * (1 + pop * 1.5 + glow * 0.6), 0, Math.PI * 2);
        g.fill();
        if (pop > 0 || glow > 0) {
          const size = 26 * (pop + glow);
          g.globalAlpha = Math.min(1, pop + glow);
          g.drawImage(spark, star.x - size / 2, star.y - size / 2, size, size);
        }
      }
      g.globalAlpha = 1;
    }
  }

  // Each dinosaur's pair of stage lights, from the bottom of the picture (the left, the middle, the right), sweeping slowly and
  // brighter on the beat: lit while she plays, dark while she sleeps
  function drawBeams(g, time, kick) {
    const feet = lanes === 3 ? [0.05, 0.5, 0.95] : [0.05, 0.95];
    const lean = lanes === 3 ? [0.42, 0, -0.42] : [0.42, -0.42];
    const length = Math.max(w, h) * 1.05, width = Math.max(w, h) * 0.32;
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < lanes; i++) {
      const level = lights[i];
      if (level < 0.02) continue;
      const strength = level * (0.08 + kick * 0.07 + tierNow * 0.025 + moodBig * 0.06);
      for (let pair = 0; pair < 2; pair++) {
        const sway = Math.sin(time * (0.45 + pair * 0.2) + i * 2.1 + pair * 2.5) * 0.28;
        const angle = lean[i] + (pair ? -0.22 : 0.22) + sway;
        g.save();
        g.translate(feet[i] * w, h + 8);
        g.rotate(angle);
        g.globalAlpha = strength;
        g.drawImage(beams[i], -width / 2, -length, width, length);
        g.restore();
      }
    }
    g.restore();
  }

  // Over the ground: mist drifting, and fireflies (more of them, and brighter, the better it goes)
  function drawGround(g, time) {
    const drift = (time * 14) % w;
    g.globalAlpha = 0.45;
    g.drawImage(mist, -drift, h * 0.6, w, h * 0.3);
    g.drawImage(mist, w - drift, h * 0.6, w, h * 0.3);
    g.globalAlpha = 1;
    g.save();
    g.globalCompositeOperation = 'lighter';
    const shown = Math.round(fireflies.length * (0.45 + tierNow * 0.18));
    for (let i = 0; i < shown && i < fireflies.length; i++) {
      const f = fireflies[i];
      const x = (f.x + Math.sin(time * 0.21 * f.speed + f.phase) * 0.04) * w;
      const y = h * (0.58 + f.y * 0.32) + Math.sin(time * 0.7 * f.speed + f.phase * 2) * h * 0.02;
      const glow = Math.max(0, Math.sin(time * 1.3 * f.speed + f.phase));
      if (glow < 0.05) continue;
      const size = 10 + glow * 12;
      g.globalAlpha = glow * 0.75;
      g.drawImage(firefly, x - size / 2, y - size / 2, size, size);
    }
    g.restore();
    g.globalAlpha = 1;
  }

  // The lanes: beat lines falling with the notes (brighter on a bar's first beat), edges that glow on the beat and run with light
  // on a run, a flash under the finger, and the pillars of light that go up a lane on a hit
  function drawLanes(g, time, pulse) {
    const span = hitY - topY;
    for (let i = 0; i < lanes; i++) {
      const x = laneX[i] - laneW / 2;
      const first = Math.ceil((time - 0.2) / beatLength), last = Math.floor((time + laneFall[i]) / beatLength);
      for (let k = Math.max(0, first); k <= last; k++) {
        const y = hitY - ((k * beatLength - time) / laneFall[i]) * span;
        if (y < topY || y > hitY) continue;
        const near = 1 - (hitY - y) / span;
        g.globalAlpha = (k % 4 === 0 ? 0.22 : 0.08) * (0.3 + near * 0.7);
        g.fillStyle = k % 4 === 0 ? '#fff6c8' : '#d8d0ff';
        g.fillRect(x + laneW * 0.1, y - (k % 4 === 0 ? 1.5 : 1), laneW * 0.8, k % 4 === 0 ? 3 : 2);
      }
      const edge = tierNow >= 3 ? GOLD : cast[i].hue;
      g.globalAlpha = (0.12 + pulse * (0.25 + tierNow * 0.08)) * (0.5 + lights[i] * 0.5);
      g.strokeStyle = edge;
      g.lineWidth = 3;
      roundRect(g, x, topY - 30, laneW, hitY - topY + 30, laneW * 0.3);
      g.stroke();
      if (tierNow >= 1) {
        // a run: light runs up the lane's edges
        g.globalAlpha = 0.25 + tierNow * 0.12;
        g.strokeStyle = tierNow >= 3 ? '#ffe9a8' : '#ffffff';
        g.lineWidth = 3.5;
        g.setLineDash([laneW * 0.1, laneW * 0.32]);
        g.lineDashOffset = time * 220;
        g.stroke();
        g.setLineDash([]);
      }
      const tapped = time - flashes[i];
      if (tapped >= 0 && tapped < 0.25) {
        g.globalAlpha = (1 - tapped / 0.25) * 0.2;
        g.fillStyle = cast[i].hue;
        roundRect(g, x, topY, laneW, hitY - topY, laneW * 0.3);
        g.fill();
      }
      const missed = time - missAt[i];
      if (missed >= 0 && missed < 0.4) {
        // a miss: the lane goes dim for a moment (no red)
        g.globalAlpha = (1 - missed / 0.4) * 0.3;
        g.fillStyle = '#0b0920';
        roundRect(g, x, topY, laneW, hitY - topY, laneW * 0.3);
        g.fill();
      }
    }
    g.globalAlpha = 1;
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let i = pillars.length - 1; i >= 0; i--) {
      const p = pillars[i];
      const k = (time - p.at) / (p.great ? 0.45 : 0.35);
      if (k > 1 || k < 0) { if (k > 1) pillars.splice(i, 1); continue; }
      const x = laneX[p.lane];
      const width = laneW * (p.great ? 0.7 : 0.5) * (1 - k * 0.6);
      const reach = span * (0.6 + k * 0.5);
      const light = g.createLinearGradient(0, hitY, 0, hitY - reach);
      light.addColorStop(0, hexAlpha(p.hue, 0.65 * (1 - k)));
      light.addColorStop(0.4, `rgba(255, 255, 255, ${0.28 * (1 - k)})`);
      light.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = light;
      g.fillRect(x - width / 2, hitY - reach, width, reach);
    }
    g.restore();
  }

  function drawNotes(g, time, kick) {
    const span = hitY - topY;
    const gold = tierNow >= 3;
    for (let i = 0; i < notes.length; i++) {
      const note = notes[i];
      const ahead = note.t - time;
      if (ahead > longestFall + 0.1) break;
      const fallOf = laneFall[note.lane] ?? fall; // each lane at its player's speed
      if (ahead > fallOf + 0.1) continue;
      const state = judge.state(i);
      if (state === 'hit') continue;
      const gone = -ahead;
      const late = laneRule[note.lane]?.windows.late ?? windows.late;
      if (state === 'missed' && gone > late + 0.6) continue;
      const y = hitY - (ahead / fallOf) * span;
      if (y < topY - laneW) continue;
      const near = 1 - Math.min(1, Math.max(0, ahead) / fallOf);
      let alpha = Math.min(1, (y - topY + laneW) / (laneW * 0.9));
      let scale = (0.62 + near * 0.38) * (1 + kick * 0.05);
      if (state === 'missed') {
        const fade = Math.min(1, (gone - late) / 0.6);
        alpha *= 1 - fade;
        scale *= 1 - fade * 0.5;
      }
      const size = laneW * 0.95 * scale;
      g.globalAlpha = Math.max(0, alpha);
      if (state === 'missed') {
        // a missed note goes grey and sinks away: no red, no cross
        const fade = Math.min(1, (gone - late) / 0.6);
        g.fillStyle = 'rgba(150, 150, 175, 0.75)';
        g.beginPath();
        g.arc(laneX[note.lane], y + fade * 40, size * 0.2, 0, Math.PI * 2);
        g.fill();
        continue;
      }
      const last = festival && finalNote(note);
      const sprite = gold || last ? goldGlow : glows[note.lane];
      if (last) {
        const x=laneX[note.lane];
        g.drawImage(goldGlow,x-size*.32,y-size*2,size*.64,size*2.15);
        for (let k=0;k<12;k++) {
          const u=(k/12+(reduced ? 0 : time*1.65))%1;
          const r=size*(.18-.11*u);
          g.drawImage(spark,x+Math.sin(k*13+u*5)*size*.21-r/2,y-u*size*1.8-r/2,r,r);
        }
      }
      // a comet's tail above the note, the way it came
      g.globalAlpha = Math.max(0, alpha) * 0.3;
      g.drawImage(sprite, laneX[note.lane] - size * 0.22, y - size * 1.05, size * 0.44, size * 1.1);
      g.globalAlpha = Math.max(0, alpha);
      g.drawImage(sprite, laneX[note.lane] - size / 2, y - size / 2, size, size);
      g.fillStyle = gold || last ? '#7a4e00' : cast[note.lane].dark;
      g.font = `900 ${Math.round(size * 0.24)}px Nunito, ui-rounded, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(gold ? '★' : '♪', laneX[note.lane], y + size * 0.01);
    }
    g.globalAlpha = 1;
  }

  function drawDinosaurs(g, time) {
    // after the end's count the buttons sink away below the screen, making room for "Spilum aftur" and "Annað lag"
    const sink = endPlan ? padSink(time - endAt, endPlan) * (h - hitY + dinoR * 1.4) : 0;
    if (sink >= h - hitY + dinoR * 1.4) return;
    g.save();
    g.translate(0, sink);
    for (let i = 0; i < lanes; i++) {
      // the next note coming down her lane: a ring closes on her button, touching it when it is time to tap
      let ahead = Infinity;
      for (let k = Math.max(0, judge.first ?? 0); k < notes.length; k++) {
        const note = notes[k];
        if (note.t - time > APPROACH) break;
        if (note.lane !== i || judge.state(k) !== 'waiting') continue;
        if (note.t - time > -0.15) { ahead = note.t - time; break; }
      }
      const x = laneX[i];
      const since = time - hops[i];
      const hop = since >= 0 && since < 0.32 ? Math.sin((since / 0.32) * Math.PI) : 0;
      // a dinosaur who is in the song dances on every beat; one who is out sits still, asleep
      const playing = conductor.isOpen(cast[i].role);
      const step = playing ? Math.max(0, 1 - beatNow.phase * 4) : 0;
      const y = festival ? hitY : hitY - hop * dinoR * 0.32 - step * dinoR * 0.07;
      const s = festival ? 1 : 1 + hop * 0.08 + step * 0.03;
      // squash under the finger, then a springy bounce back
      const pressed = time - flashes[i];
      const spring = !reduced && pressed >= 0 && pressed < 0.5 ? Math.exp(-pressed * 9) * Math.cos(pressed * 34) : 0;
      const sxScale = s * (1 + spring * 0.12), syScale = s * (1 - spring * 0.12);
      // a miss: she shakes her head, gently
      const missed = time - missAt[i];
      const turn = !reduced && missed >= 0 && missed < 0.6 ? Math.sin(missed * 30) * 0.1 * Math.exp(-missed * 6) : 0;
      if (ahead < APPROACH || tierNow >= 2) {
        const soon = Math.abs(ahead);
        const glow = Math.max(soon < 0.6 ? 1 - soon / 0.6 : 0, tierNow >= 2 ? 0.35 + 0.1 * tierNow : 0);
        g.globalAlpha = Math.min(1, glow);
        g.strokeStyle = tierNow >= 3 ? GOLD : '#fff6c8';
        g.lineWidth = 6 + glow * 6;
        g.shadowColor = tierNow >= 3 ? GOLD : cast[i].hue;
        g.shadowBlur = 24 * glow;
        g.beginPath();
        g.arc(x, hitY, dinoR + 8 + glow * 4, 0, Math.PI * 2);
        g.stroke();
        g.shadowBlur = 0;
        g.shadowColor = 'transparent';
        g.globalAlpha = 1;
      }
      if (ahead >= 0 && ahead < APPROACH) {
        const k = ahead / APPROACH;
        g.globalAlpha = (1 - k) * 0.85;
        g.strokeStyle = tierNow >= 3 ? '#ffe9a8' : '#ffffff';
        g.lineWidth = 3 + (1 - k) * 2;
        g.beginPath();
        g.arc(x, hitY, (dinoR + 8) * (1 + k * 0.9), 0, Math.PI * 2);
        g.stroke();
        g.globalAlpha = 1;
      }
      const { canvas: button, size } = buttons[i];
      g.save();
      g.translate(x + (reduced ? 0 : strayShake(time - strayAt[i]) * dinoR), y);
      if (turn) g.rotate(turn);
      g.drawImage(button, (-size * sxScale) / 2, (-size * syScale) / 2, size * sxScale, size * syScale);
      if (festival) {
        g.save();
        g.scale(sxScale,syScale);
        festival.portrait(g, cast[i], i, playing, since, dinoR);
        g.restore();
      }
      // a hit: the button flashes white for a moment
      const lit = time - hitAt[i];
      if (lit >= 0 && lit < 0.14) {
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = (1 - lit / 0.14) * (festival ? .28 : .55);
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.ellipse(0, 0, dinoR * sxScale, dinoR * syScale, 0, 0, Math.PI * 2);
        g.fill();
        g.globalCompositeOperation = 'source-over';
      }
      // her part has dropped out of the song: her button dims until a note of hers is hit again
      if (!playing) {
        g.globalAlpha = 0.42;
        g.fillStyle = '#1b1840';
        g.beginPath();
        g.ellipse(0, 0, dinoR * sxScale, dinoR * syScale, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
      g.globalAlpha = 1;
      if (festival && grades[i]) festival.contact(g, { x,y,r:dinoR,entry:grades[i],friend:cast[i] });
      if (!playing) {
        // z z z rising from her, slowly
        for (let z = 0; z < 3; z++) {
          const k = ((time * 0.45 + z / 3) % 1);
          g.globalAlpha = Math.sin(k * Math.PI) * 0.9;
          outlined(g, 'z', x + dinoR * (0.45 + k * 0.4), y - dinoR * (0.5 + k * 0.9), Math.round(dinoR * (0.22 + k * 0.18)), '#e7e0ff');
        }
        g.globalAlpha = 1;
      }
      drawTag(g, i, x, time);
    }
    g.restore();
  }

  // A band's name tag on the foot of each button: who plays the lane, cream on dark glass, at most 0.6 of the lane's width (the
  // letters shrink, then end in "…"); gold for two blinks when the lane changed hands
  function drawTag(g, i, x, time) {
    const name = laneRule[i].name;
    if (!name) return;
    let cached = tagCache[i];
    if (!cached || cached.name !== name) {
      const most = laneW * 0.6;
      let size = Math.max(12, Math.round(dinoR * 0.27));
      let fontStr = `800 ${size}px Nunito, ui-rounded, sans-serif`;
      g.font = fontStr;
      let text = name;
      while (g.measureText(text).width > most - size * 0.8 && size > 12) {
        size--;
        fontStr = `800 ${size}px Nunito, ui-rounded, sans-serif`;
        g.font = fontStr;
      }
      if (g.measureText(text).width > most - size * 0.8) {
        while (text.length > 1 && g.measureText(`${text}…`).width > most - size * 0.8) text = text.slice(0, -1);
        text += '…';
      }
      cached = { name, text, size, fontStr, tagW: Math.min(most, g.measureText(text).width + size * 0.9), tagH: size * 1.45 };
      tagCache[i] = cached;
    }
    const { text, size, fontStr, tagW, tagH } = cached;
    g.font = fontStr;
    const y = hitY + dinoR * 0.86;
    const since = time - tagBlinkAt[i];
    const lit = since >= 0 && since < 0.8 && Math.floor(since / 0.2) % 2 === 0;
    g.fillStyle = lit ? GOLD : 'rgba(20, 16, 48, 0.8)';
    roundRect(g, x - tagW / 2, y - tagH / 2, tagW, tagH, tagH / 2);
    g.fill();
    g.lineWidth = 1.5;
    g.strokeStyle = 'rgba(255, 246, 224, 0.4)';
    g.stroke();
    g.fillStyle = lit ? '#3b2400' : '#fff6e0';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, x, y + size * 0.04);
  }

  function drawEffects(g, time) {
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      const k = (time - p.at) / 0.6;
      if (k > 1 || k < 0) { if (k > 1) puffs.splice(i, 1); continue; }
      g.globalAlpha = (1 - k) * (p.alpha ?? 0.35);
      g.fillStyle = '#9b98b8';
      g.beginPath();
      g.arc(p.x + p.vx * k, p.y + p.vy * k, p.r * (1 + k), 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const s of sparks) {
      const k = s.life / s.max;
      g.globalAlpha = 1 - k * k;
      if (s.hue) {
        // a firework's spark: a coloured dot with a short tail behind it
        g.strokeStyle = s.hue;
        g.lineWidth = 3.2 * (1 - k * 0.5);
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(s.x - s.vx * 0.06, s.y - s.vy * 0.06);
        g.lineTo(s.x, s.y);
        g.stroke();
      } else {
        const size = s.size * (1 - k * 0.4);
        g.drawImage(spark, s.x - size / 2, s.y - size / 2, size, size);
      }
    }
    for (const r of rockets) {
      g.globalAlpha = 1;
      g.fillStyle = r.hue;
      g.beginPath();
      g.arc(r.x, r.y, 3, 0, Math.PI * 2);
      g.fill();
    }
    // stars won, flying up into the bar on a curve (drawStars draws them): glitter behind them
    for (const f of flyers) {
      const k = Math.min(1, Math.max(0, (time - f.at) / FLY));
      const { x, y } = flyer({ k, from: f, to: barStar(f.index), width: w });
      if (random() < 0.7) sparks.push({ x, y, vx: (random() - 0.5) * 40, vy: (random() - 0.5) * 40, life: 0, max: 0.4, size: 10, gravity: 60 });
    }
    g.restore();
    g.globalAlpha = 1;
    for (let i = rings.length - 1; i >= 0; i--) {
      const ring = rings[i];
      const k = (time - ring.at) / 0.45;
      if (k > 1 || k < 0) { if (k > 1) rings.splice(i, 1); continue; }
      g.globalAlpha = 1 - k;
      g.strokeStyle = ring.great ? '#fff6c8' : ring.hue;
      g.lineWidth = 8 * (1 - k) + 2;
      g.beginPath();
      g.arc(laneX[ring.lane], hitY, dinoR * (1 + k * (ring.great ? 0.75 : 0.5)), 0, Math.PI * 2);
      g.stroke();
    }
    // Slóeðla's sound going up out of her crest in arcs; Þórseðla's thump rolling out along the ground
    for (let i = waves.length - 1; i >= 0; i--) {
      const wave = waves[i];
      const k = (time - wave.at) / 0.7;
      if (k > 1 || k < 0) { if (k > 1) waves.splice(i, 1); continue; }
      const x = laneX[wave.lane];
      g.globalAlpha = (1 - k) * 0.8;
      g.strokeStyle = '#e6f0ff';
      g.lineWidth = 4 * (1 - k) + 1;
      if (wave.kind === 'horn') {
        for (let j = 0; j < 3; j++) {
          const r = dinoR * (0.6 + k * 1.6 + j * 0.3);
          g.beginPath();
          g.arc(x, hitY - dinoR * 0.4, r, Math.PI * 1.2, Math.PI * 1.8);
          g.stroke();
        }
      } else {
        g.strokeStyle = '#ffe2a8';
        g.beginPath();
        g.ellipse(x, hitY + dinoR * 0.85, dinoR * (0.8 + k * 2.2), dinoR * (0.12 + k * 0.25), 0, 0, Math.PI * 2);
        g.stroke();
      }
    }
    g.globalAlpha = 1;
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i];
      const k = (time - f.at) / 0.9;
      if (k > 1 || k < 0) { if (k > 1) floaters.splice(i, 1); continue; }
      g.globalAlpha = 1 - k;
      g.fillStyle = '#fff6c8';
      g.font = `900 ${Math.round(dinoR * 0.5)}px Nunito, ui-rounded, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('♪', laneX[f.lane] + f.wobble * dinoR * 0.5 + Math.sin(k * 6) * 8, hitY - dinoR - k * dinoR * 1.6);
    }
    g.globalAlpha = 1;
    for (let i = words.length - 1; i >= 0; i--) {
      const word = words[i];
      const age = time - word.at;
      const k = age / SAY_LIFE;
      if (k > 1 || k < 0) { if (k > 1) words.splice(i, 1); continue; }
      // the next word has come: this one goes quickly
      const next = words[i + 1];
      const giving = next && time >= next.at ? Math.max(0, 1 - (time - next.at) / 0.2) : 1;
      if (giving <= 0) { words.splice(i, 1); continue; }
      const side = laneX[0] - laneW / 2;
      if (festival && (side < 120 || phase !== 'play' || rises.some(r => time-r.at < RISE_LIFE-.4))) continue;
      const x = festival ? w - side / 2 : word.x;
      const y = festival ? h * (.64 - .06*k) : word.y - k * 30;
      drawWord(g, word.text, x, y, Math.round(word.size * (1 + 0.08 * Math.sin(age * 9) * Math.exp(-age * 3))), {
        style: word.style, time, age, wave: 0.05, alpha: (k > 0.8 ? (1 - k) / 0.2 : 1) * giving, fit: (festival ? side : w) * 0.92,
      });
    }
    drawGrades(g, time);
    drawRises(g, time);
    if (guest) return; // the run's count and the points are the band's, on the big screen
    drawCounter(g, time);
    drawPoints(g, time);
  }

  // The points so far, gold by the bar: right of it when there is room, else under it at the screen's right edge (clear of the
  // run's count, which grows on every tenth). It
  // rolls up to each new number and pops a little on a hit; in the rainbow while Stjörnukraftur burns (every note counts twice).
  function drawPoints(g, time) {
    if (phase !== 'play') return;
    const text = pointsText(pointsShown);
    const hit = time - comboAt;
    const baseSize = portrait ? 22 : 30;
    const size = Math.round(baseSize * (1 + (hit >= 0 ? 0.18 * Math.exp(-hit * 12) : 0)));
    if (!pointsWidest || text !== lastPointsText) {
      g.font = `900 ${baseSize}px Nunito, ui-rounded, sans-serif`;
      if (!pointsWidest) pointsWidest = g.measureText('88.888').width;
      if (text !== lastPointsText) {
        lastPointsText = text;
        lastPointsWide = g.measureText(text).width;
      }
    }
    const right = bar.x + bar.w;
    const room = w - closeSpace - right - 24;
    const beside = room >= (festival ? Math.min(72,pointsWidest+12) : pointsWidest+12);
    const fit = !festival ? Infinity : beside ? room : w * .215;
    const half = Math.min(fit,lastPointsWide) / 2;
    const x = beside ? right + 22 + half : w - 12 - half;
    const y = beside ? bar.y + bar.h / 2 + 1 : Math.max(counterY, closeSpace + baseSize * .7 + 4);
    drawWord(g, text, x, y, size, { style: starMode ? 'rainbow' : 'gold', time, pop: 0, glow: starMode, fit });
  }

  // The word over each dinosaur for her last tapped note: it pops up over the button, drifts up a little and fades
  function drawGrades(g, time) {
    grades.forEach((entry, lane) => {
      if (!entry) return;
      const age = time - entry.at;
      if (age < 0 || age > GRADE_LIFE) { if (age > GRADE_LIFE) grades[lane] = null; return; }
      const look = GRADES[entry.grade];
      const size = Math.round(Math.min(dinoR * 0.62, portrait ? 30 : 40) * look.size);
      const y = hitY - dinoR * 1.42 - Math.min(1, age / GRADE_LIFE) * dinoR * 0.45;
      drawWord(g, look.text, laneX[lane], y, size, {
        style: look.style, time, age, stagger: 0.025, pop: 0.16, wave: entry.grade === 'perfect' ? 0.06 : 0,
        // it leaves in its last 0.18 s by flattening out wide as it fades (the arcade dance games' exit)
        alpha: age > GRADE_LIFE - 0.18 ? (GRADE_LIFE - age) / 0.18 : 1, fit: laneW * 0.98, glow: entry.grade !== 'ok',
        squash: age > GRADE_LIFE - 0.18 ? [1 + 0.25 * (1 - (GRADE_LIFE - age) / 0.18), 1 - 0.45 * (1 - (GRADE_LIFE - age) / 0.18)] : null,
      });
      // what it gave, under the word in its colours: "+100", "+200" in Stjörnukraftur
      if (entry.points) {
        drawWord(g, `+${entry.points}`, laneX[lane], y + size * 0.85, Math.round(size * 0.55), {
          style: look.style, time, age: age - 0.06, stagger: 0.025, pop: 0.16, glow: false, fit: laneW * 0.6,
          alpha: age > GRADE_LIFE - 0.18 ? (GRADE_LIFE - age) / 0.18 : 1,
        });
      }
    });
  }

  // A run's milestones rise in the wings. On a narrow screen the live counter does this job.
  function drawRises(g, time) {
    for (let i = rises.length - 1; i >= 0; i--) {
      const r = rises[i];
      const age = time - r.at;
      if (age < 0 || age > RISE_LIFE) { if (age > RISE_LIFE) rises.splice(i, 1); continue; }
      const k = Math.min(1, age / 1.3);
      const eased = 1 - (1 - k) ** 3;
      const side = laneX[0] - laneW / 2;
      if (festival && (side < 120 || phase !== 'play')) continue;
      const from = festival ? h * .74 : hitY - dinoR * 0.3, to = festival ? h * .57 : h * .5;
      const size = Math.round((portrait ? 44 : 60) * (1 + 0.12 * Math.sin(age * 6) * Math.exp(-age * 2)));
      drawWord(g, [[String(r.count), 1.4], [' í röð!', 0.85]], festival ? w - side / 2 : w / 2, from + (to - from) * eased, size, {
        style: r.style, time, age, stagger: 0.05, pop: 0.28, wave: 0.07,
        alpha: age > RISE_LIFE - 0.5 ? (RISE_LIFE - age) / 0.5 : 1, fit: (festival ? side : w) * 0.9,
      });
    }
  }

  // The run's count under the bar: it pops on every hit and more on every tenth; a broken run's count tumbles away, grey
  function drawCounter(g, time) {
    const size = portrait ? 26 : 28;
    if (broken) {
      const k = (time - broken.at) / 0.9;
      if (k > 1 || k < 0) broken = null;
      else {
        g.save();
        g.translate(w / 2 + k * 30, counterY + k * k * 120);
        g.rotate(k * 0.6);
        g.globalAlpha = 1 - k;
        outlined(g, `${broken.value} í röð`, 0, 0, size, '#b9b4d6');
        g.restore();
        g.globalAlpha = 1;
      }
    }
    if (score.streak < 3 || phase !== 'play') return;
    const hit = time - comboAt, round = time - comboBigAt;
    const pop = (hit >= 0 ? 0.3 * Math.exp(-hit * 12) : 0) + (round >= 0 && round < 0.6 ? 0.6 * Math.exp(-round * 7) : 0);
    if (round >= 0 && round < 0.5) {
      g.globalAlpha = 1 - round / 0.5;
      g.strokeStyle = tierNow >= 3 ? GOLD : '#fff6c8';
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(w / 2, counterY, size * (2.6 + round * 4), size * (0.9 + round * 1.6), 0, 0, Math.PI * 2);
      g.stroke();
      g.globalAlpha = 1;
    }
    drawWord(g, `${score.streak} í röð`, w / 2, counterY, Math.round(size * (1 + pop)), { style: score.streak >= 20 ? 'rainbow' : score.streak >= 10 ? 'gold' : 'cream', time, pop: 0, glow: score.streak >= 10, fit: festival ? w * .43 : Infinity });
  }

  function drawBar(g, time) {
    const { y, w: bw, h: bh } = bar;
    const x = bar.x + barShake();
    const share = barPlace(shareNow()); // how far along the bar the gold reaches (its stars stand evenly)
    // a darker rim, then the groove
    g.fillStyle = 'rgba(12, 10, 36, 0.8)';
    roundRect(g, x - 6, y - 6, bw + 12, bh + 12, (bh + 12) / 2);
    g.fill();
    g.fillStyle = 'rgba(20, 18, 50, 0.55)';
    roundRect(g, x - 4, y - 4, bw + 8, bh + 8, (bh + 8) / 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.12)';
    roundRect(g, x, y, bw, bh, bh / 2);
    g.fill();
    if (share > 0) {
      const fill = g.createLinearGradient(x, 0, x + bw, 0);
      fill.addColorStop(0, GOLD);
      fill.addColorStop(1, '#ffe27a');
      g.fillStyle = fill;
      roundRect(g, x, y, Math.max(bh, bw * share), bh, bh / 2);
      g.fill();
      // a shine running along the gold
      const shineX = x + ((time * 0.35) % 1) * bw * share;
      const shine = g.createLinearGradient(shineX - bh * 2, 0, shineX + bh * 2, 0);
      shine.addColorStop(0, 'rgba(255,255,255,0)');
      shine.addColorStop(0.5, 'rgba(255,255,255,0.45)');
      shine.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = shine;
      roundRect(g, x, y, Math.max(bh, bw * share), bh, bh / 2);
      g.fill();
    }
    // a gloss over the upper half, as on a sweet (the stars on it are drawStars')
    const gloss = g.createLinearGradient(0, y, 0, y + bh * 0.55);
    gloss.addColorStop(0, 'rgba(255, 255, 255, 0.38)');
    gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
    g.fillStyle = gloss;
    roundRect(g, x + bh * 0.2, y + 2, bw - bh * 0.4, bh * 0.5, bh * 0.25);
    g.fill();
  }

  // The star meter: a star that fills like a glass of gold, its top a little wave; glints fly into it from the dinosaurs. Nearly
  // full, it glows on the beat; full (Stjörnukraftur), it turns to the rainbow, sways, and rays turn behind it.
  function drawMeter(g, time) {
    const { x, y, r } = meterAt;
    if (!(r > 0)) return;
    for (let i = feeds.length - 1; i >= 0; i--) {
      const f = feeds[i];
      const k = (time - f.at) / 0.42;
      if (k < 0) continue;
      if (k >= 1) { feeds.splice(i, 1); meterPop = time; continue; }
      const e = k * k;
      const fx = f.x + (x - f.x) * e, fy = f.y + (y - f.y) * e - Math.sin(k * Math.PI) * h * 0.08;
      g.globalAlpha = 0.9;
      g.fillStyle = '#fff3b0';
      g.shadowColor = GOLD;
      g.shadowBlur = 12;
      g.beginPath();
      g.arc(fx, fy, Math.max(3, r * 0.12) * (1 - k * 0.4), 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 0;
      g.globalAlpha = 1;
    }
    const kick = Math.max(0, 1 - beatNow.phase * 4);
    const since = time - meterPop;
    const pop = 1 + (since >= 0 ? 0.14 * Math.exp(-since * 9) : 0) + (starMode ? kick * 0.06 : meterShown>.75 && !reduced ? kick*.12 : 0);
    const ready = !starMode && meterShown > 0.75;
    g.save();
    g.translate(x, y);
    g.scale(pop, pop);
    if (starMode) {
      g.rotate(Math.sin(time * 2.2) * 0.1);
      // rays turning behind it
      g.save();
      g.rotate(time * 0.6);
      for (let i = 0; i < 12; i++) {
        g.rotate(Math.PI / 6);
        g.fillStyle = `hsla(${(time * 120 + i * 30) % 360}, 100%, 70%, 0.28)`;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(-r * 0.16, -r * 2.1);
        g.lineTo(r * 0.16, -r * 2.1);
        g.closePath();
        g.fill();
      }
      g.restore();
    }
    starPath(g, r);
    g.fillStyle = 'rgba(18, 14, 48, 0.72)';
    g.fill();
    // the gold (or the rainbow) inside, up to the meter's level, its top a little wave
    g.save();
    starPath(g, r * 0.9);
    g.clip();
    const top = -r * 0.9, foot = r * 0.75;
    const level = foot - (foot - top) * Math.min(1, meterShown);
    const wavy = meterShown > 0.02 && meterShown < 0.98 ? r * 0.05 : 0;
    g.beginPath();
    g.moveTo(-r, r);
    for (let i = 0; i <= 24; i++) g.lineTo(-r + (2 * r * i) / 24, level + Math.sin(i * 0.8 + time * 5) * wavy);
    g.lineTo(r, r);
    g.closePath();
    if (starMode) {
      const rainbow = g.createLinearGradient(-r, 0, r, 0);
      for (let k = 0; k <= 6; k++) rainbow.addColorStop(k / 6, `hsl(${(time * 160 + k * 60) % 360}, 100%, 66%)`);
      g.fillStyle = rainbow;
    } else {
      const goldFill = g.createLinearGradient(0, top, 0, foot);
      goldFill.addColorStop(0, '#fff3b0');
      goldFill.addColorStop(0.5, GOLD);
      goldFill.addColorStop(1, '#d9820f');
      g.fillStyle = goldFill;
    }
    g.fill();
    // a shine across the gold
    g.fillStyle = 'rgba(255, 255, 255, 0.18)';
    g.fillRect(-r, level, r * 0.5, foot - level);
    g.restore();
    starPath(g, r);
    g.lineJoin = 'round';
    g.lineWidth = Math.max(3, r * 0.1);
    if (starMode || ready) {
      g.shadowColor = starMode ? `hsl(${(time * 200) % 360}, 100%, 65%)` : GOLD;
      g.shadowBlur = r * (starMode ? 0.5 : 0.25 + kick * 0.3);
    }
    g.strokeStyle = starMode ? `hsl(${(time * 200) % 360}, 100%, 80%)` : ready ? '#ffe9a8' : 'rgba(255, 255, 255, 0.8)';
    g.stroke();
    g.shadowBlur = 0;
    g.restore();
  }

  /** Where end star `i` lands, and how big it is: five in an arc, the middle one higher and bigger (star-motion.js endSpots). */
  function endSpot(i) {
    return (cachedEndSpots ?? (cachedEndSpots = endSpots({ w, h, portrait })))[i];
  }

  /** The end's veil: the round goes dark behind the stars (drawn under the sparks and fireworks, so they shine on it). */
  function drawEndVeil(g, time) {
    g.globalAlpha = Math.min(1, (time - endAt) / 0.5) * 0.55;
    g.fillStyle = '#120f2e';
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 1;
  }

  /** The end's words: the shock waves where stars land, the DJ's word, the points counting up, the notes, the longest run, a new best. */
  function drawEnd(g, time) {
    for (let i = shocks.length - 1; i >= 0; i--) {
      const s = shocks[i];
      const k = (time - s.at) / 0.55;
      if (k > 1 || k < 0) { if (k > 1) shocks.splice(i, 1); continue; }
      g.globalAlpha = 1 - k;
      g.strokeStyle = k < 0.3 ? '#fff6c8' : GOLD;
      g.lineWidth = 10 * (1 - k) + 2;
      g.beginPath();
      g.arc(s.x, s.y, s.r * (0.9 + k * 1.4), 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
    const t = time - endAt;
    const spots = cachedEndSpots ?? (cachedEndSpots = endSpots({ w, h, portrait }));
    // under the arc: the word, the points large and gold, then the notes, the longest run and a new best smaller
    const below = festival ? h*(portrait ? .39 : .367) : spots[0].y + spots[0].size + spots[2].size * .75;
    const line = festival ? [0,.084,.151,.202,.26].map(p=>p*h) : portrait ? [0, 52, 98, 128, 168] : [0, 66, 120, 156, 202];
    const font = (size, fraction) => Math.round(festival ? Math.min(size, h*fraction) : size);
    if (t >= endPlan.countFrom - 0.2) {
      const style = endLine === 'fullkominn' || endStars === 5 ? 'rainbow' : endLine === 'fullthus' || endStars === 4 ? 'gold' : 'lilac';
      drawWord(g, DJ_LINES[endLine][0], w / 2, below, font(portrait ? 40 : 52,.075), { style, time, age: t - endPlan.countFrom + 0.2, wave: 0.05, fit: w * 0.92 });
      const shown = countUp(t, endPlan.countFrom, endPlan.countTo, pointsOf(score));
      const pop = t < endPlan.countTo ? 1 + 0.08 * Math.max(0, 1 - ((time - lastTick) / 0.08)) : 1;
      drawWord(g, `${pointsText(shown)} stig`, w / 2, below + line[1], font((portrait ? 36 : 46)*pop, .062*pop), { style: 'gold', time, pop: 0, fit: w * 0.9 });
    }
    if (t >= endPlan.countTo) {
      const k = Math.min(1, (t - endPlan.countTo) / 0.3);
      const total = score.total;
      g.globalAlpha = k;
      const noteLine = `Þú spilaðir ${score.hits} af ${total} ${total % 10 === 1 && total % 100 !== 11 ? 'tóni' : 'tónum'}`;
      outlined(g, noteLine, w / 2, below + line[2], font(Math.min(w*.058,portrait ? 21 : 26),.041), '#e7e0ff');
      outlined(g, `Lengsta röð: ${score.best}`, w / 2, below + line[3], font(portrait ? 19 : 23,.036), '#fff6c8');
      g.globalAlpha = 1;
      // (a round the stray taps took every star from is no record: chart.js mashed)
      if (!festival?.show.preview && !mashed(score) && isNewBest({ stars: endStars, points: pointsOf(score) }, bestBefore) && t >= endPlan.countTo + 0.3) {
        const ny = below + line[4];
        drawWord(g, 'Nýtt met!', w / 2, ny, font(portrait ? 30 : 38,.05), { style: 'rainbow', time, age: t - endPlan.countTo - 0.3, wave: 0.08, fit: w * 0.8 });
        if (random() < 0.3) sparks.push({ x: w / 2 + (random() - 0.5) * 90, y: ny + (random() - 0.5) * 30, vx: 0, vy: -30, life: 0, max: 0.5, size: 9, gravity: 0 });
      }
    }
  }

  /**
   * Every star to show this frame, as star-motion.js states with ids: the bar's three, the ones flying up into it, and the end's
   * (each won one leaves the bar when it flies). Drawn in 3D (stars3d) or flat.
   */
  function starStates(time) {
    const list = [];
    const t = endPlan ? time - endAt : -Infinity;
    STAR_SHARES.forEach((least, index) => {
      if (festival && endPlan && index >= endStars) return;
      if (endPlan && index < endStars && t >= endPlan.launches[index]) return; // it has flown to the end's row
      const lit = shareNow() >= least && !flyers.some(f => f.index === index);
      const at = barStar(index);
      list.push({ id: `bar-${index}`, ...barStarAt({ t: time, x: at.x, y: at.y, size: barStarSize(), litAt: lit ? Math.min(barLitAt[index], time) : Infinity }) });
    });
    for (const f of flyers) {
      const k = Math.min(1, Math.max(0, (time - f.at) / FLY));
      const at = flyer({ k, from: f, to: barStar(f.index), width: w });
      list.push({ id: `fly-${f.index}`, x: at.x, y: at.y, size: barStarSize() * at.scale, spin: k * 4 * Math.PI, tilt: 0, gold: 1, flash: 0, shine: 0, glass: false });
    }
    if (festival && starMode && !reduced && time>=starAt && time-starAt<1.38) {
      const k = Math.min(1,Math.max(0,(time-starAt)/1.38));
      const {x,y,r} = meterAt;
      list.push({ id:'power', x,y, size:r*(.88+.48*Math.sin(Math.PI*k))*Math.min(1,(1-k)*7),
        spin:Math.PI*2*(1-(1-k)**3), tilt:Math.sin(k*Math.PI*2)*.22, gold:1, flash:(1-k)**4, shine:1-k, glass:false });
    }
    if (endPlan) {
      for (let i = 0; i < STAR_SHARES.length; i++) {
        const spot = endSpot(i);
        const state = endStar({ t, i, earned: i < endStars, from: barStar(i), to: spot, size: spot.size, times: endPlan });
        if (state.shown) list.push({ id: `end-${i}`, ...state });
      }
    }
    return list;
  }

  /** The stars: in 3D when there is a view, else flat (a turn squeezes the star sideways, as a coin turning). */
  function drawStars(g, time) {
    const list = frameStars ?? starStates(time);
    if (stars3d) {
      // while the round plays only the bar's slow stars are there: every other frame is enough (a tablet's frame rate), but
      // never while one flies up or has just been reached; the end draws every frame
      starFrame++;
      const busy = phase !== 'play' || flyers.length || time-starAt<1.45 || barLitAt.some(at => time - at < 0.6);
      if (busy || starFrame % 2 === 0) stars3d.draw(list);
      return;
    }
    for (const s of list) {
      const turn = Math.max(0.15, Math.abs(Math.cos(s.spin)));
      g.save();
      g.translate(s.x, s.y);
      g.rotate(s.tilt);
      g.scale(turn, 1);
      if (s.flash > 0 || s.shine > 0) {
        g.shadowColor = '#fff6c8';
        g.shadowBlur = 30 * Math.max(s.flash, s.shine);
      }
      if (s.glass) star(g, 0, 0, s.size, 'rgba(255,255,255,0.12)', 'rgba(255,255,255,0.4)', 3);
      else star(g, 0, 0, s.size, GOLD, '#fff6c8', Math.max(2, s.size * 0.06));
      g.restore();
    }
  }

  function drawDebug(g, time, section) {
    const offsets = score.offsets;
    const mean = offsets.length ? (offsets.reduce((a, b) => a + b, 0) / offsets.length) * 1000 : 0;
    const gates = cast.map(c => `${c.name[0]}${conductor.isOpen(c.role) ? '+' : '-'}`).join(' ');
    const lines = [
      `tími ${time.toFixed(2)} s · ${fps.value} fps · ${section ? `${section.name} (${section.variant})` : ''}`,
      `seinkun hljóðs ${(clock.latency() * 1000).toFixed(0)} ms · rásir ${gates} · stig ${tierNow}`,
      `hitt ${score.hits}/${notes.length} · mis ${score.misses} · auka ${score.strays} · best ${score.best}`,
      `meðalskekkja ${mean >= 0 ? '+' : ''}${mean.toFixed(0)} ms (${offsets.length}) · neistar ${sparks.length}${heard.length ? ` · áhorfendur ${heard.at(-1)[1]} ${heard.at(-1)[0]} s` : ''}`,
    ];
    g.font = '600 14px ui-monospace, monospace';
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(8, h - 14 - lines.length * 18, 440, lines.length * 18 + 8);
    g.fillStyle = '#fff';
    lines.forEach((line, i) => g.fillText(line, 14, h - 10 - (lines.length - i) * 18));
  }

  // -------------------------------------------------------------------------------------------------------------------------

  function result() {
    // once the end has come its own count (a look's too); before it, the notes so far
    const final = { ...score, total: endAt !== null ? score.total : playableCount() };
    return {
      stars: starsFor(final), share: shareOf(final), hits: final.hits, total: final.total, misses: final.misses, strays: final.strays, best: final.best, great: final.great,
      points: pointsOf(final), base: final.points, perfect: perfectGame(final), full: fullHouse(final), mashed: mashed(final),
      players: current ? linesOf(lineup, laneScores) : [],
    };
  }

  /** A phone can leave and return. Its level, notes, points and place in the results stay its own. */
  function setLineup(next) {
    if (!current || !Array.isArray(next)) return;
    tagCache.length = 0;
    next.forEach((lane, i) => {
      if (i >= lanes || !lane) return;
      const rule = ruleOf(lane);
      if (lane.judged === 'dj') hasCover = true;
      if (rule.name !== laneRule[i].name) tagBlinkAt[i] = lastTime;
      laneRule[i] = { ...rule, fall: laneFall[i] };
      current[i] = { ...lane };
    });
  }

  /**
   * The big screen's word on note `index` (a guest's page, from remote-round.js's `played`): the note takes that state. On a lane
   * judged elsewhere ('outside') a hit bursts, dimly, and a miss goes as a grey puff; on her own lane the word she saw stands.
   */
  function verdict(index, { kind, grade = null } = {}) {
    giveLanes();
    const note = notes[index];
    if (!note) return;
    const had = judge.settle(index, kind === 'hit' ? 'hit' : 'missed');
    if (had !== 'waiting' || !outside(note.lane)) return;
    if (kind === 'hit') {
      hops[note.lane] = lastTime;
      burst(note.lane, grade === 'perfect' || grade === 'great', false, true);
    } else {
      missPuff(note.lane, lastTime);
    }
  }

  let lastPerf = null;
  resize();
  return {
    tap,
    resize,
    redraw: () => draw(lastTime), // rotation while the audio clock is suspended
    setLineup,
    verdict,
    frame(perf = performance.now()) {
      const time = clock.time();
      const dt = lastPerf === null ? 0 : Math.min(0.1, Math.max(0, (perf - lastPerf) / 1000));
      lastPerf = perf;
      fps.frames++;
      if (perf - fps.since > 1000) { fps.value = Math.round((fps.frames * 1000) / (perf - fps.since)); fps.frames = 0; fps.since = perf; }
      lastTime = Number.isFinite(time) ? time : 0;
      update(lastTime, dt);
      draw(lastTime);
    },
    /** Where lane `lane`'s button is on the canvas (CSS px): its middle and radius (a walk taps there). */
    spot: lane => ({ x: laneX[lane], y: hitY, r: dinoR }),
    laneAt(x) {
      let best = -1, gap = Infinity;
      laneX.forEach((lx, i) => { const d = Math.abs(x - lx); if (d < gap) { gap = d; best = i; } });
      return gap <= laneW * 0.9 ? best : -1;
    },
    state: () => ({ phase, time: lastTime, section: conductor.sectionAt(lastTime)?.name ?? null, variant: conductor.sectionAt(lastTime)?.variant ?? null, score: { ...score, offsets: undefined, total: endAt !== null ? score.total : playableCount() }, stars: starsFor({ ...score, total: endAt !== null ? score.total : Math.max(1, playableCount()) }), share: shareNow(), tier: tierNow, meter: Number(meter.toFixed(2)), star: starMode, crowd: heard.slice(), dj: spoken.slice() }),
    result,
  };
}

// -----------------------------------------------------------------------------------------------------------------------------
// Little drawing helpers

function roundRect(g, x, y, width, height, r) {
  const radius = Math.max(0, Math.min(r, width / 2, height / 2));
  g.beginPath();
  g.moveTo(x + radius, y);
  g.arcTo(x + width, y, x + width, y + height, radius);
  g.arcTo(x + width, y + height, x, y + height, radius);
  g.arcTo(x, y + height, x, y, radius);
  g.arcTo(x, y, x + width, y, radius);
  g.closePath();
}

/** A five-pointed star's path round (0, 0), point up, `r` to its points. */
function starPath(g, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.5 : r;
    g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
}

function star(g, x, y, r, fill, line, width = 2) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.46 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  g.lineJoin = 'round';
  g.lineWidth = width;
  g.strokeStyle = line;
  g.stroke();
}

function outlined(g, text, x, y, size, fill) {
  g.font = `900 ${size}px Nunito, ui-rounded, "Arial Rounded MT Bold", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = Math.max(4, size * 0.16);
  g.strokeStyle = 'rgba(30, 20, 60, 0.85)';
  g.strokeText(text, x, y);
  g.fillStyle = fill;
  g.fillText(text, x, y);
}

function hexAlpha(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

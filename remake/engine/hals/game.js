import * as THREE from 'three';
import { pickQuality } from '../quality.js';
import { storyComplete } from '../book/map-chapters.js';
import { createClock } from '../clock.js';
import { createRenderer } from '../renderer.js';
import { pickLook } from '../looks.js';
import { createLighting } from '../lighting.js';
import { installDepthShadows } from '../shadows.js';
import { installFog } from '../fog.js';
import { createSky } from '../sky.js';
import { createSunFace } from '../sun-face.js';
import { createEffects } from '../effects.js';
import { createPointResolver } from '../points.js';
import { createSparks } from './sparks.js';
import { FOSSIL_ART, FOSSIL_HUES } from './fossil-art.js';
import { sparkleBurst } from '../../world/props/sparkles.js';
import { pollenBurst } from '../../world/props/pollen.js';
import { pressable, sparkle, reducedMotion } from '../book/fx.js';
import { AVATARS, HOST_AVATAR } from '../fjolspil/seats.js';
import {
  GOAL, FOSSIL_KINDS, DEFAULT_LAYOUT,
  tileCoords, createGame, applyTurn, validateGame, rosterOf, computersOf, isRemoteSeat,
} from './rules.js';
import { createDalurValley, stonePosition } from './valley.js';
import { createDalurAudio } from './audio.js';
import { createDalurVoices } from './voices.js';
import { trackFinds, offerFor, askForImprint } from './imprint.js';

// "Háls og hali — Fjalladalurinn" (100-Square 10-Tier + Per-Game RNG Edition):
// Complete book-styled UI/UX, big 3D tumbling die, kid-friendly serialized speech pacing,
// 90 pronunciation-verified ElevenLabs v4 Icelandic lines, height-aware C-major music & foley,
// procedural per-game RNG (7 Þórseðlur necks/tails, 10 special tiles, 3 Star Shards, 5 3D Fossils),
// drifting alpine clouds & golden summit sunbeam at Square 100, and responsive desktop/mobile framing.

const REMAKE = new URL('../../', import.meta.url);
const asset = p => new URL(p, REMAKE).href;
const MUSIC_DEFAULT = asset('assets/audio/hals/music.mp3');

const FRIENDS = [HOST_AVATAR, ...AVATARS];
const PICTURES = Object.fromEntries(FRIENDS.map(f => [f.id, asset(f.picture)]));
const MOSI_PIC = asset('assets/book/images/mosi-render.webp');
const NAMES = Object.fromEntries(FRIENDS.map(f => [f.id, f.name]));
const COLOURS = Object.fromEntries(FRIENDS.map(f => [f.id, f.colour]));
const FOSSIL_BY_ID = Object.fromEntries(FOSSIL_KINDS.map(k => [k.id, k]));

const ROSTER_CHOICES = {
  1: ['egill', 'kambedla'],
  2: ['egill', 'kambedla'],
  3: ['egill', 'kambedla', 'sloedla'],
  4: ['egill', 'kambedla', 'sloedla', 'gramedla'],
};

const INTRO_LINES = [
  'halsd_mosi_valley_intro',
  'hals_mosi_intro_neck',
  'hals_mosi_intro_tail',
];

const FACES = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, -180] };
const TILT = 'rotateX(-20deg) rotateY(-26deg)';
const PIPS = { 1: ['c'], 2: ['tl', 'br'], 3: ['tl', 'c', 'br'], 4: ['tl', 'tr', 'bl', 'br'], 5: ['tl', 'tr', 'c', 'bl', 'br'], 6: ['tl', 'tr', 'ml', 'mr', 'bl', 'br'] };

// Unhurried, cozy storybook pacing (ms) — every voice line finishes completely before the next action!
const ROLL_MS = 1050;
const HITSTOP_MS = 75;
const POST_ROLL_BEAT_MS = 520;
const PREVIEW_STEP_MS = 220;
const PREVIEW_HOLD_MS = 450;
const STEP_HOP_MS = 640;
const STEP_GAP_MS = 260;
const STAIR_CLIMB_MS = 1150;
const ROUTE_REVEAL_MS = 550;
const NECK_RIDE_MS = 2650;
const TAIL_RIDE_MS = 2200;
const SPECIAL_LEAP_MS = 920;
const TURN_END_BEAT_MS = 820;
const THINK_MS = 1450;
const IDLE_MS = 8000;
const NUDGE_MS = 12000;
const NUDGE_GAP_MS = 28000;

const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" fill="none" stroke="#3b2f25" stroke-width="4" stroke-linecap="round"/></svg>';
const AGAIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2.05-4.95M19 4.5v4.6h-4.6" fill="none" stroke="#3b2f25" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M19 12a7 7 0 1 1-2.05-4.95M19 4.5v4.6h-4.6" fill="none" stroke="#fffaf0" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5l12 7.5-12 7.5z" fill="#fffaf0" stroke="#3b2f25" stroke-width="2.6" stroke-linejoin="round"/></svg>';
const PHONE = '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="12" y="4" width="24" height="40" rx="6" fill="#2f8f86" stroke="#3b2f25" stroke-width="3.4"/><rect x="16" y="10" width="16" height="25" rx="2.5" fill="#fffaf0"/><circle cx="20.5" cy="15.5" r="2.4" fill="#3b2f25"/><circle cx="24" cy="22.5" r="2.4" fill="#3b2f25"/><circle cx="27.5" cy="29.5" r="2.4" fill="#3b2f25"/><circle cx="24" cy="39.5" r="1.8" fill="#fffaf0"/></svg>';
const BOARD_ICON = '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="8" width="36" height="32" rx="6" fill="#fffaf0" stroke="#3b2f25" stroke-width="3.4"/><path d="M12 34h24M12 26h24M12 18h24" stroke="#6fae4f" stroke-width="4" stroke-linecap="round"/><path d="M30 33c0-8 4-12 6-15" fill="none" stroke="#e07a3f" stroke-width="3.4" stroke-linecap="round"/></svg>';
const ARROW_UP = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 40V10M11 22l13-13 13 13" fill="none" stroke="#3b2f25" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 40V10M11 22l13-13 13 13" fill="none" stroke="#fffaf0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ARROW_DOWN = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 8v30M11 26l13 13 13-13" fill="none" stroke="#3b2f25" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 8v30M11 26l13 13 13-13" fill="none" stroke="#fffaf0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const BOOK_ICON = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 14c8-3 15-2 22 3v38c-7-5-14-6-22-3z" fill="#2f8f86" stroke="#3b2f25" stroke-width="3.4" stroke-linejoin="round"/><path d="M54 14c-8-3-15-2-22 3v38c7-5 14-6 22-3z" fill="#3aa79c" stroke="#3b2f25" stroke-width="3.4" stroke-linejoin="round"/><path d="M43 26l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" fill="#f2b630" stroke="#3b2f25" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const AI_SEAT = { name: 'Kambeðla', avatar: 'kambedla', add: 'Bæta við Kambeðlu', remove: 'Taka Kambeðlu út' };

const SPECIAL_ICONS = {
  globlom: '✿',
  froskur: '🐸',
  gullegg: '🥚',
  fidrildi: '🦋',
  shield: '🛡️',
  shard: '★',
};

const clamp = THREE.MathUtils.clamp;
const panOf = pos => clamp((pos?.x ?? 0) / 14, -0.7, 0.7);
const sleep = ms => new Promise(r => setTimeout(r, ms));

export function createHalsGame(doc, {
  save = null,
  renderer: sharedRenderer = null,
  q: qualityOpt = undefined,
  params = new URLSearchParams(globalThis.location?.search ?? ''),
  audio: audioOpt = {},
  musicUrl = MUSIC_DEFAULT,
  fjolspil = null,
  onPause = null,
  onClose = null,
  confirmExit = close => close(),
  mountId = 'hals',
  random = Math.random,
} = {}) {
  const root = doc.getElementById(mountId) || (() => {
    const el = doc.createElement('div');
    el.id = mountId;
    doc.body.appendChild(el);
    return el;
  })();
  root.classList.add('hd');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Háls og hali — Fjalladalurinn');
  root.hidden = true;

  let isOpen = false, disposed = false, calm = Boolean(reducedMotion?.(globalThis.window)) || params.get('calm') === '1';
  let world = null, valley = null, sparks = null, sunFace = null, lighting = null, look = null, sky = null, depthShadow = null;
  let display = null, renderer = sharedRenderer, canvas = null, originalParent = null, originalNext = null, savedExposure = null;
  let worldPromise = null, camera = null, scene = null, clock = null, updaters = [];
  let multi = false, seatsOff = null, setupBusy = false, introDone = false;
  const ac = typeof AbortController === 'function' ? new AbortController() : null;
  const listenerOpts = ac ? { signal: ac.signal } : undefined;

  let state = null, roster = ['egill', 'kambedla'], computers = [false, true], seats = null, setupPlayers = 1;
  let short = false;
  let phase = 'closed'; // closed | setup | intro | child | remote | rolling | moving | computer | win
  let turnEpoch = 0, rafId = 0, lastFrameTime = 0, hitStopUntil = 0;
  let camMode = 'close'; // close | overview | preview | reveal | neck | tail | special | win
  let overviewUser = false;
  let userZoom = 1.0;
  let panOffset = new THREE.Vector2(0, 0);
  const camPos = new THREE.Vector3(0, 8, 22);
  const camTarget = new THREE.Vector3(0, 3, -2);
  const desiredPos = new THREE.Vector3();
  const desiredTarget = new THREE.Vector3();
  const previewTargetPos = new THREE.Vector3();
  const revealMidPos = new THREE.Vector3();
  const tmpVec = new THREE.Vector3();

  let dieSpin = { x: 0, y: 0 }, dieValue = 1;
  let idleTimer = null, nudgeTimer = null, lastNudgeAt = 0, cardTimer = null, sixGlowTimer = null;
  let lastRaceCommentTurn = -99, prevLeader = -1, childHasRolledOnce = false;
  let foundThisGame = [];
  let imprint = null;
  let activeDinoId = null;

  const dalurAudio = createDalurAudio({
    context: audioOpt.context ?? null,
    output: audioOpt.output ?? null,
    musicUrl,
    muted: Boolean(audioOpt.muted),
  });

  // ---- Build Book-Styled DOM ----
  root.innerHTML = `
    <div class="hd-veil">
      <div class="hd-loading">
        <img src="${MOSI_PIC}" alt="Mosi">
        <div class="hd-loading-bar"><div class="hd-loading-fill"></div></div>
        <p class="hd-loading-msg">Klifrum inn í Fjalladalinn…</p>
      </div>
    </div>
    <div class="hd-floats" aria-hidden="true"></div>
    <div class="hd-hud">
      <div class="hd-tools">
        <button class="hd-tool hd-overview-btn" type="button" aria-pressed="false" aria-label="Allt fjallið">${BOARD_ICON}<span>Allt fjallið</span></button>
      </div>
      <div class="hd-players" aria-live="polite"></div>
      <div class="hd-counters">
        <div class="hd-pill stars" title="Stjörnubrot á fjallinu">
          <span class="hd-star-pip" data-shard="0">★</span>
          <span class="hd-star-pip" data-shard="1">★</span>
          <span class="hd-star-pip" data-shard="2">★</span>
        </div>
        <div class="hd-pill museum" title="Steingervingar í safninu">${FOSSIL_ART.ammonite}<span class="hd-museum-count">0/8</span></div>
      </div>
      <button class="hd-close hals-close hd-hud-close" type="button" aria-label="Aftur í bókina">${CROSS}</button>
      <button class="hd-mosi" type="button" aria-label="Spyrja Mosa"></button>
      <div class="hd-advice" hidden><img src="${MOSI_PIC}" alt=""><p></p></div>
      <button class="hd-skip" type="button" hidden>Sleppa</button>
      <div class="hd-book" hidden>${BOOK_ICON}</div>
      <div class="hd-dock">
        <div class="hd-extra-ribbon" hidden>Aukakast! ★</div>
        <div class="hd-tap-hint" hidden>Kasta!</div>
        <button class="hd-die" type="button" aria-label="Kasta teningnum">
          <span class="hd-die-ring"></span>
          <img class="hd-die-who" src="${PICTURES.egill}" alt="">
          <span class="hd-die-hop">
            <span class="hd-cube">
              ${[1, 2, 3, 4, 5, 6].map(n => `<span class="hd-face f${n}">${PIPS[n].map(c => `<i class="${c}"></i>`).join('')}</span>`).join('')}
            </span>
          </span>
        </button>
      </div>
      <div class="hd-card" hidden>
        <div class="hd-card-face">
          <div class="hd-card-pic" hidden><img src="${PICTURES.thorsedla}" alt=""></div>
          <div class="hd-card-art" hidden></div>
          <span class="hd-card-mark"></span>
        </div>
        <span class="hd-card-word"></span>
        <span class="hd-card-sub" hidden></span>
      </div>
    </div>
    <div class="hd-setup" hidden>
      <div class="hd-setup-card">
        <button class="hd-close hals-close hd-card-close hd-setup-close" type="button" aria-label="Loka">${CROSS}</button>
        <h2 class="hd-title"><img src="${PICTURES.thorsedla}" alt=""><span>Háls og hali</span></h2>
        <p class="hd-subtitle">Fjalladalurinn · Nýtt fjall í hvert skipti!</p>
        <div class="hd-resume" hidden>
          <button class="hd-big hd-continue" type="button">${PLAY}<span>Halda áfram</span></button>
          <button class="hd-plain hd-fresh" type="button">Nýr leikur</button>
        </div>
        <div class="hd-choose">
          <button class="hd-short" type="button" aria-pressed="false">Stutt lota <small>Frá reit 51 með skjöld</small></button>
          <div class="hd-who">
            ${[1, 2, 3, 4].map(n => `
              <button class="hd-choice" type="button" data-players="${n}" aria-pressed="${n === 1 ? 'true' : 'false'}">
                <span class="hd-choice-pics">
                  ${ROSTER_CHOICES[n].map(id => `<img src="${PICTURES[id]}" alt="" style="--c:${COLOURS[id]}">`).join('')}
                </span>
                <span class="hd-choice-name">${n === 1 ? 'Ég og Kambeðla' : `${n} leikmenn`}</span>
              </button>`).join('')}
          </div>
          <div class="hd-go">
            <button class="hd-big hd-start" type="button">${PLAY}<span>Byrjum!</span></button>
            <button class="hd-plain hd-multi hals-multi" type="button" ${fjolspil ? '' : 'hidden'}>${PHONE}<span>Fjölspil</span></button>
          </div>
        </div>
      </div>
    </div>
    <div class="hd-win" hidden>
      <div class="hd-confetti" aria-hidden="true"></div>
      <div class="hd-win-card">
        <button class="hd-close hals-close hd-card-close hd-win-close" type="button" aria-label="Loka">${CROSS}</button>
        <img class="hd-win-picture" src="${PICTURES.egill}" alt="">
        <h2 class="hd-win-title">Við unnum!</h2>
        <div class="hd-win-stars" aria-label="Stjörnubrot">
          <span>★</span><span>★</span><span>★</span>
        </div>
        <div class="hd-win-finds"></div>
        <button class="hd-big hd-again" type="button">${AGAIN}<span>Spilum aftur?</span></button>
      </div>
    </div>
  `;

  const $ = sel => root.querySelector(sel);
  const veilEl = $('.hd-veil');
  const loadFillEl = $('.hd-loading-fill');
  const loadMsgEl = $('.hd-loading-msg');
  const floatsEl = $('.hd-floats');
  const overviewBtn = $('.hd-overview-btn');
  const playersEl = $('.hd-players');
  const starPipEls = [...root.querySelectorAll('.hd-star-pip')];
  const museumCountEl = $('.hd-museum-count');
  const hudCloseBtn = $('.hd-hud-close');
  const mosiBtn = $('.hd-mosi');
  const adviceEl = $('.hd-advice');
  const adviceImg = adviceEl.querySelector('img');
  const adviceText = adviceEl.querySelector('p');
  const skipBtn = $('.hd-skip');
  const bookEl = $('.hd-book');
  const dockEl = $('.hd-dock');
  const extraRibbonEl = $('.hd-extra-ribbon');
  const tapHintEl = $('.hd-tap-hint');
  const dieBtn = $('.hd-die');
  const dieWhoImg = $('.hd-die-who');
  const cubeEl = $('.hd-cube');
  const cardEl = $('.hd-card');
  const cardPicWrap = $('.hd-card-pic');
  const cardPicImg = cardPicWrap.querySelector('img');
  const cardArtWrap = $('.hd-card-art');
  const cardMarkEl = $('.hd-card-mark');
  const cardWordEl = $('.hd-card-word');
  const cardSubEl = $('.hd-card-sub');
  const setupEl = $('.hd-setup');
  const setupCloseBtn = $('.hd-setup-close');
  const resumeEl = $('.hd-resume');
  const continueBtn = $('.hd-continue');
  const freshBtn = $('.hd-fresh');
  const chooseEl = $('.hd-choose');
  const choiceBtns = [...root.querySelectorAll('.hd-choice')];
  const shortBtn = $('.hd-short');
  shortBtn.addEventListener('click', () => {
    if (setupBusy || !isOpen || phase !== 'setup') return;
    dalurAudio.unlock();
    dalurAudio.cue('tap');
    short = !short;
    shortBtn.setAttribute('aria-pressed', String(short));
  });
  const startBtn = $('.hd-start');
  const multiBtn = $('.hd-multi');
  const winEl = $('.hd-win');
  const winCloseBtn = $('.hd-win-close');
  const winPicImg = $('.hd-win-picture');
  const winTitleEl = $('.hd-win-title');
  const winStarsEl = $('.hd-win-stars');
  const winFindsEl = $('.hd-win-finds');
  const winAgainBtn = $('.hd-again');
  const confettiEl = $('.hd-confetti');

  // ---- Voices with live lip-sync, strict FIFO queue, & speaker-portrait bubble ----
  const voices = createDalurVoices({
    lines: audioOpt.lines ?? {},
    muted: Boolean(audioOpt.muted),
    onSpeaking(on) { dalurAudio.setSpeaking(on); },
    onBubble(info) { showBubble(info); },
    random,
  });

  const linesReady = (audioOpt.lines && Object.keys(audioOpt.lines).length)
    ? (voices.preload(), Promise.resolve())
    : fetch(asset('assets/audio/lines.json'))
        .then(r => (r.ok ? r.json() : {}))
        .then(data => {
          if (disposed) return;
          voices.setLines(data);
          voices.preload();
        })
        .catch(() => {});

  function showBubble(info) {
    if (!info || !info.text) {
      adviceEl.hidden = true;
      return;
    }
    const speaker = info.speaker || 'mosi';
    adviceImg.src = speaker === 'mosi' ? MOSI_PIC : (PICTURES[speaker] ?? MOSI_PIC);
    adviceText.textContent = info.text;
    adviceText.classList.toggle('long', info.text.length > 36);
    adviceEl.hidden = false;
  }

  function updateOverviewUi() {
    root.classList.toggle('overview', overviewUser);
    overviewBtn.setAttribute('aria-pressed', String(overviewUser));
    const label = overviewUser ? 'Nærmynd' : 'Allt fjallið';
    overviewBtn.setAttribute('aria-label', label);
    overviewBtn.querySelector('span').textContent = label;
  }

  function updateCountersUi() {
    const shards = state?.collectedShards?.length ?? 0;
    starPipEls.forEach((el, i) => el.classList.toggle('on', i < shards));
    const found = save?.getHals?.()?.found ?? foundThisGame;
    museumCountEl.textContent = `${Math.min(FOSSIL_KINDS.length, found.length)}/${FOSSIL_KINDS.length}`;
  }

  function setDieFace(value, animate = false) {
    dieValue = value;
    const [fx, fy] = FACES[value] ?? FACES[1];
    if (animate && !calm) {
      dieSpin.x += 720;
      dieSpin.y += 720;
      cubeEl.style.transition = `transform ${ROLL_MS}ms cubic-bezier(.18, .92, .24, 1.02)`;
    } else {
      cubeEl.style.transition = 'none';
    }
    cubeEl.style.transform = `${TILT} rotateX(${dieSpin.x + fx}deg) rotateY(${dieSpin.y + fy}deg)`;
  }
  setDieFace(1, false);

  function spawnDiePuff() {
    if (calm) return;
    const puff = doc.createElement('span');
    puff.className = 'hd-puff';
    puff.innerHTML = '<i></i><i></i><i></i><i></i><i></i><i></i>';
    dieBtn.appendChild(puff);
    setTimeout(() => puff.remove(), 750);
  }

  function projectToScreen(worldPos) {
    if (!camera || !canvas) return null;
    tmpVec.copy(worldPos).project(camera);
    if (tmpVec.z > 1) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (tmpVec.x * 0.5 + 0.5) * rect.width,
      y: (-tmpVec.y * 0.5 + 0.5) * rect.height,
    };
  }

  function spawnFloat(worldPos, text, className = 'hd-float-step') {
    if (calm) return;
    const pt = projectToScreen(worldPos);
    if (!pt) return;
    const el = doc.createElement('span');
    el.className = className;
    el.textContent = text;
    el.style.left = `${pt.x}px`;
    el.style.top = `${pt.y}px`;
    floatsEl.appendChild(el);
    setTimeout(() => el.remove(), 1150);
  }

  function showCard({ kind, word, sub = '', mark = '', pic = null, artHtml = '', hue = null, ms = 2400 }) {
    clearTimeout(cardTimer);
    floatsEl.replaceChildren();
    cardEl.className = `hd-card ${kind}`;
    cardWordEl.textContent = word;
    cardSubEl.textContent = sub;
    cardSubEl.hidden = !sub;
    cardMarkEl.innerHTML = mark;
    if (pic) {
      cardPicImg.src = pic;
      cardPicWrap.hidden = false;
      cardArtWrap.hidden = true;
    } else {
      cardPicWrap.hidden = true;
      cardArtWrap.hidden = false;
      cardArtWrap.innerHTML = artHtml;
      if (hue) cardArtWrap.style.setProperty('--hue', hue);
      else cardArtWrap.style.removeProperty('--hue');
    }
    cardEl.hidden = false;
    cardTimer = setTimeout(() => { cardEl.hidden = true; }, ms);
  }

  function hideCard() {
    clearTimeout(cardTimer);
    cardEl.hidden = true;
  }

  function flyStickerToBook(kind, source = cardEl) {
    if (calm) return;
    bookEl.hidden = false;
    const sticker = doc.createElement('div');
    sticker.className = 'hd-sticker hd-flying';
    sticker.style.setProperty('--hue', FOSSIL_HUES[kind] ?? '#f2b630');
    sticker.innerHTML = FOSSIL_ART[kind] ?? '';
    const fromRect = source.getBoundingClientRect();
    const toRect = bookEl.getBoundingClientRect();
    sticker.style.left = `${fromRect.left + fromRect.width * 0.3}px`;
    sticker.style.top = `${fromRect.top + fromRect.height * 0.25}px`;
    root.appendChild(sticker);
    const dx = (toRect.left + toRect.width * 0.5) - (fromRect.left + fromRect.width * 0.5);
    const dy = (toRect.top + toRect.height * 0.5) - (fromRect.top + fromRect.height * 0.5);
    sticker.animate([
      { transform: 'translate(0, 0) scale(1.1)', opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 60}px) scale(0.95)`, opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.45)`, opacity: 0.2 },
    ], { duration: 820, easing: 'cubic-bezier(.25, .8, .3, 1)' }).onfinish = () => {
      sticker.remove();
      setTimeout(() => { bookEl.hidden = true; }, 500);
    };
  }

  function renderPlayers() {
    if (!state) return;
    playersEl.innerHTML = roster.map((id, i) => {
      const seat = seats?.[i];
      const name = seat?.name ?? NAMES[id] ?? id;
      const active = i === state.turn && state.winner === null;
      const absent = Boolean(seat && seat.present === false);
      const hasShield = Boolean(state.shields?.[i]);
      const sq = state.positions[i] ?? 1;
      return `
        <div class="hd-player${active ? ' active' : ''}${absent ? ' absent' : ''}" style="--c:${COLOURS[id] ?? '#79c7a1'}" data-player="${i}">
          <span class="hd-portrait"><img src="${PICTURES[id] ?? PICTURES.egill}" alt="${name}"></span>
          ${hasShield ? '<span class="hd-shield-badge" title="Fiðrildaskjöldur">🦋</span>' : ''}
          <span class="hd-square">${sq}</span>
          <span class="hd-name">${name}</span>
        </div>`;
    }).join('');
  }

  function updateDock({ extraRoll = false } = {}) {
    if (!state) { dockEl.hidden = true; return; }
    const idx = state.turn;
    const avatar = roster[idx] ?? 'egill';
    const isAi = Boolean(computers[idx]);
    const isRem = isRemoteSeat(seats?.[idx]);
    dockEl.hidden = state.winner !== null;
    dockEl.style.setProperty('--c', COLOURS[avatar] ?? '#79c7a1');
    dieWhoImg.src = PICTURES[avatar] ?? PICTURES.egill;
    dockEl.classList.toggle('live', phase === 'child');
    dockEl.classList.toggle('computer', isAi);
    dockEl.classList.toggle('remote', isRem && phase === 'remote');
    dockEl.classList.toggle('rolling', phase === 'rolling');
    dieBtn.disabled = phase !== 'child';
    extraRibbonEl.hidden = !extraRoll;
    tapHintEl.hidden = !(phase === 'child' && !childHasRolledOnce && !extraRoll);
  }

  function clearIdleTimers() {
    clearTimeout(idleTimer);
    clearTimeout(nudgeTimer);
    dieBtn.classList.remove('call');
  }

  function armIdleTimers() {
    clearIdleTimers();
    if (phase !== 'child') return;
    idleTimer = setTimeout(() => {
      if (phase === 'child') dieBtn.classList.add('call');
    }, IDLE_MS);
    nudgeTimer = setTimeout(() => {
      if (phase !== 'child' || voices.speaking) return;
      const now = performance.now();
      if (now - lastNudgeAt >= NUDGE_GAP_MS) {
        lastNudgeAt = now;
        voices.sayPool('nudge', { bubble: true, isNudge: true });
      }
    }, NUDGE_MS);
  }

  function readSavedPlay() {
    try {
      const raw = save?.getHalsPlay?.();
      if (!raw || typeof raw !== 'object') return { game: null, intro: Boolean(save?.getHals?.()?.seenIntro) };
      // Support both real remake/engine/save.js ({ game, intro, hello, played }) and raw snapshot saves
      if ('game' in raw || 'intro' in raw) {
        return {
          game: validateGame(raw.game) ? raw.game : null,
          intro: Boolean(raw.intro || save?.getHals?.()?.seenIntro),
        };
      }
      return {
        game: validateGame(raw) ? raw : null,
        intro: Boolean(save?.getHals?.()?.seenIntro),
      };
    } catch {
      return { game: null, intro: false };
    }
  }

  function saveProgress(extra = {}) {
    if (!save?.setHalsPlay) return;
    try {
      const payload = { ...extra };
      if (state) {
        if (state.winner !== null) {
          payload.game = null;
        } else {
          payload.game = {
            ...state,
            roster,
            computers,
            seats: multi && fjolspil ? fjolspil.seats.snapshot() : (seats ?? null),
            setupPlayers,
          };
        }
      }
      save.setHalsPlay(payload);
    } catch (err) {
      console.error('saveProgress failed:', err);
    }
  }

  function resetTurnVisuals() {
    clearTimeout(sixGlowTimer);
    dockEl.classList.remove('six-glow');
    dalurAudio.endRide();
    valley?.clearRoutePreviews?.();
    if (valley?.pawns) {
      for (const p of valley.pawns) p?.setWalking?.(false);
    }
    activeDinoId = null;
    camMode = 'close';
    floatsEl.replaceChildren();
  }

  // ---- Fjölspil Views & Remote Seats ----
  function dalurView(seat) {
    const list = fjolspil?.seats?.list?.() ?? seats ?? [];
    return {
      screen: 'hals',
      you: seat,
      turn: state?.turn ?? 0,
      canRoll: phase === 'remote' && state?.turn === seat,
      roll: state?.lastRoll ? { value: state.lastRoll, by: state.turn } : null,
      players: (state?.positions ?? []).map((sq, i) => ({
        seat: i,
        name: list[i]?.name ?? NAMES[roster[i]] ?? roster[i],
        avatar: list[i]?.avatar ?? roster[i],
        square: sq,
      })),
      winner: state?.winner ?? null,
    };
  }

  function sendView(seat) {
    if (multi && fjolspil && state) fjolspil.send?.(seat, dalurView(seat));
  }

  function sendViews() {
    if (!multi || !fjolspil || !state) return;
    for (let i = 0; i < state.players; i++) {
      if (fjolspil.seats?.bySeat?.(i)?.guestId) sendView(i);
    }
  }

  function seatsChanged() {
    if (!isOpen || !state || !multi || !fjolspil) return;
    seats = fjolspil.seats?.list?.() ?? seats;
    renderPlayers();
    if (phase !== 'remote') return;
    const idx = state.turn;
    if (fjolspil.seats?.bySeat?.(idx)?.present) return;
    const myEpoch = turnEpoch;
    setTimeout(() => {
      if (myEpoch !== turnEpoch || phase !== 'remote' || !isOpen) return;
      guestTurn(idx, myEpoch);
    }, 0);
  }

  async function guestTurn(idx, myEpoch) {
    if (!multi || !fjolspil || !state) return;
    let seat = fjolspil.seats?.bySeat?.(idx);
    if (!seat) {
      phase = 'child';
      updateDock();
      armIdleTimers();
      return;
    }
    if (seat.kind === 'remote' ? !seat.present : seat.present) {
      phase = 'moving';
      updateDock();
      const result = await fjolspil.waitFor?.(idx);
      if (myEpoch !== turnEpoch || !isOpen || result === 'closed') return;
      seat = fjolspil.seats?.bySeat?.(idx);
      seats = fjolspil.seats?.list?.() ?? seats;
    }
    const covered = seat?.kind !== 'remote';
    computers[idx] = covered;
    renderPlayers();
    if (covered) {
      sendViews();
      await beginTurn({ myEpoch });
      return;
    }
    phase = 'remote';
    updateDock();
    dalurAudio.cue('turn');
    sendViews();
  }

  function attachCanvas() {
    if (!canvas) return;
    if (sharedRenderer) {
      if (savedExposure === null) savedExposure = renderer.toneMappingExposure;
      if (canvas.parentNode !== root) {
        originalParent = canvas.parentNode;
        originalNext = canvas.nextSibling;
        canvas.classList.add('hd-view');
        root.insertBefore(canvas, root.firstChild);
      }
    } else if (canvas.parentNode !== root) {
      canvas.classList.add('hd-view');
      root.insertBefore(canvas, root.firstChild);
    }
  }

  function detachCanvas() {
    if (!sharedRenderer || !canvas) return;
    if (savedExposure !== null) {
      renderer.toneMappingExposure = savedExposure;
      savedExposure = null;
    }
    canvas.classList.remove('hd-view');
    if (originalParent && canvas.parentNode === root) {
      const ref = originalNext && originalNext.parentNode === originalParent ? originalNext : null;
      originalParent.insertBefore(canvas, ref);
    }
  }

  // ---- 3D World Setup & Responsive Camera ----
  function activePawnPos() {
    const idx = state?.turn ?? 0;
    const p = valley?.pawns?.[idx];
    return p ? p.group.position : stonePosition(state?.positions?.[idx] ?? 1);
  }

  function computeCameraGoal() {
    const aspect = camera?.aspect || (16 / 10);
    const mode = overviewUser && camMode !== 'reveal' && camMode !== 'win' ? 'overview' : camMode;
    const actorP = activePawnPos();
    const sq = state?.positions?.[state?.turn ?? 0] ?? 1;
    const { dir } = tileCoords(sq);
    const t = clock?.time ?? 0;
    const swayX = calm ? 0 : Math.sin(t * 0.65) * 0.10;
    const swayY = calm ? 0 : Math.cos(t * 0.85) * 0.06;

    if (mode === 'overview') {
      // Responsive overview distance & aim so ALL 10 tiers (1..100 + Golden Star + alpine clouds) sit cleanly between top & bottom HUD!
      const dist = aspect < 0.85
        ? clamp(45 / Math.max(0.45, aspect), 56, 98)
        : clamp(55 / Math.min(1.38, Math.max(0.92, aspect * 0.86)), 50, 61);
      const liftY = aspect < 0.85 ? 32.5 : 29.0;
      desiredPos.set(panOffset.x, liftY + panOffset.y, dist * userZoom);
      desiredTarget.set(panOffset.x * 0.5, aspect < 0.85 ? 12.6 : 12.0 + panOffset.y * 0.6, -14.0);
    } else if (mode === 'preview') {
      const midX = THREE.MathUtils.lerp(actorP.x, previewTargetPos.x, 0.48);
      const midY = THREE.MathUtils.lerp(actorP.y, previewTargetPos.y, 0.48);
      const midZ = THREE.MathUtils.lerp(actorP.z, previewTargetPos.z, 0.48);
      const zPad = aspect < 0.85 ? 16.5 : 12.2;
      desiredPos.set(midX, midY + 4.4 * userZoom, midZ + zPad * userZoom);
      desiredTarget.set(midX, midY + 0.4, midZ - 1.2);
    } else if (mode === 'reveal') {
      const zPad = aspect < 0.85 ? 20.5 : 15.8;
      desiredPos.set(revealMidPos.x, revealMidPos.y + 5.2, revealMidPos.z + zPad);
      desiredTarget.set(revealMidPos.x, revealMidPos.y + 0.4, revealMidPos.z - 1.5);
    } else if (mode === 'neck') {
      desiredPos.set(actorP.x - 4.0, actorP.y + 3.1, actorP.z + (aspect < 0.85 ? 14.5 : 10.6));
      desiredTarget.set(actorP.x + 0.4, actorP.y + 0.65, actorP.z - 0.8);
    } else if (mode === 'tail') {
      desiredPos.set(actorP.x + 3.8, actorP.y + 3.0, actorP.z + (aspect < 0.85 ? 14.5 : 10.8));
      desiredTarget.set(actorP.x - 0.4, actorP.y + 0.35, actorP.z - 0.8);
    } else if (mode === 'special') {
      desiredPos.set(actorP.x + swayX, actorP.y + 2.6, actorP.z + (aspect < 0.85 ? 11.5 : 8.4));
      desiredTarget.set(actorP.x, actorP.y + 0.6, actorP.z - 0.7);
    } else if (mode === 'win') {
      const top = stonePosition(GOAL);
      desiredPos.set(top.x + 2.2, top.y + 3.4, top.z + (aspect < 0.85 ? 14.5 : 10.5));
      desiredTarget.set(top.x, top.y + 1.0, top.z - 0.8);
    } else {
      // 'close' hero follow view
      const lookAheadX = dir * 1.1;
      const focusX = clamp(actorP.x + lookAheadX * 0.45 + panOffset.x, -10.5, 10.5);
      const focusY = actorP.y + 0.85 + panOffset.y;
      const zDist = aspect < 0.85 ? 13.8 : 9.4;
      desiredPos.set(focusX + swayX, focusY + 3.1 * userZoom + swayY, actorP.z + zDist * userZoom);
      desiredTarget.set(focusX + lookAheadX * 0.2, focusY + 0.05, actorP.z - 1.2);
    }
  }

  function applyHeightAtmosphere() {
    if (!isOpen || !renderer || !lighting || !look || !state) return;
    const maxSq = Math.max(...state.positions);
    const tier = tileCoords(maxSq).tier;
    const u = clamp(tier / 9, 0, 1);
    dalurAudio.setTier(tier);
    // Warm sunlight gently brightens as players climb through the clouds toward Square 100!
    renderer.toneMappingExposure = look.exposure + u * 0.10;
    if (lighting.sun) lighting.sun.intensity = (look.sun?.intensity ?? 2.9) + u * 0.36;
  }

  function resizeViewport() {
    if (!renderer || !camera || !canvas) return;
    if (display?.applySize) {
      display.applySize(camera);
    } else {
      const w = canvas.clientWidth || root.clientWidth || globalThis.innerWidth || 1280;
      const h = canvas.clientHeight || root.clientHeight || globalThis.innerHeight || 800;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      if (!sharedRenderer) renderer.setSize(w, h, false);
    }
  }

  function ensureWorld() {
    if (worldPromise) return worldPromise;
    worldPromise = (async () => {
      loadFillEl.style.width = '24%';
      const q = qualityOpt ?? pickQuality(params);
      if (sharedRenderer) {
        renderer = sharedRenderer;
        canvas = renderer.domElement;
      } else {
        canvas = doc.createElement('canvas');
        display = createRenderer(canvas, q);
        renderer = display.renderer;
      }
      if (isOpen) attachCanvas();

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(38, 1, 0.1, 800);
      clock = createClock();
      look = pickLook('morning');
      if (isOpen) renderer.toneMappingExposure = look.exposure;
      lighting = createLighting(scene, look, q);
      depthShadow = installDepthShadows(renderer, lighting.sun);
      installFog(scene, look, lighting.direction);
      sky = createSky({ renderer, scene, look, sunDir: lighting.direction });
      sunFace = createSunFace({ scene, lighting });

      updaters = [];
      world = {
        THREE, renderer, scene, camera, clock, q, params, look, lighting,
        heightAt: () => 0,
        actors: new Map(),
        effects: createEffects(),
        render() {
          if (renderer && scene && camera) renderer.render(scene, camera);
        },
        wait(seconds) {
          return new Promise(r => setTimeout(r, Math.max(0, (Number(seconds) || 0) * 1000)));
        },
        addUpdater(fn) {
          updaters.push(fn);
          return () => { const i = updaters.indexOf(fn); if (i >= 0) updaters.splice(i, 1); };
        },
      };
      world.resolvePoint = createPointResolver(world);
      sparks = createSparks(world);
      sparks.calm = calm;

      loadFillEl.style.width = '58%';
      loadMsgEl.textContent = 'Vekjum risaeðlurnar…';
      const [builtValley] = await Promise.all([
        createDalurValley(world, { roster }),
        linesReady,
      ]);
      valley = builtValley;
      loadFillEl.style.width = '100%';

      if (isOpen) resizeViewport();
      computeCameraGoal();
      camPos.copy(desiredPos);
      camTarget.copy(desiredTarget);
      camera.position.copy(camPos);
      camera.lookAt(camTarget);
      lighting.focus(camTarget, 20);

      attachCanvasInteraction();
      veilEl.classList.add('ready');
      return world;
    })().catch(err => {
      worldPromise = null;
      throw err;
    });
    return worldPromise;
  }

  function attachCanvasInteraction() {
    let dragging = false, dragPointerId = null, movedDist = 0;
    let lastPtr = { x: 0, y: 0 };

    canvas.addEventListener('wheel', e => {
      if (!isOpen) return;
      e.preventDefault();
      userZoom = clamp(userZoom + e.deltaY * 0.001, 0.72, 1.65);
    }, { passive: false, ...(listenerOpts ?? {}) });

    canvas.addEventListener('pointerdown', e => {
      if (!isOpen || dragPointerId !== null) return;
      dalurAudio.unlock();
      voices.unlock();
      dragging = true;
      dragPointerId = e.pointerId;
      movedDist = 0;
      lastPtr = { x: e.clientX, y: e.clientY };
    }, listenerOpts);

    globalThis.window?.addEventListener('pointermove', e => {
      if (!dragging || !isOpen || e.pointerId !== dragPointerId) return;
      const dx = e.clientX - lastPtr.x;
      const dy = e.clientY - lastPtr.y;
      movedDist += Math.hypot(dx, dy);
      lastPtr = { x: e.clientX, y: e.clientY };
      if (movedDist > 8) {
        panOffset.x = clamp(panOffset.x - dx * 0.02, -9, 9);
        panOffset.y = clamp(panOffset.y + dy * 0.02, -5, 14);
      }
    }, listenerOpts);

    const endDrag = (e, allowPoke) => {
      if (!dragging || e.pointerId !== dragPointerId) return;
      dragging = false;
      dragPointerId = null;
      if (allowPoke && isOpen && movedDist < 10 && valley && camera) {
        const hit = valley.pokeAt(e.clientX, e.clientY, canvas.getBoundingClientRect(), camera);
        if (hit) {
          dalurAudio.cue('poke', { kind: hit.kind === 'pawn' ? 'sauropod' : hit.kind, pan: panOf(hit.point) });
          spawnFloat(hit.point.clone().add(new THREE.Vector3(0, 0.9, 0)), hit.label, 'hd-poke-tag');
          sparkleBurst(world, hit.point.clone().add(new THREE.Vector3(0, 0.4, 0.2)), { count: 14, duration: 1.0, size: 0.2, spread: 0.9 });
        }
      }
    };

    globalThis.window?.addEventListener('pointerup', e => endDrag(e, true), listenerOpts);
    globalThis.window?.addEventListener('pointercancel', e => endDrag(e, false), listenerOpts);
  }

  // ---- Main Render Loop ----
  function tick(now) {
    if (!isOpen || disposed) return;
    rafId = requestAnimationFrame(tick);
    const rawDt = lastFrameTime ? clamp((now - lastFrameTime) / 1000, 0, 0.05) : 0.016;
    lastFrameTime = now;
    if (now < hitStopUntil) {
      renderer?.info?.reset?.();
      renderer?.render(scene, camera);
      return;
    }

    if (clock && valley && camera && renderer) {
      clock.step(rawDt);
      const talkPose = voices.update(rawDt);
      valley.setTalkPose(talkPose, activeDinoId);
      valley.update(rawDt, clock.time, calm);
      dalurAudio.update(rawDt);
      world.effects?.update(rawDt);
      for (const fn of updaters) fn(rawDt);
      sky?.update?.(clock.time, camera);
      sunFace?.update(clock.time, camera);

      computeCameraGoal();
      const lerpFactor = calm ? 0.25 : 1 - Math.exp(-rawDt * 3.8);
      camPos.lerp(desiredPos, lerpFactor);
      camTarget.lerp(desiredTarget, lerpFactor);
      camera.position.copy(camPos);
      camera.lookAt(camTarget);
      lighting?.focus(camTarget, overviewUser ? 34 : 15);
      renderer.info?.reset?.();
      renderer.render(scene, camera);
    }
  }

  // ---- Animations (Hop, Stair, Neck, Tail, Special Leap) ----
  async function animateHop(pawn, fromP, toP, durMs, hopH = 0.72, myEpoch = turnEpoch) {
    const duration = Math.max(1, durMs);
    const dirSign = toP.x >= fromP.x ? 1 : -1;
    const faceYaw = dirSign > 0 ? -0.14 : Math.PI + 0.14;
    if (calm) {
      pawn.group.position.copy(toP);
      pawn.group.rotation.set(0, faceYaw, 0);
      await sleep(Math.min(180, duration));
      return;
    }
    return new Promise(resolve => {
      let t0 = null;
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        pawn.group.position.copy(toP);
        pawn.group.scale.setScalar(1);
        pawn.group.rotation.set(0, faceYaw, 0);
        resolve();
      };
      function step(now) {
        if (done) return;
        if (myEpoch !== turnEpoch || disposed) { done = true; resolve(); return; }
        try {
          if (t0 === null) t0 = now;
          const u = clamp((now - t0) / duration, 0, 1);
          const ease = u * u * (3 - 2 * u);
          pawn.group.position.lerpVectors(fromP, toP, ease);
          pawn.group.position.y += Math.sin(u * Math.PI) * hopH;
          // Squash-and-stretch lift feel
          const sY = 1 + Math.sin(u * Math.PI) * 0.08 - (u > 0.88 ? (u - 0.88) * 0.6 : 0);
          pawn.group.scale.set(1 / Math.sqrt(Math.max(0.8, sY)), sY, 1 / Math.sqrt(Math.max(0.8, sY)));
          pawn.group.rotation.set(0, faceYaw, Math.sin(u * Math.PI) * 0.08 * dirSign);
          if (u < 1) requestAnimationFrame(step);
          else finish();
        } catch (err) {
          console.error('animateHop error:', err);
          finish();
        }
      }
      requestAnimationFrame(step);
    });
  }

  async function animateCurve(pawn, curve, durMs, { kind = 'stair', myEpoch = turnEpoch } = {}) {
    const duration = Math.max(1, durMs);
    const p = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const endPoint = curve.getPoint(1, new THREE.Vector3());
    if (calm) {
      pawn.group.position.copy(endPoint);
      await sleep(250);
      return;
    }
    let lastSpark = 0;
    return new Promise(resolve => {
      let t0 = null;
      let done = false;
      const finish = (yaw = pawn.group.rotation.y) => {
        if (done) return;
        done = true;
        dalurAudio.endRide();
        pawn.group.position.copy(endPoint);
        pawn.group.scale.setScalar(1);
        pawn.group.rotation.set(0, Number.isFinite(yaw) ? yaw : 0, 0);
        resolve();
      };
      function step(now) {
        if (done) return;
        if (myEpoch !== turnEpoch || disposed) {
          done = true;
          dalurAudio.endRide();
          resolve();
          return;
        }
        try {
          if (t0 === null) t0 = now;
          const u = clamp((now - t0) / duration, 0, 1);
          const ease = kind === 'tail'
            ? Math.pow(u, 1.35)
            : (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
          const safeT = clamp(ease, 0, 1);
          curve.getPoint(safeT, p);
          curve.getTangent(clamp(safeT, 0.001, 0.98), tangent);
          pawn.group.position.copy(p);
          const yaw = tangent.x >= 0 ? -0.14 : Math.PI + 0.14;
          const pitch = kind === 'neck' ? -tangent.y * 0.42 : kind === 'tail' ? tangent.y * 0.36 : 0;
          pawn.group.rotation.set(pitch, yaw, kind === 'tail' ? Math.sin(u * Math.PI * 3) * 0.12 : 0);

          if (kind === 'neck' || kind === 'tail') {
            dalurAudio.ride(kind, u, { pan: panOf(p) });
            if (now - lastSpark > 75) {
              lastSpark = now;
              if (kind === 'neck') sparks?.glitter(p.clone().add(new THREE.Vector3(0, 0.3, 0.15)));
              else sparks?.leaves(p.clone().add(new THREE.Vector3(0, 0.25, 0.15)));
            }
          }
          if (u < 1) requestAnimationFrame(step);
          else finish(yaw);
        } catch (err) {
          console.error('animateCurve error:', err);
          finish();
        }
      }
      requestAnimationFrame(step);
    });
  }

  async function shareFossil(kind, epoch) {
    await voices.waitUntilQuiet();
    if (epoch !== turnEpoch || !isOpen) return;
    hideCard();
    const record = state.finds;
    const offer = imprint = askForImprint(doc, root, kind, FOSSIL_BY_ID[kind].name, asset('assets/eitt/brontosaurus.webp'), calm, sticker => {
      if (epoch !== turnEpoch || !isOpen) return;
      record.mine.push(kind);
      save?.addHalsFound?.(kind);
      updateCountersUi();
      saveProgress();
      dalurAudio.cue('brush');
      flyStickerToBook(kind, sticker);
    });
    voices.say('book_thorsedla_afthrykk', { speaker: 'thorsedla', bubble: false });
    await offer.done;
    if (imprint === offer) imprint = null;
    if (epoch !== turnEpoch || !isOpen) return;
    record.asked.push(kind);
    saveProgress();
    await voices.waitUntilQuiet();
  }

  // ---- Turn Execution (strictly serialized: speech ALWAYS finishes cleanly before the next action!) ----
  async function executeRoll(forcedRoll = null) {
    if (!state || state.winner !== null) return;
    const myEpoch = ++turnEpoch;
    const playerIdx = state.turn;
    const avatar = roster[playerIdx];
    const isHuman = !computers[playerIdx] && !isRemoteSeat(seats?.[playerIdx]);
    const isEgill = avatar === 'egill';
    const pawn = valley.pawns[playerIdx];
    clearIdleTimers();
    panOffset.set(0, 0);

    // Never cut off an active story/event voice line; only cancel a gentle idle nudge
    voices.cancelNudge();
    if (voices.speaking) {
      phase = 'rolling';
      updateDock({ extraRoll: false });
      await voices.waitUntilQuiet();
      if (myEpoch !== turnEpoch) return;
    }

    const roll = Number.isInteger(forcedRoll) ? forcedRoll : (1 + Math.floor(random() * 6));
    const { state: nextState, outcome } = applyTurn(state, roll);
    nextState.finds = trackFinds(state.finds, outcome, isHuman, computers[playerIdx]);
    const prevState = state;

    try {
      // 1. 3D Cube Die Tumble + Hit-Stop + Full Spoken Reaction on 6 or 1
    phase = 'rolling';
    updateDock({ extraRoll: false });
    dalurAudio.cue('dice', { pan: 0.45 });
    setDieFace(roll, true);
    await sleep(calm ? 240 : ROLL_MS);
    if (myEpoch !== turnEpoch) return;

    spawnDiePuff();
    if (!calm) hitStopUntil = performance.now() + HITSTOP_MS;
    if (roll === 6) {
      clearTimeout(sixGlowTimer);
      dockEl.classList.add('six-glow');
      sixGlowTimer = setTimeout(() => dockEl.classList.remove('six-glow'), 1900);
      dalurAudio.cue('rollSix', { pan: 0.4 });
      sunFace?.wink?.();
      if (isEgill) await voices.sayPool('rollSix', { bubble: true });
      else if (avatar === 'kambedla') await voices.sayPool('kambedlaYay', { bubble: true });
      else if (avatar === 'sloedla') await voices.sayPool('sloedlaYay', { bubble: true });
      else await sleep(calm ? 140 : POST_ROLL_BEAT_MS);
    } else if (roll === 1) {
      dalurAudio.cue('rollOne', { pan: 0.4 });
      if (isEgill) await voices.sayPool('rollOne', { bubble: true });
      else await sleep(calm ? 140 : POST_ROLL_BEAT_MS);
    } else {
      await sleep(calm ? 140 : POST_ROLL_BEAT_MS);
    }
    if (myEpoch !== turnEpoch) return;

    // 2. Unhurried Preview of Upcoming Path Stones
    phase = 'moving';
    updateDock();
    if (outcome.steps.length) {
      const endPos = stonePosition(outcome.landed);
      previewTargetPos.copy(endPos);
      camMode = 'preview';
      for (const s of outcome.steps) {
        const st = valley.stones.get(s);
        if (st) {
          st.ringMat.color.set('#ffe066');
          st.highlight = 1.0;
        }
        await sleep(calm ? 50 : PREVIEW_STEP_MS);
        if (myEpoch !== turnEpoch) return;
      }
      await sleep(calm ? 90 : PREVIEW_HOLD_MS);
      if (myEpoch !== turnEpoch) return;
    }

    // 3. Calm Step-by-Step Hops with Floating Counts + Synchronized Spoken Counting on First Turn
    camMode = 'close';
    const countAloud = isEgill && isHuman && !childHasRolledOnce;
    if (isEgill && isHuman) childHasRolledOnce = true;

    pawn.setWalking(true);
    let currentSq = outcome.from;
    const shardsCollectedNow = new Set();

    for (let i = 0; i < outcome.steps.length; i++) {
      const nextSq = outcome.steps[i];
      const fromPos = pawn.group.position.clone();
      const targetPos = stonePosition(nextSq);
      const stairCurve = valley.stairCurves.get(currentSq);

      const movePromise = (stairCurve && nextSq === currentSq + 1)
        ? (dalurAudio.cue('step', { value: nextSq, pan: panOf(targetPos) }), animateCurve(pawn, stairCurve, STAIR_CLIMB_MS, { kind: 'stair', myEpoch }))
        : animateHop(pawn, fromPos, targetPos, STEP_HOP_MS, 0.72, myEpoch);

      await movePromise;
      if (myEpoch !== turnEpoch) return;

      currentSq = nextSq;
      const st = valley.stones.get(nextSq);
      if (st) st.bounce = 1.0;
      dalurAudio.cue('step', { value: nextSq, pan: panOf(targetPos) });
      dalurAudio.cue('stepNote', { step: i + 1, pan: panOf(targetPos) });
      sparks?.hop(targetPos);
      spawnFloat(targetPos.clone().add(new THREE.Vector3(0, 1.05, 0)), `${i + 1}!`);

      const badge = playersEl.querySelector(`[data-player="${playerIdx}"] .hd-square`);
      if (badge) badge.textContent = String(nextSq);
      dalurAudio.setTier(tileCoords(nextSq).tier);

      if (countAloud && i + 1 <= 6) {
        // Wait for each spoken count word ("Einn!", "Tveir!", ...) to finish cleanly before the next hop!
        await voices.say(`hals_mosi_${i + 1}`, { bubble: false, breathMs: 110 });
        if (myEpoch !== turnEpoch) return;
      }

      // Pause cleanly if a Star Shard was collected on this stone
      if (outcome.shardsFound.includes(nextSq) && !shardsCollectedNow.has(nextSq)) {
        shardsCollectedNow.add(nextSq);
        pawn.setWalking(false);
        await celebrateShard(nextSq, (prevState.collectedShards?.length ?? 0) + shardsCollectedNow.size, myEpoch);
        if (myEpoch !== turnEpoch) return;
        if (i < outcome.steps.length - 1) pawn.setWalking(true);
      }

      await sleep(calm ? 60 : STEP_GAP_MS);
      if (myEpoch !== turnEpoch) return;
    }
    pawn.setWalking(false);

    // Ensure every count/roll sound has completely finished before any landing event starts!
    await voices.waitUntilQuiet();
    if (myEpoch !== turnEpoch) return;

    // 4. Resolve Landing Event: Shield Save / Neck / Tail / Special Tile / Fossil
    if (outcome.shieldBlockedTail) {
      const p = stonePosition(outcome.landed);
      camMode = 'special';
      dalurAudio.cue('shieldSave', { pan: panOf(p) });
      sparkleBurst(world, p.clone().add(new THREE.Vector3(0, 0.6, 0.2)), { count: 34, duration: 1.6, size: 0.26, spread: 1.3 });
      showCard({ kind: 'shield', word: 'Skjöldur bjargar!', sub: 'Engin rennibraut!', artHtml: SPECIAL_ICONS.shield, ms: 3800 });
      pawn.shield.group.visible = false;
      await voices.sayPool('shieldSave', { bubble: true });
      if (myEpoch !== turnEpoch) return;
    } else if (outcome.jump) {
      const jp = valley.jumpPaths.get(outcome.jump.from);
      if (jp) {
        const fromP = stonePosition(outcome.jump.from);
        const toP = stonePosition(outcome.jump.to);
        activeDinoId = jp.dinoId;
        valley.triggerDinoReaction(jp.dinoId);
        valley.showRoutePreview(outcome.jump.from, true);

        // Stage 1: Pull back camera to show BOTH ends, show card, and let character FINISH speaking before the ride!
        revealMidPos.copy(fromP).lerp(toP, 0.5);
        camMode = 'reveal';
        dalurAudio.cue('anticipation', { pan: panOf(revealMidPos) });

        if (jp.kind === 'neck') {
          showCard({
            kind: 'neck',
            word: 'Háls!',
            sub: `Reitur ${outcome.jump.to}`,
            pic: PICTURES.thorsedla,
            mark: ARROW_UP,
            ms: 4200,
          });
          const pool = avatar === 'kambedla' ? 'neckKambedla'
            : avatar === 'sloedla' ? 'neckSloedla'
            : avatar === 'thorsedla' ? 'neckThor'
            : 'neck';
          await voices.sayPool(pool, { bubble: true });
          if (myEpoch !== turnEpoch) return;
          await sleep(calm ? 120 : 280);
          if (myEpoch !== turnEpoch) return;

          // Stage 2: Smooth joyful neck climb with bells & glitter!
          camMode = 'neck';
          dalurAudio.cue('neck', { pan: panOf(fromP) });
          pawn.setWalking(true);
          pawn.cheerTimer = 2.6;
          await animateCurve(pawn, jp.curve, NECK_RIDE_MS, { kind: 'neck', myEpoch });
          pawn.setWalking(false);
          if (myEpoch !== turnEpoch) return;

          dalurAudio.cue('land', { pan: panOf(toP) });
          sparks?.burst(toP.clone().add(new THREE.Vector3(0, 0.4, 0.2)));
          valley.showRoutePreview(outcome.jump.from, false);
          const badge = playersEl.querySelector(`[data-player="${playerIdx}"] .hd-square`);
          if (badge) badge.textContent = String(outcome.jump.to);
          if (avatar === 'kambedla') pawn.pulseSpecial('#a8f070');
        } else {
          showCard({
            kind: 'tail',
            word: 'Hali!',
            sub: `Reitur ${outcome.jump.to}`,
            pic: PICTURES.thorsedla,
            mark: ARROW_DOWN,
            ms: 4200,
          });
          const pool = avatar === 'kambedla' ? 'tailKambedla'
            : avatar === 'sloedla' ? 'tailSloedla'
            : avatar === 'thorsedla' ? 'tailThor'
            : 'tail';
          await voices.sayPool(pool, { bubble: true });
          if (myEpoch !== turnEpoch) return;
          await sleep(calm ? 120 : 280);
          if (myEpoch !== turnEpoch) return;

          // Stage 2: Smooth joyful tail slide!
          camMode = 'tail';
          dalurAudio.cue('tail', { pan: panOf(fromP) });
          await animateCurve(pawn, jp.curve, TAIL_RIDE_MS, { kind: 'tail', myEpoch });
          if (myEpoch !== turnEpoch) return;

          dalurAudio.cue('land', { pan: panOf(toP) });
          sparks?.splash(toP);
          valley.showRoutePreview(outcome.jump.from, false);
          const badge = playersEl.querySelector(`[data-player="${playerIdx}"] .hd-square`);
          if (badge) badge.textContent = String(outcome.jump.to);
          if (isEgill) {
            await sleep(calm ? 150 : 450);
            if (myEpoch !== turnEpoch) return;
            await voices.sayPool('comfort', { bubble: true });
          }
        }
        valley.showRoutePreview(outcome.jump.from, false);
        activeDinoId = null;
      }
    } else if (outcome.special) {
      const spec = outcome.special;
      const fromP = stonePosition(spec.from);
      const toP = stonePosition(spec.to);
      camMode = 'special';
      valley.triggerSpecialProp(spec.from);
      dalurAudio.cue(spec.kind, { pan: panOf(fromP) });

      if (spec.kind === 'globlom') {
        pollenBurst(world, fromP.clone().add(new THREE.Vector3(0, 0.35, 0.2)), { count: 30, duration: 1.6 });
      } else {
        sparkleBurst(world, fromP.clone().add(new THREE.Vector3(0, 0.5, 0.2)), { count: 28, duration: 1.6, size: 0.24, spread: 1.2 });
      }

      const sub = spec.extraRoll ? `+${spec.boost} & Aukakast!`
        : spec.grantShield ? `+${spec.boost} & Skjöldur!`
        : `+${spec.boost} skref!`;
      showCard({
        kind: spec.kind,
        word: spec.label,
        sub,
        artHtml: SPECIAL_ICONS[spec.kind] ?? '★',
        mark: `+${spec.boost}`,
        ms: 4200,
      });

      // Wait for the special tile voice line to FINISH completely before doing the bonus leap!
      if (isEgill) {
        await voices.sayPool(spec.kind, { bubble: true });
      } else if (avatar === 'kambedla') {
        await voices.sayPool('kambedlaYay', { bubble: true });
      } else if (avatar === 'sloedla') {
        await voices.sayPool('sloedlaYay', { bubble: true });
      } else {
        await sleep(calm ? 220 : 850);
      }
      if (myEpoch !== turnEpoch) return;

      // Joyful bonus arc leap from spec.from to spec.to!
      pawn.setWalking(true);
      await animateHop(pawn, fromP, toP, SPECIAL_LEAP_MS, spec.kind === 'froskur' ? 1.85 : 1.05, myEpoch);
      pawn.setWalking(false);
      if (myEpoch !== turnEpoch) return;

      const destStone = valley.stones.get(spec.to);
      if (destStone) destStone.bounce = 1.0;
      dalurAudio.cue('land', { pan: panOf(toP) });
      sparks?.hop(toP);
      const specBadge = playersEl.querySelector(`[data-player="${playerIdx}"] .hd-square`);
      if (specBadge) specBadge.textContent = String(spec.to);
      spawnFloat(toP.clone().add(new THREE.Vector3(0, 1.1, 0)), `+${spec.boost}!`, 'hd-float-step bonus');
      if (spec.grantShield) pawn.shield.group.visible = true;
      await sleep(calm ? 120 : 480);
      if (myEpoch !== turnEpoch) return;
    } else if (outcome.fossilFound) {
      const { square, kind } = outcome.fossilFound;
      const fPos = stonePosition(square);
      const info = FOSSIL_BY_ID[kind] ?? { id: kind, name: 'Steingervingur' };
      camMode = 'special';
      valley.revealFossil(square);
      dalurAudio.cue('fossil', { pan: panOf(fPos) });
      sparkleBurst(world, fPos.clone().add(new THREE.Vector3(0, 0.5, 0.2)), { count: 32, duration: 1.8, size: 0.26, spread: 1.3 });

      const alreadyInBook = Boolean(save?.getHals?.()?.found?.includes(kind));
      if (!foundThisGame.includes(kind)) foundThisGame.push(kind);
      if (isHuman) save?.addHalsFound?.(kind);
      updateCountersUi();

      showCard({
        kind: 'fossil',
        word: info.name,
        sub: !isHuman ? 'Steingervingur!' : alreadyInBook ? 'Í safninu!' : 'Nýtt í safnið!',
        artHtml: FOSSIL_ART[kind] ?? '',
        hue: FOSSIL_HUES[kind] ?? '#f2b630',
        ms: 6500,
      });
      if (isHuman && !alreadyInBook) {
        setTimeout(() => {
          if (myEpoch === turnEpoch && isOpen && !disposed && !cardEl.hidden) flyStickerToBook(kind);
        }, 900);
      }

      if (isEgill) {
        await voices.sayPool('fossilNew', { bubble: true });
        if (myEpoch !== turnEpoch) return;
        await voices.say(`hals_fossil_${kind}`, { bubble: true, speaker: 'narrator' });
      } else if (avatar === 'kambedla') {
        await voices.sayPool('fossilKambedla', { bubble: true });
      } else if (avatar === 'sloedla') {
        await voices.sayPool('fossilSloedla', { bubble: true });
      } else {
        await voices.sayPool('fossilThor', { bubble: true });
      }
      if (myEpoch !== turnEpoch) return;
    }

    // Check any remaining shard on final square (e.g. after jump/special)
    for (const sq of outcome.shardsFound) {
      if (!shardsCollectedNow.has(sq)) {
        shardsCollectedNow.add(sq);
        await celebrateShard(sq, (prevState.collectedShards?.length ?? 0) + shardsCollectedNow.size, myEpoch);
        if (myEpoch !== turnEpoch) return;
      }
    }

    // 5. Commit New State & Sync Pawns
    state = nextState;
    valley.syncPawns(state.positions, state.shields);
    applyHeightAtmosphere();
    renderPlayers();
    updateCountersUi();
    saveProgress();

    // 6. Victory Check
    const share = offerFor(state.finds, isHuman && outcome.fossilKind, state.winner !== null, save?.getHals?.()?.found);
    if (share && !multi && computers.some(Boolean)) {
      await shareFossil(share, myEpoch);
      if (myEpoch !== turnEpoch) return;
    }
    if (state.winner !== null) {
      await voices.waitUntilQuiet();
      if (myEpoch !== turnEpoch) return;
      await playVictory(state.winner, myEpoch);
      return;
    }

    // 7. Occasional Race Excitement Comment (only on ordinary quiet landings so turns stay calm!)
    const hadBigEvent = Boolean(outcome.jump || outcome.special || outcome.fossilFound || outcome.shieldBlockedTail || outcome.shardsFound.length);
    if (isEgill && !hadBigEvent && !outcome.extraRoll && state.turnNumber - lastRaceCommentTurn >= 5) {
      const myPos = state.positions[0];
      const bestOther = Math.max(...state.positions.slice(1));
      const newLeader = myPos > bestOther ? 0 : bestOther > myPos ? 1 : -1;
      if (myPos >= 84) {
        lastRaceCommentTurn = state.turnNumber;
        await voices.sayPool('raceClose', { bubble: true });
      } else if (myPos === bestOther && myPos > 10) {
        lastRaceCommentTurn = state.turnNumber;
        await voices.sayPool('raceTie', { bubble: true });
      } else if (newLeader === 0 && prevLeader !== 0 && myPos > 14) {
        lastRaceCommentTurn = state.turnNumber;
        await voices.sayPool('raceLead', { bubble: true });
      }
      prevLeader = newLeader;
      if (myEpoch !== turnEpoch) return;
    }

      // Wait cleanly for ALL voices to finish + a calm settle beat before switching to the next player!
      await voices.waitUntilQuiet();
      if (myEpoch !== turnEpoch) return;
      camMode = 'close';
      await sleep(calm ? 160 : TURN_END_BEAT_MS);
      if (myEpoch !== turnEpoch) return;
      beginTurn({ extraRoll: outcome.extraRoll, myEpoch });
    } catch (err) {
      console.error('executeRoll recovery:', err);
      if (myEpoch !== turnEpoch || disposed) return;
      pawn?.setWalking?.(false);
      dalurAudio.endRide();
      valley?.clearRoutePreviews?.();
      activeDinoId = null;
      state = nextState;
      valley?.syncPawns?.(state.positions, state.shields);
      applyHeightAtmosphere();
      renderPlayers();
      updateCountersUi();
      saveProgress();
      camMode = 'close';
      if (state.winner !== null) await playVictory(state.winner, myEpoch);
      else beginTurn({ extraRoll: outcome.extraRoll, myEpoch });
    }
  }

  async function celebrateShard(square, totalCount, myEpoch) {
    await voices.waitUntilQuiet();
    if (myEpoch !== turnEpoch) return;
    const p = stonePosition(square);
    valley.collectShard(square);
    dalurAudio.cue('shard', { value: totalCount, pan: panOf(p) });
    sparkleBurst(world, p.clone().add(new THREE.Vector3(0, 0.8, 0.2)), { count: 30, duration: 1.6, size: 0.25, spread: 1.2 });
    starPipEls.forEach((el, i) => el.classList.toggle('on', i < totalCount));
    showCard({
      kind: 'shard',
      word: `Stjörnubrot ${totalCount}/3!`,
      sub: totalCount >= 3 ? 'Gullstjarnan skín!' : 'Frábært!',
      artHtml: SPECIAL_ICONS.shard,
      ms: 3400,
    });
    const pool = totalCount >= 3 ? 'shard3' : totalCount === 2 ? 'shard2' : 'shard1';
    await voices.sayPool(pool, { bubble: true });
    if (myEpoch !== turnEpoch) return;
  }

  async function beginTurn({ extraRoll = false, myEpoch = turnEpoch } = {}) {
    if (!state || state.winner !== null || myEpoch !== turnEpoch || !isOpen || disposed) return;
    const idx = state.turn;
    const avatar = roster[idx];
    const isAi = Boolean(computers[idx]);
    const isRem = isRemoteSeat(seats?.[idx]);
    renderPlayers();

    if (multi && fjolspil?.seats?.bySeat?.(idx)?.guestId) {
      await guestTurn(idx, myEpoch);
      return;
    }
    sendViews();

    if (isAi) {
      phase = 'computer';
      updateDock({ extraRoll });
      await voices.waitUntilQuiet();
      if (myEpoch !== turnEpoch || !isOpen) return;
      await sleep(calm ? 240 : THINK_MS);
      if (myEpoch !== turnEpoch || !isOpen) return;

      const turnPool = avatar === 'kambedla' ? 'turnKambedla' : avatar === 'sloedla' ? 'turnSloedla' : 'turnThor';
      if (state.turnNumber <= 2 && avatar === 'kambedla') {
        await voices.sayPool('kambedlaHello', { bubble: true });
        await sleep(calm ? 120 : 380);
      } else if (state.turnNumber % 3 === 1) {
        await voices.sayPool(turnPool, { bubble: true });
        await sleep(calm ? 120 : 380);
      }
      if (myEpoch !== turnEpoch || !isOpen) return;
      await executeRoll();
    } else if (isRem) {
      phase = 'remote';
      updateDock({ extraRoll });
      dalurAudio.cue('turn');
      sendViews();
    } else {
      phase = 'child';
      updateDock({ extraRoll });
      dalurAudio.cue('turn');
      armIdleTimers();
    }
  }

  async function playVictory(winnerIdx, myEpoch) {
    phase = 'win';
    clearIdleTimers();
    hideCard();
    updateDock();
    camMode = 'win';
    valley.triggerAllDinosCheer();
    sunFace?.hug?.();
    dalurAudio.cue('win');

    const topPos = stonePosition(GOAL);
    if (!calm) {
      for (let f = 0; f < 5; f++) {
        setTimeout(() => {
          if (myEpoch !== turnEpoch || disposed) return;
          const burstP = topPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 6, 2.2 + Math.random() * 2.5, (Math.random() - 0.5) * 2));
          sparks?.fireworks(burstP);
          sparks?.confetti(topPos.clone().add(new THREE.Vector3(0, 2.5, 0)));
          dalurAudio.cue('firework', { pan: panOf(burstP) });
        }, f * 480);
      }
    }

    const avatar = roster[winnerIdx] ?? 'egill';
    if (!computers[winnerIdx]) save?.addSticker?.('hals');
    const seat = seats?.[winnerIdx];
    const winnerName = seat?.name ?? NAMES[avatar] ?? avatar;
    winPicImg.src = PICTURES[avatar] ?? PICTURES.egill;
    winTitleEl.textContent = avatar === 'egill' ? 'Við unnum!' : `${winnerName} vann!`;

    const shardCount = state?.collectedShards?.length ?? 0;
    [...winStarsEl.children].forEach((el, i) => el.classList.toggle('earned', i < shardCount));

    winFindsEl.innerHTML = foundThisGame.map(kind =>
      `<span class="hd-sticker" style="--hue:${FOSSIL_HUES[kind] ?? '#f2b630'}" title="${FOSSIL_BY_ID[kind]?.name ?? kind}">${FOSSIL_ART[kind] ?? ''}</span>`
    ).join('');
    if (!foundThisGame.length) winFindsEl.textContent = 'Leitaðu að steinum með skel eða laufi næst!';

    confettiEl.innerHTML = calm ? '' : Array.from({ length: 34 }, (_, i) => {
      const colors = ['var(--gold)', 'var(--green)', 'var(--orange)', 'var(--sky)', 'var(--lilac)'];
      return `<i style="--x:${(i * 3.1 + 1) % 98}%;--c:${colors[i % colors.length]};--t:${2.6 + (i % 5) * 0.45}s;--d:${(i % 7) * 0.28}s;--a:${(i * 37) % 360}deg"></i>`;
    }).join('');

    sendViews();
    await sleep(calm ? 250 : 950);
    if (myEpoch !== turnEpoch || !isOpen) return;
    winEl.hidden = false;

    const winPool = avatar === 'egill' ? 'wonEgill'
      : avatar === 'kambedla' ? 'wonKambedla'
      : avatar === 'sloedla' ? 'wonSloedla'
      : 'wonThor';
    await voices.sayPool(winPool, { bubble: true, wait: true });
    if (myEpoch !== turnEpoch || !isOpen) return;
    if (avatar === 'egill') {
      await voices.say('hals_thor_you_won', { bubble: true, wait: true });
    }
  }

  // ---- Intro & Game Start / Resume ----
  async function playIntro(myEpoch) {
    phase = 'intro';
    skipBtn.hidden = false;
    updateDock();
    for (const id of INTRO_LINES) {
      if (myEpoch !== turnEpoch || !isOpen) return;
      await voices.say(id, { bubble: true, wait: true });
    }
    if (myEpoch !== turnEpoch || !isOpen) return;
    introDone = true;
    saveProgress({ intro: true });
    skipBtn.hidden = true;
    beginTurn({ myEpoch });
  }

  async function startGame(setup = { players: setupPlayers }, { skipIntro = false, forceIntro = false, saved = null, layout = null } = {}) {
    if (disposed) return;
    imprint?.close();
    const myEpoch = ++turnEpoch;
    setupBusy = true;
    try {
      await ensureWorld();
    } finally {
      setupBusy = false;
    }
    if (myEpoch !== turnEpoch || !isOpen || disposed) return;

    // Check intro status BEFORE saveProgress() writes anything!
    const keptMeta = readSavedPlay();
    const shouldPlayIntro = forceIntro || (!skipIntro && !saved && !introDone && !keptMeta.intro && !storyComplete(save?.get?.()));

    voices.stop();
    dalurAudio.cancelAction();
    sparks?.clear?.();
    resetTurnVisuals();
    clearIdleTimers();
    hideCard();
    setupEl.hidden = true;
    winEl.hidden = true;
    skipBtn.hidden = true;
    overviewUser = false;
    updateOverviewUi();
    panOffset.set(0, 0);
    userZoom = 1.0;

    const seated = fjolspil && Array.isArray(setup?.seats) ? setup.seats : null;
    multi = Boolean(seated);
    seatsOff?.();
    seatsOff = multi ? (fjolspil.seats?.onChange?.(seatsChanged) ?? null) : null;

    if (saved && validateGame(saved)) {
      state = saved;
      short = saved.short === true;
      seats = seated ?? saved.seats ?? null;
      const savedSetup = { players: saved.players, seats };
      roster = saved.roster?.length === saved.players ? [...saved.roster] : rosterOf(savedSetup);
      computers = saved.computers?.length === saved.players ? [...saved.computers] : computersOf(savedSetup);
      foundThisGame = [...(saved.foundFossils ?? [])];
      if (!multi) {
        setupPlayers = Number.isInteger(saved.setupPlayers)
          ? saved.setupPlayers
          : (saved.players === 2 && computers[1] ? 1 : saved.players);
      }
    } else {
      seats = seated ?? setup?.seats ?? null;
      roster = rosterOf(setup);
      computers = computersOf(setup);
      state = createGame({ players: roster.length, seats, random, layout, short });
      foundThisGame = [];
    }

    await valley.setRoster(roster);
    if (myEpoch !== turnEpoch || !isOpen || disposed) return;

    valley.setLayout(state.layout, {
      collectedShards: state.collectedShards,
      foundFossils: state.foundFossils,
    });
    valley.syncPawns(state.positions, state.shields);
    applyHeightAtmosphere();
    renderPlayers();
    updateCountersUi();
    saveProgress();
    sendViews();

    childHasRolledOnce = Boolean(saved);
    lastRaceCommentTurn = -99;
    prevLeader = -1;
    camMode = 'close';

    if (shouldPlayIntro) {
      await playIntro(myEpoch);
    } else {
      beginTurn({ myEpoch });
    }
  }

  function showSetup() {
    turnEpoch++;
    imprint?.close();
    voices.stop();
    dalurAudio.cancelAction();
    sparks?.clear?.();
    resetTurnVisuals();
    clearIdleTimers();
    hideCard();
    winEl.hidden = true;
    skipBtn.hidden = true;
    phase = 'setup';
    updateDock();

    const { game: saved } = readSavedPlay();
    const canResume = Boolean(saved && saved.winner === null);
    shortBtn.setAttribute('aria-pressed', String(short));
    $('.hd-subtitle').textContent = canResume && saved.short ? 'Stutt lota · Frá reit 51 með skjöld' : 'Fjalladalurinn · Nýtt fjall í hvert skipti!';
    resumeEl.hidden = !canResume;
    chooseEl.hidden = canResume;
    choiceBtns.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.players) === setupPlayers)));
    setupEl.hidden = false;
  }

  // ---- Wire Controls ----
  pressable?.(overviewBtn);
  pressable?.(hudCloseBtn);
  pressable?.(setupCloseBtn);
  pressable?.(winCloseBtn);
  pressable?.(mosiBtn);
  pressable?.(skipBtn);
  pressable?.(dieBtn);
  pressable?.(startBtn);
  pressable?.(continueBtn);
  pressable?.(freshBtn);
  pressable?.(multiBtn);
  pressable?.(winAgainBtn);

  overviewBtn.addEventListener('click', () => {
    dalurAudio.unlock();
    dalurAudio.cue('cameraWhoosh');
    overviewUser = !overviewUser;
    panOffset.set(0, 0);
    userZoom = 1.0;
    updateOverviewUi();
  });

  mosiBtn.addEventListener('click', () => {
    dalurAudio.unlock();
    voices.unlock();
    if (voices.speaking) return; // Never overwrite speech currently in progress!
    dalurAudio.cue('tap');
    if (phase === 'child') {
      voices.sayPool('mosiHelp', { bubble: true });
    }
  });

  skipBtn.addEventListener('click', () => {
    dalurAudio.unlock();
    voices.unlock();
    if (phase !== 'intro') return;
    const myEpoch = ++turnEpoch;
    introDone = true;
    saveProgress({ intro: true });
    voices.stop();
    skipBtn.hidden = true;
    beginTurn({ myEpoch });
  });

  dieBtn.addEventListener('click', () => {
    if (phase !== 'child') return;
    dalurAudio.unlock();
    voices.unlock();
    sparkle?.(dieBtn);
    executeRoll();
  });

  choiceBtns.forEach(btn => {
    pressable?.(btn);
    btn.addEventListener('click', () => {
      dalurAudio.unlock();
      voices.unlock();
      dalurAudio.cue('tap');
      setupPlayers = Number(btn.dataset.players) || 1;
      choiceBtns.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    });
  });

  startBtn.addEventListener('click', () => {
    if (setupBusy || !isOpen) return;
    dalurAudio.unlock();
    voices.unlock();
    dalurAudio.cue('tap');
    startGame({ players: setupPlayers });
  });

  continueBtn.addEventListener('click', resumeKept);
  async function resumeKept() {
    if (setupBusy || !isOpen) return;
    dalurAudio.unlock();
    voices.unlock();
    dalurAudio.cue('tap');
    const { game: saved } = readSavedPlay();
    if (!saved || saved.winner !== null) return showSetup();
    if (saved.seats && fjolspil?.resume) {
      setupBusy = true;
      const myEpoch = turnEpoch;
      try {
        await fjolspil.resume(saved.seats);
      } finally {
        setupBusy = false;
      }
      if (!isOpen || phase !== 'setup' || myEpoch !== turnEpoch) {
        if (!multi) fjolspil.closeGame?.();
        return;
      }
      const resumedSeats = fjolspil.seats?.list?.();
      if (!resumedSeats || resumedSeats.length !== saved.players) return;
      startGame({ seats: resumedSeats }, { saved, skipIntro: true });
      return;
    }
    return startGame({ players: setupPlayers }, { saved, skipIntro: true });
  }

  freshBtn.addEventListener('click', () => {
    dalurAudio.unlock();
    dalurAudio.cue('tap');
    try { save?.setHalsPlay?.({ game: null }); } catch {}
    showSetup();
  });

  multiBtn.addEventListener('click', async () => {
    if (!fjolspil?.openLobby || setupBusy || !isOpen) return;
    dalurAudio.unlock();
    voices.unlock();
    setupBusy = true;
    const myEpoch = turnEpoch;
    let opened = null;
    try {
      opened = await fjolspil.openLobby({ game: 'hals', ai: AI_SEAT });
    } finally {
      setupBusy = false;
    }
    if (!opened?.seats) return;
    if (!isOpen || phase !== 'setup' || myEpoch !== turnEpoch) {
      if (!multi) fjolspil.closeGame?.();
      return;
    }
    startGame({ seats: opened.seats }, { skipIntro: true });
  });

  winAgainBtn.addEventListener('click', () => {
    if (setupBusy || !isOpen) return;
    dalurAudio.unlock();
    voices.unlock();
    dalurAudio.cue('tap');
    const replaySetup = multi && fjolspil?.seats
      ? { seats: fjolspil.seats.list() }
      : seats
        ? { seats }
        : { players: setupPlayers };
    startGame(replaySetup, { skipIntro: true });
  });

  fjolspil?.onAct?.((seat, act) => {
    if (!multi || !isOpen || !state || seat >= state.players) return;
    if (act?.type === 'roll' && phase === 'remote' && seat === state.turn) {
      executeRoll();
    } else {
      sendView(seat);
    }
  });

  if (sharedRenderer) {
    for (const evType of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) {
      root.addEventListener(evType, e => {
        if (canvas && e.target === canvas) e.stopPropagation();
      }, { capture: true, ...(listenerOpts ?? {}) });
    }
  }

  function close() {
    if (!isOpen) return;
    imprint?.close();
    isOpen = false;
    phase = 'closed';
    turnEpoch++;
    cancelAnimationFrame(rafId);
    rafId = 0;
    clearIdleTimers();
    hideCard();
    resetTurnVisuals();
    sparks?.clear?.();
    voices.stop();
    dalurAudio.cancelAction();
    dalurAudio.setPaused(true);
    root.hidden = true;
    detachCanvas();
    if (multi) fjolspil?.closeGame?.();
    multi = false;
    seatsOff?.();
    seatsOff = null;
    onPause?.(false);
    onClose?.();
  }

  const requestClose = () => confirmExit(close);
  hudCloseBtn.addEventListener('click', requestClose);
  setupCloseBtn.addEventListener('click', requestClose);
  winCloseBtn.addEventListener('click', requestClose);

  doc.addEventListener?.('keydown', e => {
    if (!isOpen || e.key !== 'Escape') return;
    if (doc.getElementById?.('villa')?.hidden === false) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (onClose) requestClose();
    else showSetup();
  }, { capture: true, ...(listenerOpts ?? {}) });

  globalThis.window?.addEventListener('resize', () => { if (isOpen) resizeViewport(); }, listenerOpts);
  globalThis.window?.addEventListener('keydown', e => {
    if (!isOpen) return;
    const modalOpen = !setupEl.hidden || !winEl.hidden;
    if ((e.code === 'Space' || e.code === 'Enter') && phase === 'child' && !modalOpen) {
      e.preventDefault();
      dalurAudio.unlock();
      voices.unlock();
      executeRoll();
    } else if ((e.key === 'v' || e.key === 'V') && !modalOpen) {
      overviewBtn.click();
    }
  }, listenerOpts);

  async function open({ autostart = false, view = null, tutorial = false, resume = false } = {}) {
    if (disposed) return;
    if (isOpen && !view && !autostart && !tutorial) return;
    short = false;
    isOpen = true;
    root.hidden = false;
    root.classList.toggle('calm', calm);
    onPause?.(true);
    attachCanvas();
    if (look && renderer) renderer.toneMappingExposure = look.exposure;
    resizeViewport();
    dalurAudio.setPaused(false);
    dalurAudio.unlock();
    voices.unlock();
    cancelAnimationFrame(rafId);
    lastFrameTime = 0;
    rafId = requestAnimationFrame(tick);

    try {
      await ensureWorld();
    } catch (err) {
      console.error('Fjalladalurinn failed to load:', err);
      loadMsgEl.textContent = 'Tókst ekki að hlaða Fjalladalnum. Reyndu aftur.';
      return;
    }
    if (!isOpen || disposed) return;
    attachCanvas();
    if (look && renderer) renderer.toneMappingExposure = look.exposure;
    resizeViewport();

    // Deterministic lab views (?view=overview | race | special | win)
    if (view === 'overview' || view === 'race' || view === 'special' || view === 'win') {
      await startGame({ players: 1 }, { skipIntro: true, layout: DEFAULT_LAYOUT });
      if (!isOpen || disposed) return;
      if (view === 'overview') {
        overviewUser = true;
        updateOverviewUi();
      } else if (view === 'race') {
        const anchorSq = state.layout.dinos[1]?.neck?.from ?? 15;
        state.positions = [Math.max(2, anchorSq - 1), anchorSq];
        state.shields = [true, false];
        valley.syncPawns(state.positions, state.shields);
        renderPlayers();
      } else if (view === 'special') {
        const eggTile = state.layout.specialTiles.find(s => s.kind === 'gullegg') ?? state.layout.specialTiles[0];
        const firstShard = state.layout.starShards[0];
        state.positions = [eggTile.from, Math.max(2, eggTile.from - 5)];
        state.shields = [true, false];
        state.collectedShards = firstShard ? [firstShard] : [];
        valley.setLayout(state.layout, {
          collectedShards: state.collectedShards,
          foundFossils: state.foundFossils,
        });
        valley.syncPawns(state.positions, state.shields);
        valley.triggerSpecialProp(eggTile.from);
        camMode = 'special';
        renderPlayers();
        updateCountersUi();
        showCard({
          kind: eggTile.kind,
          word: eggTile.label,
          sub: eggTile.extraRoll ? `+${eggTile.boost} & Aukakast!` : `+${eggTile.boost} skref!`,
          artHtml: SPECIAL_ICONS[eggTile.kind] ?? '🥚',
          mark: `+${eggTile.boost}`,
          ms: 60000,
        });
      } else if (view === 'win') {
        state.positions = [GOAL, 82];
        state.collectedShards = [...state.layout.starShards];
        state.winner = 0;
        foundThisGame = ['ammonite', 'tooth'];
        valley.setLayout(state.layout, {
          collectedShards: state.collectedShards,
          foundFossils: state.foundFossils,
        });
        valley.syncPawns(state.positions, state.shields);
        renderPlayers();
        updateCountersUi();
        await playVictory(0, turnEpoch);
      }
      if (!isOpen || disposed) return;
      computeCameraGoal();
      camPos.copy(desiredPos);
      camTarget.copy(desiredTarget);
      camera.position.copy(camPos);
      camera.lookAt(camTarget);
      return;
    }

    if (tutorial && !storyComplete(save?.get?.())) {
      await startGame({ players: 1 }, { skipIntro: false, forceIntro: true });
    } else if (autostart) {
      await startGame({ players: setupPlayers }, { skipIntro: true });
    } else {
      showSetup();
      if (resume && !resumeEl.hidden) await resumeKept();
    }
  }

  return {
    open,
    close,
    prewarm() {
      if (disposed || valley || worldPromise) return;
      ensureWorld().catch(err => console.warn('[hals] prewarm skipped:', err));
    },
    start: (setup, opts) => startGame(setup, opts),
    roll(val) {
      if (!isOpen || !state || state.winner !== null) return Promise.resolve();
      if (phase === 'rolling' || phase === 'moving' || phase === 'intro' || phase === 'setup' || phase === 'closed') {
        return Promise.resolve();
      }
      const safeVal = val === undefined || val === null
        ? null
        : clamp(Math.round(Number(val)), 1, 6);
      return executeRoll(safeVal);
    },
    get isOpen() { return isOpen; },
    get phase() { return phase; },
    get game() { return state; },
    get world() { return world; },
    get valley() { return valley; },
    get muted() { return dalurAudio.muted; },
    set muted(v) { dalurAudio.mute(v); voices.muted = v; },
    get calm() { return calm; },
    set calm(v) {
      calm = Boolean(v);
      root.classList.toggle('calm', calm);
      if (sparks) sparks.calm = calm;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      close();
      ac?.abort();
      valley?.dispose();
      sparks?.dispose?.();
      world?.effects?.clear?.();
      sky?.dispose?.();
      depthShadow?.dispose?.();
      voices.dispose();
      dalurAudio.dispose();
      if (display?.dispose) display.dispose();
      else if (!sharedRenderer && renderer) renderer.dispose();
    },
  };
}

export { createHalsGame as createHalsDalurGame };

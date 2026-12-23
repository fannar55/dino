// Chapter 2: Boð til Uggeðlu (an invitation for Uggeðla). Since the split of 31 October 2026 the old chapter 2 is two chapters
// (docs/superpowers/specs/2026-10-31-kafli-2-bod-til-uggedlu-design.md): this one is the way to Uggeðla, the Fen part is chapter 3
// (kafli3.js). Scenes 1 and 2 of the old chapter are kept as they were (docs/superpowers/specs/2026-10-21-kafli-2-bod-til-thorsedlu-
// design.md): from Kambeðla's fern glade Mosi and Egill ride out of the forest and down the Fenjaslóð, and count Þórseðla's ten
// water-filled footprints in the mud, one to ten. They follow the trail to a great lake.
//   3. Mosi spots the island. A colourful sail rises out of the reed ("a boat!"), and a head comes up with a fish.
//      It is Uggeðla, fishing. Her place goes onto the book's map from her head.
//   4. the fishing (kafli2-fishing.js): the child taps five big fish, and leaves the small ones.
//   5. the invitation to the Star Festival, and her star, rising from the top of her sail.
//   6. the ferry: Egill floats from the bank onto her back while Mosi swims with just his head above the surface,
//      owner's chat on the way (the tail splash, Þórseðla's head over the trees).
//   7. the hummocks: Egill floats back into Mosi's saddle, she tells of the berries and swims off, and the picture goes into the book,
//      which opens on her new card and turns to the map. The script ends there, and the page shows "Áfram" into chapter 3.
// An idle child (who taps nothing) is through in about seven minutes (the limit is 450 s).
//
// Three places (engine/locations.js), in metres at real size (STYLE.md section 3): Mosi 8.5 m nose to tail, Kambeðla 7 m, Uggeðla
// 14 m, Egill 1.1 m tall. Headings are degrees, 0 facing +X and 90 facing +Z. The late morning sun (engine/looks.js: lateMorning)
// comes from heading 150 at 26 degrees, a little lower than chapter 1's.
//   burknalaut  Kambeðla's fern glade, chapter 1's own (its layout and its shots, so it grows as the child left it), where chapter 1
//               ended: Mosi on its north-east side facing her across it, Egill in the saddle on his back, her plates alight.
//   fenjaslod   the trail out of the forest and down into the Fen, with Þórseðla's ten footprints in the mud.
//   siki        the lake, Uggeðla's reed bed, and the island with its berry bushes.
// The trail's pieces live in kafli2-trail.js and the lake in kafli2-siki.js. The Fen continues in chapter 3.
import * as THREE from 'three';
import { inviteGame } from './game-invitations.js';
import { askFriend, canAskFriend, friendLine, remembers } from '../engine/friends/story.js';
import { FERRY, ferryCheckpoint } from '../engine/save.js';
import { titleOf } from '../engine/book/story-titles.js';
import { chapter as kafli1, onBone, POINTS } from './kafli1.js';
import { bringClearingToLife } from './kafli1-touch.js';
import { befriend, expressionKinds } from './kafli1-friend.js';
import { starKinds } from './kafli1-star.js';
import { createSaddle, ride, floatTo, floatDown } from '../engine/riding.js';
import { createMudPrints } from '../world/props/mud-prints.js'; // (the warm-up's throwaways)
import { createCritters, critterKinds } from '../world/critters/critters.js';
import { lakeFish } from '../world/critters/lake-fish.js';
import { fetchLife } from '../world/forest/life.js';
import {
  TRAIL_PATH, TRAIL_PRINTS, TRAIL_BARE, PRINT_SIZE, RIDE_POINTS, TRAIL_ON, RIDE_CAMERA, PRINT_ANIMALS, mosiAt, printsLow, printShot,
  printFollow, arriveOnTheTrail, countPrints,
} from './kafli2-trail.js';
import {
  SIKI_LAYOUT, SIKI_SHOTS, SIKI_WALK, MOSI_BANK, EGILL_BANK, UGGEDLA_REED, THORSEDLA_FAR, FERRY_LINE, HUMMOCK, arriveInSiki,
} from './kafli2-siki.js';
import { fishing, littleLeap } from './kafli2-fishing.js';
import { riseSail, headUpWithFish, swimAlong, tailSplash, createBackSeat, restoreFerry, SINK } from './kafli2-uggedla.js';
import { sparkleBurst, sparkleKinds } from '../world/props/sparkles.js'; // (the warm-up's throwaways)
import { createBerryBushes } from '../world/props/berries.js'; // (the warm-up's throwaways)
import { addPlateGlow } from '../engine/plate-glow.js';
import { mapMoment } from '../engine/scene/map-moment-scene.js';
import { ringsFor } from '../engine/neck-ride.js';
import { swimAcross, underWater, fishingGuest, passenger, wet, wave, bigStep, revealGiant, aboveTheTrees, crossingKinds } from './kafli2-swim.js';
import { lightSail, waterStar, goldTrail, dragonfly, lightKinds } from './kafli2-lights.js';
import { fenTouch, shoal, shoalKinds } from './kafli2-touch.js';
import { leafWarm } from './kafli3-thorsedla.js';
import { standIns } from '../engine/stand-ins.js';
import { printBanks } from './kafli2-banks.js';

// ---------------------------------------------------------------------------------------------
// Burknalautin, the fern glade: chapter 1's

const GLADE = kafli1.locations.burknalaut;
const MOSI_GLADE = GLADE.layout.actors.mosi; // facing Kambeðla across the glade, as chapter 1 ends
const KAMBEDLA_GLADE = GLADE.layout.actors.kambedla;
// Egill's footprint in the grass and the ferns is a boy's, as in chapter 1 (world/forest/forest.js: footprintScale).
const EGILL_FOOTPRINT = 0.3;

// Scene 1: out of the glade the way they came, up the path to the north-east (chapter 1's), and a tap on Kambeðla's middle.
const GLADE_EXIT = [[6.6, -6.2], [10.5, -8.7], [15, -10.5]];
const KAMBEDLA_TAP = 'kambedla';

const GLADE_SHOTS = {
  // Scene 1: the two of them and Kambeðla across the glade, her plates alight, Egill in the saddle on Mosi's back; from the side
  // the sun lights them both from, as chapter 1's invitation is.
  glade_leaving: { position: [7.8, 1.4, 7.4], target: [0.2, 2.2, 0.0], fov: 54 },
};

// ---------------------------------------------------------------------------------------------
// Fenjaslóðin, the trail: out of the forest and down into the Fen. North is -Z, east +X; the late morning sun stands in the
// west-south-west. The path runs from the glade's side in the north-west down to the Fen in the south-east; from its middle on
// the forest turns into fen over ten metres (world/forest/biome.js: blend), so the walk reads as one walk, not a cut, and the
// ground falls gently toward the Fen. Low mist lies over the fen half. Task 4 lays Þórseðla's ten prints in the mud of the path.

const TRAIL_DIR = [0.83, 0.55]; // the way down the trail, toward the Fen (unit)
// Seconds into the ride down the trail when the forest's wind cross-fades to the Fen's water (engine/audio/sfx.js): Mosi is 4.4 m on,
// where the forest begins to turn into fen (the layout's blend), and the water is all there by the first print.
const FEN_SOUNDS_IN = 4;
const TRAIL_DROP = 0.05; // m the ground falls each metre down the trail

/** Where a path is halfway along it, and the points `width` metres before and after that along it: the blend's ends. */
function blendAcross(path, width) {
  const legs = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1]));
  let left = legs.reduce((a, b) => a + b, 0) / 2;
  let i = 0;
  while (left > legs[i]) left -= legs[i++];
  const [ax, az] = path[i], [bx, bz] = path[i + 1];
  const dx = (bx - ax) / legs[i], dz = (bz - az) / legs[i];
  const mx = ax + dx * left, mz = az + dz * left;
  return { from: [mx - (dx * width) / 2, mz - (dz * width) / 2], to: [mx + (dx * width) / 2, mz + (dz * width) / 2] };
}

const TRAIL_SHOTS = {
  trail_wide: { position: [-18.5, 2.85, -11.5], target: [5, 1.1, 4], fov: 50 },
  trail_follow: { position: [8.5, 1.2, 6.5], target: [-3, 1.6, -1], fov: 46 },
  print_close: { position: [2.2, 0.68, 3.9], target: [7.5, -0.34, 4.8], fov: 50 },
  trail_fog: { position: [6, 1.1, 1.5], target: [18, 0.2, 13], fov: 48 },
  trail_portrait: { position: [6.5, 0.95, 6.8], target: [-1, 2.4, -1], fov: 36 },
  trail_end: { position: [24, 0.35, 9], target: [4, 1.6, 1.5], fov: 48 },
};

// ---------------------------------------------------------------------------------------------
// The lines: every line the script says, each read from its own recording in the kafli2 set
// (remake/assets/audio/kafli2/lines-source.json and lines.json), with the words it is recorded with.

const WORDS = {
  // 1. Leaving the glade
  k2_mosi_next: 'Næst er það Þórseðla, stærsti vinur minn. Hann er svo hár að hann bítur trjátoppana!',
  k2_egill_print: 'Ég gæti sofið í þessu spori!',
  k2_egill_fish: 'Þessi er næstum jafn stór og ég!',
  k2_egill_spark: 'Þarna glitrar einn!',
  k2_egill_splash: 'Ha ha! Æ, Mosi!',
  k2_egill_byeboat: 'Bless, bátur!',
  k2_egill_bigger: 'Stærri en þú?',
  k2_mosi_muchbigger: 'Miklu stærri. Þú sérð!',
  k2_mosi_map_trail: 'Nú förum við út úr skóginum, niður Fenjaslóðina og alla leið að Feninu, til Þórseðlu.',
  k2_kambedla_bye: 'Góða ferð!',
  // 2. The footprints in the mud, counted one to ten
  k2_mosi_prints: 'Sjáðu! Fótspor Þórseðlu. Þau eru risastór!',
  k2_mosi_count: 'Teljum þau!',
  k2_mosi_1: 'Eitt!',
  k2_mosi_2: 'Tvö!',
  k2_mosi_3: 'Þrjú!',
  k2_mosi_4: 'Fjögur!',
  k2_mosi_5: 'Fimm!',
  k2_mosi_6: 'Sex!',
  k2_mosi_7: 'Sjö!',
  k2_mosi_8: 'Átta!',
  k2_mosi_9: 'Níu!',
  k2_mosi_10: 'Tíu!',
  k2_mosi_tenprints: 'Tíu fótspor! Hann hlýtur að vera rétt hjá.',
  k2_mosi_hint_print: 'Hvað með næsta spor? Pikkaðu á það!',
  k2_mosi_nextprint: 'Næsta er þarna!',
  // 3. The island, the sail, and Uggeðla
  k2_mosi_flooded: 'Sjáðu eyjuna þarna úti, Egill! Þangað þurfum við að komast!',
  k2_egill_across: 'Hvernig komumst við yfir?',
  k2_mosi_deep: 'Hér er svo djúpt að ég þarf að synda. Þá fer hnakkurinn á kaf!',
  k2_mosi_boat: 'Sjáðu, Egill! Bátur! Með stóru, litríku segli!',
  k2_egill_helloboat: 'Halló, bátur!',
  k2_mosi_notboat: 'Þetta er enginn bátur… þetta er Uggeðla!',
  k2_uggedla_hello: 'Bátur? Ha ha ha! Halló, Mosi. Ég er að veiða.',
// 4. Fishing at the lake. Egill
  k2_uggedla_help: 'En fiskarnir eru svo snöggir í dag. Viltu hjálpa mér, Egill? Pikkaðu á stóru fiskana þegar þeir stökkva!',
  k2_mosi_einn: 'Einn!',
  k2_mosi_tveir: 'Tveir!',
  k2_mosi_thrir: 'Þrír!',
  k2_mosi_fjorir: 'Fjórir!',
  k2_uggedla_small: 'Nei, hann er of lítill. Hann má stækka!',
  k2_mosi_hint_fish: 'Bíddu eftir stórum fiski… og pikkaðu!',
  k2_uggedla_thanks: 'Fimm fiskar! Takk, Egill. Þú ert frábær veiðimaður!',
  // 5. The invitation and her star
  k2_mosi_invite_ugg: 'Uggeðla, viltu koma á Stjörnuhátíðina í kvöld?',
  k2_uggedla_accept: 'Stjörnuhátíð! Já, ég kem! Og ég skal ferja alla gestina yfir vatnið!',
  k2_mosi_second: 'Sjáðu, Egill! Önnur stjarnan!',
  // 6. The ferry: Egill on her back, the chat on the way
  k2_uggedla_aboard: 'Og ég byrja á þér, Egill! Upp á bakið! Hér siturðu hátt og þurrt.',
  k2_mosi_brrr: 'Brrr! Vatnið er svo blautt!',
  k2_uggedla_wet: 'Vatn er alltaf blautt, Mosi!',
  k2_egill_sail: 'Af hverju ertu með svona stórt segl?',
  k2_uggedla_sail: 'Svo allir sjái mig langt að. Meira að segja þeir sem halda að ég sé bátur!',
  k2_mosi_onlyabit: 'Ég hélt það bara pínulitla stund…',
  k2_uggedla_tail: 'Og sjáðu, ég syndi með halanum, eins og fiskur!',
  k2_mosi_wetter: 'Hei! Nú er ég ennþá blautari!',
  k2_egill_head: 'Sjáðu! Höfuðið á Þórseðlu, uppi yfir trjánum!',
  // 7. The hummocks, and the book
  k2_uggedla_berries: 'Hér eru þúfurnar. Þórseðla heyrir ekki í litlum röddum. En hann elskar rauðu berin!',
  k2_mosi_thanks_ugg: 'Takk, Uggeðla! Sjáumst í kvöld!',
  k2_mosi_two: 'Tvær komnar. Og nú vitum við hvert við förum næst!',
  // The book's map: a tap on the marker of a place found or done, and Mosi says its name and one sentence (an empty slot is silent)
  k2_mosi_map_fen: 'Fenið! Þar eru tjarnir, sef og froskar.',
  k2_mosi_map_kambedla: 'Kambeðla! Plöturnar hennar lýsa eins og ljósker.',
  k2_mosi_map_thorsedla: 'Þórseðla! Hann er hæstur af öllum vinum mínum.',
  k2_mosi_map_sloedla: 'Slóeðla! Henni finnst gott að vaða í vatninu.',
  k2_mosi_map_flugedla: 'Flugeðla! Hún situr hátt uppi á gamla trénu.',
  k2_mosi_map_uggedla: 'Uggeðla! Hún felur sig í sefinu, en seglið sést alltaf.',
};

// ---------------------------------------------------------------------------------------------
// The scenes, in turn. `c` holds the cast and what the scenes share.

function* story(s, c) {
  if (c.resume) {
    yield* returnToLake(s, c);
    if (c.resume === 'invite') {
      yield* islandFarewell(s, c);
      return;
    }
  } else {
    yield* leaving(s, c);
    yield* footprints(s, c);
    yield* intoSiki(s, c);
    yield* theLake(s, c);
    yield* fishingScene(s, c);
    yield* theInvitation(s, c);
  }
  yield* theFerry(s, c);
  yield* theHummocks(s, c);
}

function* returnToLake(s, c) {
  const { mosi, egill } = c;
  const landed = c.resume === 'invite';
  yield s.goTo('siki', { fade: 0 });
  arriveInSiki(s, c);
  s.releaseLocation?.('burknalaut');
  const { position, heading } = landed ? HUMMOCK : MOSI_BANK;
  mosi.place(position[0], position[2], heading);
  restoreFerry(c, landed ? FERRY_LINE : null);
  if (landed) {
    mark(c, 7);
    c.land = true;
    revealGiant(c);
    c.friend?.stop();
    c.friend = null;
  } else {
    c.riding.stop();
    c.riding = null;
    egill.place(EGILL_BANK.position[0], EGILL_BANK.position[2], EGILL_BANK.heading);
    egill.raw.play('idle', { fade: 0 });
    c.sail = lightSail(c);
    c.sail?.clear();
  }
  yield s.camera.cut(landed ? 'siki_hummocks' : 'siki_two_shot', { check: false });
  yield s.fade(0, .8);
}

// The trail fades to black and opens on the headland overlooking the lake (scenes 3–7).
function* intoSiki(s, c) {
  yield* goTo(s, c, 'siki', () => arriveInSiki(s, c));
  s.releaseLocation?.('fenjaslod');
}

// ---------------------------------------------------------------------------------------------
// Where things are on her: points that follow her wherever she is (her root is under the water, as deep as she lies or swims)
const SAIL_TAP = { actor: 'uggedla', part: 'feet', offset: [-0.6, 6.4, 0], local: true }; // the middle of the part of her sail that shows over the reed
const SAIL_TOP = { actor: 'uggedla', part: 'feet', offset: [0.2, 7.35, 0], local: true }; // just over the top of her sail (7.27 m over her feet)
const SAIL_SECONDS = 4.5; // the sail takes its time: it is the "boat" joke

// 3. Mosi shows Egill the island they must reach. Egill asks how they are to get across. A big,
// colourful sail rises out of the reed on the other side, slowly, like a boat's: "Bátur!" Egill says hello to it. It turns, and her
// head comes up out of the water with a fish in her jaws, which she swallows: no boat, but Uggeðla, who is fishing. Her place goes onto the
// book's map from where her head is on the screen. A tap on the sail in the reed is a discovery for the ferry ticket.
function* theLake(s, c) {
  mark(c, 3);
  const { mosi, egill, world } = c;
  yield mosi.walkTo(SIKI_WALK.slice(1), { speed: 1.2 });
  yield mosi.turnTo(MOSI_BANK.heading, { rate: 40 });
  yield s.camera.cut('siki_lake');
  if (!c.reduced) {
    const view = SIKI_SHOTS.siki_lake;
    s.camera.move({ ...view, label: 'siki_lake', target: [20.1, 0, 19.8], fov: 54 }, { duration: 4.7 });
  }
  if (!s.seeking) s.journal.seen('k2-island');
  yield* say(s, c, 'mosi', 'k2_mosi_flooded');
  yield s.camera.cut('siki_flooded');
  yield* say(s, c, 'egill', 'k2_egill_across');
  yield* say(s, c, 'mosi', 'k2_mosi_deep');
  // Stay close to the reeds as the sail rises. The same framing works in landscape and portrait.
  yield s.camera.cut('siki_portrait');
  yield mosi.lookAt(SAIL_TAP, { weight: 0.7, maxPitch: 40 });
  yield egill.lookAt(SAIL_TAP, { weight: 0.7, maxPitch: 40 });
  const stopTaps = sailTaps(s, c);
  try {
    const rising = s.after(0, () => riseSail(s, c, { seconds: SAIL_SECONDS }));
    if (!c.reduced) s.camera.move({
      label: 'Halló, bátur!', position: [-1.95, 1.2, 6.55], target: [10.1, 2.39, 8.61], fov: 34,
    }, { duration: 4.2 });
    yield s.wait(0.8);
    yield* say(s, c, 'mosi', 'k2_mosi_boat');
    const spread = world.forest?.touch?.reeds;
    if (spread && !c.reduced) c.animate({
      duration: 5.6,
      step(age) {
        const k = THREE.MathUtils.smoothstep(age, 0, .92) * (1 - THREE.MathUtils.smoothstep(age, 2.8, 5.6));
        spread.value = k * (1.08 + .12 * Math.sin(age * 5.8));
      },
      end() { spread.value = 0; },
    }, 'reeds');
    yield* say(s, c, 'egill', 'k2_egill_helloboat');
    yield rising;
  } finally {
    stopTaps();
  }
  s.sfx('sailCall');
  yield s.wait(0.54);
  yield s.camera.cut('siki_hello');
  s.after(1.43, () => {
    const p = c.uggedla.raw.headPosition(new THREE.Vector3());
    wet(c, p, 1.24);
    c.mosi.raw.blink();
    c.startled = s.time;
  });
  const head = s.after(0, () => headUpWithFish(s, c));
  yield s.wait(HEAD_UP_SEES);
  yield mosi.lookAt('uggedla.head', { weight: 0.8, maxPitch: 45 });
  yield egill.lookAt('uggedla.head', { weight: 0.8, maxPitch: 45 });
  yield* say(s, c, 'mosi', 'k2_mosi_notboat');
  yield head;
  yield* say(s, c, 'uggedla', 'k2_uggedla_hello');
  s.place('uggedla', screenOf(world, c.uggedla.raw.headPosition(new THREE.Vector3()))); // her marker flies from her head into the book
  s.sfx('mapMark');
  yield mosi.lookAt(null);
  yield egill.lookAt(null);
}
const HEAD_UP_SEES = 2.2; // s into her head coming up (it breaks the water at about 1.4 s) that Mosi sees who it is

/** The mysterious sail is already a find before the ferryman reveals herself. */
function sailTaps(s, c) {
  const { world } = c;
  let n = 0;
  s.target('sail', { point: SAIL_TAP, radius: 2.4 });
  const unhear = s.onTap('sail', () => {
    s.sfx('flower');
    c.discover?.('sail', world.resolvePoint(SAIL_TAP, new THREE.Vector3()));
    sparkleBurst(world, world.resolvePoint(SAIL_TAP, new THREE.Vector3()), { count: 40, size: 0.32, spread: 2.4, duration: 1.4, seed: `sail ${n++}` });
  });
  return () => { unhear(); s.target('sail', null); };
}

/** Where a point is on the screen, in CSS pixels ({ x, y }), for a marker to fly from; the middle of the screen when it is behind us. */
function screenOf(world, point) {
  const box = world.renderer?.domElement?.getBoundingClientRect?.();
  if (!box) return null;
  world.camera.updateMatrixWorld();
  const p = point.clone().project(world.camera);
  if (p.z >= 1) return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  return { x: box.left + ((p.x + 1) / 2) * box.width, y: box.top + ((1 - p.y) / 2) * box.height };
}

// 4. The fishing: from the bank across the channel, still, with Uggeðla in the water in the middle and Mosi and Egill on the bank. Egill
// floats down off Mosi to stand by the water's edge; she asks him to tap the big fish when they jump, he taps five, and she thanks him
// (kafli2-fishing.js). She got up in scene 3.
function* fishingScene(s, c) {
  mark(c, 4);
  const { mosi, egill } = c;
  yield s.camera.cut('siki_fishing');
  c.sail = lightSail(c);
  c.shoal = shoal(c);
  c.guest = fishingGuest(c);
  yield mosi.lookAt('uggedla.head', { weight: 0.7 });
  const down = floatDown(egill.raw, c.saddle, [EGILL_BANK.position[0], EGILL_BANK.position[2]], { duration: 1.8, heading: EGILL_BANK.heading });
  c.riding = null;
  try {
    const withQuestions = canAskFriend(s, c);
    if (!withQuestions) yield* say(s, c, 'uggedla', 'k2_uggedla_help');
    yield down;
    yield egill.lookAt('uggedla.head', { weight: 0.7, maxPitch: 40 });
    if (withQuestions) {
      yield* askFriend(s, c, 'uggedla', { react: (id, phase) => askAtTheLake(s, c, id, phase) });
      yield* say(s, c, 'uggedla', 'k2_uggedla_help');
    }
    yield* fishing(s, c);
    c.shoal?.stop();
    c.shoal = null;
    yield* say(s, c, 'uggedla', 'k2_uggedla_thanks');
  } finally {
    c.guest?.stop();
    c.guest = null;
  }
  yield mosi.lookAt(null);
  yield egill.lookAt(null);
}

// Show the animal Egill is asking about. A hop or a ripple here leaves
// the corresponding discovery for the child to make with a real tap.
function* askAtTheLake(s, c, id, phase) {
  const { guest, egill, uggedla, reduced } = c;
  const little = id === 'uggedla_fish';
  const secret = { label: 'Leyndarmálið', position: [-4.65, 1.25, 4.89], target: [4.5, 2.01, 4.15], fov: 39 };
  const waterside = { label: 'Litlu fiskarnir', position: [1.05, 2.7, 5.08], target: [5.7, .56, 2.28], fov: 41 };
  if (phase === 'ask') {
    if (little) {
      const fish = c.shoal?.fish.find(f => f.visible);
      if (fish) egill.lookAt(fish.point, { weight: .85, maxPitch: 40 });
    } else if (id === 'uggedla_seat') {
      egill.lookAt('uggedla.head', { weight: .7, maxPitch: 40 });
      if (!reduced) yield s.camera.cut(secret, { check: false });
    } else if (guest) {
      const at = guest.frog.position;
      egill.lookAt(at, { weight: .83, maxPitch: 40 });
      if (!reduced) yield s.camera.cut({
        label: 'Litli farþeginn', position: [at.x - 1.53, 1.02, at.z + 1.59],
        target: [at.x, at.y + .32, at.z], fov: 36,
      }, { check: false });
      guest.hop();
      s.sfx('frog');
    }
  } else if (phase === 'answer') {
    if (id === 'uggedla_frog' && !reduced) yield s.camera.cut(secret);
    if (little && !reduced && c.shoal) yield s.camera.cut(waterside);
    egill.lookAt('uggedla.head', { weight: .7, maxPitch: 40 });
    uggedla.lookAt(id === 'uggedla_seat' ? 'mosi.head' : 'egill.head', { weight: .67, maxPitch: 33 });
    if (id === 'uggedla_seat') uggedla.raw.blink?.();
    // Keep the water in frame and follow a real fish through "Sjáðu".
    if (little) s.after(2.42, () => {
      // Pick whichever has swum into the middle of the frame on this play.
      const distance = f => (f.point.x - 5.7) ** 2 + (f.point.z - 2.28) ** 2;
      const fish = c.shoal?.fish.filter(f => f.visible).sort((a, b) => distance(a) - distance(b))[0];
      if (!fish) return;
      uggedla.lookAt(fish.point, { weight: .68, maxPitch: 34 });
      egill.lookAt(fish.point, { weight: .85, maxPitch: 40 });
      fish.dart = s.time;
      wave(c, fish.point, .66);
      // Follow the ripple, not the dart. Settle before the fishing targets appear.
      if (!reduced) {
        const end = littleLeap(c, fish.point);
        s.camera.move({
          ...waterside, target: [5.7, .38, THREE.MathUtils.clamp(end.z, 1.1, 3.56)], fov: 34,
        }, { duration: 2.1 });
        s.after(1.13, () => { wave(c, end, .52); });
      }
      s.sfx('fish', { part: 'out' });
    });
  } else {
    uggedla.lookAt(null);
    egill.lookAt(null);
    if (!reduced) yield s.camera.cut('siki_fishing');
  }
}

// 5. The invitation and her star: Mosi asks her to the Star Festival in the evening, she says yes and will ferry all the guests over the
// lake, and a star rises from the top of her sail and waits for a tap (8 s at most, as in chapters 1 and 3), "the second star".
function* theInvitation(s, c) {
  mark(c, 5);
  const { mosi, egill, world } = c;
  yield s.camera.cut('siki_two_shot');
  yield mosi.lookAt('uggedla.head', { weight: 0.8, maxPitch: 40 });
  yield egill.lookAt('uggedla.head', { weight: 0.8, maxPitch: 40 });
  yield* say(s, c, 'mosi', 'k2_mosi_invite_ugg');
  yield* say(s, c, 'uggedla', 'k2_uggedla_accept');
  // her sail against the sky, and the star rises from its top
  yield s.camera.cut('siki_star');
  yield mosi.lookAt(SAIL_TOP, { weight: 0.7, maxAngle: 60, maxPitch: 45 });
  yield egill.lookAt(SAIL_TOP, { weight: 0.8, maxAngle: 60, maxPitch: 50 });
  world.music?.setLevel?.(0.38, 0.32);
  yield s.wait(0.38);
  s.sfx('waterStar');
  c.sail?.pulse();
  yield s.wait(0.27);
  if (!c.replay && !s.seeking) s.journal.seen(FERRY.invitation);
  const star = s.star('k2_uggedla', SAIL_TOP, waterStar(c));
  yield s.wait(1.75);
  world.music?.setLevel?.(1, 1.24);
  yield* say(s, c, 'mosi', 'k2_mosi_second');
  yield star;
  c.sail?.clear();
  yield mosi.lookAt(null);
  yield egill.lookAt(null);
}

// The bank is his last foothold. Watch the saddle disappear before the dry rider and the
// swimming Mosi share a shot. The passage and the conversation must both finish before landfall.
function* theFerry(s, c) {
  mark(c, 6);
  const { mosi, egill, uggedla } = c;
  if (!c.resume) yield s.camera.cut('siki_two_shot');
  yield* say(s, c, 'uggedla', 'k2_uggedla_aboard');
  const seat = c.backSeat = createBackSeat(uggedla);
  yield mosi.lookAt(null);
  yield egill.lookAt(null);
  yield floatTo(egill.raw, seat, { duration: 3 });
  c.riding = ride(egill.raw, seat, { settle: 0 });
  // Ease off the saddle and follow his snout as he swims past the bank. A
  // fixed aim would lose him at the left edge half way through his line.
  const entry = SIKI_SHOTS.ferry_dive, from = new THREE.Vector3(...entry.target);
  yield s.camera.cut({ ...entry, label: 'ferry_dive', target: out => {
    mosi.raw.headPosition(out);
    if (c.reduced) return out.set(7.45, 1.17, 1.86);
    const follow = THREE.MathUtils.smoothstep(c.mosiSink ?? 0, 0.09, 3.84);
    out.x += 0.76;
    out.y = 1.12;
    return out.lerp(from, 1 - follow);
  } });
  c.friend?.stop();
  c.friend = null;
  const swim = s.after(0, () => swimAlong(s, c, FERRY_LINE, { speed: 1.25 }));
  c.crossing = s.after(0, () => swimAcross(c));
  yield* ferryChat(s, c);
  yield swim;
}

function* ferryChat(s, c) {
  const { mosi } = c;
  const tailReady = s.after(0, () => s.wait(27.5));
  yield s.wait(4.55);
  yield mosi.lookAt('uggedla.head', { weight: 0.35, maxPitch: 18 });
  yield* say(s, c, 'mosi', 'k2_mosi_brrr');
  yield s.camera.cut('ferry_front');
  yield* say(s, c, 'uggedla', 'k2_uggedla_wet');
  if (!c.reduced && c.world.forest?.water) {
    yield s.camera.cut('ferry_below');
    const lift = underWater(c);
    try { yield s.wait(3.1); } finally { lift(); }
    yield s.camera.cut('ferry_pair');
  } else yield s.wait(1.1);
  yield* say(s, c, 'egill', 'k2_egill_sail');
  yield s.wait(0.52);
  if (!c.reduced) yield s.camera.cut('ferry_lake');
  yield* say(s, c, 'uggedla', 'k2_uggedla_sail');
  yield s.wait(0.48);
  if (!c.reduced) yield s.camera.cut('ferry_pair');
  yield* say(s, c, 'mosi', 'k2_mosi_onlyabit');
  yield tailReady;
  yield s.camera.cut('ferry_side');
  const saying = s.after(0, () => say(s, c, 'uggedla', 'k2_uggedla_tail'));
  yield s.wait(Math.max(0.3, s.lineDuration('k2_uggedla_tail') - 0.85));
  const splash = s.after(0, () => tailSplash(s, c, 'mosi.head'));
  yield saying;
  yield mosi.lookAt(null);
  const seat = canAskFriend(s, c) && remembers(s, 'uggedla_frog');
  // Keep the lens aboard the moving swimmer. The croak leads our eyes down
  // to the nose. Both horns stay in reach if the child moves the passenger.
  let croak = Infinity;
  if (seat && !c.reduced) {
    const guest = SIKI_SHOTS.ferry_guest;
    const eyes = { ...guest.target, offset: [1.85, 4.85, 0] };
    yield s.camera.cut({
      ...guest, label: 'ferry_guest', fov: 34,
      target: out => {
        eyes.offset[1] = 4.85 + .48 * THREE.MathUtils.smoothstep(s.time - croak, 0, 1.6);
        return c.world.resolvePoint(eyes, out);
      },
    });
  } else yield s.camera.cut('ferry_guest');
  const visitor = passenger(c, { nose: seat });
  try {
    yield s.wait(0.38);
    if (seat) {
      yield* friendLine(s, 'fq_egill_seat');
      yield* friendLine(s, 'fq_mosi_seat');
    } else yield* say(s, c, 'mosi', 'k2_mosi_wetter');
    yield s.wait(0.23);
    croak = s.time;
    visitor.croak();
    yield s.wait(0.55);
    if (seat) yield* friendLine(s, 'fq_mosi_nose');
    else yield* say(s, c, 'egill', 'k2_egill_splash', { hold: .1 });
    yield s.wait(0.84);
    yield splash;
  } finally { visitor.stop(); }
  c.crossed?.();
  revealGiant(c);
  bigStep(c, true);
  yield s.camera.cut('ferry_back');
  aboveTheTrees(c);
  yield s.wait(1.12);
  yield* say(s, c, 'egill', 'k2_egill_head');
}

// 7. He climbs out first. Only then can Egill sit in the saddle again.
const OFF_SPEED = 1.7;
const TO_THE_MAP = 1.2;
const OFF = [[40.1, 21.8], [39.3, 17.9], [38.2, 14.2], [36.9, 11.2], [35.4, 8.3], [33.6, 5.5]];
function* theHummocks(s, c) {
  mark(c, 7);
  const { mosi, egill } = c;
  yield s.camera.cut('siki_hummocks');
  c.sail?.stop();
  c.sail = null;
  c.land = true;
  yield c.crossing;
  s.sfx('travelReply', { place: 'lake' });
  mosi.turnTo(HUMMOCK.heading, { rate: 60 }); // to face her across the pool, as Egill floats to him and she speaks
  yield floatTo(egill.raw, c.saddle, { duration: 2.6 });
  c.riding = ride(egill.raw, c.saddle, { settle: 0 });
  c.backSeat = null;
  // The ticket's ferry-crossed cue happens out on the water. Only here is
  // everyone safely ashore and Egill back on Mosi's saddle.
  if (!c.replay && !s.seeking) s.journal.seen(FERRY.landed);
  yield* islandFarewell(s, c);
}

function* islandFarewell(s, c) {
  const { uggedla, world } = c;
  yield* say(s, c, 'uggedla', 'k2_uggedla_berries');
  const answered = () => { if (!c.replay && !s.seeking) s.journal.seen(FERRY.answered); };
  yield* inviteGame(s, c, 'veiddu', { onChoice: answered });
  if (!world.gameInvite) answered();
  // As Mosi thanks her she sets off across the lake with her sail low.
  const off = s.after(0, () => swimAlong(s, c, OFF, { speed: OFF_SPEED, sink: SINK.low, then: 'idle' }));
  yield* say(s, c, 'mosi', 'k2_mosi_thanks_ugg');
  c.egill.lookAt('uggedla.head', { weight: .7, maxAngle: 55 });
  if (!c.reduced) {
    // Same height as the first sight of her sail, from the opposite bank.
    const boat = { label: 'Bless, bátur!', position: [46, 1.15, 13], target: [39, .87, 21], fov: 37 };
    yield s.camera.cut(boat);
    s.camera.move({ ...boat, target: [38.5, .82, 14.35] }, { duration: 4.85 });
  }
  yield* say(s, c, 'egill', 'k2_egill_byeboat', { hold: .1, listen: false });
  if (!c.reduced && c.uggedlaRig) c.uggedlaRig.waveAt = c.uggedlaRig.t;
  c.egill.lookAt(null);
  yield s.until(() => off.done || outOfView(world, uggedla.raw));
  off.cancel();
  uggedla.raw.root.visible = false;
  // into the book
  s.fade(0.45, 1.6);
  s.journal.open('dinosaurs', { nod: 'uggedla' });
  s.after(TO_THE_MAP, () => {
    const card = world.page?.querySelector?.('.card');
    if (s.journal.isOpen && s.journal.tab === 'dinosaurs' && (!card || card.hidden)) s.journal.open('map');
  });
  yield* say(s, c, 'mosi', 'k2_mosi_two');
}

const _outPoints = Array.from({ length: 5 }, () => new THREE.Vector3());
/** Is all of her out of the picture: her head, her hips, the end of her tail and the top of her sail (past the edge of the frame, or behind us)? */
function outOfView(world, her) {
  world.camera.updateMatrixWorld();
  her.headPosition(_outPoints[0]);
  her.model.getObjectByName('Hips').getWorldPosition(_outPoints[1]);
  her.model.getObjectByName('Tail6').getWorldPosition(_outPoints[2]);
  world.resolvePoint(SAIL_TOP, _outPoints[3]);
  _outPoints[4].copy(her.root.position);
  for (let i = 0; i < 5; i++) {
    const p = _outPoints[i].project(world.camera);
    if (!(p.z >= 1 || Math.abs(p.x) > 1.1 || Math.abs(p.y) > 1.1)) return false;
  }
  return true;
}

// 1. Leaving the glade: Mosi says who is next, the map slides up over the game and draws the way ahead (the trail, and across the Fen to
// Þórseðla's pool) while he says where they are going, Kambeðla's plates blink goodbye (a tap on her: "Góða ferð!"), and they go.
function* leaving(s, c) {
  mark(c, 1);
  const { mosi, egill, kambedla } = c;
  s.target('kambedla', { point: KAMBEDLA_TAP, radius: 1.6 });
  let bye = null;
  const unhear = s.onTap('kambedla', () => { bye ??= s.after(0, () => goodbye(s, c)); });
  let going = null;
  try {
    yield mosi.lookAt('kambedla.head', { weight: 0.7 });
    yield egill.lookAt('kambedla.head', { weight: 0.7, maxPitch: 40 });
    yield kambedla.lookAt('mosi.head', { weight: 0.6 });
    // Let an early goodbye keep the group shot. Otherwise come alongside
    // the saddle and follow Egill's gaze over Mosi's horns, without giving
    // away the giant on the far shore.
    const saddle = { label: 'Stærri en þú?', position: [5.9, 2.01, 5.2], target: [2.65, 3.35, -2.24], fov: 27, soft: 11.5 }; // past Mosi's tail
    let closer = false;
    const near = !c.reduced && s.after(1.5, function* () {
      if (bye) return;
      closer = true;
      yield s.camera.move({ ...saddle, soft: 0 }, { duration: 5.55 });
      yield s.camera.move(saddle, { duration: 1.5 }); // there: only the focus is pulled now, for in the wide view the grass on both sides of the cut costs too much
    });
    yield* say(s, c, 'mosi', 'k2_mosi_next');
    yield egill.lookAt('mosi.head', { weight: 0.6, maxPitch: 30 });
    yield* say(s, c, 'egill', 'k2_egill_bigger');
    // Let Mosi finish before following Egill's gaze. His eye would
    // otherwise slip behind his own caption on the way up.
    yield* say(s, c, 'mosi', 'k2_mosi_muchbigger');
    if (closer) {
      near.cancel(); // the lines may be skipped before the camera is there
      egill.lookAt([0, 12, -2.3], { weight: .76, maxPitch: 30 });
      yield s.camera.move({ ...saddle, label: 'Miklu stærri', target: [1.54, 4.78, -2.36], fov: 31 }, { duration: 1.75 });
      egill.lookAt('mosi.head', { weight: .6, maxPitch: 30 });
      yield s.camera.cut('glade_leaving');
    }
    // The map slides up (nothing is cut: Mosi and Egill keep their looks, and Kambeðla can still be tapped behind it), draws the Fenjaslóð
    // and the way across the Fen while Mosi says where they are going, and slides away. His line goes through the chapter's own say, so
    // `c.saying` counts it and her goodbye waits for it.
    yield* mapMoment(s, c, { pieces: ['b', 'c'], line: 'k2_mosi_map_trail', speak: (speaker, id) => say(s, c, speaker, id) });
    // They go: Mosi turns to the path out of the glade, her plates blink goodbye, and the camera pans after them.
    yield mosi.lookAt(null);
    yield egill.lookAt(null);
    going = mosi.walkTo(GLADE_EXIT, { speed: 1.0, turnRate: 55 });
    s.after(0.4, () => blinkGoodbye(s, c));
    yield s.wait(1.2);
    s.camera.lookAt('mosi.head', { duration: 6 });
    yield s.wait(5.5);
  } finally {
    s.target('kambedla', null);
    unhear();
  }
  if (bye) yield bye; // her goodbye is said before the fade
  c.leavingWalk = going;
}

/** Kambeðla's goodbye, from a tap on her: her plates blink and she says it, when no one else is speaking. */
function* goodbye(s, c) {
  s.after(0, () => blinkGoodbye(s, c));
  yield s.until(() => !c.saying);
  yield* say(s, c, 'kambedla', 'k2_kambedla_bye');
}

/** Her plates blink twice, all at once: goodbye. */
function* blinkGoodbye(s, c) {
  for (let i = 0; i < 2; i++) {
    yield c.glow.setAll(0.15, { duration: 0.22 });
    yield c.glow.setAll(1, { duration: 0.3 });
    yield s.wait(0.15);
  }
}

// 2. The footprints in the mud: down out of the forest into the mist, and the child counts Þórseðla's ten prints, one to ten.
function* footprints(s, c) {
  mark(c, 2);
  const { mosi, egill } = c;
  yield* goTo(s, c, 'fenjaslod', () => arriveOnTheTrail(s, c));
  s.releaseLocation?.('burknalaut');
  // The ride down: the forest turns to fen, the prints come into view in the mud ahead, and Mosi stops by the first.
  const first = mosiAt(0);
  const ride = mosi.walkTo([...RIDE_POINTS, [first.x, first.z]], { speed: 1.1 });
  s.camera.follow('mosi', RIDE_CAMERA);
  s.after(FEN_SOUNDS_IN, () => s.sfx('fen')); // the forest's wind gives way to the Fen's water as the trees turn to fen
  yield s.wait(7);
  yield ride;
  // all ten down the trail ahead, into the mist
  yield mosi.turnTo(first.heading, { rate: 40 });
  yield s.camera.cut(printsLow(c));
  yield egill.lookAt(c.prints.targets[2].point, { weight: 0.6, maxPitch: 40 });
  yield mosi.lookAt(c.prints.targets[0].point, { weight: 0.8, maxPitch: 40 });
  yield* say(s, c, 'mosi', 'k2_mosi_prints');
  yield* say(s, c, 'egill', 'k2_egill_print', { hold: .24 });
  mosi.raw.nod?.();
  yield s.camera.cut(printShot(c, 0));
  c.focus = 0; // the print the camera looks at, as it follows Mosi from print to print
  s.camera.follow('mosi', printFollow(c));
  yield egill.lookAt(c.prints.targets[0].point, { weight: 0.7, maxPitch: 45 });
  yield* say(s, c, 'mosi', 'k2_mosi_count');
  yield* countPrints(s, c);
  yield s.camera.cut({ label: 'Sporin tíu', aerial: true, position: [12, 19, 16], target: [14.5, 0, 7.6], fov: 53 });
  goldTrail(c);
  yield mosi.lookAt(null);
  yield egill.lookAt(null);
  yield* say(s, c, 'mosi', 'k2_mosi_tenprints');
  // and on down the trail, toward the Fen (the walk goes on while the chapter's picture fades out)
  c.trailWalk = mosi.walkTo(TRAIL_ON, { speed: 1.2 });
  s.camera.follow('mosi', RIDE_CAMERA);
  yield s.wait(3);
}

/**
 * Fade to another place, set it up while the screen is black, and fade in (as chapter 1 does). What the setting up returns, a
 * promise or nothing, holds the black until it settles (s.goTo's hold). (The
 * script resumes before s.goTo's own task in the frame the place is there, as a task that starts another always does, so the
 * hold is asked after the setting up.)
 */
function* goTo(s, c, name, setUp) {
  let holding = null;
  const going = s.goTo(name, { hold: () => holding });
  yield s.until(() => c.world.location === name);
  holding = setUp() ?? null;
  yield going;
}

/** A line, one voice at a time: `c.saying` counts the lines under way, so a goodbye or a remark can wait for quiet. */
function* say(s, c, speaker, id, options) {
  c.saying = (c.saying ?? 0) + 1;
  try {
    yield s.say(speaker, id, options);
  } finally {
    c.saying--;
  }
}

// ---------------------------------------------------------------------------------------------
// Helpers

/** Note when a scene starts (world.chapterTimeline, for captures and probes). */
function mark(c, scene) {
  c.scene = scene;
  c.world.chapterTimeline?.push({ scene, at: c.s.time });
}

// ---------------------------------------------------------------------------------------------

export const chapter = {
  id: 'kafli2',
  title: titleOf('kafli2'),
  next: 'kafli3', // Boð til Þórseðlu: the Fen, from the hummocks (kafli3.js)
  look: 'kafli2Clear',
  softFocus: true, // the background of a close shot is out of focus (`soft` in the shots)
  savings: true, // engine/savings.js
  // Its own song, "Dino Trail" (assets/audio/kafli2/theme.json, read by main.js as the page loads: engine/audio/theme.js); its effects
  // are tuned to its key (B-flat pentatonic for now: the owner picks B-flat or E-flat as do), and the forest dances on every second of its 133.3
  // beats a minute (theme.json danceBeats). Chapter 3 plays the same song.
  theme: 'kafli2/theme.json',
  start: 'burknalaut',
  locations: {
    burknalaut: {
      layout: GLADE.layout,
      shots: { ...GLADE.shots, ...GLADE_SHOTS },
      warmUp: ['glade_leaving'],
    },
    fenjaslod: {
      layout: {
        seed: 11,
        lush: true,
        groundPieces: true,
        clearing: { center: [0, 0], radius: 14 },
        forestEdge: 20,
        path: TRAIL_PATH,
        biome: 'fen',
        blend: blendAcross(TRAIL_PATH, 10), // forest before the path's middle, fen after it
        lift: (x, z) => -TRAIL_DROP * Math.max(-60, Math.min(60, x * TRAIL_DIR[0] + z * TRAIL_DIR[1])), // down toward the Fen
        mist: [{ center: [17, 10], radius: 14, height: 1.0 }],
        leafShadows: true,
        actors: { mosi: { position: [0, 0, 0], heading: 34 } },
        prints: TRAIL_PRINTS, // Þórseðla's ten footprints (world/props/mud-prints.js): not the forest's, it reads no `prints`
        shore: printBanks(TRAIL_PRINTS),
        keepOut: TRAIL_BARE, // but it keeps its grass and plants out of them
      },
      shots: TRAIL_SHOTS,
      warmUp: ['trail_wide', 'trail_fog'],
    },
    siki: {
      layout: SIKI_LAYOUT,
      shots: SIKI_SHOTS,
      warmUp: ['siki_arrive', 'siki_lake', 'siki_sail', 'siki_hummocks'],
    },
  },
  // The order they are made in is the order they are updated in (main.js's updateActors puts those that something else moves after the
  // rest, in this order): Uggeðla, who is moved by her rig (kafli2-uggedla.js), comes before Egill, who rides her in the ferry, so that
  // he sits where she is in the same frame.
  actors: {
    mosi: { url: '../assets/characters/mosi.glb', ...MOSI_GLADE },
    // Síkið's two, hidden until the scene comes there (the script hides them as it starts): where Síkið has them
    uggedla: { url: '../assets/characters/spinosaurus.glb', ...UGGEDLA_REED },
    thorsedla: { url: '../assets/characters/brontosaurus.glb', ...THORSEDLA_FAR },
    egill: { url: '../assets/characters/egill.glb', ...MOSI_GLADE }, // on Mosi's back: the script seats him in the saddle
    kambedla: { url: '../assets/characters/stegosaurus.glb', ...KAMBEDLA_GLADE },
  },
  // Caption names; the colour is the dark tone of each character's main hue (STYLE.md section 3).
  cast: {
    mosi: { name: 'Mosi', colour: '#4f5433' },
    egill: { name: 'Egill', colour: '#355774' },
    kambedla: { name: 'Kambeðla', colour: '#5d4370' },
    uggedla: { name: 'Uggeðla', colour: '#2f6a65' }, // the dark tone of her teal (FRIENDS' #47908a)
  },
  lines: Object.fromEntries(Object.entries(WORDS).map(([id, text]) => [id, { text, audio: id }])),
  // The camera shows this shot while the start button waits: the glade as chapter 1 left it.
  startShot: 'glade_leaving',
  // The trail and then Síkið are built once the start button shows, a slice at a time, and kept, hidden (engine/locations.js: prepare;
  // main.js): the script's first fade from black waits for the trail, and the change of place to either waits for its build.
  prepare: ['fenjaslod', 'siki'],
  // The first animal the chapter puts in the book (the dragonfly over the trail's third print): main.js shows its card's drawing once
  // where nobody sees a frame stall, so its flight into the book is not the first drawing with the hand-drawn filter.
  firstFind: 'dragonfly',

  /**
   * What the chapter draws once where nobody sees a frame stall (engine/warm-up.js): behind the start button, and again under the
   * black as it comes to a place. `place` is the place it is drawn for (main.js), and each place brings what shows there first, so
   * each black waits for its own: the glade, where the chapter starts, only the actors, so the start button waits for no more than
   * the glade shows; the trail a print with its water, its digit up and a splash, and its animals; Síkið a berry bush with a bunch
   * picked (the hummocks' bushes). No place (null): all of it.
   */
  warmUp(world, { place = null } = {}) {
    const actors = [...world.actors.values()].map(actor => actor.root);
    const shots = ['glade_leaving'];
    if (place === 'burknalaut') return { objects: actors, shots, dispose() {} };
    const ground = (x, z) => [x, world.heightAt(x, z), z];
    const objects = [...actors], throwaways = [];
    const keep = (made, object) => { objects.push(object); throwaways.push(made); };
    if (place !== 'siki') {
      const prints = createMudPrints(world, { prints: [{ position: [0, 0.5], heading: 0 }], size: PRINT_SIZE });
      prints.count(0);
      prints.splash(0);
      keep(prints, prints.group);
      const critters = createCritters(world, {
        spots: PRINT_ANIMALS.map(({ kind }, i) => ({ name: `warm-up-${kind}`, kind, position: ground(i * 0.6 - 2, 1.5), heading: 0 })),
      });
      keep(critters, critters.group);
    }
    if (place === null || place === 'siki') {
      // the fish she holds in her jaws (hidden until she has one): its material is drawn here, not for the first time as she lifts her head
      const held = world.chapterState?.uggedlaRig?.fish.group;
      if (held) objects.push(held);
      // a burst of glints, as the fishing's big fish and the tail's spray draw them (their shader is one)
      const glints = sparkleBurst(world, new THREE.Vector3(...ground(1, 2)), { count: 4, seed: 'warm-up' });
      throwaways.push({ dispose: () => glints.cancel() });
      // a red and a blue bush, as many as Síkið has (their shader is one a number of bushes: the Fen's warm-up does the same)
      const berries = createBerryBushes(world, { bushes: [{ kind: 'red', count: 1 }, { kind: 'red', count: 1 }, { kind: 'blue', count: 1 }].map((b, i) => ({ ...b, position: ground(2 + i, 2) })) });
      keep(berries, berries.group);
    }
    return {
      objects, shots,
      dispose() {
        for (const made of throwaways) made.dispose();
      },
    };
  },
  /**
   * What the story makes along the way, on the trail and in Síkið, drawn once while the start button waits (main.js: warmTheRest):
   * Mosi's face as it moves, the sparkles, the gold trail and her sail's lights, the crossing, the star, Þórseðla's leaves, the
   * animals in the prints and the fish she holds (her rig is made as the story comes to her). The trail and Síkið are built after this,
   * with the frogs, the turtles and the flyers the glade has not: their models are fetched meanwhile, not waited for.
   */
  things: async world => {
    fetchLife(world);
    return standIns(world, [
      ...expressionKinds(world.actors.get('mosi')), ...sparkleKinds(world), ...lightKinds(world), ...crossingKinds(world), ...shoalKinds(),
      ...starKinds(), leafWarm(world), lakeFish(world, 'gullfiskur', 1, world.q?.name === 'high'),
      ...await critterKinds(world, PRINT_ANIMALS.map(animal => animal.kind)),
    ]);
  },
  shots: {}, // every shot belongs to a place: chapter.locations[name].shots

  // The script: a generator that yields what it waits for (remake/engine/scene/scheduler.js).
  *script(s) {
    const mosi = s.actor('mosi');
    const egill = s.actor('egill');
    const kambedla = s.actor('kambedla');
    const uggedla = s.actor('uggedla');
    const thorsedla = s.actor('thorsedla');
    const world = mosi.raw.world;
    world.chapterTimeline = [];
    uggedla.raw.root.visible = thorsedla.raw.root.visible = false; // they wait for Síkið (arriveInSiki)
    egill.raw.footprintScale = EGILL_FOOTPRINT;
    const c = { s, world, mosi, egill, kambedla, uggedla, thorsedla, talking: false, saying: 0, printLog: [] };
    const stars = s.journal.stars;
    c.resume = ferryCheckpoint({ stars, seen: Object.values(FERRY).filter(id => s.journal.hasSeen(id)) });
    c.replay = stars.includes('k2_uggedla') && !c.resume;
    c.say = (speaker, id, options) => say(s, c, speaker, id, options); // for the trail's pieces
    c.ring = ringsFor(world, { most: 3 }); // the script's rings on the water (Þórseðla's falling leaves, in Síkið)
    c.counted = k => {
      s.sfx('pearl', { index: k, pan: (k % 2 ? 1 : -1) * 0.3 });
      if (k === 2) dragonfly(c);
      if (k === 4) bigStep(c);
      if (k === 9) { mosi.raw.blink(); egill.raw.blink(); }
    };
    world.chapterState = c; // what the scenes share, for captures and probes
    // As chapter 1 ended: Egill in the saddle on Mosi's back and Kambeðla's plates all alight.
    c.saddle = createSaddle(mosi.raw);
    c.saddle.show();
    c.riding = ride(egill.raw, c.saddle, { settle: 0 });
    c.glow = world.effects.add(addPlateGlow(kambedla.raw));
    c.glow.setAll(1, { duration: 0 });
    yield s.camera.cut('glade_leaving');
    yield s.ready(); // the start button; immediate in captures
    // What main.js readies once the start button shows, for a child who tapped before it got there: the trail, built (it is drawn
    // as the scene comes there, under that black). The black holds for it, its star breathing (main.js). A capture (seeking) waits
    // for nothing, so its frames stay where they were: it builds the trail as it goes there.
    if (!s.seeking && !c.resume) {
      // a trail whose build failed: main.js has said so, and the change of place to it builds it again (locations.js drops it)
      yield s.prepare('fenjaslod').catch(() => {});
    }
    c.reduced = world.reduced ?? (world.params?.get('motion') === '0' || world.params?.get('reduced') === '1' ||
      Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches));
    const stopTouches = bringClearingToLife(c);
    const stopFen = fenTouch(c);
    c.friend = befriend(c, {
      horn: onBone(mosi.raw, ...POINTS.mosiHorn), other: onBone(mosi.raw, 'Head', [-0.113, 0.331, 0.889]),
      nose: onBone(mosi.raw, ...POINTS.mosiNose), brow: onBone(mosi.raw, 'Head', [0.16, 0.39, 0.32]),
      tail: onBone(mosi.raw, 'Tail5', [0, 0, 0]),
    });
    try {
      if (!c.resume) {
        s.sfx('forest');
        yield s.fade(0, 0.8);
      }
      yield* story(s, c);
    } finally {
      c.friend?.stop();
      c.sail?.stop();
      stopFen();
      world.music?.setLevel?.(1, 0.4);
      stopTouches();
    }
  },
};

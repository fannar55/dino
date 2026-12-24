// Þórseðla og minnsta ljósið. The original Fen is also chapter four's departure point.
// A second forest, Þokudalur, lets her leave the pool and carry the last firefly home.
//
// The pieces of the chapter's part are in kafli3-thorsedla.js (Þórseðla's life, her head coming down, the lift and the slide),
// kafli3-fen.js (critters and berries), kafli3-island.js (landfall, touch and the star), kafli3-lookout.js
// and kafli3-glass.js (the far friends and the telescope). The k2_* and k3_* lines share assets/audio/kafli2/.
//
// Metres at real size (STYLE.md section 3): Mosi 8.5 m nose to tail, Þórseðla 22 m with her
// head 8.3 to 9 m up, Egill 1.1 m tall. Headings are degrees, 0 facing +X and 90 facing +Z. The late morning sun
// (engine/looks.js: lateMorning) comes from heading 150 at 26 degrees, a little lower than chapter 1's.
//   fen   the Fen: pools, a slow channel, hummocks and swamp trees, Þórseðla standing in the shallow water. The chapter starts here,
//         so it is built before the start button, and the start button waits in front of its reveal.
// Actors are global: each is where the chapter's script puts it.
import { bringClearingToLife } from './kafli1-touch.js';
import { snailTrail } from './kafli1-fx.js';
import { visitorKinds } from './kafli1-visitors.js';
import { starKinds } from './kafli1-star.js';
import { waterKinds } from './kafli2-swim.js';
import { landKinds } from './kafli3-land.js';
import { paintKinds } from './kafli3-paint.js';
import { glassKinds } from './kafli3-glass.js';
import { fireflyKinds } from './kafli3-fireflies.js';
import { inviteGame } from './game-invitations.js';
import { titleOf } from '../engine/book/story-titles.js';
import { askFriend, canAskFriend, remembers } from '../engine/friends/story.js';
import { VALLEY, visitValley, resumeValley, checkpoint, helpFirefly } from './kafli3-valley.js';
import { lookoutBanks } from './kafli3-banks.js';
import { islandTouch, islandKinds, landfall, stomp, breath, scent } from './kafli3-island.js';
import { storyLamps } from '../engine/lamps.js';
import { standIns } from '../engine/stand-ins.js';
import { createSaddle, ride, floatDown } from '../engine/riding.js';
import { preloadSamples } from '../engine/audio/sfx.js';
import { createBasket } from '../world/props/basket.js';
import { tracksInSoil, printKinds } from '../world/props/footprints.js';
import { reedKinds } from '../world/props/far-friends.js';
import { createCritters, critterKinds } from '../world/critters/critters.js';
import { createBerryBushes } from '../world/props/berries.js';
import { BERRY_BUSHES, FRUIT_SIZE, FEN_CRITTERS, fenAnimals, berryBushes, pickBerries, holdUpBasket, eatFromBasket } from './kafli3-fen.js';
import { farFriends, haze, hazeUp, lookDown, findFriends } from './kafli3-lookout.js';
import { ringsFor } from '../engine/neck-ride.js';
import {
  thorsedlaLife, headDown, liftUp, slideDown, leafWarm, firstLeaf, faceInView, tailSwish, tapOnHer, LOOKOUT_HEAD, HEAD_DOWN_CAMERA, LIFT_CAMERA, MOSI_HEAD,
} from './kafli3-thorsedla.js';

export { LOOKOUT_HEAD }; // where Egill's head is at the top of the lift (kafli3-thorsedla.js)
export { EGILL_PICKS }; // where Egill stands for the berry search (the tests look from behind him, as fen_pick does)
export { GRAMEDLA_FAR }; // where Grameðla stands far off (the tests hold it to the way the book's map has her)

// Egill's footprint in the grass and the ferns is a boy's, as in chapter 1 (world/forest/forest.js: footprintScale).
const EGILL_FOOTPRINT = 0.3;

// ---------------------------------------------------------------------------------------------
// Fenið, the Fen: open water and golden reed with groves of swamp conifers, at real size. Þórseðla stands in the shallow pool p1
// facing east, toward the two swamp conifers she bites the tops of; when her head comes down (lowerHead) it reaches the bank
// where Egill holds up the berries. Mosi stands on a dry hummock south of her head, with the pool p4 behind him, and the berry
// hummocks are east of him. The channel winds from the north-west out to the far treeline in the south-east, north of her
// pool. The three far friends (Task 5) are only places here, out in the open fen where the lookout on her head sees them.

// Þórseðla: where she stands (her root, between her four feet) and points along her 22 m from her tail to where her head comes down.
const THORSEDLA = { position: [-2, 0, -9], heading: 0 };
const MOSI_FEN = { position: [8, 0, -3.5], heading: -125 }; // on his dry hummock, facing her head
// Egill meets her face on the hummock under her two conifers, a step in front of where it comes down (her lowered head reaches x
// 6.0 to 7.3 m, along her middle): the planner and the mist keep this spot clear, and the scenes bring him here before headDown.
const EGILL_FEN = { position: [7.8, 0, -9.0], heading: 180 };
const alongHer = metres => {
  const h = (THORSEDLA.heading * Math.PI) / 180;
  return { position: [THORSEDLA.position[0] + Math.cos(h) * metres, 0, THORSEDLA.position[2] + Math.sin(h) * metres] };
};

// The far friends' places, out in the open Fen where the lookout on her head sees them (and the planner keeps the sight lines to
// them clear of tall plants, from `lookout`): Slóeðla in the far pool p5, Flugeðla on the white snag, Uggeðla in the reed by the
// channel. Uggeðla's line from Egill's head passes through the south-east conifer's crown: the search sees her from its camera
// instead (kafli2-lookout.js), as moving her would re-deal 75 to 127 of the Fen's plants.
const FEN_FAR = { sloedla: [-70, -38], flugedla: [-52, -88], uggedla: [78, 40] };
// Grameðla, seen once after the third find and not found (she comes in a later chapter): at the edge of the forest beyond the Fen,
// 144 m west of the lookout and 5 m in front of the far treeline (150 m round the Fen's middle), toward where the book's map has her
// beyond the mountains (engine/book/map-page.js: the map's Fen is the Fen's own ground, north up, about 3.9 px a metre, and her slot
// lies west by north of Þórseðla's, 192 degrees). Here, 206 degrees from the search camera, is the nearest gap that way between
// the Fen's conifers wide enough for all 12 m of her side-on, their crowns as full as a lush place has them (tests/far-trees.test.mjs). She is not in the layout's farFriends: the planner keeps tall plants out
// of their sight lines, and one more would re-deal the Fen's plants.
const GRAMEDLA_FAR = [-127.1, -69.5];

const FEN_WATER = {
  lake: true,
  pools: [
    { center: [-3.5, -9], radius: 7, depth: 0.6 }, // p1: Þórseðla's pool, deep enough to cover her feet past the ankles
    { center: [-15, 7], radius: 6, depth: 0.35 }, // p2: south-west, toward the sun
    { center: [-27, -9], radius: 5.5, depth: 0.35 }, // p3: west
    { center: [10, 9], radius: 4.5, depth: 0.35 }, // p4: behind Mosi, seen past him from the north-west
    { center: [-70, -38], radius: 7, depth: 0.35 }, // p5: far out, where Slóeðla wades (Task 5)
    // The open crossing is behind the landing. The pools and the white tree are on the island.
    { center: [78, 50], radius: 61, depth: 5.2 },
    { center: [7, 85], radius: 56, depth: 4.1 },
  ],
  channel: {
    line: [[-150, -105], [-95, -70], [-58, -48], [-34, -30], [-16, -20], [-8, -15.5], [4, -17], [22, -14], [32, 2], [43, 16]],
    width: 4, depth: 0.5,
  },
};

// Scenes 3 to 5. Mosi comes into the Fen from the trail's end (FEN_ENTRY) along its path to his hummock while the camera rises over
// the Fen (REVEAL_SECONDS: the move needs 12 s at the director's limits). Egill floats down to the bank on Mosi's right to call
// up to her (EGILL_CALLS, facing her head), goes to the berry hummocks (EGILL_PICKS, facing the bushes), and then to where her face
// comes down (EGILL_FEN), always on dry ground.
const FEN_ENTRY = { position: [21, 0, 10], heading: -136.6 };
const FEN_ARRIVAL = [[16, 5.4], [12, 1.5], [9.4, -1.8], [MOSI_FEN.position[0], MOSI_FEN.position[2]]];
const REVEAL_SECONDS = 12.5;
const EGILL_CALLS = { position: [11.2, 0, -4.6], heading: -130 };
const EGILL_PICKS = { position: [12.4, 0, -8.4], heading: 0 };
const EGILL_PICKS_WAY = [[11.6, -6.6], [EGILL_PICKS.position[0], EGILL_PICKS.position[2]]];
const EGILL_FEN_WAY = [[10.4, -8.7], [EGILL_FEN.position[0], EGILL_FEN.position[2]]];
const HER_HEAD = { actor: 'thorsedla', part: 'head' };
const HER_MIDDLE = 'thorsedla';
const EGILL_HEAD = 'egill.head';
// A close shot's `soft` is where the fen behind goes out of focus: past everybody in the shot, tail and all, and in none where there is
// something to look for or tap far off, the star or the sun's face (chapters/kafli1.js has the same rule).
const FEN_SHOTS = {
  // Back across the water to the reed, then turn toward the sound of her foot.
  fen_reveal: { position: [14.2, 6.51, 4.3], target: [35.5, 1.65, 17.8], fov: 38 },
  fen_drops: { position: [15.8, 3.75, 14.8], target: [19.94, 2.97, 8.86], fov: 43 },
  fen_step: { position: [6, 0.73, 4], target: [-3.6, 0.5, -9], fov: 44 },
  fen_eyes: { position: { actor: 'thorsedla', part: 'feet', offset: [9.63, 1.76, -2.1] }, target: [7.07, 1.01, -9], fov: 44, soft: 12.5 },
  fen_ride: { aerial: true, position: { actor: 'egill', part: 'feet', offset: [-3.8, 1.43, 5.21] }, target: 'egill', fov: 35 },
  fen_reveal_end: { position: [6, 3.8, 13], target: [-3.6, 2.6, -9], fov: 44 },
  // From below: her feet in the water like trunks, her head up in the swamp conifers.
  fen_thorsedla_low: { position: [-2.5, 0.45, 0.2], target: [1.5, 3.4, -9.5], fov: 56 },
  // Scene 5: her head down by Egill, Mosi beside them, the pool p4 behind Mosi.
  fen_two_shot: { position: [0, 1.4, 1.5], target: [5, 1.3, -8], fov: 46 },
  // Kept for the planting (Task 2 planned the Fen round it: changing it re-deals plants), unused; use fen_shoulder.
  fen_head_down: { position: [7.8, 1.25, -8.2], target: [3.6, 1.6, -9.2], fov: 40 },
  // Scene 4, as her head comes down: over Egill's right shoulder, from behind him on the hummock between her two conifers, looking up
  // to where her face comes down: where the camera that follows him then (HEAD_DOWN_CAMERA) stands, wherever he stands, so that it
  // takes over without a move.
  fen_shoulder: {
    position: { actor: 'egill', part: 'feet', offset: HEAD_DOWN_CAMERA.offset, local: true },
    target: { actor: 'egill', part: 'feet', offset: [2.2, 2.2, 0], local: true }, fov: HEAD_DOWN_CAMERA.fov,
  },
  // Scene 6 under reduced motion: as the lift begins, where the camera that rides up with Egill on her head (LIFT_CAMERA) stands then,
  // at his right.
  fen_lift: { position: { actor: 'egill', part: 'feet', offset: LIFT_CAMERA.offset, local: true }, target: 'egill.head', fov: LIFT_CAMERA.fov },
  // Scene 4: the berry hummocks east of Mosi (kept for the planting; the search looks from behind Egill: fen_pick).
  fen_berries: { position: [13, 1.45, -14.5], target: [16.5, 0.6, -4], fov: 50 },
  // Scene 3: Egill on the bank calling up to her: low in front of him, his face turned up past us to where her head is, the sky
  // behind him (a shot on him, which the planter skips).
  fen_call: {
    position: { actor: 'egill', part: 'feet', offset: [1.75, 0.55, 0.3], local: true },
    target: { actor: 'egill', part: 'feet', offset: [0, 1.12, 0.02], local: true }, fov: 38,
  },
  // Scene 4: the berry search, from behind Egill on the bank, over the berry hummocks (the free look turns from here).
  fen_pick: {
    position: { actor: 'egill', part: 'feet', offset: [-1.8, 1.46, -1.73], local: true },
    target: { actor: 'egill', part: 'feet', offset: [2.93, .81, -.34], local: true }, fov: 43,
  },
  // Scene 6: Egill by her lowered head, about to climb on.
  fen_lift_start: { position: [1.5, 1.35, -1.5], target: [4.6, 1.4, -8.6], fov: 40 },
  // Scene 7: the slide ends in the saddle on Mosi, by his hummock.
  fen_slide_end: { position: [5, 3.2, 6], target: [7.6, 2.6, -3.5], fov: 46 },
  // Start wide on the bend and Mosi's landing spot. The travelling shot follows the launch.
  fen_slide: {
    position: { actor: 'thorsedla', part: 'feet', offset: [2, 4.46, 12.5], local: true },
    target: { actor: 'thorsedla', part: 'feet', offset: [5.4, 5.86, 1.1], local: true }, fov: 45,
  },
  // Kept for the planting (Task 2 planned the Fen round it: changing it re-deals plants), unused: from here Mosi shows his back and
  // her head is in the south-east conifer's crown.
  fen_star: { position: [14, 1.3, 4], target: [2, 4.2, -6], fov: 52 },
  // Hold on her face as she promises to wait for Egill.
  fen_star_rise: {
    position: { actor: 'thorsedla', part: 'feet', offset: [9.31, 6.52, 5.44] },
    target: [5.49, 6.85, -8.79], fov: 34, soft: 13,
  },
  // Scene 8, once the star has landed: the sun's hug. From the north side of her pool, 4 m up over the channel, looking south-west
  // straight at the late morning sun's heading (150) and up 13 degrees (it is 26 up), on a 40-degree lens: her back and her tail's
  // curve a band along the bottom of the frame, the west groves' crowns beyond, and the sun's face in the upper third. Points on her,
  // as fen_star_rise is.
  fen_sun_hug: {
    position: { actor: 'thorsedla', part: 'feet', offset: [8, 4.66, -9], local: true },
    target: { actor: 'thorsedla', part: 'feet', offset: [-8.88, 9.16, 0.74], local: true }, fov: 40,
  },
  // Low across the west shore of her pool: reed, lilies and the water's edge near, her legs in the water behind.
  fen_shore: { position: [-16, 1.2, -16], target: [-4, 1.6, -8.5], fov: 50 },
  // For a tall screen: her neck rising into the conifers, Mosi and Egill small below.
  fen_portrait: { position: [0.5, 1.0, 2.5], target: [5, 3.6, -8.5], fov: 32 },
};

// The views the Fen is drawn from once behind the start button, besides the start shot (chapter.warmUp; the place's warmUp lists them).
const FEN_WARM = ['fen_reveal_end', 'fen_thorsedla_low', 'fen_two_shot'];

// ---------------------------------------------------------------------------------------------
// The words match the chapter's recordings in assets/audio/kafli2/lines-source.json.

const WORDS = {
  k3_mosi_tree: 'Egill, sérðu þessa fjóra trjástofna? Bíddu… einn þeirra hreyfðist!',
  k3_thorsedla_wait: 'En bíddu aðeins. Ég er að leita að lítilli vinkonu minni.',
  k3_egill_tall: 'Hvar endar hann eiginlega?',
  k3_egill_who: 'Hver er hún?',
  k3_thorsedla_missing: 'Ljósfluga. Hinar flugu inn í Þokudal í morgun. En ein varð eftir.',
  k3_thorsedla_toes: 'Ég sé svo langt. En ég sé illa það sem er alveg við tærnar á mér. Viltu hjálpa mér?',
  k3_egill_peek: 'Ég ætla að kíkja undir laufin!',
  k3_thorsedla_blink: 'Sjáðu! Það blikkar eitthvað við fótinn á mér.',
  k3_egill_wings: 'Hérna er hún! Æ, vængirnir hennar eru blautir.',
  k3_thorsedla_nose: 'Komdu, litla ljósfluga. Þú mátt sitja á snoppunni á mér.',
  k3_thorsedla_together: 'Við skulum finna fjölskylduna þína. Við förum öll saman.',
  k3_thorsedla_valley: 'Þarna er Þokudalur. Sjáðu hvað það er mikið sef!',
  k3_thorsedla_walk: 'Nú færð þú að stýra mér, Egill! Snertu jörðina þar sem ég á að ganga.',
  k3_mosi_one: 'Bíddu! Ég er búinn að hlaupa og hlaupa. Og þú tókst bara eitt skref!',
  k3_thorsedla_neck: 'Dragðu upp og niður til að hreyfa hálsinn á mér.',
  k3_egill_frogs: 'Sjáðu froskana! Þeir komast ekki til mömmu sinnar.',
  k3_thorsedla_wave: 'Ég kann ráð. Stöppum í vatnið! Öldurnar bera laufin til hennar.',
  k3_thorsedla_pad: 'Snertu vatnið fyrir aftan froskinn. Prófum aftur!',
  k3_egill_frogwin: 'Nú eru þeir allir komnir til mömmu sinnar!',
  k3_thorsedla_trees: 'Þetta er skógur risanna. Ég held ég komist alveg á milli þessara trjáa.',
  k3_thorsedla_belly: 'Höfuðið kemst. Hálsinn kemst. Æ… maginn minn!',
  k3_mosi_belly: 'Ég skal ýta! Einn, tveir og… úff!',
  k3_thorsedla_over: 'Lyftu höfðinu á mér. Kannski sjáum við aðra leið yfir trjátoppana.',
  k3_egill_path: 'Þarna! Við getum gengið eftir læknum!',
  k3_mosi_branch: 'Ég kemst ekki undir greinina! Geturðu lyft henni fyrir mig?',
  k3_thorsedla_branch: 'Snertu greinina. Svo lyftum við henni saman.',
  k3_egill_mirror: 'Sjáðu öll ljósin! Þau eru í vatninu!',
  k3_thorsedla_mirror: 'Þetta er Spegilvatn. Snertu ljósin, alveg varlega.',
  k3_egill_lost: 'Ha? Hvert fóru þær?',
  k3_thorsedla_reflect: 'Þetta var spegilmynd! Hvar ætli ljósflugurnar séu þá?',
  k3_egill_sky: 'Uppi á himninum!',
  k3_thorsedla_rise: 'Ertu tilbúinn? Dragðu upp, hægt og rólega. Alla leið upp fyrir þokuna.',
  k3_egill_sun: 'Sólin er að þurrka vængina hennar!',
  k3_thorsedla_fly: 'Nú geturðu flogið, litla mín. Fljúgðu til þeirra.',
  k3_egill_lights: 'Þær eru að búa til stjörnu!',
  k3_thorsedla_home: 'Förum heim að tjörninni minni. Mig langar að sýna þér svolítið.',
  k3_mosi_last: 'Þú ert með lengstu fæturna. Af hverju kemurðu þá alltaf síðastur á hátíðina?',
  k3_thorsedla_short: 'Af því að ég geng með þeim sem eru með stystu fæturna.',
  k3_egill_last: 'En ef ég verð síðastur?',
  k3_thorsedla_promise: 'Þá bíð ég eftir þér, Egill.',
  // 3. The Fen
  k2_mosi_there: 'Þarna er hann! Þórseðla! Halló!',
  k2_egill_hello: 'Halló! Hérna niðri!',
  k2_mosi_canthear: 'Hann heyrir ekki í okkur. Æ, já! Hvað sagði Uggeðla að honum þætti svo gott?',
  // 4. The lure (the berries are counted one to five: Mosi's counts of the chapter before)
  k2_mosi_1: 'Eitt!',
  k2_mosi_2: 'Tvö!',
  k2_mosi_3: 'Þrjú!',
  k2_mosi_4: 'Fjögur!',
  k2_mosi_5: 'Fimm!',
  k2_mosi_berries: 'Rauðu berin! Tíndu fimm handa honum.',
  k2_mosi_blue: 'Bláu berin eru fyrir fuglana! Þórseðla vill rauð ber.',
  k3_egill_eyes: 'Vá… þú ert með stærri augu en hausinn á mér!',
  k3_thorsedla_eyes: 'Og samt sá ég þig ekki fyrr en núna!',
  k3_thorsedla_tickle: 'Hí hí! Þetta kitlar!',
  k3_mosi_glass: 'Kíktu í sjónaukann! Dragðu til að skoða og snertu það sem þú sérð.',
  k3_egill_again: 'Aftur! Aftur!',
  k3_thorsedla_leaf: 'Stundum þarf maður að fara svolítið hátt upp til að sjá hvað heimurinn er stór og fallegur.',
  k2_mosi_hint_berry1: 'Ég sé rauð ber við stóra runnann!',
  k2_mosi_hint_berry2: 'Kíktu nær vatninu!',
  k2_mosi_hint_berry3: 'Þarna, undir laufinu!',
  k2_mosi_raise: 'Réttu þau upp, Egill! Hátt!',
  k2_thorsedla_mmm: 'Mmm… rauðber!',
  k2_thorsedla_who: 'Ó! Mosi! Og hver ert þú, litli vinur?',
  k2_egill_name: 'Ég heiti Egill!',
  k2_thorsedla_thanks: 'Egill. Takk fyrir berin.',
  // 5. The invitation, and the choice
  k2_mosi_invite: 'Þórseðla, viltu koma á Stjörnuhátíðina í kvöld?',
  k2_thorsedla_accept: 'Stjörnuhátíð! Já, ég kem. Ég er hæstur af öllum, svo ég sé fyrstu stjörnuna á undan ykkur og segi ykkur frá henni.',
  k2_thorsedla_see: 'Egill… viltu sjá hvað ég sé héðan að ofan?',
  k2_egill_yes: 'Já!',
  k2_mosi_wetter: 'Hei! Nú er ég ennþá blautari!',
  k2_egill_high: 'Er það hátt?',
  k2_thorsedla_high: 'Mjög hátt. En ég held á þér.',
  // 6. The lookout: the friends far away, a hint for each (Slóeðla, then Flugeðla) and a line as each is found
  k2_egill_tiny: 'Vá… Mosi er pínulítill!',
  k2_mosi_notsmall: 'Ég er ekki lítill, ég er langt í burtu!',
  k2_thorsedla_look: 'Horfðu vel, Egill. Sérðu vinina okkar?',
  k2_mosi_hint_far1: 'Ég sé eitthvað glitra úti í tjörninni!',
  k2_mosi_hint_far2: 'Kíktu á gamla hvíta tréð!',
  k2_mosi_found_sloedla: 'Slóeðla! Hún er að vaða í tjörninni!',
  k2_mosi_found_flugedla: 'Flugeðla! Uppi á gamla trénu!',
  // then Uggeðla waves from her reed (nothing to find: she is on the map already), and after her Grameðla far off at the edge of the
  // forest, seen and not found: she comes in a later chapter
  k3_mosi_wave: 'Og sjáðu! Uggeðla veifar okkur úr sefinu sínu!',
  k3_egill_hi: 'Hæ, Uggeðla!',
  k2_mosi_gramedla: 'Sjáðu, lengst þarna! Þetta er Grameðla. Hana heimsækjum við seinna!',
  k2_thorsedla_now: 'Nú veistu hvar þau eru. Við skrifum það í bókina.',
  // 7. The slide, into the saddle with an "úff" from Mosi
  k2_egill_wuuu: 'Vúúú!',
  k2_mosi_oof: 'Úff!',
  k2_thorsedla_comeback: 'Komdu aftur hvenær sem þú vilt, Egill.',
  // Spegilvatn and the farewell
  k3_mosi_third: 'Sjáðu, Egill! Þriðja stjarnan!',
  k3_mosi_three: 'Þrjár komnar. Og nú vitum við hvert við förum næst!',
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
  const resume = yield* resumeValley(c);
  if (!resume) {
    yield* theFen(s, c);
    yield* theLure(s, c);
    yield* theInvitation(s, c);
    mark(c, 6);
    yield c.farFriends.ready();
    hazeUp(c);
    yield* liftUp(s, c);
    yield* lookDown(s, c);
  }
  mark(c, 'dalur');
  yield* visitValley(c, resume);
  mark(c, 'lookout');
  yield* findFriends(s, c);
  yield* theSlide(s, c);
  yield* theBook(s, c);
}

// 3. The Fen: the picture opens on it, and Þórseðla stands in it at her real size, too high up to hear them.
function* theFen(s, c) {
  mark(c, 3);
  const { mosi, egill } = c;
  thorsedlaLife(s, c);
  // The trail ends on Mosi's hummock: the camera rises over the Fen and pans across it, the pools glittering, the early bird
  // flying up out of the reed, to Þórseðla in the water at her real size; a tap on her swishes her tail.
  c.swish = () => tapOnHer(s, c);
  const herTap = s.onTap('thorsedla', () => { tapOnHer(s, c); });
  s.target('thorsedla', { point: HER_MIDDLE, radius: 2.6 });
  try {
    yield* landfall(c);
    yield s.camera.cut('fen_step');
    yield* c.say('mosi', 'k3_mosi_tree');
    stomp(c, 'FrontFootL');
    yield s.wait(1.1);
    const arriving = mosi.walkTo(FEN_ARRIVAL, { speed: 1.45 });
    // Let the eye travel from the "tree trunks" up the neck as Egill looks up.
    const reveal = s.camera.move({
      position: [6, 3.8, 13], target: [-.75, 3.55, -8.8], fov: 42, label: 'fen_neck',
    }, { duration: REVEAL_SECONDS });
    s.after(3.2, () => { s.sfx('earlyBird'); return c.fenCritters.critters.react('fen-bird'); }); // it calls as it flies up
    const wonder = s.after(4.5, function* wonder() {
      egill.lookAt(HER_HEAD, { weight: .82, maxAngle: 65, maxPitch: 44 });
      yield* say(s, c, 'egill', 'k3_egill_tall', { hold: .18 });
    });
    yield s.all(reveal, arriving, wonder);
    yield mosi.turnTo(MOSI_FEN.heading, { rate: 30 });
    yield mosi.lookAt(HER_HEAD, { weight: 0.8, maxPitch: 45 });
    yield* say(s, c, 'mosi', 'k2_mosi_there');
    // the Fen goes onto the book's map, its marker flying in from the middle of the view over it: found now, and done with her star
    s.place('fen');
    s.sfx('mapMark');
    // Egill floats down to the bank and calls up to her. Nothing happens: her tail swishes, and she bites the treetop again.
    yield floatDown(egill.raw, c.saddle, [EGILL_CALLS.position[0], EGILL_CALLS.position[2]], { duration: 2.2, heading: EGILL_CALLS.heading });
    c.riding = null;
    yield s.camera.cut('fen_call');
    yield egill.lookAt(HER_HEAD, { weight: 0.9, maxAngle: 60, maxPitch: 55 });
    yield egill.play('wave', { fade: 0.3 });
    yield* say(s, c, 'egill', 'k2_egill_hello');
    yield egill.play('idle', { fade: 0.5 });
    yield s.until(() => !c.swishing); // a tap's swish still going: it ends first, so hers is the whole beat and the shot its length
    yield s.camera.cut('fen_thorsedla_low');
    yield* tailSwish(s, c);
    yield s.wait(0.6);
    yield s.camera.cut('fen_call');
    yield mosi.lookAt(EGILL_HEAD, { weight: 0.7, maxPitch: 35 });
    yield egill.lookAt(MOSI_HEAD, { weight: 0.7, maxPitch: 45 });
    yield* say(s, c, 'mosi', 'k2_mosi_canthear');
  } finally {
    herTap();
    s.target('thorsedla', null);
  }
}

// 4. The lure: five red berries for her, held up high, and her head comes down to Egill's eyes.
function* theLure(s, c) {
  mark(c, 4);
  const { mosi, egill } = c;
  // The basket comes into Egill's hands, and he goes to the berry bushes on the hummocks.
  c.basket.hold(egill.raw);
  yield egill.lookAt(null);
  const goingOver = egill.walkTo(EGILL_PICKS_WAY, { speed: 0.85 });
  yield* say(s, c, 'mosi', 'k2_mosi_berries');
  yield goingOver;
  yield egill.turnTo(EGILL_PICKS.heading, { rate: 60 });
  yield s.camera.cut('fen_pick');
  yield mosi.lookAt(null);
  yield* pickBerries(s, c);
  yield egill.lookAt(null);
  // Five: "Hold them up, Egill! High!" He goes to her two conifers, where her face comes down, and the child drags the basket up
  // (or taps him); after 6 s he holds it up himself.
  yield s.camera.cut('fen_two_shot');
  const toHer = egill.walkTo(EGILL_FEN_WAY, { speed: 0.9 });
  yield mosi.lookAt(EGILL_HEAD, { weight: 0.6, maxPitch: 35 });
  yield* say(s, c, 'mosi', 'k2_mosi_raise');
  yield toHer;
  yield egill.turnTo(EGILL_FEN.heading, { rate: 60 });
  yield mosi.lookAt(HER_HEAD, { weight: 0.7, maxPitch: 45 });
  yield s.camera.cut('fen_shoulder');
  c.raisedBy = yield* holdUpBasket(s, c);
  yield egill.lookAt(HER_HEAD, { weight: 0.8, maxPitch: 45 });
  yield c.basket.raise(egill.raw, { duration: 0.9 });
  // Task 3's: her head comes down out of the trees to his eyes, over his shoulder.
  scent(c);
  yield* headDown(s, c);
  breath(c);
  c.headDownAt = s.time;
  yield* eatFromBasket(s, c);
  c.basket.lower();
  yield s.camera.cut('fen_eyes');
  yield* say(s, c, 'thorsedla', 'k2_thorsedla_who');
  yield* say(s, c, 'egill', 'k2_egill_name');
  if (!c.reduced) s.camera.move({
    position: [7.26, 1.23, -11.12], target: [7.2, 1.15, -9], fov: 34, soft: 12.5,
  }, { duration: 4.7, ease: 'smooth' });
  yield* say(s, c, 'egill', 'k3_egill_eyes');
  yield* say(s, c, 'thorsedla', 'k3_thorsedla_eyes');
  yield* say(s, c, 'thorsedla', 'k2_thorsedla_thanks');
}

// 5. The invitation: she will come, and asks Egill up.
const CHOICE_WAIT = 25; // seconds before a child who does not answer says yes
function* theInvitation(s, c) {
  mark(c, 5);
  const { mosi } = c;
  // Her head down by Egill, Mosi beside them: the invitation, and her yes.
  yield s.camera.cut('fen_two_shot');
  yield mosi.lookAt(HER_HEAD, { weight: 0.8, maxPitch: 40 });
  yield* say(s, c, 'mosi', 'k2_mosi_invite');
  if (!c.reduced) s.camera.move({
    position: [.75, 1.66, .25], target: [6.68, 1.79, -7.41], fov: 38,
  }, { duration: 6.25, ease: 'smooth' });
  yield* say(s, c, 'thorsedla', 'k2_thorsedla_accept');
  c.basket.putDown();
  c.fenCritters.quiet();
  yield* helpFirefly(c);
  // "Egill… do you want to see what I see from up here?", over his shoulder again. The child answers; "Is it high?" brings her
  // "Very high. But I'll hold you." and the question again. A child who does not answer says yes after 25 s.
  yield s.camera.cut('fen_shoulder');
  s.camera.follow('egill', { ...HEAD_DOWN_CAMERA, look: faceInView(c) }); // as her head came down, so the lift goes on from here
  yield* say(s, c, 'thorsedla', 'k2_thorsedla_see');
  let together = false;
  const asked = yield* askFriend(s, c, 'thorsedla', {
    *react(id, phase) {
      if (phase === 'ask') {
        c.egill.lookAt(id === 'thorsedla_blink' ? c.passenger.root.position : HER_HEAD, { weight: .84, maxPitch: 43 });
      } else if (phase === 'answer') {
        // Stay together across a second question or a double blink.
        if (!together && !c.reduced) {
          yield s.camera.cut('fen_eyes');
          together = true;
        }
        if (id === 'thorsedla_slow' && !c.reduced) s.after(1.62, () => firstLeaf(c));
      } else {
        if (id === 'thorsedla_blink') {
          // A double blink, answered on the snout in the very same rhythm
          // as the firefly family above the fog. Hold the close-up for both.
          c.thorsedla.raw.blink();
          yield s.wait(.56);
          c.thorsedla.raw.blink();
          yield s.wait(.54);
          c.passenger.signal = s.time;
          s.sfx('littleLight');
          yield s.wait(1.05);
        }
        c.egill.lookAt(HER_HEAD, { weight: .8, maxPitch: 45 });
      }
    },
  });
  if (!asked) {
    for (;;) {
      const answer = yield s.race(s.choose([{ label: 'Já!', value: 'yes' }, { label: 'Er það hátt?', value: 'high' }]), s.wait(CHOICE_WAIT));
      if (answer !== 'high') break;
      yield* say(s, c, 'egill', 'k2_egill_high');
      yield* say(s, c, 'thorsedla', 'k2_thorsedla_high');
    }
  }
  c.slowLift = canAskFriend(s, c) && remembers(s, 'thorsedla_slow');
  if (together) {
    yield s.camera.cut('fen_shoulder');
    s.camera.follow('egill', { ...HEAD_DOWN_CAMERA, look: faceInView(c) });
  }
  yield* say(s, c, 'egill', 'k2_egill_yes');
}

// 7. The slide down her neck into the saddle.
function* theSlide(s, c) {
  mark(c, 7);
  haze(c, 1, 3); // the lookout's haze eases off again for the ground
  yield* slideDown(s, c);
  // The saddle is still for up to eight seconds. Leave both choices live
  // throughout and retire the aside as soon as the child makes a choice.
  let stopReminder = !s.seeking && !c.trek.replay ? c.world.remindBook?.() : null;
  while (!s.seeking) {
    let next;
    try {
      next = yield s.race(s.choose([
        { label: 'Aftur!', value: 'again', picture: new URL('../assets/ferdin/thorsedla-2.webp', import.meta.url).href, arrow: '↻' },
        { label: 'Áfram', value: 'go', picture: new URL('../assets/ferdin/kambedla-1.webp', import.meta.url).href, arrow: '➜' },
      ]), s.wait(8));
    } finally {
      stopReminder?.();
      stopReminder = null;
    }
    if (next !== 'again') break;
    yield* say(s, c, 'egill', 'k3_egill_again');
    yield* slideDown(s, c, true);
  }
  // he is down: the far friends are not seen again, and let go of what they hold (their light levels and material)
  c.farFriends.dispose();
  c.mosi.turnTo(-98, { rate: 30 }); // Face Þórseðla for their goodbye.
  yield* say(s, c, 'mosi', 'k2_mosi_oof');
  yield s.camera.cut('fen_reveal_end');
  yield* say(s, c, 'mosi', 'k3_mosi_last');
  // Two very different strides either side of the water. A familiar silver
  // line on the bank if Egill heard about the snail back in the clearing.
  yield s.camera.cut({
    label: 'fen_steps', position: [-1.92, 1.56, -3.28], target: [2.55, .47, -7.12], fov: 44,
  });
  if (!c.reduced) s.camera.move({
    position: [-1.28, 2.6, -4.22], target: [2.26, .2, -6.68], fov: 41,
  }, { duration: 3.6, ease: 'smooth' });
  const steps = tracksInSoil(c.world, [
    [3.41, -7.18, .4, 97], [3.17, -6.8, .4, 111],
    [3.21, -6.35, .4, 99], [2.91, -5.98, .4, 115], [2.94, -5.53, .4, 115],
  ]);
  const trail = remembers(s, 'mosi_alone') && snailTrail(c, [3.37, -7.48], [3.24, -6.1]);
  try { yield* say(s, c, 'thorsedla', 'k3_thorsedla_short'); }
  finally {
    steps.dispose();
    if (trail) trail();
  }
  yield s.camera.cut({
    label: 'fen_last', position: [2.1, 4.12, -7.03], target: [4.43, 3.94, -5.45], fov: 32, soft: 9.5,
  });
  if (!c.reduced) s.camera.move({ fov: 29, soft: 9.5 }, { duration: 2.5, ease: 'smooth' });
  c.egill.lookAt(HER_HEAD, { weight: .84, maxAngle: 74, maxPitch: 44 });
  // No idle bite or glance at the conifer in the middle of the promise.
  c.life.hold();
  c.thorsedla.lookAt(EGILL_HEAD, { weight: .72, maxAngle: 42, maxPitch: 28 });
  try {
    yield* say(s, c, 'egill', 'k3_egill_last');
    yield s.wait(.85);
    yield s.camera.cut('fen_star_rise');
    if (!c.reduced) s.camera.move({ fov: 30, soft: 13 }, { duration: 2.55, ease: 'smooth' });
    yield* say(s, c, 'thorsedla', 'k3_thorsedla_promise');
    c.egill.raw.nod?.();
    c.mosi.blink();
    yield s.wait(1.12);
    yield* inviteGame(s, c, 'hals');
  } finally {
    c.thorsedla.lookAt(null);
    c.life.free();
  }
}

/**
 * In the Fen, under the black the start button leaves: the Fen's animals (a tap on one: it reacts and goes in the book), the berry
 * bushes and Egill's basket, ready for him, and the Fen's own bed of sound (water, frogs and drips). The far friends are put out in
 * the Fen, and their models are made here, under the black, if they were not behind the start button (the child started before
 * main.js came to them): the promise returned holds the black until they are, and they are drawn once.
 */
function arriveInTheFen(s, c) {
  const { world } = c;
  c.fenCritters = fenAnimals(s, c);
  c.berries = berryBushes(world);
  c.basket = createBasket(world);
  s.sfx('fen');
  // (a capture, seeking, holds nothing here, as it never did: its frames stay where they were, and the lookout waits for them)
  const far = c.farFriends; // Uggeðla at landfall, then the friends seen through the glass
  if (far.isReady || s.seeking) { far.show(true); return null; }
  return far.load().then(() => world.warmObjectsInParts?.([far.group])).then(() => far.show(true)); // (once out, they show in the next frame: far-friends.js update)
}

/** A line, one voice at a time: `c.saying` counts the lines under way, so a goodbye or a remark can wait for quiet. */
function* say(s, c, speaker, id, options) {
  c.saying = (c.saying ?? 0) + 1;
  try {
    yield s.say(speaker, id, options);
    // Her nose is in reach at the basket. Finish the speaker's words before answering a tickle.
    if (c.tickled && c.scene === 4) {
      c.tickled = false;
      c.laughed = true;
      yield s.say('thorsedla', 'k3_thorsedla_tickle');
    }
  } finally {
    c.saying--;
  }
}

// 8. The goodbye, then the book opens on Þórseðla and turns to the map.
const TO_THE_MAP = 1.2;
const SUN_WINKS = 1.4;
const HUG_HOLD = 2.8;
function* theBook(s, c) {
  mark(c, 8);
  // The sun, seen over her back from the far side of her pool (her conifers hide it from every shot with her head in it), hugs itself
  // with a big grin and winks.
  yield s.camera.cut('fen_sun_hug');
  s.sun.hug();
  s.after(SUN_WINKS, () => s.sun.wink());
  yield s.wait(HUG_HOLD);
  checkpoint(c, null);
  // Into the book, which opens over the Fen on its dinosaurs, where Þórseðla's tile is new and nods, and turns to the map, while Mosi
  // says where they stand.
  s.fade(0.45, 1.6);
  s.journal.open('dinosaurs', { nod: 'thorsedla' });
  s.after(TO_THE_MAP, () => {
    const card = (c.world.page ?? globalThis.document)?.querySelector?.('.card');
    if (s.journal.isOpen && s.journal.tab === 'dinosaurs' && (!card || card.hidden)) s.journal.open('map');
  });
  yield* say(s, c, 'mosi', 'k3_mosi_three');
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
  id: 'kafli3',
  title: titleOf('kafli3'),
  next: 'kafli4', // Boð til Flugeðlu: main.js puts an "Áfram" over the book when the script ends
  look: 'kafli3Clear',
  softFocus: true, // the background of a close shot is out of focus (`soft` in the shots)
  savings: true, // engine/savings.js
  theme: 'kafli3/theme.json',
  start: 'fen',
  locations: {
    fen: {
      layout: {
        seed: 12,
        lush: true,
        groundPieces: true,
        simpleReedsAt: 6,
        clearing: { center: [0, 0], radius: 24 },
        forestEdge: 30,
        path: [[23, 12], [20, 9], [12, 1.5], [8.5, -1.5]],
        biome: 'fen',
        water: FEN_WATER,
        hummocks: [
          { center: [8.5, -3], radius: 5, height: 0.4 }, // Mosi's
          { center: [8.4, -8.8], radius: 3.5, height: 0.25 }, // under her two conifers, where Egill stands
          { center: [15, -3.5], radius: 4, height: 0.3 }, // berries
          { center: [16, -11], radius: 3.5, height: 0.3 }, // berries
        ],
        // the two conifers whose tops she bites (their crowns from 3 or 4 m up): the north one 8.5 m tall, its top level with her head
        // as she stands and below Egill on it at the top of her lift, and her head's way down to him and up again with him on it just
        // clear of its crown (her snout brushes it); the south-east one 9.5 m, so that he looks out over both; a white snag 10.5 m tall for
        // Flugeðla to perch on;
        // Uggeðla has a separate floating reed bed with the far friends.
        plants: [
          { name: 'swampConifer', position: [7.6, -11.1], scale: 0.72, variant: 7 },
          { name: 'swampConifer', position: [9.0, -7.0], scale: 0.74, variant: 3 },
          { name: 'deadSnag', position: [-52, -88], scale: 1.5, variant: 2, rot: Math.PI / 9, whitePerch: true },
          // reed on p1's west shore and round p2 and p4, and lilies in p1, all clear of her and of the shots across her pool
          ...[[-11.2, -5.6], [-11.3, -12.8], [-8.3, 6], [-14, 0.2], [-9.5, 3], [14.5, 10], [9, 13.8]].map((position, k) => ({ name: 'horsetailReed', position, variant: (k + 1) % 4, scale: 1.1 })),
          ...[[-7.5, -6.3], [-7, -12], [-5.5, -14.2], [-6.5, -3.8]].map((position, k) => ({ name: 'waterLily', position, variant: k % 6, scale: 1.1 })),
          ...lookoutBanks(),
        ],
        mist: [{ center: [-6, -2], radius: 26, height: 1.2 }],
        // no moss hangs between Egill and where her face comes down to him (x 6.0 to 7.3): the north conifer's lowest strands hung
        // there, a bright beard across her shoulder and beside her eye over his shoulder
        mossClear: [{ center: [EGILL_FEN.position[0] - 0.8, EGILL_FEN.position[2]], radius: 1.8 }],
        farFriends: FEN_FAR,
        farOpen: [GRAMEDLA_FAR],
        berries: BERRY_BUSHES, // the berry bushes (world/props/berries.js): not the forest's, it reads no `berries`
        lookout: [5, 9.4, -9], // where the sight lines to the far friends start, that tall plants keep out of (Egill's head: LOOKOUT_HEAD)
        actors: {
          mosi: MOSI_FEN,
          egill: EGILL_FEN, // on the hummock where her face comes down to him
          thorsedla: THORSEDLA,
          thorsedla_tail: alongHer(-9.5),
          thorsedla_neck: alongHer(3),
          thorsedla_head: alongHer(6),
        },
      },
      shots: FEN_SHOTS,
      warmUp: FEN_WARM,
    },
    dalur: VALLEY,
  },
  actors: {
    mosi: { url: '../assets/characters/mosi.glb', ...FEN_ENTRY }, // where the trail comes into the Fen, Egill on his back: the script seats him in the saddle
    egill: { url: '../assets/characters/egill.glb', ...FEN_ENTRY },
    thorsedla: { url: '../assets/characters/brontosaurus.glb', ...THORSEDLA,
      eyePaint: new URL('../assets/characters/gullauga.png', import.meta.url).href },
  },
  // Caption names; the colour is the dark tone of each character's main hue (STYLE.md section 3).
  cast: {
    mosi: { name: 'Mosi', colour: '#4f5433' },
    egill: { name: 'Egill', colour: '#355774' },
    thorsedla: { name: 'Þórseðla', colour: '#89682e' },
  },
  lines: Object.fromEntries(Object.entries(WORDS).map(([id, text]) => [id, { text, audio: id }])),
  // The camera shows this shot while the start button waits: the Fen, as the reveal opens.
  startShot: 'fen_reveal',
  prepare: ['dalur'],
  // Made after the start button shows (main.js), not before it: the far friends' model files are fetched as it shows, and the
  // models made (four parses and their light levels: long frames) while the button still waits; else the script makes them under
  // its first black (arriveInTheFen).
  later: {
    fetch: world => world.chapterState?.farFriends?.prefetch(),
    make: world => world.chapterState?.farFriends?.load(),
  },
  // The first animal the chapter puts in the book is the early bird, which flies up out of the reed as the reveal pans (the first
  // of the Fen's animals the child meets): main.js shows its card's drawing once where nobody sees a frame stall, so its flight into
  // the book is not the first drawing with the hand-drawn filter.
  firstFind: 'earlyBird',

  /**
   * What the chapter draws once where nobody sees a frame stall (engine/warm-up.js): behind the start button, from the start shot
   * and the Fen's views. The actors (Þórseðla among them, in her pool), the Fen's animals, one of the leaves Þórseðla bites off, the
   * berry bushes (a bunch each, one in the air), the basket with a berry in it, and the far friends once their models are there (their
   * first frame from her head is no stall). Þokudalur shares the actors and has its own opening shots.
   */
  warmUp(world, { place } = {}) {
    const actors = [...world.actors.values()].map(actor => actor.root);
    if (place === 'dalur') return { objects: actors, shots: VALLEY.warmUp, dispose() {} };
    const ground = (x, z) => [x, world.heightAt(x, z), z];
    const objects = [...actors], throwaways = [];
    const keep = (made, object) => { objects.push(object); throwaways.push(made); };
    const critters = createCritters(world, {
      spots: FEN_CRITTERS.map(({ kind }, i) => ({ name: `warm-up-${kind}`, kind, position: ground(i * 0.6 - 2, 1.5), heading: 0 })),
    });
    keep(critters, critters.group);
    const leaf = leafWarm(world);
    keep(leaf, leaf.object);
    // as many bushes as the Fen has: their shader is one a number of bushes (its shake per bush), so this draws the Fen's own
    const berries = createBerryBushes(world, { fruitSize: FRUIT_SIZE, bushes: BERRY_BUSHES.map(({ kind }, i) => ({ position: ground(2 + i, 2), kind, count: 1 })) });
    berries.pick('berry_0_0', ground(2, 3));
    keep(berries, berries.group);
    const basket = createBasket(world);
    basket.group.visible = true;
    basket.add('red');
    keep(basket, basket.group);
    const far = world.chapterState?.farFriends;
    if (far?.isReady) objects.push(far.group);
    return {
      objects, shots: ['fen_reveal', ...FEN_WARM],
      dispose() {
        for (const made of throwaways) made.dispose();
      },
    };
  },
  /** What the story makes along the way, in the Fen and in Þokudalur: drawn once while the start button waits (main.js: warmTheRest). */
  things: async world => standIns(world, [
    ...waterKinds(), ...islandKinds(), ...reedKinds(), ...visitorKinds(), ...glassKinds(), ...printKinds(), ...starKinds(),
    ...paintKinds(world), ...landKinds(), ...fireflyKinds(world), ...await critterKinds(world, FEN_CRITTERS.map(critter => critter.kind)),
  ]),
  shots: {}, // every shot belongs to a place: chapter.locations[name].shots

  // The script: a generator that yields what it waits for (remake/engine/scene/scheduler.js).
  *script(s) {
    const mosi = s.actor('mosi');
    const egill = s.actor('egill');
    const thorsedla = s.actor('thorsedla');
    const world = mosi.raw.world;
    preloadSamples(world.sound?.context, ['gramedlaRoar', 'gramedlaExhale']);
    world.chapterTimeline = [];
    egill.raw.footprintScale = EGILL_FOOTPRINT;
    const c = { s, world, mosi, egill, thorsedla, talking: false, saying: 0, phase: 'fen', picks: [] };
    // The script's rings on the Fen's water (leaves, drops, her feet) keep to three at once: the water keeps six for the script.
    c.ring = ringsFor(world, { most: 3 });
    c.say = (speaker, id, options) => say(s, c, speaker, id, options); // for the Fen's and Þórseðla's pieces
    world.chapterState = c; // what the scenes share, for captures and probes
    c.lamps = storyLamps(world.scene, 2); // the berries', the firefly's and her star's: never more than two at once
    // The two friends far out in the Fen, Uggeðla in her reed and Grameðla beyond it (kafli3-lookout.js): set up now, their models made later (chapter.later).
    c.farFriends = farFriends(s, c, { ...FEN_FAR, gramedla: GRAMEDLA_FAR });
    // As the trail ends: Þórseðla stands in her pool; Mosi, with Egill in the saddle on his back, where the trail comes into the Fen.
    thorsedla.place(THORSEDLA.position[0], THORSEDLA.position[2], THORSEDLA.heading);
    mosi.place(FEN_ENTRY.position[0], FEN_ENTRY.position[2], FEN_ENTRY.heading);
    c.saddle = createSaddle(mosi.raw);
    c.saddle.show();
    c.riding = ride(egill.raw, c.saddle, { settle: 0 });
    yield s.camera.cut('fen_reveal');
    yield s.ready(); // the start button; immediate in captures
    // The opening already shows Uggeðla. A capture needs her model before the first frame too.
    if (s.seeking) yield c.farFriends.ready();
    const holding = arriveInTheFen(s, c);
    if (holding) yield holding;
    c.reduced = world.reduced ?? (world.params?.get('motion') === '0' || world.params?.get('reduced') === '1' ||
      Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches));
    const stopTouches = bringClearingToLife(c);
    const stopIsland = islandTouch(c);
    try {
      yield s.fade(0, 0.8);
      yield* story(s, c);
    } finally {
      c.passenger?.dispose();
      stopIsland();
      stopTouches();
      c.farFriends.dispose();
      world.music?.setLevel?.(1, .42);
      c.haze = null;
      if (c.fogDensity && world.scene.fog) world.scene.fog.density = c.fogDensity;
      for (const dispose of c.leaves ?? []) dispose();
    }
  },
};

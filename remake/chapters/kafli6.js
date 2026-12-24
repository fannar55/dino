// Chapter 6: Boð til Grameðlu (an invitation for Grameðla), docs/superpowers/specs/2026-11-21-kafli-6-bod-til-gramedlu-design.md.
// The friends say goodbye at the far pool where chapter 5 ends, and Mosi and Egill go alone on the longest way: over the river above
// the falls on stepping stones Egill picks, up the mountain's slope, into the cloud on its side along six giant prints Egill finds,
// and, where the prints end and all is white, Mosi calls and Grameðla answers, three times, nearer each time, until she steps out of
// the cloud, big and glad. She takes the invitation with a roar that blows the cloud away, the sixth star rises, and she carries Egill
// on her head up out of the clouds onto the wide top, where the festival will be.
//
// Four places (kafli6-route.js has them as data, and every shot): `ardalur`, Árdalurinn round the far pool (kafli5-place.js buildPool)
// and the ford above the falls, built with it; `hlid`, the slope (world/fjall createSlope); `sky`, the belt of cloud with the prints
// and the cloud (createBelt, world/fjall/cloud.js); `toppur`, the top (createTop). The light is a look per place, eased between
// (engine/light-blend.js): nearly night from the first frame to the climb, going on from chapter 5's night (kafli6-looks.js EVENING;
// the sun in its nightcap), and the sunset the top's own scene (engine/looks.js sunset, a cut as they come up above the clouds). The three tasks are state machines on the game clock
// (kafli6-stones.js, kafli6-prints.js, kafli6-call.js, their help in kafli6-help.js): here their events become hops, stones that
// rock, numbers, roars and light in the fog. Mosi's hop and little roar are kafli6-mosi.js, her life kafli6-gramedla.js.
//
// The stones are the valley's own rocks (world/props/stepping-stones.js; grey discs only where the valley is not built), the places
// world/fjall's, the prints her three-toed ones in chapter 2's mud (world/props/mud-prints.js), and Grameðla her clips with a lean
// and the seat on her head (kafli6-gramedla.js, kafli6-seat.js). The score uses the recorded lines and the child's pond tune.
//   1 the pool as chapter 5 leaves it; Slóeðla's and Flugeðla's goodbyes, Flugeðla flies east; Egill into the saddle; the map draws f
//   2 the ford: five steps of stones, the look down the falls at the third; over
//   3 the ride to the ledge, five answering lights in the valley, then up into the clouds
//   4 the belt of cloud: into the first print, six counted, the cloud thicker with each; the ground thuds at the sixth
//   5 the call, three rounds: Mosi roars a little, she answers from a side, the fog glows gold there, Egill shows the way
//   6 touch her nose, hear the tune, call with her and gather five lights into the sixth star
//   7 Egill onto her head, the march up, out of the clouds onto the top; the book
import * as THREE from 'three';
import { cloudShadow, skyKinds } from './kafli6-sky.js';
import { wave as seatedGreeting } from './hatid-moments.js';
import { titleOf } from '../engine/book/story-titles.js';
import { askFriend, canAskFriend, remembers } from '../engine/friends/story.js';
import { FAR_POOL } from './kafli4-route.js';
import { SPOTS, WADE, WEST, headingTo, SHOTS as POOL_SHOTS } from './kafli5-pool.js';
import { COURAGE, sloedlaLife } from './kafli5-sloedla.js';
import { STEPS as REED_STEPS } from './kafli5-pool.js';
import { buildPool } from './kafli5-place.js';
import {
  ROUTE, FORD, STEPS, STONE, FALLS_LOOK, stepShot, crossing, SLOPE, PRINTS, PRINT_SIZE, PRINT_TAP, mosiAt, CLOUD_BY_PRINT, printShot, CALL,
  callStand, directionPoint, callShot, meetShot, TOP, TOP_END, topEnd, topWay, SHOTS, SHOWS, ARDALUR_VIEWS, ARDALUR_KEEP, BELT_CLEAR,
} from './kafli6-route.js';
import { createStones } from './kafli6-stones.js';
import { createPrints } from './kafli6-prints.js';
import { createCall, thirdOf, ANSWER } from './kafli6-call.js';
import { DIRECTIONS } from './kafli6-help.js';
import { beckon, unbeckon, BECKON, glitterKinds } from './kafli6-glitter.js';
import { hopTo, letGo, smallRoar, pointWithHead, dipHead, runBeside, feetOnTheGround } from './kafli6-mosi.js';
import { gramedlaLife, STEP_OUT as HER_STEP_OUT, STRIDE } from './kafli6-gramedla.js';
import { HEAD_SEAT } from './kafli6-seat.js';
import { holdHer, flyPath } from './kafli4-flugedla.js';
import { egillTaps } from './kafli2-trail.js';
import { lineQueue } from './kafli4-flight-play.js';
import { demoAsked, startDemoChild } from './kafli6-demo.js';
import { createSlope, createBelt, createTop } from '../world/fjall/index.js';
import { createSteppingStones, stoneKinds } from '../world/props/stepping-stones.js';
import { digitKinds } from '../world/props/mud-prints.js';
import { sparkleKinds } from '../world/props/sparkles.js';
import { createCritters, critterKinds } from '../world/critters/critters.js';
import { standIns } from '../engine/stand-ins.js';
import { createSpeciesLibrary } from '../world/forest/species.js';
import { splash } from '../world/props/splash.js';
import { LOOKS } from '../engine/looks.js';
import { easeLight, lightTo } from '../engine/light-blend.js';
import { EVENING, startEvening } from './kafli6-looks.js';
import { mapMoment } from '../engine/scene/map-moment-scene.js';
import { createSaddle, createSeat, floatTo, ride, SIT_DEPTH } from '../engine/riding.js';
import { preloadSamples } from '../engine/audio/sfx.js';
import { echoStar } from './kafli6-star.js';
import { mountainScore, tuneFor, COLOURS } from './kafli6-score.js';
import { mountainEffects } from './kafli6-effects.js';
import { dollyZoom } from '../engine/camera/dolly-zoom.js';
import { memories, livingValley, slopeFrame, valleyKinds } from './kafli6-view.js';
import { cottonKinds } from './kafli6-fifa.js';
import { gardenKinds } from './kafli6-garden.js';
import { landKinds } from './kafli6-land.js';
import { traceKinds } from './kafli6-traces.js';
import { starKinds } from './kafli1-star.js';
import { cue } from './kafli3-play.js';
import { mountainCheckpoint, MOUNTAIN, STORY_COMPLETE } from '../engine/save.js';

export const WORDS = {
  k6_sloedla_follow: 'Við komum á eftir ykkur. Sjáumst uppi á fjalli!', k6_flugedla_call: 'Ég kalla á allan skóginn. Flýtið ykkur, sólin er að lækka!',
  k6_mosi_come: 'Komdu, Egill. Lengsta ferðin bíður.',
  k6_mosi_map: 'Þarna uppi á fjallinu, í skýjunum, býr Grameðla. Og þar er Stjörnuhátíðin haldin, næst stjörnunum.',
  k6_egill_stone: 'Ég sé hann!',
  k6_egill_frog: 'Hopp! Eins og froskurinn!',
  k6_egill_waterfall: 'Þarna er fossinn sem við flugum yfir!',
  k6_egill_mist: 'Mosi… sérð þú líka þetta?',
  k6_egill_wait: 'Ég bíð eftir þér, Mosi!',
  k6_egill_hers: 'Á fjallinu hennar?', k6_mosi_why: 'Já. Þess vegna verðum við að bjóða henni!',
  k6_mosi_river: 'Áin er breið hérna. En sjáðu steinana! Hvaða steinn er næstur, Egill?',
  k6_mosi_wobble: 'Úps, sá vaggar!', k6_mosi_flat: 'Þessi stóri, flati!',
  k6_egill_flew: 'Þarna flugum við upp með Flugeðlu!', k6_mosi_across: 'Við komumst yfir! Vel valið, Egill.',
  k6_egill_glade: 'Sjáðu, Mosi! Þarna er rjóðrið þar sem við hittumst!', k6_mosi_thorsedla: 'Og þarna er Þórseðla. Hann er lagður af stað.', k6_mosi_clouds: 'Og þarna uppi… eru skýin.',
  k6_mosi_print: 'Egill… þetta er spor. Ég kemst ofan í það!', k6_egill_huge: 'Hún er RISASTÓR!',
  k6_mosi_six: 'Sex spor. Og hún er sjötti vinurinn!', k6_mosi_end: 'Sporin enda hér. Ég sé ekkert. Ég kalla á hana. Hjálpaðu mér, Egill!',
  k6_mosi_listen: 'Hlustum aftur!', k6_egill_gramedla: 'Grameðla!', k6_egill_hi: 'Hæ, Grameðla!',
  k6_mosi_invite: 'Halló, Grameðla! Stjörnuhátíðin er í kvöld, hér á fjallinu þínu. Viltu halda hana með okkur?',
  k6_mosi_yes: 'Hún segir já!', k6_mosi_gift: 'Öskrið þitt verður merkið, Grameðla. Þegar þú öskrar kvikna stjörnurnar!',
  k6_mosi_star: 'Sjötta stjarnan! Nú eru allir komnir!', k6_mosi_wait: 'Bíddu… eftir… mér!',
  k6_egill_above: 'Við erum ofan við skýin!', k6_mosi_room: 'Hér… er nóg pláss… fyrir alla!',
};
// Mosi counts the prints with chapter 2's own takes (the plan's ruling): "Eitt!" to "Sex!"
const COUNTS = { k2_mosi_1: 'Eitt!', k2_mosi_2: 'Tvö!', k2_mosi_3: 'Þrjú!', k2_mosi_4: 'Fjögur!', k2_mosi_5: 'Fimm!', k2_mosi_6: 'Sex!' };

const EGILL_HEAD = { actor: 'egill', part: 'head' };
const HER_HEAD = { actor: 'gramedla', part: 'head' };
const STAR_FROM = { actor: 'gramedla', part: 'head', offset: [0, 1.8, 0] }; // the star rises over her head
const MIN_SHOT = 2.55; // s: a cut waits this long after the one before (the director's rule, engine/camera/director.js LIMITS.minShot)
// Scene 1: Flugeðla lifts off and flies east, out of the pool's shot, in FLIGHT s (then she is gone: she calls the forest)
const FLIGHT = { seconds: 6, way: [[0, 0, 0], [7, 4, -2], [26, 14, -6], [62, 28, -12]] };
const FLOAT = 2.6; // s Egill takes to float into the saddle
// Scene 1's shots, in Árdalurinn's metres round the far pool as chapter 5 leaves it (kafli5-pool.js SPOTS: Mosi, Egill and Flugeðla
// on its south-east bank, all turned west; Slóeðla out in it at WADE). Slóeðla says goodbye in her own shot from chapter 5 (out in
// the pool, from the reed's side); Flugeðla from close in front of her, Egill and Mosi behind her on the bank; her take-off from the
// bank south of them, so she rises on the left and flies over Mosi and away east into the sky on the right; Egill floats up beside
// Mosi's face; and "Komdu, Egill" (and the map over it) from over Mosi's left side, high enough that Egill in the saddle shows over his
// frill. `tall`: as MEET_FRAMES. `soft`: past everybody in it, metres from the camera (engine/soft-focus.js; not where
// all of them stand: bye_flugedla would be 269k triangles). `looks`: whom each is for, whose lines of sight are kept clear of plants (FAREWELL_VIEWS).
const AT_POOL = (spot, up) => [spot[0], FAR_POOL.level + up, spot[1]];
const FOR_ALL = [AT_POOL(SPOTS.egill, 1), AT_POOL(SPOTS.mosi, 2.5), AT_POOL(SPOTS.flugedla, 2)];
const FAREWELL_FRAMES = {
  bye_sloedla: { ...POOL_SHOTS.sloedla_out, tall: { position: [-965.5, 7.0, 70.5], target: [-961, 6.6, 62.2], fov: 36 }, looks: [AT_POOL(WADE.at, 2)] },
  bye_flugedla: { position: [-947.5, 7.0, 85.2], target: [-936, 7.3, 89.6], fov: 44, tall: { position: [-946.2, 7.0, 86.4], target: [-937.5, 6.9, 89.6], fov: 36 }, looks: FOR_ALL },
  takeoff: { position: [-940, 7.4, 99], target: [-934, 10.5, 86], fov: 58, tall: { position: [-940, 7.2, 98.5], target: [-933.5, 10.5, 87], fov: 50 }, looks: FOR_ALL },
  saddle_float: { position: [-939.8, 7.3, 82.8], target: [-932.4, 7.2, 87.9], fov: 42, soft: 16, tall: { position: [-938.4, 7.4, 84.2], target: [-932.6, 7.0, 87.9], fov: 36 }, looks: FOR_ALL.slice(0, 2) },
  saddle_come: { position: [-937, 10.5, 81], target: [-932.6, 7.7, 87.7], fov: 44, soft: 16, tall: { position: [-936.6, 10.6, 81.3], target: [-932.3, 7.6, 87.6], fov: 38 }, looks: FOR_ALL.slice(0, 2) },
};
/** Scene 1's shot `name` (FAREWELL_FRAMES, its `tall` frame when `tall`), labelled. */
function farewellFrame(name, tall = false) {
  const { tall: upright, looks, ...wide } = FAREWELL_FRAMES[name];
  const { position, target, fov } = tall && upright ? upright : wide;
  return { position, target, fov, soft: wide.soft, label: name };
}
// Their lines of sight, kept clear of plants as the pool's own are (kafli5-place.js buildPool's `views`)
const FAREWELL_VIEWS = Object.entries(FAREWELL_FRAMES).flatMap(([name, { tall, looks, ...wide }]) => [wide, tall].map(frame => ({
  shot: name, position: frame.position, looks: [frame.target, ...looks],
})));
// Scene 2: how long they look down the falls, at its lip (where they look); when a frog that hops off its stone lands in the water
// (world/critters/critters.js HOP: crouch and leap; from its second hop on it turns round first)
const FALLS_HOLD = 4;
const LIP = ROUTE.river.at(ROUTE.river.falls);
const FALLS_LIP = [LIP.x, LIP.level, LIP.z];
const FROG_LANDS = { first: 0.72, later: 1.12 };
const FROG_SCALE = 1.7; // the ford's frogs a little larger than life, so a child sees one on each wobbly stone from the step's shot
const UP_BANK = { seconds: 2.4, height: 0.08 }; // his stride up the south bank after the last hop (ACROSS_ON m)
// Scene 3: how fast Mosi goes up the path (m/s), and the waits on the ledge
const RIDE = { speed: 2.1, turn: 1.2 };
// Scene 4: he steps into the first print from STEP_IN m back; his walk from print to print (m/s)
const STEP_IN = 4;
const PRINT_WALK = 1.7;
// The wind in the cloud (sfx.js mountainWind), of its own level: soft, under the steps and the roars, from the way in until her roar
// blows the cloud away (the top has the music and the forest back, and no wind)
const WIND = 0.6;
// Scene 5: her roar from where (pan), the glow's strength by round and when strong (the help's "she roars again, the glow stronger":
// her roar louder by as much); a walk's speed; how far the swirl of a wrong third is from Mosi. Her roar by her distance is FAR_ROAR.
const ROAR_PAN = { left: -0.7, ahead: 0, right: 0.7 };
const GLOW = [0.55, 0.8, 1];
const STRONG = 1.3;
const CALL_WALK = 1.3;
const SWIRL_AT = 9;
const WAY_TAP = 7; // m: the radius of each way's tap target, round its glow
// Her answer by how far off she is (CALL.her: 60, 30 and 12 m in the three rounds): the same recording (sfx.js gramedlaRoar), quieter
// (dB), duller (a low-pass, Hz; none near) and with a longer echo off the mountain (s) the further off she is; in between, in between.
export const FAR_ROAR = [
  { distance: 12, db: 0, cutoff: null, tail: 0 },
  { distance: 30, db: -7, cutoff: 1800, tail: 0.6 },
  { distance: 60, db: -14, cutoff: 700, tail: 1.4 },
];
const OPEN = 20000; // Hz: no low-pass, as far as an in-between distance is concerned
// Scene 7's climb is laid out from CLIMB_FROM m ahead of his root: where she stopped in scene 6 until F1 report 6 (2026-11-23) moved
// her stop back to kafli6-gramedla.js STEP_OUT.stop (9 m), so the climb's ends, its shots and its time are as they were
const CLIMB_FROM = 7.4;
const MEET_CLOUD = 0.12; // the cloud's level round them once she has stepped out (thin: her, Mosi and Egill all clear)
// Scene 6's shots, [ahead, right, up] m from Mosi's root in his frame as kafli6-route.js MEET (whose numbers were made for her at
// 9 m and in grey): from well to the side, so she is seen whole beside Mosi and Egill and as big as she is, never behind him.
// The tilt and the sniff look across his heading (in the cloud no sun shows); after the roar they are within 50 degrees of it.
// `tall` is the same shot on an upright screen (tallScreen): the director keeps a 16:10 frame's width there and shows far more above
// and below (director.js effectiveFov), so they would stand small in the middle of empty ground; nearer, on a narrower lens and aimed
// a little lower they are as readable as on a wide screen (as chapter 2's print camera and chapter 3's lookout do on a tall screen).
const MEET_FRAMES = {
  arrival_step: {position:[4.1,-6.8,1.05],target:[10,0,1.3],fov:48},
  eye: {position:[3.8,4,5.6],target:[6.5,0,5.05],fov:32},
  // she comes out of the white: from behind him on his right and well out, all of her beside him as she comes
  she_comes: { position: [-6, 14, 4.2], target: [6, 0, 3.4], fov: 50, tall: { position: [-2.4, 9.8, 4.0], target: [6, 0, 3.0], fov: 34 } },
  // she tilts her head at them: her face, Mosi and Egill from out on his right, past her side (far enough that Mosi draws at his half
  // level, engine/character-lod.js: nearer, this shot was over the 250k triangle budget)
  tilt: { position: [6, 13, 4.6], target: [4.6, 0, 4.0], fov: 48, tall: { position: [6, 13, 4.6], target: [4.6, 0, 3.7], fov: 34 } },
  // she sniffs at Egill: beside them on his right, her snout and Egill's face in profile
  sniff_close: { position: [0.6, 6.2, 5.0], target: [2.3, 0, 3.8], fov: 46, tall: { position: [0.8, 6.0, 4.9], target: [2.3, 0, 3.4], fov: 36 } },
  // Mosi asks her: over his left shoulder, her face down at them
  invite: { position: [-5.5, -4.2, 3.4], target: [6, 0.8, 4.0], fov: 48 },
  // her roar blows the cloud away (and her nod after it): wide from behind him on his left and well out, her whole body and the sky over her
  roar_wide: { position: [-7, -15, 3.2], target: [6, 0, 5.0], fov: 54, tall: { position: [-3.1, -10.5, 3.7], target: [4.2, 0, 4.4], fov: 34 } },
  // the star rises over her head: low from beside them on his right, she, the star over her, Mosi and Egill all seen
  star_up: { position: [3, 17, 1.6], target: [6, 0.5, 6.5], fov: 50, tall: { position: [3.8, 13.4, 2.5], target: [5, 0.5, 6.3], fov: 36 } },
};
/** An upright screen (a tablet held tall): shots take their `tall` frame there. */
const tallScreen = c => c.world.camera.aspect < 1;
// She looms up behind them (Hitchcock's shot, engine/camera/dolly-zoom.js): from behind Egill on Mosi's back, [back, right, up] m from his
// head, the lens closing as the camera rolls away; `held`: seconds before it does.
export const LOOMS = { label: 'Grameðla gnæfir yfir', off: [3, -.85, .62], from: 76, to: 24, seconds: 2.4, screen: [.62, .58], held: .5 };
/** Scene 6's shot `name` for Mosi at `stand` on `ground` (MEET_FRAMES, its `tall` frame when `tall`, else the route's meetShot). */
function meetFrame(name, stand, ground, tall = false) {
  const frame = tall && MEET_FRAMES[name]?.tall ? MEET_FRAMES[name].tall : MEET_FRAMES[name];
  if (!frame) return meetShot(name, stand, ground);
  const [fx, fz] = way(stand.heading);
  const at = ([a, right, y]) => [stand.x + fx * a - fz * right, ground + y, stand.z + fz * a + fx * right];
  return { position: at(frame.position), target: at(frame.target), fov: frame.fov };
}
const VEIL_OUT = 3; // s the last wisp on the top takes to thin away, in VEIL_STEPS steps
const VEIL_STEPS = 12;
// After the roar: the slope's nearly-night sky, a thin haze staying (the bank round them hides the belt's edge: world/fjall belt.js)
const AFTER_ROAR = EVENING.afterRoar;
// Scene 7: Mosi steps out of her way to MOSI_ASIDE ([ahead, right] m from his stand) before she lays her head down; a tap on her
// head or Egill, or HEAD_WAIT s, and Egill floats up onto it over FLOAT_UP s. She rises and turns round toward Mosi's side (her head
// over him, her tail away from him) at TURN_RATE degrees a second. She tramps MARCH m up the belt's last slope, Mosi
// running RUN_SIDE m on her right, the light still nearly night as they climb (the sunset is the top's own scene: a cut
// to it as they come up). The top's scene opens as they come up over its brow at bearing TOP_END.way (degrees, past the last wisp:
// world/fjall/top.js VEIL), she at her way's inside point (top.wayUp: 1.2 m past the flat), her head already over the grass (the
// steep shoulder under the brow is never seen with a body on it: the owner's frame of 2026-11-23, her head deep in the grass), and
// walks TOP_END.walk m in over the brow toward her room (top.room), where they stand whole on the flat before Egill's line.
const MOSI_ASIDE = [3, 7.5];
const HEAD_WAIT = 6;
const FLOAT_UP = 2.6;
const TURN_RATE = 70;
const CLIMB_PACE = 1.8; // m/s: her stride a little under its own pace, so Mosi at his fastest (BESIDE.speed) keeps beside her
const MARCH = 12;
const { side: RUN_SIDE } = TOP_END; // (kafli6-route.js: TOP_END and topEnd, which the festival starts from)
// Scene 7's shots. head_down and climb_side as MEET_FRAMES ([ahead, right, up] m from Mosi's stand, in his frame): her head down on
// the ground from behind on her right (Mosi and Egill beyond it, apart from it), and the climb low from ahead of her on her right (she
// whole as she comes, Egill high on her head against the sky, Mosi a little behind her beside her tail; from her left the sun is
// right behind her and Mosi would be hidden behind her body). on_her_head from the seat of Egill's trousers ([ahead, up, right] in her
// frame): behind and over his shoulder, looking far ahead and a little down. top_wide from where she stands on the top ([along, up,
// right] m: along her way back out to the rim, right of her): from ahead of them on her right, back past them over the rim to the sea
// of cloud, where Flugeðla comes up. above_clouds from her way's inside point by the brow ([in, up, right] m along her way in, up from
// the ground under the camera): on the flat ahead of them, a little up and on Mosi's side, looking back out over the brow to the sea
// of cloud and the sky: they come up over it toward the camera, upright, and stand whole on the flat, feet seen at either shape of
// screen (F1 report 11 and the owner's frame of 2026-11-23). `tall`: as MEET_FRAMES.
const CLIMB_FRAMES = {
  feet: {position:[14.3,-5.7,1.16],target:[11,0,1.55],fov:52},
  head_down: { position: [-6, -12, 3.6], target: [5, 2.5, 1.4], fov: 50, tall: { position: [-2.7, -7.7, 2.9], target: [5, 2.5, 1.0], fov: 34 } },
  climb_side: { position: [30, 13, 2.2], target: [15, 0.5, 3.8], fov: 50, tall: { position: [26.2, 9.9, 2.6], target: [15, 1.2, 3.4], fov: 34 } },
};
const HEAD_FRAME = { from: [-2.6, 1.5, 0.7], at: [30, -4, 0], fov: 50 };
const TOP_FRAME = { from: [-16, 4, 7], at: [6, 0.6, -1], fov: 50, tall: { from: [-11.6, 3.3, 5.4], at: [6, 1.0, 1], fov: 36 } };
const ABOVE_FRAME = { from: [24, 3.6, 1], at: [0, 1.96, 1.5], fov: 38, tall: { from: [16.5, 2.8, 0.5], at: [1, 2.2, -0.6], fov: 46 } };
// Egill's "Við erum ofan við skýin!" waits ABOVE_LINE s into above_clouds, until her head and he are up over the brow
const ABOVE_LINE = 5.2;
// The top's two shots last as long as when she climbed 14 m up out of the sea and walked on 4 m at 1.2 m/s (s), so no line moves
const ABOVE_HOLD = 11.6;
const TOP_HOLD = 6.47;
const UP = new THREE.Vector3(0, 1, 0);
// Flugeðla far below as they stand on the top: a speck `out` m out past them over the sea and `side` m to her right, flying up out
// of the sea from `from` to `to` m (under the top's ground) over `seconds`.
const SPECK = { out: 150, side: 110, from: -24, to: -1, rise: 25, seconds: 8 };
const TO_THE_MAP = 1.2; // s the book shows its dinosaurs (Grameðla nodding) before it turns to the map, as chapter 5's

// ---------------------------------------------------------------------------------------------

function greetFriends(c) {
  const {s}=c;
  let next=0;
  const clear=[];
  for(const name of ['sloedla','flugedla','mosi','egill']){
    const who=c[name], target='bless-'+name;
    s.target(target,{point:{actor:name,part:'head'},radius:name==='egill'?.68:1.75});
    clear.push(s.onTap(target,()=>{
      if(s.time<next || s.journal.isOpen)return;
      next=s.time+.65;
      const p=who.raw.headPosition(new THREE.Vector3());
      who.blink();
      c.fx.burst(p,COLOURS[2],.76);
      if(name==='sloedla') {
        c.sloedlaLife.blow({seconds:.9});
        c.score.respond('flyers');
      }else if(name==='flugedla')s.sfx('flyers',{level:.72});
      else if(name==='egill')s.sfx('callChime');
      else s.sfx('littleRoar',{level:.51});
    }),()=>s.target(target,null));
  }
  return ()=>clear.forEach(fn=>fn());
}

function leapFrame(c) {
  const origin=c.mosi.raw.root.position.clone();
  const here=crossing(5).at;
  return {position:[here[0]+7.8,FORD.level+2.5,here[1]+4],
    target:out=>out.copy(c.mosi.raw.root.position).lerp(origin,.26).add(new THREE.Vector3(0,2.52,1.3)),
    fov:49,label:'leap'};
}
function edgeFrame(c) {
  const start=c.s.time;
  return {aerial:true, label:'falls_edge', fov:55,
    position:out=>{
      const u=c.reduced?.6:THREE.MathUtils.smoothstep(c.s.time-start,0,5.7);
      return out.set(LIP.x-10+u*19,LIP.level+6-u*3,LIP.z+6+9*u);
    },
    target:[LIP.x+28,LIP.level-15,LIP.z-3]};
}

function* passingShadow(c) {
  const {s,world,her}=c;
  const stand=callStand(0,[]), ground=groundAt(c,[stand.x,stand.z]);
  const pos=forward(stand,-6,3), to=forward(stand,11);
  const a=forward(stand,11,-7), b=forward(stand,11,7);
  cut(s,c,{position:[pos[0],ground+3.1,pos[1]],target:[to[0],ground+3.7,to[1]],fov:51,label:'shadow'});
  c.cloud.clearAt(to,13,.44,6);
  c.score.distant();
  yield s.wait(1.2);
  her.shadow(a,stand.heading+90);
  const pass=her.walk([b],{speed:2.22});
  yield s.wait(1.82);
  c.fx.thunder();
  thump(s,c,{db:-10,cutoff:510,pan:-.36});
  yield s.wait(2.4);
  thump(s,c,{db:-12,cutoff:384,pan:.39});
  yield pass;
  her.hide();
  yield s.wait(1.43);
  s.sfx('gramedlaExhale',{level:.46,rate:.73,tail:1.23});
  yield s.wait(2.75);
}

function* touchHer(c, name, prompt, seconds) {
  const {s,her}=c;
  const point=()=>her.points().snout;
  const start=s.time, hint=cue(c,prompt);
  c.guide=point;
  aim(s,c,name,point,name==='nef'?1.09:2.75);
  let tapped=false;
  const off=s.onTap(name,()=>{tapped=true;});
  try {
    while(!tapped && s.time-start<seconds) {
      hint?.track(point(),s.time-start);
      yield;
    }
  } finally {
    off();
    hint?.remove();
    c.guide=null;
    aim(s,c,name,null);
  }
  c.log({type:'greeting',name,tapped});
  c.fx.flash(point(),4);
  c.fx.burst(point(),COLOURS[3],.65);
}

// The same tune is heard once. She can answer when he asks, or volunteer
// it on her own after the sneeze, as she did before they could talk.
function* herTune(c) {
  const {s,her}=c;
  const notes=tuneFor(s.journal.tune);
  c.log({type:'herTune', notes});
  for(const [i,group] of notes.entries()){
    c.score.respond(group);
    her.nuzzle(.68);
    c.fx.burst(her.points().snout,COLOURS[i%5],.54,'song',.84);
    yield s.wait(.57);
  }
  yield s.wait(.92);
}

function* whisper(c, softer) {
  const {s, her, egill, gramedla, saddle, reduced}=c;
  gramedla.closeEyes(.86, {duration:.36});
  her.nuzzle(softer ? -.77 : -.42);
  yield s.wait(softer ? 1.06 : .74); // All that effort for the tiniest puff.
  gramedla.openEyes({duration:.26});
  if (softer) {
    her.nuzzle(.27);
    s.sfx('blow',{level:.63,pan:.24});
    c.fx.cotton.whisper();
    s.sfx('fifa',{pan:.14});
    yield s.wait(.64);
    egill.blink();
    yield s.wait(.98);
    egill.raw.nod();
    return;
  }
  her.nuzzle(.62);
  s.sfx('gramedlaExhale',{level:.32,rate:.93});
  s.sfx('mountainVoice',{frequency:116.82,duration:.81,level:.71,pan:.1});
  const start=s.time, size=saddle.size;
  c.fx.burst(saddle.seat,COLOURS[3],.29,'wave',.98);
  try {
    while (s.time-start<1.17) {
      const u=(s.time-start)/1.17;
      if (!reduced) saddle.size=size*(1+.022*Math.sin(u*12*Math.PI)*Math.sin(Math.PI*u)**2);
      yield;
    }
  } finally { saddle.size=size; }
  egill.blink();
}

// He stays in the saddle here. Frame his boots and his face on the same
// side of the line, whichever route the child took through the clouds.
function listening(c) {
  const p = c.egill.raw.headPosition();
  const [dx,dz] = way(c.meet.stand.heading);
  const at = (ahead,up,right) => [p.x+dx*ahead-dz*right,p.y+up,p.z+dz*ahead+dx*right];
  return {position:at(2.22,-.09,1.68),target:at(.14,-.2,.08),fov:26,label:'listening'};
}

function* hello(c) {
  const {s,gramedla,her,egill}=c;
  c.her.nuzzle();
  s.sfx('littleRoar',{level:.44});
  yield s.wait(1.12);
  let sang=false;
  if (canAskFriend(s,c)) {
    // Keep the side of the line where we can see his face and her nose.
    // Isolate the seed for the tiny puff, then his laugh. In quiet motion
    // the original profile holds both of them throughout.
    const profile={...meetFrame('sniff_close',c.meet.stand,c.meet.ground,tallScreen(c)),label:'sniff_close'};
    let close=false;
    function together() {
      if (close) cut(s,c,profile,{check:false});
      close=false;
    }
    yield* askFriend(s,c,'gramedla',{
      *react(id,phase) {
        if (phase==='ask') {
          together();
          gramedla.blink();
        }
        if (id==='gramedla_softer' && !c.reduced) {
          if (phase==='answer') {
            const nose=her.points().snout;
            nose.y+=.31;
            cut(s,c,{position:profile.position,target:nose.toArray(),fov:27,label:'tiny_roar'},{check:false});
            close=true;
          } else if (phase==='after') {
            const boy=egill.raw.headPosition();
            boy.y-=.19;
            cut(s,c,{position:profile.position,target:boy.toArray(),fov:25,label:'laugh'},{check:false});
          }
        }
        if (phase==='after' && id==='gramedla_whisper' && !c.reduced) {
          // Follow the last tremor down his boots and back up to his grin.
          const face=listening(c);
          const [x,y,z]=face.target;
          const boots={...face,fov:32,label:'little_boots'};
          cut(s,c,boots,{check:false});
          s.camera.move({...boots,target:[x,y-.21,z]},{duration:.7,ease:'smooth'});
          s.after(.72,()=>{s.camera.move(face,{duration:1.48,ease:'smooth'});return null;});
          close=true;
        }
        if (phase!=='answer') return;
        if (id==='gramedla_song') {
          her.nuzzle(.79);
          yield s.wait(.86);
          if (!c.reduced) {
            // Hold the last notes on Egill as he recognises his tune.
            const face=listening(c);
            cut(s,c,{...face,fov:33},{check:false});
            s.camera.move(face,{duration:3.1,ease:'smooth'});
            close=true;
          }
          yield* herTune(c);
          sang=true;
        } else {
          yield* whisper(c,id==='gramedla_softer');
        }
      },
    });
    together();
  }
  yield* touchHer(c,'nef','Klappaðu Grameðlu á nefið',9);
  gramedla.closeEyes(1);
  her.nuzzle(1.26);
  yield s.wait(1.15);
  s.sfx('mountainSneeze');
  yield s.wait(.49);
  egill.blink();
  her.nuzzle(1.75);
  const p=her.points().snout;
  c.fx.cotton.sneeze();
  c.fx.burst(p,[1,.92,.78],1.46);
  c.cloud.liftAt(p);
  c.cloud.clearAt(p,9,.72);
  yield s.wait(1.26);
  gramedla.openEyes();
  yield s.wait(.62);
  if (!sang) yield* herTune(c);
}

// The last wisp crosses their faces, then the light on the other side
// carries the cut into the plateau's own veil.
function* veilPass(c) {
  const {s,egill}=c, start=s.time;
  const p=egill.raw.headPosition(new THREE.Vector3());
  // The cut has not been evaluated by the director yet. Take the way ahead
  // from her actual heading, not the camera looking from the side a frame ago.
  const [dx,dz] = way(c.gramedla.raw.heading);
  const dir = new THREE.Vector3(dx,0,dz);
  c.cloud.crossAt(p.clone().addScaledVector(dir,6),dir);
  s.after(1.05, () => { c.cloud.crossAt(p,dir); return null; });
  while(s.time-start < 4.3){
    const t=s.time-start;
    if(t>1.3 && !c.brow){
      c.brow=true;
      egill.blink();
      c.fx.burst(p,COLOURS[1],1);
      s.sfx('cloudPuff');
    }
    yield;
  }
}

function* story(s, c) {
  const first = ['ford', 'slope', 'prints', 'call', 'meet', 'climb'].indexOf(c.resume) + 2;
  if (!c.resume) yield* farewell(s, c);
  else {
    c.sloedla.raw.root.visible = c.flugedla.raw.root.visible = false;
    c.saddle.show();
    c.riding = ride(c.egill.raw, c.saddle, { settle: 0 });
    c.log({ type: 'resume', key: c.resume });
  }
  if (first <= 2) yield* theFord(s, c);
  if (first <= 3) yield* theSlope(s, c);
  if (first <= 4) yield* thePrints(s, c);
  else yield* returnToMountain(s, c, first);
  if (first <= 5) yield* theCall(s, c);
  if (first <= 6) yield* sheComes(s, c);
  yield* upToTheTop(s, c);
}

function* returnToMountain(s, c, first) {
  const { world, mosi, her } = c;
  const calls = createCall();
  const directions = calls.directions;
  const stand = callStand(first === 5 ? 0 : 3, directions);
  yield s.goTo('sky', { fade: 0 });
  s.releaseLocation('ardalur');
  s.releaseLocation('hlid');
  c.belt = world.forest;
  c.cloud = c.belt.cloud;
  c.prints = c.belt.prints;
  const ground = groundAt(c, [stand.x, stand.z]);
  mosi.place(stand.x, stand.z, stand.heading);
  if (first === 7) {
    c.meet = { stand, ground };
    c.belt.summit?.place(stand);
    her.place(forward(stand, HER_STEP_OUT.stop), stand.heading + 180);
    her.show();
    her.idle();
    lightTo(world, AFTER_ROAR);
    // A freshly built belt starts clear. Leave its fog with the post-roar
    // lighting, just as blowAway does at the end of a continuous play.
    sound(s, c, 'forest', { calls: false });
    cut(s, c, meetFrame('star_up', stand, ground, tallScreen(c)), { check: false });
  } else {
    if (first === 6) c.callTask = calls;
    hideSky(c);
    lightTo(world, EVENING.inCloud);
    setCloud(c, 1, 0);
    world.music?.setLevel?.(0, .1);
    sound(s, c, 'mountainWind', { level: WIND });
    cut(s, c, callShot(stand, ground), { check: false });
  }
  yield s.fade(0, 1);
}

// 1. The pool as chapter 5 leaves it, everyone turned west after her roar. The friends say goodbye: they come after with the whole
// forest. Flugeðla flies east, Egill floats into the saddle, and the map draws the way up the mountain into the clouds.
function* farewell(s, c) {
  mark(c, 1);
  const { mosi, egill, flugedla, sloedla } = c;
  sound(s, c, 'fen');
  const shot = name => farewellFrame(name, tallScreen(c));
  const stop = greetFriends(c);
  s.sfx('gramedlaRoar',{level:.14,cutoff:490,tail:1.55,pan:-.45});
  s.after(.63,()=>{
    const [x,z]=FAR_POOL.center;
    c.world.forest?.rippleAt?.(x+10,z,.99);
    c.fx.waves(new THREE.Vector3(x,FAR_POOL.level+.05,z),COLOURS[1],5);
    return null;
  });
  yield s.wait(2.4); // the pool as chapter 5 left it, looking west
  // Slóeðla, out in the pool: they come after with the whole forest
  cut(s, c, shot('bye_sloedla'));
  for (const who of [mosi, egill]) yield who.lookAt({ actor: 'sloedla', part: 'head' }, { weight: 0.7, maxAngle: 80, maxPitch: 35 });
  yield sloedla.lookAt(EGILL_HEAD, { weight: 0.6, maxAngle: 70, maxPitch: 35 });
  yield s.wait(0.8);
  yield* say(s, c, 'sloedla', 'k6_sloedla_follow');
  c.score.horn();
  yield s.wait(3.2);
  // Flugeðla, close, Egill and Mosi behind her: she calls the forest, and lifts off over them and away east
  cut(s, c, shot('bye_flugedla'));
  yield flugedla.lookAt(EGILL_HEAD, { weight: 0.6, maxAngle: 70, maxPitch: 45 });
  for (const who of [mosi, egill]) yield who.lookAt({ actor: 'flugedla', part: 'head' }, { weight: 0.7, maxAngle: 80, maxPitch: 35 });
  yield* say(s, c, 'flugedla', 'k6_flugedla_call');
  yield s.wait(2.7);
  stop();
  yield s.until(() => s.time >= c.lastCut + MIN_SHOT);
  cut(s, c, shot('takeoff'));
  yield* flyAway(s, c);
  // Egill into the saddle: he floats up beside Mosi's face
  for (const who of [mosi, egill]) yield who.lookAt(null);
  yield egill.lookAt({ actor: 'mosi', part: 'head' }, { weight: 0.7, maxPitch: 30 });
  cut(s, c, shot('saddle_float'));
  c.fx.cotton.visit();
  c.saddle.show();
  sound(s, c, 'saddle');
  yield s.wait(0.6);
  sound(s, c, 'float');
  yield floatTo(egill.raw, c.saddle, { duration: FLOAT });
  c.riding = ride(egill.raw, c.saddle, { settle: 0 });
  yield egill.lookAt(null);
  // "Komdu, Egill": from over Mosi's side, Egill in the saddle; the map comes up over this shot
  cut(s, c, shot('saddle_come'));
  yield mosi.lookAt(EGILL_HEAD, { weight: 0.6, maxAngle: 70, maxPitch: 35 });
  yield* say(s, c, 'mosi', 'k6_mosi_come');
  // the map: piece f up the mountain into the clouds, and why they go there
  const speak = function* (speaker, id) {
    yield* say(s, c, speaker, id);
    if (id !== 'k6_mosi_map') return;
    yield* say(s, c, 'egill', 'k6_egill_hers');
    yield* say(s, c, 'mosi', 'k6_mosi_why');
  };
  yield* mapMoment(s, c, { pieces: ['f'], line: 'k6_mosi_map', speak });
  yield mosi.lookAt(null);
  yield s.wait(0.6);
}

/** Flugeðla lifts off the shallows and flies away east (kafli4-flugedla.js flyPath), and is gone. */
function* flyAway(s, c) {
  const her = c.flugedla.raw;
  const held = holdHer(c);
  const p = her.root.position;
  const points = FLIGHT.way.map(([dx, dy, dz]) => [p.x + dx, p.y + dy, p.z + dz]);
  c.log({ type: 'flugedlaFlies' });
  for (const [delay,pan] of [[.28,-.45],[1.45,-.08],[2.65,.23],[3.86,.52]]) {
    s.after(delay,()=>{s.sfx('wingbeat',{pan,level:1-Math.abs(pan)});return null;});
  }
  yield* flyPath(s, c, held, { points, seconds: FLIGHT.seconds, clips: [[0, 'takeOff', 0.3], [0.22, 'fly', 0.5]], landing: null });
  her.root.visible = false;
}

// 2. The ford above the falls (task 1, kafli6-stones.js): five steps of stones, the child picks the next one and Mosi hops onto it.
// At the third they look down the falls. Over on the south bank.
function* theFord(s, c) {
  const { mosi, world } = c;
  if (!c.resume) yield s.fade(1, 0.6);
  mark(c, 2);
  c.save('ford');
  c.sloedla.raw.root.visible = false; // from here never more than three big characters
  c.flugedla.raw.root.visible = false;
  const start = crossing(0);
  mosi.place(start.at[0], start.at[1], start.heading);
  // the valley's own rocks (world/forest/species.js), the right ones broad, flat and dry, the wrong ones small, round and wet
  const real = Boolean(world.forest?.waterfall);
  c.stones = createSteppingStones(world, {
    steps: STEPS, level: FORD.level, sizes: STONE, heightAt: world.heightAt, library: real ? stoneLibrary() : null, grey: !real,
  });
  const wrongs = STEPS.flatMap(step => step.stones.filter(stone => !stone.right));
  // a frog on each small, wobbly stone, facing the water it will hop into (away from the step's right stone)
  const frogs = wrongs.map(stone => {
    const [ax, az] = c.stones.away(stone.id);
    return { name: `frog-${stone.id}`, kind: 'frog', position: c.stones.frogSpot(stone.id), heading: Math.atan2(az, ax) * (180 / Math.PI), scale: FROG_SCALE };
  });
  // the frogs stand on their stones' tops, and on the water off them
  const frogGround = (x, z) => {
    let top = -Infinity;
    for (const stone of wrongs) top = Math.max(top, c.stones.surfaceAt(stone.id, x, z));
    return Number.isFinite(top) ? top : Math.max(world.heightAt(x, z), FORD.level);
  };
  c.frogs = createCritters(world, { spots: frogs, heightAt: frogGround });
  c.frogs.group?.traverse?.(o => { if (o.isMesh) o.castShadow = false; }); // 8 shadow draws for 20 cm frogs: not worth it
  c.frogIn = new Map(); // frog -> in the water (it hops in, and back up at the next wobble)
  sound(s, c, 'forest');
  cut(s, c, 'ford_arrive', { check: false });
  yield s.wait(0.2);
  yield s.fade(0, 0.6);
  yield s.wait(0.8);
  yield* say(s, c, 'mosi', 'k6_mosi_river');
  yield* stonesTask(s, c);
  // the last hop, his front feet onto the south bank at its height; then he strides up it (the bank is a step over the river bed,
  // which his own walk would follow: the stride keeps him level with the bank until he stands on it)
  sound(s, c, 'step', { level: 0.7 });
  yield hopTo(s, c, { ...crossing(STEPS.length + 1), y: world.heightAt(...FORD.to) }, { settle: false });
  sound(s, c, 'step', { level: 0.9 });
  const up = hopTo(s, c, crossing(STEPS.length + 2), { seconds: UP_BANK.seconds, height: UP_BANK.height });
  soundWhile(s, c, 'step', 0.6, () => !up.done, { level: 0.6 });
  cut(s, c, 'ford_across');
  c.fx.cotton.bank();
  yield up;
  letGo(mosi.raw);
  yield s.wait(0.3);
  yield* say(s, c, 'mosi', 'k6_mosi_across');
  yield s.wait(1.2);
}

/** The ford's stones and frogs given back: as the slope comes, or when the chapter ends or is left at the ford (setUp's close). */
function clearFord(c) {
  c.stones?.dispose();
  c.frogs?.dispose();
  c.stones = c.frogs = null;
}

/** The species library the ford's stones are made from: the valley's own rocks, made once. */
let library = null;
const stoneLibrary = () => (library ??= createSpeciesLibrary(4));

function* stonesTask(s, c) {
  const task = createStones({ steps: STEPS });
  c.stoneTask = task;
  const offs = STEPS.flatMap(step => step.stones.map(stone => s.onTap(stone.id, () => {
    const { counted } = task.tap(stone.id, s.time);
    c.log({ type: 'tap', task: 'stones', id: stone.id, counted });
  })));
  try {
    task.start(s.time);
    while (!task.state().done) {
      task.update(s.time);
      for (const event of task.events()) onStone(s, c, event);
      yield;
    }
    for (const event of task.events()) onStone(s, c, event);
  } finally {
    for (const off of offs) off();
    unaim(s, c);
  }
}

/** One of the stones' events, as the child sees it. */
function onStone(s, c, event) {
  c.task('stones', event);
  const { mosi, egill, world, stones } = c;
  const stepOf = k => STEPS[k].stones;
  switch (event.type) {
    case 'want': {
      unaim(s, c);
      for (const stone of stepOf(event.step)) aim(s, c, stone.id, c.stones.targets.find(t => t.name === stone.id).point, STONE[stone.right ? 'right' : 'wrong'].tap);
      wait(s, c, 'stones', stepOf(event.step).map(stone => stone.id));
      cutSoon(s, c, { ...stepShot(event.step), label: `step_${event.step}` });
      break;
    }
    case 'hop': {
      unaim(s, c);
      const stone = stepOf(event.step).find(x => x.id === event.stone);
      s.after(0, function* hop() {
        sound(s, c, 'step', { level: 0.7 });
        // his front feet come down on the stone: the water rings round it and Egill bounces in the saddle
        const last = event.step === STEPS.length-1;
        if(last && !c.reduced) {
          s.sfx('blow',{level:1.15});
          cutSoon(s,c,leapFrame(c));
        }
        yield hopTo(s, c, crossing(event.step + 1), {
          ring:stone.at, settle:!last, gather:.45, float:last && !c.reduced,
          seconds:last && !c.reduced ? 2.76:1.42, height:last && !c.reduced ? 1.15:.57,
        });
        c.fx.splatter(stone.at,last);
        if(last)s.sfx('mountainSurge',{level:.67}); // from the last, on at once
        sound(s, c, 'hoofStone', { level: 1, rate: [.94,1.14,1.02,1.18,.85][event.step] });
        sound(s, c, 'splash', { level: 0.35 });
        if (event.step === FALLS_LOOK) {
          // halfway: they stop and look down the falls, where they flew up with Flugeðla
          c.cutToken = null;
          yield s.wait(Math.max(0.4, (c.lastCut ?? -Infinity) + MIN_SHOT - s.time));
          cut(s, c, 'falls_look');
          for (const who of [mosi, egill]) yield who.lookAt(FALLS_LIP, { weight: 0.8, maxAngle: 90, maxPitch: 30 });
          yield* say(s, c, 'egill', c.stoneHints ? 'k6_egill_waterfall' : 'k6_egill_flew');
          yield s.wait(1.34);
          cut(s,c,edgeFrame(c));
          s.sfx('mountainSurge',{level:.73});
          yield s.wait(FALLS_HOLD+1.85);
          for (const who of [mosi, egill]) yield who.lookAt(null);
        }
        c.stoneTask.landed(s.time);
      });
      break;
    }
    case 'wobble': {
      // the small stone wobbles, its frog hops into the water with a splash and a ring, and Mosi laughs: never a no
      stones.wobble(event.stone);
      c.fx.trickle(c.stones.topOf(event.stone));
      sound(s, c, 'stoneRock', { level: 0.5 });
      frogHops(s, c, event.stone);
      if (!c.wobbleHeard) c.wobbleHeard = Boolean(c.lines.say('mosi', 'k6_mosi_wobble', { ifQuiet: true }));
      else if (!c.lines.speaking) s.react?.('egill', 'k6_egill_frog');
      break;
    }
    case 'help': {
      const point = c.stones.targets.find(t => t.name === event.stone).point;
      if (event.level === 'hint') stones.glitter(event.stone);
      else if (event.level === 'name') {
        stones.glitter(event.stone);
        const help = c.stoneHints = (c.stoneHints ?? 0) + 1;
        if (help === 1) c.lines.say('mosi', 'k6_mosi_flat');
        else if (help === 3) c.lines.say('egill', 'k6_egill_stone', { ifQuiet: true });
        else s.sfx('starBell', { frequency: 660, level: .21, pan: point.x < mosi.raw.root.position.x ? -.24 : .24 });
        egill.lookAt(point, { weight: .6, maxAngle: 45, maxPitch: 39 });
        pointWithHead(c, point);
      }
      break;
    }
    default:
      break;
  }
}

/**
 * The frog on a wobbly stone hops off it into the water, with a splash and a ring where it lands (or, in the water already, back up
 * onto its stone). A tap while it is in the air changes nothing.
 */
function frogHops(s, c, stoneId) {
  const name = `frog-${stoneId}`;
  const was = c.frogIn.get(name) ?? { inWater: false, hop: null, hops: 0 };
  if (was.hop && !was.hop.done) return;
  const hop = c.frogs.react(name);
  const into = !was.inWater;
  c.frogIn.set(name, { inWater: into, hop, hops: was.hops + 1 });
  sound(s, c, 'frog');
  const target = c.frogs.targets.find(t => t.name === name);
  s.after(was.hops ? FROG_LANDS.later : FROG_LANDS.first, () => {
    const at = target.point;
    c.world.forest?.rippleAt?.(at.x, at.z, into ? 0.5 : 0.3);
    if (into) {
      splash(c.world, new c.world.THREE.Vector3(at.x, FORD.level, at.z), { size: 0.45, seed: `frog ${stoneId} ${Math.round(s.time * 10)}` });
      sound(s, c, 'frogSplash', { level: 0.5 });
    }
    c.log({ type: 'frog', id: name, into, ring: [at.x, at.z] });
    return null;
  });
}

// 3. The slope: the ride up the path; on the ledge Mosi turns to the whole forest in the low sun; then to the mountain, whose path
// goes up into white cloud.
function* theSlope(s, c) {
  mark(c, 3);
  c.save('slope');
  const { mosi, egill, world } = c;
  yield s.goTo('hlid', {
    fade: c.resume === 'slope' ? 0 : 1.2,
    hold: () => {
      clearFord(c);
      mosi.place(SLOPE.from.at[0], SLOPE.from.at[1], headingTo(SLOPE.from.at, SLOPE.ride.at));
      cut(s, c, slopeFrame(c), { check: false });
      lightTo(world, EVENING.pool); // nearly night, as the ford left it (kafli6-looks.js: the evening after Slóeðla's song)
      return null;
    },
  });
  s.releaseLocation('ardalur');
  c.fx.cotton.ride();
  easeLight(world, EVENING.slope, 4);
  s.sfx('mountainWind',{level:.26,seconds:4});
  sound(s, c, 'forest', { calls: false });
  if (c.resume === 'slope') yield s.fade(0, 1);
  const up = mosi.walkTo([SLOPE.ride.at, SLOPE.ledge.at], { speed: RIDE.speed, turnRate: 60 });
  if(!c.reduced)for(const [sec,shot] of [[3.5,'hooves'],[6.55,'slope_ride'],[11,'path'],[16.2,'slope_ride']]){
    s.after(sec,()=>{
      if(c.scene===3&&!up.done)cut(s,c,slopeFrame(c,shot));
      return null;
    });
  }
  s.after(5.4,()=>{
    c.fx.cotton.release();
    s.sfx('mountainWind',{level:.49,seconds:5});
    return null;
  });
  soundWhile(s, c, 'step', 0.55, () => !up.done, { level: 0.5 });
  yield up;
  // he turns on the ledge: behind them, the whole forest
  yield mosi.turnTo(0, { rate: 70 });
  cut(s, c, 'view_east');
  // Egill looks at her glade, Mosi at Þórseðla (world/fjall slope.js GLADE, THORSEDLA)
  yield egill.lookAt([-832, 60, -192], { weight: 0.8, maxAngle: 80, maxPitch: 30 });
  yield s.wait(RIDE.turn);
  world.forest?.glade?.(true); // the slope (world/fjall createSlope): her glade's lilac glow, held while he speaks of it
  // Follow the fading light to the gold moving between the rocks. Track
  // his actual walk, then reopen the entire valley for the child's taps.
  const walker = world.forest?.thorsedla;
  if (!c.reduced && walker) s.after(3.55, () => {
    s.camera.move({target:out=>{
      const [x,z]=walker.at();
      return out.set(x+40,59,z+13);
    },fov:24,label:'across_the_valley'}, {duration:3.58,ease:'smooth'});
    return null;
  });
  yield* say(s, c, 'egill', 'k6_egill_glade');
  world.forest?.glade?.(false);
  yield mosi.lookAt([-1180, 120, -360], { weight: 0.6, maxAngle: 70, maxPitch: 30 });
  yield* say(s, c, 'mosi', 'k6_mosi_thorsedla');
  cut(s,c,{...SHOTS.hlid.view_east, target:[-1100,95,96], fov:47, label:'living_valley'});
  yield* livingValley(c);
  yield s.wait(0.8);
  // and to the mountain: the path goes up into the clouds
  for (const who of [mosi, egill]) yield who.lookAt(null);
  yield mosi.turnTo(150, { rate: 70 });
  cut(s, c, 'clouds_up');
  yield mosi.lookAt([-2458, 268, 160], { weight: 0.7, maxAngle: 70, maxPitch: 35 });
  yield egill.lookAt([-2458, 268, 160], { weight: 0.8, maxAngle: 70, maxPitch: 35 });
  yield s.wait(1);
  yield* say(s, c, 'mosi', 'k6_mosi_clouds');
  yield s.wait(1.4);
  for (const who of [mosi, egill]) yield who.lookAt(null);
}

// 4. The belt of cloud (task 2, kafli6-prints.js): Mosi steps into a print so big he fits in it. The child finds the next print and
// they count to six; the cloud thickens with each. At the sixth the ground thuds.
function* thePrints(s, c) {
  mark(c, 4);
  c.save('prints');
  const { mosi, egill, world } = c;
  const first = mosiAt(0);
  const [fx, fz] = way(first.heading);
  yield s.goTo('sky', {
    fade: c.resume === 'prints' ? 0 : 1.2,
    hold: () => {
      c.belt = world.forest;
      c.cloud = c.belt.cloud;
      c.prints = c.belt.prints;
      setCloud(c, CLOUD_BY_PRINT[0], 0);
      mosi.place(first.x - fx * STEP_IN, first.z - fz * STEP_IN, first.heading);
      cut(s, c, printShot(0, groundAt(c, PRINTS[0].position)), { check: false });
      lightTo(world, EVENING.inCloud);
      hideSky(c); // inside the cloud the sky's own sun and Mosi cloud (they take no fog) are not seen
      return null;
    },
  });
  s.releaseLocation('hlid');
  if (c.resume === 'prints') s.releaseLocation('ardalur');
  world.music?.setLevel?.(0, 3); // no music in the cloud: only the quiet, the wind, the steps and the roars
  sound(s, c, 'forest', { calls: false, level: 0, seconds: 3 });
  sound(s, c, 'mountainWind', { level: WIND, seconds: 3 });
  const firstView = printShot(0, groundAt(c, PRINTS[0].position));
  cut(s, c, { ...firstView, label: 'print_first' });
  if (c.resume === 'prints') yield s.fade(0, 1);
  const into = mosi.walkTo([[first.x, first.z]], { speed: 1.1, turnRate: 40 });
  soundWhile(s, c, 'step', 0.6, () => !into.done, { level: 0.6 });
  yield into;
  yield mosi.lookAt(c.prints.targets[0].point, { weight: 0.9, maxPitch: 50 });
  if (!c.reduced) {
    const [x,y,z] = firstView.position, [a,b,d] = firstView.target;
    s.camera.move({position:[x-.5,y+3.78,z+1],target:[a,b-.44,d+.16],fov:50,aerial:true,
      label:'inside_the_print'}, {duration:5.27,ease:'smooth'});
  }
  yield s.wait(0.8);
  yield* say(s, c, 'mosi', 'k6_mosi_print');
  yield egill.lookAt(c.prints.targets[0].point, { weight: 0.8, maxPitch: 50 });
  yield* say(s, c, 'egill', 'k6_egill_huge');
  yield mosi.lookAt(null);
  yield egill.lookAt(null);
  yield* printsTask(s, c);
  yield s.until(() => !mosi.raw.walking);
  yield s.wait(0.6);
  yield* say(s, c, 'mosi', 'k6_mosi_six');
  yield* passingShadow(c);
}

function* printsTask(s, c) {
  const task = createPrints({ count: PRINTS.length });
  c.printTask = task;
  const offs = PRINTS.map((_, k) => s.onTap(`print${k + 1}`, () => {
    const { counted } = task.tap(k, s.time);
    c.log({ type: 'tap', task: 'prints', index: k, counted });
  }));
  offs.push(s.onTap(null, event => {
    const where = groundUnder(c, event);
    task.tap(null, s.time, where);
    c.log({ type: 'tap', task: 'prints', index: null, counted: false });
  }));
  try {
    task.start(s.time);
    while (!task.state().done) {
      task.update(s.time);
      for (const event of task.events()) onPrint(s, c, event);
      yield;
    }
    for (const event of task.events()) onPrint(s, c, event);
  } finally {
    for (const off of offs) off();
    unaim(s, c);
  }
}

/** One of the prints' events, as the child sees it. */
function onPrint(s, c, event) {
  c.task('prints', event);
  const { mosi, prints, cloud } = c;
  switch (event.type) {
    case 'want': {
      unaim(s, c);
      const target = prints.targets[event.index];
      aim(s, c, target.name, target.point, PRINT_TAP);
      wait(s, c, 'prints', [target.name]);
      if (event.index > 0) cutSoon(s, c, { ...printShot(event.index, groundAt(c, PRINTS[event.index].position)), label: `print_${event.index}` });
      break;
    }
    case 'count': {
      const k = event.index;
      const target = prints.targets[k];
      unaim(s, c);
      if (event.by === 'egill') s.after(0, () => egillTaps(s, c, k)); // he finds it himself: he points, a trail of sparkles
      cloud.liftAt(target.point);
      prints.splash(k);
      prints.count(k);
      c.score.footprint(k);
      c.fx.print(k);
      if(k===0 || k===3)c.fx.cotton.glance(target.point);
      sound(s, c, 'countTone', { index: k + 1 });
      sound(s, c, 'wetStep', { level: 0.6 });
      c.lines.say('mosi', `k2_mosi_${k + 1}`);
      s.after(0.5, () => { prints.done(k); return null; });
      setCloud(c, CLOUD_BY_PRINT[k + 1]);
      // he walks on to the next, his front feet in its heel (at the sixth: on to the rock where they end)
      const next = mosiAt(k + 1);
      const on = mosi.walkTo([[next.x, next.z]], { speed: PRINT_WALK, turnRate: 50 });
      soundWhile(s, c, 'step', 0.6, () => !on.done, { level: 0.6 });
      if (k === PRINTS.length - 1) {
        s.sfx('mountainWind',{level:.025,seconds:.29});
        s.after(1.2, () => {
          thud(s, c);
          s.sfx('mountainWind',{level:WIND,seconds:1.5});
          return null;
        });
      }
      break;
    }
    case 'swirl':
      cloud.swirlAt(event.where ?? ahead(c, 8));
      break;
    case 'help':
      if (event.level === 'hint') prints.glimmer(event.index);
      break;
    default:
      break;
  }
}

/** The ground thuds (her step, near): pebbles hop, the camera shakes a moment (not with less motion), a deep thump. */
function thud(s, c) {
  const shake = !c.reduced;
  if (shake) {
    s.camera.handheld(0.6, { duration: 0.4 });
    s.after(0.6, () => s.camera.handheld(0, { duration: 0.8 }));
  }
  thump(s, c, { db: -4, cutoff: 600, rate: 0.85 });
  sound(s, c, 'step', { level: 1.6 });
  c.fx.thunder();
  c.log({ type: 'thud', handheld: shake });
}

// 5. The call (task 3, kafli6-call.js): where the prints end all is white. Egill taps Mosi and he calls with his little roar; she
// answers from a side, heard that side and lighting the fog gold there; the child taps that way and Mosi walks there. Three rounds,
// nearer each time; at the third Egill calls with them.
function* theCall(s, c) {
  mark(c, 5);
  c.save('call');
  const { mosi } = c;
  yield s.until(() => !mosi.raw.walking);
  const stand = callStand(0, []);
  mosi.turnTo(stand.heading, { rate: 40 });
  cutSoon(s, c, { ...callShot(stand, groundAt(c, [stand.x, stand.z])), label: 'call_0' });
  yield s.wait(1);
  yield mosi.lookAt(EGILL_HEAD, { weight: 0.6, maxAngle: 70, maxPitch: 35 });
  yield* say(s, c, 'mosi', 'k6_mosi_end');
  yield mosi.lookAt(null);
  yield* callTask(s, c);
}

function* callTask(s, c) {
  const task = createCall();
  c.callTask = task;
  const offs = [s.onTap('mosi', () => c.log({ type: 'tap', task: 'call', on: 'mosi', counted: task.tapMosi(s.time).counted }))];
  for (const direction of DIRECTIONS) {
    offs.push(s.onTap(`dir-${direction}`, () => c.log({ type: 'tap', task: 'call', on: direction, counted: task.tapDirection(direction, s.time).counted })));
  }
  // a tap on no target is a third of the screen: left, ahead or right
  offs.push(s.onTap(null, event => {
    if (task.state().phase !== 'listen') return;
    const direction = thirdOf(event.x, screenWidth(c));
    c.log({ type: 'tap', task: 'call', on: direction, third: true, counted: task.tapDirection(direction, s.time).counted });
  }));
  try {
    task.start(s.time);
    while (task.state().phase !== 'done') {
      task.update(s.time);
      for (const event of task.events()) onCall(s, c, event);
      yield;
    }
    for (const event of task.events()) onCall(s, c, event);
  } finally {
    for (const off of offs) off();
    unaim(s, c);
    unbeckon(c);
    c.cloud.glow(null);
  }
}

/** Where Mosi stands in round `round` of the call (the ways she answered before it). */
const standIn = (c, round) => callStand(round, c.callTask.directions);

/** One of the call's events, as the child sees and hears it. */
// Keep Mosi facing away from us while the child picks a direction. Once they
// choose, follow him from different sides as he steps into that stream of light.
function throughMist(c, to, round) {
  const [dx, dz] = way(to.heading);
  const offset = (along, up, side) => out => {
    const p = c.mosi.raw.root.position;
    return out.set(p.x + dx*along - dz*side, p.y + up, p.z + dz*along + dx*side);
  };
  const views = [[5, 3.3, -6.5], [1, 5.5, 7.6], [-5.7, 2.35, -4.7]];
  return { position: offset(...views[round]), target: offset(.8, 2.2, 0), fov: 45, label: 'mist_walk_' + round };
}

function onCall(s, c, event) {
  c.task('call', event);
  const { mosi, cloud } = c;
  const stand = standIn(c, event.round ?? c.callTask.state().round);
  switch (event.type) {
    case 'ask':
      unaim(s, c);
      if (event.round > 0) {
        const view = callShot(stand, groundAt(c, [stand.x, stand.z]));
        view.position[1] += event.round === 1 ? 2.2 : -.66;
        cutSoon(s, c, { ...view, label: 'call_' + event.round });
      }
      aim(s, c, 'mosi', 'mosi', 2.6);
      wait(s, c, 'call', ['mosi']);
      beckon(s, c, ['mosi'], BECKON.mosi); // Mosi glitters: he is the one to tap
      mosi.lookAt(EGILL_HEAD, { weight: 0.5, maxAngle: 70, maxPitch: 35 });
      break;
    case 'call':
      unaim(s, c);
      unbeckon(c);
      mosi.lookAt(null);
      smallRoar(s, c, { seconds: ANSWER.mosi });
      sound(s, c, 'mosiRoar');
      c.fx.call();
      c.log({ type: 'mosiRoar', round: event.round, by: event.by });
      break;
    case 'answer': {
      const { round, direction, strong } = event;
      farRoar(s, c, { distance: CALL.her[round], pan: ROAR_PAN[direction], louder: strong ? STRONG : 1 });
      c.log({ type: 'herRoar', round, direction, again: event.again, strong });
      cloud.glow(glowAt(c, stand, direction), Math.min(1, GLOW[round] * (strong ? STRONG : 1)));
      herAnswers(s, c, stand, round, direction);
      c.fx.answer(glowAt(c,stand,direction),round,stand);
      if (round === 2 && !event.again) s.after(1.4, () => say(s, c, 'egill', 'k6_egill_gramedla'));
      if (!event.again) {
        for (const d of DIRECTIONS) aim(s, c, `dir-${d}`, glowAt(c, stand, d), WAY_TAP);
        wait(s, c, 'call', DIRECTIONS.map(d => `dir-${d}`));
        beckon(s, c, DIRECTIONS.map(d => `dir-${d}`), BECKON.ways); // the three ways glitter alike: her roar says which
      }
      break;
    }
    case 'swirl': {
      const [x, , z] = pointToward(stand, event.direction, SWIRL_AT);
      cloud.swirlAt([x, z]);
      break;
    }
    case 'again':
      c.lines.say('mosi', 'k6_mosi_listen', { ifQuiet: true });
      break;
    case 'help':
      if (event.level === 'name') pointWithHead(c, glowAt(c, stand, event.direction));
      break;
    case 'walk': {
      unaim(s, c);
      unbeckon(c);
      cloud.glow(null);
      const to = standIn(c, event.round + 1);
      c.fx.walk(stand, to);
      c.score.respond(['grazers', 'frogs', 'lizards'][event.round]);
      pointWithHead(c, [to.x, mosi.raw.root.position.y + 2.5, to.z]);
      s.after(0, function* walk() {
        yield s.wait(3.25);
        c.her.fadeOut();
        cutSoon(s, c, throughMist(c, to, event.round));
        const going = mosi.walkTo([[to.x, to.z]], { speed: CALL_WALK, turnRate: 45 });
        soundWhile(s, c, 'step', 0.62, () => !going.done, { level: 0.6 });
        yield going;
        yield mosi.turnTo(to.heading, { rate: 45 });
        c.callTask.arrived(s.time);
      });
      break;
    }
    default:
      break;
  }
}

/** Her roar `distance` m off (FAR_ROAR): { level, cutoff (Hz, or null: none), tail (s) }. */
export function farRoarAt(distance) {
  const rows = FAR_ROAR;
  const d = Math.min(rows.at(-1).distance, Math.max(rows[0].distance, distance));
  const k = rows.findIndex(row => row.distance >= d);
  const a = rows[Math.max(0, k - 1)], b = rows[k];
  const u = a === b ? 1 : (d - a.distance) / (b.distance - a.distance);
  const pick = u >= 1 ? b : u <= 0 ? a : null;
  const db = pick ? pick.db : a.db + (b.db - a.db) * u;
  const tail = pick ? pick.tail : a.tail + (b.tail - a.tail) * u;
  let cutoff = pick ? pick.cutoff : Math.round(Math.exp(Math.log(a.cutoff ?? OPEN) + (Math.log(b.cutoff ?? OPEN) - Math.log(a.cutoff ?? OPEN)) * u));
  if (cutoff >= OPEN) cutoff = null;
  return { level: 10 ** (db / 20), cutoff, tail };
}
/** Her answer in the call, `distance` m off and from `pan` (`louder`: the help's stronger answer), in the chapter's log. */
function farRoar(s, c, { distance, pan = 0, louder = 1 }) {
  const { level, cutoff, tail } = farRoarAt(distance);
  sound(s, c, 'gramedlaRoar', { level: Math.min(1.2, level * louder), pan, distance, ...(cutoff ? { cutoff } : {}), ...(tail ? { tail } : {}) });
}

/**
 * She answers: from the second round her shape in the glow (kafli6-gramedla.js shape: in the first she is too far off to be seen),
 * her roar clip and a step toward them with a thud, nearer each round.
 */
function herAnswers(s, c, stand, round, direction) {
  c.her.shape(round, direction, stand);
}

/** Her footfall in the call and as she steps out (kafli6-gramedla.js): far and to the side in the call, near and shaking after. */
function footfall(s, c, { round = null, direction = 'ahead', near = false, tremble = false } = {}) {
  if (round === 1) thump(s, c, { db: -16, cutoff: 300, rate: 0.85, pan: ROAR_PAN[direction] });
  else if (round === 2) {
    thump(s, c, { db: -7, cutoff: 500, rate: 0.85, pan: ROAR_PAN[direction] });
    tremor(s, c, 0.35);
  } else {
    thump(s, c, { db: near ? -3 : -8 });
    if (tremble) tremor(s, c, 0.45);
  }
  c.fx.thunder();
  c.log({ type: 'thud', her: true, round, handheld: !c.reduced && (round === 2 || tremble) });
}
/** The camera trembles a moment with her step (not with less motion). */
function tremor(s, c, level) {
  if (c.reduced) return;
  s.camera.handheld(level, { duration: 0.25 });
  s.after(0.45, () => { s.camera.handheld(0, { duration: 0.7 }); return null; });
}

// 6. She steps out of the cloud, two heavy steps, and stops over them. She tilts her head and blinks, bows to sniff Egill (he laughs),
// Mosi asks her; her roar of joy blows the cloud away in a ring and the sunset comes through. "Hún segir já!" The gift, her nod, and
// the sixth star over her head. Her life is kafli6-gramedla.js; the shots are MEET_FRAMES, round where the call left Mosi.
function* sheComes(s, c) {
  mark(c, 6);
  c.save('meet');
  const { mosi, egill, world, her } = c;
  yield s.until(() => !mosi.raw.walking);
  const stand = callStand(3, c.callTask.directions);
  const ground = groundAt(c, [stand.x, stand.z]);
  c.meet = { stand, ground };
  c.belt?.summit?.place(stand); // the top's shape ahead of them, seen over the bank once her roar has blown the cloud away
  const shot = name => ({ ...meetFrame(name, stand, ground, tallScreen(c)), label: name });
  cut(s,c,shot('arrival_step'));
  setCloud(c, MEET_CLOUD, HER_STEP_OUT.thin); // she steps out of the white: it thins round them, so all three are seen
  for (const who of [mosi, egill]) who.lookAt(HER_HEAD, { weight: 0.8, maxAngle: 80, maxPitch: 45 });
  yield* her.stepOut();
  // Follow the last footfall all the way up to her curious face.
  const reveal = shot('arrival_step');
  reveal.target = her.points().head.toArray();
  if (c.reduced) {
    // Let her face enter the quiet shot too.
    cut(s,c,shot('she_comes'));
    yield s.wait(5.45);
  }
  else yield s.camera.move(reveal, { duration: 5.45 });
  if (!c.reduced) {
    // Egill and Mosi stay as big as they are, and she looms up behind them
    const a = THREE.MathUtils.degToRad(mosi.raw.heading), [back, side, up] = LOOMS.off;
    const way = [-Math.cos(a) * back - Math.sin(a) * side, up, -Math.sin(a) * back + Math.cos(a) * side];
    const looming = dollyZoom({ ...LOOMS, way, distance: Math.hypot(back, side, up), subject: 'egill.head', point: out => egill.raw.headPosition(out), now: () => s.time, viewOf: s.camera.viewOf });
    cut(s, c, looming);
    s.after(LOOMS.held, () => looming.start());
  }
  yield s.all(s.wait(3.65), s.after(.22, () => say(s, c, 'egill', 'k6_egill_mist', { hold: .16 })));
  cut(s,c,shot('eye'));
  c.gramedla.blink();
  yield s.wait(3.1);
  cut(s, c, shot('tilt'));
  yield* her.tilt();
  cut(s, c, shot('sniff_close'));
  c.fx.cotton.tickle();
  const dip = dipHead(c); // Mosi lowers his head in greeting: his frill out of her way to Egill
  yield* her.bowAndSniff({ laugh: function* laugh() {
    yield* say(s,c,'egill','k6_egill_hi');
    yield* hello(c);
  } });
  dip.up();
  cut(s, c, shot('invite'));
  yield* say(s, c, 'mosi', 'k6_mosi_invite');
  yield s.wait(0.4);
  // her roar of joy: the cloud blows away in a ring, the sunset comes through, the music is back
  cut(s, c, shot('roar_wide'));
  yield* her.roarYes({
    invite: () => touchHer(c,'kall','Kallaðu með Grameðlu',9),
    roared: () => {
      c.log({ type: 'herRoar', scene: 6 });
      world.music?.setLevel?.(1, 2); // the theme swells back under her roar, full as the cloud flies off
    },
    blow: () => {
      const at = c.gramedla.raw.root.position;
      const blown = c.cloud.blowAway({ from: [at.x, at.z] });
      s.sfx('mountainSurge');
      c.fx.flash(her.points().snout,16);
      c.fx.waves(at.clone().add(new THREE.Vector3(0,.37,0)),COLOURS[3],7);
      c.fx.burst(her.points().snout,COLOURS[3],3);
      c.log({ type: 'blow' });
      easeLight(world, AFTER_ROAR, 3); // out of the cloud's grey to the nearly-night sky over it, clearer: the sunset waits for the top
      sound(s, c, 'mountainWind', { level: 0, seconds: 2 }); // the wind of the cloud goes with it
      sound(s, c, 'forest', { calls: false, level: 1, seconds: 2 });
      return blown;
    },
  });
  showSky(c); // the cloud is gone: the sun and the Mosi cloud are back in the sky
  easeLight(world, AFTER_ROAR, 1.5); // a thin haze stays: the cloud lies round them still, below the top
  yield s.wait(0.6);
  yield* say(s, c, 'mosi', 'k6_mosi_yes');
  yield* say(s, c, 'mosi', 'k6_mosi_gift');
  yield her.nod(); // and she snorts: yes
  yield s.wait(0.4);
  cut(s, c, shot('star_up'));
  sound(s, c, 'star');
  const from = world.resolvePoint(STAR_FROM, new world.THREE.Vector3());
  c.log({ type: 'star', id: 'k6_gramedla', from: from.toArray(), head: c.her.points().head.toArray() });
  // Mark the climb before a tap can write the sixth star.
  c.save('climb');
  const star = s.star('k6_gramedla', STAR_FROM, echoStar(c));
  yield s.wait(1.4);
  yield* say(s, c, 'mosi', 'k6_mosi_star');
  yield star;
  yield s.wait(0.8);
}

// Frame each face against the same line of travel. Follow the run closely
// but let the saddle and the runner bob independently of the lens.
function promiseFrame(c, runner) {
  const {s,meet} = c;
  const actor = (runner ? c.mosi : c.egill).raw;
  const [dx,dz] = way(meet.stand.heading);
  const p = actor.headPosition(new THREE.Vector3()), q = new THREE.Vector3();
  let last = s.time;
  const follow = (ahead,up,right) => out => {
    const dt = s.time-last;
    if (dt > 0) {
      const y = p.y;
      actor.headPosition(q);
      p.lerp(q,1-Math.exp(-dt*20));
      p.y=THREE.MathUtils.lerp(y,q.y,1-Math.exp(-dt*5.6));
      last=s.time;
    }
    return out.set(p.x+dx*ahead-dz*right,p.y+up,p.z+dz*ahead+dx*right);
  };
  return runner
    ? {position:follow(10.15,1,.54),target:follow(-.86,-.54,.05),fov:35,label:'wait_for_me'}
    : {position:follow(2.64,-.06,.65),target:follow(-.02,-.15,.09),fov:28,label:'i_will_wait',aerial:true};
}

// 7. Mosi steps out of her way and she lays her head down on the ground; a tap on it or on Egill (or 6 s) and Egill floats up onto
// it. She rises and turns, and he sees over everything from up there. She tramps up the last slope, Mosi running beside her ("Bíddu…
// eftir… mér!"), up out of the last of the cloud onto the wide top in the sunset, and far below Flugeðla comes up out of the sea of
// cloud. The chapter ends in the book.
function* upToTheTop(s, c) {
  mark(c, 7);
  const { mosi, egill, world, her } = c;
  const { stand, ground } = c.meet;
  const shot = name => ({ ...climbFrame(name, stand, ground, tallScreen(c)), label: name });
  cut(s, c, shot('head_down'));
  for (const who of [mosi, egill]) who.lookAt(HER_HEAD, { weight: 0.6, maxAngle: 70, maxPitch: 40 });
  yield runBeside(s, c, [forward(stand, -0.5, MOSI_ASIDE[1] * 0.5), forward(stand, MOSI_ASIDE[0], MOSI_ASIDE[1])], { speed: 2 });
  yield s.all(mosi.raw.turnTo(stand.heading, { rate: 60 }), her.headDown()); // he turns to watch while she lays her head down
  c.seat = createSeat(c.gramedla.raw, HEAD_SEAT);
  const seatPoint = out => out.copy(c.seat.update()).addScaledVector(UP, 0.6);
  aim(s, c, 'gramedla-head', seatPoint, 2.2);
  aim(s, c, 'egill', EGILL_HEAD, 1);
  wait(s, c, 'head', ['gramedla-head', 'egill']);
  beckon(s, c, ['gramedla-head'], BECKON.head); // her head glitters, as Þórseðla's did: Egill goes over onto it
  let tapped;
  try {
    tapped = yield s.race(s.tap(['gramedla-head', 'egill']), s.wait(HEAD_WAIT));
  } finally {
    unaim(s, c);
    unbeckon(c);
  }
  c.log({ type: 'onHerHead', tapped: tapped ?? null });
  for (const who of [mosi, egill]) who.lookAt(null);
  sound(s, c, 'float');
  s.after(FLOAT_UP * 0.4, () => { egill.raw.play('sit', { fade: 0.5 }); return null; }); // he comes down onto her head sitting, astride
  yield floatTo(egill.raw, c.seat, { duration: FLOAT_UP, carryLegs: true });
  c.riding = ride(egill.raw, c.seat, { settle: 0 });
  c.saddle.hide();
  c.log({ type: 'seated' });
  // she rises with him and turns the way they go
  const turning = s.after(0, function* turn() {
    yield c.gramedla.raw.turnTo(stand.heading + 90, { rate: TURN_RATE });
    yield c.gramedla.raw.turnTo(stand.heading, { rate: TURN_RATE });
  });
  yield s.all(her.rise(), turning);
  cut(s, c, headShot(c));
  world.music?.setLevel?.(.28,2);
  c.score.climb();
  if (!c.reduced) s.after(2.7, () => {cut(s,c,shot('feet')); return null;});
  yield s.wait(4.2);
  // the tramp up the last slope, Mosi running beside her, puffing
  if (c.reduced) cut(s,c,shot('feet'));
  s.after(c.reduced ? 2.7 : 1.15, () => {
    cut(s,c,c.reduced ? shot('climb_side') : promiseFrame(c,true));
    return null;
  });
  c.log({ type: 'tramp' });
  const march = her.trampUp([forward(stand, CLIMB_FROM + MARCH)], { speed: CLIMB_PACE });
  const beside = runBeside(s, c, [forward(stand, CLIMB_FROM + 3, RUN_SIDE), forward(stand, CLIMB_FROM + MARCH - 1.5, RUN_SIDE)]);
  soundWhile(s, c, 'step', 0.3, () => !beside.done, { level: 0.6 });
  footfalls(s, c, march, -6);
  yield s.wait(1.4);
  yield* say(s, c, 'mosi', 'k6_mosi_wait');
  egill.lookAt('mosi.head', { weight: .85, maxAngle: 66, maxPitch: 38 });
  if (!c.reduced) cut(s,c,promiseFrame(c,false));
  const answer = s.after(.25, () => say(s, c, 'egill', 'k6_egill_wait', { hold: .16 }));
  yield s.all(march, beside, answer);
  if (!c.reduced) cut(s, c, shot('climb_side'));
  c.score.promise();
  if (remembers(s, 'thorsedla_blink')) c.fx.valleyReply();
  mosi.blink();
  yield s.wait(2.85);
  egill.lookAt(null);
  cut(s,c,headShot(c));
  s.sfx('blow');
  yield* veilPass(c);
  // the top: up out of the sea of cloud past the last wisp
  let top = null, slope = null;
  yield s.goTo('toppur', {
    hold: () => {
      top = world.forest;
      slope = topWay(top);
      const heading = headingTo(slope[0], slope[1]);
      slope[0] = slope[2]; // her way's inside point, on the brow's last gentle metre: her head already over the top's grass
      her.place(slope[0], heading);
      const [mx, mz] = aside(slope[0], heading, 1.2, RUN_SIDE); // a little ahead of her: on her right the brow lies further out
      mosi.place(mx, mz, heading);
      lightTo(world, LOOKS.sunset); // the top's own scene: the sunset he picked, from the first frame of above_clouds
      c.evening?.restore(); // and its water, Mosi cloud and light on things as the top had them
      top.veil?.setLevel(1); // the last wisp of the cloud by its south-west rim
      // the top's first shot under the black too: the picture that comes up is above_clouds, never the top through the climb's camera
      cut(s, c, aboveShot(c, slope[2], headingTo(slope[1], slope[2])));
      return null;
    },
  });
  s.releaseLocation('sky');
  c.cloudReduced = c.cloud?.reduced;
  c.cloud = c.belt = c.prints = null;
  c.score.summit();
  // No further roar or call here. The soft bed under the last wisp is
  // forest wind again. Leave Egill's line and Flugeðla's arrival clear.
  c.clearShadow = cloudShadow(c, aboveShot(c, slope[2], headingTo(slope[1], slope[2])));
  s.sfx('forest', { calls: false, level: .19, seconds: 1.24 });
  s.after(1.54, () => {
    if (!c.reduced && c.egill.raw.clips?.has('wave') && c.seat?.grips?.right) seatedGreeting(c, 2.82);
    return null;
  });
  s.after(4.63, () => {
    s.sfx('forest', { calls: false, level: 1, seconds: 1.45 });
    s.sfx('travelReply', { place: 'summit' });
    return null;
  });
  // up over the brow onto the flat, on toward her room, where they stand whole on the top before Egill's line
  const end = topEnd(top); // TOP_END.walk m on toward her room; Mosi on her right, 1 m back
  const { at: stop, heading: towards } = end.her;
  c.topStop = { at: stop, heading: towards };
  for (let k = 1; k <= VEIL_STEPS; k++) s.after((k * VEIL_OUT) / VEIL_STEPS, () => { top.veil?.setLevel(1 - k / VEIL_STEPS); return null; });
  const up = her.trampUp([stop], { speed: CLIMB_PACE });
  const by = runBeside(s, c, [end.mosi.at], { speed: CLIMB_PACE * 1.1 });
  footfalls(s, c, up, -8);
  const line = s.after(ABOVE_LINE + 1.1, function* above() { yield* say(s, c, 'egill', 'k6_egill_above'); });
  yield s.all(up, by, line, s.wait(ABOVE_HOLD));
  // they stand, Mosi puffing, and far below a speck comes up out of the sea: Flugeðla
  cut(s, c, topShot(c, stop, towards));
  s.after(0, function* far() { yield* speck(s, c, stop, towards); });
  yield s.wait(TOP_HOLD);
  c.log({ type: 'tramped' });
  yield s.wait(0.2);
  yield* say(s, c, 'mosi', 'k6_mosi_room');
  c.fx.cotton.summit();
  if(!c.reduced) {
    // Let Mosi try to stifle a sneeze before we return to all six lights.
    const eye=mosi.raw.headPosition(new THREE.Vector3());
    eye.y+=.39;
    const dir=new THREE.Vector3(...topShot(c,stop,towards).position).sub(eye).normalize();
    const pos=eye.clone().addScaledVector(dir,tallScreen(c)?7.8:6.25);
    cut(s,c,{position:pos.toArray(),target:eye.toArray(),fov:tallScreen(c)?41:43,label:'mosi_tickle'});
  }
  yield s.wait(1.6);
  s.sfx('flyers',{pan:.5,level:.48,cutoff:1550,tail:1});
  s.sfx('grazers',{pan:-.4,level:.36,cutoff:1200});
  yield s.wait(3.6);
  const last = topShot(c, stop, towards);
  if(!c.reduced)cut(s,c,topShot(c,stop,towards));
  const [dx, dz] = way(towards);
  last.position[0] += dx * 3.15;
  last.position[1] += 1.5;
  last.position[2] += dz * 3.15;
  c.score.friends();
  c.fx.answerFriends();
  if (c.reduced) yield s.wait(5.2);
  else yield s.camera.move(last, { duration: 5.2 });
  c.save('top');
  mark(c, 'end');
  s.fade(0.45, 1.6);
  s.journal.open('dinosaurs', { nod: 'gramedla' });
  s.after(TO_THE_MAP, () => {
    if (s.journal.isOpen && s.journal.tab === 'dinosaurs') s.journal.open('map');
  });
  yield s.wait(TO_THE_MAP + 0.4);
}

/** Scene 7's shot `name` for Mosi at `stand` on `ground` (CLIMB_FRAMES, its `tall` frame when `tall`, else the route's meetShot). */
function climbFrame(name, stand, ground, tall = false) {
  const frame = tall && CLIMB_FRAMES[name]?.tall ? CLIMB_FRAMES[name].tall : CLIMB_FRAMES[name];
  if (!frame) return meetShot(name, stand, ground);
  const [fx, fz] = way(stand.heading);
  const at = ([a, right, y]) => [stand.x + fx * a - fz * right, ground + y, stand.z + fz * a + fx * right];
  return { position: at(frame.position), target: at(frame.target), fov: frame.fov };
}
/** From her head (HEAD_FRAME), round the seat as it is now. */
function headShot(c) {
  const bottom = c.seat.update().clone().addScaledVector(UP, SIT_DEPTH);
  const [fx, fz] = way(c.gramedla.raw.heading);
  const at = ([a, u, r]) => [bottom.x + fx * a - fz * r, bottom.y + u, bottom.z + fz * a + fx * r];
  return { position: at(HEAD_FRAME.from), target: at(HEAD_FRAME.at), fov: HEAD_FRAME.fov, label: 'on_her_head' };
}
/** The top wide (TOP_FRAME) round where she stops, facing `heading` (her way back out to the rim is behind her). */
function topShot(c, [x, z], heading) {
  const frame = tallScreen(c) ? TOP_FRAME.tall : TOP_FRAME;
  const ground = c.world.heightAt(x, z);
  const [fx, fz] = way(heading);
  const at = ([along, u, r]) => [x - fx * along - fz * r, ground + u, z - fz * along + fx * r];
  return { position: at(frame.from), target: at(frame.at), fov: frame.fov, label: 'top_wide' };
}
/** Up over the brow (ABOVE_FRAME), round the rim at [x, z] where she comes up going `heading`. */
function aboveShot(c, rim, heading) {
  const frame = tallScreen(c) ? ABOVE_FRAME.tall : ABOVE_FRAME;
  const from = aside(rim, heading, frame.from[0], frame.from[2]);
  const to = aside(rim, heading, frame.at[0], frame.at[2]);
  const ground = c.world.heightAt(from[0], from[1]);
  return { position: [from[0], ground + frame.from[1], from[1]], target: [to[0], ground + frame.at[1], to[1]], fov: frame.fov, label: 'above_clouds' };
}
/** [x, z] `ahead` m along `heading` from [x, z] and `right` m to its right. */
function aside([x, z], heading, ahead, right) {
  const [fx, fz] = way(heading);
  return [x + fx * ahead - fz * right, z + fz * ahead + fx * right];
}
/** Her footfall (thump, dB) every STRIDE.footfall s (or `every`) while `going` (a Handle) is not done. */
function footfalls(s, c, going, db, every = STRIDE.footfall) {
  s.after(0, function* falling() {
    yield s.wait(every * 0.5);
    while (!going.done && !c.ended) {
      thump(s, c, { db });
      yield s.wait(every);
    }
  });
}
/**
 * Flugeðla far below them (SPECK): `out` m past where she stands, back over the rim, she flies up out of the sea of cloud and on
 * along it, never near (kafli4-flugedla.js holdHer, flyPath).
 */
function* speck(s, c, [x, z], heading) {
  const back = heading + 180;
  const [sx, sz] = aside([x, z], back, SPECK.out, SPECK.side);
  const [ex, ez] = aside([x, z], back, SPECK.out - 10, SPECK.side + SPECK.rise);
  const flier = c.flugedla.raw;
  const held = holdHer(c);
  held.place(new THREE.Vector3(sx, SPECK.from, sz), headingTo([sx, sz], [ex, ez]));
  flier.root.visible = true;
  c.log({ type: 'speck' });
  const mid = [(sx + ex) / 2, (SPECK.from + SPECK.to) / 2 + 3, (sz + ez) / 2];
  yield* flyPath(s, c, held, { points: [[sx, SPECK.from, sz], mid, [ex, SPECK.to, ez]], seconds: SPECK.seconds, clips: [[0, 'fly', 0.4]], landing: null });
}

// ---------------------------------------------------------------------------------------------

const way = heading => [Math.cos((heading * Math.PI) / 180), Math.sin((heading * Math.PI) / 180)];
/** [x, z] `distance` m ahead of `stand` on its heading, and `right` m to its right. */
function forward(stand, distance, right = 0) {
  const [fx, fz] = way(stand.heading);
  return [stand.x + fx * distance - fz * right, stand.z + fz * distance + fx * right];
}
const TURN = { left: -CALL.angle, ahead: 0, right: CALL.angle };
/** [x, y, z] `distance` m from `stand` the way `direction` is from his heading, 1.5 m over the ground. */
function pointToward(stand, direction, distance) {
  const [dx, dz] = way(stand.heading + TURN[direction]);
  return [stand.x + dx * distance, 0, stand.z + dz * distance];
}
/** The ground under [x, z] in the place in view. */
const groundAt = (c, [x, z]) => c.world.heightAt(x, z);
/** A point `distance` m ahead of Mosi on the ground. */
function ahead(c, distance) {
  const { x, z } = c.mosi.raw.root.position;
  const [fx, fz] = way(c.mosi.raw.heading);
  return [x + fx * distance, z + fz * distance];
}

/**
 * Where the fog glows when she answers from `direction`: the route's point (directionPoint). On a tablet held upright the director
 * keeps the shot's width (engine/camera/director.js fits the fov), so the gold stays in its third of the screen there too.
 */
function glowAt(c, stand, direction) {
  return directionPoint(stand, direction, groundAt(c, [stand.x, stand.z]));
}

/** Where a tap on no target lands on the ground ([x, z]), near Mosi: a ray from the camera through it. */
function groundUnder(c, { x, y }) {
  const { world } = c;
  const box = world.renderer?.domElement?.getBoundingClientRect?.() ?? { width: 1280, height: 800 };
  const ray = new world.THREE.Raycaster();
  ray.setFromCamera(new world.THREE.Vector2((x / box.width) * 2 - 1, 1 - (y / box.height) * 2), world.camera);
  const plane = new world.THREE.Plane(new world.THREE.Vector3(0, 1, 0), -c.mosi.raw.root.position.y);
  const hit = ray.ray.intersectPlane(plane, new world.THREE.Vector3());
  if (!hit || hit.distanceTo(world.camera.position) > 40) return ahead(c, 8);
  return [hit.x, hit.z];
}
const screenWidth = c => c.world.renderer?.domElement?.getBoundingClientRect?.().width ?? 1280;

// The sky's own decorations (engine/sun-face.js, added by main.js): the smiling sun with its overlay and nightcap, and the cloud
// shaped like Mosi. They take no fog, so inside the cloud they would show through the white.
const SKY_DECOR = ['SunFace', 'SunHandsAndMouth', 'SunNightcap', 'MosiCloud'];
/** Hide the sky's decorations, remembering how each was. */
function hideSky(c) {
  if (c.skyHidden) return;
  c.skyHidden = new Map();
  for (const name of SKY_DECOR) {
    const object = c.world.scene.getObjectByName(name);
    if (!object) continue;
    c.skyHidden.set(object, object.visible);
    object.visible = false;
  }
  c.log({ type: 'sky', hidden: true, count: c.skyHidden.size });
}
/** Put them back as they were (also when the chapter ends or is left: setUp's close). */
function showSky(c) {
  if (!c.skyHidden) return;
  for (const [object, visible] of c.skyHidden) object.visible = visible;
  c.skyHidden = null;
  c.log({ type: 'sky', hidden: false });
}

/** The cloud's level, noted for the tests. */
function setCloud(c, level, seconds) {
  c.cloud.setLevel(level, seconds);
  c.log({ type: 'cloudLevel', level });
}

/**
 * Her footfall (sfx.js gramedlaThump, "Grameðla kemur!"'s recording) at `db`, through a low-pass at `cutoff` Hz (duller far off), at
 * `rate` (a little slower: heavier), from `pan`.
 */
function thump(s, c, { db, cutoff = 700, rate = 0.9, pan = 0 }) {
  sound(s, c, 'gramedlaThump', { level: 10 ** (db / 20), cutoff, rate, ...(pan ? { pan } : {}) });
}

/** A cut that keeps the director's rule: it waits until MIN_SHOT after the last one (a newer one waiting takes its place). */
function cutSoon(s, c, shot) {
  const token = {};
  c.cutToken = token;
  const due = (c.lastCut ?? -Infinity) + MIN_SHOT - s.time;
  if (due <= 0) return cut(s, c, shot);
  s.after(due, () => { if (c.cutToken === token) cut(s, c, shot); return null; });
  return null;
}
function cut(s, c, shot, options = {}) {
  c.cutToken = null;
  c.shotLabel = typeof shot === 'string' ? shot : shot?.label ?? null;
  if (options.check !== false) c.lastCut = s.time;
  return s.camera.cut(shot, options);
}

/** Less motion: the page's ask (prefers-reduced-motion), ?reduced=1, or what a test's world says. */
function reducedMotion(world) {
  if (typeof world.reduced === 'boolean') return world.reduced;
  const params = new URLSearchParams(globalThis.location?.search ?? '');
  return params.get('reduced') === '1' || Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

/**
 * A scene's own line, one voice at a time: it waits for the help's line under way (c.lines), and `c.saying` counts the lines under
 * way, so the help's lines wait for them.
 */
function* say(s, c, speaker, id, options) {
  c.saying = (c.saying ?? 0) + 1;
  try {
    if (c.lines.queue.speaking) yield s.until(() => !c.lines.queue.speaking);
    yield s.say(speaker, id, options);
  } finally {
    c.saying--;
  }
}

/**
 * The help's lines, the counts and "Úps", one at a time (kafli4-flight-play.js lineQueue, `queue`), and never over a scene's own
 * line (say): while one is said an `ifQuiet` line is not said at all, and any other waits until it is over, in the order asked.
 */
function helpLines(s, c) {
  const queue = lineQueue(s);
  const held = [];
  return {
    queue,
    get speaking() { return queue.speaking || held.length > 0; },
    say(speaker, id, options = {}) {
      if (!c.saying && !held.length) return queue.say(speaker, id, options);
      if (options.ifQuiet) return null;
      held.push([speaker, id, options]);
      if (held.length === 1) {
        s.after(0, function* afterTheLine() {
          yield s.until(() => !c.saying);
          while (held.length) queue.say(...held.shift());
        });
      }
      return null;
    },
  };
}

/** A sound effect, noted in the chapter's log. */
function sound(s, c, name, detail) {
  c.log({ type: 'sound', name, ...(detail ?? {}) });
  s.sfx(name, detail);
}
/** The sound `name` every `every` s while `going()`. */
function soundWhile(s, c, name, every, going, detail) {
  s.after(0, function* sounding() {
    while (going() && !c.ended) {
      sound(s, c, name, detail);
      yield s.wait(every);
    }
  });
}

/** A tap target (`point` null: none), kept in `c.aims` by name for the videos' child (kafli6-demo.js) and the tests. */
function aim(s, c, name, point, radius) {
  s.target(name, point ? { point, radius } : null);
  if (point) c.aims[name] = point;
  else delete c.aims[name];
}
/** Every target off, and nothing waits. */
function unaim(s, c) {
  for (const name of Object.keys(c.aims)) aim(s, c, name, null);
  c.waiting = null;
}
/** A task waits for one of `names` from now (the tests look that each is on the screen). */
function wait(s, c, task, names) {
  c.waiting = { task, names, since: s.time };
}

/** Note when a scene starts (world.chapterTimeline, for captures and probes). */
function mark(c, scene) {
  c.scene = scene;
  c.world.chapterTimeline?.push({ scene, at: c.s.time });
}

// ---------------------------------------------------------------------------------------------

export { SHOWS };

export const chapter = {
  id: 'kafli6',
  title: titleOf('kafli6'),
  next: 'hatid', // the festival (chapters/hatid.js): it follows Grameðla's star
  softFocus: true, // behind the goodbyes' faces the banks are out of focus (a shot's `soft`: engine/soft-focus.js)
  look: 'kafli6Clear', // the sun's place, the sky's light on things, the fog's baked glow and the picture's colours; the light itself is kafli6-looks.js's from the first frame
  savings: ['ljos', 'litur', 'rammi', 'villur', 'skogur'], // the same picture for less work (engine/savings.js); the pool's crowds move and are no actors, so their shadows keep their rate
  theme: 'kafli2/theme.json', // Mosi's travelling theme, at the ford and on the slope; none in the cloud, and back, bigger, after the roar
  start: 'ardalur',
  locations: {
    // Árdalurinn round the far pool, as chapter 5 leaves it, and the ford above the falls, with chapter 6's lines of sight kept clear
    ardalur: { build: world => buildPool(world, { fresh: true, pond: true, at: [FORD.centre], views: [...ARDALUR_VIEWS, ...FAREWELL_VIEWS], keep: ARDALUR_KEEP }), shots: SHOTS.ardalur },
    // `slice`: main.js builds them ahead a slice at a time, under the title and the first scenes; without it they are built at once
    hlid: { build: (world, { slice } = {}) => createSlope(world, { memories, slice }), shots: SHOTS.hlid },
    sky: { build: (world, { slice } = {}) => createBelt(world, { prints: PRINTS, printSize: PRINT_SIZE, reduced: reducedMotion(world), clear: BELT_CLEAR, slice }), shots: SHOTS.sky },
    toppur: { build: (world, { slice } = {}) => createTop(world, { slice }), shots: SHOTS.toppur },
  },
  prepare: ['hlid', 'sky', 'toppur'],
  actors: {
    mosi: { url: '../assets/characters/mosi.glb', position: [SPOTS.mosi[0], 0, SPOTS.mosi[1]], heading: headingTo(SPOTS.mosi, WEST) },
    egill: { url: '../assets/characters/egill.glb', position: [SPOTS.egill[0], 0, SPOTS.egill[1]], heading: headingTo(SPOTS.egill, WEST) },
    sloedla: { url: '../assets/characters/parasaurolophus.glb', position: [REED_STEPS[0].at[0], 0, REED_STEPS[0].at[1]], heading: REED_STEPS[0].heading },
    flugedla: { url: '../assets/characters/pteranodon.glb', position: [FAR_POOL.landing[0], 0, FAR_POOL.landing[1]], heading: FAR_POOL.facing },
    gramedla: { url: '../assets/characters/trex.glb', position: [0, 0, 0], heading: 0 },
  },
  // Caption names in chapter 5's colours; Grameðla speaks no line (she roars, snorts and nods: Mosi says what she means)
  cast: {
    mosi: { name: 'Mosi', colour: '#4f5433' },
    egill: { name: 'Egill', colour: '#355774' },
    sloedla: { name: 'Slóeðla', colour: '#4b6fa4' },
    flugedla: { name: 'Flugeðla', colour: '#955055' },
  },
  lines: Object.fromEntries(Object.entries({ ...WORDS, ...COUNTS }).map(([id, text]) => [id, { text, audio: id }])),
  startShot: 'pool_west',

  warmUp(world) {
    const objects = [...world.actors.values()].map(actor => actor.root);
    const tall = world.camera.aspect < 1;
    const farewell = Object.keys(FAREWELL_FRAMES).map(name => farewellFrame(name, tall));
    return { objects, shots: ['pool_west', ...farewell, 'ford_arrive'], dispose() {} };
  },
  /**
   * What the story makes along the way, from the seed at the pool and the stones at the ford to the two of them over the clouds: drawn
   * once while the start button waits (main.js: warmTheRest).
   */
  things: async world => standIns(world, [
    ...sparkleKinds(world), ...cottonKinds(), ...stoneKinds(), ...await critterKinds(world, ['frog'], { asMade: true }), ...landKinds(), ...gardenKinds(),
    ...traceKinds(), ...valleyKinds(world), ...digitKinds(), ...glitterKinds(world), ...starKinds(), ...skyKinds(world),
  ]),
  shots: {}, // every shot belongs to its place: chapter.locations.<place>.shots

  *script(s) {
    const c = setUp(s);
    const { mosi, egill, flugedla, world } = c;
    // As chapter 5 ended: Egill and Mosi at the water across from the reed, Flugeðla in the shallows, Slóeðla out in the pool, all
    // turned west after Grameðla's roar; she herself is far off, hidden
    world.forest?.life?.arrive?.();
    mosi.place(SPOTS.mosi[0], SPOTS.mosi[1], headingTo(SPOTS.mosi, WEST));
    egill.place(SPOTS.egill[0], SPOTS.egill[1], headingTo(SPOTS.egill, WEST));
    flugedla.place(FAR_POOL.landing[0], FAR_POOL.landing[1], headingTo(FAR_POOL.landing, WEST));
    poolAsLeft(c);
    // the light as chapter 5 left it, the night after Slóeðla's song (kafli6-looks.js), and the sun in its nightcap all chapter long
    c.evening = startEvening(world);
    s.sun.cap(1);
    c.her.hide();
    c.saddle.hide();
    const close = c.run();
    try {
      yield s.camera.cut('pool_west', { check: false });
      yield s.ready(); // the start button; immediate in captures
      if (demoAsked()) startDemoChild(s, c); // a child's hands for the owner's videos (?kafli6=pikk)
      if (!c.resume) yield s.fade(0, 0.8);
      yield* story(s, c);
    } finally {
      close();
    }
  },
};

/** Slóeðla out in the pool as chapter 5 leaves her (her life, kafli5-sloedla.js, run on behind the black until she stands still), turned west. */
function poolAsLeft(c) {
  const life = c.sloedlaLife;
  life.courage = COURAGE[REED_STEPS.length];
  life.wade();
  const settle = () => {
    for (let t = 0, still = 0; t < 90 && still < 6; t += 0.1) {
      c.sloedla.raw.update(0.1);
      still = life.moving ? 0 : still + 0.1;
    }
  };
  settle();
  life.face(headingTo(WADE.at, WEST));
  settle();
  life.idle();
}

// The recorded sounds the chapter plays (sfx.js SAMPLES): her roar, breath and footfall, Mosi's little roar, the ford, her prints, the wind.
const RECORDINGS = ['gladeHum', 'flyers', 'grazers', 'wingbeat', 'gramedlaRoar', 'gramedlaExhale', 'gramedlaThump', 'mosiRoar', 'hoofStone', 'stoneRock', 'frogSplash', 'wetStep', 'mountainWind'];

/** The scenes' shared state `c` (world.chapterState: for captures, probes and tests). `c.run()` starts what runs every frame. */
function setUp(s) {
  const mosi = s.actor('mosi');
  const egill = s.actor('egill');
  const sloedla = s.actor('sloedla');
  const flugedla = s.actor('flugedla');
  const gramedla = s.actor('gramedla');
  const world = mosi.raw.world;
  world.chapterTimeline = [];
  const c = { s, world, mosi, egill, sloedla, flugedla, gramedla, saying: 0, aims: {}, waiting: null, steps: STEPS, taskLog: [], chapterLog: [] };
  c.log = entry => c.chapterLog.push({ ...entry, at: s.time, scene: c.scene });
  c.task = (task, event) => c.taskLog.push({ task, ...event, at: event.time ?? s.time });
  c.reduced = reducedMotion(world);
  const stars = s.journal.stars;
  const keys = [...Object.values(MOUNTAIN), 'hatid', STORY_COMPLETE];
  c.resume = mountainCheckpoint({ stars, seen: keys.filter(id => s.journal.hasSeen(id)) });
  const remember = !stars.includes('k6_gramedla') || c.resume === 'climb';
  c.save = key => { if (remember) s.journal.seen(MOUNTAIN[key]); };
  // the chapter's recordings, fetched now (sfx.js loads them when first asked for): there by the ford's first stone
  preloadSamples(world.sound?.context ?? null, RECORDINGS);
  c.lines = helpLines(s, c); // the help's lines, the counts and "Úps": one at a time, never over a scene's own line
  c.footfall = detail => footfall(s, c, detail); // her steps (kafli6-gramedla.js)
  c.sfx = (name, detail) => sound(s, c, name, detail); // her roars and breaths, in the chapter's log
  c.her = gramedlaLife(s, c);
  c.sloedlaLife = sloedlaLife(sloedla);
  c.saddle = createSaddle(mosi.raw);
  c.feet = feetOnTheGround(c); // Mosi and Grameðla stand on the ground the eye sees, tilted with its slopes
  world.chapterState = c;
  c.run = () => {
    c.score = mountainScore(c);
    c.fx = mountainEffects(c);
    s.after(0, function* mountainLight() {
      while(!c.ended) {
        c.fx.update(s.time);
        yield;
      }
    });
    return () => {
      c.ended = true;
      c.clearShadow?.();
      c.fx.dispose();
      clearFord(c); // left at the ford: its stones and frogs
      c.saddle.dispose();
      showSky(c); // the sky as the engine had it, however the chapter ends or is left
      c.evening?.restore(); // and its water, Mosi cloud and light on things (the sun keeps its cap, as chapter 5 leaves it)
      c.her.dispose(); // her skin's shared material back on her model
      c.feet(); // their feet as every other chapter has them
      world.music?.setLevel?.(1, 1);
    };
  };
  return c;
}

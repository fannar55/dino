// Chapter 5: Boð til Slóeðlu (an invitation for Slóeðla), docs/superpowers/specs/2026-11-07-kafli-5-bod-til-sloedlu-design.md.
// At the far pool where chapter 4 ends, the false horn sounds from the reed again. Slóeðla hides there, shy: she cannot remember her
// song and dares not sing. The animals that came along each sing one tone of it, and Egill leads them, first following a light
// (phrases 1 and 2), then from memory (3 and 4), so her song comes back phrase by phrase and she comes out of the reed a step after
// each. She wades into the pool and plays it whole while Egill taps along, takes the invitation and the fifth star, and Grameðla
// answers from far in the west.
//
// One place, Árdalurinn round the far pool (`tjorn`: world/ardalur built only there, createArdalur's `at`), in chapter 4's frame and
// at real size: metres, +X east and -Z north, headings in degrees (0 faces +X, 90 faces +Z). The pool's spots and shots are in
// kafli5-pool.js, her song in kafli5-song.js, the task's rules in kafli5-choir.js (a state machine on the game clock), her life in
// kafli5-sloedla.js and the tones in engine/audio/choir-sounds.js. The golden afternoon sun (engine/looks.js goldenAfternoon)
// stands at heading 215, 14 degrees up.
//
// Chunks 1 and 2 (the plan's Tasks 4 and 5): the place, the animals and her model in their real look; her life in the reed and out of it (kafli5-sloedla.js: she hides, peeks, walks a step out after each phrase, shy to
// brave, and wades out for the whole song). The scenes:
//   1 the map draws piece e; the false horn from the reed; "Þarna aftur!" "Hún er í sefinu."
//   2 Egill and Mosi walk down to the water across from the reed, her crest over it; a tap on the reed (or 8 s) and she peeks out;
//     the invitation and her answer; as Mosi says the animals remember, they set off round the pool to their places
//   3 the five groups come to their places, and each sings its tone once, low to high; "Hjálpaðu þeim, Egill..."
//   4-5 the choir (kafli5-choir.js): a light, a tap, a tone, a note flying to her crest and her horn; after each phrase she plays it
//     whole and comes a step out of the reed
//   6 out in the pool she plays the whole song, the child taps along on the beat, Flugeðla beats the time; her thanks and the star
//   7 a deep roar far in the west; everyone turns; the lines; the book
//
// Scene 6's set alone is the book's tile "Djamm skógarins" (`show`, at the end of this file; ?chapter=djamm).
import { FAR_POOL } from './kafli4-route.js';
import { inviteGame } from './game-invitations.js';
import { askFriend, canAskFriend, askBack, courage, friendLine, birdName } from '../engine/friends/story.js';
import { answerToName, onTheBank } from './kafli4-shore.js';
import { titleOf } from '../engine/book/story-titles.js';
import { lineQueue } from './kafli4-flight-play.js';
import { CHOIR, GROUPS, STEPS, SPOTS, WADE, WEST, SHOTS, SHOWS, seatsOf, around, headingTo } from './kafli5-pool.js';
import { MELODY, TEMPO, LAYER_LEVELS, PHRASE_LAYERS, CALM } from './kafli5-song.js';
import { SONG } from './kafli5-set.js';
import { CAMERA, danceBeatAt, sectionAt, shielded } from './kafli5-video.js';
import { createDances } from './kafli5-dances.js';
import { createShow } from './kafli5-show.js';
import { createPeople } from './kafli5-people.js';
import { createChoir, ECHO, NOTE, WHOLE } from './kafli5-choir.js';
import { createStems } from '../engine/audio/stems.js';
import { createSong } from '../engine/audio/song.js';
import { sloedlaLife, COURAGE } from './kafli5-sloedla.js';
import { buildPool, TAP_HEIGHT } from './kafli5-place.js';
import { mapMoment } from '../engine/scene/map-moment-scene.js';
import { createChoirSounds, loadChoirRecordings } from '../engine/audio/choir-sounds.js';
import { preloadSamples, sampleReady } from '../engine/audio/sfx.js';
import { demoAsked, startDemoChild } from './kafli5-demo.js';
import { SWIM_STROKE } from '../engine/audio/fen-sounds.js';
import { endCard, playStart } from '../engine/book/show-cards.js';
import { leaveShow } from '../engine/book/show-player.js';
import { POND, pondCheckpoint } from '../engine/save.js';
import { keyKinds, makeKeys } from './kafli5-keys.js';
import { cliffKinds } from './kafli5-art.js';
import { starKinds } from './kafli1-star.js';
import { sparkleKinds } from '../world/props/sparkles.js';
import { standIns } from '../engine/stand-ins.js';
import { pondMagic, songStar, westward } from './kafli5-magic.js';
import { createDusk } from '../engine/show/dusk.js';
import { createBigNumber } from '../engine/show/big-number.js';
import { lookMixAt } from './kafli5-show-score.js';
import { composeTune } from './kafli5-compose.js';

const LEVEL = FAR_POOL.level;

const WORDS = {
  k5_mosi_again: 'Þarna aftur!',
  k5_flugedla_reed: 'Hún er í sefinu.',
  k5_mosi_map: 'Að tjörninni hennar Slóeðlu.',
  k5_mosi_invite: 'Halló, Slóeðla! Viltu koma á Stjörnuhátíðina í kvöld?',
  k5_sloedla_forgot: 'Ég… ég man ekki lagið mitt. Og ég þori ekki að syngja.',
  k5_mosi_animals: 'Dýrin sungu alltaf með þér. Þau muna það!',
  k5_mosi_help: 'Hjálpaðu þeim, Egill. Pikkaðu á dýrið sem lýsist upp.',
  k5_sloedla_mine: 'Þetta… þetta var lagið mitt!',
  k5_mosi_remember: 'Nú manst þú röðina, Egill!',
  k5_sloedla_thanks: 'Takk, Egill. Ég skal leiða sönginn á hátíðinni!',
  k5_mosi_star: 'Fimmta stjarnan!',
  k5_mosi_gramedla: 'Grameðla… hún heyrði lagið.',
  k5_egill_quiet: 'Uss… ég heyri í henni.',
  k5_egill_together: 'Ég skal syngja með þér.',
  k5_egill_frogs: 'Ha ha! Þeir kunna lagið!',
  k5_egill_memory: 'Ég man það líka!',
  k5_egill_closer: 'Hún er að koma!',
  k5_egill_hum: 'Mmm, mmm…',
  k5_egill_brave: 'Þú þorðir!',
  k5_egill_next: 'Förum við þangað næst?',
  k5_mosi_longest: 'Lengsta ferðin. Yfir ána við fossinn.',
  k5_mosi_grazers: 'Grasbítarnir!', k5_mosi_turtles: 'Skjaldbökurnar!', k5_mosi_frogs: 'Froskarnir!',
  k5_mosi_lizards: 'Smáeðlurnar!', k5_mosi_flyers: 'Flugdýrin!',
};
/** Mosi's name for each group, as he points at it (the help at 10 s). */
export const NAMES = Object.fromEntries(GROUPS.map(group => [group, `k5_mosi_${group}`]));

const EGILL_HEAD = { actor: 'egill', part: 'head' };
const MOSI_HEAD = { actor: 'mosi', part: 'head' };
const HER_HEAD = { actor: 'sloedla', part: 'head' };
const STAR_FROM = { actor: 'sloedla', part: 'head', offset: [0, 1.4, 0] }; // the star rises from over her crest
const REED_POINT = [FAR_POOL.farReed[0], LEVEL + 2.6, FAR_POOL.farReed[1]]; // over the reed, where her crest shows
const REED_RADIUS = 5; // m: the reed's tap circle
const PEEK_AFTER = 8; // s: she peeks out by herself if the reed is not tapped
const PEEK_HOLD = 3; // s her eyes stay over the reed
const GLOW = '#ffd56a'; // the light on a group's place
// How fast each group goes to its place (m/s), and the shortest and longest the way may take (s).
const GOING = { grazers: 1.6, lizards: 2.6, flyers: 6, turtles: 1, frogs: 1 };
const GOING_SECONDS = [7, 17];
const CHOIR_SIZE = { grazers: 3, lizards: 6, flyers: 4 }; // how many of those that came stand in the choir (the rest stay put)
const BETWEEN = 0.8; // s from a phrase's step out to the next phrase (the choir's clock stands still meanwhile)
// Grameðla's roar (scene 7), the cliffhanger of the game so far: it stands over everything said in the scene (its loudest second
// about -15 LUFS by the file and the gains, where Mosi's and Egill's lines round it have -17 to -18), still 2 dB under the roar the
// child knows from chapter 3's lookout: far off, deep and big, and it comes in a swell of half a second, not a bang. It was 0.3
// until 2026-11-18, 3 LU under Mosi's lines. `cuts`: s into it the far party stops dead (as the roar swells, so it is the roar that
// stops it); `quiet`: s from the roar to Mosi's line, the turn and then a breath of real quiet.
const ROAR = { level: 0.8, cuts: 0.35, quiet: 4.8 };
// The music (assets/audio/kafli5/song/, tools/kafli5-song.mjs). Scenes 4 and 5: the band's loop under the choir, a part of the band
// joining after each phrase (kafli5-song.js LAYER_LEVELS, PHRASE_LAYERS). Scene 6: DJ Flugeðla's whole set, streamed, which the
// scene is cut to by its sections, her lines and its cues (SONG.set, beats from the set's start).
const SONG_BASE = new URL('../assets/audio/kafli5/song/', import.meta.url);
const SET = SONG.set;
const BEAT = 60 / TEMPO.bpm;
// s: the far band fades in as the task starts, and a part joins. The loop is blended into the set as a DJ blends two records: the
// set starts on a sixteenth beat of the loop (its bars 1 and 5, where its chords are the set's first: Em7, A7), the loop's drums and
// bass leave over `rhythm` (the set brings its own, muffled, and two kicks a hair apart would flam) and its guitars over `out`.
const BAND = { in: 2, join: 1.5, turn: 16, rhythm: 2 * BEAT, out: 8 * BEAT };
// The set's level against the theme's place in the mix: a party is louder than a walk (chapter 4's flight song: 1.3), and the owner
// asked for it a little louder than its first 1.4 (2026-11-11): 2 dB up.
export const SET_LEVEL = 1.75;
const SET_TAIL = 2.4; // s after the set's last hit before she speaks: its ring
// A hand on the fader (the owner's yes of 2026-11-18): the set's level is ridden through the scene as a DJ's hand would, in slow
// moves a child does not hear as the volume being touched. By the file the last chorus does not top the first drop at one level
// (its first two bars play 0.2 LU under the drop's: -10.7 against -10.5 LUFS, the song of 2026-11-20), so the show's end did not
// top its middle: it is pulled back a little through the build and brought up again over the count's last bar, so the drop comes
// out of less; pulled back as the record stops in the ending that is not one, and pushed up under "Einu sinni enn!" to FINALE,
// where the last chorus opens about 1 LU over the first drop, the loudest music of the night, and stays to the last hit. Each
// { beat, level, seconds }: from the set's beat `beat` the level goes to `level` over `seconds`.
// (The page's limiter, engine/audio/output.js, takes about 0.2 dB off the highest peaks at SET_LEVEL and 0.5 dB at FINALE, by a
// model of it fed the file: the ride is neither flattened nor clipped. The song of 2026-11-20 has its highest peak in the last
// chorus (beat 432, 0.3 dB over the first song's peak there), and at 2.1, where FINALE stood until then, a recording of the
// chapter touched full scale on it: at 2.0 the highest peak is as far under full scale as it was, about 0.3 dB.)
export const FINALE = 2.0;
const PULLED_BACK = 1.5;
const partBeat = id => SET.sections.find(section => section.id === id).startBeat;
// Only whole phrases that begin on a camera cut. Stay out of the rewind,
// countdown, freeze and fader ramps. Store the musical name, never a timer.
export const CONCERT_RETURNS = ['warmup', 'tuneA', 'grazers', 'flyers', 'break', 'rise', 'drop', 'freeze', 'crowd', 'lastchorus']
  .map(id => ({ id, beat: partBeat(id), marker: 'pond-set-' + id }));
export const RIDE = [
  { beat: partBeat('rise'), level: PULLED_BACK, seconds: 8 * BEAT }, // "Vængina upp!": back a little, through the build
  { beat: partBeat('drop') - 4, level: SET_LEVEL, seconds: 4 * BEAT }, // "Tveir! Einn!": up again, into the drop
  { beat: partBeat('fakeend'), level: PULLED_BACK, seconds: 4 * BEAT }, // the record stops: back with it
  { beat: partBeat('lastchorus') - 4, level: FINALE, seconds: 4 * BEAT }, // "Einu sinni enn!": up, into the last chorus
];
// After "Góða nótt" the party goes on, far away in the forest (the owner's yes of 2026-11-18: the pool fell to near silence after
// the loudest four minutes of the game): the band's loop again, on the same beat, from the set's last hit, its far copy and a
// little of its drums and guitars (the far copy alone is all low end, which a tablet's speaker does not play): about -26 LUFS by
// the files and the gains, 6 LU under a spoken line, and 8 dB lower still while a line is said (stems.js dips it). It plays under
// her thanks and the star, until Grameðla's roar stops it dead. `in`: s it takes to come; `cut`: s to go.
export const PARTY = { layers: { far: 0.35, drums: 0.3, music: 0.45 }, in: 3, cut: 0.08 };
// The choir's shot turns gently toward the group that sings: this share of the way from its own aim to the group, over `seconds`
// (all five groups and the reed stay in frame, at 16:10 and upright); with less motion it holds still.
// The share is halved until every group and the reed are inside FRAMED of the frame from its middle (an upright screen turns less).
const LEAN = { share: 0.15, seconds: 1.6, framed: 0.9, tries: 4 };
// The sound outside the song (the owner, 2026-11-11: all was silent until the song began). The pool's own bed (sfx.js 'fen': water on
// the bank, the reed, a frog or a drip now and then) from the first moment, the water alone while the choir is listened to (a frog
// of the bed is not a frog of the choir) and under the set, and whole again after it. A calm music (kafli5-song.js CALM: the set's
// quiet record, a layer of the loop) until she says her song is lost: a breath of no music, and it is back as Mosi says the animals
// remember, until the choir's band takes its place (the first recording had ten seconds of next to nothing while they walked to
// their places). After the set the party is heard on from far away (PARTY) until the roar stops it dead, and the pool's small
// sounds stop with it: the roar rolls out over nothing, and then it is really quiet for a breath. The calm music comes again
// with Mosi's line after that, and the pool's frogs, until the last line is said: it is gone when the book opens (the book holds
// the game's sound, and a loop cut by it stutters). And what happens is heard, with the game's own sounds:
const CALLS = { grazers: 'grazers', turtles: 'turtleCall', frogs: 'frog', lizards: 'lizards', flyers: 'flyers' }; // each group's own voice (sfx.js)
const CALL = { first: 0.5, apart: 0.8, level: 0.7 }; // s: the groups answer one after another as they set off
const ON_THE_WAY = [['flyers', 2], ['grazers', 4.5], ['lizards', 7]]; // those that walk or fly round the pool call once on the way (s into scene 3)
const STEPS_DOWN = { every: 0.62, level: 0.55 }; // Mosi's footfalls as he walks down to the water (1 m/s)
const TURN_STEPS = { at: [0.5, 1.2, 1.9, 2.6], level: 0.45 }; // and as he turns to the roar
const LAST_FADE = 2.2; // s the calm music takes to go after the last line, before the book opens
const TO_THE_MAP = 1.2; // s the book shows its dinosaurs (Slóeðla nodding) before it turns to the map, as chapter 4's

// ---------------------------------------------------------------------------------------------

function* story(s, c) {
  const { resume } = c;
  if (!resume) {
    yield* mapAndPool(s, c);
    yield* shyInTheReed(s, c);
    yield* takeTheirPlaces(s, c);
  } else if (typeof resume === 'number') {
    c.mosi.place(...SPOTS.mosi, headingTo(SPOTS.mosi, SPOTS.reed));
    c.egill.place(...SPOTS.egill, headingTo(SPOTS.egill, SPOTS.reed));
    c.her.settle(Math.min(STEPS.length - 1, resume));
    sendTheChoir(c, { atOnce: true });
    sound(s, c, 'fen', { calls: false });
    yield s.until(() => GROUPS.every(group => c.members[group].every(b => !b.trip)));
    if (resume < MELODY.length) c.keys = makeKeys(c);
    else bandUp(c);
  } else {
    yield* onTheStage(s,c);
    mark(c, 6);
    if (resume === 'concert') {
      sound(s,c,'fen',{calls:false});
      yield* theSet(s,c);
    } else {
      c.night = createDusk(c.world);
      c.night.mix(lookMixAt(SET.endBeat, { reduced: c.reduced }));
      s.sun.cap(1);
      c.nightfall = true;
      farParty(c,true);
      sound(s,c,'fen');
    }
  }
  if (!resume || typeof resume === 'number') {
    if (!resume || resume < MELODY.length) yield* theChoir(s, c, resume || 0);
    yield* theWholeSong(s, c);
  }
  if (resume !== 'west') {
    if (resume !== 'invite') yield* thanks(s, c);
    yield* pondInvitation(s, c);
  }
  yield* answerFromAfar(s, c);
}

// 1. The map draws the way from Flugeðla's tree to Slóeðla's pool, over the pool as chapter 4 left it; then the false horn from the
// reed once more.
function* mapAndPool(s, c) {
  mark(c, 1);
  const { mosi, egill, flugedla, world } = c;
  sound(s, c, 'fen'); // the pool, as chapter 4 left it
  calm(c, true);
  yield mosi.lookAt(EGILL_HEAD, { weight: 0.6, maxAngle: 70, maxPitch: 35 });
  yield s.wait(2.2); // the pool as chapter 4 left it, before the map
  const visitor=world.forest?.life?.pool?.visitor;
  const name=visitor && canAskFriend(s,c) && birdName(s);
  if (name) {
    const p=visitor.gather.at;
    yield egill.turnTo(headingTo(FAR_POOL.bank,[p.x,p.z]), {rate:135});
    yield* onTheBank(c,visitor);
    yield* friendLine(s,'fq_egill_hi_'+name);
    yield* answerToName(c,visitor,name);
    yield s.camera.cut('pool_open');
    egill.lookAt(null);
    yield egill.turnTo(headingTo(FAR_POOL.bank,FAR_POOL.farReed), {rate:105});
  }
  yield* mapMoment(s, c, { pieces: ['e'], line: 'k5_mosi_map', speak: (speaker, id) => say(s, c, speaker, id) });
  yield s.wait(0.8);
  yield s.camera.cut('reed_close');
  yield s.wait(0.4);
  c.sounds.falseHorn({ pan: panOf(world, REED_POINT) });
  c.log({ type: 'falseHorn' });
  c.pond.listen();
  for (const who of [mosi, egill, flugedla]) yield who.lookAt(REED_POINT, { weight: 0.8, maxAngle: 70, maxPitch: 30 });
  yield s.wait(4.2);
  yield s.camera.cut('pool_open');
  yield* say(s, c, 'mosi', 'k5_mosi_again');
  yield flugedla.lookAt(EGILL_HEAD, { weight: 0.6, maxAngle: 70, maxPitch: 45 });
  yield* say(s, c, 'flugedla', 'k5_flugedla_reed');
  yield s.wait(1.2);
}

// Only the first frog volunteers. Its real pad is already in place, long
// before the choir assembles or any notes can count towards a phrase.
function* firstCroak(s, c) {
  const life = c.world.forest?.life, frog = life?.pool?.frogs?.[0];
  if (frog) {
    const {x,y,z} = frog.gather.at;
    yield s.camera.cut({position:[x+3.33,y+1.23,z+.73],target:[x,y+.37,z],fov:33,label:'first_croak'}, {check:false});
    yield s.wait(.46);
    life.hop(frog, {height:c.reduced ? .11 : .48, seconds:.56});
  }
  s.sfx('frog', {pan:-.12});
  yield s.wait(.57);
  if (frog) {
    const {x,z} = frog.gather.at;
    c.world.forest.rippleAt?.(x,z,.57);
  }
  yield s.wait(.73);
}

// His shoulder and the first little singer look across the water. Return
// to this angle when she comes out of the reeds to sing with him.
function acrossThePond(nearer=false) {
  const [x,z] = SPOTS.egill;
  return nearer
    ? {position:[x+1.86,LEVEL+.78,z+1.12],target:[x-5.51,LEVEL+.83,z-5.5],fov:24,label:'pond_duet'}
    : {position:[x+1.64,LEVEL+.82,z+1.21],target:[x-5.21,LEVEL+.82,z-6.15],fov:24,label:'across_the_reeds'};
}

// Keep these turns in the silence after Slóeðla loses her song. Her peek
// has to finish before the reverse shot, or we see only an empty reed.
function* talkAcrossThePool(s, c, face) {
  const {egill,mosi,her,sloedla} = c;
  const [x,z] = SPOTS.egill;
  const shared = acrossThePond();
  const friends = {position:[x-6.55,LEVEL+1.57,z-4.04],target:[x+1.64,LEVEL+1.61,z-1.59],fov:36,label:'with_mosi'};
  let frame = 'bank_offer';
  function show(shot) {
    if (frame !== shot) s.camera.cut(shot, {check:false});
    frame = shot;
  }
  let spoken = false;
  function* react(id, phase) {
    if (phase === 'ask') {
      if (!her.peeking) her.peek(true);
      if (!spoken && !c.reduced) {
        // Let Egill finish his first question over her listening face.
        s.after(1.22,()=>{ show(face); return null; });
      }
      spoken=true;
      if (id === 'mosi') {
        egill.lookAt(MOSI_HEAD, {weight:.84,maxAngle:80,maxPitch:34});
        mosi.raw.nod();
        if (c.reduced) show(friends);
        else {
          show({...friends,target:[x,LEVEL+.85,z],fov:26});
          s.camera.move(friends,{duration:2.7,ease:'smooth'});
        }
      } else if (id === 'up') {
        show('bank_offer');
        egill.lookAt([SPOTS.egill[0]-5, LEVEL+14, SPOTS.egill[1]-5], {maxPitch:26});
        if (!c.reduced) s.camera.move({target:[x,LEVEL+.84,z],fov:35},{duration:2.35,ease:'smooth'});
      } else {
        if (id === 'sometimes') show({position:[x-1.6,LEVEL+.82,z-1.08],target:[x-.06,LEVEL+.64,z-.06],fov:27,label:'sometimes'});
        if (id === 'sloedla_hum') show(shared);
        egill.raw.nod();
      }
    } else if (phase === 'answer') {
      egill.lookAt(REED_POINT, {weight:.84,maxAngle:70,maxPitch:36});
      if (id === 'sloedla_quiet' || id === 'sloedla_frogs' || id === 'sometimes' || id === 'up') show(face);
      sloedla.blink();
      if (id === 'sloedla_quiet') sloedla.closeEyes(.36, {duration:.6});
    } else if (phase === 'after') {
      sloedla.openEyes({duration:.32});
      if (id === 'mosi') {
        mosi.lookAt(REED_POINT,{weight:.7,maxPitch:30});
        yield s.wait(.46);
        mosi.raw.nod();
        yield s.wait(.92);
      } else if (id === 'sloedla_frogs') {
        yield* firstCroak(s,c);
        show(shared);
        sloedla.blink();
        yield s.wait(.86);
      } else if (id === 'sloedla_hum') {
        yield* say(s,c,'egill','k5_egill_hum',{hold:.17,humming:true,listen:false});
        her.blow({seconds:.72});
        c.sounds.horn(MELODY[1][0], {seconds:.73,level:.085});
        yield s.wait(1.64);
      }
    }
  }
  try {
    yield* askFriend(s,c,'sloedla',{react});
    if (spoken && !courage(s)) show(face);
    yield* askBack(s,c,{react});
  } finally {
    if (spoken) {
      her.peek(false);
      sloedla.openEyes({duration:.36});
      egill.lookAt(REED_POINT,{weight:.84,maxAngle:70,maxPitch:36});
      show('bank_offer');
    }
  }
}

/**
 * A cut to Egill and Mosi on the bank. Flugeðla stands beside the lens there, with no more of her in the picture than the tip of a
 * wing, and would draw her whole skin for it: she draws her half body (engine/character-lod.js userData.lodAtLeast), about 19,500
 * triangles fewer in every frame, for as long as the shot is held (and at most the first frame of the next).
 */
function bankTalk(s, c) {
  const cut = s.camera.cut('bank_talk');
  const { director } = c.world;
  const cuts = director?.cuts;
  const skins = [];
  c.flugedla.raw.model.traverse(o => { if (o.isSkinnedMesh && !o.name.endsWith(' shadow')) skins.push(o); });
  s.after(0, function* aside() {
    try {
      for (const skin of skins) skin.userData.lodAtLeast = 1;
      while (director?.mode === 'hold' && director.cuts === cuts) yield;
    } finally {
      for (const skin of skins) delete skin.userData.lodAtLeast;
    }
  });
  return cut;
}

// 2. Egill and Mosi go down to the water across from the reed; her crest over it. The child taps the reed and she peeks out (by
// herself after 8 s); the invitation and her answer. As Mosi says the animals remember her song, they set off round the pool.
function* shyInTheReed(s, c) {
  mark(c, 2);
  const { mosi, egill, flugedla } = c;
  yield mosi.lookAt(null);
  yield egill.lookAt(null);
  const down = s.all(mosi.walkTo([SPOTS.mosi], { speed: 1, turnRate: 50 }), egill.walkTo([SPOTS.egill], { speed: 0.75, turnRate: 70 }));
  yield bankTalk(s, c);
  let walking = true;
  soundWhile(s, c, 'step', STEPS_DOWN.every, () => walking, { level: STEPS_DOWN.level });
  yield s.all(down, s.after(.8, () => say(s, c, 'egill', 'k5_egill_quiet', { hold: .18 })));
  walking = false;
  mosi.turnTo(headingTo(SPOTS.mosi, SPOTS.reed), { rate: 40 });
  egill.turnTo(headingTo(SPOTS.egill, SPOTS.reed), { rate: 60 });
  yield mosi.lookAt(REED_POINT, { weight: 0.7, maxAngle: 70, maxPitch: 30 });
  yield egill.lookAt(REED_POINT, { weight: 0.8, maxAngle: 70, maxPitch: 30 });
  yield flugedla.lookAt(REED_POINT, { weight: 0.6, maxAngle: 70, maxPitch: 30 });
  yield s.wait(1.2);
  // her crest over the reed, and the reed is a tap target
  yield s.camera.cut('reed_close');
  aim(s, c, 'reed', REED_POINT, REED_RADIUS);
  let tapped;
  try {
    tapped = yield s.race(s.tap('reed'), s.until(c.pond.answered), s.wait(PEEK_AFTER));
  } finally {
    aim(s, c, 'reed', null);
  }
  c.log({ type: 'peek', tapped: tapped === 'reed' || c.pond.answered() });
  c.her.peek(true);
  c.pond.peek();
  sound(s, c, 'sailRise'); // the reed rustles round her as she rises
  // her place on the book's map, which her tile shows by: chapter 3's lookout marks it, so for a child who comes the whole way
  // nothing flies; one who comes without it (an address that names this chapter) gets it here, where she is first seen
  s.place('sloedla');
  yield s.wait(PEEK_HOLD);
  c.sloedla.blink();
  c.her.peek(false);
  yield s.wait(1.25);
  yield bankTalk(s, c);
  c.her.peek(true);
  yield* say(s, c, 'mosi', 'k5_mosi_invite');
  // On the second peek, look right into her eyes as she admits she's scared.
  const eyes = c.her.points().eyes;
  const close = new c.world.THREE.Vector3(...SHOTS.reed_close.position).lerp(eyes, .56);
  close.y = eyes.y + .44;
  const face = {position:close.toArray(), target:[eyes.x-.2,eyes.y-.2,eyes.z-.14], fov:24, soft:17, label:'in_the_reeds'};
  yield s.camera.cut(c.reduced ? face : {...face, target:eyes.toArray(), fov:29});
  yield s.wait(1.45);
  if (!c.reduced) s.camera.move(face,{duration:4.2,ease:'smooth'});
  c.sloedla.closeEyes(.55, { duration: .45 });
  const visitor=c.world.forest?.life?.pool?.visitor;
  if(visitor) s.after(3.1,()=>{
    const v=visitor.gather.at;
    if(!c.reduced)egill.turnTo(headingTo(SPOTS.egill,[v.x,v.z]),{rate:145});
    // The previous target is on the other side of the pond. Give his
    // eyes time to settle on the little face before we see him again.
    egill.lookAt([v.x,v.y+.74,v.z],{weight:.92,maxAngle:80,maxPitch:56});
    return null;
  });
  yield* say(s, c, 'sloedla', 'k5_sloedla_forgot');
  c.sloedla.openEyes({ duration: .4 });
  calm(c, false); // her song is lost: no music now, until the choir finds it
  c.her.peek(false);
  // Keep the pause in her line. The little animal that was afraid to
  // leave the ledge looks up at Egill before volunteering to sing.
  if(visitor){
    const v=visitor.gather.at, start=s.time;
    const eye=[v.x+2.48,v.y+.97,v.z-2.63];
    yield s.camera.cut({position:eye,target:[v.x-.48,v.y+.46,v.z-.75],fov:33,soft:14},{check:false});
    s.sfx('littleFlier',{pan:-.28,unsure:true});
    c.log({type:'littleWing',id:visitor.id});
    // Let him turn back while we see the flier, before the first syllable.
    if (!c.reduced) egill.turnTo(headingTo(SPOTS.egill, SPOTS.reed), { rate: 126 });
    egill.lookAt(REED_POINT, { weight: .84, maxAngle: 70, maxPitch: 36 });
    while(s.time-start<1.4) {
      const u=(s.time-start)/1.4;
      const lift=c.reduced ? .45 : Math.sin(Math.PI*u)**2;
      visitor.dance={turn:headingTo([v.x,v.z],SPOTS.egill)-visitor.gather.heading+17*lift,
        pitch:.09*lift,roll:-.08*lift,morphs:{'perch.0':1-lift,shy:lift}};
      yield;
    }
    visitor.dance=null;
  }else yield s.wait(1.4);
  yield s.camera.cut('bank_offer', { check: !visitor });
  mosi.lookAt(EGILL_HEAD, { weight: .72, maxPitch: 35 });
  egill.lookAt(REED_POINT, { weight: .84, maxPitch: 36 });
  yield s.wait(.4);
  if (canAskFriend(s,c)) yield* talkAcrossThePool(s,c,face);
  yield* say(s, c, 'egill', 'k5_egill_together', { hold: .28 });
  yield bankTalk(s, c);
  mosi.raw.nod?.();
  mosi.lookAt(REED_POINT, { weight: .7, maxPitch: 30 });
  sendTheChoir(c); // "they remember": the animals set off for their places
  calm(c, true); // and the music is back
  GROUPS.forEach((group, k) => s.after(CALL.first + k * CALL.apart, () => { call(s, c, group); return null; })); // and each answers
  yield* say(s, c, 'mosi', 'k5_mosi_animals');
  yield s.wait(0.4);
}

// 3. The five groups come to their places in a bow round the pool, and each sings its tone once, low to high.
function* takeTheirPlaces(s, c) {
  mark(c, 3);
  sound(s, c, 'fen', { calls: false }); // only the water from here: the choir is listened to
  for (const [group, at] of ON_THE_WAY) s.after(at, () => { if (c.scene === 3) call(s, c, group); return null; });
  yield s.camera.cut('choir_wide');
  c.keys = makeKeys(c);
  const stops = GROUPS.map(group => s.onTap('choir-'+group, () => {
    sing(s,c,group,{ log:'try' });
  }));
  try {
    yield s.wait(.4);
    for (const group of GROUPS) {
      sing(s, c, group, { counted: false, log: 'intro' });
      yield s.wait(1.05);
    }
    yield* say(s, c, 'mosi', 'k5_mosi_help');
    yield s.wait(.3);
  } finally {
    stops.forEach(stop => stop());
  }
}

// 4 and 5. The choir: the task's rules are kafli5-choir.js; here its events become light, sound and motion. Its clock is the game's,
// but it stands still while she steps out of the reed between two phrases (the interlude), so the next phrase waits for her.
function* theChoir(s, c, first) {
  mark(c, first >= 2 ? 5 : 4);
  const choir = createChoir({ between: BETWEEN });
  c.choir = choir;
  c.clock = 0;
  let last = s.time;
  function answer(group) {
    if (!group || c.interlude) return;
    const { counted } = choir.tap(group, c.clock);
    c.log({ type: 'tap', group, counted });
  }
  const off = GROUPS.map(group => s.onTap(`choir-${group}`, () => answer(group)));
  off.push(s.onTap('pond-note', () => answer(c.keys.litGroup)));
  // the band, heard from far away: every part of it plays from now on, and the phrases bring them up one by one
  c.band.play();
  calm(c, false); // the calm music gives way to the band
  const layers = Object.assign({}, LAYER_LEVELS, ...PHRASE_LAYERS.slice(0, first));
  for (const [layer, level] of Object.entries(layers)) c.band.layer(layer, level, BAND.in);
  c.log({ type: 'band', layers });
  try {
    choir.start(c.clock, first);
    while (!choir.state().done) {
      if (!c.interlude) c.clock += s.time - last;
      last = s.time;
      choir.update(c.clock);
      for (const event of choir.events()) onChoir(s, c, event);
      yield;
    }
    for (const event of choir.events()) onChoir(s, c, event);
  } finally {
    for (const stop of off) stop();
  }
  for (const group of GROUPS) c.glow.light(group, 0);
}

/** One of the choir's events, as the child sees and hears it. */
function onChoir(s, c, event) {
  c.log({ ...event, choirTime: event.time });
  const { glow } = c;
  switch (event.type) {
    case 'light':
      c.keys.hint(event.group);
      for (const group of GROUPS) glow.light(group, group === event.group ? 0.65 : 0);
      if (event.again) hop(c, event.group);
      break;
    case 'show':
      c.keys.show(event.group, event.index);
      // she plays the phrase first: her horn, on the band's next half beat, and the note flies from her crest to the group
      onTheBeat(s, c, () => {
        c.her.blow({ seconds: NOTE * 0.5 });
        c.sounds.horn(event.group, { seconds: NOTE * 0.5, pan: panOf(c.world, REED_POINT) });
      });
      glow.fly(c, crestPoint(c), tapPoint(c, event.group), NOTE * 0.9, () => glow.flash(event.group));
      break;
    case 'sing':
      sing(s, c, event.group, { counted: event.counted });
      if (event.counted) {
        c.egill.lookAt(tapPoint(c, event.group), { weight: .63, maxAngle: 52, maxPitch: 30 });
        glow.light(event.group, 0);
        glow.fly(c, tapPoint(c, event.group), crestPoint(c), ECHO * 0.95);
      }
      break;
    case 'echo':
      onTheBeat(s, c, () => {
        c.her.blow({ seconds: 0.9 });
        c.sounds.horn(event.group, { seconds: 0.9, pan: panOf(c.world, REED_POINT) });
      });
      break;
    case 'help':
      if (event.level === 'glow') {
        c.keys.hint(event.group);
        glow.light(event.group, 1);
        hop(c, event.group);
      } else if (event.level === 'point') {
        const named = c.namedChoir ??= new Set();
        if (!named.has(event.group) && c.lines.say('mosi', NAMES[event.group], { ifQuiet: true })) named.add(event.group);
        c.mosi.lookAt(tapPoint(c, event.group), { weight: 0.7, maxAngle: 80, maxPitch: 30 });
      }
      break;
    case 'phrase':
      // The child's turn is over. Keep the keys fixed through both the
      // demonstration and tapping, and turn only during her reply.
      leanTo(s, c, MELODY[event.phrase].at(-1));
      c.pond.bloom(event.phrase);
      c.save(POND.phrases[event.phrase]);
      s.after(0, () => phraseDone(s, c, event.phrase));
      break;
    default:
      break;
  }
}

/** A phrase is done: she plays it whole, and (but after the last) comes a step out of the reed while the choir's clock waits. */
function* phraseDone(s, c, phrase) {
  const notes = MELODY[phrase];
  // the band finds a player: the part of it this phrase brings in (the last phrase brings the whole band up)
  for (const [layer, level] of Object.entries(PHRASE_LAYERS[phrase])) c.band.layer(layer, level, BAND.join);
  c.log({ type: 'band', phrase, layers: { ...PHRASE_LAYERS[phrase] } });
  yield s.wait(c.band.delayToBeat(1)); // she plays it on the beat, a note a beat
  c.her.blow({ seconds: notes.length * WHOLE });
  for (const group of notes) {
    c.sounds.horn(group, { seconds: WHOLE * 0.95, pan: panOf(c.world, REED_POINT) });
    c.glow.flash(group);
    hop(c, group);
    yield s.wait(WHOLE);
  }
  if (phrase >= MELODY.length - 1) return;
  // the step out: the camera looks at Egill and Mosi as she sets off, then at her as she comes on out, and she stops
  c.interlude = true;
  try {
    yield s.wait(0.3);
    yield bankTalk(s, c);
    c.her.courage = COURAGE[phrase + 1];
    const out = c.her.stepOut(phrase + 1);
    c.log({ type: 'step', step: phrase + 1 });
    if (phrase === 0) sound(s, c, 'sailRise'); // out of the reed
    soundWhile(s, c, 'swim', SWIM_STROKE, () => c.her.moving); // her feet in the water
    // The choir clock is stopped during interludes. Never talk over an answer.
    c.egill.lookAt(phrase ? HER_HEAD : tapPoint(c, 'frogs'), { weight: .8, maxAngle: 54, maxPitch: 33 });
    if (phrase === 1) {
      yield* say(s, c, 'mosi', 'k5_mosi_remember');
      yield* say(s, c, 'egill', 'k5_egill_memory', { hold: .16 });
    } else {
      const line = phrase === 0 ? 'k5_egill_frogs' : 'k5_egill_closer';
      yield s.all(s.wait(2.6), s.after(.17, () => say(s, c, 'egill', line, { hold: .18 })));
    }
    c.egill.lookAt(HER_HEAD, { weight: .8, maxPitch: 34 });
    // the last step comes out of the reed's shot, into the pool's; nothing hides in the reed any more, so what is behind her is soft
    yield s.camera.cut(phrase + 1 === STEPS.length - 1 ? 'sloedla_out' : { ...SHOTS.reed_close, soft: pastHer(SHOTS.reed_close, phrase), label: 'reed_close' });
    if (!c.reduced) s.camera.push({ distance: 1.65, duration: 3.2 });
    yield out;
    yield s.wait(0.5);
    if (phrase === 0) yield* say(s, c, 'sloedla', 'k5_sloedla_mine');
    else yield s.wait(1.6);
    yield s.camera.cut('choir_wide');
    if (phrase === 1) mark(c, 5);
  } finally {
    c.interlude = false;
  }
}

/** Metres from `shot`'s camera to past her, tail and all, all the way from step `from` to the next (kafli5-pool.js STEPS). */
const HER_TAIL = 7; // m her tail reaches behind her place
const pastHer = ({ position: [x, , z] }, from) => HER_TAIL + Math.max(...[STEPS[from], STEPS[from + 1]].map(({ at }) => Math.hypot(at[0] - x, at[1] - z)));

/** Runs `play` on the band's next half beat: her horn keeps the band's time (at once when that is now). */
function onTheBeat(s, c, play) {
  const wait = c.band.delayToBeat(0.5);
  if (wait < 1e-3) play();
  else s.after(wait, () => { play(); return null; });
}

// The set as the scene plays it: its sections, her lines and its cues in one list, by beat (a section before what happens on its
// first beat), the events of a beat together.
const SET_BEATS = (() => {
  const events = [
    ...CAMERA.map(shot => ({ ...shot, kind: 'camera' })), // the cut first: what happens on its beat is seen in the new shot
    ...SET.sections.map(section => ({ beat: section.startBeat, kind: 'section', section })),
    ...SET.lines.map(line => ({ beat: line.beat, kind: 'line', line })),
    ...SET.cues,
    ...RIDE.map(move => ({ ...move, kind: 'ride' })), // the hand on the fader
  ].filter(event => event.beat <= SET.endBeat).sort((a, b) => a.beat - b.beat);
  const beats = [];
  for (const event of events) {
    if (beats.at(-1)?.beat === event.beat) beats.at(-1).events.push(event);
    else beats.push({ beat: event.beat, events: [event] });
  }
  return beats;
})();

// 6. The festival's first song. Out in the pool she has her song back, and Flugeðla plays it as the DJ of the forest: her whole set
// (SONG.set, 3 min 50 s), each group's part of it, Slóeðla's horn over the quiet middle, the countdown and the drop. The scene is cut
// to the set by its beats: a part of the set shows whom it is about, a group lights and hops as it sings, her crest sounds with her
// horn, Flugeðla's words are on the screen as she calls them, and the child's taps sing on the next beat all the way through. Then
// her thanks, and the fifth star.
function* theWholeSong(s, c) {
  mark(c, 6);
  const { mosi, egill, flugedla } = c;
  if (c.resume !== MELODY.length) yield s.camera.cut('sloedla_out');
  c.keys?.dispose();
  c.keys = null;
  c.points = null;
  aimBank(s,c);
  c.her.courage = COURAGE[STEPS.length];
  const wading = c.her.wade();
  soundWhile(s, c, 'swim', SWIM_STROKE, () => c.her.moving);
  yield wading;
  c.her.happy();
  for (const who of [mosi, egill]) yield who.lookAt(HER_HEAD, { weight: 0.8, maxAngle: 80, maxPitch: 35 });
  yield flugedla.lookAt(HER_HEAD, { weight: 0.6, maxAngle: 80, maxPitch: 35 });
  // The band's transport keeps running under the quiet look and Egill's nod.
  yield s.camera.cut('set_her_close');
  for (const part of Object.keys(BAND_WHOLE)) c.band.layer(part, 0, 1.5);
  c.sloedla.closeEyes(.85, { duration: 1 });
  yield s.wait(2.6);
  // Echo his answer from the bank, even when arriving via a phrase
  // checkpoint. Keep the duet and the start of the set on their own clock.
  const answer = canAskFriend(s,c) && courage(s);
  yield answer === 'mosi' ? bankTalk(s, c) : s.camera.cut(acrossThePond(true));
  if (answer === 'mosi') {
    mosi.lookAt(EGILL_HEAD, {weight:.85,maxAngle:75,maxPitch:35});
    mosi.raw.nod();
  }
  if (answer) c.log({type:'duet',answer});
  const duet = s.after(.4, () => say(s, c, 'egill', 'k5_egill_hum', { hold: .17, humming: true, listen: false }));
  egill.blink();
  yield s.wait(.45);
  const glance = answer === 'mosi' ? MOSI_HEAD : [SPOTS.egill[0] - 1, LEVEL + (answer === 'up' ? 4 : -2), SPOTS.egill[1] - 1];
  yield egill.lookAt(glance, { maxPitch: 26 });
  yield s.wait(.54);
  yield egill.lookAt(HER_HEAD, { maxPitch: 30 });
  if (answer === 'mosi') mosi.lookAt(HER_HEAD, {weight:.8,maxAngle:80,maxPitch:35});
  if (answer === 'sometimes') egill.raw.nod();
  c.sloedla.openEyes({ duration: .55 });
  yield s.all(s.wait(1.64), duet);
  if (answer === 'mosi') yield s.camera.cut(acrossThePond(true));
  c.her.blow({ seconds: 2.15 });
  c.pond.solo();
  for (const [i,group] of MELODY[0].entries()) {
    const softly = answer === 'sometimes' && !i;
    c.sounds.horn(group,{seconds:.9,...(softly ? {level:.086} : {})});
    yield s.wait(1.04);
  }
  yield s.wait(.62);
  yield s.camera.cut('choir_wide');
  for(const group of GROUPS) {
    sing(s,c,group,{level:.13});
    yield s.wait(.54);
  }
  for (const [part,level] of Object.entries(BAND_WHOLE)) c.band.layer(part,level,.86);
  c.save(POND.concert);
  yield* theSet(s, c);
}

function aimBank(s,c) {
  for (const group of GROUPS) aim(s,c,'choir-'+group,tapPoint(c,group),CHOIR[group].radius);
}

function* thanks(s,c) {
  c.save(POND.thanks);
  for (const group of GROUPS) aim(s,c,'choir-'+group,null);
  // Echo the first close-up, this time opening out to the whole pond.
  const [x,z] = WADE.at;
  const proud = {position:[x+3.13,LEVEL+1.98,z+10.26],target:[x+.65,LEVEL+1.8,z+.75], fov:34, label:'out_of_the_reeds'};
  yield s.camera.cut(c.reduced ? proud : {...proud,fov:27}, { check: false });
  if (!c.reduced) s.camera.move(proud,{duration:5.4,ease:'smooth'});
  c.sloedla.blink();
  yield* say(s, c, 'sloedla', 'k5_sloedla_thanks');
  c.sloedla.lookAt(EGILL_HEAD, { weight: .72, maxAngle: 50, maxPitch: 32 });
  yield* say(s, c, 'egill', 'k5_egill_brave', { hold: .22 });
  c.sloedla.raw.nod?.();
  if (!s.seeking && c.world.gameInvite) c.save(POND.invitation);
  const star = s.star('k5_sloedla', STAR_FROM, songStar(c));
  yield s.wait(1.4);
  yield* say(s, c, 'mosi', 'k5_mosi_star');
  yield star;
  yield s.wait(0.8);
}

function* pondInvitation(s, c) {
  if (!s.seeking && c.world.gameInvite) {
    yield s.camera.cut('set_her_close', { check: false });
    yield c.sloedla.lookAt(EGILL_HEAD, { weight: .65, maxAngle: 55, maxPitch: 35 });
    c.her.happy();
    c.sloedla.blink();
    yield* inviteGame(s, c, 'sloedla', { onChoice: () => c.save(POND.answered), flourish: function* () {
      for (const index of [0, 2, 4]) {
        const group = GROUPS[index];
        c.her.blow({ seconds: .44 });
        c.sounds.horn(group, { seconds: .48, pan: panOf(c.world, REED_POINT) });
        const [x, y, z] = crestPoint(c);
        c.glow.fly(c, [x, y, z], [x + .5 - index * .24, y + 1.3, z], .76);
        yield s.wait(.36);
      }
    } });
    c.her.idle();
    yield c.sloedla.lookAt(null);
  }
}

// On return the DJ gives four taps on the same clock as the picture. Absolute
// targets avoid accumulating part of a frame at every beat, even after a pause.
function* countIn(s, c) {
  // A direct return can reach this point before the first sound decodes.
  // Give her the opening fade to get ready, then carry on with the clicks
  // alone if the recording is unavailable.
  const context = c.world.sound?.context;
  if (context && !s.seeking) {
    const readyBy = s.time + .76;
    yield s.until(() => s.time >= readyBy || (context.state === 'running' && sampleReady(context, 'concertCount')));
  }
  const number = createBigNumber(c.world.page ?? globalThis.document ?? null);
  const start = s.time;
  try {
    for (let beat = 1; beat <= 4; beat++) {
      s.sfx('concertCount', { beat });
      number.show(String(beat), { scale: 1, opacity: 1, height: .26, at: .34 });
      c.glow.flash(GROUPS[beat - 1]);
      yield s.until(() => s.time >= start + beat * BEAT - 1e-9);
    }
  } finally { number.dispose(); }
}

// Flugeðla's set, from the band's turn it comes in on to its last hit's ring: the chapter's scene 6 plays it once she has waded
// out, and the show alone (`show` below: the book's tile) plays this very function and nothing else of the chapter. It asks only
// that everyone stands where the set has them, the choir's tap points are aimed and the band's loop plays.
function* theSet(s, c) {
  const { flugedla } = c;
  // the band under the choir plays on, whole, until the set starts on the loop's next turn of chords: no silence between the two
  const resuming = c.resume === 'concert';
  if (resuming) yield* countIn(s, c);
  else {
    yield s.wait(c.band.delayToBeat(BAND.turn));
    yield s.camera.cut('choir_wide');
  }
  const fromBeat = resuming ? c.resumeBeat : 0;
  const offset = fromBeat * BEAT;
  const start = s.time - offset;
  c.songStart = start;
  c.set = { start, section: null, shot: 'choir_wide' };
  c.song.setLevel(RIDE.findLast(move => move.beat < fromBeat)?.level ?? SET_LEVEL, 0);
  c.song.play(offset);
  c.log({ type: 'set', start, beat: c.band.beatAt(), fromBeat });
  // the blend: the set comes in as the band far away (its own first bars), and the loop's parts go out under it
  const from = Object.fromEntries(['drums', 'bass', 'music'].map(layer => [layer, c.band.level(layer)]));
  c.log({ type: 'band', blend: true, from, seconds: BAND.out });
  for (const layer of ['drums', 'bass']) c.band.layer(layer, 0, BAND.rhythm);
  for (const layer of ['music', 'far']) c.band.layer(layer, 0, BAND.out);
  s.after(BAND.out, () => { c.band.stop(0.1); return null; });
  c.her.idle(); // she stands calm in the water until her horn (her dance is the music video's: Task 7b)
  const offs = c.pond.concert(start, group => sing(s,c,group,{level:.15,log:'free'}));
  flugedla.raw.play('happy', { fade: 0.4 });
  // the music video: the animals' dances and the show round them, each frame on the dance beat (kafli5-video.js: the set's beat,
  // spooled back in the rewind and standing still in Stoppdans)
  c.video = { ...danceBeatAt(fromBeat), setBeat: fromBeat, section: sectionAt(fromBeat) };
  // each part is shielded from the others: one that throws is said once (and logged, for the tests) and the video goes on
  const failed = message => { c.log({ type: 'videoError', message }); console.error(message); };
  c.dances = shielded('dances', createDances(c), failed);
  c.sun = s.sun; // the show puts its nightcap on in the dusk
  c.show = shielded('show', createShow(c), failed);
  c.people = shielded('people', createPeople(c), failed);
  let frame = s.time;
  s.after(0, function* video() {
    while (!c.set.ended && !c.ended) {
      const setBeat = (s.time - start) / BEAT;
      Object.assign(c.video, danceBeatAt(setBeat), { setBeat, section: sectionAt(setBeat) });
      c.dances.update(c.video);
      c.show.update(c.video, s.time - frame);
      c.people.update(c.video);
      frame = s.time;
      yield;
    }
  });
  try {
    for (const { beat, events } of SET_BEATS) {
      if (beat < fromBeat) continue;
      yield s.until(() => s.time >= start + beat * BEAT - 1e-9);
      for (const event of events) {
        onSet(s, c, event);
        c.dances.cue(event);
        c.show.cue(event);
        c.people.cue(event);
      }
    }
    farParty(c, true); // the last hit: the set is over, and the party goes on far away
    yield s.until(() => s.time >= start + SET.endBeat * BEAT + SET_TAIL); // the last hit rings
  } finally {
    for (const stop of offs) stop();
    c.set.ended = s.time;
    c.nightfall = true;
    c.dances.dispose();
    c.show.dispose({ dusk: true }); // it is dusk for the rest of the chapter (the owner's word of 2026-11-11); the day is given back at its end
    c.people.dispose();
  }
  c.her.idle();
  flugedla.raw.play('idle', { fade: 0.6 });
  sound(s, c, 'fen'); // the set is over: the pool again, its frogs in the dusk, under the party far away
}

/** One event of the set, as the child sees it (the sound is the set's own, but for its level: RIDE). */
function onSet(s, c, event) {
  switch (event.kind) {
    case 'scratch':
      c.pond.garden.scratch();
      c.log({ type: 'cue', kind: event.kind, beat: event.beat });
      break;
    case 'section': {
      const { section } = event;
      c.set.section = section;
      const checkpoint = CONCERT_RETURNS.find(point => point.id === section.id);
      if (checkpoint && !c.replay && !s.seeking) c.save(checkpoint.marker);
      c.log({ type: 'section', id: section.id, feature: section.feature });
      break;
    }
    case 'camera': {
      // the music video's camera (kafli5-video.js CAMERA): a cut on the beat, and a slow move while the shot lasts. The set has its
      // own rule for how long a shot lasts (a bar; STYLE.md section 8, "Tónlistarmyndband"), so the director's is not asked.
      const { cut, then } = event;
      c.set.shot = cut;
      c.log({ type: 'cut', shot: cut, beat: event.beat });
      s.camera.cut(cut, { check: false });
      if (!then || c.reduced) break;
      const duration = then.beats * BEAT;
      if (then.push !== undefined) s.camera.push({ distance: then.push, duration });
      else if (then.orbit !== undefined) s.camera.orbit({ degrees: then.orbit, duration, soft: SHOTS[cut].soft });
      else if (then.zoom !== undefined) s.camera.zoom(then.zoom, { duration });
      break;
    }
    case 'line':
      // her words on the screen as she calls them (her voice is in the set)
      c.log({ type: 'djLine', id: event.line.id });
      // The single-word caption ends before its matching concert lettering fades away.
      s.say('flugedla', { text: event.line.text }, { hold: event.line.id.startsWith('hopp') ? 0 : 0.15 });
      break;
    case 'call':
      // a group that sings is seen in its dance (kafli5-dances.js marks every call on the dance beat) and in the show's light
      // under it (kafli5-show.js). The tap ring's flash, which marks a note in scenes 4 and 5, is not used here: a group sings
      // several notes a bar in its part, and the ring stood lit, a bright band round the group.
      break;
    case 'horn':
      c.her.blow({ seconds: BEAT });
      break;
    case 'ride':
      // the hand on the fader (RIDE): the set's level, slowly
      c.song.setLevel(event.level, event.seconds);
      c.log({ type: 'ride', beat: event.beat, level: event.level, seconds: event.seconds });
      break;
    case 'wings': {
      const [fx, fz] = FAR_POOL.landing;
      c.world.forest?.rippleAt?.(fx, fz, 0.6); // Flugeðla beats the time with her wings in the shallows
      break;
    }
    default:
      c.log({ type: 'cue', kind: event.kind, beat: event.beat });
  }
}

// 7. A deep roar far in the west: Grameðla heard the song. It stops the party that was still heard from far away, and the pool's
// frogs with it; everyone turns there; a breath of real quiet; the lines, and the chapter ends in the book, as chapter 4's.
function* answerFromAfar(s, c) {
  mark(c, 7);
  const { mosi, egill, flugedla, world } = c;
  for (const group of GROUPS) aim(s, c, `choir-${group}`, null);
  yield* c.pond.lateGuest();
  const west = [WEST[0], LEVEL + 40, WEST[1]];
  s.sfx('gramedlaRoar', { level: ROAR.level, pan: panOf(world, west) });
  c.log({ type: 'roar' });
  s.after(ROAR.cuts, () => {
    farParty(c, false); // the far band stops dead
    sound(s, c, 'fen', { calls: false }); // and the pool holds its breath: only its water
    return null;
  });
  mosi.turnTo(headingTo(SPOTS.mosi, WEST), { rate: 30 });
  for (const at of TURN_STEPS.at) s.after(at, () => { sound(s, c, 'step', { level: TURN_STEPS.level }); return null; });
  egill.turnTo(headingTo(SPOTS.egill, WEST), { rate: 50 });
  c.her.face(headingTo(WADE.at, WEST)); // her life holds her (kafli5-sloedla.js): the turn is asked of it, not of the actor
  for (const who of [mosi, egill, flugedla]) yield who.lookAt(west, { weight: 0.8, maxAngle: 80, maxPitch: 20 });
  yield s.wait(ROAR.quiet); // they turn (Mosi's last step at 2.6 s, the roar's own 2.4 s), and then nothing but the water
  sound(s, c, 'fen'); // the pool dares again
  calm(c, true); // the calm music again, to the book
  yield* say(s, c, 'mosi', 'k5_mosi_gramedla');
  yield egill.lookAt(MOSI_HEAD, { weight: 0.7, maxPitch: 30 });
  yield* say(s, c, 'egill', 'k5_egill_next');
  yield mosi.lookAt(EGILL_HEAD, { weight: 0.6, maxAngle: 70, maxPitch: 35 });
  yield* say(s, c, 'mosi', 'k5_mosi_longest');
  yield* westward(c);
  calm(c, false, LAST_FADE); // gone before the book opens
  yield s.wait(2.4);
  c.save(POND.heard);
  mark(c, 'end');
  s.fade(0.45, 1.6);
  s.journal.open('dinosaurs', { nod: 'sloedla' });
  s.after(TO_THE_MAP, () => {
    const card = c.world.page?.querySelector?.('.card');
    if (s.journal.isOpen && s.journal.tab === 'dinosaurs' && (!card || card.hidden)) s.journal.open('map');
  });
  yield s.wait(TO_THE_MAP + 0.4);
}

// ---------------------------------------------------------------------------------------------

/** Those that stand in the choir, by group: the pool's frogs and turtles, and the nearest of those that came along. */
function choirMembers(life) {
  if (!life) return Object.fromEntries(GROUPS.map(group => [group, []]));
  const near = (kinds, group) => life.arrivals
    .filter(b => kinds.includes(b.kind))
    .map(b => [b, Math.hypot(b.gather.at.x - CHOIR[group].at[0], b.gather.at.z - CHOIR[group].at[1])])
    .sort((a, b) => a[1] - b[1])
    .slice(0, CHOIR_SIZE[group])
    .map(([b]) => b);
  return {
    grazers: near(['grasbitur'], 'grazers'),
    turtles: life.pool.turtles,
    frogs: life.pool.frogs,
    lizards: near(['smaedla', 'salamander'], 'lizards'),
    flyers: [...new Set([life.pool.visitor,...near(['flugdyr'],'flyers')].filter(Boolean))].slice(0,CHOIR_SIZE.flyers),
  };
}

/** The way round the pool from `from` ([x, z]) to `to`: points on a ring outside the water, the short way through the south. */
function roundThePool(from, to) {
  const angleOf = ([x, z]) => (Math.atan2(z - FAR_POOL.center[1], x - FAR_POOL.center[0]) * 180) / Math.PI;
  let a = angleOf(from);
  let b = angleOf(to);
  while (b < a) b += 360;
  if (b - a > 180) [a, b] = [b - 360, a]; // the other way round is shorter: never through the water
  const ring = FAR_POOL.radius + 11;
  const via = [];
  for (let angle = a + 25; angle < b - 12; angle += 25) via.push(around(angle, ring));
  return via;
}

/**
 * Each group of the choir sets off for its place (scene 2): round the pool, a flyer over it. `atOnce` (the show alone, behind its
 * black): the same members to the same seats, there in the life's shortest move, straight.
 */
function sendTheChoir(c, { atOnce = false } = {}) {
  const life = c.world.forest?.life ?? null;
  c.members = choirMembers(life);
  for (const group of GROUPS) {
    const seats = seatsOf(group);
    c.members[group].forEach((b, k) => {
      const seat = seats[k % seats.length];
      const from = [b.gather.at.x, b.gather.at.z];
      if (Math.hypot(seat.at[0] - from[0], seat.at[1] - from[1]) < 0.3) return; // the pool's own frogs and turtles are there already
      const via = group === 'flyers' || atOnce ? [] : roundThePool(from, seat.at);
      const way = [from, ...via, seat.at];
      const length = way.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - way[i][0], p[1] - way[i][1]), 0);
      // The volunteer gets a head start so it has landed by the cut to the keys.
      const seconds = atOnce ? 0 : b === life.pool.visitor ? 4.3 :
        Math.min(GOING_SECONDS[1], Math.max(GOING_SECONDS[0], length / GOING[group])) + k * 0.7;
      life.moveTo(b, { at: seat.at, via, heading: seat.heading, seconds });
      c.log({ type: 'go', group, id: b.id, length, seconds });
    });
  }
}

/** The choir's shot turns a little toward `group` (not with less motion, nor while she steps out between phrases). */
function leanTo(s, c, group) {
  if (c.reduced || c.interlude || c.scene < 4 || !c.world.camera) return;
  const { target, position } = SHOTS.choir_wide;
  const p = tapPoint(c, group);
  const V3 = c.world.THREE.Vector3;
  const scratch = (c._lean ??= {
    eye: c.world.camera.clone(),
    seen: Array.from({ length: GROUPS.length + 1 }, () => new V3()),
    proj: new V3(),
    aim: [0, 0, 0],
  });
  const { eye, seen, proj, aim } = scratch;
  eye.fov = c.world.camera.fov;
  eye.aspect = c.world.camera.aspect;
  eye.near = c.world.camera.near;
  eye.far = c.world.camera.far;
  eye.projectionMatrix.copy(c.world.camera.projectionMatrix);
  eye.position.set(position[0], position[1], position[2]);
  for (let i = 0; i < GROUPS.length; i++) seen[i].fromArray(tapPoint(c, GROUPS[i]));
  seen[GROUPS.length].fromArray(REED_POINT);
  const framed = () => {
    eye.lookAt(aim[0], aim[1], aim[2]);
    eye.updateMatrixWorld(true);
    for (let i = 0; i < seen.length; i++) {
      proj.copy(seen[i]).project(eye);
      if (!(proj.z < 1 && Math.abs(proj.x) <= LEAN.framed && Math.abs(proj.y) <= LEAN.framed)) return false;
    }
    return true;
  };
  let share = LEAN.share;
  for (let k = 0; k < LEAN.tries; k++, share /= 2) {
    aim[0] = target[0] + (p[0] - target[0]) * share;
    aim[1] = target[1] + (p[1] - target[1]) * share;
    aim[2] = target[2] + (p[2] - target[2]) * share;
    if (!framed()) continue;
    s.camera.lookAt([aim[0], aim[1], aim[2]], { duration: LEAN.seconds });
    return;
  }
}

/** The group sings its tone: its sound, and every member hops. */
function sing(s, c, group, { counted = false, level, log = null } = {}) {
  c.keys?.strike(group, counted);
  c.pond.note(group,tapPoint(c,group),counted);
  c.sounds.sing(group, { pan: panOf(c.world, tapPoint(c, group)), ...(level ? { level } : {}) });
  hop(c, group);
  if (log) c.log({ type: log, group, counted });
}
function hop(c, group) {
  const life = c.world.forest?.life;
  c.members[group]?.forEach((b, k) => life?.hop(b, { height: group === 'grazers' ? 0.35 : group === 'frogs' ? 0.7 : 0.45, seconds: 0.4 + 0.04 * k }));
}

/** Where the child taps a group, and where its notes fly from: over the middle of its place. */
function tapPoint(c, group) {
  if (c.keys) return c.keys.near[group];
  c.points ??= {};
  if (!c.points[group]) {
    const [x, z] = CHOIR[group].at;
    const turtles = group === 'turtles' ? c.members?.turtles?.[0]?.gather?.at?.y : null;
    const ground = Number.isFinite(turtles) ? turtles : CHOIR[group].on === 'lilies' ? LEVEL : c.world.heightAt(x, z);
    c.points[group] = [x, ground + TAP_HEIGHT[group], z];
  }
  return c.points[group];
}
function crestPoint(c) {
  const p = c.sloedla.raw.headPosition(new c.world.THREE.Vector3());
  return [p.x, p.y + 0.8, p.z];
}

/**
 * The light on the groups' places (a ring on the water or the bank, pulsing) and the notes that fly between a group and her crest.
 * With less motion (world.reduced) a note fades out where it starts and in where it ends instead of flying.
 */
function createGlow(world, { reduced = false } = {}) {
  const THREE = world.THREE;
  const root = new THREE.Group();
  root.name = 'kafli5 glow';
  world.scene?.add?.(root);
  const additive = () => new THREE.MeshBasicMaterial({ color: GLOW, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const rings = new Map();
  for (const group of GROUPS) {
    const { at, radius, on } = CHOIR[group];
    const geometry = new THREE.RingGeometry(radius * 0.74, radius, 48);
    geometry.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, additive());
    const y = on === 'lilies' ? LEVEL : Math.max(world.heightAt(at[0], at[1]), LEVEL);
    mesh.position.set(at[0], y + 0.08, at[1]);
    mesh.visible = false;
    mesh.renderOrder = 3;
    root.add(mesh);
    rings.set(group, { mesh, level: 0, target: 0, flash: 0 });
  }
  const noteGeometry = new THREE.SphereGeometry(0.42, 16, 12);
  const notes = Array.from({ length: 6 }, () => {
    const mesh = new THREE.Mesh(noteGeometry, additive());
    mesh.visible = false;
    mesh.renderOrder = 4;
    root.add(mesh);
    return { mesh, flight: null };
  });
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  return {
    root,
    place(group,x,y,z,radius) {
      const {mesh}=rings.get(group);
      mesh.position.set(x,y,z);
      mesh.scale.setScalar(radius / CHOIR[group].radius);
    },
    reset(group) {
      const ring = rings.get(group);
      ring.level=ring.target=ring.flash=0;
      const {at:[x,z],on,radius}=CHOIR[group];
      this.place(group,x,(on==='lilies'?LEVEL:Math.max(world.heightAt(x,z),LEVEL))+.08,z,radius);
    },
    /** The ring on `group`'s place: 0 off, about 0.65 lit, 1 the help's stronger glow. */
    light(group, level) {
      rings.get(group).target = level;
    },
    /** A moment's bright ring as a group sings in her phrase. */
    flash(group) {
      rings.get(group).flash = 1;
    },
    /** A note from `a` to `b` ([x, y, z]) in `seconds`; `then()` when it lands. */
    fly(c, a, b, seconds, then = null) {
      const note = notes.find(n => !n.flight) ?? notes[0];
      note.flight = { a, b, start: c.s.time, seconds, then };
      c.log({ type: 'note', reduced, from: a, to: b });
    },
    update(time, dt) {
      const pulse = 0.78 + 0.22 * Math.sin(2 * Math.PI * 1.3 * time);
      for (const ring of rings.values()) {
        ring.level += (ring.target - ring.level) * Math.min(1, dt * 6);
        ring.flash = Math.max(0, ring.flash - dt * 2.2);
        const opacity = Math.min(1, ring.level * pulse + ring.flash * 0.8);
        ring.mesh.material.opacity = opacity;
        ring.mesh.visible = opacity > 0.01;
      }
      for (const note of notes) {
        const f = note.flight;
        if (!f) continue;
        const u = (time - f.start) / f.seconds;
        if (u >= 1) {
          note.flight = null;
          note.mesh.visible = false;
          f.then?.();
          continue;
        }
        from.fromArray(f.a);
        to.fromArray(f.b);
        note.mesh.visible = true;
        if (reduced) {
          note.mesh.position.copy(u < 0.5 ? from : to);
          note.mesh.material.opacity = u < 0.5 ? 1 - 2 * u : 2 * u - 1;
        } else {
          note.mesh.position.lerpVectors(from, to, u);
          note.mesh.position.y += 2.5 * Math.sin(Math.PI * u);
          note.mesh.material.opacity = Math.min(1, 4 * Math.min(u, 1 - u) + 0.3);
        }
      }
    },
    dispose() {
      root.removeFromParent();
      for (const ring of rings.values()) {
        ring.mesh.geometry.dispose();
        ring.mesh.material.dispose();
      }
      noteGeometry.dispose();
      for (const note of notes) note.mesh.material.dispose();
    },
  };
}

let panScratch = null;
/** Where `point` is across the speakers from the camera now: -1 on the left to 1 on the right (a little short of the ends). */
function panOf(world, point) {
  const camera = world.camera;
  if (!camera) return 0;
  camera.updateMatrixWorld();
  panScratch ??= new world.THREE.Vector3();
  const local = panScratch.fromArray(point).applyMatrix4(camera.matrixWorldInverse);
  const across = local.x / (Math.hypot(local.x, local.z) || 1);
  return Math.max(-1, Math.min(1, across)) * 0.8;
}

/** Less motion: the page's ask (prefers-reduced-motion), ?reduced=1, or what a test's world says. */
function reducedMotion(world) {
  if (typeof world.reduced === 'boolean') return world.reduced;
  const params = new URLSearchParams(globalThis.location?.search ?? '');
  return params.get('reduced') === '1' || Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

/** A line, one voice at a time: `c.saying` counts the lines under way. */
function* say(s, c, speaker, id, options) {
  c.saying = (c.saying ?? 0) + 1;
  try {
    yield s.say(speaker, id, options);
    c.lastSaid = id;
  } finally {
    c.saying--;
  }
}

/** A sound effect, noted in the chapter's log with its detail (the tests' ear: a seeking run plays none). */
function sound(s, c, name, detail) {
  c.log({ type: 'sound', name, ...(detail ?? {}) });
  s.sfx(name, detail);
}

/** The sound `name` every `every` s while `going()`: her strokes through the water, Mosi's footfalls. */
function soundWhile(s, c, name, every, going, detail) {
  s.after(0, function* sounding() {
    while (going() && !c.ended) {
      sound(s, c, name, detail);
      yield s.wait(every);
    }
  });
}

/** A group's own voice, from where it is. */
function call(s, c, group) {
  const { at } = CHOIR[group];
  c.log({ type: 'sound', name: CALLS[group], call: group, pan: panOf(c.world, [at[0], LEVEL + 1, at[1]]) });
  s.sfx(CALLS[group], { pan: panOf(c.world, [at[0], LEVEL + 1, at[1]]), level: CALL.level });
}

/** The party far away after the set (PARTY): the band's loop comes again, low, or stops dead. */
function farParty(c, on) {
  if (on) c.band.play();
  for (const [layer, level] of Object.entries(PARTY.layers)) c.band.layer(layer, on ? level : 0, on ? PARTY.in : PARTY.cut);
  c.log({ type: 'party', on });
}

/** The calm music comes (the loop plays from then on, its band silent until the choir) or goes. */
function calm(c, on, seconds = on ? CALM.in : CALM.out) {
  if (on) c.band.play();
  c.band.layer('calm', on ? CALM.level : 0, seconds);
  c.log({ type: 'calm', on });
}

/** A tap target (`point` null: none), kept in `c.aims` by name for the videos' child (kafli5-demo.js). */
function aim(s, c, name, point, radius) {
  s.target(name, point ? { point, radius } : null);
  if (point) c.aims[name] = point;
  else delete c.aims[name];
}

/** Note when a scene starts (world.chapterTimeline, for captures and probes). */
function mark(c, scene) {
  c.scene = scene;
  c.world.chapterTimeline?.push({ scene, at: c.s.time });
}

// ---------------------------------------------------------------------------------------------

export { SHOWS };

export const chapter = {
  id: 'kafli5',
  title: titleOf('kafli5'),
  next: 'kafli6', // "Áfram": the invitation for Grameðla
  look: 'kafli5Clear', // the golden afternoon in clear air (engine/looks.js)
  softFocus: true, // behind the closest faces the banks are out of focus (a shot's `soft`: engine/soft-focus.js)
  // the same picture for less work (engine/savings.js); not the shadows at half rate: the dancing crowds are no actors, and theirs would lag
  savings: ['ljos', 'litur', 'rammi', 'villur', 'skogur'],
  // Her song's own tempo and key, and no file: the page plays no theme under this chapter (the band's loop and Flugeðla's set are
  // its music, below), and the forest dances and the effects ring on the song's beat and notes (engine/audio/theme.js).
  theme: 'kafli5/song/song.json',
  start: 'tjorn',
  locations: {
    // Árdalurinn round the far pool only, in its real look, with the choir's frogs and turtles; built before the start button shows
    tjorn: {
      build: world => buildPool(world, { fresh: world.chapter?.id === 'kafli5' }), // (kafli5-place.js: its views and kept ground; the chapter's trees in the new look)
      shots: SHOTS,
      // every shot drawn once before the start (the first video stalled 165 ms at the cut west), the music video's too (its first
      // recording stalled 233 ms at a first cut)
      warmUp: ['choir_wide', 'reed_close', 'bank_talk', 'sloedla_out', 'west_listen', ...Object.keys(SHOTS).filter(name => name.startsWith('set_'))],
    },
  },
  actors: {
    mosi: { url: '../assets/characters/mosi.glb', position: [FAR_POOL.mosi[0], 0, FAR_POOL.mosi[1]], heading: headingTo(FAR_POOL.mosi, FAR_POOL.farReed) },
    egill: { url: '../assets/characters/egill.glb', position: [FAR_POOL.bank[0], 0, FAR_POOL.bank[1]], heading: headingTo(FAR_POOL.bank, FAR_POOL.farReed) },
    sloedla: { url: '../assets/characters/parasaurolophus.glb', position: [STEPS[0].at[0], 0, STEPS[0].at[1]], heading: STEPS[0].heading },
    flugedla: { url: '../assets/characters/pteranodon.glb', position: [FAR_POOL.landing[0], 0, FAR_POOL.landing[1]], heading: FAR_POOL.facing },
  },
  // Caption names; the colour is the dark tone of each character's main hue (STYLE.md section 3): Slóeðla's blue's (engine/sloedla/friends.js).
  cast: {
    mosi: { name: 'Mosi', colour: '#4f5433' },
    egill: { name: 'Egill', colour: '#355774' },
    sloedla: { name: 'Slóeðla', colour: '#4b6fa4' },
    flugedla: { name: 'Flugeðla', colour: '#955055' },
  },
  lines: Object.fromEntries(Object.entries(WORDS).map(([id, text]) => [id, { text, audio: id }])),
  startShot: 'pool_open',

  warmUp(world) {
    const objects = [...world.actors.values()].map(actor => actor.root);
    // choir_wide and reed_close are already warmed by tjorn.warmUp
    return { objects, shots: ['pool_open'], dispose() {} };
  },
  /** What the story makes along the way (the soloists' islands, the star, the cliffs in the west): drawn once while the start button waits (main.js: warmTheRest). */
  things: async world => standIns(world, [...keyKinds(), ...starKinds(), ...sparkleKinds(world), ...cliffKinds()]),
  shots: {}, // every shot belongs to the place: chapter.locations.tjorn.shots

  *script(s) {
    const c = setUp(s);
    const { mosi, egill, flugedla, world } = c;
    const stars=s.journal.stars;
    const markers=[...POND.phrases,POND.concert,POND.thanks,POND.invitation,POND.answered,POND.heard];
    c.resume=pondCheckpoint({stars,seen:markers.filter(id=>s.journal.hasSeen(id))});
    if (c.resume === 'concert') {
      c.resumeBeat = CONCERT_RETURNS.findLast(point => s.journal.hasSeen(point.marker))?.beat ?? 0;
      preloadSamples(world.sound?.context, ['concertCount']);
    }
    c.save = id => { if (!stars.includes('k5_sloedla') || c.resume === 'west' || c.resume === 'invite') s.journal.seen(id); };
    // As chapter 4 ended: Egill on the bank by Flugeðla in the shallows, Mosi out of his reed, the animals on the banks; she hides
    world.forest?.life?.arrive?.();
    const visitor=world.forest?.life?.pool?.visitor;
    if(visitor && !c.resume){
      const [x,z]=FAR_POOL.bank;
      visitor.gather.at.set(x+.96,world.heightAt(x+.96,z-.46),z-.46);
      visitor.gather.heading=headingTo([x+.96,z-.46],FAR_POOL.bank)+18;
    }
    if(c.resume)c.pond.restore(c.resume);
    mosi.place(FAR_POOL.mosi[0], FAR_POOL.mosi[1], headingTo(FAR_POOL.mosi, FAR_POOL.farReed));
    egill.place(FAR_POOL.bank[0], FAR_POOL.bank[1], headingTo(FAR_POOL.bank, FAR_POOL.farReed));
    flugedla.place(FAR_POOL.landing[0], FAR_POOL.landing[1], FAR_POOL.facing);
    c.her.hide();
    const close = c.run();
    try {
      const start = c.resume === MELODY.length ? 'sloedla_out'
        : c.resume === 'star' || c.resume === 'invite' ? 'set_her_close' : c.resume === 'west' ? 'west_listen'
        : c.resume ? 'choir_wide' : 'pool_open';
      yield s.camera.cut(start);
      yield s.ready(); // the start button; immediate in captures
      if (demoAsked()) startDemoChild(s, c); // a child's hands for the owner's videos (?kafli5=pikk)
      if (c.resume) s.fade(0, 1);
      else yield s.fade(0, 0.8);
      yield* story(s, c);
    } finally {
      close();
    }
  },
};

/**
 * What the chapter's script and the show's (below) both begin with: the scenes' shared state `c` (world.chapterState: for captures,
 * probes and tests), the choir's tones, the band's loop and the set's record, the light on the groups' places and her life.
 * `c.run()` starts what runs every frame from then on (once everyone is placed) and returns what leaves it all as it was found.
 */
function setUp(s) {
  const mosi = s.actor('mosi');
  const egill = s.actor('egill');
  const sloedla = s.actor('sloedla');
  const flugedla = s.actor('flugedla');
  const world = mosi.raw.world;
  world.chapterTimeline = [];
  const c = { s, world, mosi, egill, sloedla, flugedla, saying: 0, lastSaid: null, interlude: false, members: {}, choirLog: [], aims: {}, melody: MELODY, groups: GROUPS };
  c.log = entry => c.choirLog.push({ ...entry, at: s.time });
  c.reduced = reducedMotion(world);
  c.lines = lineQueue(s); // Mosi's names for the groups, as the child plays: one at a time
  const context = world.sound?.context ?? null;
  const composing = world.chapter?.id === 'tjornin';
  preloadSamples(context, composing ? ['frogSplash','stoneRock'] :
    ['gramedlaRoar', 'gramedlaThump', 'turtleCall', 'lizards', 'grazers', 'flyers', 'frogSplash', 'stoneRock', 'applauseShort', 'pondYes']);
  // the owner's picked recordings (Task 6), fetched in the background; until each has come its part is made
  c.sounds = createChoirSounds({ context, output: world.sound?.output ?? null, recordings: loadChoirRecordings(context) });
  // the band's loop (scenes 4 and 5) and Flugeðla's set (scene 6), both on the game clock's beat, held with the game's sound and
  // dipped under a line; their files are fetched from now, so they are there when their scenes are
  const clock = world.clock ?? { get time() { return s.time; } };
  // The loop's own clock: the game's, less `shift` seconds. 0 in the chapter (the game's clock as it is); the show alone moves the
  // loop's bars with it, so the turn the set comes in on is a bar away from its start (bandUp).
  c.beatClock = { shift: 0, get time() { return clock.time - this.shift; } };
  const output = world.sound?.output ?? null;
  const music = [];
  const releases = new Map();
  let ours = false; // nothing holds them (no page): the script gives them their frame itself
  const keep = part => {
    music.push(part);
    if (s.seeking) return part;
    const off = world.sound?.hold?.(part) ?? null;
    if (off) releases.set(part, off);
    else ours = true;
    return part;
  };
  const drop = part => {
    const idx = music.indexOf(part);
    if (idx >= 0) music.splice(idx, 1);
    const off = releases.get(part);
    if (off) {
      releases.delete(part);
      off();
    }
  };
  c.band = composing ? null : keep(createStems({ context, output, clock: c.beatClock, song: SONG, base: SONG_BASE, speaking: () => Boolean(world.sound?.speaking) }));
  const record = () => keep(createSong({
    context, output, clock, src: SET.src, base: SONG_BASE, ...(world.sound?.createElement ? { createElement: world.sound.createElement } : {}),
  }));
  c.song = composing ? null : record();
  /** The set's record once more from its top (the show alone, "Aftur"): a song plays once, so the old one goes and a new one is made. */
  c.newSong = () => {
    const old = c.song;
    old.stop(0.3);
    drop(old);
    c.song = record();
  };
  c.glow = createGlow(world, { reduced: c.reduced });
  c.her = sloedlaLife(sloedla);
  c.aim=(name,point,radius)=>aim(s,c,name,point,radius);
  c.pond=pondMagic(c);
  world.chapterState = c; // what the scenes share, for captures, probes and tests
  c.run = () => {
    const release = s.seeking ? null : world.sound?.hold?.(c.sounds);
    let last = s.time;
    s.after(0, function* glowing() {
      while (!c.ended) {
        c.keys?.update(s.time);
        c.pond.update(s.time);
        c.glow.update(s.time, s.time - last);
        last = s.time;
        if (ours) for (const part of music) part.update();
        yield;
      }
    });
    return () => {
      c.ended = true;
      c.keys?.dispose();
      c.night?.restore();
      c.pond.dispose();
      for (const name of Object.keys(c.aims)) aim(s, c, name, null);
      c.show?.day(); // the afternoon, and the sun's cap off, for whatever is played next
      c.glow.dispose();
      release?.();
      c.sounds.stop();
      c.band?.stop(0.3);
      c.song?.stop(0.5);
      for (const off of releases.values()) off();
      releases.clear();
      music.length = 0;
    };
  };
  return c;
}

// ---------------------------------------------------------------------------------------------
// The show alone: "Djamm skógarins", the book's tile (engine/book/videos.js BOOK_SHOWS), so the set can be watched again without
// the minutes of story before it (the owner's yes of 2026-11-19). `?chapter=djamm` (chapters/djamm.js is this `show`), in the
// book's frame as the 3D shows are (engine/book/show-player.js). The same place, the same four and the same shots as the chapter;
// its script puts everyone where the set has them at once, behind the black, and then plays `theSet`, the chapter's own scene 6,
// and nothing else of the chapter: no line of its story, no star, no map, nothing the save keeps. Then the end card ("Aftur",
// "Hætta": engine/book/show-cards.js), over the pool in its dusk with the party heard on from far away, as the chapter leaves it;
// the thanks, the star and Grameðla's roar belong to the story and stay there (a cliffhanger is told once).
//
// `?chapter=djamm&t=<seconds>` holds it at a second of its own for a still: set beat b is at (ALONE.lead + b) * 0.48 s.

/**
 * The show alone: `lead` beats of the band's loop before the set comes in on its turn (a bar: the record is blended in as in the
 * chapter, and the first sound comes with the picture); the black lifts over `fadeIn` s and falls over `fadeOut` before a second
 * showing; `bandIn` s the loop takes to come. Her wade behind the black: her own life run on in steps of `step` s until she has
 * stood still for `settle` s (her turn to face Egill, at her own pace), `most` s of it at the most.
 */
export const ALONE = { lead: 4, fadeIn: 0.8, fadeOut: 0.6, bandIn: 0.25, step: 0.1, settle: 6, most: 90 };
/** The band as the choir leaves it (scenes 4 and 5): the task's levels and what each phrase brought, the whole band up. */
const BAND_WHOLE = Object.assign({}, LAYER_LEVELS, ...PHRASE_LAYERS);

/**
 * Everyone where the set has them, at once (the show alone, behind its black): Egill and Mosi at the water across from the reed,
 * Flugeðla in the shallows, all three looking at her; she out in the pool, brave; the choir in its seats, each group's tap point
 * aimed; the afternoon's light. Each goes through what the chapter asks of them on the way there (her wade, the choir's seats),
 * so the two cannot come apart. It is asked again before a second showing, and then moves only what the set left elsewhere.
 */
function* onTheStage(s, c) {
  const { mosi, egill, flugedla, world } = c;
  c.show?.day(); // the afternoon again and the sun's cap off: the dusk stayed to the end of the showing before
  world.forest?.life?.arrive?.(); // those that came along stand at the pool
  mosi.place(SPOTS.mosi[0], SPOTS.mosi[1], headingTo(SPOTS.mosi, SPOTS.reed));
  egill.place(SPOTS.egill[0], SPOTS.egill[1], headingTo(SPOTS.egill, SPOTS.reed));
  flugedla.place(FAR_POOL.landing[0], FAR_POOL.landing[1], FAR_POOL.facing);
  // She has no "stand there" of her own: she is asked to wade out as scene 6 asks her, and her own life is run on by itself until
  // she stands there and has turned (nothing else moves meanwhile, and nobody sees: the screen is black).
  c.her.courage = COURAGE[STEPS.length];
  c.her.wade();
  for (let t = 0, still = 0; t < ALONE.most && still < ALONE.settle; t += ALONE.step) {
    c.sloedla.raw.update(ALONE.step);
    still = c.her.moving ? 0 : still + ALONE.step;
  }
  c.her.happy(); // as scene 6 has her once she is out, until the set comes in
  for (const who of [mosi, egill]) yield who.lookAt(HER_HEAD, { weight: 0.8, maxAngle: 80, maxPitch: 35 });
  yield flugedla.lookAt(HER_HEAD, { weight: 0.6, maxAngle: 80, maxPitch: 35 });
  if (!c.seated) sendTheChoir(c, { atOnce: true }); // once: the set leaves each in its seat (and the nearest are chosen from the bank)
  c.seated = true;
  yield s.until(() => GROUPS.every(group => c.members[group].every(b => !b.trip)));
  for (const group of GROUPS) aim(s, c, `choir-${group}`, tapPoint(c, group), CHOIR[group].radius);
}

/** The band's loop as the choir left it, whole, with the turn of chords the set comes in on ALONE.lead beats away. */
function bandUp(c) {
  const turn = BAND.turn * BEAT;
  c.band.stop(0.1); // the party far away of a showing before
  c.beatClock.shift = 0;
  c.beatClock.shift = (((ALONE.lead * BEAT - c.band.delayToBeat(BAND.turn)) % turn) + turn) % turn;
  c.band.play();
  for (const layer of Object.keys(SONG.loop.layers)) c.band.layer(layer, BAND_WHOLE[layer] ?? 0, ALONE.bandIn);
  c.log({ type: 'band', alone: true, layers: { ...BAND_WHOLE } });
}

/** "Hætta": everything of the show that sounds is silent at once (the page is left a moment later). */
function hush(s, c) {
  c.band.stop(0.1);
  c.song.stop(0.1);
  c.sounds.stop();
  s.sfx('fen', { calls: false, level: 0 });
  c.log({ type: 'hush' });
}

/** The pond and the show stand in the light and with the settings they were approved in: the new look is the chapter's own. */
const AS_APPROVED = { look: 'goldenAfternoon', savings: false, softFocus: false };

export const pond = {
  ...chapter, ...AS_APPROVED, id:'tjornin', title:'Tjörnin mín', next:null, lines:{},
  startShot:'choir_wide', startsItself:true, startButton:playStart,
  *script(s) {
    const c=setUp(s);
    c.compose=true;
    const close=c.run();
    try {
      yield* onTheStage(s,c);
      yield s.camera.cut('choir_wide',{check:false});
      mark(c,'compose');
      c.keys=makeKeys(c);
      yield s.ready();
      s.fade(0,.64);
      sound(s,c,'fen',{calls:false});
      yield* composeTune(c, group=>sing(s,c,group,{counted:true}));
    } finally { close(); }
  },
};

export const show = {
  ...chapter,
  ...AS_APPROVED,
  id: 'djamm',
  title: 'Djamm skógarins',
  next: null, // the show alone hands over to no chapter (its end card has Aftur and Hætta)
  lines: {}, // none of the story's: Flugeðla's words are in the set's record, and on the screen as it plays
  startShot: 'choir_wide',
  // It starts as a video does: at once where the browser lets sound begin (the tap on its tile was the touch: main.js), else from
  // a round play button (no glasses to put on, and no reading).
  startsItself: true,
  startButton: playStart,

  warmUp(world) {
    const objects = [...world.actors.values()].map(actor => actor.root);
    // the shots of the set's first minute, drawn once behind the black
    return { objects, shots: [...new Set(CAMERA.filter(shot => shot.beat < 128).map(shot => shot.cut))], dispose() {} };
  },

  *script(s) {
    const c = setUp(s);
    c.replay=true;
    const doc = c.world.page ?? globalThis.document;
    const close = c.run();
    try {
      yield* onTheStage(s, c);
      yield s.camera.cut('choir_wide', { check: false });
      yield s.ready(); // the tap on the tile, or on the play button; immediate in captures
      for (;;) {
        mark(c, 6);
        c.nightfall=false;
        sound(s, c, 'fen', { calls: false }); // the pool's water alone, as under the choir
        bandUp(c);
        s.fade(0, ALONE.fadeIn);
        yield* theSet(s, c);
        mark(c, 'end');
        // the end card: "Aftur" plays it again, "Hætta" leaves (the book's frame closes; on its own, the game's start)
        let again = false;
        const card = endCard(doc, { onAgain: () => { again = true; }, onQuit: () => { hush(s, c); leaveShow(globalThis.window); } });
        doc.body.append(card.element);
        try {
          yield s.until(() => again);
        } finally {
          card.element.remove();
        }
        yield s.fade(1, ALONE.fadeOut);
        c.newSong();
        yield* onTheStage(s, c);
        yield s.camera.cut('choir_wide', { check: false });
      }
    } finally {
      close();
    }
  },
};

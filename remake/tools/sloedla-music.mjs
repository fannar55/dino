#!/usr/bin/env node
// Söngur Slóeðlu: instrumental backing tracks, made with the ElevenLabs Music API (model music_v2_5) and measured.
// One preset = one track: a style, a bpm, a key, a four-chord loop and eight sections of whole 4/4 bars (STRUCTURE), or a form of
// its own. A preset for the new kind of song (engine/sloedla/v2) may have:
//   form      [[name, kind, bars, styles?]], its sections in place of STRUCTURE; styles are added to that section's
//   kinds     { kind: [styles] }, over KINDS        negative  [styles], in place of NEGATIVE
//   folder    its files go to remake/assets/audio/sloedla/<folder>/: song.mp3, song.json and the stems <stem>.mp3 (a later
//             version: song-N.mp3, <stem>-N.mp3)
//   out       in place of folder: a folder under the repo (qa/...), the same files there; nothing goes under remake/assets
//   prompt    in place of the whole plan: a description in words (a scene), with lengthMs. The model chooses the tempo, the key, the
//             band and the sections itself; the plan it made comes back with the audio and becomes the json's "structure". Asked
//             with force_instrumental; a seed cannot go with a prompt, so two presets with one prompt give two different songs.
// The game plays the
// backing (drums, bass, chords) and its dinosaur instruments play the lead melody on top, in time and in key, so a backing has
// to keep one tempo, stay in one key and leave room for a lead.
//   node remake/tools/sloedla-music.mjs --list                     the presets, with the sections' times
//   node remake/tools/sloedla-music.mjs --credits                  what the account has left (asks for nothing to be made)
//   node remake/tools/sloedla-music.mjs <preset> --plan            writes nothing, asks nothing: prints the composition plan
//   node remake/tools/sloedla-music.mjs <preset> [--version N] [--seed N] [--cache <dir>] [--force]
//                                                                  composes the track (its folder's song.mp3) and its .json
//   node remake/tools/sloedla-music.mjs <preset> --measure [--version N]
//                                                                  runs tools/theme-tempo.mjs on it, adds driftMs, the key it heard,
//                                                                  where the planned sections sit on the beat grid and how loud each is
//   node remake/tools/sloedla-music.mjs <preset> --stems [--version N] [--cache <dir>]
//                                                                  asks the API to split the track: <stem>.mp3 beside it
//   node remake/tools/sloedla-music.mjs <preset> --vocals [--version N]
//                                                                  speech-to-text on the track, to find out whether anyone sings in it
// <id> is the preset's name, and "-N" after it for a later version (--version 2 makes song-2.mp3 in its folder; a preset's
// `revisions` map says what version N asks for differently). A track that exists is never made again (that costs credits) unless
// --force is given.
// A stem that comes back as digital silence (the separator found nothing of that kind) is not worth keeping: delete it by hand.
//
// The plan: music_v2_5 takes a composition plan of chunks with exact durations ("for v2 models section durations are always
// enforced"), so every section is one chunk of bars x 4 x 60000 / bpm ms and the boundaries are known. A plan cannot be combined
// with force_instrumental, so a chunk says "instrumental" in its styles, has no lyric lines, and lists vocals among its negative
// styles. The endpoint is POST /v1/music/detailed, which answers multipart/mixed: the audio, and JSON with the plan the model used
// and the song's metadata. The raw answer is saved to the cache directory before anything is read from it.
//
// theme-tempo.mjs rewrites the json beside the mp3 and keeps its other fields, but it flattens an array at the top of the json
// into "a, b" text, so every array here sits inside an object ("structure", "requested", "request"). The json's "bpm", "beatOffset",
// "key" (five bell notes, Hz) and "tuningCents" are theme-tempo's; what was asked for is in "requested".
//
// The key is read from ELEVENLABS_API_KEY and from nowhere else. It goes into one request header; it is never printed, logged,
// written to a file or put in a URL, and without it the tool stops before it asks for anything.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { FORM as HATID_FORM_SOURCE } from './hatid-lag/form.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FOLDER = 'remake/assets/audio/sloedla';
const API = 'https://api.elevenlabs.io/v1';
const MODEL = 'music_v2_5';
const OUTPUT_FORMAT = 'mp3_44100_128';
const TIMEOUT = 15 * 60 * 1000; // ms for one request: a two minute song takes a while

// ---------------------------------------------------------------------------------------------
// The presets

/** Sections every song has, in bars: about two minutes. */
const STRUCTURE = [
  ['Intro', 'intro', 4], ['Verse 1', 'verse', 8], ['Chorus 1', 'chorus', 8], ['Verse 2', 'verse', 8],
  ['Chorus 2', 'chorus', 8], ['Bridge', 'bridge', 8], ['Final Chorus', 'final', 8], ['Outro', 'outro', 4],
];

/** What every section of a kind adds to the styles (the section name in the plan is "[Intro]", "[Verse 1]" ...). */
const KINDS = {
  intro: ['intro', 'starts with just drums and bass', 'builds gradually, sparse and inviting'],
  verse: ['verse', 'steady groove, medium energy', 'leaves open space for a lead melody'],
  chorus: ['chorus', 'full band at high energy', 'bigger drums, fuller and brighter sound', 'leaves open space for a lead melody'],
  bridge: ['bridge', 'stripped back breakdown', 'drums keep exactly the same steady tempo', 'rising energy and tension in the last two bars'],
  final: ['final chorus', 'the biggest and most energetic section', 'full band with extra percussion', 'leaves open space for a lead melody'],
  outro: ['outro', 'winds down on the same groove without slowing down', 'ends cleanly on the key chord, no fade out'],
};

/** Styles no section may have (the plan has no force_instrumental). */
const NEGATIVE = [
  'vocals', 'singing', 'lyrics', 'humming', 'choir', 'rap', 'spoken words', 'vocal chops', 'prominent lead melody', 'lead solo',
  'tempo changes', 'tempo drift', 'slowing down', 'rubato', 'key changes', 'silence at the start',
];

export const PRESETS = {
  // the new song system (2026-10-30, engine/sloedla/v2): songs with a form, words and a folder of their own
  // Rokkhopp: a recording only, a rock-and-roll trio; the piano is Slóeðla's, the double bass Kambeðla's, the drums Þórseðla's
  boogie: {
    name: 'Boogie rock and roll',
    style: 'happy 1950s rock and roll boogie-woogie',
    bpm: 150,
    key: 'C major',
    keyWords: 'C major',
    folder: 'v2/boogie',
    chords: { roman: 'I-I-I-I-IV-IV-I-I-V-IV-I-V', names: ['C', 'C', 'C', 'C', 'F', 'F', 'C', 'C', 'G', 'F', 'C', 'G'], words: 'the twelve-bar blues: C, C, C, C, F, F, C, C, G, F, C, G', perBar: 1 },
    bridgeChords: { roman: 'IV-IV-I-I-V-IV-I-V', names: ['F', 'F', 'C', 'C', 'G', 'F', 'C', 'G'], words: 'F, F, C, C, G, F, C, G', perBar: 1 },
    form: [
      ['Intro', 'intro', 4, ['solo boogie-woogie piano alone with a rolling left-hand bass pattern', 'the double bass and the drums come in on the last bar']],
      ['Verse 1', 'verse', 12],
      ['Verse 2', 'verse', 12],
      ['Bridge', 'bridge', 8, ['stop-time: the whole band hits together on beat one of each bar and the piano answers with a fill']],
      ['Verse 3', 'final', 12],
      ['Outro', 'outro', 4, ['a classic rock and roll ending: a last piano run down the keys and the band hits the final chord together']],
    ],
    kinds: {
      intro: ['intro', 'builds up over four bars'],
      verse: ['verse', 'steady swinging groove, high energy', 'the boogie-woogie piano plays rolling riffs and bright licks over the twelve-bar blues'],
      bridge: ['stop-time bridge', 'drums keep exactly the same steady tempo'],
      final: ['last verse', 'the biggest and most energetic section', 'the piano plays its wildest boogie licks and glissandos'],
      outro: ['outro', 'ends cleanly on the C chord, no fade out'],
    },
    core: [
      'happy, bouncy 1950s rock and roll for kids', 'a real live trio of boogie-woogie piano, upright double bass and drums',
      'boogie-woogie piano with a rolling eighth-note left hand and bright right-hand licks', 'slapped upright double bass walking in quarter notes',
      'swinging drum kit with a strong snare backbeat on two and four', 'shuffle swing feel', 'fun, cheeky and playful',
    ],
    negative: [...NEGATIVE.filter(style => !['prominent lead melody', 'lead solo'].includes(style)), 'electric guitar', 'saxophone', 'synthesizer', 'horns', 'organ'],
  },
  // Fönkhopp: a hybrid; the recording gives the drums (Þórseðla's) and the bass (Kambeðla's), Slóeðla's tune is composed in the game
  fonk: {
    name: 'Funky hip-hop beat',
    style: 'funky hip-hop beat',
    bpm: 95,
    key: 'E minor',
    keyWords: 'E minor',
    folder: 'v2/fonk',
    chords: { roman: 'i-VI-III-VII', names: ['Em', 'C', 'G', 'D'], words: 'E minor, C, G, D', perBar: 1 },
    form: [
      ['Intro', 'intro', 2, ['the drums alone: a funky breakbeat']],
      ['Verse 1', 'verse', 8],
      ['Hook 1', 'chorus', 4],
      ['Verse 2', 'verse', 8],
      ['Hook 2', 'chorus', 4],
      ['Bridge', 'bridge', 4, ['the drums and bass break down to a kick and a few bass notes, then build back up']],
      ['Hook 3', 'final', 4],
      ['Outro', 'outro', 2],
    ],
    kinds: {
      intro: ['intro', 'only drums'],
      verse: ['verse', 'steady head-nodding groove', 'leaves open space for a lead melody'],
      chorus: ['hook', 'fuller and punchier drums with extra hand claps', 'leaves open space for a lead melody'],
      bridge: ['breakdown', 'drums keep exactly the same steady tempo'],
      final: ['last hook', 'the biggest and punchiest section', 'leaves open space for a lead melody'],
      outro: ['outro', 'ends cleanly on a last kick and bass note, no fade out'],
    },
    core: [
      'a funky hip-hop beat for kids, playful and bouncy', 'crisp boom-bap drums with a punchy kick, a snappy snare on two and four and swung sixteenth-note hi-hats',
      'a deep funky electric bass guitar with slides and ghost notes, following the chords', 'only drums and bass, nothing else', 'clean modern production',
    ],
    negative: [...NEGATIVE, 'piano', 'keys', 'guitar', 'synth lead', 'strings', 'melody', 'pads', 'brass'],
  },
  // Dýr skógarins, Slóeðla's song (chapter 5, docs/superpowers/plans/2026-11-07-kafli-5-sloedla.md Task 7). The owner turned down
  // four calm backings on 2026-11-08 (preset `sloedla` in 6ea1020) and asked for a lively, cinematic song with a clear form and a
  // middle section that a fun video can be cut to, with the animals of the forest taking part. The four versions are the
  // candidates he picks from by ear. The animals and her horn sing their pentatonic tune on top (kafli5-song.js), so the verses
  // stay light. The song keeps one tempo and one key, so their tones always fit, and it is played by instrument families the
  // stem separator can keep apart (drums, bass, the rest), so the chapter can still bring its parts in one at a time.
  skogur: {
    name: 'Dýr skógarins',
    style: 'lively, joyful cinematic adventure song for children',
    bpm: 112,
    key: 'F major',
    keyWords: 'F major',
    folder: 'v2/skogur',
    chords: { roman: 'I-V-vi-IV', names: ['F', 'C', 'Dm', 'Bb'], words: 'F, C, D minor, B flat', perBar: 1 },
    bridgeChords: { roman: 'vi-IV-I-V', names: ['Dm', 'Bb', 'F', 'C'], words: 'D minor, B flat, F, C', perBar: 1 },
    form: [
      ['Intro', 'intro', 4, ['a cinematic opening, the forest waking up: a soft shimmering string tremolo and one bright French horn call for two bars', 'the drums and the whole orchestra swell in over the last two bars']],
      ['Verse 1', 'verse', 8],
      ['Chorus 1', 'chorus', 8],
      ['Verse 2', 'verse', 8, ['a little fuller than the first verse, with extra percussion']],
      ['Chorus 2', 'chorus', 8],
      ['Middle', 'bridge', 8, ['a clearly different middle section: the big drums drop out to a soft light pulse', 'pizzicato strings and woodwinds tiptoe playfully, like small animals sneaking through the forest', 'a little mysterious but still happy']],
      ['Build', 'build', 4, ['a big build back to the final chorus: a timpani roll, rising strings and horns, a snare roll in the last bar']],
      ['Final Chorus', 'final', 8],
      ['Outro', 'outro', 4],
    ],
    kinds: {
      intro: ['intro', 'builds up over four bars'],
      verse: ['verse', 'light and bouncy, medium energy', 'the orchestra plays short playful figures', 'leaves open space for a melody on top'],
      chorus: ['chorus', 'the full orchestra plays the big, catchy main theme', 'high energy, bright and soaring'],
      bridge: ['middle section', 'drums keep exactly the same steady tempo'],
      build: ['build-up', 'rising energy and tension', 'drums keep exactly the same steady tempo'],
      final: ['final chorus', 'the biggest and most triumphant section: the main theme with the whole orchestra and extra percussion'],
      outro: ['outro', 'a short joyful ending on the same tempo', 'ends with one big final orchestral hit on an F major chord, no fade out'],
    },
    core: [
      'a lively, joyful cinematic adventure song for children: the animals of the forest gather and celebrate together', 'in 4/4 time',
      'a full film orchestra: strings, French horns, trumpets, woodwinds, timpani and orchestral percussion',
      'bouncy pizzicato strings and playful woodwinds in the verses', 'a big soaring theme on strings and French horns in the choruses',
      'a driving orchestral groove with timpani, snare drum and cymbals keeping a clear steady beat',
      'bright, warm and triumphant, like the finale of an animated family film',
    ],
    negative: [
      ...NEGATIVE.filter(style => !['prominent lead melody', 'lead solo'].includes(style)), 'electronic', 'synthesizer', 'dubstep', 'trailer braams',
      'electric guitar', 'marimba', 'xylophone', 'glockenspiel', 'bells', 'sad', 'dark', 'scary', 'horror', 'slow', 'lullaby', 'ambient', 'minor key',
    ],
    revisions: {
      2: {
        core: [
          'a lively, joyful cinematic adventure song for children: the animals of the forest gather and celebrate together', 'in 4/4 time',
          'big cinematic drums: taiko, toms and deep frame drums, with bouncy hand percussion, congas and shakers',
          'a driving low string ostinato', 'bold French horns and strings playing a big catchy theme in the choruses',
          'rhythmic, earthy and wild, like a parade of animals through the jungle', 'bright and triumphant, never dark',
        ],
        revision: 'big cinematic drums and hand percussion carry it: taiko, toms, congas, a low string ostinato and bold horns',
      },
      3: {
        core: [
          'a lively, joyful cinematic adventure song for children: the animals of the forest gather and celebrate together', 'in 4/4 time',
          'a fiddle and a tin whistle playing a lively dancing folk theme', 'a strummed acoustic guitar and a bouncy bodhran drum',
          'orchestral strings and French horns swelling in the choruses', 'Celtic adventure film music, joyful and dancing',
        ],
        revision: 'Celtic folk adventure: a fiddle, a tin whistle, an acoustic guitar and a bodhran with the orchestra',
      },
      4: {
        core: [
          'a lively, joyful cinematic adventure song for children: the animals of the forest gather and celebrate together', 'in 4/4 time',
          'a cheeky, bouncy cartoon parade march', 'an oompah tuba and a bassoon on the bass',
          'clarinets, a piccolo and trumpets playing a playful catchy theme', 'snare drum, bass drum and cymbals marching on a steady beat',
          'pizzicato strings', 'funny and joyful, like the animals marching in a parade in an animated film',
        ],
        revision: 'a cheeky cartoon parade march: tuba, bassoon, clarinets, piccolo, trumpets, snare drum and pizzicato',
      },
      // Versions 1-4 came back with every section from verse 1 on the same (drum onsets in the middle as in the choruses): the
      // whole song's words reached every section and won. Version 5 is the film orchestra again with each section's own words first
      // and its own forbidden styles.
      5: {
        sectionFirst: true,
        core: [
          'a lively, joyful cinematic adventure song for children: the animals of the forest gather and celebrate together', 'in 4/4 time',
          'film orchestra: strings, French horns, trumpets, woodwinds, timpani and orchestral percussion',
          'bright, warm and triumphant, like an animated family film', 'a clear dynamic arc: every section sounds clearly different from the one before',
        ],
        kinds: {
          intro: ['intro', 'a soft cinematic opening that grows', 'quiet at first'],
          verse: ['verse', 'light and bouncy, medium-low energy: only pizzicato strings, woodwinds and a light snare drum', 'leaves open space for a melody on top'],
          chorus: ['chorus', 'loud and full: the whole orchestra with big drums, timpani and cymbals', 'the big catchy main theme on strings and French horns', 'high energy'],
          bridge: ['breakdown', 'a sudden quiet, sparse breakdown with no drums at all', 'only pizzicato strings and a clarinet tiptoeing softly, like small animals sneaking through the forest', 'low energy, soft and a little mysterious but still happy'],
          build: ['build-up', 'a big crescendo: a timpani roll and a snare drum roll growing louder and louder', 'strings and horns rising', 'tension rising into the final chorus'],
          final: ['final chorus', 'the loudest, biggest and most triumphant section: the whole orchestra with big drums and crashing cymbals', 'the main theme'],
          outro: ['outro', 'a short joyful ending on the same tempo', 'ends with one big final orchestral hit on an F major chord, no fade out'],
        },
        kindNegative: {
          verse: ['loud drums', 'timpani', 'cymbal crashes', 'full orchestra', 'brass'],
          bridge: ['drums', 'drum kit', 'percussion', 'timpani', 'snare drum', 'cymbals', 'brass', 'loud', 'full orchestra'],
        },
        revision: 'the film orchestra again, each section with its own words first and its own forbidden styles: a light verse, a loud chorus, a breakdown with no drums, a crescendo, the biggest final chorus',
      },
    },
  },
  // Djamm: the music under DJ Flugeðla's party set (chapter 5, scene 6). The owner liked the DJ and the idea of the code-made
  // remixes (2026-11-09) but found their music fake and without energy, so the music is a real-sounding party track and the DJ,
  // the animals and her horn are laid on top in code. The form is the DJ set "Stóra sviðið" (tools/kafli5-lag/remix-a) bar for
  // bar at its 125 bpm in G major, so that set's own dj and animals stems land on these sections: 100 bars, 192 s. The three
  // versions are three kinds of party band; every section has its own words first (see skogur's version 5).
  djamm: {
    name: 'Djamm skógarins',
    style: 'explosive, joyful disco-funk party track played by a live band',
    bpm: 125,
    key: 'G major',
    keyWords: 'G major',
    folder: 'v2/djamm',
    sectionFirst: true,
    chords: { roman: 'I-V-vi-IV', names: ['G', 'D', 'Em', 'C'], words: 'G, D, E minor, C', perBar: 1 },
    form: [
      ['Intro', 'intro', 4],
      ['Welcome', 'welcome', 4],
      ['Warm-up', 'warmup', 8],
      ['Dance floor', 'chorus', 8],
      ['Her tune', 'tune', 8],
      ['Big animals', 'low', 8],
      ['Hopping animals', 'bouncy', 8],
      ['Flying animals', 'high', 8],
      ['Horn', 'breakdown', 8],
      ['Build', 'build', 8],
      ['Drop', 'drop', 4],
      ['All together', 'final', 8],
      ['Clap along', 'claps', 4],
      ['One more time', 'final', 8],
      ['Outro', 'outro', 4],
    ],
    kinds: {
      intro: ['intro', 'the groove heard muffled and filtered, as if from far away, opening up brighter and brighter over four bars', 'quiet at first'],
      welcome: ['second half of the intro', 'only the drums and the bass play the groove, punchy and clear', 'no chords and no melody yet', 'a drum fill in the last bar'],
      warmup: ['verse', 'the groove with drums, bass and a rhythm part, medium energy', 'grows a little every two bars', 'the main hook is not played yet', 'a rising fill into the next section'],
      chorus: ['chorus', 'loud and full: the whole band at high energy plays the big, catchy main hook', 'extra percussion and hand claps'],
      tune: ['verse', 'the drums and the bass keep the groove strong while everything else pulls back', 'light chords only: leaves open space for a melody on top', 'medium energy'],
      low: ['verse', 'a heavy, low, stomping version of the groove: big low drums and deep bass notes, like big animals stamping their feet', 'leaves open space for a melody on top', 'the second half feels lazier and heavier, a half-time feel at exactly the same tempo'],
      bouncy: ['verse', 'a bouncy, springy, playful version of the groove with short staccato notes, like frogs hopping', 'the second half gets busier, with fast and light sixteenth-note percussion', 'leaves open space for a melody on top'],
      high: ['verse', 'a light, airy version of the groove: the bass thins out, high sparkling instruments and light percussion', 'the last two bars are only clicking percussion and a rising whoosh into the breakdown', 'leaves open space for a melody on top'],
      breakdown: ['breakdown', 'a sudden quiet, sparse breakdown with no drums at all', 'only soft, warm sustained chords', 'low energy, calm and magical: leaves open space for a solo on top'],
      build: ['build-up', 'the kick drum returns softly and the music grows louder and louder for eight bars', 'rising tension: a riser, and a snare roll that speeds up through the last two bars'],
      drop: ['the drop', 'the loudest and biggest moment of the song: the whole band slams back in at full power with the main hook', 'crash cymbals and huge drums'],
      final: ['final chorus', 'the biggest and most triumphant section: the main hook with the whole band, extra percussion and hand claps', 'very high energy'],
      claps: ['clap-along break', 'only the drums and loud hand claps on every beat, like a crowd clapping along', 'the bass and every other instrument drop out', 'a drum fill and a rise in the last bar'],
      outro: ['outro', 'the main hook one last time at the same tempo', 'ends with one big final hit on a G major chord, no fade out'],
    },
    kindNegative: {
      tune: ['prominent lead melody', 'lead solo'],
      low: ['prominent lead melody', 'lead solo'],
      bouncy: ['prominent lead melody', 'lead solo'],
      high: ['prominent lead melody', 'lead solo', 'heavy bass'],
      breakdown: ['drums', 'drum kit', 'percussion', 'kick drum', 'snare drum', 'cymbals', 'hi-hats', 'bass line', 'loud', 'full band', 'lead melody'],
      claps: ['bass', 'chords', 'melody', 'brass', 'strings', 'synth lead'],
    },
    core: [
      'an explosive, joyful disco-funk party track for a children\'s dance party', 'in 4/4 time',
      'a real live band recorded in a studio: a punchy live drum kit playing four-on-the-floor with open hi-hats on the off-beats, a slapped funky electric bass guitar, a chicken-scratch wah rhythm guitar, a tight brass section of trumpets and saxophones, lush disco strings, a clavinet, congas and a cowbell',
      'loud, punchy, wide and polished modern production with a huge low end', 'irresistibly danceable', 'every section sounds clearly different from the one before',
    ],
    negative: [
      ...NEGATIVE.filter(style => !['prominent lead melody', 'lead solo'].includes(style)),
      'sad', 'dark', 'scary', 'slow', 'lullaby', 'ambient', 'lo-fi', 'chiptune', '8-bit', 'toy instruments', 'thin sound', 'cheap MIDI sound', 'minor key',
    ],
    revision: 'a live disco-funk band: four-on-the-floor drum kit, slapped bass, wah guitar, brass section, disco strings',
    revisions: {
      2: {
        style: 'explosive, joyful festival dance-pop anthem',
        core: [
          'an explosive, joyful festival dance-pop EDM anthem for a children\'s dance party', 'in 4/4 time',
          'a huge punchy electronic kick drum on every beat, pumping sidechained supersaw chords, a bouncy plucked synth hook, a deep sub bass, big claps and snares, white-noise risers, snare rolls and impacts',
          'loud, wide and polished modern festival production with a huge low end', 'irresistibly danceable', 'every section sounds clearly different from the one before',
        ],
        revision: 'a festival dance-pop anthem: big electronic kick, pumping supersaw chords, a plucked synth hook, risers and a huge drop',
      },
      3: {
        style: 'explosive, joyful Brazilian carnival samba party with a big brass band',
        core: [
          'an explosive, joyful Brazilian carnival samba party for a children\'s dance party', 'in 4/4 time',
          'a real live samba drum school: deep surdo drums, snare drums, tamborims, agogo bells, shakers and a carnival whistle, with a big brass section of trumpets, trombones and saxophones playing catchy riffs, a piano montuno and an electric bass guitar',
          'a street carnival parade recorded live: loud, punchy and exciting, with a huge low end', 'irresistibly danceable', 'every section sounds clearly different from the one before',
        ],
        revision: 'a carnival samba party: a live samba drum school, a big brass section, piano and bass',
      },
    },
  },
};

// More records for DJ Flugeðla's crate (2026-11-09). The owner picked djamm's disco-funk band, and agreed that its one eight-bar
// vamp for three minutes is the weak spot. The model plays one thing for a whole song whatever its sections ask, but every request
// gets a character of its own, so each new part is a short song of its own by the same band at the same 125 bpm: four bars in,
// sixteen bars of the part, four bars out (the DJ cuts the sixteen). The animals sing A B C# E F# over them (the vamp came back
// as Em7-A7), so the parts ask for A major; whatever key comes back is measured.
const DJAMM_PART = {
  bpm: 125, key: 'A major', keyWords: 'A major', sectionFirst: true,
  form: [['Lead-in', 'in', 4], ['Part', 'part', 16], ['Lead-out', 'out', 4]],
  negative: [...NEGATIVE.filter(style => !['prominent lead melody', 'lead solo'].includes(style)), 'sad', 'dark', 'scary', 'slow', 'lullaby', 'ambient', 'lo-fi', 'chiptune', '8-bit', 'toy instruments', 'thin sound', 'cheap MIDI sound', 'fade in', 'fade out'],
};
const DJAMM_BAND = 'a real live disco-funk band recorded in a studio: a punchy live drum kit, a slapped funky electric bass guitar, a chicken-scratch wah rhythm guitar, a tight brass section of trumpets and saxophones, lush disco strings, a clavinet, congas and a cowbell';
const DJAMM_SOUND = 'loud, punchy, wide and polished modern production with a huge low end';
Object.assign(PRESETS, {
  // the chorus the vamp never had: other chords and a hook to sing along to
  'djamm-vidlag': {
    ...DJAMM_PART,
    name: 'Djamm: viðlag',
    style: 'the big, catchy chorus of a joyful disco-funk party song',
    folder: 'v2/djamm-vidlag',
    chords: { roman: 'I-IV-vi-V', names: ['A', 'D', 'F#m', 'E'], words: 'A, D, F sharp minor, E', perBar: 1 },
    kinds: {
      in: ['the chorus starts at once at full power, no intro'],
      part: ['the chorus', 'the brass section plays a big, bright, catchy hook that a child could sing back, answered by the strings', 'four-on-the-floor kick with open hi-hats on the off-beats and hand claps on two and four', 'the loudest, happiest part of the song, very high energy'],
      out: ['the chorus hook one more time at the same tempo', 'ends with one big hit on an A major chord'],
    },
    core: ['the big chorus of an explosive, joyful disco-funk party song for a children\'s dance party', 'in 4/4 time', DJAMM_BAND, DJAMM_SOUND, 'irresistibly danceable'],
  },
  // a heavy half-time funk part for the big, slow animals
  'djamm-fonk': {
    ...DJAMM_PART,
    name: 'Djamm: þungt fönk',
    style: 'a heavy, slow-feeling half-time funk groove',
    folder: 'v2/djamm-fonk',
    chords: { roman: 'I7', names: ['A7'], words: 'one chord only, A7, a one-chord funk vamp', perBar: 1 },
    kinds: {
      in: ['the groove starts at once, no intro'],
      part: ['a heavy half-time funk groove: the snare drum hits only on beat three, so it feels half as fast at exactly the same tempo', 'a deep, fat, growling bass guitar riff and a funky clavinet riff', 'low brass stabs from trombones and a baritone saxophone', 'big, heavy and swaggering, like huge animals stomping', 'leaves open space on top'],
      out: ['the same heavy groove', 'ends with one big hit'],
    },
    core: ['a heavy, swaggering half-time funk groove from a joyful party song for a children\'s dance party', 'in 4/4 time', DJAMM_BAND, DJAMM_SOUND],
  },
  // a percussion break: nothing pitched, so it fits under anything
  'djamm-slagverk': {
    ...DJAMM_PART,
    name: 'Djamm: slagverk',
    style: 'a live percussion break',
    folder: 'v2/djamm-slagverk',
    chords: { roman: 'none', names: [], words: 'no chords at all: only drums and percussion', perBar: 1 },
    kinds: {
      in: ['the percussion starts at once, no intro'],
      part: ['a percussion break: only drums and hand percussion, no bass, no chords and no melody', 'a four-on-the-floor kick drum, congas, bongos, timbales, a cowbell, shakers, a tambourine and loud hand claps', 'the players trade exciting fills', 'a crowd-pleasing drum break at high energy'],
      out: ['the percussion keeps going', 'ends with a timbales fill and one big hit'],
    },
    core: ['a live percussion break from an explosive, joyful disco-funk party song for a children\'s dance party', 'in 4/4 time', 'real live drummers and percussionists recorded in a studio', DJAMM_SOUND],
    negative: [...DJAMM_PART.negative, 'bass guitar', 'bass line', 'guitar', 'piano', 'keys', 'brass', 'strings', 'synthesizer', 'chords', 'melody'],
  },
  // a quiet bed under Slóeðla's horn: no drums at all
  'djamm-rolegt': {
    ...DJAMM_PART,
    name: 'Djamm: rólegt',
    style: 'a quiet, warm breakdown with no drums',
    folder: 'v2/djamm-rolegt',
    chords: { roman: 'IV-V-vi-I', names: ['D', 'E', 'F#m', 'A'], words: 'D, E, F sharp minor, A', perBar: 1 },
    kinds: {
      in: ['the quiet part starts at once, no intro'],
      part: ['a quiet breakdown with no drums and no percussion at all', 'only a warm electric piano playing soft chords on the beat and slow, lush disco strings', 'calm, magical and full of wonder, like fireflies over a pond at night', 'leaves open space for a solo on top', 'the strings rise a little over the last four bars'],
      out: ['the same quiet chords', 'ends on a soft held A major chord'],
    },
    core: ['the quiet breakdown of a joyful disco-funk party song for a children\'s dance party', 'in 4/4 time', 'a warm electric piano and lush disco strings recorded in a studio', 'warm, wide and polished modern production'],
    negative: [...DJAMM_PART.negative.filter(style => !['slow', 'ambient'].includes(style)), 'drums', 'drum kit', 'percussion', 'kick drum', 'snare drum', 'cymbals', 'hi-hats', 'bass guitar', 'brass', 'loud'],
  },
});

// Stjörnuhátíðin, the finale (docs/superpowers/specs/2026-11-21-stjornuhatidin-design.md §5; plan Task 1): four candidates for a
// wholly new, glad, festive song of about four minutes, the owner picks one by ear (tools/hatid-lag/page.mjs). Each is the whole
// form of tools/hatid-lag/form.mjs at one tempo and one key, instrumental backing: Slóeðla's horn, the friends' sounds and the
// animal choir are laid on top later, so every section leaves room for a lead and nobody sings. None is in chapter 5's A major
// or at its 125 bpm, and each has a feel of its own. Their files go under qa/ (`out`), never under remake/assets.
const HATID_NAMES = { intro: 'Intro', dance: 'First dance', solos: 'Solos', quiet: 'Quiet moment', chorus: 'Last chorus', chord: 'Final chord' };
const HATID_FORM = HATID_FORM_SOURCE.map(part => [HATID_NAMES[part.id], part.id, part.bars]);
const HATID_KINDS = band => ({
  intro: ['intro', 'starts sparse and soft with a single instrument alone for four bars', `then one instrument of ${band} enters every three bars, so the music grows step by step`, 'a short drum build-up in the last two bars', 'leaves open space for a lead melody on top'],
  dance: ['first dance', 'a simple, strong, steady dance beat a small child can stomp to', 'medium-high energy, bouncy and glad', 'short answering riffs between the phrases', 'leaves open space for a lead melody on top'],
  solos: ['solo section', 'the band keeps a light, steady groove under six short solos', 'light accompaniment only, softer than the first dance', 'leaves wide open space for a lead melody on top'],
  quiet: ['quiet moment', 'a sudden quiet, calm section with no drums and no percussion at all', 'only soft, warm sustained chords', 'gentle and full of wonder, like stars coming out over a party', 'leaves open space for a solo on top'],
  chorus: ['last chorus', 'the biggest, loudest and most joyful section of the whole song, bigger than everything before', 'everyone plays: full band, extra percussion and crash cymbals', 'triumphant and festive', 'leaves open space for a lead melody on top'],
  chord: ['final chord', 'one big sustained final chord on the key chord, played once by everyone and held, ringing out slowly into silence', 'no new phrase, no melody, no drum beat after the chord'],
});
const HATID_KIND_NEGATIVE = {
  solos: ['loud drums', 'full band', 'crash cymbals'],
  quiet: ['drums', 'drum kit', 'percussion', 'kick drum', 'snare drum', 'cymbals', 'hi-hats', 'timpani', 'hand drums', 'loud', 'full band', 'march beat'],
  chord: ['new phrase', 'melody', 'drum beat', 'drum fill', 'second chord', 'fade into a new section', 'repeating groove'],
};
const HATID_NEGATIVE = [
  ...NEGATIVE, 'sad', 'dark', 'scary', 'minor key', 'lullaby', 'electronic', 'synthesizer', 'EDM', 'dubstep', 'disco', 'funk',
  'four-on-the-floor kick', 'slap bass', 'wah guitar', 'trailer braams', 'sub bass', 'lo-fi', 'thin sound', 'cheap MIDI sound', 'fade in',
];
const HATID_SOUND = 'bright, clear and warm, sounds full on a small tablet speaker: strong midrange, not relying on deep bass';
/** One festival candidate: its band, feel, tempo, key and chords; the form, words and forbidden styles are shared. */
const festival = ({ name, feelIs, style, band, core, bpm, key, chords }) => ({
  name, feelIs, style, bpm, key, keyWords: key, chords, sectionFirst: true,
  out: `qa/remake/hatid/lag/${name}`,
  form: HATID_FORM,
  kinds: HATID_KINDS(band),
  kindNegative: HATID_KIND_NEGATIVE,
  core: [`a wholly new, glad and festive instrumental song for a children's party, the grand finale of a starlit festival of dinosaur friends`, 'in 4/4 time', ...core, HATID_SOUND, 'every section sounds clearly different from the one before'],
  negative: HATID_NEGATIVE,
});
Object.assign(PRESETS, {
  'hatid-a': festival({
    name: 'hatid-a', feelIs: 'Lúðrasveit í þorpi', style: 'a glad village brass band at a summer festival', band: 'the brass band', bpm: 112, key: 'D major',
    chords: { roman: 'I-IV-V-I', names: ['D', 'G', 'A', 'D'], words: 'D, G, A, D', perBar: 1 },
    core: ['a real village brass band playing live outdoors: trumpets, cornets, trombones, a euphonium, an oompah tuba, a bass drum, a snare drum and cymbals', 'warm, cheerful and a little old-fashioned, like a town square on a festival day'],
  }),
  'hatid-b': festival({
    name: 'hatid-b', feelIs: 'Karnivalganga', style: 'a bright carnival march', band: 'the carnival band', bpm: 116, key: 'F major',
    chords: { roman: 'I-vi-IV-V', names: ['F', 'Dm', 'Bb', 'C'], words: 'F, D minor, B flat, C', perBar: 1 },
    core: ['a bright carnival march played by a live marching band: piccolo, clarinets, trumpets, trombones, a sousaphone, glockenspiel, snare drums, a bass drum, cymbals and a tambourine', 'colourful, proud and bouncing, like a parade with flags and confetti'],
  }),
  'hatid-c': festival({
    name: 'hatid-c', feelIs: 'Þjóðdans með trommum', style: 'a lively folk dance with hand drums', band: 'the folk band', bpm: 120, key: 'G major',
    chords: { roman: 'I-IV-I-V', names: ['G', 'C', 'G', 'D'], words: 'G, C, G, D', perBar: 1 },
    core: ['a lively acoustic folk dance band playing live: fiddles, an accordion, a strummed acoustic guitar, an upright bass, hand drums, frame drums, a tambourine and hand claps', 'earthy, warm and whirling, like a village dancing in a circle around a bonfire'],
  }),
  'hatid-d': festival({
    name: 'hatid-d', feelIs: 'Leikfangaskrúðganga', style: 'a cheerful toy-orchestra parade', band: 'the toy orchestra', bpm: 118, key: 'C major',
    chords: { roman: 'I-IV-ii-V', names: ['C', 'F', 'Dm', 'G'], words: 'C, F, D minor, G', perBar: 1 },
    core: ['a cheerful toy-orchestra parade played by a real small orchestra: pizzicato and bowed strings, flutes, clarinets, a bassoon, a muted trumpet, a celesta, a toy piano, a marching snare drum, a bass drum and woodblocks', 'playful, sparkling and sweet, like toys marching out of a toy box at night'],
  }),
});

// The owner heard hatid-a … hatid-d and wanted none of them (2026-11-24): "prófum hvað elven labs kemur með ef þú lýsir senu og
// biður um 2 lög". So two more candidates from one description of the scene and of the party's course, and nothing else: no
// tempo, no key, no band, no bars. The model's own plan comes back with each song and says where its sections are.
// Then (the same day, on hearing hatid-e and hatid-f): "bætum við að fyrirmynd af lagi er "life in a northern town" ekki söngur en
// má vera bakraddir eins og í lagi". So hatid-g and hatid-h add what that song sounds like, in words (its band, its drums, its
// chanted chorus of many voices), never its name, its tune or its words: a new song with that air. `backingVocals` asks without
// force_instrumental, since that would take the chanting voices too; the description says no lead singer and no words.
const HATID_MODEL = 'The model for the sound is a mid-1980s British dream-pop folk anthem: warm, nostalgic and uplifting at an easy, swaying mid tempo, with strummed acoustic guitars, a plaintive oboe or cor anglais carrying the tune, soft strings and keyboards, deep booming drums with big tom and timpani hits, and above all a great chanted chorus of many voices singing wordless syllables together (like "hey-oh, ma-ma-ma, hey-ah"), earthy and joyful like a whole village singing. The friends chant like that in the first dance and most of all in the last chorus. There is no lead singer and there are no words or lyrics anywhere in the song: the only voices are these wordless group backing chants.';
const sceneText = ({ backingVocals = false } = {}) => (backingVocals
  ? [HATID_SCENE_PARTS[0], HATID_SCENE_PARTS[1].replace('about four minutes long, instrumental.', 'about four minutes long, with no lead singer and no words.'), HATID_MODEL, HATID_SCENE_PARTS[2]]
  : HATID_SCENE_PARTS).join('\n\n');
const HATID_SCENE_PARTS = [
  'Music for the grand finale of a children\'s adventure game: the Star Festival. It is night on a mountain top. A six-year-old boy and his dinosaur friends (a small green one, a long-necked giant, a flying one, a swimming one, a crested one who plays a horn, and a huge but kind tyrannosaur) have just lit six stars in the sky, and now they throw the biggest party the forest has ever seen. There is a little stage with coloured lights, fireflies for lamps, a moon wearing a party hat, and everyone dances.',
  'The song is the whole party, about four minutes long, instrumental. It begins with one horn alone, calling a simple rising tune into the night. Then the friends join in one at a time and the music grows step by step. Then everyone dances the first dance together, on a simple, strong beat that a small child can stomp and clap to. In the middle each friend gets a short solo turn while the band plays lightly. Then a hush: the drums stop, and for a moment everyone looks up at the stars in quiet wonder. Then the last chorus, the biggest and most joyful part of all, with everybody playing together, and the song ends on one big, held final chord that rings out.',
  'Glad, warm, festive and a little magical: music a six-year-old wants to dance to and hum afterwards, with one clear, catchy melody that keeps coming back. One steady tempo from start to finish, in a major key. Played by real instruments, bright and full on a small tablet speaker. Not disco and not funk.',
];
const scene = (name, { backingVocals = false } = {}) => ({
  name, feelIs: backingVocals ? 'Senulýsing með fyrirmynd og bakröddum' : 'Úr senulýsingu', style: 'whatever the model makes of the scene',
  prompt: sceneText({ backingVocals }), lengthMs: 240000, backingVocals, out: `qa/remake/hatid/lag/${name}`,
});
Object.assign(PRESETS, {
  'hatid-e': scene('hatid-e'), 'hatid-f': scene('hatid-f'),
  'hatid-g': scene('hatid-g', { backingVocals: true }), 'hatid-h': scene('hatid-h', { backingVocals: true }),
  leynileid: {
    name: 'Leynileiðin', feelIs: 'Frá stjörnunum að skógarstígnum heima hjá Agli.',
    lengthMs: 66000, out: 'remake/tools/formali/lag',
    prompt: [
      'Original instrumental score for a cinematic animated Icelandic storybook adventure. A very small boy is about to meet a very large friend. Warm intimate live chamber orchestra, spacious mix with room for a storyteller, delicate and full of joy. C major with a glimmer of Lydian, lilting 6/8.',
      '0-15 seconds: a pair of clear rising celesta notes, then soaring strings and a flowing harp as we fly from the stars down through clouds over an island.',
      '15-30: a playful little theme in felt piano, pizzicato cello and soft clarinet, like skipping in puddles near home.',
      '30-37: hush to a whisper, high string harmonics and space as the boy hears a sound from the woods.',
      '37-56: solo wooden flute answers the opening two notes, a gathering pulse of plucked strings, violins flower into the theme with warm French horn as a hidden sunlit forest opens.',
      '56-66: a tender resolved C major cadence, final two notes on celesta, long natural decay to silence. No singing, voices, drum kit, trailer impacts or sound effects.',
    ].join(' '),
  },
});

/** A preset as it is for a version: version 2 and later may override fields (a `revisions` map: core, extra, revision = what was changed). */
/** A preset by name (or a preset itself) as it is for a version. */
const baseOf = preset => (typeof preset === 'string' ? PRESETS[preset] : preset);
export const presetOf = (preset, version = 1) => ({ ...baseOf(preset), ...(baseOf(preset).revisions?.[version] ?? {}) });

/** The song's id (the file is el-<id>.mp3): the preset's name, and "-N" for a later version. */
export const trackId = (preset, version = 1) => (version > 1 ? `${preset}-${version}` : preset);

const barMs = bpm => (4 * 60000) / bpm;

/**
 * The sections of a preset with their times. A chunk's length is the difference of two rounded times, so the rounding never adds up:
 * every boundary is within half a millisecond of its bar.
 */
export function sectionsOf(preset) {
  const p = baseOf(preset);
  if (p.prompt) return []; // the model chooses them: sectionsHeard() reads its plan from the answer
  let bar = 0;
  return (p.form ?? STRUCTURE).map(([name, kind, bars, styles = []]) => {
    const startBar = bar;
    bar += bars;
    const startMs = Math.round(startBar * barMs(p.bpm)), endMs = Math.round(bar * barMs(p.bpm));
    return { name, kind, startBar, bars, styles, startSec: startMs / 1000, seconds: (endMs - startMs) / 1000, durationMs: endMs - startMs };
  });
}

/** The composition plan (music_v2_5: chunks): one chunk a section, no lyric lines. */
export function planOf(preset, version = 1) {
  const p = presetOf(preset, version);
  const kinds = { ...KINDS, ...(p.kinds ?? {}) };
  const chunks = sectionsOf(preset).map(section => {
    const chords = section.kind === 'bridge' ? p.bridgeChords ?? p.chords : p.chords;
    const grid = [
      `${p.bpm} BPM`, `steady tempo, never speeds up or slows down`, `in ${p.keyWords}`,
      `simple chord progression ${chords.roman} in ${p.keyWords}: ${chords.words}, one chord per bar, repeating`,
    ];
    const whole = [...p.core, ...(p.extra ?? []), 'instrumental backing track', 'no vocals'];
    const own = [...kinds[section.kind], ...section.styles];
    return {
      text: `[${section.name}]`,
      duration_ms: section.durationMs,
      // sectionFirst: the section's own words before the whole song's, so the model does not play every section the same way
      positive_styles: p.sectionFirst ? [...grid, ...own, ...whole] : [...grid, ...whole, ...own],
      // kindNegative: styles one kind of section may not have (a middle section with no drums)
      negative_styles: [...(p.negative ?? NEGATIVE), ...(p.kindNegative?.[section.kind] ?? [])],
    };
  });
  return { chunks };
}

/** What a preset asks the API for: its composition plan, or (a `prompt` preset) its description, a length and no singing. */
export function requestOf(preset, version = 1, seed) {
  const p = presetOf(preset, version);
  if (!p.prompt) return { composition_plan: planOf(preset, version), model_id: MODEL, ...(seed === undefined ? {} : { seed }) };
  if (seed !== undefined) throw new Error('A seed cannot go with a prompt (the API refuses it): leave --seed out.');
  return { prompt: p.prompt, music_length_ms: p.lengthMs, force_instrumental: !p.backingVocals, model_id: MODEL };
}

/** The sections of the plan the model made from a prompt (music_v2_5: chunks), with their times; one whole-song section when it sent none. */
export function sectionsHeard(plan, lengthSeconds) {
  const parts = (plan?.chunks ?? plan?.sections ?? []).filter(part => Number.isFinite(part.duration_ms));
  if (!parts.length) return [{ name: 'Whole song', kind: 'heard', startBar: null, bars: null, startSec: 0, seconds: lengthSeconds }];
  let ms = 0;
  return parts.map((part, i) => {
    const startMs = ms;
    ms += part.duration_ms;
    const name = String(part.section_name ?? part.text ?? '').split('\n')[0].replace(/^\[|\]$/g, '').trim() || `Part ${i + 1}`;
    return { name, kind: 'heard', startBar: null, bars: null, startSec: startMs / 1000, seconds: part.duration_ms / 1000 };
  });
}

// ---------------------------------------------------------------------------------------------
// ElevenLabs

/** Hides the key wherever a server or the network might have repeated it. */
const hide = (text, key) => String(text).replaceAll(key, '[redacted]');

function keyOf(env = process.env) {
  const key = env.ELEVENLABS_API_KEY?.trim();
  if (!key) throw new Error('Set ELEVENLABS_API_KEY in the local environment. No request was made.');
  return key;
}

/** One request; the key travels in a header only and no message of an error carries it. */
async function ask(key, url, init) {
  let response;
  try {
    response = await fetch(url, { ...init, headers: { 'xi-api-key': key, ...init.headers }, signal: AbortSignal.timeout(TIMEOUT) });
  } catch (error) {
    throw new Error(`ElevenLabs could not be reached: ${hide(error.message, key)}`);
  }
  if (!response.ok) throw new Error(`ElevenLabs ${response.status}: ${hide(await response.text(), key).slice(0, 2000)}`);
  return response;
}

/** What the account has: the tier and the credits used and allowed (the music costs credits). */
async function credits(key) {
  const r = await (await ask(key, `${API}/user/subscription`, { method: 'GET', headers: {} })).json();
  return { tier: r.tier, used: r.character_count, limit: r.character_limit, resetsAtUnix: r.next_character_count_reset_unix };
}

/** The parts of a multipart/mixed body: [{ headers: {lowercase name: value}, body: Buffer }]. */
export function multipartParts(body, contentType) {
  const boundary = /boundary="?([^";]+)"?/i.exec(contentType)?.[1];
  if (!boundary) throw new Error('The answer has no multipart boundary.');
  const delimiter = Buffer.from(`--${boundary}`);
  const parts = [];
  let at = body.indexOf(delimiter);
  while (at >= 0) {
    const from = at + delimiter.length;
    if (body.subarray(from, from + 2).toString() === '--') break; // the closing delimiter
    const next = body.indexOf(delimiter, from);
    if (next < 0) break;
    let part = body.subarray(from, next);
    if (part.subarray(0, 2).toString() === '\r\n') part = part.subarray(2);
    else if (part[0] === 10) part = part.subarray(1);
    if (part.subarray(part.length - 2).toString() === '\r\n') part = part.subarray(0, part.length - 2);
    else if (part[part.length - 1] === 10) part = part.subarray(0, part.length - 1);
    const split = part.indexOf('\r\n\r\n') >= 0 ? part.indexOf('\r\n\r\n') : part.indexOf('\n\n');
    const gap = part.indexOf('\r\n\r\n') >= 0 ? 4 : 2;
    const headers = {};
    for (const line of part.subarray(0, split).toString('utf8').split(/\r?\n/)) {
      const colon = line.indexOf(':');
      if (colon > 0) headers[line.slice(0, colon).trim().toLowerCase()] = line.slice(colon + 1).trim();
    }
    parts.push({ headers, body: part.subarray(split + gap) });
    at = next;
  }
  return parts;
}

/** The headers of an answer worth keeping (the song's id among them). */
const keptHeaders = (headers, key) => Object.fromEntries([...headers].filter(([name]) => !/^(set-cookie|authorization|xi-api-key)$/i.test(name)).map(([name, value]) => [name, hide(value, key)]));

// ---------------------------------------------------------------------------------------------
// Files

const run = (command, args, options = {}) => execFileSync(command, args, { maxBuffer: 1 << 28, ...options });
const probe = file => JSON.parse(run('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file]).toString());
const fileOf = (id, ext) => path.join(ROOT, FOLDER, `el-${id}.${ext}`);
/** A track's files: its mp3 and json, and where a stem of it goes. */
export function filesOf(preset, version = 1) {
  const p = baseOf(preset);
  const id = trackId(preset, version);
  if (!p.folder && !p.out) return { mp3: fileOf(id, 'mp3'), json: fileOf(id, 'json'), stem: name => fileOf(`${id}-${name}`, 'mp3') };
  const dir = p.out ? path.join(ROOT, p.out) : path.join(ROOT, FOLDER, p.folder);
  const tail = version > 1 ? `-${version}` : '';
  return { mp3: path.join(dir, `song${tail}.mp3`), json: path.join(dir, `song${tail}.json`), stem: name => path.join(dir, `${name}${tail}.mp3`) };
}
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const writeJson = (file, data) => fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);

/** Composes one track: the mp3 and its json. */
async function compose({ preset, version, seed, cache, force }) {
  const id = trackId(preset, version);
  const { mp3, json, stem: stemFile } = filesOf(preset, version);
  if (fs.existsSync(mp3) && !force) throw new Error(`${path.relative(ROOT, mp3)} exists: --force makes it again (that costs credits).`);
  const key = keyOf();
  const p = presetOf(preset, version);
  const body = requestOf(preset, version, seed);
  const plan = body.composition_plan;
  const before = await credits(key);
  if (plan) console.log(`asking for ${id}: ${p.name}, ${p.bpm} bpm, ${p.key}, ${plan.chunks.length} sections, ${(plan.chunks.reduce((s, c) => s + c.duration_ms, 0) / 1000).toFixed(1)} s (credits used ${before.used} of ${before.limit})`);
  else console.log(`asking for ${id}: ${p.name}, from a description of ${p.prompt.length} characters, ${p.lengthMs / 1000} s, ${p.backingVocals ? 'wordless backing voices allowed' : 'instrumental'} (credits used ${before.used} of ${before.limit})`);
  const started = Date.now();
  const response = await ask(key, `${API}/music/detailed?output_format=${OUTPUT_FORMAT}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const contentType = response.headers.get('content-type') ?? '';
  const raw = Buffer.from(await response.arrayBuffer());
  const seconds = Math.round((Date.now() - started) / 1000);
  fs.mkdirSync(cache, { recursive: true });
  fs.writeFileSync(path.join(cache, `${id}.raw`), raw); // before anything is read from it: the credits are spent
  fs.writeFileSync(path.join(cache, `${id}.raw.content-type`), contentType);
  const headers = keptHeaders(response.headers, key);
  console.log(`answer in ${seconds} s: ${contentType.split(';')[0]}, ${raw.length} bytes`);

  let audio, details = null;
  if (/^multipart\//i.test(contentType)) {
    const parts = multipartParts(raw, contentType);
    for (const part of parts) {
      const type = part.headers['content-type'] ?? '';
      if (/^audio\//i.test(type) || /^application\/octet-stream/i.test(type)) audio = part.body;
      else if (/json/i.test(type)) details = JSON.parse(part.body.toString('utf8'));
    }
    console.log(`  ${parts.length} parts: ${parts.map(part => part.headers['content-type'] ?? '?').join(', ')}`);
  } else if (/^audio\//i.test(contentType)) audio = raw;
  else throw new Error(`Unexpected answer (${contentType}); the raw bytes are in ${path.join(cache, `${id}.raw`)}`);
  if (!audio || audio.length < 10000) throw new Error(`No audio in the answer; the raw bytes are in ${path.join(cache, `${id}.raw`)}`);

  fs.mkdirSync(path.dirname(mp3), { recursive: true });
  const received = path.join(cache, `${id}.received.mp3`);
  fs.writeFileSync(received, audio);
  const info = probe(received).streams.find(s => s.codec_type === 'audio');
  const plain = info.codec_name === 'mp3' && Number(info.sample_rate) === 44100 && info.channels === 2 && Math.abs(Number(info.bit_rate) - 128000) < 2000;
  if (plain) fs.copyFileSync(received, mp3);
  else run('ffmpeg', ['-v', 'error', '-y', '-i', received, '-c:a', 'libmp3lame', '-b:a', '128k', '-ar', '44100', '-ac', '2', mp3]);

  const sections = plan ? sectionsOf(preset) : sectionsHeard(details?.composition_plan, Number(probe(mp3).format.duration));
  const song = {
    name: p.name,
    src: path.basename(mp3),
    id,
    style: p.style,
    structure: {
      bars: sections.reduce((s, x) => s + x.bars, 0),
      plannedSeconds: sections.reduce((s, x) => s + x.seconds, 0),
      sections: sections.map(({ name, kind, startBar, bars, startSec, seconds }) => ({ name, kind, startBar, bars, startSec, seconds })),
    },
    requested: plan
      ? { bpm: p.bpm, key: p.key, chords: { ...p.chords }, bridgeChords: { ...p.bridgeChords } }
      : { bpm: null, key: null, prompt: p.prompt, lengthMs: p.lengthMs, note: 'a prompt preset: the model chose the tempo, the key and the sections; "structure" is the plan it sent back' },
    revision: p.revision ?? null,
    request: plan
      ? { endpoint: 'POST /v1/music/detailed', model_id: MODEL, output_format: OUTPUT_FORMAT, ...(seed === undefined ? {} : { seed }), composition_plan: plan }
      : { endpoint: 'POST /v1/music/detailed', output_format: OUTPUT_FORMAT, ...body },
    api: {
      songId: headers['song-id'] ?? null,
      headers,
      answerSeconds: seconds,
      reencoded: !plain,
      received: { codec: info.codec_name, sampleRate: Number(info.sample_rate), channels: info.channels, bitRate: Number(info.bit_rate) },
      credits: { tier: before.tier, usedBefore: before.used, limit: before.limit, note: 'the account counter lags a generation behind: a track cost the credits that the next one saw used beyond this one' },
      composition_plan: details?.composition_plan ?? null,
      song_metadata: details?.song_metadata ?? null,
    },
  };
  writeJson(json, song);
  const out = probe(mp3);
  console.log(`wrote ${path.relative(ROOT, mp3)} (${out.format.duration.slice(0, 6)} s, ${out.format.size} bytes) and ${path.relative(ROOT, json)}`);
  console.log(`  song id ${song.api.songId ?? '(no song-id header)'}; credits used before this ${before.used} of ${before.limit} (the counter lags: see --credits afterwards)`);
}

/** Decodes `file` to mono float samples at `rate`. */
function decode(file, rate) {
  const bytes = run('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '1', '-ar', String(rate), '-'], {});
  return new Float32Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 4));
}

const db = v => (v > 0 ? Math.round(20 * Math.log10(v) * 10) / 10 : -120);

const PITCH_CLASSES = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
/** 'exact' when two key names ("A# major", "Bb major") are the same key, 'relative' when one is the other's relative major/minor, else false. */
export function sameKey(a, b) {
  const [ta, ma] = a.split(' '), [tb, mb] = b.split(' ');
  const pa = PITCH_CLASSES[ta], pb = PITCH_CLASSES[tb];
  if (pa === pb && ma === mb) return 'exact';
  if (ma === 'minor' && mb === 'major' && (pa + 3) % 12 === pb) return 'relative';
  if (ma === 'major' && mb === 'minor' && (pb + 3) % 12 === pa) return 'relative';
  return false;
}

/** Runs theme-tempo on the track and adds to its json what it printed and what the planned sections look like on the grid. */
function measure({ preset, version }) {
  const id = trackId(preset, version);
  const { mp3, json, stem: stemFile } = filesOf(preset, version);
  if (!fs.existsSync(mp3) || !fs.existsSync(json)) throw new Error(`el-${id} has not been made yet.`);
  const before = readJson(json);
  const printed = run(process.execPath, [path.join(ROOT, 'remake/tools/theme-tempo.mjs'), '--file', path.relative(ROOT, mp3).replace(/\\/g, '/'), '--key', '--no-mix'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] }).toString();
  console.log(printed.trimEnd());
  const tempo = readJson(json); // theme-tempo's fields over ours
  const drift = Number(/within ([\d.]+) ms of the grid/.exec(printed)?.[1]);
  const measuredKey = /^\s+key (\S+ \S+) \(r ([\d.]+), then (\S+ \S+) \(?([\d.]+)?/m.exec(printed);
  const agreeing = Number(/(\d+) of 12 stretches agree/.exec(printed)?.[1]);
  const steadier = /sure of the tempo: onsets stack (\d+)x/.exec(printed);
  const warning = /WARNING/.test(printed);

  // where the planned sections sit on the measured beat grid, and how loud each is
  const beat = 60 / tempo.bpm;
  const grid = t => { let d = (t - tempo.beatOffset) % beat; if (d < -beat / 2) d += beat; if (d > beat / 2) d -= beat; return Math.round(d * 1000); };
  const t0 = ((tempo.beatOffset % beat) + beat) % beat, downbeat = t0 <= beat / 2 ? t0 : t0 - beat; // the beat nearest the file's start: bar 1, beat 1 (the plan starts on a bar)
  const rate = 22050, samples = decode(mp3, rate);
  const rms = (a, b) => { let s = 0, n = 0; for (let i = Math.max(0, Math.floor(a * rate)); i < Math.min(samples.length, Math.floor(b * rate)); i++, n++) s += samples[i] * samples[i]; return n ? Math.sqrt(s / n) : 0; };
  let leadIn = 0;
  while (leadIn < samples.length && Math.abs(samples[leadIn]) < 0.003) leadIn++; // about -50 dBFS
  const lengthSec = samples.length / rate;
  const brightness = (a, b) => { let crossings = 0, n = 0; for (let i = Math.max(1, Math.floor(a * rate)); i < Math.min(samples.length, Math.floor(b * rate)); i++, n++) if ((samples[i - 1] < 0) !== (samples[i] < 0)) crossings++; return n ? Math.round(crossings / 2 / (n / rate) / 10) * 10 : 0; };
  const sections = before.structure.sections.map(section => ({
    ...section,
    gridOffsetMs: grid(section.startSec),
    levelDb: db(rms(section.startSec, section.startSec + section.seconds)),
    brightnessHz: brightness(section.startSec, section.startSec + section.seconds),
  }));
  const lastEnd = sections.at(-1).startSec + sections.at(-1).seconds;
  const merged = {
    ...before,
    ...tempo,
    driftMs: drift,
    steady: !warning && drift <= 25,
    measured: {
      bpm: tempo.bpm,
      bpmDifference: typeof before.requested.bpm === 'number' ? Math.round((tempo.bpm - before.requested.bpm) * 1000) / 1000 : null,
      key: measuredKey?.[1] ?? null,
      keyR: measuredKey ? Number(measuredKey[2]) : null,
      keyRunnerUp: measuredKey?.[3] ?? null,
      keyStretchesAgreeing: agreeing,
      keyMatchesRequest: measuredKey && before.requested.key ? sameKey(measuredKey[1], before.requested.key) : null,
      tempoSureness: steadier ? Number(steadier[1]) : null,
      lengthSeconds: Math.round(lengthSec * 1000) / 1000,
      plannedSeconds: before.structure.plannedSeconds,
      lastSectionEndsAtSec: lastEnd,
      leadInSeconds: Math.round((leadIn / rate) * 1000) / 1000,
      beatSeconds: Math.round(beat * 10000) / 10000,
      downbeatSec: Math.round(downbeat * 10000) / 10000,
      note: 'bpm, beatOffset, key (bell notes, Hz) and tuningCents come from tools/theme-tempo.mjs; gridOffsetMs is how far a section\'s planned start is from the nearest measured beat; downbeatSec is the beat nearest the start of the file, where bar 1 begins (a planned section start is a whole number of bars after it); levelDb is the section\'s RMS (dBFS); brightnessHz is its zero-crossing rate / 2, a rough brightness',
    },
    structure: { ...before.structure, sections },
  };
  // keep the field order: name, src first, then the measured tempo fields, then the rest
  const { name, src, id: songId, style, bpm, beatOffset, key, tuningCents, driftMs, steady, ...rest } = merged;
  writeJson(json, { name, src, id: songId, style, bpm, beatOffset, key, tuningCents, driftMs, steady, ...rest });
  console.log(`  ${id}: asked ${before.requested.bpm ? `${before.requested.bpm} bpm / ${before.requested.key}` : 'for no tempo or key'}; heard ${tempo.bpm} bpm / ${merged.measured.key}; drift ${drift} ms (${merged.steady ? 'steady' : 'NOT steady'}); ${lengthSec.toFixed(1)} s, lead-in ${merged.measured.leadInSeconds} s`);
  console.log(`  sections (start, grid offset, level): ${sections.map(s => `${s.name} ${s.startSec}s ${s.gridOffsetMs >= 0 ? '+' : ''}${s.gridOffsetMs}ms ${s.levelDb}dB ${s.brightnessHz}Hz`).join(' | ')}`);
}

/** The files of a zip (stored or deflated): [{ name, data }]. Only the API's own zip goes through this. */
export function unzip(buffer) {
  let end = buffer.length - 22;
  while (end >= 0 && buffer.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error('Not a zip file.');
  const count = buffer.readUInt16LE(end + 10);
  let at = buffer.readUInt32LE(end + 16);
  const files = [];
  for (let i = 0; i < count; i++) {
    if (buffer.readUInt32LE(at) !== 0x02014b50) throw new Error('Broken zip directory.');
    const method = buffer.readUInt16LE(at + 10), size = buffer.readUInt32LE(at + 20);
    const nameLength = buffer.readUInt16LE(at + 28), extraLength = buffer.readUInt16LE(at + 30), commentLength = buffer.readUInt16LE(at + 32);
    const local = buffer.readUInt32LE(at + 42);
    const name = buffer.subarray(at + 46, at + 46 + nameLength).toString('utf8');
    const data = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
    const packed = buffer.subarray(data, data + size);
    if (!name.endsWith('/')) files.push({ name, data: method === 0 ? packed : zlib.inflateRawSync(packed) });
    at += 46 + nameLength + extraLength + commentLength;
  }
  return files;
}

/**
 * Asks the API to split the track into stems: the zip it answers with is kept in the cache (and used again, since the request costs
 * credits) and each stem in it becomes el-<id>-<stem>.mp3.
 */
async function stems({ preset, version, cache, force }) {
  const id = trackId(preset, version);
  const { mp3, json, stem: stemFile } = filesOf(preset, version);
  if (!fs.existsSync(mp3)) throw new Error(`${path.relative(ROOT, mp3)} has not been made yet.`);
  const zip = path.join(cache, `${id}-stems.zip`);
  fs.mkdirSync(cache, { recursive: true });
  if (!fs.existsSync(zip) || force) {
    const key = keyOf();
    const form = new FormData();
    form.append('file', new Blob([fs.readFileSync(mp3)], { type: 'audio/mpeg' }), path.basename(mp3));
    console.log(`asking for the stems of ${id} ...`);
    const response = await ask(key, `${API}/music/stem-separation?output_format=${OUTPUT_FORMAT}`, { method: 'POST', headers: {}, body: form });
    const bytes = Buffer.from(await response.arrayBuffer());
    fs.writeFileSync(zip, bytes); // before anything is read from it: the credits are spent
    console.log(`answer: ${response.headers.get('content-type')}, ${bytes.length} bytes`);
  }
  const dir = path.join(cache, `${id}-stems`);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const made = [];
  for (const { name, data } of unzip(fs.readFileSync(zip))) {
    const file = path.join(dir, path.basename(name));
    fs.writeFileSync(file, data);
    const stem = path.parse(name).name.toLowerCase().replace(/^el-[a-z0-9-]*?-?(?=[a-z]+$)/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'stem';
    const target = stemFile(stem);
    run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-c:a', 'libmp3lame', '-b:a', '128k', '-ar', '44100', '-ac', '2', target]);
    made.push({ stem, from: path.basename(name), src: path.basename(target), bytes: fs.statSync(target).size });
    console.log(`wrote ${path.relative(ROOT, target)} (from ${path.basename(name)})`);
  }
  if (fs.existsSync(json)) writeJson(json, { ...readJson(json), stems: { files: made } });
}

/**
 * A check for vocals without listening: the track goes to ElevenLabs speech-to-text (scribe_v2), and the words it finds are written
 * to the json as vocalCheck. Music with no singing should come back with no words (only audio events such as "(music)"); a few
 * words from a drum loop or a synth are a hallucination, a line of text in time with the track is a voice.
 */
async function vocals({ preset, version }) {
  const id = trackId(preset, version);
  const { mp3, json, stem: stemFile } = filesOf(preset, version);
  if (!fs.existsSync(mp3)) throw new Error(`el-${id}.mp3 has not been made yet.`);
  const key = keyOf();
  const form = new FormData();
  form.append('model_id', 'scribe_v2');
  form.append('tag_audio_events', 'true');
  form.append('timestamps_granularity', 'word');
  form.append('file', new Blob([fs.readFileSync(mp3)], { type: 'audio/mpeg' }), path.basename(mp3));
  const answer = await (await ask(key, `${API}/speech-to-text`, { method: 'POST', headers: {}, body: form })).json();
  const words = (answer.words ?? []).filter(w => w.type === 'word');
  const events = (answer.words ?? []).filter(w => w.type === 'audio_event');
  const check = {
    model: 'scribe_v2',
    words: words.length,
    text: hide(answer.text ?? '', key).slice(0, 500),
    audioEvents: events.map(e => `${e.text} ${Math.round(e.start)}-${Math.round(e.end)} s`).slice(0, 40),
    languageGuess: answer.language_code ?? null,
  };
  console.log(`${id}: ${check.words} words found; events ${check.audioEvents.length}; text ${JSON.stringify(check.text.slice(0, 200))}`);
  if (fs.existsSync(json)) writeJson(json, { ...readJson(json), vocalCheck: check });
}

// ---------------------------------------------------------------------------------------------

function argsOf(argv) {
  const value = name => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
  const preset = argv.find(a => !a.startsWith('--') && Object.hasOwn(PRESETS, a));
  const unknown = argv.find((a, i) => !a.startsWith('--') && !Object.hasOwn(PRESETS, a) && !['--version', '--seed', '--cache'].includes(argv[i - 1]));
  if (unknown) throw new Error(`Not a preset: ${unknown}. The presets: ${Object.keys(PRESETS).join(', ')}`);
  const version = value('--version') === undefined ? 1 : Number(value('--version'));
  const seed = value('--seed') === undefined ? undefined : Number(value('--seed'));
  if (!Number.isInteger(version) || version < 1) throw new Error('--version takes a whole number from 1');
  if (seed !== undefined && !Number.isInteger(seed)) throw new Error('--seed takes a whole number');
  return { preset, version, seed, cache: path.resolve(value('--cache') ?? path.join(os.tmpdir(), 'sloedla-music')), force: argv.includes('--force'), flags: argv.filter(a => a.startsWith('--')) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = argsOf(process.argv.slice(2));
  const has = flag => args.flags.includes(flag);
  if (has('--list')) {
    for (const [name, p] of Object.entries(PRESETS)) {
      if (p.prompt) { console.log(`${name}: ${p.name}, from a description of ${p.prompt.length} characters, ${p.lengthMs / 1000} s, files in ${p.out}/`); continue; }
      console.log(`${name}: ${p.name}, ${p.bpm} bpm, ${p.key}, ${p.chords.roman} (${p.chords.names.join(' ')})${p.bridgeChords ? `, bridge ${p.bridgeChords.roman} (${p.bridgeChords.names.join(' ')})` : ''}${p.folder ? `, files in ${p.folder}/` : ''}${p.out ? `, files in ${p.out}/` : ''}`);
      console.log(`  ${sectionsOf(name).map(s => `${s.name} ${s.bars} bars from ${s.startSec} s (${s.seconds} s)`).join('; ')}`);
    }
  } else if (has('--credits')) {
    console.log(await credits(keyOf()));
  } else if (!args.preset) {
    throw new Error(`Name a preset: ${Object.keys(PRESETS).join(', ')} (or --list, --credits)`);
  } else if (has('--plan')) {
    console.log(JSON.stringify(requestOf(args.preset, args.version), null, 2));
  } else if (has('--measure')) {
    measure(args);
  } else if (has('--stems')) {
    await stems(args);
  } else if (has('--vocals')) {
    await vocals(args);
  } else {
    await compose(args);
  }
}

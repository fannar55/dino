# The sounds in Stjörnuhátíðin's song

`hatid.mp3` (`node remake/tools/hatid-lag/render.mjs`, then `node remake/tools/hatid-song.mjs`).

## The song

Composed for this game by ElevenLabs Music (`tools/sloedla-music.mjs`, preset `hatid-h`, from a description of the scene; the
owner's pick of 2026-11-24), and split into its six stems by ElevenLabs' stem separator. The game plays it as composed, bar for
bar, but for its solo passage (bars 34-42), played twice on the owner's word, as its bars 34-39, 36-41, 37-42,
so each friend's solo is three bars long. Besides that only its stems' levels change over time (the lighter
solos, the quiet part without drums, the last chorus lifted), and the friends' sounds below are laid on top, then polished
by `tools/hatid-lag/lib/mix-polish.mjs` (`render.mjs --polish`). Its voices are the song's own wordless chant (unbroken through Flugeðla's calls).

## The friends' sounds

The game's own recordings, cut and levelled where they were first used; here moved onto the beat, levelled again, and (the deep
tone) moved in pitch onto the bass note under it. Flugeðla's scratches are no recording: they are the song's own chant pushed
back and forth like a record.

| Sound | File | Source | Licence |
|---|---|---|---|
| Grameðla's stomp | `remake/assets/audio/gramedla3d/hljod/thump.mp3` | "giant footsteps.mp3" by Beefmaster69, https://freesound.org/s/531725/ | CC0 1.0 |
| Kambeðla's plates | `remake/assets/audio/kafli6/hljod/hoofStone-1.mp3` | "Footsteps_Mountain_Boots_Rock_Jump_Sequence_Mono.wav" by Nox_Sound, https://freesound.org/people/Nox_Sound/sounds/558477/ (a stone struck) | CC0 1.0 |
| Uggeðla's tail | `remake/assets/audio/tjorn3d/hljod/fish.mp3` | "Fish Jumping Splash 2.wav" by paulprit, https://freesound.org/people/paulprit/sounds/507091/ | CC0 1.0 |
| Þórseðla's deep tone | `remake/assets/audio/kafli5/hljod/grazers-3.mp3` | "z-moo01.wav" by Zozzy, https://freesound.org/people/Zozzy/sounds/59245/ | CC0 1.0 |
| Slóeðla's horn | `remake/assets/audio/kafli5/hljod/horn-1.mp3` | "Alpenhorn.aiff" by Danjocross, https://freesound.org/people/Danjocross/sounds/507468/ | CC0 1.0 |
| Grameðla's roar | `remake/assets/audio/kafli2/gramedla-roar.mp3` | Sound Effect: Dinosaur creature moan. Download from https://tunetank.com | free for non-commercial use with credit |

CC0 asks for no credit; it is given all the same.

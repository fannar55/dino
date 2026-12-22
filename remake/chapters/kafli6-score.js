// The same little descending third travels from the reeds to the mountain.
import { GROUPS, MELODY, toneHz } from './kafli5-song.js';

export const COLOURS = [
  [1, 0.51, 0.86],
  [0.28, 0.94, 1],
  [0.63, 1, 0.41],
  [1, 0.65, 0.25],
  [0.76, 0.63, 1],
];
export const tuneFor = (notes) => {
  const keys = notes
    ?.slice(0, 6)
    .map((i) => GROUPS[i])
    .filter(Boolean);
  return keys?.length ? keys : MELODY[3];
};

// The same low voice and bell answer the player on the mountain and in the book.
export function mountainReply(sound, group, pan = 0) {
  const frequency = toneHz(group);
  sound.sfx('mountainVoice', { frequency: frequency * 0.5, duration: 0.73, level: 1.13, pan });
  sound.sfx('starBell', { frequency, level: 0.34, pan: -pan });
}

export function mountainScore(c) {
  const { s } = c;
  const note = (n, voice = 'mountainStrings', level = 1, duration = 2.4, pan = 0, choir = false) =>
    s.sfx(voice, { frequency: 233.635 * 2 ** (n / 12), level, duration, pan, choir });
  const chord = (chord, duration, level = 1, choir = false) => {
    chord.forEach((n, i) => note(n, 'mountainStrings', level * (i ? 0.68 : 1), duration, (i - 1) * 0.23, choir));
  };
  // Scheduled from scene time so opening the book freezes the next note.
  const phrase = (part, seconds, fn) => {
    const scene = c.scene;
    s.after(0, function* play() {
      for (let i = 0; i < part.length && !c.ended && c.scene === scene; i++) {
        fn(part[i], i);
        yield s.wait(seconds);
      }
    });
  };
  return {
    horn() {
      // Answer the ending of the child's full bar. Grameðla recognises
      // its opening separately when she meets Egill further up the path.
      const ending = tuneFor(s.journal.tune?.slice(-5));
      const farewell = [...MELODY[3].slice(0, 5 - ending.length), ...ending];
      phrase(farewell, .43, (group,i) => {
        c.sloedlaLife.blow({ seconds: 0.4 });
        c.fx.cotton.note(i);
        s.sfx('mountainVoice', { frequency: toneHz(group), level: .73-i*.083, duration:.73+i*.095, pan:.36-i*.1 });
      });
    },
    footprint(k) {
      // Only a resonance on the first five prints. Leave the sixth to the wind.
      if (k < 5) note([-12, -5, -9, -10, -12][k], 'mountainVoice', 0.49, 1.33);
    },
    distant() {
      chord([-24, -17, -10], 4.7, 0.76);
      phrase([-5, -8, -10], 1, (n) => note(n, 'mountainVoice', 0.44, 1.66));
    },
    respond(group, pan = 0) {
      mountainReply(s, group, pan);
    },
    star() {
      phrase([0, 2, 4, 7, 9, 12], 0.185, (n, i) => note(n + 12, 'starBell', 0.74, 1, (i - 2.5) * 0.16));
      chord([-12, -5, 4], 3.2, 1.1, true);
    },
    climb() {
      // A low call, repeated higher in the strings at the cloud line.
      phrase(
        [
          [-12, -5, 4],
          [-15, -8, 0],
          [-17, -10, 2],
          [-12, -5, 4],
        ],
        2.4,
        (chordNotes) => chord(chordNotes, 3, 0.94)
      );
      phrase([7, 4, 2, 0, -3, 2, 4, 7], 1.2, (n) => note(n, 'mountainVoice', 0.48, 1.56));
    },
    promise() {
      // The first three pitches of the refrain of Ég bíð eftir þér, 84 bpm.
      phrase([246.94, 293.66, 329.63], 60 / 84, (frequency, i) => {
        s.sfx('mountainVoice', { frequency, level: .39, duration: i === 2 ? 1.72 : .85, pan: -.1 + i * .1 });
      });
    },
    friends() {
      phrase([0, 2, 4, 7, 9, 12], 0.62, (n, i) => {
        note(n, 'mountainVoice', 0.62, 1.65, (i - 2.5) * 0.24);
        note(n + 12, 'starBell', 0.5);
      });
      chord([-12, -5, 4], 5.2, 0.82, true);
    },
    summit() {
      phrase(
        [
          [-12, 0, 7],
          [-8, -5, 4],
          [-17, -10, 2],
          [-12, -5, 4],
          [-12, -5, 0],
        ],
        3.2,
        (part) => chord(part, 4.2, 1.16, true)
      );
      phrase([7, 4, 7, 9, 12, 16, 14, 12, 9, 7, 4, 2, 0], 1.05, (n, i) => {
        note(n, 'mountainStrings', 1, 2.4, 0.15, true);
        if (i % 2 === 0) note(n + 12, 'starBell', 0.41);
      });
    },
  };
}

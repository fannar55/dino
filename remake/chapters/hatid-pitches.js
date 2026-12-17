// The same star sounds at the same pitch when Egill remembers the child's drawing.
export const pitches = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.26, 739.99];
export const pitchOf = ([, y]) => pitches[Math.round((1 - y) * (pitches.length - 1))];

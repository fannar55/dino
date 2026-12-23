// The spoken words in telja-1.mp3, cut on the silences before “koma svo!”.
// The fastest songs count in half-time so the words fit without changing the DJ's pitch.
export function countIn(bpm) {
  const beat = 60 / bpm;
  const interval = beat < .63 ? beat * 2 : beat;
  return { interval, words: [[0, .32], [.63, .62], [1.35, .63]] };
}

// Hand-charted phrases in beats from the first downbeat. The slower game leaves
// the second "kvakk" for the frogs. In the faster game we play both calls.
function phrase(start, voice, bass, drums) {
  const notes = (beats, owner, layer) => beats.map(b => ({ beat: start + b, owner, layer, dur: 1 }));
  return [...notes(voice, 'a', 'songur'), ...notes(bass, 'b', 'bassi'), ...notes(drums, 'c', 'trommur')];
}
const verse = start => phrase(start, [0.5, 4, 8.5, 16.5, 20, 25, 28], [6, 13.5, 22.5], [11, 30]);
const refrain = start => phrase(start, [0.5, 4, 8, 12, 16.5, 20, 24, 28], [6, 14, 22], [10, 26, 30]);
const barn = [
  ...phrase(0, [5, 12], [], [9, 14]),
  ...verse(16),
  ...refrain(48),
  ...phrase(80, [4, 6, 8, 11], [1, 13.5], []),
  ...verse(96),
  ...phrase(128, [0.5, 5, 8.5], [3, 11], [14]),
  ...phrase(144, [0.5, 4, 6, 9], [11.5, 13.5], []),
  ...refrain(160),
  ...phrase(192, [0.5, 4, 8, 12], [14], [6, 10]),
  ...phrase(208, [0.5, 4, 6, 8, 11], [], [14]),
  // The final chord is playable. Leave the last comic croak all to the frog.
  ...phrase(224, [0], [], []),
].sort((a, b) => a.beat - b.beat);

const verseFill = start => phrase(start,
  [2, 7, 10, 12, 18, 20.75, 21.5, 23.5, 26, 29.5],
  [1.5, 4.5, 9.5, 15.5, 19.5, 24.5, 27.5],
  [3, 8, 14, 17, 24, 27, 31]);
const refrainFill = start => phrase(start,
  [2, 5.5, 7.5, 9, 11.5, 18, 19.5, 21.5, 23.5, 25, 27],
  [3.5, 8.5, 13.5, 19, 29],
  [0, 3, 7, 11, 15, 16, 23, 31]);
const fullordinn = [
  ...barn,
  ...phrase(0, [6, 12.5, 13, 14.5], [], [7, 10, 11, 15]),
  ...verseFill(16),
  ...refrainFill(48),
  ...phrase(80, [4.5, 5, 6.5, 7, 8.5, 9, 10, 10.5], [1.5, 3.5, 9.5, 15.5], [0, 3, 12, 14]),
  ...verseFill(96),
  ...phrase(128, [2, 5.5, 6, 7, 9, 9.5, 10], [1.5, 3.5, 7.5, 13.5], [0, 4, 12, 15]),
  ...phrase(144, [2, 3, 4.5, 5, 7, 8.5, 9.5, 10, 11], [3.5], [0, 1, 8, 12, 14]),
  ...refrainFill(160),
  ...phrase(192, [2, 5.5, 7, 9, 11.5], [1.5, 3.5, 7.5, 13.5, 15.5], [0, 3, 5, 11, 15]),
  ...phrase(208, [2, 4.5, 5, 6.5, 7, 8.5, 9, 10, 10.5], [1.5, 3.5, 7.5, 11.5], [0, 3, 12, 13, 15, 15.5]),
].sort((a, b) => a.beat - b.beat);

export default { barn, fullordinn };

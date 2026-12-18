// Beats from the master. Keep the two footfalls a beat apart on the fast
// chart. The child's turn is the downbeat and the answering clap, two beats apart.
const layers = { a: 'songur', b: 'bassi', c: 'trommur' };
const barn = [], extra = [];
function phrase(start, chart, notes) {
  for (const [owner, beats] of Object.entries(notes)) {
    for (const beat of beats) chart.push({ beat: start + beat, owner, layer: layers[owner], dur: 1 });
  }
}
function stomp(start, bassFirst = false) {
  phrase(start, barn, { [bassFirst ? 'b' : 'c']: [0], a: [2] });
  phrase(start, extra, { [bassFirst ? 'c' : 'b']: [1] });
}

// Uss! The first step follows the whispered line.
phrase(0, barn, { c: [5.25, 8], a: [10, 14], b: [12] });
phrase(0, extra, { c: [6, 15, 15.5], a: [7, 7.5, 11, 11.5], b: [9, 13] });

for (const start of [16, 96]) {
  phrase(start, barn, {
    a: [0.5, 4, 9, 12, start === 96 ? 17 : 16.5, 20, 24.5, 28],
    b: [6, 14, 22.5], c: [30],
  });
  phrase(start, extra, {
    a: [1.5, 3, 5, 10, 11, 13, 17.5, 19, 21, 25.5, 26.5, 27.5],
    b: [0, 2.5, 3.5, 8, 11.5, 16, 18.5, 21.5, 24, 29.5],
    c: [2, 7, 15, 18, 23, 26, 29, 31],
  });
}

for (const start of [48, 160]) {
  // Three rounds of "Stapp, stapp, klapp!", each followed by a sung reply.
  for (const offset of [4, 12, 20]) stomp(start + offset);
  phrase(start, barn, {
    a: [8, 16, 24, 26], b: [0, 10, 18], c: [2, 30],
  });
  phrase(start, extra, {
    a: [7.5, 9, 16.5, 17, 23.5, 25],
    b: [1.5, 3.5, 9.5, 11.5, 15.5, 19.5, 22.5, 31],
    c: [1, 3, 7, 10.5, 11, 15, 18.5, 19, 23],
  });
}
// Only the first chorus ends in a sung line. Leave room for "Nú er ég
// hættur að læðast!" in the last one.
phrase(48, barn, { a: [28] });
phrase(48, extra, { a: [27, 29], b: [27.5], c: [31.5] });
phrase(160, extra, { c: [31.5] });

// The DJ calls for a stomp and a clap, then the brass takes over.
for (const b of [80, 84, 88, 92]) stomp(b);
phrase(80, extra, { a: [7.5, 9.5, 10.5, 11.5], b: [3, 6.5, 13.5], c: [7, 11, 15] });

// The bass enters on the third bar and trades the lead with the drums.
for (const b of [132, 136, 140, 144, 148, 152, 156]) stomp(b, [140, 148, 156].includes(b));
phrase(128, extra, {
  c: [10.5, 11, 11.5, 16.5, 17.5, 18.5, 19, 19.5, 24.5, 25.5, 26.5, 27, 27.5, 30.5, 31, 31.5],
  a: [20.5, 21.5, 22.5],
});

// Last chord. Egill asks for another turn after the band falls silent.
phrase(192, barn, { a: [0, 4], b: [2] });
phrase(192, extra, { c: [1, 3.5], b: [1.5, 3] });
const inTime = (x, y) => x.beat - y.beat;
export default { barn: barn.sort(inTime), fullordinn: [...barn, ...extra].sort(inTime) };

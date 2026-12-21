// In seconds, shared by the camera, the score and the door hardware.
export const DOOR_CUE = {
  star: .84, latch: 1.07, open: 1.24, wide: 2.22, rush: 2.72, land: 3.2,
};
export const LOOP_SECONDS = 19.2; // eight bars of 6/8

// The first three pitches echo the celesta in forsida. Each light has one
// pitch, even in a save with gaps. Index 5 is the first friend's leaf tip.
export function bookmarkChimes(mask) {
  const chimes=[];
  const pitches=[392,523.25,587.33,659.25,783.99,1046.5];
  for(const [chapter,hz] of pitches.entries()){
    const index=5-chapter;
    if(mask & (1<<index))chimes.push({index,hz,at:chimes.length*.12});
  }
  return chimes;
}

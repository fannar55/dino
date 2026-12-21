// node remake/tools/formali-mix.mjs [path/to/the/instrumental.mp3]
// Keep the original performances intact. Only the mix goes on the game's timeline.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LENGTH, LINES, BELLS, CUE, OPENING_NAME, TITLE_VOICE } from '../chapters/formali-score.js';
import { titleVoice } from '../engine/book/story-titles.js';
import { gardenSound } from './formali/garden-sound.mjs';
import { START, titleSound } from './formali/title-sound.mjs';

const root = fileURLToPath(new URL('../assets/audio/', import.meta.url));
const score = process.argv[2] ?? fileURLToPath(new URL('./formali/lag/song.mp3', import.meta.url));
const voice = 'highpass=f=78,volume=1.42';
const sources = [], graph = [], channels = [];
function channel(file, start, chain) {
  const i = channels.length;
  if(file===null)sources.push('-f','f32le','-ar','44100','-ac','2','-i','pipe:0');
  else sources.push('-i', file);
  const label = '[a' + i + ']';
  graph.push('[' + i + ':a]aresample=44100,aformat=channel_layouts=stereo,' + chain +
    ',adelay=' + Math.round(1000 * start) + ':all=1' + label);
  channels.push(label);
}
// Half-cosine ramps before and after each voice. Leave the little rests between lines.
const duck = [[OPENING_NAME.at, OPENING_NAME.duration], ...LINES, [30.75, 5.35]].map(([a, d]) =>
  'max(0,min(1,min((t-' + (a - .85) + ')/.8,(' + (a + d + 1.15) + '-t)/1.1)))').join('+');
// Both layers of the orchestra and the wind share one envelope. Let the
// downbeat ring between the first two phrases without pumping between words.
function titleBed(offset, depth) {
  const [name, book, expedition] = TITLE_VOICE;
  const ramp = (at, span) => `(0.5-0.5*cos(PI*clip((t-${at - offset})/${span},0,1)))`;
  const dip = `${ramp(name.at - .49, .45)}-${ramp(CUE.land - .48, .43)}+${ramp(CUE.land, book.at - CUE.land)}-${ramp(expedition.at + 1.65, .56)}`;
  return `volume='1-${depth}*(${dip})':eval=frame`;
}
channel(score, 0, "afade=in:d=0.25,afade=out:st=64:d=2,volume='0.61-0.37*(0.5-0.5*cos(PI*(" + duck + ")))':eval=frame," + titleBed(0, .54));
channel(root + 'book/' + titleVoice('formali') + '.mp3', OPENING_NAME.at, voice);
for (const [i, [at]] of LINES.entries()) {
  channel(root + 'book/book_formali_' + (i + 1) + '.mp3', at, voice);
}
for (const { id, at } of TITLE_VOICE) {
  channel(root + 'book/' + id + '.mp3', at, voice);
}
// Through the trees, the very same phrase the visitor sings in the clearing.
channel(root + 'kafli1/k1_mosi_hum.mp3', 30.75,
  'atrim=duration=5.28,afade=in:d=0.17,afade=out:st=4.82:d=0.46,lowpass=f=3100,aecho=0.94:0.92:136|272:0.21|0.11,volume=1.18');
for (const at of Object.values(BELLS)) {
  channel(root + 'ferdin/seventh-two.mp3', at, 'volume=0.19');
}
// Bring back the orchestra's last phrase in the gap after the narrator.
// The G-A-B pickup resolves to C at 54.68 in the original performance.
const reprise = CUE.land - 3.18;
channel(score,reprise,'atrim=start=51.5:duration=9.38,asetpts=PTS-STARTPTS,afade=in:d=1.48,afade=out:st=6.38:d=3,volume=0.48,' + titleBed(reprise, .54));
channel(null,0,'volume=0.94,' + titleBed(0, .24));
graph.push(channels.join('') + 'amix=inputs=' + channels.length + ':normalize=0,alimiter=limit=0.89:level=0:latency=1,atrim=duration=' + LENGTH);
mkdirSync(root + 'formali', { recursive: true });
execFileSync('ffmpeg', ['-loglevel','error','-y',...sources,'-filter_complex',graph.join(';'),'-ar','44100',
  '-b:a','192k','-metadata','title=Leynileiðin · Formáli', root + 'formali/formali.mp3'],
  {input:Buffer.concat([gardenSound(START), titleSound()]),stdio:['pipe','ignore','inherit']});

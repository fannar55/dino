// node remake/tools/formali/byrjun-mix.mjs
// The book's eight-bar miniature and the entrance into Leynileiðin.
// Render the instruments and the door in stereo here, not on the tablet.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { seededRandom } from '../../engine/random.js';
import { DOOR_CUE as cue, LOOP_SECONDS } from '../../chapters/byrjun-score.js';
import { CUES } from '../../chapters/kaflaskil-score.js';
import { titleVoice } from '../../engine/book/story-titles.js';

const sr=44100, tau=2*Math.PI;
const {sin,cos,min,max,exp,round}=Math;
const random=seededRandom('Dyrnar í skóginum · Bók I');
const hz=n=>440*2**((n-69)/12);
const file=name=>fileURLToPath(new URL(name,import.meta.url));
const root=file('../../assets/audio/formali/');
const ffmpeg=process.env.FFMPEG??'ffmpeg';

function studio(seconds,loop){
  const frames=round(seconds*sr);
  const channel=()=>new Float32Array(frames);
  const left=channel(),right=channel();
  function write(at,span,gain,pan,sample){
    const from=round(at*sr);
    const n=loop?round(span*sr):min(round(span*sr),frames-from);
    const l=gain*cos((1+pan)*Math.PI/4),r=gain*sin((1+pan)*Math.PI/4);
    for(let i=0;i<n;i++){
      const index=(from+i+frames)%frames;
      const s=sample(i/sr,i/n)*min(1,i/49,(n-i)/733);
      left[index]+=s*l;
      right[index]+=s*r;
    }
  }
  function pluck(at,n,gain,pan,ring,glass=false){
    const pitch=tau*hz(n);
    write(at,ring*2.35,gain,pan,t=>{
      const w=pitch*t;
      const hit=1-exp(-t*(glass?290:189));
      return hit*(sin(w)*exp(-t*2.57/ring)
        +.31*sin(w*2.003)*exp(-t*5.36/ring)
        +.17*sin(w*(glass?2.764:3.006))*exp(-t*8/ring)
        +.09*sin(w*4.12)*exp(-t*18/ring)+.052*sin(w*6.37)*exp(-t*58));
    });
  }
  function air(at,duration,gain,pan,lo,hi,peak=.48){
    let high=0,low=0;
    write(at,duration,gain,pan,(t,f)=>{
      const level=sin(.25*tau*(f<peak?f/peak:(1-f)/(1-peak)))**2;
      const rate=tau*(lo*(1-level)+hi*level)/sr;
      high+=(random()*2-1-high)*(1-exp(-rate));
      low+=(high-low)*(1-exp(-rate*.32));
      return (high-low)*level;
    });
  }
  // Diffuse early reflections, then a soft tail. Wrap both the instrument
  // releases and the room at the bar line, including on the very first beat.
  function render(){
    const pcm=Buffer.alloc(frames*8);
    const taps=Array.from({length:42},(_,i)=>[round(sr*(.022+.026*i+random()*.014)),.089*exp(-i*.048)]);
    for(let i=0;i<frames;i++){
      let l=left[i],r=right[i];
      for(const [lag,gain] of taps){
        if(i>=lag||loop)l+=gain*right[(i-lag+frames)%frames];
        if(i>=lag+411||loop)r+=gain*left[(i-lag-411+frames)%frames];
      }
      const ramp=loop?1:min(1,(frames-i)/sr/.57);
      pcm.writeFloatLE(l*ramp,i*8);
      pcm.writeFloatLE(r*ramp,i*8+4);
    }
    return pcm;
  }
  return {write,pluck,air,render};
}

function cover(){
  const {write,pluck,air,render}=studio(LOOP_SECONDS,true);
  const bar=LOOP_SECONDS/8;
  // C(add9), G/B, Am7, Fmaj7, Dm9, C/E, F6, Gsus4–G.
  const harmony=[
    [36,48,55,64,67,74],[35,47,55,62,67,71],
    [33,45,52,60,67,72],[29,41,53,60,64,69],
    [38,50,57,65,72,76],[40,52,55,64,67,72],
    [29,41,53,60,69,74],[31,43,50,62,67,72],
  ];
  for(const [i,chord] of harmony.entries()){
    const at=i*bar;
    for(const [j,n] of chord.slice(0,4).entries()){
      // Gentle detuning and evolving harmonics across the four bowed voices.
      const w=tau*hz(n);
      const phase=random()*tau;
      for(const side of [-1,1]){
        write(at-.31,bar+.99,j===0?.054:.029,side*(.18+j*.166),(t,f)=>{
          const a=w*t*(1+.0017*side)+.095*sin((28.4+side)*t+phase);
          const bow=min(1,(f/.24)**1.39,((1-f)/.35)**1.65);
          return bow*(sin(a)+.21*sin(2*a+.13*sin(t*4.1))+.088*sin(3*a)+.043*sin(4*a));
        });
      }
    }
    for(const [k,j] of [1,2,3,4,5,3].entries()){
      if(i%2&&k===4)continue;
      pluck(at+k*.4+random()*.013,chord[j],[.103,.069,.056,.076,.044,.055][k],-.41+.12*k,1.66);
    }
    air(at-.21,2.77,.029,i%2?-.7:.7,240,1250);
  }
  // A celesta asks a question. The flute answers a sixth lower, leaving
  // room for the first chime if the child starts during the phrase.
  const melody=[
    [0,79],[.6,84],[1.2,86],[2.4,83],[3.6,79],[4.8,81],[5.6,79],[6,76],
    [7.2,77],[8,81],[8.4,84],[9.6,81],[10.2,84],[10.8,88],[12,86],[12.4,84],
    [13.2,79],[14.4,81],[15.2,84],[15.6,86],[16.8,84],[17.6,83],[18,79],
  ];
  for(const [i,[at,n]] of melody.entries()){
    const span=(melody[i+1]?.[0]??LOOP_SECONDS)-at;
    pluck(at+.023,n,i<11?.059:.032,.18+.21*sin(at),1.66,true);
    if(i<11||i>20)continue;
    const w=hz(n-12)*tau;
    write(at,span+.18,.062,-.14,(t,f)=>{
      const a=w*t+.083*sin(t*28);
      return (sin(a)+.099*sin(2*a)+.054*sin(3*a))*(1-exp(-24*t))*min(1,(1-f)*4);
    });
  }
  return render();
}

function through(){
  const {write,pluck,air,render}=studio(cue.land+1.68,false);
  // Ten little lights across the gutter, left to right.
  for(const [i,n] of [48,55,60,64,67,72,76,79,84,86].entries()){
    pluck(.055+i*.071,n,.066-i*.0034,-.54+.098*i,1.15);
  }
  for(const [i,n] of [74,86,93].entries())pluck(cue.star+i*.015,n,.086-i*.018,.3,1.58,true);
  // Close wooden clicks as the catch lifts, then a little rubbing hinge.
  for(const [at,n,level] of [[0,48,.176],[cue.latch,69,.149],[cue.latch+.083,57,.182],[cue.wide,43,.12]]){
    const w=hz(n)*tau;
    write(at,.38,level,at?.31:0,t=>{
      const a=w*t+1.1*(1-exp(-75*t));
      return (sin(a)+.54*sin(1.63*a)+.25*sin(2.61*a))*exp(-t*25);
    });
    air(at,.066,level*1.72,.21,860,7500,.13);
  }
  let phase=0;
  write(cue.open-.056,.87,.042,.17,(t,f)=>{
    phase+=tau/sr*(202+88*sin(3*f)+17*sin(34*f)+8*sin(41*f));
    return (sin(phase)+.28*sin(phase*2)+.18*sin(phase*3))*sin(PI*f)**2*(.68+.32*sin(91*t));
  });
  for(const side of [-1,1]){
    for(let i=0;i<6;i++)air(.035+.114*i,.157,.045,(i-2.5)*.216+side*.13,850,5600,.37);
    air(cue.open-.27,1.64,.35,.69*side,190,1260);
    air(cue.rush-1.11+.058*side,2.17,.54,.79*side,72,827,.49);
    air(cue.rush-.48,1.42,.12,.87*side,590,3390,.31);
  }
  // The G–A–B in the recorded orchestra lands here on C. The last two
  // overtones stay in the air as the earth appears and the piano comes in.
  for(const [i,n] of [79,81,83,84].entries()){
    pluck(cue.rush-.73+[0,.24,.46,.73][i],n,.053,-.22+i*.147,1.46,true);
  }
  for(const [n,g] of [[36,.218],[43,.093],[48,.076],[67,.045],[84,.069],[91,.037]]){
    const w=tau*hz(n);
    write(cue.rush,1.91,g,.044,t=>{
      const a=w*t+(n<60?1.18:0)*(1-exp(-43*t));
      return (1-exp(-t*113))*(sin(a)+.21*sin(a*2.002))*exp(-t*3.47);
    });
  }
  return render();
}
const { PI }=Math;
function encode(name,pcm,extra){
  execFileSync(ffmpeg,['-loglevel','error','-y','-f','f32le','-ar',String(sr),'-ac','2','-i','pipe:0',...extra,
    '-ar',String(sr),'-b:a','192k','-metadata','title='+name,root+name+'.mp3'],{input:pcm,stdio:['pipe','ignore','inherit']});
}
// Seven orchestrations of the book's call, landing in the key of the
// chapter behind the lettering. The last two beats follow the falling star.
function invitation(id, tonic, melody, chord){
  const {write,pluck,air,render}=studio(CUES.land,false);
  const {chime,release}=CUES;
  for(const [i,n] of [tonic-24,tonic-12,tonic-5,...chord.map(d=>tonic+d)].entries()){
    const w=hz(n)*tau;
    for(const side of [-1,1]){
      write(.02+i*.026,3.19,.06/(1+i*.23),.46*side,(t,f)=>{
        const a=w*t*(1+.0016*side)+.057*sin(29*t+i);
        const bow=min(1,(f/.31)**1.4,((1-f)/.37)**1.5);
        return bow*(sin(a)+.21*sin(2*a)+.14*sin(3*a));
      });
    }
  }
  for(const [i,d] of melody.entries()){
    const at=[.04,.28,.51,.73,1.02,chime,1.87,release][i];
    pluck(at,tonic+d,i===5?.177:.137,.4*sin(i*1.1-.9),i===5?1.22:.88,i===5||i===7);
    if(i===5||i===7)pluck(at+.018,tonic+d+12,.043,-.19,.85,true);
  }
  for(const [i,d] of [-12,-5,0,4,7,12].entries()){
    pluck(release-.35+.071*i,tonic+d,.072,(i-2.5)*.24,.76);
  }
  air(.02,1.67,.053,-.32,720,3600,.69);
  air(chime+.23,1.62,.092,.16,280,1740,.41);
  // A pair of birds in the clearing, three rising bubbles, then the
  // flicker of little lights above the mirror lake. Leave the centre to the voice.
  if(id==='kafli1'){
    for(const [at,pitch,pan] of [[.06,1800,-.66],[.22,2380,-.48],[2.43,1700,.48],[2.61,1930,.63],[2.86,2200,.68]]){
      write(at,.17,.072,pan,(t,f)=>sin(PI*f)**2*sin(tau*pitch*t*(1+.36*f-.32*f*f)));
    }
  }else if(id==='kafli2'){
    for(const [at,pitch,pan] of [[.14,410,-.7],[2.29,590,.52],[2.51,730,.68]]){
      write(at,.18,.18,pan,(t,f)=>sin(tau*pitch*t*(1+1.6*f))*exp(-27*t)*(1-exp(-165*t)));
    }
  }else if(id==='kafli3'){
    for(const [i,d] of [16,19,24,28,31,36].entries()){
      pluck(2.27+.111*i,tonic+d,.055,(i-2.5)*.28,.6,true);
    }
  }else if(id==='kafli4'){
    air(.78,2.52,.38,.62,320,2400,.6);
  }else if(id==='kafli5'){
    for(const [i,d] of [0,4,7,9,12].entries()){
      pluck(2.05+.162*i,tonic+d,.16,(i-2)*.24,.39);
    }
  }else if(id==='kafli6'){
    air(.02,3.35,.24,-.3,103,570,.35);
  }else if(id==='hatid'){
    for(let i=0;i<32;i++)pluck(1.95+random()*.85,tonic+12+[0,4,7,12,16,19][i%6],.027,random()*2-1,.35,true);
  }
  return render();
}

// Reuse the game's own lake, wings, frogs, footsteps and distant fireworks.
// One offline mix per chapter keeps voice, score and title on the same
// pause/seek clock even when the browser is in the background.
const scenes={
  kafli2:[['kafli4/hljod/skim-1',.015,.46]],
  kafli4:[['kafli4/hljod/wing-1',.01,.36],['kafli4/hljod/wing-2',2.24,.52]],
  kafli5:[['kafli5/hljod/frogs-1',.005,.34],['kafli5/hljod/frogs-2',2.44,.38]],
  kafli6:[['gramedla3d/hljod/thump',.01,.69],['gramedla3d/hljod/thump',2.26,.59],['kafli2/gramedla-roar',1.68,.22]],
  hatid:[['hatid/hljod/firework-1',.76,.29]],
};
function mixChapter(id,...notes){
  const inputs=['-i',file('../../assets/audio/book/'+titleVoice(id)+'.mp3')];
  const graph=[
    "[0:a]volume='0.43+0.28*max(0,1-t/.35)+0.4*clip((t-2.36)/.47,0,1)':eval=frame[score]",
    '[1:a]aresample=44100,aformat=channel_layouts=stereo,highpass=f=78,volume=1.28,adelay=410:all=1[voice]',
  ];
  const tracks=['[score]','[voice]'];
  for(const [src,at,level] of scenes[id]??[]){
    inputs.push('-i',file('../../assets/audio/'+src+'.mp3'));
    const i=tracks.length, name='[fx'+i+']';
    graph.push('['+i+':a]aresample=44100,aformat=channel_layouts=stereo,volume='+level+
      ',adelay='+round(1000*at)+':all=1,afade=out:st=2.95:d=0.5'+name);
    tracks.push(name);
  }
  graph.push(tracks.join('')+'amix=inputs='+tracks.length+':duration=first:normalize=0,alimiter=limit=.84:level=0:latency=1');
  encode(id,invitation(id,...notes),[...inputs,'-filter_complex',graph.join(';')]);
}

if(process.argv.includes('--chapters')){
  for(const [id,tonic,melody,chord] of [
    ['kafli1',60,[0,4,7,12,14,16,14,12],[0,4,14]],
    ['kafli2',58,[7,14,11,7,9,14,11,7],[2,7,11]],
    ['kafli3',58,[-5,0,4,7,16,12,9,7],[0,4,9]],
    ['kafli4',58,[0,7,14,16,19,21,19,16],[4,9,14]],
    ['kafli5',57,[12,9,4,0,7,16,14,12],[0,4,9]],
    ['kafli6',58,[-12,-5,0,3,7,15,14,12],[0,3,7]],
    ['hatid',58,[0,4,7,12,16,19,16,24],[4,7,12]],
  ])mixChapter(id,tonic,melody,chord);
}else{
  encode('forsida',cover(),['-af','volume=1.14']);
  const orchestra='[1:a]atrim=start='+(54.68-cue.rush)+':duration=4.88,asetpts=PTS-STARTPTS,'+
    'afade=in:d=1.25,afade=out:st=2.73:d=1.96,volume=.39[orch]';
  encode('dyr',through(),['-i',file('./lag/song.mp3'),'-filter_complex',orchestra+
    ';[0:a][orch]amix=inputs=2:normalize=0,alimiter=limit=.83:level=0:latency=1']);
}

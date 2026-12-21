// Foley for Leynileiðin, generated once for both the player and the book.
// All event times use the film clock. The title stem takes over at 60 s.
import { seededRandom } from '../../engine/random.js';
import { answerBell } from '../../chapters/opening-audio.js';
import { FIRST_CHIME, STEP } from '../../chapters/formali-score.js';

const sr=44100, tau=2*Math.PI;
const {sin,cos,min,max,exp,abs}=Math;

export function gardenSound(length){
  const random=seededRandom('Birkið við leynileiðina');
  const end=sr*length;
  const left=new Float32Array(end), right=new Float32Array(end);
  function paint(time,span,volume,pan,sound){
    const from=Math.round(time*sr), n=Math.round(span*sr);
    for(let i=0;i<n && from+i<end;i++){
      const u=i/n, t=i/sr;
      const a=(1+(typeof pan==='function'?pan(u):pan))*Math.PI/4;
      const sample=volume*min(1,i/102,(n-i)/481)*sound(t,u);
      left[from+i]+=sample*cos(a);
      right[from+i]+=sample*sin(a);
    }
  }
  // Two one-pole filters shape the air, from soft harbour wind to the
  // thin, dry sound of a leaf. Independent streams keep the bed wide.
  function air(lo,hi){
    let bottom=0,top=0;
    const a=1-exp(-tau*lo/sr), b=1-exp(-tau*hi/sr);
    const gain=1.5/Math.sqrt(b);
    return ()=>{
      const x=random()*2-1;
      bottom+=(x-bottom)*a;
      top+=(x-top)*b;
      return (top-bottom)*gain;
    };
  }
  function rustle(time,span,level,pan,lo,hi,rate){
    const noise=air(lo,hi);
    paint(time,span,level,pan,(t,u)=>noise()*sin(u*Math.PI)**2*(.76+.16*sin(rate*t)+.08*sin(t*27)));
  }
  for(const side of [-.8,.8]){
    rustle(9.4,6.6,.013,side,82,560,5);
    const breeze=air(210,1720), leaves=air(1650,5250);
    paint(14.58,STEP-14.58,.0083,side,(t,u)=>{
      const level=min(1,t/1.5,(1-u)*7);
      return level*(breeze()+leaves()*.38)*(.68+.16*sin(1.7*t+side)+.16*sin(t*4.28));
    });
  }
  for(let i=0;i<5;i++){
    const at=12.4+i*.24;
    rustle(at-.28,.97,.036-i*.004,u=>1.67*u-.87,75,1020,13);
    rustle(at,.39,.016,u=>u-.4,850,3600,35);
  }
  // Short, paired garden calls in the pauses in the story.
  for(const [at,hz,pan] of [[19.13,2180,.48],[23.58,1850,-.7],[29.24,2420,.61],[37.31,2080,-.5]]){
    for(let i=0;i<2;i++){
      let phase=0;
      paint(at+i*.235,.205,.026-i*.008,pan,(t,u)=>{
        phase+=tau*hz*(1+.14*i+.21*sin(u*3.86)+.01*sin(t*180))/sr;
        return sin(Math.PI*u)**2*(sin(phase)+.17*sin(phase*2));
      });
    }
  }
  for(const [at,hz] of [[22.27,1568],[22.4,2349],[39.74,1174.66]]){
    paint(at,.82,.029,-.4,(t)=>min(1,t/.01)*exp(-6*t)*(sin(tau*hz*t)+.23*sin(tau*hz*2.013*t)));
  }
  for(let i=0;i<5;i++)rustle(32.4+i*.19,.195,.015,.71-i*.14,1150,4800,64);
  rustle(35.23,1.98,.045,u=>u-.61,560,2870,19);
  for(let i=0;i<4;i++)rustle(35.77+i*.122,.17,.025,-.36,1340,6300,92);
  // A small hinge and a dull knock against the stop.
  let phase=0;
  paint(36.76,1.47,.026,.55,(t,u)=>{
    phase+=tau*(368+60*sin(4*u)+8*sin(t*47))/sr;
    return (sin(phase)+.21*sin(2.07*phase))*sin(u*Math.PI)**2*(.6+.4*sin(76*t));
  });
  paint(39.14,.18,.042,.56,t=>exp(-26*t)*(sin(tau*245*t)+.66*sin(tau*514*t)));
  rustle(FIRST_CHIME-.22,1.76,.029,u=>.59-u*.41,680,3520,22);
  rustle(STEP-.83,1.56,.045,u=>.6-u,62,440,9);
  // Weight and a short scuff, audible on small speakers too.
  for(let i=0;i<5;i++){
    const at=52.1+i*.747, pan=-.43+.215*i;
    const soil=air(110,585);
    paint(at,.72,.125-.015*abs(i-2),pan,t=>{
      const phase=tau*(65*t+1.18*(1-exp(-24*t)));
      return min(1,t/.017)*exp(-8*t)*(sin(phase)+.51*sin(phase*2.05)+.37*soil());
    });
    rustle(at-.096,.445,.024,pan,380,1720,22);
  }
  answerBell({numberOfChannels:2,sampleRate:sr,getChannelData:i=>i?right:left});
  const pcm=Buffer.alloc(end*8);
  for(let i=0;i<end;i++){
    pcm.writeFloatLE(left[i],8*i);
    pcm.writeFloatLE(right[i],8*i+4);
  }
  return pcm;
}

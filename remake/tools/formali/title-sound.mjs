// Stereo title foley and tuned accents, rendered offline into the opening
// mix. Times in this file are on the same clock as the star and the letters.
import { seededRandom } from '../../engine/random.js';
import { CUE, LENGTH } from '../../chapters/formali-score.js';

const sr=44100, tau=2*Math.PI;
const {sin,cos,exp,min,max,pow}=Math;
const pitch=n=>440*pow(2,(n-69)/12);
export const START=60;

export function titleSound(){
  const random=seededRandom('Bók I · vindur yfir dalnum');
  const end=(LENGTH-START)*sr;
  const left=new Float32Array(end), right=new Float32Array(end);
  function paint(time,span,level,pan,source){
    const from=Math.round((time-START)*sr), count=min(end-from,Math.round(span*sr));
    const a=level*cos((1+pan)*Math.PI/4), b=level*sin((1+pan)*Math.PI/4);
    for(let i=0;i<count;i++){
      const t=i/sr;
      const sample=source(t,i/count)*min(1,i/76,(count-i)/750);
      left[from+i]+=sample*a;
      right[from+i]+=sample*b;
    }
  }
  // Two independent streams through moving low-pass filters. Thin and
  // papery at the tips of the leaves, deeper once we see the whole valley.
  function wind(at,up,down,pan,gain,low,high){
    let a=0,b=0;
    paint(at-up,up+down,gain,pan,t=>{
      const k=t<up?sin(t/up*1.57)**2:cos((t-up)/down*1.57)**3;
      const f=low+(high-low)*k;
      a+=(random()*2-1-a)*(1-exp(-f*tau/sr));
      b+=(a-b)*(1-exp(-f*.38*tau/sr));
      return k*(a-b);
    });
  }
  for(const s of [-1,1]){
    wind(CUE.cut+s*.08,.99,1.36,.71*s,.43,148,1690);
    wind(CUE.land-.035*s,.72,1.14,.42*s,.49,110,830);
    wind(67.04+s*.18,.55,1.34,.82*s,.045,480,4500);
    for(let i=0;i<8;i++){
      const pan=(i/7-.5)*1.32;
      wind(CUE.sweep+i*.184+s*.025,.069,.17,pan,.063,1400,6150);
    }
  }
  function chime(at,n,gain,pan,ring,glass){
    const hz=pitch(n), w=tau*hz;
    paint(at,ring*2.7,gain,pan,t=>(1-exp(-t*330))*(
      sin(w*t)*exp(-t*2.4/ring)+.22*sin(w*t*2.002)*exp(-t*4.6/ring)
      +.15*sin(w*t*(glass?2.76:3.006))*exp(-t*9/ring)
      +.072*sin(w*t*5.41)*exp(-t*19/ring)));
  }
  // An upward harp run follows the comet, then a short answer in glass.
  for(const [i,n] of [48,55,60,64,67,72,76,79,84,86,88,91].entries()){
    chime(CUE.sweep-.16+i*.121-i*i*.0028,n,.045-.0012*i,-.75+.124*i,1.19,false);
  }
  for(const [i,at] of CUE.steps.entries())chime(at,[79,81,83][i],.058,.44-.15*i,1.56,true);
  for(const [n,g] of [[48,.082],[55,.061],[64,.044],[72,.055],[84,.063],[91,.028]]){
    chime(CUE.land+random()*.017,n,g,random()*.48-.24,2.38,n>70);
  }
  // Rounded mallet and the low resonating body of the open book.
  for(const [time,n,gain] of [[CUE.cut,43,.07],[CUE.book,48,.092],[CUE.land,36,.245],[CUE.land+.009,43,.101]]){
    const hz=pitch(n);
    paint(time,2.36,gain,0,t=>{
      const p=tau*(hz*t+1.23*(1-exp(-t*41)));
      return (1-exp(-t*117))*(sin(p)+.31*sin(2*p)*exp(-t*6)+.14*sin(3.017*p))*exp(-t*3.86);
    });
  }
  for(const [i,n] of [84,88,91,96,100].entries()){
    chime(CUE.glint-.36+i*.125,n,.028-i*.002,-.5+.25*i,1.88,true);
  }
  chime(68.38,84,.036,.13,1.68,true);
  chime(68.96,91,.023,-.28,1.3,true);
  // A short, diffuse stereo tail. All echoes read the dry channels.
  const pcm=Buffer.alloc(end*8);
  const taps=Array.from({length:24},(_,i)=>[Math.round(sr*(.043+i*.026+random()*.015)),.082*exp(-i*.067)]);
  for(let i=0;i<end;i++){
    let l=left[i], r=right[i];
    for(const [lag,k] of taps){
      if(i>=lag)l+=k*right[i-lag];
      if(i>=lag+312)r+=k*left[i-lag-312];
    }
    const fade=min(1,max(0,(end-i)/sr/.86));
    pcm.writeFloatLE(l*fade,i*8);
    pcm.writeFloatLE(r*fade,i*8+4);
  }
  return pcm;
}

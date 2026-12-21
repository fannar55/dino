// Tiny acoustic answers to the taps. The door already has its own clocked
// wooden latch, bell, hinge and orchestra in the transition mix.
const answers = {
  hus: [[392,.1,.13,0],[784,.32,.045,.066]],
  egill: [[523.25,.25,.081,0],[659.25,.31,.053,.104]],
  fidrildi: [[1174.66,.25,.043,0],[1567.98,.42,.032,.098]],
  band: [[523.25,.34,.058,0],[783.99,.39,.042,.095],[1046.5,.51,.036,.189]],
};

export function coverSounds(context,output,chimes=[]) {
  const band=chimes.length ? chimes.map(({hz,at})=>[hz,.48,.053,at]) : answers.band;
  const sources=new Set();
  let rustle;
  function leaves() {
    if(rustle)return rustle;
    const rate=context.sampleRate;
    rustle=context.createBuffer(1,Math.floor(rate*.68),rate);
    const data=rustle.getChannelData(0);
    let prev=0;
    for(let i=0;i<data.length;i++){
      const t=i/rate,n=Math.random()*2-1;
      const gust=Math.sin(t*5.9)**2+.47*Math.sin(t*10.4)**6;
      data[i]=(n-prev)*gust*Math.exp(-3.9*t);
      prev=n;
    }
    return rustle;
  }
  function play(source,at,len,level){
    const gain=context.createGain();
    gain.gain.setValueAtTime(0,at);
    gain.gain.linearRampToValueAtTime(level,at+.013);
    gain.gain.exponentialRampToValueAtTime(.0001,at+len);
    source.connect(gain).connect(output??context.destination);
    sources.add(source);
    source.onended=()=>{sources.delete(source);source.disconnect();gain.disconnect();};
    source.start(at);
    source.stop(at+len+.01);
  }
  return {
    tap(id){
      if(!context||context.state==='closed')return;
      const now=context.currentTime;
      if(id==='birki'||id==='greni'){
        const source=context.createBufferSource();
        source.buffer=leaves();
        source.playbackRate.value=id==='birki'?1.11:.76;
        play(source,now,.83,.143);
        return;
      }
      const notes=id==='band'?band:answers[id];
      for(const [hz,len,level,offset] of notes??[]){
        const note=context.createOscillator();
        note.frequency.value=hz;
        if(id==='hus')note.frequency.setTargetAtTime(hz*.75,now+offset,.028);
        play(note,now+offset,len,level);
      }
    },
    hush(){
      for(const source of sources)source.stop();
      sources.clear();
    },
  };
}

import { GROUPS, TEMPO } from './kafli5-song.js';
import { GROUP_COLOURS } from './kafli5-show-score.js';
import { keyNames } from './kafli5-keys.js';
import { TUNE_LENGTH } from '../engine/save.js';
import { leaveShow } from '../engine/book/show-player.js';

const beat=60/TEMPO.bpm;
const icons={
  play:'M7 4L20 12 7 20Z', stop:'M6 6H18V18H6Z',
  undo:'M9 5L3 11 9 17M3 11H15Q21 11 21 17V19', clear:'M5 6H19M7 7L8 21H16L17 7M10 4H14M11 10V17M14 10V17',
  back:'M10 4L2 12 10 20M2 12H22',
};

// One sixteen-beat bar strip. No recording permissions or unsynchronised timers.
// Editing on the pads stops playback, leaving everything just heard in the score.
export function* composeTune(c, sing) {
  const {world,s}=c, doc=world.page??document, notes=s.journal.tune;
  let index=-1,next=0;
  const panel=doc.createElement('section');
  panel.className='pond-compose';
  panel.setAttribute('aria-label','Tjörnin mín');
  const top=doc.createElement('div'), heading=doc.createElement('strong');
  heading.textContent='Tjörnin mín';
  const strip=doc.createElement('div'), buttons=doc.createElement('div');
  strip.className='pond-score';
  top.className='pond-title';
  buttons.className='pond-controls';
  panel.append(top,strip,buttons);
  const control=(parent,name,act)=>{
    const el=doc.createElement('button');
    el.type='button';
    el.addEventListener('click',act);
    parent.append(el);
    setIcon(el,name);
    return el;
  };
  function setIcon(el,name) {
    const title={play:'Spila lagið',stop:'Stöðva',undo:'Taka síðustu nótu til baka',clear:'Byrja nýtt lag',back:'Til baka'}[name];
    el.setAttribute('aria-label',title);
    el.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="'+(['play','stop'].includes(name)?'currentColor':'none')+'" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4"><path d="'+icons[name]+'"/></svg>';
  }
  control(top,'back',()=>leaveShow());
  top.append(heading);
  const undo=control(buttons,'undo',()=>{index=-1; notes.pop();change();});
  const play=control(buttons,'play',()=>{
    index=index<0?0:-1;
    next=s.time;
    render();
  });
  const clear=control(buttons,'clear',()=>{index=-1; notes.length=0;change();});
  const cells=Array.from({length:TUNE_LENGTH},(_,i)=>{
    const cell=doc.createElement('button');
    cell.type='button';
    cell.addEventListener('click',()=>{
      if(i>=notes.length)return;
      index=-1;
      sing(GROUPS[notes[i]]);
      render(i);
    });
    strip.append(cell);
    return cell;
  });
  const hint=doc.createElement('span');
  hint.setAttribute('role','status');
  top.append(hint);
  function render(now=-1) {
    const empty=!notes.length;
    hint.textContent=empty?'Snertu dýrin':notes.length===TUNE_LENGTH?'Lagið er tilbúið!':notes.length+' / '+TUNE_LENGTH;
    clear.disabled=undo.disabled=play.disabled=empty;
    setIcon(play,index<0?'play':'stop');
    cells.forEach((cell,i)=>{
      const key=notes[i];
      cell.disabled=key===undefined;
      cell.textContent=cell.disabled?'·':'♪';
      cell.classList.toggle('sounding',i===now);
      cell.style.setProperty('--key',GROUP_COLOURS[GROUPS[key]]??'transparent');
      cell.setAttribute('aria-label',(i+1)+'. '+(keyNames[key]??'Tómt'));
    });
  }
  function change() {
    s.journal.setTune(notes);
    render(notes.length-1);
  }
  function add(i) {
    index=-1;
    sing(GROUPS[i]);
    if(notes.length>=TUNE_LENGTH) { render(); return; }
    notes.push(i);
    change();
  }
  const offs=GROUPS.map((g,i)=>s.onTap('choir-'+g,()=>add(i)));
  function keydown(event) {
    if(event.repeat || event.metaKey || event.ctrlKey || event.altKey)return;
    if(/^[1-5]$/.test(event.key))add(Number(event.key)-1);
  }
  doc.addEventListener('keydown',keydown);
  doc.body.append(panel);
  render();
  try {
    while(!c.ended) {
      if(index>=0 && s.time>=next) {
        if(index<notes.length){
          sing(GROUPS[notes[index]]);
          render(index++);
          next+=beat;
        } else {
          index=-1;
          render();
          c.sloedla.blink();
        }
      }
      yield;
    }
  } finally {
    doc.removeEventListener('keydown',keydown);
    panel.remove();
    offs.forEach(off=>off());
  }
}

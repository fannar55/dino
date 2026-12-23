import { GROUPS, TEMPO } from './kafli5-song.js';
import { GROUP_COLOURS } from './kafli5-show-score.js';
import { keyNames, soloistOutlines } from './kafli5-keys.js';
import { Vector3 } from 'three';
import { TUNE_LENGTH } from '../engine/save.js';
import { leaveShow } from '../engine/book/show-player.js';

const beat=60/TEMPO.bpm;
const icons={
  play:'M7 4L20 12 7 20Z', stop:'M6 6H18V18H6Z',
  undo:'M9 5L3 11 9 17M3 11H15Q21 11 21 17V19', clear:'M5 6H19M7 7L8 21H16L17 7M10 4H14M11 10V17M14 10V17',
  back:'M10 4L2 12 10 20M2 12H22',
  restore:'M3 4V10H9M3 10A9 9 0 1 1 5 18M14 8V15Q10 13 10 16T14 15M14 8L17 9',
};

// Reuse the silhouettes on the five islands so every beat looks like its singer.
const stamps=GROUPS.map(group=>{
  const outline=soloistOutlines[group].map(([x,y])=>[x,-y]).join(' ');
  const face=group==='frogs' ? '<circle cx="-6" cy="-6" r="2.6"/><circle cx="6" cy="-6" r="2.6"/><path d="M-8 1Q0 15 8 1Q0 7-8 1Z"/>' : '';
  return '<svg viewBox="-16 -16 32 32" aria-hidden="true"><polygon points="'+outline+'" fill="currentColor"/><g fill="var(--key)">'+face+'</g></svg>';
});

// One sixteen-beat bar strip. No recording permissions or unsynchronised timers.
// Editing on the pads stops playback, leaving everything just heard in the score.
export function* composeTune(c, sing) {
  const {world,s}=c, doc=world.page??document, notes=s.journal.tune;
  let index=-1,next=0,selected=-1,backup=s.journal.tuneBackup??[];
  const history=[];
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
    const title={play:'Spila lagið',stop:'Stöðva',undo:'Taka síðustu breytingu til baka',clear:'Byrja nýtt lag',back:'Til baka',restore:'Fá lagið aftur'}[name];
    el.setAttribute('aria-label',title);
    el.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="'+(['play','stop'].includes(name)?'currentColor':'none')+'" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4"><path d="'+icons[name]+'"/></svg>';
  }
  // Inside the book, the frame already has one close button and exit confirmation.
  const win=doc.defaultView;
  if (!win?.parent || win.parent===win || new URLSearchParams(win.location.search).get('syning')!=='1') control(top,'back',()=>leaveShow());
  top.append(heading);
  const undo=control(buttons,'undo',()=>{
    index=selected=-1;
    if (!notes.length && backup.length) {
      notes.push(...backup);
      backup=[];
      c.sloedla.blink();
      s.say('sloedla',{text:'Hér er lagið þitt aftur!',audio:'k5_sloedla_aftur'});
    } else if (history.length) notes.splice(0,notes.length,...history.pop());
    else notes.pop();
    change();
  });
  const play=control(buttons,'play',()=>{
    selected=-1;
    index=index<0?0:-1;
    next=s.time;
    render();
  });
  const clear=control(buttons,'clear',()=>{
    if (!notes.length) return;
    index=selected=-1;
    backup=notes.splice(0);
    history.length=0;
    change();
  });
  const cells=Array.from({length:TUNE_LENGTH},(_,i)=>{
    const cell=doc.createElement('button');
    cell.type='button';
    cell.addEventListener('click',()=>{
      if(i>=notes.length)return;
      index=-1;
      selected=selected===i?-1:i;
      sing(GROUPS[notes[i]]);
      render();
    });
    strip.append(cell);
    return cell;
  });
  const hint=doc.createElement('span');
  hint.setAttribute('role','status');
  top.append(hint);
  function render(now=-1) {
    const empty=!notes.length;
    const restore=empty && backup.length>0;
    hint.textContent=selected>=0?'Veldu dýr':restore?'Fá lagið aftur':empty?'Snertu dýrin':notes.length===TUNE_LENGTH?'Lagið er tilbúið!':notes.length+' / '+TUNE_LENGTH;
    clear.hidden=clear.disabled=play.disabled=empty;
    undo.hidden=undo.disabled=empty && !restore;
    undo.classList.toggle('restore',restore);
    setIcon(undo,restore?'restore':'undo');
    setIcon(play,index<0?'play':'stop');
    cells.forEach((cell,i)=>{
      const key=notes[i];
      cell.disabled=key===undefined;
      const stamp=GROUPS[key]??'empty';
      if (cell.dataset.singer!==stamp) {
        cell.dataset.singer=stamp;
        cell.getAnimations?.().forEach(motion=>motion.cancel());
        cell.innerHTML=cell.disabled?'·':stamps[key];
      }
      cell.classList.toggle('sounding',i===now);
      cell.setAttribute('aria-pressed',String(i===selected));
      cell.style.setProperty('--key',GROUP_COLOURS[GROUPS[key]]??'transparent');
      cell.setAttribute('aria-label',(i+1)+'. '+(keyNames[key]??'Tómt'));
    });
  }
  function change(now=notes.length-1) {
    s.journal.setTune(notes,backup);
    render(now);
  }
  function add(i) {
    index=-1;
    sing(GROUPS[i]);
    const slot=selected>=0?selected:notes.length;
    selected=-1;
    if(slot>=TUNE_LENGTH || notes[slot]===i) { render(); return; }
    history.push([...notes]);
    if(history.length>TUNE_LENGTH)history.shift();
    notes[slot]=i;
    change(slot);
    const cell=cells[slot], origin=c.keys?.near[GROUPS[i]];
    if (c.reduced || !origin || !world.camera || !cell.animate || !win) return;
    const point=new Vector3().fromArray(origin).project(world.camera);
    const rect=cell.getBoundingClientRect();
    const x=(1+point.x)*win.innerWidth/2-rect.x-rect.width/2;
    const y=(1-point.y)*win.innerHeight/2-rect.y-rect.height/2;
    cell.animate([
      {transform:`translate(${x}px,${y}px) scale(1.45)`,opacity:.7},
      {transform:`translate(${x*.47}px,${y*.37}px) scale(1.24)`},
      {transform:'translate(0,0) scale(1)'},
    ],{duration:420,easing:'cubic-bezier(.15,.55,.3,1)'});
    if (notes.length===1) play.animate([{scale:'.84'},{scale:'1.13'},{scale:'1'}],{duration:320,delay:260});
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

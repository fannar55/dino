// Shared by the book, story invitations and game pickers, including the two
// iframe games. The art points at the same local files offline and online.
const images = {
  L: 'eitt/parasaurolophus', A: 'eitt/trex',
  M: 'book/images/mosi-render-thumb', K: 'book/images/kambedla-render-thumb', U: 'book/images/uggedla-render-thumb',
  T: 'eitt/brontosaurus', P: 'eitt/pteranodon', E: 'book/images/egill-render', F: 'ferdin/merki-fiskur',
  R: 'sloedla/valmynd/froskadjamm', G: 'sloedla/valmynd/egill-syngur', D: 'sloedla/valmynd/spilum-saman',
  B: 'memory/levels/berjalundur', C: 'memory/levels/steinagljufur', S: 'book/videos/veisla-thumb', Y: 'ferdin/thorsedla-3',
};

export const gamePictures = {
  'yatzy-junior': { art: 'dice', color: 'green' },
  eitt: { art: 'cards', color: 'pink' },
  veiddu: { art: 'fishing', color: 'lake' },
  hals: { art: 'trail', color: 'gold' },
  minnisspil: { art: 'pairs', color: 'red' },
  sloedla: { art: 'sing', color: 'plum' },
  tjornin: { art: 'pond', color: 'pond' },
  stjornusmidja: { art: 'party', color: 'night' },
};

const styled = new WeakSet();
function useCards(doc) {
  if (!doc?.head || styled.has(doc)) return;
  const css = doc.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('./picture.css', import.meta.url).href;
  doc.head.append(css);
  styled.add(doc);
}
useCards(globalThis.document);

// Static vector props stay sharp on tablet screens. The viewBox is shared
// so the dice, cards and leaves line up with the dinosaur on every cover.
const pts=[[10,10],[28,10],[19,19],[10,28],[28,28]];
const die=(x,y,n,s,angle)=>'<g transform="translate('+x+' '+y+') scale('+s+') rotate('+angle+' 19 19)"><rect y="4" width="38" height="38" rx="8" fill="#c58640"/><rect width="38" height="38" rx="8" fill="#fffbed" stroke="#f4d07b" stroke-width="1.5"/>'+pts.filter((a,j)=>n===5||n===2&&(j===0||j===4)||n===3&&(j%2===0)).map(a=>'<circle cx="'+a[0]+'" cy="'+a[1]+'" r="3.7" fill="#543052"/>').join("")+'</g>';
function cards(n,small){
 let drawings="";
 for(let i=0;i<n;i++){
 let color=["#f06454","#3882d2","#f6aa29","#54954c","#db3863","#2480c2","#ac6bd6"][i];
 drawings+='<g transform="translate('+(small?30:82)+' '+(small?87:104)+') scale('+(small ? .76 : 1.12)+') rotate('+((i-(n-1)/2)*(small?31:n===4?22:14))+')"><rect x="-18" y="-62" width="36" height="53" rx="5" fill="'+color+'" stroke="#fff9ef" stroke-width="3"/><ellipse cx="0" cy="-35" rx="12" ry="17" transform="rotate(19 0 -35)" fill="#fff8d9"/><text x="0" y="-29" font-family="EgillCards, sans-serif" font-weight="700" font-size="17" text-anchor="middle" fill="#32254a">'+(i+1)+'</text></g>';
 }
 return drawings;
}
const sparkle='<path d="M128 13q1 10 10 11-9 1-10 11-1-10-10-11 9-1 10-11" fill="#ffffdf"/>';

export function pictureArt(doc, key) {
  useCards(doc);
  const node = doc.createElement('span');
  node.className = 'pc-art';
  node.setAttribute('aria-hidden', 'true');
  function img(id, cls = '') {
    const image = doc.createElement('img');
    image.className = cls;
    image.alt = '';
    image.draggable = false;
    image.decoding = 'async';
    image.src = Object.hasOwn(images, id) ? new URL('../../assets/' + images[id] + '.webp', import.meta.url).href : id;
    node.append(image);
    return image;
  }
  let d = '';
  switch (key) {
    case "dice": img('M', 'pc-dino'); d = die(9,43,5,1.05,-15)+die(41,63,2,.75,12); break;
    case "cards": img('K', 'pc-dino'); d = cards(2,true); break;
    case "fishing": img('U', 'pc-dino'); img('F', 'pc-fish'); img('F', 'pc-fish2'); break;
    case "trail": img('T', 'pc-dino'); d = '<path d="M-10 103Q21 60 124 88" stroke="#a16634" stroke-width="25" fill="none"/>'+[18,46,74,102].map((x,i)=>'<ellipse cx="'+x+'" cy="'+[89,82,80,82][i]+'" rx="12" ry="7" fill="'+(i===2?"#ffcd53":"#fff7db")+'"/>').join("")+die(15,35,3,.85,15); break;
    case "pairs": img('P', 'pc-fly'); d = [34,86].map(x=>'<g transform="translate('+x+' 57)"><path d="M0 26Q3-5 46 2Q49 40 0 26" fill="#7acc47" stroke="#e4ffa3" stroke-width="2"/><path d="M0 28L36 8" stroke="#41873e" stroke-width="3" stroke-linecap="round"/></g>').join(""); break;
    case "sing": img('G', 'pc-hero'); d = '<g fill="#fffacf" font-size="30"><text x="20" y="46">♪</text><text x="116" y="74">♫</text></g>'+sparkle; break;
    case "pond": img('R', 'pc-hero'); break;
    case "party": img('S', 'pc-fill'); d = sparkle; break;
    case "duo": img('U', 'pc-partner'); img('M', 'pc-partner2'); break;
    case "phone": img('D', 'pc-hero'); break;
    case "shared": img('D', 'pc-hero'); d = '<rect x="34" y="50" width="92" height="51" rx="6" fill="#382943" stroke="#f9de94" stroke-width="3"/><rect x="40" y="56" width="80" height="39" rx="3" fill="#80d2ca"/>'+die(67,60,5,.7,-12); break;
    case "four":case "seven":d=cards(key==="four"?4:7,false); break;
    case "pool":case "sea":{
     const count=key==="pool"?3:8;
     for(let i=0;i<count;i++){const a=img('F');const size=count===3?32:22;
     a.style.cssText="inset:auto;width:"+size+"%;height:"+(count===3?54:39)+"%;left:"+(count===3?2+i*32:4+(i%4)*23)+"%;top:"+(count===3?(i%2?7:38):(i<4?10:50))+"%";}
     break;
    }
    case "half":case "full":{
     const half=key==="half"; d = '<path d="M5 100 89 6 160 100Z" fill="#587164"/><path d="m60 38 29-32 24 31-18-8-7 10-10-8-9 10z" fill="#fffce1"/><path d="M26 96Q130 91 69 63Q44 54 88 34" stroke="#fbd07a" stroke-dasharray="3 7" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M89 25V5l23 5-23 10" stroke="#b53a49" stroke-width="3" fill="#e24f63"/>'+die(half?39:5,half?30:56,5,.91,-12);
     if(half)d+='<path d="m110 52 21 6v14q0 14-21 22-21-8-21-22V58z" fill="#378ed4" stroke="#ffe897" stroke-width="4"/><text x="110" y="79" font-weight="600" font-size="19" text-anchor="middle" fill="#fffce5">51</text>'; break;
    }
    case "two":case "three":case "many":{
      const ids = ['E', 'K', 'L', 'A'].slice(0, key === 'two' ? 2 : key === 'three' ? 3 : 4);
     ids.forEach((id,i)=>{const a=img(id);a.style.cssText="width:"+(125/ids.length)+"%;left:"+((i-.125)*100/ids.length)+"%;top:"+(i%2?7:-7)+"%"}); break;
    }
    case "level1": img('B', 'pc-fill'); break;
    case "level2": img('C', 'pc-fill'); break;
    case "sky": img('Y', 'pc-fill'); break;
    case "picture": img('M', 'pc-partner2'); img('E', 'pc-partner'); d = '<path d="M10 28V9h24M126 9h24v19M10 72v19h24M126 91h24V72" stroke="#fffdeb" stroke-linecap="round" stroke-width="5" fill="none"/>'; break;
    case "kamba": img('K', 'pc-hero'); break;
    case "mosi": img('M', 'pc-hero'); break;
    case 'walk':
      img(new URL('../../assets/ferdin/kambedla-1.webp', import.meta.url).href, 'pc-fill').style.objectPosition = 'center 72%';
      d = '<path stroke="#fff9cd" fill="none" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" d="M19 62h51m-17-17 17 17-17 17"/>';
      break;
    case 'glasses':
      img(new URL('../../assets/book/videos/gramedla3d-thumb.webp', import.meta.url).href, 'pc-fill');
      d = '<path d="M28 52H66Q73 52 73 60H88Q88 52 95 52H132L128 80H92L88 65H73L68 80H32Z" fill="#243253" stroke="#fff6e2" stroke-width="6" stroke-linejoin="round"/><path d="M32 56H67L64 76H36Z" fill="#ff4f55"/><path d="M94 56H128L124 76H96Z" fill="#31d8ec"/>';
      break;
    default: img(key, 'pc-fill');
  }
  if (d && doc.createElementNS) {
    const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'pc-illustration');
    svg.setAttribute('viewBox', '0 0 160 100');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = d;
    node.append(svg);
  }
  return node;
}

export function pictureButton(doc, { art, label, sub, color = 'green', onClick, className = '' }) {
  const b = doc.createElement('button');
  b.type = 'button';
  b.className = ('pc-choice pc-' + color + ' ' + className).trim();
  b.setAttribute('aria-label', sub ? label + ', ' + sub : label);
  const caption = doc.createElement('span');
  caption.className = 'pc-label';
  caption.textContent = label;
  if (sub) {
    const note = doc.createElement('small');
    note.textContent = sub;
    caption.append(note);
  }
  b.append(pictureArt(doc, art), caption);
  if (onClick) b.addEventListener('click', onClick);
  return b;
}

const speaking = new WeakMap();
export function stopChoiceVoice(doc) {
  speaking.get(doc)?.();
}
export function playChoiceVoice(doc, id) {
  stopChoiceVoice(doc);
  const win = doc.defaultView;
  if (!win?.Audio || !id) return Promise.resolve();
  const voice = new win.Audio(new URL('../../assets/audio/book/' + id + '.mp3', import.meta.url).href);
  return new Promise(resolve => {
    const deadline = win.setTimeout(finish, 10000);
    function finish() {
      if (speaking.get(doc) !== finish) return;
      speaking.delete(doc);
      win.clearTimeout(deadline);
      doc.removeEventListener('visibilitychange', hidden);
      win.removeEventListener('pagehide', finish);
      voice.onended = voice.onerror = null;
      voice.pause();
      resolve();
    }
    function hidden() { if (doc.hidden) finish(); }
    speaking.set(doc, finish);
    doc.addEventListener('visibilitychange', hidden);
    win.addEventListener('pagehide', finish);
    voice.onended = voice.onerror = finish;
    voice.play()?.catch(finish);
  });
}

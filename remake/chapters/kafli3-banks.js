// The banks follow the bends of the walk. Keep the lanes, Mosi's crossing
// and the open reflections clear. Explicit rotations leave the forest's RNG alone.
const kinds = {
  elfting: 'horsetailReed', dunkefli: 'horsetailReed', stor: 'horsetailReed',
  rekavidur: 'log', sker: 'rock', thufa: 'mossHummock', kjarr: 'bush',
};

function bank() {
  const items = [];
  function put(paint, x, z, scale, minLevel = 1, rot = items.length*2.39) {
    items.push({ name: kinds[paint], position: [x,z], scale, paint, minLevel, variant: items.length%4, rot, sink: .085 });
  }
  return { items, put };
}

export function valleyBanks() {
  const { items, put } = bank();
  const near = [[-11,9.3],[-7,10.45],[-2,10.8],[3.5,10.3],[6.6,10.1],[12.5,9.7],[17,9],[21,7.3],
    [23,11],[27,14.4],[30.8,14],[34,13.2],[39.5,10],[44,6],[43.9,1.3],[42.2,-5],[39.5,-8.7],[35,-11.2],[28,-11.8],[23,-10.25],[19.4,-7.2]];
  const far = [[-8,.47],[-6,1.73],[-1.2,2.4],[2.5,2.91],[5.3,2.55],[8,2.33],[10.8,2.35],[13.2,1.3],[15,.7],[17,-1]];
  for (const [i,[x,z]] of [...far,...near].entries()) {
    const side = i < far.length ? -1 : 1;
    const small = i >= 13 && i < 18; // Mosi walks just above this bank.
    const size = (.83+.22*Math.sin(i*12.3))*(small ? .52 : 1);
    put('thufa', x,z, 1.16*size, 1);
    put('sker', x-.75,z-.34*side, .63*size, 1);
    put(i%2 ? 'elfting' : 'dunkefli', x+.37,z-.37*side, .71*size);
    put('stor', x+.93,z+.23*side, 1.26*size, 2);
    if (i%3) put('kjarr', x-.6,z+.71*side, 1.04*size, 1);
  }
  put('rekavidur', 6.27,2.24, .69,1,.08);
  put('rekavidur', 37,-9.6, .86,1,-.77);
  for (const [x,z,h] of [[-14.4,-4.7,1.59],[-15.7,-5.4,2.4],[-19.8,-5.24,2.2],[-21.74,-4.12,1.41],
    [-10.5,4.8,1.43],[-10,2.2,1.87],[-23.2,1.01,1.72],[-22.7,-.38,1.1]]) {
    put('dunkefli', x,z,h*.58);
    put('stor', x-.69,z+.38,1.26);
    put('sker', x-.43,z-.44,.8);
    put('stor', x+.7,z+.04,1.28);
  }
  for (const [i,[x,z,h]] of [[-8,20,.8],[-1,26,.93],[8,24,.81],[12,27,.91],[20,26,.96],
    [25,28,.76],[36,25,1.07],[35,18.3,.81],[44,19,1],[50,19,.98],[51,-6,.83],[47.6,4.2,.72]].entries()) {
    items.push({ name:'swampConifer', position:[x,z], rot:i*1.76, scale:h, variant:i%6, minLevel:2 });
    put('kjarr', x+.35,z-1.6,1.79,1);
  }
  return items;
}

export function lookoutBanks() {
  const { items, put } = bank();
  for (let i=0; i<7; i++) put('stor', -23.1+i*.7,-18.25-.8*Math.sin(i*.74),1.25);
  for (const [x,z] of [[-29,-22],[-30,-33],[-27,-41],[-24,-46],[-23,-43],[-35,-46],[-40,-51],[-49,-47],
    [-48,-56],[-48,-68],[-54,-65],[-65,-48],[-31,-32.6],[-28,-16],[-26,-34]]) {
    put('thufa', x,z,3.04,1);
    put('elfting', x-.35,z-.55,1.56);
    put('dunkefli', x+2.55,z-.14,1.16,2);
  }
  return items;
}

// The last footprints lead into the same wetland as the lake. These groups
// have their own random stream, independent of the forest and of gameplay.
import { seededRandom } from '../engine/random.js';

const KIND = {
  elfting: 'horsetailReed', dunkefli: 'horsetailReed', stor: 'horsetailReed',
  rekavidur: 'log', sker: 'rock', hallatre: 'swampConifer', thufa: 'mossHummock', kjarr: 'bush',
  vatnalilja: 'waterLily',
};

function margin(seed) {
  const rand = seededRandom(seed);
  const items = [];
  function put(paint, x, z, scale, rot = rand()*Math.PI*2, minLevel = 1, sink = 0) {
    items.push({ name: KIND[paint], paint, position: [x,z], scale, rot, minLevel, sink,
      variant: paint === 'vatnalilja' ? 0 : items.length % 5, phase: rand() });
  }
  return { items, rand, put };
}

export function printBanks(prints) {
  const { items, rand, put } = margin('Spor við vatnið');
  for (const [i, p] of prints.entries()) {
    const [x,z] = p.position, h = p.heading*Math.PI/180;
    // Leave the centre, all the digits and Mosi's walking line clear.
    for (const side of [-1,1]) {
      const along = rand()-.5, off = side * (1.42+rand()*.28);
      const px = x+Math.cos(h)*along-Math.sin(h)*off;
      const pz = z+Math.sin(h)*along+Math.cos(h)*off;
      put('sker', px, pz, .105+.085*rand(), h, 2, .14);
      if ((i+side)%3) put('stor', px+.24, pz+.16, .34+.22*rand(), h, 1);
    }
  }
  for (const [x,z] of [[13,-2],[18,-.8],[24,.35],[28,1.3]]) {
    put('thufa', x, z, 1.36, 0, 2);
    put('elfting', x+.75, z+.6, .84, 0, 2);
  }
  return items;
}

export function lakeBanks(start, island) {
  const { items, rand, put } = margin('Bakkar við eyjuna');
  function fringe(bank, arc) {
    const [cx,cz] = bank.center;
    for (const [angle, size] of arc) {
      // A broken waterline. The nearest stones sink through the edge,
      // with taller soft banks on the dry side and in the lee of the wood.
      const plant = (name, turn, inset, scale, sink = 0) => {
        const a = angle + turn, r = bank.radius - inset;
        put(name, cx + r*Math.cos(a), cz + r*Math.sin(a), scale,
          a+Math.PI/2+.48*(rand()-.5), scale < .8 ? 2 : 1, sink);
      };
      plant('sker', 0, .34, size, .19);
      plant('sker', .055, .23, .51*size, .11);
      plant('stor', -.042, .42, size*.78);
      plant(rand() < .5 ? 'dunkefli' : 'elfting', .038, .56, size*.72);
      plant(size > 1 ? 'kjarr' : 'thufa', -.04, 1.08+size*.66, size*1.12, .09);
    }
  }
  // The gaps line up with the fishing arc, both swimmers and the landing.
  fringe(start, [[-.75,1.15],[-.2,.72],[.08,.29],[.36,.16],[.464,.17],[.775,.24],[.99,.58],[1.32,.68],[1.7,1.21]]);
  fringe(island, [[-.12,.87],[.26,.66],[1.04,.92],[1.4,1.28],[2.5,1.71],[3,1.2],[3.3,.77],
    [3.54,1.07],[3.73,.52],[4.29,.4],[4.52,.72],[4.77,1.34],[4.95,1],[5.3,1.55],[5.48,1]]);
  put('rekavidur', 1.8, -4.3, .81, 1.15, 0, .15);
  put('rekavidur', 55.08, 23.24, 1.05, -.48, 0, .19);
  for (let i=0; i<6; i++) {
    const a = i<3 ? 3.5+i*.145 : 3.76+i*.17;
    put('vatnalilja', island.center[0]+22.04*Math.cos(a), island.center[1]+22.04*Math.sin(a), 1.42+.59*(i%2));
  }
  for (const [x,z,sc] of [[62,26,2],[65,27.7,2.4],[67,29.3,1.38],[63.2,28,1.55],
    [67,27,1.05],[64,29,1.52],[45,38,1.15],[49,39,1.36]]) {
    put('sker', x, z, sc, x+z, 1, .2);
    put('kjarr', x-.5, z+.14, sc*.85);
  }
  put('hallatre', 47.2, 45.3, 1.36, 2.77, 1, .12);
  put('hallatre', 49.1, 43, .73, .24, 1, .12);
  put('hallatre', 60.2, 33.6, .76, -.51, 1, .15);
  put('thufa', 53.8, 24.7, .82);
  put('thufa', 54.8, 31.7, 1.19);
  return items;
}

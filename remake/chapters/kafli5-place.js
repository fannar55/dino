// Chapter 5's pool as a place a chapter builds (engine/locations.js `build`): Árdalurinn round the far pool, in its real look, with
// the choir's frogs and turtles, its shots' lines of sight kept clear of plants and its spots where nothing grows. Chapter 5 builds
// it as it is (kafli5.js `tjorn`); chapter 6 begins there, the pool exactly as chapter 5 leaves it, and builds the ford above the
// falls with it (kafli6-route.js FORD): more spots (createArdalur's `at`: the sections within SIGHT of any of them), more views and
// more kept ground, after chapter 5's.
//
//   locations: { tjorn: { build: world => buildPool(world), shots } }
import { createRoute, FAR_POOL } from './kafli4-route.js';
import { CHOIR, GROUPS, STEPS, SPOTS, WADE, SHOTS, POOL_LIFE, seatsOf } from './kafli5-pool.js';
import { createArdalur } from '../world/ardalur/index.js';
import { loadCritters } from '../world/ardalur/animals.js';
import { pondGarden, prepareGarden, skyline } from './kafli5-garden.js';
import { instruments, bankArt } from './kafli5-art.js';
import { TEMPO } from './kafli5-song.js';
import { friendFlower } from '../world/ardalur/river-details.js';
import { loadCrowdModel } from '../world/critters/crowd-models.js';
import { SNAIL_MODEL, FEN_WING, birdMaterial } from '../world/critters/critters.js';

export const ROUTE = createRoute({ wingspan: 7.5 }); // chapter 4's valley, the very same land (kafli4.js ROUTE)
const LEVEL = FAR_POOL.level;
/** How high over its ground each group's tap point is (its middle as the child sees it), m. */
export const TAP_HEIGHT = { grazers: 1.6, turtles: 0.5, frogs: 0.35, lizards: 0.5, flyers: 0.8 };

// Fold the far wing and lift just the near one. Both poses are relative
// to the same mesh. Blend the shoulder by its reach in the open pose.
export function shyWing(flyer) {
  for (const {geometry:g} of flyer?.lods ?? []) {
    const poses=g.morphAttributes.position;
    const up=poses?.findIndex(a=>a.name==='flap.0'), rest=poses?.findIndex(a=>a.name==='perch.0');
    if(!g.morphTargetsRelative || !(up>=0 && rest>=0) || poses.some(a=>a.name==='shy'))continue;
    const side=poses[up], base=g.attributes.position;
    for (const channels of Object.values(g.morphAttributes)) {
      const a=channels[rest].clone(),b=channels[up];
      a.name='shy';
      for(let j=0;j<a.count;j++){
        const w=Math.min(1,Math.max(0,(base.getZ(j)+side.getZ(j)-.064)/.14));
        for(let k=0;k<3;k++)a.setComponent(j,k,a.getComponent(j,k)*(1-w)+b.getComponent(j,k)*w);
      }
      channels.push(a);
    }
  }
}

/** The still shots' lines of sight, kept clear of plants (createArdalur's `views`), and the choir's places, where nothing grows. */
export function viewsOf(world) {
  const V3 = world.THREE.Vector3;
  const point = ([x, z], up = 1.5) => new V3(x, Math.max(world.heightAt(x, z), LEVEL) + up, z);
  const looks = {
    pool_open: [point(FAR_POOL.bank, 1), point(FAR_POOL.mosi, 3), point(FAR_POOL.landing, 2)],
    reed_close: [point(STEPS[0].at, 2.4), ...STEPS.map(step => point(step.at, 2.5))],
    bank_talk: [point(SPOTS.egill, 1), point(SPOTS.mosi, 3)],
    choir_wide: [...GROUPS.map(group => point(CHOIR[group].at, TAP_HEIGHT[group])), point(SPOTS.reed, 2.6)],
    sloedla_out: [point(WADE.at, 2.6)],
    west_listen: [point(SPOTS.egill, 1), point(SPOTS.mosi, 3)],
  };
  return Object.entries(SHOTS).map(([shot, { position }]) => ({ shot, position: new V3(...position), looks: looks[shot] ?? [] }));
}
export const KEEP = [
  ...GROUPS.filter(group => group !== 'frogs').flatMap(group => seatsOf(group).map(({ at: [x, z] }) => ({ x, z, r: group === 'grazers' ? 4.2 : 1.6 }))),
  { x: SPOTS.egill[0], z: SPOTS.egill[1], r: 2 },
  { x: SPOTS.mosi[0], z: SPOTS.mosi[1], r: 3 },
];

/**
 * What createArdalur builds the pool with (but the critters, which buildPool loads): `at` more spots ([x, z]), `views` more lines of
 * sight ({ shot, position, looks }, points as Vector3s or [x, y, z]) and `keep` more ground where nothing grows ({ x, z, r }).
 */
export function poolOptions(world, { at = [], views = [], keep = [] } = {}) {
  const V3 = world.THREE.Vector3;
  const vector = p => (p.isVector3 ? p : new V3(...p));
  return {
    grey: false, route: ROUTE, at: [FAR_POOL.center, ...at],
    views: [...viewsOf(world), ...views.map(v => ({ ...v, position: vector(v.position), looks: v.looks.map(vector) }))],
    keep: [...KEEP, ...keep], choir: POOL_LIFE,
  };
}

/** The pool exactly as chapter 5 builds it, with `at`, `views` and `keep` more (poolOptions). */
export async function buildPool(world, more = {}) {
  const options = poolOptions(world, more);
  options.fresh = Boolean(more.fresh); // chapter 1's new look of the trees (world/ardalur/index.js), for the chapters that ask for it
  if (!more.at || more.pond) {
    options.lush = { takeOff: null, belt: null };
    options.garden = pondGarden;
    options.treeless = skyline;
    options.choir = { ...POOL_LIFE, prepareGarden, art: bankArt(world.forestModels) };
    if (world.chapter?.id === 'kafli5') options.at.push([-1205,136]);
  }
  const [critters, guest] = await Promise.all([
    loadCritters(world),
    options.garden && !more.at && world.renderer && typeof document !== 'undefined'
      ? loadCrowdModel(SNAIL_MODEL).catch(() => null) : null,
  ]);
  const fly=world.storyModels?.drekafluga;
  if(options.garden)shyWing(critters.flugdyr);
  if (fly && options.garden) {
    const map=fly.material.map;
    const material=birdMaterial('dragonfly',{map,wing:FEN_WING,vertexColors:false});
    material.emissive.set(0xffffff);
    material.emissiveMap=map;
    material.emissiveIntensity=.58;
    critters.drekafluga={...fly,material,ownMaterial:true,wing:FEN_WING,height:.108};
  }
  const place = createArdalur(world, { ...options, critters });
  if (options.garden) {
    const {life,group}=place, bird=life.pool.visitor;
    const gold=friendFlower(group,{friend:bird,crowds:life.crowds});
    const bank=instruments(world,place,options.choir.art);
    place.materials.instruments=bank.paint;
    if(gold)place.materials.blossom=gold.material;
    options.choir.afterDance=time=>{
      const c=world.chapterState;
      bank.updatePads(c?.reduced);
      const t=c?.jam && c.video ? c.video.beat*60/TEMPO.bpm : time;
      gold?.update(c?.reduced ? 0 : t,true,bird.scale/2*(1+(bird.spark??0)*.44));
    };
  }
  if (guest) place.snail = guest;
  if (options.garden) place.materials.water.defines.SINGING_POND = '';
  return place;
}

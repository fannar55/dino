import * as THREE from 'three';

// The lamps of a story, that come on along the way: the glow over the berries, the firefly's tail, the star of fireflies. A light put
// into a scene (or taken out, or shown) changes how many lights there are, and three then builds the shaders of everything lit again:
// 25 of them as the berries' lamp came on in chapter 3, and the picture stood still for 7.6 s on the reference laptop. So a chapter's
// lamps are in its scene from its start, as many as ever shine at once, and out until something borrows one. An unlit one costs
// next to nothing (engine/dark-lights.js).
//
//   const lamps = storyLamps(world.scene, 2);              before the warm-up draws (a chapter's script, before s.ready())
//   const lamp = lamps.borrow(colour, reach, from);        out as it comes. `from`: a point, or an Object3D whose place it keeps
//   lamp.intensity = 6;
//   lamp.giveBack();                                       out, and free for the next
//
// With none free the borrower gets one that never shines, rather than a light that would build everything again.

export function storyLamps(scene, count) {
  const lights = Array.from({ length: count }, () => {
    const light = new THREE.PointLight(0xffffff, 0);
    light.name = 'Story lamp';
    scene.add(light);
    return light;
  });
  const free = [...lights];
  return {
    borrow(colour, reach, from) {
      let light = free.shift() ?? null;
      if (light) {
        light.color.set(colour);
        light.distance = reach;
        if (from.isObject3D) {
          // as if it hung there itself: its place is asked for as three draws, whatever has moved since and in what order
          light.updateMatrixWorld = () => { from.updateWorldMatrix(true, false); light.matrixWorld.copy(from.matrixWorld); };
        } else light.position.copy(from);
      }
      return {
        get intensity() { return light?.intensity ?? 0; },
        set intensity(power) { if (light) light.intensity = power; },
        giveBack() {
          if (!light) return;
          light.intensity = 0;
          delete light.updateMatrixWorld; // it no longer hangs on anything
          free.push(light);
          light = null;
        },
      };
    },
  };
}

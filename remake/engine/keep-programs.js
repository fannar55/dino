import * as THREE from 'three';

// A shader program built once stays built. Building one holds the picture (5 to 100 ms on the laptop for a small one, up to 0.6 s for
// a character's; more on the tablet), and three lets a program go with the last material that draws with it. What is made for a
// moment (a splash, a ring on the water, a burst of glints) throws its material away with itself, so each of them built its shaders
// again as the child watched: 147 of the 166 that chapter 2 built in view.
//
//   const keep = keepPrograms(renderer);   // engine/renderer.js calls keep() after every draw, a warm-up's too
//   keep.stop();                           // before the renderer itself is thrown away
//
// So the renderer counts as one more that draws with each program (`usedTimes`, WebGLPrograms.releaseProgram). A shader of our own
// needs one thing more: three knows its program by the number it gives the source, and forgets the number with the source's last
// material. So of each source the last material thrown away stays until the next one is: one small object a source, its textures and
// geometry gone as before. What is held is as many programs as the page has kinds of material, and it goes with the page.
const keepers = new Set(); // { renderer, last }: `last` is a source of our own -> the material thrown away last
const dispose = THREE.ShaderMaterial.prototype.dispose;

THREE.ShaderMaterial.prototype.dispose = function () {
  const keeper = [...keepers].find(k => k.renderer.properties.has(this));
  if (!keeper) return void dispose.call(this); // another view's, or never drawn: nothing to keep
  const source = `${this.vertexShader}\n${this.fragmentShader}`, before = keeper.last.get(source);
  if (before === this) return;
  keeper.last.set(source, this);
  if (before) dispose.call(before);
};

export function keepPrograms(renderer) {
  const keeper = { renderer, last: new Map() };
  keepers.add(keeper);
  let list = null, count = 0;
  const keep = () => {
    const programs = renderer.info.programs; // another list once a lost context is back
    if (programs === list && programs.length === count) return; // none that is kept goes, so a new one makes it longer
    for (const program of programs.slice(programs === list ? count : 0)) program.usedTimes++;
    list = programs;
    count = programs.length;
  };
  keep.stop = () => { keepers.delete(keeper); };
  return keep;
}

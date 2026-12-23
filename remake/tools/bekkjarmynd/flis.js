// The still on the video's tile in the book: the last photograph (senur/allir.js) from a lower and nearer camera. The tile shows only the
// band from 24 to 82 % of the picture's height, so everybody has to fit in there.
//   node remake/tools/bekkjarmynd/studio.mjs gera remake/tools/bekkjarmynd/flis.js   ->  qa/remake/bekkjarmynd/ork/flis.jpg (1920x1080)
const { stage } = film, t = window.__leikur.say.moments.loka - 0.05;
film.tile = {
  photo: { from: [1.6, 1.75, 28], to: [1.6, 2.92, 0], fov: 43.6 }, x: 2.76, front: 16.4, mosi: [-3.2, 8.6], whale: [48, -9, -196], sharp: 13, aperture: 0.0012,
  friends: { kambedla: { x: -10.3, z: 0.6, yaw: 102 } },
};
stage.resize(1920, 1080);
try {
  window.__leikur.probe('lokamynd', t); stage.render({ time: t, samples: 16, sharp: film.tile.sharp, aperture: film.tile.aperture });
  out.push(['flis', stage.renderer.domElement.toDataURL('image/jpeg', 0.92).split(',')[1]]);
} finally { delete film.tile; stage.resize(1280, 720); }

// Fits Egill's skeleton to the new children and keeps what was found beside their files (krakkar.js reads it):
//   node remake/tools/bekkjarmynd/shoot.mjs remake/tools/bekkjarmynd/rigga.js qa/remake/bekkjarmynd/modul --size 320x180 [--only flettur]
// The page is opened without the class (?class=0), which needs these files.
const { fit, CHILDREN } = await import('/remake/tools/bekkjarmynd/krakkar.js');
for (const id of CHILDREN) {
  if (!want(id)) continue;
  const began = performance.now(), found = await fit(id, film.friends.world);
  keep(`${id}.rigg.json`, JSON.stringify(found));
  log(id, ((performance.now() - began) / 1000).toFixed(1), 's; vertices of hair, top, trousers, boots', found.count.join(' '), 'mean', found.mean.join(' '), 'thinned within', found.error.toFixed(4), 'm');
  log('  eyes', JSON.stringify(found.eyes));
}

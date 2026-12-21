// The browser keeps media for a day. Use the first eight SHA-256 digits for
// replacements so the shelf, contents and keepsakes all get the same edition.
const revisions = {
  'thorsedla-thumb.webp': '07fc5b99',
  'ferjumidi.mp4': '96faff40',
  'gulllauf.mp4': '8af8214c',
  'vaengir-thumb.webp': '947d534c',
  'djamm-thumb.webp': '92200675',
  'veisla-thumb.webp': '6abd58ee',
  'ferdin-thumb.webp': '612eb353',
};

export function videoUrl(file) {
  const url = new URL(`../../assets/book/videos/${file}`, import.meta.url);
  if (revisions[file]) url.searchParams.set('v', revisions[file]);
  return url.href;
}

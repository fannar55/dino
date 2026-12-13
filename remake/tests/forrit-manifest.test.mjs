// The install prompt, app name and icons keep the surprise of the first chapter. Only the
// game page asks to be an app: the guest's page and the separate small games stay pages.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const pngSize = file => { const b = fs.readFileSync(file); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const jpegSize = file => {
  const b = fs.readFileSync(file);
  for (let i = 2; i < b.length - 9;) {
    if (b[i] !== 0xff) break;
    const marker = b[i + 1];
    const len = b.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    }
    i += 2 + len;
  }
  return [0, 0];
};

test('the installed app opens full screen with the book star and the short title', () => {
  const m = JSON.parse(fs.readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
  assert.deepEqual({ id: m.id, name: m.name, short_name: m.short_name, lang: m.lang, start_url: m.start_url, scope: m.scope,
    display: m.display, background_color: m.background_color, theme_color: m.theme_color },
  { id: '/remake/', name: 'Ævintýri Egills: Bók I', short_name: 'Ævintýri Egills', lang: 'is', start_url: '/remake/', scope: '/remake/',
    display: 'fullscreen', background_color: '#0b1936', theme_color: '#0b1936' });
  assert.doesNotMatch(JSON.stringify(m), /mos[ia]|risaeðl/i);
  assert.equal(m.orientation, undefined, 'the screen may turn');
  assert.deepEqual(m.icons.map(i => [i.src, i.sizes, i.purpose]), [
    ['assets/icons/stjarna-192.png', '192x192', 'any'], ['assets/icons/stjarna-512.png', '512x512', 'any'],
    ['assets/icons/stjarna-maskable-512.png', '512x512', 'maskable']]);
  for (const icon of m.icons) assert.deepEqual(pngSize(fileURLToPath(new URL(`../${icon.src}`, import.meta.url))), icon.sizes.split('x').map(Number));
  assert.deepEqual(pngSize(fileURLToPath(new URL('../assets/icons/stjarna-180.png', import.meta.url))), [180, 180]);
  assert.ok(typeof m.description === 'string' && m.description.length >= 20, 'manifest has a description for Richer Install UI');
  assert.ok(Array.isArray(m.screenshots) && m.screenshots.length >= 2, 'manifest has wide & narrow screenshots for Android Richer Install UI');
  const forms = new Set(m.screenshots.map(s => s.form_factor));
  assert.ok(forms.has('wide') && forms.has('narrow'), 'both wide and narrow screenshots present');
  for (const shot of m.screenshots) {
    const file = fileURLToPath(new URL(`../${shot.src}`, import.meta.url));
    const size = shot.type === 'image/png' ? pngSize(file) : jpegSize(file);
    assert.deepEqual(size, shot.sizes.split('x').map(Number), `${shot.src} matches ${shot.sizes}`);
  }
});

test('only the game page asks to be an app', () => {
  const page = name => fs.readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
  const index = page('index.html');
  assert.match(index, /<link rel="manifest" href="\.\/manifest\.webmanifest">/);
  assert.match(index, /<link rel="apple-touch-icon" href="\.\/assets\/icons\/stjarna-180\.png">/);
  assert.match(index, /<meta name="apple-mobile-web-app-title" content="Ævintýri Egills">/);
  assert.doesNotMatch(index, /href="data:,"/);
  for (const other of ['spil.html', 'sloedla-lab.html', 'minnisspil.html']) assert.doesNotMatch(page(other), /rel="manifest"/, other);
});

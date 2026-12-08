# The song in Ferðin til baka

`risaedlu-skogur.mp3`: "Risaeðlu-skógur".

Made by the game's owner with Suno on 2026-12-07, to his own lyrics. The ride back plays the recording unchanged: nothing in the
file is cut, mixed or re-encoded; only its level is set in the player (`level` in `song.json`, so it sounds as loud as
Stjörnuhátíðin's song). Its beat map (`song.json`) is measured from the file by `node remake/tools/ferdin-song.mjs --measure`.

Publishing: the owner confirmed on 2026-12-07 that his Suno plan allows publishing the song, in this open repository and on the
web ("Já, Suno-áskriftin leyfir birtingu").

`seventh-two.mp3`: the seventh star's last two tones (C6 and Ab6, 1046.5 and 1661.22 Hz, 4.15 s), the ride's very last sound.

Made by code on this machine, not recorded and not downloaded: `node remake/tools/hatid-lag/render.mjs --stef` renders the
festival's seventh star's motif (the pick in `tools/hatid-song.mjs`, `STEF_PICK`, whose whole motif is
`assets/audio/hatid/seventh.mp3`) and, by the same recipe, its last two notes alone as `<pick>-two.mp3`: struck glass-bell tones of
inharmonic partials with a long ring and a little echo. `node remake/tools/ferdin-song.mjs --seventh` copies that file here and writes
its notes and length into `song.json` (`seventh`). Nothing was sent to any outside service. Free to use with the game.

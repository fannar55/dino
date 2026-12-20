# Minningamyndir í Ferðinni til baka

Í ferðinni eru 22 rammar og 23 myndir. Fyrsti fundur Egils og Mosa víkur fyrir
kveðjunni á fjallinu í sama ramma. Myndirnar eru úr leiknum eftir uppfærslu
Stjörnuhátíðarinnar (`b4500f85`). Þær eru 800 × 600, WebP með gæðum 89.

Kaflarnir voru keyrðir í Chrome með `?chapter=<kafli>&<kafli>=pikk&t=0.1&quality=tablet`.
Tíminn er í sekúndum frá upphafi kaflans með sjálfvirkri spilun í 1/24 s skrefum.
Myndirnar sýna þrívíddarsenuna eina nema þegar kortasíðan er opin.
Úr 1254 × 752 mynd er tekinn 1002 × 752 rammi frá X í töflunni og efstu brún.
Kortið er skorið í 752 × 564 frá (104, 78). Fyrri mynd Mosa er spegluð svo
augun mætist í báðum skotum. Allar eru minnkaðar eða stækkaðar með Lanczos.

| Skrá | Kafli | Sek. | X | Myndefni |
|---|---|---:|---:|---|
| gramedla-1 | kafli6 | 352 | 231 | Egill og Mosi horfa á fífufræið á nefinu á Grameðlu. |
| gramedla-2 | kafli6 | 41 | 104 | Leiðin upp á fjallið teiknast þegar sungið er „Ég held á korti“. |
| gramedla-3 | kafli6 | 448 | 148 | Grameðla ber Egil upp úr skýjunum með Mosa í kvöldsólinni. |
| sloedla-1 | kafli5 | 341 | 56 | Slóeðla syngur í ljósunum á tjörninni. |
| sloedla-2 | kafli5 | 354 | 90 | Egill dansar með hljómsveitinni. |
| sloedla-3 | kafli5 | 411.62 | 136 | Tónstjarnan rís upp úr vatninu. |
| sporin-1 | kafli6 | 194 | 61 | Mosi finnur risaspor í þokunni. |
| sporin-2 | kafli6 | 208 | 88 | Sporið lýsist upp undir fótunum á Mosa. |
| flugedla-1 | kafli4 | 182.7 | 62 | Egill og Flugeðla fljúga á milli trjánna. |
| flugedla-2 | kafli4 | 130.6 | 163 | Vindstjarnan birtist við hvíta tréð. |
| flugedla-3 | kafli4 | 254 | 15 | Egill heldur fast í hnakkinn á leið inn gljúfrið. |
| thorsedla-1 | kafli3 | 182 | 14 | Minnsta ljósið og stærsti vinurinn. |
| thorsedla-2 | kafli3 | 235 | 0 | Horft fram á við af höfði Þórseðlu. |
| thorsedla-3 | kafli3 | 489 | 145 | Ljósflugurnar mynda stjörnu yfir Agli. |
| uggedla-1 | kafli2 | 52 | 157 | Glitrandi vatn í spori á Fenjaslóðinni. |
| uggedla-2 | kafli2 | 214 | 199 | Uggeðla grípur fisk við bakkann. |
| uggedla-3 | kafli2 | 286 | 86 | Uggeðla syndir með Egil yfir vatnið. Höfuðið á Mosa stendur upp úr. |
| kambedla-1 | kafli1 | 19 | 107 | Hjartað í rjóðrinu. Gullna umslagið fylgir ef Egill fann bréfið. |
| kambedla-2 | kafli1 | 290 | 64 | Egill hittir Kambeðlu í skóginum. |
| kambedla-3 | kafli1 | 352 | 36 | Plöturnar á baki Kambeðlu lýsa upp skóginn. |
| mosi-1 | kafli1 | 62 | 185 | Fyrsti fundur Egils og Mosa. |
| mosi-kvedja | hatid | 505 | 87 | Egill leggur hönd á snoppu Mosa. Seinni myndin í sama ramma. |
| allir-1 | hatid | 471 | 138 | Egill og vinirnir í lokastöðunni á Stjörnuhátíðinni. |

## Minnismerkin sex

Hvert merki er gert eftir nýrri viðmiðunarmynd í AssetHub með Tripo 3.5.
Í Blender voru tvöfaldir punktar sameinaðir, stefnur flata leiðréttar og
þykkt, efni og lýsing samræmd. Handritið vistar upprunalega líkanið og
unnu útgáfuna í sömu Blender-skrá. Leikurinn les aðeins 192 × 192 WebP
myndir með gegnsæjum bakgrunni. Sömu skrár birtast á korti bókarinnar
þegar allar sex kaflastjörnurnar og `story-complete` eru í vistuninni.

| Vinur | Merki | AssetHub | Þríhyrningar í frumgerð | Fyrstu 12 stafir SHA-256 á GLB |
|---|---|---|---:|---|
| Grameðla | spor | mesh_272363 | 99 730 | f7cc7019ba6f |
| Slóeðla | notur | mesh_272364 | 99 364 | 6d1c0072404e |
| Flugeðla | vaengur | mesh_272362 | 96 530 | 9a58bde501df |
| Þórseðla | ljosfluga | mesh_272366 | 99 658 | 9e3a2df00de5 |
| Uggeðla | fiskur | mesh_272365 | 98 248 | accd7116833f |
| Kambeðla | hjartatre | mesh_272367 | 99 296 | e4f047c69f6e |

Til að endurgera merki þarf eina GLB-skrá í `<mappa>/<merki>/original/`.
Keyrt úr `remake` með Blender 5.3 og FFmpeg, hér fyrir spor Grameðlu.
Úttakið `worked.blend`, `relief.json` og `relief.png` fer í möppu merkisins.

```sh
blender -b --factory-startup --python-exit-code 1 --python tools/blender-ferdin.py -- mappa spor
ffmpeg -i mappa/spor/relief.png -vf scale=192:192:flags=lanczos -c:v libwebp -q:v 91 assets/ferdin/merki-spor.webp
```

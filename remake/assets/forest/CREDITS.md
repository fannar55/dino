# Skógur Egils

The 19 original game props were made for Ævintýri Egills with AssetHub, one Nano Banana 2 Lite concept and one Tripo 3.5 mesh per item. The original GLBs stay in the local art archive. Each SHA-256 below identifies the unmodified AssetHub output. The source polygon count for bolur covers the selected log after separating three takes.

| Asset | AssetHub mesh | Source faces | Close | Mid | Far | GLB SHA-256 |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| almur | mesh_272252 | 99248 | 3150 | 964 | 238 | `8f06fcb66fa14810bf43e909e51c00cd49bb6ae3bc250577f24678ef92b448dd` |
| apaskott | mesh_272257 | 99496 | 3400 | 1198 | 308 | `a8181bed4a8e100875b158a44baf358883da0b70f2ecc2cab18633622c516eb2` |
| barr | mesh_272255 | 96114 | 3500 | 1164 | 294 | `bce362b684a3fe5defcd2ac4b84d35e972ad6fedf8bb4ae8952201b713e50a01` |
| blom | mesh_272268 | 99818 | 556 | 220 | 106 | `a48bd616bd8448b0f68d569119fa63bfe9a2d54cdb387c710936b87810fe6802` |
| bolur | mesh_272262 | 34258 | 850 | 306 | 156 | `629f4e00bbd4e9531686a882a90808657786ca1db816d397bf9f2b5ccbb6fc80` |
| burkni | mesh_272258 | 97824 | 1050 | 396 | 162 | `45823dcd840d105b1f93aa5fa06724a9c3d11732ffe965e3574accbf0423eeaa` |
| eik | mesh_272254 | 95436 | 3980 | 1160 | 287 | `ecb9a3cbed72e69b8fef270f1d3643145554339c5c59e618e4df0e793845de99` |
| fen | mesh_272256 | 99588 | 3798 | 1226 | 333 | `ba0658d91004135886bf9edc0b05e4a65a5af13608896a400eca38c6e84980cf` |
| hreidur | mesh_272270 | 98436 | 729 | 310 | 136 | `a0b40d8f403496bae334dbbbc536894e95f28e655cee6c59091887be4bd0b98a` |
| kantarella | mesh_272266 | 99956 | 484 | 210 | 94 | `0eb63c5379c1d64a17a1e38ce44f973b304c19e076941337880ed3c8b2501b70` |
| klettur | mesh_272263 | 97788 | 280 | 116 | 68 | `5812c80c4d86073d565b9ec92b7c428d2b02971adc1b078b71832a4cf93d732e` |
| lind | mesh_272253 | 99964 | 3598 | 1050 | 254 | `bedced913b505a5fc4b6106fca45205efe33c54869d3e21730c2834018bf7306` |
| myri | mesh_272259 | 99258 | 3550 | 1156 | 292 | `ecc83180e298a06d7a3bc51a3bc0e0384657975bfe1747c7006f0bd629b519c9` |
| raetur | mesh_272261 | 97970 | 680 | 232 | 118 | `09ad184a5db24b438b0b7473f3cab5acc8152c6bccc7f77c663ed1522cfcc5ec` |
| sagopalmi | mesh_272260 | 99530 | 1040 | 376 | 154 | `9c7c796a5f79e1ec1a3a725a86b0827ed1e13da10eb00f16b40f2abd1a295713` |
| steinar | mesh_272264 | 97396 | 316 | 126 | 78 | `acd1ce49289b3334115a0070480387a6d525ed8b3aabb0ea5ef79f1640690da1` |
| stubbur | mesh_272269 | 99876 | 896 | 320 | 138 | `17ec4b710df98916e674bf8a5a054a56983eb47a26afca3e4bf3a41165f6f6c5` |
| sveppir | mesh_272265 | 97880 | 496 | 202 | 90 | `58edeba29b77b850e4490970396baa5118a029917935305226e9bb2b1737989d` |
| vatnalilja | mesh_272267 | 99922 | 346 | 138 | 64 | `0bac486928d6ae8bcb0f2851bde8f5233fc1c7c2747e3bfe0e16fb91b1c96711` |

## Rebuild

Place the original files in `<art>/<name>/original/*.glb`. From the remake directory, run the following with Blender 5.3 and Node.

```sh
blender -b --factory-startup --python-exit-code 1 --python tools/blender-forest.py -- <art>
blender -b --factory-startup --python-exit-code 1 --python tools/blender-forest-levels.py -- <art> <levels>
blender -b --factory-startup --python-exit-code 1 --python tools/export-forest.py -- <art> --levels <levels>
node tools/quantize-glb.mjs <levels>/forest-raw.glb assets/forest/skogur.glb
```

The first step writes the individual worked.blend files and forest.json records. The second remakes the mid and far levels of the seven trees in a folder of their own (`<levels>/<name>.blend`): a closed, smooth skin round the original's leaves and plain tubes along its trunk and branches, fitted to the close level as seen from 44 sides. The table has the triangles in the finished file. The export collects vertex colour, positions and normals from the three levels. The final GLB has no images. The game applies lighting, wind and touch reactions in the shared forest batches. Its far cards come from these trees in places that use cards.

For a matched opening shot use `?chapter=kafli1&t=19.5&quality=tablet`. Append `&wood=original` for the generated forest, `&wood=leaves` for just the broadleaf trees, or `&wood=trees` for all tree species. The default enables the complete set. Failed loads fall back to the generated forest.

## Halló, bátur!

The chapter 2 set was made with AssetHub and Tripo 3.5. Each row represents one concept image and one original mesh. The first eight share a texture-free GLB. The four animals keep a small colour map and their own poses. The passenger uses the existing froskur model with two gold spots applied at runtime.

| Asset | AssetHub mesh | Source faces | Close | Mid | Far | GLB SHA-256 |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| elfting | mesh_272273 | 94862 | 530 | 219 | 66 | `426dea6664050dead618df722c32d5fc3f18ffd4558cb11b4b80d09ef154d5cb` |
| dunkefli | mesh_272275 | 98746 | 390 | 219 | 66 | `e9da0aa25f6cf0e549ef34ff275958a7b95a1913cdd9900c80e1187c730a17fd` |
| stor | mesh_272274 | 99346 | 210 | 121 | 56 | `dc4b4dec0e76b51becd4b2d217cb27917cc9e0ab32b9f13f4174050b5b7cabd9` |
| rekavidur | mesh_272279 | 99652 | 880 | 316 | 134 | `9845fe82c6b36bb0eca5191dad0128c2919b34c578f1e7089569cac83b3f4d45` |
| sker | mesh_272278 | 99568 | 326 | 132 | 66 | `824f293728c5b377c441a279eceb4844fd0cdd8c9a5b422150e7f7376c0da8cf` |
| hallatre | mesh_272277 | 95136 | 2480 | 914 | 288 | `f755a18c9cf1e75abfe086f527ec7f794bc3d331433c7af6a8844adb384d8530` |
| thufa | mesh_272276 | 99486 | 446 | 182 | 82 | `34126c03480e20763a6b03071ef09613a232fd02f2426f8704317adbd9f3ae9b` |
| kjarr | mesh_272281 | 98600 | 698 | 260 | 100 | `092a4e3be5e7ffba3b41f4666e20758a6cb9841a9c7679a3b9895192f48d0b89` |
| drekafluga | mesh_272280 | 99502 | 1260 | — | — | `e13185570284eeaae0b73e96c555fb9659d5bd56161dbe97d9502d03571a0401` |
| brunnklukka | mesh_272282 | 99922 | 880 | — | — | `eeb8cd3f57b12a730d8effd10e8149b6380a3d173fb9d2a4ea9f3e8214fbea49` |
| vatnalaesingi | mesh_272283 | 99924 | 914 | — | — | `6b8de51d7316235973376646f734342c456a71e22b70334178902f87ba96da59` |
| salamandra | mesh_272284 | 99984 | 1290 | — | — | `84dfc3d8c322d95543203cb5f19e87ec2ff34faf44d4f49cfbe0419c5554c587` |

### Rebuild the wetland

Use the same archive layout as above, with ART set to the folder containing the twelve asset directories. The scripts save a worked.blend for each source. The animal bake uses Cycles.

```sh
banks="elfting dunkefli stor rekavidur sker hallatre thufa kjarr"
animals="drekafluga brunnklukka vatnalaesingi salamandra"
blender -b --factory-startup --python-exit-code 1 --python tools/blender-forest.py -- "$ART" $banks
blender -b --factory-startup --python-exit-code 1 --python tools/export-forest.py -- "$ART" $banks
node tools/quantize-glb.mjs "$ART/forest-raw.glb" assets/forest/fenid.glb
blender -b --factory-startup --python-exit-code 1 --python tools/blender-fen-animals.py -- "$ART" $animals
for animal in $animals
do
  node tools/quantize-glb.mjs "$ART/$animal/animal-raw.glb" "assets/critters/$animal.glb"
done
```

For the first sail, the lily and the passenger use `?chapter=kafli2&quality=tablet&t=129.5`, `t=155.1` and `t=301` respectively.

## Þórseðla og minnsta ljósið

The six chapter 3 originals each use one AssetHub concept and one Tripo 3.5 mesh. Counts are Blender triangles before packing. The hash identifies the original GLB.

| Asset | AssetHub mesh | Source faces | Close | Mid | Far | GLB SHA-256 |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| ljosfluga | mesh_272322 | 97282 | 3688 | — | — | `ab478439621d8d53ac4c9431ea707e6de29584bbacf071cbc68c9d84ccb5d322` |
| risarot | mesh_272323 | 99674 | 3690 | 1330 | 490 | `c44a7f27706fd4856d93266af6edc2e16fa81b46d5dbb5c338d0664778dc8d78` |
| felublad | mesh_272324 | 97300 | 1280 | 590 | 210 | `ddd3c00a1c57959bebfd924b1b9c8f42193c04afd21e372f3203a657db4a700f` |
| mosagrein | mesh_272325 | 96352 | 1980 | 874 | 336 | `6e39bb1aa1962c505a36e2ff69edf32e4bb8927e3f907b54a8e835232327ba02` |
| risakrona | mesh_272326 | 95246 | 4050 | 1450 | 530 | `9250cfe70d5ec196e48ee40e7c96ed65d02573c8d507c8a00fd73e23e0d8a35f` |
| hvitratre | mesh_272327 | 97834 | 1889 | 743 | 283 | `faf61e344fd5281ce951550057a94a48126e2089bc10497a0914e2169684e72e` |

The sleeping calf is a new pose and eye treatment of `assets/memory/triceratops-baby.glb`, reduced from 25222 to 2389, 929 and 359 triangles. The nest, lilies, wetland plants, frog and butterfly come from the game library. The firefly has two independent wing poses. The other lights share a single instanced mesh. The white perch has a separate file so the flight can use it without downloading the chapter 3 valley.

### Rebuild the valley

Run from `remake` with ART pointing to the six original asset directories. The scripts also save the individual Blender files and an editable collection with all four leaf shapes. The game makes these shapes from one shared mesh and applies the bend on touch.

```sh
valley="felublad mosagrein risarot risakrona ungi"
blender -b --factory-startup --python-exit-code 1 --python tools/blender-forest.py -- "$ART" $valley hvitratre
blender -b --factory-startup --python-exit-code 1 --python tools/export-forest.py -- "$ART" $valley
node tools/quantize-glb.mjs "$ART/forest-raw.glb" assets/forest/thokudalur.glb
blender -b --factory-startup --python-exit-code 1 --python tools/export-forest.py -- "$ART" hvitratre
node tools/quantize-glb.mjs "$ART/forest-raw.glb" assets/forest/hvitratre.glb
blender -b --factory-startup --python-exit-code 1 --python tools/blender-fen-animals.py -- "$ART" ljosfluga
node tools/quantize-glb.mjs "$ART/ljosfluga/animal-raw.glb" assets/critters/ljosfluga.glb
blender -b --factory-startup --python-exit-code 1 --python tools/blender-thorsedla-eyes.py -- "$ART"
blender -b --factory-startup --python-exit-code 1 --python tools/blender-valley.py -- "$ART"
```

Check `?chapter=kafli3&quality=tablet&t=166` for the wet wing, `t=312` for the trees, `t=398.5` for the horn, `t=488.8` for the last light, and `t=543` for the white tree. The same perch is visible in `?chapter=kafli4&quality=tablet&t=53`.

## Hærra en skýin

Six original AssetHub references and Tripo 3.5 meshes for Árdalurinn, shared by chapter 4 and its book screening, Vængir yfir dalnum. Each has three painted levels in `ardalur.glb`. The nesting ledge has its pivot at the feet in the middle of the nest, the back embedded into the wall and the rim lowered for the launch. The bank's roots are narrowed behind the animals.

| Model | AssetHub | Source faces | Near | Mid | Far | Source GLB SHA-256 |
|---|---|---:|---:|---:|---:|---|
| studlar | mesh_272337 | 96274 | 1120 | 448 | 154 | `de5c71e3accea654620a174de1c62a9e7cd61a9411c4709209aacfd45fd6bdb3` |
| fossbrun | mesh_272338 | 99914 | 1150 | 428 | 172 | `955847fb930cc309fd45ccb75eab050c51d81509db9a676ad3d9d6824be39c16` |
| sylla | mesh_272339 | 99130 | 3540 | 1010 | 332 | `d11056bfe23873a9938c3c27389f74036093577a64c65496c7eb370d8ab99e1b` |
| arbakki | mesh_272340 | 99692 | 1189 | 479 | 176 | `4c7c5a99ae17bdb58751c5a5012030ccabd64e1901219bcb360a66ef1aee55fe` |
| vindtre | mesh_272341 | 99500 | 2840 | 1090 | 346 | `5dc448f5e6dfe4e04e7b26dd0d0d63f2f7beb7e1c12e8e31b943b3ecfe0c96ef` |
| engitoppur | mesh_272342 | 99884 | 1170 | 442 | 160 | `f85f665f72637a4d556a4395a06bb7e1920ce02baecf5529047a698a4fc5ec69` |

The songbird `arflug.glb` is a Blender adaptation of the game's `fugl.glb`. Its broader wings reuse the existing texture and fold back to the original seated shape.

```sh
flight="sylla studlar fossbrun arbakki vindtre engitoppur"
blender -b --factory-startup --python-exit-code 1 --python tools/blender-forest.py -- "$ART" $flight
blender -b --factory-startup --python-exit-code 1 --python tools/export-forest.py -- "$ART" $flight
node tools/quantize-glb.mjs "$ART/forest-raw.glb" assets/forest/ardalur.glb
blender -b --factory-startup --python-exit-code 1 --python tools/blender-flight-bird.py -- "$ART"
```

Check `?chapter=kafli4&quality=tablet&t=186` for the canopy, `t=210` for the riverbank, `t=262` for the nest, `t=276` for the little flier, `t=282` for the waterfall lip, `t=306` for the meadow and `t=366` for the reunion.

## Hvar er lagið mitt? — songtjorn.glb

Six original AssetHub image and Tripo 3.5 mesh pairs. Blender centres the record on its spindle, levels the playing surfaces and fits the flower to its waterline. The chapter, the concert and Tjörnin mín share the same vertex colours and three levels per object.

| Model | AssetHub | Source triangles | Near | Mid | Far | Source SHA-256 |
|---|---|---:|---:|---:|---:|---|
| snunblad | mesh_272344 | 98074 | 2480 | 810 | 260 | `1ea080268b60320f6c1985e075fd707bcb38993415bfeb60cc364bc63d491305` |
| froskalilja | mesh_272345 | 97498 | 1539 | 587 | 183 | `4e8dae844bdd6b386ebd0186eba6183fbe364215c1c8f7f8ded60d5b05c86dcd` |
| taktdrumbur | mesh_272343 | 99578 | 1610 | 690 | 224 | `4a6c7248af7b37652e967d7b4baa7b22f636f49449466df9dd037fd834769960` |
| songblom | mesh_272346 | 97364 | 1490 | 510 | 210 | `9ffcb49409f6fe3b3d0e3d99687aaa4dc27bc2f05da02766ce824d005cc693c8` |
| skjaldbokusker | mesh_272348 | 99364 | 969 | 391 | 156 | `9c8df639c559cb5dbeee3af6fb77602022cb911f45ad6307fd6a23e636b3a450` |
| bogasef | mesh_272347 | 99878 | 1870 | 724 | 296 | `45dcae447d6bc4f8ff9d42434996aebb6b79a6e293ba24f3098b5ef2dfacd0af` |

```sh
pond="snunblad froskalilja taktdrumbur songblom skjaldbokusker bogasef"
blender -b --factory-startup --python-exit-code 1 --python tools/blender-forest.py -- "$ART" $pond
blender -b --factory-startup --python-exit-code 1 --python tools/export-forest.py -- "$ART" $pond
node tools/quantize-glb.mjs "$ART/forest-raw.glb" assets/forest/songtjorn.glb
```

## Þar sem sporin enda — fjall.glb

Six original AssetHub image and Tripo 3.5 model pairs. Blender levels both stone seats before sampling the paint, anchors the birch and cottongrass at their feet and reserves part of each cushion's triangle budget for five-petalled flowers. The pass also forms the distant skyline. The ford reuses the waterfall from ardalur.glb and the farewell reuses the song flower from songtjorn.glb.

| Model | AssetHub | Source triangles | Near | Mid | Far | Source SHA-256 |
|---|---|---:|---:|---:|---:|---|
| fifa | mesh_272353 | 98064 | 970 | 326 | 132 | `1eccaa47324040819ccb4ce11ef6d9df13d5b7ffeaaa2500231b9a2f7dd4253d` |
| fjallabirki | mesh_272351 | 99980 | 2280 | 842 | 296 | `d6712c5849ee0876f9f4e650c5ea1d0653fb48bb0f2024636a035cba006c5bf3` |
| froskasteinn | mesh_272350 | 98370 | 430 | 164 | 72 | `7a5bdb3e1237e58e69912f9c5c5eb7e736de85cd128f8eaa1ec9fbc3e7a4e803` |
| lambagras | mesh_272354 | 95900 | 1180 | 397 | 148 | `40fc789562afca06f8e96dd99467ff4eaf79d33811dc56a866f670fe5ab49376` |
| skard | mesh_272352 | 97028 | 1230 | 430 | 138 | `f704d47ae8490d5e3bd488a9ba34c19a855eb618f51860efb6e2a6d5f5c7fa5f` |
| stikla | mesh_272349 | 98104 | 704 | 338 | 126 | `7d458b92b9e5428d4a1a45366aac9c8275518b5ef9ade428de042c59cee6f2fb` |

```sh
mountain="fifa fjallabirki froskasteinn lambagras skard stikla"
blender -b --factory-startup --python-exit-code 1 --python tools/blender-forest.py -- "$ART" $mountain
blender -b --factory-startup --python-exit-code 1 --python tools/export-forest.py -- "$ART" $mountain
node tools/quantize-glb.mjs "$ART/forest-raw.glb" assets/forest/fjall.glb
```

Check `?chapter=kafli6&kafli6=pikk&quality=tablet&t=112` for the little flier at the river. Use `t=133` for the path, `t=217` for the tracks, `t=352` for the seed, `t=427` for the pass and `t=464` for Mosi on the summit.

## Stjörnuhátíðin — hatid.glb

Six new Tripo 3.5 meshes from AssetHub, five new concepts and the chapter six cottongrass reference. The second cottongrass mesh (mesh_272356) supplied the top tuft for the lamp. Blender isolates it, shapes it into a curved petal and places five copies around the lens. The original download is named 001-sjounda.glb in the blomaljos folder. The actual star is mesh_272361 in its own folder.

| Model | AssetHub | Source triangles | Near | Mid | Far | Source SHA-256 |
|---|---|---:|---:|---:|---:|---|
| vaengbord | mesh_272357 | 96886 | 1370 | 738 | 300 | `8481cd75cb6fbacdc57aa44b6adad0d8cb85a5a1f84f6d23b43a7ec309ebc650` |
| kudungur | mesh_272358 | 98398 | 1310 | 626 | 292 | `7e07ecc3fd82a1a862d82d9729e3dbe0ca86401aab11a42ba5aa518601dbbc6b` |
| blomaljos | mesh_272356 | 98304 | 160 | 110 | 60 | `596748fe5495e9aade7757aeac6088697e42fdda178d9ee111e04e325eeef716` |
| stjornustudull | mesh_272359 | 99428 | 910 | 386 | 168 | `20b8aa6b52aea375d20353478e86b978d115b6249a62128afc1167a8042102e9` |
| glostjarna | mesh_272360 | 98374 | 570 | 190 | 86 | `026c078e737200788e9d159e6e39a284898b29c71b4b938849423290f8d9f19f` |
| sjounda | mesh_272361 | 99612 | 862 | 436 | 192 | `c08bb4447967c87ebd793b4e1f26fe96cdf099c4144f6081aacde1e0607a4942` |

```sh
festival="vaengbord kudungur blomaljos stjornustudull glostjarna sjounda"
blender -b --factory-startup --python-exit-code 1 --python tools/blender-forest.py -- "$ART" $festival
blender -b --factory-startup --python-exit-code 1 --python tools/export-forest.py -- "$ART" $festival
node tools/quantize-glb.mjs "$ART/forest-raw.glb" assets/forest/hatid.glb
```

Check `?chapter=hatid&hatid=pikk&quality=tablet&t=205` for the first flower. Use `t=219` for the lights, `t=258.2` for the scratch, `t=328` for the pillars, `t=382.5` for the seed, `t=505` for the farewell and `t=520` for the star. The replay, music room and opening of the ride share the summit. The original star sprite carries the song home.

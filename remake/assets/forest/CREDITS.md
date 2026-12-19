# Skógur Egils

The 19 original game props were made for Ævintýri Egills with AssetHub, one Nano Banana 2 Lite concept and one Tripo 3.5 mesh per item. The original GLBs stay in the local art archive. Each SHA-256 below identifies the unmodified AssetHub output. The source polygon count for bolur covers the selected log after separating three takes.

| Asset | AssetHub mesh | Source faces | Close | Mid | Far | GLB SHA-256 |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| almur | mesh_272252 | 99248 | 3150 | 970 | 238 | `8f06fcb66fa14810bf43e909e51c00cd49bb6ae3bc250577f24678ef92b448dd` |
| apaskott | mesh_272257 | 99496 | 3400 | 1200 | 310 | `a8181bed4a8e100875b158a44baf358883da0b70f2ecc2cab18633622c516eb2` |
| barr | mesh_272255 | 96114 | 3500 | 1200 | 296 | `bce362b684a3fe5defcd2ac4b84d35e972ad6fedf8bb4ae8952201b713e50a01` |
| blom | mesh_272268 | 99818 | 556 | 220 | 106 | `a48bd616bd8448b0f68d569119fa63bfe9a2d54cdb387c710936b87810fe6802` |
| bolur | mesh_272262 | 34258 | 850 | 306 | 156 | `629f4e00bbd4e9531686a882a90808657786ca1db816d397bf9f2b5ccbb6fc80` |
| burkni | mesh_272258 | 97824 | 1050 | 396 | 162 | `45823dcd840d105b1f93aa5fa06724a9c3d11732ffe965e3574accbf0423eeaa` |
| eik | mesh_272254 | 95436 | 3980 | 1180 | 288 | `ecb9a3cbed72e69b8fef270f1d3643145554339c5c59e618e4df0e793845de99` |
| fen | mesh_272256 | 99588 | 3798 | 1230 | 338 | `ba0658d91004135886bf9edc0b05e4a65a5af13608896a400eca38c6e84980cf` |
| hreidur | mesh_272270 | 98436 | 729 | 310 | 136 | `a0b40d8f403496bae334dbbbc536894e95f28e655cee6c59091887be4bd0b98a` |
| kantarella | mesh_272266 | 99956 | 484 | 210 | 94 | `0eb63c5379c1d64a17a1e38ce44f973b304c19e076941337880ed3c8b2501b70` |
| klettur | mesh_272263 | 97788 | 280 | 116 | 68 | `5812c80c4d86073d565b9ec92b7c428d2b02971adc1b078b71832a4cf93d732e` |
| lind | mesh_272253 | 99964 | 3598 | 1050 | 254 | `bedced913b505a5fc4b6106fca45205efe33c54869d3e21730c2834018bf7306` |
| myri | mesh_272259 | 99258 | 3550 | 1180 | 292 | `ecc83180e298a06d7a3bc51a3bc0e0384657975bfe1747c7006f0bd629b519c9` |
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
blender -b --factory-startup --python-exit-code 1 --python tools/export-forest.py -- <art>
node tools/quantize-glb.mjs <art>/forest-raw.glb assets/forest/skogur.glb
```

The first step writes the individual worked.blend files and forest.json records. The export collects vertex colour, positions and normals from the three levels. The final GLB has no images. The game applies lighting, wind and touch reactions in the shared forest batches. Its far cards come from these trees in places that use cards.

For a matched opening shot use `?chapter=kafli1&t=19.5&quality=tablet`. Append `&wood=original` for the generated forest, `&wood=leaves` for just the broadleaf trees, or `&wood=trees` for all tree species. The default enables the complete set. Failed loads fall back to the generated forest.

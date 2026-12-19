# Egill's forest and lake

The owner commissioned all three props in AssetHub, with one Nano Banana 2 Lite concept and one Tripo 3.5 mesh each.
The hashes refer to the unmodified GLBs.

| File | Mesh | SHA-256 |
| --- | --- | --- |
| `runni.glb` | 272181 | `1309aadd262a4ceacd1a834f1dae1d219a0fe7d5c0b73c9fa51156ecc4071fd3` |
| `karfa.glb` | 272178 | `b82a09eab9b1f579bf8e1524362ae5580aadb0c07480314625d264036f2b4793` |
| `hjartatre.glb` | 272180 | `60fb0d3c3490395be697fc22f9b36b7cfe231d3b9b7f2f2d83b9b3db398cb8c9` |

Run `node remake/tools/prep-critter.mjs --kind <name> <source.glb> remake/assets/props/<name>.glb` with Blender 5.3.
The game aligns the heart opening with the standing tree, adds the letter, and places the fruit separately so it can be picked.
The basket's knot faces +Z in the file and turns towards Egill's forward direction in the game.

# Critters: where they come from

- `smaedla.glb`, the small lizard (smáeðla) of chapter 4's flight: the owner's own model, made by him in Tripo3D
  (`smaedla-tripo-v1.glb`, 2026-11-05), with his shape and paint. `remake/tools/prep-crowd.mjs` made it lighter and moving
  (a near and a far level, its paint baked to 512 px, a skeleton from `remake/tools/crowd-rigs/smaedla.json` and the clips
  run, idle, drink and look frozen into morph targets); nothing in it was drawn or modelled by anyone else.
- `grasbitur.glb`, the grazer (grasbítur) of chapter 4's flight: the owner's own model, made by him in Tripo3D
  (`grasbitur-tripo-v1.glb`, 2026-11-06), with his shape and paint. `remake/tools/prep-crowd.mjs` made it lighter and moving
  (a near and a far level, its paint baked to 512 px, a skeleton from `remake/tools/crowd-rigs/grasbitur.json` and the clips
  walk, trot, graze and look frozen into morph targets); nothing in it was drawn or modelled by anyone else.
- `flugdyr.glb`, the flyer (flugdýr) of chapter 4's flight: the owner's own model, made by him in Tripo3D
  (`flugdyr-tripo-v1.glb`, 2026-11-06), with his shape and paint. `remake/tools/prep-crowd.mjs` made it lighter and moving
  (a near and a far level, its paint baked to 512 px, a skeleton from `remake/tools/crowd-rigs/flugdyr.json` that lays his
  hanging wings flat in flight, and the clips flap, glide and perch frozen into morph targets); nothing in it was drawn or
  modelled by anyone else.
- `butterfly.glb`: see `butterfly-source.json`.
- `gullfiskur.glb` is Uggeðla's golden fish. The original concept was generated with Nano Banana 2 Lite
  and modelled with Tripo 3.5 in the owner's AssetHub workspace (mesh 272176, 2026-12-19).
  The source GLB has SHA-256 `98fd057abf61b69baefe6b55b32a5d0465d8a7a45022459944b04573babaa7db`.
  Rebuild with `node remake/tools/prep-critter.mjs --kind gullfiskur <source.glb> remake/assets/critters/gullfiskur.glb`.
  Blender aligns the snout with +X and bakes a shared 512 px texture for the near and far meshes.
  Drive the `flex` shape key between 0 and 1, with the tail centred at 0.5.
- `aborri.glb` and `bleikja.glb` are the striped perch and spotted Arctic char of Uggeðla's lake.
  Their concepts were made with Nano Banana 2 Lite and the meshes with Tripo 3.5 in the owner's AssetHub workspace.
  The perch is mesh 272177, source GLB SHA-256 `2e716452ef8d76e6546f1b722774f76538cfd7af1748b8e1da210543b7c3c9f2`.
  The char is mesh 272179, source GLB SHA-256 `fa536f8bd0dfd0701f791eb0ba856915a79366bcf1c4472e85e38a7c3867fc60`.
  Use the goldfish command above with `aborri` or `bleikja` for both the kind and the output filename.
  The two distances share the 30 cm swim rig, the jaw grip, the tail stroke and one texture per species.

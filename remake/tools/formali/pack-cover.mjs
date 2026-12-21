// node remake/tools/formali/pack-cover.mjs <art root>
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const art=path.resolve(process.argv[2]);
const folder=fileURLToPath(new URL('../../assets/byrjun/', import.meta.url));
const pack=fileURLToPath(new URL('../quantize-glb.mjs', import.meta.url));
fs.mkdirSync(folder,{recursive:true});
const rows=[];
for(const name of ['stjornudyr','birkibogi','grenitre','ljosker','bokarhorn','bokarband']){
  const base=path.join(art,name);
  const read=id=>JSON.parse(fs.readFileSync(path.join(base,id+'.json')));
  const result=read('bake');
  const source=read('mesh-result').assetId;
  const dest=path.join(folder,name+'.glb');
  execFileSync(process.execPath,[pack,path.join(base,'small.glb'),dest]);
  const bytes=fs.statSync(dest).size;
  rows.push([name,source,result.original,result.triangles,bytes,result.source]);
  console.log(name,result.triangles,bytes);
}
const header=`# Bókin man eftir Agli

Six original game models from AssetHub, one Nano Banana 2 Lite concept and one Tripo 3.5 model per prop.
Source GLBs, concepts and editable Blender scenes stay in the local art archive.

Run Blender 5.3 in background mode with tools/formali/blender-cover.py and the archive directory after --.
Then run node remake/tools/formali/pack-cover.mjs with the same directory.

| Model | Source | Faces | Game triangles | Bytes | Original SHA-256 |
| --- | --- | ---: | ---: | ---: | --- |
`;
fs.writeFileSync(path.join(folder,'CREDITS.md'),header+rows.map(row=>'| '+row.join(' | ')+' |').join('\n')+'\n');

// Produce a standalone, dependency-free static deployment bundle from the app build.
import {readFile,writeFile,mkdir,readdir,mkdtemp} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {spawnSync,execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {deflateRawSync,crc32} from 'node:zlib';
const root=fileURLToPath(new URL('../',import.meta.url));
await mkdir(path.join(root,'.cache'),{recursive:true});
const build=await mkdtemp(path.join(root,'.cache','self-host-build-'));
const result=spawnSync(process.execPath,[path.join(root,'scripts/run.mjs'),'build','--out',build],{cwd:root,stdio:'inherit'});
if(result.error)throw result.error;if(result.status!==0)process.exit(result.status??1);
const pkg=JSON.parse(await readFile(path.join(root,'package.json'),'utf8'));
const hash=b=>createHash('sha256').update(b).digest('hex');
const files=[];
async function collect(dir,prefix){
 for(const entry of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name,'en'))){
  const source=path.join(dir,entry.name),name=prefix+entry.name;
  if(entry.isSymbolicLink())throw Error('Deployment must not contain symbolic links: '+name);
  if(entry.isDirectory())await collect(source,name+'/');
  else if(entry.isFile())files.push({name,data:await readFile(source)});
 }
}
await collect(build,'www/');
for(const required of ['index.html','app.js','vendor/blockly_compressed.js','en/index.html','en/app.js','LICENSE.txt','credits.html','samples/catalog.json','sample-manager.js'])if(!files.some(f=>f.name==='www/'+required))throw Error('Missing deployment asset: '+required);
if((await readFile(path.join(build,'edition.js'),'utf8')).includes('true'))throw Error('A debug build must not be packaged for deployment.');
for(const [source,name] of [
 ['docs/SAMPLE-MANAGEMENT.md','SAMPLE-MANAGEMENT.md'],['docs/SELF-HOSTING.md','README.md'],['docs/SELF-HOSTING-CHECKLIST.md','CHECKLIST.md'],
 ['LICENSE.txt','LICENSE.txt'],['THIRD_PARTY.md','THIRD_PARTY.md'],
 ['deploy/templates/Caddyfile','Caddyfile'],['deploy/templates/compose.yaml','compose.yaml'],
 ['deploy/templates/.env.example','.env.example'],['deploy/templates/nginx.conf.example','nginx.conf.example'],
 ['deploy/preview.mjs','preview.mjs']
])files.push({name,data:await readFile(path.join(root,source))});
let sourceCommit;try{sourceCommit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();}catch{sourceCommit='source-archive';}
files.push({name:'BUILD-INFO.json',data:Buffer.from(JSON.stringify({application:'SPIKE Block Lab',appVersion:pkg.version,applicationSnapshotCommit:sourceCommit,repository:'https://github.com/davinichi/spike-block-lab',mode:'public classroom',deployment:'static www; no Sites account, secrets or database required'},null,2)+'\n')});
files.sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
files.push({name:'SHA256SUMS',data:Buffer.from(files.map(f=>`${hash(f.data)}  ${f.name}`).join('\n')+'\n')});
// Standard ZIP / deflate, with fixed timestamps for reproducible archives.
const chunks=[],directory=[];let offset=0;
for(const {name,data} of files){
 const encoded=Buffer.from(name),packed=deflateRawSync(data,{level:9}),crc=crc32(data),header=Buffer.alloc(30),central=Buffer.alloc(46);
 header.writeUInt32LE(0x04034b50);header.writeUInt16LE(20,4);header.writeUInt16LE(0x800,6);header.writeUInt16LE(8,8);header.writeUInt16LE(33,12);
 header.writeUInt32LE(crc,14);header.writeUInt32LE(packed.length,18);header.writeUInt32LE(data.length,22);header.writeUInt16LE(encoded.length,26);
 central.writeUInt32LE(0x02014b50);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);central.writeUInt16LE(0x800,8);central.writeUInt16LE(8,10);central.writeUInt16LE(33,14);
 central.writeUInt32LE(crc,16);central.writeUInt32LE(packed.length,20);central.writeUInt32LE(data.length,24);central.writeUInt16LE(encoded.length,28);central.writeUInt32LE(offset,42);
 chunks.push(header,encoded,packed);directory.push(central,encoded);offset+=header.length+encoded.length+packed.length;
}
const tail=Buffer.alloc(22),dir=Buffer.concat(directory);tail.writeUInt32LE(0x06054b50);tail.writeUInt16LE(files.length,8);tail.writeUInt16LE(files.length,10);tail.writeUInt32LE(dir.length,12);tail.writeUInt32LE(offset,16);
const zip=Buffer.concat([...chunks,dir,tail]),out=path.join(root,'deploy/releases');await mkdir(out,{recursive:true});
const name=`spike-block-lab-v${pkg.version}-self-host.zip`;
await writeFile(path.join(out,name),zip);await writeFile(path.join(out,name+'.sha256'),`${hash(zip)}  ${name}\n`);
console.log(`Packaged ${files.length} files: deploy/releases/${name} (${zip.length} bytes)`);

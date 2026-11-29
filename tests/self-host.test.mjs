// Integration checks use Python's independent ZIP reader, then serve the extracted
// package without node_modules or the source checkout in its document root.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdir,mkdtemp} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync,spawn} from 'node:child_process';
import {once} from 'node:events';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('../',import.meta.url));
const pkg=JSON.parse(await readFile(path.join(root,'package.json'),'utf8'));
const archive=path.join(root,'deploy/releases',`spike-block-lab-v${pkg.version}-self-host.zip`);
const hash=b=>createHash('sha256').update(b).digest('hex');
const verify=String.raw`
import sys,zipfile,pathlib,hashlib,json
archive,target=map(pathlib.Path,sys.argv[1:])
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None
    names=z.namelist();assert len(names)==len(set(names))
    for name in names:
        p=pathlib.PurePosixPath(name)
        assert not p.is_absolute() and '..' not in p.parts and '\\' not in name
        assert '.git' not in p.parts and '.openai' not in p.parts and 'node_modules' not in p.parts
        assert name!='.env' and not name.endswith(('.spikelab','.ev3lab','.log'))
    expected={}
    for line in z.read('SHA256SUMS').decode().splitlines():
        sha,name=line.split('  ',1);expected[name]=sha
        assert hashlib.sha256(z.read(name)).hexdigest()==sha,name
    assert set(expected)==set(names)-{'SHA256SUMS'}
    for name in ['www/index.html','www/en/index.html','www/vendor/blockly_compressed.js','www/LICENSE.txt','www/vendor/LICENSE','README.md','CHECKLIST.md','Caddyfile','compose.yaml']:
        assert name in names,name
    assert 'educational' in z.read('LICENSE.txt').decode().lower()
    assert z.read('LICENSE.txt')==z.read('www/LICENSE.txt')
    assert 'DEBUG_EDITION=false' in z.read('www/edition.js').decode()
    z.extractall(target)
print(json.dumps({'files':expected,'version':json.loads((target/'BUILD-INFO.json').read_text())['appVersion']}))
`;
test('standalone ZIP, checksums, licenses and all HTTP assets work from a fresh extraction',async()=>{
 const content=await readFile(archive),checksum=await readFile(archive+'.sha256','utf8');assert.equal(checksum.split(' ')[0],hash(content));
 await mkdir(path.join(root,'.cache'),{recursive:true});const extracted=await mkdtemp(path.join(root,'.cache','self-host-'));
 const candidates=process.env.PYTHON?[[process.env.PYTHON,[]]]:process.platform==='win32'?[['py',['-3']],['python',[]],['python3',[]]]:[['python3',[]],['python',[]]];
 let result;for(const [exe,args] of candidates){result=spawnSync(exe,[...args,'-c',verify,archive,extracted],{encoding:'utf8',env:{...process.env,PYTHONUTF8:'1'}});if(!result.error&&result.status===0)break;}
 assert.equal(result.status,0,result.stderr||result.error?.message);const manifest=JSON.parse(result.stdout);assert.equal(manifest.version,pkg.version);
 const child=spawn(process.execPath,[path.join(extracted,'preview.mjs')],{cwd:extracted,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','pipe']});
 try{
  const address=await new Promise((resolve,reject)=>{let output='';const timer=setTimeout(()=>reject(Error('Preview did not start')),10000);child.on('error',reject);child.on('exit',code=>reject(Error('Preview exited '+code)));child.stdout.on('data',b=>{output+=b;const m=output.match(/http:\/\/127\.0\.0\.1:\d+\//);if(m){clearTimeout(timer);resolve(m[0]);}});});
  for(const [name,sha] of Object.entries(manifest.files).filter(([name])=>name.startsWith('www/'))){const response=await fetch(new URL(name.slice(4).split('/').map(encodeURIComponent).join('/'),address));assert.equal(response.status,200,name);assert.equal(hash(Buffer.from(await response.arrayBuffer())),sha,name);if(name.endsWith('.js'))assert.match(response.headers.get('content-type'),/javascript/);}
  for(const endpoint of ['','en/'])assert.equal((await fetch(new URL(endpoint,address))).status,200,endpoint);
  const missing=await fetch(new URL('missing-module.js',address));assert.equal(missing.status,404);assert.doesNotMatch(await missing.text(),/<!doctype/i);
  assert.equal((await fetch(new URL('app.js',address),{method:'HEAD'})).headers.get('cache-control'),'no-cache');
  assert.equal((await fetch(new URL('app.js',address),{method:'POST'})).status,405);
  assert.equal((await fetch(new URL('%2e%2e%2fLICENSE.txt',address))).status,404);
  assert.equal((await fetch(new URL('app.js',address))).headers.get('permissions-policy'),'bluetooth=(self), serial=(self)');
 }finally{const exited=once(child,'exit');child.kill();await exited;}
});

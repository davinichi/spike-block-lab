import {runtimeImports} from './tools/runtime-imports.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {JSDOM} from 'jsdom';
const source=readFileSync('startup.js','utf8'),app=readFileSync('app.js','utf8');
const pause=()=>new Promise(r=>setImmediate(r));
function harness({failAt,hang=false,retry=false,refreshFailure=false,lang='ja',stale=false,delayReady=false,manifestHang=false}={}){
 const dom=new JSDOM(`<html lang="${lang}"><body><section id="startupNotice"><strong id="startupTitle"></strong><p id="startupText"></p><div id="startupActions" hidden><button id="startupReload"></button><button id="startupBackup"></button></div></section><main><div id="blocklyDiv"><button id="edit">Edit</button></div></main></body></html>`,{url:'https://sbl.test/'});
 const storage=new Map([['spike-block-lab-v1','{"name":"既存作品","workspace":{"pythonNames":{"variables":{"v":"speed"}}}}']]),writes=[],loads=[],requests=[],downloads=[];let timeout;const location={href:'https://sbl.test/'+(retry?'?_sbl_reload=1':''),replace:url=>location.replaced=url};
 const entries=['style','script','module'].map((kind,i)=>({kind,label:['画面の準備','ブロックの準備','プログラムの読み込み'][i],labelEn:['Preparing the screen','Preparing blocks','Loading the program'][i],url:'assets/test/'+i+'.js',integrity:'sha384-test'}));
 dom.window.document.head.append=element=>{loads.push(element);if(hang)return;queueMicrotask(()=>{if(loads.length===failAt)element.onerror();else{if(element.type==='module'&&!delayReady)dom.window.SBLStartup.ready();element.onload();}});};
 dom.window.HTMLAnchorElement.prototype.click=function(){downloads.push({href:this.href,download:this.download});};
 const api={window:dom.window,document:dom.window.document,location,localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>writes.push([k,v]),clear:()=>writes.push('clear')},AbortController,console:{error(){},warn(){}},URL:class extends URL{static createObjectURL(){return 'blob:test';}static revokeObjectURL(){}},Blob,alert(){},setTimeout:(fn,ms)=>{if(ms===60000)timeout=fn;return 1;},clearTimeout(){},fetch:async(url,options)=>{requests.push({url,...options});if(manifestHang)return new Promise(()=>{});return {ok:url==='release.json'||!refreshFailure,json:async()=>({release:stale?'old':'test'}),arrayBuffer:async()=>new ArrayBuffer(0)};}};
 vm.runInNewContext(source.replace('__SBL_STARTUP_CONFIG__',JSON.stringify({release:'test',manifest:'release.json',entries,refresh:entries})),api);
 return {dom,storage,writes,loads,requests,downloads,location,timeout:()=>timeout(),api};
}
test('startup gates edits until ready; sequential assets have integrity; stored project is untouched',async()=>{
 const h=harness();assert.equal(h.dom.window.document.getElementById('blocklyDiv').inert,true);await pause();
 assert.equal(h.loads.length,3);assert.equal(h.dom.window.document.getElementById('startupNotice').hidden,true);assert.equal(h.dom.window.document.getElementById('blocklyDiv').inert,undefined);assert.deepEqual(h.writes,[]);assert.ok(h.loads.every(e=>e.integrity==='sha384-test'));h.dom.window.close();
});
test('resource failure stops startup, offers retry and raw recovery without overwriting',async()=>{
 const h=harness({failAt:2});await pause();assert.equal(h.loads.length,2);assert.equal(h.dom.window.SBLStartup.failed,true);assert.equal(h.dom.window.document.getElementById('startupActions').hidden,false);assert.match(h.dom.window.document.getElementById('startupText').textContent,/Wi-Fi/);
 h.dom.window.document.getElementById('startupBackup').click();assert.equal(h.downloads[0].download,'SBL-recovery.spikelab');h.dom.window.document.getElementById('startupReload').click();assert.match(h.location.replaced,/_sbl_reload=/);assert.deepEqual(h.writes,[]);h.dom.window.SBLStartup.ready();assert.equal(h.dom.window.document.getElementById('blocklyDiv').inert,true);h.dom.window.close();
});
test('timeout and startup exceptions show an actionable message; late readiness cannot unlock',async()=>{
 for(const mode of ['timeout','error','rejection']){
  const h=harness({hang:true});if(mode==='timeout')h.timeout();else if(mode==='error')h.dom.window.dispatchEvent(new h.dom.window.ErrorEvent('error',{message:'bad init',error:Error('bad init')}));else {const event=new h.dom.window.Event('unhandledrejection');event.reason=Error('bad init');h.dom.window.dispatchEvent(event);}
  assert.equal(h.dom.window.SBLStartup.failed,true);assert.match(h.dom.window.document.getElementById('startupText').textContent,/Ctrl＋Shift＋R/);assert.deepEqual(h.writes,[]);h.dom.window.close();
 }
});
test('retry starts assets immediately without mass refreshing modules or awaiting a manifest',async()=>{
 const h=harness({retry:true,manifestHang:true});await pause();assert.equal(h.loads.length,3);assert.equal(h.requests.length,1);assert.equal(h.dom.window.document.getElementById('startupNotice').hidden,true);assert.deepEqual(h.writes,[]);h.dom.window.close();
});

test('restoration failure propagates to startup instead of loading a default and autosaving',()=>{
 const a=app.indexOf("try{const saved=localStorage.getItem(STORAGE)");const b=app.indexOf('\ninstallLanguageSwitch',a);
 const original='{"name":"original"}';let restoreCalls=0,writes=0;
 assert.throws(()=>vm.runInNewContext(app.slice(a,b),{STORAGE:'spike-block-lab-v1',localStorage:{getItem:()=>original,setItem:()=>writes++},restore:()=>{restoreCalls++;throw Error('broken');},log(){}}),/作品を復元/);
 assert.equal(restoreCalls,1);assert.equal(writes,0);assert.match(app,/if\(loading\|\|!startupComplete\|\|window.SBLStartup\?\.failed\)return/);
});
test('Japanese and English deployment use one content release with valid integrity and canonical imports',()=>{
 const release=JSON.parse(readFileSync('dist/release.json','utf8')).release;
 for(const locale of ['','en/']){const html=readFileSync('dist/'+locale+'index.html','utf8');const match=html.match(/const config=(\{.*\}), en=/);assert.ok(match);const config=JSON.parse(match[1]);assert.equal(config.release,release);assert.doesNotMatch(html,/<script[^>]+src=/);for(const e of config.entries){const file=path.resolve('dist',locale,e.url);assert.ok(existsSync(file),file);assert.equal(e.integrity,'sha384-'+createHash('sha384').update(readFileSync(file)).digest('base64'));assert.ok(file.includes(release));}}
 const files=JSON.parse(readFileSync('dist/release.json','utf8')).files;
 for(const file of files.filter(n=>n.endsWith('.js')&&!n.startsWith('vendor/'))){const text=readFileSync('dist/assets/'+release+'/'+file,'utf8');for(const specifier of runtimeImports(text)){assert.ok(!specifier.includes('?'),file+' '+specifier);assert.ok(existsSync(path.resolve('dist/assets',release,path.dirname(file),specifier)),file+' '+specifier);}}
});

test('an update notice keeps the editor usable without automatic reload',async()=>{
 const h=harness({stale:true});await pause();assert.equal(h.loads.length,3);assert.equal(h.requests[0].cache,'no-store');assert.equal(h.dom.window.SBLStartup.failed,false);assert.equal(h.dom.window.document.getElementById('blocklyDiv').inert,undefined);assert.equal(h.dom.window.document.getElementById('startupNotice').dataset.state,'update');assert.equal(h.location.replaced,undefined);assert.deepEqual(h.writes,[]);h.dom.window.close();
});
test('startup failures show the failing phase and cannot overwrite existing work',async()=>{
 const h=harness({failAt:2});await pause();assert.match(h.dom.window.document.getElementById('startupText').textContent,/止まった段階：ブロックの準備/);assert.deepEqual(h.writes,[]);h.dom.window.close();
});
test('a restoration failure retains the restoration phase and recovery download',async()=>{
 const h=harness({delayReady:true});await pause();h.dom.window.SBLStartup.phase('保存した作品の復元','Restoring the saved project');h.dom.window.SBLStartup.fail(Error('bad data'));assert.match(h.dom.window.document.getElementById('startupText').textContent,/作品の復元/);h.dom.window.document.getElementById('startupBackup').click();assert.equal(h.downloads[0].download,'SBL-recovery.spikelab');assert.deepEqual(h.writes,[]);h.dom.window.close();
});
test('the preparation notice is in the editor and does not hide the whole screen',()=>{
 const html=readFileSync('dist/index.html','utf8');const dom=new JSDOM(html);assert.ok(dom.window.document.querySelector('.editor > #startupNotice'));assert.doesNotMatch(html,/visibility:hidden|body:has\(#startupNotice|#startupNotice\{position:fixed/);dom.window.close();
});

test('module load waits for asynchronous app readiness before unlocking',async()=>{
 const h=harness({delayReady:true});await pause();assert.equal(h.loads.length,3);assert.equal(h.dom.window.SBLStartup.failed,false);assert.equal(h.dom.window.document.getElementById('blocklyDiv').inert,true);h.dom.window.SBLStartup.ready();assert.equal(h.dom.window.document.getElementById('startupNotice').hidden,true);h.dom.window.close();
});

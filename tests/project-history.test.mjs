import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createProjectHistory,HISTORY_KEY,installProjectHistory} from './project-history.js';
import {JSDOM} from 'jsdom';
const work=(name='児童作品',value=1)=>({format:'spike-block-lab',version:1,name,language:'standard',workspace:{blocks:{languageVersion:0,blocks:[{type:'spike_start',fields:{value}}]},pythonNames:{variables:{v:'distance'}}}});
function fixture(){const map=new Map();let time=1000;const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};return {map,storage,history:createProjectHistory({storage,now:()=>time}),tick:()=>time+=61000};}
test('legacy autosave is untouched, replacement copies and English names survive a restart',()=>{
 const f=fixture(),p=work();f.map.set('spike-block-lab-v1',JSON.stringify(p));f.history.beforeReplace(p,'サンプルを開く前');
 p.workspace.blocks.blocks.length=0;
 const again=createProjectHistory({storage:f.storage});assert.equal(again.previous().project.name,'児童作品');assert.equal(again.previous().project.workspace.blocks.blocks.length,1);assert.equal(again.previous().project.workspace.pythonNames.variables.v,'distance');assert.equal(JSON.parse(f.map.get('spike-block-lab-v1')).name,'児童作品');
});
test('repeated unedited samples do not evict the pupil work, including after restart',()=>{
 const f=fixture();f.history.beforeReplace(work(),'sample');
 for(let i=0;i<40;i++){const sample=work('sample'+i);f.history.baseline(sample,true);const h=createProjectHistory({storage:f.storage});h.checkpoint(sample);h.beforeReplace(sample,'sample');}
 assert.equal(f.history.previous().project.name,'児童作品');assert.equal(f.history.list().length,1);
 const changed=work('sample39',9);f.history.beforeReplace(changed,'edited sample');assert.equal(f.history.previous().project.workspace.blocks.blocks[0].fields.value,9);
});
test('checkpoints are throttled and cannot evict replacement copies',()=>{
 const f=fixture();f.history.beforeReplace(work(),'replace');
 for(let i=0;i<30;i++){f.history.checkpoint(work('edit'+i));f.tick();}
 assert.equal(f.history.list().filter(e=>e.kind==='checkpoint').length,10);assert.equal(f.history.list().filter(e=>e.kind==='replacement').length,1);assert.equal(f.history.previous().project.name,'児童作品');
 f.history.checkpoint(work('latest'));f.history.checkpoint(work('too soon'));assert.ok(!f.history.list().some(e=>e.project.name==='too soon'));
});
test('corrupt history and full storage never overwrite old recovery data',()=>{
 const f=fixture();f.map.set(HISTORY_KEY,'broken');assert.throws(()=>f.history.beforeReplace(work(),'replace'));assert.equal(f.map.get(HISTORY_KEY),'broken');
 const h=createProjectHistory({storage:{getItem:()=>null,setItem:()=>{throw Error('quota');}}});assert.throws(()=>h.beforeReplace(work(),'replace'),/quota/);
});
test('history dialog restores a selected copy and exports it without changing it',()=>{
 const dom=new JSDOM('<button id="restorePrevious"></button><button id="openHistory"></button><dialog id="historyDialog"><p id="historyMessage"></p><ul id="historyList"></ul></dialog><button id="closeHistory"></button>');
 const d=dom.window.document;d.getElementById('historyDialog').showModal=()=>{};d.getElementById('historyDialog').close=()=>{};
 let restored,exported;const f=fixture();f.history.beforeReplace(work(),'sample');
 installProjectHistory({document:d,storage:f.storage,getProject:()=>work(),applyProject:p=>restored=p,download:s=>exported=JSON.parse(s),notify:()=>{}});
 d.getElementById('restorePrevious').click();assert.equal(restored.name,'児童作品');d.getElementById('openHistory').click();const buttons=d.querySelectorAll('#historyList button');buttons[1].click();assert.equal(exported.name,'児童作品');buttons[0].click();assert.equal(restored.workspace.pythonNames.variables.v,'distance');dom.window.close();
});

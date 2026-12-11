import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {renderConnectionGuide} from './connection-guide.js';
const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
function fixture(){const dom=new JSDOM(html),d=dom.window.document;for(let i=0;i<20;i++)d.getElementById('slot').add(new dom.window.Option('場所 '+i,String(i)));d.getElementById('slot').value='7';return{dom,d};}
test('program storage stays hidden and disabled before a hub connection is established',()=>{
 const {dom,d}=fixture();try{
  for(const state of [{connected:false},{connected:false,busy:true},{connected:false,displayName:'previous-hub'}]){renderConnectionGuide(d,state);assert.equal(d.getElementById('programStorageSection').hidden,true);assert.equal(d.getElementById('recordStorageSection').hidden,true);assert.equal(d.getElementById('slot').disabled,true);assert.equal(d.getElementById('connectedHub').hidden,true);assert.equal(d.getElementById('connectedHub').textContent,'');assert.equal(d.getElementById('connectBeforeStorage').hidden,false);assert.equal(d.getElementById('slot').value,'7');}
  assert.equal(d.getElementById('programStorageSection').contains(d.getElementById('upload')),true);assert.equal(d.getElementById('programStorageSection').contains(d.getElementById('connectStatus')),false);
 }finally{dom.window.close();}
});
test('connected hub name and separate storage location appear together, and busy state disables changes',()=>{
 const {dom,d}=fixture();try{
  for(const busy of [false,true,false]){renderConnectionGuide(d,{connected:true,busy,displayName:'classroom-12 <hub>'});assert.equal(d.getElementById('programStorageSection').hidden,false);assert.equal(d.getElementById('recordStorageSection').hidden,false);assert.equal(d.getElementById('connectedHub').hidden,false);assert.equal(d.getElementById('connectedHub').textContent,'つながったSPIKE：classroom-12 <hub>');assert.equal(d.getElementById('connectedHub').children.length,0);assert.equal(d.getElementById('connectBeforeStorage').hidden,true);assert.equal(d.getElementById('slot').disabled,busy);assert.equal(d.getElementById('slot').value,'7');}
  assert.match(d.querySelector('.storage-distinction').textContent,/本体に貼った番号とは別/);assert.match(d.querySelector('label[for=slot]').textContent,/0〜19/);
 }finally{dom.window.close();}
});
test('disconnect and reconnect preserve the selected storage location and current project',()=>{
 const {dom,d}=fixture();try{
  d.getElementById('projectName').value='児童の作品';for(const connected of [true,false,true])renderConnectionGuide(d,{connected,displayName:'SPIKE-03'});assert.equal(d.getElementById('slot').value,'7');assert.equal(d.getElementById('projectName').value,'児童の作品');assert.equal(d.getElementById('slot').options.length,20);
 }finally{dom.window.close();}
});

test('connection instructions direct pupils to the browser device chooser at the top left',()=>{
 const {dom,d}=fixture();try{assert.match(d.querySelector('.connection-choice-help').textContent,/画面左上に開く一覧から、本体の名前を選んでください/);assert.match(d.querySelector('.connection-choice-help').textContent,/本体に貼った番号/);}finally{dom.window.close();}
});

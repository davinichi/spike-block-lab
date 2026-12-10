import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createInitialView} from './initial-view.js';
test('layout is allowed to settle and both sample and restored work focus on the same start',()=>{
 const queue=[],views=[];let bounds='loading',blocks=[{type:'procedures_defnoreturn',id:'definition'},{type:'spike_start',id:'start'}];
 const workspace={getTopBlocks:()=>blocks,setScale:s=>views.push(s),centerOnBlock:id=>views.push([bounds,id]),zoomToFit:()=>views.push('fit')};
 const focus=createInitialView({workspace,resize:()=>{bounds='ready';},schedule:f=>queue.push(f)});
 focus();assert.deepEqual(views,[]);queue.shift()();assert.deepEqual(views,[]);queue.shift()();assert.deepEqual(views,[.85,['ready','start']]);
 views.length=0;blocks=structuredClone(blocks);focus();while(queue.length)queue.shift()();assert.deepEqual(views,[.85,['ready','start']]);assert.deepEqual(blocks,[{type:'procedures_defnoreturn',id:'definition'},{type:'spike_start',id:'start'}]);
});
test('only the newest pending load is focused and definitions-only works remain visible',()=>{
 const queue=[],views=[];const focus=createInitialView({workspace:{getTopBlocks:()=>[{type:'procedures_defnoreturn'}],zoomToFit:()=>views.push('fit')},resize:()=>{},schedule:f=>queue.push(f)});
 focus();focus();while(queue.length)queue.shift()();assert.deepEqual(views,['fit']);
});

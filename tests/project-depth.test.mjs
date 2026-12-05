import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as B from 'blockly';
import {pythonGenerator} from 'blockly/python';
import {generateStandard} from './standard.js';
import {setupClassroom} from './classroom-blocks.js';
import {validateProject} from './model.js';
setupClassroom(B);
function chain(count){const first={type:'spike_start'};let tail=first;for(let i=1;i<count;i++){tail.next={block:{type:'spike_wait',fields:{SECONDS:1}}};tail=tail.next.block;}return first;}
const project=block=>({format:'spike-block-lab',version:1,name:'long saved project',language:'standard',workspace:{blocks:{languageVersion:0,blocks:[block]}}});
test('long sequential projects validate and restore unchanged through Blockly up to 500 blocks',()=>{
 for(const count of [55,100,300,500]){
  const saved=JSON.stringify(project(chain(count))),p=JSON.parse(saved),w=new B.Workspace();
  try{assert.equal(validateProject(p),p);B.serialization.workspaces.load(p.workspace,w);assert.equal(w.getAllBlocks(false).length,count);assert.match(generateStandard(w,pythonGenerator).source,/async def _lab_task_0/);const restored=B.serialization.workspaces.save(w);assert.equal(validateProject({...p,workspace:restored}).name,p.name);assert.equal(JSON.stringify(p),saved);}finally{w.dispose();}
 }
});
test('sequential branches do not accumulate input nesting depth',()=>{
 const first=chain(140),container={type:'controls_repeat_ext',inputs:{TIMES:{shadow:{type:'math_number',fields:{NUM:2}}},DO:{block:first}}};
 assert.doesNotThrow(()=>validateProject(project(container)));
});
test('actual excessive input nesting, unknown blocks and block count limits remain rejected',()=>{
 let node={type:'spike_wait'};for(let i=0;i<110;i++)node={type:'controls_repeat_ext',inputs:{DO:{block:node}}};
 assert.throws(()=>validateProject(project(node)),/入れ子/);
 assert.throws(()=>validateProject(project(chain(501))),/500/);
 assert.throws(()=>validateProject(project({type:'arbitrary_script'})),/未対応/);
});

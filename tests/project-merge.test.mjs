import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as Blockly from 'blockly';
import {pythonGenerator} from 'blockly/python';
import {JSDOM} from 'jsdom';
import {setupClassroom} from './classroom-blocks.js';
import {classroomSample} from './classroom-samples.js';
import {generateStandard} from './standard.js';
import {mergeProjects,installProjectMerge} from './project-merge.js';
setupClassroom(Blockly);
const project=(name,sample='myblock')=>({format:'spike-block-lab',version:1,name,language:'standard',workspace:classroomSample(sample)});
const save=p=>{const ws=new Blockly.Workspace();try{Blockly.serialization.workspaces.load(p.workspace,ws);return JSON.parse(JSON.stringify({...p,workspace:Blockly.serialization.workspaces.save(ws)}));}finally{ws.dispose();}};
test('two complete projects merge in sequence, isolate collisions and preserve their originals through save/reload',()=>{
 const current=save(project('A')),incoming=save(project('B')),before=structuredClone([current,incoming]);
 const report=mergeProjects(current,[{filename:'B.spikelab',project:incoming}]);
 assert.deepEqual([current,incoming],before);assert.equal(report.wrappers,2);assert.equal(report.activeHats,1);assert.ok(report.changes.some(x=>x.includes('マイブロック')));
 assert.deepEqual(report.project.mergedFrom[0].original,current);assert.deepEqual(report.project.mergedFrom[1].original,incoming);
 const ws=new Blockly.Workspace(),again=new Blockly.Workspace();try{
  Blockly.serialization.workspaces.load(report.project.workspace,ws);const code=generateStandard(ws,pythonGenerator);
  Blockly.serialization.workspaces.load(Blockly.serialization.workspaces.save(ws),again);assert.equal(generateStandard(again,pythonGenerator).programSource,code.programSource);
  const defs=ws.getAllBlocks(false).filter(b=>b.type.startsWith('procedures_def'));assert.equal(new Set(defs.map(b=>b.getFieldValue('NAME').toLowerCase())).size,defs.length);
 }finally{ws.dispose();again.dispose();}
});
test('parallel preserves starts; sequential disables events and ignores originally disabled starts',()=>{
 const a=save(project('A','message')),b=save(project('B','message'));
 const parallel=mergeProjects(a,[{filename:'B.spikelab',project:b}],{mode:'parallel'});assert.ok(parallel.activeHats>1);
 const sequence=mergeProjects(a,[{filename:'B.spikelab',project:b}]);assert.equal(sequence.activeHats,1);assert.ok(sequence.eventCount>0);
 for(const root of sequence.project.workspace.blocks.blocks.filter(x=>x.type==='lab_message_hat'))assert.ok(root.disabledReasons.includes('MANUALLY_DISABLED'));
 const disabled=save(project('C','sound'));disabled.workspace.blocks.blocks[0].disabledReasons=['MANUALLY_DISABLED'];const merged=mergeProjects(save(project('D','sound')),[{filename:'C.spikelab',project:disabled}]);
 const ws=new Blockly.Workspace();try{Blockly.serialization.workspaces.load(merged.project.workspace,ws);const start=ws.getTopBlocks().find(b=>b.type==='spike_start');assert.ok(start.getNextBlock());assert.equal(start.getNextBlock().getNextBlock(),null);}finally{ws.dispose();}
});
test('separate and shared variables remap all reference IDs consistently, including parameters and eight result targets',()=>{
 const a=save(project('A','multiReturns')),b=save(project('B','multiReturns'));
 for(const variables of ['separate','shared']){
  const report=mergeProjects(a,[{filename:'B.spikelab',project:b}],{variables});const ws=new Blockly.Workspace();
  try{Blockly.serialization.workspaces.load(report.project.workspace,ws);generateStandard(ws,pythonGenerator);const ids=ws.getVariableMap().getAllVariables().map(v=>v.getId());assert.equal(ids.length,new Set(ids).size);
   if(variables==='separate')assert.ok(ws.getVariableMap().getAllVariables().some(v=>v.getName().startsWith('B_')));
   else {const paramIds=new Set(b.workspace.blocks.blocks.filter(x=>x.type.startsWith('procedures_def')).flatMap(x=>x.extraState?.params??[]).map(p=>p.id));assert.equal(report.project.workspace.variables.length,a.workspace.variables.length+paramIds.size);}
  }finally{ws.dispose();}
 }
});
test('motion setup survives being wrapped and later merged history preserves the latest edited pre-merge state',()=>{
 const a=save(project('A','drive')),b=save(project('B','sound'));const first=mergeProjects(a,[{filename:'B.spikelab',project:b}]);
 const ws=new Blockly.Workspace();try{Blockly.serialization.workspaces.load(first.project.workspace,ws);generateStandard(ws,pythonGenerator);}finally{ws.dispose();}
 first.project.name='Edited';const second=mergeProjects(first.project,[{filename:'C.spikelab',project:save(project('C','sound'))}]);assert.deepEqual(second.project.mergedFrom[0].original,first.project);
});
test('eight named results and their receiving variables survive merge and reload',()=>{
 const a=save(project('A','sound')),b=save(project('B','sound')),outputs=Array.from({length:8},(_,i)=>'値'+i);
 b.workspace.variables=outputs.map((name,i)=>({id:'out'+i,name}));
 b.workspace.blocks.blocks[0].next={block:{type:'lab_call_outputs',extraState:{name:'八つ',params:[],outputs},fields:Object.fromEntries(outputs.map((name,i)=>['OUT'+i,{id:'out'+i,name}]))}};
 b.workspace.blocks.blocks.push({type:'procedures_defreturn',fields:{NAME:'八つ'},extraState:{params:[],outputs},inputs:Object.fromEntries(outputs.map((_,i)=>[i?'RETURN'+i:'RETURN',{shadow:{type:'math_number',fields:{NUM:i}}}]))});
 const merged=mergeProjects(a,[{filename:'B.spikelab',project:save(b)}]);const ws=new Blockly.Workspace();
 try{Blockly.serialization.workspaces.load(merged.project.workspace,ws);generateStandard(ws,pythonGenerator);const call=ws.getAllBlocks(false).find(b=>b.type==='lab_call_outputs');assert.deepEqual(call.saveExtraState().outputs,outputs);for(let i=0;i<8;i++)assert.equal(ws.getVariableMap().getVariableById(call.getFieldValue('OUT'+i)).getName(),'B_値'+i);}finally{ws.dispose();}
});
test('shared ordinary variables never get captured by a same-named parameter in the destination',()=>{
 const a=save(project('A','myblock')),b=save(project('B','sound')),parameter=a.workspace.blocks.blocks.find(b=>b.type==='procedures_defnoreturn').extraState.params[0];
 b.workspace.variables=[{id:'global',name:parameter.name}];b.workspace.blocks.blocks[0].next={block:{type:'variables_set',fields:{VAR:{id:'global',name:parameter.name}},inputs:{VALUE:{shadow:{type:'math_number',fields:{NUM:3}}}}}};
 const merged=mergeProjects(a,[{filename:'B.spikelab',project:b}],{variables:'shared'});const added=merged.project.workspace.variables.find(v=>v.id!==parameter.id&&v.name.startsWith(parameter.name));assert.ok(added);assert.notEqual(added.id,parameter.id);
 const ws=new Blockly.Workspace();try{Blockly.serialization.workspaces.load(merged.project.workspace,ws);generateStandard(ws,pythonGenerator);}finally{ws.dispose();}
});
test('invalid formats, unresolved conversion blocks, excess blocks and too many files never mutate the destination',()=>{
 const a=save(project('A','sound')),before=structuredClone(a),b=save(project('B','sound'));
 assert.throws(()=>mergeProjects(a,Array.from({length:9},()=>({project:b}))),/8/);
 const foreign={...b,format:'ev3-block-lab'};assert.throws(()=>mergeProjects(a,[{project:foreign}]),/SPIKE|SBL/);
 const unresolved=structuredClone(b);unresolved.workspace.blocks.blocks[0].next={block:{type:'blocklab_unconverted',extraState:{sourceFormat:'ev3-block-lab',role:'statement',original:{type:'ev3_motor'}}}};
 assert.throws(()=>mergeProjects(a,[{project:unresolved}]),/要確認/);assert.deepEqual(a,before);
 const many=structuredClone(b);many.workspace.blocks.blocks=Array.from({length:499},()=>({type:'math_number',fields:{NUM:0}}));assert.throws(()=>mergeProjects(a,[{project:many}]),/500/);assert.deepEqual(a,before);
});
test('UI previews before apply, cancels without changes, requires parallel acknowledgement and recovers original files',async()=>{
 const dom=new JSDOM('<body><details id="fileMenu"><div class="menu-group"></div></details></body>'),d=dom.window.document;
 dom.window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};dom.window.HTMLDialogElement.prototype.close=function(){this.open=false;};
 let current=save(project('A','sound'));const before=structuredClone(current),incoming=save(project('B','sound')),downloads=[],messages=[];
 const ui=installProjectMerge({document:d,getProject:()=>current,applyProject:p=>{current=p;ui.update();},download:(...v)=>downloads.push(v),notify:(...v)=>messages.push(v)});
 const file=d.querySelector('input[type=file]');Object.defineProperty(file,'files',{configurable:true,value:[{name:'B.spikelab',size:100,text:async()=>JSON.stringify(incoming)}]});await file.onchange();assert.deepEqual(current,before);
 let buttons=d.querySelector('#projectMergeDialog .myblock-actions').children;buttons[0].click();assert.deepEqual(current,before);
 await file.onchange();d.querySelector('#mergeMode').value='parallel';d.querySelector('#mergeMode').onchange();buttons=d.querySelector('#projectMergeDialog .myblock-actions').children;assert.equal(buttons[1].disabled,true);
 d.querySelector('#mergeParallelAck').checked=true;d.querySelector('#mergeParallelAck').onchange();assert.equal(buttons[1].disabled,false);buttons[1].click();assert.notDeepEqual(current,before);
 assert.equal(d.querySelector('#saveMergedSources').hidden,false);d.querySelector('#saveMergedSources').click();const chooser=d.querySelector('select[aria-label="元の作品"]');chooser.value='1';chooser.nextElementSibling.click();assert.deepEqual(JSON.parse(downloads[0][0]),incoming);
 assert.ok(messages.some(x=>x[0].includes('まとめました')));dom.window.close();
});

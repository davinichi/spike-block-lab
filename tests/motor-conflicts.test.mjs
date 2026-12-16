import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import * as Blockly from 'blockly';
import {pythonGenerator} from 'blockly/python';
import {setupClassroom} from './classroom-blocks.js';
import {generateStandard} from './standard.js';
import {findMotorConflicts,motorConflictMessage,confirmMotorTransfer} from './motor-conflicts.js';
setupClassroom(Blockly);
const num=n=>({shadow:{type:'math_number',fields:{NUM:n}}});
const motor=(p='A',type='lab_motor_single_time')=>({type,fields:{[type.includes('_l_')||type.includes('_m_')||type.includes('_pair_')?'PORTS':'PORT']:p},inputs:{SPEED:num(20),SECONDS:num(1)}});
const start=(body,id)=>({type:'spike_start',...(id?{id}:{}),next:{block:body}});
const chain=(...blocks)=>blocks.reduceRight((next,b)=>({...b,...(next?{next:{block:next}}:{})}),null);
const pair=()=>({type:'lab_pair',fields:{LEFT:'B',RIGHT:'A'}});
const drive=()=>({type:'lab_drive_forward',inputs:{SPEED:num(50),CM:num(30)}});
function workspace(blocks){const ws=new Blockly.Workspace();Blockly.serialization.workspaces.load({blocks:{languageVersion:0,blocks}},ws);return ws;}
function inspect(blocks,fn){const ws=workspace(blocks);try{return fn(ws);}finally{ws.dispose();}}

test('warns for same ports across starts, never mutates saved work or generated Python',()=>inspect([start(motor()),start(motor())],ws=>{
 const saved=Blockly.serialization.workspaces.save(ws),before=generateStandard(ws,pythonGenerator).source;
 const conflicts=findMotorConflicts(ws);assert.deepEqual(conflicts.map(c=>c.ports),[['A']]);
 assert.match(motorConflictMessage(conflicts),/スタート 1 と スタート 2：ポート A/);
 assert.deepEqual(Blockly.serialization.workspaces.save(ws),saved);assert.equal(generateStandard(ws,pythonGenerator).source,before);
}));
test('independent drive A/B and arm E keep parallel tasks without confirmation',()=>inspect([start(chain(pair(),drive())),start(motor('E'))],ws=>{
 assert.deepEqual(findMotorConflicts(ws),[]);assert.equal(confirmMotorTransfer(ws,true,()=>{throw Error('Must not confirm');}),true);
 assert.match(generateStandard(ws,pythonGenerator).source,/_lab_track\(_lab_task_0\), _lab_track\(_lab_task_1\)/);
}));
test('reproduces two starts calling shared initialization and nested movement My Blocks',()=>inspect([
 {type:'procedures_defnoreturn',fields:{NAME:'初期設定'},inputs:{STACK:{block:pair()}}},
 {type:'procedures_defnoreturn',fields:{NAME:'直進'},inputs:{STACK:{block:drive()}}},
 {type:'procedures_defnoreturn',fields:{NAME:'走行'},inputs:{STACK:{block:{type:'procedures_callnoreturn',extraState:{name:'直進'}}}}},
 ...[1,2].map(()=>start(chain({type:'procedures_callnoreturn',extraState:{name:'初期設定'}},{type:'procedures_callnoreturn',extraState:{name:'走行'}})))
],ws=>assert.deepEqual(findMotorConflicts(ws).map(c=>c.ports),[['A','B']])));
test('one start can reuse the same motor in sequence',()=>inspect([start(chain(motor(),motor()))],ws=>assert.deepEqual(findMotorConflicts(ws),[])));
test('different direct motor groups and L/M variants stay independent; partial group overlap warns',()=>{
 inspect([start(motor('A,B','lab_motor_l_pair_time')),start(motor('C','lab_motor_m_single_time'))],ws=>assert.deepEqual(findMotorConflicts(ws),[]));
 inspect([start(motor('A,B','lab_motor_pair_time')),start(motor('B,C','lab_motor_m_pair_time'))],ws=>assert.deepEqual(findMotorConflicts(ws)[0].ports,['B']));
});
test('explicit single/all motor stops warn but reads and unused definitions do not',()=>{
 for(const stop of [{type:'lab_motor_single_stop',fields:{PORT:'A'}},{type:'lab_motors_stop'},{type:'lab_motor_group_stop',fields:{PORTS:'ALL'}}])inspect([start(motor()),start(stop)],ws=>assert.deepEqual(findMotorConflicts(ws)[0].ports,['A']));
 inspect([start(motor()),start({type:'lab_display_number',inputs:{VALUE:{block:{type:'lab_encoder',fields:{PORT:'A'}}}}}),{type:'procedures_defnoreturn',fields:{NAME:'未使用'},inputs:{STACK:{block:motor()}}},motor()],ws=>assert.deepEqual(findMotorConflicts(ws),[]));
});
test('disabled starts and disabled operations are ignored; enabled successor is checked',()=>inspect([start(motor()),start(chain(motor(),motor('B')))],ws=>{
 const root=ws.getTopBlocks(true).filter(b=>b.type==='spike_start')[1];root.setDisabledReason(true,'test');assert.deepEqual(findMotorConflicts(ws),[]);
 root.setDisabledReason(false,'test');root.getNextBlock().setDisabledReason(true,'test');assert.deepEqual(findMotorConflicts(ws),[]);
 root.getNextBlock().getNextBlock().setFieldValue('A','PORT');assert.deepEqual(findMotorConflicts(ws)[0].ports,['A']);
}));
test('branches, loops and waits are conservative, sensor reads alone are not writes',()=>inspect([start(motor()),start(chain({type:'lab_wait',inputs:{SECONDS:num(20)}},{type:'controls_if',inputs:{IF0:{block:{type:'logic_boolean',fields:{BOOL:'FALSE'}}},DO0:{block:{type:'lab_forever',inputs:{DO:{block:motor()}}}}}}))],ws=>assert.deepEqual(findMotorConflicts(ws)[0].ports,['A'])));
test('event handlers and value-returning My Blocks are analyzed',()=>inspect([
 {type:'procedures_defreturn',fields:{NAME:'読んで動かす'},inputs:{STACK:{block:motor()},RETURN:num(1)}},
 start({type:'lab_display_number',inputs:{VALUE:{block:{type:'procedures_callreturn',extraState:{name:'読んで動かす'}}}}}),
 {type:'lab_when',inputs:{BOOL:{block:{type:'logic_boolean',fields:{BOOL:'TRUE'}}}},next:{block:motor()}}
],ws=>{assert.deepEqual(findMotorConflicts(ws)[0].ports,['A']);assert.match(motorConflictMessage(findMotorConflicts(ws)),/イベント 2/);}));
test('shared movement settings and synchronization settings include all reachable candidates',()=>{
 inspect([start(chain(pair(),drive())),start(chain({type:'lab_pair',fields:{LEFT:'D',RIGHT:'C'}},drive()))],ws=>assert.deepEqual(findMotorConflicts(ws)[0].ports,['A','B','C','D']));
 inspect([start({type:'lab_motor_sync_setup',fields:{FIRST:'A',SECOND:'B'}}),start(motor('B'))],ws=>assert.deepEqual(findMotorConflicts(ws)[0].ports,['B']));
});
test('recursive My Block graphs terminate and do not hide direct motor use',()=>inspect([
 {type:'procedures_defnoreturn',fields:{NAME:'再帰'},inputs:{STACK:{block:chain(motor(),{type:'procedures_callnoreturn',extraState:{name:'再帰'}})}}},
 start({type:'procedures_callnoreturn',extraState:{name:'再帰'}}),start(motor())
],ws=>assert.deepEqual(findMotorConflicts(ws)[0].ports,['A'])));
test('cancel on either transfer path performs no upload/run; acceptance retains the exact source/slot',async()=>{
 const source=readFileSync(new URL('./app.js',import.meta.url),'utf8'),transfer=source.slice(source.indexOf('async function transfer(run){'),source.indexOf("$('upload').onclick"));
 for(const run of [false,true])for(const accept of [false,true]){
  const ws=workspace([start(motor()),start(motor())]),nodes=new Map(),calls=[],prompts=[];
  const $=id=>{if(!nodes.has(id))nodes.set(id,{value:'0'});return nodes.get(id);};
  const context={workspace:ws,latest:{source:'EXACT PYTHON'},transferred:null,$,confirmMotorTransfer,confirm:message=>{prompts.push(message);return accept;},feedback:()=>{},log:()=>{},connection:{upload:async(source,slot)=>{calls.push(['upload',source,slot]);return {bytes:12,crc:5};},run:async slot=>calls.push(['run',slot])}};
  vm.createContext(context);vm.runInContext(transfer,context);await context.transfer(run);ws.dispose();
  assert.equal(prompts.length,1);assert.match(prompts[0],/ポート A/);if(run)assert.match(prompts[0],/すぐに動き始めます/);
  assert.deepEqual(calls,accept?[['upload','EXACT PYTHON',0],...(run?[['run',0]]:[])]:[]);
 }
});

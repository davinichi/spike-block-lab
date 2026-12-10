import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import * as B from 'blockly';
import {pythonGenerator} from 'blockly/python';
import {setupClassroom} from './classroom-blocks.js';
import {configureMyBlockBlocks} from './myblocks.js';
import {generateStandard} from './standard.js';
import {PRIMARY_SCHOOL_WORKSPACES} from './primary-school-sample.js';
setupClassroom(B);configureMyBlockBlocks(B,()=>{});
const n=NUM=>({shadow:{type:'math_number',fields:{NUM}}});
function program(seconds,myblock=false){
 const w=new B.Workspace();try{
  if(myblock){
   // Keep the legacy uninitialized wait_time variable and collapsed definition.
   B.serialization.workspaces.load(structuredClone(PRIMARY_SCHOOL_WORKSPACES.Primary_School_02),w);
   const start=w.getAllBlocks(false).find(b=>b.type==='spike_start');start.getNextBlock()?.dispose(false);
   const def=w.getTopBlocks(false).find(b=>b.type==='procedures_defnoreturn'&&b.getFieldValue('NAME').startsWith('04_'));def.setCollapsed(true);
   const call={type:'procedures_callnoreturn',extraState:{name:def.getFieldValue('NAME'),params:def.getVarModels().map(v=>v.getName())},inputs:{ARG0:n(50),ARG1:n(90)}};
   const loop=B.serialization.blocks.append({type:'controls_repeat_ext',inputs:{TIMES:n(4),DO:{block:call}}},w);const pair=w.newBlock('lab_pair');pair.setFieldValue('B','LEFT');pair.setFieldValue('A','RIGHT');start.nextConnection.connect(pair.previousConnection);pair.nextConnection.connect(loop.previousConnection);
  }else B.serialization.blocks.append({type:'spike_start',next:{block:{type:'controls_repeat_ext',inputs:{TIMES:n(4),DO:{block:{type:'lab_wait',inputs:{SECONDS:{block:{type:'math_arithmetic',fields:{OP:'ADD'},inputs:{A:n(seconds),B:n(0)}}}},next:{block:{type:'lab_wait',inputs:{SECONDS:n(0)}}}}}},next:{block:{type:'spike_wait',fields:{SECONDS:0}}}}}},w);
  const saved=B.serialization.workspaces.save(w);w.clear();B.serialization.workspaces.load(saved,w);
  return generateStandard(w,pythonGenerator);
 }finally{w.dispose();}
}
const harness=String.raw`
import sys,json,ast,asyncio,types,math
p=json.load(sys.stdin);rt=ast.parse(p['runtimeSource']);scope={}
# Execute the actual generated wait implementation, with hardware-independent stubs.
exec(compile(ast.Module(body=[n for n in rt.body if isinstance(n,(ast.FunctionDef,ast.AsyncFunctionDef)) and n.name in ('_lab_range','_lab_pause')],type_ignores=[]),'runtime','exec'),scope)
clock=[0];sleeps=[];turns=[];ticks=[]
async def sleep(ms):
    assert ms>0,('zero wait entered hub scheduler',ms)
    sleeps.append(ms);clock[0]+=ms;await asyncio.sleep(0)
async def tick(*a):ticks.append(a);await asyncio.sleep(0)
async def turn(*a):turns.append(a);await asyncio.sleep(0)
scope.update(runloop=types.SimpleNamespace(sleep_ms=sleep),time=types.SimpleNamespace(ticks_ms=lambda:clock[0]),port=types.SimpleNamespace(A=0,B=1),_lab_set_motion_pair=lambda *a:None,_lab_tick=tick,_lab_turn=turn,_lab_motion_ports=lambda:(1,0),_lab_movement_stop=lambda:None)
scope['_lab_yield_at']=-99
src=ast.parse(p['programSource']);src.body=[n for n in src.body if not isinstance(n,ast.Try)]
exec(compile(src,'program','exec'),scope)
asyncio.run(scope['_lab_task_0']())
assert len(ticks)<100,'unexpected repeated work'
`;
function run(p,assertions){const r=spawnSync(process.platform==='win32'?'python':'python3',['-X','utf8','-c',harness+assertions],{input:JSON.stringify(p),encoding:'utf8',timeout:10000});assert.equal(r.status,0,r.stderr);}
test('literal and computed zero waits advance through all four iterations without scheduler sleeps',()=>{
 for(const seconds of [0,0.0005])run(program(seconds),'assert not sleeps,sleeps\nassert clock[0]==0\nassert scope["_lab_yield_at"]==-99\n');
});
test('legacy uninitialized zero wait in a collapsed My Block returns for all four turns',()=>{
 run(program(0,true),'assert len(turns)==4,turns\nassert not sleeps,sleeps\n');
});
test('positive waits keep their duration and invalid waits still fail',()=>{
 run(program(.5),'assert sleeps==[500]*4,sleeps\nassert clock[0]==2000\n');
 const p=program(0);const r=spawnSync(process.platform==='win32'?'python':'python3',['-X','utf8','-c',harness+String.raw`
for value in [-.001,3601,float('nan'),'0']:
    try:asyncio.run(scope['_lab_pause'](value))
    except ValueError:pass
    else:raise AssertionError(('invalid duration accepted',value))
`],{input:JSON.stringify(p),encoding:'utf8',timeout:10000});assert.equal(r.status,0,r.stderr);
});

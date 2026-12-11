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
function source(wait){
 const w=new B.Workspace();try{
  B.serialization.workspaces.load(structuredClone(PRIMARY_SCHOOL_WORKSPACES.Primary_School_02),w);
  const start=w.getAllBlocks(false).find(b=>b.type==='spike_start');start.getNextBlock()?.dispose(false);
  // Use the actual saved school's definitions, including their internal wait_time waits.
  const variable=w.getVariableMap().getAllVariables().find(v=>v.getName()==='wait_time');assert.ok(variable);
  let tail={type:'variables_set',fields:{VAR:{id:variable.getId(),name:'wait_time'}},inputs:{VALUE:n(wait)}};
  const first={type:'lab_pair',fields:{LEFT:'B',RIGHT:'A'},next:{block:tail}};
  for(const prefix of ['01_','02_','01_','03_','01_']){
   const def=w.getTopBlocks(false).find(b=>b.type==='procedures_defnoreturn'&&b.getFieldValue('NAME').startsWith(prefix));assert.ok(def,prefix);
   const call={type:'procedures_callnoreturn',extraState:{name:def.getFieldValue('NAME'),params:def.getVarModels().map(v=>v.getName())},inputs:{ARG0:n(50),ARG1:n(prefix==='01_'?30:90)}};
   tail.next={block:call};tail=call;
   tail.next={block:{type:'lab_wait',inputs:{SECONDS:{block:{type:'variables_get',fields:{VAR:{id:variable.getId(),name:'wait_time'}}}}}}};tail=tail.next.block;
  }
  B.serialization.blocks.append(first,w);start.nextConnection.connect(w.getTopBlocks(false).find(b=>b.type==='lab_pair').previousConnection);
  const generated=generateStandard(w,pythonGenerator).source;
  const saved=JSON.parse(JSON.stringify(B.serialization.workspaces.save(w)));w.clear();B.serialization.workspaces.load(saved,w);
  assert.equal(generateStandard(w,pythonGenerator).source,generated,'saved works retain identical generated behavior');
  return generated;
 }finally{w.dispose();}
}
const harness=String.raw`
import ast,asyncio,json,sys,types,time,math
source,wait=json.load(sys.stdin)
for name in ['motor','motor_pair','runloop','distance_sensor','color_sensor','force_sensor','color','hub']:sys.modules[name]=types.ModuleType(name)
hub=sys.modules['hub'];hub.port=types.SimpleNamespace(**{c:i for i,c in enumerate('ABCDEF')});hub.sound=types.SimpleNamespace(stop=lambda:None)
hub.light_matrix=hub.light=hub.button=hub.motion_sensor=types.SimpleNamespace()
clock=[0];positions={p:0. for p in range(6)};velocity={p:0. for p in range(6)};command={p:0 for p in range(6)};sleeps=[];starts=[];checks=[]
motor=sys.modules['motor'];motor.BRAKE=1;motor.READY=0
motor.relative_position=lambda p:int(positions[p])
def stop(p,**kwargs):command[p]=0
def run(p,v):command[p]=v;velocity[p]=v
motor.run=run;motor.stop=stop
async def sleep(ms):
 assert ms>0,('zero wait must pass without sleep',ms)
 sleeps.append(ms)
 for _ in range(ms):
  for p in range(6):
   if command[p]==0:velocity[p]*=.975
   positions[p]+=velocity[p]/1000
  clock[0]+=1
 await asyncio.sleep(0)
sys.modules['runloop'].sleep_ms=sleep
pair=sys.modules['motor_pair'];pair.PAIR_1=0;pair.pair=lambda *a:None
# The school's My Blocks use SBL's managed finite-motion engine.
time.ticks_ms=lambda:clock[0];time.ticks_diff=lambda a,b:a-b
scope={};tree=ast.parse(source);tree.body=[n for n in tree.body if not isinstance(n,ast.Try)]
exec(compile(tree,'saved-school-program','exec'),scope)
managed=scope['_lab_managed_move'];still=scope['_lab_wait_motion_still']
async def observe_move(*args,**kwargs):
 assert all(abs(velocity[p])<12 for p in (0,1)),('next command started before wheels settled',velocity)
 starts.append(clock[0]);await managed(*args,**kwargs)
async def observe_still(ports):
 at=clock[0];await still(ports);checks.append(clock[0]-at)
 assert all(abs(velocity[p])<12 for p in ports),velocity
scope['_lab_managed_move']=observe_move;scope['_lab_wait_motion_still']=observe_still
scope['_lab_motion_config']['managed']=True
asyncio.run(scope['_lab_task_0']())
assert len(starts)==len(checks)==5,(starts,checks)
assert all(x>=100 for x in checks) and max(checks)>100,checks
assert not scope['_lab_active_motors']
if wait==0:assert 200 not in sleeps,sleeps
else:assert sleeps.count(200)==10,sleeps
`;
test('saved school straight/right/left sequence checks residual wheel movement for wait_time 0 and 0.2 without adding a zero-duration sleep',()=>{
 for(const wait of [0,.2]){
  const r=spawnSync('python',['-X','utf8','-c',harness],{input:JSON.stringify([source(wait),wait]),encoding:'utf8',timeout:30000});assert.equal(r.status,0,r.stderr);
 }
});

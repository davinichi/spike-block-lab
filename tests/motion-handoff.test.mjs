import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import * as B from 'blockly';
import {pythonGenerator} from 'blockly/python';
import {setupClassroom} from './classroom-blocks.js';
import {generateStandard} from './standard.js';
setupClassroom(B);
const n=NUM=>({shadow:{type:'math_number',fields:{NUM}}});
function program(continuous='steering',next='lab_spin_right',mode='UNTIL'){
 const w=new B.Workspace();try{
  const inputs={SPEED:n(20)};
  if(next.includes('spin')||next.includes('pivot'))inputs.ANGLE=n(90);
  else if(next.includes('drive'))inputs.CM=n(30);
  else {inputs.TURN=n(0);inputs[next.endsWith('time')?'SECONDS':'DEGREES']=n(next.endsWith('time')?1:180);}
  const following={type:next,inputs,next:{block:{type:'lab_drive_forward',inputs:{SPEED:n(20),CM:n(30)}}}};
  const run={type:'lab_'+continuous+'_run',inputs:continuous==='steering'?{TURN:n(0),SPEED:n(20)}:{LEFT_SPEED:n(20),RIGHT_SPEED:n(20)}};
  const loop={type:'controls_whileUntil',fields:{MODE:mode},inputs:{BOOL:{block:{type:'lab_distance_compare',fields:{PORT:'C',OP:mode==='WHILE'?'GT':'LT'},inputs:{VALUE:n(15)}}},DO:{block:run}},next:{block:following}};
  const arm={type:'lab_motor_single_run',fields:{PORT:'E'},inputs:{SPEED:n(10)},next:{block:loop}};
  const pair={type:'lab_pair',fields:{LEFT:'B',RIGHT:'A'},next:{block:arm}};
  B.serialization.blocks.append({type:'spike_start',next:{block:pair}},w);
  const saved=B.serialization.workspaces.save(w);w.clear();B.serialization.workspaces.load(saved,w);
  return generateStandard(w,pythonGenerator).source;
 }finally{w.dispose();}
}
const harness=String.raw`
import sys,json,types,time,asyncio
source,status=json.load(sys.stdin)
for name in ['runloop','motor','motor_pair','distance_sensor','color_sensor','force_sensor','color','hub']:sys.modules[name]=types.ModuleType(name)
hub=sys.modules['hub'];hub.port=types.SimpleNamespace(**{c:i for i,c in enumerate('ABCDEF')});hub.sound=types.SimpleNamespace(stop=lambda:None)
hub.light_matrix=hub.light=hub.button=hub.motion_sensor=types.SimpleNamespace()
motor=sys.modules['motor'];motor.READY=0;motor.BRAKE=1;motor.relative_position=lambda p:0
clock=[0];values=[300,200,140];reads=[];calls=[];runs=[];stops=[];busy=[False]
def run_motor(p,v):
    assert not (busy[0] and p in (0,1)),('stale continuous command interrupted next move',p,v)
    runs.append((p,v))
motor.run=run_motor;motor.stop=lambda p,**kw:stops.append(p)
pair=sys.modules['motor_pair'];pair.PAIR_1=0;pair.pair=lambda *a:None
async def native(kind,*args,**kwargs):
    calls.append((kind,args));busy[0]=True
    try:
        for _ in range(3):await asyncio.sleep(0)
        return tuple(status) if isinstance(status,list) else status
    finally:busy[0]=False
pair.move_tank_for_degrees=lambda *a,**k:native('turn',*a,**k)
pair.move_for_degrees=lambda *a,**k:native('drive',*a,**k)
pair.move_for_time=lambda *a,**k:native('time',*a,**k)
def distance(p):
    value=values.pop(0);reads.append(value);return value
sys.modules['distance_sensor'].distance=distance
async def pause(ms):clock[0]+=ms;await asyncio.sleep(0)
async def main(*tasks):await asyncio.gather(*tasks)
sys.modules['runloop'].sleep_ms=pause;sys.modules['runloop'].run=lambda *tasks:asyncio.run(main(*tasks))
time.ticks_ms=lambda:clock[0];time.ticks_diff=lambda a,b:a-b
scope={};error=None
try:exec(source,scope)
except RuntimeError as e:error=str(e)
assert reads==[300,200,140],reads
assert set(stops)==set(range(6)),stops
assert any(p==4 for p,v in runs),'unrelated motor did not run'
`;
function check(continuous,next,status,body,mode='UNTIL'){
 const r=spawnSync('python',['-X','utf8','-c',harness+body],{input:JSON.stringify([program(continuous,next,mode),status]),encoding:'utf8',timeout:15000});
 assert.equal(r.status,0,r.stderr);
}
for(const continuous of ['steering','tank'])test(continuous+' continuous distance loop hands off to native spin, pivot and drive without a stop block',()=>{
 for(const next of ['lab_spin_right','lab_spin_left','lab_pivot_right','lab_pivot_left','lab_drive_forward','lab_drive_backward','lab_steering_angle','lab_steering_time'])for(const status of [0,[0]])check(continuous,next,status,String.raw`
assert error is None,error
assert len(calls)==2,calls
assert not scope['_lab_motion_config']['managed']
assert set(scope['_lab_active_motors'])==set(),scope['_lab_active_motors']
`);
});
test('failed or malformed native completion aborts the chain and still stops motors',()=>{
 for(const next of ['lab_spin_right','lab_drive_forward'])for(const status of [1,[1],[],[0,0],[[0]],null])check('steering',next,status,String.raw`
assert error is not None,'invalid completion was accepted'
assert len(calls)==1,calls
`);
});

test('while-distance loops also hand off to spin, pivot and drive without a stop block',()=>{
 for(const continuous of ['steering','tank'])for(const next of ['lab_spin_right','lab_pivot_left','lab_drive_forward'])for(const status of [0,[0]])check(continuous,next,status,String.raw`
assert error is None,error
assert len(calls)==2,calls
`, 'WHILE');
});

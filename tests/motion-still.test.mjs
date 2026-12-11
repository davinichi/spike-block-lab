import {test} from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {EXTRA_RUNTIME,MOTION_STILL_RUNTIME} from './enhancements.js';
const harness=String.raw`
import asyncio,math,types
clock=[0];paths={0:lambda t:0,1:lambda t:0};stops=[];reads=[];hook=[None];stop_fault=[False]
def encoder(p):
    reads.append((p,clock[0]));return paths[p](clock[0])
def stop(p,stop=None):
    stops.append(p)
    if stop_fault[0] and p==0:raise OSError('stop failed')
async def sleep(ms):
    assert ms>0
    clock[0]+=ms
    if hook[0]:hook[0]()
    await asyncio.sleep(0)
time=types.SimpleNamespace(ticks_ms=lambda:clock[0]%(1<<30),ticks_diff=lambda a,b:((a-b+(1<<29))%(1<<30))-(1<<29))
motor=types.SimpleNamespace(relative_position=encoder,stop=stop,BRAKE=1)
runloop=types.SimpleNamespace(sleep_ms=sleep)
_lab_active_motors={}
`;
function run(body,runtime=MOTION_STILL_RUNTIME){const r=spawnSync('python',['-X','utf8','-'],{input:harness+'\n'+runtime+'\n'+body,encoding:'utf8',timeout:10000});assert.equal(r.status,0,r.stderr);}

test('both encoders must settle, including reverse drift and bounce; already stationary waits only the measurement window',()=>run(String.raw`
asyncio.run(_lab_wait_motion_still((0,1)));assert clock[0]==100 and not stops and not _lab_active_motors
for port in (0,1):
 for sign in (-1,1):
  clock[0]=0;paths.update({0:lambda t:0,1:lambda t:0})
  paths[port]=lambda t,s=sign:s*(t//20 if t<180 else 9)
  asyncio.run(_lab_wait_motion_still((0,1)));assert clock[0]>=260,(port,sign,clock)
  assert not stops and not _lab_active_motors
clock[0]=0;paths.update({0:lambda t:0,1:lambda t:(0 if t<40 else 3 if t<80 else 0)})
asyncio.run(_lab_wait_motion_still((0,1)));assert clock[0]>=180,clock
`));

test('cumulative slow drift cannot be mistaken for stillness; timeout prevents the next command and brakes only selected motors',()=>run(String.raw`
paths[0]=lambda t:t*.02
async def sequence():
 await _lab_wait_motion_still((0,1))
 raise AssertionError('next movement must not start')
try:asyncio.run(sequence());assert False
except RuntimeError as e:assert '2 seconds' in str(e)
assert clock[0]==2000 and stops==[0,1] and not _lab_active_motors,(clock,stops)
`));

test('read failures and malformed encoder values brake both motors; a stop failure still attempts the other motor',()=>run(String.raw`
for bad in [None,float('nan'),float('inf'),'bad']:
 clock[0]=0;stops.clear();paths[1]=lambda t,v=bad:v
 try:asyncio.run(_lab_wait_motion_still((0,1)));assert False
 except (TypeError,RuntimeError):pass
 assert stops==[0,1] and not _lab_active_motors,stops
clock[0]=0;stops.clear();stop_fault[0]=True
try:asyncio.run(_lab_wait_motion_still((0,1)));assert False
except OSError:pass
assert stops==[0,1] and not _lab_active_motors
`));

test('settling owns bounded slots, yields for other tasks, detects interruptions, and handles tick wrap',()=>run(String.raw`
seen=[]
def observe():
 assert all(s.get('bounded') and s.get('settling') for s in _lab_active_motors.values());seen.append(clock[0])
hook[0]=observe;asyncio.run(_lab_wait_motion_still((0,1)));assert len(seen)==5
clock[0]=(1<<30)-40;hook[0]=None;asyncio.run(_lab_wait_motion_still((0,1)));assert clock[0]==(1<<30)+60
clock[0]=0;stops.clear();other={'bounded':False,'command':999}
def interrupt():_lab_active_motors[0]=other
hook[0]=interrupt
try:asyncio.run(_lab_wait_motion_still((0,1)));assert False
except RuntimeError as e:assert 'interrupted' in str(e)
assert stops==[1] and _lab_active_motors=={0:other}
try:asyncio.run(_lab_wait_motion_still((0,1)));assert False
except RuntimeError:pass
assert _lab_active_motors=={0:other}
`));

const runtime=EXTRA_RUNTIME.replace('_lab_native_drive = _lab_drive','_lab_native_drive = None').replace('_lab_native_turn = _lab_turn','_lab_native_turn = None').replace('_lab_native_pair = _lab_pair','_lab_native_pair = None');
test('native and managed straight, spin, pivot and finite tank calls finish settling before returning; failed motion never advances',()=>run(String.raw`
_lab_pair_ports=(0,1);_lab_pair_ready=True;_lab_wheel=56;_lab_tread=120
_lab_require_pair=lambda:None
_lab_pair=lambda *args:None
_lab_speed_percent=lambda x:x
_lab_positive=lambda x,limit:x
_lab_range=lambda x,a,b:x
_lab_speed=lambda x:int(x*10.5)
_lab_profile_speed=_lab_speed
end=[0];moves=[];managed=[False]
_lab_use_managed=lambda:managed[0]
async def move(*args):
 moves.append(args);end[0]=clock[0];paths[0]=lambda t:min(7,(t-end[0])//20);paths[1]=lambda t:-min(10,(t-end[0])//20)
_lab_native_drive=move;_lab_native_turn=move;_lab_managed_move=move
async def sequence():
 for mode in (False,True):
  managed[0]=mode
  for call in [lambda:_lab_drive(50,30,'cm',0),lambda:_lab_turn(0,1,50,90,False,1),lambda:_lab_turn(0,1,50,90,True,-1),lambda:_lab_tank_angle(0,1,50,50,180),lambda:_lab_tank_time(0,1,50,50,1)]:
   await call();assert clock[0]-end[0]>=300,(mode,clock,end)
   assert not _lab_active_motors
asyncio.run(sequence());assert len(moves)==10 and not stops
async def fail(*a):raise RuntimeError('movement failed')
_lab_native_drive=fail;managed[0]=False;before=clock[0]
try:asyncio.run(_lab_drive(50,30,'cm',0));assert False
except RuntimeError as e:assert str(e)=='movement failed'
assert clock[0]==before
`,runtime));

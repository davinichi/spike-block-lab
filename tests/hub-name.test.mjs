import {test} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {SpikeConnection,encodeFrame,FrameReader} from './spike-ble.js';
import {hubNameBytes,readHubNameResponse,installHubNameManager} from './hub-name.js';
const nameFrame=name=>Uint8Array.of(0x19,...new TextEncoder().encode(name),0);
function mock({failType,dropType,mismatch=false,badRead=false}={}){
 const requests=[],listeners=new Map();let hubName='Class-01';
 const info=Uint8Array.of(1,1,0,0,0,1,8,149,0,20,0,64,0,16,0,0,0);
 const tx={addEventListener:(key,fn)=>listeners.set(key,fn),removeEventListener:key=>listeners.delete(key),startNotifications:async()=>{}};
 const reader=new FrameReader(payload=>{
  requests.push(payload);if(payload[0]===dropType)return;let reply;
  if(payload[0]===0)reply=info;
  if(payload[0]===0x18)reply=badRead?Uint8Array.of(0x19,0xff,0):nameFrame(hubName);
  if(payload[0]===0x16){if(payload[0]!==failType)hubName=mismatch?'Other name':new TextDecoder().decode(payload.slice(1,-1));reply=Uint8Array.of(0x17,payload[0]===failType?1:0);}
  queueMicrotask(()=>{const bytes=encodeFrame(reply);for(let i=0;i<bytes.length;i+=3)listeners.get('characteristicvaluechanged')?.({target:{value:new DataView(bytes.buffer,i,Math.min(3,bytes.length-i))}});});
 });
 const rx={writeValueWithoutResponse:async bytes=>reader.push(bytes)},device={addEventListener:(key,fn)=>listeners.set(key,fn),removeEventListener:key=>listeners.delete(key)};
 Object.defineProperty(device,'name',{value:'Cached Bluetooth name',writable:false});
 device.gatt={connected:false,connect:async()=>{device.gatt.connected=true;return {getPrimaryService:async()=>({getCharacteristic:async id=>id.includes('0001-')?rx:tx})};},disconnect:()=>{device.gatt.connected=false;listeners.get('gattserverdisconnected')?.();}};
 const connection=new SpikeConnection({bluetooth:{requestDevice:async()=>device},timeout:45,handshakeTimeout:45});return {connection,requests,device};
}
test('names obey the official 29-byte NUL-terminated limit, including Japanese and emoji',()=>{
 assert.equal(hubNameBytes('  Class-01  ').name,'Class-01');assert.equal(hubNameBytes('x'.repeat(29)).bytes.length,29);assert.equal(hubNameBytes('あ'.repeat(9)).bytes.length,27);assert.equal(hubNameBytes('🙂'.repeat(7)).bytes.length,28);
 for(const value of ['', '   ','x'.repeat(30),'あ'.repeat(10),'a\0b','line\nname','\nClass','Class\t','a\u202eb','\ud800'])assert.throws(()=>hubNameBytes(value));
 assert.equal(readHubNameResponse(nameFrame('Class-01')),'Class-01');assert.equal(readHubNameResponse(nameFrame('')),'');assert.equal(readHubNameResponse(Uint8Array.of(...nameFrame('本体'),0,0)),'本体');
 for(const bytes of [Uint8Array.of(0x19,65),Uint8Array.of(0x19,0xff,0),Uint8Array.of(0x18,0),Uint8Array.of(0x19,65,0,66),nameFrame('x'.repeat(30))])assert.throws(()=>readHubNameResponse(bytes));
});
test('BLE reads, renames and reads back the actual hub name without touching slots or the readonly Bluetooth name',async()=>{
 const {connection:c,requests,device}=mock();await c.connect();assert.equal(await c.getHubName(),'Class-01');assert.equal(c.displayName,'Class-01');assert.equal(await c.setHubName('授業-01'),'授業-01');
 assert.equal(device.name,'Cached Bluetooth name');assert.equal(c.displayName,'授業-01');assert.deepEqual(requests.map(p=>p[0]),[0,0x18,0x16,0x18]);
 assert.deepEqual([...requests[2]],[0x16,...new TextEncoder().encode('授業-01'),0]);assert.equal(c.busy,false);c.disconnect();assert.equal(c.hubName,null);
 await c.connect();assert.equal(await c.getHubName(),'授業-01');c.disconnect();
});
test('a rejected rename, missing ACK, mismatched readback or failed readback never reports a confirmed change or retries the write',async()=>{
 for(const config of [{failType:0x16},{dropType:0x16},{mismatch:true},{dropType:0x18},{badRead:true}]){
  const {connection:c,requests}=mock(config);await c.connect();await assert.rejects(c.setHubName('New-01'));assert.equal(requests.filter(p=>p[0]===0x16).length,1);assert.equal(c.busy,false);assert.ok(requests.every(p=>[0,0x16,0x18].includes(p[0])));c.disconnect();
 }
});
test('invalid, overlapping and disconnected operations never send a name write',async()=>{
 const {connection:c,requests}=mock({dropType:0x16});await c.connect();await assert.rejects(c.setHubName('x'.repeat(30)));assert.equal(requests.length,1);
 const task=c.setHubName('New-01'),rejection=assert.rejects(task);assert.equal(c.busy,true);await assert.rejects(c.getHubName(),/通信/);await assert.rejects(c.setHubName('Other'),/通信/);c.disconnect();await rejection;await assert.rejects(c.getHubName(),/つないで/);assert.equal(c.busy,false);
});
function ui(){
 const dom=new JSDOM('<details id="fileMenu"><div class="menu-group"></div></details>');dom.window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};dom.window.HTMLDialogElement.prototype.close=function(){this.open=false;};
 let connection={connected:true,sessionToken:{},hubName:'Class-01',getHubName:async()=>connection.hubName,setHubName:async name=>{writes.push(name);if(pause)await pause;if(failure)throw Error('NAK');connection.hubName=name;return name;}},allow=true,busy=false,hook=()=>{},pause,failure=false;
 const writes=[],prompts=[],manager=installHubNameManager({document:dom.window.document,getConnection:()=>connection,isBusy:()=>busy,runAction:fn=>fn(),confirmChange:message=>{prompts.push(message);hook();return allow;}}),d=dom.window.document;
 return {dom,d,manager,writes,prompts,get c(){return connection;},open:()=>manager.trigger.onclick(),input:text=>{d.getElementById('newHubName').value=text;d.getElementById('newHubName').oninput();},save:()=>d.getElementById('saveHubName').onclick(),allow:x=>allow=x,busy:x=>busy=x,hook:fn=>hook=fn,pause:x=>pause=x,fail:()=>failure=true,swap:()=>connection={...connection,sessionToken:{}}};
}
test('teacher dialog reads the current name, validates before confirmation and confirms the exact target and new name',async()=>{
 const f=ui();await f.open();assert.match(f.d.getElementById('currentHubName').textContent,/Class-01/);assert.equal(f.d.getElementById('newHubName').value,'Class-01');assert.equal(f.d.getElementById('saveHubName').disabled,true);
 f.input('あ'.repeat(10));assert.ok(f.d.getElementById('saveHubName').disabled);await f.save();assert.deepEqual(f.writes,[]);
 f.input('Class-02');f.allow(false);await f.save();assert.deepEqual(f.writes,[]);assert.match(f.prompts[0],/Class-01.*Class-02/);
 f.allow(true);await f.save();assert.deepEqual(f.writes,['Class-02']);assert.match(f.d.getElementById('hubNameStatus').textContent,/Class-02.*確認/);assert.equal(f.d.getElementById('saveHubName').disabled,true);f.dom.window.close();
});
test('disconnects, busy transfers, changed hubs and a reconnect during confirmation prevent stale-target writes',async()=>{
 for(const mode of ['busy','disconnect','swap','duringConfirm']){const f=ui();await f.open();f.input('Class-02');
  if(mode==='busy')f.busy(true);if(mode==='disconnect')f.c.connected=false;if(mode==='swap')f.swap();if(mode==='duringConfirm')f.hook(()=>{f.c.sessionToken={};});
  f.manager.sync();await f.save();assert.deepEqual(f.writes,[]);f.dom.window.close();
 }
});
test('pending changes lock controls, suppress duplicates and report an unconfirmed outcome on failure',async()=>{
 const f=ui();await f.open();f.input('Class-02');let finish;f.pause(new Promise(resolve=>finish=resolve));const task=f.save();assert.equal(f.d.getElementById('saveHubName').disabled,true);await f.save();assert.deepEqual(f.writes,['Class-02']);finish();await task;
 f.input('Class-03');f.fail();await assert.rejects(f.save(),/NAK/);assert.match(f.d.getElementById('hubNameStatus').textContent,/変更完了は確認できません/);assert.equal(f.d.getElementById('saveHubName').disabled,true);f.dom.window.close();
});

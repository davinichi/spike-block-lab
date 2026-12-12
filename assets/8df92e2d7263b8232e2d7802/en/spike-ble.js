// @ts-check
// SPIKE App 3 BLE protocol. Reference: https://lego.github.io/spike-prime-docs/
import {crc32} from './zip.js';
import {hubNameBytes,readHubNameResponse,hubSession} from './hub-name.js';
export const SERVICE='0000fd02-0000-1000-8000-00805f9b34fb';
export const RX='0000fd02-0001-1000-8000-00805f9b34fb';
export const TX='0000fd02-0002-1000-8000-00805f9b34fb';
/** @param {Iterable<number>} data */
export function encodeFrame(data) {
  const out=[0];let at=0,block=1;
  for (const b of data) {
    if (b>2) {out.push(b);block++;}
    if (b<=2 || block>84) {
      out[at]=b<=2 ? b*84+block+2 : 255;
      at=out.length;out.push(0);block=1;
    }
  }
  out[at]=block+2;
  return Uint8Array.from([...out.map(b=>b^3),2]);
}
/** @param {Iterable<number>} bytes */
export function decodePayload(bytes) {
  const data=Array.from(bytes,b=>b^3), out=[];
  let i=0;
  while (i<data.length) {
    const code=data[i++];
    if (code<3) throw Error('Invalid communication frame delimiter.');
    let delimiter=null,length;
    if (code===255) length=84;
    else {delimiter=Math.floor((code-2)/84);length=(code-2)%84;if(length===0){length=84;delimiter--;}length--;}
    const n=length;
    if(i+n>data.length) throw Error('Communication data was truncated.');
    out.push(...data.slice(i,i+n));i+=n;
    if (delimiter!==null && i<data.length) out.push(delimiter);
  }
  return Uint8Array.from(out);
}
export class FrameReader {
  /** @param {(frame:Uint8Array<ArrayBuffer>)=>void} onFrame */
  constructor(onFrame) {this.onFrame=onFrame;this.low=[];this.high=null;}
  push(bytes) {
    for(const b of bytes) {
      if(b===1) {this.high=[];continue;}
      if(b===2) {
        const packet=this.high??this.low;
        if(this.high!==null)this.high=null;else this.low=[];
        if(packet.length)this.onFrame(decodePayload(packet));
      } else {
        const queue=this.high??this.low;queue.push(b);
        if(queue.length>65536)throw Error('Communication data is too large. Reconnect to the hub.');
      }
    }
  }
}
/** @param {Uint8Array<ArrayBuffer>} bytes @param {number} seed */
export function alignedCRC(bytes, seed=0) {
  const padded=new Uint8Array(Math.ceil(bytes.length/4)*4);padded.set(bytes);return crc32(padded,seed);
}
export function connectionError(error,stage) {
  const name=error?.name??'Error',detail=error?.message??String(error);
  if(name==='NotFoundError'&&stage==='Select hub')return 'No hub was selected. Disconnect the official SPIKE app, press the Bluetooth button on the hub, and try again.';
  if(name==='SecurityError'||name==='NotAllowedError')return 'Bluetooth access is blocked by the browser. Open the app URL directly in a normal Chrome or Edge tab and check Bluetooth permissions for the site and device.';
  if(name==='NetworkError')return `Connection failed at ${stage}. Close the official SPIKE app and other connected tabs, restart the hub, and reconnect.`;
  return `Failed at ${stage}: ${detail}`;
}
export function bluetoothEnvironment(context=globalThis) {
  if(context.isSecureContext===false)return {available:false,message:'Open this app using HTTPS.'};
  if(!context.navigator?.bluetooth)return {available:false,message:'Bluetooth is unavailable in this browser. Open the app URL directly in a normal Chrome or Edge tab.'};
  const policy=context.document?.permissionsPolicy??context.document?.featurePolicy;
  if(policy?.allowsFeature&&!policy.allowsFeature('bluetooth'))return {available:false,message:'Bluetooth is not allowed in this embedded view. Open the app URL directly in a normal Chrome or Edge tab.'};
  return {available:true,message:'Disconnect the official SPIKE app, press the Bluetooth button on the hub, then select the hub.'};
}
export class SpikeConnection {
  /** @param {import('./types/connection-contracts.js').SpikeOptions} options */
  constructor({bluetooth=globalThis.navigator?.bluetooth,timeout=10000,handshakeTimeout=2000,onLog=()=>{},onConsole=()=>{},onChange=()=>{},onDevices=()=>{},onDeviceError=()=>{}}={}) {
    Object.assign(this,{bluetooth,timeout,handshakeTimeout,onLog,onConsole,onChange,onDevices,onDeviceError});/** @type {import('./types/connection-contracts.js').PendingFrame|null} */this.pending=null;this.device=/** @type {Partial<BluetoothDevice>|null} */ (null);this.busy=false;this.sensorParseWarned=false;
  }
  get connected(){return !!this.rx && !!this.device?.gatt?.connected;}
  get displayName(){return this.hubName||this.device?.name||'SPIKE PRIME';}
  async connect() {
    if(this.device)throw Error('Disconnect first, then reconnect.');
    if(!this.bluetooth)throw Error('This browser does not support Bluetooth connections. Open the app in Chrome on a Chromebook.');
    let stage='Select hub';
    const step=name=>{stage=name;this.onLog('Connection step: '+name);};
    try {
      step('Select hub');
      this.device=await this.bluetooth.requestDevice({filters:[{services:[SERVICE]}]});
      this.sessionToken={};this.hubName=null;
      this.onLog('Selected hub: '+(this.device.name||'SPIKE PRIME'));
      this.onDisconnected=()=>{this.onLog('Connection to the hub was lost.');this.reset(Error('Connection to the hub was lost.'));};
      /** @type {BluetoothDevice} */ (this.device).addEventListener('gattserverdisconnected',this.onDisconnected);
      step('Connect over Bluetooth');
      const server=await /** @type {BluetoothRemoteGATTServer} */ (this.device.gatt).connect();
      step('Check SPIKE communication service');
      const service=await server.getPrimaryService(SERVICE);
      step('Prepare communication');
      this.rx=await service.getCharacteristic(RX);this.tx=await service.getCharacteristic(TX);
      this.reader=new FrameReader(frame=>this.receive(frame));
      this.onNotify=e=>{try{/** @type {FrameReader} */ (this.reader).push(new Uint8Array(e.target.value.buffer,e.target.value.byteOffset,e.target.value.byteLength));}catch(error){this.onLog(error.message);this.disconnect();}};
      this.tx.addEventListener('characteristicvaluechanged',/** @type {EventListener} */ (this.onNotify));await this.tx.startNotifications();
      step('Read hub information');
      for(let attempt=1;attempt<=2;attempt++){
        this.onLog(`Bluetooth hub information request: ${attempt}/2`);
        try{await this.negotiate({timeout:this.handshakeTimeout,disconnectOnTimeout:false});break;}
        catch(error){if(attempt===2||error.name!=='TimeoutError'||!this.connected)throw error;}
      }
      step('Connected');
      this.onChange();return this.info;
    } catch(error) {
      this.onLog(`Connection failed: ${stage} / ${error?.name??'Error'} / ${error?.message??error}`);
      this.disconnect();throw Error(connectionError(error,stage));
    }
  }
  /** @param {{timeout?:number,disconnectOnTimeout?:boolean}} [options] */
  async negotiate(options) {
    const info=await this.request(Uint8Array.of(0),1,options);
    if(info.length<17)throw Error('Could not read hub information.');
    const v=new DataView(info.buffer,info.byteOffset,info.byteLength);
    this.info={rpc:info[1],firmware:`${info[5]}.${info[6]}.${v.getUint16(7,true)}`,packet:v.getUint16(9,true),message:v.getUint16(11,true),chunk:v.getUint16(13,true)};
    this.onLog(`Hub information: RPC ${this.info.rpc}.${info[2]} / firmware ${this.info.firmware} / packet ${this.info.packet} / message ${this.info.message} / chunk ${this.info.chunk}`);
    // SPIKE App's version is not the hub firmware version. Negotiate by protocol/capabilities.
    if(this.info.rpc!==1)throw Error(`Unsupported protocol (RPC ${this.info.rpc}). Save the log.`);
    if(this.info.packet<1 || this.info.chunk<4 || this.info.message<12)throw Error('Invalid transfer size reported by the hub. Save the log.');
    return this.info;
  }
  /** @param {Uint8Array<ArrayBuffer>} bytes */
  async writePacket(bytes){await /** @type {BluetoothRemoteGATTCharacteristic} */ (this.rx).writeValueWithoutResponse(bytes);}
  reset(error) {
    const device=this.device;
    this.device=null;this.rx=null;this.info=null;this.hubName=null;this.sessionToken=null;
    this.tx?.removeEventListener('characteristicvaluechanged',/** @type {EventListener} */ (this.onNotify));
    this.tx=null;/** @type {BluetoothDevice|null} */ (device)?.removeEventListener('gattserverdisconnected',/** @type {EventListener} */ (this.onDisconnected));
    if(this.pending){clearTimeout(this.pending.timer);this.pending.reject(error);this.pending=null;}
    this.onChange();
  }
  disconnect(){const device=this.device;this.reset(Error('Disconnected.'));device?.gatt?.disconnect();}
  /** @param {Uint8Array<ArrayBuffer>} frame */
  receive(frame) {
    if(frame[0]===0x21){const text=new TextDecoder().decode(frame.slice(1)).replace(/\0+$/,'');this.onConsole(text);this.onLog(text);}
    if(frame[0]===0x3c){
      let readings;
      try{readings=parseDevices(frame);}catch(error){
        this.onDeviceError('The connection is still active. '+error.message);
        if(!this.sensorParseWarned){
          this.sensorParseWarned=true;
          this.onLog(`Reading error (still connected): ${error.message}`);
          this.onLog(`Sensor notification ${frame.length} bytes / Hub OS ${this.info?.firmware??'Unknown'} / HEX ${Array.from(frame.slice(0,256),b=>b.toString(16).padStart(2,'0')).join(' ')}${frame.length>256?' ... (first 256 bytes)':''}`);
        }
        return;
      }
      this.onDevices(readings);
    }
    if(this.pending?.type===frame[0]) {const p=/** @type {import('./types/connection-contracts.js').PendingFrame} */ (this.pending);this.pending=null;clearTimeout(p.timer);p.resolve(frame);}
  }
  /** @param {Uint8Array<ArrayBuffer>} payload @param {number} type @param {{timeout?:number,disconnectOnTimeout?:boolean}} options @returns {Promise<Uint8Array<ArrayBuffer>>} */
  async request(payload,type,{timeout=this.timeout,disconnectOnTimeout=true}={}) {
    if(!this.connected)throw Error('Connect the hub first.');
    if(this.pending)throw Error('Wait for the previous request to finish.');
    const frame=encodeFrame(payload), packet=this.info?.packet??20;
    const response=new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{if(this.pending?.timer===timer){this.pending=null;reject(Object.assign(Error('No response from the hub. Reconnect and try again.'),{name:'TimeoutError'}));}},timeout);
      this.pending={resolve,reject,timer,type};
    });
    // Attach a handler before writes; a disconnect may reject while a write is pending.
    response.catch(()=>{});
    let cancelled=false;
    try {
      const writes=(async()=>{for(let i=0;i<frame.length;i+=packet){if(cancelled)throw Error('Disconnected.');await this.writePacket(frame.slice(i,i+packet));}})();
      const [,reply]=await Promise.all([writes,response]);if(!this.connected)throw Error('Connection to the hub was lost.');return reply;
    } catch(error){cancelled=true;if(disconnectOnTimeout||error.name!=='TimeoutError')this.disconnect();throw error;}
  }
  /** @param {Uint8Array<ArrayBuffer>} payload @param {number} type @param {string} label */
  async status(payload,type,label='Operation') {
    const response=await this.request(payload,type);
    if(response.length!==2||response[1]!==0)throw Error(`The hub rejected ${label} (${response[1]??'Invalid response'}).`);
  }
  /** @param {Uint8Array<ArrayBuffer>} payload @param {number} type @param {string} label */
  async prepareStatus(payload,type,label) {
    const response=await this.request(payload,type);
    if(response.length!==2||![0,1].includes(response[1]))throw Error(`Invalid response to ${label}.`);
    this.onLog(`${label}: ${response[1]===0?'Confirmed':'The target may not exist; the next request will check readiness'} (response ${response[1]})`);
  }
  /** @param {string} source @param {number} slot @param {(percent:number)=>void} progress */
  async upload(source, slot, progress=()=>{}) {
    if(this.busy)throw Error('Wait for the transfer to finish.');
    if(!this.info)throw Error('Connect the hub first.');
    if(!Number.isInteger(slot)||slot<0||slot>19)throw Error('Hub program slots range from 0 to 19.');
    const bytes=new TextEncoder().encode(source);
    if(!bytes.length||bytes.length>128*1024)throw Error('Programs must be no larger than 128 KiB to transfer.');
    this.busy=true;this.onChange();
    try {
      this.onLog(`Preparing transfer: confirm stop in slot ${slot}`);
      // A stopped hub can NAK Stop. Do not mistake that for a failed file upload.
      await this.prepareStatus(Uint8Array.of(0x1e,1,slot),0x1f,'Stop before transfer');
      this.onLog(`Preparing transfer: clear slot ${slot}`);
      // Official example clears the slot before upload; NAK is allowed for an empty slot.
      await this.prepareStatus(Uint8Array.of(0x46,slot),0x47,'Prepare destination');
      const name=new TextEncoder().encode('program.py\0');
      const start=new Uint8Array(1+name.length+1+4);start[0]=0x0c;start.set(name,1);start[1+name.length]=slot;
      new DataView(start.buffer).setUint32(2+name.length,alignedCRC(bytes),true);
      this.onLog(`Starting transfer: slot ${slot} / ${bytes.length} bytes`);
      await this.status(start,0x0d,'Start transfer');
      const chunkSize=Math.floor(Math.min(this.info.chunk,this.info.message-7)/4)*4;
      if(chunkSize<4)throw Error('Unsupported hub transfer size.');
      let crc=0;
      for(let i=0;i<bytes.length;i+=chunkSize) {
        const chunk=bytes.slice(i,i+chunkSize);crc=alignedCRC(chunk,crc);
        const data=new Uint8Array(7+chunk.length),v=new DataView(data.buffer);data[0]=0x10;v.setUint32(1,crc,true);v.setUint16(5,chunk.length,true);data.set(chunk,7);
        await this.status(data,0x11,`Transferring data ${i+chunk.length}/${bytes.length} bytes`);progress(Math.round((i+chunk.length)*100/bytes.length));
      }
      return {slot,bytes:bytes.length,crc};
    } finally {this.busy=false;this.onChange();}
  }
  async getHubName(){
    if(!this.connected||!this.info)throw Error('Connect the hub first.');
    if(this.busy||this.pending)throw Error('Wait for the previous request to finish.');
    const session=hubSession(this);this.busy=true;this.onChange();
    try{const name=readHubNameResponse(await this.request(Uint8Array.of(0x18),0x19));if(hubSession(this)!==session)throw Error('接続先が変わりました。');this.hubName=name;return name;}
    finally{this.busy=false;this.onChange();}
  }
  /** @param {string} value */
  async setHubName(value){
    const {name,bytes}=hubNameBytes(value);
    if(!this.connected||!this.info)throw Error('Connect the hub first.');
    if(this.busy||this.pending)throw Error('Wait for the previous request to finish.');
    const session=hubSession(this);let accepted=false;this.busy=true;this.onChange();
    try{
      const payload=new Uint8Array(bytes.length+2);payload[0]=0x16;payload.set(bytes,1);
      this.onLog('本体名の変更要求：'+name);await this.status(payload,0x17,'本体名の変更');accepted=true;
      if(hubSession(this)!==session)throw Error('接続先が変わりました。');
      const confirmed=readHubNameResponse(await this.request(Uint8Array.of(0x18),0x19));
      if(hubSession(this)!==session)throw Error('接続先が変わりました。');
      this.hubName=confirmed;if(confirmed!==name)throw Error('本体から読み取った名前が指定と一致しません。Current hub name: '+confirmed);
      this.onLog('変更後の本体名を確認：'+confirmed);return confirmed;
    }catch(error){if(accepted)throw Error('本体は変更を受け付けましたが、再確認できませんでした。再接続して本体名を読み直してください。'+error.message);throw error;}
    finally{this.busy=false;this.onChange();}
  }
  /** @param {number} slot */
  async clearSlot(slot){
    if(!Number.isInteger(slot)||slot<0||slot>19)throw Error('Hub program slots range from 0 to 19.');
    if(!this.connected||!this.info)throw Error('Connect the hub first.');
    if(this.busy||this.pending)throw Error('Wait for the previous request to finish.');
    this.busy=true;this.onChange();
    try{
      this.onLog(`Preparing deletion: stopping slot ${slot}`);
      await this.prepareStatus(Uint8Array.of(0x1e,1,slot),0x1f,'Stop before deletion');
      this.onLog(`Delete request: slot ${slot}`);
      // Unlike upload preparation, deletion must receive an explicit ACK.
      await this.status(Uint8Array.of(0x46,slot),0x47,'Delete program');
      this.onLog(`Deletion complete: slot ${slot} (hub acknowledged)`);
      return {slot};
    }finally{this.busy=false;this.onChange();}
  }
  /** @param {number} slot */
  async run(slot){if(this.busy)throw Error('Wait for the transfer to finish.');this.onLog(`Run requested: slot ${slot}`);await this.status(Uint8Array.of(0x1e,0,slot),0x1f,'Run program');}
  /** @param {number} slot */
  async stop(slot=0){if(this.busy)throw Error('Wait for the transfer to finish.');await this.status(Uint8Array.of(0x1e,1,slot),0x1f,'Stop program');}
  /** @param {number} interval */
  async observe(interval=500){if(this.busy)throw Error('Wait for the transfer to finish.');this.sensorParseWarned=false;const data=new Uint8Array(3);data[0]=0x28;new DataView(data.buffer).setUint16(1,interval,true);await this.status(data,0x29);}
}
// The published protocol describes 9-byte color records. Hub OS 1.8.149
// additionally sends a 0..100 reflection byte before the three RGB channels.
// Validate a COMPLETE layout; never scan forward past an unknown byte.
export function parseDevices(frame) {
  if(frame.length<3)throw Error('Sensor notification was truncated.');
  const v=new DataView(frame.buffer,frame.byteOffset,frame.byteLength),size=v.getUint16(1,true);
  if(frame[0]!==0x3c||size!==frame.length-3||frame.length>4096)throw Error('Invalid sensor notification size.');
  const lengths={0:2,1:21,2:26,10:12,11:4,12:9,13:4,14:11};
  const memo=new Map();let deepest={offset:-1,message:'Unrecognized sensor notification format.'};
  const issue=(i,message)=>{if(i>=deepest.offset)deepest={offset:i,message};};
  const visit=i=>{
    if(i===frame.length)return [{rows:[],ports:0}];
    if(memo.has(i))return memo.get(i);
    const type=frame[i],length=lengths[type],paths=[];
    if(!length){issue(i,`Unsupported sensor notification (type ${type}, offset ${i}).`);memo.set(i,paths);return paths;}
    for(const count of type===12?[10,9]:[length]){
      if(i+count>frame.length){issue(i,`Truncated sensor notification (type ${type}, offset ${i}, required ${count}, remaining ${frame.length-i}).`);continue;}
      let row=null;
      if(type>=10){
        const portIndex=frame[i+1];if(portIndex>5){issue(i,'Invalid port number in sensor notification.');continue;}
        const port='ABCDEF'[portIndex],bit=1<<portIndex;
        if(type===10){const deviceId=frame[i+2],position=v.getInt32(i+8,true),speed=v.getInt8(i+7);row={port,device:({48:'Medium motor',49:'Large motor',65:'Small motor'})[deviceId]??'Motor',deviceId,position,speed,text:`${position}° / ${speed}％`};}
        if(type===11){const value=frame[i+2],pressed=!!frame[i+3];if(value>100||frame[i+3]>1)continue;row={port,device:'Force sensor',value,pressed,text:`Force value ${value} / ${pressed?'Pressed':'Released'}`};}
        if(type===12){
          const color=v.getInt8(i+2),reflection=count===10?frame[i+3]:null,rgbAt=i+(count===10?4:3),rgb=[0,2,4].map(n=>v.getUint16(rgbAt+n,true));
          // Hub OS 1.8.149 real notifications can saturate RGB channels at 1024.
          if(color< -1||color>10||reflection>100||rgb.some(n=>n>1024)){issue(i,'Invalid color sensor values or format.');continue;}
          const colorName=['Black','Magenta','Purple','Blue','Sky blue','Turquoise','Green','Yellow','Orange','Red','White'][color]??'No color';
          row={port,device:'Color sensor',color,colorName,reflection,rgb,format:count===10?'reflection':'legacy',text:`Color: ${colorName}（${color}）\nReflected light: ${reflection===null?'Not provided by this hub':reflection+'％'}`};
        }
        if(type===13){const mm=v.getInt16(i+2,true);row={port,device:'Distance sensor',distance:mm<0?null:mm/10,text:mm<0?'Out of range':`${mm/10} cm`};}
        if(type===14)row={port,device:'3 x 3 color matrix',text:'Connected'};
        for(const tail of visit(i+count))if(!(tail.ports&bit)){paths.push({rows:[row,...tail.rows],ports:tail.ports|bit});if(paths.length>=2)break;}
      }else for(const tail of visit(i+count)){paths.push(tail);if(paths.length>=2)break;}
      if(paths.length>=2)break;
    }
    memo.set(i,paths);return paths;
  };
  const candidates=visit(3);
  if(!candidates.length)throw Error(deepest.message);
  if(candidates.length>1)throw Error('Ambiguous sensor notification format. Save the connection log.');
  return candidates[0].rows;
}

// @ts-check
// Standard SPIKE App 3 hub protocol over USB CDC (Web Serial).
// Transport reference: https://developer.chrome.com/blog/lego-education-spike-web-bluetooth-web-serial/
import {SpikeConnection,FrameReader} from './spike-ble.js?v=hub-name1';
export const LEGO_USB_VENDOR_ID=1684;
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join(' ');

export function usbEnvironment(context=globalThis){
  if(context.isSecureContext===false)return {available:false,message:'Open this app using HTTPS.'};
  if(!context.navigator?.serial)return {available:false,message:'USB is not available in this browser. Open the app in a regular Chrome or Edge tab.'};
  const policy=context.document?.permissionsPolicy??context.document?.featurePolicy;
  if(policy?.allowsFeature&&!policy.allowsFeature('serial'))return {available:false,message:'USB is not allowed in this embedded view. Open the app directly in a regular Chrome or Edge tab.'};
  return {available:true,message:'Connect SPIKE with a data-capable USB cable and turn it on. Disconnect the official SPIKE app, then choose your hub using Connect.'};
}
export function usbConnectionError(error,stage){
  if(error?.name==='NotFoundError')return 'No USB hub was selected. Check the data-capable cable and hub power, then try again.';
  if(['SecurityError','NotAllowedError'].includes(error?.name))return 'The browser did not allow USB access. Open a regular Chrome or Edge tab and check the site and device USB permissions.';
  if(error?.name==='NetworkError')return 'Could not open the USB port. Close the official SPIKE app and other connected tabs, then reconnect the cable.';
  return `USB connection failed at ${stage}: ${error?.message??error}`;
}

export class SpikeUsbConnection extends SpikeConnection{
  /** @param {import('./types/connection-contracts.js').SpikeUsbOptions} options */
  constructor({serial=globalThis.navigator?.serial,handshakeTimeout=2000,...options}={}){
    super(options);this.serial=serial;this.handshakeTimeout=handshakeTimeout;this.transport='usb';this.session=null;this.closePromise=null;this.opening=false;
  }
  get connected(){return !!this.session?.active&&!!this.session?.writer;}
  get closing(){return !!this.closePromise;}
  async connect(){
    if(this.session||this.opening||this.closing)throw Error('Wait for the USB connection to close before reconnecting.');
    if(!this.serial)throw Error('USB is not available in this browser. Open the app in a regular Chrome or Edge tab.');
    this.opening=true;
    let stage='Select hub';
    let diagnostics;
    const step=name=>{stage=name;this.onLog('USB connection: '+name);};
    try{
      // Must run directly from a user gesture; never auto-open remembered ports.
      const port=await this.serial.requestPort({filters:[{usbVendorId:LEGO_USB_VENDOR_ID}]});
      diagnostics={rxBytes:0,txBytes:0,frames:0,rxHead:[],handshaking:true};
      const identity=port.getInfo?.()??{};
      this.onLog(`USB diagnostics usb2: VID ${identity.usbVendorId??'unknown'} / PID ${identity.usbProductId??'unknown'} / baud 115200`);
      /** @type {import('./types/connection-contracts.js').SerialSession} */
      const session={port,active:true,reader:null,writer:null,loop:null,diagnostics};this.session=session;
      step('Open USB port');session.openPromise=port.open({baudRate:115200});await session.openPromise;
      if(!session.active)throw Error('Disconnected.');
      if(!port.readable||!port.writable)throw Error('Could not start USB communication.');
      session.reader=port.readable.getReader();session.writer=port.writable.getWriter();
      this.device={name:'SPIKE PRIME (USB)'};
      this.reader=new FrameReader(frame=>{if(diagnostics.handshaking){diagnostics.frames++;this.onLog(`USB handshake response: type ${frame[0]} / ${frame.length} bytes`);}this.receive(frame);});
      session.onDisconnect=()=>{if(this.session===session)void this.disconnect(Error('The USB cable was unplugged or the hub disconnected.'));};
      port.addEventListener?.('disconnect',/** @type {EventListener} */ (session.onDisconnect));
      session.loop=this.readLoop(session);
      step('Read hub information');
      // Like the official app, retry this read-only request once. Never retry
      // uploads or execution here, and never reset firmware/enter the REPL.
      for(let attempt=1;attempt<=2;attempt++){
        this.onLog(`USB hub info request: ${attempt}/2`);
        try{await this.negotiate({timeout:this.handshakeTimeout,disconnectOnTimeout:false});break;}
        catch(error){if(attempt===2||error.name!=='TimeoutError'||!this.connected)throw error;}
      }
      diagnostics.handshaking=false;
      step('Connected');this.onChange();return this.info;
    }catch(error){
      if(diagnostics){
        this.onLog(`USB diagnostics: sent ${diagnostics.txBytes} bytes / received ${diagnostics.rxBytes} bytes / complete frames ${diagnostics.frames}`);
        if(diagnostics.rxHead.length)this.onLog('USB initial RX HEX (up to 64 bytes): '+hex(diagnostics.rxHead));
        else this.onLog('USB received 0 bytes during setup. No hub info response was received.');
      }
      this.onLog(`USB connection failed: ${stage} / ${error?.name??'Error'} / ${error?.message??error}`);
      await this.disconnect(error);throw Error(usbConnectionError(error,stage));
    }finally{this.opening=false;}
  }
  /** @param {import('./types/connection-contracts.js').SerialSession} session */
  async readLoop(session){
    let failure=Error('The USB cable was unplugged or the hub disconnected.');
    try{
      while(session.active){
        const {value,done}=await /** @type {ReadableStreamDefaultReader<Uint8Array>} */ (session.reader).read();
        if(done)break;
        if(session.active&&value?.length){
          if(session.diagnostics.handshaking){
            session.diagnostics.rxBytes+=value.length;
            session.diagnostics.rxHead.push(...value.subarray(0,64-session.diagnostics.rxHead.length));
          }
          /** @type {FrameReader} */ (this.reader).push(value);
        }
      }
    }catch(error){failure=error;}
    finally{
      /** @type {ReadableStreamDefaultReader<Uint8Array>} */ (session.reader).releaseLock();
      if(session.active)void this.disconnect(failure);
    }
  }
  /** @param {Uint8Array<ArrayBuffer>} bytes */
  async writePacket(bytes){
    const session=this.session,writer=session?.writer;
    if(!writer)throw Error('Connect the hub first.');
    await writer.write(bytes);
    if(session.diagnostics.handshaking){session.diagnostics.txBytes+=bytes.length;this.onLog('USB initial TX HEX: '+hex(bytes.subarray(0,64)));}
    // Official SPIKE app spaces USB transport packets by 25 ms.
    await new Promise(resolve=>setTimeout(resolve,25));
  }
  disconnect(error=Error('Disconnected.')){
    const session=this.session;
    if(!session)return this.closePromise??Promise.resolve();
    session.active=false;this.session=null;this.device=null;this.info=null;this.hubName=null;
    session.port.removeEventListener?.('disconnect',/** @type {EventListener} */ (session.onDisconnect));
    if(this.pending){clearTimeout(this.pending.timer);this.pending.reject(error);this.pending=null;}
    this.onLog(error.message);
    const cleanup=async()=>{
      try{await session.openPromise;}catch{}
      try{await session.reader?.cancel();}catch{}
      await session.loop;
      try{await session.writer?.abort();}catch{}
      try{session.writer?.releaseLock();}catch{}
      try{await session.port.close();}catch(error){this.onLog('Closing USB port: '+error.message);}
    };
    this.closePromise=cleanup().finally(()=>{this.closePromise=null;this.onChange();});
    this.onChange();return this.closePromise;
  }
}

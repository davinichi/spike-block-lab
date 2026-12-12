import '../spike-ble.js';
export interface SpikeOptions {bluetooth?: Bluetooth; timeout?: number; handshakeTimeout?:number; onLog?:(message:string)=>void; onConsole?:(text:string)=>void; onChange?:()=>void; onDevices?:(readings:unknown[])=>void; onDeviceError?:(message:string)=>void;}
export interface SpikeUsbOptions extends Omit<SpikeOptions, 'bluetooth'> {serial?:Serial;}
declare module '../spike-ble.js' {interface SpikeConnection {bluetooth?: Bluetooth; timeout:number; handshakeTimeout:number; onLog:(message:string)=>void; onConsole:(text:string)=>void; onChange:()=>void; onDevices:(readings:unknown[])=>void; onDeviceError:(message:string)=>void;}}

export interface SerialDiagnostics {rxBytes:number;txBytes:number;frames:number;rxHead:number[];handshaking:boolean;}
export interface SerialSession {port:SerialPort;active:boolean;reader:ReadableStreamDefaultReader<Uint8Array>|null;writer:WritableStreamDefaultWriter<Uint8Array>|null;loop:Promise<void>|null;diagnostics:SerialDiagnostics;openPromise?:Promise<void>;onDisconnect?:()=>void;}
export interface PendingFrame {resolve:(frame:Uint8Array<ArrayBuffer>)=>void;reject:(error:Error)=>void;timer:ReturnType<typeof setTimeout>;type:number;}

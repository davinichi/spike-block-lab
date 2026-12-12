// @ts-check
// Compile-time contract cases only. Never executed or included in the public app.
import {createProjectHistory,installProjectHistory} from '../project-history.js';
/** @type {import('../types/project-contracts.js').Project} */
const project={format:"spike-block-lab",version:1,name:'Legacy work',workspace:{blocks:{languageVersion:0,blocks:[{type:'spike_start'}]}},language:'standard'};
const history=createProjectHistory({storage:localStorage,now:()=>123});
history.beforeReplace(project,'Before opening another work');history.baseline(project,false);history.checkpoint(project);history.clear(null);
// Optional provenance and existing extension data are preserved by the contract.
history.checkpoint({...project,importedFrom:{format:'legacy'},mergedFrom:['other'],customExtension:{retained:true}});
// @ts-expect-error A project version is a numeric literal, never a string.
history.checkpoint({...project,version:'1'});
// @ts-expect-error Blockly's block collection must remain an array.
history.checkpoint({...project,workspace:{blocks:{blocks:'lost blocks'}}});
// @ts-expect-error A project from a different app is not this app's saved format.
history.checkpoint({...project,format:'another-app'});
// @ts-expect-error History removal requires an entry identifier.
history.remove(123);
// @ts-expect-error Clearing history requires its stored text or null, not a checkbox value.
history.clear(true);
// @ts-expect-error Storage reads must return saved text or null.
createProjectHistory({storage:{getItem:()=>false,setItem(){},removeItem(){}}});
// @ts-expect-error The history clock is expressed in numeric milliseconds.
createProjectHistory({storage:localStorage,now:()=>new Date()});
// @ts-expect-error UI restoration must receive a project, not a filename callback.
installProjectHistory({document,storage:localStorage,getProject:()=>project,applyProject:(filename)=>filename.toUpperCase(),download(){},notify(){}});
/** @type {import('../types/project-contracts.js').ConnectionState} */
const state={connected:true,busy:false,displayName:'Hub'};
// @ts-expect-error The connected state must be a boolean.
state.connected='connected';
import {SpikeConnection} from '../spike-ble.js';
import {SpikeUsbConnection} from '../spike-usb.js';
const connection=new SpikeConnection({onLog:text=>text.toUpperCase(),onChange:()=>{}});
connection.request(new Uint8Array([1]),2,{timeout:1000});connection.upload('print(1)',0,n=>n.toFixed(0));
// @ts-expect-error BLE request payloads are binary, not strings.
connection.request('bad frame',2);
// @ts-expect-error Response message types are numeric.
connection.request(new Uint8Array(), 'ready');
// @ts-expect-error Slot numbers are numeric and distinct from names.
connection.run('shimada-00');
// @ts-expect-error Program source is text, not a binary buffer.
connection.upload(new Uint8Array(),0);
// @ts-expect-error Progress callbacks receive a number.
connection.upload('print(1)',0,(progress)=>progress.toUpperCase());
// @ts-expect-error SPIKE USB accepts the Web Serial API, not a port name.
new SpikeUsbConnection({serial:'COM3'});

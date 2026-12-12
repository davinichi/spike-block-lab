import {renderConnectionGuide} from './connection-guide.js';
import {installSampleManager} from './sample-manager.js';
import {createInitialView,installStartViewControl} from './initial-view.js';
import {installProjectHistory} from './project-history.js';
import {installHubNameManager} from './hub-name.js';
import {installPythonNamesUI} from './python-names.js';
import {installProjectMerge} from './project-merge.js?v=1.2.0';
import {convertProject,isForeignProject,installInteropUI} from './project-interop.js';
import {installNumericTextNormalization} from './numeric-text.js?v=1.0.1';
import {installNotices} from './notices.js?v=hint-label1';
import {installSlotManager} from './slot-manager.js?v=1.4.0';
import {SpikeUsbConnection,usbEnvironment} from './spike-usb.js?v=hub-name1';
import {installLanguageSwitch} from './language-switch.js?v=language-switch-20261201';
import {zipPythonFiles} from './python-files.js?v=1.0.1';
import {installCodePanel} from './code-panel.js?v=1.0.1';
import {DEBUG_EDITION} from './edition.js';
import {SensorMonitor,MONITOR_PORTS} from './sensor-monitor.js?v=1.0.1';
import {numericInputDefaults,ensureNumericInputShadows} from './numeric-inputs.js?v=1.0.1';
import {isMyBlockDefinition,outputNames} from './returns.js?v=1.0.1';
import {recordingReader,RecordingReceiver} from './recording.js';
import {configureMyBlockBlocks,installMyBlockFlyout,saveMyBlock} from './myblocks.js?v=1.0.1';
import {VERSION,validateProject} from './model.js';
import {setupClassroom,classroomToolbox,ensureComparisonInputs} from './classroom-blocks.js?v=1.3.1';
import {installCommonWorkspace,syncArgumentColours} from './common-blocks.js?v=1.0.1-fixed-loops1';
import {setBlockLanguage} from './blocks.js';
import {generateStandard} from './standard.js?v=1.3.1-comments2';
import {classroomSample,SAMPLE_NAMES} from './classroom-samples.js?v=1.4.1-sound100';
import {SpikeConnection,bluetoothEnvironment} from './spike-ble.js?v=hub-name1';
if(window.SBLStartup?.failed)throw Error('Startup was cancelled. Reload the page.');
let startupComplete=false;
const $=id=>document.getElementById(id), STORAGE='spike-block-lab-v1';
if(!DEBUG_EDITION)for(const value of ['pidRecording','syncGentle','syncNone','syncTrap','syncS','distanceRamp'])document.querySelector(`#sample option[value="${value}"]`)?.remove();
window.SBLStartup?.phase('Block editorの準備','Preparing the block editor');
setupClassroom(Blockly);configureMyBlockBlocks(Blockly,openMyBlockDialog);setBlockLanguage(Blockly,'standard');
const theme=Blockly.Theme.defineTheme('spikelab',{base:Blockly.Themes.Classic,fontStyle:{family:'"Yu Gothic UI", Meiryo, sans-serif',size:12},componentStyles:{workspaceBackgroundColour:'#fbfcfd',toolboxBackgroundColour:'#fff8d6',flyoutBackgroundColour:'#eef3f5',flyoutOpacity:1,scrollbarColour:'#b9c9ce',insertionMarkerColour:'#126c67'}});
const workspace=Blockly.inject('blocklyDiv',{toolbox:classroomToolbox(),theme,renderer:'zelos',media:new URL('../vendor/media/',import.meta.url).href,trashcan:true,grid:{spacing:24,length:2,colour:'#e5ebee',snap:false},zoom:{controls:true,wheel:true,startScale:.85,minScale:.35,maxScale:1.5},move:{scrollbars:true,drag:true,wheel:true},sounds:false});
installCommonWorkspace(workspace,Blockly);
const showInitialView=createInitialView({workspace,resize:()=>Blockly.svgResize(workspace)});
installStartViewControl({container:$('blocklyDiv'),showStart:()=>{workspace.markFocused();showInitialView(true);}});
const numericDefaults=numericInputDefaults(classroomToolbox());
installNumericTextNormalization(Blockly,{document,notice:$('numberInputNotice')});
workspace.registerButtonCallback('LAB_CREATE_VARIABLE',()=>{$('variableName').value='';$('variableError').textContent='';$('variableDialog').showModal();$('variableName').focus();});
const duplicate=Blockly.ContextMenuRegistry.registry.getItem('blockDuplicate');
Blockly.Msg.DUPLICATE_BLOCK='Duplicate';
if(duplicate)duplicate.callback=({block})=>{const data=block.toCopyData(true);if(!data)return;data.typeCounts=Object.create(null);for(const child of block.getDescendants(false))data.typeCounts[child.type]=(data.typeCounts[child.type]||0)+1;Blockly.clipboard.paste(data,block.workspace);};
workspace.getFlyout().setAutoClose(false);
workspace.addChangeListener(e=>{if(e.type===Blockly.Events.CLICK&&e.targetType==='workspace')workspace.getToolbox().clearSelection();});
$('variableCancel').onclick=()=>$('variableDialog').close();
$('variableForm').onsubmit=e=>{e.preventDefault();const name=$('variableName').value.trim();if(!name||name.length>40){$('variableError').textContent='Use a name with 1 to 40 characters.';return;}if(workspace.getVariableMap().getAllVariables().some(m=>Blockly.Names.equals(m.getName(),name))){$('variableError').textContent='That name is already in use.';return;}workspace.getVariableMap().createVariable(name);workspace.refreshToolboxSelection();$('variableDialog').close();saveLocal();};
installMyBlockFlyout(workspace,openMyBlockDialog);
let loading=false,dirty=false,latest=null,transferred=null,acting=false,checking=false,connecting=false,autosaveFailed=false;
const codePreview=installCodePanel({root:$('programLayout'),panel:$('codePanel'),splitter:$('codeSplitter'),trigger:$('showCode'),closeButton:$('closeCodePanel'),code:$('code'),status:$('codeStatus'),jumpButton:$('jumpToProgram'),programTab:$('codeProgramTab'),runtimeTab:$('codeRuntimeTab'),filename:$('codeFilename'),returnFocus:$('fileMenu').querySelector('summary'),beforeOpen:()=>openPanel(false,false),onResize:()=>Blockly.svgResize(workspace)});
let recordReceiver=null,slotManager=null,hubNameManager=null;
const logs=[];
function log(message){logs.push(`${new Date().toISOString()} ${message}`);if(logs.length>300)logs.shift();$('log').textContent=logs.join('\n');$('lastLog').textContent=message.slice(0,80);}
const notices=installNotices({workspace,programPanel:$('programNotice'),programText:$('buildStatus'),hint:$('editorHint'),programAction:$('programActionStatus'),saveNotice:$('saveNotice'),targets:{connect:$('connectStatus'),transfer:$('actionStatus'),sensor:$('sensorActionStatus'),recording:$('recordActionStatus')},onResize:()=>requestAnimationFrame(()=>Blockly.svgResize(workspace)),showConnection:()=>openPanel(true,false)});
function feedback(text,error=false,where='program'){notices.notify(text,error,where);}
function download(content,name,type='application/json') {const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
const filename=()=>($('projectName').value.trim()||'Project').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').slice(0,80);
const sensorMonitor=new SensorMonitor();
const connectionCallbacks={onLog:log,onConsole:text=>recordReceiver?.push(text),onChange:()=>{if(!connection.connected){transferred=null;sensorMonitor.disconnect();renderSensors();}update();},onDevices:readings=>{sensorMonitor.accept(readings);renderSensors();},onDeviceError:message=>{sensorMonitor.fail(message);renderSensors();}};
let connection=$('connectionMethod').value==='usb'?new SpikeUsbConnection(connectionCallbacks):new SpikeConnection(connectionCallbacks);
for(let i=0;i<20;i++)$('slot').add(new Option('Location '+i,String(i)));
for(const p of MONITOR_PORTS){
 const row=document.createElement('div'),title=document.createElement('dt'),port=document.createElement('span'),name=document.createElement('small'),value=document.createElement('dd'),text=document.createElement('span'),state=document.createElement('small');
 port.textContent='Port '+p;name.id='device'+p;text.id='value'+p;state.id='sensorState'+p;
 title.append(port,name);value.append(text,state);row.append(title,value);$('sensorValues').append(row);
}
function renderSensors(){
 const view=sensorMonitor.view();for(const row of view.rows){$('device'+row.port).textContent=row.device;$('value'+row.port).textContent=row.text;$('sensorState'+row.port).textContent=row.state;}
 $('sensorStatus').textContent=view.status;$('sensorUpdated').textContent=view.updated;$('sensorValues').classList.toggle('sensor-values-stale',!view.fresh);
}
async function startSensorReading(){
 sensorMonitor.start();renderSensors();
 try{await connection.observe(500);}catch(error){sensorMonitor.fail(error.message);renderSensors();throw error;}
}
renderSensors();setInterval(renderSensors,1000);
const projectInterop=installInteropUI({document,target:'sbl',download,getProject:()=>project()});
const projectMerge=installProjectMerge({document,getProject:()=>project(),applyProject:data=>{restore(data);dirty=true;},download,notify:feedback});
installPythonNamesUI({document,workspace,onSave:()=>{dirty=true;transferred=null;check();saveLocal();feedback('Python namesをSaveしました。');}});
const projectHistory=installProjectHistory({document,storage:localStorage,getProject:()=>project(),applyProject:data=>restore(data,{reason:'Restored from history'}),download,notify:feedback});
/** @returns {import('./types/project-contracts.js').Project} */
function project(){return {...(workspace.mergedFrom?{mergedFrom:workspace.mergedFrom}:{}),...(workspace.importedFrom?{importedFrom:workspace.importedFrom}:{}),format:'spike-block-lab',version:1,appVersion:VERSION,name:$('projectName').value,language:$('language').value,workspace:Blockly.serialization.workspaces.save(workspace)};}
function saveLocal(){if(loading||!startupComplete||window.SBLStartup?.failed)return;try{localStorage.setItem(STORAGE,JSON.stringify(project()));projectHistory.checkpoint(project());$('saveState').textContent='✓ Autosaved on this device';if(autosaveFailed){autosaveFailed=false;feedback('',false,'save');}}catch{autosaveFailed=true;$('saveState').textContent='Autosave failed. Use Save to download a project file.';feedback('Autosave failed. Use Save to download a project file.',true,'save');}}
function restore(data,{reason='Before opening a project',template=false,permission}={}){
  validateProject(data);const backup=project();
  if(startupComplete){const target=structuredClone(data);projectHistory.beforeReplace(backup,reason,{target,permission,retry:token=>{restore(target,{reason,template,permission:token});dirty=true;}});}
  loading=true;
  try{setBlockLanguage(Blockly,data.language);workspace.updateToolbox(classroomToolbox(data.language));Blockly.serialization.workspaces.load(data.workspace,workspace);$('projectName').value=data.name;$('language').value=data.language;workspace.clearUndo();}
  catch(error){setBlockLanguage(Blockly,backup.language);workspace.updateToolbox(classroomToolbox(backup.language));Blockly.serialization.workspaces.load(backup.workspace,workspace);throw error;}finally{loading=false;}
  workspace.importedFrom=data.importedFrom;workspace.mergedFrom=data.mergedFrom;projectInterop.update();projectMerge.update();
  transferred=null;dirty=false;check();
  if(startupComplete)projectHistory.baseline(project(),template);
  saveLocal();
  if(startupComplete)showInitialView();
}
function check(){
  if(checking)return;checking=true;
  try{
    for(const b of workspace.getAllBlocks(false))b.setWarningText(null);
    ensureNumericInputShadows(workspace,Blockly,numericDefaults);
    ensureComparisonInputs(workspace);
    syncArgumentColours(workspace);
    for(const block of workspace.getAllBlocks(false))if(['procedures_callnoreturn','procedures_callreturn','lab_call_outputs'].includes(block.type)&&!block.getInputsInline())block.setInputsInline(true);
    latest=generateStandard(workspace,Blockly.Python);codePreview.showSource(latest.programSource,'',latest.runtimeSource);notices.program();
  }catch(error){latest=null;notices.program(error.message,error.blockId);codePreview.showSource('',error.message);if(error.blockId)workspace.getBlockById(error.blockId)?.setWarningText(error.message);}
  finally{checking=false;}update();
}
function update(){
  slotManager?.sync();hubNameManager?.sync();
  const busy=acting||connection.busy||connection.closing, connected=connection.connected,environment=$('connectionMethod').value==='usb'?usbEnvironment():bluetoothEnvironment();
  $('connectionMethod').disabled=!!(busy||connected||connecting);
  $('connect').hidden=connected;$('disconnect').hidden=!connected;$('connect').disabled=busy||!environment.available;$('disconnect').disabled=busy;
  for(const id of ['upload','transferRun'])$(id).disabled=busy||!connected||!latest;
  $('run').disabled=busy||!connected||!latest||!transferred||transferred.source!==latest.source||transferred.slot!==Number($('slot').value);
  for(const id of ['stop','readSensors','retrieveRecording'])$(id).disabled=busy||!connected;
  $('stopSensors').disabled=busy||!connected||!sensorMonitor.active;
  renderConnectionGuide(document,{connected,busy,displayName:connection.displayName});for(const id of ['python','pythonCombined'])$(id).disabled=busy||!latest;
  $('transferNotice').textContent=`Storage location ${$('slot').value} のProgramを上書きします。「Transfer and run」は転送後すぐMovement始めます。`;
  $('connection').classList.toggle('connected',connected);$('connection').classList.toggle('connecting',connecting);
  $('connectionLabel').textContent=connecting?'Connecting to SPIKE':connected?'SPIKE connected':'SPIKE disconnected';
  const connectionDescription=connecting?'Connecting to SPIKE.':connected?`${connection.displayName}に接続中です。`:'SPIKE is not connected.';
  $('connection').title=connectionDescription+' Open connection and transfer';$('connection').setAttribute('aria-label',connectionDescription+' Open connection and transfer');
  $('connectionState').textContent=connected?`Hub OS ${connection.info?.firmware??'Checking'}`:environment.message;
}
async function action(fn,where='transfer'){if(acting)return;acting=true;feedback('',false,where);update();try{await fn();}catch(error){feedback(error.message,true,where);log(error.message);}finally{acting=false;update();}}
let connectionLayoutFrame=0;
function openPanel(open,focus=true){
  if(open)codePreview.setOpen(false,false);
  $('connectionPanel').hidden=!open;
  $('toggleConnectionPanel').setAttribute('aria-expanded',String(open));$('connection').setAttribute('aria-expanded',String(open));
  cancelAnimationFrame(connectionLayoutFrame);
  connectionLayoutFrame=requestAnimationFrame(()=>{connectionLayoutFrame=0;Blockly.svgResize(workspace);});
  if(focus)$(open?'closeConnectionPanel':'toggleConnectionPanel').focus();
}
document.addEventListener('keydown',event=>{if(event.key!=='Escape'||document.querySelector('dialog[open]'))return;if($('fileMenu').open){$('fileMenu').open=false;$('fileMenu').querySelector('summary').focus();event.preventDefault();return;}if(!$('codePanel').hidden){codePreview.setOpen(false);event.preventDefault();return;}if(!$('connectionPanel').hidden)openPanel(false);});
$('fileMenu').querySelector('.menu-items').addEventListener('click',event=>{if(event.target.closest('button,a'))$('fileMenu').open=false;});
document.addEventListener('pointerdown',event=>{if($('fileMenu').open&&!$('fileMenu').contains(event.target))$('fileMenu').open=false;});
$('connection').onclick=()=>{ $('fileMenu').open=false;openPanel($('connectionPanel').hidden);};
$('toggleConnectionPanel').onclick=()=>openPanel($('connectionPanel').hidden);$('closeConnectionPanel').onclick=()=>openPanel(false);
$('toggleLog').onclick=()=>{const open=$('logContent').hidden;$('logContent').hidden=!open;$('toggleLog').setAttribute('aria-expanded',String(open));Blockly.svgResize(workspace);};
workspace.addChangeListener(event=>{if(loading||checking||event.isUiEvent)return;dirty=true;transferred=null;check();saveLocal();});
$('projectName').oninput=()=>{dirty=true;saveLocal();};
$('saveProject').onclick=()=>{try{download(JSON.stringify(project(),null,2),filename()+'.spikelab');dirty=false;feedback('Started downloading the project file.',false,'save');}catch(error){feedback(error.message,true,'save');log(error.message);}};
$('openProject').onclick=()=>{if(!dirty||confirm('This will replace your current project. Save it first if you want to keep it.'))$('projectFile').click();};
$('projectFile').onchange=()=>action(async()=>{const file=$('projectFile').files[0];if(!file)return;try{if(file.size>2*1024*1024)throw Error('2 MiBまでのProjectを選んでください。');const data=JSON.parse(await file.text());if(isForeignProject(data,'sbl')){const report=convertProject(data,'sbl',file.name);validateProject(report.project);if(!await projectInterop.review(report))return;restore(report.project);dirty=true;}else restore(data);}finally{$('projectFile').value='';}},'program');
$('newProject').onclick=()=>{try{if(dirty&&!confirm('Start a new program? Your current work will be kept in history.'))return;restore({format:'spike-block-lab',version:1,name:'MyProgram',language:$('language').value,workspace:{blocks:{languageVersion:0,blocks:[{type:'spike_start',x:60,y:40}]}}},{reason:'Before creating a new program',template:true});dirty=true;}catch(e){feedback(e.message,true,'save');}};
const sampleBuiltins=Object.fromEntries([...$('sample').options].filter(o=>o.value).map(o=>[o.value,{title:o.text,project:{format:'spike-block-lab',version:1,name:SAMPLE_NAMES[o.value],language:'standard',workspace:classroomSample(o.value)}}]));
installSampleManager({document,storage:localStorage,select:$('sample'),trigger:$('manageSamples'),builtins:sampleBuiltins,download,baseURL:new URL(document.documentElement.lang==='en'?'../samples/':'./samples/',document.baseURI),onOpen:data=>{try{if(dirty&&!confirm('Open this sample? Your current work will be kept in history.'))return;restore(data,{reason:'Before opening a sample',template:true});dirty=true;}catch(e){feedback(e.message,true,'save');}}});
$('language').onchange=()=>{restore(project());dirty=true;};
$('undo').onclick=()=>workspace.undo(false);$('redo').onclick=()=>workspace.undo(true);$('fit').onclick=()=>workspace.zoomToFit();$('slot').onchange=update;
$('connect').onclick=()=>action(async()=>{connecting=true;update();if($('connectionMethod').value==='bluetooth')feedback('Select your hub name from the list at the top left.',false,'connect');try{const info=await connection.connect();log(`Connected: ${connection.displayName}, Hub OS ${info.firmware}`);sensorMonitor.connect();renderSensors();try{await startSensorReading();feedback('Connected. Device readings update about every 0.5 seconds.',false,'connect');}catch(error){feedback('Connected, but readings could not be started. '+error.message,true,'connect');}}finally{connecting=false;update();}},'connect');
$('connectionMethod').onchange=()=>{if(connection.connected||acting||connection.closing)return;connection=$('connectionMethod').value==='usb'?new SpikeUsbConnection(connectionCallbacks):new SpikeConnection(connectionCallbacks);transferred=null;update();};
$('disconnect').onclick=()=>action(async()=>{await connection.disconnect();feedback('Disconnected. Select a slot on the hub to run your program.',false,'connect');},'connect');
async function transfer(run){
  if(!latest)return;const slot=Number($('slot').value),source=latest.source;
  transferred=null;$('progress').hidden=false;$('progress').value=0;$('transferStatus').textContent='Transferring...';
  try{const result=await connection.upload(source,slot,n=>$('progress').value=n);transferred={slot,source};$('transferStatus').textContent=`Storage location ${slot} への転送応答を確認しました。`;log(`Transfer complete: slot ${slot}, ${result.bytes} bytes, CRC ${result.crc.toString(16)}`);if(run){await connection.run(slot);$('transferStatus').textContent+=' Run command sent.';}}
  catch(error){$('transferStatus').textContent=transferred?'Saved, but the run command failed.':'転送は完了していません。Check the nearby error and the communication log.';throw error;}finally{$('progress').hidden=true;}
}
$('upload').onclick=()=>action(()=>transfer(false));$('transferRun').onclick=()=>action(()=>transfer(true));
$('run').onclick=()=>action(async()=>{if(transferred&&latest?.source===transferred.source)await connection.run(transferred.slot);});
$('stop').onclick=()=>action(async()=>{await connection.stop(Number($('slot').value));feedback('Stop command sent.',false,'transfer');});
$('readSensors').onclick=()=>action(startSensorReading,'sensor');
$('stopSensors').onclick=()=>action(async()=>{await connection.observe(0);sensorMonitor.stop();renderSensors();},'sensor');
$('python').onclick=()=>{if(latest)download(zipPythonFiles(latest),filename()+'-python.zip','application/zip');};
$('pythonCombined').onclick=()=>{if(latest)download(latest.source,filename()+'.py','text/x-python');};
$('help').onclick=()=>$('helpDialog').showModal();
slotManager=installSlotManager({dialog:$('slotManagerDialog'),trigger:$('manageSlots'),closeButton:$('closeSlotManager'),select:$('deleteSlotNumber'),deleteButton:$('deleteSlotProgram'),status:$('slotDeleteStatus'),hubLabel:$('slotManagerHub'),getConnection:()=>connection,isBusy:()=>acting||connecting||connection.busy||connection.closing,runAction:action,onDeleted:slot=>{if(transferred?.slot===slot){transferred=null;$('transferStatus').textContent=`Slot ${slot} was deleted. Upload again before running.`;}feedback(`The hub acknowledged deletion of slot ${slot}.`,false,'transfer');update();}});
hubNameManager=installHubNameManager({document,getConnection:()=>connection,isBusy:()=>acting||connecting||connection.busy||connection.closing||!!connection.pending,runAction:fn=>action(fn,'connect')});

$('retrieveRecording').onclick=()=>action(async()=>{
  const name=$('recordName').value.trim(),slot=Number($('recordSlot').value);
  const token=Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('');
  const source=recordingReader(name,token);
  if(!confirm(`Retrieve recording ${name}? This stops the running program and overwrites slot ${slot} with a retrieval program. Save the project in that slot first. The recording file will not be deleted.`))return;
  const receiver=new RecordingReceiver(token,size=>{$('recordStatus').textContent=`Retrieving... ${size} bytes`;});recordReceiver=receiver;
  try{
    log(`Retrieve recording: ${name} / file /flash/sbl_${name}.csv / retrieval slot ${slot}`);
    transferred=null;await connection.upload(source,slot,()=>{});await connection.run(slot);
    const deadline=Date.now()+180000;
    while(!receiver.finished){if(!connection.connected)throw Error('Disconnected. Reconnect to retrieve the recording.');if(Date.now()>deadline)throw Error('No recording response. Check the recording name and hub file support.');await new Promise(resolve=>setTimeout(resolve,100));}
    if(receiver.error)throw receiver.error;
    download(receiver.bytes,name+'.csv','text/csv;charset=utf-8');$('recordStatus').textContent=`Verified and saved ${name}.csv (${receiver.size} bytes).`;
  }catch(error){$('recordStatus').textContent=error.message;throw error;}finally{recordReceiver=null;}
},'recording');
$('saveLog').onclick=()=>download(JSON.stringify({appVersion:VERSION,userAgent:navigator.userAgent,hub:connection.info,logs},null,2),'spike-test-log.json');
$('clearLog').onclick=()=>{logs.length=0;$('log').textContent='';$('lastLog').textContent='Log cleared';};
let editingMyBlockId=null;
function myBlockArgumentRow(name='',id=''){
  const row=document.createElement('div');row.className='myblock-argument';row.dataset.parameterId=id;
  const input=document.createElement('input');input.value=name;input.maxLength=40;input.placeholder='e.g. distance';input.setAttribute('aria-label','Input name');
  const remove=document.createElement('button');remove.type='button';remove.textContent='Remove';remove.onclick=()=>row.remove();
  row.append(input,remove);$('myBlockArguments').append(row);
}
function myBlockReturnRow(name=''){
 const row=document.createElement('div');row.className='myblock-argument';const input=document.createElement('input');input.value=name;input.maxLength=40;input.placeholder='e.g. distance';input.setAttribute('aria-label','Return value name');const remove=document.createElement('button');remove.type='button';remove.textContent='Remove';remove.onclick=()=>row.remove();row.append(input,remove);$('myBlockReturns').append(row);
}
function showMyBlockReturns(){$('myBlockReturnSettings').hidden=$('myBlockReturn').value!=='number';if($('myBlockReturn').value==='number'&&!$('myBlockReturns').children.length)myBlockReturnRow('value');}
$('myBlockReturn').onchange=showMyBlockReturns;
$('myBlockAddReturn').onclick=()=>{if($('myBlockReturns').children.length>=8){$('myBlockError').textContent='You can have up to 8 return values.';return;}myBlockReturnRow();};
function openMyBlockDialog(id=null){
  editingMyBlockId=id;const def=id?workspace.getBlockById(id):null;
  $('myBlockReturn').value=def?.type==='procedures_defreturn'?'number':'none';$('myBlockReturns').replaceChildren();for(const name of outputNames(def))myBlockReturnRow(name);showMyBlockReturns();
  $('myBlockTitle').textContent=def?'Edit My Block':'Make a My Block';
  $('myBlockName').value=def?.getFieldValue('NAME')??'';$('myBlockArguments').replaceChildren();$('myBlockError').textContent='';
  for(const model of def?.getVarModels()??[])myBlockArgumentRow(model.getName(),model.getId());
  $('myBlockSubmit').textContent=def?'Save changes':'Create';$('myBlockDialog').showModal();$('myBlockName').focus();
}
$('createMyBlock').onclick=()=>openMyBlockDialog();
$('myBlockAddArgument').onclick=()=>{if($('myBlockArguments').children.length>=8){$('myBlockError').textContent='You can have up to 8 inputs.';return;}myBlockArgumentRow();$('myBlockArguments').lastElementChild.querySelector('input').focus();};
$('myBlockCancel').onclick=()=>$('myBlockDialog').close();
$('myBlockForm').onsubmit=event=>{
  event.preventDefault();
  try{
    const rows=[...$('myBlockArguments').children].map(row=>({id:row.dataset.parameterId,name:row.querySelector('input').value}));
    const def=saveMyBlock(Blockly,workspace,$('myBlockName').value,rows,editingMyBlockId,$('myBlockReturn').value==='number',[...$('myBlockReturns').children].map(row=>row.querySelector('input').value.trim()));
    syncArgumentColours(workspace);
    for(const block of workspace.getAllBlocks(false))if(['procedures_callnoreturn','procedures_callreturn','lab_call_outputs'].includes(block.type)&&!block.getInputsInline())block.setInputsInline(true);workspace.refreshToolboxSelection();dirty=true;check();saveLocal();$('myBlockDialog').close();workspace.centerOnBlock(def.id);
    feedback(outputNames(def).length?'Add an expression to each return value. Put round call blocks in number inputs, or connect a call that stores results in variables as a statement.':'Add instructions inside the definition, then connect a call with the same name below Start.');
  }catch(error){$('myBlockError').textContent=error.message;}
};
$('exportMyBlocks').onclick=()=>{const state=Blockly.serialization.workspaces.save(workspace),defs=state.blocks.blocks.filter(isMyBlockDefinition);if(!defs.length){feedback('Create a My Block before exporting.',true);return;}download(JSON.stringify({format:'spike-block-library',version:1,workspace:{...state,blocks:{...state.blocks,blocks:defs}}},null,2),'my-blocks.spikeblocks');};
$('importMyBlocks').onclick=()=>$('libraryFile').click();
$('libraryFile').onchange=()=>action(async()=>{
  const file=$('libraryFile').files[0];if(!file)return;
  try{
    if(file.size>1024*1024)throw Error('Choose a file no larger than 1 MiB.');
    const data=JSON.parse(await file.text());if(data.format!=='spike-block-library'||data.version!==1)throw Error('Choose a SPIKE My Blocks library file.');
    validateProject({format:'spike-block-lab',version:1,name:'library',language:'standard',workspace:data.workspace});
    const backup=project(),defs=data.workspace.blocks.blocks,existing=backup.workspace.blocks.blocks;
    if(!defs.length||defs.some(b=>!isMyBlockDefinition(b)))throw Error('Check the My Block definitions.');
    const names=new Set(existing.filter(isMyBlockDefinition).map(b=>b.fields.NAME.toLowerCase()));
    for(const b of defs){const key=b.fields.NAME.toLowerCase();if(names.has(key))throw Error('A My Block with the same name already exists.');names.add(key);}
    const map=new Map(),blockMap=new Map(),variables=backup.workspace.variables??[];
    for(const variable of data.workspace.variables??[]){let target=variables.find(v=>v.name===variable.name);if(!target){target={...variable,id:crypto.randomUUID()};variables.push(target);}map.set(variable.id,target.id);}
    function remap(value){if(!value||typeof value!=='object')return;if(value.type){const old=value.id;value.id=crypto.randomUUID();if(old)blockMap.set(old,value.id);}if(value.fields?.VAR?.id)value.fields.VAR.id=map.get(value.fields.VAR.id)??value.fields.VAR.id;if(value.extraState?.parameterId)value.extraState.parameterId=map.get(value.extraState.parameterId)??value.extraState.parameterId;if(value.fields)for(const [key,field] of Object.entries(value.fields))if(/^OUT\d+$/.test(key)&&field?.id)field.id=map.get(field.id)??field.id;if(value.extraState?.params)for(const p of value.extraState.params)p.id=map.get(p.id)??p.id;for(const child of Object.values(value))remap(child);}
    remap(defs);const bottom=Math.max(0,...existing.map(b=>b.y??0))+350;defs.forEach((b,i)=>{b.x=50+i*300;b.y=bottom;});
    backup.workspace.pythonNames??={variables:{},procedures:{}};for(const [kind,idMap] of [['variables',map],['procedures',blockMap]])for(const [old,name] of Object.entries(data.workspace.pythonNames?.[kind]??{})){const id=idMap.get(old);if(id&&!Object.hasOwn(backup.workspace.pythonNames[kind],id))backup.workspace.pythonNames[kind][id]=name;}
    backup.workspace.variables=variables;backup.workspace.blocks.blocks.push(...defs);restore(backup);dirty=true;feedback('My Blocks imported.');
  }finally{$('libraryFile').value='';}
},'program');
new ResizeObserver(()=>Blockly.svgResize(workspace)).observe($('blocklyDiv'));
window.addEventListener('resize',()=>Blockly.svgResize(workspace));window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
window.SBLStartup?.phase('SaveしたProjectの復元','Restoring the saved project');
try{const saved=localStorage.getItem(STORAGE);if(saved)restore(JSON.parse(saved));else restore({format:'spike-block-lab',version:1,name:'DisplayTest',language:'standard',workspace:classroomSample('lights')});}
catch(error){log('Could not restore: '+error.message);throw Error('SaveしたProjectを復元できませんでした。元の自動Saveは変更していません。', {cause:error});}

installLanguageSwitch({save:()=>localStorage.setItem(STORAGE,JSON.stringify(project())),connected:()=>connection.connected,clearDirty:()=>{dirty=false;}});

// Do not autosave a partial workspace while startup or restoration is incomplete.
await new Promise(resolve=>setTimeout(resolve,0));
startupComplete=true;
window.SBLStartup?.ready();
showInitialView();

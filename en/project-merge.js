import {validateProject} from './model.js';
const clone=x=>structuredClone(x),fold=x=>String(x).toLowerCase();
const isDef=b=>['procedures_defnoreturn','procedures_defreturn'].includes(b.type);
const isCall=b=>['procedures_callnoreturn','procedures_callreturn','lab_call_outputs'].includes(b.type);
const isEvent=b=>['lab_when','lab_when_changed','lab_message_hat'].includes(b.type);
function visit(nodes,fn){for(const b of nodes){fn(b);for(const input of Object.values(b.inputs??{}))for(const key of ['shadow','block'])if(input[key])visit([input[key]],fn);if(b.next?.block)visit([b.next.block],fn);}}
function reserve(base,used,max=40){base=String(base).trim()||'Project';let value=base.slice(0,max),i=2;while(used.has(fold(value))){const suffix='_'+i++;value=base.slice(0,max-suffix.length)+suffix;}used.add(fold(value));return value;}
const disabled=b=>b.enabled===false||b.disabledReasons?.length>0;
function disable(b){b.disabledReasons=[...new Set([...(b.disabledReasons??[]),'MANUALLY_DISABLED'])];}
function resource(b){if(/^lab_list_/.test(b.type))return 'list';if(['lab_text_get','lab_text_set'].includes(b.type))return 'text';if(['lab_pid','lab_pid_reset'].includes(b.type))return 'pid';if(['lab_message_hat','lab_broadcast','lab_message_wait'].includes(b.type))return 'message';if(b.type==='lab_log_start')return 'log';return null;}
export function mergeProjects(current,entries,{mode='sequence',variables='separate',idFactory=()=>crypto.randomUUID()}={}){
 if(!['sequence','parallel'].includes(mode)||!['separate','shared'].includes(variables))throw Error('集約方法を選んでください。');
 if(!Array.isArray(entries)||entries.length<1||entries.length>8)throw Error('追加するProjectは1回に1〜8個選んでください。');
 const inputs=[{project:current,filename:(current.name||'MyProgram')+'_集約前.spikelab'},...entries];
 for(const entry of inputs){validateProject(entry.project);if(entry.project.format!=='spike-block-lab')throw Error('SBLでSaveした.spikelabProjectを選んでください。');visit(entry.project.workspace.blocks.blocks,b=>{if(b.type==='blocklab_unconverted')throw Error('赤い「要確認」が残っています。機種に合うブロックへ置き換えてから集約してください。');});}
 const result=clone(current),ws=result.workspace,roots=ws.blocks.blocks,usedVars=new Set(),usedDefs=new Set(),usedIds=new Set(),resources=new Map();
 ws.pythonNames??={variables:{},procedures:{}};
 const allVariables=ws.variables??=[];const changes=[],notes=[],groups=[{label:current.name||'現在のProject',roots:[...roots]}];
 const currentParameters=new Set();for(const def of roots.filter(isDef))for(const p of def.extraState?.params??[])if(p.id)currentParameters.add(p.id);
 for(const v of allVariables){usedVars.add(fold(v.name));usedIds.add(v.id);}
 const newId=()=>{let id;do{id=idFactory();}while(usedIds.has(id));usedIds.add(id);return id;};
 for(const b of roots.filter(isDef)){const key=fold(b.fields?.NAME);if(usedDefs.has(key))throw Error('現在のProjectに同名のMy Blocksがあります。先に名前を整理してください。');usedDefs.add(key);}
 visit(roots,b=>{if(b.id)usedIds.add(b.id);const kind=resource(b);if(kind){if(!resources.has(kind))resources.set(kind,new Set());resources.get(kind).add(fold(b.fields?.[kind==='message'?'MESSAGE':'NAME']??''));}});
 for(const [index,entry] of entries.entries()){
  const data=clone(entry.project),label=String(data.name||entry.filename||'Project').slice(0,30),prefix=label+'_',incoming=data.workspace.blocks.blocks,vm=new Map(),names=new Map(),definitions=new Map(),named=new Map();
  const duplicateDefs=new Set();
  for(const b of incoming.filter(isDef)){
   const old=String(b.fields?.NAME??'');if(!old||duplicateDefs.has(fold(old)))throw Error(label+'に同名or名前のないMy Blocksがあります。');duplicateDefs.add(fold(old));
   const name=reserve(usedDefs.has(fold(old))?prefix+old:old,usedDefs,60);definitions.set(fold(old),name);if(name!==old)changes.push(`${label}：My Blocks「${old}」→「${name}」`);
  }
  // Parameters stay local and separate even when ordinary variables are shared.
  const parameters=new Set();for(const def of incoming.filter(isDef))for(const p of def.extraState?.params??[])if(p.id)parameters.add(p.id);
  for(const v of data.workspace.variables??[]){
   const parameter=parameters.has(v.id);let target=variables==='shared'&&!parameter?allVariables.find(x=>fold(x.name)===fold(v.name)&&!currentParameters.has(x.id)):null;
   if(target&&(target.type??'')!==(v.type??''))throw Error(label+'の同名Variablesの種類が違います。Projectごとに名前を分けてください。');
   if(!target){const name=reserve(variables==='separate'||parameter?prefix+v.name:v.name,usedVars);target={...v,id:newId(),name};allVariables.push(target);}
   if(parameter)currentParameters.add(target.id);
   if(data.workspace.pythonNames?.variables?.[v.id]&&!Object.hasOwn(ws.pythonNames.variables,target.id))ws.pythonNames.variables[target.id]=data.workspace.pythonNames.variables[v.id];
   vm.set(v.id,target.id);names.set(v.name,target.name);if(v.name!==target.name)changes.push(`${label}：Variables・parameter「${v.name}」→「${target.name}」`);
  }
  visit(incoming,b=>{
   const previousId=b.id;b.id=newId();if(isDef(b)&&data.workspace.pythonNames?.procedures?.[previousId])ws.pythonNames.procedures[b.id]=data.workspace.pythonNames.procedures[previousId];
   if(isDef(b))b.fields.NAME=definitions.get(fold(b.fields.NAME));
   if(isCall(b)){
    const old=b.extraState?.name;if(!definitions.has(fold(old)))throw Error(label+'の呼び出し先「'+old+'」のdefineがありません。');
    b.extraState.name=definitions.get(fold(old));
   }
   for(const [field,value] of Object.entries(b.fields??{}))if((field==='VAR'||/^OUT\d+$/.test(field))&&value?.id){if(!vm.has(value.id))throw Error(label+'のVariables情報が不足しています。');value.id=vm.get(value.id);value.name=names.get(value.name)??allVariables.find(v=>v.id===value.id)?.name;}
   if(b.extraState?.params)b.extraState.params=b.extraState.params.map(p=>typeof p==='string'?(names.get(p)??p):{...p,id:vm.get(p.id)??p.id,name:names.get(p.name)??p.name});
   if(b.type==='lab_argument'){
    const old=b.extraState?.name??b.fields?.ARG_NAME;b.extraState={...b.extraState,parameterId:vm.get(b.extraState?.parameterId)??b.extraState?.parameterId,name:names.get(old)??old};if(b.fields?.ARG_NAME)b.fields.ARG_NAME=names.get(old)??old;
   }
   const kind=resource(b);if(kind&&variables==='separate'){
    const field=kind==='message'?'MESSAGE':'NAME',old=String(b.fields?.[field]??''),key=kind+'\0'+old;
    if(!named.has(key)){
     if(!resources.has(kind))resources.set(kind,new Set());const name=reserve(kind==='log'?`P${index+1}_`+old.replace(/[^A-Za-z0-9_-]/g,'_'):prefix+old,resources.get(kind),kind==='log'?31:40);named.set(key,name);changes.push(`${label}：${kind}「${old}」→「${name}」`);
    }
    b.fields={...b.fields,[field]:named.get(key)};
   }
  });
  roots.push(...incoming);groups.push({label,roots:incoming});
 }
 let wrappers=0,eventCount=0;
 if(mode==='sequence'){
  const calls=[];
  for(const group of groups)for(const b of group.roots){
   if(isEvent(b)){eventCount++;disable(b);continue;}
   if(b.type!=='spike_start')continue;
   const name=reserve(group.label+'_処理'+(++wrappers),usedDefs,60),call={type:'procedures_callnoreturn',id:newId(),extraState:{name,params:[]}};
   if(disabled(b))disable(call);
   const position=roots.indexOf(b);roots[position]={type:'procedures_defnoreturn',id:b.id??newId(),fields:{NAME:name},extraState:{params:[]},...(b.next?{inputs:{STACK:b.next}}:{}),...(b.icons?{icons:clone(b.icons)}:{})};if(!disabled(b))calls.push(call);
  }
  let next;for(const b of calls.reverse())next={...b,...(next?{next:{block:next}}:{})};roots.unshift({type:'spike_start',id:newId(),x:50,y:40,...(next?{next:{block:next}}:{})});
  if(eventCount)notes.push(`Events${eventCount}個はdisabledにしました。必要なものを右クリックしてenabledにしてください。`);
  notes.push('並行処理を前提とした待ち条件は、順番に実行すると終了しない場合があります。必要then同時実行を選んでください。');
  notes.push('「end program」や終わらない繰り返しがあると、後続の処理へ進みません。');
 }else{eventCount=roots.filter(isEvent).length;notes.push('複数のStart・Eventsが同時にMovementます。同じmotorや設定の競合を確認してください。');}
 if(roots.filter(isDef).length>32)throw Error('集約後のMy Blocksが3pairを超えます。Projectを分けてください。');
 const activeHats=roots.filter(b=>(b.type==='spike_start'||isEvent(b))&&!disabled(b)).length;if(activeHats>16)throw Error('enabledなUse no more than 16 Start and event blocks in total.');
 let y=40;for(const b of roots){b.x=b.type==='spike_start'?50:420;b.y=y;let count=0;visit([b],()=>count++);y+=Math.max(160,count*40+80);}
 result.name=(String(current.name||'MyProgram').slice(0,76)+'_集約').slice(0,80);result.language='standard';
 result.mergedFrom=[{filename:inputs[0].filename,original:clone(current)}];
 for(const entry of entries)result.mergedFrom.push({filename:entry.filename||entry.project.name+'.spikelab',original:clone(entry.project)});
 validateProject(result);const bytes=new TextEncoder().encode(JSON.stringify(result,null,2)).length;if(bytes>2*1024*1024)throw Error('元Projectを含めるとSaveファイルが2MiBを超えます。追加するProjectを減らしてください。');
 return {project:result,changes,notes,wrappers,eventCount,activeHats,sourceCount:result.mergedFrom.length};
}

export function installProjectMerge({document,getProject,applyProject,download,notify}){
 const menu=document.getElementById('fileMenu'),container=menu.querySelector('.menu-group')??menu;
 const button=document.createElement('button');button.id='mergeProjects';button.textContent='Combine projects';container.append(button);
 const input=document.createElement('input');input.type='file';input.multiple=true;input.accept='.spikelab,.json';input.hidden=true;document.body.append(input);
 const dialog=document.createElement('dialog');dialog.id='projectMergeDialog';dialog.className='myblock-dialog';dialog.style.maxHeight='85vh';dialog.style.overflowY='auto';
 const title=document.createElement('h2');title.id='projectMergeTitle';title.textContent='Combine projects';dialog.setAttribute('aria-labelledby',title.id);dialog.append(title);
 const instruction=document.createElement('p');instruction.textContent='現在のProjectへSBLのProjectを追加します。Original projectを含めて別名でSaveします。設定や配線を確認してから実行してください。';dialog.append(instruction);
 const select=(labelText,id,options)=>{const label=document.createElement('label');label.textContent=labelText;label.htmlFor=id;const s=document.createElement('select');s.id=id;for(const [value,text] of options){const o=document.createElement('option');o.value=value;o.textContent=text;s.append(o);}dialog.append(label,s);return s;};
 const mode=select('Execution order','mergeMode',[['sequence','Turn Start stacks into My Blocks and run in sequence'],['parallel','Keep Start and event stacks (concurrent execution)']]);
 const variables=select('Variables and named data','mergeVariables',[['separate','Separate names by project'],['shared','Share matching names']]);
 const ackLabel=document.createElement('label'),ack=document.createElement('input');ack.type='checkbox';ack.style.width='auto';ack.id='mergeParallelAck';ackLabel.append(ack,document.createTextNode('I have checked motor and shared-setting conflicts and choose concurrent execution'));dialog.append(ackLabel);
 const summary=document.createElement('p');summary.id='mergeSummary';summary.setAttribute('role','status');const list=document.createElement('ul');list.style.maxHeight='28vh';list.style.overflowY='auto';dialog.append(summary,list);
 const actions=document.createElement('div');actions.className='myblock-actions';const cancel=document.createElement('button'),accept=document.createElement('button');cancel.textContent='Cancel';accept.textContent='Combine and add';accept.className='primary';actions.append(cancel,accept);dialog.append(actions);document.body.append(dialog);
 let pending=null,report=null;
 function preview(){
  ackLabel.hidden=mode.value!=='parallel';list.replaceChildren();report=null;
  try{report=mergeProjects(pending.base,pending.entries,{mode:mode.value,variables:variables.value});summary.className='result';summary.textContent=`${pending.entries.length}Projectを追加。enabledなStart・Events${report.activeHats}個、名前の変更${report.changes.length}件。`;
   for(const text of [...report.notes,...report.changes]){const li=document.createElement('li');li.textContent=text;list.append(li);}
   accept.disabled=mode.value==='parallel'&&!ack.checked;
  }catch(e){summary.className='result error';summary.textContent=e.message;accept.disabled=true;}
 }
 mode.onchange=()=>{ack.checked=false;preview();};variables.onchange=preview;ack.onchange=preview;
 const close=()=>{dialog.close();pending=null;report=null;};cancel.onclick=close;dialog.oncancel=e=>{e.preventDefault();close();};
 button.onclick=()=>{input.value='';input.click();};
 input.onchange=async()=>{try{
  const files=[...input.files];if(!files.length)return;if(files.length>8)throw Error('追加は1回に8Projectまでです。');
  const entries=[];for(const file of files){if(file.size>2*1024*1024)throw Error('Projectは1ファイル2MiBまでです。');entries.push({filename:file.name,project:JSON.parse(await file.text())});}
  pending={base:clone(getProject()),entries};mode.value='sequence';variables.value='separate';ack.checked=false;preview();dialog.showModal();
 }catch(e){notify('Projectを追加できません：'+e.message,true);}finally{input.value='';}};
 accept.onclick=()=>{if(!report||accept.disabled)return;try{
  if(JSON.stringify(getProject())!==JSON.stringify(pending.base))throw Error('編集中のProjectが変わりました。選び直してください。');
  applyProject(report.project);close();notify('Projectをまとめました。Original projectは「Save original projects」から取り出せます。');
 }catch(e){notify('Projectを追加できません：'+e.message,true);}};
 const recovery=document.createElement('button');recovery.id='saveMergedSources';recovery.textContent='Save original projects';recovery.hidden=true;container.append(recovery);
 const recoveryDialog=document.createElement('dialog');recoveryDialog.className='myblock-dialog';const recoveryTitle=document.createElement('h2');recoveryTitle.textContent='Save original projects';const chooser=document.createElement('select');chooser.setAttribute('aria-label','Original project');const save=document.createElement('button'),done=document.createElement('button');save.textContent='Save selected original project';done.textContent='Close';recoveryDialog.append(recoveryTitle,chooser,save,done);document.body.append(recoveryDialog);
 let originals=[];recovery.onclick=()=>{originals=getProject().mergedFrom??[];chooser.replaceChildren();originals.forEach((s,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=`${i+1}. ${s.filename}（${s.original.name??''}）`;chooser.append(o);});recoveryDialog.showModal();};done.onclick=()=>recoveryDialog.close();
 save.onclick=()=>{const source=originals[Number(chooser.value)];if(!source)return;const name=String(source.filename).replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/\.(spikelab|json)$/i,'')+'.spikelab';download(JSON.stringify(source.original,null,2),name,'application/json');};
 return {update(){recovery.hidden=!getProject().mergedFrom?.length;}};
}

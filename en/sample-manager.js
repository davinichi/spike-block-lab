import {validateProject} from './model.js';
import {zipFiles} from './zip.js';
export const SAMPLE_APPLIED_KEY='spike-block-lab-sample-applied-v1';
export const SAMPLE_DRAFT_KEY='spike-block-lab-sample-draft-v1';
export const SAMPLE_LIMITS={count:100,file:2*1024*1024,total:10*1024*1024};
const bytes=s=>new TextEncoder().encode(s).length,clone=x=>structuredClone(x);
const fail=()=>{throw Error('Check the sample catalog format, count and filenames.');};
const title=s=>typeof s==='string'&&s.trim().length>0&&s.length<=80;
export function validateSampleProject(project){validateProject(project);if(bytes(JSON.stringify(project))>SAMPLE_LIMITS.file)throw Error('Project files must be 2 MB or smaller.');return project;}
export function validateSampleEntries(entries){
 if(!Array.isArray(entries)||entries.length>SAMPLE_LIMITS.count)fail();const ids=new Set();let total=0;
 for(const e of entries){if(!e||!/^s-[a-zA-Z0-9-]{1,80}$/.test(e.id)||ids.has(e.id)||!title(e.title)||typeof e.description!=='string'||e.description.length>300)fail();ids.add(e.id);validateSampleProject(e.project);total+=bytes(JSON.stringify(e.project));}
 if(total>SAMPLE_LIMITS.total)throw Error('Keep all sample projects within 10 MB.');return entries;
}
export function parseSampleCatalog(value,builtins){
 if(value?.format!=='sbl-sample-catalog'||value.version!==1||!Array.isArray(value.entries)||value.entries.length>SAMPLE_LIMITS.count)fail();const ids=new Set();
 return value.entries.map(e=>{if(!e||!/^s-[a-zA-Z0-9-]{1,80}$/.test(e.id)||ids.has(e.id)||!title(e.title)||typeof e.description!=='string'||e.description.length>300)fail();ids.add(e.id);
  if(e.builtin!==undefined){if(e.file!==undefined||!Object.hasOwn(builtins,e.builtin))fail();}
  else if(typeof e.file!=='string'||!/^sample-[a-zA-Z0-9-]{1,80}\.spikelab$/.test(e.file))fail();
  return {id:e.id,title:e.title,description:e.description,...(e.builtin!==undefined?{builtin:e.builtin}:{file:e.file})};
 });
}
export async function loadSampleCatalog({baseURL,builtins,fetcher=fetch,timeout=8000}){
 const abort=new AbortController();const timer=setTimeout(()=>abort.abort(),timeout);
 async function read(file,limit){const url=new URL(file,baseURL),response=await fetcher(url,{cache:'no-store',signal:abort.signal});if(!response.ok)throw Error('Could not load the samples.');if(response.url&&new URL(response.url).origin!==url.origin)fail();let data;
  if(response.body?.getReader){const reader=response.body.getReader(),parts=[];let size=0;try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit)throw Error('The sample file is too large.');parts.push(value);}}catch(e){await reader.cancel();throw e;}const joined=new Uint8Array(size);let at=0;for(const p of parts){joined.set(p,at);at+=p.length;}data=new TextDecoder().decode(joined);}
  else{data=await response.text();if(bytes(data)>limit)throw Error('The sample file is too large.');}return JSON.parse(data);
 }
 try{const manifest=parseSampleCatalog(await read('catalog.json',256*1024),builtins),out=new Array(manifest.length);let next=0;
  await Promise.all(Array.from({length:Math.min(4,manifest.length)},async()=>{while(next<manifest.length){const i=next++,e=manifest[i];const project=e.builtin!==undefined?clone(builtins[e.builtin].project):await read(e.file,SAMPLE_LIMITS.file);validateSampleProject(project);out[i]={id:e.id,title:e.title,description:e.description,project};}}));return validateSampleEntries(out);
 }finally{clearTimeout(timer);abort.abort();}
}
export function buildSampleZip(entries){
 validateSampleEntries(entries);const files={};const catalog={format:'sbl-sample-catalog',version:1,entries:entries.map(e=>{const file='sample-'+e.id.slice(2)+'.spikelab';files[file]=JSON.stringify(e.project,null,2);return {id:e.id,title:e.title,description:e.description,file};})};
 files['catalog.json']=JSON.stringify(catalog,null,2);files['README.txt']='SBLのExamples配置用ファイル\nZIPを展開し、catalog.jsonと全てのsample-*.spikelabを、SBLのindex.htmlと同じ階層にあるsamplesフォルダーへ配置してください。\nZIPそのものや外側のフォルダーを置くだけでは反映されません。catalog.jsonは新しいProjectファイルを置いた後に差し替えます。\n既存のsamplesフォルダーは先にコピーしてバックアップしてください。index.htmlやアプリ本体を上書きする必要はありません。\n児童の端末で再読み込みし、Examplesから選び直してください。現在のProject・自動Save・履歴は変更しません。\n全件Removeした空の一覧も配置できます。0件と読み込み失敗は別の状態です。\n';return zipFiles(files);
}
export function installSampleManager({document,storage,select,trigger,builtins,download,onOpen,fetcher=fetch,baseURL}){
 const $=id=>document.getElementById(id),defaults=Object.entries(builtins).map(([key,e])=>({id:'s-'+key,title:e.title,description:'',project:clone(e.project)}));
 let applied=null,appliedError=false;try{const raw=storage.getItem(SAMPLE_APPLIED_KEY);if(raw){const saved=JSON.parse(raw);if(saved.version!==1)fail();applied=clone(validateSampleEntries(saved.entries));}}catch{appliedError=true;}
 let server=defaults,draft=null,busy=false,catalogLoading=true,loadMessage='Loading the sample catalog.',loadFailed=false;
 const dialog=$('sampleManagerDialog'),list=$('sampleManagerList'),status=$('sampleManagerStatus');
 function message(text,error=false){status.textContent=text;status.classList.toggle('error',error);}
 const active=()=>applied??server;
 function palette(){select.replaceChildren(new document.defaultView.Option('Choose',''));for(const e of active()){const o=new document.defaultView.Option(e.title,e.id);o.title=e.description;select.add(o);}$('sampleLocalState').textContent=applied!==null?'Current sample menu: applied device catalog':'Current sample menu: server catalog';$('sampleUseServer').disabled=applied===null;select.title=applied!==null?'This sample catalog is applied on this device.':loadFailed?'The server catalog could not load. Built-in samples are shown.':'';}
 function commit(next){validateSampleEntries(next);try{storage.setItem(SAMPLE_DRAFT_KEY,JSON.stringify({version:1,entries:next}));}catch{throw Error('Could not save the draft. The previous draft is unchanged.');}draft=next;render();message('編集案をSaveしました。この端末で使うには「Apply to this device sample menu」を押してください。');}
 const run=fn=>{try{fn();}catch(e){if(draft)render();message(e.message,true);}};
 function render(){list.replaceChildren();$('sampleManagerCount').textContent=draft.length+' / '+SAMPLE_LIMITS.count+' 件';
  draft.forEach((e,i)=>{const li=document.createElement('li');li.className='sample-manager-row';const fields=document.createElement('div');fields.className='sample-manager-fields';const label=document.createElement('label');label.textContent='Display name';const name=document.createElement('input');name.value=e.title;name.maxLength=80;name.setAttribute('aria-label',(i+1)+'番目のDisplay name');label.append(name);const descLabel=document.createElement('label');descLabel.textContent='Description';const desc=document.createElement('input');desc.value=e.description;desc.maxLength=300;desc.setAttribute('aria-label',(i+1)+'番目のDescription');descLabel.append(desc);fields.append(label,descLabel);
   name.onchange=()=>run(()=>{const next=clone(draft);next[i].title=name.value.trim();commit(next);});desc.onchange=()=>run(()=>{const next=clone(draft);next[i].description=desc.value;commit(next);});const actions=document.createElement('div');actions.className='sample-manager-actions';
   for(const [text,delta]of [['Move up',-1],['Move down',1]]){const b=document.createElement('button');b.type='button';b.textContent=text;b.disabled=i+delta<0||i+delta>=draft.length;b.setAttribute('aria-label',e.title+'to'+text);b.onclick=()=>run(()=>{const next=clone(draft);[next[i],next[i+delta]]=[next[i+delta],next[i]];commit(next);});actions.append(b);}
   const remove=document.createElement('button');remove.type='button';remove.textContent='Remove';remove.setAttribute('aria-label',e.title+'をRemove');remove.onclick=()=>{const box=$('sampleRemoveConfirm');box.hidden=false;$('sampleRemoveText').textContent='「'+e.title+'」 - remove this entry from the draft? The original file and current project are retained.';$('sampleRemoveYes').onclick=()=>{run(()=>commit(draft.filter(x=>x.id!==e.id)));box.hidden=true;};$('sampleRemoveNo').onclick=()=>{box.hidden=true;};$('sampleRemoveNo').focus();};actions.append(remove);li.append(fields,actions);list.append(li);});
  $('sampleManagerEmpty').hidden=!!draft.length;
 }
 function open(){$('sampleServerTools').hidden=true;document.getElementById('fileMenu')?.removeAttribute('open');if(catalogLoading){for(const id of ['sampleRegister','sampleExportZip','sampleResetDraft','sampleApplyLocal'])$(id).disabled=true;message(loadMessage);if(!dialog.open)dialog.showModal();return;}if(draft===null){try{const raw=storage.getItem(SAMPLE_DRAFT_KEY);if(raw){const saved=JSON.parse(raw);if(saved.version!==1)fail();draft=clone(validateSampleEntries(saved.entries));}else draft=clone(active());}catch{draft=clone(server);message('Could not read the saved draft. Showing the server catalog without overwriting the saved data.',true);}}
  render();if(appliedError)message('Could not read the applied device catalog. Using the server catalog without overwriting the saved data.',true);else if(!status.textContent)message(applied!==null&&!loadFailed?'Using the catalog applied on this device. The school catalog is unchanged.':loadMessage,loadFailed);if(!dialog.open)dialog.showModal();
 }
 // Temporary discovery barrier, not authentication. Never persist this state.
 document.addEventListener('keydown',event=>{if(!dialog.open||catalogLoading||event.repeat||event.metaKey||!event.ctrlKey||!event.altKey||!event.shiftKey||event.key.toLowerCase()!=='s')return;event.preventDefault();$('sampleServerTools').hidden=!$('sampleServerTools').hidden;});
 dialog.addEventListener('close',()=>{$('sampleServerTools').hidden=true;});
 trigger.onclick=open;$('sampleManagerClose').onclick=()=>{$('sampleServerTools').hidden=true;dialog.close();trigger.focus();};$('sampleRegister').onclick=()=>$('sampleRegisterFiles').click();
 $('sampleRegisterFiles').onchange=async e=>{if(busy)return;busy=true;$('sampleRegister').disabled=true;const files=[...e.target.files];e.target.value='';try{if(!files.length)return;if(draft.length+files.length>SAMPLE_LIMITS.count)fail();const previous=draft,next=clone(draft);for(const f of files){if(f.size>SAMPLE_LIMITS.file)throw Error('Project files must be 2 MB or smaller.');const project=validateSampleProject(JSON.parse(await f.text()));let name=project.name||f.name.replace(/\.spikelab$/i,'');name=name.slice(0,80);next.push({id:'s-'+crypto.randomUUID(),title:name,description:'',project:clone(project)});}if(draft!==previous)throw Error('The draft changed during registration. Please register again.');commit(next);}catch(error){message(error.message,true);}finally{busy=false;$('sampleRegister').disabled=false;}};
 $('sampleApplyLocal').onclick=()=>run(()=>{const next=clone(validateSampleEntries(draft));try{storage.setItem(SAMPLE_APPLIED_KEY,JSON.stringify({version:1,entries:next}));}catch{throw Error('Could not save the device application. The sample menu is unchanged.');}applied=next;appliedError=false;palette();message('Applied to this device sample menu. Close this window to choose a sample. The school catalog is unchanged.');});
 $('sampleUseServer').onclick=()=>run(()=>{try{storage.removeItem(SAMPLE_APPLIED_KEY);}catch{throw Error('Could not release the device catalog. The sample menu is unchanged.');}applied=null;appliedError=false;palette();message('Restored the server catalog on this device. Your draft is retained.');});
 $('sampleExportZip').onclick=()=>run(()=>{if(!dialog.open||$('sampleServerTools').hidden)return;download(buildSampleZip(draft),'SBL-samples.zip','application/zip');message('Exported ZIP. Extract its contents into the server samples folder.');});
 $('sampleResetDraft').onclick=()=>{$('sampleResetConfirm').hidden=false;};$('sampleResetNo').onclick=()=>{$('sampleResetConfirm').hidden=true;};$('sampleResetYes').onclick=()=>{run(()=>commit(clone(server)));$('sampleResetConfirm').hidden=true;};
 select.onchange=()=>{const id=select.value;select.value='';if(!id)return;const entry=active().find(e=>e.id===id);if(entry)onOpen({...clone(entry.project),name:entry.title});};
 palette();const ready=loadSampleCatalog({baseURL,builtins,fetcher}).then(entries=>{server=entries;loadMessage='Loaded the server sample catalog.';loadFailed=false;palette();}).catch(()=>{loadFailed=true;loadMessage=applied!==null?'Cannot load the server catalog. The applied device catalog is available.':'Cannot load the server catalog. Built-in samples remain available. Check the network and samples/catalog.json, then reload.';palette();}).finally(()=>{catalogLoading=false;for(const id of ['sampleRegister','sampleExportZip','sampleResetDraft','sampleApplyLocal'])$(id).disabled=false;if(dialog.open){open();if(!appliedError)message(applied!==null&&!loadFailed?'Using the catalog applied on this device. The school catalog is unchanged.':loadMessage,loadFailed);}});
 return {ready,getServer:()=>clone(server),getActive:()=>clone(active()),getDraft:()=>clone(draft),open};
}

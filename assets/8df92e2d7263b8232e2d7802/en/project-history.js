// @ts-check
/** @typedef {import('./types/project-contracts.js').Project} Project */
/** @typedef {import('./types/project-contracts.js').HistoryState} HistoryState */
/** @typedef {import('./types/project-contracts.js').HistoryEntry} HistoryEntry */
/** @typedef {import('./types/project-contracts.js').HistoryOptions} HistoryOptions */
/** @typedef {import('./types/project-contracts.js').HistoryUIOptions} HistoryUIOptions */
/** @typedef {import('./types/project-contracts.js').ReplacementOptions} ReplacementOptions */
/** @typedef {import('./types/project-contracts.js').Permission} Permission */
/** @typedef {import('./types/project-contracts.js').PendingReplacement} PendingReplacement */
/** @typedef {import('./types/project-contracts.js').HistoryElements} HistoryElements */
// Local recovery copies use a separate key; the existing autosave is unchanged.
export const HISTORY_KEY='spike-block-lab-history-v1';
/** @template T @param {T} value @returns {T} */
const clone=value=>JSON.parse(JSON.stringify(value));
/** @param {Partial<Project>} p @returns {string} */
const signature=p=>JSON.stringify({name:p.name,language:p.language,workspace:p.workspace,importedFrom:p.importedFrom,mergedFrom:p.mergedFrom});
/** @param {HistoryOptions} options */
export function createProjectHistory({storage,now=()=>Date.now()}){
 /** @returns {HistoryState} */
 function read(){
  const raw=storage.getItem(HISTORY_KEY);if(!raw)return {version:1,entries:[],previous:null,baseline:null};
  /** @type {HistoryState} */
  const state=JSON.parse(raw);
  if(state.version!==1||!Array.isArray(state.entries)||state.entries.some(e=>!e.project||typeof e.id!=='string'))throw Error('Project history could not be read. Use Save to keep your current work in a file.');
  return state;
 }
 /** @param {HistoryState} s */
 const write=s=>storage.setItem(HISTORY_KEY,JSON.stringify(s));
 /** @param {Project} project @param {string} reason @param {HistoryEntry['kind']} kind @returns {HistoryEntry} */
 function entry(project,reason,kind){return {id:String(now())+'-'+Math.random().toString(36).slice(2),at:now(),reason,kind,project:clone(project)};}
 /** @param {HistoryState} s @param {HistoryEntry} e */
 function add(s,e){
  const sig=signature(e.project);s.entries=s.entries.filter(x=>x.kind!==e.kind||signature(x.project)!==sig);
  s.entries.unshift(e);
  // Sample browsing cannot push out recovery copies of pupils' work.
  for(const kind of ['replacement','checkpoint']){let n=0;s.entries=s.entries.filter(x=>x.kind!==kind||++n<=10);}
 }
 return {
  list(){return clone(read().entries);},
  previous(){return clone(read().previous);},
  /** @param {string} id */
  remove(id){
   const s=read();if(!s.entries.some(e=>e.id===id))throw Error('This recovery copy has changed. Open history again.');
   s.entries=s.entries.filter(e=>e.id!==id);
   if(s.previous?.id===id)s.previous=s.entries.find(e=>e.kind==='replacement')??null;
   write(s);
  },
  /** @param {string|null} expected */
  clear(expected){
   if(storage.getItem(HISTORY_KEY)!==expected)throw Error('Recovery history has changed. Confirm the deletion again.');
   storage.removeItem(HISTORY_KEY);
  },
  /** @param {Project} project @param {string} reason */
  beforeReplace(project,reason){
   const s=read();if(signature(project)===s.baseline)return;
   const e=entry(project,reason,'replacement');s.previous=e;add(s,e);write(s);
  },
  /** @param {Project} project @param {boolean} isTemplate */
  baseline(project,isTemplate){const s=read();s.baseline=isTemplate?signature(project):null;write(s);},
  /** @param {Project} project */
  checkpoint(project){
   const s=read();if(signature(project)===s.baseline)return;
   const last=s.entries.find(e=>e.kind==='checkpoint');
   if(last&&(now()-last.at<60000||signature(last.project)===signature(project)))return;
   add(s,entry(project,'Editing checkpoint','checkpoint'));write(s);
  }
 };
}

/** @param {HistoryUIOptions} options */
export function installProjectHistory({document,storage,getProject,applyProject,download,notify}){
 const history=createProjectHistory({storage}),back=/** @type {HTMLButtonElement} */ (document.getElementById('restorePrevious')),open=/** @type {HTMLButtonElement} */ (document.getElementById('openHistory')),dialog=/** @type {HTMLDialogElement} */ (document.getElementById('historyDialog')),list=/** @type {HTMLElement} */ (document.getElementById('historyList')),message=/** @type {HTMLElement} */ (document.getElementById('historyMessage'));
 const fail=e=>notify(e.message||'A recovery copy could not be saved. Save your work to a file before trying again.',true,'save');
 // A download request alone does not prove that a file was saved. Require the
 // user to confirm it, and bind the exception to this exact replacement only.
 const recovery=document.createElement('dialog');recovery.id='replacementRecoveryDialog';recovery.setAttribute('aria-labelledby','replacementRecoveryTitle');
 recovery.innerHTML='<h2 id="replacementRecoveryTitle">A recovery copy could not be saved</h2><p>Your current work has not been replaced. Save it to a file and check that the file is on your device.</p><button id="replacementSave" type="button">Save current work to a file</button><p id="replacementSaveStatus" role="status"></p><label><input id="replacementSaved" type="checkbox" disabled>I checked that the downloaded project file is saved on my device</label><p>Starting a download does not confirm that it finished. Check the file in its saved location. History or autosave may not be available.</p><div class="replacement-actions"><button id="replacementCancel" type="button">Cancel</button><button id="replacementContinue" type="button" disabled>Replace without a recovery copy</button></div>';
 document.body.append(recovery);
 /** @type {<K extends keyof HistoryElements>(id: K) => HistoryElements[K]} */
 const q=id=>/** @type {HistoryElements[typeof id]} */ (document.getElementById(id)),saved=q('replacementSaved'),next=q('replacementContinue'),status=q('replacementSaveStatus');
 let pending=/** @type {PendingReplacement|null} */ (null),permit=/** @type {Permission|null} */ (null);
 function reset(){pending=null;permit=null;saved.checked=false;saved.disabled=true;next.disabled=true;}
 function unchanged(){return pending&&signature(getProject())===/** @type {PendingReplacement} */ (pending).currentSignature;}
 function stale(){status.textContent='Your current work has changed. Cancel and start the replacement again.';saved.checked=false;saved.disabled=true;next.disabled=true;}
 q('replacementCancel').onclick=()=>{reset();recovery.close();};recovery.addEventListener('cancel',reset);
 q('replacementSave').onclick=()=>{
  if(!unchanged()){stale();return;}
  saved.checked=false;saved.disabled=true;next.disabled=true;
  try{download(JSON.stringify(/** @type {PendingReplacement} */ (pending).current,null,2),(/** @type {PendingReplacement} */ (pending).current.name||'Project').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_')+'-before-replace.spikelab');/** @type {PendingReplacement} */ (pending).downloaded=true;saved.disabled=false;status.textContent='The download has started. Check the project file in its saved location.';}
  catch(e){/** @type {PendingReplacement} */ (pending).downloaded=false;status.textContent='The file download could not be started. Your work has not been replaced.';}
 };
 saved.onchange=()=>{if(!unchanged()){stale();return;}next.disabled=!(/** @type {PendingReplacement} */ (pending).downloaded&&saved.checked);};
 next.onclick=()=>{
  if(!unchanged()){stale();return;}
  if(!/** @type {PendingReplacement} */ (pending).downloaded||!saved.checked)return;
  const request=/** @type {PendingReplacement} */ (pending),token={currentSignature:request.currentSignature,targetSignature:request.targetSignature};permit=token;pending=null;recovery.close();
  try{request.retry(token);if(dialog.open)dialog.close();notify('Replaced the project without a recovery copy after your saved-file confirmation.');}
  catch(e){fail(e);}finally{reset();}
 };
 function sync(){try{back.disabled=!history.previous();}catch{back.disabled=true;}}
 const manage=document.createElement('button');manage.type='button';manage.textContent='Manage project history';manage.onclick=()=>{reset();recovery.close();open.click();};recovery.insertBefore(manage,q('replacementSave'));
 const deleteDialog=document.createElement('dialog');deleteDialog.id='historyDeleteDialog';deleteDialog.setAttribute('aria-labelledby','historyDeleteTitle');
 deleteDialog.innerHTML='<h2 id="historyDeleteTitle">Delete recovery history?</h2><p id="historyDeleteTarget"></p><p>Deleted recovery copies cannot be restored. Save any copies you need to files first. Your current project and latest autosave will be kept.</p><button id="historyDeleteCancel" type="button">Cancel</button><button id="historyDeleteConfirm" type="button">Delete</button>';
 document.body.append(deleteDialog);/** @type {{id?:string,raw?:string|null}|null} */ let deletion=null;
 const clearButton=document.createElement('button');clearButton.type='button';clearButton.id='clearHistory';clearButton.textContent='Delete all recovery history';dialog.append(clearButton);
 /** @param {HistoryEntry|null} e */
 function askDelete(e){
  deletion=e?{id:e.id}:{raw:storage.getItem(HISTORY_KEY)};
  q('historyDeleteTarget').textContent=e?(e.project.name||'Untitled work')+' · '+new Date(e.at).toLocaleString():'All recovery copies will be deleted.';deleteDialog.showModal();
 }
 clearButton.onclick=()=>{try{askDelete(null);}catch(e){fail(e);}};
 q('historyDeleteCancel').onclick=()=>{deletion=null;deleteDialog.close();};deleteDialog.addEventListener('cancel',()=>{deletion=null;});
 q('historyDeleteConfirm').onclick=()=>{
  if(!deletion)return;const request=deletion;deletion=null;
  try{if(request.id)history.remove(request.id);else history.clear(request.raw);deleteDialog.close();renderHistory();sync();notify('Recovery history was deleted. Your current work and autosave were kept.');}
  catch(e){deleteDialog.close();fail(e);}
 };
 /** @param {HistoryEntry} e */
 function restore(e){try{applyProject(clone(e.project));dialog.close();notify('The previous work has been restored.');sync();}catch(error){fail(error);}}
 back.onclick=()=>{try{const e=history.previous();if(e)restore(e);}catch(e){fail(e);}};
 function renderHistory(){
  list.replaceChildren();message.textContent='History is kept in this browser on this device for this site. Use Save to keep important work in a file too.';
  try{
   const entries=history.list();if(!entries.length)message.textContent='There is no project history yet.';
   for(const e of entries){
    const row=document.createElement('li'),title=document.createElement('strong'),detail=document.createElement('p'),buttons=document.createElement('div'),load=document.createElement('button'),save=document.createElement('button'),remove=document.createElement('button');
    title.textContent=e.project.name||'Untitled work';detail.textContent=new Date(e.at).toLocaleString(document.documentElement.lang==='en'?'en-GB':'ja-JP')+' · '+e.reason;
    load.textContent='Restore this work';load.onclick=()=>restore(e);save.textContent='Save to file';save.onclick=()=>download(JSON.stringify(e.project,null,2),(e.project.name||'Project').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_')+'-recovery.spikelab');
    remove.textContent='Delete this recovery copy';remove.onclick=()=>{try{askDelete(e);}catch(error){fail(error);}};
    buttons.append(load,save,remove);row.append(title,detail,buttons);list.append(row);
   }
  }catch(e){message.textContent=e.message;}
  try{clearButton.disabled=storage.getItem(HISTORY_KEY)===null;}catch{clearButton.disabled=true;}
 }
 open.onclick=()=>{renderHistory();dialog.showModal();};
 /** @type {HTMLButtonElement} */ (document.getElementById('closeHistory')).onclick=()=>dialog.close();sync();
 return {
  /** @param {Project} p @param {string} reason @param {ReplacementOptions} options */
  beforeReplace(p,reason,{target,retry,permission}={}){
   if(permission){
    if(permission!==permit||permission.currentSignature!==signature(p)||permission.targetSignature!==signature(/** @type {Partial<Project>} */ (target)))throw Error('The confirmation is no longer valid. Start the replacement again.');
    permit=null;return;
   }
   try{history.beforeReplace(p,reason);sync();}catch(e){
    if(target&&retry){reset();pending={current:clone(p),currentSignature:signature(p),targetSignature:signature(/** @type {Partial<Project>} */ (target)),retry,downloaded:false};status.textContent='';recovery.showModal();}
    throw Error('Replacement was cancelled because a recovery copy could not be saved. Use Save to keep your work in a file.',{cause:e});
   }
  },
  /** @param {Project} p @param {boolean} template */
  baseline(p,template){try{history.baseline(p,template);}catch(e){fail(e);}sync();},
  /** @param {Project} p */
  checkpoint(p){try{history.checkpoint(p);sync();}catch(e){fail(e);}}
 };
}

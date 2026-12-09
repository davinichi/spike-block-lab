// Local recovery copies use a separate key; the existing autosave is unchanged.
export const HISTORY_KEY='spike-block-lab-history-v1';
const clone=value=>JSON.parse(JSON.stringify(value));
const signature=p=>JSON.stringify({name:p.name,language:p.language,workspace:p.workspace,importedFrom:p.importedFrom,mergedFrom:p.mergedFrom});
export function createProjectHistory({storage,now=()=>Date.now()}){
 function read(){
  const raw=storage.getItem(HISTORY_KEY);if(!raw)return {version:1,entries:[],previous:null,baseline:null};
  const state=JSON.parse(raw);
  if(state.version!==1||!Array.isArray(state.entries)||state.entries.some(e=>!e.project||typeof e.id!=='string'))throw Error('Project history could not be read. Use Save to keep your current work in a file.');
  return state;
 }
 const write=s=>storage.setItem(HISTORY_KEY,JSON.stringify(s));
 function entry(project,reason,kind){return {id:String(now())+'-'+Math.random().toString(36).slice(2),at:now(),reason,kind,project:clone(project)};}
 function add(s,e){
  const sig=signature(e.project);s.entries=s.entries.filter(x=>x.kind!==e.kind||signature(x.project)!==sig);
  s.entries.unshift(e);
  // Sample browsing cannot push out recovery copies of pupils' work.
  for(const kind of ['replacement','checkpoint']){let n=0;s.entries=s.entries.filter(x=>x.kind!==kind||++n<=10);}
 }
 return {
  list(){return clone(read().entries);},
  previous(){return clone(read().previous);},
  beforeReplace(project,reason){
   const s=read();if(signature(project)===s.baseline)return;
   const e=entry(project,reason,'replacement');s.previous=e;add(s,e);write(s);
  },
  baseline(project,isTemplate){const s=read();s.baseline=isTemplate?signature(project):null;write(s);},
  checkpoint(project){
   const s=read();if(signature(project)===s.baseline)return;
   const last=s.entries.find(e=>e.kind==='checkpoint');
   if(last&&(now()-last.at<60000||signature(last.project)===signature(project)))return;
   add(s,entry(project,'Editing checkpoint','checkpoint'));write(s);
  }
 };
}

export function installProjectHistory({document,storage,getProject,applyProject,download,notify}){
 const history=createProjectHistory({storage}),back=document.getElementById('restorePrevious'),open=document.getElementById('openHistory'),dialog=document.getElementById('historyDialog'),list=document.getElementById('historyList'),message=document.getElementById('historyMessage');
 const fail=e=>notify(e.message||'A recovery copy could not be saved. Save your work to a file before trying again.',true,'save');
 function sync(){try{back.disabled=!history.previous();}catch{back.disabled=true;}}
 function restore(e){try{applyProject(clone(e.project));dialog.close();notify('The previous work has been restored.');sync();}catch(error){fail(error);}}
 back.onclick=()=>{try{const e=history.previous();if(e)restore(e);}catch(e){fail(e);}};
 open.onclick=()=>{
  list.replaceChildren();message.textContent='History is kept in this browser on this device for this site. Use Save to keep important work in a file too.';
  try{
   const entries=history.list();if(!entries.length)message.textContent='There is no project history yet.';
   for(const e of entries){
    const row=document.createElement('li'),title=document.createElement('strong'),detail=document.createElement('p'),buttons=document.createElement('div'),load=document.createElement('button'),save=document.createElement('button');
    title.textContent=e.project.name||'Untitled work';detail.textContent=new Date(e.at).toLocaleString(document.documentElement.lang==='en'?'en-GB':'ja-JP')+' · '+e.reason;
    load.textContent='Restore this work';load.onclick=()=>restore(e);save.textContent='Save to file';save.onclick=()=>download(JSON.stringify(e.project,null,2),(e.project.name||'Project').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_')+'-recovery.spikelab');
    buttons.append(load,save);row.append(title,detail,buttons);list.append(row);
   }
  }catch(e){message.textContent=e.message;}
  dialog.showModal();
 };
 document.getElementById('closeHistory').onclick=()=>dialog.close();sync();
 return {
  beforeReplace(p,reason){try{history.beforeReplace(p,reason);sync();}catch(e){throw Error('Replacement was cancelled because a recovery copy could not be saved. Use Save to keep your work in a file.',{cause:e});}},
  baseline(p,template){try{history.baseline(p,template);}catch(e){fail(e);}sync();},
  checkpoint(p){try{history.checkpoint(p);sync();}catch(e){fail(e);}}
 };
}

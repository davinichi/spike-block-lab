// Local recovery copies use a separate key; the existing autosave is unchanged.
export const HISTORY_KEY='spike-block-lab-history-v1';
const clone=value=>JSON.parse(JSON.stringify(value));
const signature=p=>JSON.stringify({name:p.name,language:p.language,workspace:p.workspace,importedFrom:p.importedFrom,mergedFrom:p.mergedFrom});
export function createProjectHistory({storage,now=()=>Date.now()}){
 function read(){
  const raw=storage.getItem(HISTORY_KEY);if(!raw)return {version:1,entries:[],previous:null,baseline:null};
  const state=JSON.parse(raw);
  if(state.version!==1||!Array.isArray(state.entries)||state.entries.some(e=>!e.project||typeof e.id!=='string'))throw Error('作品の履歴を読み取れません。「保存」で今の作品をファイルに残してください。');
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
   add(s,entry(project,'編集中の自動退避','checkpoint'));write(s);
  }
 };
}

export function installProjectHistory({document,storage,getProject,applyProject,download,notify}){
 const history=createProjectHistory({storage}),back=document.getElementById('restorePrevious'),open=document.getElementById('openHistory'),dialog=document.getElementById('historyDialog'),list=document.getElementById('historyList'),message=document.getElementById('historyMessage');
 const fail=e=>notify(e.message||'作品を退避できません。「保存」でファイルに残してからやり直してください。',true,'save');
 function sync(){try{back.disabled=!history.previous();}catch{back.disabled=true;}}
 function restore(e){try{applyProject(clone(e.project));dialog.close();notify('前の作品を復元しました。');sync();}catch(error){fail(error);}}
 back.onclick=()=>{try{const e=history.previous();if(e)restore(e);}catch(e){fail(e);}};
 open.onclick=()=>{
  list.replaceChildren();message.textContent='履歴はこの端末・ブラウザー・サイト内に保存されます。大切な作品は「保存」でファイルにも残してください。';
  try{
   const entries=history.list();if(!entries.length)message.textContent='作品の履歴はまだありません。';
   for(const e of entries){
    const row=document.createElement('li'),title=document.createElement('strong'),detail=document.createElement('p'),buttons=document.createElement('div'),load=document.createElement('button'),save=document.createElement('button');
    title.textContent=e.project.name||'名前のない作品';detail.textContent=new Date(e.at).toLocaleString(document.documentElement.lang==='en'?'en-GB':'ja-JP')+' · '+e.reason;
    load.textContent='この作品に戻す';load.onclick=()=>restore(e);save.textContent='ファイルに保存';save.onclick=()=>download(JSON.stringify(e.project,null,2),(e.project.name||'作品').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_')+'-recovery.spikelab');
    buttons.append(load,save);row.append(title,detail,buttons);list.append(row);
   }
  }catch(e){message.textContent=e.message;}
  dialog.showModal();
 };
 document.getElementById('closeHistory').onclick=()=>dialog.close();sync();
 return {
  beforeReplace(p,reason){try{history.beforeReplace(p,reason);sync();}catch(e){throw Error('作品を退避できないため、置き換えを中止しました。「保存」でファイルに残してください。',{cause:e});}},
  baseline(p,template){try{history.baseline(p,template);}catch(e){fail(e);}sync();},
  checkpoint(p){try{history.checkpoint(p);sync();}catch(e){fail(e);}}
 };
}

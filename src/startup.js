// Dependency-free startup controller. Never changes project storage.
(()=>{
 const config=__SBL_STARTUP_CONFIG__, en=document.documentElement.lang==='en';
 const panel=document.getElementById('startupNotice'),text=document.getElementById('startupText'),actions=document.getElementById('startupActions'),title=document.getElementById('startupTitle');
 const content=[...document.querySelectorAll('header,.projectbar,.editor-toolbar,#blocklyDiv,#connectionPanel,footer,dialog')];
 const inertBefore=content.map(n=>n.inert);content.forEach(n=>n.inert=true);
 let settled=false,failed=false,stage=en?'Preparing the screen':'画面の準備',timer,slowTimer;
 const clearTimers=()=>{clearTimeout(timer);clearTimeout(slowTimer);};
 const phase=(ja,english)=>{if(settled)return;stage=en?english:ja;text.textContent=stage+(en?'…':'…');};
 const fail=error=>{
  if(settled)return;settled=true;failed=true;clearTimers();
  console.error('SBL startup failed',stage,error);
  title.textContent=en?'SBL could not start':'SBLを起動できませんでした';
  panel.setAttribute('role','alert');panel.dataset.state='error';
  text.textContent=(en?'Stopped at: '+stage+'. Check Wi-Fi and reload. If needed, press Ctrl + Shift + R. Your autosaved project has not been overwritten.':'止まった段階：'+stage+'。Wi-Fiを確認して「再読み込み」を押してください。直らない場合は Ctrl＋Shift＋R。自動保存の作品は上書きしていません。');
  actions.hidden=false;
 };
 // The update check runs only after readiness and never blocks the editor.
 const checkUpdate=async()=>{
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),5000);
  try{
   const response=await fetch(config.manifest,{cache:'no-store',signal:controller.signal});
   if(!response.ok)throw Error('Update check unavailable');
   const manifest=await response.json();
   if(typeof manifest.release!=='string')throw Error('Invalid update manifest');
   if(manifest.release!==config.release){
    title.textContent=en?'SBL update':'SBLの更新';
    text.textContent=en?'A newer version is available. Save your project before reloading.':'新しい版があります。作品を保存してから再読み込みしてください。';
    panel.dataset.state='update';panel.hidden=false;actions.hidden=false;document.getElementById('startupBackup').hidden=true;
   }
  }catch(error){console.warn('SBL update check skipped',error);}finally{clearTimeout(timeout);}
 };
 const ready=()=>{if(settled)return;settled=true;clearTimers();content.forEach((n,i)=>n.inert=inertBefore[i]);panel.hidden=true;void checkUpdate();};
 window.SBLStartup={ready,fail,phase,get failed(){return failed;}};
 document.getElementById('startupReload').onclick=()=>{const url=new URL(location.href);url.searchParams.set('_sbl_reload',String(Date.now()));location.replace(url.href);};
 document.getElementById('startupBackup').onclick=()=>{
  try{const raw=localStorage.getItem('spike-block-lab-v1');if(raw===null){alert(en?'No autosaved project was found.':'自動保存された作品がありません。');return;}
   const url=URL.createObjectURL(new Blob([raw],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='SBL-recovery.spikelab';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch{alert(en?'The autosaved project could not be read. Do not clear browser data.':'自動保存を読み取れませんでした。ブラウザーの保存データを消さないでください。');}
 };
 window.addEventListener('error',e=>{if(!settled)fail(e.error??Error(e.message??'Resource loading failed'));},true);
 window.addEventListener('unhandledrejection',e=>{if(!settled)fail(e.reason);});
 slowTimer=setTimeout(()=>{if(!settled)text.textContent=(en?'Taking longer than usual: ':'準備に時間がかかっています：')+stage;},15000);
 timer=setTimeout(()=>fail(Error('Startup timeout')),60000);
 const load=entry=>new Promise((resolve,reject)=>{
  const element=document.createElement(entry.kind==='style'?'link':'script');
  if(entry.kind==='style'){element.rel='stylesheet';element.href=entry.url;}else{element.src=entry.url;if(entry.kind==='module')element.type='module';else element.async=false;}
  element.integrity=entry.integrity;element.crossOrigin='anonymous';element.onload=resolve;element.onerror=()=>reject(Error('Could not load '+entry.url));document.head.append(element);
 });
 (async()=>{
  for(const entry of config.entries){if(failed)return;phase(entry.label,entry.labelEn);await load(entry);}
  // The app's explicit ready handshake covers asynchronous initialization.
 })().catch(fail);
})();

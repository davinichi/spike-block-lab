// LEGO SPIKE Prime RPC 1.0: SetHubName 0x16/0x17, GetHubName 0x18/0x19.
// https://lego.github.io/spike-prime-docs/messages.html#sethubnamerequest
const invalidNameCharacters=/[\p{Cc}\p{Cf}\u2028\u2029\uD800-\uDFFF]/u;
export function hubNameBytes(value){
 if(typeof value!=='string')throw Error('New hub nameを入力してください。');
 if(invalidNameCharacters.test(value))throw Error('本体名には文字を入力してください。改行やControl文字は使えません。');
 const name=value.trim();
 if(!name)throw Error('本体名には文字を入力してください。改行やControl文字は使えません。');
 const bytes=new TextEncoder().encode(name);
 if(bytes.length>29)throw Error('Hub names must fit in 29 UTF-8 bytes. ASCII allows 29 characters; other characters may need more bytes.');
 return {name,bytes};
}
export function readHubNameResponse(frame){
 if(!(frame instanceof Uint8Array)||frame[0]!==0x19||frame.length<2||frame.length>31)throw Error('本体名の応答形式を確認できません。');
 const end=frame.indexOf(0,1);
 if(end<1||end>30||frame.slice(end).some(n=>n!==0))throw Error('本体名の応答が途中で終わったか、形式が不正です。');
 let name;try{name=new TextDecoder('utf-8',{fatal:true}).decode(frame.slice(1,end));}catch{throw Error('本体名の文字を読み取れませんでした。');}
 if(invalidNameCharacters.test(name))throw Error('本体名にDisplayできない文字があります。');
 return name;
}
export const hubSession=c=>c.session??c.sessionToken??c.device;

export function installHubNameManager({document,getConnection,isBusy,runAction,confirmChange=message=>confirm(message)}){
 const menu=document.querySelector('#fileMenu .menu-group'),trigger=document.createElement('button');trigger.id='renameHub';trigger.textContent='Rename SPIKE hub';trigger.title='Connect SPIKE before opening.';menu.append(trigger);
 const dialog=document.createElement('dialog');dialog.id='hubNameDialog';dialog.className='myblock-dialog';dialog.setAttribute('aria-labelledby','hubNameTitle');
 const title=document.createElement('h2');title.id='hubNameTitle';title.textContent='Rename SPIKE hub';
 const help=document.createElement('p');help.textContent='Change the connected SPIKE hub name. The project name stays the same.';
 const current=document.createElement('p');current.id='currentHubName';
 const label=document.createElement('label');label.htmlFor='newHubName';label.textContent='New hub name';
 const input=document.createElement('input');input.id='newHubName';input.autocomplete='off';input.spellcheck=false;input.placeholder='Example: Class-01';input.maxLength=100;
 const count=document.createElement('p');count.id='hubNameBytes';count.className='micro';
 const hint=document.createElement('p');hint.className='micro';hint.textContent='Use up to 29 UTF-8 bytes. If the connection chooser retains the old name, disconnect and search again.';
 const status=document.createElement('p');status.id='hubNameStatus';status.className='result';status.setAttribute('role','status');
 const actions=document.createElement('div');actions.className='myblock-actions';const close=document.createElement('button'),reload=document.createElement('button'),save=document.createElement('button');close.textContent='Close';reload.textContent='Read hub name again';save.textContent='Rename hub';save.className='primary';save.id='saveHubName';actions.append(close,reload,save);dialog.append(title,help,current,label,input,count,hint,status,actions);document.body.append(dialog);
 let target=null,locked=false;
 const same=()=>{const c=getConnection();return !!target&&target.connection===c&&c.connected&&target.session===hubSession(c);};
 function sync(){
  const blocked=locked||isBusy(),connected=getConnection().connected;
  trigger.disabled=!!(blocked||!connected);close.disabled=locked;reload.disabled=!!(blocked||!same());input.disabled=!!(blocked||!same());
  let valid=false;try{const {name}=hubNameBytes(input.value);valid=same()&&target.name!==null&&name!==target.name;}catch{}
  save.disabled=!!(blocked||!valid);count.textContent=`${new TextEncoder().encode(input.value.trim()).length} / 29 バイト`;
  if(dialog.open&&!same()){status.textContent='The connection has changed. Close and reopen this dialog.';status.className='result error';}
 }
 async function read(){
  if(locked||isBusy()||!same())return;locked=true;target.name=null;current.textContent='Current hub name: reading';status.className='result';status.textContent='Reading the hub name…';sync();
  try{await runAction(async()=>{try{
   const name=await target.connection.getHubName();if(!same())throw Error('接続先が変わりました。開き直してください。');
   target.name=name;current.textContent='Current hub name: '+(name||'名前none');input.value=name;status.textContent='Enter the new name and review the change.';
  }catch(e){status.className='result error';status.textContent='Unable to read the hub name. '+e.message;throw e;}});}finally{locked=false;sync();if(!input.disabled)input.focus();}
 }
 trigger.onclick=async()=>{if(isBusy()||!getConnection().connected)return;const c=getConnection();target={connection:c,session:hubSession(c),name:null};input.value='';dialog.showModal();await read();};
 close.onclick=()=>{if(!locked){dialog.close();trigger.focus();}};dialog.addEventListener('cancel',e=>{if(locked)e.preventDefault();});reload.onclick=read;
 input.oninput=()=>{status.className='result';try{hubNameBytes(input.value);status.textContent='Press Rename hub to review the change.';}catch(e){status.className='result error';status.textContent=e.message;}sync();};
 save.onclick=async()=>{
  if(locked||isBusy()||!same()||target.name===null)return;let name;
  try{name=hubNameBytes(input.value).name;}catch(e){status.className='result error';status.textContent=e.message;return;}
  if(name===target.name)return;const c=target.connection,session=target.session;
  if(!confirmChange(`本体名「${target.name||'名前none'}」を「${name}」に変更します。\nこのSPIKE本体でよいですか？`))return;
  if(isBusy()||!same()||c!==getConnection()||session!==hubSession(c))return;
  locked=true;sync();status.className='result';status.textContent='Renaming the hub and reading back the result…';
  try{await runAction(async()=>{try{
   const confirmed=await c.setHubName(name);if(!same())throw Error('接続先が変わりました。再接続して本体名を確認してください。');
   target.name=confirmed;input.value=confirmed;current.textContent='Current hub name: '+confirmed;status.textContent='本体名を「'+confirmed+'」に変更し、読取りで確認しました。';
  }catch(e){target.name=null;status.className='result error';status.textContent='The change could not be verified. '+e.message;throw e;}});}finally{locked=false;sync();}
 };
 sync();return {sync,trigger,dialog};
}

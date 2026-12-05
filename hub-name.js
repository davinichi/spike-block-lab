// LEGO SPIKE Prime RPC 1.0: SetHubName 0x16/0x17, GetHubName 0x18/0x19.
// https://lego.github.io/spike-prime-docs/messages.html#sethubnamerequest
const invalidNameCharacters=/[\p{Cc}\p{Cf}\u2028\u2029\uD800-\uDFFF]/u;
export function hubNameBytes(value){
 if(typeof value!=='string')throw Error('新しい本体名を入力してください。');
 if(invalidNameCharacters.test(value))throw Error('本体名には文字を入力してください。改行や制御文字は使えません。');
 const name=value.trim();
 if(!name)throw Error('本体名には文字を入力してください。改行や制御文字は使えません。');
 const bytes=new TextEncoder().encode(name);
 if(bytes.length>29)throw Error('本体名はUTF-8で29バイト以内です。英数字は29文字まで、日本語は文字数が少なくなります。');
 return {name,bytes};
}
export function readHubNameResponse(frame){
 if(!(frame instanceof Uint8Array)||frame[0]!==0x19||frame.length<2||frame.length>31)throw Error('本体名の応答形式を確認できません。');
 const end=frame.indexOf(0,1);
 if(end<1||end>30||frame.slice(end).some(n=>n!==0))throw Error('本体名の応答が途中で終わったか、形式が不正です。');
 let name;try{name=new TextDecoder('utf-8',{fatal:true}).decode(frame.slice(1,end));}catch{throw Error('本体名の文字を読み取れませんでした。');}
 if(invalidNameCharacters.test(name))throw Error('本体名に表示できない文字があります。');
 return name;
}
export const hubSession=c=>c.session??c.sessionToken??c.device;

export function installHubNameManager({document,getConnection,isBusy,runAction,confirmChange=message=>confirm(message)}){
 const menu=document.querySelector('#fileMenu .menu-group'),trigger=document.createElement('button');trigger.id='renameHub';trigger.textContent='SPIKE本体の名前を変更';trigger.title='SPIKEを接続してから開きます。';menu.append(trigger);
 const dialog=document.createElement('dialog');dialog.id='hubNameDialog';dialog.className='myblock-dialog';dialog.setAttribute('aria-labelledby','hubNameTitle');
 const title=document.createElement('h2');title.id='hubNameTitle';title.textContent='SPIKE本体の名前を変更';
 const help=document.createElement('p');help.textContent='接続しているSPIKE本体の識別名を変更します。作品のプログラム名は変わりません。';
 const current=document.createElement('p');current.id='currentHubName';
 const label=document.createElement('label');label.htmlFor='newHubName';label.textContent='新しい本体名';
 const input=document.createElement('input');input.id='newHubName';input.autocomplete='off';input.spellcheck=false;input.placeholder='例：Class-01';input.maxLength=100;
 const count=document.createElement('p');count.id='hubNameBytes';count.className='micro';
 const hint=document.createElement('p');hint.className='micro';hint.textContent='英数字は29文字まで。日本語も入力できますが、UTF-8で29バイト以内です。接続先の一覧に旧名が残る場合は、切断して再検索してください。';
 const status=document.createElement('p');status.id='hubNameStatus';status.className='result';status.setAttribute('role','status');
 const actions=document.createElement('div');actions.className='myblock-actions';const close=document.createElement('button'),reload=document.createElement('button'),save=document.createElement('button');close.textContent='閉じる';reload.textContent='本体名を読み直す';save.textContent='名前を変更する';save.className='primary';save.id='saveHubName';actions.append(close,reload,save);dialog.append(title,help,current,label,input,count,hint,status,actions);document.body.append(dialog);
 let target=null,locked=false;
 const same=()=>{const c=getConnection();return !!target&&target.connection===c&&c.connected&&target.session===hubSession(c);};
 function sync(){
  const blocked=locked||isBusy(),connected=getConnection().connected;
  trigger.disabled=!!(blocked||!connected);close.disabled=locked;reload.disabled=!!(blocked||!same());input.disabled=!!(blocked||!same());
  let valid=false;try{const {name}=hubNameBytes(input.value);valid=same()&&target.name!==null&&name!==target.name;}catch{}
  save.disabled=!!(blocked||!valid);count.textContent=`${new TextEncoder().encode(input.value.trim()).length} / 29 バイト`;
  if(dialog.open&&!same()){status.textContent='接続先が変わりました。閉じて開き直してください。';status.className='result error';}
 }
 async function read(){
  if(locked||isBusy()||!same())return;locked=true;target.name=null;current.textContent='現在の本体名：読取り中';status.className='result';status.textContent='本体名を読み取っています…';sync();
  try{await runAction(async()=>{try{
   const name=await target.connection.getHubName();if(!same())throw Error('接続先が変わりました。開き直してください。');
   target.name=name;current.textContent='現在の本体名：'+(name||'名前なし');input.value=name;status.textContent='新しい名前を入力し、変更内容を確認してください。';
  }catch(e){status.className='result error';status.textContent='本体名を読み取れません。'+e.message;throw e;}});}finally{locked=false;sync();if(!input.disabled)input.focus();}
 }
 trigger.onclick=async()=>{if(isBusy()||!getConnection().connected)return;const c=getConnection();target={connection:c,session:hubSession(c),name:null};input.value='';dialog.showModal();await read();};
 close.onclick=()=>{if(!locked){dialog.close();trigger.focus();}};dialog.addEventListener('cancel',e=>{if(locked)e.preventDefault();});reload.onclick=read;
 input.oninput=()=>{status.className='result';try{hubNameBytes(input.value);status.textContent='「名前を変更する」を押すと変更内容を確認できます。';}catch(e){status.className='result error';status.textContent=e.message;}sync();};
 save.onclick=async()=>{
  if(locked||isBusy()||!same()||target.name===null)return;let name;
  try{name=hubNameBytes(input.value).name;}catch(e){status.className='result error';status.textContent=e.message;return;}
  if(name===target.name)return;const c=target.connection,session=target.session;
  if(!confirmChange(`本体名「${target.name||'名前なし'}」を「${name}」に変更します。\nこのSPIKE本体でよいですか？`))return;
  if(isBusy()||!same()||c!==getConnection()||session!==hubSession(c))return;
  locked=true;sync();status.className='result';status.textContent='本体名を変更し、読み直して確認しています…';
  try{await runAction(async()=>{try{
   const confirmed=await c.setHubName(name);if(!same())throw Error('接続先が変わりました。再接続して本体名を確認してください。');
   target.name=confirmed;input.value=confirmed;current.textContent='現在の本体名：'+confirmed;status.textContent='本体名を「'+confirmed+'」に変更し、読取りで確認しました。';
  }catch(e){target.name=null;status.className='result error';status.textContent='変更完了は確認できません。'+e.message;throw e;}});}finally{locked=false;sync();}
 };
 sync();return {sync,trigger,dialog};
}

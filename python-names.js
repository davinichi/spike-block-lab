// Offline suggestions: arbitrary classroom names can always be edited by the teacher.
const words={速さ:'speed',速度:'speed',スピード:'speed',基本速度:'base_speed',左速度:'left_speed',右速度:'right_speed',左の速さ:'left_speed',右の速さ:'right_speed',距離:'distance',長さ:'length',角度:'angle',目標角度:'target_angle',目標値:'target_value',反射光:'reflected_light',明るさ:'brightness',補正値:'correction',回数:'count',合計:'total',結果:'result',値:'value',時間:'duration',終了秒:'end_seconds',待機秒:'wait_seconds',秒:'seconds',番号:'number',電圧:'voltage',電流:'current',加速度:'acceleration',角速度:'angular_velocity',前進する:'move_forward',前に進む:'move_forward',前進:'move_forward',後退する:'move_backward',後ろに下がる:'move_backward',後退:'move_backward',右に曲がる:'turn_right',左に曲がる:'turn_left',右折:'turn_right',左折:'turn_left',停止する:'stop_moving',停止:'stop_moving',初期設定:'initialize',初期化:'initialize',終了:'finish',アーム:'arm',待機:'wait',右:'right',左:'left',モーター:'motor',センサー:'sensor',加速:'acceleration',減速:'deceleration',PID出力:'pid_output',引数を足す:'add_arguments'};
const tokens=Object.keys(words).sort((a,b)=>b.length-a.length);
const reserved=new Set(('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case type print abs all any ascii bin bool bytearray bytes callable chr classmethod compile complex delattr dict dir divmod enumerate eval exec filter float format frozenset getattr globals hasattr hash help hex id input int isinstance issubclass iter len list locals map max memoryview min next object oct open ord pow property range repr reversed round set setattr slice sorted staticmethod str sum super tuple vars zip BaseException Exception RuntimeError ValueError TypeError OSError ArithmeticError ZeroDivisionError OverflowError StopIteration StopAsyncIteration IndexError KeyError LookupError NameError UnboundLocalError AttributeError AssertionError NotImplementedError ImportError ModuleNotFoundError SyntaxError IndentationError TabError EOFError SystemExit KeyboardInterrupt GeneratorExit Warning NotImplemented Ellipsis port motor motor_pair runloop time math color color_sensor distance_sensor force_sensor light_matrix light sound button motion_sensor').split(' '));
export function reservePythonWords(words){for(const word of String(words).split(','))reserved.add(word);}
export const validPythonName=name=>typeof name==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,59}$/.test(name)&&!reserved.has(name);
export function suggestPythonName(raw,fallback='value'){
 let text=String(raw).normalize('NFKC').replace(/\(%\)|（%）/g,'').replace(/\(cm\)/gi,'_cm').replace(/\(秒\)/g,'_seconds').replace(/\(度\)/g,'_degrees');
 if(/^[A-Za-z][A-Za-z0-9_]*$/.test(text)&&validPythonName(text))return text;
 const parts=[];while(text){const word=tokens.find(w=>text.startsWith(w));if(word){parts.push(words[word]);text=text.slice(word.length);continue;}const ascii=text.match(/^[A-Za-z0-9]+/);if(ascii){parts.push(ascii[0]);text=text.slice(ascii[0].length);continue;}if(/^[\s_()（）%°・、.\-]/.test(text)){text=text.slice(1);continue;}return fallback;}
 let result=parts.join('_');if(/^\d/.test(result))result='item_'+result;return validPythonName(result)?result:fallback;
}
const def=b=>['procedures_defnoreturn','procedures_defreturn'].includes(b.type);
export function pythonNameEntries(ws){
 const defs=ws.getAllBlocks(false).filter(def),params=new Set(defs.flatMap(b=>b.getVarModels().map(m=>m.getId())));
 return [...ws.getVariableMap().getAllVariables().map(m=>({kind:'variables',id:m.getId(),name:m.getName(),label:params.has(m.getId())?'引数':'変数'})),...defs.map(b=>({kind:'procedures',id:b.id,name:b.getFieldValue('NAME'),label:'マイブロック'}))];
}
export function ensurePythonNames(ws){
 const entries=pythonNameEntries(ws),old=ws.pythonNames??{},next={variables:Object.create(null),procedures:Object.create(null)},used=new Set();
 // Keep saved/custom names first, so a new automatic suggestion cannot displace one.
 for(const entry of [...entries.filter(e=>old[e.kind]?.[e.id]),...entries.filter(e=>!old[e.kind]?.[e.id])]){
  const stored=old[entry.kind]?.[entry.id];let base=validPythonName(stored)?stored:suggestPythonName(entry.name,entry.kind==='procedures'?'custom_action':'value');
  let name=base,i=2;while(used.has(name.toLowerCase())||!validPythonName(name)){const suffix='_'+i++;name=base.slice(0,60-suffix.length)+suffix;}used.add(name.toLowerCase());next[entry.kind][entry.id]=name;
 }
 ws.pythonNames=next;return next;
}
export function applyPythonNames(ws,rows){
 const entries=pythonNameEntries(ws),used=new Set(),next={variables:Object.create(null),procedures:Object.create(null)};
 for(const e of entries){const row=rows.find(r=>r.kind===e.kind&&r.id===e.id),name=row?.english?.trim();if(!validPythonName(name))throw Error('英語名は英字で始まる60文字以内の半角英数字・_にしてください。Pythonの予約語や内部処理名は使えません。');if(used.has(name.toLowerCase()))throw Error('英語名が重複しています。別の名前にしてください。');used.add(name.toLowerCase());next[e.kind][e.id]=name;}
 ws.pythonNames=next;
}
export function registerPythonNames(Blockly){
 if(Blockly.serialization.registry.has?.('pythonNames'))return;
 // Priority below blocks: IDs/models must already exist when loading.
 if(Blockly.serialization.registry.__sblPythonNames)return;Blockly.serialization.registry.__sblPythonNames=true;
 Blockly.serialization.registry.register('pythonNames',{priority:-100,save:ws=>ensurePythonNames(ws),clear:ws=>{ws.pythonNames={};},load:(state,ws)=>{ws.pythonNames=state&&typeof state==='object'?state:{};ensurePythonNames(ws);}});
}
export function pythonNamesComment(ws){const names=ensurePythonNames(ws);return pythonNameEntries(ws).map(e=>`# ${e.label}「${String(e.name).replace(/[\r\n\t\u2028\u2029]/g,' ')}」は ${names[e.kind][e.id]} と書きます。\n`).join('');}
export function installPythonNamesUI({document,workspace,onSave}){
 const en=document.documentElement.lang==='en',t=(ja,english)=>en?english:ja;
 const button=document.createElement('button');button.id='editPythonNames';button.textContent=t('Pythonの英語名を設定','Python names');document.querySelector('#fileMenu .menu-group').append(button);
 const dialog=document.createElement('dialog');dialog.id='pythonNamesDialog';dialog.className='myblock-dialog';dialog.style.cssText='max-height:85vh;overflow:auto;width:min(46rem,90vw)';
 const title=document.createElement('h2');title.id='pythonNamesTitle';title.textContent=t('Pythonの英語名','Python names');dialog.setAttribute('aria-labelledby',title.id);
 const note=document.createElement('p');note.textContent=t('ブロックの日本語名は変わりません。よく使う名前は英語を提案します。意味に合わない場合は直してください。引数も設定できます。','Block names are retained. Edit English suggestions to match their meaning. Unknown names use editable placeholders. Parameters can also be configured.');
 const rows=document.createElement('div');rows.id='pythonNameRows';const error=document.createElement('p');error.id='pythonNamesError';error.className='result error';error.setAttribute('role','alert');
 const actions=document.createElement('div');actions.className='myblock-actions';const cancel=document.createElement('button'),save=document.createElement('button');cancel.textContent=t('キャンセル','Cancel');save.textContent=t('英語名を保存','Save Python names');save.className='primary';actions.append(cancel,save);dialog.append(title,note,rows,error,actions);document.body.append(dialog);
 let inputs=[];button.onclick=()=>{const names=ensurePythonNames(workspace);inputs=[];rows.replaceChildren();error.textContent='';for(const e of pythonNameEntries(workspace)){const label=document.createElement('label'),input=document.createElement('input');label.textContent=e.label+'：'+e.name;input.value=names[e.kind][e.id];input.maxLength=60;input.spellcheck=false;input.autocomplete='off';input.setAttribute('aria-label',label.textContent+'の英語名');label.append(input);rows.append(label);inputs.push({...e,input});}if(!inputs.length)rows.textContent='変数やマイブロックを作ると設定できます。';dialog.showModal();};
 cancel.onclick=()=>dialog.close();save.onclick=()=>{try{applyPythonNames(workspace,inputs.map(e=>({...e,english:e.input.value})));onSave();dialog.close();}catch(e){error.textContent=e.message;}};
 return {button,dialog};
}

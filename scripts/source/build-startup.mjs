import {readFile,writeFile,mkdir,cp,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
export async function buildStartup(root,out){
 const names=[];
 async function walk(dir,prefix=''){for(const entry of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
  const name=prefix+entry.name;if(entry.isDirectory()){if(['en','vendor'].includes(name)||prefix.startsWith('vendor/'))await walk(path.join(dir,entry.name),name+'/');}
  else if(name.endsWith('.js')||name==='style.css'||name.startsWith('vendor/'))names.push(name);
 }}
 await walk(out);
 const contents=new Map();
 for(const name of names){let data=await readFile(path.join(out,name));if(name.endsWith('.js')&&!name.startsWith('vendor/')){
  // One canonical URL per module prevents duplicate Blockly registrations.
  data=Buffer.from(data.toString().replace(/((?:from\s*|import\s*)['"]\.\.?\/[^'"?]+)\?[^'"]+(['"])/g,'$1$2'));
 }contents.set(name,data);}
 const template=await readFile(path.join(root,'startup.js'),'utf8');
 const hash=createHash('sha256').update(template);for(const [name,data] of contents)hash.update(name+'\0').update(data);
 const release=hash.digest('hex').slice(0,24),target=path.join(out,'assets',release);await mkdir(target,{recursive:true});
 for(const [name,data] of contents){await mkdir(path.dirname(path.join(target,name)),{recursive:true});await writeFile(path.join(target,name),data);}
 const integrity=data=>'sha384-'+createHash('sha384').update(data).digest('base64');
 for(const locale of ['','en/']){
  const base=(locale?'../':'')+'assets/'+release+'/',scriptLocale=locale;
  const entries=[{kind:'style',name:'style.css'},...['blockly_compressed.js','blocks_compressed.js',locale?'en.js':'ja.js','python_compressed.js'].map(n=>({kind:'script',name:'vendor/'+n})),{kind:'module',name:scriptLocale+'app.js'}].map(e=>({kind:e.kind,url:base+e.name,integrity:integrity(contents.get(e.name))}));
  const refresh=[...contents].filter(([name])=>name.endsWith('.js')||name==='style.css').map(([name,data])=>({url:base+name,integrity:integrity(data)}));
  const en=!!locale;
  const notice=`<section id="startupNotice" role="status" aria-live="polite"><strong id="startupTitle">${en?'Starting SBL':'SBLを準備しています'}</strong><p id="startupText">${en?'Loading the program. Please wait.':'プログラムを読み込んでいます。少し待ってください。'}</p><div id="startupActions" hidden><button id="startupReload" type="button">${en?'Reload':'再読み込み'}</button> <button id="startupBackup" type="button">${en?'Save recovery copy':'自動保存の作品を取り出す'}</button></div><noscript>${en?'Enable JavaScript to use SBL.':'SBLを使うにはJavaScriptを有効にしてください。'}</noscript></section>`;
  let html=await readFile(path.join(out,locale,'index.html'),'utf8');
  html=html.replace(/<link rel="stylesheet"[^>]*>/,'').replace(/<script\b[^>]*\bsrc=[\s\S]*?<\/script>/g,'');
  html=html.replace('<body>','<body>'+notice).replace('</head>',`<style>#startupNotice{position:fixed;inset:1rem 1rem auto;z-index:10000;background:#fff;border:3px solid #126c67;border-radius:10px;padding:1rem;color:#243b47;font:600 17px/1.7 sans-serif;box-shadow:0 4px 24px #0003}#startupNotice[hidden],#startupActions[hidden]{display:none}#startupNotice[data-state=error]{border-color:#b32929}#startupNotice button{font:inherit;padding:.5rem 1rem;background:white;color:#126c67;border:2px solid #126c67;border-radius:6px;cursor:pointer}body:has(#startupNotice:not([hidden])){overflow:hidden}body:has(#startupNotice:not([hidden]))>:not(#startupNotice):not(script):not(style){visibility:hidden}</style></head>`);
  html=html.replace('</body>','<script>'+template.replace('__SBL_STARTUP_CONFIG__',JSON.stringify({release,entries,refresh,manifest:(locale?'../':'')+'release.json'}))+'</script></body>');
  await writeFile(path.join(out,locale,'index.html'),html);
 }
 await writeFile(path.join(out,'release.json'),JSON.stringify({release,files:[...contents.keys()]},null,2)+'\n');
 console.log('Built consistent startup assets: '+release);
}

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {JSDOM} from 'jsdom';
import * as Blockly from 'blockly';
import {pythonGenerator} from 'blockly/python';
import {setupClassroom} from './classroom-blocks.js';
import {saveMyBlock} from './myblocks.js';
import {generateStandard} from './standard.js';
import {suggestPythonName,ensurePythonNames,applyPythonNames,pythonNameEntries,installPythonNamesUI,validPythonName} from './python-names.js';
import {mergeProjects} from './project-merge.js';
setupClassroom(Blockly);
const json=x=>JSON.parse(JSON.stringify(x));
function fixture(){
 const ws=new Blockly.Workspace(),def=saveMyBlock(Blockly,ws,'前進する',[{name:'距離'},{name:'速さ'}],null,true,['結果']);
 const [a,b]=def.getVarModels();const arg=m=>({type:'lab_argument',extraState:{name:m.getName(),parameterId:m.getId()}});
 const expr=Blockly.serialization.blocks.append({type:'math_arithmetic',fields:{OP:'ADD'},inputs:{A:{block:arg(a)},B:{block:arg(b)}}},ws);def.getInput('RETURN').connection.connect(expr.outputConnection);
 const call={type:'procedures_callreturn',extraState:{name:'前進する',params:['距離','速さ'],outputs:['結果'],output:0},inputs:{ARG0:{shadow:{type:'math_number',fields:{NUM:3}}},ARG1:{shadow:{type:'math_number',fields:{NUM:4}}}}};
 Blockly.serialization.blocks.append({type:'spike_start',next:{block:{type:'lab_text',inputs:{TEXT:{block:call}}}}},ws);
 return {ws,def};
}
test('semantic suggestions are offline, safe and understandable; unknown names use editable placeholders',()=>{
 for(const [a,b] of [['速さ','speed'],['目標角度','target_angle'],['反射光','reflected_light'],['前進する','move_forward'],['右に曲がる','turn_right'],['スピード(%)','speed'],['distance','distance']])assert.equal(suggestPythonName(a),b);
 assert.equal(suggestPythonName('とても自由な名前'),'value');for(const s of ['class','motor','_lab_wheel','__import__','a();evil()','a\npass'])assert.ok(!validPythonName(s));
});
test('English identifiers and Japanese correspondence comments generate the same executable numeric result after save/reload',()=>{
 const {ws,def}=fixture();try{
  const entries=pythonNameEntries(ws);applyPythonNames(ws,entries.map(e=>({...e,english:e.kind==='procedures'?'advance':e.name==='距離'?'travel_cm':'travel_speed'})));
  const r=generateStandard(ws,pythonGenerator);assert.match(r.programSource,/async def advance\(travel_cm, travel_speed\)/);assert.match(r.programSource,/await advance\(3, 4\)/);assert.match(r.programSource,/# 引数「距離」は travel_cm/);assert.match(r.programSource,/# マイブロック「前進する」/);assert.doesNotMatch(r.programSource,/_E3_|_E9_/);
  assert.equal(def.getFieldValue('NAME'),'前進する');assert.deepEqual(def.getVarModels().map(m=>m.getName()),['距離','速さ']);
  const state=json(Blockly.serialization.workspaces.save(ws)),other=new Blockly.Workspace();try{Blockly.serialization.workspaces.load(state,other);assert.equal(generateStandard(other,pythonGenerator).programSource,r.programSource);}finally{other.dispose();}
  const script=`import ast,asyncio,json,sys\nr=json.load(sys.stdin)\ntree=ast.parse(r['source'])\nfn=next(n for n in tree.body if isinstance(n,ast.AsyncFunctionDef) and n.name=='advance')\nhelpers=[n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name in ('_lab_number','_lab_result')]\nscope={}\nexec(compile(ast.Module(body=helpers+[fn],type_ignores=[]),'check','exec'),scope)\nassert asyncio.run(scope['advance'](3,4))==(7,)\nassert all(n.id.isascii() for n in ast.walk(tree) if isinstance(n,ast.Name))\n`;
  const p=spawnSync('python',['-X','utf8','-c',script],{input:JSON.stringify(r),encoding:'utf8'});assert.equal(p.status,0,p.stderr);
 }finally{ws.dispose();}
});
test('automatic and custom names stay unique across functions, arguments, globals and reserved names; rejected edits are atomic',()=>{
 const {ws}=fixture();try{
  for(const name of ['速度','speed','motor','_lab_wheel','class','__proto__'])ws.getVariableMap().createVariable(name);
  const names=ensurePythonNames(ws),all=Object.values(names.variables).concat(Object.values(names.procedures));assert.equal(new Set(all.map(s=>s.toLowerCase())).size,all.length);assert.ok(all.every(validPythonName));
  const before=json(names),entries=pythonNameEntries(ws);assert.throws(()=>applyPythonNames(ws,entries.map(e=>({...e,english:'same'}))),/重複/);assert.deepEqual(json(ws.pythonNames),before);
  for(const english of ['motor','class','_lab_task_0','a\nraise Exception()'])assert.throws(()=>applyPythonNames(ws,entries.map((e,i)=>({...e,english:i?'name_'+i:english}))));
  const v=ws.getVariableMap().getAllVariables()[0],old=ws.pythonNames.variables[v.getId()];ws.getVariableMap().renameVariable(v,'新しい日本語名');assert.equal(ensurePythonNames(ws).variables[v.getId()],old);
 }finally{ws.dispose();}
});
test('legacy workspaces and malformed name metadata remain readable without changing original block names',()=>{
 const {ws}=fixture();try{
  const state=json(Blockly.serialization.workspaces.save(ws));delete state.pythonNames;const other=new Blockly.Workspace();try{Blockly.serialization.workspaces.load(state,other);assert.match(generateStandard(other,pythonGenerator).programSource,/async def move_forward\(distance, speed\)/);state.pythonNames={variables:Object.fromEntries(state.variables.map(v=>[v.id,'raise Exception()'])),procedures:{}};Blockly.serialization.workspaces.load(state,other);assert.doesNotThrow(()=>generateStandard(other,pythonGenerator));}finally{other.dispose();}
 }finally{ws.dispose();}
});
test('combined projects preserve English-name references while resolving incoming alias collisions',()=>{
 const a=fixture(),b=fixture();try{
  const project=ws=>({format:'spike-block-lab',version:1,language:'standard',name:'作品',workspace:json(Blockly.serialization.workspaces.save(ws))});
  const report=mergeProjects(project(a.ws),[{project:project(b.ws)}]);const dest=new Blockly.Workspace();try{Blockly.serialization.workspaces.load(report.project.workspace,dest);const result=generateStandard(dest,pythonGenerator);assert.match(result.programSource,/move_forward_2/);const aliases=ensurePythonNames(dest);assert.equal(new Set([...Object.values(aliases.variables),...Object.values(aliases.procedures)]).size,pythonNameEntries(dest).length);}finally{dest.dispose();}
 }finally{a.ws.dispose();b.ws.dispose();}
});
test('name settings dialog cancels, validates and commits without renaming Japanese blocks',()=>{
 const {ws,def}=fixture(),dom=new JSDOM('<details id="fileMenu"><div class="menu-group"></div></details>');let saved=0;
 try{const {document}=dom.window;dom.window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};dom.window.HTMLDialogElement.prototype.close=function(){this.open=false;};
  const ui=installPythonNamesUI({document,workspace:ws,onSave:()=>saved++});ui.button.click();const inputs=[...document.querySelectorAll('#pythonNameRows input')];assert.deepEqual(inputs.map(i=>i.value),['distance','speed','move_forward']);inputs[0].value='class';ui.dialog.querySelector('.primary').click();assert.equal(saved,0);assert.match(document.getElementById('pythonNamesError').textContent,/予約語/);inputs[0].value='path_length';ui.dialog.querySelector('.primary').click();assert.equal(saved,1);assert.equal(def.getFieldValue('NAME'),'前進する');ui.button.click();assert.equal(document.querySelector('#pythonNameRows input').value,'path_length');document.querySelector('#pythonNameRows input').value='ignored';ui.dialog.querySelector('button').click();assert.equal(ensurePythonNames(ws).variables[def.getVarModels()[0].getId()],'path_length');
 }finally{ws.dispose();dom.window.close();}
});
test('commented My Blocks without returns remain async and their awaited calls execute',()=>{
 const ws=new Blockly.Workspace();try{
  const def=saveMyBlock(Blockly,ws,'待機する',[]);def.setCommentText('ここで少し待ちます。');
  const pause=Blockly.serialization.blocks.append({type:'lab_wait',inputs:{SECONDS:{shadow:{type:'math_number',fields:{NUM:0.1}}}}},ws);def.getInput('STACK').connection.connect(pause.previousConnection);
  Blockly.serialization.blocks.append({type:'spike_start',next:{block:{type:'procedures_callnoreturn',extraState:{name:'待機する',params:[]}}}},ws);
  const result=generateStandard(ws,pythonGenerator);assert.match(result.programSource,/# ここで少し待ちます。\nasync def /);const name=ensurePythonNames(ws).procedures[def.id];
  const p=spawnSync('python',['-X','utf8','-c',`import ast,asyncio,json,sys\nd=json.load(sys.stdin)\ntree=ast.parse(d['source'])\nfn=next(n for n in tree.body if isinstance(n,ast.AsyncFunctionDef) and n.name==d['name'])\ncalls=[]\nasync def tick(*args):pass\nasync def pause(value):calls.append(value)\nscope={'_lab_tick':tick,'_lab_pause':pause}\nexec(compile(ast.Module(body=[fn],type_ignores=[]),'check','exec'),scope)\nasyncio.run(scope[d['name']]())\nassert calls==[0.1]\n`],{input:JSON.stringify({source:result.source,name}),encoding:'utf8'});assert.equal(p.status,0,p.stderr);
 }finally{ws.dispose();}
});
test('Blockly procedure global declarations resolve Japanese labels and IDs to the same custom English names',()=>{
 const {ws,def}=fixture();try{
  const init=saveMyBlock(Blockly,ws,'初期設定',[]);init.setCommentText('初期設定です');
  const start=ws.getBlocksByType('spike_start',false)[0],next=start.getNextBlock();next.unplug();
  const call=Blockly.serialization.blocks.append({type:'procedures_callnoreturn',extraState:{name:'初期設定',params:[]}},ws);start.nextConnection.connect(call.previousConnection);call.nextConnection.connect(next.previousConnection);
  const entries=pythonNameEntries(ws);applyPythonNames(ws,entries.map(e=>({...e,english:e.kind==='procedures'?(e.id===init.id?'initialize':'advance'):e.name==='距離'?'travel_cm':'travel_speed'})));
  const r=generateStandard(ws,pythonGenerator);assert.match(r.programSource,/async def initialize\(\):[\s\S]*?global travel_cm, travel_speed/);assert.doesNotMatch(r.programSource,/_E[0-9A-F]{2}_/);
  assert.match(r.programSource,/async def advance\(travel_cm, travel_speed\)/);assert.equal(def.getFieldValue('NAME'),'前進する');
  const other=new Blockly.Workspace();try{Blockly.serialization.workspaces.load(json(Blockly.serialization.workspaces.save(ws)),other);assert.equal(generateStandard(other,pythonGenerator).programSource,r.programSource);}finally{other.dispose();}
 }finally{ws.dispose();}
});

import {PORTS, SAMPLES, ProgramError} from './model.js';
export function setupBlocks(Blockly) {
  const ports=()=>({type:'field_dropdown',name:'PORT',options:PORTS.map(p=>[p,p])});
  Blockly.defineBlocksWithJsonArray([
    {type:'spike_start',message0:'▶ Start',nextStatement:null,colour:'#d39b24',tooltip:'Run connected blocks in order from top to bottom.'},
    {type:'spike_image',message0:'show %1',args0:[{type:'field_dropdown',name:'IMAGE',options:[['smile','smile'],['heart','heart'],['arrow','arrow'],['clear','clear']]}],previousStatement:null,nextStatement:null,colour:'#965dc0'},
    {type:'spike_wait',message0:'wait %1 seconds',args0:[{type:'field_number',name:'SECONDS',value:1,min:0,max:60,precision:.1}],previousStatement:null,nextStatement:null,colour:'#d39b24'},
    {type:'spike_motor',message0:'run motor %1 %2 at %3 for %4 seconds',args0:[ports(),{type:'field_dropdown',name:'DIRECTION',options:[['forward','1'],['reverse','-1']]},{type:'field_dropdown',name:'SPEED',options:[['slow','90'],['medium','180'],['fast','360']]},{type:'field_number',name:'SECONDS',value:1,min:.1,max:30,precision:.1}],previousStatement:null,nextStatement:null,colour:'#168db4',tooltip:'Slow: 90 degrees/s; medium: 180 degrees/s; fast: 360 degrees/s. Stops after the chosen duration.'},
    {type:'spike_repeat',message0:'repeat %1 times',args0:[{type:'field_number',name:'COUNT',value:3,min:1,max:1000,precision:1}],message1:'%1',args1:[{type:'input_statement',name:'BODY'}],previousStatement:null,nextStatement:null,colour:'#d39b24'},
    {type:'spike_forever',message0:'repeat forever',message1:'%1',args1:[{type:'input_statement',name:'BODY'}],previousStatement:null,nextStatement:null,colour:'#d39b24',tooltip:'Repeat until stopped. Blocks after this loop are not reached.'},
    {type:'spike_if_distance',message0:'if distance sensor %1 is closer than %2 cm',args0:[ports(),{type:'field_number',name:'CM',value:15,min:4,max:200,precision:1}],message1:'%1',args1:[{type:'input_statement',name:'THEN'}],message2:'else %1',args2:[{type:'input_statement',name:'ELSE'}],previousStatement:null,nextStatement:null,colour:'#4b9b68',tooltip:'If no measurement is available, run the else branch.'}
  ]);
}
const labels={
  basic:{spike_image:'show %1',spike_wait:'wait %1 seconds',spike_motor:'run motor %1 %2 at %3 for %4 seconds',spike_repeat:'repeat %1 times',spike_forever:'repeat forever',spike_if_distance:'if distance sensor %1 is closer than %2 cm'},
  standard:{spike_image:'show image %1 on hub',spike_wait:'wait %1 seconds',spike_motor:'run motor %1 %2 at %3 for %4 seconds',spike_repeat:'repeat %1 times',spike_forever:'repeat forever',spike_if_distance:'if distance sensor %1 is closer than %2 cm'}
};
// Re-register definitions before restoring a workspace, so labels change without changing IDs.
export function setBlockLanguage(Blockly,language) {
  const base=labels[language]??labels.basic;
  for(const [type,text] of Object.entries(base)) {
    const original=Blockly.Blocks[type]._labInit??Blockly.Blocks[type].init;
    Blockly.Blocks[type]._labInit=original;
    Blockly.Blocks[type].init=function(){
      const jsonInit=this.jsonInit;
      this.jsonInit=function(def){return jsonInit.call(this,{...def,message0:text});};
      try{original.call(this);}finally{this.jsonInit=jsonInit;}
    };
  }
}
export const toolbox={kind:'categoryToolbox',contents:[
  {kind:'category',name:'Start',colour:'#d39b24',contents:[{kind:'block',type:'spike_start'}]},
  {kind:'category',name:'Light',colour:'#965dc0',contents:[{kind:'block',type:'spike_image'}]},
  {kind:'category',name:'Movement',colour:'#168db4',contents:[{kind:'block',type:'spike_motor'}]},
  {kind:'category',name:'Loops',colour:'#d39b24',contents:['spike_wait','spike_repeat','spike_forever'].map(type=>({kind:'block',type}))},
  {kind:'category',name:'Sensors',colour:'#4b9b68',contents:[{kind:'block',type:'spike_if_distance'}]}
]};
export function workspaceProgram(workspace) {
  const starts=workspace.getTopBlocks(true).filter(b=>b.type==='spike_start'&&b.isEnabled());
  if(starts.length!==1)throw new ProgramError('Add exactly one Start block.');
  let count=0;
  function chain(block,depth=0) {
    if(depth>20)throw new ProgramError('Nest blocks no more than 20 levels deep.',block?.id);
    const result=[];
    while(block) {
      if(++count>500)throw new ProgramError('Use no more than 500 blocks.',block.id);
      if(!block.isEnabled()){block=block.getNextBlock();continue;}
      const f=name=>block.getFieldValue(name), type=block.type.slice(6), node={type,id:block.id};
      switch(type) {
        case 'image':node.image=f('IMAGE');break;
        case 'wait':node.seconds=Number(f('SECONDS'));break;
        case 'motor':Object.assign(node,{port:f('PORT'),speed:Number(f('SPEED'))*Number(f('DIRECTION')),seconds:Number(f('SECONDS'))});break;
        case 'repeat':node.count=Number(f('COUNT'));node.body=chain(block.getInputTargetBlock('BODY'),depth+1);break;
        case 'forever':node.body=chain(block.getInputTargetBlock('BODY'),depth+1);if(block.getNextBlock())throw new ProgramError('Blocks after Forever cannot run. Move them inside the loop.',block.id);break;
        case 'if_distance':node.type='ifDistance';node.port=f('PORT');node.cm=Number(f('CM'));node.then=chain(block.getInputTargetBlock('THEN'),depth+1);node.else=chain(block.getInputTargetBlock('ELSE'),depth+1);break;
        default:throw new ProgramError('This block is not supported yet.',block.id);
      }
      result.push(node);block=block.getNextBlock();
    }
    return result;
  }
  return {version:1,body:chain(starts[0].getNextBlock())};
}
export function sampleWorkspace(name) {
  function chain(nodes) {
    let next;
    for(const n of [...nodes].reverse()) {
      const type=n.type==='ifDistance'?'if_distance':n.type;
      const fields=n.type==='image'?{IMAGE:n.image}:n.type==='motor'?{PORT:n.port,SPEED:String(Math.abs(n.speed)),DIRECTION:String(Math.sign(n.speed)),SECONDS:n.seconds}:n.type==='repeat'?{COUNT:n.count}:n.type==='ifDistance'?{PORT:n.port,CM:n.cm}:{SECONDS:n.seconds};
      const inputs={};
      for(const [key,slot] of [['body','BODY'],['then','THEN'],['else','ELSE']])if(n[key]?.length)inputs[slot]={block:chain(n[key])};
      next={type:'spike_'+type,fields,inputs,...(next?{next:{block:next}}:{})};
    }
    return next;
  }
  const first=chain(SAMPLES[name].body);
  return {blocks:{languageVersion:0,blocks:[{type:'spike_start',x:50,y:40,next:{block:first}}]}};
}


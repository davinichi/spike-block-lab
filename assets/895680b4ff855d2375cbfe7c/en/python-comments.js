import {ensurePythonNames,reservePythonWords} from './python-names.js';
const clean=text=>String(text).replace(/[\r\n\t\u2028\u2029]/g,' ').trim();

export function preparePythonNames(g,workspace,definitions){
  if(!g.nameDB_)g.init(workspace);
  const Names=g.nameDB_.constructor;
  reservePythonWords(g.RESERVED_WORDS_);
  const names=ensurePythonNames(workspace);
  const db=new Names(g.RESERVED_WORDS_+','+Object.values(names.variables).join(',')+','+Object.values(names.procedures).join(','));
  const original=db.getName;
  db.getName=function(raw,type){
    if(type==='VARIABLE'){
      if(Object.hasOwn(names.variables,raw))return names.variables[raw];
      // Blockly's procedure globals request names by label, unlike value blocks
      // which request IDs. Both paths must resolve to the same saved alias.
      const model=workspace.getVariableMap().getAllVariables().find(m=>m.getName().toLowerCase()===String(raw).toLowerCase());
      if(model)return names.variables[model.getId()];
    }
    if(type==='PROCEDURE'){const def=workspace.getAllBlocks(false).find(b=>['procedures_defnoreturn','procedures_defreturn'].includes(b.type)&&b.getFieldValue('NAME').toLowerCase()===String(raw).toLowerCase());if(def)return names.procedures[def.id];}
    return original.call(this,raw,type);
  };
  g.nameDB_=db;
}

export function installPythonComments(g){
  if(!g._sblOriginalScrub)g._sblOriginalScrub=g.scrub_;
  g.scrub_=function(block,code,thisOnly){
    if(code&&block.previousConnection&&!block.outputConnection){
      code='# '+clean(block.toString(100))+'\n'+code;
    }
    return this._sblOriginalScrub(block,code,thisOnly);
  };
}
export function taskComment(hat,index){
  const label=hat.type==='spike_start'?'Start: run the connected instructions in order.':hat.type==='lab_message_hat'?`Run these instructions when the message ${clean(hat.getFieldValue('MESSAGE'))} is received.`:'Run these instructions when the condition changes.';
  return `# Task ${index+1}: ${label}\n`;
}
export const myBlockComment=name=>`# My Block ${clean(name)}: a reusable group of instructions.\n`;

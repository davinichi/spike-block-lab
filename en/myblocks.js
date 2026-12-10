import {isMyBlockDefinition,outputNames,validOutputs} from './returns.js?v=0.11.6';
// Same form, argument rows, definition context menus and connection preservation as EV3 Lab.
export function configureMyBlockBlocks(Blockly,openDialog) {
  // Query-time protection keeps legacy deletable flags and serialized projects
  // unchanged, and takes effect immediately on collapse/expand and undo/redo.
  const originalDelete=Blockly.Block.prototype.isDeletable;
  if(!originalDelete.sblCollapsedDefinitionGuard){
    const guarded=function(){
      for(let block=this;block;block=block.getParent())if(isMyBlockDefinition(block)&&block.isCollapsed())return false;
      return originalDelete.call(this);
    };
    guarded.sblCollapsedDefinitionGuard=true;Blockly.Block.prototype.isDeletable=guarded;
  }
  const registry=Blockly.ContextMenuRegistry.registry,id='sblEditMyBlock';
  if(registry.getItem(id))registry.unregister(id);
  registry.register({id,scopeType:Blockly.ContextMenuRegistry.ScopeType.BLOCK,weight:0,displayText:'Edit name, parameters and return values',preconditionFn:({block})=>isMyBlockDefinition(block)&&!block.isInFlyout?'enabled':'hidden',callback:({block})=>openDialog(block.id)});
  const hint='sblCollapsedDefinitionDeleteHint';if(registry.getItem(hint))registry.unregister(hint);
  registry.register({id:hint,scopeType:Blockly.ContextMenuRegistry.ScopeType.BLOCK,weight:6,displayText:'Expand the definition before deleting it',preconditionFn:({block})=>isMyBlockDefinition(block)&&block.isCollapsed()&&!block.isInFlyout?'disabled':'hidden',callback:()=>{}});
  const call=Blockly.Blocks.procedures_callnoreturn;
  const callInit=call._formInit??call.init;call._formInit=callInit;
  call.init=function(){callInit.call(this);this.setInputsInline(true);};
  for(const type of ['procedures_defnoreturn','procedures_defreturn']){
  const definition=Blockly.Blocks[type];
  const original=definition._formInit??definition.init;definition._formInit=original;
  definition.init=function(){
    original.call(this);this.setMutator(null);

  };
  }
}
export function installMyBlockFlyout(workspace,openDialog) {
  workspace.registerButtonCallback('LAB_CREATE_MYBLOCK',()=>openDialog());
  workspace.registerToolboxCategoryCallback('PROCEDURE',ws=>{
    const items=[{kind:'button',text:'Make a My Block',callbackKey:'LAB_CREATE_MYBLOCK'}];
    const definitions=ws.getAllBlocks(false).filter(isMyBlockDefinition).sort((left,right)=>{const a=left.getFieldValue('NAME'),b=right.getFieldValue('NAME');return a===b?0:a<b?-1:1;});
    for(const def of definitions){
      const name=def.getFieldValue('NAME'),models=def.getVarModels();
      items.push({kind:'block',type:def.type==='procedures_defreturn'?'procedures_callreturn':'procedures_callnoreturn',extraState:{name,params:models.map(m=>m.getName()),...(outputNames(def).length?{outputs:outputNames(def)}:{})},inputs:Object.fromEntries(models.map((m,i)=>['ARG'+i,{shadow:{type:'math_number',fields:{NUM:0}}}]))});
      const outputs=outputNames(def);if(outputs.length)items.push({kind:'block',type:'lab_call_outputs',extraState:{name,params:def.getVarModels().map(m=>m.getName()),outputs},inputs:Object.fromEntries(def.getVarModels().map((m,i)=>['ARG'+i,{shadow:{type:'math_number',fields:{NUM:0}}}]))},{kind:'block',type:'lab_return_values',extraState:{outputs},inputs:Object.fromEntries(outputs.map((_,i)=>['VALUE'+i,{shadow:{type:'math_number',fields:{NUM:0}}}]))});
    }
    items.push({kind:'block',type:'lab_return_value',inputs:{VALUE:{shadow:{type:'math_number',fields:{NUM:0}}}}});
    return items;
  });
}
export function saveMyBlock(Blockly,ws,name,rows,definitionId=null,returnsValue=undefined,returnNames=undefined) {
  name=String(name).trim();rows=rows.map(row=>({name:String(row.name).trim(),id:row.id||''}));
  const defs=ws.getAllBlocks(false).filter(isMyBlockDefinition);
  const def=definitionId?ws.getBlockById(definitionId):null;
  if(definitionId&&(!def||!isMyBlockDefinition(def)))throw Error('The definition to edit was not found.');
  const targetType=(returnsValue??(def?.type==='procedures_defreturn'))?'procedures_defreturn':'procedures_defnoreturn';
  const names=targetType==='procedures_defreturn'?validOutputs(returnNames??(outputNames(def).length?outputNames(def):['value'])):[];
  const callers=def?Blockly.Procedures.getCallers(def.getFieldValue('NAME'),ws):[];
  if(def&&(def.type!==targetType||outputNames(def).length!==names.length)&&callers.length)throw Error('Remove calls before changing the number or presence of return values, then add the calls again.');
  if(def)for(let i=names.length;i<outputNames(def).length;i++){const child=def.getInputTargetBlock(i?'RETURN'+i:'RETURN');if(child&&!child.isShadow())throw Error('Remove the calculation block for the return value before deleting it.');}
  if(!name||name.length>60)throw Error('Enter a My Block name of 1-60 characters.');
  if(defs.some(b=>b!==def&&b.getFieldValue('NAME').toLowerCase()===name.toLowerCase()))throw Error('A My Block with the same name already exists.');
  if(!def&&defs.length>=32)throw Error('You can create up to 32 My Blocks.');
  if(rows.length>8||rows.some(r=>!r.name||r.name.length>40))throw Error('Use up to 8 parameters, with names of 1-40 characters.');
  if(new Set(rows.map(r=>r.name.toLowerCase())).size!==rows.length)throw Error('Give each parameter a different name.');
  const oldModels=def?.getVarModels()??[],oldIds=oldModels.map(m=>m.getId());
  if(rows.some(r=>r.id&&!oldIds.includes(r.id))||new Set(rows.filter(r=>r.id).map(r=>r.id)).size!==rows.filter(r=>r.id).length)throw Error('Check the parameter editing information.');
  const body=def?.getDescendants(false)??[];
  const bodyIds=new Map(body.map(b=>{
    if(b.type!=='lab_argument')return [b.id,b.getFieldValue('VAR')];
    const parameter=oldModels.find(m=>m.getId()===b.parameterId)??oldModels.find(m=>m.getName()===b.getFieldValue('ARG_NAME'));
    return [b.id,parameter?.getId()??b.parameterId];
  }));
  for(const block of body){const id=bodyIds.get(block.id);if(oldIds.includes(id)&&!rows.some(r=>r.id===id))throw Error('A parameter in use cannot be deleted. Remove its parameter blocks from the definition first.');}
  const backup=Blockly.serialization.workspaces.save(ws),oldName=def?.getFieldValue('NAME');
  const calls=def?Blockly.Procedures.getCallers(oldName,ws).map(call=>({call,args:oldIds.map((id,i)=>({id,block:call.getInputTargetBlock('ARG'+i)}))})):[];
  const previousGroup=Blockly.Events.getGroup();Blockly.Events.setGroup(previousGroup||true);
  try{
    for(const {args} of calls)for(const argument of args)if(argument.block){argument.state=Blockly.serialization.blocks.save(argument.block);argument.block.unplug();}
    const models=rows.map(row=>ws.getVariableMap().getVariable(row.name,'')??ws.getVariableMap().createVariable(row.name));
    let target=def;
    if(def&&def.type!==targetType){const state=Blockly.serialization.blocks.save(def);state.type=targetType;if(state.inputs&&targetType==='procedures_defnoreturn')for(const key of Object.keys(state.inputs))if(/^RETURN\d*$/.test(key))delete state.inputs[key];def.dispose(false);target=Blockly.serialization.blocks.append(state,ws);}
    target??=ws.newBlock(targetType);
    target.setFieldValue(name,'NAME');target.loadExtraState({params:models.map(m=>({name:m.getName(),id:m.getId()})),...(names.length?{outputs:names}:{})});
    for(const previous of body){const block=ws.getBlockById(previous.id);if(!block)continue;if(block.type==='lab_return_values')block.loadExtraState({outputs:names});const i=rows.findIndex(row=>row.id===bodyIds.get(block.id));if(i<0)continue;
      if(block.type==='lab_argument'){block.parameterId=models[i].getId();block.setFieldValue(rows[i].name,'ARG_NAME');}
      else if(['variables_get','variables_set','math_change'].includes(block.type))block.setFieldValue(models[i].getId(),'VAR');
    }
    for(const {call,args} of calls){
      call.renameProcedure(call.getProcedureCall(),name);const selected=call.getFieldValue('RESULT')??0;const targets=call.type==='lab_call_outputs'?outputNames(def).map((_,i)=>call.getFieldValue('OUT'+i)):[];call.loadExtraState({name,params:rows.map(row=>row.name),...(names.length?{outputs:names,output:Number(selected)}:{})});targets.forEach((id,i)=>call.setFieldValue(id,'OUT'+i));
      rows.forEach((row,i)=>{
        const previous=args.find(argument=>argument.id===row.id),connection=call.getInput('ARG'+i).connection;
        if(previous?.state){let child=ws.getBlockById(previous.state.id);if(!child)child=Blockly.serialization.blocks.append(previous.state,ws);connection.connect(child.outputConnection);}
        else connection.setShadowState({type:'math_number',fields:{NUM:0}});
      });
    }
    if(names.length)names.forEach((_,i)=>{const input=target.getInput(i?'RETURN'+i:'RETURN');if(!input.connection.targetBlock())input.connection.setShadowState({type:'math_number',fields:{NUM:0}});});
    target.initSvg?.();target.render?.();
    if(!def){const bottom=Math.max(20,...ws.getTopBlocks(false).filter(b=>b!==target).map(b=>b.getRelativeToSurfaceXY().y+(b.getHeightWidth?.().height??80)));target.moveBy(60,bottom+60);}
    return target;
  }catch(error){Blockly.serialization.workspaces.load(backup,ws);throw error;}
  finally{Blockly.Events.setGroup(previousGroup);}
}

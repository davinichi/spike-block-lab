// Read-only, conservative analysis. Waiting/conditions do not prove tasks cannot overlap.
const PORTS=['A','B','C','D','E','F'];
const HATS=new Set(['spike_start','lab_when','lab_when_changed','lab_message_hat']);
const CALLS=new Set(['procedures_callnoreturn','procedures_callreturn','lab_call_outputs']);
const MOTION=/^lab_(drive(?:_(?:forward|backward))?|(?:spin|pivot)_(?:right|left)|(?:steering|tank)_(?:run|angle|time)|tank|gyro_drive|gyro_turn|movement_stop)$/;

export function findMotorConflicts(workspace){
 const definitions=new Map(workspace.getAllBlocks(false).filter(b=>['procedures_defnoreturn','procedures_defreturn'].includes(b.type)).map(b=>[b.getFieldValue('NAME'),b]));
 const roots=workspace.getTopBlocks(true).filter(b=>b.isEnabled()&&HATS.has(b.type));
 if(roots.length<2)return [];
 function reachable(root){
  const found=new Map();
  function visit(b){
   if(!b||found.has(b.id))return;
   if(!b.isEnabled()){visit(b.getNextBlock());return;}
   found.set(b.id,b);
   if(CALLS.has(b.type))visit(definitions.get(b.getProcedureCall()));
   for(const input of b.inputList)visit(input.connection?.targetBlock());
   if(!['lab_end','lab_return','lab_return_values'].includes(b.type))visit(b.getNextBlock());
  }
  visit(root);return [...found.values()];
 }
 const tasks=roots.map(root=>({root,blocks:reachable(root),ports:new Set()}));
 const all=tasks.flatMap(t=>t.blocks);
 const pairs=all.filter(b=>b.type==='lab_pair').map(b=>[b.getFieldValue('LEFT'),b.getFieldValue('RIGHT')]);
 const syncs=all.filter(b=>b.type==='lab_motor_sync_setup').map(b=>[b.getFieldValue('FIRST'),b.getFieldValue('SECOND')]);
 // Movement and sync settings are shared by the runtime, not local to a start.
 const movementPorts=[...new Set(pairs.flat())],syncPorts=[...new Set(syncs.flat())];
 const changingPair=new Set(pairs.map(p=>p.join(','))).size>1;
 function selected(b){const p=b.getFieldValue('PORTS')??b.getFieldValue('PORT');return p==='ALL'?PORTS:(p??'').split(',');}
 for(const task of tasks)for(const b of task.blocks){
  let ports=[];
  if(MOTION.test(b.type)||(b.type==='lab_pair'&&changingPair))ports=movementPorts;
  else if(/^lab_motor_sync_(?:setup|run|angle|rotation|time|stop)$/.test(b.type))ports=syncPorts;
  else if(b.type==='lab_motors_stop')ports=PORTS;
  else if(/^(?:spike_motor|lab_motor|lab_motor_run|lab_motor_stop|lab_motor_absolute|lab_motor_change_speed|lab_motor_power|lab_encoder_reset|lab_motor_single_stop|lab_motor_group_stop)$/.test(b.type)||/^lab_motor_(?:[lm]_)?(?:single|pair)_(?:run|angle|rotation|time)$/.test(b.type))ports=selected(b);
  for(const p of ports)if(PORTS.includes(p))task.ports.add(p);
 }
 const conflicts=[];
 for(let a=0;a<tasks.length;a++)for(let b=a+1;b<tasks.length;b++){
  const ports=PORTS.filter(p=>tasks[a].ports.has(p)&&tasks[b].ports.has(p));
  if(ports.length)conflicts.push({first:a+1,second:b+1,firstType:tasks[a].root.type,secondType:tasks[b].root.type,blockIds:[tasks[a].root.id,tasks[b].root.id],ports});
 }
 return conflicts;
}

export function motorConflictMessage(conflicts){
 if(!conflicts.length)return '';
 const label=(type,n)=>type==='spike_start'?`スタート ${n}`:`イベント ${n}`;
 return 'モーターの動作が競合する可能性があります。\n'+conflicts.map(c=>`${label(c.firstType,c.first)} と ${label(c.secondType,c.second)}：ポート ${c.ports.join('・')}`).join('\n')+'\n同じモーターを複数の処理で同時に動かす・止めると、動作が止まったり、距離や角度がずれたりします。マイブロックの中も確認してください。\n同じモーターの動作は1つのスタートで順につなぐか、別々のモーターを使ってください。条件や待ち時間によって実際には重ならない場合もあります。';
}

export function confirmMotorTransfer(workspace,run,confirm){
 const message=motorConflictMessage(findMotorConflicts(workspace));
 if(!message)return true;
 return confirm(message+(run?'\n「転送して実行」は、転送後すぐに動き始めます。':'')+'\nこのまま転送しますか？ キャンセルすると転送しません。');
}

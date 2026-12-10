import {pythonNamesComment} from './python-names.js';
import {assertConverted} from './project-interop.js';
import {GYRO_INITIALIZE_RUNTIME} from './gyro-initialize.js?v=0.11.6';
import {preparePythonNames,installPythonComments,taskComment,myBlockComment} from './python-comments.js?v=1.3.1';
import {combinePythonFiles} from './python-files.js?v=0.11.6';
import {GYRO_TURN_RUNTIME} from './gyro-turn.js?v=0.11.6';
import {MOTOR_SYNC_RUNTIME} from './motor-sync.js?v=0.11.6';
import {registerSharedGenerators,SHARED_RUNTIME,validateSharedNames} from './shared-groups.js?v=0.11.6';
import {registerReturnGenerators,RETURN_RUNTIME} from './return-runtime.js?v=0.11.6';
import {registerEnhancements,EXTRA_RUNTIME,checkMessageCycles} from './enhancements.js?v=0.11.6-fixed-loops1';
import {IMAGES,PORTS} from './model.js';
import {STANDARD_TYPES} from './classroom-blocks.js';
import {registerCommonGenerators,COMMON_RUNTIME} from './common-runtime.js?v=0.11.6';
const VALID=new Set([...STANDARD_TYPES,'spike_start','spike_image','spike_wait','spike_motor','spike_repeat','spike_forever','spike_if_distance']);
export function generateStandard(workspace,generator,settings={}) {
  assertConverted(workspace);
  const roots=workspace.getTopBlocks(true).filter(b=>b.isEnabled());
  const hats=roots.filter(b=>['spike_start','lab_when','lab_when_changed','lab_message_hat'].includes(b.type));
  if(!hats.length)throw Error('Add a Start block or an event block.');
  if(hats.length>16)throw Error('Use no more than 16 Start and event blocks in total.');
  if(workspace.getAllBlocks(false).length>500)throw Error('Use no more than 500 blocks.');
  const used=new Map(),messages=new Set();
  const fail=(b,text)=>{const e=Error(text);e.blockId=b.id;throw e;};
  const device=(b,p,kind)=>{if(used.has(p)&&used.get(p)!==kind)fail(b,`Port ${p} is assigned to different types of devices.`);used.set(p,kind);};
  const reachable=new Set();
  function walk(b,depth=0) {
    if(!b||reachable.has(b.id)||!b.isEnabled())return;
    if(depth>100)fail(b,'The blocks are nested too deeply.');
    reachable.add(b.id);
    if(!VALID.has(b.type))fail(b,'The program contains an unsupported block.');
    if(/^lab_motor/.test(b.type)||/^lab_encoder/.test(b.type)||b.type==='spike_motor') {const p=b.getFieldValue('PORT');if(p&&p!=='ALL')device(b,p,'motor');}
    if(b.type.startsWith('lab_motor_pair_')||/^lab_motor_[lm]_(single|pair)_/.test(b.type)||['lab_motor_group_stop','lab_motor_stop_mode'].includes(b.type))for(const p of (b.getFieldValue('PORTS')==='ALL'?[]:b.getFieldValue('PORTS').split(',')))device(b,p,'motor');
    if(/^lab_(distance|color|reflection|force|pressed)/.test(b.type))device(b,b.getFieldValue('PORT'),b.type.includes('distance')?'distance':/color|reflection/.test(b.type)?'color':'force');
    if(b.type==='lab_motor_sync_setup'){if(b.getFieldValue('FIRST')===b.getFieldValue('SECOND'))fail(b,'Choose two different ports for synchronized motors.');for(const key of ['FIRST','SECOND'])device(b,b.getFieldValue(key),'motor');}
    if(b.type==='lab_pair') {if(b.getFieldValue('LEFT')===b.getFieldValue('RIGHT'))fail(b,'Choose two different ports for movement.');for(const p of ['LEFT','RIGHT'])device(b,b.getFieldValue(p),'motor');}
    if(['lab_message_hat','lab_broadcast','lab_message_wait'].includes(b.type)){const name=b.getFieldValue('MESSAGE').trim();if(!name||name.length>40)fail(b,'Use 1 to 40 characters for the message name.');messages.add(name);}
    if(['procedures_callnoreturn','procedures_callreturn','lab_call_outputs'].includes(b.type)) {
      const name=b.getProcedureCall(),def=workspace.getAllBlocks(false).find(d=>['procedures_defnoreturn','procedures_defreturn'].includes(d.type)&&d.getFieldValue('NAME')===name);
      if(!def)fail(b,'The called My Block has no definition.');if(b.type==='procedures_callnoreturn'&&def.type!=='procedures_defnoreturn')fail(b,'Replace the call with a My Block call that returns a value.');walk(def,depth+1);
    }
    for(const input of b.inputList)if(input.connection)walk(input.connection.targetBlock(),depth+1);
    walk(b.getNextBlock(),depth);
  }
  hats.forEach(h=>walk(h));
  checkMessageCycles(hats,workspace,fail);
  validateSharedNames(workspace,reachable,fail);
  const isMotion=b=>['lab_movement_stop','lab_gyro_turn','lab_gyro_drive'].includes(b.type)||/^lab_(drive_(forward|backward)|(?:spin|pivot)_(right|left)|(?:steering|tank)_(run|angle|time))$/.test(b.type);
  const hasPair=[...reachable].some(id=>workspace.getBlockById(id).type==='lab_pair');
  for(const id of reachable){const b=workspace.getBlockById(id);if(isMotion(b)&&!hasPair)fail(b,'Set the motors used for movement.');}
  // A single start has a known order. Branches must establish settings on every path.
  function checkMotionOrder(b,ready,visiting=new Set()){
    for(;b&&b.isEnabled();b=b.getNextBlock()){
      if(b.type==='lab_pair')ready=true;
      if(isMotion(b)&&!ready)fail(b,'Set the movement motors before this movement block.');
      if(['procedures_callnoreturn','procedures_callreturn','lab_call_outputs'].includes(b.type)){
        const def=workspace.getAllBlocks(false).find(d=>['procedures_defnoreturn','procedures_defreturn'].includes(d.type)&&d.getFieldValue('NAME')===b.getProcedureCall());
        if(def&&!visiting.has(def.id)){const seen=new Set(visiting);seen.add(def.id);ready=checkMotionOrder(def.getInputTargetBlock('STACK'),ready,seen);}
      }else if(b.type==='controls_if'){
        const paths=[];for(let i=0;b.getInput('DO'+i);i++)paths.push(checkMotionOrder(b.getInputTargetBlock('DO'+i),ready,visiting));
        paths.push(b.getInput('ELSE')?checkMotionOrder(b.getInputTargetBlock('ELSE'),ready,visiting):ready);ready=paths.every(Boolean);
      }else{for(const input of b.inputList)if(input.type===3)checkMotionOrder(input.connection?.targetBlock(),ready,visiting);}
    }return ready;
  }
  if(hats.length===1&&hats[0].type==='spike_start')checkMotionOrder(hats[0].getNextBlock(),false);
  function checkSyncOrder(b,ready,visiting=new Set()){
    for(;b&&b.isEnabled();b=b.getNextBlock()){
      if(b.type==='lab_motor_sync_setup')ready=true;
      if((/^lab_motor_sync_(run|angle|rotation|time|stop)$/.test(b.type))&&!ready)fail(b,'Set the synchronized motors and their directions before this block.');
      if(['procedures_callnoreturn','procedures_callreturn','lab_call_outputs'].includes(b.type)){
        const def=workspace.getAllBlocks(false).find(d=>['procedures_defnoreturn','procedures_defreturn'].includes(d.type)&&d.getFieldValue('NAME')===b.getProcedureCall());
        if(def&&!visiting.has(def.id)){const seen=new Set(visiting);seen.add(def.id);ready=checkSyncOrder(def.getInputTargetBlock('STACK'),ready,seen);}
      }else if(b.type==='controls_if'){
        const paths=[];for(let i=0;b.getInput('DO'+i);i++)paths.push(checkSyncOrder(b.getInputTargetBlock('DO'+i),ready,visiting));
        paths.push(b.getInput('ELSE')?checkSyncOrder(b.getInputTargetBlock('ELSE'),ready,visiting):ready);ready=paths.every(Boolean);
      }else{for(const input of b.inputList)if(input.type===3)checkSyncOrder(input.connection?.targetBlock(),ready,visiting);}
    }return ready;
  }
  if(hats.length===1&&hats[0].type==='spike_start')checkSyncOrder(hats[0].getNextBlock(),false);
  if([...reachable].every(id=>['spike_start','lab_when','lab_message_hat'].includes(workspace.getBlockById(id).type)))throw Error('Connect some blocks below Start.');
  const g=generator;
  // Custom loops, event tasks and Blockly statements must share one indent.
  g.INDENT='    ';
  const v=(b,name,fallback='0')=>{const input=b.getInput(name);if(input?.connection&&!input.connection.targetBlock())fail(b,'Fill each empty input with a number or condition block.');return g.valueToCode(b,name,g.ORDER_NONE)||fallback;};
  const p=b=>'port.'+b.getFieldValue('PORT');
  const emit=(name,fn)=>{g.forBlock[name]=fn;};
  const stat=(code)=>'await _lab_tick(False)\n'+code;
  registerCommonGenerators({g,emit,v,stat,fail});
  emit('spike_start',()=> '');emit('lab_when',()=> '');emit('lab_message_hat',()=> '');
  emit('spike_image',b=>stat(IMAGES[b.getFieldValue('IMAGE')].flatMap((row,y)=>[...row].map((x,col)=>`light_matrix.set_pixel(${col}, ${y}, ${x==='1'?100:0})\n`)).join('')));
  emit('spike_wait',b=>stat(`await _lab_pause(${Number(b.getFieldValue('SECONDS'))})\n`));
  emit('spike_motor',b=>stat(`await _lab_motor(${p(b)}, ${Number(b.getFieldValue('SPEED'))*Number(b.getFieldValue('DIRECTION'))}, ${Number(b.getFieldValue('SECONDS'))}, 'seconds', False)\n`));
  emit('lab_motor',b=>stat(`await _lab_motor(${p(b)}, ${v(b,'SPEED')}, ${v(b,'AMOUNT')}, '${b.getFieldValue('UNIT')}', True)\n`));
  emit('lab_motor_run',b=>stat(`motor.run(${p(b)}, _lab_speed(${v(b,'SPEED')}))\n`));
  emit('lab_motor_stop',b=>stat(b.getFieldValue('PORT')==='ALL'?'_lab_stop_all()\n':`motor.stop(${p(b)}, stop=motor.${b.getFieldValue('MODE')})\n`));
  emit('lab_pair',b=>stat(`_lab_set_motion_pair(port.${b.getFieldValue('LEFT')}, port.${b.getFieldValue('RIGHT')})\n`));
  emit('lab_geometry',b=>stat(`_lab_wheel = ${Number(b.getFieldValue('DIAMETER'))}\n`));
  emit('lab_drive',b=>stat(`await _lab_drive(${v(b,'SPEED')}, ${v(b,'AMOUNT')}, '${b.getFieldValue('UNIT')}', ${v(b,'STEERING')})\n`));
  emit('lab_tank',b=>stat(`_lab_require_pair()\nmotor_pair.move_tank(motor_pair.PAIR_1, _lab_speed(${v(b,'LEFT')}), _lab_speed(${v(b,'RIGHT')}))\n`));
  emit('lab_wait',b=>stat(`await _lab_pause(${v(b,'SECONDS')})\n`));
  emit('lab_wait_until',b=>stat(`while not (${v(b,'BOOL','False')}):\n    await _lab_tick()\n`));
  emit('lab_forever',b=>`while True:\n${g.statementToCode(b,'DO')}    await _lab_tick()\n`);
  emit('spike_forever',b=>`while True:\n${g.statementToCode(b,'BODY')}    await _lab_tick()\n`);
  emit('spike_repeat',b=>`for _ in range(${Number(b.getFieldValue('COUNT'))}):\n${g.statementToCode(b,'BODY')}    await _lab_tick()\n`);
  emit('spike_if_distance',b=>`if _lab_near(port.${b.getFieldValue('PORT')}, ${Number(b.getFieldValue('CM'))}):\n${g.statementToCode(b,'THEN')||'    pass\n'}else:\n${g.statementToCode(b,'ELSE')||'    pass\n'}`);
  emit('lab_end',()=> 'raise _LabStop()\n');
  emit('lab_text',b=>stat(`await light_matrix.write(_lab_text(${v(b,'TEXT',"''")}))\n`));
  emit('lab_pixel',b=>stat(`light_matrix.set_pixel(int(_lab_range(${v(b,'X')}, 0, 4)), int(_lab_range(${v(b,'Y')}, 0, 4)), int(_lab_range(${v(b,'BRIGHTNESS')}, 0, 100)))\n`));
  emit('lab_light',b=>stat(`light.color(light.POWER, color.${b.getFieldValue('COLOR')})\n`));
  emit('lab_tone',b=>stat(`await sound.beep(int(_lab_range(${v(b,'HZ')}, 44, 10000)), int(_lab_range(${v(b,'SECONDS')}, 0, 60) * 1000), int(_lab_range(${v(b,'VOLUME')}, 0, 100)))\n`));
  for(const [type,fn] of Object.entries({lab_distance:b=>`_lab_distance(${p(b)})`,lab_distance_valid:b=>`(distance_sensor.distance(${p(b)}) >= 0)`,lab_color:b=>`color_sensor.color(${p(b)})`,lab_color_is:b=>`(color_sensor.color(${p(b)}) == color.${b.getFieldValue('COLOR')})`,lab_reflection:b=>`color_sensor.reflection(${p(b)})`,lab_force:b=>`(force_sensor.force(${p(b)}) / 10)`,lab_pressed:b=>`force_sensor.pressed(${p(b)})`,lab_encoder:b=>`motor.relative_position(${p(b)})`,lab_button:b=>`(button.pressed(button.${b.getFieldValue('BUTTON')}) > 0)`,lab_angle:b=>`(motion_sensor.tilt_angles()[${b.getFieldValue('AXIS')}] / 10)`,lab_timer:()=>`(time.ticks_diff(time.ticks_ms(), _lab_timer_start) / 1000)`}))emit(type,b=>[fn(b),g.ORDER_ATOMIC]);
  emit('lab_encoder_reset',b=>stat(`motor.reset_relative_position(${p(b)}, 0)\n`));
  emit('lab_timer_reset',()=>stat('_lab_timer_start = time.ticks_ms()\n'));
  emit('lab_angular_velocity',b=>[`(motion_sensor.angular_velocity(False)[${b.getFieldValue('AXIS')}] / 10)`,g.ORDER_ATOMIC]);
  emit('lab_acceleration',b=>[`motion_sensor.acceleration(False)[${b.getFieldValue('AXIS')}]`,g.ORDER_FUNCTION_CALL]);
  emit('lab_yaw_reset',()=>stat('motion_sensor.reset_yaw(0)\n'));
  emit('lab_gyro_initialize',b=>stat(`await _lab_gyro_initialize(${v(b,'TIMEOUT')})\n`));
  emit('lab_distance_lights',b=>stat(`distance_sensor.show(${p(b)}, [int(_lab_range(${v(b,'BRIGHTNESS')}, 0, 100))] * 4)\n`));
  emit('lab_broadcast',b=>stat(`_lab_send(${JSON.stringify(b.getFieldValue('MESSAGE').trim())})\n`));
  // MicroPython does not provide CPython's numbers module used by Blockly's default.
  emit('math_change',(b,gen)=>{const name=gen.getVariableName(b.getField('VAR').getVariable().getId());return stat(`${name} = (${name} if isinstance(${name}, (int, float)) else 0) + (${v(b,'DELTA')})\n`);});
  if(!g._labOriginalProcedure)g._labOriginalProcedure=g.forBlock.procedures_defnoreturn;
  emit('procedures_defnoreturn',(b,gen)=>{
    const result=g._labOriginalProcedure(b,gen);
    const key='%'+gen.getProcedureName(b.getFieldValue('NAME'));
    if(gen.definitions_[key])gen.definitions_[key]=gen.definitions_[key].replace(/^def /m,'async def ');
    return result;
  });
  emit('procedures_callnoreturn',(b,gen)=>{
    const name=gen.getProcedureName(b.getFieldValue('NAME'));
    const args=b.getVarModels().map((_,i)=>v(b,'ARG'+i));return stat(`await ${name}(${args.join(', ')})\n`);
  });
  emit('lab_gyro_drive',b=>stat(`await _lab_gyro_drive(${v(b,'SPEED')}, ${v(b,'CM')})\n`));
  emit('lab_gyro_turn',b=>stat(`await _lab_gyro_turn('${b.getFieldValue('KIND')}', ${b.getFieldValue('DIRECTION')}, ${v(b,'ANGLE')}, ${v(b,'SPEED')})\n`));
  registerEnhancements({g,emit,v,stat});
  registerSharedGenerators({g,emit,v,stat});
  registerReturnGenerators({g,emit,v,stat,fail,workspace});
  g.INFINITE_LOOP_TRAP='await _lab_tick()\n';
  const userDefinitions=roots.filter(b=>['procedures_defnoreturn','procedures_defreturn'].includes(b.type)&&reachable.has(b.id));
  preparePythonNames(g,workspace,userDefinitions);installPythonComments(g);
  g.init(workspace);
  const allGlobals=[...workspace.getVariableMap().getAllVariables().map(variable=>g.getVariableName(variable.getId())),'_lab_wheel','_lab_tread','_lab_timer_start','_lab_log_name'];
  const globalLine=allGlobals.length?'    global '+[...new Set(allGlobals)].join(', ')+'\n':'';
  for(const b of roots.filter(b=>['procedures_defnoreturn','procedures_defreturn'].includes(b.type)&&reachable.has(b.id)))g.blockToCode(b);
  const tasks=[];
  hats.forEach((hat,index)=>{
    const body=g.blockToCode(hat)||'pass\n';
    let inner=body;
    if(hat.type==='lab_when') {
      const condition=v(hat,'BOOL','False');
      inner=`_previous = False\nwhile True:\n    _current = bool(${condition})\n    if _current and not _previous:\n${indent(body,8)}    _previous = _current\n    await _lab_tick()\n`;
    }
    if(hat.type==='lab_when_changed') {
      const expression=v(hat,'VALUE');
      inner=`_previous = ${expression}\nwhile True:\n    _current = ${expression}\n    if _current != _previous:\n${indent(body,8)}    _previous = _current\n    await _lab_tick()\n`;
    }
    if(hat.type==='lab_message_hat') {
      const message=JSON.stringify(hat.getFieldValue('MESSAGE').trim());
      inner=`_seen = 0\nwhile True:\n    if _lab_messages[${message}] != _seen:\n        _seen += 1\n${indent(body,8)}        _lab_message_done[${index}] = _seen\n    await _lab_tick()\n`;
    }
    tasks.push(`${taskComment(hat,index)}async def _lab_task_${index}():\n${globalLine}${indent(inner,4)}\n`);
  });
  // Procedure blocks need the same shared configuration globals as start stacks.
  for(const key of Object.keys(g.definitions_))if(/^async def /m.test(g.definitions_[key]))g.definitions_[key]=g.definitions_[key].replace(/^(async def [^\n]+\n)/m,'$1'+g.INDENT+'global _lab_wheel, _lab_tread, _lab_timer_start, _lab_log_name\n');
  for(const def of userDefinitions){const key='%'+g.getProcedureName(def.getFieldValue('NAME'));if(g.definitions_[key])g.definitions_[key]=myBlockComment(def.getFieldValue('NAME'))+g.definitions_[key];}
  const managed=[...reachable].some(id=>['lab_motor_change_speed','lab_sync','lab_movement_stop','lab_log_motion','lab_gyro_turn','lab_gyro_drive'].includes(workspace.getBlockById(id).type));
  const syncRuntime=[...reachable].some(id=>workspace.getBlockById(id).type.startsWith('lab_motor_sync_'))?MOTOR_SYNC_RUNTIME:'';
  let definitions=g.finish('');
  for(const variable of allGlobals)definitions=definitions.replace(variable+' = None',variable+' = 0');
  const runtimeSource=`# SPIKE Block Lab 0.11.6 / Standard SPIKE App 3 Hub OS\n# Hardware verification pending. All control runs on the hub.\nimport runloop, motor, motor_pair, distance_sensor, color_sensor, force_sensor, color, time, math\nfrom hub import port, light_matrix, light, sound, button, motion_sensor\n\n${RUNTIME}\n${COMMON_RUNTIME}\n${GYRO_INITIALIZE_RUNTIME}\n${EXTRA_RUNTIME}\n${[...reachable].some(id=>['lab_gyro_turn','lab_gyro_drive'].includes(workspace.getBlockById(id).type))?GYRO_TURN_RUNTIME:''}\n${syncRuntime}\n${SHARED_RUNTIME}\n${RETURN_RUNTIME}\n_lab_motion_config['managed'] = ${managed?'True':'False'}\n_lab_receivers = ${JSON.stringify(Object.fromEntries([...messages].map(m=>[m,hats.flatMap((h,i)=>h.type==='lab_message_hat'&&h.getFieldValue('MESSAGE').trim()===m?[i]:[])])))}\n_lab_message_done = {}\n_lab_tread = 112\n_lab_lists = {}\n_lab_text_values = {}\n_lab_pid_state = {}\n_lab_log_name = ''\n_lab_wheel = ${Number(settings.wheel)||56}\n_lab_timer_start = time.ticks_ms()\n_lab_pair_ready = False\n_lab_messages = ${JSON.stringify(Object.fromEntries([...messages].map(m=>[m,0])))}\n`;
  const programSource=`# -*- coding: utf-8 -*-\n# This program was made with blocks. Use the comments to compare it with your blocks.\n# Helpers are in sbl_runtime.py. SBL combines both files when transferring to the hub.\n\n${pythonNamesComment(workspace)}\n${definitions}\n${tasks.join('\n')}\n# Start the program here. Stop the motors when the program ends.\ntry:\n    _lab_task_count = [${tasks.length}]\n    runloop.run(_lab_service(), ${tasks.map((_,i)=>`_lab_track(_lab_task_${i})`).join(', ')})\nexcept _LabStop:\n    pass\nfinally:\n    _lab_stop_all()\n`;
  const source=combinePythonFiles(runtimeSource,programSource);
  return {source,programSource,runtimeSource,count:reachable.size,threads:hats.length,devices:Object.fromEntries(used)};
}
const indent=(s,n)=>s.split('\n').filter((line,i,a)=>i<a.length-1||line).map(line=>' '.repeat(n)+line+'\n').join('');
const RUNTIME=`class _LabStop(Exception):\n    pass\n\ndef _lab_range(value, lo, hi):\n    if not isinstance(value, (int, float)) or not lo <= value <= hi:\n        raise ValueError('Value out of range')\n    return value\n\ndef _lab_speed_percent(percent):\n    if not isinstance(percent, (int, float)) or percent - percent != 0:\n        raise ValueError('Motor speed must be a finite number')\n    return max(-100, min(100, percent))\n\ndef _lab_speed(percent):\n    return int(_lab_speed_percent(percent) * 10.5)\n\n_lab_yield_at = time.ticks_ms()\n\nasync def _lab_tick(force=True):\n    global _lab_yield_at\n    # Bound cooperative CPU slices without a fixed delay before each command.\n    if force or time.ticks_diff(time.ticks_ms(), _lab_yield_at) >= 5:\n        await runloop.sleep_ms(1)\n        _lab_yield_at = time.ticks_ms()\n\nasync def _lab_pause(seconds):\n    global _lab_yield_at\n    duration_ms = int(_lab_range(seconds, 0, 3600) * 1000)\n    # Zero waits must not enter the hub scheduler. Loop ticks still yield fairly.\n    if duration_ms == 0:\n        return\n    await runloop.sleep_ms(duration_ms)\n    _lab_yield_at = time.ticks_ms()\n\ndef _lab_stop_all():\n    sound.stop()\n    for p in (port.A, port.B, port.C, port.D, port.E, port.F):\n        try:\n            motor.stop(p)\n        except Exception:\n            pass\n    _lab_active_motors.clear()\n    try:\n        _lab_log_end()\n    except Exception as e:\n        print('CSV save failed: ' + str(e))\n\ndef _lab_distance(p):\n    mm = distance_sensor.distance(p)\n    return mm / 10 if mm is not None and mm >= 0 else 9999\n\ndef _lab_near(p, cm):\n    return _lab_distance(p) < cm\n\ndef _lab_text(value):\n    text = str(value)\n    if any(ord(c) < 32 or ord(c) > 126 for c in text):\n        raise ValueError('Hub text supports ASCII only')\n    return text[:120]\n\nasync def _lab_motor(p, speed, amount, unit, percent):\n    velocity = _lab_speed(speed) if percent else int(_lab_range(speed, -1050, 1050))\n    if velocity == 0:\n        raise ValueError('Motor speed cannot be zero')\n    if unit == 'seconds':\n        status = await motor.run_for_time(p, int(_lab_range(amount, 0.001, 3600) * 1000), velocity)\n    else:\n        degrees = _lab_range(amount, 0.001, 360000) * (360 if unit == 'rotations' else 1)\n        status = await motor.run_for_degrees(p, int(degrees), velocity)\n    if status != motor.READY:\n        raise RuntimeError('Motor did not complete: ' + str(status))\n\ndef _lab_pair(left, right):\n    global _lab_pair_ready\n    if left == right:\n        raise ValueError('Choose two different motor ports')\n    motor_pair.pair(motor_pair.PAIR_1, left, right)\n    _lab_pair_ready = True\n\ndef _lab_require_pair():\n    if not _lab_pair_ready:\n        raise ValueError('Set movement motors first')\n\nasync def _lab_drive(speed, amount, unit, steering):\n    _lab_require_pair()\n    velocity = _lab_speed(speed)\n    if velocity == 0:\n        raise ValueError('Speed cannot be zero')\n    steering = int(_lab_range(steering, -100, 100))\n    if unit == 'seconds':\n        status = await motor_pair.move_for_time(motor_pair.PAIR_1, int(_lab_range(amount, 0.001, 3600) * 1000), steering, velocity=velocity)\n    else:\n        value = _lab_range(amount, 0.001, 360000)\n        degrees = value * 10 * 360 / (math.pi * _lab_wheel) if unit == 'cm' else value\n        status = await motor_pair.move_for_degrees(motor_pair.PAIR_1, int(degrees) * (-1 if velocity < 0 else 1), steering, velocity=abs(velocity))\n    completion = status[0] if isinstance(status, tuple) and len(status) == 1 else status\n    if completion != motor.READY:\n        raise RuntimeError('Drive did not complete: ' + str(status))\n`;


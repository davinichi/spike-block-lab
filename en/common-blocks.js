import {SHARED_TYPES,setupSharedGroups,sharedGroupToolbox,ordinaryVariables} from './shared-groups.js?v=0.11.6';
import {EXTRA_TYPES,setupEnhancements,extraPalette} from './enhancements.js?v=0.11.6-fixed-loops1';
// EV3 Block Lab v0.22 classroom organization, adapted to SPIKE hardware.
const ports=['A','B','C','D','E','F'];
const field=(name,options)=>({type:'field_dropdown',name,options});
const port=(name='PORT',first='A')=>field(name,[first,...ports.filter(p=>p!==first)].map(p=>[p,p]));
const pairs=ports.flatMap(left=>ports.filter(right=>right>left).map(right=>[left+' + '+right,left+','+right]));
const pairPort=()=>field('PORTS',[pairs.find(p=>p[1]==='B,C'),...pairs.filter(p=>p[1]!=='B,C')]);
const value=(name,check='Number')=>({type:'input_value',name,...(check?{check}:{})});
const textField=(name,text)=>({type:'field_input',name,text});
const stmt={previousStatement:null,nextStatement:null,inputsInline:true};
const motion='#ff4ccd',motor='#0090f5',sensor='#34ccf1',control='#f5a400',operator='#00b84a';
const definitions=[];
function define(type,message0,args0,properties={}){definitions.push({type,message0,...(args0.length?{args0}:{}),...properties});}
const comparison=()=>field('OP',[['＜','LT'],['＝','EQ'],['＞','GT'],['≦','LTE'],['≧','GTE'],['≠','NEQ']]);
// Empty kind keeps previously saved L/M-common blocks readable.
for(const kind of ['', 'l', 'm'])for(const paired of [false,true])for(const action of ['run','angle','rotation','time']) {
  const amount={angle:'DEGREES',rotation:'ROTATIONS',time:'SECONDS'}[action];
  const suffix={run:'run at speed %2 %',angle:'speed %2 % for %3 degrees',rotation:'speed %2 % for %3 rotations',time:'speed %2 % for %3 seconds'}[action];
  define('lab_motor_'+(kind?kind+'_':'')+(paired?'pair':'single')+'_'+action,(kind?kind.toUpperCase():'')+'Motor'+(paired?'pair':'single')+' %1 '+suffix,[paired?pairPort():port(kind?'PORTS':'PORT',kind==='l'?'B':'A'),value('SPEED'),...(amount?[value(amount)]:[])],{...stmt,colour:motor,tooltip:'For SPIKE L and M motors. Speed is clamped to -100..100% (150 becomes 100; -150 becomes -100). Negative values reverse rotation. A pair turns both shafts in the same direction. Use Movement blocks to drive a robot.'});
}

define('lab_motor_sync_setup','set synchronized motors to %1 %2 and %3 %4',[port('FIRST','A'),field('FIRST_DIRECTION',[['forward','1'],['reverse','-1']]),port('SECOND','B'),field('SECOND_DIRECTION',[['forward','1'],['reverse','-1']])],{...stmt,colour:motor,tooltip:'Choose two different ports and a forward direction for each shaft. Old and new motor selections stop when configured. This is separate from movement wiring. Choose directions to match gears and mounting. Synchronization matches shaft rotation 1:1; unequal gear ratios are not supported.'});
for(const action of ['run','angle','rotation','time'])define('lab_motor_sync_'+action,'synchronized motors at speed %1 %: '+({run:'run continuously',angle:'turn %2 degrees',rotation:'turn %2 rotations',time:'run for %2 seconds'}[action]),[value('SPEED'),...(action==='run'?[]:[value({angle:'DEGREES',rotation:'ROTATIONS',time:'SECONDS'}[action])])],{...stmt,colour:motor,tooltip:'Configure synchronized motors first. Negative speed reverses both configured directions. Speed is clamped to -100..100%. Gentle synchronization correction is always applied. Timed and finite movements use the acceleration settings.'});
define('lab_motor_sync_stop','stop synchronized motors with %1',[field('MODE',[['brake','BRAKE'],['coast','COAST'],['hold','HOLD']])],{...stmt,colour:motor,tooltip:'Stop the two synchronized shafts and continue. Other motors keep running.'});
define('lab_motor_single_stop','stop motor %1 with %2',[port(),field('MODE',[['brake','BRAKE'],['coast','COAST'],['hold','HOLD']])],{...stmt,colour:motor});

define('lab_motors_stop','stop all motors',[],{...stmt,colour:motor,tooltip:'Brake motors A-F, then continue. Sound, display and the program continue running.'});
define('lab_motor_group_stop','stop motor %1 with %2',[field('PORTS',[...ports.map(p=>[p,p]),...pairs,['all','ALL']]),field('MODE',[['brake','BRAKE'],['coast','COAST'],['hold','HOLD']])],{...stmt,colour:motor});
define('lab_motor_absolute','motor %1 speed %2 % go to absolute angle %3 degrees via %4',[port(),value('SPEED'),value('POSITION'),field('DIRECTION',[['shortest path','SHORTEST_PATH'],['clockwise','CLOCKWISE'],['counterclockwise','COUNTERCLOCKWISE']])],{...stmt,colour:motor,tooltip:'SPIKE-specific. Move to an integer absolute position from 0 to 360 degrees, measured from the motor mark (360 is treated as 0), and wait until finished. Speed must be positive and is capped at 100%. Choose direction in the dropdown. Uses hub acceleration, not shared ramps or synchronization. Supports L and M motors.'});
define('lab_movement_stop','stop',[],{...stmt,colour:motion,tooltip:'Brake only the configured left and right movement motors, then continue. Other motors and the program keep running. Configure movement motors first. Wheel diameter and track width are not needed.'});
define('lab_gyro_drive','gyro straight at speed %1 % for %2 cm',[value('SPEED'),value('CM')],{...stmt,colour:motion,tooltip:'Maintain the starting heading with the gyro; measure distance using the average of both encoders. Uses shared motor, wheel diameter and ramp settings. Negative speed reverses. Speed is clamped to -100..100% and cannot be 0. Synchronization correction is disabled during this movement. Mount the hub level and test on hardware.'});
define('lab_gyro_turn','gyro %1 %2 by %3 degrees at speed %4 %',[field('KIND',[['pivot turn','pivot'],['spin turn','spin']]),field('DIRECTION',[['right','1'],['left','-1']]),value('ANGLE'),value('SPEED')],{...stmt,colour:motion,tooltip:'Measure turning angle from the initial heading with the built-in gyro, then slow down and brake. Uses shared left/right motor settings. Speed must be positive (capped at 100%); angle is 0-3600 degrees. Mount the hub level, top face up. Uses minimum speed, but not shared ramp time, distance ratios or synchronization. Verify accuracy on hardware.'});
define('lab_tread','set track width (between wheel centers) to %1 mm',[{type:'field_number',name:'TREAD',value:112,min:10,max:1000}],{...stmt,colour:motion,tooltip:'Measure between the centers of the left and right wheels. Used to calculate spin and pivot turn angles.'});
for(const [direction,label] of [['forward','move forward'],['backward','move backward']])
  define('lab_drive_'+direction,'at speed %1 % for %2 cm: '+label,[value('SPEED'),value('CM')],{...stmt,colour:motion,tooltip:'Speed is clamped to -100..100% (0 is not allowed). Distance must be positive. Negative speed reverses the displayed direction. Configure left/right motors and wheel diameter first.'});
for(const kind of ['spin','pivot'])for(const [direction,label] of [['right','right'],['left','left']])
  define('lab_'+kind+'_'+direction,'at speed %1 %: '+label+' by %2 degrees '+(kind==='spin'?'spin turn':'pivot turn'),[value('SPEED'),value('ANGLE')],{...stmt,colour:motion,tooltip:kind==='spin'?'Turn in place by rotating wheels in opposite directions. Specify the robot turning angle. Speed is clamped to -100..100% (0 is not allowed). Negative speed reverses both wheels. Set wheel diameter and track width first.':'Turn with the inner wheel stopped and only the outer wheel rotating. Specify the robot turning angle. Speed is clamped to -100..100% (0 is not allowed). Negative speed reverses rotation. Set wheel diameter and track width first.'});
for(const action of ['run','angle','time']) {
  const amount=action==='angle'?'DEGREES':'SECONDS';
  define('lab_steering_'+action,'steering %1 speed %2 %: '+({run:'run continuously',angle:'turn outer motor %3 degrees',time:'run for %3 seconds'}[action]),[value('TURN'),value('SPEED'),...(action==='run'?[]:[value(amount)])],{...stmt,colour:motion,tooltip:'Advanced. Steering ranges from -100 to 100; 0 goes straight. Steering is not the robot turning angle. Degrees refer to the outer motor shaft.'});
  define('lab_tank_'+action,'left speed %1 % right speed %2 %: '+({run:'run continuously',angle:'turn faster motor %3 degrees',time:' run for %3 seconds'}[action]),[value('LEFT_SPEED'),value('RIGHT_SPEED'),...(action==='run'?[]:[value(amount)])],{...stmt,colour:motion});
}
for(const [type,label] of [['distance','distance sensor %1 distance %2 %3 cm'],['reflection','color sensor %1 reflected light %2 %3 %'],['force','force sensor %1 force %2 %3 N']])
  define('lab_'+type+'_compare',label,[port(),comparison(),value('VALUE')],{output:'Boolean',inputsInline:true,colour:sensor,...(type==='distance'?{tooltip:'Read distance once and compare. With no target or an out-of-range reading, <, <= and = are false; >, >= and != are true. Use the valid-reading block to check measurement success. A disconnected sensor causes an error.'}:{})});
define('lab_display_clear','clear hub display',[],{...stmt,colour:'#9966ff'});
define('lab_display_number','show number %1 on hub',[value('VALUE')],{...stmt,colour:'#9966ff',tooltip:'Scroll letters and numbers across the 5x5 hub light matrix.'});
define('lab_light_off','turn hub light off',[],{...stmt,colour:'#9966ff'});
define('lab_tone_ms','play tone %1 Hz for %2 ms at volume %3',[value('FREQUENCY'),value('MS'),value('VOLUME')],{...stmt,colour:'#a570b3'});
define('lab_when_changed','when %1 changes',[value('VALUE',null)],{nextStatement:null,colour:'#d3a238'});
define('lab_message_wait','broadcast message %1 and wait',[textField('MESSAGE','signal')],{...stmt,colour:'#d3a238'});
define('lab_return','exit this My Block',[],{previousStatement:null,colour:control});
define('lab_pid','PID %1 target %2 measured %3',[textField('NAME','PID1'),value('TARGET'),value('MEASURED')],{message1:'output with P %1 I %2 D %3',args1:[value('KP'),value('KI'),value('KD')],output:'Number',inputsInline:true,colour:operator});
define('lab_pid_reset','reset PID %1',[textField('NAME','PID1')],{...stmt,colour:control});
define('lab_text_get','text %1',[textField('NAME','text1')],{output:'String',colour:operator});
define('lab_text_set','set text %1 to %2',[textField('NAME','text1'),value('VALUE',null)],{...stmt,colour:'#ff8c1a'});
for(const [action,label] of [['clear','clear'],['add','add %2'],['set','set item %2 to %3'],['delete','delete item %2'],['item','item %2'],['length','length'],['contains','contains %2'],['stat','apply %2']]) {
  const indexed=['set','delete','item'].includes(action),valued=['add','set','contains'].includes(action);
  define('lab_list_'+action,'list %1: '+label,[textField('NAME','list1'),...(indexed?[value('INDEX')]:[]),...(valued?[value('VALUE')]:[]),...(action==='stat'?[field('OP',[['sum','sum'],['average','average'],['minimum','min'],['maximum','max']])]:[])],['item','length','contains','stat'].includes(action)?{output:action==='contains'?'Boolean':'Number',inputsInline:true,colour:operator}:{...stmt,colour:'#ff8c1a'});
}
define('lab_log_start','start recording %1',[textField('NAME','Record1')],{...stmt,colour:'#c58245',tooltip:'Start recording in memory (up to 1000 rows and 32 KiB). After stopping the motors, finish recording to save CSV. Unsaved records are lost when power is turned off.'});
define('lab_log_value','record item %1 value %2',[textField('LABEL','value1'),value('VALUE',null)],{...stmt,colour:'#c58245'});
define('lab_log_end','finish recording',[],{...stmt,colour:'#c58245',tooltip:'Use after stopping the motors. Save records from memory to a CSV file on the hub. Keep power on until saving finishes.'});
export const COMMON_TYPES=[...definitions.map(d=>d.type),'lab_argument',...EXTRA_TYPES,...SHARED_TYPES];
export function setupCommon(Blockly) {
  Blockly.defineBlocksWithJsonArray(definitions);
  // Motor groups are unordered sets. Accept reversed ports from saved projects
  // before dropdown validation, without touching ordered movement wiring.
  for(const def of definitions.filter(d=>d.args0?.some(a=>a.name==='PORTS'&&a.options?.some(o=>o[1].includes(','))))){
    const init=Blockly.Blocks[def.type].init;
    Blockly.Blocks[def.type].init=function(){
      init.call(this);const field=this.getField('PORTS'),validate=field.doClassValidation_;
      field.doClassValidation_=function(value){
        if(typeof value==='string'&&/^[A-F],[A-F]$/.test(value))value=value.split(',').sort().join(',');
        return validate.call(this,value);
      };
    };
  }

  Blockly.Blocks.lab_argument={init(){this.parameterId='';this.appendDummyInput().appendField(new Blockly.FieldLabelSerializable('parameter'),'ARG_NAME');this.setOutput(true,'Number');this.setColour('#d32f2f');this.setTooltip('Use inside a My Block with the same parameter name. Each call has its own value.');},saveExtraState(){return {parameterId:this.parameterId,name:this.getFieldValue('ARG_NAME')};},loadExtraState(state){this.parameterId=String(state.parameterId??'');this.setFieldValue(String(state.name??'parameter'),'ARG_NAME');}};
  setupEnhancements(Blockly);setupSharedGroups(Blockly);
  // Standard operators use the same green as EV3 Block Lab.
  for(const type of ['math_number','math_arithmetic','logic_compare','logic_operation','logic_negate','logic_boolean','math_single','math_trig','math_round','math_modulo','math_random_int','math_constrain','text','text_join','text_length','text_isEmpty','text_charAt','text_indexOf','math_minmax']) {
    if(!Blockly.Blocks[type])continue;
    const original=Blockly.Blocks[type]._commonInit??Blockly.Blocks[type].init;Blockly.Blocks[type]._commonInit=original;
    Blockly.Blocks[type].init=function(){original.call(this);this.setColour(operator);};
  }
  for(const type of ['variables_get','variables_set','math_change']){
    const base=Blockly.Blocks[type],init=base._sharedVariableInit??base.init;base._sharedVariableInit=init;
    base.init=function(){init.call(this);const field=this.getField('VAR'),original=field.getOptions.bind(field);field.getOptions=function(cache){const ws=this.getSourceBlock().workspace.targetWorkspace??this.getSourceBlock().workspace,allowed=new Set(ordinaryVariables(ws).map(m=>m.getId()));return original(cache).filter(option=>!ws.getVariableMap().getVariableById(option[1])||allowed.has(option[1])||option[1]===this.getValue());};};
  }
  // Blockly built-ins otherwise retain their default category colours.
  // Apply the EV3 palette after every definition, including restored blocks.
  const recolour=(types,colour)=>{for(const type of types){
    const definition=Blockly.Blocks[type];if(!definition)continue;
    const original=definition._ev3ColourInit??definition.init;definition._ev3ColourInit=original;
    definition.init=function(){original.call(this);this.setColour(colour);};
  }};
  recolour(['spike_start','lab_when','lab_when_changed','lab_message_hat','lab_broadcast','lab_message_wait'],'#d3a238');
  recolour(['lab_wait','lab_wait_until','lab_forever','lab_end','lab_return','lab_pid_reset','controls_if','controls_repeat_ext','controls_whileUntil'],control);
  recolour(['lab_distance','lab_distance_valid','lab_color','lab_color_is','lab_reflection','lab_force','lab_pressed','lab_angle','lab_encoder','lab_encoder_reset','lab_button','lab_timer','lab_timer_reset','lab_yaw_reset','lab_angular_velocity','lab_acceleration','lab_gyro_initialize','lab_distance_compare','lab_reflection_compare','lab_force_compare'],sensor);
  recolour(['lab_text','lab_pixel','spike_image','lab_light','lab_light_off','lab_distance_lights','lab_display_clear','lab_display_number'],'#9966ff');
  recolour(['text','text_join','text_length','text_isEmpty','text_print','text_charAt','text_indexOf','lab_text_get','lab_text_set',...COMMON_TYPES.filter(type=>type.startsWith('lab_list_')),'lists_create_with','lists_length','lists_isEmpty','lists_getIndex','lists_setIndex','lists_indexOf','math_modulo','math_random_int','math_round','math_constrain'],'#00b85b');
  recolour(['lab_text_get','lab_text_set',...COMMON_TYPES.filter(type=>type.startsWith('lab_list_'))],'#ff8c1a');
  recolour(['variables_get','variables_set','math_change'],'#ff8c1a');
  recolour(['procedures_defnoreturn','procedures_callnoreturn','procedures_defreturn','procedures_callreturn','lab_call_outputs','lab_return_values','lab_return_value','lab_argument'],'#d32f2f');
  recolour(['lab_pid'],'#00b85d');
  recolour(['lab_pid_reset'],'#d19636');
}
export function syncArgumentColours(workspace) {
  for(const block of workspace.getAllBlocks(false))if(block.type==='variables_get'){
    const root=block.getRootBlock(),model=block.getField('VAR')?.getVariable();
    const argument=['procedures_defnoreturn','procedures_defreturn'].includes(root.type)&&root.getVarModels().some(parameter=>parameter.getId()===model?.getId());
    const colour=argument?'#d32f2f':'#ff8c1a';if(block.getColour()!==colour)block.setColour(colour);
  }
}
const shadow=n=>({shadow:{type:'math_number',fields:{NUM:n}}});
const textShadow=t=>({shadow:{type:'text',fields:{TEXT:t}}});
const block=(type,values={},fields={})=>({kind:'block',type,fields,inputs:Object.fromEntries(Object.entries(values).map(([name,n])=>[name,typeof n==='number'?shadow(n):textShadow(n)]))});
const label=text=>({kind:'label',text});
const category=(name,colour,contents)=>({kind:'category',name,colour,contents});
export function commonToolbox() {
  const motors=[label('Acceleration and deceleration (motors and movement)'),block('lab_ramp',{UP:.5,DOWN:.5},{PROFILE:'trapezoid'}),block('lab_ramp_distance',{UP:10,DOWN:10},{PROFILE:'trapezoid'})];
  motors.push(label('Single motor (L or M)'));
  for(const action of ['run','angle','rotation','time'])motors.push(block('lab_motor_single_'+action,{SPEED:20,...(action==='run'?{}:{[{angle:'DEGREES',rotation:'ROTATIONS',time:'SECONDS'}[action]]:action==='angle'?90:1})}));
  motors.push(label('Synchronize two motors (set ports and directions first)'),block('lab_motor_sync_setup'));
  for(const action of ['run','angle','rotation','time'])motors.push(block('lab_motor_sync_'+action,{SPEED:20,...(action==='run'?{}:{[{angle:'DEGREES',rotation:'ROTATIONS',time:'SECONDS'}[action]]:action==='angle'?90:1})}));
  motors.push(block('lab_motor_sync_stop'));
  const motorExtras=extraPalette('motor');
  motors.push(label('Speed, power and stop mode'),...['lab_motor_change_speed','lab_motor_power','lab_motor_stop_mode'].map(type=>motorExtras.find(item=>item.type===type)),label('Stop motors'),block('lab_motor_single_stop'),block('lab_motors_stop'),label('SPIKE: absolute angle'),block('lab_motor_absolute',{SPEED:20,POSITION:0}),label('Minimum ramp speed (motors and movement)'),block('lab_minimum_speed',{SPEED:8}));
  const advanced=['run','angle','time'].map(action=>block('lab_steering_'+action,{TURN:25,SPEED:20,...(action==='run'?{}:{[action==='angle'?'DEGREES':'SECONDS']:action==='angle'?360:2})}));
  return sharedGroupToolbox({kind:'categoryToolbox',contents:[
    category('Start','#d3a238',[block('spike_start')]),
    category('Events','#d3a238',[label('Put sensors or comparisons in the condition socket'),block('lab_when'),block('lab_when_changed',{VALUE:0}),label('Use matching message names to coordinate actions'),block('lab_message_hat'),block('lab_broadcast'),block('lab_message_wait')]),
    category('Motor',motor,motors),
    category('Movement',motion,[block('lab_pair'),block('lab_geometry'),block('lab_tread'),label('Acceleration and deceleration (motors and movement)'),block('lab_ramp',{UP:.5,DOWN:.5},{PROFILE:'trapezoid'}),block('lab_ramp_distance',{UP:10,DOWN:10},{PROFILE:'trapezoid'}),...advanced,...['angle','time'].map(action=>block('lab_tank_'+action,{LEFT_SPEED:30,RIGHT_SPEED:15,[action==='angle'?'DEGREES':'SECONDS']:action==='angle'?360:1})),{...block('lab_tank_run',{LEFT_SPEED:20,RIGHT_SPEED:20}),gap:40},{...label('Set wheel diameter and track width before turning'),gap:16},...['spin','pivot'].flatMap(kind=>['right','left'].map(direction=>block('lab_'+kind+'_'+direction,{SPEED:20,ANGLE:90}))),label('Gyro movement (mount the hub level)'),block('lab_gyro_turn',{ANGLE:90,SPEED:20}),block('lab_gyro_drive',{SPEED:20,CM:30}),block('lab_drive_forward',{SPEED:20,CM:20}),block('lab_drive_backward',{SPEED:20,CM:20}),block('lab_movement_stop')]),
    category('Sensors',sensor,[label('Hub battery'),block('lab_battery_voltage'),label('Timer'),block('lab_timer'),block('lab_timer_reset'),label('Motor encoder'),block('lab_encoder'),block('lab_motor_velocity'),block('lab_encoder_reset'),label('Hub gyro and buttons'),block('lab_angle'),block('lab_angular_velocity'),block('lab_acceleration'),block('lab_yaw_reset'),block('lab_gyro_initialize',{TIMEOUT:5}),block('lab_button'),label('Force sensor'),block('lab_pressed'),block('lab_force'),block('lab_force_compare',{VALUE:2}),label('Color sensor'),block('lab_color_is'),block('lab_color'),block('lab_reflection_compare',{VALUE:50}),block('lab_reflection'),label('Distance sensor'),block('lab_distance_compare',{VALUE:15}),block('lab_distance'),block('lab_distance_valid')]),
    category('Sound','#a570b3',[block('lab_tone_ms',{FREQUENCY:440,MS:200,VOLUME:25})]),
    category('Control',control,[block('lab_wait',{SECONDS:1}),block('controls_if'),{...block('controls_if'),extraState:{hasElse:true}},block('lab_forever'),block('controls_repeat_ext',{TIMES:10}),block('controls_whileUntil',{}, {MODE:'UNTIL'}),block('controls_whileUntil',{}, {MODE:'WHILE'}),block('lab_wait_until'),block('lab_end'),block('lab_return')]),
    category('Operators',operator,[block('math_number'),...extraPalette('operators'),...extraPalette('math'),block('logic_negate'),block('logic_boolean'),block('math_modulo',{DIVIDEND:1,DIVISOR:10}),block('math_random_int',{FROM:1,TO:10}),block('math_round',{NUM:1.5}),block('math_constrain',{VALUE:120,LOW:-100,HIGH:100}),label('PID control'),block('lab_pid',{TARGET:0,MEASURED:0,KP:1,KI:0,KD:0}),block('lab_pid_reset')]),
    category('Display','#9966ff',[label('Hub: 5x5 lights / letters and numbers'),block('lab_display_clear'),block('lab_text',{TEXT:'Hello'}),block('lab_display_number',{VALUE:12.5}),block('lab_display_abacus',{VALUE:7800}),block('lab_pixel',{X:2,Y:2,BRIGHTNESS:100}),label('Hub light: center button color, blinking and pulsing'),block('lab_light'),block('lab_light_off'),...extraPalette('lamp'),label('Distance-sensor lights'),block('lab_distance_lights',{BRIGHTNESS:100})]),
    category('Data','#ff8c1a',[label('Text'),block('text'),block('lab_text_get'),block('lab_text_set',{VALUE:'Hello'}),block('text_join'),block('text_length',{VALUE:'Hello'}),block('text_isEmpty',{VALUE:'Hello'}),...extraPalette('text'),label('Number lists (shared by name)'),...['clear','add','set','delete','item','length','contains','stat'].map(action=>block('lab_list_'+action,{...(['set','delete','item'].includes(action)?{INDEX:1}:{}),...(['add','set','contains'].includes(action)?{VALUE:0}:{})}))]),
    category('Recording','#c58245',[label('Save CSV on the hub; reconnect to download'),block('lab_log_start'),block('lab_log_value',{VALUE:0}),block('lab_log_motion',{INTERVAL:100}),block('lab_log_end')]),
    {kind:'category',name:'Variables',colour:'#ff8c1a',custom:'LAB_VARIABLES'},
    {kind:'category',name:'My Blocks',colour:'#d32f2f',custom:'PROCEDURE'},
    {kind:'category',name:'Parameters',colour:'#668b6d',custom:'ARGUMENTS'}
  ]});
}
export function installCommonWorkspace(workspace,Blockly) {
  workspace.registerToolboxCategoryCallback('ARGUMENTS',ws=>{
    const names=new Map();for(const def of ws.getAllBlocks(false).filter(b=>['procedures_defnoreturn','procedures_defreturn'].includes(b.type)))for(const model of def.getVarModels())if(!names.has(model.getName()))names.set(model.getName(),model);
    return [label('Parameters used only inside a definition'),...[...names.values()].map(model=>({kind:'block',type:'lab_argument',extraState:{parameterId:model.getId(),name:model.getName()}})),...(!names.size?[label('Add parameters with Make a My Block')]:[label('Use inside a My Block with a matching parameter name')])];
  });
  workspace.registerToolboxCategoryCallback('LAB_VARIABLES',ws=>{
    const variables=ordinaryVariables(ws);
    return [label('Variables used throughout the program'),{kind:'button',text:'Make a variable',callbackKey:'LAB_CREATE_VARIABLE'},...(variables.length?[block('variables_set',{VALUE:0},{VAR:{id:variables[0].getId()}}),block('math_change',{DELTA:1},{VAR:{id:variables[0].getId()}}),...variables.map(m=>block('variables_get',{}, {VAR:{id:m.getId()}}))]:[label('Choose Make a Variable to name a variable')])];
  });
  workspace.registerButtonCallback('LAB_CREATE_VARIABLE',()=>Blockly.Variables.createVariableButtonHandler(workspace));
}


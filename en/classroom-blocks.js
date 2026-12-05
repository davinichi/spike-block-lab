import {registerPythonNames} from './python-names.js';
import {setupReturnBlocks} from './returns.js?v=0.11.6';
import {installInteropBlocks} from './project-interop.js';
import {setupBlocks} from './blocks.js';
import {BLOCK_TYPES,PORTS} from './model.js';
import {COMMON_TYPES,setupCommon,commonToolbox} from './common-blocks.js?v=0.11.6-fixed-loops1';
export const STANDARD_TYPES = [
  'lab_pair','lab_geometry',
  'lab_wait','lab_wait_until','lab_forever','lab_end','lab_text','lab_pixel','lab_light',
  'lab_distance','lab_distance_valid','lab_color','lab_color_is','lab_reflection','lab_force','lab_pressed',
  'lab_angular_velocity','lab_acceleration','lab_distance_lights','lab_gyro_initialize','lab_angle','lab_encoder','lab_encoder_reset','lab_button','lab_timer','lab_timer_reset','lab_yaw_reset',
  'lab_when','lab_message_hat','lab_broadcast',
  'math_number','math_arithmetic','math_single','math_trig','math_constant','math_round','math_modulo','math_constrain','math_random_int',
  'logic_compare','logic_operation','logic_negate','logic_boolean','controls_if','controls_repeat_ext','controls_whileUntil',
  'variables_get','variables_set','math_change','text','text_join','text_length','text_isEmpty','text_print',
  'lists_create_with','lists_length','lists_isEmpty','lists_getIndex','lists_setIndex','lists_indexOf',
  'procedures_defnoreturn','procedures_callnoreturn','procedures_defreturn','procedures_callreturn','lab_call_outputs','lab_return_values','lab_return_value',...COMMON_TYPES
];
for(const type of STANDARD_TYPES)BLOCK_TYPES.add(type);
const number=(name,value,min,max)=>({type:'field_number',name,value,min,max});
const input=name=>({type:'input_value',name,check:'Number'});
const port=(name='PORT')=>({type:'field_dropdown',name,options:PORTS.map(p=>[p,p])});
const choice=(name,options)=>({type:'field_dropdown',name,options});
const colors=[['Red','RED'],['Yellow','YELLOW'],['Green','GREEN'],['Blue','BLUE'],['White','WHITE'],['Black','BLACK'],['Purple','MAGENTA'],['No color','UNKNOWN']];
export function setupClassroom(Blockly) {
  registerPythonNames(Blockly);
  setupBlocks(Blockly);installInteropBlocks(Blockly);
  Blockly.Msg.PROCEDURES_DEFNORETURN_PROCEDURE='My Blocks';
  Blockly.Msg.PROCEDURES_DEFNORETURN_TITLE='define';
  Blockly.Msg.PROCEDURES_CALL_BEFORE_PARAMS='';
  Blockly.Msg.CONTROLS_IF_MSG_THEN='';Blockly.Msg.CONTROLS_IF_MSG_ELSE='else';
  Blockly.defineBlocksWithJsonArray([
    ...['motor','motor_run','motor_stop'].map(kind=>kind==='motor'?{
      type:'lab_motor',message0:'motor %1 speed %2 % for %3 %4',args0:[port(),input('SPEED'),input('AMOUNT'),choice('UNIT',[['degrees','degrees'],['rotations','rotations'],['seconds','seconds']])],previousStatement:null,nextStatement:null,inputsInline:true,colour:'#0090f5'
    }:kind==='motor_run'?{type:'lab_motor_run',message0:'run motor %1 at speed %2 %',args0:[port(),input('SPEED')],previousStatement:null,nextStatement:null,inputsInline:true,colour:'#0090f5'}:{type:'lab_motor_stop',message0:'stop motor %1 with %2',args0:[choice('PORT',[...PORTS.map(p=>[p,p]),['all','ALL']]),choice('MODE',[['brake','BRAKE'],['coast','COAST'],['hold','HOLD']])],previousStatement:null,nextStatement:null,colour:'#0090f5'}),
    {type:'lab_pair',message0:'set movement motors left %1 right %2',args0:[{...port('LEFT'),options:[['B','B'],...PORTS.filter(p=>p!=='B').map(p=>[p,p])]},{...port('RIGHT'),options:[['C','C'],...PORTS.filter(p=>p!=='C').map(p=>[p,p])]}],previousStatement:null,nextStatement:null,colour:'#ff4ccd'},
    {type:'lab_drive',message0:'move at speed %1 % for %2 %3 steering %4',args0:[input('SPEED'),input('AMOUNT'),choice('UNIT',[['cm','cm'],['seconds','seconds'],['degrees (motor)','degrees']]),input('STEERING')],previousStatement:null,nextStatement:null,inputsInline:true,colour:'#ff4ccd',tooltip:'Steering ranges from -100 to 100. 0 goes straight; +/-100 turns on the spot. Use negative speed to reverse.'},
    {type:'lab_tank',message0:'run left at %1 % and right at %2 %',args0:[input('LEFT'),input('RIGHT')],previousStatement:null,nextStatement:null,colour:'#ff4ccd',inputsInline:true},
    {type:'lab_geometry',message0:'set wheel diameter to %1 mm',args0:[number('DIAMETER',56,10,200)],previousStatement:null,nextStatement:null,colour:'#ff4ccd'},
    {type:'lab_wait',message0:'wait %1 seconds',args0:[input('SECONDS')],previousStatement:null,nextStatement:null,colour:'#d19636'},
    {type:'lab_wait_until',message0:'wait until %1',args0:[{type:'input_value',name:'BOOL',check:'Boolean'}],previousStatement:null,nextStatement:null,colour:'#d19636'},
    {type:'lab_forever',message0:'forever',message1:'%1',args1:[{type:'input_statement',name:'DO'}],previousStatement:null,nextStatement:null,colour:'#d19636'},
    {type:'lab_end',message0:'stop everything and end program',previousStatement:null,colour:'#d19636'},
    {type:'lab_text',message0:'show text %1 on hub',args0:[{type:'input_value',name:'TEXT'}],previousStatement:null,nextStatement:null,colour:'#965dc0',tooltip:'The hub displays Latin letters, numbers and symbols. Japanese characters cannot be displayed.'},
    {type:'lab_pixel',message0:'set light at x %1 y %2 to brightness %3 %',args0:[input('X'),input('Y'),input('BRIGHTNESS')],previousStatement:null,nextStatement:null,inputsInline:true,colour:'#965dc0'},
    {type:'lab_light',message0:'set hub light to %1',args0:[choice('COLOR',colors)],previousStatement:null,nextStatement:null,colour:'#965dc0'},
    {type:'lab_tone',message0:'play tone %1 Hz for %2 seconds at volume %3 %',args0:[input('HZ'),input('SECONDS'),input('VOLUME')],previousStatement:null,nextStatement:null,inputsInline:true,colour:'#a570b3'},
    ...[['distance','distance sensor %1 distance (cm)','Number'],['distance_valid','distance sensor %1 has a valid reading','Boolean'],['color','color sensor %1 color number','Number'],['reflection','color sensor %1 reflected light (%)','Number'],['force','force sensor %1 force (N)','Number'],['pressed','force sensor %1 is pressed','Boolean'],['encoder','motor %1 rotation angle (degrees)','Number']].map(([name,message0,output])=>({type:'lab_'+name,message0,args0:[port()],output,colour:'#34bbcc'})),
    {type:'lab_color_is',message0:'color sensor %1 detects %2',args0:[port(),choice('COLOR',colors)],output:'Boolean',colour:'#34bbcc'},
    {type:'lab_angle',tooltip:'Hub motion-sensor angle. Heading wraps near -180/180 degrees. The distance sensor has no gyro.',message0:'hub gyro %1 angle (degrees)',args0:[choice('AXIS',[['yaw','0'],['pitch','1'],['roll','2']])],output:'Number',colour:'#34bbcc'},
    {type:'lab_angular_velocity',message0:'hub gyro %1 angular velocity (degrees/second)',args0:[choice('AXIS',[['X axis','0'],['Y axis','1'],['Z axis','2']])],output:'Number',colour:'#34ccf1',tooltip:'Filtered rotation rate about the physical hub X/Y/Z axes. This differs from heading; resetting heading does not change this value.'},
    {type:'lab_acceleration',message0:'hub %1 acceleration (mG)',args0:[choice('AXIS',[['X axis','0'],['Y axis','1'],['Z axis','2']])],output:'Number',colour:'#34ccf1',tooltip:'Filtered acceleration on physical hub X/Y/Z axes. 1000mG = 1G. Includes gravity, so a stationary hub need not read zero.'},
    {type:'lab_encoder_reset',message0:'reset motor %1 rotation angle to 0',args0:[port()],previousStatement:null,nextStatement:null,colour:'#34bbcc'},
    {type:'lab_button',message0:'hub %1 button is pressed',args0:[choice('BUTTON',[['left','LEFT'],['right','RIGHT']])],output:'Boolean',colour:'#34bbcc'},
    {type:'lab_timer',message0:'timer (seconds)',output:'Number',colour:'#34bbcc'},
    {type:'lab_timer_reset',message0:'reset timer to 0',previousStatement:null,nextStatement:null,colour:'#34bbcc'},
    {type:'lab_yaw_reset',message0:'reset hub gyro heading to 0',previousStatement:null,nextStatement:null,colour:'#34bbcc',tooltip:'Set the current heading to zero. Tilt is unchanged. This is not drift-prevention calibration.'},
    {type:'lab_gyro_initialize',message0:'initialize hub gyro after a stillness check; wait at most %1 seconds',args0:[input('TIMEOUT')],previousStatement:null,nextStatement:null,inputsInline:true,colour:'#34bbcc',tooltip:'Keep the hub still. Reset heading after three-axis angle variation stays within 0.5 degrees for one second. Timeout reports an error. This does not prevent or correct drift while moving.'},
    {type:'lab_distance_lights',message0:'set distance sensor %1 lights to %2 % brightness',args0:[port(),input('BRIGHTNESS')],previousStatement:null,nextStatement:null,inputsInline:true,colour:'#9966ff',tooltip:'Set all four distance-sensor lights to the same brightness. 0% is off; 100% is maximum. These are display lights.'},
    {type:'lab_when',message0:'when %1 becomes true',args0:[{type:'input_value',name:'BOOL',check:'Boolean'}],nextStatement:null,colour:'#d3a238'},
    {type:'lab_message_hat',message0:'when I receive message %1',args0:[{type:'field_input',name:'MESSAGE',text:'signal'}],nextStatement:null,colour:'#d3a238'},
    {type:'lab_broadcast',message0:'broadcast message %1',args0:[{type:'field_input',name:'MESSAGE',text:'signal'}],previousStatement:null,nextStatement:null,colour:'#d3a238'}
  ].filter(def=>!['lab_motor','lab_motor_run','lab_motor_stop','lab_drive','lab_tank','lab_tone'].includes(def.type)));
  setupCommon(Blockly);setupReturnBlocks(Blockly);
}
const shadow=(n)=>({shadow:{type:'math_number',fields:{NUM:n}}});
// Older projects and disconnected sensor inputs may have empty comparison sockets.
export function ensureComparisonInputs(workspace) {
  for(const b of workspace.getAllBlocks(false)) {
    if(b.type!=='logic_compare'&&!/^lab_op_(add|sub|mul|div|lt|eq|gt|lte|gte|neq)$/.test(b.type))continue;
    for(const name of ['A','B']) {
      const connection=b.getInput(name)?.connection;
      if(connection&&!connection.targetBlock())connection.setShadowState({type:'math_number',fields:{NUM:0}});
    }
  }
}
const block=(type,values={})=>({kind:'block',type,inputs:Object.fromEntries(Object.entries(values).map(([k,v])=>[k,typeof v==='number'?shadow(v):{shadow:{type:'text',fields:{TEXT:v}}}]))});
export function classroomToolbox(level='standard') {
  return commonToolbox();
}


import {DEBUG_EDITION} from './edition.js';
// Public classroom contract shared with EBL 0.25.6 / EBL-RT editor 0.34.2-ev3rt.1.
// SPIKE motor control and buffered CSV storage remain platform-specific.
const definitions = [
  {
    "type": "lab_sound_tone",
    "message0": "play tone %1 Hz for %2 ms at volume %3",
    "args0": [
      {
        "type": "input_value",
        "name": "FREQUENCY",
        "check": "Number"
      },
      {
        "type": "input_value",
        "name": "MS",
        "check": "Number"
      },
      {
        "type": "field_number",
        "name": "VOLUME",
        "value": 25,
        "min": 0,
        "max": 100,
        "precision": 1
      }
    ],
    "previousStatement": null,
    "nextStatement": null,
    "inputsInline": true,
    "colour": "#a570b3"
  },
  {
    "type": "lab_data_mod",
    "message0": "remainder of %1 divided by %2",
    "args0": [
      {
        "type": "input_value",
        "name": "A",
        "check": "Number"
      },
      {
        "type": "input_value",
        "name": "B",
        "check": "Number"
      }
    ],
    "output": "Number",
    "inputsInline": true,
    "colour": "#00b85b"
  },
  {
    "type": "lab_data_random",
    "message0": "random integer from %1 to %2",
    "args0": [
      {
        "type": "input_value",
        "name": "A",
        "check": "Number"
      },
      {
        "type": "input_value",
        "name": "B",
        "check": "Number"
      }
    ],
    "output": "Number",
    "inputsInline": true,
    "colour": "#00b85b"
  },
  {
    "type": "lab_data_min",
    "message0": "minimum of %1 and %2",
    "args0": [
      {
        "type": "input_value",
        "name": "A",
        "check": "Number"
      },
      {
        "type": "input_value",
        "name": "B",
        "check": "Number"
      }
    ],
    "output": "Number",
    "inputsInline": true,
    "colour": "#00b85b"
  },
  {
    "type": "lab_data_max",
    "message0": "maximum of %1 and %2",
    "args0": [
      {
        "type": "input_value",
        "name": "A",
        "check": "Number"
      },
      {
        "type": "input_value",
        "name": "B",
        "check": "Number"
      }
    ],
    "output": "Number",
    "inputsInline": true,
    "colour": "#00b85b"
  },
  {
    "type": "lab_data_round",
    "message0": "round %1",
    "args0": [
      {
        "type": "input_value",
        "name": "A",
        "check": "Number"
      }
    ],
    "output": "Number",
    "colour": "#00b85b",
    "tooltip": "Add 0.5, then round down. 1.5 becomes 2; -1.5 becomes -1."
  },
  {
    "type": "lab_data_clamp",
    "message0": "constrain %1 between %2 and %3",
    "args0": [
      {
        "type": "input_value",
        "name": "A",
        "check": "Number"
      },
      {
        "type": "input_value",
        "name": "LOW",
        "check": "Number"
      },
      {
        "type": "input_value",
        "name": "HIGH",
        "check": "Number"
      }
    ],
    "output": "Number",
    "inputsInline": true,
    "colour": "#00b85b"
  },
  {
    "type": "lab_string_literal",
    "message0": "text %1",
    "args0": [
      {
        "type": "field_input",
        "name": "TEXT",
        "text": "Hello"
      }
    ],
    "output": "String",
    "colour": "#00b85b",
    "tooltip": "Up to 120 UTF-8 bytes, usually up to 40 Japanese characters."
  },
  {
    "type": "lab_string_join",
    "message0": "join %1 and %2",
    "args0": [
      {
        "type": "input_value",
        "name": "A",
        "check": "String"
      },
      {
        "type": "input_value",
        "name": "B",
        "check": "String"
      }
    ],
    "output": "String",
    "inputsInline": true,
    "colour": "#00b85b"
  },
  {
    "type": "lab_string_length",
    "message0": "length of %1",
    "args0": [
      {
        "type": "input_value",
        "name": "VALUE",
        "check": "String"
      }
    ],
    "output": "Number",
    "colour": "#00b85b",
    "tooltip": "Japanese characters count as one character each. Combining characters are counted separately."
  },
  {
    "type": "lab_string_letter",
    "message0": "character %2 of %1",
    "args0": [
      {
        "type": "input_value",
        "name": "VALUE",
        "check": "String"
      },
      {
        "type": "input_value",
        "name": "INDEX",
        "check": "Number"
      }
    ],
    "output": "String",
    "inputsInline": true,
    "colour": "#00b85b"
  },
  {
    "type": "lab_string_includes",
    "message0": "%1 contains %2",
    "args0": [
      {
        "type": "input_value",
        "name": "A",
        "check": "String"
      },
      {
        "type": "input_value",
        "name": "B",
        "check": "String"
      }
    ],
    "output": "Boolean",
    "inputsInline": true,
    "colour": "#00b85b"
  },
  {
    "type": "lab_string_equals",
    "message0": "%1 equals %2",
    "args0": [
      {
        "type": "input_value",
        "name": "A",
        "check": "String"
      },
      {
        "type": "input_value",
        "name": "B",
        "check": "String"
      }
    ],
    "output": "Boolean",
    "inputsInline": true,
    "colour": "#00b85b"
  },
  {
    "type": "lab_string_number",
    "message0": "convert number %1 to text",
    "args0": [
      {
        "type": "input_value",
        "name": "VALUE",
        "check": "Number"
      }
    ],
    "output": "String",
    "colour": "#00b85b"
  },
  {
    "type": "lab_string_parse",
    "message0": "convert text %1 to number",
    "args0": [
      {
        "type": "input_value",
        "name": "VALUE",
        "check": "String"
      }
    ],
    "output": "Number",
    "colour": "#00b85b",
    "tooltip": "Use text that can be read as a number."
  }
];
export const SHARED_TYPES=definitions.map(d=>d.type);
const groups=[
  {
    "kind": "category",
    "name": "Sound",
    "colour": "#a570b3",
    "contents": [
      {
        "kind": "block",
        "type": "lab_sound_tone",
        "inputs": {
          "FREQUENCY": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 440
              }
            }
          },
          "MS": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 200
              }
            }
          }
        }
      }
    ]
  },
  {
    "kind": "category",
    "name": "Control",
    "colour": "#f5a400",
    "contents": [
      {
        "kind": "block",
        "type": "lab_wait",
        "inputs": {
          "SECONDS": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 1
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "controls_if"
      },
      {
        "kind": "block",
        "type": "controls_if",
        "extraState": {
          "hasElse": true
        }
      },
      {
        "kind": "block",
        "type": "lab_forever"
      },
      {
        "kind": "block",
        "type": "controls_repeat_ext",
        "inputs": {
          "TIMES": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 10
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "controls_whileUntil",
        "fields": {
          "MODE": "UNTIL"
        }
      },
      {
        "kind": "block",
        "type": "controls_whileUntil",
        "fields": {
          "MODE": "WHILE"
        }
      },
      {
        "kind": "block",
        "type": "lab_wait_until"
      },
      {
        "kind": "block",
        "type": "lab_end"
      },
      {
        "kind": "block",
        "type": "lab_return"
      }
    ]
  },
  {
    "kind": "category",
    "name": "Operators",
    "colour": "#00b84a",
    "contents": [
      {
        "kind": "block",
        "type": "math_number",
        "fields": {
          "NUM": 0
        }
      },
      {
        "kind": "block",
        "type": "lab_op_add",
        "inputs": {
          "A": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 1
              }
            }
          },
          "B": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 1
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_op_sub",
        "inputs": {
          "A": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 1
              }
            }
          },
          "B": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 1
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_op_mul",
        "inputs": {
          "A": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 1
              }
            }
          },
          "B": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 1
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_op_div",
        "inputs": {
          "A": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 1
              }
            }
          },
          "B": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 1
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_math_function",
        "inputs": {
          "VALUE": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 1
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_op_lt",
        "inputs": {
          "A": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 0
              }
            }
          },
          "B": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 100
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_op_eq",
        "inputs": {
          "A": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 0
              }
            }
          },
          "B": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 100
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_op_gt",
        "inputs": {
          "A": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 0
              }
            }
          },
          "B": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 100
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_op_lte",
        "inputs": {
          "A": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 0
              }
            }
          },
          "B": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 100
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_op_gte",
        "inputs": {
          "A": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 0
              }
            }
          },
          "B": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 100
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_op_neq",
        "inputs": {
          "A": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 0
              }
            }
          },
          "B": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 100
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_op_and"
      },
      {
        "kind": "block",
        "type": "lab_op_or"
      },
      {
        "kind": "block",
        "type": "logic_negate"
      },
      {
        "kind": "block",
        "type": "logic_boolean"
      },
      {
        "kind": "block",
        "type": "lab_data_mod",
        "inputs": {
          "A": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 1
              }
            }
          },
          "B": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 10
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_data_random",
        "inputs": {
          "A": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 1
              }
            }
          },
          "B": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 10
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_data_min",
        "inputs": {
          "A": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 1
              }
            }
          },
          "B": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 10
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_data_max",
        "inputs": {
          "A": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 1
              }
            }
          },
          "B": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 10
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_data_round",
        "inputs": {
          "A": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 1.5
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_data_clamp",
        "inputs": {
          "A": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 120
              }
            }
          },
          "LOW": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": -100
              }
            }
          },
          "HIGH": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 100
              }
            }
          }
        }
      },
      {
        "kind": "label",
        "text": "PID control"
      },
      {
        "kind": "block",
        "type": "lab_pid",
        "inputs": {
          "TARGET": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 0
              }
            }
          },
          "MEASURED": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 0
              }
            }
          },
          "KP": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 1
              }
            }
          },
          "KI": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 0
              }
            }
          },
          "KD": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 0
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_pid_reset"
      }
    ]
  },
  {
    "kind": "category",
    "name": "Data",
    "colour": "#ff8c1a",
    "contents": [
      {
        "kind": "label",
        "text": "Text (up to 120 UTF-8 bytes)"
      },
      {
        "kind": "block",
        "type": "lab_string_literal"
      },
      {
        "kind": "block",
        "type": "lab_text_get"
      },
      {
        "kind": "block",
        "type": "lab_text_set",
        "inputs": {
          "VALUE": {
            "shadow": {
              "type": "lab_string_literal",
              "fields": {
                "TEXT": "Hello"
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_string_join",
        "inputs": {
          "A": {
            "shadow": {
              "type": "lab_string_literal",
              "fields": {
                "TEXT": "Hello"
              }
            }
          },
          "B": {
            "shadow": {
              "type": "lab_string_literal",
              "fields": {
                "TEXT": "EV3"
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_string_length",
        "inputs": {
          "VALUE": {
            "shadow": {
              "type": "lab_string_literal",
              "fields": {
                "TEXT": "Hello"
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_string_letter",
        "inputs": {
          "VALUE": {
            "shadow": {
              "type": "lab_string_literal",
              "fields": {
                "TEXT": "Hello"
              }
            }
          },
          "INDEX": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 1
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_string_includes",
        "inputs": {
          "A": {
            "shadow": {
              "type": "lab_string_literal",
              "fields": {
                "TEXT": "Hello"
              }
            }
          },
          "B": {
            "shadow": {
              "type": "lab_string_literal",
              "fields": {
                "TEXT": "He"
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_string_equals",
        "inputs": {
          "A": {
            "shadow": {
              "type": "lab_string_literal",
              "fields": {
                "TEXT": "Hello"
              }
            }
          },
          "B": {
            "shadow": {
              "type": "lab_string_literal",
              "fields": {
                "TEXT": "He"
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_string_number",
        "inputs": {
          "VALUE": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 12.5
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_string_parse",
        "inputs": {
          "VALUE": {
            "shadow": {
              "type": "lab_string_literal",
              "fields": {
                "TEXT": "12.5"
              }
            }
          }
        }
      },
      {
        "kind": "label",
        "text": "Number lists (shared by name)"
      },
      {
        "kind": "block",
        "type": "lab_list_clear",
        "inputs": {}
      },
      {
        "kind": "block",
        "type": "lab_list_add",
        "inputs": {
          "VALUE": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 0
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_list_set",
        "inputs": {
          "INDEX": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 1
              }
            }
          },
          "VALUE": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 0
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_list_delete",
        "inputs": {
          "INDEX": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 1
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_list_item",
        "inputs": {
          "INDEX": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 1
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_list_length",
        "inputs": {}
      },
      {
        "kind": "block",
        "type": "lab_list_contains",
        "inputs": {
          "VALUE": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 0
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_list_stat",
        "inputs": {}
      }
    ]
  },
  {
    "kind": "category",
    "name": "Recording",
    "colour": "#c58245",
    "contents": [
      {
        "kind": "block",
        "type": "lab_log_start"
      },
      {
        "kind": "block",
        "type": "lab_log_value",
        "inputs": {
          "VALUE": {
            "shadow": {
              "type": "math_number",
              "fields": {
                "NUM": 0
              }
            }
          }
        }
      },
      {
        "kind": "block",
        "type": "lab_log_end"
      }
    ]
  }
];
export function setupSharedGroups(Blockly){
 Blockly.defineBlocksWithJsonArray(definitions);
 Blockly.Msg.PROCEDURES_DEFRETURN_TITLE='define';Blockly.Msg.PROCEDURES_DEFRETURN_RETURN='return value';
 Blockly.Msg.PROCEDURES_CALLNORETURN_TOOLTIP='Call a My Block.';
 // Keep all serialized field/input names on existing blocks.
 for(const [type,label] of [['lab_end','end program'],['lab_log_start','CSV log'],['lab_log_end','finish CSV recording']]){
  const base=Blockly.Blocks[type],init=base._sharedInit??base.init;base._sharedInit=init;
  base.init=function(){init.call(this);if(type==='lab_log_start'){
   this.inputList[0].fieldRow[0].setValue('CSV log');this.inputList[0].fieldRow.at(-1).setValue('start recording');this.getField('NAME').setValue('Log');
  }else this.inputList[0].fieldRow[0].setValue(label);};
 }
 const labelUpdates={lab_text_get:[''],lab_text_set:['set text','to',''],lab_log_value:['record item','value','in CSV'],lab_list_add:['list','append',''],lab_list_delete:['list','delete item',''],lab_list_length:['list','item count']};
 for(const [type,labels] of Object.entries(labelUpdates)){
  const base=Blockly.Blocks[type],init=base._sharedInit??base.init;base._sharedInit=init;
  base.init=function(){init.call(this);let i=0;for(const input of this.inputList)for(const f of input.fieldRow)if(f instanceof Blockly.FieldLabel)f.setValue(labels[i++]??f.getValue());};
 }
 const getters=['lab_text_get','lab_text_set',...['clear','add','set','delete','item','length','contains','stat'].map(x=>'lab_list_'+x)];
 for(const type of getters){const base=Blockly.Blocks[type],init=base._sharedNameInit??base.init;base._sharedNameInit=init;base.init=function(){init.call(this);this.getField('NAME').setValue(type.startsWith('lab_list_')?'Data':'Message');};}
 const logValue=Blockly.Blocks.lab_log_value,logInit=logValue._sharedLabelInit??logValue.init;logValue._sharedLabelInit=logInit;logValue.init=function(){logInit.call(this);this.getField('LABEL').setValue('value');};
 const stat=Blockly.Blocks.lab_list_stat,init=stat._sharedStatInit??stat.init;stat._sharedStatInit=init;stat.init=function(){init.call(this);this.getField('OP').setOptions([['sum','sum'],['average','average'],['minimum','min'],['maximum','max']]);};
 const pid=Blockly.Blocks.lab_pid,pidInit=pid._sharedInit??pid.init;pid._sharedInit=pidInit;pid.init=function(){pidInit.call(this);const labels=['kp','ki','kd','output'];let i=0;for(const input of this.inputList.filter(i=>['KP','KI','KD'].includes(i.name)))for(const f of input.fieldRow)if(f instanceof Blockly.FieldLabel)f.setValue(labels[i++]??f.getValue());};
}
export function sharedGroupToolbox(toolbox){
 for(const c of groups){const target=toolbox.contents.find(g=>g.name===c.name);target.contents=structuredClone(c.contents);}
 const recording=toolbox.contents.find(c=>c.name==='Recording');
 if(DEBUG_EDITION)recording.contents.push({kind:'label',text:'SPIKE: PID driving recording'},{kind:'block',type:'lab_log_pid',inputs:Object.fromEntries(Object.entries({INTERVAL:100,REFLECTION:0,OUTPUT:0,LEFT_SPEED:0,RIGHT_SPEED:0}).map(([name,NUM])=>[name,{shadow:{type:'math_number',fields:{NUM}}}]))});
 if(DEBUG_EDITION)recording.contents.push({kind:'label',text:'SPIKE: left/right synchronization recording'},{kind:'block',type:'lab_log_motion',inputs:{INTERVAL:{shadow:{type:'math_number',fields:{NUM:100}}}}});
 return toolbox;
}
const isDefinition=b=>['procedures_defnoreturn','procedures_defreturn'].includes(b?.type);
export function ordinaryVariables(ws){
 const parameters=new Set(),globalUses=new Set();
 for(const b of ws.getAllBlocks(false)){
  if(isDefinition(b))for(const m of b.getVarModels())parameters.add(m.getId());
  if(['variables_get','variables_set','math_change'].includes(b.type)||b.type==='lab_call_outputs'){
   const fields=b.type==='lab_call_outputs'?b.inputList.flatMap(i=>i.fieldRow).filter(f=>f instanceof Object&&f.name?.startsWith('OUT')):[b.getField('VAR')];
   for(const field of fields){const m=field?.getVariable?.();if(!m)continue;const root=b.getRootBlock();if(b.type==='lab_call_outputs'||!isDefinition(root)||!root.getVarModels().some(p=>p.getId()===m.getId()))globalUses.add(m.getId());}
  }
 }
 return ws.getVariableMap().getAllVariables().filter(m=>!parameters.has(m.getId())||globalUses.has(m.getId()));
}
export function validateSharedNames(workspace,ids,fail){
 const counts={text:new Set(),list:new Set(),pid:new Set()};
 for(const id of ids){const b=workspace.getBlockById(id);let kind=b.type.startsWith('lab_list_')?'list':['lab_text_get','lab_text_set'].includes(b.type)?'text':['lab_pid','lab_pid_reset'].includes(b.type)?'pid':null;if(!kind)continue;const name=b.getFieldValue('NAME');if(!name?.trim()||name.length>40||name.includes(String.fromCharCode(0)))fail(b,'Names must contain 1-40 characters, including a non-space character.');counts[kind].add(name);if(counts[kind].size>16)fail(b,'Use up to 16 text variables, 16 lists and 16 PID controllers.');}
}
export function registerSharedGenerators({g,emit,v,stat}){
 emit('lab_math_function',b=>[`_lab_common_math(${JSON.stringify(b.getFieldValue('FUNCTION'))}, ${v(b,'VALUE')})`,g.ORDER_ATOMIC]);
 for(const op of ['add','sub','mul','div'])emit('lab_op_'+op,b=>[`_lab_binary('${op}', ${v(b,'A')}, ${v(b,'B')})`,g.ORDER_ATOMIC]);
 emit('variables_set',b=>stat(`${g.getVariableName(b.getFieldValue('VAR'))} = _lab_number(${v(b,'VALUE')})\n`));
 emit('math_change',b=>{const name=g.getVariableName(b.getFieldValue('VAR'));return stat(`${name} = _lab_number(_lab_number(${name}) + _lab_number(${v(b,'DELTA')}))\n`);});
 emit('lab_sound_tone',b=>stat(`await _lab_common_tone(${v(b,'FREQUENCY')}, ${v(b,'MS')}, ${Number(b.getFieldValue('VOLUME'))})\n`));
 for(const op of ['mod','random','min','max','round','clamp'])emit('lab_data_'+op,b=>[`_lab_numeric('${op}', ${v(b,'A')}, ${b.getInput('B')?v(b,'B'):'0'}, ${op==='clamp'?v(b,'LOW'):'0'}, ${op==='clamp'?v(b,'HIGH'):'0'})`,g.ORDER_ATOMIC]);
 emit('lab_string_literal',b=>[`_lab_text_value(${JSON.stringify(b.getFieldValue('TEXT'))})`,g.ORDER_ATOMIC]);
 emit('lab_string_join',b=>[`_lab_text_value(_lab_text_value(${v(b,'A',"''")}) + _lab_text_value(${v(b,'B',"''")}))`,g.ORDER_ATOMIC]);
 emit('lab_string_length',b=>[`len(_lab_text_value(${v(b,'VALUE',"''")}))`,g.ORDER_ATOMIC]);
 emit('lab_string_letter',b=>[`_lab_common_letter(${v(b,'VALUE',"''")}, ${v(b,'INDEX')})`,g.ORDER_ATOMIC]);
 for(const op of ['includes','equals'])emit('lab_string_'+op,b=>[`(_lab_text_value(${v(b,'B',"''")}) ${op==='includes'?'in':'=='} _lab_text_value(${v(b,'A',"''")}))`,g.ORDER_ATOMIC]);
 emit('lab_string_number',b=>[`_lab_text_value('%.7g' % _lab_number(${v(b,'VALUE')}))`,g.ORDER_ATOMIC]);
 emit('lab_string_parse',b=>[`_lab_parse_number(${v(b,'VALUE',"''")})`,g.ORDER_ATOMIC]);
}
export const SHARED_RUNTIME=String.raw`
def _lab_number(value):
    if not isinstance(value, (int, float)) or not -3.4028234663852886e38 <= value <= 3.4028234663852886e38:
        raise ValueError('Number is not finite or exceeds the shared numeric range')
    return value

def _lab_binary(op, a, b):
    a, b = _lab_number(a), _lab_number(b)
    if op == 'div' and b == 0:
        raise ValueError('Cannot divide by zero')
    return _lab_number(a + b if op == 'add' else a - b if op == 'sub' else a * b if op == 'mul' else a / b)

def _lab_common_math(op, value):
    value = _lab_number(value)
    if (op == 'sqrt' and value < 0) or (op in ('ln', 'log') and value <= 0) or (op in ('asin', 'acos') and not -1 <= value <= 1) or (op == 'tan' and abs(value % 180) == 90):
        raise ValueError('Math input outside the function domain')
    return _lab_number(_lab_math(op, value))

def _lab_integer(value, lo, hi):
    _lab_number(value)
    if value != int(value) or not lo <= value <= hi:
        raise ValueError('Integer out of range')
    return int(value)

async def _lab_common_tone(frequency, ms, volume):
    frequency = _lab_integer(frequency, 250, 10000)
    ms = _lab_integer(ms, 1, 30000)
    volume = _lab_integer(volume, 0, 100)
    await sound.beep(frequency, ms, volume)

def _lab_text_value(value):
    if not isinstance(value, str) or chr(0) in value or len(value.encode('utf-8')) > 120:
        raise ValueError('Text needs a string within 120 UTF-8 bytes without NUL')
    return value

def _lab_common_letter(value, index):
    value = _lab_text_value(value)
    index = _lab_integer(index, 1, 120)
    return value[index - 1] if index <= len(value) else ''

def _lab_parse_number(value):
    value = _lab_text_value(value)
    # Strict decimal grammar shared with EBL / EBL-RT. Do not accept whitespace,
    # NaN, Infinity, hexadecimal or Python-only underscores.
    i, digits = 0, 0
    if value[:1] in ('+', '-'):
        i += 1
    while i < len(value) and '0' <= value[i] <= '9':
        i += 1
        digits += 1
    if i < len(value) and value[i] == '.':
        i += 1
        while i < len(value) and '0' <= value[i] <= '9':
            i += 1
            digits += 1
    if not digits:
        raise ValueError('Not a decimal number')
    if i < len(value) and value[i] in ('e', 'E'):
        i += 1
        if i < len(value) and value[i] in ('+', '-'):
            i += 1
        digits = 0
        while i < len(value) and '0' <= value[i] <= '9':
            i += 1
            digits += 1
        if not digits:
            raise ValueError('Invalid exponent')
    if i != len(value):
        raise ValueError('Not a decimal number')
    return _lab_number(float(value))

def _lab_numeric(op, a, b=0, low=0, high=0):
    a = _lab_number(a)
    if op in ('mod', 'min', 'max', 'random'):
        b = _lab_number(b)
    if op == 'mod':
        if b == 0:
            raise ValueError('Cannot divide by zero')
        # EBL standard normalizes the remainder to the divisor sign.
        return _lab_number(a % b)
    if op == 'random':
        import random
        a, b = _lab_integer(a, -32767, 32767), _lab_integer(b, -32767, 32767)
        if a > b:
            raise ValueError('Random lower bound exceeds upper bound')
        return random.randint(a, b)
    if op == 'min':
        return min(a, b)
    if op == 'max':
        return max(a, b)
    if op == 'round':
        return _lab_number(math.floor(a + 0.5))
    if op == 'clamp':
        low, high = _lab_number(low), _lab_number(high)
        if low > high:
            raise ValueError('Lower bound exceeds upper bound')
        return min(high, max(low, a))
    raise ValueError('Unknown numeric operation')
`;

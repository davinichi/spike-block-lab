// Shared, target-independent program model. No Blockly, DOM or device APIs.
export const VERSION = '1.6.4';
export const PORTS = ['A', 'B', 'C', 'D', 'E', 'F'];
export const IMAGES = {
  smile: ['00000','01010','00000','10001','01110'],
  heart: ['01010','11111','11111','01110','00100'],
  arrow: ['00100','01110','11111','00100','00100'],
  clear: ['00000','00000','00000','00000','00000']
};
export class ProgramError extends Error {
  constructor(message, blockId) { super(message); this.blockId = blockId; }
}
export function validateProgram(program) {
  if (!program || program.version !== 1 || !Array.isArray(program.body)) throw new ProgramError('Check the program format.');
  let count = 0;
  const devices = new Map();
  const fail = (message, b) => { throw new ProgramError(message, b?.id); };
  const num = (n, lo, hi, label, b, integer = false) => {
    if (!Number.isFinite(n) || n < lo || n > hi || (integer && !Number.isInteger(n))) fail(`${label} must be ${integer ? 'an integer ' : ''}between ${lo} and ${hi}.`, b);
  };
  function device(port, kind, b) {
    if (!PORTS.includes(port)) fail('Select a port from A to F.', b);
    if (devices.has(port) && devices.get(port) !== kind) fail(`Port ${port} is assigned to different types of devices.`, b);
    devices.set(port, kind);
  }
  function visit(body, depth = 0) {
    if (!Array.isArray(body) || depth > 20) fail('Nest blocks no more than 20 levels deep.');
    for (const b of body) {
      if (!b || typeof b !== 'object' || ++count > 500) fail('Use no more than 500 blocks.');
      switch (b.type) {
        case 'wait': num(b.seconds, 0, 60, 'Wait time (seconds)', b); break;
        case 'image': if (!Object.hasOwn(IMAGES, b.image)) fail('Select an image to display.', b); break;
        case 'motor':
          device(b.port, 'motor', b); num(b.speed, -360, 360, 'Rotation speed (degrees/second)', b, true);
          if (b.speed === 0) fail('Select a speed.', b);
          num(b.seconds, .1, 30, 'Motor run time (seconds)', b); break;
        case 'repeat': num(b.count, 1, 1000, 'Repeat count', b, true); visit(b.body, depth + 1); break;
        case 'forever': visit(b.body, depth + 1); break;
        case 'ifDistance':
          device(b.port, 'distance', b); num(b.cm, 4, 200, 'Distance (cm)', b);
          visit(b.then, depth + 1); visit(b.else, depth + 1); break;
        default: fail('The program contains an unsupported instruction.', b);
      }
    }
  }
  visit(program.body);
  if (!count) fail('Connect some blocks below Start.');
  return { devices, count };
}
export const BLOCK_TYPES = new Set(['blocklab_unconverted','spike_start','spike_wait','spike_image','spike_motor','spike_repeat','spike_forever','spike_if_distance']);
/** @param {import('./types/project-contracts.js').Project} project */
export function validateProject(project) {
  if (project?.format !== 'spike-block-lab' || project.version !== 1 || !project.workspace?.blocks ||
      typeof project.name !== 'string' || project.name.length > 80 || !['basic','standard'].includes(project.language)) throw Error('Select a SPIKE Block Lab project file.');
  let count = 0;
  const pending = [{value: project.workspace, depth: 0}];
  while (pending.length) {
    const {value: x, depth} = /** @type {{value: Record<string, any>, depth: number}} */ (pending.pop());
    if (depth > 100) throw Error('The project is nested too deeply.');
    if (!x || typeof x !== 'object') continue;
    if (x.type && (!BLOCK_TYPES.has(x.type) || ++count > 500)) throw Error('The project has unsupported blocks or more than 500 blocks.');
    if (x.type === 'blocklab_unconverted') {
      if (!x.extraState?.original?.type) throw Error('要確認ブロックの内容を確認してください。');
      if (x.next) pending.push({value: x.next.block, depth});
      continue;
    }
    for (const [key, child] of Object.entries(x)) {
      // Blockly stores a vertical sequence as next.block.next.block.
      // Following that link does not enter another loop, branch or expression.
      if (key === 'next' && x.type && child?.block) {
        pending.push({value: child.block, depth});
        for (const [extra, value] of Object.entries(child)) if (extra !== 'block') pending.push({value, depth: depth + 1});
      } else pending.push({value: child, depth: depth + 1});
    }
  }
  return project;
}
export const SAMPLES = {
  lights: { version: 1, body: [{type:'image',image:'smile'},{type:'wait',seconds:1},{type:'image',image:'heart'},{type:'wait',seconds:1}] },
  motor: { version: 1, body: [{type:'motor',port:'A',speed:90,seconds:1},{type:'wait',seconds:1},{type:'motor',port:'A',speed:-90,seconds:1}] },
  distance: { version: 1, body: [{type:'repeat',count:10,body:[{type:'ifDistance',port:'D',cm:15,then:[{type:'image',image:'heart'}],else:[{type:'image',image:'smile'}]},{type:'wait',seconds:.2}]}] }
};






import {zipFiles} from './zip.js';

// Both files share one namespace when assembled. Do not import the runtime as a
// Python module: user globals (wheel size, timers, messages) must remain shared.
export function combinePythonFiles(runtimeSource,programSource){
  return runtimeSource+'\n'+programSource;
}
export function pythonDownloadFiles(result){
  return {
    'program.py':result.programSource,
    'sbl_runtime.py':result.runtimeSource,
    'README.txt':'SPIKE Block Lab / Python files\n\nprogram.py: the program made with blocks.\nsbl_runtime.py: helpers for motor control, recording and other operations.\n\nprogram.py includes English comments explaining the instructions. Valid Python names for My Block arguments are preserved where possible.\n\nBoth files use the same namespace. Running program.py alone or importing the helper file as a normal module is not supported. SBL combines sbl_runtime.py, a newline, and program.py into one file for transfer.\n\nTo continue editing blocks, also save your .spikelab project using Save in SBL. Edited Python cannot be converted back to blocks. Use the Teachers menu to save the combined Python file for transfer.\n'
  };
}
export const zipPythonFiles=result=>zipFiles(pythonDownloadFiles(result));

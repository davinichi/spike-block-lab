// Type checking is a development check; no JavaScript is emitted.
await import('./tools/typecheck.mjs');
import {buildStartup} from './build-startup.mjs';
import {buildEnglish} from './build-english.mjs';
import {mkdir,cp,copyFile,readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('.',import.meta.url));
const debug=process.argv.includes('--debug'),outArg=process.argv.indexOf('--out');
if(debug&&outArg<0)throw Error('Debug build requires a separate --out directory');
const out=outArg<0?path.join(root,'dist'):path.resolve(process.argv[outArg+1]);
if(debug&&out===path.join(root,'dist'))throw Error('Debug build must not overwrite public dist');
await mkdir(path.join(out,'vendor'),{recursive:true});
const files=['motor-conflicts.js','motor-conflict-guide-v1.6.7.html','MOTOR-CONFLICT-VALIDATION.md','run-button-guide-v1.6.6.html','TRANSFER-RUN-SAFETY.md','TRANSFER-RUN-VALIDATION.md','JAVASCRIPT-TYPECHECK.md','JS-TYPECHECK-VALIDATION.md','typecheck-guide.html','MOTION-STOP-VALIDATION.md','motion-stop-guide-v1.6.5.html','motion-stop-guide-v1.6.5.pdf','MOTION-STOP.md','blocklab-feature-comparison-2026-12-11.pdf','blocklab-feature-comparison-2026-12-11.html','blocklab-feature-comparison-2026-12-11.md','DOCUMENTATION.md','CLASSROOM-GUIDE.md','CHANGELOG.md','connection-guide.js','sample-manager.js','SAMPLE-MANAGEMENT.md','initial-view.js','project-history.js','HUB-NAME.md','hub-name.js','PYTHON-NAMES.md','python-names.js','PROJECT-MERGE.md','project-merge.js','MYBLOCK-COLLABORATION.md','LICENSE.txt','license.html','project-interop-guide.html','project-interop-guide.pdf','PROJECT-INTEROP.md','project-interop.js','numeric-text.js','notices.js','gyro-initialize.js','slot-manager.js','spike-usb.js','language-switch.js','python-comments.js','python-files.js','code-panel.js','gyro-turn.js','motor-sync.js','edition.js','index.html','style.css','app.js','numeric-inputs.js','blocks.js','model.js','classroom-blocks.js','classroom-samples.js','primary-school-sample.js','standard.js','common-blocks.js','shared-groups.js','common-runtime.js','myblocks.js','returns.js','return-runtime.js','enhancements.js','recording.js','spike-ble.js','sensor-monitor.js','zip.js','credits.html','THIRD_PARTY.md','TESTING.md','EBL-RT-COMMON-GROUPS.txt','manual-v1.6.4.html','SPIKE-Block-Lab-manual-v1.6.4.pdf','manual-overview.jpg'];
for(const file of files)await copyFile(path.join(root,file),path.join(out,file));
for(const [from,to] of [['blockly_compressed.js','blockly_compressed.js'],['blocks_compressed.js','blocks_compressed.js'],['python_compressed.js','python_compressed.js'],['msg/ja.js','ja.js']])await copyFile(path.join(root,'node_modules/blockly',from),path.join(out,'vendor',to));
await cp(path.join(root,'node_modules/blockly/media'),path.join(out,'vendor/media'),{recursive:true});
const license=await readFile(path.join(root,'node_modules/blockly/LICENSE'),'utf8');
await import('node:fs/promises').then(fs=>fs.writeFile(path.join(out,'vendor/LICENSE'),license));
if(!debug){const fs=await import('node:fs/promises'),file=path.join(out,'index.html');let html=await readFile(file,'utf8');for(const value of ['pidRecording','syncGentle','syncNone','syncTrap','syncS','distanceRamp'])html=html.replace(new RegExp('<option value="'+value+'">[^<]*</option>','g'),'');await fs.writeFile(file,html);}
if(debug)await import('node:fs/promises').then(fs=>fs.writeFile(path.join(out,'edition.js'),'export const DEBUG_EDITION=true;\n'));
console.log('Built dist/ (Blockly 13.4.0 bundled locally; no CDN required).');





await cp(path.join(root,'samples'),path.join(out,'samples'),{recursive:true});
await buildEnglish(root,out,files);

await buildStartup(root,out);

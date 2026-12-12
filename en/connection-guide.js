// @ts-check
// Render connection guidance without changing the selected program slot or project.
/** @param {Document} document @param {import('./types/project-contracts.js').ConnectionState} state */
export function renderConnectionGuide(document,{connected,busy=false,displayName=''}){
 /** @type {(id:string)=>HTMLElement & {disabled:boolean}} */
 const $=id=>/** @type {HTMLElement & {disabled:boolean}} */ (document.getElementById(id));
 $('programStorageSection').hidden=!connected;
 $('recordStorageSection').hidden=!connected;
 $('connectBeforeStorage').hidden=!!connected;
 $('connectedHub').hidden=!connected;
 $('connectedHub').textContent=connected?'Connected SPIKE: '+displayName:'';
 $('slot').disabled=!connected||busy;
}

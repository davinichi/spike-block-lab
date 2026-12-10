// Render connection guidance without changing the selected program slot or project.
export function renderConnectionGuide(document,{connected,busy=false,displayName=''}){
 const $=id=>document.getElementById(id);
 $('programStorageSection').hidden=!connected;
 $('recordStorageSection').hidden=!connected;
 $('connectBeforeStorage').hidden=!!connected;
 $('connectedHub').hidden=!connected;
 $('connectedHub').textContent=connected?'つながったSPIKE：'+displayName:'';
 $('slot').disabled=!connected||busy;
}

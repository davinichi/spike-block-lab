// The public RPC protocol has ClearSlot, but no read-only slot inventory.
// Do not infer occupancy by running programs or clearing slots.
export function installSlotManager({dialog,trigger,closeButton,select,deleteButton,status,hubLabel,getConnection,isBusy,runAction,onDeleted,confirmDelete=message=>confirm(message)}){
  let target=null,locked=false;
  const session=c=>c.session??c.device;
  function sync(){
    const c=getConnection(),blocked=!!(locked||isBusy()||!c.connected);
    trigger.disabled=blocked;deleteButton.disabled=blocked||!/^(?:[0-9]|1[0-9])$/.test(select.value)||!target||target.connection!==c||target.session!==session(c);
    select.disabled=locked||isBusy();closeButton.disabled=locked;
    if(dialog.open&&(!c.connected||target?.connection!==c||target?.session!==session(c))){
      status.textContent='The connection has changed. Close and reopen this dialog.';deleteButton.disabled=true;
    }
  }
  trigger.onclick=()=>{
    const c=getConnection();if(isBusy()||!c.connected)return;
    target={connection:c,session:session(c),name:c.displayName||c.device?.name||'SPIKE PRIME'};
    select.replaceChildren();
    const OptionClass=select.ownerDocument.defaultView.Option;
    select.add(new OptionClass('Choose a slot',''));
    for(let i=0;i<20;i++)select.add(new OptionClass(`Slot ${i} (occupancy unknown)`,String(i)));
    hubLabel.textContent=target.name;status.textContent='Choose the slot to delete.';
    dialog.showModal();sync();select.focus();
  };
  select.onchange=()=>{status.textContent='Check the slot you want to delete.';sync();};
  closeButton.onclick=()=>{if(!locked){dialog.close();trigger.focus();}};
  dialog.addEventListener('cancel',event=>{if(locked)event.preventDefault();});
  deleteButton.onclick=async()=>{
    const c=getConnection(),raw=select.value,slot=Number(raw);
    if(locked||isBusy()||!c.connected||!target||target.connection!==c||target.session!==session(c))return;
    if(!/^(?:[0-9]|1[0-9])$/.test(raw)){status.textContent='Hub program slots range from 0 to 19.';return;}
    if(!confirmDelete(`Delete slot ${slot} on "${target.name}".\nDeleting a hub program cannot be undone. Project files saved on your PC remain.\nHave you checked the slot number?`))return;
    if(getConnection()!==c||!c.connected||target.session!==session(c)||isBusy())return;
    locked=true;sync();
    try{await runAction(async()=>{
      try{await c.clearSlot(slot);onDeleted(slot);status.textContent=`The hub acknowledged deletion of slot ${slot}.`;}
      catch(error){status.textContent='Deletion was not confirmed. '+error.message;throw error;}
    });}finally{locked=false;sync();}
  };
  return {sync};
}

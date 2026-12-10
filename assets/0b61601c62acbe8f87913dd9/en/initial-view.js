// Use the same initial view for samples, files, history and startup restoration.
// Run after layout settles; never move blocks or write project data.
export function createInitialView({workspace,resize,schedule=callback=>requestAnimationFrame(callback)}){
 let generation=0;
 return ()=>{
  const request=++generation;
  schedule(()=>schedule(()=>{
   if(request!==generation||workspace.isDisposed?.())return;
   resize();
   const start=workspace.getTopBlocks(true).find(block=>block.type==='spike_start');
   if(start){workspace.setScale(.85);workspace.centerOnBlock(start.id);}
   else workspace.zoomToFit();
  }));
 };
}

(()=>{
 const sheet=document.querySelector('#home-sheet'),handle=document.querySelector('#sheet-handle'),button=document.querySelector('#sheet-toggle'),content=document.querySelector('#sheet-content');
 const states=['collapsed','half','full'];let current=0,startY=null;
 function setState(i){current=Math.max(0,Math.min(states.length-1,i));sheet.dataset.state=states[current];content.hidden=current===0;button.setAttribute('aria-expanded',String(current!==0));button.innerHTML=current===0?'展開 <span aria-hidden="true">⌃</span>':'收合 <span aria-hidden="true">⌄</span>';}
 window.qingxingSheet={collapse:()=>setState(0),openCameras:()=>{setState(0);document.getElementById('camera-carousel').focus({preventScroll:true})},openReports:()=>{setState(1);document.getElementById('reports-tab').click()}};
 document.querySelector('#camera-more').addEventListener('click',()=>window.qingxingSheet.openCameras());
 button.addEventListener('click',()=>setState(current===0?1:0));
 handle.addEventListener('touchstart',e=>{startY=e.touches[0].clientY},{passive:true});
 handle.addEventListener('touchend',e=>{if(startY===null)return;const delta=e.changedTouches[0].clientY-startY;startY=null;if(Math.abs(delta)>30)setState(current+(delta<0?1:-1))},{passive:true});
 const tabs=[['reports-tab','reports-view']];
 for(const [id] of tabs)document.getElementById(id).addEventListener('click',()=>{for(const [other,target] of tabs){const active=other===id;document.getElementById(other).setAttribute('aria-selected',String(active));document.getElementById(target).hidden=!active}if(current===0)setState(1)});
})();

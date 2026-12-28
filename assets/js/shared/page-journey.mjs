const sequence=new Map([["/","/terms/"],["/terms","/privacy/"],["/privacy","/register/"]]);
function normalise(value){let path=String(value||"/").split(/[?#]/,1)[0];if(path.endsWith("/index.html"))path=path.slice(0,-10);while(path.length>1&&path.endsWith("/"))path=path.slice(0,-1);return path||"/";}
const current=normalise(location.pathname),next=sequence.get(current),root=document.documentElement;
const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches===true;
const phone=()=>root.dataset.deviceClass==="handheld"||window.matchMedia?.("(max-width:760px) and (pointer:coarse) and (orientation:portrait)")?.matches===true;
if(next&&phone()&&document.body){
 const key="southstabr.page-journey.v1";
 const HOLD_DURATION=6000,ACTIVATION_DISTANCE=14;
 let startY=0,progress=0,tracking=false,navigating=false,left=false,pullStartedAt=0,hideTimer=0,restoreTimer=0,progressFrame=0,indicator=null,copy=null;
 const bottom=()=>window.scrollY+window.innerHeight>=Math.max(document.documentElement.scrollHeight,document.body.scrollHeight)-5;
 function show(){
  if(!indicator){
   indicator=document.createElement("div");indicator.className="journey-indicator";indicator.hidden=true;
   indicator.setAttribute("role","progressbar");indicator.setAttribute("aria-label","Continue to the next SOUTHSTABR page");
   indicator.setAttribute("aria-valuemin","0");indicator.setAttribute("aria-valuemax","100");
   indicator.innerHTML='<span class="journey-indicator__ring"><span class="journey-indicator__arrow" aria-hidden="true">↑</span></span><span class="journey-indicator__copy"><strong>Next page</strong><span>Pull to continue · 0%</span></span>';
   document.body.append(indicator);copy=indicator.querySelector(".journey-indicator__copy span");
  }
  clearTimeout(hideTimer);indicator.hidden=false;indicator.classList.add("is-visible");
  const pct=Math.min(100,Math.round(progress));indicator.style.setProperty("--journey-progress",pct*3.6+"deg");
  indicator.setAttribute("aria-valuenow",String(pct));copy.textContent="Pull to continue · "+pct+"%";
 }
 function hideLater(){
  clearTimeout(hideTimer);
  hideTimer=setTimeout(()=>{
   indicator?.classList.remove("is-visible");
   setTimeout(()=>{if(indicator&&!indicator.classList.contains("is-visible"))indicator.hidden=true;},200);
  },1500);
 }
 function stopProgress(){if(progressFrame)cancelAnimationFrame(progressFrame);progressFrame=0;}
 function resetPull(){
  pullStartedAt=0;progress=0;stopProgress();
  if(indicator){indicator.style.setProperty("--journey-progress","0deg");indicator.setAttribute("aria-valuenow","0");if(copy)copy.textContent="Pull to continue · 0%";}
 }
 function updateProgress(now){
  if(!tracking||!pullStartedAt||navigating)return;
  progress=Math.min(100,(now-pullStartedAt)/HOLD_DURATION*100);show();
  if(progress>=100){navigate();return;}
  progressFrame=requestAnimationFrame(updateProgress);
 }
 function restore(){
  if(left)return;clearTimeout(restoreTimer);
  try{sessionStorage.removeItem(key);}catch{}
  delete root.dataset.journeyLeaving;root.dataset.journeyRestoring="true";
  document.body.removeAttribute("aria-busy");
  setTimeout(()=>delete root.dataset.journeyRestoring,600);
 }
 function navigate(){
  if(navigating)return;navigating=true;tracking=false;stopProgress();
  if(indicator){indicator.classList.remove("is-visible");indicator.hidden=true;}
  try{sessionStorage.setItem(key,JSON.stringify({from:current,to:next,at:Date.now()}));}catch{}
  root.dataset.journeyLeaving="true";document.body.setAttribute("aria-busy","true");
  const onLeave=()=>{left=true;clearTimeout(restoreTimer);};
  window.addEventListener("pagehide",onLeave,{once:true});window.addEventListener("beforeunload",onLeave,{once:true});
  setTimeout(()=>{if(left)return;try{location.assign(next);}catch{}restoreTimer=setTimeout(restore,1450);},reduced?0:500);
  setTimeout(()=>{if(!left&&root.dataset.journeyLeaving==="true")restore();},2200);
 }
 document.addEventListener("touchstart",event=>{
  if(navigating||!event.touches?.length||!bottom())return;
  clearTimeout(hideTimer);resetPull();startY=event.touches[0].clientY;tracking=true;
 },{capture:true,passive:true});
 document.addEventListener("touchmove",event=>{
  if(!tracking||navigating||!event.touches?.length)return;
  if(!bottom()){tracking=false;resetPull();hideLater();return;}
  const distance=startY-event.touches[0].clientY;
  if(distance<ACTIVATION_DISTANCE){
   if(pullStartedAt){resetPull();hideLater();}
   return;
  }
  if(event.cancelable)event.preventDefault();
  if(!pullStartedAt){pullStartedAt=performance.now();progress=0;show();progressFrame=requestAnimationFrame(updateProgress);}
 },{capture:true,passive:false});
 const end=()=>{
  if(!tracking)return;tracking=false;stopProgress();
  if(indicator)hideLater();
 };
 document.addEventListener("touchend",end,{capture:true,passive:true});
 document.addEventListener("touchcancel",end,{capture:true,passive:true});
}

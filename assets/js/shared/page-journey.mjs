const sequence=new Map([["/","/terms/"],["/terms","/privacy/"],["/privacy","/register/"]]);
function normalise(value){
 let path=String(value||"/").split(/[?#]/,1)[0];
 if(path.endsWith("/index.html"))path=path.slice(0,-10);
 while(path.length>1&&path.endsWith("/"))path=path.slice(0,-1);
 return path||"/";
}
const current=normalise(location.pathname),next=sequence.get(current),root=document.documentElement,body=document.body;
const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches===true;
const phone=()=>root.dataset.deviceClass==="handheld"||window.matchMedia?.("(max-width:760px) and (pointer:coarse) and (orientation:portrait)")?.matches===true;
const navigationType=()=>performance.getEntriesByType?.("navigation")?.[0]?.type||"";
const markerKey="southstabr.page-journey.v1";

let revealCleanupTimer=0;
function scheduleRevealCleanup(){
 clearTimeout(revealCleanupTimer);
 revealCleanupTimer=setTimeout(()=>{
  delete root.dataset.journeyRestoring;
  delete root.dataset.journeyArrival;
 },reduced?0:700);
}
if(root.dataset.journeyRestoring==="true"||root.dataset.journeyArrival==="true")scheduleRevealCleanup();

if(next&&phone()&&body){
 const HOLD_DURATION=current==="/" ? 1500 : 2500,ACTIVATION_DISTANCE=14;
 let startY=0,progress=0,tracking=false,navigating=false,left=false,pullStartedAt=0;
 let hideTimer=0,navigationTimer=0,navigationWatchdog=0,progressFrame=0;
 let indicator=null,copy=null,arrow=null;

 const bottom=()=>{
  const scroller=document.scrollingElement||document.documentElement;
  const scrollTop=Math.max(window.scrollY||0,scroller.scrollTop||0);
  const viewportHeight=Math.max(window.innerHeight||0,window.visualViewport?.height||0);
  const scrollHeight=Math.max(scroller.scrollHeight,document.documentElement.scrollHeight,body.scrollHeight);
  const bottomGap=scrollHeight-(scrollTop+viewportHeight);
  return bottomGap<=Math.max(48,Math.round(viewportHeight*.04));
 };
 function ensureIndicator(){
  if(indicator)return;
  indicator=document.createElement("div");
  indicator.className="journey-indicator";
  indicator.hidden=true;
  indicator.setAttribute("role","status");
  indicator.setAttribute("aria-live","polite");
  indicator.innerHTML='<span class="journey-indicator__ring"><span class="journey-indicator__arrow" aria-hidden="true">↑</span></span><span class="journey-indicator__copy"><strong>Next page</strong><span>Pull to continue · 0%</span></span>';
  body.append(indicator);
  copy=indicator.querySelector(".journey-indicator__copy span");
  arrow=indicator.querySelector(".journey-indicator__arrow");
 }
 function show(){
  ensureIndicator();
  clearTimeout(hideTimer);
  indicator.hidden=false;
  indicator.classList.remove("is-failed");
  indicator.classList.add("is-visible");
  if(arrow)arrow.textContent="↑";
  const pct=Math.min(100,Math.round(progress));
  indicator.style.setProperty("--journey-progress",pct*3.6+"deg");
  indicator.setAttribute("aria-valuenow",String(pct));
  indicator.setAttribute("aria-label","Continue to the next SOUTHSTABR page: "+pct+" percent");
  const heading=indicator.querySelector(".journey-indicator__copy strong");
  if(heading)heading.textContent="Next page";
  if(copy)copy.textContent="Pull to continue · "+pct+"%";
 }
 function hideLater(delay=1500){
  if(!indicator)return;
  clearTimeout(hideTimer);
  hideTimer=setTimeout(()=>{
   indicator.classList.remove("is-visible");
   setTimeout(()=>{if(indicator&&!indicator.classList.contains("is-visible"))indicator.hidden=true;},220);
  },delay);
 }
 function stopProgress(){
  if(progressFrame)cancelAnimationFrame(progressFrame);
  progressFrame=0;
 }
 function resetPull(){
  pullStartedAt=0;progress=0;stopProgress();
  if(indicator){
   indicator.style.setProperty("--journey-progress","0deg");
   indicator.setAttribute("aria-valuenow","0");
   indicator.classList.remove("is-failed");
   if(arrow)arrow.textContent="↑";
   if(copy)copy.textContent="Pull to continue · 0%";
  }
 }
 function clearMarker(){
  try{
   const marker=JSON.parse(sessionStorage.getItem(markerKey)||"null");
   if(marker?.from===current)sessionStorage.removeItem(markerKey);
  }catch{}
 }
 function stopNavigationTimers(){
  clearTimeout(navigationTimer);clearTimeout(navigationWatchdog);
  navigationTimer=0;navigationWatchdog=0;
 }
 function showFailure(){
  ensureIndicator();
  clearTimeout(hideTimer);
  indicator.hidden=false;
  indicator.classList.remove("is-visible");
  indicator.classList.add("is-failed");
  indicator.style.setProperty("--journey-progress","0deg");
  indicator.setAttribute("aria-valuenow","0");
  indicator.setAttribute("aria-label","The next page could not be opened. Your current page has been restored.");
  if(arrow)arrow.textContent="↻";
  const heading=indicator.querySelector(".journey-indicator__copy strong");
  if(heading)heading.textContent="Page not opened";
  if(copy)copy.textContent="You're back · Try again";
  requestAnimationFrame(()=>indicator?.classList.add("is-visible"));
  hideLater(2400);
 }
 function restoreContent({failed=false,animate=true,forceAnimation=false}={}){
  const wasLeaving=root.dataset.journeyLeaving==="true"||navigating||left;
  stopNavigationTimers();
  stopProgress();
  tracking=false;navigating=false;left=false;
  clearMarker();
  delete root.dataset.journeyLeaving;
  body.removeAttribute("aria-busy");
  delete root.dataset.journeyArrival;
  delete root.dataset.journeyRestoring;
  if(animate&&(wasLeaving||forceAnimation))root.dataset.journeyRestoring="true";
  scheduleRevealCleanup();
  resetPull();
  if(failed)showFailure();
  else if(indicator){
   indicator.classList.remove("is-visible","is-failed");
   indicator.hidden=true;
  }
 }
 function updateProgress(now){
  if(!tracking||!pullStartedAt||navigating)return;
  progress=Math.min(100,(now-pullStartedAt)/HOLD_DURATION*100);
  show();
  if(progress>=100){navigate();return;}
  progressFrame=requestAnimationFrame(updateProgress);
 }
 function markPageHidden(){
  if(!navigating)return;
  left=true;
  clearTimeout(navigationTimer);
  clearTimeout(navigationWatchdog);
 }
 function handlePageShow(event){
  const cameFromHistory=event?.persisted===true||navigationType()==="back_forward";
  if(left||root.dataset.journeyLeaving==="true"||cameFromHistory){
   restoreContent({animate:true,failed:false,forceAnimation:cameFromHistory});
  }else if(body.hasAttribute("aria-busy")){
   body.removeAttribute("aria-busy");
  }
 }
 function navigate(){
  if(navigating)return;
  navigating=true;tracking=false;stopProgress();
  if(indicator){indicator.classList.remove("is-visible");indicator.hidden=true;}
  try{sessionStorage.setItem(markerKey,JSON.stringify({from:current,to:next,at:Date.now()}));}catch{}
  root.dataset.journeyLeaving="true";
  body.setAttribute("aria-busy","true");
  navigationTimer=setTimeout(()=>{
   if(left||normalise(location.pathname)!==current)return;
   try{location.assign(next);}
   catch{restoreContent({animate:true,failed:true});}
  },reduced?0:500);
  navigationWatchdog=setTimeout(()=>{
   if(!left&&normalise(location.pathname)===current&&root.dataset.journeyLeaving==="true"){
    restoreContent({animate:true,failed:true});
   }
  },reduced?1700:2400);
 }

 document.addEventListener("touchstart",event=>{
  if(navigating||event.touches?.length!==1||!bottom())return;
  clearTimeout(hideTimer);
  resetPull();
  startY=event.touches[0].clientY;
  tracking=true;
 },{capture:true,passive:true});

 document.addEventListener("touchmove",event=>{
  if(!tracking||navigating)return;
  if(event.touches?.length!==1||!bottom()){
   tracking=false;resetPull();hideLater();return;
  }
  const distance=startY-event.touches[0].clientY;
  if(distance<ACTIVATION_DISTANCE){
   if(pullStartedAt){resetPull();hideLater();}
   return;
  }
  if(event.cancelable)event.preventDefault();
  if(!pullStartedAt){
   pullStartedAt=performance.now();
   progress=0;
   show();
   progressFrame=requestAnimationFrame(updateProgress);
  }
 },{capture:true,passive:false});

 const end=()=>{
  if(!tracking)return;
  tracking=false;stopProgress();
  if(indicator)hideLater();
 };
 document.addEventListener("touchend",end,{capture:true,passive:true});
 document.addEventListener("touchcancel",end,{capture:true,passive:true});

 document.addEventListener("visibilitychange",()=>{
  if(document.visibilityState==="hidden"&&tracking){
   tracking=false;resetPull();hideLater();
  }else if(document.visibilityState==="visible"&&navigating&&!left){
   navigationWatchdog=setTimeout(()=>{
    if(!left&&root.dataset.journeyLeaving==="true"&&normalise(location.pathname)===current){
     restoreContent({animate:true,failed:true});
    }
   },900);
  }
 });
 window.addEventListener("pagehide",markPageHidden,{capture:true});
 window.addEventListener("pageshow",handlePageShow,{capture:true});
 window.addEventListener("popstate",()=>{
  if(root.dataset.journeyLeaving==="true"||body.hasAttribute("aria-busy"))restoreContent({animate:true,failed:false,forceAnimation:true});
 });
 window.addEventListener("focus",()=>{
  if(document.visibilityState==="visible"&&navigating&&!left){
   navigationWatchdog=setTimeout(()=>{
    if(!left&&root.dataset.journeyLeaving==="true"&&normalise(location.pathname)===current){
     restoreContent({animate:true,failed:true});
    }
   },900);
  }
 });
 if(navigationType()==="back_forward")restoreContent({animate:true,failed:false,forceAnimation:true});
}

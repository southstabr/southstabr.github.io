await window.SouthstarLanguage?.ready;
import { hubRequest as api } from "./shared/hub-api.js";
import { clearAccountMirrors } from "./shared/language-runtime.js";
const interfaceLocale=()=>window.SouthstarLanguage?.getLanguage()||document.documentElement.lang||"en-CA";
const fmtDate=value=>{
 if(!value)return "Not set";
 const date=new Date(value);if(Number.isNaN(date.getTime()))return "Not set";
 return new Intl.DateTimeFormat(interfaceLocale(),{dateStyle:"medium",timeZone:"America/Fortaleza"}).format(date);
};
const fmtTime=value=>{
 if(!value)return "";
 const date=new Date(value);if(Number.isNaN(date.getTime()))return "";
 return new Intl.DateTimeFormat(interfaceLocale(),{month:"short",day:"numeric",hour:"numeric",minute:"2-digit",timeZone:"America/Fortaleza"}).format(date);
};
function renderActivity(items){
 const container=document.querySelector("#activity-list");container.replaceChildren();
 if(!Array.isArray(items)||!items.length){
  const empty=document.createElement("div");empty.className="empty-state";empty.textContent="Your recent activity will appear here as you explore SOUTHSTAR.";container.append(empty);return;
 }
 for(const item of items){
  const row=document.createElement("div");row.className="activity-item";
  const icon=document.createElement("span");icon.className="activity-icon";icon.textContent=item.event_type==="system_opened"?"↗":"·";
  const copy=document.createElement("div");const title=document.createElement("strong");const detail=document.createElement("small");
  const systemCode=item.details?.system_code;
  if(item.event_type==="system_opened"){title.textContent="Opened "+(systemCode||"a SOUTHSTAR system");detail.textContent="SYSTEM ACCESS";}
  else if(item.event_type==="user_signed_in"){title.textContent="Signed in to SOUTHSTAR HUB";detail.textContent="ACCOUNT SESSION";}
  else if(item.event_type==="membership_complimentary_granted"){title.textContent="Complimentary membership activated";detail.textContent="30-DAY PRODUCT TEST";}
  else{title.textContent=item.event_type.replaceAll("_"," ");detail.textContent=item.entity_type||"ACCOUNT ACTIVITY";}
  copy.append(title,detail);
  const time=document.createElement("time");time.className="activity-time";time.textContent=fmtTime(item.created_at);time.dateTime=item.created_at||"";
  row.append(icon,copy,time);container.append(row);
 }
}
function renderMembership(subscription){
 const name=document.querySelector("#membership-name"),price=document.querySelector("#membership-price"),status=document.querySelector("#membership-status"),cycle=document.querySelector("#membership-cycle"),end=document.querySelector("#membership-end"),note=document.querySelector("#membership-note");
 const heroPlan=document.querySelector("#hero-plan"),heroPeriod=document.querySelector("#hero-plan-period");
 const areas=document.querySelector("#membership-areas"),familyAreas=document.querySelector("#membership-family-areas"),guests=document.querySelector("#membership-guests"),currentPrice=document.querySelector("#membership-current-price");
 if(!subscription){name.textContent="No active plan";price.textContent="Choose a plan to begin.";status.textContent="Not subscribed";cycle.textContent="—";end.textContent="—";areas.textContent="—";familyAreas.textContent="—";guests.textContent="—";currentPrice.textContent="—";note.textContent="Your subscription details will appear here once your first payment is confirmed.";heroPlan.textContent="No plan";heroPeriod.textContent="MEMBERSHIP";return;}
 const amount=(Number(subscription.price_cents||0)/100).toLocaleString(interfaceLocale(),{style:"currency",currency:subscription.currency||"BRL"});
 const listedAmount=(Number(subscription.current_plan_price_cents??subscription.price_cents??0)/100).toLocaleString("en-CA",{style:"currency",currency:subscription.currency||"BRL"});
 const features=subscription.features||{};
 const totalAreas=Number(features["areas.total_limit"]||0);
 const familyExclusive=Number(features["areas.family_exclusive_limit"]||0);
 const guestSeats=Number(subscription.family_seats||0);
 areas.textContent=totalAreas>0?String(totalAreas):"Not configured";
 familyAreas.textContent=familyExclusive>0?String(familyExclusive):"Not included";
 guests.textContent=guestSeats>0?String(guestSeats)+" additional":"Not included";
 currentPrice.textContent=listedAmount;
 const period=subscription.billing_interval==="yearly"?"per year":"per month";
 const isValid=subscription.status==="active"&&(!subscription.current_period_end||new Date(subscription.current_period_end)>new Date());
 name.textContent=subscription.plan_name||"SOUTHSTAR plan";price.textContent=amount+" "+period;
 status.textContent=isValid?"Active":subscription.status==="active"?"Expired":subscription.status;
 cycle.textContent=subscription.billing_interval==="yearly"?"Yearly":"Monthly";
 end.textContent=fmtDate(subscription.current_period_end);
 note.classList.toggle("is-complimentary",isValid&&subscription.grant_type==="complimentary");
 note.textContent=isValid
  ?subscription.grant_type==="complimentary"
    ?"Complimentary test access is active until the date shown. No payment has been collected; renew manually after the trial period."
    :"Your monthly membership stays active until the date shown. To continue after that date, complete the next payment from the renewal page."
  :"Your membership has ended. Complete the next monthly payment to restore access.";
 if(Number(subscription.current_plan_price_cents??subscription.price_cents)!==Number(subscription.price_cents)){
  note.textContent+=" The amount shown above is the historical price for this subscription period. The current listed price is "+listedAmount+"; it applies to a new checkout.";
 }
 heroPlan.textContent=subscription.plan_name||"SOUTHSTAR";heroPeriod.textContent=period.toUpperCase();
}
function configureSystem(cardId,statusId,systemCode,path,allowed){
 const card=document.querySelector(cardId),status=document.querySelector(statusId);
 if(!card||!status)return;
 const hasAccess=allowed.has(systemCode);
 status.textContent=hasAccess?"ACCESS INCLUDED":"PLAN ACCESS REQUIRED";
 if(!hasAccess){
  card.classList.add("is-locked");
  card.setAttribute("aria-disabled","true");
  card.removeAttribute("href");
  card.tabIndex=-1;
  return;
 }
 card.addEventListener("click",async event=>{
  event.preventDefault();
  try{await api("/activity/access",{method:"POST",body:JSON.stringify({systemCode})});}
  catch(error){console.warn("Could not record system access.",error.message);}
  window.location.assign(path);
 });
}
function renderSystems(profile){
 const allowed=new Set((profile.systems||[]).map(system=>system.code));
 configureSystem("#dictionary-card","#dictionary-status","DICTIONARY","/dictionary/",allowed);
 configureSystem("#moneta-card","#moneta-status","MONETA","/moneta/",allowed);
}
let membershipCheckRunning=false;
async function recheckMembership(){
 if(membershipCheckRunning||document.visibilityState==="hidden")return;
 membershipCheckRunning=true;
 try{
  const profile=await api("/auth/me");
  if(profile.access?.status!=="active"){
   window.location.replace("/renewal/");
  }
 }catch(error){
  if(error.status===401){
   window.location.replace("/account/");
  }else{
   const state=document.querySelector("#account-state");
   if(state)state.textContent="HUB CONNECTION INTERRUPTED · RETRYING";
   window.setTimeout(()=>void recheckMembership(),5000);
  }
 }finally{
  membershipCheckRunning=false;
 }
}
async function initialiseDashboard(){
 const year=document.querySelector("#year");if(year)year.textContent=String(new Date().getFullYear());
  try{
  const profile=await api("/auth/me");
  if(profile.access?.status!=="active"){
   window.location.replace("/renewal/");
   return;
  }
  const username=profile.user?.username||"there";
  document.querySelector("#header-username").textContent=username.toUpperCase();
  document.querySelector("#account-state").textContent="ACCOUNT CONNECTED";
  document.querySelector("#member-since").textContent=profile.user?.lastLoginAt?"LAST SIGN-IN "+fmtDate(profile.user.lastLoginAt).toUpperCase():"SOUTHSTAR MEMBER";
  renderMembership(profile.subscription);renderActivity(profile.recentActivity);renderSystems(profile);
  window.setInterval(recheckMembership,60000);
  window.addEventListener("focus",recheckMembership);
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")void recheckMembership();});
 }catch(error){
  if(error.status===401){
   window.location.replace("/account/");
   return;
  }
  const state=document.querySelector("#account-state");
  if(state)state.textContent="HUB CONNECTION INTERRUPTED · RETRYING";
  window.setTimeout(()=>void initialiseDashboard(),5000);
 }
}
void initialiseDashboard();
const signOutButton=document.querySelector("#signout-button");
signOutButton?.addEventListener("click",async()=>{
 if(signOutButton.disabled)return;
 signOutButton.disabled=true;
 signOutButton.setAttribute("aria-busy","true");
 signOutButton.textContent="Signing out…";
 try{
  await api("/auth/logout",{method:"POST"});
  clearAccountMirrors();
  window.location.replace("/");
 }catch(error){
  signOutButton.disabled=false;
  signOutButton.removeAttribute("aria-busy");
  signOutButton.textContent="Sign out";
  const state=document.querySelector("#account-state");
  if(state)state.textContent="SIGN OUT FAILED · CHECK YOUR CONNECTION";
  console.warn("Could not end the SOUTHSTAR session.",error.message);
 }
});

await window.SouthstarLanguage?.ready;
import { coreRequest as api } from "./shared/core-api.js?v=southstabr-core-api-v2";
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
  else if(item.event_type==="user_signed_in"){title.textContent="Signed in to Southstabr Core";detail.textContent="ACCOUNT SESSION";}
  else if(item.event_type==="membership_complimentary_granted"){title.textContent="Complimentary membership activated";detail.textContent="30-DAY PRODUCT TEST";}
  else{title.textContent=item.event_type.replaceAll("_"," ");detail.textContent=item.entity_type||"ACCOUNT ACTIVITY";}
  copy.append(title,detail);
  const time=document.createElement("time");time.className="activity-time";time.textContent=fmtTime(item.created_at);time.dateTime=item.created_at||"";
  row.append(icon,copy,time);container.append(row);
 }
}
function renderAccountContext(profile){
 const account=profile.account||{},type=account.type||profile.user?.accountType||"individual";
 const typeLabel=type==="family_owner"?"Family account owner":type==="family_guest"?"Family guest account":"Individual account";
 const owner=type==="family_guest"?(account.owner?.username||"Family owner not available"):type==="family_owner"?(profile.user?.username||"Account owner"):"No family owner";
 const details=document.querySelector("#account-context-details");
 if(details){
  details.replaceChildren();
  const values=[["ACCOUNT TYPE",typeLabel],["FAMILY OWNER",owner],["GUEST PLACES",type==="family_owner"?(account.guestCount||0)+" / "+(account.guestLimit||0):type==="family_guest"?"Managed by the family owner":"Not applicable"],["PERMISSIONS",Array.isArray(account.permissions)&&account.permissions.length?account.permissions.join(", "):type==="family_owner"?"Owner-managed":"Individual access"]];
  for(const [label,value] of values){const item=document.createElement("div");item.className="account-context-item";const key=document.createElement("span");key.textContent=label;const content=document.createElement("strong");content.textContent=value;item.append(key,content);details.append(item);}
 }
 const state=document.querySelector("#account-commercial-state");
 if(state){
  const pending=Number(account.pendingChargeCount||0),warnings=Number(account.warningsCount||0);
  const checkout=profile.pendingCheckout?"A payment checkout is awaiting confirmation.":"No pending membership checkout.";
  state.textContent=checkout+" "+pending+" outstanding additional charge(s). "+warnings+" recorded warning(s).";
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
 const accessDays=Number(subscription.access_days||0);
  const period=accessDays>0?"per "+accessDays+" days":"per 30 days";
 const isValid=subscription.status==="active"&&(!subscription.current_period_end||new Date(subscription.current_period_end)>new Date());
 name.textContent=subscription.plan_name||"SOUTHSTAR plan";price.textContent=amount+" "+period;
 status.textContent=isValid?"Active":subscription.status==="active"?"Expired":subscription.status;
 cycle.textContent=accessDays>0?accessDays+" days":"30 days";
 end.textContent=fmtDate(subscription.current_period_end);
 note.classList.toggle("is-complimentary",isValid&&subscription.grant_type==="complimentary");
 note.textContent=isValid
  ?subscription.grant_type==="complimentary"
    ?"Complimentary test access is active until the date shown. No payment has been collected; renew manually after the trial period."
    :"Your 30-day membership stays active until the date shown. Renew manually with a new one-time payment after that date. No automatic debit is created."
   :"Your 30-day membership has ended. Complete a new one-time payment to restore access.";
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
async function renderStorageOverview(profile){
 const setState=(name,state,status,detail)=>{
  const item=document.querySelector('[data-storage-item="'+name+'"]');
  const statusNode=document.querySelector("#storage-"+name+"-status");
  const detailNode=document.querySelector("#storage-"+name+"-detail");
  if(item)item.dataset.storageState=state;
  if(statusNode)statusNode.textContent=status;
  if(detailNode)detailNode.textContent=detail;
 };
 setState("account","partial","Checking","Account identity, sessions and access routing across Neon.");
 try{
  const health=await api("/health");
  const db=health.databases||{};
  const complete=health.ok===true&&db.accountsA?.state==="connected"&&db.accountsB?.state==="connected"&&db.accountsC?.state==="connected"&&db.directory?.state==="connected"&&db.directory?.activeShards===3&&db.accountsA?.accountIntegrityMigration===true&&db.accountsB?.accountIntegrityMigration===true&&db.accountsC?.accountIntegrityMigration===true&&db.accountsA?.familyMembershipRequired===true&&db.accountsB?.familyMembershipRequired===true&&db.accountsC?.familyMembershipRequired===true&&db.accountsA?.guestPermissionsConstrained===true&&db.accountsB?.guestPermissionsConstrained===true&&db.accountsC?.guestPermissionsConstrained===true;
  setState(
   "account",
   complete?"complete":"partial",
   complete?"Complete":"Partially verified",
   complete?"Account identity, sessions and routing are available across Neon A, B, C and DIRECTORY.":"The account session is working, but the complete A/B/C and DIRECTORY route has not yet been confirmed."
  );
 }catch{
  setState("account","partial","Not fully verified","The current session is available, but the account-shard health check could not confirm every database.");
 }
 try{
  const token=await api("/finance/token",{method:"POST",body:"{}"});
  if(!token?.token)throw new Error("Finance access token was not returned.");
  const currencies=["BRL","CAD","USD"];
  const results=await Promise.all(currencies.map(async currency=>{
   const response=await fetch("https://finance-api.southstabr-api.workers.dev/v1/finance/status?currency="+currency,{
    method:"GET",
    headers:{Authorization:"Bearer "+token.token,"Cache-Control":"no-store"},
    cache:"no-store",
    credentials:"omit"
   });
   const data=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(data.message||data.error||"Finance storage could not be verified.");
   return {currency,...data};
  }));
  const saved=results.filter(item=>item.saved);
  const records=saved.reduce((sum,item)=>sum+(Number(item.recordCount)||0),0);
  const backups=saved.reduce((sum,item)=>sum+(item.lastBackup?1:0),0);
  const legacyPending=Boolean(localStorage.getItem("finance.local-legacy-pending.v1"));
  if(legacyPending){
   setState("finance","partial","Partially migrated",
    "Cloudflare D1 is connected, but an older browser-only Finance copy is still waiting for owner-confirmed import. It has not been deleted."
   );
  }else if(saved.length){
   setState("finance","complete","Complete",
    records+" financial records saved in encrypted Cloudflare D1 across "+saved.length+" currency profile(s). "+backups+" profile(s) have a recorded backup."
   );
  }else{
   setState("finance","partial","Ready, no records yet","Cloudflare D1 is reachable for this account, but no Finance profile has been committed yet.");
  }
 }catch(error){
  const noAccess=error.status===403;
  setState("finance","partial",noAccess?"Not included in this plan":"Not yet verified",
   noAccess?"This account does not currently have Finance access. No financial records are being written to Neon.":"Cloudflare D1 storage could not be confirmed. Finance must not treat a local copy as a completed cloud save."
  );
 }
}
function renderSystems(profile){
 const allowed=new Set((profile.systems||[]).map(system=>system.code));
 configureSystem("#dictionary-card","#dictionary-status","DICTIONARY","/dictionary/",allowed);
 configureSystem("#finance-card","#finance-card-status","FINANCE","/moneta/",allowed);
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
   if(state)state.textContent="CORE CONNECTION INTERRUPTED · RETRYING";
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
  const headerUsername=document.querySelector("#header-username");if(headerUsername)headerUsername.textContent=username.toUpperCase();
  document.querySelector("#account-state").textContent="ACCOUNT CONNECTED";
  renderAccountContext(profile);
  document.querySelector("#member-since").textContent=profile.user?.lastLoginAt?"LAST SIGN-IN "+fmtDate(profile.user.lastLoginAt).toUpperCase():"SOUTHSTAR MEMBER";
  renderMembership(profile.subscription);renderActivity(profile.recentActivity);renderSystems(profile);void renderStorageOverview(profile);
  window.setInterval(recheckMembership,60000);
  window.addEventListener("focus",recheckMembership);
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")void recheckMembership();});
 }catch(error){
  if(error.status===401){
   window.location.replace("/account/");
   return;
  }
  const state=document.querySelector("#account-state");
  if(state)state.textContent="CORE CONNECTION INTERRUPTED · RETRYING";
  window.setTimeout(()=>void initialiseDashboard(),5000);
 }
}
void initialiseDashboard();
const signOutButton=document.querySelector("#dashboard-signout");
signOutButton?.addEventListener("click",async()=>{
 if(signOutButton.disabled)return;
 signOutButton.disabled=true;
 signOutButton.setAttribute("aria-busy","true");
 signOutButton.textContent="Signing out…";
 try{
  await api("/auth/logout",{method:"POST"});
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

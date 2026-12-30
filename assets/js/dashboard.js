await window.SouthstarLanguage?.ready;
import { coreRequest as api } from "./shared/core-api.js?v=southstabr-core-api-v4";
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

const commercialMoney=(amount,currency="BRL")=>(Number(amount||0)/100).toLocaleString(interfaceLocale(),{style:"currency",currency});
function commercialNode(tag,className,text){
 const node=document.createElement(tag);
 if(className)node.className=className;
 if(text!==undefined)node.textContent=text;
 return node;
}
async function commercialPost(path,payload){return api(path,{method:"POST",body:JSON.stringify(payload)});}
async function loadCommercial(){
 const status=document.querySelector("#commercial-status");
 try{renderCommercial(await api("/commercial/overview"));}
 catch(error){if(status)status.textContent=error.status===403?"Commercial information is not available for this account.":"Commercial information could not be loaded.";console.warn("Commercial dashboard unavailable.",error.message);}
}
function commercialPlanEditor(plan,onSaved){
 const form=commercialNode("form","commercial-policy-form commercial-plan-editor"),existing=Boolean(plan?.id),fields={};
 const values={code:plan?.code||"",name:plan?.name||"",description:plan?.description||"",priceCents:plan?.price_cents??1500,tierCode:plan?.tier_code||"essential",familySeats:plan?.family_seats??0,sortOrder:plan?.sort_order??100,isActive:plan?.is_active??true,isPurchasable:plan?.is_purchasable??false};
 form.append(commercialNode("h4","",existing?"Edit plan":"Create plan"));
 const add=(label,name,type,value,attrs={})=>{
  const wrap=commercialNode("label","commercial-field-wrap");wrap.append(commercialNode("span","commercial-field-label",label));
  const input=commercialNode(type==="select"?"select":"input","commercial-field");input.name=name;
  if(type==="select"){for(const [v,t] of [["essential","Essential"],["plus","Plus"],["premium","Premium"],["family-premium","Family Premium"],["family-advanced","Family Advanced"],["family-ultimate","Family Ultimate"]]){const o=commercialNode("option","",t);o.value=v;input.append(o);}input.value=value;}
  else{input.type=type;input.value=value??"";if(type==="checkbox")input.checked=Boolean(value);Object.assign(input,attrs);}
  if(existing&&name==="code")input.disabled=true;fields[name]=input;wrap.append(input);form.append(wrap);
 };
 if(!existing)add("Unique plan code","code","text",values.code,{required:true,maxLength:64,pattern:"[a-z0-9]+(-[a-z0-9]+)*"});
 add("Plan name","name","text",values.name,{required:true,minLength:2,maxLength:100});
 add("Description","description","text",values.description,{maxLength:2000});
 add("Monthly price (centavos)","priceCents","number",values.priceCents,{required:true,min:100,step:1});
 add("Access tier","tierCode","select",values.tierCode);
 add("Family seats","familySeats","number",values.familySeats,{required:true,min:0,max:20,step:1});
 add("Display order","sortOrder","number",values.sortOrder,{required:true,min:0,max:9999,step:1});
 add("Active plan","isActive","checkbox",values.isActive);
 add("Available for purchase","isPurchasable","checkbox",values.isPurchasable);
 const actions=commercialNode("div","commercial-actions"),save=commercialNode("button","commercial-button","Save plan"),close=commercialNode("button","commercial-button is-secondary","Close");
 save.type="submit";close.type="button";close.addEventListener("click",()=>form.remove());actions.append(save,close);form.append(actions);
 form.addEventListener("submit",async event=>{
  event.preventDefault();save.disabled=true;
  const body=Object.fromEntries(Object.entries(fields).map(([key,node])=>[key,node.type==="checkbox"?node.checked:node.value]));
  body.priceCents=Number(fields.priceCents.value);body.familySeats=Number(fields.familySeats.value);body.sortOrder=Number(fields.sortOrder.value);
  body.isActive=fields.isActive.checked;body.isPurchasable=fields.isPurchasable.checked;body.billingInterval="monthly";body.currency="BRL";
  if(existing)body.planId=plan.id;
  try{await commercialPost("/commercial/plans/save",body);await onSaved();form.remove();}
  catch(error){const status=document.querySelector("#commercial-status");if(status)status.textContent=error.message||"The plan could not be saved.";save.disabled=false;}
 });
 return form;
}
function renderCommercial(data){
 const status=document.querySelector("#commercial-status"),current=document.querySelector("#commercial-current"),catalogue=document.querySelector("#commercial-catalogue"),charges=document.querySelector("#commercial-charges"),warnings=document.querySelector("#commercial-warnings"),admin=document.querySelector("#commercial-admin");
 if(!status||!current||!catalogue||!charges||!warnings)return;
 const subscription=data.subscription;
 status.textContent=data.stripeCheckoutAvailable?"Commercial records are connected. Checkout availability follows each plan and its published policy.":"The catalogue and account history are available. Secure Stripe API checkout is not configured; no new payment can be started through it.";
 current.replaceChildren();
 if(subscription){
  const card=commercialNode("article","commercial-summary-card");card.append(commercialNode("span","commercial-kicker","CURRENT MEMBERSHIP"),commercialNode("strong","commercial-value",subscription.plan_name||"Southstabr plan"),commercialNode("span","commercial-detail",commercialMoney(subscription.price_cents,subscription.currency)+" · "+(subscription.status||"unknown")),commercialNode("span","commercial-detail","Access ends "+fmtDate(subscription.current_period_end)));
  if(subscription.next_billing_at)card.append(commercialNode("span","commercial-detail","Next monthly payment · "+fmtDate(subscription.next_billing_at)+(subscription.billing_day?" · day "+subscription.billing_day:"")+(subscription.billing_timezone?" ("+subscription.billing_timezone+")":"")));
  current.append(card);
 }else current.append(commercialNode("p","commercial-empty","No membership subscription is recorded for this account."));
 catalogue.replaceChildren();const activePlanId=subscription?.plan_id||"";
 for(const plan of data.catalogue||[]){
  const card=commercialNode("article","commercial-plan-card"),top=commercialNode("div","commercial-plan-top");
  top.append(commercialNode("strong","",plan.name),commercialNode("span",plan.is_active&&plan.is_purchasable?"commercial-state is-open":"commercial-state",!plan.is_active?"INACTIVE":plan.is_purchasable?"AVAILABLE":"NOT AVAILABLE"));
  card.append(top,commercialNode("p","commercial-plan-price",commercialMoney(plan.price_cents,plan.currency)+" / month"));
  if(plan.description)card.append(commercialNode("p","commercial-detail",plan.description));
  const actions=commercialNode("div","commercial-actions");
  if(plan.is_purchasable){
   let billingDaySelect=null;
   if(subscription){
    const schedule=commercialNode("label","commercial-field-wrap");
    schedule.append(commercialNode("span","commercial-field-label","Choose your next billing day"));
    billingDaySelect=commercialNode("select","commercial-field");
    for(let day=1;day<=31;day++){const option=commercialNode("option","",String(day));option.value=String(day);billingDaySelect.append(option);}
    billingDaySelect.value=String(subscription.billing_day||new Date().getDate());
    schedule.append(billingDaySelect);actions.append(schedule);
   }
   const button=commercialNode("button","commercial-button",subscription?"Preview plan change":"Continue to checkout");button.type="button";button.disabled=Boolean(subscription&&plan.id===activePlanId);
   button.addEventListener("click",async()=>{
    button.disabled=true;
    try{
     if(!subscription){
      const result=await commercialPost("/subscriptions/checkout",{planId:plan.id});
      if(result.checkoutUrl)window.location.assign(result.checkoutUrl);else await loadCommercial();
      return;
     }
     const billingTimezone=Intl.DateTimeFormat().resolvedOptions().timeZone||"America/Fortaleza";
     const billingDay=Number(billingDaySelect.value);
     const preview=await commercialPost("/subscriptions/change/preview",{planId:plan.id,billingDay,billingTimezone});
     const panel=commercialNode("section","commercial-plan-preview");
     panel.append(
      commercialNode("strong","","Review your plan change"),
      commercialNode("span","commercial-detail","Destination plan · "+preview.requestedPlan.name),
      commercialNode("span","commercial-detail","New monthly price · "+commercialMoney(preview.requestedPlan.monthlyPriceCents,preview.requestedPlan.currency)),
      commercialNode("span","commercial-detail","Plan-change fee (50%) · "+commercialMoney(preview.feeAmountCents,preview.requestedPlan.currency)),
      commercialNode("span","commercial-detail","Initial payment · "+commercialMoney(preview.initialTotalCents,preview.requestedPlan.currency)),
      commercialNode("span","commercial-detail","Estimated first regular monthly payment · "+fmtDate(preview.firstRecurringAt)+" · day "+preview.billingDay+" ("+preview.billingTimezone+")"),
      commercialNode("span","commercial-detail","The final date is confirmed when the initial payment settles. No monthly payment is scheduled for the intervening month. The plan-change fee is separate from the recurring membership price.")
     );
     if(!preview.checkoutAvailable)panel.append(commercialNode("p","commercial-detail","Secure checkout is not configured. No payment has been started."));
     const previewActions=commercialNode("div","commercial-actions");
     const confirm=commercialNode("button","commercial-button","Confirm and pay securely"),cancel=commercialNode("button","commercial-button is-secondary","Cancel");
     confirm.type="button";cancel.type="button";confirm.disabled=!preview.checkoutAvailable;
     cancel.addEventListener("click",()=>{panel.remove();button.disabled=false;});
     confirm.addEventListener("click",async()=>{
      confirm.disabled=true;
      try{
       const result=await commercialPost("/subscriptions/change",{planId:plan.id,billingDay,billingTimezone});
       if(result.checkoutUrl)window.location.assign(result.checkoutUrl);
       else{panel.remove();await loadCommercial();}
      }catch(error){status.textContent=error.message||"The plan change could not be confirmed.";confirm.disabled=false;}
     });
     previewActions.append(confirm,cancel);panel.append(previewActions);card.append(panel);
    }catch(error){status.textContent=error.message||"The plan-change preview is unavailable.";button.disabled=false;}
   });
   actions.append(button);
  }
  if(data.account?.role==="admin"){
   const edit=commercialNode("button","commercial-button is-secondary","Edit plan");edit.type="button";
   edit.addEventListener("click",()=>{const open=card.querySelector(".commercial-plan-editor");if(open){open.remove();return;}card.append(commercialPlanEditor(plan,loadCommercial));});
   actions.append(edit);
  }
  card.append(actions);catalogue.append(card);
 }
 charges.replaceChildren();if(!(data.charges||[]).length)charges.append(commercialNode("p","commercial-empty","No additional charges recorded."));
 for(const charge of data.charges||[]){
  const row=commercialNode("article","commercial-record"),isPlanChange=charge.charge_type==="plan_change_fee",title=isPlanChange?"Plan change payment":charge.charge_type==="penalty"?"Account policy charge":"Additional charge";
  const planAmount=Number(charge.metadata?.initialPlanAmountCents),feeAmount=Number(charge.metadata?.feeAmountCents),totalAmount=Number(charge.metadata?.checkoutTotalAmountCents);
  const hasPlanBreakdown=isPlanChange&&Number.isSafeInteger(planAmount)&&planAmount>0&&Number.isSafeInteger(feeAmount)&&feeAmount>0&&Number.isSafeInteger(totalAmount)&&totalAmount===planAmount+feeAmount;
  const amountText=hasPlanBreakdown
   ?"Plan "+commercialMoney(planAmount,charge.currency)+" + fee "+commercialMoney(feeAmount,charge.currency)+" = "+commercialMoney(totalAmount,charge.currency)
   :commercialMoney(charge.amount_cents,charge.currency);
  const chargeStatusLabel=({draft:"Preparing payment",awaiting_payment:"Awaiting payment",paid:"Paid",failed:"Payment failed",cancelled:"Cancelled",refunded:"Refunded",manual_review:"Under review",overdue:"Overdue"})[charge.status]||charge.status;
  row.append(commercialNode("strong","",title),commercialNode("span","commercial-detail",amountText+" · "+chargeStatusLabel));
  if(charge.status==="refunded"&&charge.metadata?.refund?.requiresManualReview)row.append(commercialNode("span","commercial-detail","Refund recorded. The related plan or access state requires manual review."));
  else if(charge.status==="manual_review")row.append(commercialNode("span","commercial-detail","This payment or refund is under review. No plan or access change is applied automatically."));
  if(charge.created_at)row.append(commercialNode("time","commercial-detail",fmtTime(charge.created_at)));
  if(charge.checkout_url&&["awaiting_payment","overdue"].includes(charge.status)){const link=commercialNode("a","commercial-link","Open secure checkout");link.href=charge.checkout_url;link.rel="noopener noreferrer";link.target="_blank";row.append(link);}
  if(charge.charge_type==="plan_change_fee"&&["awaiting_payment","failed"].includes(charge.status)&&charge.metadata?.planChangeRequestId){
   const cancel=commercialNode("button","commercial-button is-secondary",charge.status==="failed"?"Clear failed plan change":"Cancel unpaid plan change");cancel.type="button";
   cancel.addEventListener("click",async()=>{cancel.disabled=true;try{const result=await commercialPost("/subscriptions/change/cancel",{requestId:charge.metadata.planChangeRequestId});status.textContent=result.checkoutExpired===false?"The plan-change request was cancelled and does not consume the five-month allowance, but Stripe did not confirm closure of the old checkout link. Do not pay that old link; any late payment will require manual review.":"The pending plan change was cancelled. Your current plan remains unchanged.";await loadCommercial();}catch(error){status.textContent=error.message||"The plan change could not be cancelled.";cancel.disabled=false;}});
   row.append(cancel);
  }
  if(charge.charge_type==="penalty"&&["failed","cancelled"].includes(charge.status)&&charge.metadata?.contestOutcome!=="accepted"){
   const retry=commercialNode("button","commercial-button is-secondary","Retry secure payment");retry.type="button";retry.disabled=!data.stripeCheckoutAvailable;
   retry.addEventListener("click",async()=>{retry.disabled=true;try{const result=await commercialPost("/commercial/penalties/retry",{chargeId:charge.id});if(result.checkoutUrl)window.location.assign(result.checkoutUrl);else await loadCommercial();}catch(error){status.textContent=error.message||"The penalty payment could not be retried.";retry.disabled=!data.stripeCheckoutAvailable;}});
   row.append(retry);
  }
  charges.append(row);
 }
 warnings.replaceChildren();
 for(const restriction of data.restrictions||[]){
  if(restriction.state==="active"&&(!restriction.expires_at||new Date(restriction.expires_at)>new Date())){
   warnings.append(commercialNode("article","commercial-record","Access restriction · "+restriction.restriction_type+" · "+(restriction.expires_at?"Until "+fmtDate(restriction.expires_at):"Pending payment")));
  }
 }
 if(!(data.warnings||[]).length&&!(data.occurrences||[]).length)warnings.append(commercialNode("p","commercial-empty","No warnings or recorded occurrences."));
 const contestsByOccurrence=new Map((data.contests||[]).map(contest=>[contest.occurrence_id,contest]));
 for(const occurrence of data.occurrences||[]){
  const row=commercialNode("article","commercial-record");
  row.append(commercialNode("strong","","Occurrence #"+occurrence.occurrence_number+" · "+occurrence.status),
   commercialNode("span","commercial-detail",fmtTime(occurrence.detected_at)+(occurrence.review_note?" · "+occurrence.review_note:"")));
  const contest=contestsByOccurrence.get(occurrence.id);
  if(contest){
   row.append(commercialNode("span","commercial-detail","Contest · "+contest.status+(contest.resolution_note?" · "+contest.resolution_note:"")));
  }else if(occurrence.status!=="void"){
   const reason=commercialNode("textarea","commercial-reason");reason.maxLength=3000;reason.required=true;reason.placeholder="Explain why you are contesting this occurrence (10–3,000 characters).";
   const submit=commercialNode("button","commercial-button is-secondary","Submit a contest");submit.type="button";
   submit.addEventListener("click",async()=>{if(reason.value.trim().length<10){status.textContent="Please provide at least ten characters for your contest.";reason.focus();return;}submit.disabled=true;try{await commercialPost("/commercial/occurrences/contest",{occurrenceId:occurrence.id,reason:reason.value.trim()});await loadCommercial();}catch(error){status.textContent=error.message||"The contest could not be submitted.";submit.disabled=false;}});
   row.append(reason,submit);
  }
  warnings.append(row);
 }
 for(const warning of data.warnings||[]){
  const row=commercialNode("article","commercial-record");row.append(commercialNode("strong","","Warning level "+warning.warning_level),commercialNode("span","commercial-detail","Occurrence "+warning.occurrence_number+" · "+warning.state+" · "+fmtDate(warning.issued_at)));
  if(warning.state==="issued"){const ack=commercialNode("button","commercial-button is-secondary","Acknowledge");ack.type="button";ack.addEventListener("click",async()=>{ack.disabled=true;try{await commercialPost("/commercial/warnings/acknowledge",{warningId:warning.id});await loadCommercial();}catch(error){status.textContent=error.message||"Warning acknowledgement failed.";ack.disabled=false;}});row.append(ack);}
  warnings.append(row);
 }
 if(admin&&data.account?.role==="admin"){
  admin.hidden=false;admin.replaceChildren();admin.append(commercialNode("h3","","Administrator controls"),commercialNode("p","commercial-detail","Review concurrency signals manually. Device overlap is evidence to assess, not proof of account sharing."));
  const addPlan=commercialNode("button","commercial-button is-secondary","Create a plan");addPlan.type="button";
  addPlan.addEventListener("click",()=>{if(admin.querySelector(".commercial-new-plan"))return;const form=commercialPlanEditor(null,loadCommercial);form.classList.add("commercial-new-plan");admin.append(form);});
  admin.append(addPlan);
  const adminQueue=data.adminQueue||{signals:[],penaltyReviews:[],policies:[]};
  admin.append(commercialNode("h4","","Pending reviews across all account shards"));
  if(!adminQueue.signals.length)admin.append(commercialNode("p","commercial-empty","No pending concurrent-use signals require review."));
  for(const signal of adminQueue.signals){
   const row=commercialNode("article","commercial-record");row.append(
    commercialNode("strong","","Concurrent-use signal · Shard "+signal.shardId),
    commercialNode("span","commercial-detail",(signal.account_username||"Account")+" · "+(signal.context?.operationType||"database write")+" · "+signal.signalCount+" related attempts · "+fmtTime(signal.last_seen_at))
   );
   const reason=commercialNode("input","commercial-reason");reason.type="text";reason.maxLength=1000;reason.required=true;reason.placeholder="Review notes (at least 8 characters)";
   const actions=commercialNode("div","commercial-actions");
   for(const decision of ["confirmed","dismissed"]){const button=commercialNode("button","commercial-button is-secondary",decision==="confirmed"?"Confirm occurrence":"Dismiss signal");button.type="button";button.addEventListener("click",async()=>{if(reason.value.trim().length<8){status.textContent="Add a review note of at least eight characters.";reason.focus();return;}button.disabled=true;try{await commercialPost("/commercial/occurrences/review",{eventId:signal.id,decision,reason:reason.value.trim(),shardId:signal.shardId});await loadCommercial();}catch(error){status.textContent=error.message||"The review could not be saved.";button.disabled=false;}});actions.append(button);}
   row.append(reason,actions);admin.append(row);
  }
  admin.append(commercialNode("h4","","Pending customer contests"));
  if(!(adminQueue.contestReviews||[]).length)admin.append(commercialNode("p","commercial-empty","No customer contests are waiting for review."));
  for(const contest of adminQueue.contestReviews||[]){
   const row=commercialNode("article","commercial-record");
   row.append(commercialNode("strong","","Contest · occurrence #"+contest.occurrence_number+" · Shard "+contest.shardId),
    commercialNode("span","commercial-detail",(contest.account_username||"Account")+" · "+fmtTime(contest.submitted_at)),
    commercialNode("p","commercial-detail",contest.reason));
   const note=commercialNode("input","commercial-reason");note.type="text";note.maxLength=1000;note.required=true;note.placeholder="Resolution note (at least 8 characters)";
   const actions=commercialNode("div","commercial-actions");
   for(const decision of ["accepted","rejected"]){
    const button=commercialNode("button","commercial-button is-secondary",decision==="accepted"?"Accept contest":"Reject contest");button.type="button";
    button.addEventListener("click",async()=>{if(note.value.trim().length<8){status.textContent="Add a resolution note of at least eight characters.";note.focus();return;}button.disabled=true;try{await commercialPost("/commercial/contests/review",{contestId:contest.id,shardId:contest.shardId,decision,note:note.value.trim()});await loadCommercial();}catch(error){status.textContent=error.message||"The contest review could not be saved.";button.disabled=false;}});
    actions.append(button);
   }
   row.append(note,actions);admin.append(row);
  }
  admin.append(commercialNode("h4","","Confirmed occurrences awaiting penalty review"));
  if(!adminQueue.penaltyReviews.length)admin.append(commercialNode("p","commercial-empty","No confirmed occurrences are waiting for penalty processing."));
  for(const occurrence of adminQueue.penaltyReviews){
   const row=commercialNode("article","commercial-record");
   row.append(commercialNode("strong","","Confirmed occurrence #"+occurrence.occurrence_number+" · Shard "+occurrence.shardId),
    commercialNode("span","commercial-detail",(occurrence.account_username||"Account")+" · "+fmtTime(occurrence.detected_at)+" · "+(occurrence.charge_status||"No charge created")));
   if(occurrence.checkout_url&&occurrence.charge_status==="awaiting_payment"){
    const link=commercialNode("a","commercial-link","Open secure checkout");link.href=occurrence.checkout_url;link.target="_blank";link.rel="noopener noreferrer";row.append(link);
    row.append(commercialNode("p","commercial-detail","Share this link with the account owner. The occurrence resolves only after Stripe confirms payment."));
   }else{
    const policyReady=(adminQueue.policies||[]).some(policy=>policy.shardId===occurrence.shardId&&policy.policy_code==="simultaneous_use_penalty"&&policy.enabled===true&&policy.published_at&&new Date(policy.effective_at)<=new Date());
    const reason=commercialNode("input","commercial-reason");reason.type="text";reason.maxLength=1000;reason.required=true;reason.placeholder="Penalty issuance note (at least 8 characters)";
    const create=commercialNode("button","commercial-button is-secondary",occurrence.charge_id?"Resume secure checkout":"Create penalty checkout");
    create.type="button";create.disabled=!policyReady||!data.stripeCheckoutAvailable;
    create.addEventListener("click",async()=>{if(reason.value.trim().length<8){status.textContent="Add a penalty issuance note of at least eight characters.";reason.focus();return;}create.disabled=true;try{await commercialPost("/commercial/penalties/create",{occurrenceId:occurrence.id,shardId:occurrence.shardId,reason:reason.value.trim()});await loadCommercial();}catch(error){status.textContent=error.message||"Penalty checkout could not be created.";create.disabled=false;}});
    row.append(reason,create);
    if(!policyReady)row.append(commercialNode("p","commercial-detail","Waiting for a published and effective penalty policy for this shard."));
    else if(!data.stripeCheckoutAvailable)row.append(commercialNode("p","commercial-detail","Waiting for the server-side Stripe API key."));
   }
   admin.append(row);
  }
  admin.append(commercialNode("h4","","Policy state across account shards"));
  for(const policy of adminQueue.policies||[]){
   const state=policy.enabled?(new Date(policy.effective_at)>new Date()?"Published · scheduled":"Enabled"):"Draft / disabled";
   admin.append(commercialNode("article","commercial-record",
    policy.policy_code+" · "+policy.version+" · Shard "+policy.shardId+" · "+state+" · "+(policy.amount_cents===null?"No amount":commercialMoney(policy.amount_cents,policy.currency))
   ));
  }
  const policyForm=commercialNode("form","commercial-policy-form");policyForm.append(commercialNode("h4","","Publish a commercial policy"));
  const code=commercialNode("select","commercial-field");code.name="policyCode";
  for(const [value,label] of [["plan_change_fee","Plan-change fee"],["simultaneous_use_penalty","Simultaneous-use penalty"]]){const option=commercialNode("option","",label);option.value=value;code.append(option);}
  const version=commercialNode("input","commercial-field");version.name="version";version.placeholder="Policy version";version.required=true;
  const url=commercialNode("input","commercial-field");url.name="documentUrl";url.type="url";url.placeholder="Published HTTPS policy URL";url.required=true;
  const effective=commercialNode("input","commercial-field");effective.name="effectiveAt";effective.type="datetime-local";effective.required=true;
  const approvalWrap=commercialNode("label","commercial-policy-approval"),approval=commercialNode("input","");approval.type="checkbox";approval.required=true;approvalWrap.append(approval,commercialNode("span","","I confirm this amount and customer-facing policy have been approved by the service owner and qualified legal reviewer."));
  const policyNote=commercialNode("p","commercial-detail","Amounts are formula-based: 50% of the destination plan for a plan change, or one current monthly plan price for a contractual penalty. Publishing requires approved legal text.");
  const publish=commercialNode("button","commercial-button","Publish approved policy");publish.type="submit";policyForm.append(code,version,url,effective,approvalWrap,policyNote,publish);
  policyForm.addEventListener("submit",async event=>{event.preventDefault();publish.disabled=true;const effectiveAt=new Date(effective.value);try{await commercialPost("/commercial/policies/publish",{policyCode:code.value,version:version.value.trim(),documentUrl:url.value.trim(),effectiveAt:effectiveAt.toISOString(),legalApprovalConfirmed:approval.checked});policyForm.reset();status.textContent="Policy published and effective according to its configured date.";await loadCommercial();}catch(error){status.textContent=error.message||"The policy could not be published.";publish.disabled=false;}});
  admin.append(policyForm);
  const enforcementForm=commercialNode("form","commercial-policy-form");
  enforcementForm.append(commercialNode("h4","","Publish progression tolerance intervals"));
  const gapFields={};
  for(const [key,label] of [["stage2GapSeconds","Warning 2 · seconds after the first occurrence"],["stage3GapSeconds","Warning 3 · seconds after the second occurrence"],["stage4GapSeconds","Penalty · seconds after the third occurrence"]]){
   const wrap=commercialNode("label","commercial-field-wrap");wrap.append(commercialNode("span","commercial-field-label",label));
   const input=commercialNode("input","commercial-field");input.type="number";input.min="1";input.step="1";input.required=true;input.placeholder="Approved interval in seconds";gapFields[key]=input;wrap.append(input);enforcementForm.append(wrap);
  }
  const enforcementUrl=commercialNode("input","commercial-field");enforcementUrl.type="url";enforcementUrl.required=true;enforcementUrl.placeholder="Published HTTPS customer policy URL";
  const enforcementDate=commercialNode("input","commercial-field");enforcementDate.type="datetime-local";enforcementDate.required=true;
  const enforcementApprovalWrap=commercialNode("label","commercial-policy-approval"),enforcementApproval=commercialNode("input","");enforcementApproval.type="checkbox";enforcementApproval.required=true;enforcementApprovalWrap.append(enforcementApproval,commercialNode("span","","I confirm the tolerance periods and the customer-facing policy have been approved."));
  const enforcementSubmit=commercialNode("button","commercial-button","Publish tolerance intervals");enforcementSubmit.type="submit";
  enforcementForm.append(enforcementUrl,enforcementDate,enforcementApprovalWrap,commercialNode("p","commercial-detail","No default intervals are supplied. This setting stays inactive until approved values and a published policy are provided."),enforcementSubmit);
  enforcementForm.addEventListener("submit",async event=>{event.preventDefault();enforcementSubmit.disabled=true;try{
   const payload={...Object.fromEntries(Object.entries(gapFields).map(([key,input])=>[key,Number(input.value)])),documentUrl:enforcementUrl.value.trim(),effectiveAt:new Date(enforcementDate.value).toISOString(),legalApprovalConfirmed:enforcementApproval.checked};
   await commercialPost("/commercial/enforcement/config/publish",payload);status.textContent="Approved progression intervals were published.";await loadCommercial();
  }catch(error){status.textContent=error.message||"The progression intervals could not be published.";enforcementSubmit.disabled=false;}});
  admin.append(enforcementForm);
 }else if(admin){admin.hidden=true;admin.replaceChildren();}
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
  if(profile.access?.status!=="active"&&profile.user?.accountType!=="family_guest"){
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
function familyElement(tag,className,text){
 const node=document.createElement(tag);
 if(className)node.className=className;
 if(text!==undefined)node.textContent=String(text);
 return node;
}
function familyButton(label,handler,disabled=false,kind=""){
 const button=familyElement("button","family-action"+(kind?" "+kind:""),label);
 button.type="button";button.disabled=disabled;button.addEventListener("click",handler);
 return button;
}
function renderFamilyHistory(container,history){
 if(!Array.isArray(history)||!history.length)return;
 const section=familyElement("section","family-history");
 section.append(familyElement("h3","","Recent family activity"));
 for(const item of history.slice(0,10)){
  const row=familyElement("div","family-history-row");
  row.append(familyElement("strong","",String(item.action||"Family update").replaceAll("_"," ")));
  row.append(familyElement("time","",item.created_at?fmtDate(item.created_at):""));
  section.append(row);
 }
 container.append(section);
}
async function loadFamilyManagement(){
 const panel=document.querySelector("#family-management");
 const state=document.querySelector("#family-management-state");
 const note=document.querySelector("#family-management-note");
 const content=document.querySelector("#family-management-content");
 if(!panel||!state||!content)return;
 try{
  const family=await api("/account/family");
  if(family.role==="owner"&&!family.enabled&&!family.family&&!family.guests?.length){panel.hidden=true;return;}
  if(!["owner","guest"].includes(family.role)){panel.hidden=true;return;}
  panel.hidden=false;content.replaceChildren();
  if(family.role==="owner"){
   const members=Array.isArray(family.guests)?family.guests:[];
   const invites=Array.isArray(family.invitations)?family.invitations:[];
   state.textContent=family.enabled?"FAMILY PLAN ACTIVE":"FAMILY ACCESS INACTIVE";
   note.textContent=family.enabled
    ?"Manage one-time invitations, member access and family relationships. The subscription stays with the primary account."
    :"Existing family records remain visible, but new invitations require an active Family plan.";
   content.append(familyElement("div","family-stat-line","Guest places: "+members.length+" members + "+invites.length+" pending invitations / "+Number(family.guestSeats||0)+" total"));
   content.append(familyElement("h3","","Invitations"));
   const create=familyButton("Create one-time invitation",async()=>{
    create.disabled=true;create.textContent="Creating…";
    try{
     const result=await api("/account/family/invitations",{method:"POST",body:JSON.stringify({})});
     const output=familyElement("div","family-invite-created");
     output.append(familyElement("strong","","One-time invitation created"));
     const link=familyElement("a","",result.invitationUrl);link.href=result.invitationUrl;link.target="_blank";link.rel="noopener noreferrer";
     const copy=familyButton("Copy invitation",async()=>{
      try{await navigator.clipboard.writeText(result.invitationUrl);copy.textContent="Copied";copy.disabled=true;}
      catch{copy.textContent="Copy unavailable";copy.disabled=true;}
     });
     output.append(link,copy);content.prepend(output);state.textContent="INVITATION CREATED";
     void loadFamilyManagement();
    }catch(error){state.textContent=error.message||"INVITATION FAILED";create.disabled=false;create.textContent="Create one-time invitation";}
   },!family.enabled||Number(family.availableSeats||0)<=0);
   content.append(create);
   if(!family.enabled)content.append(familyElement("p","family-muted","An active Family plan is required."));
   else if(Number(family.availableSeats||0)<=0)content.append(familyElement("p","family-muted","All guest places are occupied or reserved."));
   for(const invite of invites){
    const row=familyElement("div","family-member-row"),detail=familyElement("div","family-member-detail");
    detail.append(familyElement("strong","","Pending invitation"),familyElement("small","","Expires "+fmtDate(invite.expires_at)));
    const revoke=familyButton("Revoke",async()=>{
     revoke.disabled=true;revoke.textContent="Revoking…";
     try{await api("/account/family/invitations/revoke",{method:"POST",body:JSON.stringify({invitationId:invite.id})});void loadFamilyManagement();}
     catch(error){state.textContent=error.message||"Could not revoke invitation";revoke.disabled=false;revoke.textContent="Revoke";}
    });
    row.append(detail,revoke);content.append(row);
   }
   content.append(familyElement("h3","","Members"));
   if(!members.length)content.append(familyElement("p","family-muted","No invited members yet."));
   for(const member of members){
    const row=familyElement("div","family-member-row"),detail=familyElement("div","family-member-detail");
    detail.append(familyElement("strong","",member.display_name||member.username||"Family guest"));
    detail.append(familyElement("small","",(member.username||"")+" · joined "+(member.joined_at?fmtDate(member.joined_at):"date unavailable")));
    const actions=familyElement("div","family-member-actions");
    const hasAccess=Array.isArray(member.permissions)&&member.permissions.includes("product_access");
    actions.append(familyButton(hasAccess?"Disable product access":"Enable product access",async()=>{
     const button=actions.querySelector("button");if(button)button.disabled=true;
     try{await api("/account/family/members/permissions",{method:"POST",body:JSON.stringify({membershipId:member.id,productAccess:!hasAccess})});void loadFamilyManagement();}
     catch(error){state.textContent=error.message||"Permission update failed";void loadFamilyManagement();}
    }));
    actions.append(familyButton("Remove",()=>{
     actions.replaceChildren();
     actions.append(familyButton("Confirm removal",async()=>{
      const button=actions.querySelector("button");if(button){button.disabled=true;button.textContent="Removing…";}
      try{await api("/account/family/remove",{method:"POST",body:JSON.stringify({membershipId:member.id})});void loadFamilyManagement();}
      catch(error){state.textContent=error.message||"Member removal failed";void loadFamilyManagement();}
     },false,"family-danger"));
     actions.append(familyButton("Cancel",()=>void loadFamilyManagement()));
    },false,"family-danger"));
    row.append(detail,actions);content.append(row);
   }
   renderFamilyHistory(content,family.history);
  }else{
   const permissions=Array.isArray(family.permissions)?family.permissions:[];
   state.textContent=family.access==="active"?"FAMILY ACCESS ACTIVE":"FAMILY ACCESS SUSPENDED";
   note.textContent="You use your own identity and credentials. A family relationship does not expose either person's private workspace to the other.";
   const details=familyElement("div","family-guest-summary");
   details.append(familyElement("strong","",family.owner?.username||"Family owner"));
   details.append(familyElement("span","","Plan: "+(family.plan?.name||"not active")));
   details.append(familyElement("span","","Product access: "+(permissions.includes("product_access")?"enabled":"disabled")));
   content.append(details);
   let confirming=false;
   content.append(familyButton("Leave family and keep my account",()=>{
    if(confirming)return;confirming=true;
    const confirmation=familyElement("div","family-confirmation");
    confirmation.append(familyElement("p","","This ends the family relationship and changes this same identity into an individual account. Your own records and history remain attached to your identity. The family subscription is not transferred and no payment is created."));
    confirmation.append(familyButton("Confirm and convert",async()=>{
     const button=confirmation.querySelector("button");if(button){button.disabled=true;button.textContent="Converting…";}
     try{
      const result=await api("/account/family/convert",{method:"POST",body:JSON.stringify({confirm:true})});
      state.textContent="ACCOUNT CONVERTED";
      note.textContent="Your individual identity and eligible data have been preserved. The family subscription was not transferred.";
      content.replaceChildren(familyElement("p","family-success","Your account is now individual. "+(result.individualPlanAvailable?"Your own active plan remains available.":"Choose an individual plan to restore product access.")));
      if(!result.individualPlanAvailable)window.setTimeout(()=>window.location.replace("/renewal/"),1200);
     }catch(error){state.textContent=error.message||"CONVERSION FAILED";confirming=false;void loadFamilyManagement();}
    },false,"family-danger"));
    confirmation.append(familyButton("Cancel",()=>{confirming=false;void loadFamilyManagement();}));
    content.append(confirmation);
   },false,"family-danger"));
   renderFamilyHistory(content,family.history);
  }
 }catch(error){
  panel.hidden=false;state.textContent="FAMILY DATA UNAVAILABLE";
  note.textContent=error.message||"Southstabr Core could not load the current family relationship.";
  content.replaceChildren(familyElement("p","family-muted","No family change was made. Reload the Dashboard after the Core connection returns."));
 }
}

async function initialiseDashboard(){
 const year=document.querySelector("#year");if(year)year.textContent=String(new Date().getFullYear());
  try{
  const profile=await api("/auth/me");
  if(profile.access?.status!=="active"&&profile.user?.accountType!=="family_guest"){
   window.location.replace("/renewal/");
   return;
  }
  const username=profile.user?.username||"there";
  const headerUsername=document.querySelector("#header-username");if(headerUsername)headerUsername.textContent=username.toUpperCase();
  document.querySelector("#account-state").textContent="ACCOUNT CONNECTED";
  renderAccountContext(profile);
  void loadFamilyManagement();
  document.querySelector("#member-since").textContent=profile.user?.lastLoginAt?"LAST SIGN-IN "+fmtDate(profile.user.lastLoginAt).toUpperCase():"SOUTHSTAR MEMBER";
  renderMembership(profile.subscription);renderActivity(profile.recentActivity);renderSystems(profile);void renderStorageOverview(profile);void loadCommercial();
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
